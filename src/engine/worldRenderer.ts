/**
 * High-Craft Wonderdraft-Parity Canvas2D Renderer for Dice Chaos Compass v1.5 World Atlas Studio.
 *
 * Architecture:
 * 1. Cached Hybrid SDF Landmass + Ocean Plate (2-pass Chamfer SDF at crisp resolution):
 *    - Organic fractal coastlines + anti-aliased ink shoreline
 *    - 5 Coastal Effects: Concentric Ripples, Engraved Wave Lines, Ink Stipple, Lagoon Glow, Feudal Hatch
 *    - Ocean depth gradient, coastal stain, inner landmass relief vignette, and freshwater inland lakes
 *    - Seamless tiled paper & ocean textures + Land-Clipped Watercolor Biome Strokes
 * 2. Coastline-clipped Political Regions, Meandering Tapered Rivers, 7 Overland Trail & Sea Lane styles
 * 3. Windrose Rhumb Lines & Overland Hex / Square / Lat-Lon Grids (with optional hex-crawl coords)
 * 4. Y-sorted 2.5D World Symbols (with normal / sample_color / tint / rgb_channels shader support)
 * 5. Curved Arc Cartographic Labels & Hand-Inked Scroll / Banner / Ribbon / Plaque Cartouches
 * 6. Compass Rose, Calibrated Scale Bar (Miles / Km / Leagues), Sub-Map Pins & 6 Ornamental Map Frames
 */

import { getProcessedTexture, getRecolorCacheKey } from "@/engine/colorShader";
import { buildDmNoteNumberMap, drawDmNotePinCanvas } from "@/engine/dmNoteMeta";
import { hasWallSegmentCurves, sampleWallPoints } from "@/engine/geometry";
import {
  DEFAULT_GHOST_OPTIONS,
  getOnionSkinReferenceLevel,
  getPrimaryWorldLayerId,
  getWorldDataForLevel,
  hexToRgbTriplet,
  resolveGhostTintHex,
  resolveWorldLayerBand,
  resolveWorldOverlayLayerId,
  type GhostBlueprintOptions,
  type GhostLabelDensity,
} from "@/engine/layerMeta";
import {
  getMorphedObjectCanvas,
  getObjectMorphLocalBounds,
  hasActiveObjectMorph,
} from "@/engine/objectMorphEngine";
import {
  resolveAssetUrl,
  texturePool,
  type RenderOptions,
  type WorldViewportCells,
} from "@/engine/sceneRenderer";
import {
  buildMeanderingRiverGeometry,
  decodeMaskB64Cached,
  isPointOnLand,
  unionWorldGridDirtyRects,
  type LiveWorldSculptSession,
  type WorldGridDirtyRect,
} from "@/engine/worldEngine";
import type {
  DcMapDocument,
  DmNotePin,
  MapLevel,
  ObjectStamp,
  Point2D,
  VaultAsset,
  WorldBiomeBlendMode,
  WorldBiomeStroke,
  WorldLabel,
  WorldMapData,
  WorldOverlayKind,
  WorldRegion,
  WorldRiver,
  WorldTrail,
} from "@/types/map";

export function resolveWorldLayerCompositeOp(blendMode?: string): GlobalCompositeOperation {
  switch (blendMode) {
    case "multiply":
      return "multiply";
    case "screen":
      return "screen";
    case "overlay":
      return "overlay";
    case "add":
      return "lighter";
    case "darken":
      return "darken";
    default:
      return "source-over";
  }
}

// ---------------------------------------------------------------------------
// Fast Tileable 256x256 Deterministic Value-Noise LUT (built once)
// ---------------------------------------------------------------------------

const NOISE_LUT_SIZE = 256;
let noiseLut: Float32Array | null = null;

function getNoiseLut(): Float32Array {
  if (noiseLut) return noiseLut;
  const lut = new Float32Array(NOISE_LUT_SIZE * NOISE_LUT_SIZE);
  // Tileable coarse + fine smooth value noise
  const hash = (x: number, y: number, s: number) => {
    const wx = ((x % 32) + 32) % 32;
    const wy = ((y % 32) + 32) % 32;
    let n = Math.imul(wx, 374761393) + Math.imul(wy, 668265263) + Math.imul(s, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const samplePeriodic = (u: number, v: number, freq: number, seed: number) => {
    const x = u * freq;
    const y = v * freq;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const wrap = (k: number) => ((k % freq) + freq) % freq;
    const a = hash(wrap(ix), wrap(iy), seed);
    const b = hash(wrap(ix + 1), wrap(iy), seed);
    const c = hash(wrap(ix), wrap(iy + 1), seed);
    const d = hash(wrap(ix + 1), wrap(iy + 1), seed);
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  };

  for (let y = 0; y < NOISE_LUT_SIZE; y++) {
    const v = y / NOISE_LUT_SIZE;
    for (let x = 0; x < NOISE_LUT_SIZE; x++) {
      const u = x / NOISE_LUT_SIZE;
      const n1 = samplePeriodic(u, v, 8, 101);
      const n2 = samplePeriodic(u, v, 16, 202);
      const n3 = samplePeriodic(u, v, 32, 303);
      lut[y * NOISE_LUT_SIZE + x] = n1 * 0.52 + n2 * 0.31 + n3 * 0.17;
    }
  }
  noiseLut = lut;
  return lut;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = (hex || "#888888").replace("#", "").trim();
  const full = c.length === 3 ? c.split("").map((ch) => ch + ch).join("") : c;
  const n = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(n)) return [140, 140, 140];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---------------------------------------------------------------------------
// Continuous Zoom-Invariant World-Space Noise & Bicubic Heightfield Sampling
// ---------------------------------------------------------------------------

function sampleLutBilinear(lut: Float32Array, u: number, v: number): number {
  const ix = Math.floor(u);
  const iy = Math.floor(v);
  const fx = u - ix;
  const fy = v - iy;
  const x0 = ix & 255;
  const y0 = iy & 255;
  const x1 = (x0 + 1) & 255;
  const y1 = (y0 + 1) & 255;
  const r0 = y0 << 8;
  const r1 = y1 << 8;
  const a = lut[r0 + x0];
  const b = lut[r0 + x1];
  const c = lut[r1 + x0];
  const d = lut[r1 + x1];
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

export function sampleGridBicubic(
  arr: Uint8Array,
  gridW: number,
  gridH: number,
  gx: number,
  gy: number,
): number {
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;

  const x0 = ix > 0 ? ix - 1 : 0;
  const x1 = ix < 0 ? 0 : ix >= gridW ? gridW - 1 : ix;
  const x2 = ix + 1 < gridW ? (ix + 1 < 0 ? 0 : ix + 1) : gridW - 1;
  const x3 = ix + 2 < gridW ? (ix + 2 < 0 ? 0 : ix + 2) : gridW - 1;

  const ry0 = (iy > 0 ? iy - 1 : 0) * gridW;
  const ry1 = (iy < 0 ? 0 : iy >= gridH ? gridH - 1 : iy) * gridW;
  const ry2 = (iy + 1 < gridH ? (iy + 1 < 0 ? 0 : iy + 1) : gridH - 1) * gridW;
  const ry3 = (iy + 2 < gridH ? (iy + 2 < 0 ? 0 : iy + 2) : gridH - 1) * gridW;

  const fx2 = fx * fx;
  const fx3 = fx2 * fx;
  const wx0 = 0.5 * (-fx + 2 * fx2 - fx3);
  const wx1 = 0.5 * (2 - 5 * fx2 + 3 * fx3);
  const wx2 = 0.5 * (fx + 4 * fx2 - 3 * fx3);
  const wx3 = 0.5 * (-fx2 + fx3);

  const r0 = arr[ry0 + x0] * wx0 + arr[ry0 + x1] * wx1 + arr[ry0 + x2] * wx2 + arr[ry0 + x3] * wx3;
  const r1 = arr[ry1 + x0] * wx0 + arr[ry1 + x1] * wx1 + arr[ry1 + x2] * wx2 + arr[ry1 + x3] * wx3;
  const r2 = arr[ry2 + x0] * wx0 + arr[ry2 + x1] * wx1 + arr[ry2 + x2] * wx2 + arr[ry2 + x3] * wx3;
  const r3 = arr[ry3 + x0] * wx0 + arr[ry3 + x1] * wx1 + arr[ry3 + x2] * wx2 + arr[ry3 + x3] * wx3;

  const fy2 = fy * fy;
  const fy3 = fy2 * fy;
  const out =
    r0 * (0.5 * (-fy + 2 * fy2 - fy3)) +
    r1 * (0.5 * (2 - 5 * fy2 + 3 * fy3)) +
    r2 * (0.5 * (fy + 4 * fy2 - 3 * fy3)) +
    r3 * (0.5 * (-fy2 + fy3));
  return out < 0 ? 0 : out > 255 ? 255 : out;
}

// ---------------------------------------------------------------------------
// Cached Viewport-Adaptive Infinite-Zoom Hybrid SDF Landmass + Ocean + Biome Plate
// ---------------------------------------------------------------------------

interface CachedWorldBasePlate {
  key: string;
  docSig: string;
  /** Pure heightmap + freshwater + seaLevel + roughness + seed signature (0ms SDF reuse across ALL theme/coastline sliders!) */
  topoSig: string;
  /** Core ocean/land substrate signature excluding pure Step 5e shore overlays (Beach Tint, Shore Halo, Edge Stain, Coast Ink) */
  coreSubstrateSig: string;
  /** Pure Step 5e shoreline overlay signature (rebuilt in ~2-4ms from cached SDF!) */
  shoreOverlaySig: string;
  /** Step 5d land paper texture signature */
  bakedLandTexSig: string;
  /** Full geography + base-plate theme signature (excludes biomeStrokes, biomeRaster & post-plate print/vignette!) */
  geoSig: string;
  /** Bounds + resolution key matching the cached Geo Substrate */
  geoBoundsKey: string;
  fastInteractive: boolean;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  width: number;
  height: number;
  pxPerCell: number;
  plateCanvas: HTMLCanvasElement;
  landMaskCanvas: HTMLCanvasElement;
  /** Cached Steps 1-4 (SDF ocean, hillshade, base land paper color, tiled ocean texture) — 0ms reuse on paint/erase/shore-overlay! */
  substrateCanvas: HTMLCanvasElement;
  /** Cached inner coastal & lake bank stain (pre-rendered from SDF) */
  coastStainCanvas: HTMLCanvasElement;
  /** Cached sunlit inner beach-line tint glaze (pre-rendered from SDF) */
  coastBeachCanvas: HTMLCanvasElement;
  /** Cached post-texture water-side luminous shallow beach halo (composited AFTER Step 4 ocean texture!) */
  coastShoreHaloCanvas: HTMLCanvasElement;
  /** Cached razor-sharp coastline & lake-rim ink (pre-rendered from SDF) */
  coastInkCanvas: HTMLCanvasElement;
  hasCoastStain: boolean;
  hasCoastBeach: boolean;
  hasCoastShoreHalo: boolean;
  /** Cached SDF arrays owned by this plate so theme/shoreline sliders incur 0ms heightmap + 0ms SDF! */
  sdfLandBin: Uint8Array;
  sdfFwBin: Uint8Array;
  sdfDOut: Uint16Array;
  sdfDIn: Uint16Array;
  sdfDFw: Uint16Array;
  sdfDFwOut: Uint16Array;
  sdfHasFw: boolean;
  /** Cached pre-paper/pre-ink painted state (substrate + biomeRaster + biomeStrokes[0..N-1]) */
  preOverlayPaintCanvas: HTMLCanvasElement;
  /** Cached post-land-paper state (preOverlayPaintCanvas + Step 5d land texture) so shoreline sliders skip all biomes & paper! */
  bakedPaperCanvas: HTMLCanvasElement;
  bakedRasterSig: string;
  bakedStrokeRefs: WorldBiomeStroke[];
  bakedStrokeSigs: string[];
  bakedHasBothStroke: boolean;
}

export interface ActiveWorldLandMask {
  docId: string;
  landMaskCanvas: HTMLCanvasElement;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface CachedWorldForegroundLayer {
  canvas: HTMLCanvasElement;
  docId: string;
  layersRef: DcMapDocument["layers"];
  regionsRef: WorldMapData["regions"];
  riversRef: WorldMapData["rivers"];
  trailsRef: WorldMapData["trails"];
  labelsRef: WorldMapData["labels"];
  overlaysRef: WorldMapData["overlays"];
  pinsRef: WorldMapData["subMapPins"];
  /** Foreground-only theme signature (excludes coastline, beach tint, shore halo, ocean & grain sliders so 2,500+ symbols stay 0.3ms cached!) */
  fgThemeSig: string;
  /** Overhead Atmospheric Fog/Mist signature (updates foreground cache immediately when Fog/Mist strokes change!) */
  atmoSig: string;
  dmView: boolean;
  showGrid: boolean;
  regionsVisible: boolean;
  riversVisible: boolean;
  labelsVisible: boolean;
  trailsVisible: boolean;
  atmoVisible: boolean;
  selectedId: string | null;
  dmPinDisplayStyle: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  ppc: number;
  dpr: number;
  width: number;
  height: number;
}

let cachedOverviewPlate: CachedWorldBasePlate | null = null;
let cachedDetailPlate: CachedWorldBasePlate | null = null;
let cachedInteractivePlate: CachedWorldBasePlate | null = null;
let worldFullPlateBuildCount = 0;
let liveSculptPlate: CachedWorldBasePlate | null = null;
let liveSculptDocId = "";
let lastRenderedWorldPlate: CachedWorldBasePlate | null = null;
let lastRenderedWorldDocId = "";
let cachedWorldForeground: CachedWorldForegroundLayer | null = null;

interface WorldSculptTransitionRecord {
  prevTopoSig: string;
  nextTopoSig: string;
  prevMaskSig: string;
  nextMaskSig: string;
  dirtyCells: WorldGridDirtyRect;
}
const recentSculptTransitions: WorldSculptTransitionRecord[] = [];
const MAX_SCULPT_TRANSITIONS = 24;

function recordWorldSculptTransition(rec: WorldSculptTransitionRecord): void {
  recentSculptTransitions.push(rec);
  if (recentSculptTransitions.length > MAX_SCULPT_TRANSITIONS) {
    recentSculptTransitions.shift();
  }
}

function resolveDirtyCellsBetweenTopoSigs(
  fromTopoSig: string,
  toTopoSig: string,
): WorldGridDirtyRect | null {
  if (!fromTopoSig || fromTopoSig === toTopoSig) return null;
  let cur = fromTopoSig;
  let acc: WorldGridDirtyRect | null = null;
  let hops = 0;
  for (let i = 0; i < recentSculptTransitions.length; i++) {
    const tr = recentSculptTransitions[i];
    if (tr.prevTopoSig === cur) {
      acc = unionWorldGridDirtyRects(acc, tr.dirtyCells);
      cur = tr.nextTopoSig;
      hops++;
      if (cur === toTopoSig) return acc;
      if (hops > MAX_SCULPT_TRANSITIONS) break;
    }
  }
  return null;
}

function resolveDirtyCellsBetweenMaskSigs(
  fromMaskSig: string,
  toMaskSig: string,
): WorldGridDirtyRect | null {
  if (!fromMaskSig || fromMaskSig === toMaskSig) return null;
  let cur = fromMaskSig;
  let acc: WorldGridDirtyRect | null = null;
  let hops = 0;
  for (let i = 0; i < recentSculptTransitions.length; i++) {
    const tr = recentSculptTransitions[i];
    if (tr.prevMaskSig === cur) {
      acc = unionWorldGridDirtyRects(acc, tr.dirtyCells);
      cur = tr.nextMaskSig;
      hops++;
      if (cur === toMaskSig) return acc;
      if (hops > MAX_SCULPT_TRANSITIONS) break;
    }
  }
  return null;
}

interface CachedLayerCanvasSlot {
  key: string;
  topoSig: string;
  geoBoundsKey: string;
  contentSig: string;
  canvas: HTMLCanvasElement;
}
interface CachedAtmoMistRun {
  blend: NonNullable<WorldBiomeStroke["blendMode"]>;
  canvas: HTMLCanvasElement;
}
interface CachedAtmoLayerSlot {
  key: string;
  runs: CachedAtmoMistRun[];
  pool: HTMLCanvasElement[];
}
const regionLayerCache = new Map<string, CachedLayerCanvasSlot>();
const riverLayerCache = new Map<string, CachedLayerCanvasSlot>();
const trailCorridorLayerCache = new Map<string, CachedLayerCanvasSlot>();
const atmoMistLayerCache = new Map<string, CachedAtmoLayerSlot>();
let scratchTrailCorridorBucketCanvas: HTMLCanvasElement | null = null;
let scratchAtmoMistStrokeCanvas: HTMLCanvasElement | null = null;
let cachedWorldGhostContour: { key: string; canvas: HTMLCanvasElement } | null = null;
const MAX_WORLD_LAYER_CACHE_SLOTS = 16;

function getOrCreateLayerCanvasSlot(
  cache: Map<string, CachedLayerCanvasSlot>,
  slotId: string,
  w: number,
  h: number,
): CachedLayerCanvasSlot {
  let slot = cache.get(slotId);
  if (!slot) {
    if (cache.size >= MAX_WORLD_LAYER_CACHE_SLOTS) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    slot = { key: "", topoSig: "", geoBoundsKey: "", contentSig: "", canvas: cv };
    cache.set(slotId, slot);
  } else if (slot.canvas.width !== w || slot.canvas.height !== h) {
    slot.canvas.width = w;
    slot.canvas.height = h;
    slot.key = "";
    slot.topoSig = "";
    slot.geoBoundsKey = "";
    slot.contentSig = "";
  }
  return slot;
}
let scratchPaintOverlayCanvas: HTMLCanvasElement | null = null;
let scratchOceanImgData: ImageData | null = null;
let scratchLandMaskImgData: ImageData | null = null;
let scratchCoastInkImgData: ImageData | null = null;
let scratchCoastStainImgData: ImageData | null = null;
let scratchCoastBeachImgData: ImageData | null = null;
let scratchCoastShoreHaloImgData: ImageData | null = null;
let cachedGranulationCanvas: HTMLCanvasElement | null = null;
let cachedDryBrushCanvas: HTMLCanvasElement | null = null;
let cachedPaperUnifyCanvas: HTMLCanvasElement | null = null;

/**
 * Exposes the active cached world plate's crisp landmass alpha mask so MapCanvas
 * can clip live biome paint & eraser previews strictly to land/ocean at 60 FPS!
 */
export function getActiveWorldLandMask(docId: string): ActiveWorldLandMask | null {
  const plate = lastRenderedWorldPlate;
  if (!plate || lastRenderedWorldDocId !== docId) return null;
  if (!plate.landMaskCanvas || plate.landMaskCanvas.width <= 0 || plate.landMaskCanvas.height <= 0) {
    return null;
  }
  return {
    docId,
    landMaskCanvas: plate.landMaskCanvas,
    x0: plate.x0,
    y0: plate.y0,
    x1: plate.x1,
    y1: plate.y1,
  };
}

export interface ResolvedWorldPrintProfile {
  master: number;
  tooth: number;
  inkAbsorb: number;
  grounding: number;
  trailWobble: number;
  labelBlend: number;
  printOverOverlays: boolean;
}

/**
 * Resolves effective 0..1 physical print-on-paper parameters from WorldThemeConfig.
 * Keeps symbolPaperIntegration === 0 strictly crisp-digital for backward compatibility,
 * while scaling all 5 tactile channels harmoniously as Master Print Integration increases.
 */
export function resolveWorldPrintProfile(theme: WorldMapData["theme"]): ResolvedWorldPrintProfile {
  const master = Math.max(0, Math.min(1, theme.symbolPaperIntegration ?? 0));
  if (master <= 0.005) {
    return {
      master: 0,
      tooth: 0,
      inkAbsorb: 0,
      grounding: 0,
      trailWobble: 0,
      labelBlend: 0,
      printOverOverlays: theme.printOverOverlays !== false,
    };
  }
  const clamp01 = (v: number | undefined, fallback: number) =>
    Math.max(0, Math.min(1, v ?? fallback));
  return {
    master,
    tooth: master * clamp01(theme.paperToothEmboss, 0.85),
    inkAbsorb: master * clamp01(theme.inkAbsorptionStrength, 0.78),
    grounding: master * clamp01(theme.symbolGroundingStrength, 0.76),
    trailWobble: master * clamp01(theme.trailHandInkedStrength, 0.58),
    labelBlend: master * clamp01(theme.labelPrintBlendStrength, 0.72),
    printOverOverlays: theme.printOverOverlays !== false,
  };
}

interface DerivedPaperPrintMaps {
  toothCanvas: HTMLCanvasElement;
  veilCanvas: HTMLCanvasElement;
}

const derivedPaperMapsCache = new WeakMap<CanvasImageSource, DerivedPaperPrintMaps>();
const unifyPatCache = new WeakMap<
  CanvasRenderingContext2D,
  {
    src: CanvasImageSource;
    toothPat: CanvasPattern | null;
    veilPat: CanvasPattern | null;
  }
>();

/**
 * Computes once-per-texture GPU-fast 512x512 seamless tiles derived directly from the active
 * land paper texture:
 *  1. toothCanvas: High-pass neutral-gray (128) tactile fiber & cold-press dimple relief map
 *     (embosses over symbols, paths, labels, and frames via overlay/soft-light with ZERO hue/luma shift).
 *  2. veilCanvas: Highlight-normalized warm vellum fiber multiply veil so pure #FFFFFF highlights
 *     on clouds, castles, legend plaques, and borders absorb warm antique parchment fibers.
 */
function getDerivedPaperPrintMaps(paperSrc: CanvasImageSource): DerivedPaperPrintMaps | null {
  const cached = derivedPaperMapsCache.get(paperSrc);
  if (cached) return cached;
  if (typeof document === "undefined") return null;

  const S = 512;
  const srcCan = document.createElement("canvas");
  srcCan.width = S;
  srcCan.height = S;
  const sctx = srcCan.getContext("2d", { willReadFrequently: true });
  if (!sctx) return null;
  try {
    sctx.drawImage(paperSrc, 0, 0, S, S);
  } catch {
    return null;
  }

  let data: Uint8ClampedArray;
  try {
    data = sctx.getImageData(0, 0, S, S).data;
  } catch {
    return null;
  }

  const total = S * S;
  const lum = new Float32Array(total);
  const histR = new Uint32Array(256);
  const histG = new Uint32Array(256);
  const histB = new Uint32Array(256);
  for (let i = 0; i < total; i++) {
    const p4 = i * 4;
    const r = data[p4];
    const g = data[p4 + 1];
    const b = data[p4 + 2];
    lum[i] = r * 0.299 + g * 0.587 + b * 0.114;
    histR[r]++;
    histG[g]++;
    histB[b]++;
  }

  const pct92 = (hist: Uint32Array): number => {
    const target = Math.floor(total * 0.92);
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= target) return Math.max(145, v);
    }
    return 220;
  };
  const hiR = pct92(histR);
  const hiG = pct92(histG);
  const hiB = pct92(histB);

  // Fast toroidal 2-pass separable box blur (radius 6 => 13px local mean) for crisp high-pass tooth extraction
  const rad = 6;
  const invSpan = 1 / (rad * 2 + 1);
  const tmp = new Float32Array(total);
  const blur = new Float32Array(total);
  const mask = S - 1;
  for (let y = 0; y < S; y++) {
    const row = y * S;
    let sum = 0;
    for (let k = -rad; k <= rad; k++) sum += lum[row + (k & mask)];
    for (let x = 0; x < S; x++) {
      tmp[row + x] = sum * invSpan;
      sum += lum[row + ((x + rad + 1) & mask)] - lum[row + ((x - rad) & mask)];
    }
  }
  for (let x = 0; x < S; x++) {
    let sum = 0;
    for (let k = -rad; k <= rad; k++) sum += tmp[(k & mask) * S + x];
    for (let y = 0; y < S; y++) {
      blur[y * S + x] = sum * invSpan;
      sum += tmp[((y + rad + 1) & mask) * S + x] - tmp[((y - rad) & mask) * S + x];
    }
  }

  const toothCanvas = document.createElement("canvas");
  toothCanvas.width = S;
  toothCanvas.height = S;
  const tctx = toothCanvas.getContext("2d");
  const veilCanvas = document.createElement("canvas");
  veilCanvas.width = S;
  veilCanvas.height = S;
  const vctx = veilCanvas.getContext("2d");
  if (!tctx || !vctx) return null;

  const toothImg = tctx.createImageData(S, S);
  const td = toothImg.data;
  const veilImg = vctx.createImageData(S, S);
  const vd = veilImg.data;

  for (let i = 0; i < total; i++) {
    const p4 = i * 4;
    // High-pass paper fiber & cold-press tooth strictly centered on 128 gray
    const hp = (lum[i] - blur[i]) * 2.85;
    const tv = hp < -80 ? 48 : hp > 82 ? 210 : Math.round(128 + hp);
    td[p4] = tv;
    td[p4 + 1] = tv;
    td[p4 + 2] = tv > 2 ? tv - 2 : 0;
    td[p4 + 3] = 255;

    // Highlight-normalized warm vellum fiber multiply veil (white-point -> warm #F5EFE0, fibers dip to ~#C6B99C)
    const nr = (data[p4] / hiR) * 246;
    const ng = (data[p4 + 1] / hiG) * 240;
    const nb = (data[p4 + 2] / hiB) * 226;
    vd[p4] = nr < 176 ? 176 : nr > 251 ? 251 : Math.round(nr);
    vd[p4 + 1] = ng < 170 ? 170 : ng > 246 ? 246 : Math.round(ng);
    vd[p4 + 2] = nb < 154 ? 154 : nb > 236 ? 236 : Math.round(nb);
    vd[p4 + 3] = 255;
  }

  tctx.putImageData(toothImg, 0, 0);
  vctx.putImageData(veilImg, 0, 0);
  const maps: DerivedPaperPrintMaps = { toothCanvas, veilCanvas };
  derivedPaperMapsCache.set(paperSrc, maps);
  return maps;
}

function getNeutralPaperUnifyCanvas(): HTMLCanvasElement | null {
  if (cachedPaperUnifyCanvas) return cachedPaperUnifyCanvas;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = NOISE_LUT_SIZE;
  c.height = NOISE_LUT_SIZE;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(NOISE_LUT_SIZE, NOISE_LUT_SIZE);
  const d = img.data;
  const lut = getNoiseLut();
  for (let y = 0; y < NOISE_LUT_SIZE; y++) {
    for (let x = 0; x < NOISE_LUT_SIZE; x++) {
      const coarse = lut[y * NOISE_LUT_SIZE + x];
      const fine = lut[((y * 3) & 255) * NOISE_LUT_SIZE + ((x * 3) & 255)];
      const v = Math.max(0, Math.min(255, Math.round(128 + (coarse * 0.55 + fine * 0.45 - 0.5) * 68)));
      const p4 = (y * NOISE_LUT_SIZE + x) * 4;
      d[p4] = v;
      d[p4 + 1] = Math.max(0, v - 2);
      d[p4 + 2] = Math.max(0, v - 6);
      d[p4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  cachedPaperUnifyCanvas = c;
  return c;
}

function getGranulationPatternCanvas(): HTMLCanvasElement | null {
  if (cachedGranulationCanvas) return cachedGranulationCanvas;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = NOISE_LUT_SIZE;
  c.height = NOISE_LUT_SIZE;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(NOISE_LUT_SIZE, NOISE_LUT_SIZE);
  const d = img.data;
  const lut = getNoiseLut();
  for (let y = 0; y < NOISE_LUT_SIZE; y++) {
    for (let x = 0; x < NOISE_LUT_SIZE; x++) {
      const coarse = lut[y * NOISE_LUT_SIZE + x];
      const fine = lut[((y * 3) & 255) * NOISE_LUT_SIZE + ((x * 3) & 255)];
      const tooth = coarse * 0.52 + fine * 0.48;
      // Remove pigment cleanly in paper valleys so rag texture & watercolor pooling emerge!
      const cut = tooth < 0.5 ? Math.pow((0.5 - tooth) * 2.0, 1.05) * 205 : 0;
      const p4 = (y * NOISE_LUT_SIZE + x) * 4;
      d[p4] = 0;
      d[p4 + 1] = 0;
      d[p4 + 2] = 0;
      d[p4 + 3] = cut > 255 ? 255 : Math.round(cut);
    }
  }
  ctx.putImageData(img, 0, 0);
  cachedGranulationCanvas = c;
  return c;
}

function getDryBrushPatternCanvas(): HTMLCanvasElement | null {
  if (cachedDryBrushCanvas) return cachedDryBrushCanvas;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = NOISE_LUT_SIZE;
  c.height = NOISE_LUT_SIZE;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(NOISE_LUT_SIZE, NOISE_LUT_SIZE);
  const d = img.data;
  const lut = getNoiseLut();
  for (let y = 0; y < NOISE_LUT_SIZE; y++) {
    for (let x = 0; x < NOISE_LUT_SIZE; x++) {
      const s1 = sampleLutBilinear(lut, x * 0.5 + y * 0.125, y * 2.5);
      const s2 = sampleLutBilinear(lut, x * 2.25 - y * 0.25, y * 0.75);
      const grain = lut[((y * 4) & 255) * NOISE_LUT_SIZE + ((x * 4) & 255)];
      const bristle = s1 * 0.48 + s2 * 0.28 + grain * 0.24;
      const cut = bristle < 0.56 ? Math.min(242, Math.pow((0.58 - bristle) * 2.25, 1.1) * 240) : 0;
      const p4 = (y * NOISE_LUT_SIZE + x) * 4;
      d[p4] = 0;
      d[p4 + 1] = 0;
      d[p4 + 2] = 0;
      d[p4 + 3] = Math.round(cut);
    }
  }
  ctx.putImageData(img, 0, 0);
  cachedDryBrushCanvas = c;
  return c;
}

export function getCachedWorldOverviewCanvas(): HTMLCanvasElement | null {
  return cachedOverviewPlate?.plateCanvas ?? null;
}

// Pooled SDF typed buffers so plate rebuilds during sculpt/zoom incur ZERO GC spikes!
let poolCapacity = 0;
let poolLandBin = new Uint8Array(0);
let poolFwBin = new Uint8Array(0);
let poolDOut = new Uint16Array(0);
let poolDIn = new Uint16Array(0);
let poolDFw = new Uint16Array(0);
let poolDFwOut = new Uint16Array(0);

function acquireSdfPools(totalPx: number) {
  if (totalPx > poolCapacity) {
    poolCapacity = totalPx;
    poolLandBin = new Uint8Array(totalPx);
    poolFwBin = new Uint8Array(totalPx);
    poolDOut = new Uint16Array(totalPx);
    poolDIn = new Uint16Array(totalPx);
    poolDFw = new Uint16Array(totalPx);
    poolDFwOut = new Uint16Array(totalPx);
  } else {
    poolLandBin.fill(0, 0, totalPx);
    poolFwBin.fill(0, 0, totalPx);
  }
  return {
    landBin: poolLandBin,
    fwBin: poolFwBin,
    dOut: poolDOut,
    dIn: poolDIn,
    dFw: poolDFw,
    dFwOut: poolDFwOut,
  };
}

// Cached WeakMaps & LRU meshes so pan/zoom & slider frames NEVER re-stringify themes, re-sort 2,500+ symbols, or rebuild SDFs!
// Excludes all post-plate fields (Physical Print Integration, Paper Vignette, Edge Patina, Fonts, Frame & Label Colors)
// so scrubbing those sliders updates at instant 60 FPS with 0ms plate rebuild!
const themeSigCache = new WeakMap<WorldMapData["theme"], string>();
const coreSubstrateThemeSigCache = new WeakMap<WorldMapData["theme"], string>();
const shoreOverlayThemeSigCache = new WeakMap<WorldMapData["theme"], string>();
const fgThemeSigCache = new WeakMap<WorldMapData["theme"], string>();

export function getWorldBasePlateThemeSig(theme: WorldMapData["theme"]): string {
  let sig = themeSigCache.get(theme);
  if (!sig) {
    const {
      symbolPaperIntegration: _sp,
      paperToothEmboss: _pt,
      inkAbsorptionStrength: _ia,
      symbolGroundingStrength: _sg,
      trailHandInkedStrength: _th,
      labelPrintBlendStrength: _lp,
      printOverOverlays: _po,
      vignetteStrength: _vs,
      vignetteColorHex: _vc,
      paperEdgePatinaStrength: _ep,
      fontFamilyDisplay: _fd,
      fontFamilyBody: _fb,
      labelColorHex: _lc,
      labelOutlineHex: _lo,
      frameStyle: _fs,
      frameColorHex: _fc,
      defaultTrailColorHex: _dt,
      ...plateTheme
    } = theme;
    sig = JSON.stringify(plateTheme);
    themeSigCache.set(theme, sig);
  }
  return sig;
}

/**
 * Pure Step 5e Shoreline Overlay signature (Beach Tint, Shore Halo, Coast Edge Stain, Coastline Ink & Lake Rim).
 * Rebuilt in ~2-4ms from the plate's cached SDF with ZERO heightmap, ZERO SDF, ZERO ocean shade, and ZERO biome rebuild!
 */
export function getWorldShoreOverlaySig(theme: WorldMapData["theme"]): string {
  let sig = shoreOverlayThemeSigCache.get(theme);
  if (!sig) {
    sig = [
      theme.coastalBeachTintHex ?? "",
      (theme.coastalBeachTintStrength ?? 0).toFixed(3),
      (theme.coastalBeachTintWidth ?? 1).toFixed(3),
      theme.coastalShoreHaloHex ?? "",
      (theme.coastalShoreHaloStrength ?? 0).toFixed(3),
      (theme.coastalShoreHaloWidth ?? 1).toFixed(3),
      theme.coastalInnerStainHex ?? theme.oceanStainHex ?? "",
      (theme.coastalInnerStainStrength ?? 0).toFixed(3),
      (theme.coastalInnerStainWidth ?? 1).toFixed(3),
      theme.coastlineInkHex,
      theme.coastlineWidthPx.toFixed(2),
      theme.freshwaterRimHex,
      theme.coastalVignetteStrength.toFixed(3),
    ].join("|");
    shoreOverlayThemeSigCache.set(theme, sig);
  }
  return sig;
}

function getWorldCoreSubstrateThemeSig(theme: WorldMapData["theme"]): string {
  let sig = coreSubstrateThemeSigCache.get(theme);
  if (!sig) {
    const {
      symbolPaperIntegration: _sp,
      paperToothEmboss: _pt,
      inkAbsorptionStrength: _ia,
      symbolGroundingStrength: _sg,
      trailHandInkedStrength: _th,
      labelPrintBlendStrength: _lp,
      printOverOverlays: _po,
      vignetteStrength: _vs,
      vignetteColorHex: _vc,
      paperEdgePatinaStrength: _ep,
      fontFamilyDisplay: _fd,
      fontFamilyBody: _fb,
      labelColorHex: _lc,
      labelOutlineHex: _lo,
      frameStyle: _fs,
      frameColorHex: _fc,
      defaultTrailColorHex: _dt,
      // Exclude pure Step 5e shoreline overlays & Step 5d land texture params!
      coastalBeachTintHex: _btHex,
      coastalBeachTintStrength: _btStr,
      coastalBeachTintWidth: _btW,
      coastalShoreHaloHex: _shHex,
      coastalShoreHaloStrength: _shStr,
      coastalShoreHaloWidth: _shW,
      coastalInnerStainHex: _isHex,
      coastalInnerStainStrength: _isStr,
      coastalInnerStainWidth: _isW,
      coastlineInkHex: _ciHex,
      coastlineWidthPx: _ciW,
      landTextureAssetId: _ltId,
      landTextureScale: _ltSc,
      landTextureStrength: _ltStr,
      ...coreTheme
    } = theme;
    sig = JSON.stringify(coreTheme);
    coreSubstrateThemeSigCache.set(theme, sig);
  }
  return sig;
}

/**
 * Foreground-only theme signature (controls Rhumb Lines, Trails, Grid, Symbols, Labels, Compass, Scale Bar, Legend & Frame).
 * Strictly excludes coastline, beach tint, shore halo, ocean & paper grain fields so scrubbing those sliders keeps
 * 2,500+ symbols & 240+ labels cached at 0.3ms!
 */
export function getWorldForegroundThemeSig(theme: WorldMapData["theme"]): string {
  let sig = fgThemeSigCache.get(theme);
  if (!sig) {
    sig = [
      theme.fontFamilyDisplay,
      theme.fontFamilyBody,
      theme.labelColorHex,
      theme.labelOutlineHex,
      theme.frameStyle,
      theme.frameColorHex,
      theme.vignetteStrength.toFixed(3),
      theme.vignetteColorHex ?? "",
      (theme.paperEdgePatinaStrength ?? 0).toFixed(3),
      theme.defaultTrailColorHex,
      theme.landBaseColorHex,
      (theme.symbolPaperIntegration ?? 0).toFixed(3),
      (theme.paperToothEmboss ?? 0.85).toFixed(3),
      (theme.inkAbsorptionStrength ?? 0.78).toFixed(3),
      (theme.symbolGroundingStrength ?? 0.76).toFixed(3),
      (theme.trailHandInkedStrength ?? 0.52).toFixed(3),
      (theme.labelPrintBlendStrength ?? 0.66).toFixed(3),
      theme.printOverOverlays === false ? "0" : "1",
    ].join("|");
    fgThemeSigCache.set(theme, sig);
  }
  return sig;
}

function getThemeSig(theme: WorldMapData["theme"]): string {
  return getWorldBasePlateThemeSig(theme);
}

interface CachedRiverGeometry {
  geom: ReturnType<typeof buildMeanderingRiverGeometry>;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
interface CachedRiverShoreState {
  geomKey: string;
  maskSig: string;
  shoreIdx: number;
  enteredWater: boolean;
  startsInWater: boolean;
}
const riverGeomCache = new Map<string, CachedRiverGeometry>();
const riverShoreCache = new Map<string, CachedRiverShoreState>();
const MAX_RIVER_CACHE = 512;
let riverGeomBuildCount = 0;
let riverShoreEvalCount = 0;

export function getWorldRiverCacheStats(): {
  geomBuildCount: number;
  shoreEvalCount: number;
  geomCacheSize: number;
  shoreCacheSize: number;
} {
  return {
    geomBuildCount: riverGeomBuildCount,
    shoreEvalCount: riverShoreEvalCount,
    geomCacheSize: riverGeomCache.size,
    shoreCacheSize: riverShoreCache.size,
  };
}

export function resetWorldRiverCacheStats(): void {
  riverGeomBuildCount = 0;
  riverShoreEvalCount = 0;
}

interface SortedSymbolEntry {
  layerId: string;
  obj: ObjectStamp;
  layerOpacity: number;
  layerBlendMode: string;
  layerIdx: number;
}
interface SortedRealmSymbols {
  underlay: SortedSymbolEntry[];
  mainAndOverhead: SortedSymbolEntry[];
  byLayerId: Map<string, SortedSymbolEntry[]>;
}
const sortedSymbolsCache = new WeakMap<
  DcMapDocument["layers"],
  Map<string, { dm: SortedRealmSymbols; player: SortedRealmSymbols }>
>();
const ghostLabelPriorityCache = new WeakMap<WorldLabel[], WorldLabel[]>();
const trailSampleCache = new WeakMap<Point2D[], { key: string; pts: Point2D[] }>();

// Exact O(1)-cached full-string content hash for heightmap / freshwater base64 masks so ANY interior sculpt
// immediately invalidates world base plates and river caches (even though fixed-grid base64 length never changes!).
const maskSigCache = new Map<string, string>();
const MAX_MASK_SIG_CACHE = 64;
export function getMaskContentSig(b64: string | undefined): string {
  if (!b64) return "none";
  const cached = maskSigCache.get(b64);
  if (cached !== undefined) return cached;
  let h1 = 2166136261 >>> 0;
  let h2 = 374761393 >>> 0;
  const len = b64.length;
  for (let i = 0; i < len; i++) {
    const c = b64.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    if ((i & 3) === 0) {
      h2 = Math.imul(h2 ^ (c + (i & 255)), 2246822519) >>> 0;
    }
  }
  const sig = `${len}:${h1.toString(36)}:${h2.toString(36)}`;
  if (maskSigCache.size >= MAX_MASK_SIG_CACHE) {
    const oldest = maskSigCache.keys().next().value;
    if (oldest !== undefined) maskSigCache.delete(oldest);
  }
  maskSigCache.set(b64, sig);
  return sig;
}

export function invalidateWorldRenderCache(): void {
  cachedOverviewPlate = null;
  cachedDetailPlate = null;
  cachedInteractivePlate = null;
  liveSculptPlate = null;
  liveSculptDocId = "";
  lastRenderedWorldPlate = null;
  lastRenderedWorldDocId = "";
  cachedWorldForeground = null;
  recentSculptTransitions.length = 0;
  regionLayerCache.clear();
  riverLayerCache.clear();
  trailCorridorLayerCache.clear();
  atmoMistLayerCache.clear();
  cachedWorldGhostContour = null;
  riverGeomCache.clear();
  riverShoreCache.clear();
}

/**
 * Pure landmass/freshwater topology signature (heightmap + freshwater + seaLevel + coastlineRoughness + seed).
 * Unchanged across ALL theme, ocean, coastline, beach-tint, shore-halo, shadow, and biome edits -> 0ms SDF rebuild!
 */
export function getWorldTopologySig(docId: string, world: WorldMapData): string {
  return [
    docId,
    world.gridW,
    world.gridH,
    world.seaLevel,
    world.coastlineRoughness.toFixed(2),
    world.seed,
    getMaskContentSig(world.heightmapB64),
    getMaskContentSig(world.freshwaterB64),
  ].join("|");
}

/**
 * Core ocean/land substrate signature excluding pure Step 5e shoreline overlays & Step 5d land paper texture.
 * Unchanged when scrubbing Beach Tint, Beach Width, Shore Halo, Halo Spread, Coastline Ink, or Edge Stain ->
 * 0ms SDF, 0ms ocean shading, 0ms biome strokes!
 */
export function getWorldCoreSubstrateSig(
  docId: string,
  world: WorldMapData,
  hasOceanImg: boolean,
): string {
  return [
    getWorldTopologySig(docId, world),
    getWorldCoreSubstrateThemeSig(world.theme),
    hasOceanImg ? "1" : "0",
  ].join("|");
}

/**
 * Geography & coastline substrate signature (STRICTLY excludes biomeStrokes & biomeRaster!).
 * Whenever this signature is unchanged, painting or erasing biome washes pays 0ms SDF cost!
 */
export function getWorldGeoSubstrateSig(
  docId: string,
  world: WorldMapData,
  hasOceanImg: boolean,
): string {
  return [
    docId,
    world.seaLevel,
    world.coastlineRoughness.toFixed(2),
    world.seed,
    getMaskContentSig(world.heightmapB64),
    getMaskContentSig(world.freshwaterB64),
    getThemeSig(world.theme),
    hasOceanImg ? "1" : "0",
  ].join("|");
}

function computeSingleBiomeStrokeSig(s: WorldBiomeStroke): string {
  const n = s.points.length;
  const p0 = n > 0 ? s.points[0] : null;
  const pLast = n > 0 ? s.points[n - 1] : null;
  return `${s.id}|${n}|${p0 ? `${p0.x.toFixed(2)},${p0.y.toFixed(2)}` : ""}|${pLast ? `${pLast.x.toFixed(2)},${pLast.y.toFixed(2)}` : ""}|${s.radiusCells.toFixed(2)}|${s.opacity.toFixed(3)}|${s.softness.toFixed(2)}|${s.roughness.toFixed(2)}|${s.colorHex}|${s.target ?? "land"}|${s.pattern ?? "solid"}|${s.blendMode ?? "watercolor"}|${(s.patternScale ?? 1).toFixed(2)}|${(s.edgeNoise ?? 0.55).toFixed(2)}|${s.seed}`;
}

export interface LiveBiomeStampParams {
  colorHex: string;
  radiusCells: number;
  opacity: number;
  softness: number;
  roughness: number;
  pattern: WorldBiomeStroke["pattern"];
  patternScale: number;
  edgeNoise: number;
  seed: number;
}

/**
 * Stamps a single incremental segment (ptA -> ptB) of a World Biome brush stroke into a screen-space
 * offscreen preview buffer at O(1) cost per pointerMove — matching the organic multi-lobe watercolor,
 * vellum mottle, dry-brush, stipple & cracked-earth look of the committed renderer!
 */
export function stampWorldBiomeLiveSegment(
  ctx: CanvasRenderingContext2D,
  ptA: Point2D,
  ptB: Point2D,
  toScreen: (pt: Point2D) => Point2D,
  cellPx: number,
  params: LiveBiomeStampParams,
  stepIndex: number,
): void {
  const [br, bg, bb] = hexToRgb(params.colorHex);
  const rPx = Math.max(4, params.radiusCells * cellPx);
  const innerStop = Math.max(0.05, Math.min(0.84, 1 - params.softness * 0.86));
  const step = Math.max(0.24, params.radiusCells * 0.36);
  const pScale = Math.max(0.35, Math.min(2.2, params.patternScale || 1.0));
  const edgeNoise = Math.max(0, Math.min(1, params.edgeNoise ?? 0.55));
  const pat = params.pattern ?? "solid";
  const isCloud = pat === "watercolor_cloud";
  const isMottle = pat === "vellum_mottle";
  const isDry = pat === "dry_brush";
  const isStipple = pat === "stipple";
  const isCracked = pat === "cracked_earth";

  let rngState = (((params.seed || 17) ^ Math.imul(stepIndex + 1, 2246822519)) * 2654435761) >>> 0;
  const nextRand = () => {
    rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  const dist = Math.hypot(ptB.x - ptA.x, ptB.y - ptA.y);
  const steps = dist > 1e-4 ? Math.max(1, Math.min(18, Math.ceil(dist / step))) : 1;

  ctx.save();
  for (let s = 0; s < steps; s++) {
    const t = steps > 1 ? (s + 1) / steps : 1;
    const cxCell = ptA.x + (ptB.x - ptA.x) * t;
    const cyCell = ptA.y + (ptB.y - ptA.y) * t;
    const sp = toScreen({ x: cxCell, y: cyCell });

    if (isStipple) {
      const densityInv = 1 / Math.max(0.55, Math.sqrt(pScale));
      const dotCount = Math.min(96, Math.max(18, Math.round(params.radiusCells * params.radiusCells * 18 * densityInv)));
      const dotAlpha = Math.max(0.16, Math.min(0.85, params.opacity * 0.68));
      ctx.fillStyle = `rgba(${br}, ${bg}, ${bb}, ${dotAlpha.toFixed(3)})`;
      for (let d = 0; d < dotCount; d++) {
        const ang = nextRand() * Math.PI * 2;
        const rad = Math.sqrt(nextRand()) * rPx;
        const px = sp.x + Math.cos(ang) * rad;
        const py = sp.y + Math.sin(ang) * rad;
        const sz = Math.max(1.0, (0.02 + nextRand() * 0.026) * pScale * cellPx);
        ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
    } else if (isCracked) {
      // Crisp immediate preview of cracked-earth fracture veins + warm dust tint before final Voronoi bake!
      const dustA = Math.max(0.08, Math.min(0.35, params.opacity * 0.28));
      const grad = ctx.createRadialGradient(sp.x, sp.y, rPx * 0.1, sp.x, sp.y, rPx);
      grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${dustA.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, rPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(${br}, ${bg}, ${bb}, ${Math.max(0.28, Math.min(0.82, params.opacity * 0.72)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.0, Math.min(2.4, cellPx * 0.04 * pScale));
      const crackBranches = 5;
      for (let c = 0; c < crackBranches; c++) {
        const ang0 = nextRand() * Math.PI * 2;
        const r0 = nextRand() * rPx * 0.35;
        let x1 = sp.x + Math.cos(ang0) * r0;
        let y1 = sp.y + Math.sin(ang0) * r0;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        let dir = ang0 + (nextRand() - 0.5) * 0.9;
        for (let seg = 0; seg < 3; seg++) {
          const segLen = (0.18 + nextRand() * 0.22) * rPx;
          x1 += Math.cos(dir) * segLen;
          y1 += Math.sin(dir) * segLen;
          ctx.lineTo(x1, y1);
          dir += (nextRand() - 0.5) * 1.15;
        }
        ctx.stroke();
      }
    } else {
      const organicAmt = isMottle
        ? Math.max(0.68, edgeNoise, params.roughness)
        : isCloud
          ? Math.max(0.52, edgeNoise, params.roughness)
          : Math.max(edgeNoise, params.roughness);
      const lobeCount = isMottle ? 6 : isCloud ? 5 : isDry ? 5 : organicAmt > 0.05 ? 4 : 1;
      const baseAlpha = Math.max(
        0.025,
        Math.min(0.86, params.opacity * (isMottle ? 0.21 : isCloud ? 0.23 : isDry ? 0.32 : lobeCount === 1 ? 0.48 : 0.26)),
      );
      for (let lb = 0; lb < lobeCount; lb++) {
        const ang = nextRand() * Math.PI * 2;
        const spread = (isMottle ? 0.24 : 0.14) + organicAmt * (isMottle ? 0.42 : 0.34);
        const offR = (lb === 0 ? 0.06 : 0.16 + nextRand() * spread) * rPx;
        const lRadScale = lb === 0 ? (isMottle ? 0.82 : 0.88) : (isMottle ? 0.42 : 0.5) + nextRand() * 0.46;
        const lx = sp.x + Math.cos(ang) * offR;
        const ly = sp.y + Math.sin(ang) * offR;
        const lr = Math.max(3, rPx * lRadScale);
        const ellAng = nextRand() * Math.PI;
        const aspect = 1.0 + (nextRand() - 0.35) * (0.24 + organicAmt * (isMottle ? 0.56 : 0.46));
        const ax = Math.max(0.64, Math.min(1.52, aspect));
        const ay = 1 / Math.sqrt(ax);
        const ca = Math.cos(ellAng);
        const sa = Math.sin(ellAng);
        const la = baseAlpha * (lb === 0 ? 1.0 : 0.52 + nextRand() * 0.38);

        ctx.save();
        ctx.translate(lx, ly);
        ctx.transform(ca * ax, sa * ax, -sa * ay, ca * ay, 0, 0);
        const grad = ctx.createRadialGradient(0, 0, lr * innerStop * 0.16, 0, 0, lr);
        grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${la.toFixed(3)})`);
        grad.addColorStop(innerStop, `rgba(${br}, ${bg}, ${bb}, ${(la * 0.58).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, lr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

function ensurePlateCanvas(existing: HTMLCanvasElement | undefined, w: number, h: number): HTMLCanvasElement {
  const c = existing ?? document.createElement("canvas");
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}

function hashBiomeStrokesSubset(strokes: WorldBiomeStroke[]): string {
  if (strokes.length === 0) return "0";
  let h = strokes.length * 31;
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    const n = s.points.length;
    const p0 = n > 0 ? s.points[0] : null;
    const pMid = n > 2 ? s.points[n >> 1] : null;
    const pLast = n > 0 ? s.points[n - 1] : null;
    let idHash = 0;
    for (let ci = 0; ci < s.id.length; ci++) {
      idHash = (Math.imul(idHash, 31) + s.id.charCodeAt(ci)) | 0;
    }
    h =
      (Math.imul(h, 31) +
        n +
        idHash +
        (p0 ? Math.round(p0.x * 20) * 13 + Math.round(p0.y * 20) * 29 : 0) +
        (pMid ? Math.round(pMid.x * 20) * 17 + Math.round(pMid.y * 20) * 37 : 0) +
        (pLast ? Math.round(pLast.x * 20) * 23 + Math.round(pLast.y * 20) * 41 : 0) +
        Math.round(s.radiusCells * 10) +
        Math.round(s.opacity * 100) +
        Math.round(s.softness * 100) +
        Math.round(s.roughness * 100)) |
      0;
    const tCode = s.target === "ocean" ? 2 : s.target === "both" ? 3 : s.target === "atmosphere" ? 5 : 1;
    const pCode =
      s.pattern === "cracked_earth"
        ? 13
        : s.pattern === "stipple"
          ? 7
          : s.pattern === "dry_brush"
            ? 19
            : s.pattern === "watercolor_cloud"
              ? 23
              : s.pattern === "vellum_mottle"
                ? 29
                : 1;
    const bCode =
      s.blendMode === "multiply"
        ? 3
        : s.blendMode === "soft_light"
          ? 5
          : s.blendMode === "opaque"
            ? 11
            : s.blendMode === "color_tint"
              ? 17
              : s.blendMode === "darken"
                ? 23
                : s.blendMode === "lighten"
                  ? 31
                  : 1;
    const scCode = Math.round((s.patternScale ?? 1) * 20);
    const enCode = Math.round((s.edgeNoise ?? 0.55) * 20);
    h =
      (Math.imul(h, 17) +
        tCode * pCode * bCode +
        scCode * 7 +
        enCode * 13 +
        (s.seed | 0) +
        (s.colorHex.charCodeAt(1) || 0) +
        (s.colorHex.charCodeAt(3) || 0) +
        (s.colorHex.charCodeAt(5) || 0)) |
      0;
  }
  const last = strokes[strokes.length - 1];
  return `${strokes.length}:${h}:${last.id}:${last.colorHex}:${last.target ?? "land"}:${last.pattern ?? "solid"}:${last.blendMode ?? "watercolor"}`;
}

/** Ground-only biome signature (strictly excludes overhead target="atmosphere" Fog/Mist strokes so fog edits pay 0ms base-plate cost!) */
export function computeBiomeSignature(world: WorldMapData): string {
  if (world.groundBiomesVisible === false) return "ground:off";
  const gOp = Math.max(0, Math.min(1, world.groundBiomesOpacity ?? 1));
  if (gOp <= 0.005) return "ground:off";
  const ground = world.biomeStrokes.filter((s) => s.target !== "atmosphere");
  const base = hashBiomeStrokesSubset(ground);
  return gOp < 0.995 ? `${base}|go:${gOp.toFixed(2)}` : base;
}

/** Overhead Atmospheric Fog/Mist signature (rendered above World Symbols & below Cartographic Labels!) */
export function getWorldAtmosphereMistSig(world: WorldMapData): string {
  if (world.atmosphereVisible === false) return "hidden";
  const atmo = world.biomeStrokes.filter((s) => s.target === "atmosphere");
  return hashBiomeStrokesSubset(atmo);
}

interface WorldPlateDirtyPatch {
  hm: Uint8Array;
  fw: Uint8Array | null;
  dirtyCells: WorldGridDirtyRect;
  fastInteractiveIfHuge?: boolean;
}

function buildWorldPlateRegion(
  doc: DcMapDocument,
  world: WorldMapData,
  docSig: string,
  topoSig: string,
  coreSubstrateSig: string,
  shoreOverlaySig: string,
  landTexSig: string,
  geoSig: string,
  rasterSig: string,
  oceanImg: HTMLImageElement | null,
  landImg: HTMLImageElement | null,
  biomeRasterImg: HTMLImageElement | null,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  plateW: number,
  plateH: number,
  reuseSlot: CachedWorldBasePlate | null,
  fastInteractive = false,
  dirtyPatch?: WorldPlateDirtyPatch,
): CachedWorldBasePlate | null {
  const totalPx = plateW * plateH;
  const geoBoundsKey = `${x0.toFixed(3)},${y0.toFixed(3)},${x1.toFixed(3)},${y1.toFixed(3)}|${plateW}x${plateH}`;
  const isDirtyPatch = Boolean(
    dirtyPatch &&
      reuseSlot &&
      reuseSlot.geoBoundsKey === geoBoundsKey &&
      reuseSlot.landMaskCanvas.width === plateW &&
      reuseSlot.landMaskCanvas.height === plateH &&
      reuseSlot.sdfLandBin.length === totalPx,
  );
  const canReuseTopo = Boolean(
    !isDirtyPatch &&
      reuseSlot &&
      reuseSlot.topoSig === topoSig &&
      reuseSlot.geoBoundsKey === geoBoundsKey &&
      reuseSlot.landMaskCanvas.width === plateW &&
      reuseSlot.landMaskCanvas.height === plateH &&
      reuseSlot.sdfLandBin.length === totalPx,
  );
  const canReuseCoreSubstrate = Boolean(
    !isDirtyPatch &&
      canReuseTopo &&
      reuseSlot &&
      reuseSlot.coreSubstrateSig === coreSubstrateSig &&
      reuseSlot.fastInteractive === fastInteractive &&
      reuseSlot.substrateCanvas.width === plateW &&
      reuseSlot.substrateCanvas.height === plateH,
  );
  const canReuseShoreOverlays = Boolean(
    !isDirtyPatch &&
      canReuseTopo &&
      reuseSlot &&
      reuseSlot.shoreOverlaySig === shoreOverlaySig &&
      reuseSlot.coastInkCanvas.width === plateW &&
      reuseSlot.coastInkCanvas.height === plateH &&
      reuseSlot.coastShoreHaloCanvas.width === plateW &&
      reuseSlot.coastShoreHaloCanvas.height === plateH,
  );

  const plateCanvas = ensurePlateCanvas(reuseSlot?.plateCanvas, plateW, plateH);
  const landMaskCanvas = ensurePlateCanvas(reuseSlot?.landMaskCanvas, plateW, plateH);
  const substrateCanvas = ensurePlateCanvas(reuseSlot?.substrateCanvas, plateW, plateH);
  const coastStainCanvas = ensurePlateCanvas(reuseSlot?.coastStainCanvas, plateW, plateH);
  const coastBeachCanvas = ensurePlateCanvas(reuseSlot?.coastBeachCanvas, plateW, plateH);
  const coastShoreHaloCanvas = ensurePlateCanvas(reuseSlot?.coastShoreHaloCanvas, plateW, plateH);
  const coastInkCanvas = ensurePlateCanvas(reuseSlot?.coastInkCanvas, plateW, plateH);
  const preOverlayPaintCanvas = ensurePlateCanvas(reuseSlot?.preOverlayPaintCanvas, plateW, plateH);
  const bakedPaperCanvas = ensurePlateCanvas(reuseSlot?.bakedPaperCanvas, plateW, plateH);

  const pctx = plateCanvas.getContext("2d");
  const mctx = landMaskCanvas.getContext("2d");
  const substrateCtx = substrateCanvas.getContext("2d");
  const stainCtx = coastStainCanvas.getContext("2d");
  const beachCtx = coastBeachCanvas.getContext("2d");
  const haloCtx = coastShoreHaloCanvas.getContext("2d");
  const inkCtx = coastInkCanvas.getContext("2d");
  const preCtx = preOverlayPaintCanvas.getContext("2d");
  const paperCtx = bakedPaperCanvas.getContext("2d");

  if (!pctx || !mctx || !substrateCtx || !stainCtx || !beachCtx || !haloCtx || !inkCtx || !preCtx || !paperCtx) {
    return null;
  }

  const wCells = Math.max(1, doc.canvas.widthCells);
  const hCells = Math.max(1, doc.canvas.heightCells);
  const spanX = Math.max(0.05, x1 - x0);
  const spanY = Math.max(0.05, y1 - y0);
  const sx = plateW / spanX;
  const sy = plateH / spanY;
  const pxPerCell = (sx + sy) * 0.5;
  const useBicubicBase = pxPerCell > 52;
  const { gridW, gridH, seaLevel, theme } = world;
  const landTexScale = Math.max(0.4, Math.min(2.5, theme.landTextureScale ?? 1.0));
  const landTexStr = Math.max(0, Math.min(1, theme.landTextureStrength ?? 0.72));
  const grainStr = theme.paperGrainStrength;
  const lut = getNoiseLut();
  const seedOffX = ((world.seed * 37) & 255);
  const seedOffY = ((world.seed * 91) & 255);
  const invWCells = (gridW - 1) / wCells;
  const invHCells = (gridH - 1) / hCells;
  const invSx = 1 / sx;
  const invSy = 1 / sy;
  const toRef = 32 / Math.max(8, pxPerCell);
  const coastWidthPx = Math.max(1.05, theme.coastlineWidthPx * Math.pow(pxPerCell / 32, 0.72));
  const fwRimPx = Math.max(1.1, 1.35 * Math.pow(pxPerCell / 32, 0.72));

  // Dirty-rect pixel bounds: D (Step 1 mutated cells), S (Steps 3-5e shading), W (Step 2 Chamfer propagation collar)
  let dx0 = 0;
  let dy0 = 0;
  let dx1 = plateW - 1;
  let dy1 = plateH - 1;
  let sx0 = 0;
  let sy0 = 0;
  let sx1 = plateW - 1;
  let sy1 = plateH - 1;
  let wx0 = 0;
  let wy0 = 0;
  let wx1 = plateW - 1;
  let wy1 = plateH - 1;

  if (isDirtyPatch && dirtyPatch) {
    const dc = dirtyPatch.dirtyCells;
    const sampleSupportGrid = useBicubicBase ? 2.5 : 1.5;
    const padCellX = (sampleSupportGrid * wCells) / Math.max(1, gridW - 1);
    const padCellY = (sampleSupportGrid * hCells) / Math.max(1, gridH - 1);
    dx0 = Math.max(0, Math.floor((dc.minX - padCellX - x0) * sx));
    dy0 = Math.max(0, Math.floor((dc.minY - padCellY - y0) * sy));
    dx1 = Math.min(plateW - 1, Math.ceil((dc.maxX + padCellX - x0) * sx));
    dy1 = Math.min(plateH - 1, Math.ceil((dc.maxY + padCellY - y0) * sy));
    if (dx1 < dx0 || dy1 < dy0) {
      return reuseSlot;
    }

    const oceanShallowSpread = Math.max(0.3, Math.min(2.5, theme.oceanShallowSpread ?? 1.0));
    const shadowWidth = Math.max(0.3, Math.min(2.5, theme.coastalShadowWidth ?? 1.0));
    const shoreHaloStr = Math.max(0, Math.min(1, theme.coastalShoreHaloStrength ?? 0));
    const shoreHaloWidth = Math.max(0.3, Math.min(2.5, theme.coastalShoreHaloWidth ?? 1.0));
    const innerStainStr = Math.max(0, Math.min(1, theme.coastalInnerStainStrength ?? 0));
    const innerStainWidth = Math.max(0.3, Math.min(2.5, theme.coastalInnerStainWidth ?? 1.0));
    const beachTintStr = Math.max(0, Math.min(1, theme.coastalBeachTintStrength ?? 0));
    const beachTintWidth = Math.max(0.3, Math.min(2.5, theme.coastalBeachTintWidth ?? 1.0));
    const maxRefReach = Math.max(
      76 * oceanShallowSpread,
      72 * shadowWidth,
      shoreHaloStr > 0.01 ? 62 * shoreHaloWidth : 0,
      innerStainStr > 0.01 ? 26 * innerStainWidth : 0,
      beachTintStr > 0.01 ? 24 * beachTintWidth : 0,
      45,
    );
    const rEffPx = Math.min(
      Math.max(plateW, plateH),
      Math.ceil(maxRefReach / toRef) + Math.ceil(coastWidthPx) + 4,
    );
    sx0 = Math.max(0, dx0 - rEffPx);
    sy0 = Math.max(0, dy0 - rEffPx);
    sx1 = Math.min(plateW - 1, dx1 + rEffPx);
    sy1 = Math.min(plateH - 1, dy1 + rEffPx);
    wx0 = Math.max(0, sx0 - rEffPx);
    wy0 = Math.max(0, sy0 - rEffPx);
    wx1 = Math.min(plateW - 1, sx1 + rEffPx);
    wy1 = Math.min(plateH - 1, sy1 + rEffPx);
  }

  const sw = sx1 - sx0 + 1;
  const sh = sy1 - sy0 + 1;
  const sWorldX0 = isDirtyPatch ? x0 + sx0 * invSx : x0;
  const sWorldY0 = isDirtyPatch ? y0 + sy0 * invSy : y0;
  const sWorldX1 = isDirtyPatch ? x0 + (sx1 + 1) * invSx : x1;
  const sWorldY1 = isDirtyPatch ? y0 + (sy1 + 1) * invSy : y1;
  const effFastInteractive = isDirtyPatch
    ? Boolean(dirtyPatch?.fastInteractiveIfHuge && sw * sh > 280_000)
    : fastInteractive;
  const useBicubic = useBicubicBase && !effFastInteractive;

  // World-space matrix helper so tiled paper/ocean textures NEVER stretch blurry when zoomed in!
  const applyWorldPatternMatrix = (pat: CanvasPattern, img: { width: number; height: number }, tileCells: number) => {
    if (typeof DOMMatrix !== "undefined" && typeof pat.setTransform === "function") {
      const m = new DOMMatrix()
        .translate(-x0 * sx, -y0 * sy)
        .scale((tileCells * sx) / Math.max(1, img.width), (tileCells * sy) / Math.max(1, img.height));
      pat.setTransform(m);
    }
  };

  if (!scratchPaintOverlayCanvas) scratchPaintOverlayCanvas = document.createElement("canvas");
  if (scratchPaintOverlayCanvas.width !== plateW || scratchPaintOverlayCanvas.height !== plateH) {
    scratchPaintOverlayCanvas.width = plateW;
    scratchPaintOverlayCanvas.height = plateH;
  }
  const paintOverlay = scratchPaintOverlayCanvas;
  const lctx = paintOverlay.getContext("2d");

  // Steps 1 & 2: Topology + 4-Pass Chamfer SDF (0ms reuse across ALL theme, ocean & coastline sliders!)
  let sdfLandBin: Uint8Array;
  let sdfFwBin: Uint8Array;
  let sdfDOut: Uint16Array;
  let sdfDIn: Uint16Array;
  let sdfDFw: Uint16Array;
  let sdfDFwOut: Uint16Array;
  let sdfHasFw: boolean;

  if (canReuseTopo && reuseSlot) {
    sdfLandBin = reuseSlot.sdfLandBin;
    sdfFwBin = reuseSlot.sdfFwBin;
    sdfDOut = reuseSlot.sdfDOut;
    sdfDIn = reuseSlot.sdfDIn;
    sdfDFw = reuseSlot.sdfDFw;
    sdfDFwOut = reuseSlot.sdfDFwOut;
    sdfHasFw = reuseSlot.sdfHasFw;
  } else {
    const totalGrid = gridW * gridH;
    const hm = isDirtyPatch && dirtyPatch
      ? dirtyPatch.hm
      : decodeMaskB64Cached(world.heightmapB64, totalGrid);
    const fw = isDirtyPatch && dirtyPatch
      ? dirtyPatch.fw
      : world.freshwaterB64
        ? decodeMaskB64Cached(world.freshwaterB64, totalGrid)
        : null;
    const { landBin: poolLandBin, fwBin: poolFwBin, dOut, dIn, dFw, dFwOut } = acquireSdfPools(totalPx);
    const targetLandBin = isDirtyPatch && reuseSlot ? reuseSlot.sdfLandBin : poolLandBin;
    const targetFwBin = isDirtyPatch && reuseSlot ? reuseSlot.sdfFwBin : poolFwBin;
    const roughAmp = Math.max(0, Math.min(1, world.coastlineRoughness)) * 12.0;

    // Step 1: Zoom-invariant heightfield upsampling (zero-alloc row-hoisted bicubic when zoomed in!) + continuous world-space fractal coastlines!
    // On dirty-rect patches, runs STRICTLY inside mutated brush rect D (dx0..dx1, dy0..dy1)!
    if (!isDirtyPatch) {
      worldFullPlateBuildCount++;
    }
    const maxGridX = gridW - 1;
    const maxGridY = gridH - 1;
    for (let y = dy0; y <= dy1; y++) {
      const wy = y0 + (y + 0.5) * invSy;
      const gy = Math.max(0, Math.min(maxGridY, wy * invHCells));
      const y0i = Math.floor(gy);
      const y1i = y0i < maxGridY ? y0i + 1 : maxGridY;
      const fy = gy - y0i;
      const row0 = y0i * gridW;
      const row1 = y1i * gridW;
      const pRow = y * plateW;

      // Hoist vertical Catmull-Rom row offsets & cubic weights once per scanline!
      const ry0 = (y0i > 0 ? y0i - 1 : 0) * gridW;
      const ry2 = y1i * gridW;
      const ry3 = (y0i + 2 < gridH ? y0i + 2 : maxGridY) * gridW;
      const fy2 = fy * fy;
      const fy3 = fy2 * fy;
      const wy0 = 0.5 * (-fy + 2 * fy2 - fy3);
      const wy1 = 0.5 * (2 - 5 * fy2 + 3 * fy3);
      const wy2 = 0.5 * (fy + 4 * fy2 - 3 * fy3);
      const wy3 = 0.5 * (-fy2 + fy3);

      const wyM1 = wy * 7.2 + seedOffY;
      const wyM2 = wy * 21.5 + seedOffY * 1.9;
      const wyM3 = wy * 56.0 + seedOffY * 3.1;

      for (let x = dx0; x <= dx1; x++) {
        const wx = x0 + (x + 0.5) * invSx;
        const gx = Math.max(0, Math.min(maxGridX, wx * invWCells));
        const x0i = Math.floor(gx);
        const fx = gx - x0i;

        let h: number;
        let x0c = 0;
        let x2c = 0;
        let x3c = 0;
        let wx0 = 0;
        let wx1 = 0;
        let wx2 = 0;
        let wx3 = 0;
        if (useBicubic) {
          x0c = x0i > 0 ? x0i - 1 : 0;
          x2c = x0i < maxGridX ? x0i + 1 : maxGridX;
          x3c = x0i + 2 < gridW ? x0i + 2 : maxGridX;
          const fx2 = fx * fx;
          const fx3 = fx2 * fx;
          wx0 = 0.5 * (-fx + 2 * fx2 - fx3);
          wx1 = 0.5 * (2 - 5 * fx2 + 3 * fx3);
          wx2 = 0.5 * (fx + 4 * fx2 - 3 * fx3);
          wx3 = 0.5 * (-fx2 + fx3);
          const r0 = hm[ry0 + x0c] * wx0 + hm[ry0 + x0i] * wx1 + hm[ry0 + x2c] * wx2 + hm[ry0 + x3c] * wx3;
          const r1 = hm[row0 + x0c] * wx0 + hm[row0 + x0i] * wx1 + hm[row0 + x2c] * wx2 + hm[row0 + x3c] * wx3;
          const r2 = hm[ry2 + x0c] * wx0 + hm[ry2 + x0i] * wx1 + hm[ry2 + x2c] * wx2 + hm[ry2 + x3c] * wx3;
          const r3 = hm[ry3 + x0c] * wx0 + hm[ry3 + x0i] * wx1 + hm[ry3 + x2c] * wx2 + hm[ry3 + x3c] * wx3;
          const hRaw = r0 * wy0 + r1 * wy1 + r2 * wy2 + r3 * wy3;
          h = hRaw < 0 ? 0 : hRaw > 255 ? 255 : hRaw;
        } else {
          const x1i = x0i < maxGridX ? x0i + 1 : maxGridX;
          h =
            (hm[row0 + x0i] * (1 - fx) + hm[row0 + x1i] * fx) * (1 - fy) +
            (hm[row1 + x0i] * (1 - fx) + hm[row1 + x1i] * fx) * fy;
        }

        // 3-octave zoom-invariant world-space fractal shoreline detail!
        const m1 = sampleLutBilinear(lut, wx * 7.2 + seedOffX, wyM1);
        const m2 = sampleLutBilinear(lut, wx * 21.5 + seedOffX * 2.3, wyM2);
        const m3 = pxPerCell > 45 ? sampleLutBilinear(lut, wx * 56.0 + seedOffX * 3.7, wyM3) : 0.5;
        const micro = (m1 * 0.54 + m2 * 0.30 + m3 * 0.16 - 0.5) * roughAmp;

        const isL = h + micro >= seaLevel ? 1 : 0;
        const idx = pRow + x;
        targetLandBin[idx] = isL;
        targetFwBin[idx] = 0;

        if (isL && fw) {
          let fv: number;
          if (useBicubic) {
            const f0 = fw[ry0 + x0c] * wx0 + fw[ry0 + x0i] * wx1 + fw[ry0 + x2c] * wx2 + fw[ry0 + x3c] * wx3;
            const f1 = fw[row0 + x0c] * wx0 + fw[row0 + x0i] * wx1 + fw[row0 + x2c] * wx2 + fw[row0 + x3c] * wx3;
            const f2 = fw[ry2 + x0c] * wx0 + fw[ry2 + x0i] * wx1 + fw[ry2 + x2c] * wx2 + fw[ry2 + x3c] * wx3;
            const f3 = fw[ry3 + x0c] * wx0 + fw[ry3 + x0i] * wx1 + fw[ry3 + x2c] * wx2 + fw[ry3 + x3c] * wx3;
            const fRaw = f0 * wy0 + f1 * wy1 + f2 * wy2 + f3 * wy3;
            fv = fRaw < 0 ? 0 : fRaw > 255 ? 255 : fRaw;
          } else {
            const x1i = x0i < maxGridX ? x0i + 1 : maxGridX;
            fv =
              (fw[row0 + x0i] * (1 - fx) + fw[row0 + x1i] * fx) * (1 - fy) +
              (fw[row1 + x0i] * (1 - fx) + fw[row1 + x1i] * fx) * fy;
          }
          if (fv + micro * 0.65 >= 128) {
            targetFwBin[idx] = 1;
          }
        }
      }
    }

    // Step 2: Exact Bounded 2-Pass Chamfer Distance Field on W (wx0..wx1, wy0..wy1), committing strictly inside S!
    const INF = 60000;
    sdfHasFw = (isDirtyPatch && reuseSlot ? reuseSlot.sdfHasFw : false) || fw !== null;

    if (sdfHasFw) {
      for (let y = wy0; y <= wy1; y++) {
        const row = y * plateW;
        for (let x = wx0; x <= wx1; x++) {
          const i = row + x;
          dOut[i] = targetLandBin[i] ? 0 : INF;
          dIn[i] = targetLandBin[i] ? INF : 0;
          dFw[i] = targetFwBin[i] ? INF : 0;
          dFwOut[i] = targetFwBin[i] ? 0 : INF;
        }
      }
    } else {
      for (let y = wy0; y <= wy1; y++) {
        const row = y * plateW;
        for (let x = wx0; x <= wx1; x++) {
          const i = row + x;
          dOut[i] = targetLandBin[i] ? 0 : INF;
          dIn[i] = targetLandBin[i] ? INF : 0;
        }
      }
    }

    // Forward pass (top-left -> bottom-right): orthogonal = 10, diagonal = 14
    for (let y = wy0; y <= wy1; y++) {
      const row = y * plateW;
      const prevRow = (y - 1) * plateW;
      for (let x = wx0; x <= wx1; x++) {
        const idx = row + x;
        if (dOut[idx] > 0) {
          let best = dOut[idx];
          if (x > wx0 && dOut[idx - 1] + 10 < best) best = dOut[idx - 1] + 10;
          if (y > wy0) {
            if (dOut[prevRow + x] + 10 < best) best = dOut[prevRow + x] + 10;
            if (x > wx0 && dOut[prevRow + x - 1] + 14 < best) best = dOut[prevRow + x - 1] + 14;
            if (x < wx1 && dOut[prevRow + x + 1] + 14 < best) best = dOut[prevRow + x + 1] + 14;
          }
          dOut[idx] = best;
        }
        if (dIn[idx] > 0) {
          let best = dIn[idx];
          if (x > wx0 && dIn[idx - 1] + 10 < best) best = dIn[idx - 1] + 10;
          if (y > wy0) {
            if (dIn[prevRow + x] + 10 < best) best = dIn[prevRow + x] + 10;
            if (x > wx0 && dIn[prevRow + x - 1] + 14 < best) best = dIn[prevRow + x - 1] + 14;
            if (x < wx1 && dIn[prevRow + x + 1] + 14 < best) best = dIn[prevRow + x + 1] + 14;
          }
          dIn[idx] = best;
        }
        if (sdfHasFw) {
          if (dFw[idx] > 0) {
            let best = dFw[idx];
            if (x > wx0 && dFw[idx - 1] + 10 < best) best = dFw[idx - 1] + 10;
            if (y > wy0) {
              if (dFw[prevRow + x] + 10 < best) best = dFw[prevRow + x] + 10;
              if (x > wx0 && dFw[prevRow + x - 1] + 14 < best) best = dFw[prevRow + x - 1] + 14;
              if (x < wx1 && dFw[prevRow + x + 1] + 14 < best) best = dFw[prevRow + x + 1] + 14;
            }
            dFw[idx] = best;
          }
          if (dFwOut[idx] > 0) {
            let best = dFwOut[idx];
            if (x > wx0 && dFwOut[idx - 1] + 10 < best) best = dFwOut[idx - 1] + 10;
            if (y > wy0) {
              if (dFwOut[prevRow + x] + 10 < best) best = dFwOut[prevRow + x] + 10;
              if (x > wx0 && dFwOut[prevRow + x - 1] + 14 < best) best = dFwOut[prevRow + x - 1] + 14;
              if (x < wx1 && dFwOut[prevRow + x + 1] + 14 < best) best = dFwOut[prevRow + x + 1] + 14;
            }
            dFwOut[idx] = best;
          }
        }
      }
    }

    // Backward pass (bottom-right -> top-left)
    for (let y = wy1; y >= wy0; y--) {
      const row = y * plateW;
      const nextRow = (y + 1) * plateW;
      for (let x = wx1; x >= wx0; x--) {
        const idx = row + x;
        if (dOut[idx] > 0) {
          let best = dOut[idx];
          if (x < wx1 && dOut[idx + 1] + 10 < best) best = dOut[idx + 1] + 10;
          if (y < wy1) {
            if (dOut[nextRow + x] + 10 < best) best = dOut[nextRow + x] + 10;
            if (x < wx1 && dOut[nextRow + x + 1] + 14 < best) best = dOut[nextRow + x + 1] + 14;
            if (x > wx0 && dOut[nextRow + x - 1] + 14 < best) best = dOut[nextRow + x - 1] + 14;
          }
          dOut[idx] = best;
        }
        if (dIn[idx] > 0) {
          let best = dIn[idx];
          if (x < wx1 && dIn[idx + 1] + 10 < best) best = dIn[idx + 1] + 10;
          if (y < wy1) {
            if (dIn[nextRow + x] + 10 < best) best = dIn[nextRow + x] + 10;
            if (x < wx1 && dIn[nextRow + x + 1] + 14 < best) best = dIn[nextRow + x + 1] + 14;
            if (x > wx0 && dIn[nextRow + x - 1] + 14 < best) best = dIn[nextRow + x - 1] + 14;
          }
          dIn[idx] = best;
        }
        if (sdfHasFw) {
          if (dFw[idx] > 0) {
            let best = dFw[idx];
            if (x < wx1 && dFw[idx + 1] + 10 < best) best = dFw[idx + 1] + 10;
            if (y < wy1) {
              if (dFw[nextRow + x] + 10 < best) best = dFw[nextRow + x] + 10;
              if (x < wx1 && dFw[nextRow + x + 1] + 14 < best) best = dFw[nextRow + x + 1] + 14;
              if (x > wx0 && dFw[nextRow + x - 1] + 14 < best) best = dFw[nextRow + x - 1] + 14;
            }
            dFw[idx] = best;
          }
          if (dFwOut[idx] > 0) {
            let best = dFwOut[idx];
            if (x < wx1 && dFwOut[idx + 1] + 10 < best) best = dFwOut[idx + 1] + 10;
            if (y < wy1) {
              if (dFwOut[nextRow + x] + 10 < best) best = dFwOut[nextRow + x] + 10;
              if (x < wx1 && dFwOut[nextRow + x + 1] + 14 < best) best = dFwOut[nextRow + x + 1] + 14;
              if (x > wx0 && dFwOut[nextRow + x - 1] + 14 < best) best = dFwOut[nextRow + x - 1] + 14;
            }
            dFwOut[idx] = best;
          }
        }
      }
    }

    // Build crisp dry-land alpha mask strictly inside D (on dirty patch) or full plate!
    if (!scratchLandMaskImgData || scratchLandMaskImgData.width !== plateW || scratchLandMaskImgData.height !== plateH) {
      scratchLandMaskImgData = mctx.createImageData(plateW, plateH);
    }
    const lmPx = scratchLandMaskImgData.data;
    for (let y = dy0; y <= dy1; y++) {
      const row = y * plateW;
      for (let x = dx0; x <= dx1; x++) {
        const i = row + x;
        const p4 = i * 4;
        if (targetLandBin[i] && !targetFwBin[i]) {
          lmPx[p4] = 255;
          lmPx[p4 + 1] = 255;
          lmPx[p4 + 2] = 255;
          lmPx[p4 + 3] = 255;
        } else {
          lmPx[p4 + 3] = 0;
        }
      }
    }
    if (isDirtyPatch) {
      mctx.putImageData(scratchLandMaskImgData, 0, 0, dx0, dy0, dx1 - dx0 + 1, dy1 - dy0 + 1);
    } else {
      mctx.putImageData(scratchLandMaskImgData, 0, 0);
    }

    // Snapshot SDF arrays into plate-owned buffers (reusing existing buffers when dimensions match -> 0 GC!)
    if (isDirtyPatch && reuseSlot) {
      sdfLandBin = reuseSlot.sdfLandBin;
      sdfFwBin = reuseSlot.sdfFwBin;
      sdfDOut = reuseSlot.sdfDOut;
      sdfDIn = reuseSlot.sdfDIn;
      if (sdfHasFw) {
        if (reuseSlot.sdfDFw.length === totalPx) {
          sdfDFw = reuseSlot.sdfDFw;
          sdfDFwOut = reuseSlot.sdfDFwOut;
        } else {
          // Lazily upgrade plate buffers when carving the very first lake on a map!
          sdfDFw = new Uint16Array(totalPx);
          sdfDFwOut = new Uint16Array(totalPx);
          sdfDFw.fill(0);
          sdfDFwOut.fill(INF);
        }
      } else {
        sdfDFw = reuseSlot.sdfDFw;
        sdfDFwOut = reuseSlot.sdfDFwOut;
      }
      for (let y = sy0; y <= sy1; y++) {
        const rStart = y * plateW + sx0;
        const rEnd = rStart + sw;
        sdfDOut.set(dOut.subarray(rStart, rEnd), rStart);
        sdfDIn.set(dIn.subarray(rStart, rEnd), rStart);
        if (sdfHasFw) {
          sdfDFw.set(dFw.subarray(rStart, rEnd), rStart);
          sdfDFwOut.set(dFwOut.subarray(rStart, rEnd), rStart);
        }
      }
    } else {
      const reuseBufs = Boolean(reuseSlot && reuseSlot.sdfLandBin.length === totalPx);
      sdfLandBin = reuseBufs && reuseSlot ? reuseSlot.sdfLandBin : new Uint8Array(totalPx);
      sdfFwBin = reuseBufs && reuseSlot ? reuseSlot.sdfFwBin : new Uint8Array(totalPx);
      sdfDOut = reuseBufs && reuseSlot ? reuseSlot.sdfDOut : new Uint16Array(totalPx);
      sdfDIn = reuseBufs && reuseSlot ? reuseSlot.sdfDIn : new Uint16Array(totalPx);
      sdfLandBin.set(targetLandBin.subarray(0, totalPx));
      sdfFwBin.set(targetFwBin.subarray(0, totalPx));
      sdfDOut.set(dOut.subarray(0, totalPx));
      sdfDIn.set(dIn.subarray(0, totalPx));
      if (sdfHasFw) {
        sdfDFw = reuseSlot && reuseSlot.sdfDFw.length === totalPx ? reuseSlot.sdfDFw : new Uint16Array(totalPx);
        sdfDFwOut = reuseSlot && reuseSlot.sdfDFwOut.length === totalPx ? reuseSlot.sdfDFwOut : new Uint16Array(totalPx);
        sdfDFw.set(dFw.subarray(0, totalPx));
        sdfDFwOut.set(dFwOut.subarray(0, totalPx));
      } else {
        sdfDFw = reuseSlot?.sdfDFw ?? new Uint16Array(0);
        sdfDFwOut = reuseSlot?.sdfDFwOut ?? new Uint16Array(0);
      }
    }
  }

  const coastVig = Math.max(0, Math.min(1, theme.coastalVignetteStrength));

  // Steps 3 & 4: Core Ocean + Coastal Shadow/Effects + Base Parchment Land + Tiled Ocean Texture
  // Completely skipped (0ms!) when scrubbing Beach Tint, Shore Halo, Coastline Ink, Edge Stain, or painting biomes!
  if (!canReuseCoreSubstrate) {
    if (!scratchOceanImgData || scratchOceanImgData.width !== plateW || scratchOceanImgData.height !== plateH) {
      scratchOceanImgData = pctx.createImageData(plateW, plateH);
    }
    const oceanImgData = scratchOceanImgData;
    const oceanPixels = oceanImgData.data;

    const [osR, osG, osB] = hexToRgb(theme.oceanColorHex);
    const [odR, odG, odB] = hexToRgb(theme.oceanDeepColorHex);
    const [stR, stG, stB] = hexToRgb(theme.oceanStainHex);
    const [lbR, lbG, lbB] = hexToRgb(theme.landBaseColorHex);
    const [efR, efG, efB] = hexToRgb(theme.coastalEffectColorHex);
    const [fwR, fwG, fwB] = hexToRgb(theme.freshwaterColorHex);
    const [frR, frG, frB] = hexToRgb(theme.freshwaterRimHex);
    const shadowWidth = Math.max(0.3, Math.min(2.5, theme.coastalShadowWidth ?? 1.0));
    const oceanShallowSpread = Math.max(0.3, Math.min(2.5, theme.oceanShallowSpread ?? 1.0));
    const oceanShelfDist = 76 * oceanShallowSpread;
    const oceanMottleStr = Math.max(0, Math.min(1, theme.oceanMottleStrength ?? 0));
    const oceanTexScale = Math.max(0.4, Math.min(2.5, theme.oceanTextureScale ?? 1.0));
    const oceanTexStr = Math.max(0, Math.min(1, theme.oceanTextureStrength ?? 0.85));
    const reliefStr = Math.max(0, Math.min(1, theme.terrainReliefStrength ?? 0));
    const hm =
      reliefStr > 0.01
        ? isDirtyPatch && dirtyPatch
          ? dirtyPatch.hm
          : decodeMaskB64Cached(world.heightmapB64, gridW * gridH)
        : null;
    const softShadowCutoff = 38 * shadowWidth;
    const softShadowDecay = 9.5 * shadowWidth;
    const oceanStainDecay = 16.0 * shadowWidth;
    const rippleCount = Math.max(1, Math.min(5, Math.round(theme.coastalRippleCount || 3)));
    const effect = theme.coastalEffect;

    for (let y = sy0; y <= sy1; y++) {
      const row = y * plateW;
      const wy = y0 + (y + 0.5) * invSy;
      const wyCoarse = wy * 3.4 + seedOffY;
      const wyMed = wy * 14.5 + seedOffY * 1.8;
      const wyFine = wy * 52.0 + seedOffY * 2.9;
      const hCellY = Math.floor(wy * 48);
      const gyc = hm ? Math.max(0, Math.min(gridH - 1, Math.round(wy * invHCells))) : 0;
      const hRowC = gyc * gridW;
      const hRowU = (gyc > 0 ? gyc - 1 : 0) * gridW;
      const hRowD = (gyc + 1 < gridH ? gyc + 1 : gridH - 1) * gridW;

      for (let x = sx0; x <= sx1; x++) {
        const idx = row + x;
        const p4 = idx * 4;
        const wx = x0 + (x + 0.5) * invSx;

        // Continuous world-space 3-octave antique rag-vellum paper mottling & tooth!
        const mottleCoarse = sampleLutBilinear(lut, wx * 3.4 + seedOffX, wyCoarse);
        const mottleMed = sampleLutBilinear(lut, wx * 14.5 + seedOffX * 1.7, wyMed);
        const paperTooth = sampleLutBilinear(lut, wx * 52.0 + seedOffX * 3.1, wyFine);
        const hCellX = Math.floor(wx * 48);
        const microSpeck =
          ((((hCellX * 374761393 + hCellY * 668265263) ^ ((hCellX ^ hCellY) << 5)) >>> 0) / 4294967295 - 0.5);

        if (sdfLandBin[idx]) {
          const dinRef = sdfDIn[idx] * 0.1 * toRef;
          let r: number;
          let g: number;
          let b: number;

          if (sdfFwBin[idx]) {
            const dfPx = sdfDFw[idx] * 0.1;
            const dfRef = dfPx * toRef;
            if (dfPx <= fwRimPx) {
              r = frR;
              g = frG;
              b = frB;
            } else {
              const innerT = Math.min(1, Math.max(0, (dfRef - 1.25) / 15));
              const shallowR = fwR + (220 - fwR) * 0.24;
              const shallowG = fwG + (228 - fwG) * 0.24;
              const shallowB = fwB + (212 - fwB) * 0.2;
              const deepR = fwR * 0.84;
              const deepG = fwG * 0.86;
              const deepB = fwB * 0.88;
              const depthCurve = innerT * (0.65 + 0.35 * innerT);
              r = shallowR + (deepR - shallowR) * depthCurve;
              g = shallowG + (deepG - shallowG) * depthCurve;
              b = shallowB + (deepB - shallowB) * depthCurve;

              const lakeBloom =
                (mottleCoarse * 0.62 + mottleMed * 0.38 - 0.5) *
                (24 + oceanMottleStr * 20 + grainStr * 12);
              r += lakeBloom * 0.94;
              g += lakeBloom * 0.98;
              b += lakeBloom * 1.02;

              if (dfRef < 9) {
                const rimShadow = Math.exp(-dfRef / 3.1) * (0.3 + coastVig * 0.22);
                r += (frR - r) * rimShadow;
                g += (frG - g) * rimShadow;
                b += (frB - b) * rimShadow;
              }

              const lakeTooth = ((paperTooth - 0.5) * 14 + microSpeck * 7) * grainStr;
              r += lakeTooth;
              g += lakeTooth;
              b += lakeTooth;
            }
          } else {
            // Authentic aged cotton-rag parchment: crisp luminous coast rim + organic cloud mottling + fine fibers!
            const vigT = Math.exp(-dinRef / 8.0) * coastVig * 0.18;
            const teaCloud = (mottleCoarse * 0.6 + mottleMed * 0.4 - 0.5) * grainStr;
            const ragGrain = ((paperTooth - 0.5) * 20 + microSpeck * 11) * grainStr;
            let stMix = vigT + (teaCloud < 0 ? -teaCloud * 0.35 : 0);
            if (stMix > 0.65) stMix = 0.65;
            else if (stMix < 0) stMix = 0;
            r = lbR + (stR - lbR) * stMix;
            g = lbG + (stG - lbG) * stMix;
            b = lbB + (stB - lbB) * stMix;
            const warmLift = teaCloud * 26 + ragGrain;
            r += warmLift;
            g += warmLift * 0.94;
            b += warmLift * 0.84;

            if (hm && reliefStr > 0.01) {
              const gxc = Math.max(0, Math.min(gridW - 1, Math.round(wx * invWCells)));
              const gxL = gxc > 0 ? gxc - 1 : 0;
              const gxR = gxc + 1 < gridW ? gxc + 1 : gridW - 1;
              const dhx = hm[hRowC + gxR] - hm[hRowC + gxL];
              const dhy = hm[hRowD + gxc] - hm[hRowU + gxc];
              const slope = (dhx + dhy) * 0.22;
              let hill = slope < -18 ? -18 : slope > 14 ? 14 : slope;
              if (dinRef < 16) {
                hill = Math.min(14, hill + (1 - dinRef / 16) * 6.5);
              }
              const reliefDelta = hill * reliefStr;
              if (reliefDelta >= 0) {
                r += reliefDelta;
                g += reliefDelta * 0.96;
                b += reliefDelta * 0.85;
              } else {
                r += reliefDelta * 0.92;
                g += reliefDelta;
                b += reliefDelta * 1.12;
              }
            }
          }

          oceanPixels[p4] = r < 0 ? 0 : r > 255 ? 255 : r;
          oceanPixels[p4 + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
          oceanPixels[p4 + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
          oceanPixels[p4 + 3] = 255;
        } else {
          // Ocean pixel
          const doutRef = sdfDOut[idx] * 0.1 * toRef;

          const depthT = doutRef < oceanShelfDist ? doutRef / oceanShelfDist : 1;
          const cloudMottle = (mottleCoarse * 0.58 + mottleMed * 0.42 - 0.5) * grainStr;
          let dMix = depthT * depthT * 0.72 + depthT * 0.28 + cloudMottle * 0.95;
          if (dMix < 0) dMix = 0; else if (dMix > 1) dMix = 1;
          let r = osR + (odR - osR) * dMix;
          let g = osG + (odG - osG) * dMix;
          let b = osB + (odB - osB) * dMix;

          const warmPatch = (mottleCoarse - 0.48) * grainStr * 0.78;
          if (warmPatch > 0.01) {
            const wp = warmPatch > 1 ? 1 : warmPatch;
            r += (stR - r) * wp;
            g += (stG - g) * wp;
            b += (stB - b) * wp;
          }

          if (oceanMottleStr > 0.01) {
            const ultraCoarse = sampleLutBilinear(lut, wx * 0.95 + seedOffX * 0.55, wy * 0.95 + seedOffY * 0.55);
            const sepiaPatch = sampleLutBilinear(lut, wx * 1.9 + seedOffX * 1.15 + 73, wy * 1.9 + seedOffY * 0.85 + 41);
            const wavePatch = (ultraCoarse * 0.50 + mottleCoarse * 0.34 + mottleMed * 0.16 - 0.5) * oceanMottleStr;
            if (wavePatch > 0) {
              const lift = wavePatch * 50;
              r += lift * 0.94;
              g += lift * 0.97;
              b += lift * 1.00;
            } else {
              const deepen = Math.min(0.72, -wavePatch * 1.25);
              r += (stR * 0.60 - r) * deepen;
              g += (stG * 0.60 - g) * deepen;
              b += (stB * 0.56 - b) * deepen;
            }
            const sepiaWarm = (sepiaPatch - 0.48) * oceanMottleStr;
            if (sepiaWarm > 0.02) {
              const sw = Math.min(0.45, sepiaWarm * 0.85);
              r += (stR - r) * sw;
              g += (stG - g) * sw;
              b += (stB - b) * sw;
            }
          }

          // Moderate coastal ocean stain decoupled from Shore Halo (Shore Halo glazes cleanly post-texture in Step 5e!)
          const stainT = Math.exp(-doutRef / oceanStainDecay) * (0.14 + coastVig * 0.24);
          const stClamped = stainT > 1 ? 1 : stainT;
          r += (stR - r) * stClamped;
          g += (stG - g) * stClamped;
          b += (stB - b) * stClamped;

          // Signature Wonderdraft Coastal Effects (scale-invariant via doutRef!)
          if (effect === "ripples" && doutRef > 1.2 && doutRef < rippleCount * 7.8 + 4) {
            const jitter = (mottleMed - 0.5) * 1.4;
            const dMod = doutRef + jitter;
            for (let k = 1; k <= rippleCount; k++) {
              const ringDist = 4.0 + (k - 1) * 6.4 + (k - 1) * (k - 1) * 0.55;
              const diff = Math.abs(dMod - ringDist);
              if (diff < 1.15) {
                const fade = (1 - (k - 1) / (rippleCount + 0.45)) * (1 - diff / 1.15) * 0.62;
                r += (efR - r) * fade;
                g += (efG - g) * fade;
                b += (efB - b) * fade;
                break;
              }
            }
          } else if (effect === "wave_lines" && doutRef > 1.4 && doutRef < 34) {
            const band = Math.floor(wy * 8) % 2;
            if (band === 0) {
              const maxReach = 12 + mottleMed * 22;
              if (doutRef < maxReach) {
                const fade = Math.max(0, 1 - doutRef / maxReach);
                const dashMask = ((Math.floor(wx * 14 + mottleMed * 7)) % 9) < 6 ? 1 : 0.15;
                const fm = fade * dashMask * 0.58;
                r += (efR - r) * fm;
                g += (efG - g) * fm;
                b += (efB - b) * fm;
              }
            }
          } else if (effect === "stipple" && doutRef > 1.2 && doutRef < 28) {
            const prob = Math.exp(-doutRef / 9.5) * 0.42;
            if (microSpeck + 0.5 < prob) {
              r += (efR - r) * 0.72;
              g += (efG - g) * 0.72;
              b += (efB - b) * 0.72;
            }
          } else if (effect === "glow" && doutRef < 32) {
            const glowT = Math.exp(-doutRef / 12.5) * 0.58;
            r += (efR - r) * glowT;
            g += (efG - g) * glowT;
            b += (efB - b) * glowT;
          } else if (effect === "soft_shadow" && doutRef < softShadowCutoff) {
            const shadT = Math.exp(-doutRef / softShadowDecay) * (0.14 + coastVig * 0.72);
            const sc = shadT > 1 ? 1 : shadT;
            r += (efR - r) * sc;
            g += (efG - g) * sc;
            b += (efB - b) * sc;
          } else if (effect === "hatch" && doutRef > 1.2 && doutRef < 20) {
            const diag =
              (Math.floor((wx + wy) * 18) % 5 === 0) ||
              (doutRef < 9 && Math.floor((wx - wy + 128) * 18) % 7 === 0);
            if (diag) {
              const fade = Math.max(0, 1 - doutRef / 20) * 0.62;
              r += (efR - r) * fade;
              g += (efG - g) * fade;
              b += (efB - b) * fade;
            }
          }

          const subtleGrain = ((paperTooth - 0.5) * 16 + microSpeck * 9) * grainStr;
          r += subtleGrain;
          g += subtleGrain;
          b += subtleGrain;
          oceanPixels[p4] = r < 0 ? 0 : r > 255 ? 255 : r;
          oceanPixels[p4 + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
          oceanPixels[p4 + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
          oceanPixels[p4 + 3] = 255;
        }
      }
    }

    if (isDirtyPatch) {
      substrateCtx.putImageData(oceanImgData, 0, 0, sx0, sy0, sw, sh);
    } else {
      substrateCtx.putImageData(oceanImgData, 0, 0);
    }

    // Step 4: Composite Seamless World-Locked Watercolor Ocean Texture STRICTLY over ocean pixels
    const oceanTexPigment = Math.max(0, Math.min(1, theme.oceanTexturePigment ?? 0));
    if (oceanImg && lctx && oceanTexStr > 0.01) {
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(sx0, sy0, sw, sh);
      const pat = lctx.createPattern(oceanImg, "repeat");
      if (pat) {
        applyWorldPatternMatrix(pat, oceanImg, 18 * oceanTexScale);
        lctx.fillStyle = pat;
        lctx.fillRect(sx0, sy0, sw, sh);
        lctx.globalCompositeOperation = "destination-out";
        lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);

        substrateCtx.save();
        if (oceanTexPigment > 0.01) {
          substrateCtx.globalAlpha = Math.min(0.72, oceanTexPigment * oceanTexStr * 0.88);
          substrateCtx.globalCompositeOperation = "source-over";
          substrateCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        }
        substrateCtx.globalAlpha = Math.min(0.95, oceanTexStr * (0.68 + grainStr * 0.28));
        substrateCtx.globalCompositeOperation = "soft-light";
        substrateCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        substrateCtx.globalAlpha = Math.min(0.18, 0.04 + oceanTexStr * 0.12);
        substrateCtx.globalCompositeOperation = "multiply";
        substrateCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        if (oceanMottleStr > 0.3) {
          substrateCtx.globalAlpha = Math.min(0.14, (oceanMottleStr - 0.3) * 0.16 * oceanTexStr);
          substrateCtx.globalCompositeOperation = "screen";
          substrateCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        }
        substrateCtx.restore();
      }
    }
  } // end if (!canReuseCoreSubstrate)

  // Step 4.5: Fast Sparse-Band SDF Shoreline Overlay Pass (~0.6-3ms!)
  // Rebuilds Coastline Ink, Inner Beach Tint, Coast Edge Stain, AND Post-Texture Shallow Shore Halo
  // directly from cached SDF arrays — skipping 85-92% of far-inland/deep-sea pixels in 1 integer check!
  let hasCoastStain = canReuseShoreOverlays && reuseSlot ? reuseSlot.hasCoastStain : false;
  let hasCoastBeach = canReuseShoreOverlays && reuseSlot ? reuseSlot.hasCoastBeach : false;
  let hasCoastShoreHalo = canReuseShoreOverlays && reuseSlot ? reuseSlot.hasCoastShoreHalo : false;

  if (!canReuseShoreOverlays) {
    if (!scratchCoastInkImgData || scratchCoastInkImgData.width !== plateW || scratchCoastInkImgData.height !== plateH) {
      scratchCoastInkImgData = pctx.createImageData(plateW, plateH);
      scratchCoastStainImgData = pctx.createImageData(plateW, plateH);
      scratchCoastBeachImgData = pctx.createImageData(plateW, plateH);
      scratchCoastShoreHaloImgData = pctx.createImageData(plateW, plateH);
    } else if (isDirtyPatch) {
      const inkArr = scratchCoastInkImgData.data;
      const stainArr = scratchCoastStainImgData!.data;
      const beachArr = scratchCoastBeachImgData!.data;
      const haloArr = scratchCoastShoreHaloImgData!.data;
      const rowBytes = sw * 4;
      for (let y = sy0; y <= sy1; y++) {
        const start = (y * plateW + sx0) * 4;
        const end = start + rowBytes;
        inkArr.fill(0, start, end);
        stainArr.fill(0, start, end);
        beachArr.fill(0, start, end);
        haloArr.fill(0, start, end);
      }
    } else {
      scratchCoastInkImgData.data.fill(0);
      scratchCoastStainImgData!.data.fill(0);
      scratchCoastBeachImgData!.data.fill(0);
      scratchCoastShoreHaloImgData!.data.fill(0);
    }
    const coastInkImgData = scratchCoastInkImgData;
    const coastInkPixels = coastInkImgData.data;
    const coastStainImgData = scratchCoastStainImgData!;
    const coastStainPixels = coastStainImgData.data;
    const coastBeachImgData = scratchCoastBeachImgData!;
    const coastBeachPixels = coastBeachImgData.data;
    const coastShoreHaloImgData = scratchCoastShoreHaloImgData!;
    const coastShoreHaloPixels = coastShoreHaloImgData.data;

    const [ciR, ciG, ciB] = hexToRgb(theme.coastlineInkHex);
    const [frR, frG, frB] = hexToRgb(theme.freshwaterRimHex);
    const [isR, isG, isB] = hexToRgb(theme.coastalInnerStainHex || theme.oceanStainHex || "#6E4826");
    const [btR, btG, btB] = hexToRgb(theme.coastalBeachTintHex || "#87713E");
    const [shR, shG, shB] = hexToRgb(theme.coastalShoreHaloHex || "#8A9476");

    const innerStainStr = Math.max(0, Math.min(1, theme.coastalInnerStainStrength ?? 0));
    const innerStainWidth = Math.max(0.3, Math.min(2.5, theme.coastalInnerStainWidth ?? 1.0));
    const beachTintStr = Math.max(0, Math.min(1, theme.coastalBeachTintStrength ?? 0));
    const beachTintWidth = Math.max(0.3, Math.min(2.5, theme.coastalBeachTintWidth ?? 1.0));
    const shoreHaloStr = Math.max(0, Math.min(1, theme.coastalShoreHaloStrength ?? 0));
    const shoreHaloWidth = Math.max(0.3, Math.min(2.5, theme.coastalShoreHaloWidth ?? 1.0));

    const innerStainCutoff = 26 * innerStainWidth;
    const innerStainDecay = 9.2 * innerStainWidth;
    const beachCutoff = 24 * beachTintWidth;
    const beachDecay = 7.4 * beachTintWidth;
    const shoreHaloCutoff = 62 * shoreHaloWidth;
    const shoreHaloDecay = 22.0 * shoreHaloWidth;

    // Tightened crisp quill anti-aliasing profile for Coastline Ink (72% solid core + razor-clean 32% AA edge)
    const coastCoreEnd = coastWidthPx * 0.72;
    const coastAaSpan = Math.max(0.65, coastWidthPx * 0.32);
    const outerCoastPx = Math.max(0.75, coastWidthPx * 0.38);

    const maxLandD10 = Math.ceil(
      Math.max(
        coastWidthPx + 0.5,
        beachTintStr > 0.01 ? beachCutoff / toRef : 0,
        innerStainStr > 0.01 ? innerStainCutoff / toRef : 0,
      ) * 10,
    );
    const maxWaterD10 = Math.ceil(
      Math.max(outerCoastPx + 0.5, shoreHaloStr > 0.01 ? shoreHaloCutoff / toRef : 0) * 10,
    );
    const maxFwOutD10 = sdfHasFw ? Math.ceil((11 / toRef) * 10) : -1;
    const fwRimD10 = sdfHasFw ? Math.ceil(fwRimPx * 10) : -1;

    for (let y = sy0; y <= sy1; y++) {
      const row = y * plateW;
      const wy = y0 + (y + 0.5) * invSy;
      const wyCoarse = wy * 3.4 + seedOffY;
      const wyMed = wy * 14.5 + seedOffY * 1.8;

      for (let x = sx0; x <= sx1; x++) {
        const idx = row + x;
        if (sdfLandBin[idx]) {
          if (sdfFwBin[idx]) {
            if (sdfHasFw && sdfDFw[idx] <= fwRimD10) {
              const p4 = idx * 4;
              coastInkPixels[p4] = frR;
              coastInkPixels[p4 + 1] = frG;
              coastInkPixels[p4 + 2] = frB;
              coastInkPixels[p4 + 3] = 230;
            }
            continue;
          }

          const dIn10 = sdfDIn[idx];
          const nearCoast = dIn10 <= maxLandD10;
          const nearLake = sdfHasFw && sdfDFwOut[idx] <= maxFwOutD10;
          if (!nearCoast && !nearLake) continue;

          const p4 = idx * 4;
          const wx = x0 + (x + 0.5) * invSx;
          const mottleCoarse = sampleLutBilinear(lut, wx * 3.4 + seedOffX, wyCoarse);
          const mottleMed = sampleLutBilinear(lut, wx * 14.5 + seedOffX * 1.7, wyMed);

          if (nearCoast) {
            const dinPx = dIn10 * 0.1;
            const dinRef = dinPx * toRef;

            if (innerStainStr > 0.01 && dinRef < innerStainCutoff) {
              const orgDecay = innerStainDecay * (0.76 + mottleCoarse * 0.48);
              const stainNoise = 0.72 + mottleCoarse * 0.28 + mottleMed * 0.28;
              let stainA = Math.exp(-dinRef / orgDecay) * innerStainStr * 0.66 * stainNoise;
              if (stainA > 0.84) stainA = 0.84;
              if (stainA > 0.008) {
                coastStainPixels[p4] = isR;
                coastStainPixels[p4 + 1] = isG;
                coastStainPixels[p4 + 2] = isB;
                coastStainPixels[p4 + 3] = Math.round(stainA * 255);
              }
            }

            if (beachTintStr > 0.01 && dinRef < beachCutoff) {
              const orgBeachDecay = beachDecay * (0.78 + mottleCoarse * 0.44);
              const beachNoise = 0.76 + mottleCoarse * 0.24 + mottleMed * 0.22;
              let beachA = Math.exp(-dinRef / orgBeachDecay) * beachTintStr * 0.68 * beachNoise;
              if (beachA > 0.86) beachA = 0.86;
              if (beachA > 0.008) {
                coastBeachPixels[p4] = btR;
                coastBeachPixels[p4 + 1] = btG;
                coastBeachPixels[p4 + 2] = btB;
                coastBeachPixels[p4 + 3] = Math.round(beachA * 255);
              }
            }

            if (dinPx <= coastWidthPx) {
              let inkA = 1.0 - (dinPx - coastCoreEnd) / coastAaSpan;
              if (inkA < 0) inkA = 0; else if (inkA > 1) inkA = 1;
              if (inkA > 0.01) {
                coastInkPixels[p4] = ciR;
                coastInkPixels[p4 + 1] = ciG;
                coastInkPixels[p4 + 2] = ciB;
                coastInkPixels[p4 + 3] = Math.round(inkA * 255);
              }
            }
          }

          if (nearLake) {
            const dlOutRef = sdfDFwOut[idx] * 0.1 * toRef;
            if (dlOutRef < 11) {
              const lakeStainA =
                Math.exp(-dlOutRef / 3.4) *
                (0.28 + coastVig * 0.16) *
                (0.78 + mottleMed * 0.35);
              if (lakeStainA > 0.01) {
                const prevA = coastStainPixels[p4 + 3] / 255;
                if (lakeStainA > prevA) {
                  coastStainPixels[p4] = Math.round((isR + frR) * 0.5);
                  coastStainPixels[p4 + 1] = Math.round((isG + frG) * 0.5);
                  coastStainPixels[p4 + 2] = Math.round((isB + frB) * 0.5);
                  coastStainPixels[p4 + 3] = Math.min(220, Math.round(lakeStainA * 255));
                }
              }
            }
          }
        } else {
          // Ocean pixel: fast integer skip outside coastal band!
          const dOut10 = sdfDOut[idx];
          if (dOut10 > maxWaterD10) continue;

          const p4 = idx * 4;
          const doutPx = dOut10 * 0.1;
          const doutRef = doutPx * toRef;

          if (shoreHaloStr > 0.01 && doutRef < shoreHaloCutoff) {
            const wx = x0 + (x + 0.5) * invSx;
            const mottleCoarse = sampleLutBilinear(lut, wx * 3.4 + seedOffX, wyCoarse);
            const mottleMed = sampleLutBilinear(lut, wx * 14.5 + seedOffX * 1.7, wyMed);
            const orgHaloDecay = shoreHaloDecay * (0.80 + mottleCoarse * 0.42);
            const haloNoise = 0.80 + mottleCoarse * 0.24 + mottleMed * 0.16;
            const haloFalloff = Math.exp(-Math.pow(doutRef / orgHaloDecay, 1.12));
            let haloA = haloFalloff * shoreHaloStr * 1.04 * haloNoise;
            if (haloA > 0.94) haloA = 0.94;
            if (haloA > 0.008) {
              coastShoreHaloPixels[p4] = shR;
              coastShoreHaloPixels[p4 + 1] = shG;
              coastShoreHaloPixels[p4 + 2] = shB;
              coastShoreHaloPixels[p4 + 3] = Math.round(haloA * 255);
            }
          }

          if (doutPx <= outerCoastPx) {
            const edgeA = Math.pow(1 - doutPx / outerCoastPx, 0.85);
            if (edgeA > 0.01) {
              coastInkPixels[p4] = ciR;
              coastInkPixels[p4 + 1] = ciG;
              coastInkPixels[p4 + 2] = ciB;
              coastInkPixels[p4 + 3] = Math.round(edgeA * 238);
            }
          }
        }
      }
    }

    if (isDirtyPatch) {
      inkCtx.putImageData(coastInkImgData, 0, 0, sx0, sy0, sw, sh);
    } else {
      inkCtx.putImageData(coastInkImgData, 0, 0);
    }
    hasCoastStain = innerStainStr > 0.01 || sdfHasFw;
    if (hasCoastStain) {
      if (isDirtyPatch) {
        stainCtx.putImageData(coastStainImgData, 0, 0, sx0, sy0, sw, sh);
      } else {
        stainCtx.putImageData(coastStainImgData, 0, 0);
      }
    } else {
      stainCtx.clearRect(sx0, sy0, sw, sh);
    }
    hasCoastBeach = beachTintStr > 0.01;
    if (hasCoastBeach) {
      if (isDirtyPatch) {
        beachCtx.putImageData(coastBeachImgData, 0, 0, sx0, sy0, sw, sh);
      } else {
        beachCtx.putImageData(coastBeachImgData, 0, 0);
      }
    } else {
      beachCtx.clearRect(sx0, sy0, sw, sh);
    }
    hasCoastShoreHalo = shoreHaloStr > 0.01;
    if (hasCoastShoreHalo) {
      if (isDirtyPatch) {
        haloCtx.putImageData(coastShoreHaloImgData, 0, 0, sx0, sy0, sw, sh);
      } else {
        haloCtx.putImageData(coastShoreHaloImgData, 0, 0);
      }
    } else {
      haloCtx.clearRect(sx0, sy0, sw, sh);
    }
  } // end if (!canReuseShoreOverlays)

  // Step 5: Incremental O(1) Biome Paint Stack over Cached Core Substrate + Land Paper + Step 5e Overlays!
  // Strictly excludes target="atmosphere" Fog/Mist strokes (rendered via `world_fog` layers ABOVE symbols at 0ms base-plate cost!)
  const groundBiomesOn = world.groundBiomesVisible !== false;
  const groundBiomesOp = groundBiomesOn ? Math.max(0, Math.min(1, world.groundBiomesOpacity ?? 1)) : 0;
  const rawGroundStrokes =
    groundBiomesOn && groundBiomesOp > 0.005
      ? world.biomeStrokes.filter((s) => s.target !== "atmosphere")
      : [];
  const allStrokes =
    groundBiomesOp < 0.995 && rawGroundStrokes.length > 0
      ? rawGroundStrokes.map((s) => ({ ...s, opacity: s.opacity * groundBiomesOp }))
      : rawGroundStrokes;
  const prevBakedCount = canReuseCoreSubstrate && reuseSlot ? reuseSlot.bakedStrokeSigs.length : 0;
  let canAppendIncremental = false;
  if (
    canReuseCoreSubstrate &&
    reuseSlot &&
    reuseSlot.bakedRasterSig === rasterSig &&
    allStrokes.length >= prevBakedCount &&
    reuseSlot.preOverlayPaintCanvas.width === plateW &&
    reuseSlot.preOverlayPaintCanvas.height === plateH
  ) {
    canAppendIncremental = true;
    for (let i = 0; i < prevBakedCount; i++) {
      if (
        reuseSlot.bakedStrokeRefs[i] !== allStrokes[i] &&
        reuseSlot.bakedStrokeSigs[i] !== computeSingleBiomeStrokeSig(allStrokes[i])
      ) {
        canAppendIncremental = false;
        break;
      }
    }
    if (canAppendIncremental && reuseSlot.bakedHasBothStroke) {
      for (let i = prevBakedCount; i < allStrokes.length; i++) {
        if (allStrokes[i].target !== "both") {
          canAppendIncremental = false;
          break;
        }
      }
    }
  }

  const strokesToProcess = canAppendIncremental ? allStrokes.slice(prevBakedCount) : allStrokes;
  const oceanStrokes = strokesToProcess.filter((s) => s.target === "ocean");
  const landStrokes = strokesToProcess.filter((s) => !s.target || s.target === "land");
  const bothStrokes = strokesToProcess.filter((s) => s.target === "both");
  if (lctx) {
    if (!canAppendIncremental) {
      preCtx.globalCompositeOperation = "source-over";
      preCtx.clearRect(sx0, sy0, sw, sh);
      preCtx.drawImage(substrateCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
    }

    const compositePaintOverlay = (blendMode: WorldBiomeBlendMode = "watercolor") => {
      preCtx.save();
      if (blendMode === "multiply") {
        preCtx.globalAlpha = 0.94;
        preCtx.globalCompositeOperation = "multiply";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      } else if (blendMode === "soft_light") {
        preCtx.globalAlpha = 0.88;
        preCtx.globalCompositeOperation = "soft-light";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        preCtx.globalAlpha = 0.16;
        preCtx.globalCompositeOperation = "source-over";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      } else if (blendMode === "opaque") {
        preCtx.globalAlpha = 0.98;
        preCtx.globalCompositeOperation = "source-over";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      } else if (blendMode === "color_tint") {
        preCtx.globalAlpha = 0.82;
        preCtx.globalCompositeOperation = "color";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        preCtx.globalAlpha = 0.24;
        preCtx.globalCompositeOperation = "soft-light";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      } else if (blendMode === "darken") {
        preCtx.globalAlpha = 0.74;
        preCtx.globalCompositeOperation = "darken";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        preCtx.globalAlpha = 0.34;
        preCtx.globalCompositeOperation = "multiply";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      } else if (blendMode === "lighten") {
        preCtx.globalAlpha = 0.62;
        preCtx.globalCompositeOperation = "screen";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        preCtx.globalAlpha = 0.36;
        preCtx.globalCompositeOperation = "soft-light";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      } else {
        preCtx.globalAlpha = 0.78;
        preCtx.globalCompositeOperation = "source-over";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        preCtx.globalAlpha = 0.22;
        preCtx.globalCompositeOperation = "multiply";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      }
      preCtx.restore();
    };

    const drawStrokeBatch = (batch: WorldBiomeStroke[]) => {
      let hasWash = false;
      let hasCloud = false;
      let hasMottle = false;
      let hasDry = false;
      let edgeSum = 0;
      let scaleSum = 0;
      let washCount = 0;

      for (const stroke of batch) {
        if (stroke.points.length === 0) continue;
        // Fast AABB reject against this plate region (or dirty sub-rect S)!
        const padR = stroke.radiusCells * 1.65;
        let sMinX = Infinity;
        let sMaxX = -Infinity;
        let sMinY = Infinity;
        let sMaxY = -Infinity;
        for (const pt of stroke.points) {
          if (pt.x < sMinX) sMinX = pt.x;
          if (pt.x > sMaxX) sMaxX = pt.x;
          if (pt.y < sMinY) sMinY = pt.y;
          if (pt.y > sMaxY) sMaxY = pt.y;
        }
        if (
          sMaxX + padR < sWorldX0 ||
          sMinX - padR > sWorldX1 ||
          sMaxY + padR < sWorldY0 ||
          sMinY - padR > sWorldY1
        ) {
          continue;
        }

        const [br, bg, bb] = hexToRgb(stroke.colorHex);
        const rPx = Math.max(4, stroke.radiusCells * pxPerCell);
        const innerStop = Math.max(0.05, Math.min(0.84, 1 - stroke.softness * 0.86));
        const step = Math.max(0.25, stroke.radiusCells * 0.36);
        const pScale = Math.max(0.35, Math.min(2.2, stroke.patternScale ?? 1.0));
        const edgeNoise = Math.max(0, Math.min(1, stroke.edgeNoise ?? 0.55));
        const isCloud = stroke.pattern === "watercolor_cloud";
        const isMottle = stroke.pattern === "vellum_mottle";
        const isDry = stroke.pattern === "dry_brush";
        const isStipple = stroke.pattern === "stipple";
        if (!isStipple) {
          hasWash = true;
          if (isCloud) hasCloud = true;
          if (isMottle) hasMottle = true;
          if (isDry) hasDry = true;
          edgeSum += edgeNoise;
          scaleSum += pScale;
          washCount++;
        }

        let rngState = ((stroke.seed || 17) * 2654435761) >>> 0;
        const nextRand = () => {
          rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
          return rngState / 4294967296;
        };

        for (let i = 0; i < stroke.points.length; i++) {
          const a = stroke.points[i];
          const b = i + 1 < stroke.points.length ? stroke.points[i + 1] : a;
          const dist = Math.hypot(b.x - a.x, b.y - a.y);
          const steps = i + 1 < stroke.points.length ? Math.max(1, Math.ceil(dist / step)) : 1;
          for (let s = 0; s < steps; s++) {
            const t = steps > 1 ? s / steps : 0;
            const cxCell = a.x + (b.x - a.x) * t;
            const cyCell = a.y + (b.y - a.y) * t;

            if (isStipple) {
              // Deterministic WORLD-SPACE antique ink stipple flecks (100% zoom & pan invariant!)
              const densityInv = 1 / Math.max(0.55, Math.sqrt(pScale));
              const dotCount = Math.min(
                240,
                Math.max(24, Math.round(stroke.radiusCells * stroke.radiusCells * 24 * densityInv)),
              );
              const dotAlpha = Math.max(0.14, Math.min(0.85, stroke.opacity * 0.68));
              lctx.fillStyle = `rgba(${br}, ${bg}, ${bb}, ${dotAlpha.toFixed(3)})`;
              for (let d = 0; d < dotCount; d++) {
                const ang = nextRand() * Math.PI * 2;
                const rad = Math.sqrt(nextRand()) * stroke.radiusCells;
                const dxCell = cxCell + Math.cos(ang) * rad;
                const dyCell = cyCell + Math.sin(ang) * rad;
                const sizeCells = (0.018 + nextRand() * 0.024) * pScale;
                if (
                  dxCell < sWorldX0 - 0.1 ||
                  dxCell > sWorldX1 + 0.1 ||
                  dyCell < sWorldY0 - 0.1 ||
                  dyCell > sWorldY1 + 0.1
                ) {
                  continue;
                }
                const px = (dxCell - x0) * sx;
                const py = (dyCell - y0) * sy;
                const sz = Math.max(0.85, sizeCells * pxPerCell);
                if (sz >= 1.9) {
                  lctx.beginPath();
                  lctx.arc(px, py, sz * 0.52, 0, Math.PI * 2);
                  lctx.fill();
                } else {
                  lctx.fillRect(px, py, sz, sz);
                }
              }
            } else {
              const organicAmt = isMottle
                ? Math.max(0.68, edgeNoise, stroke.roughness)
                : isCloud
                  ? Math.max(0.52, edgeNoise, stroke.roughness)
                  : Math.max(edgeNoise, stroke.roughness);
              if (organicAmt <= 0.05 && !isDry && !isMottle) {
                const lx = (cxCell - x0) * sx;
                const ly = (cyCell - y0) * sy;
                if (lx + rPx < sx0 || lx - rPx > sx1 || ly + rPx < sy0 || ly - rPx > sy1) {
                  continue;
                }
                const la = Math.max(0.03, Math.min(0.88, stroke.opacity * 0.48));
                const grad = lctx.createRadialGradient(lx, ly, rPx * innerStop * 0.2, lx, ly, rPx);
                grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${la.toFixed(3)})`);
                grad.addColorStop(innerStop, `rgba(${br}, ${bg}, ${bb}, ${(la * 0.62).toFixed(3)})`);
                grad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
                lctx.fillStyle = grad;
                lctx.beginPath();
                lctx.arc(lx, ly, rPx, 0, Math.PI * 2);
                lctx.fill();
              } else {
                // Organic multi-lobe elliptically-warped watercolor / vellum-mottle pigment cluster (zero circular airbrush blobs!)
                const lobeCount = effFastInteractive ? 2 : isMottle ? 8 : isCloud ? 7 : 5;
                const baseAlpha = Math.max(
                  0.022,
                  Math.min(0.86, stroke.opacity * (isMottle ? 0.19 : isCloud ? 0.21 : isDry ? 0.30 : 0.24)),
                );
                for (let lb = 0; lb < lobeCount; lb++) {
                  const ang = nextRand() * Math.PI * 2;
                  const spread = (isMottle ? 0.24 : 0.14) + organicAmt * (isMottle ? 0.42 : 0.34);
                  const offR = (lb === 0 ? 0.08 : 0.16 + nextRand() * spread) * stroke.radiusCells;
                  const lRadScale = lb === 0 ? (isMottle ? 0.82 : 0.88) : (isMottle ? 0.42 : 0.50) + nextRand() * 0.46;
                  const lx = (cxCell + Math.cos(ang) * offR - x0) * sx;
                  const ly = (cyCell + Math.sin(ang) * offR - y0) * sy;
                  const lr = Math.max(3, rPx * lRadScale);
                  // Keep exact full-plate PRNG sequence invariant across dirty sub-rect patches!
                  if (lx + lr * 1.55 < 0 || lx - lr * 1.55 > plateW || ly + lr * 1.55 < 0 || ly - lr * 1.55 > plateH) {
                    continue;
                  }
                  const ellAng = nextRand() * Math.PI;
                  const aspect = 1.0 + (nextRand() - 0.35) * (0.24 + organicAmt * (isMottle ? 0.56 : 0.46));
                  const ax = Math.max(0.64, Math.min(1.52, aspect));
                  const ay = 1 / Math.sqrt(ax);
                  const ca = Math.cos(ellAng);
                  const sa = Math.sin(ellAng);
                  const la = baseAlpha * (lb === 0 ? 1.0 : 0.52 + nextRand() * 0.38);

                  // Skip expensive gradient rasterization for lobes outside dirty rect S (PRNG already advanced!)
                  if (isDirtyPatch && (lx + lr * 1.55 < sx0 || lx - lr * 1.55 > sx1 || ly + lr * 1.55 < sy0 || ly - lr * 1.55 > sy1)) {
                    continue;
                  }

                  lctx.setTransform(ca * ax, sa * ax, -sa * ay, ca * ay, lx, ly);
                  const grad = lctx.createRadialGradient(0, 0, lr * innerStop * 0.16, 0, 0, lr);
                  if ((isCloud || isMottle) && lb > 0 && edgeNoise > 0.32) {
                    grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${(la * (isMottle ? 0.78 : 0.84)).toFixed(3)})`);
                    grad.addColorStop(Math.min(0.88, innerStop + 0.14), `rgba(${br}, ${bg}, ${bb}, ${(la * 0.66).toFixed(3)})`);
                  } else {
                    grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${la.toFixed(3)})`);
                    grad.addColorStop(innerStop, `rgba(${br}, ${bg}, ${bb}, ${(la * 0.58).toFixed(3)})`);
                  }
                  grad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
                  lctx.fillStyle = grad;
                  lctx.beginPath();
                  lctx.arc(0, 0, lr, 0, Math.PI * 2);
                  lctx.fill();
                }
              }
            }
          }
        }
      }

      lctx.setTransform(1, 0, 0, 1, 0, 0);

      // Fast zoom-invariant world-space rag granulation & dry-brush tooth modulation!
      if (!effFastInteractive && hasWash && washCount > 0) {
        const avgEdge = edgeSum / washCount;
        const avgScale = scaleSum / washCount;
        if (hasDry) {
          const dryCan = getDryBrushPatternCanvas();
          if (dryCan) {
            const pat = lctx.createPattern(dryCan, "repeat");
            if (pat) {
              applyWorldPatternMatrix(pat, dryCan, 5.2 * avgScale);
              lctx.save();
              lctx.globalCompositeOperation = "destination-out";
              lctx.globalAlpha = Math.max(0.52, Math.min(0.86, 0.54 + avgEdge * 0.30));
              lctx.fillStyle = pat;
              lctx.fillRect(sx0, sy0, sw, sh);
              lctx.restore();
            }
          }
        } else if (hasMottle || hasCloud || avgEdge > 0.22) {
          const granCan = getGranulationPatternCanvas();
          if (granCan) {
            const pat = lctx.createPattern(granCan, "repeat");
            if (pat) {
              applyWorldPatternMatrix(pat, granCan, (hasMottle ? 6.4 : 4.8) * avgScale);
              lctx.save();
              lctx.globalCompositeOperation = "destination-out";
              lctx.globalAlpha = Math.min(
                hasMottle ? 0.44 : 0.34,
                (hasMottle ? 0.20 : hasCloud ? 0.13 : 0.05) + avgEdge * 0.22,
              );
              lctx.fillStyle = pat;
              lctx.fillRect(sx0, sy0, sw, sh);
              lctx.restore();
            }
          }
        }
      }
    };

    // 5.0 Optional base painted biome watercolor raster (e.g., imported from Wonderdraft ground layer).
    // Strictly clipped to dry landmass (`destination-in`) just like Wonderdraft's terrain shader, so soft
    // land-brush overspray and erased-island ghosts never bleed into the surrounding ocean!
    if (
      !canAppendIncremental &&
      groundBiomesOn &&
      groundBiomesOp > 0.005 &&
      world.biomeRasterVisible !== false &&
      biomeRasterImg &&
      biomeRasterImg.naturalWidth > 0 &&
      biomeRasterImg.naturalHeight > 0
    ) {
      const bw = biomeRasterImg.naturalWidth;
      const bh = biomeRasterImg.naturalHeight;
      const rb = world.biomeRasterBounds ?? { x0: 0, y0: 0, x1: wCells, y1: hCells };
      const rbW = Math.max(0.01, rb.x1 - rb.x0);
      const rbH = Math.max(0.01, rb.y1 - rb.y0);
      const ix0 = Math.max(sWorldX0, rb.x0);
      const iy0 = Math.max(sWorldY0, rb.y0);
      const ix1 = Math.min(sWorldX1, rb.x1);
      const iy1 = Math.min(sWorldY1, rb.y1);

      if (ix1 > ix0 && iy1 > iy0) {
        const srcX = ((ix0 - rb.x0) / rbW) * bw;
        const srcY = ((iy0 - rb.y0) / rbH) * bh;
        const srcW = Math.max(1, ((ix1 - ix0) / rbW) * bw);
        const srcH = Math.max(1, ((iy1 - iy0) / rbH) * bh);

        const plateSpanX = Math.max(0.01, x1 - x0);
        const plateSpanY = Math.max(0.01, y1 - y0);
        const dstX = ((ix0 - x0) / plateSpanX) * plateW;
        const dstY = ((iy0 - y0) / plateSpanY) * plateH;
        const dstW = ((ix1 - ix0) / plateSpanX) * plateW;
        const dstH = ((iy1 - iy0) / plateSpanY) * plateH;

        lctx.save();
        if (isDirtyPatch) {
          lctx.beginPath();
          lctx.rect(sx0, sy0, sw, sh);
          lctx.clip();
        }
        lctx.globalCompositeOperation = "source-over";
        lctx.clearRect(sx0, sy0, sw, sh);
        lctx.imageSmoothingEnabled = true;
        lctx.imageSmoothingQuality = "high";
        lctx.drawImage(biomeRasterImg, srcX, srcY, srcW, srcH, dstX, dstY, dstW, dstH);
        lctx.globalCompositeOperation = "destination-in";
        lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        lctx.restore();

        preCtx.save();
        preCtx.globalAlpha = Math.max(0, Math.min(1, (world.biomeRasterOpacity ?? 0.94) * groundBiomesOp));
        preCtx.globalCompositeOperation = "source-over";
        preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
        preCtx.restore();
      }
    }

    const drawCrackedEarthBucket = (
      crackedBucket: WorldBiomeStroke[],
      pScale: number,
      blendMode: WorldBiomeBlendMode,
      maskClip: "land" | "ocean" | "none",
    ) => {
      const cellSize = Math.max(0.2, Math.min(1.4, 0.56 * pScale));
      const hashPt = (gx: number, gy: number, salt: number) => {
        let n = Math.imul(gx, 374761393) + Math.imul(gy, 668265263) + Math.imul(salt, 1442695041);
        n = (n ^ (n >>> 13)) >>> 0;
        n = Math.imul(n, 1274126177) >>> 0;
        return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
      };
      const siteOf = (gx: number, gy: number): [number, number] => [
        (gx + 0.16 + hashPt(gx, gy, 19) * 0.68) * cellSize,
        (gy + 0.16 + hashPt(gx, gy, 47) * 0.68) * cellSize,
      ];
      const circumcenter = (
        ax: number,
        ay: number,
        bx: number,
        by: number,
        cx: number,
        cy: number,
      ): [number, number] => {
        const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
        if (Math.abs(d) < 1e-6) return [(ax + bx + cx) / 3, (ay + by + cy) / 3];
        const a2 = ax * ax + ay * ay;
        const b2 = bx * bx + by * by;
        const c2 = cx * cx + cy * cy;
        const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
        const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
        const centX = (ax + bx + cx) / 3;
        const centY = (ay + by + cy) / 3;
        const dist = Math.hypot(ux - centX, uy - centY);
        if (dist > cellSize * 0.72) {
          const k = (cellSize * 0.72) / dist;
          return [centX + (ux - centX) * k, centY + (uy - centY) * k];
        }
        return [ux, uy];
      };

      let cMinX = Infinity;
      let cMaxX = -Infinity;
      let cMinY = Infinity;
      let cMaxY = -Infinity;
      for (const st of crackedBucket) {
        const pad = st.radiusCells * 1.15;
        for (const pt of st.points) {
          if (pt.x - pad < cMinX) cMinX = pt.x - pad;
          if (pt.x + pad > cMaxX) cMaxX = pt.x + pad;
          if (pt.y - pad < cMinY) cMinY = pt.y - pad;
          if (pt.y + pad > cMaxY) cMaxY = pt.y + pad;
        }
      }
      const bx0 = Math.max(sWorldX0 - cellSize, cMinX);
      const by0 = Math.max(sWorldY0 - cellSize, cMinY);
      const bx1 = Math.min(sWorldX1 + cellSize, cMaxX);
      const by1 = Math.min(sWorldY1 + cellSize, cMaxY);
      if (bx1 <= bx0 || by1 <= by0) return;

      const gx0 = Math.floor(bx0 / cellSize) - 1;
      const gy0 = Math.floor(by0 / cellSize) - 1;
      const gx1 = Math.ceil(bx1 / cellSize) + 1;
      const gy1 = Math.ceil(by1 / cellSize) + 1;
      const cols = gx1 - gx0 + 1;
      const rows = gy1 - gy0 + 1;

      const siteX = new Float32Array((cols + 1) * (rows + 1));
      const siteY = new Float32Array((cols + 1) * (rows + 1));
      for (let j = 0; j <= rows; j++) {
        for (let i = 0; i <= cols; i++) {
          const [px, py] = siteOf(gx0 + i, gy0 + j);
          const k = j * (cols + 1) + i;
          siteX[k] = px;
          siteY[k] = py;
        }
      }
      const triA_X = new Float32Array(cols * rows);
      const triA_Y = new Float32Array(cols * rows);
      const triB_X = new Float32Array(cols * rows);
      const triB_Y = new Float32Array(cols * rows);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k00 = j * (cols + 1) + i;
          const k10 = k00 + 1;
          const k01 = k00 + (cols + 1);
          const k11 = k01 + 1;
          const [ax, ay] = circumcenter(
            siteX[k00], siteY[k00], siteX[k10], siteY[k10], siteX[k01], siteY[k01],
          );
          const [bx, by] = circumcenter(
            siteX[k10], siteY[k10], siteX[k11], siteY[k11], siteX[k01], siteY[k01],
          );
          const q = j * cols + i;
          triA_X[q] = ax;
          triA_Y[q] = ay;
          triB_X[q] = bx;
          triB_Y[q] = by;
        }
      }

      const sampleInfluence = (mx: number, my: number): { w: number; color: string } => {
        let bestW = 0;
        let bestColor = "#332418";
        for (const st of crackedBucket) {
          const r = Math.max(0.25, st.radiusCells);
          const r2 = r * r;
          let minD2 = Infinity;
          for (let p = 0; p < st.points.length; p++) {
            const a = st.points[p];
            const b = p + 1 < st.points.length ? st.points[p + 1] : a;
            const abx = b.x - a.x;
            const aby = b.y - a.y;
            const len2 = abx * abx + aby * aby;
            let d2: number;
            if (len2 < 1e-6) {
              d2 = (mx - a.x) * (mx - a.x) + (my - a.y) * (my - a.y);
            } else {
              const t = Math.max(0, Math.min(1, ((mx - a.x) * abx + (my - a.y) * aby) / len2));
              const qx = a.x + abx * t;
              const qy = a.y + aby * t;
              d2 = (mx - qx) * (mx - qx) + (my - qy) * (my - qy);
            }
            if (d2 < minD2) minD2 = d2;
          }
          if (minD2 < r2) {
            const distNorm = Math.sqrt(minD2) / r;
            const feather = Math.max(0.18, st.softness);
            const t = Math.max(0, Math.min(1, (1 - distNorm) / feather));
            const smooth = t * t * (3 - 2 * t) * st.opacity;
            if (smooth > bestW) {
              bestW = smooth;
              bestColor = st.colorHex;
            }
          }
        }
        return { w: bestW, color: bestColor };
      };

      const baseLw = Math.max(0.62, Math.min(2.3, 0.92 * Math.pow(pxPerCell / 32, 0.72) * Math.pow(pScale, 0.35)));
      const bevelOff = Math.max(0.55, baseLw * 0.78);
      interface CrackEdgeRec {
        sx0: number;
        sy0: number;
        kx: number;
        ky: number;
        sx1: number;
        sy1: number;
        cr: number;
        cg: number;
        cb: number;
        w: number;
        hasSpur: boolean;
        spurX: number;
        spurY: number;
      }
      const edges: CrackEdgeRec[] = [];

      const collectEdge = (p0x: number, p0y: number, p1x: number, p1y: number, edgeSalt: number) => {
        const mx = (p0x + p1x) * 0.5;
        const my = (p0y + p1y) * 0.5;
        const { w, color } = sampleInfluence(mx, my);
        if (w < 0.05) return;
        const [cr, cg, cb] = hexToRgb(color);
        const sx0 = (p0x - x0) * sx;
        const sy0 = (p0y - y0) * sy;
        const sx1 = (p1x - x0) * sx;
        const sy1 = (p1y - y0) * sy;
        const dx = sx1 - sx0;
        const dy = sy1 - sy0;
        const len = Math.hypot(dx, dy);
        if (len < 1.2) return;
        const kink = (hashPt(Math.round(mx * 100), Math.round(my * 100), edgeSalt) - 0.5) * 0.24;
        const kx = (sx0 + sx1) * 0.5 - dy * kink;
        const ky = (sy0 + sy1) * 0.5 + dx * kink;
        let hasSpur = false;
        let spurX = kx;
        let spurY = ky;
        if (w > 0.42 && hashPt(Math.round(mx * 130), Math.round(my * 130), edgeSalt + 7) > 0.58) {
          hasSpur = true;
          const spurAngle = Math.atan2(dy, dx) + (edgeSalt % 2 === 0 ? 1.15 : -1.15);
          const spurLen = len * (0.28 + hashPt(Math.round(mx * 97), Math.round(my * 97), edgeSalt + 13) * 0.28);
          spurX = kx + Math.cos(spurAngle) * spurLen;
          spurY = ky + Math.sin(spurAngle) * spurLen;
        }
        edges.push({ sx0, sy0, kx, ky, sx1, sy1, cr, cg, cb, w, hasSpur, spurX, spurY });
      };

      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const q = j * cols + i;
          collectEdge(triA_X[q], triA_Y[q], triB_X[q], triB_Y[q], 11);
          if (i + 1 < cols) {
            collectEdge(triB_X[q], triB_Y[q], triA_X[q + 1], triA_Y[q + 1], 23);
          }
          if (j + 1 < rows) {
            collectEdge(triB_X[q], triB_Y[q], triA_X[q + cols], triA_Y[q + cols], 37);
          }
        }
      }
      if (edges.length === 0) return;

      lctx.save();
      if (isDirtyPatch) {
        lctx.beginPath();
        lctx.rect(sx0, sy0, sw, sh);
        lctx.clip();
      }
      lctx.lineCap = "round";
      lctx.lineJoin = "round";

      // Pass 1: Subtle light cream micro-bevel adjacent to fissures so desert mud plates pop crisply!
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(sx0, sy0, sw, sh);
      for (let ei = 0; ei < edges.length; ei++) {
        const e = edges[ei];
        lctx.strokeStyle = `rgba(248, 240, 218, ${Math.min(0.42, e.w * 0.34).toFixed(3)})`;
        lctx.lineWidth = Math.max(0.55, baseLw * (0.65 + e.w * 0.35));
        lctx.beginPath();
        lctx.moveTo(e.sx0 + bevelOff, e.sy0 + bevelOff);
        lctx.lineTo(e.kx + bevelOff, e.ky + bevelOff);
        lctx.lineTo(e.sx1 + bevelOff, e.sy1 + bevelOff);
        lctx.stroke();
      }
      if (maskClip === "land") {
        lctx.globalCompositeOperation = "destination-in";
        lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      } else if (maskClip === "ocean") {
        lctx.globalCompositeOperation = "destination-out";
        lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      }
      preCtx.save();
      preCtx.globalCompositeOperation = "source-over";
      preCtx.globalAlpha = 0.85;
      preCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      preCtx.restore();

      // Pass 2: Crisp dark Voronoi mud fissures & hairline fracture spurs!
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(sx0, sy0, sw, sh);
      for (let ei = 0; ei < edges.length; ei++) {
        const e = edges[ei];
        lctx.strokeStyle = `rgba(${e.cr}, ${e.cg}, ${e.cb}, ${Math.min(0.86, e.w * 0.78).toFixed(3)})`;
        lctx.lineWidth = baseLw * (0.72 + e.w * 0.45);
        lctx.beginPath();
        lctx.moveTo(e.sx0, e.sy0);
        lctx.lineTo(e.kx, e.ky);
        lctx.lineTo(e.sx1, e.sy1);
        lctx.stroke();

        if (e.hasSpur) {
          lctx.strokeStyle = `rgba(${e.cr}, ${e.cg}, ${e.cb}, ${Math.min(0.55, e.w * 0.48).toFixed(3)})`;
          lctx.lineWidth = Math.max(0.55, baseLw * 0.62);
          lctx.beginPath();
          lctx.moveTo(e.kx, e.ky);
          lctx.lineTo(e.spurX, e.spurY);
          lctx.stroke();
        }
      }
      if (maskClip === "land") {
        lctx.globalCompositeOperation = "destination-in";
        lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      } else if (maskClip === "ocean") {
        lctx.globalCompositeOperation = "destination-out";
        lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      }
      lctx.restore();
      compositePaintOverlay(blendMode);
    };

    const runStrokeStream = (strokes: WorldBiomeStroke[], maskClip: "land" | "ocean" | "none") => {
      if (strokes.length === 0) return;
      const getRunMeta = (s: WorldBiomeStroke) => {
        const pat = s.pattern ?? "solid";
        const defaultBlend: WorldBiomeBlendMode =
          pat === "cracked_earth" ? "multiply" : pat === "stipple" ? "opaque" : "watercolor";
        const blend = s.blendMode ?? defaultBlend;
        const pScaleBucket = Math.round((s.patternScale ?? 1.0) * 20) / 20;
        const kind =
          pat === "cracked_earth"
            ? "cracked"
            : pat === "stipple"
              ? "stipple"
              : pat === "dry_brush"
                ? "dry"
                : pat === "vellum_mottle"
                  ? "mottle"
                  : pat === "watercolor_cloud"
                    ? "cloud"
                    : "wash";
        const key =
          kind === "cracked" || kind === "dry" || kind === "mottle"
            ? `${kind}|${pScaleBucket}|${blend}`
            : `${kind}|${blend}`;
        return { key, kind, pScaleBucket, blend };
      };

      let runStart = 0;
      while (runStart < strokes.length) {
        const meta = getRunMeta(strokes[runStart]);
        let runEnd = runStart + 1;
        while (runEnd < strokes.length && getRunMeta(strokes[runEnd]).key === meta.key) {
          runEnd++;
        }
        const slice = strokes.slice(runStart, runEnd);
        if (meta.kind === "cracked") {
          if (!effFastInteractive) {
            drawCrackedEarthBucket(slice, meta.pScaleBucket, meta.blend, maskClip);
          }
        } else {
          lctx.save();
          if (isDirtyPatch) {
            lctx.beginPath();
            lctx.rect(sx0, sy0, sw, sh);
            lctx.clip();
          }
          lctx.globalCompositeOperation = "source-over";
          lctx.clearRect(sx0, sy0, sw, sh);
          drawStrokeBatch(slice);
          if (maskClip === "land") {
            lctx.globalCompositeOperation = "destination-in";
            lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
          } else if (maskClip === "ocean") {
            lctx.globalCompositeOperation = "destination-out";
            lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
          }
          lctx.restore();
          compositePaintOverlay(meta.blend);
        }
        runStart = runEnd;
      }
    };

    // 5a. Ocean-only organic watercolor washes (clipped strictly outside dry landmass)
    runStrokeStream(oceanStrokes, "ocean");

    // 5b. Land-only watercolor biome washes, dry brush, stipple flecks & cracked-earth fissures!
    runStrokeStream(landStrokes, "land");

    // 5c. Unclipped full-map atmospheric washes ("both")
    runStrokeStream(bothStrokes, "none");

    // 5d. Apply seamless world-locked antique rag-vellum paper texture strictly over landmass onto bakedPaperCanvas
    // Cached separately from Step 5e shoreline overlays so Beach Tint / Shore Halo / Coast Ink sliders pay 0ms biome & paper cost!
    const canReuseBakedPaper = Boolean(
      !isDirtyPatch &&
        canAppendIncremental &&
        strokesToProcess.length === 0 &&
        reuseSlot &&
        reuseSlot.bakedLandTexSig === landTexSig &&
        reuseSlot.bakedPaperCanvas.width === plateW &&
        reuseSlot.bakedPaperCanvas.height === plateH,
    );
    if (!canReuseBakedPaper) {
      paperCtx.globalCompositeOperation = "source-over";
      paperCtx.clearRect(sx0, sy0, sw, sh);
      paperCtx.drawImage(preOverlayPaintCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);

      if (landImg && landTexStr > 0.01) {
        lctx.globalCompositeOperation = "source-over";
        lctx.clearRect(sx0, sy0, sw, sh);
        const pat = lctx.createPattern(landImg, "repeat");
        if (pat) {
          applyWorldPatternMatrix(pat, landImg, 11 * landTexScale);
          lctx.fillStyle = pat;
          lctx.fillRect(sx0, sy0, sw, sh);
          lctx.globalCompositeOperation = "destination-in";
          lctx.drawImage(landMaskCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
          paperCtx.save();
          paperCtx.globalAlpha = Math.min(0.92, landTexStr * (0.58 + grainStr * 0.36));
          paperCtx.globalCompositeOperation = "soft-light";
          paperCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
          paperCtx.globalAlpha = Math.min(0.32, landTexStr * (0.10 + grainStr * 0.14));
          paperCtx.globalCompositeOperation = "multiply";
          paperCtx.drawImage(paintOverlay, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
          paperCtx.restore();
        }
      }
    }

    // 5e. Blit cached bakedPaperCanvas + Post-Texture Shallow Shore Halo + Inner Beach Tint + Edge Stain + Crisp Coastline Ink!
    pctx.globalCompositeOperation = "source-over";
    pctx.clearRect(sx0, sy0, sw, sh);
    pctx.drawImage(bakedPaperCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);

    // Water-side luminous Shore Halo composited AFTER Step 4 ocean texture so dark oceanTexPigment never washes out the halo!
    if (hasCoastShoreHalo) {
      pctx.save();
      pctx.globalCompositeOperation = "source-over";
      pctx.globalAlpha = 0.86;
      pctx.drawImage(coastShoreHaloCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      pctx.globalCompositeOperation = "soft-light";
      pctx.globalAlpha = 0.28;
      pctx.drawImage(coastShoreHaloCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      pctx.restore();
    }
    if (hasCoastBeach) {
      pctx.save();
      pctx.globalCompositeOperation = "source-over";
      pctx.globalAlpha = 0.68;
      pctx.drawImage(coastBeachCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      pctx.globalCompositeOperation = "soft-light";
      pctx.globalAlpha = 0.36;
      pctx.drawImage(coastBeachCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      pctx.restore();
    }
    if (hasCoastStain) {
      pctx.save();
      pctx.globalCompositeOperation = "multiply";
      pctx.globalAlpha = 0.88;
      pctx.drawImage(coastStainCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      pctx.globalCompositeOperation = "source-over";
      pctx.globalAlpha = 0.24;
      pctx.drawImage(coastStainCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
      pctx.restore();
    }

    pctx.save();
    pctx.globalCompositeOperation = "source-over";
    pctx.drawImage(coastInkCanvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);
    pctx.restore();
  }

  const nextStrokeSigs = canAppendIncremental && reuseSlot
    ? [...reuseSlot.bakedStrokeSigs, ...strokesToProcess.map(computeSingleBiomeStrokeSig)]
    : allStrokes.map(computeSingleBiomeStrokeSig);
  const nextHasBoth = canAppendIncremental && reuseSlot
    ? reuseSlot.bakedHasBothStroke || strokesToProcess.some((s) => s.target === "both")
    : allStrokes.some((s) => s.target === "both");
  const nextFastInteractive = isDirtyPatch
    ? Boolean(dirtyPatch?.fastInteractiveIfHuge && (reuseSlot?.fastInteractive || effFastInteractive))
    : fastInteractive;

  return {
    key: `${docSig}|${geoBoundsKey}`,
    docSig,
    topoSig,
    coreSubstrateSig,
    shoreOverlaySig,
    bakedLandTexSig: landTexSig,
    geoSig,
    geoBoundsKey,
    fastInteractive: nextFastInteractive,
    x0,
    y0,
    x1,
    y1,
    width: plateW,
    height: plateH,
    pxPerCell,
    plateCanvas,
    landMaskCanvas,
    substrateCanvas,
    coastStainCanvas,
    coastBeachCanvas,
    coastShoreHaloCanvas,
    coastInkCanvas,
    hasCoastStain,
    hasCoastBeach,
    hasCoastShoreHalo,
    sdfLandBin,
    sdfFwBin,
    sdfDOut,
    sdfDIn,
    sdfDFw,
    sdfDFwOut,
    sdfHasFw,
    preOverlayPaintCanvas,
    bakedPaperCanvas,
    bakedRasterSig: rasterSig,
    bakedStrokeRefs: allStrokes.slice(),
    bakedStrokeSigs: nextStrokeSigs,
    bakedHasBothStroke: nextHasBoth,
  };
}

function resolveEffectivePlateWorld(
  doc: DcMapDocument,
  world: WorldMapData,
  dmView: boolean,
): WorldMapData {
  const activeRealmId = doc.activeLevelId || doc.levels[0]?.id || "lvl-world";
  const fallbackRealmId = doc.levels[0]?.id || activeRealmId;
  const baseBiomesLayer = doc.layers.find(
    (l) =>
      (l.levelId || fallbackRealmId) === activeRealmId &&
      l.kind === "world_biomes",
  );
  if (!baseBiomesLayer) return world;
  const effBioVis =
    baseBiomesLayer.visible &&
    (!baseBiomesLayer.dmOnly || dmView) &&
    world.groundBiomesVisible !== false;
  const effBioOp = Math.max(
    0,
    Math.min(1, baseBiomesLayer.opacity * (world.groundBiomesOpacity ?? 1)),
  );
  if (
    effBioVis !== (world.groundBiomesVisible !== false) ||
    Math.abs(effBioOp - (world.groundBiomesOpacity ?? 1)) > 0.004
  ) {
    return {
      ...world,
      groundBiomesVisible: effBioVis,
      groundBiomesOpacity: effBioOp,
    };
  }
  return world;
}

function resolveWorldPlateContext(
  doc: DcMapDocument,
  world: WorldMapData,
  assetLookup: Map<string, VaultAsset>,
) {
  const oceanTexUrl = world.theme.oceanTextureAssetId
    ? resolveAssetUrl(world.theme.oceanTextureAssetId, assetLookup)
    : "";
  const landTexUrl = world.theme.landTextureAssetId
    ? resolveAssetUrl(world.theme.landTextureAssetId, assetLookup)
    : "";
  const oceanImg = oceanTexUrl ? texturePool.get(oceanTexUrl) : null;
  const landImg = landTexUrl ? texturePool.get(landTexUrl) : null;
  const biomeRasterImg = world.biomeRasterB64 ? texturePool.get(world.biomeRasterB64) : null;

  const realmDocId = `${doc.id}:${doc.activeLevelId || "default"}`;
  const topoSig = getWorldTopologySig(realmDocId, world);
  const coreSubstrateSig = getWorldCoreSubstrateSig(realmDocId, world, Boolean(oceanImg));
  const shoreOverlaySig = getWorldShoreOverlaySig(world.theme);
  const landTexSig = `${landImg ? "1" : "0"}:${world.theme.landTextureAssetId ?? ""}:${(world.theme.landTextureScale ?? 1).toFixed(2)}:${(world.theme.landTextureStrength ?? 0.72).toFixed(2)}:${world.theme.paperGrainStrength.toFixed(2)}`;
  const geoSig = getWorldGeoSubstrateSig(realmDocId, world, Boolean(oceanImg));
  const rasterSig = world.biomeRasterB64
    ? `${world.biomeRasterB64.length}:${biomeRasterImg ? "1" : "0"}:${world.biomeRasterVisible === false ? "0" : "1"}:${(world.biomeRasterOpacity ?? 0.94).toFixed(2)}:${world.biomeRasterBounds ? `${world.biomeRasterBounds.x0.toFixed(2)},${world.biomeRasterBounds.y0.toFixed(2)},${world.biomeRasterBounds.x1.toFixed(2)},${world.biomeRasterBounds.y1.toFixed(2)}` : "full"}`
    : "nobrast";
  const docSig = [
    geoSig,
    rasterSig,
    computeBiomeSignature(world),
    landImg ? "1" : "0",
  ].join("|");

  return {
    oceanImg,
    landImg,
    biomeRasterImg,
    realmDocId,
    topoSig,
    coreSubstrateSig,
    shoreOverlaySig,
    landTexSig,
    geoSig,
    rasterSig,
    docSig,
  };
}

function getOrBuildWorldBasePlate(
  doc: DcMapDocument,
  world: WorldMapData,
  assetLookup: Map<string, VaultAsset>,
  targetW: number,
  targetH: number,
  opts: RenderOptions,
): CachedWorldBasePlate | null {
  if (typeof document === "undefined") return null;

  const wCells = Math.max(1, doc.canvas.widthCells);
  const hCells = Math.max(1, doc.canvas.heightCells);
  const aspect = Math.max(0.4, Math.min(3.5, targetW / Math.max(1, targetH)));

  const {
    oceanImg,
    landImg,
    biomeRasterImg,
    topoSig,
    coreSubstrateSig,
    shoreOverlaySig,
    landTexSig,
    geoSig,
    rasterSig,
    docSig,
  } = resolveWorldPlateContext(doc, world, assetLookup);

  const recordActive = (plate: CachedWorldBasePlate | null): CachedWorldBasePlate | null => {
    if (plate) {
      lastRenderedWorldPlate = plate;
      lastRenderedWorldDocId = doc.id;
    }
    return plate;
  };

  const isExport = !opts.viewportCells && targetW > 2200;
  const overviewW = isExport
    ? Math.min(2560, Math.max(1920, Math.round(targetW * 0.65)))
    : world.gridW >= 360
      ? 1920
      : 1440;
  const overviewH = Math.max(360, Math.round(overviewW / aspect));
  const overviewPpc = ((overviewW / wCells) + (overviewH / hCells)) * 0.5;
  const overviewKey = `${docSig}|0.000,0.000,${wCells.toFixed(3)},${hCells.toFixed(3)}|${overviewW}x${overviewH}`;

  const vp = opts.viewportCells;
  const isInteractiveBaseMut = Boolean(opts.interactive || vp?.allowDetailPlate === false);
  const dpr = vp ? Math.max(1, Math.min(2, vp.dpr ?? 1)) : 1;
  const desiredPpc = opts.pixelsPerCell * dpr;

  // Compute the ACTUAL achievable Detail Plate pxPerCell under maxSide = 1088 & 18% pad (MapCanvas already
  // supplies 22% viewport overscan!). Comparing reuse against `achievableDetailPpc` eliminates the 0%-hit-rate
  // thrash on 1080p/1440p/HiDPI monitors AND skips building a blurrier 1088px Detail Plate whenever the 1920px
  // Overview Plate already delivers higher pixel density!
  const DETAIL_MAX_SIDE = 1088;
  const DETAIL_PAD_RATIO = 0.18;
  const vMinXClamped = vp ? Math.max(0, Math.min(wCells, vp.minX)) : 0;
  const vMinYClamped = vp ? Math.max(0, Math.min(hCells, vp.minY)) : 0;
  const vMaxXClamped = vp ? Math.max(vMinXClamped + 0.2, Math.min(wCells, vp.maxX)) : wCells;
  const vMaxYClamped = vp ? Math.max(vMinYClamped + 0.2, Math.min(hCells, vp.maxY)) : hCells;
  let achievableDetailPpc = 0;
  if (vp) {
    const visW = vMaxXClamped - vMinXClamped;
    const visH = vMaxYClamped - vMinYClamped;
    const padX = visW * DETAIL_PAD_RATIO;
    const padY = visH * DETAIL_PAD_RATIO;
    const rx0Est = Math.max(0, vMinXClamped - padX);
    const ry0Est = Math.max(0, vMinYClamped - padY);
    const rx1Est = Math.min(wCells, vMaxXClamped + padX);
    const ry1Est = Math.min(hCells, vMaxYClamped + padY);
    const rSpanXEst = Math.max(0.25, rx1Est - rx0Est);
    const rSpanYEst = Math.max(0.25, ry1Est - ry0Est);
    const rawW = rSpanXEst * desiredPpc;
    const rawH = rSpanYEst * desiredPpc;
    const down = Math.max(rawW, rawH) > DETAIL_MAX_SIDE ? DETAIL_MAX_SIDE / Math.max(rawW, rawH) : 1;
    achievableDetailPpc = desiredPpc * down;
  }
  const wantDetail = Boolean(vp && achievableDetailPpc > overviewPpc * 1.12);

  // 0. Fast Interactive Paint / Sculpt / Theme Slider Preview Plate:
  // - When topoSig matches an existing crisp Detail plate, update IT IN-PLACE at 100% crisp resolution
  //   (3-5ms for Beach Tint / Shore Halo / Coast Ink / Edge Stain via pure Step 5e, 0ms SDF for Coast Shadow / Ocean Mottle!)
  // - When zoomed out & coreSubstrateSig matches Overview plate, update Overview IN-PLACE in ~5ms (ZERO blurry 680px drop!)
  // - Only drop to 680px viewport-cropped fastInteractive plate when topology itself mutates (sculpt / Sea Level / Coast Detail)
  //   or zoomed-out full-ocean core shading drags.
  if (isInteractiveBaseMut) {
    if (
      wantDetail &&
      vp &&
      cachedDetailPlate &&
      cachedDetailPlate.topoSig === topoSig &&
      cachedDetailPlate.x0 <= vMinXClamped + 0.02 &&
      cachedDetailPlate.y0 <= vMinYClamped + 0.02 &&
      cachedDetailPlate.x1 >= vMaxXClamped - 0.02 &&
      cachedDetailPlate.y1 >= vMaxYClamped - 0.02 &&
      cachedDetailPlate.pxPerCell >= achievableDetailPpc * 0.72 &&
      cachedDetailPlate.pxPerCell <= achievableDetailPpc * 1.55
    ) {
      if (cachedDetailPlate.docSig === docSig) {
        return recordActive(cachedDetailPlate);
      }
      const coreUnchanged = cachedDetailPlate.coreSubstrateSig === coreSubstrateSig;
      const updatedDetail = buildWorldPlateRegion(
        doc,
        world,
        docSig,
        topoSig,
        coreSubstrateSig,
        shoreOverlaySig,
        landTexSig,
        geoSig,
        rasterSig,
        oceanImg,
        landImg,
        biomeRasterImg,
        cachedDetailPlate.x0,
        cachedDetailPlate.y0,
        cachedDetailPlate.x1,
        cachedDetailPlate.y1,
        cachedDetailPlate.width,
        cachedDetailPlate.height,
        cachedDetailPlate,
        !coreUnchanged,
      );
      if (updatedDetail) {
        cachedDetailPlate = updatedDetail;
        return recordActive(cachedDetailPlate);
      }
    }

    if (
      !wantDetail &&
      cachedOverviewPlate &&
      cachedOverviewPlate.topoSig === topoSig &&
      cachedOverviewPlate.coreSubstrateSig === coreSubstrateSig &&
      cachedOverviewPlate.width === overviewW &&
      cachedOverviewPlate.height === overviewH
    ) {
      if (cachedOverviewPlate.docSig === docSig) {
        return recordActive(cachedOverviewPlate);
      }
      const updatedOv = buildWorldPlateRegion(
        doc,
        world,
        docSig,
        topoSig,
        coreSubstrateSig,
        shoreOverlaySig,
        landTexSig,
        geoSig,
        rasterSig,
        oceanImg,
        landImg,
        biomeRasterImg,
        0,
        0,
        wCells,
        hCells,
        overviewW,
        overviewH,
        cachedOverviewPlate,
        false,
      );
      if (updatedOv) {
        cachedOverviewPlate = updatedOv;
        return recordActive(cachedOverviewPlate);
      }
    }

    if (!cachedOverviewPlate || cachedOverviewPlate.docSig !== docSig) {
      const vMinX = vp ? Math.max(0, Math.min(wCells, vp.minX)) : 0;
      const vMinY = vp ? Math.max(0, Math.min(hCells, vp.minY)) : 0;
      const vMaxX = vp ? Math.max(vMinX + 0.25, Math.min(wCells, vp.maxX)) : wCells;
      const vMaxY = vp ? Math.max(vMinY + 0.25, Math.min(hCells, vp.maxY)) : hCells;
      const visW = vMaxX - vMinX;
      const visH = vMaxY - vMinY;
      const padX = visW * 0.08;
      const padY = visH * 0.08;
      const rx0 = Math.max(0, vMinX - padX);
      const ry0 = Math.max(0, vMinY - padY);
      const rx1 = Math.min(wCells, vMaxX + padX);
      const ry1 = Math.min(hCells, vMaxY + padY);
      const spanX = Math.max(0.25, rx1 - rx0);
      const spanY = Math.max(0.25, ry1 - ry0);
      const regAspect = Math.max(0.35, Math.min(3.5, spanX / spanY));
      const maxFastSide = 680;
      let fastW = regAspect >= 1 ? maxFastSide : Math.max(220, Math.round(maxFastSide * regAspect));
      let fastH = regAspect >= 1 ? Math.max(220, Math.round(maxFastSide / regAspect)) : maxFastSide;
      const screenW = Math.max(220, Math.round(spanX * opts.pixelsPerCell));
      const screenH = Math.max(220, Math.round(spanY * opts.pixelsPerCell));
      if (fastW > screenW && fastH > screenH) {
        fastW = screenW;
        fastH = screenH;
      }

      if (
        cachedInteractivePlate &&
        cachedInteractivePlate.docSig === docSig &&
        cachedInteractivePlate.x0 <= vMinX + 0.02 &&
        cachedInteractivePlate.y0 <= vMinY + 0.02 &&
        cachedInteractivePlate.x1 >= vMaxX - 0.02 &&
        cachedInteractivePlate.y1 >= vMaxY - 0.02
      ) {
        return recordActive(cachedInteractivePlate);
      }

      // Reuse exact bounds of cachedInteractivePlate when topoSig matches so frames 2..N skip SDF completely!
      const reuseFastBounds = Boolean(
        cachedInteractivePlate &&
          cachedInteractivePlate.topoSig === topoSig &&
          cachedInteractivePlate.x0 <= vMinX + 0.02 &&
          cachedInteractivePlate.y0 <= vMinY + 0.02 &&
          cachedInteractivePlate.x1 >= vMaxX - 0.02 &&
          cachedInteractivePlate.y1 >= vMaxY - 0.02,
      );

      const builtFast = buildWorldPlateRegion(
        doc,
        world,
        docSig,
        topoSig,
        coreSubstrateSig,
        shoreOverlaySig,
        landTexSig,
        geoSig,
        rasterSig,
        oceanImg,
        landImg,
        biomeRasterImg,
        reuseFastBounds && cachedInteractivePlate ? cachedInteractivePlate.x0 : rx0,
        reuseFastBounds && cachedInteractivePlate ? cachedInteractivePlate.y0 : ry0,
        reuseFastBounds && cachedInteractivePlate ? cachedInteractivePlate.x1 : rx1,
        reuseFastBounds && cachedInteractivePlate ? cachedInteractivePlate.y1 : ry1,
        reuseFastBounds && cachedInteractivePlate ? cachedInteractivePlate.width : fastW,
        reuseFastBounds && cachedInteractivePlate ? cachedInteractivePlate.height : fastH,
        cachedInteractivePlate,
        true,
      );
      if (builtFast) {
        cachedInteractivePlate = builtFast;
        return recordActive(cachedInteractivePlate);
      }
    }
  } else if (cachedInteractivePlate && cachedInteractivePlate.docSig !== docSig) {
    cachedInteractivePlate = null;
  }

  // 1. When zoomed in inside the live viewport, update/build ONLY the 1:1 Hi-DPI Detail Plate
  //    (skipping an eager 1920px overview rebuild on the same frame — eliminates double-SDF/biome stalls!)
  if (vp && wantDetail) {
    const vMinX = Math.max(0, Math.min(wCells, vp.minX));
    const vMinY = Math.max(0, Math.min(hCells, vp.minY));
    const vMaxX = Math.max(vMinX + 0.2, Math.min(wCells, vp.maxX));
    const vMaxY = Math.max(vMinY + 0.2, Math.min(hCells, vp.maxY));

    // Reuse cachedDetailPlate if it already covers the visible viewport at close achievable resolution!
    if (
      cachedDetailPlate &&
      cachedDetailPlate.docSig === docSig &&
      !cachedDetailPlate.fastInteractive &&
      cachedDetailPlate.x0 <= vMinX + 0.02 &&
      cachedDetailPlate.y0 <= vMinY + 0.02 &&
      cachedDetailPlate.x1 >= vMaxX - 0.02 &&
      cachedDetailPlate.y1 >= vMaxY - 0.02 &&
      cachedDetailPlate.pxPerCell >= achievableDetailPpc * 0.78 &&
      cachedDetailPlate.pxPerCell <= achievableDetailPpc * 1.52
    ) {
      return recordActive(cachedDetailPlate);
    }

    if (vp.allowDetailPlate !== false) {
      // If existing detail plate STILL covers the viewport with matching topoSig, keep its exact bounds
      // so shoreline sliders & biome appends hit 0ms SDF + O(1) incremental/overlay composite!
      const canUpdateInPlace = Boolean(
        cachedDetailPlate &&
          cachedDetailPlate.topoSig === topoSig &&
          cachedDetailPlate.x0 <= vMinX + 0.02 &&
          cachedDetailPlate.y0 <= vMinY + 0.02 &&
          cachedDetailPlate.x1 >= vMaxX - 0.02 &&
          cachedDetailPlate.y1 >= vMaxY - 0.02 &&
          cachedDetailPlate.pxPerCell >= achievableDetailPpc * 0.78 &&
          cachedDetailPlate.pxPerCell <= achievableDetailPpc * 1.52,
      );

      let rx0: number;
      let ry0: number;
      let rx1: number;
      let ry1: number;
      let detW: number;
      let detH: number;

      if (canUpdateInPlace && cachedDetailPlate) {
        rx0 = cachedDetailPlate.x0;
        ry0 = cachedDetailPlate.y0;
        rx1 = cachedDetailPlate.x1;
        ry1 = cachedDetailPlate.y1;
        detW = cachedDetailPlate.width;
        detH = cachedDetailPlate.height;
      } else {
        // Balanced 18% pad (MapCanvas already provides 22% viewport overscan -> sharper coastlines & 100% cache hit!)
        const visW = vMaxX - vMinX;
        const visH = vMaxY - vMinY;
        const padX = visW * DETAIL_PAD_RATIO;
        const padY = visH * DETAIL_PAD_RATIO;
        rx0 = Math.max(0, vMinX - padX);
        ry0 = Math.max(0, vMinY - padY);
        rx1 = Math.min(wCells, vMaxX + padX);
        ry1 = Math.min(hCells, vMaxY + padY);
        const rSpanX = Math.max(0.25, rx1 - rx0);
        const rSpanY = Math.max(0.25, ry1 - ry0);

        // Cap detail plate max side at 1088px (crisp 1:1 Hi-DPI detail with fast settle!)
        detW = Math.round(rSpanX * desiredPpc);
        detH = Math.round(rSpanY * desiredPpc);
        if (detW > DETAIL_MAX_SIDE || detH > DETAIL_MAX_SIDE) {
          const down = DETAIL_MAX_SIDE / Math.max(detW, detH);
          detW = Math.max(256, Math.round(detW * down));
          detH = Math.max(256, Math.round(detH * down));
        }
      }

      const built = buildWorldPlateRegion(
        doc,
        world,
        docSig,
        topoSig,
        coreSubstrateSig,
        shoreOverlaySig,
        landTexSig,
        geoSig,
        rasterSig,
        oceanImg,
        landImg,
        biomeRasterImg,
        rx0,
        ry0,
        rx1,
        ry1,
        detW,
        detH,
        cachedDetailPlate,
      );
      if (built) {
        cachedDetailPlate = built;
        return recordActive(cachedDetailPlate);
      }
    } else if (
      cachedDetailPlate &&
      cachedDetailPlate.docSig === docSig &&
      cachedDetailPlate.x0 <= vMinX + 0.05 &&
      cachedDetailPlate.y0 <= vMinY + 0.05 &&
      cachedDetailPlate.x1 >= vMaxX - 0.05 &&
      cachedDetailPlate.y1 >= vMaxY - 0.05
    ) {
      return recordActive(cachedDetailPlate);
    }
  }

  // 2. Full-Map Overview Plate (1920px live, up to 2560px for 4K/8K exports!)
  if (!cachedOverviewPlate || cachedOverviewPlate.key !== overviewKey || cachedOverviewPlate.fastInteractive) {
    cachedOverviewPlate = buildWorldPlateRegion(
      doc,
      world,
      docSig,
      topoSig,
      coreSubstrateSig,
      shoreOverlaySig,
      landTexSig,
      geoSig,
      rasterSig,
      oceanImg,
      landImg,
      biomeRasterImg,
      0,
      0,
      wCells,
      hCells,
      overviewW,
      overviewH,
      cachedOverviewPlate,
    );
  }

  return recordActive(cachedOverviewPlate);
}

/**
 * 60 FPS Live Landmass Sculpt Dirty-Rect Patcher:
 * Patches the ALREADY-CRISP active plate (`cachedDetailPlate` when zoomed in, `cachedOverviewPlate`
 * when zoomed out) IN-PLACE strictly inside the brush's exact SDF halo rect `S`, reading live
 * `Uint8Array` heightmap/freshwater buffers with ZERO Base64 encoding and ZERO blurry 680px drop!
 */
export function patchActiveWorldPlateForLiveSculpt(
  doc: DcMapDocument,
  assetLookup: Map<string, VaultAsset>,
  session: LiveWorldSculptSession,
  stepDirty: WorldGridDirtyRect | null,
  opts: {
    pixelsPerCell: number;
    dmView: boolean;
    viewportCells?: WorldViewportCells;
    fastInteractiveIfHuge?: boolean;
  },
): { patched: boolean; needsHighQualitySettle: boolean } {
  if (typeof document === "undefined" || !doc.world) {
    return { patched: false, needsHighQualitySettle: false };
  }

  const plateWorld = resolveEffectivePlateWorld(doc, doc.world, opts.dmView);
  const ppc = opts.pixelsPerCell;
  const fullW = doc.canvas.widthCells * ppc;
  const fullH = doc.canvas.heightCells * ppc;
  const vp = opts.viewportCells;

  let targetPlate: CachedWorldBasePlate | null =
    liveSculptPlate && liveSculptDocId === doc.id ? liveSculptPlate : null;

  if (!targetPlate) {
    // Prime or reuse the crisp active plate ONCE on stroke start (0ms when already warm on screen!)
    targetPlate = getOrBuildWorldBasePlate(doc, plateWorld, assetLookup, fullW, fullH, {
      pixelsPerCell: ppc,
      dmView: opts.dmView,
      showVttOverlay: false,
      showScatterOutlines: false,
      interactive: false,
      viewportCells: vp ? { ...vp, allowDetailPlate: true } : undefined,
    });
  }

  if (!targetPlate) {
    return { patched: false, needsHighQualitySettle: false };
  }

  if (stepDirty) {
    const pctxInfo = resolveWorldPlateContext(doc, plateWorld, assetLookup);
    const patchedPlate = buildWorldPlateRegion(
      doc,
      plateWorld,
      pctxInfo.docSig,
      pctxInfo.topoSig,
      pctxInfo.coreSubstrateSig,
      pctxInfo.shoreOverlaySig,
      pctxInfo.landTexSig,
      pctxInfo.geoSig,
      pctxInfo.rasterSig,
      pctxInfo.oceanImg,
      pctxInfo.landImg,
      pctxInfo.biomeRasterImg,
      targetPlate.x0,
      targetPlate.y0,
      targetPlate.x1,
      targetPlate.y1,
      targetPlate.width,
      targetPlate.height,
      targetPlate,
      false,
      {
        hm: session.hm,
        fw: session.fw,
        dirtyCells: stepDirty,
        fastInteractiveIfHuge: opts.fastInteractiveIfHuge ?? true,
      },
    );
    if (patchedPlate) {
      if (targetPlate === cachedDetailPlate) cachedDetailPlate = patchedPlate;
      if (targetPlate === cachedOverviewPlate) cachedOverviewPlate = patchedPlate;
      targetPlate = patchedPlate;
    }
  }

  liveSculptPlate = targetPlate;
  liveSculptDocId = doc.id;
  lastRenderedWorldPlate = targetPlate;
  lastRenderedWorldDocId = doc.id;
  return {
    patched: Boolean(stepDirty),
    needsHighQualitySettle: Boolean(targetPlate.fastInteractive),
  };
}

/**
 * Adopts the newly committed Base64 mask signatures onto the already-patched active plate so
 * Frame 0 after pointer-up is a 0.0 ms cache HIT, and records the dirty bounding box transition so
 * river/region/corridor caches ONLY re-evaluate entities overlapping the sculpted stroke!
 */
export function adoptCommittedWorldSculptOnPlate(
  doc: DcMapDocument,
  prevWorld: WorldMapData,
  nextWorld: WorldMapData,
  unionDirty: WorldGridDirtyRect | null,
  assetLookup: Map<string, VaultAsset>,
  dmView: boolean,
): boolean {
  const plateWorldPrev = resolveEffectivePlateWorld(doc, prevWorld, dmView);
  const plateWorldNext = resolveEffectivePlateWorld(doc, nextWorld, dmView);
  const prevInfo = resolveWorldPlateContext(doc, plateWorldPrev, assetLookup);
  const nextInfo = resolveWorldPlateContext(doc, plateWorldNext, assetLookup);

  if (unionDirty && prevInfo.topoSig !== nextInfo.topoSig) {
    const prevMaskSig = `${prevWorld.seaLevel}:${getMaskContentSig(prevWorld.heightmapB64)}:${getMaskContentSig(prevWorld.freshwaterB64)}`;
    const nextMaskSig = `${nextWorld.seaLevel}:${getMaskContentSig(nextWorld.heightmapB64)}:${getMaskContentSig(nextWorld.freshwaterB64)}`;
    recordWorldSculptTransition({
      prevTopoSig: prevInfo.topoSig,
      nextTopoSig: nextInfo.topoSig,
      prevMaskSig,
      nextMaskSig,
      dirtyCells: unionDirty,
    });
  }

  cachedInteractivePlate = null;
  let adopted = false;
  const primaryPlate = liveSculptPlate;
  if (primaryPlate && liveSculptDocId === doc.id) {
    primaryPlate.docSig = nextInfo.docSig;
    primaryPlate.topoSig = nextInfo.topoSig;
    primaryPlate.coreSubstrateSig = nextInfo.coreSubstrateSig;
    primaryPlate.shoreOverlaySig = nextInfo.shoreOverlaySig;
    primaryPlate.geoSig = nextInfo.geoSig;
    primaryPlate.key = `${nextInfo.docSig}|${primaryPlate.geoBoundsKey}`;
    lastRenderedWorldPlate = primaryPlate;
    lastRenderedWorldDocId = doc.id;
    adopted = true;
  }

  // Dual-Plate Sync: If the user sculpted while zoomed in (`cachedDetailPlate`), ALSO dirty-rect patch
  // `cachedOverviewPlate` strictly inside `unionDirty` (~1.5-2.5ms!) so zooming out and panning across
  // the continent stay 0.2ms cache hits and NEVER fall back to a 680px interactive plate rebuild!
  if (
    typeof document !== "undefined" &&
    cachedOverviewPlate &&
    cachedOverviewPlate !== primaryPlate &&
    cachedOverviewPlate.topoSig === prevInfo.topoSig &&
    unionDirty
  ) {
    const totalGrid = plateWorldNext.gridW * plateWorldNext.gridH;
    const hmNext = decodeMaskB64Cached(plateWorldNext.heightmapB64, totalGrid);
    const fwNext = plateWorldNext.freshwaterB64
      ? decodeMaskB64Cached(plateWorldNext.freshwaterB64, totalGrid)
      : null;
    const updatedOv = buildWorldPlateRegion(
      doc,
      plateWorldNext,
      nextInfo.docSig,
      nextInfo.topoSig,
      nextInfo.coreSubstrateSig,
      nextInfo.shoreOverlaySig,
      nextInfo.landTexSig,
      nextInfo.geoSig,
      nextInfo.rasterSig,
      nextInfo.oceanImg,
      nextInfo.landImg,
      nextInfo.biomeRasterImg,
      cachedOverviewPlate.x0,
      cachedOverviewPlate.y0,
      cachedOverviewPlate.x1,
      cachedOverviewPlate.y1,
      cachedOverviewPlate.width,
      cachedOverviewPlate.height,
      cachedOverviewPlate,
      false,
      { hm: hmNext, fw: fwNext, dirtyCells: unionDirty, fastInteractiveIfHuge: false },
    );
    if (updatedOv) {
      cachedOverviewPlate = updatedOv;
    }
  }

  liveSculptPlate = null;
  liveSculptDocId = "";
  return adopted;
}

export function getWorldPlateCacheStatsForTest(): {
  fullPlateBuildCount: number;
  overviewDocSig: string | null;
  detailDocSig: string | null;
  detailPxPerCell: number;
} {
  return {
    fullPlateBuildCount: worldFullPlateBuildCount,
    overviewDocSig: cachedOverviewPlate?.docSig ?? null,
    detailDocSig: cachedDetailPlate?.docSig ?? null,
    detailPxPerCell: cachedDetailPlate?.pxPerCell ?? 0,
  };
}

export function resetWorldPlateCacheStatsForTest(): void {
  worldFullPlateBuildCount = 0;
}

/**
 * Optional post-burst high-quality settle strictly over `unionDirty` if a giant-brush drag
 * exceeded the interactive pixel budget and temporarily used fastInteractive shading.
 */
export function settleWorldSculptHighQuality(
  doc: DcMapDocument,
  assetLookup: Map<string, VaultAsset>,
  unionDirty: WorldGridDirtyRect | null,
  dmView: boolean,
): boolean {
  if (typeof document === "undefined" || !doc.world || !unionDirty) return false;
  const plate = lastRenderedWorldPlate;
  if (!plate || lastRenderedWorldDocId !== doc.id || !plate.fastInteractive) return false;
  const plateWorld = resolveEffectivePlateWorld(doc, doc.world, dmView);
  const pctxInfo = resolveWorldPlateContext(doc, plateWorld, assetLookup);
  if (plate.docSig !== pctxInfo.docSig) return false;

  const totalGrid = plateWorld.gridW * plateWorld.gridH;
  const hm = decodeMaskB64Cached(plateWorld.heightmapB64, totalGrid);
  const fw = plateWorld.freshwaterB64
    ? decodeMaskB64Cached(plateWorld.freshwaterB64, totalGrid)
    : null;
  const settled = buildWorldPlateRegion(
    doc,
    plateWorld,
    pctxInfo.docSig,
    pctxInfo.topoSig,
    pctxInfo.coreSubstrateSig,
    pctxInfo.shoreOverlaySig,
    pctxInfo.landTexSig,
    pctxInfo.geoSig,
    pctxInfo.rasterSig,
    pctxInfo.oceanImg,
    pctxInfo.landImg,
    pctxInfo.biomeRasterImg,
    plate.x0,
    plate.y0,
    plate.x1,
    plate.y1,
    plate.width,
    plate.height,
    plate,
    false,
    { hm, fw, dirtyCells: unionDirty, fastInteractiveIfHuge: false },
  );
  if (settled) {
    if (plate === cachedDetailPlate) cachedDetailPlate = settled;
    if (plate === cachedOverviewPlate) cachedOverviewPlate = settled;
    lastRenderedWorldPlate = settled;
    return true;
  }
  return false;
}

/**
 * Cleanly rolls back the active plate's dirty region from untouched `doc.world` when the user
 * cancels a live landmass stroke with `Escape` (zero Undo pollution, zero full-plate rebuild!).
 */
export function restorePlateAfterAbortedSculpt(
  doc: DcMapDocument,
  assetLookup: Map<string, VaultAsset>,
  unionDirty: WorldGridDirtyRect | null,
  dmView: boolean,
): void {
  const plate = liveSculptPlate;
  liveSculptPlate = null;
  liveSculptDocId = "";
  if (typeof document === "undefined" || !doc.world || !plate || !unionDirty) return;

  const plateWorld = resolveEffectivePlateWorld(doc, doc.world, dmView);
  const pctxInfo = resolveWorldPlateContext(doc, plateWorld, assetLookup);
  const totalGrid = plateWorld.gridW * plateWorld.gridH;
  const hm = decodeMaskB64Cached(plateWorld.heightmapB64, totalGrid);
  const fw = plateWorld.freshwaterB64
    ? decodeMaskB64Cached(plateWorld.freshwaterB64, totalGrid)
    : null;
  const restored = buildWorldPlateRegion(
    doc,
    plateWorld,
    pctxInfo.docSig,
    pctxInfo.topoSig,
    pctxInfo.coreSubstrateSig,
    pctxInfo.shoreOverlaySig,
    pctxInfo.landTexSig,
    pctxInfo.geoSig,
    pctxInfo.rasterSig,
    pctxInfo.oceanImg,
    pctxInfo.landImg,
    pctxInfo.biomeRasterImg,
    plate.x0,
    plate.y0,
    plate.x1,
    plate.y1,
    plate.width,
    plate.height,
    plate,
    false,
    { hm, fw, dirtyCells: unionDirty, fastInteractiveIfHuge: false },
  );
  if (restored) {
    if (plate === cachedDetailPlate) cachedDetailPlate = restored;
    if (plate === cachedOverviewPlate) cachedOverviewPlate = restored;
    lastRenderedWorldPlate = restored;
    lastRenderedWorldDocId = doc.id;
  }
}

/**
 * Exposes read-only SDF buffers of the last rendered/patched World plate for automated seam-equivalence QA tests.
 */
export function getActiveWorldPlateSnapshotForTest(): {
  width: number;
  height: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  pxPerCell: number;
  docSig: string;
  topoSig: string;
  fastInteractive: boolean;
  sdfHasFw: boolean;
  sdfLandBin: Uint8Array;
  sdfFwBin: Uint8Array;
  sdfDOut: Uint16Array;
  sdfDIn: Uint16Array;
  sdfDFw: Uint16Array;
  sdfDFwOut: Uint16Array;
} | null {
  const p = lastRenderedWorldPlate;
  if (!p) return null;
  return {
    width: p.width,
    height: p.height,
    x0: p.x0,
    y0: p.y0,
    x1: p.x1,
    y1: p.y1,
    pxPerCell: p.pxPerCell,
    docSig: p.docSig,
    topoSig: p.topoSig,
    fastInteractive: p.fastInteractive,
    sdfHasFw: p.sdfHasFw,
    sdfLandBin: p.sdfLandBin,
    sdfFwBin: p.sdfFwBin,
    sdfDOut: p.sdfDOut,
    sdfDIn: p.sdfDIn,
    sdfDFw: p.sdfDFw,
    sdfDFwOut: p.sdfDFwOut,
  };
}

/**
 * Step 7a: Cached Overhead Atmospheric Fog & Mist Pass (`target: "atmosphere"`).
 * Renders soft multi-lobe watercolor-cloud & Gaussian-feathered mist banks ABOVE mountains,
 * winter forests, sea ice, and coastlines—and BELOW Cartographic Labels & Master Physical Print—
 * so frozen peaks emerge crisply out of low-lying tundra fog at 0ms SDF rebuild cost!
 */
function drawWorldAtmosphericMist(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  plate: CachedWorldBasePlate | null,
  ppc: number,
  vp?: WorldViewportCells,
  strokesOverride?: WorldBiomeStroke[],
  layerOpacity = 1,
  layerBlendMode = "normal",
  layerCacheId = "default",
) {
  if (world.atmosphereVisible === false) return;
  const effLayerAlpha = Math.max(0, Math.min(1, layerOpacity));
  if (effLayerAlpha <= 0.004) return;
  const atmoStrokes = (
    strokesOverride ?? world.biomeStrokes.filter((s) => s.target === "atmosphere")
  ).filter((s) => s.points.length > 0);
  if (atmoStrokes.length === 0) return;

  type AtmoBlend = NonNullable<WorldBiomeStroke["blendMode"]>;

  const renderAtmoStrokeSet = (
    strokes: WorldBiomeStroke[],
    destCtx: CanvasRenderingContext2D,
    strokeCanvas: HTMLCanvasElement | null,
    x0: number,
    y0: number,
    sx: number,
    sy: number,
    cw: number,
    ch: number,
  ) => {
    const pxPerCell = (sx + sy) * 0.5;
    const sctx = strokeCanvas ? strokeCanvas.getContext("2d") : null;
    const supportsFilter = sctx ? typeof (sctx as CanvasRenderingContext2D & { filter?: string }).filter === "string" : false;

    for (const stroke of strokes) {
      const padR = stroke.radiusCells * 1.85;
      let sMinX = Infinity;
      let sMaxX = -Infinity;
      let sMinY = Infinity;
      let sMaxY = -Infinity;
      for (const pt of stroke.points) {
        if (pt.x < sMinX) sMinX = pt.x;
        if (pt.x > sMaxX) sMaxX = pt.x;
        if (pt.y < sMinY) sMinY = pt.y;
        if (pt.y > sMaxY) sMaxY = pt.y;
      }
      const x1 = x0 + cw / Math.max(1e-4, sx);
      const y1 = y0 + ch / Math.max(1e-4, sy);
      if (sMaxX + padR < x0 || sMinX - padR > x1 || sMaxY + padR < y0 || sMinY - padR > y1) {
        continue;
      }

      const [br, bg, bb] = hexToRgb(stroke.colorHex);
      const rPx = Math.max(6, stroke.radiusCells * pxPerCell);
      const innerStop = Math.max(0.04, Math.min(0.62, 1 - stroke.softness * 0.88));
      const step = Math.max(0.28, stroke.radiusCells * 0.42);
      const edgeNoise = Math.max(0, Math.min(1, stroke.edgeNoise ?? 0.72));
      const isSoftVeil = stroke.pattern === "solid";
      const organicAmt = isSoftVeil
        ? Math.max(0.28, edgeNoise * 0.55, stroke.roughness * 0.55)
        : Math.max(0.55, edgeNoise, stroke.roughness);
      const lobeCount = stroke.pattern === "vellum_mottle" ? 6 : isSoftVeil ? 3 : 5;
      const baseAlpha = Math.max(0.025, Math.min(0.75, stroke.opacity * (isSoftVeil ? 0.38 : 0.34)));

      let rngState = ((stroke.seed || 31) * 2654435761) >>> 0;
      const nextRand = () => {
        rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
        return rngState / 4294967296;
      };

      const targetDraw = sctx ?? destCtx;
      if (sctx && strokeCanvas) {
        sctx.save();
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.globalCompositeOperation = "source-over";
        sctx.clearRect(0, 0, cw, ch);
      }

      for (let i = 0; i < stroke.points.length; i++) {
        const ptA = stroke.points[i];
        const ptB = i + 1 < stroke.points.length ? stroke.points[i + 1] : ptA;
        const dist = Math.hypot(ptB.x - ptA.x, ptB.y - ptA.y);
        const steps = i + 1 < stroke.points.length ? Math.max(1, Math.ceil(dist / step)) : 1;

        for (let k = 0; k < steps; k++) {
          const t = steps > 1 ? k / steps : 0;
          const cx = (ptA.x + (ptB.x - ptA.x) * t - x0) * sx;
          const cy = (ptA.y + (ptB.y - ptA.y) * t - y0) * sy;

          for (let lb = 0; lb < lobeCount; lb++) {
            const ang = nextRand() * Math.PI * 2;
            const spread = (isSoftVeil ? 0.14 : 0.22) + organicAmt * (isSoftVeil ? 0.26 : 0.44);
            const offR = (lb === 0 ? 0.06 : 0.16 + nextRand() * spread) * rPx;
            const lRadScale =
              lb === 0
                ? isSoftVeil
                  ? 0.96
                  : 0.9
                : (isSoftVeil ? 0.62 : 0.48) + nextRand() * (isSoftVeil ? 0.36 : 0.52);
            const lx = cx + Math.cos(ang) * offR;
            const ly = cy + Math.sin(ang) * offR;
            const lr = Math.max(5, rPx * lRadScale);
            const ellAng = nextRand() * Math.PI;
            const aspect = 1.0 + (nextRand() - 0.35) * (0.32 + organicAmt * 0.48);
            const ax = Math.max(0.62, Math.min(1.68, aspect));
            const ay = 1 / Math.sqrt(ax);
            const ca = Math.cos(ellAng);
            const sa = Math.sin(ellAng);
            const la = baseAlpha * (lb === 0 ? 1.0 : 0.52 + nextRand() * 0.42);

            targetDraw.save();
            targetDraw.translate(lx, ly);
            targetDraw.transform(ca * ax, sa * ax, -sa * ay, ca * ay, 0, 0);
            const grad = targetDraw.createRadialGradient(0, 0, lr * innerStop * 0.12, 0, 0, lr);
            grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${la.toFixed(3)})`);
            grad.addColorStop(Math.min(0.75, innerStop + 0.18), `rgba(${br}, ${bg}, ${bb}, ${(la * 0.54).toFixed(3)})`);
            grad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
            targetDraw.fillStyle = grad;
            targetDraw.beginPath();
            targetDraw.arc(0, 0, lr, 0, Math.PI * 2);
            targetDraw.fill();
            targetDraw.restore();
          }
        }
      }

      if (sctx && strokeCanvas) {
        sctx.restore();
        const blurPx = Math.max(
          2,
          Math.min(18, rPx * (isSoftVeil ? 0.22 : 0.18) * (0.45 + stroke.softness * 0.55)),
        );
        destCtx.save();
        if (supportsFilter && blurPx >= 1.5) {
          destCtx.filter = `blur(${blurPx.toFixed(1)}px)`;
        }
        destCtx.globalCompositeOperation = "source-over";
        destCtx.globalAlpha = 1.0;
        destCtx.drawImage(strokeCanvas, 0, 0);
        if (supportsFilter) {
          destCtx.filter = "none";
        }
        destCtx.restore();
      }
    }
  };

  if (plate && typeof document !== "undefined") {
    const sw = plate.width;
    const sh = plate.height;
    const spanX = Math.max(0.05, plate.x1 - plate.x0);
    const spanY = Math.max(0.05, plate.y1 - plate.y0);
    const atmoKey = `${plate.geoBoundsKey}|${sw}x${sh}|${hashBiomeStrokesSubset(atmoStrokes)}`;

    if (!scratchAtmoMistStrokeCanvas) scratchAtmoMistStrokeCanvas = document.createElement("canvas");
    if (scratchAtmoMistStrokeCanvas.width !== sw || scratchAtmoMistStrokeCanvas.height !== sh) {
      scratchAtmoMistStrokeCanvas.width = sw;
      scratchAtmoMistStrokeCanvas.height = sh;
      atmoMistLayerCache.clear();
    }

    let slot = atmoMistLayerCache.get(layerCacheId);
    if (!slot) {
      if (atmoMistLayerCache.size >= MAX_WORLD_LAYER_CACHE_SLOTS) {
        const oldest = atmoMistLayerCache.keys().next().value;
        if (oldest !== undefined) atmoMistLayerCache.delete(oldest);
      }
      slot = { key: "", runs: [], pool: [] };
      atmoMistLayerCache.set(layerCacheId, slot);
    }

    if (slot.key !== atmoKey) {
      let runs: Array<{ blend: AtmoBlend; strokes: WorldBiomeStroke[] }> = [];
      for (const stroke of atmoStrokes) {
        const blend: AtmoBlend = stroke.blendMode ?? "watercolor";
        const last = runs[runs.length - 1];
        if (last && last.blend === blend) {
          last.strokes.push(stroke);
        } else {
          runs.push({ blend, strokes: [stroke] });
        }
      }
      if (runs.length > 7) {
        const order: AtmoBlend[] = [
          "multiply",
          "darken",
          "color_tint",
          "watercolor",
          "opaque",
          "soft_light",
          "lighten",
        ];
        const byBlend = new Map<AtmoBlend, WorldBiomeStroke[]>();
        for (const stroke of atmoStrokes) {
          const blend: AtmoBlend = stroke.blendMode ?? "watercolor";
          const arr = byBlend.get(blend) ?? [];
          arr.push(stroke);
          byBlend.set(blend, arr);
        }
        runs = order
          .filter((b) => byBlend.has(b))
          .map((b) => ({ blend: b, strokes: byBlend.get(b)! }));
      }

      const nextRuns: CachedAtmoMistRun[] = [];
      for (let rIdx = 0; rIdx < runs.length; rIdx++) {
        let cv = slot.pool[rIdx];
        if (!cv) {
          cv = document.createElement("canvas");
          slot.pool[rIdx] = cv;
        }
        if (cv.width !== sw || cv.height !== sh) {
          cv.width = sw;
          cv.height = sh;
        }
        const mctx = cv.getContext("2d");
        if (mctx) {
          mctx.setTransform(1, 0, 0, 1, 0, 0);
          mctx.globalCompositeOperation = "source-over";
          mctx.clearRect(0, 0, sw, sh);
          renderAtmoStrokeSet(
            runs[rIdx].strokes,
            mctx,
            scratchAtmoMistStrokeCanvas,
            plate.x0,
            plate.y0,
            sw / spanX,
            sh / spanY,
            sw,
            sh,
          );
          nextRuns.push({ blend: runs[rIdx].blend, canvas: cv });
        }
      }
      slot.runs = nextRuns;
      slot.key = atmoKey;
    }

    const overrideLayerOp =
      layerBlendMode !== "normal" ? resolveWorldLayerCompositeOp(layerBlendMode) : null;
    for (const run of slot.runs) {
      ctx.save();
      if (overrideLayerOp) {
        ctx.globalCompositeOperation = overrideLayerOp;
        ctx.globalAlpha = 0.92 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
      } else if (run.blend === "lighten") {
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.76 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.22 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
      } else if (run.blend === "soft_light") {
        ctx.globalCompositeOperation = "soft-light";
        ctx.globalAlpha = 0.62 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.42 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
      } else if (run.blend === "multiply") {
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = 0.86 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
      } else if (run.blend === "darken") {
        ctx.globalCompositeOperation = "darken";
        ctx.globalAlpha = 0.72 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = 0.28 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
      } else if (run.blend === "color_tint") {
        ctx.globalCompositeOperation = "color";
        ctx.globalAlpha = 0.74 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
        ctx.globalCompositeOperation = "soft-light";
        ctx.globalAlpha = 0.24 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
      } else if (run.blend === "opaque") {
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.96 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
      } else {
        // Default "watercolor" atmospheric fog veil: silky translucent mist that gently softens peaks & cliffs!
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.85 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.18 * effLayerAlpha;
        drawPlateCropped(ctx, run.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
      }
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------------------
// Political Territory Regions (Coastline-Clipped & Maritime)
// ---------------------------------------------------------------------------

function traceRegionPath(ctx: CanvasRenderingContext2D, region: WorldRegion, ppc: number) {
  const pts = sampleWallPoints(
    {
      points: region.polygon,
      closed: true,
      curved: region.curved,
      segmentCurves: region.segmentCurves,
    },
    10,
  );
  if (pts.length < 3) return false;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * ppc, pts[0].y * ppc);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * ppc, pts[i].y * ppc);
  }
  ctx.closePath();
  return true;
}

function drawPlateCropped(
  ctx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  plateX0: number,
  plateY0: number,
  plateX1: number,
  plateY1: number,
  ppc: number,
  vp?: WorldViewportCells,
) {
  const spanX = Math.max(0.05, plateX1 - plateX0);
  const spanY = Math.max(0.05, plateY1 - plateY0);
  if (!vp) {
    ctx.drawImage(srcCanvas, plateX0 * ppc, plateY0 * ppc, spanX * ppc, spanY * ppc);
    return;
  }
  const ix0 = Math.max(plateX0, vp.minX);
  const iy0 = Math.max(plateY0, vp.minY);
  const ix1 = Math.min(plateX1, vp.maxX);
  const iy1 = Math.min(plateY1, vp.maxY);
  if (ix1 <= ix0 || iy1 <= iy0) return;
  const sx = ((ix0 - plateX0) / spanX) * srcCanvas.width;
  const sy = ((iy0 - plateY0) / spanY) * srcCanvas.height;
  const sw = ((ix1 - ix0) / spanX) * srcCanvas.width;
  const sh = ((iy1 - iy0) / spanY) * srcCanvas.height;
  ctx.drawImage(srcCanvas, sx, sy, sw, sh, ix0 * ppc, iy0 * ppc, (ix1 - ix0) * ppc, (iy1 - iy0) * ppc);
}

function computeRegionsSig(regions: WorldRegion[]): string {
  if (regions.length === 0) return "0";
  let h = regions.length * 31;
  for (let i = 0; i < regions.length; i++) {
    const r = regions[i];
    h = (Math.imul(h, 31) + r.polygon.length * 13 + Math.round(r.fillOpacity * 100) + Math.round(r.borderWidth * 10) + (r.curved ? 1 : 0)) | 0;
    for (let j = 0; j < r.polygon.length; j++) {
      h = (Math.imul(h, 31) + Math.round(r.polygon[j].x * 20) + Math.round(r.polygon[j].y * 20)) | 0;
    }
    if (r.segmentCurves && r.segmentCurves.length > 0) {
      for (let j = 0; j < r.segmentCurves.length; j++) {
        h = (Math.imul(h, 31) + Math.round((r.segmentCurves[j] ?? 0) * 40)) | 0;
      }
    }
  }
  const last = regions[regions.length - 1];
  const patSig = regions.map((r) => r.fillPattern ?? "s")[regions.length - 1] ?? "s";
  return `${regions.length}:${h}:${last.fillColorHex}:${last.borderColorHex}:${last.borderStyle}:${patSig}`;
}

function computeRiversSig(rivers: WorldMapData["rivers"]): string {
  if (rivers.length === 0) return "0";
  let h = rivers.length * 37;
  for (let i = 0; i < rivers.length; i++) {
    const rv = rivers[i];
    h = (Math.imul(h, 31) + rv.points.length * 17 + Math.round(rv.startWidthCells * 100) + Math.round(rv.endWidthCells * 100) + rv.seed + (rv.curved ? 3 : 0)) | 0;
    for (let j = 0; j < rv.points.length; j++) {
      h = (Math.imul(h, 31) + Math.round(rv.points[j].x * 20) + Math.round(rv.points[j].y * 20)) | 0;
    }
    if (rv.segmentCurves && rv.segmentCurves.length > 0) {
      for (let j = 0; j < rv.segmentCurves.length; j++) {
        h = (Math.imul(h, 31) + Math.round((rv.segmentCurves[j] ?? 0) * 40)) | 0;
      }
    }
  }
  const last = rivers[rivers.length - 1];
  return `${rivers.length}:${h}:${last.colorHex || ""}:${last.bankColorHex || ""}`;
}

function fillRegionWithPattern(
  rctx: CanvasRenderingContext2D,
  reg: WorldRegion,
  scalePx: number,
) {
  const pat = reg.fillPattern ?? "solid";
  if (pat === "hollow") return;
  if (pat === "solid") {
    rctx.globalAlpha = Math.max(0.05, Math.min(0.85, reg.fillOpacity));
    rctx.fillStyle = reg.fillColorHex;
    rctx.fill();
    return;
  }
  // Hatch or Crosshatch geopolitical fill clipped inside region path!
  rctx.save();
  rctx.clip();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of reg.polygon) {
    const px = p.x * scalePx;
    const py = p.y * scalePx;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  const pad = Math.max(12, scalePx * 0.6);
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  const span = Math.max(maxX - minX, maxY - minY);
  const step = Math.max(6, scalePx * 0.34);
  rctx.strokeStyle = reg.fillColorHex;
  rctx.globalAlpha = Math.max(0.14, Math.min(0.92, reg.fillOpacity * 1.45));
  rctx.lineWidth = Math.max(1.0, scalePx * 0.045);
  rctx.beginPath();
  for (let d = -span; d <= span * 2; d += step) {
    rctx.moveTo(minX + d, minY);
    rctx.lineTo(minX + d - span, minY + span);
    if (pat === "crosshatch") {
      rctx.moveTo(minX + d - span, minY);
      rctx.lineTo(minX + d, minY + span);
    }
  }
  rctx.stroke();
  rctx.restore();
}

function drawWorldRegions(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  plate: CachedWorldBasePlate | null,
  _fullW: number,
  _fullH: number,
  ppc: number,
  vp?: WorldViewportCells,
  regionsOverride?: WorldRegion[],
  layerOpacity = 1,
  layerBlendMode = "normal",
  layerCacheId = "default",
) {
  const sourceRegions = regionsOverride ?? world.regions;
  const effAlpha = Math.max(0, Math.min(1, layerOpacity));
  if (world.politicalOverlayVisible === false || sourceRegions.length === 0 || effAlpha <= 0.004) {
    return;
  }

  const clipped = sourceRegions.filter((r) => r.clipToLand && r.polygon.length >= 3);
  const unclipped = sourceRegions.filter((r) => !r.clipToLand && r.polygon.length >= 3);
  const compOp = resolveWorldLayerCompositeOp(layerBlendMode);

  // Coastline-clipped kingdom fills via landMaskCanvas (cached per layer & plate so panning/zooming is 0.15ms!)
  if (clipped.length > 0 && plate && typeof document !== "undefined") {
    const sw = plate.width;
    const sh = plate.height;
    const spanX = Math.max(0.05, plate.x1 - plate.x0);
    const spanY = Math.max(0.05, plate.y1 - plate.y0);
    const contentSig = computeRegionsSig(clipped);
    const cacheKey = `${plate.topoSig}|${plate.geoBoundsKey}|${contentSig}`;
    const slot = getOrCreateLayerCanvasSlot(regionLayerCache, layerCacheId, sw, sh);
    if (slot.key !== cacheKey) {
      const sx = sw / spanX;
      const sy = sh / spanY;
      const dirtyCells =
        slot.geoBoundsKey === plate.geoBoundsKey && slot.contentSig === contentSig
          ? resolveDirtyCellsBetweenTopoSigs(slot.topoSig, plate.topoSig)
          : null;
      const rctx = slot.canvas.getContext("2d");
      if (rctx) {
        if (dirtyCells) {
          const padPx = 10;
          const px0 = Math.max(0, Math.floor((dirtyCells.minX - plate.x0) * sx) - padPx);
          const py0 = Math.max(0, Math.floor((dirtyCells.minY - plate.y0) * sy) - padPx);
          const px1 = Math.min(sw - 1, Math.ceil((dirtyCells.maxX - plate.x0) * sx) + padPx);
          const py1 = Math.min(sh - 1, Math.ceil((dirtyCells.maxY - plate.y0) * sy) + padPx);
          if (px1 >= px0 && py1 >= py0) {
            const pw = px1 - px0 + 1;
            const ph = py1 - py0 + 1;
            const dMinX = plate.x0 + px0 / sx;
            const dMinY = plate.y0 + py0 / sy;
            const dMaxX = plate.x0 + (px1 + 1) / sx;
            const dMaxY = plate.y0 + (py1 + 1) / sy;
            const overlapping = clipped.filter((reg) => {
              let rMinX = Infinity;
              let rMaxX = -Infinity;
              let rMinY = Infinity;
              let rMaxY = -Infinity;
              for (const p of reg.polygon) {
                if (p.x < rMinX) rMinX = p.x;
                if (p.x > rMaxX) rMaxX = p.x;
                if (p.y < rMinY) rMinY = p.y;
                if (p.y > rMaxY) rMaxY = p.y;
              }
              const rPad = 1.0 + (reg.borderWidth || 1) * 0.12;
              return !(rMaxX + rPad < dMinX || rMinX - rPad > dMaxX || rMaxY + rPad < dMinY || rMinY - rPad > dMaxY);
            });
            if (overlapping.length > 0) {
              const regScale = (sx + sy) * 0.5;
              rctx.save();
              rctx.beginPath();
              rctx.rect(px0, py0, pw, ph);
              rctx.clip();
              rctx.clearRect(px0, py0, pw, ph);
              rctx.save();
              rctx.translate(-plate.x0 * sx, -plate.y0 * sy);
              for (const reg of overlapping) {
                if (!traceRegionPath(rctx, reg, regScale)) continue;
                rctx.save();
                fillRegionWithPattern(rctx, reg, regScale);
                rctx.globalAlpha = Math.min(1, reg.fillOpacity + 0.45);
                rctx.strokeStyle = reg.borderColorHex;
                rctx.lineWidth = Math.max(1.2, reg.borderWidth * (regScale / 32));
                if (reg.borderStyle === "dashed") rctx.setLineDash([regScale * 0.28, regScale * 0.16]);
                else if (reg.borderStyle === "dotted") rctx.setLineDash([regScale * 0.08, regScale * 0.14]);
                rctx.lineCap = "round";
                rctx.lineJoin = "round";
                rctx.stroke();
                rctx.setLineDash([]);
                rctx.restore();
              }
              rctx.restore();
              rctx.globalCompositeOperation = "destination-in";
              rctx.drawImage(plate.landMaskCanvas, px0, py0, pw, ph, px0, py0, pw, ph);
              rctx.restore();
            }
          }
          slot.key = cacheKey;
          slot.topoSig = plate.topoSig;
        } else {
          rctx.clearRect(0, 0, sw, sh);
          rctx.save();
          rctx.translate(-plate.x0 * sx, -plate.y0 * sy);
          const regScale = (sx + sy) * 0.5;
          for (const reg of clipped) {
            if (!traceRegionPath(rctx, reg, regScale)) continue;
            rctx.save();
            fillRegionWithPattern(rctx, reg, regScale);
            rctx.globalAlpha = Math.min(1, reg.fillOpacity + 0.45);
            rctx.strokeStyle = reg.borderColorHex;
            rctx.lineWidth = Math.max(1.2, reg.borderWidth * (regScale / 32));
            if (reg.borderStyle === "dashed") rctx.setLineDash([regScale * 0.28, regScale * 0.16]);
            else if (reg.borderStyle === "dotted") rctx.setLineDash([regScale * 0.08, regScale * 0.14]);
            rctx.lineCap = "round";
            rctx.lineJoin = "round";
            rctx.stroke();
            rctx.setLineDash([]);
            rctx.restore();
          }
          rctx.restore();

          rctx.save();
          rctx.globalCompositeOperation = "destination-in";
          rctx.drawImage(plate.landMaskCanvas, 0, 0);
          rctx.restore();
          slot.key = cacheKey;
          slot.topoSig = plate.topoSig;
          slot.geoBoundsKey = plate.geoBoundsKey;
          slot.contentSig = contentSig;
        }
      }
    }

    ctx.save();
    ctx.globalAlpha = effAlpha;
    ctx.globalCompositeOperation = compOp;
    drawPlateCropped(ctx, slot.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
    ctx.restore();
  }

  for (const reg of unclipped) {
    ctx.save();
    ctx.globalCompositeOperation = compOp;
    if (traceRegionPath(ctx, reg, ppc)) {
      ctx.save();
      ctx.globalAlpha = effAlpha;
      fillRegionWithPattern(ctx, reg, ppc);
      ctx.restore();
      ctx.globalAlpha = Math.min(1, reg.fillOpacity + 0.45) * effAlpha;
      ctx.strokeStyle = reg.borderColorHex;
      ctx.lineWidth = Math.max(1.2, reg.borderWidth * (ppc / 32));
      if (reg.borderStyle === "dashed") ctx.setLineDash([ppc * 0.28, ppc * 0.16]);
      else if (reg.borderStyle === "dotted") ctx.setLineDash([ppc * 0.08, ppc * 0.14]);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Meandering Tapered Rivers (Seamless Fade into Oceans, Lakes & Tributaries)
// ---------------------------------------------------------------------------

function drawWorldRivers(
  ctx: CanvasRenderingContext2D,
  doc: DcMapDocument,
  world: WorldMapData,
  plate: CachedWorldBasePlate | null,
  _fullW: number,
  _fullH: number,
  ppc: number,
  vp?: WorldViewportCells,
  riversOverride?: WorldRiver[],
  layerOpacity = 1,
  layerBlendMode = "normal",
  layerCacheId = "default",
) {
  const sourceRivers = riversOverride ?? world.rivers;
  const effAlpha = Math.max(0, Math.min(1, layerOpacity));
  if (world.riversVisible === false || sourceRivers.length === 0 || effAlpha <= 0.004) return;

  const wCells = doc.canvas.widthCells;
  const hCells = doc.canvas.heightCells;
  const totalGrid = world.gridW * world.gridH;
  const cachedHm = decodeMaskB64Cached(world.heightmapB64, totalGrid);
  const cachedFw = world.freshwaterB64 ? decodeMaskB64Cached(world.freshwaterB64, totalGrid) : null;
  const maskSig = `${world.seaLevel}:${getMaskContentSig(world.heightmapB64)}:${getMaskContentSig(world.freshwaterB64)}`;

  const getCachedRiverMesh = (
    river: WorldMapData["rivers"][number],
  ): {
    geom: ReturnType<typeof buildMeanderingRiverGeometry>;
    shoreIdx: number;
    enteredWater: boolean;
    startsInWater: boolean;
  } => {
    // 1. Geometry cache keyed STRICTLY on river spline params (NEVER invalidated by landmass sculpting!)
    const ptsKey = river.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(";");
    const curvesKey = (river.segmentCurves ?? []).map((c) => (c ?? 0).toFixed(2)).join(",");
    const geomKey = `${river.id}|${ptsKey}|${curvesKey}|${river.startWidthCells}|${river.endWidthCells}|${river.meanderRoughness}|${river.meanderScale}|${river.curved ? 1 : 0}|${river.seed}`;
    let geomRec = riverGeomCache.get(geomKey);
    if (!geomRec) {
      const geom = buildMeanderingRiverGeometry(river);
      riverGeomBuildCount++;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of geom.centerline) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      geomRec = { geom, minX, minY, maxX, maxY };
      if (riverGeomCache.size >= MAX_RIVER_CACHE) {
        const oldest = riverGeomCache.keys().next().value;
        if (oldest !== undefined) riverGeomCache.delete(oldest);
      }
      riverGeomCache.set(geomKey, geomRec);
    }

    // 2. Spatial AABB estuary/shoreline cache (only re-evaluates rivers whose bbox overlaps the sculpted dirty rect!)
    const shoreKey = `${doc.id}:${doc.activeLevelId || "default"}:${river.id}`;
    const prevShore = riverShoreCache.get(shoreKey);
    if (prevShore && prevShore.geomKey === geomKey) {
      if (prevShore.maskSig === maskSig) {
        return {
          geom: geomRec.geom,
          shoreIdx: prevShore.shoreIdx,
          enteredWater: prevShore.enteredWater,
          startsInWater: prevShore.startsInWater,
        };
      }
      const dirtyCells = resolveDirtyCellsBetweenMaskSigs(prevShore.maskSig, maskSig);
      if (dirtyCells) {
        const rPad = 0.6 + Math.max(river.startWidthCells, river.endWidthCells);
        const overlapsDirty = !(
          geomRec.maxX + rPad < dirtyCells.minX ||
          geomRec.minX - rPad > dirtyCells.maxX ||
          geomRec.maxY + rPad < dirtyCells.minY ||
          geomRec.minY - rPad > dirtyCells.maxY
        );
        if (!overlapsDirty) {
          prevShore.maskSig = maskSig;
          return {
            geom: geomRec.geom,
            shoreIdx: prevShore.shoreIdx,
            enteredWater: prevShore.enteredWater,
            startsInWater: prevShore.startsInWater,
          };
        }
      }
    }

    riverShoreEvalCount++;
    const { centerline } = geomRec.geom;
    const n = centerline.length;
    const onLandFlags = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      onLandFlags[i] = isPointOnLand(world, centerline[i], wCells, hCells, cachedHm, cachedFw) ? 1 : 0;
    }

    // Detect the true downstream estuary crossing without truncating rivers that pass through
    // an intermediate freshwater lake! Scan backwards from the mouth when the river terminates
    // in ocean/lake water; otherwise only detect a final-25% terminal water entry.
    let shoreIdx = n - 1;
    let enteredWater = false;
    if (n >= 2 && onLandFlags[n - 1] === 0) {
      let lastLand = -1;
      for (let i = n - 2; i >= 0; i--) {
        if (onLandFlags[i] === 1) {
          lastLand = i;
          break;
        }
      }
      if (lastLand >= 0) {
        shoreIdx = lastLand + 1;
        enteredWater = true;
      }
    } else {
      const tailStart = Math.max(1, Math.floor(n * 0.72));
      let seenTailLand = false;
      for (let i = tailStart; i < n; i++) {
        if (onLandFlags[i] === 1) {
          seenTailLand = true;
        } else if (seenTailLand) {
          // Only treat as terminal estuary if the river stays in water to the end
          let reenteredLand = false;
          for (let j = i + 1; j < n; j++) {
            if (onLandFlags[j] === 1) {
              reenteredLand = true;
              break;
            }
          }
          if (!reenteredLand) {
            shoreIdx = i;
            enteredWater = true;
            break;
          }
        }
      }
    }
    const startsInWater = n > 0 ? onLandFlags[0] === 0 : false;
    const entry: CachedRiverShoreState = { geomKey, maskSig, shoreIdx, enteredWater, startsInWater };
    if (riverShoreCache.size >= MAX_RIVER_CACHE && !riverShoreCache.has(shoreKey)) {
      const oldest = riverShoreCache.keys().next().value;
      if (oldest !== undefined) riverShoreCache.delete(oldest);
    }
    riverShoreCache.set(shoreKey, entry);
    return { geom: geomRec.geom, shoreIdx, enteredWater, startsInWater };
  };

  const renderRiverTo = (
    rctx: CanvasRenderingContext2D,
    river: WorldMapData["rivers"][number],
    scaleX: number,
    scaleY: number,
  ) => {
    if (river.points.length < 2) return;
    const { geom, shoreIdx, enteredWater, startsInWater } = getCachedRiverMesh(river);
    const { centerline, leftEdge, rightEdge } = geom;
    const n = centerline.length;
    if (n < 2 || leftEdge.length !== n || rightEdge.length !== n) return;

    const waterHex = river.colorHex || world.theme.freshwaterColorHex;
    const bankHex = river.bankColorHex || world.theme.freshwaterRimHex;
    const [wr, wg, wb] = hexToRgb(waterHex);
    const [br, bg, bb] = hexToRgb(bankHex);
    const fadeMouth = river.fadeMouth !== false;
    // Keep crisp full banks when a river exits a freshwater lake (destination-in clips cleanly at shore!)
    const fadeSource = river.fadeSource !== false && !startsInWater;
    const mouthFadeFrac = Math.max(0.03, Math.min(0.45, river.mouthFadeRatio ?? 0.1));

    const endFadeIdx = enteredWater ? Math.min(n - 1, shoreIdx + 2) : n - 1;
    const fadeStartIdx = Math.max(
      1,
      Math.floor(endFadeIdx - Math.max(3, endFadeIdx * mouthFadeFrac)),
    );
    const srcFadeEndIdx = Math.min(endFadeIdx - 1, Math.max(2, Math.floor(n * 0.06)));

    const segAlpha = (i: number, isBank: boolean): number => {
      let a = 1;
      if (fadeSource && i <= srcFadeEndIdx) {
        const tSrc = i / Math.max(1, srcFadeEndIdx);
        a *= isBank ? 0.25 + 0.75 * tSrc : 0.45 + 0.55 * tSrc;
      }
      if (fadeMouth && i >= fadeStartIdx) {
        const span = Math.max(1, endFadeIdx - fadeStartIdx);
        const tOut = Math.max(0, Math.min(1, (i - fadeStartIdx) / span));
        if (isBank) {
          // Banks dissolve gracefully right at the ocean/lake shoreline or tributary confluence
          a *= Math.pow(Math.max(0, 1 - tOut * 1.05), 1.3);
        } else {
          // Keep water body rich right into the receiving sea, lake, or parent river!
          a *= enteredWater
            ? Math.pow(Math.max(0, 1 - tOut * 0.55), 1.1)
            : Math.pow(Math.max(0, 1 - tOut * 0.35), 1.05);
        }
      }
      if (enteredWater && i > endFadeIdx) {
        return 0;
      }
      return Math.max(0, Math.min(1, a));
    };

    const avgScale = (scaleX + scaleY) * 0.5;
    const baseBankW = Math.max(0.85, avgScale * 0.038);
    const dampHex = world.theme.coastalInnerStainHex || bankHex;
    const [dr, dg, db] = hexToRgb(dampHex);

    rctx.save();
    rctx.lineCap = "round";
    rctx.lineJoin = "round";

    // Pass 0: Subtle damp-bank watercolor wash underneath each river so banks nestle into parchment
    for (let i = 0; i < n - 1; i++) {
      const a = segAlpha(i + 0.5, true);
      if (a <= 0.02) continue;
      const w0 = Math.hypot(leftEdge[i].x - rightEdge[i].x, leftEdge[i].y - rightEdge[i].y);
      const w1 = Math.hypot(
        leftEdge[i + 1].x - rightEdge[i + 1].x,
        leftEdge[i + 1].y - rightEdge[i + 1].y,
      );
      const segW = (w0 + w1) * 0.5 * avgScale;
      rctx.strokeStyle = `rgba(${dr}, ${dg}, ${db}, ${(a * 0.16).toFixed(3)})`;
      rctx.lineWidth = segW + avgScale * 0.17;
      rctx.beginPath();
      rctx.moveTo(centerline[i].x * scaleX, centerline[i].y * scaleY);
      rctx.lineTo(centerline[i + 1].x * scaleX, centerline[i + 1].y * scaleY);
      rctx.stroke();
    }

    // Pass 1: Smoothly fading segmented river water body (NO harsh closing edge at the mouth!)
    for (let i = 0; i < n - 1; i++) {
      const a = segAlpha(i + 0.5, false);
      if (a <= 0.01) continue;
      const l0 = leftEdge[i];
      const l1 = leftEdge[i + 1];
      const r1 = rightEdge[i + 1];
      const r0 = rightEdge[i];
      rctx.fillStyle = `rgba(${wr}, ${wg}, ${wb}, ${a.toFixed(3)})`;
      rctx.beginPath();
      rctx.moveTo(l0.x * scaleX, l0.y * scaleY);
      rctx.lineTo(l1.x * scaleX, l1.y * scaleY);
      rctx.lineTo(r1.x * scaleX, r1.y * scaleY);
      rctx.lineTo(r0.x * scaleX, r0.y * scaleY);
      rctx.closePath();
      rctx.fill();
    }

    // Pass 2: Open-ended left & right river banks that taper smoothly at mouth & spring!
    for (let i = 0; i < n - 1; i++) {
      const a = segAlpha(i + 0.5, true);
      if (a <= 0.02) continue;
      const t = i / Math.max(1, n - 1);
      rctx.strokeStyle = `rgba(${br}, ${bg}, ${bb}, ${(a * 0.92).toFixed(3)})`;
      rctx.lineWidth = baseBankW * (0.72 + 0.38 * Math.sin(t * Math.PI)) * (0.45 + 0.55 * a);
      rctx.beginPath();
      rctx.moveTo(leftEdge[i].x * scaleX, leftEdge[i].y * scaleY);
      rctx.lineTo(leftEdge[i + 1].x * scaleX, leftEdge[i + 1].y * scaleY);
      rctx.moveTo(rightEdge[i].x * scaleX, rightEdge[i].y * scaleY);
      rctx.lineTo(rightEdge[i + 1].x * scaleX, rightEdge[i + 1].y * scaleY);
      rctx.stroke();
    }

    // Pass 3: Delicate inner water sheen along river center (also fades out at estuary)
    for (let i = 0; i < n - 1; i++) {
      const a = segAlpha(i + 0.5, false);
      if (a <= 0.06) continue;
      rctx.strokeStyle = `rgba(255, 255, 255, ${(a * 0.13).toFixed(3)})`;
      rctx.lineWidth = Math.max(0.45, avgScale * 0.016);
      rctx.beginPath();
      rctx.moveTo(centerline[i].x * scaleX, centerline[i].y * scaleY);
      rctx.lineTo(centerline[i + 1].x * scaleX, centerline[i + 1].y * scaleY);
      rctx.stroke();
    }

    rctx.restore();
  };

  const clippedRivers = sourceRivers.filter((r) => r.clipToLand !== false);
  const unclippedRivers = sourceRivers.filter((r) => r.clipToLand === false);
  const compOp = resolveWorldLayerCompositeOp(layerBlendMode);

  // Clipped rivers: render onto cached plate-aligned canvas per layer (0.15ms blit across pan/zoom frames!)
  // masked cleanly inside dry land so estuaries dissolve smoothly right at the shoreline!
  if (clippedRivers.length > 0 && plate && typeof document !== "undefined") {
    const sw = plate.width;
    const sh = plate.height;
    const spanX = Math.max(0.05, plate.x1 - plate.x0);
    const spanY = Math.max(0.05, plate.y1 - plate.y0);
    const contentSig = `${world.theme.freshwaterColorHex}|${world.theme.freshwaterRimHex}|${computeRiversSig(clippedRivers)}`;
    const riverKey = `${plate.topoSig}|${plate.geoBoundsKey}|${contentSig}`;
    const slot = getOrCreateLayerCanvasSlot(riverLayerCache, layerCacheId, sw, sh);
    if (slot.key !== riverKey) {
      const sx = sw / spanX;
      const sy = sh / spanY;
      const dirtyCells =
        slot.geoBoundsKey === plate.geoBoundsKey && slot.contentSig === contentSig
          ? resolveDirtyCellsBetweenTopoSigs(slot.topoSig, plate.topoSig)
          : null;
      const rctx = slot.canvas.getContext("2d");
      if (rctx) {
        const riverOverlapsBounds = (
          rv: WorldRiver,
          minX: number,
          minY: number,
          maxX: number,
          maxY: number,
        ): boolean => {
          let rMinX = Infinity;
          let rMaxX = -Infinity;
          let rMinY = Infinity;
          let rMaxY = -Infinity;
          for (const p of rv.points) {
            if (p.x < rMinX) rMinX = p.x;
            if (p.x > rMaxX) rMaxX = p.x;
            if (p.y < rMinY) rMinY = p.y;
            if (p.y > rMaxY) rMaxY = p.y;
          }
          const maxBulge = rv.segmentCurves
            ? rv.segmentCurves.reduce<number>((m, v) => Math.max(m, Math.abs(v ?? 0)), 0)
            : 0;
          const rPad = 1.5 + maxBulge;
          return !(rMaxX + rPad < minX || rMinX - rPad > maxX || rMaxY + rPad < minY || rMinY - rPad > maxY);
        };

        if (dirtyCells) {
          const padPx = 14;
          const px0 = Math.max(0, Math.floor((dirtyCells.minX - plate.x0) * sx) - padPx);
          const py0 = Math.max(0, Math.floor((dirtyCells.minY - plate.y0) * sy) - padPx);
          const px1 = Math.min(sw - 1, Math.ceil((dirtyCells.maxX - plate.x0) * sx) + padPx);
          const py1 = Math.min(sh - 1, Math.ceil((dirtyCells.maxY - plate.y0) * sy) + padPx);
          if (px1 >= px0 && py1 >= py0) {
            const pw = px1 - px0 + 1;
            const ph = py1 - py0 + 1;
            const dMinX = plate.x0 + px0 / sx;
            const dMinY = plate.y0 + py0 / sy;
            const dMaxX = plate.x0 + (px1 + 1) / sx;
            const dMaxY = plate.y0 + (py1 + 1) / sy;
            const overlapping = clippedRivers.filter((rv) =>
              riverOverlapsBounds(rv, dMinX, dMinY, dMaxX, dMaxY),
            );
            if (overlapping.length > 0) {
              rctx.save();
              rctx.beginPath();
              rctx.rect(px0, py0, pw, ph);
              rctx.clip();
              rctx.clearRect(px0, py0, pw, ph);
              rctx.save();
              rctx.translate(-plate.x0 * sx, -plate.y0 * sy);
              for (const rv of overlapping) {
                renderRiverTo(rctx, rv, sx, sy);
              }
              rctx.restore();
              rctx.globalCompositeOperation = "destination-in";
              rctx.drawImage(plate.landMaskCanvas, px0, py0, pw, ph, px0, py0, pw, ph);
              rctx.restore();
            }
          }
          slot.key = riverKey;
          slot.topoSig = plate.topoSig;
        } else {
          rctx.clearRect(0, 0, sw, sh);
          rctx.save();
          rctx.translate(-plate.x0 * sx, -plate.y0 * sy);
          for (const rv of clippedRivers) {
            if (!riverOverlapsBounds(rv, plate.x0, plate.y0, plate.x1, plate.y1)) {
              continue;
            }
            renderRiverTo(rctx, rv, sx, sy);
          }
          rctx.restore();
          // Mask cleanly to land surface so rivers dissolve right at the ocean/lake shoreline!
          rctx.save();
          rctx.globalCompositeOperation = "destination-in";
          rctx.drawImage(plate.landMaskCanvas, 0, 0);
          rctx.restore();
          slot.key = riverKey;
          slot.topoSig = plate.topoSig;
          slot.geoBoundsKey = plate.geoBoundsKey;
          slot.contentSig = contentSig;
        }
      }
    }

    ctx.save();
    ctx.globalAlpha = effAlpha;
    ctx.globalCompositeOperation = compOp;
    drawPlateCropped(ctx, slot.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
    ctx.restore();
  } else if (clippedRivers.length > 0) {
    ctx.save();
    ctx.globalAlpha = effAlpha;
    ctx.globalCompositeOperation = compOp;
    for (const rv of clippedRivers) {
      renderRiverTo(ctx, rv, ppc, ppc);
    }
    ctx.restore();
  }

  if (unclippedRivers.length > 0) {
    ctx.save();
    ctx.globalAlpha = effAlpha;
    ctx.globalCompositeOperation = compOp;
    for (const rv of unclippedRivers) {
      renderRiverTo(ctx, rv, ppc, ppc);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Overland Trails, Imperial Roads, Railroads & Nautical Sea Lanes
// ---------------------------------------------------------------------------

export function isTrailCorridorClippedToLand(trail: WorldTrail): boolean {
  if (typeof trail.corridorHighlightClipToLand === "boolean") {
    return trail.corridorHighlightClipToLand;
  }
  return trail.style !== "sea_lane";
}

function resolveTrailSampledPoints(trail: WorldTrail, print?: ResolvedWorldPrintProfile): Point2D[] {
  let pts = trail.points;
  const hasSegCurves = hasWallSegmentCurves(trail);
  const wobbleAmt = print ? print.trailWobble : 0;
  const wobbleBucket = Math.round(wobbleAmt * 20);
  if (hasSegCurves || (trail.curved && trail.points.length >= 3) || wobbleBucket > 0) {
    const baseKey = hasSegCurves
      ? `s:${trail.segmentCurves!.map((v) => (v ?? 0).toFixed(3)).join(",")}`
      : trail.curved && trail.points.length >= 3
        ? "c:1"
        : "l:0";
    const key = wobbleBucket > 0 ? `${baseKey}|w:${wobbleBucket}:${trail.widthCells.toFixed(3)}` : baseKey;
    const cached = trailSampleCache.get(trail.points);
    if (cached && cached.key === key) {
      pts = cached.pts;
    } else {
      const sampled =
        hasSegCurves || (trail.curved && trail.points.length >= 3)
          ? sampleWallPoints(
              {
                points: trail.points,
                closed: false,
                curved: trail.curved,
                segmentCurves: trail.segmentCurves,
              },
              10,
            )
          : trail.points;

      if (wobbleBucket > 0 && sampled.length >= 2) {
        // Deterministic world-space hand-inked quill micro-wobble (100% zoom & pan invariant!)
        const wobbled: Point2D[] = [];
        const ampCells = Math.min(0.065, Math.max(0.014, trail.widthCells * 0.42)) * wobbleAmt;
        const maxSegCells = 0.34;
        for (let i = 0; i < sampled.length - 1; i++) {
          const a = sampled[i];
          const b = sampled[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy);
          const steps = Math.max(1, Math.min(24, Math.ceil(len / maxSegCells)));
          const nx = len > 0.0001 ? -dy / len : 0;
          const ny = len > 0.0001 ? dx / len : 0;
          for (let s = 0; s < steps; s++) {
            const t = s / steps;
            const px = a.x + dx * t;
            const py = a.y + dy * t;
            const isStartEndpoint = i === 0 && s === 0;
            if (isStartEndpoint) {
              wobbled.push({ x: px, y: py });
            } else {
              const n =
                Math.sin(px * 9.7 + py * 7.3) * 0.58 +
                Math.cos(px * 19.3 - py * 14.9) * 0.42;
              wobbled.push({ x: px + nx * n * ampCells, y: py + ny * n * ampCells });
            }
          }
        }
        wobbled.push(sampled[sampled.length - 1]);
        pts = wobbled;
      } else {
        pts = sampled;
      }
      trailSampleCache.set(trail.points, { key, pts });
    }
  }
  return pts;
}

function computeTrailCorridorsSig(trails: WorldTrail[]): string {
  let sig = `${trails.length}`;
  for (let i = 0; i < trails.length; i++) {
    const t = trails[i];
    if (!t.corridorHighlight || t.points.length < 2) continue;
    const p0 = t.points[0];
    const pN = t.points[t.points.length - 1];
    const pm = t.points[t.points.length >> 1];
    sig += `|${t.id}:${t.points.length}:${p0.x.toFixed(2)},${p0.y.toFixed(2)}:${pm.x.toFixed(2)},${pm.y.toFixed(2)}:${pN.x.toFixed(2)},${pN.y.toFixed(2)}:${t.curved ? 1 : 0}:${t.corridorHighlightColorHex || ""}:${(t.corridorHighlightOpacity ?? 0.38).toFixed(2)}:${(t.corridorHighlightWidth ?? 0.44).toFixed(2)}:${(t.corridorHighlightSoftness ?? 0.78).toFixed(2)}:${isTrailCorridorClippedToLand(t) ? 1 : 0}`;
    if (t.segmentCurves && t.segmentCurves.some((v) => typeof v === "number" && Math.abs(v) > 1e-4)) {
      sig += `:c${t.segmentCurves.map((v) => (v ?? 0).toFixed(2)).join(",")}`;
    }
  }
  return sig;
}

function computeCorridorFeatherMetrics(hlW: number, softness: number): { coreW: number; blurPx: number } {
  const soft = Math.max(0, Math.min(1, softness));
  // Preserve a rich core roadbed (0.72..1.0x width) + silky continuous Gaussian feather (0..0.22x width)
  // so high Softness (75-90%) stays unmistakably luminous on land with zero concentric bands!
  const coreW = Math.max(1.5, hlW * (0.72 + (1 - soft) * 0.28));
  const blurPx = soft <= 0.02 ? 0 : Math.min(96, Math.max(0.9, hlW * soft * 0.22));
  return { coreW, blurPx };
}

/**
 * Renders all WorldTrail Road Corridor Highlights with:
 * - True continuous Gaussian feathering (ZERO stepped concentric rings at any zoom level!)
 * - Bucketed silhouette union (crossroads & T-junctions merge smoothly without double-bright blowout!)
 * - Strict landMaskCanvas clipping for land routes (ZERO spill across coastlines into water!)
 * - 1:1 land luminance parity between Clip to Land ON and OFF (preserving ONLY crisp dark coast ink!)
 * - Cached per plate (0.15ms blit on pan/zoom, 0ms SDF rebuild on trail edit!)
 */
function drawWorldTrailCorridors(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  plate: CachedWorldBasePlate | null,
  ppc: number,
  vp: WorldViewportCells | undefined,
  print?: ResolvedWorldPrintProfile,
  trailsOverride?: WorldTrail[],
  layerOpacity = 1,
  layerBlendMode = "normal",
  layerCacheId = "default",
) {
  const effAlpha = Math.max(0, Math.min(1, layerOpacity));
  if (world.trailsVisible === false || effAlpha <= 0.004) return;
  const sourceTrails = trailsOverride ?? world.trails;
  const glowTrails = sourceTrails.filter((t) => t.corridorHighlight && t.points.length >= 2);
  if (glowTrails.length === 0) return;

  const clippedTrails = glowTrails.filter((t) => isTrailCorridorClippedToLand(t));
  const unclippedTrails = glowTrails.filter((t) => !isTrailCorridorClippedToLand(t));

  const renderBucketedCorridorsTo = (
    destCtx: CanvasRenderingContext2D,
    bucketCanvas: HTMLCanvasElement,
    trailsList: WorldTrail[],
    offsetX: number,
    offsetY: number,
    sx: number,
    sy: number,
    plateMinX: number,
    plateMinY: number,
    plateMaxX: number,
    plateMaxY: number,
  ) => {
    const bctx = bucketCanvas.getContext("2d");
    if (!bctx) return;
    const avgScale = (sx + sy) * 0.5;
    const buckets = new Map<
      string,
      { colorHex: string; alpha: number; widthCells: number; softness: number; trails: WorldTrail[] }
    >();
    for (const t of trailsList) {
      let tMinX = Infinity;
      let tMaxX = -Infinity;
      let tMinY = Infinity;
      let tMaxY = -Infinity;
      for (const p of t.points) {
        if (p.x < tMinX) tMinX = p.x;
        if (p.x > tMaxX) tMaxX = p.x;
        if (p.y < tMinY) tMinY = p.y;
        if (p.y > tMaxY) tMaxY = p.y;
      }
      const pad = Math.max(1.5, (t.corridorHighlightWidth ?? 0.44) * 2.2);
      if (tMaxX + pad < plateMinX || tMinX - pad > plateMaxX || tMaxY + pad < plateMinY || tMinY - pad > plateMaxY) {
        continue;
      }
      const colorHex = (t.corridorHighlightColorHex || "#F3EAD0").toUpperCase();
      const alpha = Math.max(0.04, Math.min(0.95, t.corridorHighlightOpacity ?? 0.38));
      const widthCells = Math.max(0.14, t.corridorHighlightWidth ?? 0.44);
      const softness = Math.max(0, Math.min(1, t.corridorHighlightSoftness ?? 0.78));
      const bKey = `${colorHex}|${alpha.toFixed(2)}|${widthCells.toFixed(2)}|${softness.toFixed(2)}`;
      let entry = buckets.get(bKey);
      if (!entry) {
        entry = { colorHex, alpha, widthCells, softness, trails: [] };
        buckets.set(bKey, entry);
      }
      entry.trails.push(t);
    }

    const sortedBuckets = Array.from(buckets.values()).sort((a, b) => b.widthCells - a.widthCells);
    const supportsFilter = typeof bctx.filter === "string";

    for (const bucket of sortedBuckets) {
      const hlW = Math.max(2.4, bucket.widthCells * avgScale);
      const { coreW, blurPx } = computeCorridorFeatherMetrics(hlW, bucket.softness);
      // Union all trails in this bucket onto bucketCanvas at alpha=1.0 so crossroads never double-brighten!
      bctx.save();
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.clearRect(0, 0, bucketCanvas.width, bucketCanvas.height);
      bctx.lineJoin = "round";
      bctx.lineCap = "round";
      bctx.strokeStyle = bucket.colorHex;
      bctx.globalAlpha = 1;
      bctx.lineWidth = coreW;
      bctx.beginPath();
      for (const t of bucket.trails) {
        const pts = resolveTrailSampledPoints(t, print);
        if (pts.length < 2) continue;
        bctx.moveTo((pts[0].x - offsetX) * sx, (pts[0].y - offsetY) * sy);
        for (let i = 1; i < pts.length; i++) {
          bctx.lineTo((pts[i].x - offsetX) * sx, (pts[i].y - offsetY) * sy);
        }
      }
      bctx.stroke();
      bctx.restore();

      destCtx.save();
      destCtx.setTransform(1, 0, 0, 1, 0, 0);
      if (supportsFilter && blurPx > 0.25) {
        destCtx.filter = `blur(${blurPx.toFixed(1)}px)`;
      }
      destCtx.globalCompositeOperation = "source-over";
      destCtx.globalAlpha = bucket.alpha;
      destCtx.drawImage(bucketCanvas, 0, 0);
      if (supportsFilter) {
        destCtx.filter = "none";
      }
      destCtx.restore();
    }
  };

  // 1. Coastline-clipped overland corridors via cached plate + landMaskCanvas (0.15ms blit on pan/zoom!)
  if (clippedTrails.length > 0 && plate && typeof document !== "undefined") {
    const sw = plate.width;
    const sh = plate.height;
    const spanX = Math.max(0.05, plate.x1 - plate.x0);
    const spanY = Math.max(0.05, plate.y1 - plate.y0);
    const contentSig = `${print ? print.trailWobble.toFixed(2) : "0"}|${computeTrailCorridorsSig(clippedTrails)}`;
    const corridorKey = `${plate.topoSig}|${plate.geoBoundsKey}|${contentSig}`;

    const slot = getOrCreateLayerCanvasSlot(trailCorridorLayerCache, layerCacheId, sw, sh);
    if (!scratchTrailCorridorBucketCanvas) scratchTrailCorridorBucketCanvas = document.createElement("canvas");
    if (scratchTrailCorridorBucketCanvas.width !== sw || scratchTrailCorridorBucketCanvas.height !== sh) {
      scratchTrailCorridorBucketCanvas.width = sw;
      scratchTrailCorridorBucketCanvas.height = sh;
    }

    if (slot.key !== corridorKey) {
      const sx = sw / spanX;
      const sy = sh / spanY;
      const dirtyCells =
        slot.geoBoundsKey === plate.geoBoundsKey && slot.contentSig === contentSig
          ? resolveDirtyCellsBetweenTopoSigs(slot.topoSig, plate.topoSig)
          : null;
      const cctx = slot.canvas.getContext("2d");
      if (cctx) {
        if (dirtyCells) {
          const avgScale = (sx + sy) * 0.5;
          let maxPadPx = 16;
          for (const t of clippedTrails) {
            const hlW = Math.max(2.4, Math.max(0.14, t.corridorHighlightWidth ?? 0.44) * avgScale);
            const { blurPx } = computeCorridorFeatherMetrics(
              hlW,
              Math.max(0, Math.min(1, t.corridorHighlightSoftness ?? 0.78)),
            );
            const needed = Math.ceil(hlW * 0.65 + blurPx * 2.5) + 8;
            if (needed > maxPadPx) maxPadPx = needed;
          }
          const px0 = Math.max(0, Math.floor((dirtyCells.minX - plate.x0) * sx) - maxPadPx);
          const py0 = Math.max(0, Math.floor((dirtyCells.minY - plate.y0) * sy) - maxPadPx);
          const px1 = Math.min(sw - 1, Math.ceil((dirtyCells.maxX - plate.x0) * sx) + maxPadPx);
          const py1 = Math.min(sh - 1, Math.ceil((dirtyCells.maxY - plate.y0) * sy) + maxPadPx);
          if (px1 >= px0 && py1 >= py0) {
            const pw = px1 - px0 + 1;
            const ph = py1 - py0 + 1;
            const dMinX = plate.x0 + px0 / sx;
            const dMinY = plate.y0 + py0 / sy;
            const dMaxX = plate.x0 + (px1 + 1) / sx;
            const dMaxY = plate.y0 + (py1 + 1) / sy;
            const overlapping = clippedTrails.filter((t) => {
              let tMinX = Infinity;
              let tMaxX = -Infinity;
              let tMinY = Infinity;
              let tMaxY = -Infinity;
              for (const p of t.points) {
                if (p.x < tMinX) tMinX = p.x;
                if (p.x > tMaxX) tMaxX = p.x;
                if (p.y < tMinY) tMinY = p.y;
                if (p.y > tMaxY) tMaxY = p.y;
              }
              const pad = Math.max(1.5, (t.corridorHighlightWidth ?? 0.44) * 2.2);
              return !(tMaxX + pad < dMinX || tMinX - pad > dMaxX || tMaxY + pad < dMinY || tMinY - pad > dMaxY);
            });
            if (overlapping.length > 0) {
              cctx.save();
              cctx.beginPath();
              cctx.rect(px0, py0, pw, ph);
              cctx.clip();
              cctx.clearRect(px0, py0, pw, ph);
              renderBucketedCorridorsTo(
                cctx,
                scratchTrailCorridorBucketCanvas,
                overlapping,
                plate.x0,
                plate.y0,
                sx,
                sy,
                dMinX,
                dMinY,
                dMaxX,
                dMaxY,
              );
              cctx.globalCompositeOperation = "destination-in";
              cctx.drawImage(plate.landMaskCanvas, px0, py0, pw, ph, px0, py0, pw, ph);
              cctx.restore();
            }
          }
          slot.key = corridorKey;
          slot.topoSig = plate.topoSig;
        } else {
          cctx.clearRect(0, 0, sw, sh);
          renderBucketedCorridorsTo(
            cctx,
            scratchTrailCorridorBucketCanvas,
            clippedTrails,
            plate.x0,
            plate.y0,
            sx,
            sy,
            plate.x0,
            plate.y0,
            plate.x1,
            plate.y1,
          );
          // Strict landmass mask: ZERO glow ever spills past the coastline into ocean or harbor bays!
          cctx.save();
          cctx.globalCompositeOperation = "destination-in";
          cctx.drawImage(plate.landMaskCanvas, 0, 0);
          cctx.restore();
          slot.key = corridorKey;
          slot.topoSig = plate.topoSig;
          slot.geoBoundsKey = plate.geoBoundsKey;
          slot.contentSig = contentSig;
        }
      }
    }

    // 1:1 full-strength blit onto land + gentle sunlit screen lift + razor-thin dark shoreline ink ONLY
    const compOp = layerBlendMode !== "normal" ? resolveWorldLayerCompositeOp(layerBlendMode) : null;
    ctx.save();
    ctx.globalCompositeOperation = compOp ?? "source-over";
    ctx.globalAlpha = effAlpha;
    drawPlateCropped(ctx, slot.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
    if (!compOp) {
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.22 * effAlpha;
      drawPlateCropped(ctx, slot.canvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 0.96 * Math.min(1, effAlpha * 1.1);
    drawPlateCropped(ctx, plate.coastInkCanvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
    ctx.restore();
  } else if (clippedTrails.length > 0) {
    for (const t of clippedTrails) {
      drawWorldTrail(ctx, t, ppc, print, "corridor", effAlpha, layerBlendMode);
    }
  }

  // 2. Unclipped corridors (e.g. sea_lane or routes with Clip to Land explicitly OFF)
  for (const t of unclippedTrails) {
    if (vp) {
      let tMinX = Infinity;
      let tMaxX = -Infinity;
      let tMinY = Infinity;
      let tMaxY = -Infinity;
      for (const p of t.points) {
        if (p.x < tMinX) tMinX = p.x;
        if (p.x > tMaxX) tMaxX = p.x;
        if (p.y < tMinY) tMinY = p.y;
        if (p.y > tMaxY) tMaxY = p.y;
      }
      if (tMaxX + 2 < vp.minX || tMinX - 2 > vp.maxX || tMaxY + 2 < vp.minY || tMinY - 2 > vp.maxY) {
        continue;
      }
    }
    drawWorldTrail(ctx, t, ppc, print, "corridor", effAlpha, layerBlendMode);
  }
}

export function drawWorldTrail(
  ctx: CanvasRenderingContext2D,
  trail: WorldTrail,
  ppc: number,
  print?: ResolvedWorldPrintProfile,
  pass: "all" | "corridor" | "ink" = "all",
  layerOpacity = 1,
  layerBlendMode = "normal",
) {
  if (trail.points.length < 2) return;
  if (pass === "corridor" && !trail.corridorHighlight) return;
  const effLayerAlpha = Math.max(0, Math.min(1, layerOpacity));
  if (effLayerAlpha <= 0.004) return;
  const pts = resolveTrailSampledPoints(trail, print);
  const wPx = Math.max(0.55, trail.widthCells * ppc);
  const dScale = Math.max(0.5, Math.min(2.5, trail.dashScale || 1));

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x * ppc, pts[0].y * ppc);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x * ppc, pts[i].y * ppc);
    }
  };

  // Smooth continuous Gaussian-feathered corridor highlight (1:1 luminance parity with clipped plate!)
  if (pass !== "ink" && trail.corridorHighlight) {
    const hlHex = trail.corridorHighlightColorHex || "#F3EAD0";
    const hlAlpha = Math.max(0.04, Math.min(0.95, trail.corridorHighlightOpacity ?? 0.38)) * effLayerAlpha;
    const hlW = Math.max(wPx * 2.4, (trail.corridorHighlightWidth ?? 0.44) * ppc);
    const { coreW, blurPx } = computeCorridorFeatherMetrics(hlW, trail.corridorHighlightSoftness ?? 0.78);
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = hlHex;
    ctx.lineWidth = coreW;
    if (typeof ctx.filter === "string" && blurPx > 0.25) {
      ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    }
    ctx.globalCompositeOperation =
      layerBlendMode !== "normal" ? resolveWorldLayerCompositeOp(layerBlendMode) : "source-over";
    ctx.globalAlpha = hlAlpha;
    trace();
    ctx.stroke();
    if (layerBlendMode === "normal") {
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = hlAlpha * 0.22;
      trace();
      ctx.stroke();
    }
    if (typeof ctx.filter === "string") {
      ctx.filter = "none";
    }
    ctx.restore();
  }
  if (pass === "corridor") return;

  const inkAbs = print ? print.inkAbsorb : 0;
  const [tr, tg, tb] = hexToRgb(trail.colorHex);
  const trailLuma = tr * 0.299 + tg * 0.587 + tb * 0.114;
  const absorbDarkInk = inkAbs > 0.05 && trailLuma < 125;

  ctx.save();
  ctx.globalAlpha =
    Math.max(
      0.1,
      Math.min(1, trail.opacity * (absorbDarkInk ? 1 - inkAbs * 0.14 : 1 - inkAbs * 0.06)),
    ) * effLayerAlpha;
  if (layerBlendMode !== "normal") {
    ctx.globalCompositeOperation = resolveWorldLayerCompositeOp(layerBlendMode);
  } else if (absorbDarkInk) {
    ctx.globalCompositeOperation = "multiply";
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (trail.style === "double_road") {
    // Outer ink banks + warm parchment roadbed center
    trace();
    ctx.strokeStyle = trail.colorHex;
    ctx.lineWidth = wPx * 1.45;
    ctx.stroke();

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    trace();
    ctx.strokeStyle = trail.outlineColorHex || "#EFE4CA";
    ctx.lineWidth = wPx * 0.72;
    ctx.stroke();
    ctx.restore();
  } else if (trail.style === "railroad") {
    trace();
    ctx.strokeStyle = trail.colorHex;
    ctx.lineWidth = Math.max(0.65, wPx * 0.72);
    ctx.stroke();

    // Draw perpendicular railroad crossties along spline
    const tieStep = Math.max(2.6, wPx * 2.2 * dScale);
    const halfTie = Math.max(1.3, wPx * 1.15);
    let acc = 0;
    ctx.strokeStyle = trail.colorHex;
    ctx.lineWidth = Math.max(0.55, wPx * 0.48);
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1].x * ppc;
      const ay = pts[i - 1].y * ppc;
      const bx = pts[i].x * ppc;
      const by = pts[i].y * ppc;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.1) continue;
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      let d = tieStep - acc;
      while (d <= len) {
        const t = d / len;
        const px = ax + (bx - ax) * t;
        const py = ay + (by - ay) * t;
        ctx.beginPath();
        ctx.moveTo(px - nx * halfTie, py - ny * halfTie);
        ctx.lineTo(px + nx * halfTie, py + ny * halfTie);
        ctx.stroke();
        d += tieStep;
      }
      acc = (acc + len) % tieStep;
    }
  } else if (trail.style === "sea_lane") {
    trace();
    ctx.strokeStyle = trail.colorHex;
    ctx.lineWidth = Math.max(0.65, wPx * 0.75);
    ctx.setLineDash([Math.max(1.6, wPx * 3.4 * dScale), Math.max(1.1, wPx * 2.1 * dScale)]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Periodic subtle nautical chevron ticks
    const step = Math.max(11, wPx * 11 * dScale);
    let acc = 0;
    ctx.strokeStyle = trail.colorHex;
    ctx.lineWidth = Math.max(0.65, wPx * 0.72);
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1].x * ppc;
      const ay = pts[i - 1].y * ppc;
      const bx = pts[i].x * ppc;
      const by = pts[i].y * ppc;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.1) continue;
      const ux = (bx - ax) / len;
      const uy = (by - ay) / len;
      const nx = -uy;
      const ny = ux;
      let d = step - acc;
      while (d <= len) {
        const t = d / len;
        const px = ax + (bx - ax) * t;
        const py = ay + (by - ay) * t;
        const s = Math.max(2.2, wPx * 1.65);
        ctx.beginPath();
        ctx.moveTo(px - ux * s + nx * s * 0.75, py - uy * s + ny * s * 0.75);
        ctx.lineTo(px + ux * s * 0.45, py + uy * s * 0.45);
        ctx.lineTo(px - ux * s - nx * s * 0.75, py - uy * s - ny * s * 0.75);
        ctx.stroke();
        d += step;
      }
      acc = (acc + len) % step;
    }
  } else if (trail.style === "border") {
    // Wide translucent border ribbon + crisp ink dashes
    trace();
    ctx.strokeStyle = trail.colorHex;
    ctx.globalAlpha = Math.max(0.08, trail.opacity * 0.28);
    ctx.lineWidth = wPx * 3.0;
    ctx.stroke();

    ctx.globalAlpha = Math.max(0.15, trail.opacity * (absorbDarkInk ? 1 - inkAbs * 0.12 : 1));
    trace();
    ctx.lineWidth = Math.max(0.65, wPx * 0.9);
    ctx.setLineDash([
      Math.max(1.5, wPx * 3.0 * dScale),
      Math.max(0.9, wPx * 1.4 * dScale),
      Math.max(0.4, wPx * 0.5 * dScale),
      Math.max(0.9, wPx * 1.4 * dScale),
    ]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Dotted, Dashed, or Solid
    if (trail.outlineColorHex) {
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = Math.max(0.1, trail.opacity * (1 - inkAbs * 0.28));
      trace();
      ctx.strokeStyle = trail.outlineColorHex;
      ctx.lineWidth = wPx + Math.max(1.1, wPx * 0.65);
      ctx.stroke();
      ctx.restore();
    }
    trace();
    ctx.strokeStyle = trail.colorHex;
    ctx.lineWidth = wPx;
    if (trail.style === "dotted") {
      ctx.setLineDash([0.05, Math.max(1.4, wPx * 2.15 * dScale)]);
    } else if (trail.style === "dashed") {
      ctx.setLineDash([Math.max(1.3, wPx * 2.8 * dScale), Math.max(0.9, wPx * 1.85 * dScale)]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Windrose Rhumb Lines & Overland Grid (Hex / Square / Lat-Lon)
// ---------------------------------------------------------------------------

function drawRhumbLines(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  fullW: number,
  fullH: number,
  ppc: number,
  print?: ResolvedWorldPrintProfile,
) {
  const { compass } = world.overlays;
  if (!compass.visible || !compass.showRhumbLines) return;
  const cx = compass.x * ppc;
  const cy = compass.y * ppc;
  const diag = Math.hypot(fullW, fullH);
  const rays = 16;
  const ringR = Math.min(fullW, fullH) * 0.36;
  const scale = ppc / 32;
  const baseAlpha = Math.max(0.03, Math.min(0.8, compass.rhumbOpacity));
  const [or, og, ob] = hexToRgb(world.theme.oceanColorHex);
  const oceanLum = or * 0.299 + og * 0.587 + ob * 0.114;
  const veryDarkOcean = oceanLum < 72;

  const traceNetwork = (ox = 0, oy = 0) => {
    ctx.beginPath();
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + (compass.rotationDeg * Math.PI) / 180;
      ctx.moveTo(cx + ox, cy + oy);
      ctx.lineTo(cx + ox + Math.cos(a) * diag, cy + oy + Math.sin(a) * diag);
    }
    ctx.moveTo(cx + ox + ringR, cy + oy);
    ctx.arc(cx + ox, cy + oy, ringR, 0, Math.PI * 2);
  };

  ctx.save();
  // Faint complementary warm highlight sheen over dark/weathered oceans so rays stay crisp
  if (oceanLum < 128) {
    ctx.strokeStyle = veryDarkOcean ? "rgba(8, 6, 4, 1)" : "rgba(232, 214, 174, 1)";
    ctx.globalAlpha = veryDarkOcean
      ? Math.min(0.45, baseAlpha * 0.7)
      : Math.min(0.28, baseAlpha * 0.42);
    ctx.lineWidth = Math.max(0.45, ppc * 0.024);
    traceNetwork(0.6 * scale, 0.6 * scale);
    ctx.stroke();
  }

  if (print && print.inkAbsorb > 0.05 && !veryDarkOcean) {
    ctx.globalCompositeOperation = "multiply";
  }
  ctx.strokeStyle = veryDarkOcean ? world.theme.coastlineInkHex : "rgba(26, 20, 12, 1)";
  ctx.globalAlpha = baseAlpha;
  ctx.lineWidth = Math.max(0.45, ppc * 0.022);
  traceNetwork();
  ctx.stroke();
  ctx.restore();
}

function drawWorldOverlandGrid(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  fullW: number,
  fullH: number,
  ppc: number,
  vp?: WorldViewportCells,
  print?: ResolvedWorldPrintProfile,
) {
  const { grid } = world.overlays;
  if (grid.style === "none" || grid.opacity <= 0.01) return;

  const stepPx = Math.max(14, grid.cellSizeCells * ppc);
  const clipX0 = vp ? Math.max(0, vp.minX * ppc) : 0;
  const clipY0 = vp ? Math.max(0, vp.minY * ppc) : 0;
  const clipX1 = vp ? Math.min(fullW, vp.maxX * ppc) : fullW;
  const clipY1 = vp ? Math.min(fullH, vp.maxY * ppc) : fullH;
  if (clipX1 <= clipX0 || clipY1 <= clipY0) return;

  ctx.save();
  const gridCol = grid.colorHex || world.theme.coastlineInkHex;
  const [gr, gg, gb] = hexToRgb(gridCol);
  if (print && print.inkAbsorb > 0.05 && gr * 0.299 + gg * 0.587 + gb * 0.114 < 125) {
    ctx.globalCompositeOperation = "multiply";
  }
  ctx.strokeStyle = gridCol;
  ctx.fillStyle = gridCol;
  ctx.globalAlpha = Math.max(0.04, Math.min(0.85, grid.opacity));
  ctx.lineWidth = Math.max(0.7, Math.min(2.2, ppc * 0.026));

  if (grid.style === "square") {
    const startCol = Math.max(0, Math.floor(clipX0 / stepPx));
    const endCol = Math.ceil(clipX1 / stepPx);
    const startRow = Math.max(0, Math.floor(clipY0 / stepPx));
    const endRow = Math.ceil(clipY1 / stepPx);
    ctx.beginPath();
    for (let c = startCol; c <= endCol; c++) {
      const x = c * stepPx;
      if (x > fullW + 0.5) break;
      ctx.moveTo(x, clipY0);
      ctx.lineTo(x, clipY1);
    }
    for (let r = startRow; r <= endRow; r++) {
      const y = r * stepPx;
      if (y > fullH + 0.5) break;
      ctx.moveTo(clipX0, y);
      ctx.lineTo(clipX1, y);
    }
    ctx.stroke();
    if (grid.showCoords && stepPx >= 26) {
      ctx.font = `${Math.max(8, Math.round(stepPx * 0.19))}px ui-monospace, monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const maxCols = Math.ceil(fullW / stepPx);
      const maxRows = Math.ceil(fullH / stepPx);
      for (let r = startRow; r < Math.min(maxRows, endRow + 1); r++) {
        for (let c = startCol; c < Math.min(maxCols, endCol + 1); c++) {
          ctx.fillText(
            `${String(c + 1).padStart(2, "0")}${String(r + 1).padStart(2, "0")}`,
            c * stepPx + 3,
            r * stepPx + 3,
          );
        }
      }
    }
  } else if (grid.style === "lat_lon") {
    const latStep = fullH / 6;
    const lonStep = fullW / 12;
    ctx.beginPath();
    for (let i = 1; i < 6; i++) {
      const y = i * latStep;
      if (y < clipY0 - 2 || y > clipY1 + 2) continue;
      ctx.moveTo(clipX0, y);
      ctx.lineTo(clipX1, y);
    }
    for (let i = 1; i < 12; i++) {
      const x = i * lonStep;
      if (x < clipX0 - 2 || x > clipX1 + 2) continue;
      ctx.moveTo(x, clipY0);
      ctx.lineTo(x, clipY1);
    }
    ctx.stroke();

    // Dashed Tropic & Equator emphasis lines
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (const frac of [0.5, 0.32, 0.68]) {
      const y = fullH * frac;
      if (y < clipY0 - 2 || y > clipY1 + 2) continue;
      ctx.moveTo(clipX0, y);
      ctx.lineTo(clipX1, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (grid.style === "hex_flat" || grid.style === "hex_pointy") {
    const r = stepPx * 0.58;
    const isFlat = grid.style === "hex_flat";
    const dx = isFlat ? r * 1.5 : r * Math.sqrt(3);
    const dy = isFlat ? r * Math.sqrt(3) : r * 1.5;
    const maxCols = Math.ceil(fullW / dx) + 2;
    const maxRows = Math.ceil(fullH / dy) + 2;
    const colStart = Math.max(-1, Math.floor((clipX0 - r * 2) / dx));
    const colEnd = Math.min(maxCols, Math.ceil((clipX1 + r * 2) / dx));
    const rowStart = Math.max(-1, Math.floor((clipY0 - r * 2) / dy));
    const rowEnd = Math.min(maxRows, Math.ceil((clipY1 + r * 2) / dy));
    const angleOff = isFlat ? 0 : Math.PI / 6;

    ctx.beginPath();
    for (let row = rowStart; row < rowEnd; row++) {
      for (let col = colStart; col < colEnd; col++) {
        const cx = isFlat ? col * dx : col * dx + (row & 1 ? dx * 0.5 : 0);
        const cy = isFlat ? row * dy + (col & 1 ? dy * 0.5 : 0) : row * dy;
        for (let k = 0; k < 6; k++) {
          const a = angleOff + (k * Math.PI) / 3;
          const vx = cx + Math.cos(a) * r;
          const vy = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
      }
    }
    ctx.stroke();

    if (grid.showCoords && r >= 18) {
      ctx.font = `${Math.max(8, Math.round(r * 0.32))}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let row = Math.max(0, rowStart); row < Math.min(maxRows - 1, rowEnd); row++) {
        for (let col = Math.max(0, colStart); col < Math.min(maxCols - 1, colEnd); col++) {
          const cx = isFlat ? col * dx : col * dx + (row & 1 ? dx * 0.5 : 0);
          const cy = isFlat ? row * dy + (col & 1 ? dy * 0.5 : 0) : row * dy;
          if (cx < clipX0 - r || cx > clipX1 + r || cy < clipY0 - r || cy > clipY1 + r) continue;
          ctx.fillText(
            `${String(col + 1).padStart(2, "0")}${String(row + 1).padStart(2, "0")}`,
            cx,
            cy - r * 0.72,
          );
        }
      }
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Y-Sorted 2.5D World Symbols (Normal, Sample Color, Tint, RGB Channels)
// ---------------------------------------------------------------------------

export function drawWorldSymbol(
  ctx: CanvasRenderingContext2D,
  obj: ObjectStamp,
  layerOpacity: number,
  layerBlendMode: string,
  ppc: number,
  assetLookup: Map<string, VaultAsset>,
  interactive = false,
  dragLift = false,
  print?: ResolvedWorldPrintProfile,
) {
  const url = resolveAssetUrl(obj.assetId, assetLookup);
  const rawImg = texturePool.get(url);
  if (!rawImg) return;
  const meta = assetLookup.get(obj.assetId);
  const img = getProcessedTexture(rawImg, url, obj.recolor, meta);

  const wPx = obj.widthCells * ppc;
  const hPx = obj.heightCells * ppc;

  ctx.save();
  let activeBlend =
    obj.blendMode && obj.blendMode !== "normal" ? obj.blendMode : layerBlendMode;

  const grounding = print ? print.grounding : 0;
  const inkAbs = print ? print.inkAbsorb : 0;

  // Smart Engraved Ink Multiply Seating: monochrome/engraved ink art (e.g. sea serpents, ink ships, woodcuts)
  // fuses organically into paper & sea texture when user hasn't manually forced a blend mode!
  if (
    activeBlend === "normal" &&
    inkAbs > 0.18 &&
    meta &&
    (meta.drawMode === "tint" ||
      meta.tags?.includes("engraved") ||
      meta.tags?.includes("monochrome"))
  ) {
    const effHex = obj.recolor?.tintHex || meta.dominantHex || "#2B2218";
    const [er, eg, eb] = hexToRgb(effHex);
    const effLuma = er * 0.299 + eg * 0.587 + eb * 0.114;
    if (effLuma < 142 && !meta.tags?.includes("clouds") && !meta.tags?.includes("compass")) {
      activeBlend = "multiply";
    }
  }

  ctx.translate(obj.x * ppc, obj.y * ppc);
  ctx.rotate(obj.rotationRad);
  ctx.scale(obj.flipX ? -1 : 1, obj.flipY ? -1 : 1);

  const baseAlpha = Math.max(0.05, Math.min(1, obj.opacity * layerOpacity));
  const isAerialOrSea = Boolean(
    meta &&
      (meta.worldGroup === "maritime" ||
        meta.worldGroup === "cartography" ||
        meta.tags?.includes("clouds") ||
        meta.tags?.includes("cloud") ||
        meta.tags?.includes("compass") ||
        meta.tags?.includes("sea_monster") ||
        meta.tags?.includes("ship") ||
        meta.tags?.includes("ships") ||
        meta.tags?.includes("fissure") ||
        meta.tags?.includes("cracked")),
  );

  // Rooted Multiply Ground-Contact Wash (replaces floating offset shadowBlur when Physical Print is active!)
  if (
    !dragLift &&
    !interactive &&
    grounding > 0.04 &&
    !isAerialOrSea &&
    activeBlend !== "multiply" &&
    Math.max(wPx, hPx) >= 20
  ) {
    const footY = hPx * 0.30;
    const radX = Math.max(4, wPx * 0.38);
    const radY = Math.max(2, hPx * 0.14);
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = Math.min(0.32, baseAlpha * grounding * 0.24);
    ctx.translate(0, footY);
    ctx.scale(1, radY / radX);
    const grad = ctx.createRadialGradient(0, 0, radX * 0.12, 0, 0, radX);
    grad.addColorStop(0, "rgba(48, 34, 16, 0.88)");
    grad.addColorStop(0.62, "rgba(56, 40, 20, 0.38)");
    grad.addColorStop(1, "rgba(56, 40, 20, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radX, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (activeBlend && activeBlend !== "normal") {
    ctx.globalCompositeOperation = resolveWorldLayerCompositeOp(activeBlend);
  }
  ctx.globalAlpha = baseAlpha;

  // Floating offset drop-shadow ONLY during active drag OR when Physical Print Grounding is OFF (0%)!
  if (dragLift) {
    ctx.shadowColor = "rgba(18, 12, 6, 0.36)";
    ctx.shadowBlur = Math.min(10, Math.max(4, ppc * 0.14));
    ctx.shadowOffsetX = Math.min(6, Math.max(2, ppc * 0.06));
    ctx.shadowOffsetY = Math.min(9, Math.max(4, ppc * 0.1));
  } else if (
    grounding <= 0.02 &&
    !interactive &&
    obj.castsShadow &&
    activeBlend !== "multiply" &&
    Math.max(wPx, hPx) >= 30
  ) {
    ctx.shadowColor = "rgba(28, 18, 10, 0.22)";
    ctx.shadowBlur = Math.min(4.5, Math.max(1.5, ppc * 0.06));
    ctx.shadowOffsetX = Math.min(3, ppc * 0.035);
    ctx.shadowOffsetY = Math.min(4, ppc * 0.05);
  }

  const morphed = hasActiveObjectMorph(obj)
    ? getMorphedObjectCanvas(
        img,
        getRecolorCacheKey(url, obj.recolor, meta),
        obj,
        ppc,
        { preview: interactive || dragLift, maxDimPx: 640 },
      )
    : null;
  if (morphed) {
    ctx.drawImage(
      morphed.canvas,
      morphed.minXCells * ppc,
      morphed.minYCells * ppc,
      morphed.widthCells * ppc,
      morphed.heightCells * ppc,
    );
  } else {
    ctx.drawImage(img, -wPx / 2, -hPx / 2, wPx, hPx);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Curved Arc Cartographic Labels & Ornamental Scroll / Banner Cartouches
// ---------------------------------------------------------------------------

function drawLabelBackingBox(
  ctx: CanvasRenderingContext2D,
  label: WorldLabel,
  textW: number,
  fontPx: number,
  world: WorldMapData,
) {
  const padX = Math.max(12, fontPx * 0.85);
  const padY = Math.max(6, fontPx * 0.42);
  const bw = textW + padX * 2;
  const bh = fontPx + padY * 2;
  const x0 = -bw / 2;
  const y0 = -bh / 2;
  const ink = world.theme.coastlineInkHex || "#3A281A";
  const paper = world.theme.landBaseColorHex || "#EADBC2";

  ctx.save();
  ctx.shadowColor = "rgba(18, 12, 8, 0.28)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  if (label.boxStyle === "scroll") {
    const curl = Math.max(8, bh * 0.3);
    // Main unfurled parchment body
    ctx.fillStyle = paper;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.4, fontPx * 0.065);
    ctx.beginPath();
    ctx.roundRect(x0, y0, bw, bh, 4);
    ctx.fill();
    ctx.stroke();

    // Left & right curled parchment scroll ends
    ctx.shadowColor = "transparent";
    ctx.fillStyle = world.theme.oceanStainHex || "#C5AE8A";
    for (const side of [-1, 1]) {
      const cx = side < 0 ? x0 - curl * 0.35 : x0 + bw + curl * 0.35;
      ctx.beginPath();
      ctx.roundRect(cx - curl * 0.45, y0 - 3, curl * 0.9, bh + 6, curl * 0.45);
      ctx.fill();
      ctx.stroke();
    }
    // Delicate inner frame rule
    ctx.strokeStyle = ink;
    ctx.globalAlpha *= 0.45;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x0 + 4, y0 + 3.5, bw - 8, bh - 7);
  } else if (label.boxStyle === "banner") {
    const tail = Math.max(14, bh * 0.55);
    ctx.fillStyle = paper;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.4, fontPx * 0.065);
    // Swallowtail ribbon ends
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 3);
    ctx.lineTo(x0 - tail, y0 + 5);
    ctx.lineTo(x0 - tail * 0.55, 0);
    ctx.lineTo(x0 - tail, y0 + bh - 3);
    ctx.lineTo(x0, y0 + bh - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x0 + bw, y0 + 3);
    ctx.lineTo(x0 + bw + tail, y0 + 5);
    ctx.lineTo(x0 + bw + tail * 0.55, 0);
    ctx.lineTo(x0 + bw + tail, y0 + bh - 3);
    ctx.lineTo(x0 + bw, y0 + bh - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center ribbon crest
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.roundRect(x0, y0, bw, bh, 3);
    ctx.fill();
    ctx.stroke();
  } else if (label.boxStyle === "ribbon") {
    ctx.fillStyle = paper;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.3, fontPx * 0.06);
    ctx.beginPath();
    ctx.roundRect(x0, y0, bw, bh, bh * 0.48);
    ctx.fill();
    ctx.stroke();
  } else if (label.boxStyle === "plaque") {
    ctx.fillStyle = paper;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.8, fontPx * 0.075);
    ctx.beginPath();
    ctx.rect(x0, y0, bw, bh);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 0.9;
    ctx.strokeRect(x0 + 4, y0 + 4, bw - 8, bh - 8);
    // Corner rivets
    ctx.fillStyle = ink;
    for (const cx of [x0 + 7, x0 + bw - 7]) {
      for (const cy of [y0 + 7, y0 + bh - 7]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawWorldLabel(
  ctx: CanvasRenderingContext2D,
  label: WorldLabel,
  world: WorldMapData,
  ppc: number,
  isSelected = false,
  interactive = false,
  layerOpacity = 1,
  layerBlendMode = "normal",
) {
  const rawText = label.uppercase ? label.text.toUpperCase() : label.text;
  if (!rawText.trim()) return;

  const effAlpha = Math.max(0, Math.min(1, label.opacity * layerOpacity));
  if (effAlpha <= 0.005) return;

  const scaleFactor = ppc / 32;
  const fontPx = Math.max(3.8, label.fontSizePx * scaleFactor);
  const trackingPx = (label.letterSpacing || 0) * scaleFactor;
  const lineH = fontPx * (label.lineHeight ?? 1.15);

  ctx.save();
  if (layerBlendMode && layerBlendMode !== "normal") {
    ctx.globalCompositeOperation =
      layerBlendMode === "add"
        ? "lighter"
        : (layerBlendMode as GlobalCompositeOperation);
  }
  ctx.translate(label.x * ppc, label.y * ppc);
  ctx.rotate((label.rotationDeg * Math.PI) / 180);
  ctx.globalAlpha = Math.max(0.05, effAlpha);

  const stylePrefix = `${label.italic ? "italic " : ""}${label.bold ? "700 " : "500 "}`;
  ctx.font = `${stylePrefix}${fontPx.toFixed(1)}px ${label.fontFamily || world.theme.fontFamilyDisplay}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const rawLines = rawText.split("\n");
  const isCurved = Math.abs(label.curveBend) > 0.02;
  const canUseFastStraight = !isCurved && (trackingPx <= 0.45 || "letterSpacing" in ctx);

  const outlineW = Math.max(0, label.outlineWidth * scaleFactor);
  const haloBlurPx = Math.max(0, (label.haloBlur ?? 0) * scaleFactor);
  const print = resolveWorldPrintProfile(world.theme);
  const lblBlend = print.labelBlend;
  const [fr, fg, fb] = hexToRgb(label.colorHex);
  const fillLuma = fr * 0.299 + fg * 0.587 + fb * 0.114;
  const absorbDarkLabel = lblBlend > 0.04 && fillLuma < 105;
  // Gently lift crushed pure digital black (#000) toward warm antique iron-gall ink when absorbed into paper
  const fillStyleStr =
    absorbDarkLabel && fillLuma < 22
      ? `rgb(${Math.round(fr + (27 - fr) * lblBlend * 0.75)}, ${Math.round(fg + (22 - fg) * lblBlend * 0.75)}, ${Math.round(fb + (16 - fb) * lblBlend * 0.75)})`
      : label.colorHex;
  const haloAlphaMult = lblBlend > 0.02 ? Math.max(0.48, 1 - lblBlend * 0.34) : 1;
  const inkAlphaMult = absorbDarkLabel ? Math.max(0.82, 1 - lblBlend * 0.10) : 1;

  if (canUseFastStraight) {
    // Fast native-text path (~10x faster than per-character measureText/save/translate/restore!)
    if (trackingPx > 0.45 && "letterSpacing" in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${trackingPx.toFixed(2)}px`;
    }
    let totalWidth = 4;
    if (label.boxStyle !== "none" || isSelected) {
      for (const ln of rawLines) {
        const w = ctx.measureText(ln).width;
        if (w > totalWidth) totalWidth = w;
      }
    }
    const totalBlockH = fontPx + Math.max(0, rawLines.length - 1) * lineH;
    if (label.boxStyle !== "none") {
      drawLabelBackingBox(ctx, label, totalWidth, totalBlockH, world);
    }

    const blockStartY = -((rawLines.length - 1) * lineH) * 0.5;
    ctx.strokeStyle = label.outlineColorHex;
    ctx.lineWidth = outlineW * 2;
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;

    if (!interactive && haloBlurPx > 0.1) {
      ctx.save();
      ctx.globalAlpha *= haloAlphaMult;
      ctx.shadowColor = label.outlineColorHex;
      ctx.shadowBlur = Math.min(18, haloBlurPx);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = label.outlineColorHex;
      ctx.lineWidth = Math.max(outlineW * 2, Math.max(1.0, fontPx * 0.11));
      for (let li = 0; li < rawLines.length; li++) {
        const lineY = blockStartY + li * lineH;
        ctx.strokeText(rawLines[li], 0, lineY);
      }
      ctx.restore();
    }

    // Pass 1: Softened translucent paper-blended halo outline (eliminates rigid digital sticker rims!)
    if (outlineW > 0.15) {
      ctx.save();
      ctx.globalAlpha *= haloAlphaMult;
      if (!interactive && lblBlend > 0.15 && haloBlurPx <= 0.1) {
        ctx.shadowColor = label.outlineColorHex;
        ctx.shadowBlur = Math.min(5, Math.max(1.2, outlineW * 1.45 * lblBlend));
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      }
      if (!interactive && label.shadowColorHex && lblBlend < 0.5) {
        ctx.shadowColor = label.shadowColorHex;
        ctx.shadowBlur = Math.min(8, Math.max(2, fontPx * 0.22));
        ctx.shadowOffsetX = Math.min(4, Math.max(0.8, fontPx * 0.05));
        ctx.shadowOffsetY = Math.min(5, Math.max(1.0, fontPx * 0.07));
      }
      for (let li = 0; li < rawLines.length; li++) {
        ctx.strokeText(rawLines[li], 0, blockStartY + li * lineH);
      }
      ctx.restore();
    }

    // Pass 2: Ink-absorbed letterforms (dark inks multiply into the vellum tooth; light/gold ocean labels stay luminous!)
    ctx.save();
    ctx.fillStyle = fillStyleStr;
    ctx.globalAlpha *= inkAlphaMult;
    if (absorbDarkLabel) {
      ctx.globalCompositeOperation = "multiply";
    } else if (!interactive && label.shadowColorHex) {
      ctx.shadowColor = label.shadowColorHex;
      ctx.shadowBlur = Math.min(8, Math.max(2, fontPx * 0.22));
      ctx.shadowOffsetX = Math.min(4, Math.max(0.8, fontPx * 0.05));
      ctx.shadowOffsetY = Math.min(5, Math.max(1.0, fontPx * 0.07));
    }
    for (let li = 0; li < rawLines.length; li++) {
      ctx.fillText(rawLines[li], 0, blockStartY + li * lineH);
    }
    ctx.restore();
    // Selected label gizmo (dashed frame, rotate handle, Edit pill) is drawn in crisp 0ms screen-space by MapCanvas.
    void isSelected;
    ctx.restore();
    return;
  }

  const lines = rawLines.map((ln) => {
    const chars = Array.from(ln);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const width =
      widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * trackingPx;
    return { chars, widths, width };
  });
  const totalWidth = Math.max(4, ...lines.map((l) => l.width));
  const totalBlockH = fontPx + Math.max(0, lines.length - 1) * lineH;

  if (label.boxStyle !== "none") {
    drawLabelBackingBox(ctx, label, totalWidth, totalBlockH, world);
  }

  ctx.fillStyle = fillStyleStr;
  ctx.strokeStyle = label.outlineColorHex;
  ctx.lineWidth = outlineW * 2;
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;

  const drawGlyph = (ch: string) => {
    if (!interactive && haloBlurPx > 0.1) {
      ctx.save();
      ctx.globalAlpha *= haloAlphaMult;
      ctx.shadowColor = label.outlineColorHex;
      ctx.shadowBlur = Math.min(18, haloBlurPx);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = label.outlineColorHex;
      ctx.lineWidth = Math.max(outlineW * 2, Math.max(1.0, fontPx * 0.11));
      ctx.strokeText(ch, 0, 0);
      ctx.restore();
    }
    if (outlineW > 0.15) {
      ctx.save();
      ctx.globalAlpha *= haloAlphaMult;
      if (!interactive && lblBlend > 0.15 && haloBlurPx <= 0.1) {
        ctx.shadowColor = label.outlineColorHex;
        ctx.shadowBlur = Math.min(5, Math.max(1.2, outlineW * 1.45 * lblBlend));
      }
      ctx.strokeText(ch, 0, 0);
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = fillStyleStr;
    ctx.globalAlpha *= inkAlphaMult;
    if (absorbDarkLabel) {
      ctx.globalCompositeOperation = "multiply";
    } else if (!interactive && label.shadowColorHex) {
      ctx.shadowColor = label.shadowColorHex;
      ctx.shadowBlur = Math.min(8, Math.max(2, fontPx * 0.22));
      ctx.shadowOffsetX = Math.min(4, Math.max(0.8, fontPx * 0.05));
      ctx.shadowOffsetY = Math.min(5, Math.max(1.0, fontPx * 0.07));
    }
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  };

  const blockStartY = -((lines.length - 1) * lineH) * 0.5;
  for (let li = 0; li < lines.length; li++) {
    const { chars, widths, width: lineW } = lines[li];
    const lineY = blockStartY + li * lineH;

    if (Math.abs(label.curveBend) > 0.02 && lineW > 4) {
      const sweepRad = label.curveBend * 1.38;
      const radius = lineW / Math.abs(sweepRad);
      const sign = sweepRad >= 0 ? 1 : -1;
      let cursor = -lineW / 2;

      for (let i = 0; i < chars.length; i++) {
        const cw = widths[i];
        const mid = cursor + cw * 0.5;
        const theta = (mid / radius) * sign;
        const gx = Math.sin(theta) * radius * sign;
        const gy = (1 - Math.cos(theta)) * radius * sign;

        ctx.save();
        ctx.translate(
          gx,
          lineY + gy - (1 - Math.cos(Math.abs(sweepRad) * 0.5)) * radius * sign * 0.35,
        );
        ctx.rotate(theta);
        drawGlyph(chars[i]);
        ctx.restore();

        cursor += cw + trackingPx;
      }
    } else {
      let cursor = -lineW / 2;
      for (let i = 0; i < chars.length; i++) {
        const cw = widths[i];
        ctx.save();
        ctx.translate(cursor + cw * 0.5, lineY);
        drawGlyph(chars[i]);
        ctx.restore();
        cursor += cw + trackingPx;
      }
    }
  }

  // Selected label gizmo is drawn in crisp 0ms screen-space by MapCanvas.
  void isSelected;

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Compass Rose, Calibrated Scale Bar, Sub-Map Pins & Ornamental Map Frames
// ---------------------------------------------------------------------------

function drawCompassRoseOverlay(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  ppc: number,
  assetLookup: Map<string, VaultAsset>,
  vp?: WorldViewportCells,
  interactive = false,
) {
  const { compass } = world.overlays;
  if (!compass.visible) return;
  const halfCells = 2.65 * Math.max(0.35, Math.min(2.5, compass.scale));
  if (
    vp &&
    (compass.x + halfCells < vp.minX ||
      compass.x - halfCells > vp.maxX ||
      compass.y + halfCells < vp.minY ||
      compass.y - halfCells > vp.maxY)
  ) {
    return;
  }
  const cx = compass.x * ppc;
  const cy = compass.y * ppc;
  const sizePx = 4.2 * ppc * Math.max(0.35, Math.min(2.5, compass.scale));
  const url = resolveAssetUrl(compass.assetId, assetLookup);
  const img = texturePool.get(url);

  ctx.save();
  const baseAlpha = ctx.globalAlpha;
  ctx.translate(cx, cy);
  const rotRad = (compass.rotationDeg * Math.PI) / 180;
  ctx.rotate(rotRad);

  let halfW = sizePx * 0.44;
  let halfH = sizePx * 0.44;

  if (img) {
    const compassPrint = resolveWorldPrintProfile(world.theme);
    ctx.globalAlpha = baseAlpha * 0.90;
    if (!interactive && compassPrint.grounding <= 0.12) {
      ctx.shadowColor = "rgba(20, 14, 8, 0.28)";
      ctx.shadowBlur = Math.min(8, Math.max(2, ppc * 0.1));
    }
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const aspect = iw / Math.max(1, ih);
    const drawW = aspect >= 1 ? sizePx : sizePx * aspect;
    const drawH = aspect >= 1 ? sizePx / aspect : sizePx;
    halfW = drawW * 0.5;
    halfH = drawH * 0.5;
    ctx.drawImage(img, -halfW, -halfH, drawW, drawH);
    ctx.shadowColor = "transparent";
  } else {
    // Crisp engraved vector fallback while image loads
    const r = sizePx * 0.44;
    ctx.strokeStyle = world.theme.coastlineInkHex;
    ctx.fillStyle = world.theme.coastlineInkHex;
    ctx.lineWidth = Math.max(0.8, ppc * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + 0.35) * r * 0.26, Math.sin(a + 0.35) * r * 0.26);
      ctx.closePath();
      ctx.fill();
    }
    if (!compass.showCardinals) {
      ctx.font = `700 ${Math.max(4, r * 0.28).toFixed(1)}px ${world.theme.fontFamilyDisplay}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("N", 0, -r * 1.04);
    }
  }

  if (compass.showCardinals) {
    const [or, og, ob] = hexToRgb(world.theme.oceanColorHex);
    const oceanLum = or * 0.299 + og * 0.587 + ob * 0.114;
    const darkSea = oceanLum < 78;
    const cFontPx = Math.max(3.5, sizePx * 0.105);
    const gap = Math.max(1.5, cFontPx * 0.58);
    const cardinals: Array<{ ch: string; x: number; y: number }> = [
      { ch: "N", x: 0, y: -halfH - gap },
      { ch: "E", x: halfW + gap, y: 0 },
      { ch: "S", x: 0, y: halfH + gap },
      { ch: "W", x: -halfW - gap, y: 0 },
    ];
    ctx.save();
    ctx.globalAlpha = baseAlpha * 0.96;
    ctx.font = `italic 700 ${cFontPx.toFixed(1)}px ${world.theme.fontFamilyDisplay}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(0.8, cFontPx * 0.22);
    for (const c of cardinals) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-rotRad);
      if (!interactive) {
        ctx.shadowColor = darkSea ? "rgba(8, 6, 4, 0.85)" : "rgba(240, 226, 192, 0.82)";
        ctx.shadowBlur = Math.min(6, Math.max(1.5, cFontPx * 0.28));
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      }
      ctx.strokeStyle = darkSea ? "rgba(12, 10, 8, 0.88)" : "rgba(232, 218, 184, 0.78)";
      ctx.strokeText(c.ch, 0, 0);
      ctx.fillStyle = darkSea ? "#ECDAA8" : (world.theme.coastlineInkHex || "#18120C");
      ctx.fillText(c.ch, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

export type { WorldOverlayKind };

export interface WorldOverlayRectCells {
  x0: number;
  y0: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

/**
 * Pure cell-space bounding box of the Compass Rose overlay, shared by rendering,
 * canvas hit-testing, and selection chrome.
 */
export function getWorldCompassBoundsCells(
  world: WorldMapData,
): WorldOverlayRectCells | null {
  const { compass } = world.overlays;
  if (!compass.visible) return null;
  const s = Math.max(0.35, Math.min(2.5, compass.scale || 1));
  const sizeCells = 4.2 * s;
  const cardinalPad = compass.showCardinals ? 0.55 * s : 0.12 * s;
  const half = sizeCells * 0.46 + cardinalPad;
  return {
    x0: compass.x - half,
    y0: compass.y - half,
    w: half * 2,
    h: half * 2,
    cx: compass.x,
    cy: compass.y,
  };
}

/**
 * Pure cell-space bounding box of the Scale Bar overlay, shared by rendering,
 * canvas hit-testing, and selection chrome.
 */
export function getWorldScaleBarBoundsCells(
  world: WorldMapData,
): WorldOverlayRectCells | null {
  const { scaleBar } = world.overlays;
  if (!scaleBar.visible) return null;
  const userScale = Math.max(0.5, Math.min(2.0, scaleBar.scale ?? 1));
  const segs = Math.max(2, Math.min(8, Math.round(scaleBar.segments || 4)));
  const segCells = 1.6 * userScale;
  const totalW = segCells * segs;
  const barH = 0.24 * userScale;
  const padX = 0.32 * userScale;
  const x0 = scaleBar.x - totalW * 0.5 - padX;
  const y0 = scaleBar.y - barH * 2.55;
  const w = totalW + padX * 2;
  const h = barH * 3.55;
  return {
    x0,
    y0,
    w,
    h,
    cx: x0 + w * 0.5,
    cy: y0 + h * 0.5,
  };
}

/**
 * Pure cell-space bounding box of the Travel Legend Box overlay, shared by rendering,
 * canvas hit-testing, and selection chrome.
 */
export function getWorldLegendBoundsCells(
  world: WorldMapData,
  measureCtx?: CanvasRenderingContext2D | null,
): WorldOverlayRectCells | null {
  const legend = world.overlays.legend;
  if (!legend || !legend.visible || legend.entries.length === 0) return null;
  const userScale = Math.max(0.5, Math.min(2.0, legend.scale ?? 1));
  const refPpc = 32;
  const fPx = 11.5 * userScale;
  const rowH = 15.8 * userScale;
  const swatchW = 48 * userScale;
  const padX = 13 * userScale;
  const padY = 10 * userScale;
  const titleH = legend.title ? rowH * 1.1 : 0;

  let maxTextPx = 60 * userScale;
  if (measureCtx) {
    measureCtx.save();
    measureCtx.font = `600 ${fPx.toFixed(1)}px ${world.theme.fontFamilyBody}`;
    for (const e of legend.entries) {
      maxTextPx = Math.max(maxTextPx, measureCtx.measureText(e.label).width);
    }
    if (legend.title) {
      measureCtx.font = `700 ${(fPx * 1.05).toFixed(1)}px ${world.theme.fontFamilyDisplay}`;
      maxTextPx = Math.max(maxTextPx, measureCtx.measureText(legend.title).width - swatchW);
    }
    measureCtx.restore();
  } else {
    for (const e of legend.entries) {
      maxTextPx = Math.max(maxTextPx, e.label.length * 6.35 * userScale);
    }
  }

  const bw = (padX * 2 + maxTextPx + 12 * userScale + swatchW) / refPpc;
  const bh = (padY * 2 + titleH + legend.entries.length * rowH) / refPpc;
  const x0 = legend.x - bw * 0.5;
  const y0 = legend.y - bh * 0.5;
  return {
    x0,
    y0,
    w: bw,
    h: bh,
    cx: legend.x,
    cy: legend.y,
  };
}

/**
 * Returns true when the Scale Bar and Travel Legend Box are both visible and stacked
 * closely enough to behave as a paired cartographic cartouche.
 */
export function areScaleBarAndLegendPaired(world: WorldMapData): boolean {
  const { scaleBar, legend } = world.overlays;
  if (!scaleBar.visible || !legend?.visible || legend.entries.length === 0) return false;
  return (
    Math.abs(scaleBar.x - legend.x) <= 2.6 &&
    Math.abs(scaleBar.y - legend.y) <= 3.6
  );
}

/**
 * Returns the topmost cartographic ornament (`legend` | `scaleBar` | `compass`) under `pt` (cells).
 * Pass `allowedKinds` to restrict hits to ornaments owned by visible, unlocked `world_labels` layers.
 */
export function hitTestWorldOverlay(
  pt: { x: number; y: number },
  world: WorldMapData,
  measureCtx?: CanvasRenderingContext2D | null,
  allowedKinds?: ReadonlySet<WorldOverlayKind> | null,
): WorldOverlayKind | null {
  const order: WorldOverlayKind[] = ["legend", "scaleBar", "compass"];
  for (const kind of order) {
    if (allowedKinds && !allowedKinds.has(kind)) continue;
    const rect =
      kind === "legend"
        ? getWorldLegendBoundsCells(world, measureCtx)
        : kind === "scaleBar"
          ? getWorldScaleBarBoundsCells(world)
          : getWorldCompassBoundsCells(world);
    if (!rect) continue;
    const pad = 0.14;
    if (
      pt.x >= rect.x0 - pad &&
      pt.x <= rect.x0 + rect.w + pad &&
      pt.y >= rect.y0 - pad &&
      pt.y <= rect.y0 + rect.h + pad
    ) {
      return kind;
    }
  }
  return null;
}

export function getScaleBarUnitInfo(unit: WorldMapData["overlays"]["scaleBar"]["unit"]): {
  mult: number;
  label: string;
} {
  if (unit === "km") return { mult: 1.60934, label: "km" };
  if (unit === "leagues") return { mult: 1 / 3, label: "leagues" };
  return { mult: 1, label: "mi" };
}

/**
 * Exact cartographic distance represented by the full width of the Scale Bar,
 * shared identically by canvas rendering, Selection Pill metadata, and the direct Max Distance editor.
 */
export function computeScaleBarTotalUnits(
  scaleBar: WorldMapData["overlays"]["scaleBar"],
): { totalUnits: number; unitLabel: string } {
  const userScale = Math.max(0.5, Math.min(2.0, scaleBar.scale ?? 1));
  const segs = Math.max(2, Math.min(8, Math.round(scaleBar.segments || 4)));
  const segCells = 1.6 * userScale;
  const { mult, label } = getScaleBarUnitInfo(scaleBar.unit);
  const totalUnits = Math.max(1, Math.round(scaleBar.milesPerCell * segCells * segs * mult));
  return { totalUnits, unitLabel: label };
}

/**
 * Back-solves `milesPerCell` so the rendered Scale Bar displays the user's requested `targetTotalUnits`.
 */
export function solveMilesPerCellForTargetTotal(
  scaleBar: WorldMapData["overlays"]["scaleBar"],
  targetTotalUnits: number,
): number {
  const safeTarget = Math.max(1, Math.min(100000, targetTotalUnits));
  const userScale = Math.max(0.5, Math.min(2.0, scaleBar.scale ?? 1));
  const segs = Math.max(2, Math.min(8, Math.round(scaleBar.segments || 4)));
  const segCells = 1.6 * userScale;
  const { mult } = getScaleBarUnitInfo(scaleBar.unit);
  const mpc = safeTarget / Math.max(0.0001, segCells * segs * mult);
  return Math.max(0.1, Math.min(5000, Math.round(mpc * 100) / 100));
}

function drawScaleBarOverlay(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  ppc: number,
  vp?: WorldViewportCells,
) {
  const { scaleBar } = world.overlays;
  if (!scaleBar.visible) return;
  const userScale = Math.max(0.5, Math.min(2.0, scaleBar.scale ?? 1));
  const segs = Math.max(2, Math.min(8, Math.round(scaleBar.segments || 4)));
  const segCells = 1.6 * userScale;
  const halfWCells = segCells * segs * 0.5 + 1.5 * userScale;
  if (
    vp &&
    (scaleBar.x + halfWCells < vp.minX ||
      scaleBar.x - halfWCells > vp.maxX ||
      scaleBar.y + 2.0 * userScale < vp.minY ||
      scaleBar.y - 2.0 * userScale > vp.maxY)
  ) {
    return;
  }
  const scale = (ppc / 32) * userScale;
  const segW = segCells * ppc;
  const totalW = segW * segs;
  const barH = Math.max(2.0, ppc * 0.24 * userScale);
  const x0 = scaleBar.x * ppc - totalW / 2;
  const y0 = scaleBar.y * ppc;

  const { totalUnits, unitLabel } = computeScaleBarTotalUnits(scaleBar);

  const ink = world.theme.coastlineInkHex || "#2F2014";
  const paper = world.theme.landBaseColorHex || "#EFE4CA";
  const [or, og, ob] = hexToRgb(world.theme.oceanDeepColorHex);
  const darkOcean = (or * 0.299 + og * 0.587 + ob * 0.114) < 88;
  const compactOverlay = Boolean(world.overlays.legend?.visible) && darkOcean;

  ctx.save();
  const baseAlpha = ctx.globalAlpha;
  if (!compactOverlay) {
    // Subtle parchment backing plate for legibility over medium-tone ocean or land
    ctx.fillStyle = world.theme.labelOutlineHex;
    ctx.globalAlpha = baseAlpha * 0.72;
    ctx.beginPath();
    ctx.roundRect(
      x0 - 10 * scale,
      y0 - barH * 2.1,
      totalW + 20 * scale,
      barH * 3.8,
      Math.max(1.2, 4 * scale),
    );
    ctx.fill();
    ctx.globalAlpha = baseAlpha;
  }

  ctx.strokeStyle = compactOverlay ? "#14110D" : ink;
  ctx.lineWidth = Math.max(0.5, ppc * 0.035 * userScale);

  if (scaleBar.style === "minimal") {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + totalW, y0);
    for (let i = 0; i <= segs; i++) {
      const tx = x0 + i * segW;
      ctx.moveTo(tx, y0 - barH * 0.7);
      ctx.lineTo(tx, y0 + barH * 0.35);
    }
    ctx.stroke();
  } else {
    const rows = scaleBar.style === "double_bar" ? 2 : 1;
    const rowH = barH / rows;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < segs; i++) {
        ctx.fillStyle = (i + r) % 2 === 0 ? (compactOverlay ? "#11100E" : ink) : (compactOverlay ? "#F5EFE0" : paper);
        ctx.fillRect(x0 + i * segW, y0 - barH * 0.5 + r * rowH, segW, rowH);
      }
    }
    ctx.strokeRect(x0, y0 - barH * 0.5, totalW, barH);
  }

  const fPx = Math.max(3.0, ppc * 0.38 * userScale);
  ctx.font = `700 ${fPx.toFixed(1)}px ${world.theme.fontFamilyBody}`;
  ctx.textBaseline = "bottom";
  const drawScaleText = (txt: string, tx: number, align: CanvasTextAlign) => {
    ctx.textAlign = align;
    if (compactOverlay) {
      ctx.strokeStyle = "rgba(10, 8, 6, 0.85)";
      ctx.lineWidth = Math.max(0.7, fPx * 0.24);
      ctx.lineJoin = "round";
      ctx.strokeText(txt, tx, y0 - barH * 0.75);
      ctx.fillStyle = "#F2E9D4";
      ctx.fillText(txt, tx, y0 - barH * 0.75);
    } else {
      ctx.fillStyle = ink;
      ctx.fillText(txt, tx, y0 - barH * 0.75);
    }
  };
  drawScaleText("0", x0, "left");
  if (!compactOverlay) {
    drawScaleText(String(Math.round(totalUnits / 2)), x0 + totalW / 2, "center");
  }
  drawScaleText(
    scaleBar.hideUnit ? String(totalUnits) : `${totalUnits} ${unitLabel}`,
    x0 + totalW,
    "right",
  );
  ctx.restore();
}

function drawLegendOverlay(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  ppc: number,
  vp?: WorldViewportCells,
  interactive = false,
) {
  const legend = world.overlays.legend;
  if (!legend || !legend.visible || legend.entries.length === 0) return;
  const userScale = Math.max(0.5, Math.min(2.0, legend.scale ?? 1));
  if (
    vp &&
    (legend.x + 8 * userScale < vp.minX ||
      legend.x - 8 * userScale > vp.maxX ||
      legend.y + 5 * userScale < vp.minY ||
      legend.y - 5 * userScale > vp.maxY)
  ) {
    return;
  }

  const scale = (ppc / 32) * userScale;
  const fPx = Math.max(2.5, 11.5 * scale);
  const rowH = Math.max(3.5, 15.8 * scale);
  const swatchW = Math.max(8, 48 * scale);
  const padX = Math.max(3, 13 * scale);
  const padY = Math.max(2.5, 10 * scale);
  const titleH = legend.title ? rowH * 1.1 : 0;

  ctx.save();
  ctx.font = `600 ${fPx.toFixed(1)}px ${world.theme.fontFamilyBody}`;
  const maxTextW = Math.max(
    60 * scale,
    ...legend.entries.map((e) => ctx.measureText(e.label).width),
  );
  const bw = padX * 2 + maxTextW + 12 * scale + swatchW;
  const bh = padY * 2 + titleH + legend.entries.length * rowH;
  const x0 = legend.x * ppc - bw / 2;
  const y0 = legend.y * ppc - bh / 2;

  const paper = world.theme.landBaseColorHex || "#E8D7B2";
  const ink = world.theme.coastlineInkHex || "#2A1F14";

  // Double-bordered antique parchment legend plaque with warm aged bevel & border grain
  const legendPrint = resolveWorldPrintProfile(world.theme);
  if (!interactive && legendPrint.grounding <= 0.12) {
    ctx.shadowColor = "rgba(12, 8, 4, 0.45)";
    ctx.shadowBlur = Math.min(8, Math.max(1.5, 6 * scale));
    ctx.shadowOffsetY = Math.min(5, Math.max(0.8, 3 * scale));
  } else if (!interactive && legendPrint.grounding > 0.12) {
    // Tight flush paper-edge ink contact shadow instead of a hovering cutout drop shadow
    ctx.shadowColor = "rgba(18, 12, 6, 0.22)";
    ctx.shadowBlur = Math.min(3, Math.max(1, 2 * scale));
    ctx.shadowOffsetY = 0;
  }
  const [pr, pg, pb] = hexToRgb(paper);
  const paperGrad = ctx.createLinearGradient(x0, y0, x0 + bw, y0 + bh);
  paperGrad.addColorStop(0, `rgb(${Math.min(255, pr + 8)}, ${Math.min(255, pg + 6)}, ${Math.min(255, pb + 4)})`);
  paperGrad.addColorStop(0.55, paper);
  paperGrad.addColorStop(1, `rgb(${Math.max(0, pr - 14)}, ${Math.max(0, pg - 14)}, ${Math.max(0, pb - 16)})`);
  ctx.fillStyle = paperGrad;
  ctx.fillRect(x0, y0, bw, bh);
  ctx.shadowColor = "transparent";

  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, bw, bh);
  ctx.clip();
  const edgeWash = ctx.createRadialGradient(
    x0 + bw * 0.5,
    y0 + bh * 0.5,
    Math.min(bw, bh) * 0.22,
    x0 + bw * 0.5,
    y0 + bh * 0.5,
    Math.hypot(bw, bh) * 0.58,
  );
  edgeWash.addColorStop(0, "rgba(110, 74, 34, 0)");
  edgeWash.addColorStop(1, "rgba(92, 58, 24, 0.16)");
  ctx.fillStyle = edgeWash;
  ctx.fillRect(x0, y0, bw, bh);

  ctx.strokeStyle = "rgba(68, 44, 20, 0.08)";
  ctx.lineWidth = Math.max(0.35, 0.7 * scale);
  for (let g = 0; g < 14; g++) {
    const gx = x0 + (((g * 73 + 19) % 100) / 100) * bw;
    const gy = y0 + (((g * 47 + 31) % 100) / 100) * bh;
    const ga = ((g * 37) % 180) * (Math.PI / 180);
    const gl = (5 + (g % 4) * 3) * scale;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(ga) * gl, gy + Math.sin(ga) * gl);
    ctx.stroke();
  }
  const bev = Math.max(0.5, 1.4 * scale);
  ctx.strokeStyle = "rgba(255, 248, 228, 0.36)";
  ctx.lineWidth = bev;
  ctx.beginPath();
  ctx.moveTo(x0 + bev, y0 + bh - bev);
  ctx.lineTo(x0 + bev, y0 + bev);
  ctx.lineTo(x0 + bw - bev, y0 + bev);
  ctx.stroke();
  ctx.strokeStyle = "rgba(52, 34, 16, 0.22)";
  ctx.beginPath();
  ctx.moveTo(x0 + bw - bev, y0 + bev);
  ctx.lineTo(x0 + bw - bev, y0 + bh - bev);
  ctx.lineTo(x0 + bev, y0 + bh - bev);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.6, 2.0 * scale);
  ctx.strokeRect(x0, y0, bw, bh);
  ctx.lineWidth = Math.max(0.4, 1.0 * scale);
  ctx.strokeRect(x0 + 3.5 * scale, y0 + 3.5 * scale, bw - 7 * scale, bh - 7 * scale);

  let curY = y0 + padY;
  if (legend.title) {
    ctx.fillStyle = ink;
    ctx.font = `700 ${(fPx * 1.05).toFixed(1)}px ${world.theme.fontFamilyDisplay}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(legend.title, x0 + bw / 2, curY + titleH * 0.45);
    curY += titleH;
  }

  ctx.font = `600 ${fPx.toFixed(1)}px ${world.theme.fontFamilyBody}`;
  for (let i = 0; i < legend.entries.length; i++) {
    const entry = legend.entries[i];
    const ry = curY + i * rowH + rowH * 0.5;
    ctx.fillStyle = ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(entry.label, x0 + padX, ry);

    // Draw scaled miniature route rule swatch with tick endcaps (respecting per-entry barScale!)
    const barScale = Math.max(0.3, Math.min(1, entry.barScale ?? 1));
    const sx1 = x0 + bw - padX;
    const sx0 = sx1 - swatchW * barScale;
    ctx.save();
    ctx.strokeStyle = entry.colorHex || ink;
    ctx.lineWidth = Math.max(0.5, 1.45 * scale);
    // Vertical tick endcaps
    ctx.beginPath();
    ctx.moveTo(sx0, ry - 3 * scale);
    ctx.lineTo(sx0, ry + 3 * scale);
    ctx.moveTo(sx1, ry - 3 * scale);
    ctx.lineTo(sx1, ry + 3 * scale);
    ctx.stroke();

    const ds = entry.dashScale ?? 1;
    if (entry.style === "dotted") {
      ctx.setLineDash([1.2 * scale, 2.8 * scale * ds]);
    } else if (entry.style === "dashed" || entry.style === "sea_lane") {
      ctx.setLineDash([4.2 * scale * ds, 2.6 * scale * ds]);
    } else if (entry.style === "border") {
      ctx.setLineDash([5 * scale * ds, 2 * scale, 1.2 * scale, 2 * scale]);
    }
    ctx.beginPath();
    ctx.moveTo(sx0 + 1.5 * scale, ry);
    ctx.lineTo(sx1 - 1.5 * scale, ry);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.restore();
}

function drawTraceOverlay(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  fullW: number,
  fullH: number,
  ppc: number,
) {
  const tr = world.overlays.traceOverlay;
  if (!tr || !tr.visible || !tr.imageUrl) return;
  const img = texturePool.get(tr.imageUrl);
  if (!img) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(0.95, tr.opacity));
  const dw = fullW * Math.max(0.25, Math.min(2.5, tr.scale || 1));
  const dh = fullH * Math.max(0.25, Math.min(2.5, tr.scale || 1));
  const dx = (fullW - dw) * 0.5 + (tr.offsetXCells || 0) * ppc;
  const dy = (fullH - dh) * 0.5 + (tr.offsetYCells || 0) * ppc;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

export function drawSingleWorldSubMapPin(
  ctx: CanvasRenderingContext2D,
  pin: WorldMapData["subMapPins"][number],
  ppc: number,
  isSel = false,
) {
  const px = pin.x * ppc;
  const py = pin.y * ppc;

  ctx.save();
  // Optional cropped region outline when selected
  if (pin.bounds && isSel) {
    ctx.strokeStyle = pin.colorHex || "#E5A93C";
    ctx.lineWidth = Math.max(1.5, ppc * 0.05);
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(
      pin.bounds.x0 * ppc,
      pin.bounds.y0 * ppc,
      (pin.bounds.x1 - pin.bounds.x0) * ppc,
      (pin.bounds.y1 - pin.bounds.y0) * ppc,
    );
    ctx.setLineDash([]);
  }

  const r = Math.max(7, ppc * 0.28);
  ctx.fillStyle = pin.colorHex || "#E5A93C";
  ctx.strokeStyle = "#18120C";
  ctx.lineWidth = Math.max(1.5, ppc * 0.05);
  ctx.beginPath();
  ctx.moveTo(px, py - r * 1.2);
  ctx.lineTo(px + r, py);
  ctx.lineTo(px, py + r * 1.2);
  ctx.lineTo(px - r, py);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FFF8E7";
  ctx.beginPath();
  ctx.arc(px, py, r * 0.34, 0, Math.PI * 2);
  ctx.fill();

  const fPx = Math.max(9, Math.round(ppc * 0.28));
  ctx.font = `700 ${fPx}px Inter, system-ui, sans-serif`;
  const pinGlyph =
    pin.targetKind === "battlemap" ? "⚔ " : pin.targetKind === "world_city" ? "🏰 " : "🗺 ";
  const tag = `${pinGlyph}${pin.label}`;
  const tw = ctx.measureText(tag).width + 10;
  const th = fPx + 6;
  ctx.fillStyle = "rgba(18, 16, 22, 0.84)";
  ctx.strokeStyle = isSel ? "#FBBF24" : pin.colorHex || "#E5A93C";
  ctx.lineWidth = isSel ? 2 : 1.1;
  ctx.beginPath();
  ctx.roundRect(px - tw / 2, py + r * 1.4, tw, th, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#F8FAFC";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tag, px, py + r * 1.4 + th / 2 + 0.5);
  ctx.restore();
}

function drawWorldSubMapPins(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  ppc: number,
  selectedId?: string | null,
  excludePinId?: string | null,
) {
  for (const pin of world.subMapPins) {
    if (excludePinId && pin.id === excludePinId) continue;
    drawSingleWorldSubMapPin(ctx, pin, ppc, selectedId === pin.id);
  }
}

function drawOrnamentalMapFrame(
  ctx: CanvasRenderingContext2D,
  world: WorldMapData,
  fullW: number,
  fullH: number,
  ppc: number,
  vp?: WorldViewportCells,
  interactive = false,
) {
  const { frame } = world.overlays;
  const vig = Math.max(0, Math.min(1, world.theme.vignetteStrength));
  const edgePatina = Math.max(0, Math.min(1, world.theme.paperEdgePatinaStrength ?? 0));

  const vx0 = vp ? Math.max(0, vp.minX * ppc) : 0;
  const vy0 = vp ? Math.max(0, vp.minY * ppc) : 0;
  const vx1 = vp ? Math.min(fullW, vp.maxX * ppc) : fullW;
  const vy1 = vp ? Math.min(fullH, vp.maxY * ppc) : fullH;

  // Warm aged-vellum fibrous margin patina framing the map edges (sun-aged antique parchment wear)
  if (edgePatina > 0.02 && vx1 > vx0 && vy1 > vy0) {
    ctx.save();
    const cx = fullW * 0.5;
    const cy = fullH * 0.5;
    const innerR = Math.min(fullW, fullH) * 0.40;
    const outerR = Math.hypot(cx, cy) * 1.02;
    const patinaGrad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    patinaGrad.addColorStop(0, "rgba(134, 108, 72, 0)");
    patinaGrad.addColorStop(0.58, `rgba(134, 108, 72, ${(edgePatina * 0.22).toFixed(3)})`);
    patinaGrad.addColorStop(1, `rgba(116, 91, 58, ${(edgePatina * 0.56).toFixed(3)})`);
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = patinaGrad;
    ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);

    // Subtle warm bleached-tan edge wear right along all 4 antique paper borders
    const borderDepth = Math.max(12, Math.min(fullW, fullH) * 0.075);
    const drawEdgeBand = (x: number, y: number, w: number, h: number, xA: number, yA: number, xB: number, yB: number) => {
      const g = ctx.createLinearGradient(xA, yA, xB, yB);
      g.addColorStop(0, `rgba(146, 121, 86, ${(edgePatina * 0.36).toFixed(3)})`);
      g.addColorStop(1, "rgba(146, 121, 86, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    };
    ctx.globalCompositeOperation = "source-over";
    if (vy0 < borderDepth) drawEdgeBand(vx0, 0, vx1 - vx0, borderDepth, 0, 0, 0, borderDepth);
    if (vy1 > fullH - borderDepth) drawEdgeBand(vx0, fullH - borderDepth, vx1 - vx0, borderDepth, 0, fullH, 0, fullH - borderDepth);
    if (vx0 < borderDepth) drawEdgeBand(0, vy0, borderDepth, vy1 - vy0, 0, 0, borderDepth, 0);
    if (vx1 > fullW - borderDepth) drawEdgeBand(fullW - borderDepth, vy0, borderDepth, vy1 - vy0, fullW, 0, fullW - borderDepth, 0);
    ctx.restore();
  }

  // Rich vintage atlas paper edge vignette (clamped to visible viewport so zoomed-in frames don't fill 32Kx18K!)
  if (vig > 0.02 && vx1 > vx0 && vy1 > vy0) {
    ctx.save();
    const cx = fullW * 0.5;
    const cy = fullH * 0.5;
    const innerR = Math.min(fullW, fullH) * 0.36;
    const outerR = Math.hypot(cx, cy) * 1.04;
    const [vr, vg, vb] = world.theme.vignetteColorHex
      ? hexToRgb(world.theme.vignetteColorHex)
      : [20, 13, 6];
    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, `rgba(${vr}, ${vg}, ${vb}, 0)`);
    grad.addColorStop(0.56, `rgba(${vr}, ${vg}, ${vb}, ${(vig * 0.24).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${vr}, ${vg}, ${vb}, ${(vig * 0.74).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
    ctx.restore();
  }

  if (frame.style === "none") return;

  const scale = ppc / 32;
  const pad = Math.max(4, frame.widthPx * scale);
  // Frustum-cull outer frame borders when zoomed strictly into the map interior!
  if (vp) {
    const borderMarginCells = Math.max(2.5, (pad * 2.5) / Math.max(1, ppc));
    const wCells = fullW / Math.max(1, ppc);
    const hCells = fullH / Math.max(1, ppc);
    if (
      vp.minX > borderMarginCells &&
      vp.maxX < wCells - borderMarginCells &&
      vp.minY > borderMarginCells &&
      vp.maxY < hCells - borderMarginCells
    ) {
      return;
    }
  }
  const ink = frame.colorHex || world.theme.frameColorHex;

  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;

  if (frame.style === "classic_double") {
    ctx.lineWidth = Math.max(2, 2.6 * scale);
    ctx.strokeRect(pad * 0.55, pad * 0.55, fullW - pad * 1.1, fullH - pad * 1.1);
    ctx.lineWidth = Math.max(1, 1.1 * scale);
    ctx.strokeRect(pad, pad, fullW - pad * 2, fullH - pad * 2);

    // Mitered corner accent squares
    const cSz = pad * 0.45;
    for (const cx of [pad * 0.55, fullW - pad]) {
      for (const cy of [pad * 0.55, fullH - pad]) {
        ctx.strokeRect(cx, cy, cSz, cSz);
      }
    }
  } else if (frame.style === "ornate_gold") {
    ctx.lineWidth = Math.max(3, 4.2 * scale);
    ctx.strokeStyle = ink;
    ctx.strokeRect(pad * 0.5, pad * 0.5, fullW - pad, fullH - pad);

    ctx.lineWidth = Math.max(1.2, 1.4 * scale);
    ctx.strokeStyle = "#F5D07A";
    ctx.strokeRect(pad * 0.72, pad * 0.72, fullW - pad * 1.44, fullH - pad * 1.44);

    ctx.strokeStyle = ink;
    ctx.strokeRect(pad * 1.05, pad * 1.05, fullW - pad * 2.1, fullH - pad * 2.1);

    // Corner filigree diamond medallions
    const cr = pad * 0.55;
    for (const [cx, cy] of [
      [pad * 0.75, pad * 0.75],
      [fullW - pad * 0.75, pad * 0.75],
      [pad * 0.75, fullH - pad * 0.75],
      [fullW - pad * 0.75, fullH - pad * 0.75],
    ]) {
      ctx.fillStyle = world.theme.landBaseColorHex;
      ctx.beginPath();
      ctx.moveTo(cx, cy - cr);
      ctx.lineTo(cx + cr, cy);
      ctx.lineTo(cx, cy + cr);
      ctx.lineTo(cx - cr, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(cx, cy, cr * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (frame.style === "stepped_ivory") {
    // Iconic stepped art-deco ivory cartographic frame with organic hand-inked deckled rule
    const inset = Math.max(4, pad * 0.78);
    const barW = Math.max(1.8, 5.2 * scale);
    const step = Math.max(7, 26 * scale);
    const inner = Math.max(4, 15 * scale);

    const buildDeckledPoints = (
      corners: Array<[number, number]>,
      jitterAmp: number,
      closed: boolean,
    ): Array<{ x: number; y: number; nx: number; ny: number }> => {
      const out: Array<{ x: number; y: number; nx: number; ny: number }> = [];
      const edgeCount = closed ? corners.length : corners.length - 1;
      for (let ei = 0; ei < edgeCount; ei++) {
        const [ax, ay] = corners[ei];
        const [bx, by] = corners[(ei + 1) % corners.length];
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy);
        if (len < 0.001) continue;
        const nx = -dy / len;
        const ny = dx / len;
        const subdiv = Math.max(1, Math.min(220, Math.round(len / Math.max(4, 0.26 * ppc))));
        for (let k = 0; k < subdiv; k++) {
          const u = k / subdiv;
          const px = ax + dx * u;
          const py = ay + dy * u;
          const wx = px / Math.max(1, ppc);
          const wy = py / Math.max(1, ppc);
          const env = k === 0 ? 0 : Math.min(1, u * 6, (1 - u) * 6);
          const wobble =
            (Math.sin(wx * 5.7 + wy * 9.3 + ei * 1.3) * 0.55 +
              Math.cos(wx * 14.1 - wy * 11.9 + ei * 2.1) * 0.45) *
            jitterAmp *
            env;
          out.push({ x: px + nx * wobble, y: py + ny * wobble, nx, ny });
        }
      }
      if (!closed && corners.length > 0) {
        const last = corners[corners.length - 1];
        const prev = out[out.length - 1] ?? { nx: 0, ny: 1 };
        out.push({ x: last[0], y: last[1], nx: prev.nx, ny: prev.ny });
      }
      return out;
    };

    const tracePts = (pts: Array<{ x: number; y: number }>, closed: boolean) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      if (closed) ctx.closePath();
    };

    const outerCorners: Array<[number, number]> = [
      [inset + step, inset],
      [fullW - inset, inset],
      [fullW - inset, fullH - inset - step],
      [fullW - inset - inner, fullH - inset - step],
      [fullW - inset - inner, fullH - inset],
      [inset, fullH - inset],
      [inset, inset + step],
      [inset + inner, inset + step],
      [inset + inner, inset],
    ];
    const deckledOuter = buildDeckledPoints(outerCorners, 0.65 * scale, true);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Pass 1: Crisp dark woodcut outer shadow & ink rim beneath the ivory bar
    if (!interactive) {
      ctx.shadowColor = "rgba(10, 8, 5, 0.55)";
      ctx.shadowBlur = Math.min(8, Math.max(2, 5 * scale));
    }
    ctx.strokeStyle = "rgba(18, 12, 7, 0.72)";
    ctx.lineWidth = barW + 1.8 * scale;
    tracePts(deckledOuter, true);
    ctx.stroke();
    ctx.shadowColor = "transparent";

    // Pass 2: Main deckled ivory rule
    ctx.strokeStyle = ink;
    ctx.lineWidth = barW;
    tracePts(deckledOuter, true);
    ctx.stroke();

    // Pass 3: Subtle hand-inked nib width & offset micro-variation along perimeter chunks
    const chunkStep = Math.max(4, Math.floor(deckledOuter.length / 44));
    for (let i = 0; i < deckledOuter.length; i += chunkStep) {
      const end = Math.min(deckledOuter.length - 1, i + chunkStep);
      if (end <= i) break;
      const nWave = Math.sin(i * 0.73) * 0.6 + Math.cos(i * 1.41) * 0.4;
      ctx.lineWidth = Math.max(0.8, barW + nWave * 0.65 * scale);
      ctx.beginPath();
      ctx.moveTo(deckledOuter[i].x, deckledOuter[i].y);
      for (let j = i + 1; j <= end; j++) {
        ctx.lineTo(deckledOuter[j].x, deckledOuter[j].y);
      }
      ctx.stroke();
    }

    // Pass 4: Subtle inner dark hairline accent edge on the ivory bar
    const hairlinePts = deckledOuter.map((p) => ({
      x: p.x + p.nx * (barW * 0.34),
      y: p.y + p.ny * (barW * 0.34),
    }));
    ctx.strokeStyle = "rgba(28, 19, 10, 0.46)";
    ctx.lineWidth = Math.max(0.45, 0.85 * scale);
    tracePts(hairlinePts, true);
    ctx.stroke();

    // Inner interlocking geometric accent brackets & organic ink pips in NW and SE corners
    const innerBarW = Math.max(1.4, 3.6 * scale);
    const drawDeckledBracket = (pts: Array<[number, number]>) => {
      const dPts = buildDeckledPoints(pts, 0.45 * scale, false);
      ctx.strokeStyle = "rgba(18, 12, 7, 0.65)";
      ctx.lineWidth = innerBarW + 1.3 * scale;
      tracePts(dPts, false);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = innerBarW;
      tracePts(dPts, false);
      ctx.stroke();
    };

    // NW corner inner L-step + accent pips
    drawDeckledBracket([
      [inset + inner * 1.9, inset + inner * 0.65],
      [inset + inner * 1.9, inset + step * 1.55],
      [inset + inner * 0.65, inset + step * 1.55],
    ]);
    const dotR = Math.max(0.9, 2.8 * scale);
    const drawPip = (px: number, py: number, pw: number, ph: number) => {
      ctx.fillStyle = "rgba(18, 12, 7, 0.65)";
      ctx.fillRect(px - 0.6 * scale, py - 0.6 * scale, pw + 1.2 * scale, ph + 1.2 * scale);
      ctx.fillStyle = ink;
      ctx.fillRect(px, py, pw, ph);
    };
    drawPip(inset + step * 1.35, inset + inner * 0.65, dotR * 2.4, dotR * 1.4);
    drawPip(inset + step * 2.1, inset + inner * 0.65, dotR * 1.4, dotR * 1.4);
    drawPip(inset + inner * 0.65, inset + step * 2.0, dotR * 1.4, dotR * 1.4);

    // SE corner inner L-step + accent pips
    drawDeckledBracket([
      [fullW - inset - inner * 1.9, fullH - inset - inner * 0.65],
      [fullW - inset - inner * 1.9, fullH - inset - step * 1.55],
      [fullW - inset - inner * 0.65, fullH - inset - step * 1.55],
    ]);
    drawPip(fullW - inset - step * 1.75, fullH - inset - inner * 0.85, dotR * 2.4, dotR * 1.4);
    drawPip(fullW - inset - step * 2.3, fullH - inset - inner * 0.85, dotR * 1.4, dotR * 1.4);
  } else if (frame.style === "nautical_degree") {
    const bar = Math.max(8, pad * 0.58);
    const segCountX = 16;
    const segCountY = 9;
    const segW = (fullW - bar * 2) / segCountX;
    const segH = (fullH - bar * 2) / segCountY;
    const altPaper = world.theme.landBaseColorHex;

    // Top & Bottom alternating degree segments
    for (let i = 0; i < segCountX; i++) {
      ctx.fillStyle = i % 2 === 0 ? ink : altPaper;
      ctx.fillRect(bar + i * segW, 0, segW, bar);
      ctx.fillRect(bar + i * segW, fullH - bar, segW, bar);
    }
    // Left & Right alternating degree segments
    for (let j = 0; j < segCountY; j++) {
      ctx.fillStyle = j % 2 === 0 ? ink : altPaper;
      ctx.fillRect(0, bar + j * segH, bar, segH);
      ctx.fillRect(fullW - bar, bar + j * segH, bar, segH);
    }
    // Corner squares & border outlines
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, bar, bar);
    ctx.fillRect(fullW - bar, 0, bar, bar);
    ctx.fillRect(0, fullH - bar, bar, bar);
    ctx.fillRect(fullW - bar, fullH - bar, bar, bar);

    ctx.lineWidth = Math.max(1.2, 1.4 * scale);
    ctx.strokeStyle = ink;
    ctx.strokeRect(bar, bar, fullW - bar * 2, fullH - bar * 2);
    ctx.strokeRect(0.5, 0.5, fullW - 1, fullH - 1);
  } else if (frame.style === "feudal_ink") {
    ctx.lineWidth = Math.max(4, 5.2 * scale);
    ctx.strokeRect(pad * 0.6, pad * 0.6, fullW - pad * 1.2, fullH - pad * 1.2);
    ctx.lineWidth = Math.max(1.2, 1.5 * scale);
    ctx.setLineDash([12 * scale, 4 * scale]);
    ctx.strokeRect(pad * 1.15, pad * 1.15, fullW - pad * 2.3, fullH - pad * 2.3);
    ctx.setLineDash([]);
  } else if (frame.style === "torn_parchment") {
    // Aged burned border gradient + subtle hand-inked inner deckle
    const edgeGradW = pad * 1.4;
    const drawEdge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(42, 24, 10, 0.52)");
      g.addColorStop(1, "rgba(42, 24, 10, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    };
    drawEdge(0, 0, 0, edgeGradW, 0, 0, fullW, edgeGradW);
    drawEdge(0, fullH, 0, fullH - edgeGradW, 0, fullH - edgeGradW, fullW, edgeGradW);
    drawEdge(0, 0, edgeGradW, 0, 0, 0, edgeGradW, fullH);
    drawEdge(fullW, 0, fullW - edgeGradW, 0, fullW - edgeGradW, 0, edgeGradW, fullH);

    ctx.lineWidth = Math.max(1.2, 1.4 * scale);
    ctx.globalAlpha = 0.55;
    ctx.strokeRect(pad * 0.9, pad * 0.9, fullW - pad * 1.8, fullH - pad * 1.8);
  }

  ctx.restore();
}

function getOrBuildWorldGhostContour(
  refLevelId: string,
  refWorld: WorldMapData,
  tintHex = "#38BDF8",
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const gw = Math.max(2, refWorld.gridW);
  const gh = Math.max(2, refWorld.gridH);
  const key = `${refLevelId}|${gw}x${gh}|${refWorld.seaLevel}|${tintHex.toUpperCase()}|${getMaskContentSig(refWorld.heightmapB64)}`;
  if (cachedWorldGhostContour && cachedWorldGhostContour.key === key) {
    return cachedWorldGhostContour.canvas;
  }

  const canvas = ensurePlateCanvas(cachedWorldGhostContour?.canvas, gw, gh);
  const gctx = canvas.getContext("2d");
  if (!gctx) return null;

  const hData = decodeMaskB64Cached(refWorld.heightmapB64, gw * gh);
  const sea = refWorld.seaLevel;
  const [tr, tg, tb] = hexToRgbTriplet(tintHex);
  const img = gctx.createImageData(gw, gh);
  const px = img.data;

  const isLandAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= gw || y >= gh) return false;
    return hData[y * gw + x] >= sea;
  };

  for (let y = 0; y < gh; y++) {
    const row = y * gw;
    for (let x = 0; x < gw; x++) {
      if (hData[row + x] < sea) continue;
      const edge1 =
        !isLandAt(x - 1, y) ||
        !isLandAt(x + 1, y) ||
        !isLandAt(x, y - 1) ||
        !isLandAt(x, y + 1);
      const off = (row + x) * 4;
      if (edge1) {
        // Crisp tinted coastline contour
        px[off] = tr;
        px[off + 1] = tg;
        px[off + 2] = tb;
        px[off + 3] = 235;
      } else {
        const edge2 =
          !isLandAt(x - 2, y) ||
          !isLandAt(x + 2, y) ||
          !isLandAt(x, y - 2) ||
          !isLandAt(x, y + 2);
        px[off] = tr;
        px[off + 1] = tg;
        px[off + 2] = tb;
        px[off + 3] = edge2 ? 78 : 22;
      }
    }
  }

  gctx.putImageData(img, 0, 0);
  cachedWorldGhostContour = { key, canvas };
  return canvas;
}

export interface GhostBlueprintPlacedLabel {
  label: WorldLabel;
  text: string;
  isMajor: boolean;
  fontPx: number;
  cx: number;
  cy: number;
  bw: number;
  bh: number;
}

function getGhostLabelRank(lbl: WorldLabel): number {
  if (lbl.category === "banner") return 0;
  if (lbl.category === "continent") return 400 + lbl.fontSizePx;
  if (lbl.category === "region" || lbl.category === "mountain") return 300 + lbl.fontSizePx;
  if (lbl.category === "city") return 200 + lbl.fontSizePx;
  if (lbl.category === "ocean" && lbl.fontSizePx >= 12) return 180 + lbl.fontSizePx;
  if (lbl.fontSizePx >= 14) return 150 + lbl.fontSizePx;
  return 0;
}

function getSortedGhostLabels(labels: WorldLabel[]): WorldLabel[] {
  const cached = ghostLabelPriorityCache.get(labels);
  if (cached) return cached;
  const ranked = labels
    .filter((l) => getGhostLabelRank(l) > 0)
    .sort((a, b) => getGhostLabelRank(b) - getGhostLabelRank(a));
  ghostLabelPriorityCache.set(labels, ranked);
  return ranked;
}

/**
 * Selects non-overlapping, cartographically ranked Ghost Blueprint labels for the current viewport & zoom.
 * Highest-prominence landmarks (continents, regions, ridges, capitals, major seas) always place first
 * across the entire map, while lower-tier towns automatically reveal as the DM zooms in.
 */
export function selectGhostBlueprintLabels(
  labels: WorldLabel[],
  vp: WorldViewportCells | undefined,
  ppc: number,
  dmView: boolean,
  measureTextWidth?: (text: string, fontPx: number, isMajor: boolean) => number,
  density: GhostLabelDensity = "auto",
): GhostBlueprintPlacedLabel[] {
  const sorted = getSortedGhostLabels(labels);
  if (sorted.length === 0) return [];

  const placed: GhostBlueprintPlacedLabel[] = [];
  const boxes: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
  const maxVisibleLabels = density === "dense" ? 320 : density === "major" ? 120 : 240;
  // Static high-PPI exports pass vp=undefined; scale font caps & gaps proportionally with ppc
  // so 4K/8K exported Ghost labels remain legible while live interactive viewport stays unchanged.
  const exportScale = vp ? 1 : Math.max(1, ppc / 28);
  const padGapX = (density === "dense" ? 1 : 4) * exportScale;
  const padGapY = (density === "dense" ? 1 : 3) * exportScale;

  for (let i = 0; i < sorted.length; i++) {
    if (placed.length >= maxVisibleLabels) break;
    const lbl = sorted[i];
    if (lbl.dmOnly && !dmView) continue;
    if (
      vp &&
      (lbl.x + 5 < vp.minX || lbl.x - 5 > vp.maxX || lbl.y + 3 < vp.minY || lbl.y - 3 > vp.maxY)
    ) {
      continue;
    }
    const text = lbl.text.replace(/\s*\n\s*/g, " ").trim();
    if (!text) continue;

    const isMajor =
      lbl.category === "continent" ||
      lbl.category === "region" ||
      lbl.category === "mountain" ||
      lbl.fontSizePx >= 13.5;
    if (density === "major" && !isMajor) continue;

    const fontPx = isMajor
      ? Math.max(
          10.5 * exportScale,
          Math.min(16 * exportScale, (lbl.fontSizePx / 18) * ppc * 0.44),
        )
      : Math.max(
          (density === "dense" ? 8.2 : 9) * exportScale,
          Math.min(
            13.5 * exportScale,
            (lbl.fontSizePx / 18) * ppc * (density === "dense" ? 0.34 : 0.38),
          ),
        );

    const tw = measureTextWidth
      ? measureTextWidth(text, fontPx, isMajor)
      : text.length * fontPx * 0.56;
    const padX = Math.max((density === "dense" ? 3 : 4) * exportScale, fontPx * 0.4);
    const padY = Math.max(1.5 * exportScale, fontPx * 0.22);
    const bw = tw + padX * 2;
    const bh = fontPx + padY * 2;
    const cx = lbl.x * ppc;
    const cy = lbl.y * ppc;
    const x0 = cx - bw * 0.5;
    const y0 = cy - bh * 0.5;
    const x1 = cx + bw * 0.5;
    const y1 = cy + bh * 0.5;

    let collides = false;
    for (let j = 0; j < boxes.length; j++) {
      const b = boxes[j];
      if (
        x0 - padGapX < b.x1 &&
        x1 + padGapX > b.x0 &&
        y0 - padGapY < b.y1 &&
        y1 + padGapY > b.y0
      ) {
        collides = true;
        break;
      }
    }
    if (collides) continue;

    boxes.push({ x0, y0, x1, y1 });
    placed.push({ label: lbl, text, isMajor, fontPx, cx, cy, bw, bh });
  }

  return placed;
}

/**
 * Draws a customizable translucent alignment wireframe of the reference Realm's coastlines,
 * optional political borders, rivers, dashed trails, and priority-ranked, decluttered landmark
 * labels so DMs can line up Underworld caverns, portals, or Sky Isles directly against Surface geography.
 */
function drawWorldRealmGhostBlueprint(
  ctx: CanvasRenderingContext2D,
  refLevel: MapLevel,
  refWorld: WorldMapData,
  fullW: number,
  fullH: number,
  ppc: number,
  vp: WorldViewportCells | undefined,
  dmView: boolean,
  ghostOptions?: GhostBlueprintOptions,
): void {
  const g = ghostOptions ?? DEFAULT_GHOST_OPTIONS;
  const tintHex = resolveGhostTintHex(g.tint, refLevel, true);
  const [tr, tg, tb] = hexToRgbTriplet(tintHex);
  const opScale = Math.max(0.32, Math.min(1.85, g.opacity / 0.45));
  const majorTextCss = `rgb(${Math.round(tr * 0.34 + 255 * 0.66)}, ${Math.round(
    tg * 0.34 + 255 * 0.66,
  )}, ${Math.round(tb * 0.34 + 255 * 0.66)})`;
  const minorTextCss = `rgb(${Math.round(tr * 0.6 + 255 * 0.4)}, ${Math.round(
    tg * 0.6 + 255 * 0.4,
  )}, ${Math.round(tb * 0.6 + 255 * 0.4)})`;

  ctx.save();

  // 1. Cached translucent coastline blueprint
  if (g.showCoastlines !== false) {
    const contour = getOrBuildWorldGhostContour(refLevel.id, refWorld, tintHex);
    if (contour) {
      ctx.globalAlpha = Math.min(0.88, 0.44 * opScale);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(contour, 0, 0, fullW, fullH);
    }
  }

  // 1b. Optional Political Borders from reference Realm
  if (g.showRegions === true && refWorld.regions.length > 0) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([Math.max(7, ppc * 0.28), Math.max(4, ppc * 0.16)]);
    ctx.lineWidth = Math.max(1.2, ppc * 0.065);
    for (const reg of refWorld.regions) {
      if (reg.polygon.length < 3) continue;
      if (vp) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const pt of reg.polygon) {
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.y > maxY) maxY = pt.y;
        }
        if (maxX + 1 < vp.minX || minX - 1 > vp.maxX || maxY + 1 < vp.minY || minY - 1 > vp.maxY) {
          continue;
        }
      }
      const pts =
        reg.curved || hasWallSegmentCurves(reg)
          ? sampleWallPoints(
              {
                points: reg.polygon,
                closed: true,
                curved: reg.curved,
                segmentCurves: reg.segmentCurves,
              },
              6,
            )
          : reg.polygon;
      if (pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x * ppc, pts[0].y * ppc);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x * ppc, pts[i].y * ppc);
      }
      ctx.closePath();
      ctx.globalAlpha = Math.min(0.24, 0.08 * opScale);
      ctx.fillStyle = tintHex;
      ctx.fill();
      ctx.globalAlpha = Math.min(0.82, 0.48 * opScale);
      ctx.strokeStyle = tintHex;
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // 1c. Optional Rivers & Waterways from reference Realm
  if (g.showRivers === true && refWorld.rivers.length > 0) {
    ctx.globalAlpha = Math.min(0.86, 0.56 * opScale);
    ctx.strokeStyle = tintHex;
    ctx.lineWidth = Math.max(1.3, ppc * 0.075);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([]);
    for (const river of refWorld.rivers) {
      if (river.points.length < 2) continue;
      if (vp) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const pt of river.points) {
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.y > maxY) maxY = pt.y;
        }
        if (maxX + 1 < vp.minX || minX - 1 > vp.maxX || maxY + 1 < vp.minY || minY - 1 > vp.maxY) {
          continue;
        }
      }
      const pts =
        river.curved !== false
          ? sampleWallPoints({ points: river.points, closed: false, curved: true }, 6)
          : river.points;
      if (pts.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x * ppc, pts[0].y * ppc);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x * ppc, pts[i].y * ppc);
      }
      ctx.stroke();
    }
  }

  // 2. Faint dashed trails from reference Realm
  if (g.showTrails !== false && refWorld.trails.length > 0) {
    ctx.globalAlpha = Math.min(0.75, 0.34 * opScale);
    ctx.strokeStyle = tintHex;
    ctx.lineWidth = Math.max(1, ppc * 0.05);
    ctx.setLineDash([Math.max(4, ppc * 0.16), Math.max(3, ppc * 0.12)]);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const trail of refWorld.trails) {
      if (trail.points.length < 2) continue;
      if (vp) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const pt of trail.points) {
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.y > maxY) maxY = pt.y;
        }
        if (maxX + 1 < vp.minX || minX - 1 > vp.maxX || maxY + 1 < vp.minY || minY - 1 > vp.maxY) {
          continue;
        }
      }
      ctx.beginPath();
      ctx.moveTo(trail.points[0].x * ppc, trail.points[0].y * ppc);
      for (let i = 1; i < trail.points.length; i++) {
        ctx.lineTo(trail.points[i].x * ppc, trail.points[i].y * ppc);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // 3. Priority-ranked & collision-decluttered geographic landmark labels across the entire map
  if (g.showLabels !== false) {
    const placedLabels = selectGhostBlueprintLabels(
      refWorld.labels,
      vp,
      ppc,
      dmView,
      (text, fontPx, isMajor) => {
        ctx.font = `${isMajor ? 700 : 600} ${fontPx.toFixed(1)}px ui-sans-serif, system-ui, sans-serif`;
        return ctx.measureText(text).width;
      },
      g.labelDensity,
    );
    if (placedLabels.length > 0) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const pillAlphaScale = Math.max(0.45, Math.min(1.25, 0.55 + g.opacity));
      for (let i = 0; i < placedLabels.length; i++) {
        const item = placedLabels[i];
        ctx.font = `${item.isMajor ? 700 : 600} ${item.fontPx.toFixed(1)}px ui-sans-serif, system-ui, sans-serif`;

        ctx.globalAlpha = Math.min(0.9, (item.isMajor ? 0.68 : 0.52) * pillAlphaScale);
        ctx.fillStyle = "rgba(8, 15, 28, 0.82)";
        ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${item.isMajor ? 0.78 : 0.48})`;
        ctx.lineWidth = Math.max(0.75, item.fontPx * 0.08);
        ctx.beginPath();
        ctx.roundRect(
          item.cx - item.bw * 0.5,
          item.cy - item.bh * 0.5,
          item.bw,
          item.bh,
          item.bh * 0.35,
        );
        ctx.fill();
        ctx.stroke();

        ctx.globalAlpha = Math.min(0.98, (item.isMajor ? 0.92 : 0.78) * pillAlphaScale);
        ctx.fillStyle = item.isMajor ? majorTextCss : minorTextCss;
        ctx.fillText(item.text, item.cx, item.cy);
      }
    }
  }

  // 4. Subtle Ghost indicator pill (live viewport when showBadge !== false; static exports only when explicitly opted-in via showBadge === true)
  if ((vp && g.showBadge !== false) || (!vp && g.showBadge === true)) {
    const scale = vp
      ? Math.max(0.65, Math.min(2.2, 32 / Math.max(12, ppc)))
      : Math.max(0.75, ppc / 28);
    const badgeFont = 11 * scale;
    const badgeText = `GHOST · ${refLevel.shortCode} (${refLevel.name})`;
    ctx.font = `700 ${badgeFont.toFixed(1)}px ui-monospace, SFMono-Regular, monospace`;
    const bw = ctx.measureText(badgeText).width + 16 * scale;
    const bh = 22 * scale;
    const bx = vp
      ? Math.min(fullW - bw - 10 * scale, vp.maxX * ppc - bw - 14 * scale)
      : Math.max(10 * scale, fullW - bw - 14 * scale);
    const by = vp
      ? Math.max(10 * scale, vp.minY * ppc + 14 * scale)
      : 14 * scale;

    ctx.globalAlpha = 0.88;
    ctx.fillStyle = "rgba(11, 18, 32, 0.86)";
    ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.75)`;
    ctx.lineWidth = 1.1 * scale;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 6 * scale);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = majorTextCss;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, bx + 8 * scale, by + bh * 0.5);
  }

  ctx.restore();
}

function drawWorldDmPins(
  ctx: CanvasRenderingContext2D,
  doc: DcMapDocument,
  notes: DmNotePin[],
  ppc: number,
  opts: RenderOptions,
) {
  const pinStyle = opts.dmPinDisplayStyle ?? "pill";
  const numberMap = buildDmNoteNumberMap(doc);
  for (const note of notes) {
    drawDmNotePinCanvas(ctx, note, {
      x: note.x * ppc,
      y: note.y * ppc,
      scalePx: Math.max(30, ppc * 0.95),
      style: pinStyle,
      pinNumber: numberMap.get(note.id),
      selected: opts.selectedId === note.id,
    });
  }
}

// ---------------------------------------------------------------------------
// Main World Atlas Scene Entrypoint
// ---------------------------------------------------------------------------

export function renderWorldMapScene(
  ctx: CanvasRenderingContext2D,
  doc: DcMapDocument,
  assetLookup: Map<string, VaultAsset>,
  opts: RenderOptions,
): void {
  const world = doc.world;
  if (!world) return;

  const ppc = opts.pixelsPerCell;
  const fullW = doc.canvas.widthCells * ppc;
  const fullH = doc.canvas.heightCells * ppc;
  const vp = opts.viewportCells;
  const interactive = Boolean(opts.interactive || vp?.allowDetailPlate === false);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = interactive ? "medium" : "high";

  const plateWorld = resolveEffectivePlateWorld(doc, world, Boolean(opts.dmView));

  // 1. Cached Viewport-Adaptive Infinite-Zoom SDF Ocean + Coastlines + Rag-Parchment + Organic Biomes
  const plate =
    opts.liveWorldSculptActive && liveSculptPlate && liveSculptDocId === doc.id
      ? liveSculptPlate
      : getOrBuildWorldBasePlate(doc, plateWorld, assetLookup, fullW, fullH, opts);
  if (plate) {
    // Only draw overview backdrop behind a cropped detailPlate if detailPlate doesn't cover 100% of vp!
    const detailCoversVp =
      vp !== undefined &&
      plate.x0 <= vp.minX + 0.01 &&
      plate.y0 <= vp.minY + 0.01 &&
      plate.x1 >= vp.maxX - 0.01 &&
      plate.y1 >= vp.maxY - 0.01;
    if (
      cachedOverviewPlate &&
      cachedOverviewPlate.docSig === plate.docSig &&
      plate !== cachedOverviewPlate &&
      !detailCoversVp
    ) {
      drawPlateCropped(
        ctx,
        cachedOverviewPlate.plateCanvas,
        cachedOverviewPlate.x0,
        cachedOverviewPlate.y0,
        cachedOverviewPlate.x1,
        cachedOverviewPlate.y1,
        ppc,
        vp,
      );
    }
    drawPlateCropped(ctx, plate.plateCanvas, plate.x0, plate.y0, plate.x1, plate.y1, ppc, vp);
  } else {
    ctx.fillStyle = world.theme.oceanColorHex;
    if (vp) {
      ctx.fillRect(
        vp.minX * ppc,
        vp.minY * ppc,
        (vp.maxX - vp.minX) * ppc,
        (vp.maxY - vp.minY) * ppc,
      );
    } else {
      ctx.fillRect(0, 0, fullW, fullH);
    }
  }

  // Optional Underlay Reference Trace Image (legacy fallback only; doc.referenceOverlay renders live in MapCanvas)
  if (
    opts.dmView &&
    !doc.referenceOverlay &&
    world.overlays.traceOverlay?.visible &&
    !world.overlays.traceOverlay.aboveLand
  ) {
    drawTraceOverlay(ctx, world, fullW, fullH, ppc);
  }

  const print = resolveWorldPrintProfile(world.theme);

  // Master Physical Print-on-Paper Pass:
  // Unifies symbols, rivers, trails, and (when printOverOverlays !== false) labels, compass, legend & frame
  // into ONE continuous sheet of textured vellum via:
  //   1) Matte charcoal black-point seating (lifts digital #000000 -> warm antique ink)
  //   2) Highlight-normalized aged cellulose fiber multiply veil (seats #FFFFFF clouds/frames into rag ivory)
  //   3) High-pass neutral-gray (128) tactile paper tooth emboss (carves real fiber texture with 0 hue shift!)
  const drawMasterPaperIntegrationPass = (targetCtx: CanvasRenderingContext2D) => {
    if (print.master <= 0.005) return;
    const vx0 = vp ? Math.max(0, vp.minX * ppc) : 0;
    const vy0 = vp ? Math.max(0, vp.minY * ppc) : 0;
    const vx1 = vp ? Math.min(fullW, vp.maxX * ppc) : fullW;
    const vy1 = vp ? Math.min(fullH, vp.maxY * ppc) : fullH;
    if (vx1 <= vx0 || vy1 <= vy0) return;

    const landTexUrl = world.theme.landTextureAssetId
      ? resolveAssetUrl(world.theme.landTextureAssetId, assetLookup)
      : "";
    const paperSrc: CanvasImageSource | null =
      (landTexUrl ? texturePool.get(landTexUrl) : null) ?? getNeutralPaperUnifyCanvas();
    const derived = paperSrc ? getDerivedPaperPrintMaps(paperSrc) : null;

    let toothPat: CanvasPattern | null = null;
    let veilPat: CanvasPattern | null = null;
    if (derived && paperSrc) {
      const cached = unifyPatCache.get(targetCtx);
      if (cached && cached.src === paperSrc) {
        toothPat = cached.toothPat;
        veilPat = cached.veilPat;
      } else {
        toothPat = targetCtx.createPattern(derived.toothCanvas, "repeat");
        veilPat = targetCtx.createPattern(derived.veilCanvas, "repeat");
        unifyPatCache.set(targetCtx, { src: paperSrc, toothPat, veilPat });
      }
    }

    const landTexScale = Math.max(0.4, Math.min(2.5, world.theme.landTextureScale ?? 1.0));
    const tileCells = 11.5 * landTexScale;
    const applyWorldTileMatrix = (pat: CanvasPattern | null, sizePx: number) => {
      if (pat && typeof DOMMatrix !== "undefined" && typeof pat.setTransform === "function") {
        const s = (tileCells * ppc) / Math.max(1, sizePx);
        pat.setTransform(new DOMMatrix().scale(s, s));
      }
    };

    const [lr, lg, lb] = hexToRgb(world.theme.landBaseColorHex);
    const isLightPaper = lr * 0.299 + lg * 0.587 + lb * 0.114 >= 110;
    const rw = vx1 - vx0;
    const rh = vy1 - vy0;

    targetCtx.save();
    // 1. Matte Ink Black-Point Lift (softens harsh digital #000 blacks into warm antique charcoal-sepia)
    if (print.inkAbsorb > 0.02 && isLightPaper) {
      targetCtx.globalCompositeOperation = "lighten";
      targetCtx.globalAlpha = Math.min(0.09, print.inkAbsorb * 0.075);
      targetCtx.fillStyle = "#231C14";
      targetCtx.fillRect(vx0, vy0, rw, rh);
    }

    // 2. Aged Fiber & Warm Highlight Multiply Veil (seats pure #FFFFFF clouds/castles/frames into paper fibers!)
    if (print.inkAbsorb > 0.02 && isLightPaper) {
      if (veilPat && derived) {
        applyWorldTileMatrix(veilPat, derived.veilCanvas.width);
        targetCtx.globalCompositeOperation = "multiply";
        targetCtx.globalAlpha = Math.min(0.64, print.inkAbsorb * 0.54);
        targetCtx.fillStyle = veilPat;
        targetCtx.fillRect(vx0, vy0, rw, rh);
      } else {
        const gr = Math.round(234 * 0.65 + lr * 0.35);
        const gg = Math.round(220 * 0.65 + lg * 0.35);
        const gb = Math.round(190 * 0.65 + lb * 0.35);
        targetCtx.globalCompositeOperation = "multiply";
        targetCtx.globalAlpha = Math.min(0.38, print.inkAbsorb * 0.26);
        targetCtx.fillStyle = `rgb(${gr}, ${gg}, ${gb})`;
        targetCtx.fillRect(vx0, vy0, rw, rh);
      }
    }

    // 3. High-Pass Tactile Paper Tooth & Cellulose Fiber Relief Emboss (world-locked, zero hue shift!)
    if (print.tooth > 0.02 && toothPat && derived) {
      applyWorldTileMatrix(toothPat, derived.toothCanvas.width);
      targetCtx.globalCompositeOperation = "overlay";
      targetCtx.globalAlpha = Math.min(0.54, print.tooth * 0.42);
      targetCtx.fillStyle = toothPat;
      targetCtx.fillRect(vx0, vy0, rw, rh);

      targetCtx.globalCompositeOperation = "soft-light";
      targetCtx.globalAlpha = Math.min(0.42, print.tooth * 0.32);
      targetCtx.fillStyle = toothPat;
      targetCtx.fillRect(vx0, vy0, rw, rh);
    }
    targetCtx.restore();
  };

  // Pre-collect DM notes & Y-sorted symbols strictly scoped to the active Realm (WeakMap cached by doc.layers ref + activeLevelId!)
  const activeRealmId = doc.activeLevelId || doc.levels[0]?.id || "lvl-world";
  const fallbackRealmId = doc.levels[0]?.id || activeRealmId;
  let realmMap = sortedSymbolsCache.get(doc.layers);
  if (!realmMap) {
    realmMap = new Map();
    sortedSymbolsCache.set(doc.layers, realmMap);
  }
  let sortedCache = realmMap.get(activeRealmId);
  if (!sortedCache) {
    const sortEntries = (arr: SortedSymbolEntry[]) => {
      arr.sort((a, b) => {
        if (a.layerIdx !== b.layerIdx) return a.layerIdx - b.layerIdx;
        const zBandA = Math.round(a.obj.zOrder / 10);
        const zBandB = Math.round(b.obj.zOrder / 10);
        if (zBandA !== zBandB) return zBandA - zBandB;
        const baseYA = a.obj.y + a.obj.heightCells * 0.35;
        const baseYB = b.obj.y + b.obj.heightCells * 0.35;
        return baseYA - baseYB || a.obj.zOrder - b.obj.zOrder;
      });
    };
    const buildSorted = (includeDm: boolean): SortedRealmSymbols => {
      const underlay: SortedSymbolEntry[] = [];
      const mainAndOverhead: SortedSymbolEntry[] = [];
      const byLayerId = new Map<string, SortedSymbolEntry[]>();
      for (let li = 0; li < doc.layers.length; li++) {
        const layer = doc.layers[li];
        const layerRealmId = layer.levelId || fallbackRealmId;
        if (layerRealmId !== activeRealmId) continue;
        if (!layer.visible) continue;
        if (layer.dmOnly && !includeDm) continue;
        if (layer.kind === "objects" && layer.objects) {
          const isUnderlay = resolveWorldLayerBand(layer) === "underlay";
          const targetArr = isUnderlay ? underlay : mainAndOverhead;
          const layerArr: SortedSymbolEntry[] = [];
          for (const obj of layer.objects) {
            const entry: SortedSymbolEntry = {
              layerId: layer.id,
              obj,
              layerOpacity: layer.opacity,
              layerBlendMode: layer.blendMode || "normal",
              layerIdx: li,
            };
            targetArr.push(entry);
            layerArr.push(entry);
          }
          if (layerArr.length > 0) {
            sortEntries(layerArr);
            byLayerId.set(layer.id, layerArr);
          }
        }
      }
      sortEntries(underlay);
      sortEntries(mainAndOverhead);
      return { underlay, mainAndOverhead, byLayerId };
    };
    sortedCache = { dm: buildSorted(true), player: buildSorted(false) };
    realmMap.set(activeRealmId, sortedCache);
  }

  const activeSymbols = opts.dmView ? sortedCache.dm : sortedCache.player;
  const dmNotes: DmNotePin[] = [];
  if (opts.dmView) {
    for (let li = 0; li < doc.layers.length; li++) {
      const layer = doc.layers[li];
      const layerRealmId = layer.levelId || fallbackRealmId;
      if (layerRealmId !== activeRealmId) continue;
      if (layer.visible && layer.kind === "dm_notes" && layer.dmNotes) {
        dmNotes.push(...layer.dmNotes);
      }
    }
  }

  const drawSymbolList = (targetCtx: CanvasRenderingContext2D, list: SortedSymbolEntry[]) => {
    const exclObjs = opts.excludeObjectKeys;
    for (let si = 0; si < list.length; si++) {
      const { layerId, obj, layerOpacity, layerBlendMode } = list[si];
      if (exclObjs && exclObjs.has(`${layerId}:${obj.id}`)) continue;
      if (vp) {
        let padX = obj.widthCells * 0.85 + 0.6;
        let padY = obj.heightCells * 0.85 + 0.6;
        if (hasActiveObjectMorph(obj)) {
          const mb = getObjectMorphLocalBounds(obj);
          const maxR = Math.max(
            Math.abs(mb.minX),
            Math.abs(mb.maxX),
            Math.abs(mb.minY),
            Math.abs(mb.maxY),
          );
          const mPad = maxR * 1.45 + 0.6;
          padX = Math.max(padX, mPad);
          padY = Math.max(padY, mPad);
        }
        if (
          obj.x + padX < vp.minX ||
          obj.x - padX > vp.maxX ||
          obj.y + padY < vp.minY ||
          obj.y - padY > vp.maxY
        ) {
          continue;
        }
      }
      drawWorldSymbol(targetCtx, obj, layerOpacity, layerBlendMode, ppc, assetLookup, interactive, false, print);
    }
  };

  const drawForegroundSteps = (targetCtx: CanvasRenderingContext2D, applyArtPrintInline: boolean) => {
    // 2. Windrose Rhumb Lines (base ocean sea-chart lines beneath Underlay, Rivers, Trails & Symbols)
    drawRhumbLines(targetCtx, world, fullW, fullH, ppc, print);

    const drawTrailsInkSlice = (
      slice: WorldTrail[],
      layerOpacity = 1,
      layerBlendMode = "normal",
    ) => {
      for (let ti = 0; ti < slice.length; ti++) {
        const trail = slice[ti];
        if (vp && trail.points.length > 0) {
          let tMinX = Infinity;
          let tMaxX = -Infinity;
          let tMinY = Infinity;
          let tMaxY = -Infinity;
          for (const pt of trail.points) {
            if (pt.x < tMinX) tMinX = pt.x;
            if (pt.x > tMaxX) tMaxX = pt.x;
            if (pt.y < tMinY) tMinY = pt.y;
            if (pt.y > tMaxY) tMaxY = pt.y;
          }
          if (tMaxX + 1.5 < vp.minX || tMinX - 1.5 > vp.maxX || tMaxY + 1.5 < vp.minY || tMinY - 1.5 > vp.maxY) {
            continue;
          }
        }
        drawWorldTrail(targetCtx, trail, ppc, print, "ink", layerOpacity, layerBlendMode);
      }
    };

    const drawLabelsSlice = (
      slice: WorldLabel[],
      layerOpacity = 1,
      layerBlendMode = "normal",
    ) => {
      for (let i = 0; i < slice.length; i++) {
        const label = slice[i];
        if (opts.excludeWorldLabelId && label.id === opts.excludeWorldLabelId) continue;
        if (label.dmOnly && !opts.dmView) continue;
        if (vp) {
          const estSpanX = Math.max(
            3.5,
            (label.fontSizePx / 12) * Math.max(4, label.text.length) * 0.45,
          );
          const estSpanY = Math.max(2.0, (label.fontSizePx / 12) * 1.8);
          if (
            label.x + estSpanX < vp.minX ||
            label.x - estSpanX > vp.maxX ||
            label.y + estSpanY < vp.minY ||
            label.y - estSpanY > vp.maxY
          ) {
            continue;
          }
        }
        drawWorldLabel(
          targetCtx,
          label,
          world,
          ppc,
          opts.selectedId === label.id,
          interactive,
          layerOpacity,
          layerBlendMode,
        );
      }
    };

    const activeRealmLayers = doc.layers.filter(
      (l) => (l.levelId || fallbackRealmId) === activeRealmId,
    );

    const bucketEntitiesByKind = <T extends { layerId?: string }>(
      kind: "world_regions" | "world_rivers" | "world_trails" | "world_fog" | "world_labels",
      entities: T[],
    ): { layers: typeof activeRealmLayers; map: Map<string, T[]> } => {
      const kindLayers = activeRealmLayers.filter((l) => l.kind === kind);
      const map = new Map<string, T[]>();
      if (kindLayers.length === 0 || entities.length === 0) return { layers: kindLayers, map };
      const validIds = new Set(kindLayers.map((l) => l.id));
      const primaryId = getPrimaryWorldLayerId(doc, kind, activeRealmId) ?? kindLayers[0].id;
      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        const ownerId = ent.layerId && validIds.has(ent.layerId) ? ent.layerId : primaryId;
        let arr = map.get(ownerId);
        if (!arr) {
          arr = [];
          map.set(ownerId, arr);
        }
        arr.push(ent);
      }
      return { layers: kindLayers, map };
    };

    const regionsPack = bucketEntitiesByKind("world_regions", world.regions);
    const riversPack = bucketEntitiesByKind("world_rivers", world.rivers);
    const trailsPack = bucketEntitiesByKind("world_trails", world.trails);
    const atmoAll = world.biomeStrokes.filter((s) => s.target === "atmosphere" && s.points.length > 0);
    const fogPack = bucketEntitiesByKind("world_fog", atmoAll);
    const labelsPack = bucketEntitiesByKind("world_labels", world.labels);

    // Smart Road Corridor Elevation:
    // Visible `world_trails` layers positioned in the default lower band (below Main Terrain symbols)
    // render their soft land-clipped parchment corridor glow beneath Rivers so river crossings stay vivid,
    // while honoring each trail layer's visible/opacity/blend/dmOnly. Trail layers dragged ABOVE Main
    // Terrain composite both corridor + ink directly at their elevated Z-order!
    const firstMainObjIdx = activeRealmLayers.findIndex(
      (l) => l.kind === "objects" && resolveWorldLayerBand(l) !== "underlay",
    );
    const lowerTrailCutoff = firstMainObjIdx >= 0 ? firstMainObjIdx : activeRealmLayers.length;
    const flushedCorridorLayerIds = new Set<string>();
    const flushLowerTrailCorridors = () => {
      if (world.trailsVisible === false) return;
      for (let ti = 0; ti < lowerTrailCutoff; ti++) {
        const lyr = activeRealmLayers[ti];
        if (lyr.kind !== "world_trails") continue;
        if (flushedCorridorLayerIds.has(lyr.id)) continue;
        flushedCorridorLayerIds.add(lyr.id);
        if (!lyr.visible || (lyr.dmOnly && !opts.dmView)) continue;
        const bucket = trailsPack.map.get(lyr.id);
        if (bucket && bucket.length > 0) {
          drawWorldTrailCorridors(
            targetCtx,
            world,
            plate,
            ppc,
            vp,
            print,
            bucket,
            lyr.opacity,
            lyr.blendMode || "normal",
            `${doc.id}:${activeRealmId}:${lyr.id}`,
          );
        }
      }
    };

    // Legacy fallbacks for synthetic/unmigrated World documents that have no layer rows of a given kind
    if (regionsPack.layers.length === 0 && world.regions.length > 0) {
      drawWorldRegions(targetCtx, world, plate, fullW, fullH, ppc, vp);
    }
    if (trailsPack.layers.length === 0 && world.trails.length > 0) {
      drawWorldTrailCorridors(targetCtx, world, plate, ppc, vp, print);
    }
    if (riversPack.layers.length === 0 && world.rivers.length > 0) {
      drawWorldRivers(targetCtx, doc, world, plate, fullW, fullH, ppc, vp);
    }

    let gridDrawn = false;
    const ensureOverlandGrid = () => {
      if (gridDrawn) return;
      gridDrawn = true;
      if (opts.showGrid !== false) {
        drawWorldOverlandGrid(targetCtx, world, fullW, fullH, ppc, vp, print);
      }
    };

    let artPrintDrawn = false;
    const ensureArtPrintInline = () => {
      if (applyArtPrintInline && !print.printOverOverlays && !artPrintDrawn) {
        drawMasterPaperIntegrationPass(targetCtx);
        artPrintDrawn = true;
      }
    };

    let legacyTrailsInkDrawn = trailsPack.layers.length > 0;
    let legacyFogDrawn = fogPack.layers.length > 0;

    // Highest visible non-label cartography/asset layer index so lowered `world_labels` layers
    // composite cleanly underneath higher symbols, overhead clouds, or atmosphere mist without
    // prematurely flushing the inline art-print paper integration pass.
    let lastNonLabelLayerIdx = -1;
    for (let j = 0; j < activeRealmLayers.length; j++) {
      const candidate = activeRealmLayers[j];
      if (!candidate.visible) continue;
      if (candidate.dmOnly && !opts.dmView) continue;
      if (
        candidate.kind === "world_labels" ||
        candidate.kind === "dm_notes" ||
        candidate.kind === "world_biomes"
      ) {
        continue;
      }
      lastNonLabelLayerIdx = j;
    }

    const compassOwnerId = resolveWorldOverlayLayerId(doc, world.overlays.compass, activeRealmId);
    const scaleBarOwnerId = resolveWorldOverlayLayerId(doc, world.overlays.scaleBar, activeRealmId);
    const legendOwnerId = resolveWorldOverlayLayerId(doc, world.overlays.legend, activeRealmId);

    // Unified Bottom-to-Top Layer Stack Walk: EVERY World cartography & asset layer composites in exact user order!
    for (let i = 0; i < activeRealmLayers.length; i++) {
      const layer = activeRealmLayers[i];
      if (!layer.visible) continue;
      if (layer.dmOnly && !opts.dmView) continue;

      if (layer.kind === "world_regions") {
        if (world.politicalOverlayVisible !== false) {
          const bucket = regionsPack.map.get(layer.id);
          if (bucket && bucket.length > 0) {
            drawWorldRegions(
              targetCtx,
              world,
              plate,
              fullW,
              fullH,
              ppc,
              vp,
              bucket,
              layer.opacity,
              layer.blendMode || "normal",
              `${doc.id}:${activeRealmId}:${layer.id}`,
            );
          }
        }
      } else if (layer.kind === "world_rivers") {
        flushLowerTrailCorridors();
        if (world.riversVisible !== false) {
          const bucket = riversPack.map.get(layer.id);
          if (bucket && bucket.length > 0) {
            drawWorldRivers(
              targetCtx,
              doc,
              world,
              plate,
              fullW,
              fullH,
              ppc,
              vp,
              bucket,
              layer.opacity,
              layer.blendMode || "normal",
              `${doc.id}:${activeRealmId}:${layer.id}`,
            );
          }
        }
      } else if (layer.kind === "world_trails") {
        if (world.trailsVisible !== false) {
          const bucket = trailsPack.map.get(layer.id);
          if (bucket && bucket.length > 0) {
            if (!flushedCorridorLayerIds.has(layer.id)) {
              flushedCorridorLayerIds.add(layer.id);
              drawWorldTrailCorridors(
                targetCtx,
                world,
                plate,
                ppc,
                vp,
                print,
                bucket,
                layer.opacity,
                layer.blendMode || "normal",
                `${doc.id}:${activeRealmId}:${layer.id}`,
              );
            }
            drawTrailsInkSlice(bucket, layer.opacity, layer.blendMode || "normal");
          }
        }
      } else if (layer.kind === "objects") {
        const isUnderlay = resolveWorldLayerBand(layer) === "underlay";
        if (!isUnderlay) {
          flushLowerTrailCorridors();
          if (!legacyTrailsInkDrawn && world.trailsVisible !== false) {
            drawTrailsInkSlice(world.trails, 1, "normal");
            legacyTrailsInkDrawn = true;
          }
          ensureOverlandGrid();
        }
        const list = activeSymbols.byLayerId.get(layer.id);
        if (list && list.length > 0) {
          drawSymbolList(targetCtx, list);
        }
      } else if (layer.kind === "world_fog") {
        flushLowerTrailCorridors();
        ensureOverlandGrid();
        if (world.atmosphereVisible !== false) {
          const bucket = fogPack.map.get(layer.id);
          if (bucket && bucket.length > 0) {
            drawWorldAtmosphericMist(
              targetCtx,
              world,
              plate,
              ppc,
              vp,
              bucket,
              layer.opacity,
              layer.blendMode || "normal",
              `${doc.id}:${activeRealmId}:${layer.id}`,
            );
          }
        }
      } else if (layer.kind === "world_labels") {
        if (i >= lowerTrailCutoff) {
          flushLowerTrailCorridors();
          ensureOverlandGrid();
        }
        if (i > lastNonLabelLayerIdx) {
          if (!legacyFogDrawn && atmoAll.length > 0) {
            drawWorldAtmosphericMist(
              targetCtx,
              world,
              plate,
              ppc,
              vp,
              atmoAll,
              1,
              "normal",
              `${doc.id}:${activeRealmId}:legacy-fog`,
            );
            legacyFogDrawn = true;
          }
          ensureArtPrintInline();
        }
        if (world.labelsVisible !== false) {
          const bucket = labelsPack.map.get(layer.id);
          if (bucket && bucket.length > 0) {
            drawLabelsSlice(bucket, layer.opacity, layer.blendMode || "normal");
          }
        }
        // Composite any Cartographic Ornaments (Compass Rose, Scale Bar, Travel Legend) owned by this `world_labels` layer
        // honoring the layer's exact visibility, DM-only shield, opacity, blend mode, and Z-order!
        const ownsCompass = compassOwnerId === layer.id && world.overlays.compass.visible;
        const ownsScaleBar = scaleBarOwnerId === layer.id && world.overlays.scaleBar.visible;
        const ownsLegend =
          legendOwnerId === layer.id &&
          Boolean(world.overlays.legend?.visible && world.overlays.legend.entries.length > 0);
        if (ownsCompass || ownsScaleBar || ownsLegend) {
          targetCtx.save();
          targetCtx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
          if (layer.blendMode && layer.blendMode !== "normal") {
            targetCtx.globalCompositeOperation = resolveWorldLayerCompositeOp(layer.blendMode);
          }
          if (ownsCompass) {
            drawCompassRoseOverlay(targetCtx, world, ppc, assetLookup, vp, interactive);
          }
          if (ownsScaleBar) {
            drawScaleBarOverlay(targetCtx, world, ppc, vp);
          }
          if (ownsLegend) {
            drawLegendOverlay(targetCtx, world, ppc, vp, interactive);
          }
          targetCtx.restore();
        }
      }
    }

    // Flush any remaining legacy passes for unmigrated/synthetic documents
    flushLowerTrailCorridors();
    if (!legacyTrailsInkDrawn && world.trailsVisible !== false && world.trails.length > 0) {
      drawTrailsInkSlice(world.trails, 1, "normal");
    }
    ensureOverlandGrid();
    if (!legacyFogDrawn && atmoAll.length > 0) {
      drawWorldAtmosphericMist(targetCtx, world, plate, ppc, vp, atmoAll, 1, "normal", `${doc.id}:${activeRealmId}:legacy-fog`);
    }
    ensureArtPrintInline();

    if (labelsPack.layers.length === 0) {
      if (world.labelsVisible !== false) {
        drawLabelsSlice(world.labels, 1, "normal");
      }
      // Fallback for synthetic/unmigrated docs that have no `world_labels` layer row
      drawCompassRoseOverlay(targetCtx, world, ppc, assetLookup, vp, interactive);
      drawScaleBarOverlay(targetCtx, world, ppc, vp);
      drawLegendOverlay(targetCtx, world, ppc, vp, interactive);
    }

    // 10. Sub-Map Link Pins (shown in DM/Editor mode, stripped in spoiler-free Player View)
    if (opts.dmView) {
      drawWorldSubMapPins(targetCtx, world, ppc, opts.selectedId, opts.excludeWorldPinId);
    }

    // 11. Ornamental Map Frame & Paper Vignette (frustum-culled!)
    drawOrnamentalMapFrame(targetCtx, world, fullW, fullH, ppc, vp, interactive);
  };

  // Interactive Paint/Sculpt Foreground Layer Cache:
  // When biomeStrokes or heightmap mutate during rapid painting/erasing, doc.layers, trails, labels,
  // overlays & theme stay identical by reference — so blitting the cached transparent foreground layer
  // takes ~0.4ms instead of redrawing 2,600+ symbols & 400 labels on every stroke!
  const fgDpr = vp ? Math.max(1, Math.min(2, vp.dpr ?? 1)) : 1;
  const fgWx0 = vp ? vp.minX * ppc : 0;
  const fgWy0 = vp ? vp.minY * ppc : 0;
  const fgWw = vp ? (vp.maxX - vp.minX) * ppc : fullW;
  const fgWh = vp ? (vp.maxY - vp.minY) * ppc : fullH;
  const fgW = Math.max(1, Math.round(fgWw * fgDpr));
  const fgH = Math.max(1, Math.round(fgWh * fgDpr));
  const canUseFgCache = Boolean(
    interactive &&
      vp &&
      typeof document !== "undefined" &&
      (print.printOverOverlays || print.master <= 0.005) &&
      fgW <= 2048 &&
      fgH <= 2048 &&
      fgWw > 1 &&
      fgWh > 1 &&
      !(opts.excludeObjectKeys && opts.excludeObjectKeys.size > 0) &&
      !opts.excludeWorldLabelId &&
      !opts.excludeWorldPinId,
  );

  if (canUseFgCache && vp) {
    const fgThemeSig = getWorldForegroundThemeSig(world.theme);
    const atmoSig = getWorldAtmosphereMistSig(world);
    const fgRealmDocId = `${doc.id}:${activeRealmId}`;
    const regionsVis = world.politicalOverlayVisible !== false;
    const riversVis = world.riversVisible !== false;
    const labelsVis = world.labelsVisible !== false;
    const trailsVis = world.trailsVisible !== false;
    const atmoVis = world.atmosphereVisible !== false;
    const fg = cachedWorldForeground;
    const fgHit = Boolean(
      fg &&
        fg.docId === fgRealmDocId &&
        fg.layersRef === doc.layers &&
        fg.regionsRef === world.regions &&
        fg.riversRef === world.rivers &&
        fg.trailsRef === world.trails &&
        fg.labelsRef === world.labels &&
        fg.overlaysRef === world.overlays &&
        fg.pinsRef === world.subMapPins &&
        fg.fgThemeSig === fgThemeSig &&
        fg.atmoSig === atmoSig &&
        fg.dmView === Boolean(opts.dmView) &&
        fg.showGrid === (opts.showGrid !== false) &&
        fg.regionsVisible === regionsVis &&
        fg.riversVisible === riversVis &&
        fg.labelsVisible === labelsVis &&
        fg.trailsVisible === trailsVis &&
        fg.atmoVisible === atmoVis &&
        fg.selectedId === (opts.selectedId ?? null) &&
        fg.dmPinDisplayStyle === (opts.dmPinDisplayStyle ?? "pill") &&
        Math.abs(fg.ppc - ppc) < 0.005 &&
        Math.abs(fg.dpr - fgDpr) < 0.01 &&
        Math.abs(fg.minX - vp.minX) < 0.002 &&
        Math.abs(fg.minY - vp.minY) < 0.002 &&
        Math.abs(fg.maxX - vp.maxX) < 0.002 &&
        Math.abs(fg.maxY - vp.maxY) < 0.002 &&
        fg.width === fgW &&
        fg.height === fgH,
    );

    let fgCanvas: HTMLCanvasElement;
    if (fgHit && fg) {
      fgCanvas = fg.canvas;
    } else {
      fgCanvas = ensurePlateCanvas(fg?.canvas, fgW, fgH);
      const fgCtx = fgCanvas.getContext("2d");
      if (fgCtx) {
        fgCtx.setTransform(fgDpr, 0, 0, fgDpr, 0, 0);
        fgCtx.clearRect(0, 0, fgWw, fgWh);
        fgCtx.save();
        fgCtx.translate(-fgWx0, -fgWy0);
        drawForegroundSteps(fgCtx, false);
        fgCtx.restore();
        cachedWorldForeground = {
          canvas: fgCanvas,
          docId: fgRealmDocId,
          layersRef: doc.layers,
          regionsRef: world.regions,
          riversRef: world.rivers,
          trailsRef: world.trails,
          labelsRef: world.labels,
          overlaysRef: world.overlays,
          pinsRef: world.subMapPins,
          fgThemeSig,
          atmoSig,
          dmView: Boolean(opts.dmView),
          showGrid: opts.showGrid !== false,
          regionsVisible: regionsVis,
          riversVisible: riversVis,
          labelsVisible: labelsVis,
          trailsVisible: trailsVis,
          atmoVisible: atmoVis,
          selectedId: opts.selectedId ?? null,
          dmPinDisplayStyle: opts.dmPinDisplayStyle ?? "pill",
          minX: vp.minX,
          minY: vp.minY,
          maxX: vp.maxX,
          maxY: vp.maxY,
          ppc,
          dpr: fgDpr,
          width: fgW,
          height: fgH,
        };
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(fgCanvas, fgWx0, fgWy0, fgWw, fgWh);
    ctx.restore();
    if (print.printOverOverlays) {
      drawMasterPaperIntegrationPass(ctx);
    }
  } else {
    drawForegroundSteps(ctx, true);
    // 11b. Full-Sheet Master Physical Print Pass (unifies Labels, Compass, Scale Bar, Legend & Frame into the same vellum sheet!)
    if (print.printOverOverlays) {
      drawMasterPaperIntegrationPass(ctx);
    }
  }

  // Optional Above-Land Reference Trace Image (legacy fallback only; doc.referenceOverlay renders live in MapCanvas)
  if (
    opts.dmView &&
    !doc.referenceOverlay &&
    world.overlays.traceOverlay?.visible &&
    world.overlays.traceOverlay.aboveLand
  ) {
    drawTraceOverlay(ctx, world, fullW, fullH, ppc);
  }

  // 11c. Optional Cross-Realm Ghost Blueprint Overlay (Shift+G) — renders customizable translucent coastlines, trails, rivers, borders & labels
  if (opts.showOnionSkin && doc.levels.length > 1) {
    const refLevel = getOnionSkinReferenceLevel(doc, opts.ghostOptions?.targetLevelId);
    const refWorld = refLevel ? getWorldDataForLevel(doc, refLevel.id) : undefined;
    if (refLevel && refWorld) {
      drawWorldRealmGhostBlueprint(
        ctx,
        refLevel,
        refWorld,
        fullW,
        fullH,
        ppc,
        vp,
        Boolean(opts.dmView),
        opts.ghostOptions,
      );
    }
  }

  // 12. DM Secret Notes (skipped in live canvas when MapCanvas renders them in crisp screen-space HUD)
  if (opts.dmView && !opts.skipDmNotes && dmNotes.length > 0) {
    drawWorldDmPins(ctx, doc, dmNotes, ppc, opts);
  }
}
