/**
 * Shared Raster-to-Vector World Atlas Engine (`worldVectorizeEngine.ts`)
 *
 * Powers four unified workflows from one pure TypeScript typed-array core:
 *   1. Wonderdraft Auto-Vectorization (`mask.R` -> pure lake-only `freshwaterB64` + tapered `WorldRiver[]`)
 *   2. Whole-Map Raw Image Import (`.jpg` / `.png` / `.webp` -> CIELAB multi-seed Coastlines + Lakes + Rivers)
 *   3. On-Canvas Magic Coastline & Lake Helper (`world_land`: 1-Click Island/Bay/Lake Fill + 2-Click Livewire Edge Snap)
 *   4. On-Canvas Magic Trace River Wand (`world_river`: 2-Click Occlusion-Jumping Geodesic A* + 1-Click Auto-Follow)
 *
 * Zero DOM dependencies inside core solvers so Vitest can benchmark headless against real JPEG pixels.
 */

import { decodeMaskB64, encodeMaskB64 } from "@/engine/worldEngine";
import { getWorldThemeById } from "@/engine/worldThemes";
import type {
  DcMapDocument,
  MapLayer,
  Point2D,
  ReferenceImageOverlay,
  WorldMapData,
  WorldRiver,
} from "@/types/map";

// ---------------------------------------------------------------------------
// Public Types
// ---------------------------------------------------------------------------

export type VectorizeSeedKind = "ocean" | "land" | "freshwater" | "exclude";

export interface VectorizeSeed {
  id: string;
  kind: VectorizeSeedKind;
  /** Normalized image coordinates in [0..1] */
  xNorm: number;
  yNorm: number;
  r: number;
  g: number;
  b: number;
}

export interface CellBounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface VectorizeFreshwaterOptions {
  width: number;
  height: number;
  gridW: number;
  gridH: number;
  cellBounds: CellBounds;
  /** Pixel radius inside working buffer that qualifies as a lake core (0 = auto) */
  lakeCoreRadiusPx?: number;
  /** Minimum river span in world cells to retain (default 0.42) */
  minRiverSpanCells?: number;
  /** Minimum river pixel count to retain (default 28) */
  minRiverPixels?: number;
  /** Minimum tributary branch length in cells when splitting Y-junctions (default 0.55) */
  minBranchCells?: number;
  /** RDP simplification epsilon in world cells (default 0.045) */
  rdpEpsilonCells?: number;
  riverColorHex?: string;
  bankColorHex?: string;
  baseSeed?: number;
}

export interface VectorizeFreshwaterResult {
  lakeFreshwater: Uint8Array;
  freshwaterB64: string | undefined;
  lakeCount: number;
  rivers: WorldRiver[];
  /** Working-res binary lake mask (0/1) for visualization overlays */
  lakeBinaryWork: Uint8Array;
  /** Working-res binary river mask (0/1) for visualization overlays */
  riverBinaryWork: Uint8Array;
}

export interface AtlasExtractOptions {
  gridW?: number;
  gridH?: number;
  canvasWCells?: number;
  canvasHCells?: number;
  cellBounds?: CellBounds;
  /** Max working width for fast computation (preview: ~720, final: ~1600) */
  maxWorkWidth?: number;
  /** CIELAB Delta-E threshold for ocean membership (default 21) */
  oceanTolerance?: number;
  /** CIELAB Delta-E threshold for inland freshwater membership (default 17) */
  freshwaterTolerance?: number;
  /** Coastline morphological/blur smoothing radius in working pixels (0..3, default 1) */
  coastlineSmoothing?: number;
  /** Minimum offshore island area in working pixels to retain (default 28) */
  minIslandAreaPx?: number;
  /** Morphological closing radius (0..4 px) to bridge small road/text gaps across rivers */
  bridgeGapPx?: number;
  /** Override BFS lake-core radius in working pixels (0 = auto) */
  lakeCoreRadiusPx?: number;
  /** Optional user manual mask overrides at working resolution:
   * 0 = auto, 1 = force land, 2 = force ocean, 3 = force freshwater, 4 = erase freshwater */
  manualOverrideMask?: Uint8Array;
  manualOverrideW?: number;
  manualOverrideH?: number;
  /** Skip full Zhang-Suen river vectorization during fast slider drag preview */
  previewOnly?: boolean;
}

export interface AtlasPaletteSample {
  oceanHex: string;
  oceanDeepHex: string;
  landHex: string;
  freshwaterHex: string;
  bankInkHex: string;
}

export interface AtlasExtractResult {
  workW: number;
  workH: number;
  gridW: number;
  gridH: number;
  canvasWCells: number;
  canvasHCells: number;
  heightmap: Uint8Array;
  heightmapB64: string;
  freshwater: Uint8Array;
  freshwaterB64: string | undefined;
  rivers: WorldRiver[];
  islandCount: number;
  lakeCount: number;
  /** Working-res classification preview masks (0/1) */
  landBinaryWork: Uint8Array;
  coastlineContourWork: Uint8Array;
  lakeBinaryWork: Uint8Array;
  riverBinaryWork: Uint8Array;
  palette: AtlasPaletteSample;
  elapsedMs: number;
}

export interface MagicRegionFillOptions {
  /** "enclosure" isolates an entire illustrated island (trees/mountains/text included) by flooding the surrounding ocean moat;
   * "color_flood" matches uniform interior color (ideal for lakes & ocean bays). Default: "auto". */
  mode?: "auto" | "enclosure" | "color_flood";
  /** CIELAB tolerance around clicked or surrounding ocean swatch (default 20) */
  toleranceDeltaE?: number;
  /** Gradient edge-wall strength (higher = easier to cross weak edges; default 22) */
  edgeWallThreshold?: number;
  /** Max flood radius in source pixels (0 = auto 45% of max dim) */
  maxRadiusPx?: number;
  /** Fill interior holes caused by stamps/labels inside an island (default true) */
  fillInteriorHoles?: boolean;
  /** RDP simplification epsilon in source pixels for boundary polygon (default 1.5) */
  simplifyPx?: number;
}

export interface MagicRegionFillResult {
  /** Boundary contour in source image pixels */
  polygonPx: Point2D[];
  /** Tight bounding box in source image pixels */
  bboxPx: { x0: number; y0: number; x1: number; y1: number };
  /** Binary mask (0/1) inside bboxPx */
  mask: Uint8Array;
  maskW: number;
  maskH: number;
  pixelCount: number;
  sampledHex: string;
}

export interface LivewireCoastlineOptions {
  /** Edge attraction weight (default 4.5) */
  edgeWeight?: number;
  /** Subtle dark coastal ink preference (default 0.65) */
  inkWeight?: number;
  /** Max ROI working side before temporary downsampling (default 420 for <=45ms hover) */
  maxRoiSide?: number;
  /** RDP simplification epsilon in source pixels (default 1.6) */
  simplifyPx?: number;
}

export interface MagicRiverTraceOptions {
  mode: "guided" | "auto_single";
  /** CIELAB river tolerance (default 18) */
  toleranceDeltaE?: number;
  /** Max ROI working side for guided A* (default 520) */
  maxRoiSide?: number;
  /** Optional intermediate guide waypoints in source image pixels */
  waypointsPx?: Point2D[];
  /** RDP simplification epsilon in world cells (default 0.045) */
  rdpEpsilonCells?: number;
}

export interface MagicRiverTraceResult {
  pointsPx: Point2D[];
  startWidthPx: number;
  endWidthPx: number;
  sampledWaterHex: string;
  sampledBankHex: string;
  elapsedMs: number;
}

export type WorldMaskPatchAction = "raise_land" | "carve_ocean" | "stamp_lake" | "erase_lake";

// ---------------------------------------------------------------------------
// Perceptual sRGB <-> CIELAB Math (Precomputed Gamma LUT for V8 Speed)
// ---------------------------------------------------------------------------

const SRGB_TO_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

const LAB_EPS = 216 / 24389;
const LAB_KAPPA = 24389 / 27;

function labF(t: number): number {
  return t > LAB_EPS ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116;
}

export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const rl = SRGB_TO_LIN[r & 255];
  const gl = SRGB_TO_LIN[g & 255];
  const bl = SRGB_TO_LIN[b & 255];
  // D65 reference white: Xn=0.95047, Yn=1.00000, Zn=1.08883
  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = 0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl;
  const z = (0.0193339 * rl + 0.119192 * gl + 0.9503041 * bl) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Weighted CIELAB distance squared.
 * Slightly de-weights lightness (lWeight = 0.65) so antique parchment shading, vignette darkening,
 * and JPEG brightness noise do not break chromatic water/land separation.
 */
function weightedLabDistSq(
  l1: number,
  a1: number,
  b1: number,
  l2: number,
  a2: number,
  b2: number,
  lWeight = 0.65,
): number {
  const dl = (l1 - l2) * lWeight;
  const da = a1 - a2;
  const db = b1 - b2;
  return dl * dl + da * da + db * db;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toH = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${toH(r)}${toH(g)}${toH(b)}`.toUpperCase();
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// ---------------------------------------------------------------------------
// Reference Overlay <-> World Cell Coordinate Transforms
// ---------------------------------------------------------------------------

export function worldCellToReferencePixel(
  pt: Point2D,
  overlay: Pick<
    ReferenceImageOverlay,
    "centerXCells" | "centerYCells" | "widthCells" | "heightCells" | "rotationDeg"
  >,
  imgW: number,
  imgH: number,
): Point2D {
  const dx = pt.x - overlay.centerXCells;
  const dy = pt.y - overlay.centerYCells;
  const rad = -((overlay.rotationDeg || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const u = lx / Math.max(1e-6, overlay.widthCells) + 0.5;
  const v = ly / Math.max(1e-6, overlay.heightCells) + 0.5;
  return { x: u * imgW, y: v * imgH };
}

export function referencePixelToWorldCell(
  px: Point2D,
  overlay: Pick<
    ReferenceImageOverlay,
    "centerXCells" | "centerYCells" | "widthCells" | "heightCells" | "rotationDeg"
  >,
  imgW: number,
  imgH: number,
): Point2D {
  const u = px.x / Math.max(1, imgW) - 0.5;
  const v = px.y / Math.max(1, imgH) - 0.5;
  const lx = u * overlay.widthCells;
  const ly = v * overlay.heightCells;
  const rad = ((overlay.rotationDeg || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: overlay.centerXCells + lx * cos - ly * sin,
    y: overlay.centerYCells + lx * sin + ly * cos,
  };
}

// ---------------------------------------------------------------------------
// Geometry Helpers: 3-pt Anti-Staircase Smooth & Iterative RDP Simplifier
// ---------------------------------------------------------------------------

function perpDistSq(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) {
    const ex = p.x - a.x;
    const ey = p.y - a.y;
    return ex * ex + ey * ey;
  }
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  const ex = p.x - (a.x + t * dx);
  const ey = p.y - (a.y + t * dy);
  return ex * ex + ey * ey;
}

export function simplifyPolylineRdp(pts: Point2D[], epsilon: number): Point2D[] {
  if (pts.length <= 2) return pts.slice();
  const epsSq = epsilon * epsilon;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    let maxDistSq = -1;
    let maxIdx = -1;
    for (let i = first + 1; i < last; i++) {
      const d = perpDistSq(pts[i], pts[first], pts[last]);
      if (d > maxDistSq) {
        maxDistSq = d;
        maxIdx = i;
      }
    }
    if (maxDistSq > epsSq && maxIdx > first && maxIdx < last) {
      keep[maxIdx] = 1;
      stack.push([first, maxIdx], [maxIdx, last]);
    }
  }

  const out: Point2D[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

export function smoothPolyline3Pt(pts: Point2D[], passes = 1, closed = false): Point2D[] {
  if (pts.length < 4) return pts.slice();
  let cur = pts.slice();
  for (let p = 0; p < passes; p++) {
    const next: Point2D[] = new Array(cur.length);
    if (closed) {
      const n = cur.length;
      for (let i = 0; i < n; i++) {
        const a = cur[(i - 1 + n) % n];
        const b = cur[i];
        const c = cur[(i + 1) % n];
        next[i] = {
          x: (a.x + 2 * b.x + c.x) * 0.25,
          y: (a.y + 2 * b.y + c.y) * 0.25,
        };
      }
    } else {
      next[0] = cur[0];
      next[cur.length - 1] = cur[cur.length - 1];
      for (let i = 1; i < cur.length - 1; i++) {
        next[i] = {
          x: (cur[i - 1].x + 2 * cur[i].x + cur[i + 1].x) * 0.25,
          y: (cur[i - 1].y + 2 * cur[i].y + cur[i + 1].y) * 0.25,
        };
      }
    }
    cur = next;
  }
  return cur;
}

function extendEndpoint(pts: Point2D[], dist: number, atStart: boolean): Point2D[] {
  if (pts.length < 2 || dist <= 0) return pts;
  const out = pts.slice();
  if (atStart) {
    const dx = out[0].x - out[1].x;
    const dy = out[0].y - out[1].y;
    const L = Math.hypot(dx, dy) || 1;
    out.unshift({ x: out[0].x + (dx / L) * dist, y: out[0].y + (dy / L) * dist });
  } else {
    const n = out.length;
    const dx = out[n - 1].x - out[n - 2].x;
    const dy = out[n - 1].y - out[n - 2].y;
    const L = Math.hypot(dx, dy) || 1;
    out.push({ x: out[n - 1].x + (dx / L) * dist, y: out[n - 1].y + (dy / L) * dist });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Fast Binary Min-Heap for A* / Dijkstra Solvers
// ---------------------------------------------------------------------------

class MinHeap {
  private keys: Float32Array;
  private vals: Int32Array;
  private size = 0;

  constructor(initialCap = 4096) {
    this.keys = new Float32Array(initialCap);
    this.vals = new Int32Array(initialCap);
  }

  get length(): number {
    return this.size;
  }

  push(key: number, val: number): void {
    if (this.size >= this.keys.length) {
      const nextCap = this.keys.length * 2;
      const nk = new Float32Array(nextCap);
      const nv = new Int32Array(nextCap);
      nk.set(this.keys);
      nv.set(this.vals);
      this.keys = nk;
      this.vals = nv;
    }
    let i = this.size++;
    this.keys[i] = key;
    this.vals[i] = val;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p] <= this.keys[i]) break;
      const tk = this.keys[p];
      const tv = this.vals[p];
      this.keys[p] = this.keys[i];
      this.vals[p] = this.vals[i];
      this.keys[i] = tk;
      this.vals[i] = tv;
      i = p;
    }
  }

  pop(): number {
    const top = this.vals[0];
    this.size--;
    if (this.size > 0) {
      this.keys[0] = this.keys[this.size];
      this.vals[0] = this.vals[this.size];
      let i = 0;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < this.size && this.keys[l] < this.keys[smallest]) smallest = l;
        if (r < this.size && this.keys[r] < this.keys[smallest]) smallest = r;
        if (smallest === i) break;
        const tk = this.keys[i];
        const tv = this.vals[i];
        this.keys[i] = this.keys[smallest];
        this.vals[i] = this.vals[smallest];
        this.keys[smallest] = tk;
        this.vals[smallest] = tv;
        i = smallest;
      }
    }
    return top;
  }
}

// ---------------------------------------------------------------------------
// Raster Resampling & Patch Sampling Helpers
// ---------------------------------------------------------------------------

function downsampleRgbaBox(
  rgba: Uint8Array | Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): Uint8Array {
  if (srcW === dstW && srcH === dstH) {
    return rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  }
  const out = new Uint8Array(dstW * dstH * 4);
  const rx = srcW / dstW;
  const ry = srcH / dstH;
  for (let y = 0; y < dstH; y++) {
    const sy0 = Math.floor(y * ry);
    const sy1 = Math.min(srcH, Math.max(sy0 + 1, Math.ceil((y + 1) * ry)));
    const stepY = Math.max(1, Math.floor((sy1 - sy0) / 3));
    const dRow = y * dstW;
    for (let x = 0; x < dstW; x++) {
      const sx0 = Math.floor(x * rx);
      const sx1 = Math.min(srcW, Math.max(sx0 + 1, Math.ceil((x + 1) * rx)));
      const stepX = Math.max(1, Math.floor((sx1 - sx0) / 3));
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      let n = 0;
      for (let sy = sy0; sy < sy1; sy += stepY) {
        const sRow = sy * srcW;
        for (let sx = sx0; sx < sx1; sx += stepX) {
          const sp = (sRow + sx) * 4;
          sr += rgba[sp];
          sg += rgba[sp + 1];
          sb += rgba[sp + 2];
          sa += rgba[sp + 3];
          n++;
        }
      }
      const dp = (dRow + x) * 4;
      const inv = n > 0 ? 1 / n : 1;
      out[dp] = Math.round(sr * inv);
      out[dp + 1] = Math.round(sg * inv);
      out[dp + 2] = Math.round(sb * inv);
      out[dp + 3] = Math.round(sa * inv);
    }
  }
  return out;
}

export function sampleMedianRgbPatch(
  rgba: Uint8Array | Uint8ClampedArray,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius = 2,
): { r: number; g: number; b: number } {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const x0 = clamp(Math.round(cx) - radius, 0, w - 1);
  const x1 = clamp(Math.round(cx) + radius, 0, w - 1);
  const y0 = clamp(Math.round(cy) - radius, 0, h - 1);
  const y1 = clamp(Math.round(cy) + radius, 0, h - 1);
  for (let y = y0; y <= y1; y++) {
    const row = y * w;
    for (let x = x0; x <= x1; x++) {
      const p = (row + x) * 4;
      rs.push(rgba[p]);
      gs.push(rgba[p + 1]);
      bs.push(rgba[p + 2]);
    }
  }
  if (rs.length === 0) return { r: 80, g: 100, b: 100 };
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = rs.length >> 1;
  return { r: rs[mid], g: gs[mid], b: bs[mid] };
}

/**
 * Automatically detects sensible starter Ocean & Land seeds when a user drops a raw image,
 * so the Image Atlas Wizard renders an accurate glowing coastline before the user even clicks!
 */
export function autoDetectInitialSeeds(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): VectorizeSeed[] {
  const seeds: VectorizeSeed[] = [];
  // Probe inset border rings (avoids 1-3% ornamental frame borders while catching surrounding oceans!)
  const borderProbes: Array<[number, number]> = [
    [0.06, 0.08],
    [0.94, 0.08],
    [0.06, 0.92],
    [0.94, 0.92],
    [0.5, 0.05],
    [0.05, 0.5],
    [0.95, 0.5],
    [0.5, 0.95],
  ];

  const borderSamples = borderProbes.map(([xn, yn]) => {
    const rgb = sampleMedianRgbPatch(rgba, width, height, xn * width, yn * height, 4);
    const lab = rgbToLab(rgb.r, rgb.g, rgb.b);
    return { xn, yn, ...rgb, lab };
  });

  // Find the most self-consistent border cluster (median pair similarity) as Ocean
  let bestClusterIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < borderSamples.length; i++) {
    const si = borderSamples[i];
    let closeCount = 0;
    for (let j = 0; j < borderSamples.length; j++) {
      const sj = borderSamples[j];
      const d = Math.sqrt(
        weightedLabDistSq(si.lab[0], si.lab[1], si.lab[2], sj.lab[0], sj.lab[1], sj.lab[2]),
      );
      if (d <= 16) closeCount++;
    }
    // Slightly prefer cooler or darker border pixels over bright white page margins
    const coolBonus = (si.b - si.r) * 0.015 + (si.lab[0] < 85 ? 0.5 : 0);
    if (closeCount + coolBonus > bestScore) {
      bestScore = closeCount + coolBonus;
      bestClusterIdx = i;
    }
  }

  const oceanRef = borderSamples[bestClusterIdx];
  const pickedOcean = borderSamples
    .filter((s) => {
      const d = Math.sqrt(
        weightedLabDistSq(
          s.lab[0],
          s.lab[1],
          s.lab[2],
          oceanRef.lab[0],
          oceanRef.lab[1],
          oceanRef.lab[2],
        ),
      );
      return d <= 20;
    })
    .slice(0, 3);

  pickedOcean.forEach((s, idx) => {
    seeds.push({
      id: `auto-ocean-${idx}`,
      kind: "ocean",
      xNorm: s.xn,
      yNorm: s.yn,
      r: s.r,
      g: s.g,
      b: s.b,
    });
  });

  // Probe interior grid for confident Land swatches:
  //   1) Primary bright warm parchment land (furthest in CIELAB from Ocean)
  //   2) Optional secondary green/olive forest land biome (distinct from both Ocean and parchment)
  const interiorProbes: Array<[number, number]> = [
    [0.28, 0.3],
    [0.35, 0.35],
    [0.5, 0.42],
    [0.65, 0.38],
    [0.42, 0.58],
    [0.58, 0.58],
    [0.5, 0.5],
    [0.24, 0.48],
    [0.62, 0.48],
  ];
  let bestLand: { xn: number; yn: number; r: number; g: number; b: number; lab: [number, number, number]; dist: number } | null =
    null;
  const interiorSamples: Array<{ xn: number; yn: number; r: number; g: number; b: number; lab: [number, number, number]; dist: number }> = [];
  for (const [xn, yn] of interiorProbes) {
    const rgb = sampleMedianRgbPatch(rgba, width, height, xn * width, yn * height, 5);
    const lab = rgbToLab(rgb.r, rgb.g, rgb.b);
    const d = Math.sqrt(
      weightedLabDistSq(
        lab[0],
        lab[1],
        lab[2],
        oceanRef.lab[0],
        oceanRef.lab[1],
        oceanRef.lab[2],
      ),
    );
    const entry = { xn, yn, ...rgb, lab, dist: d };
    interiorSamples.push(entry);
    if (d > 14 && (!bestLand || d > bestLand.dist)) {
      bestLand = entry;
    }
  }
  if (bestLand) {
    seeds.push({
      id: "auto-land-0",
      kind: "land",
      xNorm: bestLand.xn,
      yNorm: bestLand.yn,
      r: bestLand.r,
      g: bestLand.g,
      b: bestLand.b,
    });
    // Also protect a distinct warm/green interior biome (e.g. forests/plains) if clearly warmer/greener than ocean
    const secondLand = interiorSamples
      .filter((s) => {
        if (s === bestLand) return false;
        const dFromOcean = s.dist;
        const dFromBest = Math.sqrt(
          weightedLabDistSq(s.lab[0], s.lab[1], s.lab[2], bestLand!.lab[0], bestLand!.lab[1], bestLand!.lab[2]),
        );
        return dFromOcean >= 12 && dFromBest >= 10 && s.lab[2] > oceanRef.lab[2] + 6;
      })
      .sort((a, b) => b.lab[2] - a.lab[2])[0];
    if (secondLand) {
      seeds.push({
        id: "auto-land-1",
        kind: "land",
        xNorm: secondLand.xn,
        yNorm: secondLand.yn,
        r: secondLand.r,
        g: secondLand.g,
        b: secondLand.b,
      });
    }
  }

  return seeds;
}

// ---------------------------------------------------------------------------
// Morphological Utilities (Separable & Fast on Uint8Array Binary Masks)
// ---------------------------------------------------------------------------

function morphDilate(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array<ArrayBuffer> {
  if (radius <= 0) return new Uint8Array(mask);
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let count = 0;
    for (let x = 0; x < Math.min(w, radius); x++) count += mask[row + x];
    for (let x = 0; x < w; x++) {
      if (x + radius < w) count += mask[row + x + radius];
      if (x - radius - 1 >= 0) count -= mask[row + x - radius - 1];
      tmp[row + x] = count > 0 ? 1 : 0;
    }
  }
  // Vertical pass
  for (let x = 0; x < w; x++) {
    let count = 0;
    for (let y = 0; y < Math.min(h, radius); y++) count += tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      if (y + radius < h) count += tmp[(y + radius) * w + x];
      if (y - radius - 1 >= 0) count -= tmp[(y - radius - 1) * w + x];
      out[y * w + x] = count > 0 ? 1 : 0;
    }
  }
  return out;
}

function morphErode(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array<ArrayBuffer> {
  if (radius <= 0) return new Uint8Array(mask);
  const inv = new Uint8Array(w * h);
  for (let i = 0; i < inv.length; i++) inv[i] = mask[i] ? 0 : 1;
  const dil = morphDilate(inv, w, h, radius);
  for (let i = 0; i < dil.length; i++) dil[i] = dil[i] ? 0 : 1;
  return dil;
}

function morphClose(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array<ArrayBuffer> {
  if (radius <= 0) return new Uint8Array(mask);
  return morphErode(morphDilate(mask, w, h, radius), w, h, radius);
}

function boxBlurU8(src: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  if (radius <= 0) return src.slice();
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  const win = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let dx = -radius; dx <= radius; dx++) {
      sum += src[row + clamp(dx, 0, w - 1)];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = Math.round(sum / win);
      sum += src[row + clamp(x + radius + 1, 0, w - 1)] - src[row + clamp(x - radius, 0, w - 1)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      sum += tmp[clamp(dy, 0, h - 1) * w + x];
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = Math.round(sum / win);
      sum +=
        tmp[clamp(y + radius + 1, 0, h - 1) * w + x] - tmp[clamp(y - radius, 0, h - 1) * w + x];
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Stages 2-5: Shared Distance-Transform Lake/River Separator & Zhang-Suen Vectorizer
// ---------------------------------------------------------------------------

/**
 * Zhang-Suen 2-subiteration morphological thinning on a single connected component's tight bbox.
 * Returns exact 1-pixel medial-axis skeleton coordinates in working buffer space.
 */
function zhangSuenThinComponent(compX: Int32Array, compY: Int32Array, count: number): Array<[number, number]> {
  if (count === 0) return [];
  let minX = compX[0];
  let maxX = compX[0];
  let minY = compY[0];
  let maxY = compY[0];
  for (let i = 1; i < count; i++) {
    const x = compX[i];
    const y = compY[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const x0 = minX - 2;
  const y0 = minY - 2;
  const cw = maxX - x0 + 3;
  const ch = maxY - y0 + 3;
  const grid = new Uint8Array(cw * ch);
  for (let i = 0; i < count; i++) {
    grid[(compY[i] - y0) * cw + (compX[i] - x0)] = 1;
  }

  const delBuf = new Int32Array(count + 8);
  let changed = true;
  let guard = 0;
  while (changed && guard < 120) {
    changed = false;
    guard++;
    for (let step = 0; step < 2; step++) {
      let delLen = 0;
      for (let y = 1; y < ch - 1; y++) {
        const rm1 = (y - 1) * cw;
        const r0 = y * cw;
        const rp1 = (y + 1) * cw;
        for (let x = 1; x < cw - 1; x++) {
          if (grid[r0 + x] === 0) continue;
          const p2 = grid[rm1 + x];
          const p3 = grid[rm1 + x + 1];
          const p4 = grid[r0 + x + 1];
          const p5 = grid[rp1 + x + 1];
          const p6 = grid[rp1 + x];
          const p7 = grid[rp1 + x - 1];
          const p8 = grid[r0 + x - 1];
          const p9 = grid[rm1 + x - 1];
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (B < 2 || B > 6) continue;
          const A =
            (p2 === 0 && p3 === 1 ? 1 : 0) +
            (p3 === 0 && p4 === 1 ? 1 : 0) +
            (p4 === 0 && p5 === 1 ? 1 : 0) +
            (p5 === 0 && p6 === 1 ? 1 : 0) +
            (p6 === 0 && p7 === 1 ? 1 : 0) +
            (p7 === 0 && p8 === 1 ? 1 : 0) +
            (p8 === 0 && p9 === 1 ? 1 : 0) +
            (p9 === 0 && p2 === 1 ? 1 : 0);
          if (A !== 1) continue;
          if (step === 0) {
            if (p2 * p4 * p6 === 0 && p4 * p6 * p8 === 0) {
              delBuf[delLen++] = r0 + x;
            }
          } else {
            if (p2 * p4 * p8 === 0 && p2 * p6 * p8 === 0) {
              delBuf[delLen++] = r0 + x;
            }
          }
        }
      }
      if (delLen > 0) {
        changed = true;
        for (let k = 0; k < delLen; k++) {
          grid[delBuf[k]] = 0;
        }
      }
    }
  }

  const pts: Array<[number, number]> = [];
  for (let y = 1; y < ch - 1; y++) {
    const r0 = y * cw;
    for (let x = 1; x < cw - 1; x++) {
      if (grid[r0 + x]) pts.push([x + x0, y + y0]);
    }
  }
  return pts;
}

/**
 * Extracts main trunk + distinct tributary branches from an 8-connected 1px skeleton.
 * Uses 2-BFS tree diameter to pull the longest primary river trunk, then peels off significant
 * remaining tributary branches (>= minBranchPx) cleanly anchored to their junction pixel!
 */
function decomposeSkeletonBranches(
  skelPts: Array<[number, number]>,
  minBranchPx: number,
): Array<Array<[number, number]>> {
  const n = skelPts.length;
  if (n < 3) return [];

  // Map (x,y) -> index
  const coordMap = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    coordMap.set(skelPts[i][1] * 65536 + skelPts[i][0], i);
  }
  const adj: number[][] = new Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y] = skelPts[i];
    const ns: number[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const hit = coordMap.get((y + dy) * 65536 + (x + dx));
        if (hit !== undefined) ns.push(hit);
      }
    }
    adj[i] = ns;
  }

  const used = new Uint8Array(n);
  const branches: Array<Array<[number, number]>> = [];
  const q = new Int32Array(n);
  const prev = new Int32Array(n);
  const seen = new Uint8Array(n);

  const bfsLongestOnUnused = (seed: number): number[] => {
    // BFS 1: find farthest node from seed
    seen.fill(0);
    let head = 0;
    let tail = 0;
    q[tail++] = seed;
    seen[seed] = 1;
    let far1 = seed;
    while (head < tail) {
      const u = q[head++];
      far1 = u;
      for (const v of adj[u]) {
        if (!used[v] && !seen[v]) {
          seen[v] = 1;
          q[tail++] = v;
        }
      }
    }
    // BFS 2: find diameter path from far1
    seen.fill(0);
    prev.fill(-1);
    head = 0;
    tail = 0;
    q[tail++] = far1;
    seen[far1] = 1;
    let far2 = far1;
    while (head < tail) {
      const u = q[head++];
      far2 = u;
      for (const v of adj[u]) {
        if (!used[v] && !seen[v]) {
          seen[v] = 1;
          prev[v] = u;
          q[tail++] = v;
        }
      }
    }
    const path: number[] = [];
    let cur = far2;
    while (cur !== -1) {
      path.push(cur);
      cur = prev[cur];
    }
    path.reverse();
    return path;
  };

  for (let pass = 0; pass < 16; pass++) {
    // Pick largest remaining unused connected component
    const visited = new Uint8Array(n);
    let bestSeed = -1;
    let bestSize = 0;
    for (let i = 0; i < n; i++) {
      if (used[i] || visited[i]) continue;
      let head = 0;
      let tail = 0;
      q[tail++] = i;
      visited[i] = 1;
      while (head < tail) {
        const u = q[head++];
        for (const v of adj[u]) {
          if (!used[v] && !visited[v]) {
            visited[v] = 1;
            q[tail++] = v;
          }
        }
      }
      if (tail > bestSize) {
        bestSize = tail;
        bestSeed = i;
      }
    }
    if (bestSeed === -1 || (pass > 0 && bestSize < minBranchPx)) break;

    const pathIdx = bfsLongestOnUnused(bestSeed);
    if (pathIdx.length < 3 || (pass > 0 && pathIdx.length < minBranchPx)) {
      for (const id of pathIdx) used[id] = 1;
      continue;
    }

    // For tributary passes, attach nearest already-used junction node so the tributary joins cleanly!
    const finalIdx = pathIdx.slice();
    if (pass > 0) {
      const firstNbs = adj[finalIdx[0]].find((nb) => used[nb]);
      const lastNbs = adj[finalIdx[finalIdx.length - 1]].find((nb) => used[nb]);
      if (firstNbs !== undefined) finalIdx.unshift(firstNbs);
      if (lastNbs !== undefined) finalIdx.push(lastNbs);
    }

    for (const id of pathIdx) used[id] = 1;
    branches.push(finalIdx.map((id) => skelPts[id]));
  }

  return branches;
}

/**
 * Shared Stages 2-5 Hydrology Vectorizer:
 *   Input: binary freshwater mask (`fwBinary`) + binary landmass mask (`landBinary`)
 *   Output: anti-aliased pure lake-only `freshwaterB64` + crisp tapered `WorldRiver[]`
 */
export function vectorizeFreshwaterMask(
  fwBinary: Uint8Array,
  landBinary: Uint8Array,
  options: VectorizeFreshwaterOptions,
): VectorizeFreshwaterResult {
  const { width: W, height: H, gridW, gridH, cellBounds } = options;
  const total = W * H;
  const spanX = Math.max(1e-3, cellBounds.x1 - cellBounds.x0);
  const spanY = Math.max(1e-3, cellBounds.y1 - cellBounds.y0);
  const pxPerCell = (W / spanX + H / spanY) * 0.5;
  const lakeCoreR =
    options.lakeCoreRadiusPx && options.lakeCoreRadiusPx > 0
      ? Math.round(options.lakeCoreRadiusPx)
      : Math.max(4, Math.round(pxPerCell * 0.165));
  const minRiverSpanCells = options.minRiverSpanCells ?? 0.42;
  const minRiverPixels = options.minRiverPixels ?? Math.max(18, Math.round(pxPerCell * 0.75));
  const minBranchCells = options.minBranchCells ?? 0.55;
  const rdpEps = options.rdpEpsilonCells ?? 0.045;
  const riverColorHex = options.riverColorHex ?? "#4E6868";
  const bankColorHex = options.bankColorHex ?? "#2B2014";
  const baseSeed = options.baseSeed ?? 4100;

  const pxToCell = (px: number, py: number): Point2D => ({
    x: cellBounds.x0 + ((px + 0.5) / W) * spanX,
    y: cellBounds.y0 + ((py + 0.5) / H) * spanY,
  });

  // 1. BFS Distance Transform inside fwBinary (measures exact local half-width in pixels)
  const dist = new Int16Array(total);
  const qx = new Int32Array(total);
  const qy = new Int32Array(total);
  let head = 0;
  let tail = 0;

  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const idx = row + x;
      if (!fwBinary[idx]) continue;
      if (
        x === 0 ||
        x === W - 1 ||
        y === 0 ||
        y === H - 1 ||
        !fwBinary[idx - 1] ||
        !fwBinary[idx + 1] ||
        !fwBinary[idx - W] ||
        !fwBinary[idx + W]
      ) {
        dist[idx] = 1;
        qx[tail] = x;
        qy[tail] = y;
        tail++;
      }
    }
  }

  while (head < tail) {
    const x = qx[head];
    const y = qy[head];
    head++;
    const nextD = dist[y * W + x] + 1;
    if (x > 0) {
      const ni = y * W + x - 1;
      if (fwBinary[ni] && dist[ni] === 0) {
        dist[ni] = nextD;
        qx[tail] = x - 1;
        qy[tail] = y;
        tail++;
      }
    }
    if (x + 1 < W) {
      const ni = y * W + x + 1;
      if (fwBinary[ni] && dist[ni] === 0) {
        dist[ni] = nextD;
        qx[tail] = x + 1;
        qy[tail] = y;
        tail++;
      }
    }
    if (y > 0) {
      const ni = (y - 1) * W + x;
      if (fwBinary[ni] && dist[ni] === 0) {
        dist[ni] = nextD;
        qx[tail] = x;
        qy[tail] = y - 1;
        tail++;
      }
    }
    if (y + 1 < H) {
      const ni = (y + 1) * W + x;
      if (fwBinary[ni] && dist[ni] === 0) {
        dist[ni] = nextD;
        qx[tail] = x;
        qy[tail] = y + 1;
        tail++;
      }
    }
  }

  // 2. Build clean Lake Mask via dilated distance-transform cores
  const lakeMask = new Uint8Array(total);
  const lStep = new Int16Array(total);
  head = 0;
  tail = 0;

  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const idx = row + x;
      if (dist[idx] >= lakeCoreR) {
        lakeMask[idx] = 1;
        lStep[idx] = 0;
        qx[tail] = x;
        qy[tail] = y;
        tail++;
      }
    }
  }

  const maxDilateSteps = lakeCoreR + 2;
  const neckStopStep = Math.max(1, lakeCoreR - 1);
  const neckMaxDist = Math.max(2, Math.round(lakeCoreR * 0.4));

  while (head < tail) {
    const x = qx[head];
    const y = qy[head];
    head++;
    const curIdx = y * W + x;
    const step = lStep[curIdx];
    if (step >= maxDilateSteps) continue;
    const ns = step + 1;

    const tryPush = (nx: number, ny: number) => {
      const ni = ny * W + nx;
      if (!fwBinary[ni] || lakeMask[ni]) return;
      if (step >= neckStopStep && dist[ni] <= neckMaxDist) return;
      lakeMask[ni] = 1;
      lStep[ni] = ns;
      qx[tail] = nx;
      qy[tail] = ny;
      tail++;
    };
    if (x > 0) tryPush(x - 1, y);
    if (x + 1 < W) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y + 1 < H) tryPush(x, y + 1);
  }

  // 3. Extract river candidate components, auto-absorb compact small tarns & tiny lake-rim nibs
  const riverMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (fwBinary[i] && !lakeMask[i]) riverMask[i] = 1;
  }

  const rvis = new Uint8Array(total);
  const compX = new Int32Array(total);
  const compY = new Int32Array(total);
  const rivers: WorldRiver[] = [];
  let rivSeq = 0;

  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const idx = row + x;
      if (!riverMask[idx] || rvis[idx]) continue;

      let cLen = 0;
      head = 0;
      tail = 0;
      qx[tail] = x;
      qy[tail] = y;
      tail++;
      rvis[idx] = 1;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let maxD = 0;
      let touchesLake = false;
      let touchesOcean = false;

      while (head < tail) {
        const px = qx[head];
        const py = qy[head];
        head++;
        const pi = py * W + px;
        compX[cLen] = px;
        compY[cLen] = py;
        cLen++;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (dist[pi] > maxD) maxD = dist[pi];

        for (let dy = -1; dy <= 1; dy++) {
          const ny = py + dy;
          if (ny < 0 || ny >= H) continue;
          const nRow = ny * W;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = px + dx;
            if (nx < 0 || nx >= W) continue;
            const ni = nRow + nx;
            if (lakeMask[ni]) touchesLake = true;
            if (!landBinary[ni]) touchesOcean = true;
            if (riverMask[ni] && !rvis[ni]) {
              rvis[ni] = 1;
              qx[tail] = nx;
              qy[tail] = ny;
              tail++;
            }
          }
        }
      }

      const c0 = pxToCell(minX, minY);
      const c1 = pxToCell(maxX, maxY);
      const spanCells = Math.hypot(c1.x - c0.x, c1.y - c0.y);
      const bwPx = maxX - minX + 1;
      const bhPx = maxY - minY + 1;
      const bboxArea = Math.max(1, bwPx * bhPx);
      const fillRatio = cLen / bboxArea;
      const bboxAspect = Math.max(bwPx, bhPx) / Math.max(1, Math.min(bwPx, bhPx));

      // Absorb tiny lake-rim nibs back into lakeMask cleanly
      if (touchesLake && spanCells < 0.56) {
        for (let i = 0; i < cLen; i++) {
          const pi = compY[i] * W + compX[i];
          lakeMask[pi] = 1;
          riverMask[pi] = 0;
        }
        continue;
      }

      // Auto-classify compact isolated mountain tarns/ponds as lakes rather than stubby rivers!
      if (
        !touchesOcean &&
        !touchesLake &&
        spanCells <= 2.2 &&
        bboxAspect <= 2.2 &&
        maxD >= Math.max(3, Math.round(lakeCoreR * 0.5)) &&
        fillRatio >= 0.44
      ) {
        for (let i = 0; i < cLen; i++) {
          const pi = compY[i] * W + compX[i];
          lakeMask[pi] = 1;
          riverMask[pi] = 0;
        }
        continue;
      }

      if (cLen < minRiverPixels || spanCells < minRiverSpanCells) continue;

      // Stage 3: Zhang-Suen thinning on this component
      const skelPts = zhangSuenThinComponent(compX, compY, cLen);
      if (skelPts.length < 4) continue;

      // Stage 4: Decompose into main trunk + significant tributaries
      const minBranchPx = Math.max(8, Math.round(minBranchCells * pxPerCell));
      const branches = decomposeSkeletonBranches(skelPts, minBranchPx);

      for (const branchPx of branches) {
        if (branchPx.length < 4) continue;

        // Check endpoint proximity to ocean or lake to orient Spring -> Mouth cleanly!
        const checkNearMask = (pt: [number, number], mask: Uint8Array, invert: boolean, rad: number): boolean => {
          const bx0 = clamp(pt[0] - rad, 0, W - 1);
          const bx1 = clamp(pt[0] + rad, 0, W - 1);
          const by0 = clamp(pt[1] - rad, 0, H - 1);
          const by1 = clamp(pt[1] + rad, 0, H - 1);
          for (let yy = by0; yy <= by1; yy++) {
            const rr = yy * W;
            for (let xx = bx0; xx <= bx1; xx++) {
              const v = mask[rr + xx] > 0;
              if (invert ? !v : v) return true;
            }
          }
          return false;
        };

        const checkRad = Math.max(4, Math.round(pxPerCell * 0.14));
        const pStart = branchPx[0];
        const pEnd = branchPx[branchPx.length - 1];
        const startOcean = checkNearMask(pStart, landBinary, true, checkRad);
        const endOcean = checkNearMask(pEnd, landBinary, true, checkRad);
        const startLake = checkNearMask(pStart, lakeMask, false, checkRad);
        const endLake = checkNearMask(pEnd, lakeMask, false, checkRad);

        // Compute upper-quartile vs lower-quartile median half-width
        const qLen = Math.max(2, Math.floor(branchPx.length * 0.25));
        let sumW0 = 0;
        let sumW1 = 0;
        for (let k = 0; k < qLen; k++) {
          sumW0 += dist[branchPx[k][1] * W + branchPx[k][0]];
          const rk = branchPx.length - 1 - k;
          sumW1 += dist[branchPx[rk][1] * W + branchPx[rk][0]];
        }
        const avgW0 = sumW0 / qLen;
        const avgW1 = sumW1 / qLen;

        let ordered = branchPx;
        let startsAtLake = startLake;
        let endsAtWater = endOcean || endLake;

        // Flip if pStart is clearly the mouth (ocean mouth > lake mouth > wider channel)
        const shouldFlip =
          (startOcean && !endOcean) ||
          (!startOcean && !endOcean && startLake && !endLake && avgW0 >= avgW1 * 0.9) ||
          (!startOcean && !endOcean && !startLake && !endLake && avgW0 > avgW1 * 1.12);

        if (shouldFlip) {
          ordered = branchPx.slice().reverse();
          startsAtLake = endLake;
          endsAtWater = startOcean || startLake;
        }

        const rawCells = ordered.map(([px, py]) => pxToCell(px, py));
        const totalSpan = Math.hypot(
          rawCells[rawCells.length - 1].x - rawCells[0].x,
          rawCells[rawCells.length - 1].y - rawCells[0].y,
        );
        // Check arc length too (curving rivers can have short chord)
        let arcLen = 0;
        for (let k = 1; k < rawCells.length; k++) {
          arcLen += Math.hypot(rawCells[k].x - rawCells[k - 1].x, rawCells[k].y - rawCells[k - 1].y);
        }
        if (Math.max(totalSpan, arcLen) < minRiverSpanCells) continue;

        const smoothed = smoothPolyline3Pt(rawCells, 2, false);
        let simp = simplifyPolylineRdp(smoothed, rdpEps);
        if (simp.length === 2) {
          simp = [
            simp[0],
            { x: (simp[0].x + simp[1].x) * 0.5, y: (simp[0].y + simp[1].y) * 0.5 },
            simp[1],
          ];
        }
        if (startsAtLake) simp = extendEndpoint(simp, 0.25, true);
        if (endsAtWater) simp = extendEndpoint(simp, 0.36, false);

        // Stage 5: Convert measured pixel half-widths to cartographic cell widths
        const loHalf = shouldFlip ? avgW1 : avgW0;
        const hiHalf = shouldFlip ? avgW0 : avgW1;
        const startW = clamp((loHalf * 1.35) / pxPerCell, 0.022, 0.052);
        const endW = clamp(Math.max(startW * 1.65, (hiHalf * 2.15) / pxPerCell), 0.072, 0.165);

        rivSeq++;
        rivers.push({
          id: `riv-vec-${rivSeq}`,
          name: `River ${rivSeq}`,
          points: simp.map((pt) => ({
            x: Math.round(pt.x * 1000) / 1000,
            y: Math.round(pt.y * 1000) / 1000,
          })),
          startWidthCells: Math.round(startW * 1000) / 1000,
          endWidthCells: Math.round(endW * 1000) / 1000,
          meanderRoughness: 0,
          meanderScale: 0.5,
          curved: true,
          seed: baseSeed + rivSeq * 37,
          colorHex: riverColorHex,
          bankColorHex: bankColorHex,
          clipToLand: true,
          fadeMouth: true,
          fadeSource: !startsAtLake,
          mouthFadeRatio: 0.08,
        });
      }
    }
  }

  // Count distinct connected lakes in final lakeMask (filter microscopic speck noise)
  const minLakeAreaPx = Math.max(18, Math.round(pxPerCell * pxPerCell * 0.06));
  const lvis = new Uint8Array(total);
  let lakeCount = 0;
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const idx = row + x;
      if (!lakeMask[idx] || lvis[idx]) continue;
      let area = 0;
      head = 0;
      tail = 0;
      qx[tail] = x;
      qy[tail] = y;
      tail++;
      lvis[idx] = 1;
      const compIdx: number[] = [];
      while (head < tail) {
        const px = qx[head];
        const py = qy[head];
        head++;
        const pi = py * W + px;
        compIdx.push(pi);
        area++;
        const tryNb = (nx: number, ny: number) => {
          const ni = ny * W + nx;
          if (lakeMask[ni] && !lvis[ni]) {
            lvis[ni] = 1;
            qx[tail] = nx;
            qy[tail] = ny;
            tail++;
          }
        };
        if (px > 0) tryNb(px - 1, py);
        if (px + 1 < W) tryNb(px + 1, py);
        if (py > 0) tryNb(px, py - 1);
        if (py + 1 < H) tryNb(px, py + 1);
      }
      if (area >= minLakeAreaPx) {
        lakeCount++;
      } else {
        for (const pi of compIdx) lakeMask[pi] = 0;
      }
    }
  }

  // Downsample clean lakeMask into world gridW x gridH anti-aliased freshwater mask
  const lakeFreshwater = new Uint8Array(gridW * gridH);
  let hasAnyLake = false;
  const gxScale = W / gridW;
  const gyScale = H / gridH;
  for (let gy = 0; gy < gridH; gy++) {
    const sy0 = Math.floor(gy * gyScale);
    const sy1 = Math.min(H, Math.max(sy0 + 1, Math.ceil((gy + 1) * gyScale)));
    const outRow = gy * gridW;
    for (let gx = 0; gx < gridW; gx++) {
      const sx0 = Math.floor(gx * gxScale);
      const sx1 = Math.min(W, Math.max(sx0 + 1, Math.ceil((gx + 1) * gxScale)));
      let hits = 0;
      let tot = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        const sRow = sy * W;
        for (let sx = sx0; sx < sx1; sx++) {
          hits += lakeMask[sRow + sx];
          tot++;
        }
      }
      const frac = tot > 0 ? hits / tot : 0;
      if (frac >= 0.25) {
        lakeFreshwater[outRow + gx] = Math.min(255, Math.round(frac * 280));
        hasAnyLake = true;
      }
    }
  }

  return {
    lakeFreshwater,
    freshwaterB64: hasAnyLake ? encodeMaskB64(lakeFreshwater) : undefined,
    lakeCount,
    rivers,
    lakeBinaryWork: lakeMask,
    riverBinaryWork: riverMask,
  };
}

// ---------------------------------------------------------------------------
// Stage 1A: Whole-Map CIELAB Multi-Seed Atlas Extractor (JPG / PNG / WebP)
// ---------------------------------------------------------------------------

export function extractAtlasMasksFromRaster(
  rgba: Uint8Array | Uint8ClampedArray,
  srcW: number,
  srcH: number,
  seeds: VectorizeSeed[],
  options: AtlasExtractOptions = {},
): AtlasExtractResult {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const maxWorkW = options.maxWorkWidth ?? (options.previewOnly ? 720 : 1500);
  const scale = Math.min(1, maxWorkW / Math.max(srcW, srcH));
  const workW = Math.max(64, Math.round(srcW * scale));
  const workH = Math.max(64, Math.round(srcH * scale));
  const total = workW * workH;

  const aspect = Math.max(0.4, Math.min(3.5, srcW / Math.max(1, srcH)));
  const canvasWCells = options.canvasWCells ?? 54;
  const canvasHCells = options.canvasHCells ?? Math.max(20, Math.round(canvasWCells / aspect));
  const gridW = options.gridW ?? Math.min(540, Math.max(240, Math.round(canvasWCells * 8)));
  const gridH = options.gridH ?? Math.max(120, Math.round(gridW / aspect));
  const cellBounds: CellBounds = options.cellBounds ?? {
    x0: 0,
    y0: 0,
    x1: canvasWCells,
    y1: canvasHCells,
  };

  const workRgba = downsampleRgbaBox(rgba, srcW, srcH, workW, workH);

  // Convert working buffer to CIELAB once
  const labL = new Float32Array(total);
  const labA = new Float32Array(total);
  const labB = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const [l, a, b] = rgbToLab(workRgba[p], workRgba[p + 1], workRgba[p + 2]);
    labL[i] = l;
    labA[i] = a;
    labB[i] = b;
  }

  const effectiveSeeds = seeds.length > 0 ? seeds : autoDetectInitialSeeds(workRgba, workW, workH);
  const oceanSeeds = effectiveSeeds
    .filter((s) => s.kind === "ocean")
    .map((s) => ({ ...s, lab: rgbToLab(s.r, s.g, s.b) }));
  const landSeeds = effectiveSeeds
    .filter((s) => s.kind === "land")
    .map((s) => ({ ...s, lab: rgbToLab(s.r, s.g, s.b) }));
  const fwSeeds = effectiveSeeds
    .filter((s) => s.kind === "freshwater")
    .map((s) => ({ ...s, lab: rgbToLab(s.r, s.g, s.b) }));
  const excludeSeeds = effectiveSeeds
    .filter((s) => s.kind === "exclude")
    .map((s) => ({ ...s, lab: rgbToLab(s.r, s.g, s.b) }));

  const oceanTol = options.oceanTolerance ?? 21;
  const oceanTolSq = oceanTol * oceanTol;
  const oceanSoftTolSq = (oceanTol * 1.24) * (oceanTol * 1.24);
  const fwTol = options.freshwaterTolerance ?? 17;

  // Precompute fast perceptual CIELAB edge gradient so adaptive ocean flood stops crisply at dark coastal outlines!
  const grad = new Float32Array(total);
  for (let y = 1; y < workH - 1; y++) {
    const rM = (y - 1) * workW;
    const r0 = y * workW;
    const rP = (y + 1) * workW;
    for (let x = 1; x < workW - 1; x++) {
      const gxL = (labL[r0 + x + 1] - labL[r0 + x - 1]) * 0.5;
      const gyL = (labL[rP + x] - labL[rM + x]) * 0.5;
      const gxA = (labA[r0 + x + 1] - labA[r0 + x - 1]) * 0.5;
      const gyA = (labA[rP + x] - labA[rM + x]) * 0.5;
      const gxB = (labB[r0 + x + 1] - labB[r0 + x - 1]) * 0.5;
      const gyB = (labB[rP + x] - labB[rM + x]) * 0.5;
      grad[r0 + x] = Math.sqrt(
        gxL * gxL + gyL * gyL + 1.4 * (gxA * gxA + gyA * gyA + gxB * gxB + gyB * gyB),
      );
    }
  }

  // 1. Classify strong ocean-candidate (1) & adaptive vignette ocean-candidate (2) pixels in CIELAB space
  // Note: Only `landSeeds` protect coastlines from ocean flooding; `excludeSeeds` specifically reject false inland freshwater!
  const oceanCand = new Uint8Array(total);
  const nonOceanLandProtectors = landSeeds;

  for (let i = 0; i < total; i++) {
    const l = labL[i];
    const a = labA[i];
    const b = labB[i];
    let minOceanSq = 1e12;
    for (let s = 0; s < oceanSeeds.length; s++) {
      const sl = oceanSeeds[s].lab;
      const d = weightedLabDistSq(l, a, b, sl[0], sl[1], sl[2], 0.62);
      if (d < minOceanSq) minOceanSq = d;
    }
    if (minOceanSq <= oceanSoftTolSq) {
      let minLandSq = 1e12;
      if (nonOceanLandProtectors.length > 0) {
        for (let s = 0; s < nonOceanLandProtectors.length; s++) {
          const sl = nonOceanLandProtectors[s].lab;
          const d = weightedLabDistSq(l, a, b, sl[0], sl[1], sl[2], 0.62);
          if (d < minLandSq) minLandSq = d;
        }
      }
      if (minOceanSq <= oceanTolSq && minLandSq * 1.15 >= minOceanSq) {
        oceanCand[i] = 1;
      } else if (minOceanSq <= oceanSoftTolSq && minLandSq * 1.1 >= minOceanSq && grad[i] < 11) {
        oceanCand[i] = 2; // Smooth vignette continuation only when neighbor-connected across low gradient
      }
    }
  }

  // Apply manual overrides for ocean/land before coastline flood if provided
  const getOverride = (x: number, y: number): number => {
    if (!options.manualOverrideMask || !options.manualOverrideW || !options.manualOverrideH) return 0;
    const ox = clamp(Math.floor((x / workW) * options.manualOverrideW), 0, options.manualOverrideW - 1);
    const oy = clamp(Math.floor((y / workH) * options.manualOverrideH), 0, options.manualOverrideH - 1);
    return options.manualOverrideMask[oy * options.manualOverrideW + ox];
  };

  if (options.manualOverrideMask) {
    for (let y = 0; y < workH; y++) {
      const row = y * workW;
      for (let x = 0; x < workW; x++) {
        const ov = getOverride(x, y);
        if (ov === 1) oceanCand[row + x] = 0;
        else if (ov === 2) oceanCand[row + x] = 1;
      }
    }
  }

  // 2. Border + User Ocean Seed Edge-Aware Flood Fill -> glides across dark-to-light ocean vignettes,
  //    hits painted dark coastal ink outlines like a wall (preventing olive-green seas from leaking
  //    into inland forests!), and keeps inland lakes enclosed inside land!
  const oceanMask = new Uint8Array(total);
  const qx = new Int32Array(total);
  const qy = new Int32Array(total);
  let head = 0;
  let tail = 0;

  // High-contrast coastal ink barrier (stops ocean flood from breaching painted shorelines into forests!)
  const coastWallGrad = 15.5;
  const tightOceanCoreSq = (oceanTol * 0.42) * (oceanTol * 0.42);

  const seedOceanPx = (x: number, y: number) => {
    const ix = clamp(x, 0, workW - 1);
    const iy = clamp(y, 0, workH - 1);
    const idx = iy * workW + ix;
    if (oceanCand[idx] === 1 && grad[idx] < coastWallGrad && !oceanMask[idx]) {
      oceanMask[idx] = 1;
      qx[tail] = ix;
      qy[tail] = iy;
      tail++;
    }
  };

  // Seed along edges AND 5% inset ring (reliably bypasses double stepped ornamental map frames!)
  const insetX = Math.max(2, Math.round(workW * 0.05));
  const insetY = Math.max(2, Math.round(workH * 0.05));
  for (let x = 0; x < workW; x++) {
    seedOceanPx(x, 0);
    seedOceanPx(x, workH - 1);
    seedOceanPx(x, insetY);
    seedOceanPx(x, workH - 1 - insetY);
  }
  for (let y = 0; y < workH; y++) {
    seedOceanPx(0, y);
    seedOceanPx(workW - 1, y);
    seedOceanPx(insetX, y);
    seedOceanPx(workW - 1 - insetX, y);
  }
  // Seed at every explicit user Ocean seed click
  for (const os of oceanSeeds) {
    const sx = Math.round(os.xNorm * (workW - 1));
    const sy = Math.round(os.yNorm * (workH - 1));
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const ix = clamp(sx + dx, 0, workW - 1);
        const iy = clamp(sy + dy, 0, workH - 1);
        const idx = iy * workW + ix;
        if (oceanCand[idx] === 1 && !oceanMask[idx]) {
          oceanMask[idx] = 1;
          qx[tail] = ix;
          qy[tail] = iy;
          tail++;
        }
      }
    }
  }

  const maxStepSq = 8.0 * 8.0;
  const maxTier1StepSq = 12.5 * 12.5;
  while (head < tail) {
    const x = qx[head];
    const y = qy[head];
    head++;
    const cur = y * workW + x;
    const cL = labL[cur];
    const cA = labA[cur];
    const cB = labB[cur];

    const tryExpand = (nx: number, ny: number) => {
      const ni = ny * workW + nx;
      if (oceanMask[ni]) return;
      const c = oceanCand[ni];
      if (c === 0) return;
      const stepSq = weightedLabDistSq(labL[ni], labA[ni], labB[ni], cL, cA, cB, 0.7);
      // Refuse to cross sharp painted coastline ink walls or sudden color jumps into forests!
      if (grad[ni] >= coastWallGrad && stepSq > tightOceanCoreSq) return;
      if (c === 1 && stepSq > maxTier1StepSq) return;
      if (c === 2 && stepSq > maxStepSq) return;
      oceanMask[ni] = 1;
      qx[tail] = nx;
      qy[tail] = ny;
      tail++;
    };
    if (x > 0) tryExpand(x - 1, y);
    if (x + 1 < workW) tryExpand(x + 1, y);
    if (y > 0) tryExpand(x, y - 1);
    if (y + 1 < workH) tryExpand(x, y + 1);
  }

  // Raw land mask = !oceanMask; remove decorative map border frame strip if solid border exists
  let landBinary = new Uint8Array(total);
  for (let i = 0; i < total; i++) landBinary[i] = oceanMask[i] ? 0 : 1;

  // Close tiny 1px pinholes from dark coastal text/waves touching the sea
  const smoothR = clamp(Math.round(options.coastlineSmoothing ?? 1), 0, 3);
  if (smoothR > 0) {
    landBinary = morphClose(landBinary, workW, workH, Math.min(2, smoothR));
  }

  // Remove tiny ocean specks below minIslandAreaPx (scaled cleanly to work resolution) & count real islands!
  const minIslandPx = Math.max(
    6,
    Math.round((options.minIslandAreaPx ?? 28) * Math.pow(workW / 1200, 2)),
  );
  const visLand = new Uint8Array(total);
  const compBuf = new Int32Array(total);
  let islandCount = 0;

  for (let y = 0; y < workH; y++) {
    const row = y * workW;
    for (let x = 0; x < workW; x++) {
      const idx = row + x;
      if (!landBinary[idx] || visLand[idx]) continue;
      let cLen = 0;
      let touchesBorder = false;
      let maxInset = 0;
      head = 0;
      tail = 0;
      qx[tail] = x;
      qy[tail] = y;
      tail++;
      visLand[idx] = 1;
      while (head < tail) {
        const px = qx[head];
        const py = qy[head];
        head++;
        const pi = py * workW + px;
        compBuf[cLen++] = pi;
        const inset = Math.min(px, py, workW - 1 - px, workH - 1 - py);
        if (inset > maxInset) maxInset = inset;
        if (inset <= 1) touchesBorder = true;
        const pushNb = (nx: number, ny: number) => {
          const ni = ny * workW + nx;
          if (landBinary[ni] && !visLand[ni]) {
            visLand[ni] = 1;
            qx[tail] = nx;
            qy[tail] = ny;
            tail++;
          }
        };
        if (px > 0) pushNb(px - 1, py);
        if (px + 1 < workW) pushNb(px + 1, py);
        if (py > 0) pushNb(px, py - 1);
        if (py + 1 < workH) pushNb(px, py + 1);
      }

      // Discard only thin decorative frame border strips hugging the very edge (maxInset <= ~2.5% of side),
      // while preserving real continents that extend past the map edge!
      const frameDepthPx = Math.max(12, Math.round(Math.min(workW, workH) * 0.032));
      const isThinFrameStrip = touchesBorder && maxInset <= frameDepthPx;
      if (cLen < minIslandPx || isThinFrameStrip) {
        for (let k = 0; k < cLen; k++) landBinary[compBuf[k]] = 0;
      } else {
        islandCount++;
      }
    }
  }

  // Re-apply manual force land / ocean overrides strictly after cleanup
  if (options.manualOverrideMask) {
    for (let y = 0; y < workH; y++) {
      const row = y * workW;
      for (let x = 0; x < workW; x++) {
        const ov = getOverride(x, y);
        if (ov === 1) landBinary[row + x] = 1;
        else if (ov === 2) landBinary[row + x] = 0;
      }
    }
  }

  // 3. Build anti-aliased heightmapB64 (`seaLevel = 128`) & glowing 1px coastline contour mask
  const landU8 = new Uint8Array(total);
  for (let i = 0; i < total; i++) landU8[i] = landBinary[i] ? 215 : 42;
  const landSoft = smoothR > 0 ? boxBlurU8(landU8, workW, workH, smoothR) : landU8;

  const heightmap = new Uint8Array(gridW * gridH);
  const gxScale = workW / gridW;
  const gyScale = workH / gridH;
  for (let gy = 0; gy < gridH; gy++) {
    const sy0 = Math.floor(gy * gyScale);
    const sy1 = Math.min(workH, Math.max(sy0 + 1, Math.ceil((gy + 1) * gyScale)));
    const outRow = gy * gridW;
    for (let gx = 0; gx < gridW; gx++) {
      const sx0 = Math.floor(gx * gxScale);
      const sx1 = Math.min(workW, Math.max(sx0 + 1, Math.ceil((gx + 1) * gxScale)));
      let sum = 0;
      let cnt = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        const sRow = sy * workW;
        for (let sx = sx0; sx < sx1; sx++) {
          sum += landSoft[sRow + sx];
          cnt++;
        }
      }
      heightmap[outRow + gx] = cnt > 0 ? Math.round(sum / cnt) : 42;
    }
  }

  // Fast 1px coastline contour bitmap (land pixels adjacent to ocean)
  const coastlineContourWork = new Uint8Array(total);
  for (let y = 1; y < workH - 1; y++) {
    const row = y * workW;
    for (let x = 1; x < workW - 1; x++) {
      const idx = row + x;
      if (
        landBinary[idx] &&
        (!landBinary[idx - 1] ||
          !landBinary[idx + 1] ||
          !landBinary[idx - workW] ||
          !landBinary[idx + workW])
      ) {
        coastlineContourWork[idx] = 1;
      }
    }
  }

  // 4. Inland Freshwater Classification (Lakes + Rivers inside Landmass)
  // When the user hasn't picked any explicit River/Lake seeds yet, use a tighter tolerance so dark
  // mountain ink shadows don't explode into noisy false-positive rivers in the initial preview!
  const hasExplicitFwSeeds = fwSeeds.length > 0;
  const fwActiveSeeds = hasExplicitFwSeeds ? fwSeeds : oceanSeeds;
  const fwProtectors = [...landSeeds, ...excludeSeeds];
  const effectiveFwTol = hasExplicitFwSeeds ? fwTol : Math.min(fwTol, 11.5);
  const effectiveFwTolSq = effectiveFwTol * effectiveFwTol;
  // Inset landmass slightly (2px) so dark coastal shoreline shadows are never misclassified as freshwater!
  const inlandSafe = morphErode(landBinary, workW, workH, 2);
  let fwBinary = new Uint8Array(total);

  if (fwActiveSeeds.length > 0) {
    let maxFwB = -999;
    let maxFwA = -999;
    let minFwL = 999;
    for (const s of fwActiveSeeds) {
      if (s.lab[2] > maxFwB) maxFwB = s.lab[2];
      if (s.lab[1] > maxFwA) maxFwA = s.lab[1];
      if (s.lab[0] < minFwL) minFwL = s.lab[0];
    }
    const maxWarmB = maxFwB + 10;
    const maxRedA = maxFwA + 7;
    const minValidL = Math.max(24, minFwL - 18);

    for (let i = 0; i < total; i++) {
      if (!inlandSafe[i]) continue;
      const l = labL[i];
      const a = labA[i];
      const b = labB[i];
      // Reject very dark black text/mountain ink shadows, warm brown hills (+a*), & warm yellow/olive forests (+b*)!
      if (l < minValidL || b > maxWarmB || a > maxRedA) continue;
      let minFwSq = 1e12;
      for (let s = 0; s < fwActiveSeeds.length; s++) {
        const sl = fwActiveSeeds[s].lab;
        const d = weightedLabDistSq(l, a, b, sl[0], sl[1], sl[2], 0.75);
        if (d < minFwSq) minFwSq = d;
      }
      if (minFwSq <= effectiveFwTolSq) {
        let rejected = false;
        if (fwProtectors.length > 0) {
          let minExclSq = 1e12;
          for (let s = 0; s < fwProtectors.length; s++) {
            const sl = fwProtectors[s].lab;
            const d = weightedLabDistSq(l, a, b, sl[0], sl[1], sl[2], 0.75);
            if (d < minExclSq) minExclSq = d;
          }
          if (minExclSq * 1.15 < minFwSq) rejected = true;
        }
        if (!rejected) fwBinary[i] = 1;
      }
    }
  }

  const bridgeR = clamp(Math.round(options.bridgeGapPx ?? 1), 0, 4);
  if (bridgeR > 0) {
    fwBinary = morphClose(fwBinary, workW, workH, bridgeR);
    for (let i = 0; i < total; i++) {
      if (!landBinary[i]) fwBinary[i] = 0;
    }
  }

  if (options.manualOverrideMask) {
    for (let y = 0; y < workH; y++) {
      const row = y * workW;
      for (let x = 0; x < workW; x++) {
        const ov = getOverride(x, y);
        if (ov === 3 && landBinary[row + x]) fwBinary[row + x] = 1;
        else if (ov === 4) fwBinary[row + x] = 0;
      }
    }
  }

  // Auto-sample clean cartographic theme colors from detected regions
  const sampleMeanHex = (mask: Uint8Array, fallbackHex: string): string => {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let cnt = 0;
    const step = Math.max(1, Math.floor(total / 25000));
    for (let i = 0; i < total; i += step) {
      if (!mask[i]) continue;
      const p = i * 4;
      sr += workRgba[p];
      sg += workRgba[p + 1];
      sb += workRgba[p + 2];
      cnt++;
    }
    if (cnt < 8) return fallbackHex;
    return rgbToHex(sr / cnt, sg / cnt, sb / cnt);
  };

  const oceanHex = sampleMeanHex(oceanMask, "#4E6868");
  const landHex = sampleMeanHex(landBinary, "#DFD3B4");
  const freshwaterHex =
    fwSeeds.length > 0
      ? rgbToHex(fwSeeds[0].r, fwSeeds[0].g, fwSeeds[0].b)
      : sampleMeanHex(fwBinary, oceanHex);
  const darkenHex = (hex: string, factor: number): string => {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16) || 60;
    const g = parseInt(clean.slice(2, 4), 16) || 70;
    const b = parseInt(clean.slice(4, 6), 16) || 70;
    return rgbToHex(r * factor, g * factor, b * factor);
  };
  const palette: AtlasPaletteSample = {
    oceanHex,
    oceanDeepHex: darkenHex(oceanHex, 0.72),
    landHex,
    freshwaterHex,
    bankInkHex: "#2B2014",
  };

  // 5. Run shared Stages 2-5 Lake/River Separator & Vectorizer!
  const hydro = vectorizeFreshwaterMask(fwBinary, landBinary, {
    width: workW,
    height: workH,
    gridW,
    gridH,
    cellBounds,
    lakeCoreRadiusPx: options.lakeCoreRadiusPx,
    minRiverSpanCells: hasExplicitFwSeeds ? 0.85 : 1.15,
    riverColorHex: freshwaterHex,
    bankColorHex: palette.bankInkHex,
  });

  const elapsedMs = Math.round(
    ((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0) * 10,
  ) / 10;

  return {
    workW,
    workH,
    gridW,
    gridH,
    canvasWCells,
    canvasHCells,
    heightmap,
    heightmapB64: encodeMaskB64(heightmap),
    freshwater: hydro.lakeFreshwater,
    freshwaterB64: hydro.freshwaterB64,
    rivers: options.previewOnly ? hydro.rivers : hydro.rivers,
    islandCount,
    lakeCount: hydro.lakeCount,
    landBinaryWork: landBinary,
    coastlineContourWork,
    lakeBinaryWork: hydro.lakeBinaryWork,
    riverBinaryWork: hydro.riverBinaryWork,
    palette,
    elapsedMs,
  };
}

// ---------------------------------------------------------------------------
// On-Canvas Magic Coastline & Lake Helper 1: 1-Click Magic Region Fill
// ---------------------------------------------------------------------------

/**
 * Traces the outer boundary polygon of a binary mask using Moore-Neighbor boundary tracing.
 */
function traceOuterBoundaryPolygon(mask: Uint8Array, w: number, h: number): Point2D[] {
  let sx = -1;
  let sy = -1;
  outer: for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (mask[row + x]) {
        sx = x;
        sy = y;
        break outer;
      }
    }
  }
  if (sx === -1) return [];

  // 8-neighbor clockwise offsets starting from West (-1, 0)
  const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
  const dy = [0, -1, -1, -1, 0, 1, 1, 1];

  const poly: Point2D[] = [{ x: sx + 0.5, y: sy + 0.5 }];
  let cx = sx;
  let cy = sy;
  let backDir = 0; // entered from West
  const maxSteps = w * h * 4;

  for (let step = 0; step < maxSteps; step++) {
    let found = false;
    for (let i = 1; i <= 8; i++) {
      const dir = (backDir + i) & 7;
      const nx = cx + dx[dir];
      const ny = cy + dy[dir];
      if (nx >= 0 && nx < w && ny >= 0 && ny < h && mask[ny * w + nx]) {
        cx = nx;
        cy = ny;
        backDir = (dir + 4) & 7;
        found = true;
        break;
      }
    }
    if (!found) break;
    if (cx === sx && cy === sy && poly.length > 2) break;
    poly.push({ x: cx + 0.5, y: cy + 0.5 });
  }
  return poly;
}

/**
 * 1-Click Magic Region Fill (Island / Continent / Bay / Lake):
 * Flood-grows connected pixels matching the clicked CIELAB swatch bounded by strong perceptual
 * shoreline gradients, fills interior stamp/label pinholes, and outputs both a clean ROI mask
 * and simplified boundary polygon.
 */
export function magicFillRegionOnRaster(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  clickPx: Point2D,
  options: MagicRegionFillOptions = {},
): MagicRegionFillResult | null {
  const cx = clamp(Math.round(clickPx.x), 0, width - 1);
  const cy = clamp(Math.round(clickPx.y), 0, height - 1);
  const maxR =
    options.maxRadiusPx && options.maxRadiusPx > 0
      ? Math.round(options.maxRadiusPx)
      : Math.round(Math.max(width, height) * 0.42);

  const rx0 = clamp(cx - maxR, 0, width - 1);
  const ry0 = clamp(cy - maxR, 0, height - 1);
  const rx1 = clamp(cx + maxR, 0, width - 1);
  const ry1 = clamp(cy + maxR, 0, height - 1);
  const rw = rx1 - rx0 + 1;
  const rh = ry1 - ry0 + 1;

  // Dynamically downsample huge ROIs to <= 560px max side so 1-click fill always completes in <45ms!
  const roiScale = Math.min(1, 560 / Math.max(rw, rh));
  const ww = Math.max(8, Math.round(rw * roiScale));
  const wh = Math.max(8, Math.round(rh * roiScale));
  const wTotal = ww * wh;

  const labL = new Float32Array(wTotal);
  const labA = new Float32Array(wTotal);
  const labB = new Float32Array(wTotal);
  const scaleX = rw / ww;
  const scaleY = rh / wh;

  for (let y = 0; y < wh; y++) {
    const sy = clamp(ry0 + Math.floor((y + 0.5) * scaleY), 0, height - 1);
    const sRow = sy * width;
    const dRow = y * ww;
    for (let x = 0; x < ww; x++) {
      const sx = clamp(rx0 + Math.floor((x + 0.5) * scaleX), 0, width - 1);
      const sp = (sRow + sx) * 4;
      const [l, a, b] = rgbToLab(rgba[sp], rgba[sp + 1], rgba[sp + 2]);
      labL[dRow + x] = l;
      labA[dRow + x] = a;
      labB[dRow + x] = b;
    }
  }

  // Sample robust median swatch around click
  const seedRgb = sampleMedianRgbPatch(rgba, width, height, cx, cy, 4);
  const [sL, sA, sB] = rgbToLab(seedRgb.r, seedRgb.g, seedRgb.b);
  const tol = options.toleranceDeltaE ?? 20;
  const tolSq = tol * tol;
  const edgeWall = options.edgeWallThreshold ?? 22;

  // Precompute local CIELAB Sobel edge gradient inside ROI
  const grad = new Float32Array(wTotal);
  for (let y = 1; y < wh - 1; y++) {
    const rM = (y - 1) * ww;
    const r0 = y * ww;
    const rP = (y + 1) * ww;
    for (let x = 1; x < ww - 1; x++) {
      const gxL = (labL[r0 + x + 1] - labL[r0 + x - 1]) * 0.5;
      const gyL = (labL[rP + x] - labL[rM + x]) * 0.5;
      const gxA = (labA[r0 + x + 1] - labA[r0 + x - 1]) * 0.5;
      const gyA = (labA[rP + x] - labA[rM + x]) * 0.5;
      const gxB = (labB[r0 + x + 1] - labB[r0 + x - 1]) * 0.5;
      const gyB = (labB[rP + x] - labB[rM + x]) * 0.5;
      grad[r0 + x] = Math.sqrt(
        gxL * gxL + gyL * gyL + 1.4 * (gxA * gxA + gyA * gyA + gxB * gxB + gyB * gyB),
      );
    }
  }

  const seedWx = clamp(Math.floor((cx - rx0) / scaleX), 0, ww - 1);
  const seedWy = clamp(Math.floor((cy - ry0) / scaleY), 0, wh - 1);
  const sIdx = seedWy * ww + seedWx;
  const qx = new Int32Array(wTotal);
  const qy = new Int32Array(wTotal);
  let filled = new Uint8Array(wTotal);
  let usedEnclosure = false;

  // Ocean-Moat Enclosure Mode (ideal for illustrated islands covered in forests, mountains, and text!):
  // Samples the ROI perimeter to identify the surrounding ocean wash, floods the ocean inward up to the
  // painted coastal outline, and extracts the complete enclosed island containing `clickPx`!
  const requestedMode = options.mode ?? "auto";
  if (requestedMode === "enclosure" || requestedMode === "auto") {
    // Also estimate bright interior island swatch near click (ignores dark palm trees / text right under cursor!)
    let bestLandL = sL;
    let bestLandA = sA;
    let bestLandB = sB;
    const probeR = Math.min(18, Math.max(5, Math.round(Math.min(ww, wh) * 0.08)));
    for (let dy = -probeR; dy <= probeR; dy += 2) {
      const yy = clamp(seedWy + dy, 0, wh - 1);
      for (let dx = -probeR; dx <= probeR; dx += 2) {
        const xx = clamp(seedWx + dx, 0, ww - 1);
        const ii = yy * ww + xx;
        if (labL[ii] > bestLandL && labL[ii] < 92) {
          bestLandL = labL[ii];
          bestLandA = labA[ii];
          bestLandB = labB[ii];
        }
      }
    }

    const perimLabs: Array<[number, number, number]> = [];
    const stepP = Math.max(1, Math.floor(Math.min(ww, wh) / 14));
    for (let x = 1; x < ww - 1; x += stepP) {
      perimLabs.push([labL[x], labA[x], labB[x]]);
      const bi = (wh - 1) * ww + x;
      perimLabs.push([labL[bi], labA[bi], labB[bi]]);
    }
    for (let y = 1; y < wh - 1; y += stepP) {
      const li = y * ww;
      const ri = y * ww + (ww - 1);
      perimLabs.push([labL[li], labA[li], labB[li]]);
      perimLabs.push([labL[ri], labA[ri], labB[ri]]);
    }
    // Find dominant ocean cluster along ROI border (self-consistent & distinctly different from island parchment!)
    let bestBg: [number, number, number] | null = null;
    let bestScore = 0;
    for (const cand of perimLabs) {
      const dToLand = Math.sqrt(
        weightedLabDistSq(cand[0], cand[1], cand[2], bestLandL, bestLandA, bestLandB, 0.65),
      );
      if (dToLand < 10) continue;
      let cnt = 0;
      for (const other of perimLabs) {
        if (
          Math.sqrt(
            weightedLabDistSq(cand[0], cand[1], cand[2], other[0], other[1], other[2], 0.65),
          ) <= 15
        ) {
          cnt++;
        }
      }
      // Prefer darker/cooler ocean border clusters over stray bright clouds/land edges
      const sc = cnt + (cand[0] < bestLandL - 8 ? 3 : 0);
      if (sc > bestScore) {
        bestScore = sc;
        bestBg = cand;
      }
    }

    if (bestBg && bestScore >= Math.max(5, Math.floor(perimLabs.length * 0.22))) {
      // Compute tight ocean cluster centroid + at most 2 tight flanking ocean representatives (Delta-E <= 9)
      // so the moat matches ocean vignette gradients WITHOUT ballooning into green forests or cliffs!
      const tightCluster = perimLabs.filter(
        (p) =>
          Math.sqrt(
            weightedLabDistSq(p[0], p[1], p[2], bestBg![0], bestBg![1], bestBg![2], 0.65),
          ) <= 10,
      );
      let mL = 0;
      let mA = 0;
      let mB = 0;
      for (const p of tightCluster) {
        mL += p[0];
        mA += p[1];
        mB += p[2];
      }
      const invC = 1 / Math.max(1, tightCluster.length);
      const bgCentroid: [number, number, number] = [mL * invC, mA * invC, mB * invC];
      // Pick dark & light ocean quantiles inside the tight cluster
      tightCluster.sort((a, b) => a[0] - b[0]);
      const bgSwatches: Array<[number, number, number]> = [
        bgCentroid,
        tightCluster[Math.floor(tightCluster.length * 0.15)] ?? bgCentroid,
        tightCluster[Math.floor(tightCluster.length * 0.85)] ?? bgCentroid,
      ];

      const moat = new Uint8Array(wTotal);
      let head = 0;
      let tail = 0;
      // Bayes-optimal midpoint threshold between surrounding ocean centroid and island land swatch,
      // scaled cleanly by the user's Sensitivity slider (`tol / 20`)!
      const oceanLandDist = Math.sqrt(
        weightedLabDistSq(
          bgCentroid[0],
          bgCentroid[1],
          bgCentroid[2],
          bestLandL,
          bestLandA,
          bestLandB,
          0.7,
        ),
      );
      const bgTol = clamp(oceanLandDist * 0.48 * (tol / 20), 10.5, 24);
      const bgTolSq = bgTol * bgTol;
      const bgSoftSq = (bgTol * 1.18) * (bgTol * 1.18);

      const minBgDistSq = (i: number): number => {
        const l = labL[i];
        const a = labA[i];
        const b = labB[i];
        let best = 1e12;
        for (let k = 0; k < bgSwatches.length; k++) {
          const sw = bgSwatches[k];
          const d = weightedLabDistSq(l, a, b, sw[0], sw[1], sw[2], 0.72);
          if (d < best) best = d;
        }
        return best;
      };

      const seedMoat = (x: number, y: number) => {
        const i = y * ww + x;
        if (moat[i]) return;
        const dBg = minBgDistSq(i);
        const dBright = weightedLabDistSq(labL[i], labA[i], labB[i], bestLandL, bestLandA, bestLandB, 0.72);
        const dSeed = weightedLabDistSq(labL[i], labA[i], labB[i], sL, sA, sB, 0.72);
        const dLand = Math.min(dBright, dSeed);
        if (dBg <= bgTolSq && dBg < dLand * 0.85) {
          moat[i] = 1;
          qx[tail] = x;
          qy[tail] = y;
          tail++;
        }
      };
      for (let x = 0; x < ww; x++) {
        seedMoat(x, 0);
        seedMoat(x, wh - 1);
      }
      for (let y = 0; y < wh; y++) {
        seedMoat(0, y);
        seedMoat(ww - 1, y);
      }

      const maxNeighborSq = 5.5 * 5.5;
      while (head < tail) {
        const x = qx[head];
        const y = qy[head];
        head++;
        const cur = y * ww + x;
        const cL = labL[cur];
        const cA = labA[cur];
        const cB = labB[cur];
        const tryMoat = (nx: number, ny: number) => {
          const ni = ny * ww + nx;
          if (moat[ni]) return;
          const dBg = minBgDistSq(ni);
          if (dBg > bgSoftSq) return;
          const dBright = weightedLabDistSq(
            labL[ni],
            labA[ni],
            labB[ni],
            bestLandL,
            bestLandA,
            bestLandB,
            0.72,
          );
          const dSeed = weightedLabDistSq(labL[ni], labA[ni], labB[ni], sL, sA, sB, 0.72);
          const dLand = Math.min(dBright, dSeed);
          if (dLand * 0.92 < dBg) return;
          // Crisp stop on painted coastal ink border or green forest canopy edge
          if (grad[ni] > edgeWall * 0.42 && dBg > bgTolSq * 0.2) return;
          if (dBg > bgTolSq) {
            const stepSq = weightedLabDistSq(labL[ni], labA[ni], labB[ni], cL, cA, cB, 0.75);
            if (stepSq > maxNeighborSq) return;
          }
          moat[ni] = 1;
          qx[tail] = nx;
          qy[tail] = ny;
          tail++;
        };
        if (x > 0) tryMoat(x - 1, y);
        if (x + 1 < ww) tryMoat(x + 1, y);
        if (y > 0) tryMoat(x, y - 1);
        if (y + 1 < wh) tryMoat(x, y + 1);
      }

      // If click fell right on a tiny moat-classified tree pixel, snap seed within 8px to nearest non-moat pixel!
      let startIslandIdx = sIdx;
      if (moat[startIslandIdx]) {
        let bestD2 = 9999;
        for (let dy = -8; dy <= 8; dy++) {
          for (let dx = -8; dx <= 8; dx++) {
            const nx = clamp(seedWx + dx, 0, ww - 1);
            const ny = clamp(seedWy + dy, 0, wh - 1);
            const ni = ny * ww + nx;
            if (!moat[ni] && dx * dx + dy * dy < bestD2) {
              bestD2 = dx * dx + dy * dy;
              startIslandIdx = ni;
            }
          }
        }
      }

      // Extract connected non-moat island component containing click!
      if (!moat[startIslandIdx]) {
        const isl = new Uint8Array(wTotal);
        head = 0;
        tail = 0;
        isl[startIslandIdx] = 1;
        qx[tail] = startIslandIdx % ww;
        qy[tail] = (startIslandIdx - (startIslandIdx % ww)) / ww;
        tail++;
        let hitsBorder = false;
        while (head < tail) {
          const x = qx[head];
          const y = qy[head];
          head++;
          if (x === 0 || y === 0 || x === ww - 1 || y === wh - 1) hitsBorder = true;
          const pushI = (nx: number, ny: number) => {
            const ni = ny * ww + nx;
            if (!moat[ni] && !isl[ni]) {
              isl[ni] = 1;
              qx[tail] = nx;
              qy[tail] = ny;
              tail++;
            }
          };
          if (x > 0) pushI(x - 1, y);
          if (x + 1 < ww) pushI(x + 1, y);
          if (y > 0) pushI(x, y - 1);
          if (y + 1 < wh) pushI(x, y + 1);
        }
        // Accept enclosure if it cleanly bounded a real island inside the ROI
        if (tail >= 16 && (!hitsBorder || requestedMode === "enclosure") && tail < wTotal * 0.72) {
          filled = isl;
          usedEnclosure = true;
        }
      }
    }
  }

  // Direct Color-Match Flood (for uniform lakes, ocean bays, or continental interior clicks)
  if (!usedEnclosure) {
    let head = 0;
    let tail = 0;
    filled[sIdx] = 1;
    qx[tail] = seedWx;
    qy[tail] = seedWy;
    tail++;

    while (head < tail) {
      const x = qx[head];
      const y = qy[head];
      head++;
      const tryExpand = (nx: number, ny: number) => {
        const ni = ny * ww + nx;
        if (filled[ni]) return;
        const dSq = weightedLabDistSq(labL[ni], labA[ni], labB[ni], sL, sA, sB, 0.65);
        if (dSq > tolSq) return;
        if (grad[ni] > edgeWall && dSq > tolSq * 0.35) return;
        filled[ni] = 1;
        qx[tail] = nx;
        qy[tail] = ny;
        tail++;
      };
      if (x > 0) tryExpand(x - 1, y);
      if (x + 1 < ww) tryExpand(x + 1, y);
      if (y > 0) tryExpand(x, y - 1);
      if (y + 1 < wh) tryExpand(x, y + 1);
    }

    if (tail < 6) return null;
  }

  // Mild 1px close to bridge narrow interior river/text cuts touching edge
  let region = morphClose(filled, ww, wh, 1);

  // Fill interior holes (trees/mountains/labels inside an island!) via outside border flood
  if (options.fillInteriorHoles !== false) {
    const outside = new Uint8Array(wTotal);
    let head = 0;
    let tail = 0;
    const pushOut = (x: number, y: number) => {
      const i = y * ww + x;
      if (!region[i] && !outside[i]) {
        outside[i] = 1;
        qx[tail] = x;
        qy[tail] = y;
        tail++;
      }
    };
    for (let x = 0; x < ww; x++) {
      pushOut(x, 0);
      pushOut(x, wh - 1);
    }
    for (let y = 0; y < wh; y++) {
      pushOut(0, y);
      pushOut(ww - 1, y);
    }
    while (head < tail) {
      const x = qx[head];
      const y = qy[head];
      head++;
      if (x > 0) pushOut(x - 1, y);
      if (x + 1 < ww) pushOut(x + 1, y);
      if (y > 0) pushOut(x, y - 1);
      if (y + 1 < wh) pushOut(x, y + 1);
    }
    for (let i = 0; i < wTotal; i++) {
      if (!outside[i]) region[i] = 1;
    }
  }

  // Tight bbox inside working ROI
  let bMinX = ww;
  let bMaxX = -1;
  let bMinY = wh;
  let bMaxY = -1;
  let count = 0;
  for (let y = 0; y < wh; y++) {
    const row = y * ww;
    for (let x = 0; x < ww; x++) {
      if (region[row + x]) {
        if (x < bMinX) bMinX = x;
        if (x > bMaxX) bMaxX = x;
        if (y < bMinY) bMinY = y;
        if (y > bMaxY) bMaxY = y;
        count++;
      }
    }
  }
  if (count < 4 || bMaxX < bMinX) return null;

  const pad = 1;
  const cw = bMaxX - bMinX + 1 + pad * 2;
  const ch = bMaxY - bMinY + 1 + pad * 2;
  const crop = new Uint8Array(cw * ch);
  for (let y = bMinY; y <= bMaxY; y++) {
    for (let x = bMinX; x <= bMaxX; x++) {
      crop[(y - bMinY + pad) * cw + (x - bMinX + pad)] = region[y * ww + x];
    }
  }

  const rawPolyWork = traceOuterBoundaryPolygon(crop, cw, ch);
  const polySrc = rawPolyWork.map((pt) => ({
    x: rx0 + (bMinX - pad + pt.x) * scaleX,
    y: ry0 + (bMinY - pad + pt.y) * scaleY,
  }));
  const smoothed = smoothPolyline3Pt(polySrc, 2, true);
  const simplified = simplifyPolylineRdp(smoothed, options.simplifyPx ?? 1.5);

  return {
    polygonPx: simplified,
    bboxPx: {
      x0: rx0 + (bMinX - pad) * scaleX,
      y0: ry0 + (bMinY - pad) * scaleY,
      x1: rx0 + (bMaxX + 1 + pad) * scaleX,
      y1: ry0 + (bMaxY + 1 + pad) * scaleY,
    },
    mask: crop,
    maskW: cw,
    maskH: ch,
    pixelCount: Math.round(count * scaleX * scaleY),
    sampledHex: rgbToHex(seedRgb.r, seedRgb.g, seedRgb.b),
  };
}

// ---------------------------------------------------------------------------
// On-Canvas Magic Coastline Helper 2: 2-Click Livewire Coastline Edge Snap (A*)
// ---------------------------------------------------------------------------

/**
 * Intelligent Scissors / Livewire Coastline Tracer:
 * Computes a bounded CIELAB edge-gradient field between `startPx` and `endPx` and solves 8-connected A*
 * along the sharpest coastline ridge, hugging coves/peninsulas and jumping coastal text or compass roses.
 */
export function traceCoastlineLivewire(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  startPx: Point2D,
  endPx: Point2D,
  options: LivewireCoastlineOptions = {},
): Point2D[] {
  const dist = Math.hypot(endPx.x - startPx.x, endPx.y - startPx.y);
  if (dist < 2) return [startPx, endPx];

  const pad = Math.max(28, Math.round(dist * 0.36));
  const rx0 = clamp(Math.floor(Math.min(startPx.x, endPx.x) - pad), 0, width - 1);
  const ry0 = clamp(Math.floor(Math.min(startPx.y, endPx.y) - pad), 0, height - 1);
  const rx1 = clamp(Math.ceil(Math.max(startPx.x, endPx.x) + pad), 0, width - 1);
  const ry1 = clamp(Math.ceil(Math.max(startPx.y, endPx.y) + pad), 0, height - 1);
  const rw = rx1 - rx0 + 1;
  const rh = ry1 - ry0 + 1;

  const maxSide = options.maxRoiSide ?? 420;
  const scale = Math.min(1, maxSide / Math.max(rw, rh));
  const ww = Math.max(8, Math.round(rw * scale));
  const wh = Math.max(8, Math.round(rh * scale));
  const wTotal = ww * wh;
  const sxStep = rw / ww;
  const syStep = rh / wh;

  const labL = new Float32Array(wTotal);
  const labA = new Float32Array(wTotal);
  const labB = new Float32Array(wTotal);

  for (let y = 0; y < wh; y++) {
    const sy = clamp(ry0 + Math.floor((y + 0.5) * syStep), 0, height - 1);
    const sRow = sy * width;
    const dRow = y * ww;
    for (let x = 0; x < ww; x++) {
      const sx = clamp(rx0 + Math.floor((x + 0.5) * sxStep), 0, width - 1);
      const sp = (sRow + sx) * 4;
      const [l, a, b] = rgbToLab(rgba[sp], rgba[sp + 1], rgba[sp + 2]);
      labL[dRow + x] = l;
      labA[dRow + x] = a;
      labB[dRow + x] = b;
    }
  }

  // Sobel gradient magnitude in perceptual CIELAB space
  const grad = new Float32Array(wTotal);
  let maxGrad = 1e-4;
  for (let y = 1; y < wh - 1; y++) {
    const rM = (y - 1) * ww;
    const r0 = y * ww;
    const rP = (y + 1) * ww;
    for (let x = 1; x < ww - 1; x++) {
      const gxL =
        labL[rM + x + 1] + 2 * labL[r0 + x + 1] + labL[rP + x + 1] -
        (labL[rM + x - 1] + 2 * labL[r0 + x - 1] + labL[rP + x - 1]);
      const gyL =
        labL[rP + x - 1] + 2 * labL[rP + x] + labL[rP + x + 1] -
        (labL[rM + x - 1] + 2 * labL[rM + x] + labL[rM + x + 1]);
      const gxA =
        labA[rM + x + 1] + 2 * labA[r0 + x + 1] + labA[rP + x + 1] -
        (labA[rM + x - 1] + 2 * labA[r0 + x - 1] + labA[rP + x - 1]);
      const gyA =
        labA[rP + x - 1] + 2 * labA[rP + x] + labA[rP + x + 1] -
        (labA[rM + x - 1] + 2 * labA[rM + x] + labA[rM + x + 1]);
      const gxB =
        labB[rM + x + 1] + 2 * labB[r0 + x + 1] + labB[rP + x + 1] -
        (labB[rM + x - 1] + 2 * labB[r0 + x - 1] + labB[rP + x - 1]);
      const gyB =
        labB[rP + x - 1] + 2 * labB[rP + x] + labB[rP + x + 1] -
        (labB[rM + x - 1] + 2 * labB[rM + x] + labB[rM + x + 1]);
      const g = Math.sqrt(
        gxL * gxL + gyL * gyL + 1.6 * (gxA * gxA + gyA * gyA + gxB * gxB + gyB * gyB),
      );
      grad[r0 + x] = g;
      if (g > maxGrad) maxGrad = g;
    }
  }

  // Bilateral Coastline Feature Map:
  // A true cartographic shoreline sits right on the boundary between the Ocean side (cooler/darker
  // mode near the anchors) and the Land side (warmer/brighter mode near the anchors) + high gradient!
  // This stops Livewire from taking shortcuts through interior trees, mountains, or text labels!
  const sx = clamp(Math.floor((startPx.x - rx0) / sxStep), 0, ww - 1);
  const sy = clamp(Math.floor((startPx.y - ry0) / syStep), 0, wh - 1);
  const ex = clamp(Math.floor((endPx.x - rx0) / sxStep), 0, ww - 1);
  const ey = clamp(Math.floor((endPx.y - ry0) / syStep), 0, wh - 1);

  const anchorSamples: Array<[number, number, number]> = [];
  const sampleR = Math.min(14, Math.max(5, Math.round(Math.min(ww, wh) * 0.08)));
  for (const [ax, ay] of [[sx, sy], [ex, ey]]) {
    for (let dy = -sampleR; dy <= sampleR; dy += 2) {
      const yy = clamp(ay + dy, 0, wh - 1);
      for (let dx = -sampleR; dx <= sampleR; dx += 2) {
        const xx = clamp(ax + dx, 0, ww - 1);
        const ii = yy * ww + xx;
        // Skip extreme pure black ink (<15) or pure white highlights (>95)
        if (labL[ii] >= 15 && labL[ii] <= 95) {
          anchorSamples.push([labL[ii], labA[ii], labB[ii]]);
        }
      }
    }
  }
  // Split samples into darker/cooler Ocean side (bottom 25% of lightness+warmth) vs brighter/warmer Land side (top 25%)
  anchorSamples.sort((a, b) => (a[0] + a[2] * 0.5) - (b[0] + b[2] * 0.5));
  const avgSlice = (arr: Array<[number, number, number]>): [number, number, number] => {
    let l = 0;
    let a = 0;
    let b = 0;
    for (const p of arr) {
      l += p[0];
      a += p[1];
      b += p[2];
    }
    const inv = 1 / Math.max(1, arr.length);
    return [l * inv, a * inv, b * inv];
  };
  const qCnt = Math.max(1, Math.floor(anchorSamples.length * 0.25));
  const darkSideLab = avgSlice(anchorSamples.slice(0, qCnt));
  const lightSideLab = avgSlice(anchorSamples.slice(Math.max(0, anchorSamples.length - qCnt)));
  const sideContrast = Math.sqrt(
    weightedLabDistSq(
      darkSideLab[0],
      darkSideLab[1],
      darkSideLab[2],
      lightSideLab[0],
      lightSideLab[1],
      lightSideLab[2],
      0.85,
    ),
  );
  const useBilateral = sideContrast >= 12;

  // Classify ROI pixels into dark/cool ocean-like (1) vs bright/warm land-like (2), then isolate
  // BORDER-CONNECTED trueOceanMask via 2ms BFS so interior dark trees, mountains, and text labels
  // never masquerade as ocean edges!
  const trueOceanMask = new Uint8Array(wTotal);
  const rawSide = new Uint8Array(wTotal);
  if (useBilateral) {
    for (let i = 0; i < wTotal; i++) {
      const dDark = weightedLabDistSq(
        labL[i],
        labA[i],
        labB[i],
        darkSideLab[0],
        darkSideLab[1],
        darkSideLab[2],
        0.85,
      );
      const dLight = weightedLabDistSq(
        labL[i],
        labA[i],
        labB[i],
        lightSideLab[0],
        lightSideLab[1],
        lightSideLab[2],
        0.85,
      );
      rawSide[i] = dDark <= dLight ? 1 : 2;
    }
    const qx = new Int32Array(wTotal);
    const qy = new Int32Array(wTotal);
    let head = 0;
    let tail = 0;
    const seedO = (x: number, y: number) => {
      const idx = y * ww + x;
      if (rawSide[idx] === 1 && !trueOceanMask[idx]) {
        trueOceanMask[idx] = 1;
        qx[tail] = x;
        qy[tail] = y;
        tail++;
      }
    };
    for (let x = 0; x < ww; x++) {
      seedO(x, 0);
      seedO(x, wh - 1);
    }
    for (let y = 0; y < wh; y++) {
      seedO(0, y);
      seedO(ww - 1, y);
    }
    while (head < tail) {
      const x = qx[head];
      const y = qy[head];
      head++;
      if (x > 0) seedO(x - 1, y);
      if (x + 1 < ww) seedO(x + 1, y);
      if (y > 0) seedO(x, y - 1);
      if (y + 1 < wh) seedO(x, y + 1);
    }
  }

  // Normalize robustly so one bright sparkle doesn't crush coastal gradient contrast
  const normScale = Math.max(1e-3, maxGrad * 0.58);
  const edgeWeight = options.edgeWeight ?? 4.5;
  const inkWeight = options.inkWeight ?? 0.5;
  const pixCost = new Float32Array(wTotal);

  for (let y = 0; y < wh; y++) {
    const r0 = y * ww;
    for (let x = 0; x < ww; x++) {
      const i = r0 + x;
      const ng = clamp(grad[i] / normScale, 0, 1);
      const invEdge = 1 - ng;
      const normLight = clamp(labL[i] / 100, 0, 1);

      let bilateralPenalty = 0;
      if (useBilateral) {
        // True shoreline touches BOTH border-connected trueOceanMask (1) AND non-ocean landmass (0)!
        let hasOcean = false;
        let hasLand = false;
        const y0 = Math.max(0, y - 2);
        const y1 = Math.min(wh - 1, y + 2);
        const x0 = Math.max(0, x - 2);
        const x1 = Math.min(ww - 1, x + 2);
        for (let yy = y0; yy <= y1; yy++) {
          const rr = yy * ww;
          for (let xx = x0; xx <= x1; xx++) {
            if (trueOceanMask[rr + xx]) hasOcean = true;
            else hasLand = true;
          }
          if (hasOcean && hasLand) break;
        }
        // Strongly penalize cutting deep into interior forests or open sea where only 1 side is present,
        // so Livewire hugs curved headlands/bays tightly while still bridging short 10-15px coastal labels!
        bilateralPenalty = hasOcean && hasLand ? 0 : 22.0;
      }

      pixCost[i] =
        0.12 + edgeWeight * invEdge * invEdge + inkWeight * normLight + bilateralPenalty;
    }
  }
  const startIdx = sy * ww + sx;
  const endIdx = ey * ww + ex;

  const gScore = new Float32Array(wTotal);
  gScore.fill(1e30);
  const parent = new Int32Array(wTotal);
  parent.fill(-1);
  const closed = new Uint8Array(wTotal);

  const heap = new MinHeap(4096);
  gScore[startIdx] = 0;
  heap.push(Math.hypot(ex - sx, ey - sy) * 0.14, startIdx);

  const DX = [-1, 1, 0, 0, -1, 1, -1, 1];
  const DY = [0, 0, -1, 1, -1, -1, 1, 1];
  const STEP = [1, 1, 1, 1, 1.41421356, 1.41421356, 1.41421356, 1.41421356];

  while (heap.length > 0) {
    const u = heap.pop();
    if (u === endIdx) break;
    if (closed[u]) continue;
    closed[u] = 1;
    const ux = u % ww;
    const uy = (u - ux) / ww;
    const gu = gScore[u];

    for (let k = 0; k < 8; k++) {
      const nx = ux + DX[k];
      const ny = uy + DY[k];
      if (nx < 0 || nx >= ww || ny < 0 || ny >= wh) continue;
      const v = ny * ww + nx;
      if (closed[v]) continue;
      const candG = gu + STEP[k] * pixCost[v];
      if (candG < gScore[v]) {
        gScore[v] = candG;
        parent[v] = u;
        const hEst = Math.hypot(ex - nx, ey - ny) * 0.14;
        heap.push(candG + hEst, v);
      }
    }
  }

  if (parent[endIdx] === -1 && startIdx !== endIdx) {
    return [startPx, endPx];
  }

  const rev: Point2D[] = [];
  let cur = endIdx;
  while (cur !== -1) {
    const cx = cur % ww;
    const cy = (cur - cx) / ww;
    rev.push({ x: rx0 + (cx + 0.5) * sxStep, y: ry0 + (cy + 0.5) * syStep });
    if (cur === startIdx) break;
    cur = parent[cur];
  }
  rev.reverse();
  if (rev.length < 2) return [startPx, endPx];
  rev[0] = startPx;
  rev[rev.length - 1] = endPx;

  const smoothed = smoothPolyline3Pt(rev, 2, false);
  return simplifyPolylineRdp(smoothed, options.simplifyPx ?? 1.6);
}

// ---------------------------------------------------------------------------
// On-Canvas Magic Trace River Wand (Occlusion-Jumping Geodesic A* + 1-Click Auto)
// ---------------------------------------------------------------------------

/**
 * Samples the most likely painted river pixel inside a small patch around a user click
 * (picks the coolest/darkest water-like pixel rather than bright parchment if clicked 2px off-center!).
 */
function sampleRiverSeedInPatch(
  rgba: Uint8Array | Uint8ClampedArray,
  w: number,
  h: number,
  px: Point2D,
  patchR = 3,
): { r: number; g: number; b: number; lab: [number, number, number] } {
  const cx = clamp(Math.round(px.x), 0, w - 1);
  const cy = clamp(Math.round(px.y), 0, h - 1);
  // First estimate surrounding land reference from a 12px ring
  let ringL = 0;
  let ringN = 0;
  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    const rx = clamp(Math.round(cx + Math.cos(ang) * 12), 0, w - 1);
    const ry = clamp(Math.round(cy + Math.sin(ang) * 12), 0, h - 1);
    const p = (ry * w + rx) * 4;
    const [l] = rgbToLab(rgba[p], rgba[p + 1], rgba[p + 2]);
    ringL += l;
    ringN++;
  }
  const avgRingL = ringN > 0 ? ringL / ringN : 65;

  // Pick the pixel within patchR whose luminance sits cleanly below bright parchment (excluding pure black ink <18)
  let bestScore = -1e9;
  let bestRgb = { r: rgba[(cy * w + cx) * 4], g: rgba[(cy * w + cx) * 4 + 1], b: rgba[(cy * w + cx) * 4 + 2] };
  let bestLab = rgbToLab(bestRgb.r, bestRgb.g, bestRgb.b);

  for (let dy = -patchR; dy <= patchR; dy++) {
    const y = clamp(cy + dy, 0, h - 1);
    for (let dx = -patchR; dx <= patchR; dx++) {
      const x = clamp(cx + dx, 0, w - 1);
      const p = (y * w + x) * 4;
      const r = rgba[p];
      const g = rgba[p + 1];
      const b = rgba[p + 2];
      const lab = rgbToLab(r, g, b);
      // Prefer lower lightness than surrounding land + cooler/bluer/teal chroma (lower a*, lower b*) + closeness to click
      const darkDiff = avgRingL - lab[0];
      const coolBias = -lab[1] * 0.45 - lab[2] * 0.45;
      const distPen = Math.hypot(dx, dy) * 1.4;
      const score = darkDiff * 0.75 + coolBias - distPen - (lab[0] < 16 ? 25 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestRgb = { r, g, b };
        bestLab = lab;
      }
    }
  }
  return { ...bestRgb, lab: bestLab };
}

function solveRiverSegmentAStar(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  startPx: Point2D,
  endPx: Point2D,
  tol: number,
  maxRoiSide: number,
): {
  ptsPx: Point2D[];
  widthsPx: number[];
  waterHex: string;
} {
  const dist = Math.hypot(endPx.x - startPx.x, endPx.y - startPx.y);
  if (dist < 2) {
    const s = sampleRiverSeedInPatch(rgba, width, height, startPx, 2);
    return { ptsPx: [startPx, endPx], widthsPx: [3, 6], waterHex: rgbToHex(s.r, s.g, s.b) };
  }

  const seedA = sampleRiverSeedInPatch(rgba, width, height, startPx, 3);
  const seedB = sampleRiverSeedInPatch(rgba, width, height, endPx, 3);
  const riverLabs: Array<[number, number, number]> = [
    seedA.lab,
    seedB.lab,
    [
      (seedA.lab[0] + seedB.lab[0]) * 0.5,
      (seedA.lab[1] + seedB.lab[1]) * 0.5,
      (seedA.lab[2] + seedB.lab[2]) * 0.5,
    ],
  ];

  // Sample surrounding non-river land swatches around start/end so parchment gets strongly penalized
  const landLabs: Array<[number, number, number]> = [];
  for (const anchor of [startPx, endPx]) {
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const lx = clamp(Math.round(anchor.x + Math.cos(ang) * 16), 0, width - 1);
      const ly = clamp(Math.round(anchor.y + Math.sin(ang) * 16), 0, height - 1);
      const p = (ly * width + lx) * 4;
      const lab = rgbToLab(rgba[p], rgba[p + 1], rgba[p + 2]);
      const dToRiv = Math.min(
        Math.sqrt(weightedLabDistSq(lab[0], lab[1], lab[2], seedA.lab[0], seedA.lab[1], seedA.lab[2], 0.7)),
        Math.sqrt(weightedLabDistSq(lab[0], lab[1], lab[2], seedB.lab[0], seedB.lab[1], seedB.lab[2], 0.7)),
      );
      if (dToRiv > 12) landLabs.push(lab);
    }
  }

  const pad = Math.max(36, Math.round(dist * 0.36));
  const rx0 = clamp(Math.floor(Math.min(startPx.x, endPx.x) - pad), 0, width - 1);
  const ry0 = clamp(Math.floor(Math.min(startPx.y, endPx.y) - pad), 0, height - 1);
  const rx1 = clamp(Math.ceil(Math.max(startPx.x, endPx.x) + pad), 0, width - 1);
  const ry1 = clamp(Math.ceil(Math.max(startPx.y, endPx.y) + pad), 0, height - 1);
  const rw = rx1 - rx0 + 1;
  const rh = ry1 - ry0 + 1;

  const scale = Math.min(1, maxRoiSide / Math.max(rw, rh));
  const ww = Math.max(8, Math.round(rw * scale));
  const wh = Math.max(8, Math.round(rh * scale));
  const wTotal = ww * wh;
  const sxStep = rw / ww;
  const syStep = rh / wh;

  const labL = new Float32Array(wTotal);
  const labA = new Float32Array(wTotal);
  const labB = new Float32Array(wTotal);
  for (let y = 0; y < wh; y++) {
    const sy = clamp(ry0 + Math.floor((y + 0.5) * syStep), 0, height - 1);
    const sRow = sy * width;
    const dRow = y * ww;
    for (let x = 0; x < ww; x++) {
      const sx = clamp(rx0 + Math.floor((x + 0.5) * sxStep), 0, width - 1);
      const sp = (sRow + sx) * 4;
      const [l, a, b] = rgbToLab(rgba[sp], rgba[sp + 1], rgba[sp + 2]);
      labL[dRow + x] = l;
      labA[dRow + x] = a;
      labB[dRow + x] = b;
    }
  }

  // Local mean lightness (radius 5px box blur) to reward darker painted river channels & banks
  const lU8 = new Uint8Array(wTotal);
  for (let i = 0; i < wTotal; i++) lU8[i] = clamp(Math.round(labL[i] * 2.55), 0, 255);
  const localMeanL = boxBlurU8(lU8, ww, wh, 5);

  const invTol = 1 / Math.max(10, tol);
  const pixCost = new Float32Array(wTotal);
  const isRiverLike = new Uint8Array(wTotal);
  const minRivL = Math.min(seedA.lab[0], seedB.lab[0]);

  for (let i = 0; i < wTotal; i++) {
    const l = labL[i];
    const a = labA[i];
    const b = labB[i];

    let minRivSq = 1e12;
    for (let s = 0; s < riverLabs.length; s++) {
      const rl = riverLabs[s];
      const d = weightedLabDistSq(l, a, b, rl[0], rl[1], rl[2], 0.72);
      if (d < minRivSq) minRivSq = d;
    }
    const minRiv = Math.sqrt(minRivSq);
    const normErr = minRiv * invTol;
    if (minRiv <= tol * 1.1) isRiverLike[i] = 1;

    // Penalize bright parchment / matching nearby land pixels
    let landPen = 0;
    if (landLabs.length > 0) {
      let minLandSq = 1e12;
      for (let s = 0; s < landLabs.length; s++) {
        const ll = landLabs[s];
        const d = weightedLabDistSq(l, a, b, ll[0], ll[1], ll[2], 0.72);
        if (d < minLandSq) minLandSq = d;
      }
      const minLand = Math.sqrt(minLandSq);
      if (minLand < 14) {
        landPen = (1 - minLand / 14) * 4.2;
      }
    }

    // Reward pixels sitting in a gentle dark channel trough, while penalizing jet-black forest/text shadows
    const meanL = localMeanL[i] / 2.55;
    const valleyDip = l >= minRivL - 16 ? clamp((meanL - l) / 22, 0, 1) : 0;
    const tooDarkPen = l < minRivL - 18 ? 1.8 : 0;

    // Cap high occlusion penalty gently so A* bridges 15-25px labels/bridges without detouring into forests!
    const cappedColorCost = Math.min(11.0, normErr * normErr * 3.1);
    pixCost[i] = Math.max(0.08, 0.14 + cappedColorCost + landPen + tooDarkPen - valleyDip * 0.36);
  }

  const sx = clamp(Math.floor((startPx.x - rx0) / sxStep), 0, ww - 1);
  const sy = clamp(Math.floor((startPx.y - ry0) / syStep), 0, wh - 1);
  const ex = clamp(Math.floor((endPx.x - rx0) / sxStep), 0, ww - 1);
  const ey = clamp(Math.floor((endPx.y - ry0) / syStep), 0, wh - 1);
  const startIdx = sy * ww + sx;
  const endIdx = ey * ww + ex;

  const gScore = new Float32Array(wTotal);
  gScore.fill(1e30);
  const parent = new Int32Array(wTotal);
  parent.fill(-1);
  const closed = new Uint8Array(wTotal);
  const heap = new MinHeap(4096);
  gScore[startIdx] = 0;
  heap.push(Math.hypot(ex - sx, ey - sy) * 0.08, startIdx);

  const DX = [-1, 1, 0, 0, -1, 1, -1, 1];
  const DY = [0, 0, -1, 1, -1, -1, 1, 1];
  const STEP = [1, 1, 1, 1, 1.41421356, 1.41421356, 1.41421356, 1.41421356];

  while (heap.length > 0) {
    const u = heap.pop();
    if (u === endIdx) break;
    if (closed[u]) continue;
    closed[u] = 1;
    const ux = u % ww;
    const uy = (u - ux) / ww;
    const gu = gScore[u];

    for (let k = 0; k < 8; k++) {
      const nx = ux + DX[k];
      const ny = uy + DY[k];
      if (nx < 0 || nx >= ww || ny < 0 || ny >= wh) continue;
      const v = ny * ww + nx;
      if (closed[v]) continue;
      const candG = gu + STEP[k] * pixCost[v];
      if (candG < gScore[v]) {
        gScore[v] = candG;
        parent[v] = u;
        const hEst = Math.hypot(ex - nx, ey - ny) * 0.08;
        heap.push(candG + hEst, v);
      }
    }
  }

  const rawWork: Array<[number, number]> = [];
  if (parent[endIdx] !== -1 || startIdx === endIdx) {
    let cur = endIdx;
    while (cur !== -1) {
      const cx = cur % ww;
      const cy = (cur - cx) / ww;
      rawWork.push([cx, cy]);
      if (cur === startIdx) break;
      cur = parent[cur];
    }
    rawWork.reverse();
  }

  if (rawWork.length < 2) {
    return {
      ptsPx: [startPx, endPx],
      widthsPx: [3, 6],
      waterHex: rgbToHex(seedB.r, seedB.g, seedB.b),
    };
  }

  // Measure cross-section river width in source pixels along 10 evenly spaced stations
  const widthsPx: number[] = [];
  const stationCount = Math.min(10, rawWork.length);
  for (let s = 0; s < stationCount; s++) {
    const idx = Math.floor((s / Math.max(1, stationCount - 1)) * (rawWork.length - 1));
    const i0 = Math.max(0, idx - 2);
    const i1 = Math.min(rawWork.length - 1, idx + 2);
    const tx = rawWork[i1][0] - rawWork[i0][0];
    const ty = rawWork[i1][1] - rawWork[i0][1];
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl;
    const ny = tx / tl;
    let span = 1;
    for (const sign of [-1, 1]) {
      for (let step = 1; step <= 14; step++) {
        const px = Math.round(rawWork[idx][0] + nx * sign * step);
        const py = Math.round(rawWork[idx][1] + ny * sign * step);
        if (px < 0 || px >= ww || py < 0 || py >= wh) break;
        if (isRiverLike[py * ww + px]) span++;
        else break;
      }
    }
    widthsPx.push(span * ((sxStep + syStep) * 0.5));
  }

  const ptsPx = rawWork.map(([cx, cy]) => ({
    x: rx0 + (cx + 0.5) * sxStep,
    y: ry0 + (cy + 0.5) * syStep,
  }));
  ptsPx[0] = startPx;
  ptsPx[ptsPx.length - 1] = endPx;

  return {
    ptsPx,
    widthsPx,
    waterHex: rgbToHex(
      (seedA.r + seedB.r) * 0.5,
      (seedA.g + seedB.g) * 0.5,
      (seedA.b + seedB.b) * 0.5,
    ),
  };
}

/**
 * Magic Trace River Wand Solver:
 *   - `mode: "guided"` (2-Click Spring -> Mouth + optional mid waypoints): Geodesic A* river pathfinder
 *     that hugs painted rivers and jumps 15-25px bridges, trees, roads, and labels cleanly!
 *   - `mode: "auto_single"` (1-Click Auto-Follow): Local CIELAB flood around the clicked river + Zhang-Suen thinning.
 */
export function traceRiverOnRaster(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  startPx: Point2D,
  endPx: Point2D | null,
  options: MagicRiverTraceOptions,
): MagicRiverTraceResult | null {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const tol = options.toleranceDeltaE ?? 18;
  const maxRoiSide = options.maxRoiSide ?? 520;

  if (options.mode === "auto_single" || !endPx) {
    const seed = sampleRiverSeedInPatch(rgba, width, height, startPx, 3);
    const maxR = Math.round(Math.max(width, height) * 0.35);
    const rx0 = clamp(Math.round(startPx.x) - maxR, 0, width - 1);
    const ry0 = clamp(Math.round(startPx.y) - maxR, 0, height - 1);
    const rx1 = clamp(Math.round(startPx.x) + maxR, 0, width - 1);
    const ry1 = clamp(Math.round(startPx.y) + maxR, 0, height - 1);
    const rw = rx1 - rx0 + 1;
    const rh = ry1 - ry0 + 1;
    const scale = Math.min(1, maxRoiSide / Math.max(rw, rh));
    const ww = Math.max(8, Math.round(rw * scale));
    const wh = Math.max(8, Math.round(rh * scale));
    const sxStep = rw / ww;
    const syStep = rh / wh;
    const wTotal = ww * wh;

    const matchMask = new Uint8Array(wTotal);
    const tolSq = tol * tol;
    for (let y = 0; y < wh; y++) {
      const sy = clamp(ry0 + Math.floor((y + 0.5) * syStep), 0, height - 1);
      const sRow = sy * width;
      const dRow = y * ww;
      for (let x = 0; x < ww; x++) {
        const sx = clamp(rx0 + Math.floor((x + 0.5) * sxStep), 0, width - 1);
        const sp = (sRow + sx) * 4;
        const [l, a, b] = rgbToLab(rgba[sp], rgba[sp + 1], rgba[sp + 2]);
        if (weightedLabDistSq(l, a, b, seed.lab[0], seed.lab[1], seed.lab[2], 0.72) <= tolSq) {
          matchMask[dRow + x] = 1;
        }
      }
    }
    const closed = morphClose(matchMask, ww, wh, 1);
    const swx = clamp(Math.floor((startPx.x - rx0) / sxStep), 0, ww - 1);
    const swy = clamp(Math.floor((startPx.y - ry0) / syStep), 0, wh - 1);
    // Find nearest matched pixel within 4px if exact click fell on dark bank
    let seedX = swx;
    let seedY = swy;
    if (!closed[swy * ww + swx]) {
      let bestD = 999;
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const nx = clamp(swx + dx, 0, ww - 1);
          const ny = clamp(swy + dy, 0, wh - 1);
          if (closed[ny * ww + nx] && dx * dx + dy * dy < bestD) {
            bestD = dx * dx + dy * dy;
            seedX = nx;
            seedY = ny;
          }
        }
      }
    }
    if (!closed[seedY * ww + seedX]) return null;

    const vis = new Uint8Array(wTotal);
    const compX = new Int32Array(wTotal);
    const compY = new Int32Array(wTotal);
    const qx = new Int32Array(wTotal);
    const qy = new Int32Array(wTotal);
    let head = 0;
    let tail = 0;
    let cLen = 0;
    vis[seedY * ww + seedX] = 1;
    qx[tail] = seedX;
    qy[tail] = seedY;
    tail++;

    while (head < tail && cLen < 32000) {
      const x = qx[head];
      const y = qy[head];
      head++;
      compX[cLen] = x;
      compY[cLen] = y;
      cLen++;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= wh) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= ww) continue;
          const ni = ny * ww + nx;
          if (closed[ni] && !vis[ni]) {
            vis[ni] = 1;
            qx[tail] = nx;
            qy[tail] = ny;
            tail++;
          }
        }
      }
    }
    if (cLen < 12) return null;
    const skel = zhangSuenThinComponent(compX, compY, cLen);
    const branches = decomposeSkeletonBranches(skel, 10);
    if (branches.length === 0) return null;
    const main = branches[0].map(([x, y]) => ({
      x: rx0 + (x + 0.5) * sxStep,
      y: ry0 + (y + 0.5) * syStep,
    }));
    const sm = smoothPolyline3Pt(main, 2, false);
    const simp = simplifyPolylineRdp(sm, Math.max(1.5, width * 0.0012));
    return {
      pointsPx: simp,
      startWidthPx: Math.max(2, width * 0.0011),
      endWidthPx: Math.max(5, width * 0.0038),
      sampledWaterHex: rgbToHex(seed.r, seed.g, seed.b),
      sampledBankHex: "#2B2014",
      elapsedMs:
        Math.round(((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0) * 10) /
        10,
    };
  }

  // Guided multi-waypoint A* river trace (Spring -> [optional midpoints] -> Mouth)
  const anchors: Point2D[] = [startPx, ...(options.waypointsPx ?? []), endPx];
  const combinedPts: Point2D[] = [];
  const allWidths: number[] = [];
  let waterHex = "#4E6868";

  for (let s = 0; s < anchors.length - 1; s++) {
    const seg = solveRiverSegmentAStar(
      rgba,
      width,
      height,
      anchors[s],
      anchors[s + 1],
      tol,
      maxRoiSide,
    );
    waterHex = seg.waterHex;
    allWidths.push(...seg.widthsPx);
    if (s === 0) combinedPts.push(...seg.ptsPx);
    else combinedPts.push(...seg.ptsPx.slice(1));
  }

  const sm = smoothPolyline3Pt(combinedPts, 2, false);
  const rdpPx = Math.max(1.2, width * 0.001);
  let simp = simplifyPolylineRdp(sm, rdpPx);
  if (simp.length === 2) {
    simp = [
      simp[0],
      { x: (simp[0].x + simp[1].x) * 0.5, y: (simp[0].y + simp[1].y) * 0.5 },
      simp[1],
    ];
  }

  const headHalf = allWidths.slice(0, Math.max(1, Math.floor(allWidths.length * 0.35)));
  const tailHalf = allWidths.slice(Math.max(0, Math.floor(allWidths.length * 0.65)));
  const avg = (arr: number[], fb: number) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : fb;
  const startWidthPx = clamp(avg(headHalf, width * 0.0012), width * 0.0006, width * 0.0025);
  const endWidthPx = clamp(
    Math.max(startWidthPx * 1.6, avg(tailHalf, width * 0.004)),
    width * 0.002,
    width * 0.007,
  );

  return {
    pointsPx: simp,
    startWidthPx,
    endWidthPx,
    sampledWaterHex: waterHex,
    sampledBankHex: "#2B2014",
    elapsedMs:
      Math.round(((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0) * 10) /
      10,
  };
}

// ---------------------------------------------------------------------------
// World Mask Patching Utilities (Undo/Redo-Safe Heightmap & Lake Stampers)
// ---------------------------------------------------------------------------

function pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Stamps a closed world-space polygon directly into `world.heightmapB64` (Raise Land / Carve Ocean)
 * or `world.freshwaterB64` (Stamp Lake / Erase Lake) with optional smooth anti-aliased edge feathering!
 */
export function applyPolygonPatchToWorldMasks(
  world: WorldMapData,
  canvasWCells: number,
  canvasHCells: number,
  polygonCells: Point2D[],
  action: WorldMaskPatchAction,
  featherPx = 1,
): { heightmapB64: string; freshwaterB64?: string; modifiedCells: number } {
  const { gridW, gridH } = world;
  const total = gridW * gridH;
  const hm = decodeMaskB64(world.heightmapB64, total);
  const fw = world.freshwaterB64
    ? decodeMaskB64(world.freshwaterB64, total)
    : new Uint8Array(total);

  if (polygonCells.length < 3) {
    return { heightmapB64: world.heightmapB64, freshwaterB64: world.freshwaterB64, modifiedCells: 0 };
  }

  let minX = polygonCells[0].x;
  let maxX = polygonCells[0].x;
  let minY = polygonCells[0].y;
  let maxY = polygonCells[0].y;
  for (const pt of polygonCells) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  const gx0 = clamp(Math.floor((minX / canvasWCells) * gridW) - featherPx - 2, 0, gridW - 1);
  const gx1 = clamp(Math.ceil((maxX / canvasWCells) * gridW) + featherPx + 2, 0, gridW - 1);
  const gy0 = clamp(Math.floor((minY / canvasHCells) * gridH) - featherPx - 2, 0, gridH - 1);
  const gy1 = clamp(Math.ceil((maxY / canvasHCells) * gridH) + featherPx + 2, 0, gridH - 1);
  const rw = gx1 - gx0 + 1;
  const rh = gy1 - gy0 + 1;

  // Rasterize with 2x2 sub-pixel supersampling for crisp anti-aliased coastal edges!
  const patch = new Uint8Array(rw * rh);
  for (let y = 0; y < rh; y++) {
    const gy = gy0 + y;
    for (let x = 0; x < rw; x++) {
      const gx = gx0 + x;
      let hits = 0;
      for (const oy of [0.25, 0.75]) {
        const wy = ((gy + oy) / gridH) * canvasHCells;
        for (const ox of [0.25, 0.75]) {
          const wx = ((gx + ox) / gridW) * canvasWCells;
          if (pointInPolygon(wx, wy, polygonCells)) hits++;
        }
      }
      patch[y * rw + x] = Math.round((hits / 4) * 255);
    }
  }

  const soft = featherPx > 0 ? boxBlurU8(patch, rw, rh, clamp(Math.round(featherPx), 1, 3)) : patch;
  let modified = 0;

  for (let y = 0; y < rh; y++) {
    const gy = gy0 + y;
    const gRow = gy * gridW;
    const pRow = y * rw;
    for (let x = 0; x < rw; x++) {
      const alpha = soft[pRow + x] / 255;
      if (alpha <= 0.02) continue;
      const idx = gRow + gx0 + x;
      if (action === "raise_land") {
        const target = 212;
        const next = Math.round(hm[idx] + (target - hm[idx]) * alpha);
        if (next > hm[idx]) {
          hm[idx] = next;
          modified++;
        }
      } else if (action === "carve_ocean") {
        const target = 42;
        const next = Math.round(hm[idx] + (target - hm[idx]) * alpha);
        if (next < hm[idx]) {
          hm[idx] = next;
          if (next < world.seaLevel) fw[idx] = 0;
          modified++;
        }
      } else if (action === "stamp_lake") {
        if (hm[idx] >= Math.max(96, world.seaLevel - 16)) {
          const next = Math.max(fw[idx], Math.round(255 * alpha));
          if (next !== fw[idx]) {
            fw[idx] = next;
            modified++;
          }
        }
      } else if (action === "erase_lake") {
        const next = Math.round(fw[idx] * (1 - alpha));
        if (next !== fw[idx]) {
          fw[idx] = next;
          modified++;
        }
      }
    }
  }

  let hasAnyFw = false;
  for (let i = 0; i < total; i++) {
    if (fw[i] > 16) {
      hasAnyFw = true;
      break;
    }
  }

  return {
    heightmapB64: encodeMaskB64(hm),
    freshwaterB64: hasAnyFw ? encodeMaskB64(fw) : undefined,
    modifiedCells: modified,
  };
}

// ---------------------------------------------------------------------------
// Complete Editable World Atlas Builder from Extracted Raw Image
// ---------------------------------------------------------------------------

export interface BuildImageAtlasDocOptions {
  fileName: string;
  originalWidthPx: number;
  originalHeightPx: number;
  extracted: AtlasExtractResult;
  /** Optional land-clipped source artwork data URL (`biomeRasterB64`) */
  biomeRasterB64?: string;
  /** Optional auto-calibrated 1:1 Reference Overlay attached to the imported document */
  referenceOverlay?: ReferenceImageOverlay;
  themeId?: string;
}

export function buildWorldAtlasDocumentFromImage(opts: BuildImageAtlasDocOptions): DcMapDocument {
  const { extracted, fileName } = opts;
  const baseTheme = getWorldThemeById(opts.themeId ?? "parchment_atlas");
  const theme = {
    ...baseTheme,
    oceanShallowHex: extracted.palette.oceanHex,
    oceanDeepHex: extracted.palette.oceanDeepHex,
    freshwaterColorHex: extracted.palette.freshwaterHex,
    coastlineInkHex: extracted.palette.bankInkHex,
  };

  const cleanTitle =
    fileName
      .replace(/\.(jpe?g|png|webp|bmp)$/i, "")
      .replace(/[_]+/g, " ")
      .trim() || "Imported Image Atlas";

  const now = new Date().toISOString();
  const layers: MapLayer[] = [
    {
      id: "layer-img-symbols",
      name: "Mountains, Forests & Settlements",
      kind: "objects",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-world",
      objects: [],
    },
    {
      id: "layer-img-dm-notes",
      name: "DM Campaign Notes",
      kind: "dm_notes",
      visible: true,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-world",
      dmNotes: [],
    },
  ];

  return {
    schemaVersion: "1.0.0",
    id: `map-img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode: "world",
    meta: {
      title: `${cleanTitle} (Vectorized Atlas)`,
      author: "Image Map Vectorizer · Dice Chaos Compass",
      createdAt: now,
      updatedAt: now,
    },
    canvas: {
      widthCells: extracted.canvasWCells,
      heightCells: extracted.canvasHCells,
      ppi: 128,
      baseTerrainAssetId:
        theme.landTextureAssetId || "world-atlas-cc0/textures/hq_antique_vellum_paper.jpg",
      grid: {
        type: "none",
        visible: false,
        colorHex: theme.coastlineInkHex,
        opacity: 0.16,
      },
    },
    levels: [
      {
        id: "lvl-world",
        shortCode: "MAP",
        name: "World Surface",
        kind: "ground",
        elevationFt: 0,
        visible: true,
      },
    ],
    activeLevelId: "lvl-world",
    layers,
    activeLayerId: "layer-img-symbols",
    lighting: {
      enabled: false,
      activePresetId: "day",
      ambientColorHex: "#FFFDF6",
      ambientIntensity: 1,
      shadowSoftness: 0.35,
      presets: [
        { id: "day", name: "Daylight Atlas", ambientColorHex: "#FFFDF6", ambientIntensity: 1 },
      ],
    },
    referenceOverlay: opts.referenceOverlay,
    world: {
      themeId: theme.id,
      theme,
      gridW: extracted.gridW,
      gridH: extracted.gridH,
      heightmapB64: extracted.heightmapB64,
      freshwaterB64: extracted.freshwaterB64,
      biomeRasterB64: opts.biomeRasterB64,
      seaLevel: 128,
      seed: 4201,
      coastlineRoughness: 0.12,
      biomeStrokes: [],
      rivers: extracted.rivers,
      trails: [],
      regions: [],
      labels: [],
      subMapPins: [],
      overlays: {
        compass: {
          visible: false,
          x: 5.5,
          y: extracted.canvasHCells - 5.5,
          scale: 1,
          assetId: "world-atlas-cc0/cartography/cart_compass_starburst_01.png",
          rotationDeg: 0,
          showRhumbLines: false,
          rhumbOpacity: 0.12,
        },
        scaleBar: {
          visible: true,
          x: 8,
          y: extracted.canvasHCells - 3.5,
          unit: "miles",
          milesPerCell: 25,
          segments: 4,
          style: "classic",
        },
        grid: {
          style: "none",
          cellSizeCells: 2,
          opacity: 0.16,
          colorHex: theme.coastlineInkHex,
          showCoords: false,
        },
        frame: {
          style: "stepped_ivory",
          colorHex: "#ECE1C5",
          widthPx: 3,
        },
        travelMode: "horse",
      },
    },
  };
}
