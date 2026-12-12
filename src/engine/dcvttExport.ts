import { APP_VERSION } from "@/engine/appVersion";
import { computeCaveGeometry } from "@/engine/caveEngine";
import { collectDocumentDmNotes } from "@/engine/dmNoteMeta";
import { computeTvCalibration, cutWallSegmentsForPortals } from "@/engine/geometry";
import { getWorldDataForLevel } from "@/engine/layerMeta";
import { buildZipBytes, type ZipInputEntry } from "@/engine/zipArchive";
import type {
  DcMapDocument,
  DmNoteBadge,
  GridType,
  LevelKind,
  MapCellScaleUnit,
  MapLevel,
  MapMode,
  Point2D,
  VaultAsset,
  WorldGridStyle,
  WorldLabelCategory,
  WorldSubMapPinTargetKind,
  WorldTravelMode,
} from "@/types/map";

export const DCVTT_FORMAT_ID = "dcvtt";
export const DCVTT_SCHEMA_VERSION = "1.0.0";
export const DCVTT_GENERATOR_VERSION = APP_VERSION;

export type DcvttImageFormat = "webp" | "png";
export type DcvttPlateMode = "separate" | "stacked";

export interface DcvttExportOptions {
  /** Binary plate image format stored inside the .dcvtt archive ("webp" is ~80-85% smaller). */
  imageFormat: DcvttImageFormat;
  /** "separate" renders transparent alpha upper/roof/sky floors; "stacked" composites lower floors underneath. */
  plateMode: DcvttPlateMode;
  /** Include per-floor portal-carved VTT walls, doors/windows/gates, and dynamic lights. */
  includeVtt: boolean;
  /** Include structured per-floor DM Note pins (title, body, readAloud, badges, numbers, Wiki-Links). */
  includeDmNotes: boolean;
  /** Also render & pack a daylight-lit alternate plate for each floor when enabled. */
  includeDaylight: boolean;
  /** Also pack a pre-baked DM reference plate (with DM traps/pins/VTT overlay rasterized) per floor. */
  includeDmReferencePlates: boolean;
  /** Optionally embed the editable <MapName>.dcmap source JSON inside source/ for single-file archiving. */
  includeSourceDcmap: boolean;
}

export const DEFAULT_DCVTT_OPTIONS: DcvttExportOptions = {
  imageFormat: "webp",
  plateMode: "separate",
  includeVtt: true,
  includeDmNotes: true,
  includeDaylight: false,
  includeDmReferencePlates: false,
  includeSourceDcmap: false,
};

export interface DcvttWallSegment {
  a: Point2D;
  b: Point2D;
  blocksLight: boolean;
  blocksMove: boolean;
  source: "wall" | "cave";
}

export interface DcvttPortal {
  id: string;
  kind: "door" | "gate" | "window" | "hatch";
  position: Point2D;
  bounds: [Point2D, Point2D];
  rotationRad: number;
  widthCells: number;
  closed: boolean;
  locked: boolean;
  blocksLightWhenClosed: boolean;
  swingInvert?: boolean;
  hingeFlip?: boolean;
}

export interface DcvttLight {
  id: string;
  name: string;
  position: Point2D;
  range: number;
  intensity: number;
  colorHex: string;
  castShadows: boolean;
  coneAngleDeg: number;
  directionRad: number;
  flicker: boolean;
}

export interface DcvttDmNote {
  id: string;
  pinNumber: number;
  floorNumber: number;
  x: number;
  y: number;
  badge: DmNoteBadge;
  title: string;
  body: string;
  readAloud?: string;
  aliases?: string[];
  tags?: string[];
  colorHex: string;
  revealedToPlayers: boolean;
  linkedDocId?: string;
}

export interface DcvttLevelEntry {
  id: string;
  order: number;
  shortCode: string;
  name: string;
  kind: LevelKind;
  elevationFt: number;
  elevationTopFt: number;
  isTransparent: boolean;
  defaultVisible: boolean;
  accentColorHex?: string;
  images: {
    player: string;
    daylight?: string;
    dmReference?: string;
    ghost?: string;
  };
  vtt?: {
    walls: DcvttWallSegment[];
    portals: DcvttPortal[];
    lights: DcvttLight[];
  };
  dmNotes?: DcvttDmNote[];
}

export interface DcvttWorldMeta {
  themeId: string;
  scaleBar?: {
    unit: "miles" | "km" | "leagues";
    milesPerCell: number;
  };
  travelMode?: WorldTravelMode;
  travelCustomMilesPerDay?: number;
  subMapPins: Array<{
    id: string;
    label: string;
    x: number;
    y: number;
    targetKind: WorldSubMapPinTargetKind;
    targetDocId?: string;
    linkedDocTitle?: string;
    colorHex: string;
    levelId?: string;
    notes?: string;
    aliases?: string[];
  }>;
  labels: Array<{
    id: string;
    text: string;
    x: number;
    y: number;
    category: WorldLabelCategory;
    dmOnly: boolean;
    levelId?: string;
  }>;
}

export interface DcvttManifestV1 {
  format: typeof DCVTT_FORMAT_ID;
  schemaVersion: typeof DCVTT_SCHEMA_VERSION;
  generator: {
    app: "Dice Chaos Compass";
    version: string;
    exportedAt: string;
  };
  id: string;
  mode: MapMode;
  title: string;
  author: string;
  thumbnail: string;
  plateMode: DcvttPlateMode;
  imageFormat: DcvttImageFormat;
  sourceDcmap?: string;
  canvas: {
    widthCells: number;
    heightCells: number;
    pixelWidth: number;
    pixelHeight: number;
    pixelsPerCell: number;
    cellScaleValue: number;
    cellScaleUnit: MapCellScaleUnit;
    grid: {
      baked: boolean;
      type: GridType | WorldGridStyle;
      colorHex: string;
      opacity: number;
    };
    tvCalibration?: {
      diagonalInches: number;
      resolutionWidth: number;
      resolutionHeight: number;
      exactPpi: number;
    };
  };
  lighting: DcMapDocument["lighting"];
  activeLevelId: string;
  levels: DcvttLevelEntry[];
  world?: DcvttWorldMeta;
}

export interface DcvttBundleSummary {
  fileName: string;
  levelCount: number;
  plateCount: number;
  wallCount: number;
  portalCount: number;
  lightCount: number;
  dmNoteCount: number;
}

function roundCoord(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function sanitizeSegmentLocal(raw: string, fallback = "DiceChaos_Map"): string {
  const cleaned = raw
    .replace(/\.dcmap$/i, "")
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, "_")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[._]+|[._]+$/g, "");
  return cleaned || fallback;
}

function sortLevelsBottomUpLocal(levels: MapLevel[]): MapLevel[] {
  const rank = (k: LevelKind) =>
    k === "sky" ? 4 : k === "roof" ? 3 : k === "upper" ? 2 : k === "ground" ? 1 : 0;
  return [...levels].sort((a, b) => {
    const rd = rank(a.kind) - rank(b.kind);
    if (rd !== 0) return rd;
    return a.elevationFt - b.elevationFt;
  });
}

function isTransparentFloorLocal(level: MapLevel, docMode: MapMode): boolean {
  if (docMode === "world") return false;
  return level.kind !== "ground" && level.kind !== "underground";
}

/**
 * Resolves the ordered bottom-up list of levels/realms included when building a `.dcvtt` pack.
 * When `floorScope !== "active"` and `selectedLevelIds` is non-empty, respects that selection;
 * otherwise packages the entire multi-floor / multi-realm document in 1 bundle.
 */
export function resolveDcvttTargetLevels(
  doc: DcMapDocument,
  floorScope?: "active" | "all_separate" | "all_stacked",
  selectedLevelIds?: string[],
): MapLevel[] {
  const ordered = sortLevelsBottomUpLocal(doc.levels);
  if (floorScope && floorScope !== "active" && selectedLevelIds && selectedLevelIds.length > 0) {
    const allowed = new Set(selectedLevelIds);
    const filtered = ordered.filter((lv) => allowed.has(lv.id));
    if (filtered.length > 0) return filtered;
  }
  return ordered;
}

/**
 * Computes `[elevationFt, elevationTopFt]` ranges for each floor sorted bottom-up so
 * DiceChaosDisplay and Foundry `Levels` / `Wall Height` receive closed vertical slices.
 */
export function computeLevelElevationBounds(
  orderedLevels: MapLevel[],
): Map<string, { elevationFt: number; elevationTopFt: number }> {
  const sorted = sortLevelsBottomUpLocal(orderedLevels);
  const out = new Map<string, { elevationFt: number; elevationTopFt: number }>();
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const base = Number.isFinite(cur.elevationFt) ? cur.elevationFt : i * 12;
    let top = base + 12;
    for (let j = i + 1; j < sorted.length; j++) {
      const nextElev = sorted[j].elevationFt;
      if (Number.isFinite(nextElev) && nextElev > base) {
        top = nextElev;
        break;
      }
    }
    out.set(cur.id, { elevationFt: base, elevationTopFt: top });
  }
  return out;
}

/**
 * Strictly extracts portal-carved walls, cave auto-walls, portals, and dynamic lights
 * belonging ONLY to `levelId` (visible, non-dmOnly layers) — never leaking lower-floor geometry.
 */
export function extractLevelVttData(
  doc: DcMapDocument,
  levelId: string,
  includeLights = true,
): { walls: DcvttWallSegment[]; portals: DcvttPortal[]; lights: DcvttLight[] } {
  const walls: DcvttWallSegment[] = [];
  const portals: DcvttPortal[] = [];
  const lights: DcvttLight[] = [];

  if (doc.mode === "world") {
    return { walls, portals, lights };
  }

  const levelLayers = doc.layers.filter(
    (l) => l.levelId === levelId && !l.dmOnly,
  );
  const hasAnyVisibleLayer = levelLayers.some((l) => l.visible);
  // In Compass, switching floors sets `layer.visible = false` across all layers of inactive floors.
  // If any layer on `levelId` is visible, respect per-layer eye toggles; otherwise (inactive floor)
  // include all non-dmOnly layers on that floor cleanly (matching isolated floor VTT export).
  const floorLayers =
    hasAnyVisibleLayer || levelId === doc.activeLevelId
      ? levelLayers.filter((l) => l.visible)
      : levelLayers;
  const allFloorPortals = floorLayers.flatMap((l) => l.portals ?? []);

  for (const layer of floorLayers) {
    const layerPortals = layer.portals ?? [];
    for (const w of layer.walls ?? []) {
      if (!w.blocksLight || w.points.length < 2) continue;
      const carved = cutWallSegmentsForPortals(w, layerPortals);
      for (const [sa, sb] of carved) {
        walls.push({
          a: { x: roundCoord(sa.x), y: roundCoord(sa.y) },
          b: { x: roundCoord(sb.x), y: roundCoord(sb.y) },
          blocksLight: true,
          blocksMove: true,
          source: "wall",
        });
      }
    }

    if (
      layer.kind === "caves" &&
      layer.caveSystem &&
      layer.caveSystem.blocksLight &&
      layer.caveSystem.operations.length > 0
    ) {
      const geom = computeCaveGeometry(
        layer.caveSystem,
        doc.canvas.widthCells,
        doc.canvas.heightCells,
        layer.id,
      );
      for (const cw of geom.wallSegments) {
        const carved = cutWallSegmentsForPortals(cw, allFloorPortals);
        for (const [sa, sb] of carved) {
          walls.push({
            a: { x: roundCoord(sa.x), y: roundCoord(sa.y) },
            b: { x: roundCoord(sb.x), y: roundCoord(sb.y) },
            blocksLight: true,
            blocksMove: true,
            source: "cave",
          });
        }
      }
    }

    for (const p of layerPortals) {
      const dx = (Math.cos(p.rotationRad) * p.widthCells) / 2;
      const dy = (Math.sin(p.rotationRad) * p.widthCells) / 2;
      portals.push({
        id: p.id,
        kind: p.kind,
        position: { x: roundCoord(p.x), y: roundCoord(p.y) },
        bounds: [
          { x: roundCoord(p.x - dx), y: roundCoord(p.y - dy) },
          { x: roundCoord(p.x + dx), y: roundCoord(p.y + dy) },
        ],
        rotationRad: roundCoord(p.rotationRad),
        widthCells: roundCoord(p.widthCells),
        closed: p.closed,
        locked: p.locked,
        blocksLightWhenClosed: p.blocksLightWhenClosed,
        ...(p.swingInvert ? { swingInvert: true } : {}),
        ...(p.hingeFlip ? { hingeFlip: true } : {}),
      });
    }

    if (includeLights) {
      for (const l of layer.lights ?? []) {
        lights.push({
          id: l.id,
          name: l.name || "Light Source",
          position: { x: roundCoord(l.x), y: roundCoord(l.y) },
          range: roundCoord(l.radiusCells),
          intensity: roundCoord(l.intensity),
          colorHex: l.colorHex,
          castShadows: l.castShadows,
          coneAngleDeg: roundCoord(l.coneAngleDeg),
          directionRad: roundCoord(l.directionRad),
          flicker: l.flicker,
        });
      }
    }
  }

  return { walls, portals, lights };
}

/**
 * Extracts structured DM Note pins for a single floor/realm while preserving Compass's
 * global `pinNumber` (#1..#N) and `floorNumber` (even when DM View / inactive floors are toggled off in editor).
 */
export function extractLevelDmNotes(
  doc: DcMapDocument,
  levelId: string,
): DcvttDmNote[] {
  const allNotes = collectDocumentDmNotes(doc);
  return allNotes
    .filter((entry) => entry.levelId === levelId)
    .map((entry) => {
      const n = entry.note;
      return {
        id: n.id,
        pinNumber: entry.number,
        floorNumber: entry.floorNumber,
        x: roundCoord(n.x),
        y: roundCoord(n.y),
        badge: n.badge,
        title: n.title,
        body: n.body,
        ...(n.readAloud ? { readAloud: n.readAloud } : {}),
        ...(n.aliases && n.aliases.length > 0 ? { aliases: [...n.aliases] } : {}),
        ...(n.tags && n.tags.length > 0 ? { tags: [...n.tags] } : {}),
        colorHex: n.colorHex,
        revealedToPlayers: Boolean(n.revealedToPlayers),
        ...(n.linkedDocId ? { linkedDocId: n.linkedDocId } : {}),
      };
    });
}

/**
 * Extracts World Atlas scale bar, travel pace, interactive Sub-Map Pins, and Labels
 * across the included Realms when `doc.mode === "world"`.
 */
export function extractDcvttWorldMeta(
  doc: DcMapDocument,
  targetLevels: MapLevel[],
): DcvttWorldMeta | undefined {
  if (doc.mode !== "world" || !doc.world) return undefined;
  const subMapPins: DcvttWorldMeta["subMapPins"] = [];
  const labels: DcvttWorldMeta["labels"] = [];
  const seenPinIds = new Set<string>();
  const seenLabelIds = new Set<string>();

  for (const lv of targetLevels) {
    const realmWorld = getWorldDataForLevel(doc, lv.id);
    if (!realmWorld) continue;
    for (const pin of realmWorld.subMapPins ?? []) {
      const pinLevelId = pin.levelId ?? lv.id;
      if (pinLevelId !== lv.id || seenPinIds.has(pin.id)) continue;
      seenPinIds.add(pin.id);
      subMapPins.push({
        id: pin.id,
        label: pin.label,
        x: roundCoord(pin.x),
        y: roundCoord(pin.y),
        targetKind: pin.targetKind,
        ...(pin.targetDocId ? { targetDocId: pin.targetDocId } : {}),
        ...(pin.linkedDocTitle ? { linkedDocTitle: pin.linkedDocTitle } : {}),
        colorHex: pin.colorHex,
        levelId: pinLevelId,
        ...(pin.notes ? { notes: pin.notes } : {}),
        ...(pin.aliases && pin.aliases.length > 0 ? { aliases: [...pin.aliases] } : {}),
      });
    }
    for (const lbl of realmWorld.labels ?? []) {
      const key = `${lv.id}:${lbl.id}`;
      if (seenLabelIds.has(key)) continue;
      seenLabelIds.add(key);
      labels.push({
        id: lbl.id,
        text: lbl.text,
        x: roundCoord(lbl.x),
        y: roundCoord(lbl.y),
        category: lbl.category,
        dmOnly: Boolean(lbl.dmOnly),
        levelId: lv.id,
      });
    }
  }

  return {
    themeId: doc.world.themeId,
    ...(doc.world.overlays.scaleBar.visible
      ? {
          scaleBar: {
            unit: doc.world.overlays.scaleBar.unit,
            milesPerCell: doc.world.overlays.scaleBar.milesPerCell,
          },
        }
      : {}),
    travelMode: doc.world.overlays.travelMode,
    ...(typeof doc.world.overlays.travelCustomMilesPerDay === "number"
      ? { travelCustomMilesPerDay: doc.world.overlays.travelCustomMilesPerDay }
      : {}),
    subMapPins,
    labels,
  };
}

export function buildFloorPlateStem(
  indexZeroBased: number,
  level: MapLevel,
  docMode: MapMode,
): string {
  const num = String(indexZeroBased + 1).padStart(2, "0");
  const safeCode = sanitizeSegmentLocal(level.shortCode, "1F");
  if (docMode === "world") {
    return `${num}_${safeCode}`;
  }
  const elevTag = level.elevationFt >= 0 ? `+${level.elevationFt}ft` : `${level.elevationFt}ft`;
  return `${num}_${safeCode}_${elevTag}`;
}

export interface BuildDcvttManifestInput {
  doc: DcMapDocument;
  targetLevels: MapLevel[];
  options: DcvttExportOptions;
  pixelWidth: number;
  pixelHeight: number;
  pixelsPerCell: number;
  bakedGrid: {
    baked: boolean;
    type: GridType | WorldGridStyle;
    colorHex: string;
    opacity: number;
  };
  tvCalibration?: {
    diagonalInches: number;
    resolutionWidth: number;
    resolutionHeight: number;
  };
  thumbnailPath: string;
  sourceDcmapPath?: string;
  floorImagesByLevelId: Map<
    string,
    { player: string; daylight?: string; dmReference?: string; ghost?: string }
  >;
  exportedAtIso?: string;
}

/**
 * Pure builder producing a validated `DcvttManifestV1` JSON structure from document metadata
 * and already-resolved floor plate paths.
 */
export function buildDcvttManifest(input: BuildDcvttManifestInput): DcvttManifestV1 {
  const { doc, targetLevels, options } = input;
  const elevBounds = computeLevelElevationBounds(targetLevels);
  const profile = doc.canvas.targetProfile;
  const tvCal = input.tvCalibration
    ? computeTvCalibration(
        input.tvCalibration.diagonalInches,
        input.tvCalibration.resolutionWidth,
        input.tvCalibration.resolutionHeight,
      )
    : undefined;

  const levels: DcvttLevelEntry[] = targetLevels.map((lv, idx) => {
    const bounds = elevBounds.get(lv.id) ?? {
      elevationFt: lv.elevationFt,
      elevationTopFt: lv.elevationFt + 12,
    };
    const imgs = input.floorImagesByLevelId.get(lv.id) ?? {
      player: `floors/${buildFloorPlateStem(idx, lv, doc.mode)}.${options.imageFormat}`,
    };
    const isTransparent =
      options.plateMode === "separate" && isTransparentFloorLocal(lv, doc.mode);

    const entry: DcvttLevelEntry = {
      id: lv.id,
      order: idx,
      shortCode: lv.shortCode,
      name: lv.name,
      kind: lv.kind,
      elevationFt: bounds.elevationFt,
      elevationTopFt: bounds.elevationTopFt,
      isTransparent,
      defaultVisible: lv.id === doc.activeLevelId || lv.kind === "ground",
      ...(lv.accentColorHex ? { accentColorHex: lv.accentColorHex } : {}),
      images: imgs,
    };

    if (options.includeVtt && doc.mode !== "world") {
      entry.vtt = extractLevelVttData(doc, lv.id, true);
    }
    if (options.includeDmNotes) {
      entry.dmNotes = extractLevelDmNotes(doc, lv.id);
    }
    return entry;
  });

  const worldMeta = extractDcvttWorldMeta(doc, targetLevels);

  return {
    format: DCVTT_FORMAT_ID,
    schemaVersion: DCVTT_SCHEMA_VERSION,
    generator: {
      app: "Dice Chaos Compass",
      version: DCVTT_GENERATOR_VERSION,
      exportedAt: input.exportedAtIso ?? new Date().toISOString(),
    },
    id: doc.id,
    mode: doc.mode,
    title: doc.meta.title.replace(/\.dcmap$/i, ""),
    author: doc.meta.author || "Dice Chaos Compass",
    thumbnail: input.thumbnailPath,
    plateMode: doc.mode === "world" ? "stacked" : options.plateMode,
    imageFormat: options.imageFormat,
    ...(input.sourceDcmapPath ? { sourceDcmap: input.sourceDcmapPath } : {}),
    canvas: {
      widthCells: doc.canvas.widthCells,
      heightCells: doc.canvas.heightCells,
      pixelWidth: input.pixelWidth,
      pixelHeight: input.pixelHeight,
      pixelsPerCell: Math.round(input.pixelsPerCell * 100) / 100,
      cellScaleValue: profile?.cellScaleValue ?? 5,
      cellScaleUnit: profile?.cellScaleUnit ?? "ft",
      grid: input.bakedGrid,
      ...(tvCal
        ? {
            tvCalibration: {
              diagonalInches: tvCal.diagonalInches,
              resolutionWidth: tvCal.resolutionWidth,
              resolutionHeight: tvCal.resolutionHeight,
              exactPpi: tvCal.exactPpi,
            },
          }
        : {}),
    },
    lighting: {
      enabled: doc.lighting.enabled,
      activePresetId: doc.lighting.activePresetId,
      ambientColorHex: doc.lighting.ambientColorHex,
      ambientIntensity: doc.lighting.ambientIntensity,
      shadowSoftness: doc.lighting.shadowSoftness,
      presets: doc.lighting.presets.map((p) => ({ ...p })),
    },
    activeLevelId:
      targetLevels.some((lv) => lv.id === doc.activeLevelId)
        ? doc.activeLevelId
        : (targetLevels[0]?.id ?? doc.activeLevelId),
    levels,
    ...(worldMeta ? { world: worldMeta } : {}),
  };
}

/**
 * Fast, render-free summary of what `.dcvtt` will contain for Export Studio's live preview card.
 */
export function computeDcvttSummaryStats(
  doc: DcMapDocument,
  opts: {
    dcvttOptions?: DcvttExportOptions;
    floorScope?: "active" | "all_separate" | "all_stacked";
    selectedLevelIds?: string[];
  },
): DcvttBundleSummary {
  const resolvedOpts = opts.dcvttOptions ?? DEFAULT_DCVTT_OPTIONS;
  const targetLevels = resolveDcvttTargetLevels(
    doc,
    opts.floorScope,
    opts.selectedLevelIds,
  );
  const perLevelPlates =
    1 +
    (resolvedOpts.includeDaylight ? 1 : 0) +
    (resolvedOpts.includeDmReferencePlates ? 1 : 0);

  let wallCount = 0;
  let portalCount = 0;
  let lightCount = 0;
  let dmNoteCount = 0;

  for (const lv of targetLevels) {
    if (resolvedOpts.includeVtt && doc.mode !== "world") {
      const vtt = extractLevelVttData(doc, lv.id, true);
      wallCount += vtt.walls.length;
      portalCount += vtt.portals.length;
      lightCount += vtt.lights.length;
    }
    if (resolvedOpts.includeDmNotes) {
      dmNoteCount += extractLevelDmNotes(doc, lv.id).length;
    }
  }

  return {
    fileName: `${sanitizeSegmentLocal(doc.meta.title)}.dcvtt`,
    levelCount: targetLevels.length,
    plateCount: targetLevels.length * perLevelPlates,
    wallCount,
    portalCount,
    lightCount,
    dmNoteCount,
  };
}

async function encodeCanvasBytes(
  canvas: HTMLCanvasElement,
  format: DcvttImageFormat,
  quality = 0.9,
): Promise<{ bytes: Uint8Array; actualFormat: DcvttImageFormat }> {
  const mime = format === "webp" ? "image/webp" : "image/png";
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas encoding failed"))),
      mime,
      format === "webp" ? quality : 0.95,
    );
  });
  const actualFormat: DcvttImageFormat =
    blob.type === "image/webp" ? "webp" : "png";
  const buf = await blob.arrayBuffer();
  return { bytes: new Uint8Array(buf), actualFormat };
}

async function renderThumbnailBytes(
  sourceCanvas: HTMLCanvasElement,
  format: DcvttImageFormat,
): Promise<{ path: string; bytes: Uint8Array }> {
  const maxW = 512;
  const scale = Math.min(1, maxW / Math.max(1, sourceCanvas.width));
  const thumbW = Math.max(64, Math.round(sourceCanvas.width * scale));
  const thumbH = Math.max(64, Math.round(sourceCanvas.height * scale));
  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = thumbW;
  thumbCanvas.height = thumbH;
  const tCtx = thumbCanvas.getContext("2d");
  if (tCtx) {
    tCtx.fillStyle = "#0B0D12";
    tCtx.fillRect(0, 0, thumbW, thumbH);
    tCtx.imageSmoothingEnabled = true;
    tCtx.imageSmoothingQuality = "high";
    tCtx.drawImage(sourceCanvas, 0, 0, thumbW, thumbH);
  }
  const encoded = await encodeCanvasBytes(thumbCanvas, format, 0.84);
  thumbCanvas.width = 0;
  thumbCanvas.height = 0;
  return {
    path: `thumb.${encoded.actualFormat}`,
    bytes: encoded.bytes,
  };
}

export interface DcvttRenderFloorParams {
  dmView: boolean;
  showVttOverlay: boolean;
  showGrid: boolean;
  forceLightingPresetId?: string;
  isolatedLevelId?: string;
  stackedLevelId?: string;
}

export interface BuildDcvttBundleParams {
  doc: DcMapDocument;
  assetLookup: Map<string, VaultAsset>;
  options: DcvttExportOptions;
  floorScope?: "active" | "all_separate" | "all_stacked";
  selectedLevelIds?: string[];
  includeGrid: boolean;
  bakedGrid: {
    type: GridType | WorldGridStyle;
    colorHex: string;
    opacity: number;
  };
  tvCalibration?: {
    diagonalInches: number;
    resolutionWidth: number;
    resolutionHeight: number;
  };
  daylightPresetId?: string;
  renderFloorCanvas: (params: DcvttRenderFloorParams) => Promise<HTMLCanvasElement>;
  onProgress?: (label: string, percent: number) => void;
}

/**
 * Renders every floor/realm sequentially (keeping peak GPU/canvas RAM flat), encodes binary WebP/PNG
 * plates + instant 512px thumbnail, compiles `manifest.json`, and packs a compact single-file `.dcvtt`.
 */
export async function buildDcvttBundleBytes(
  params: BuildDcvttBundleParams,
): Promise<{ fileName: string; bytes: Uint8Array; manifest: DcvttManifestV1 }> {
  const { doc, options } = params;
  const baseName = sanitizeSegmentLocal(doc.meta.title);
  const fileName = `${baseName}.dcvtt`;
  const targetLevels = resolveDcvttTargetLevels(
    doc,
    params.floorScope,
    params.selectedLevelIds,
  );
  const effectivePlateMode: DcvttPlateMode =
    doc.mode === "world" ? "stacked" : options.plateMode;

  const zipEntries: ZipInputEntry[] = [];
  const floorImagesByLevelId = new Map<
    string,
    { player: string; daylight?: string; dmReference?: string; ghost?: string }
  >();

  let pixelWidth = 0;
  let pixelHeight = 0;
  let actualFormat: DcvttImageFormat = options.imageFormat;
  let thumbEntry: { path: string; bytes: Uint8Array } | null = null;
  const preferredThumbId =
    targetLevels.some((lv) => lv.id === doc.activeLevelId)
      ? doc.activeLevelId
      : targetLevels[0]?.id;

  const passesPerFloor =
    1 +
    (options.includeDaylight ? 1 : 0) +
    (options.includeDmReferencePlates ? 1 : 0);
  const totalRenderSteps = Math.max(1, targetLevels.length * passesPerFloor);
  let completedSteps = 0;

  for (let i = 0; i < targetLevels.length; i++) {
    const lv = targetLevels[i];
    const stem = buildFloorPlateStem(i, lv, doc.mode);
    const isTransparent =
      effectivePlateMode === "separate" && isTransparentFloorLocal(lv, doc.mode);
    const showFloorGrid = isTransparent ? false : params.includeGrid;
    const isolatedLevelId =
      effectivePlateMode === "separate" ? lv.id : undefined;
    const stackedLevelId =
      effectivePlateMode === "stacked" ? lv.id : undefined;

    params.onProgress?.(
      `Packing .dcvtt · ${lv.shortCode} (${i + 1}/${targetLevels.length})…`,
      Math.round((completedSteps / totalRenderSteps) * 84),
    );
    await new Promise((r) => setTimeout(r, 12));

    const playerCanvas = await params.renderFloorCanvas({
      dmView: false,
      showVttOverlay: false,
      showGrid: showFloorGrid,
      isolatedLevelId,
      stackedLevelId,
    });
    if (pixelWidth === 0) {
      pixelWidth = playerCanvas.width;
      pixelHeight = playerCanvas.height;
    }

    if (!thumbEntry && (lv.id === preferredThumbId || i === targetLevels.length - 1)) {
      thumbEntry = await renderThumbnailBytes(playerCanvas, options.imageFormat);
      zipEntries.push({
        path: thumbEntry.path,
        data: thumbEntry.bytes,
        storeOnly: true,
      });
    }

    const playerEncoded = await encodeCanvasBytes(playerCanvas, options.imageFormat, 0.9);
    actualFormat = playerEncoded.actualFormat;
    const playerPath = `floors/${stem}.${actualFormat}`;
    zipEntries.push({
      path: playerPath,
      data: playerEncoded.bytes,
      storeOnly: true,
    });
    playerCanvas.width = 0;
    playerCanvas.height = 0;
    completedSteps++;

    const floorImgs: { player: string; daylight?: string; dmReference?: string } = {
      player: playerPath,
    };

    if (options.includeDaylight) {
      params.onProgress?.(
        `Packing .dcvtt · ${lv.shortCode} Daylight…`,
        Math.round((completedSteps / totalRenderSteps) * 84),
      );
      await new Promise((r) => setTimeout(r, 8));
      const dayCanvas = await params.renderFloorCanvas({
        dmView: false,
        showVttOverlay: false,
        showGrid: showFloorGrid,
        forceLightingPresetId: params.daylightPresetId,
        isolatedLevelId,
        stackedLevelId,
      });
      const dayEncoded = await encodeCanvasBytes(dayCanvas, options.imageFormat, 0.9);
      const dayPath = `floors/${stem}_daylight.${dayEncoded.actualFormat}`;
      zipEntries.push({ path: dayPath, data: dayEncoded.bytes, storeOnly: true });
      dayCanvas.width = 0;
      dayCanvas.height = 0;
      floorImgs.daylight = dayPath;
      completedSteps++;
    }

    if (options.includeDmReferencePlates) {
      params.onProgress?.(
        `Packing .dcvtt · ${lv.shortCode} DM Reference…`,
        Math.round((completedSteps / totalRenderSteps) * 84),
      );
      await new Promise((r) => setTimeout(r, 8));
      const dmCanvas = await params.renderFloorCanvas({
        dmView: true,
        showVttOverlay: true,
        showGrid: showFloorGrid,
        isolatedLevelId,
        stackedLevelId,
      });
      const dmEncoded = await encodeCanvasBytes(dmCanvas, options.imageFormat, 0.9);
      const dmPath = `floors/${stem}_dm.${dmEncoded.actualFormat}`;
      zipEntries.push({ path: dmPath, data: dmEncoded.bytes, storeOnly: true });
      dmCanvas.width = 0;
      dmCanvas.height = 0;
      floorImgs.dmReference = dmPath;
      completedSteps++;
    }

    floorImagesByLevelId.set(lv.id, floorImgs);
  }

  let sourceDcmapPath: string | undefined;
  if (options.includeSourceDcmap) {
    sourceDcmapPath = `source/${baseName}.dcmap`;
    const cleanSource: DcMapDocument = {
      ...doc,
      referenceOverlay: undefined,
    };
    const dcmapBytes = new TextEncoder().encode(JSON.stringify(cleanSource, null, 2));
    zipEntries.push({
      path: sourceDcmapPath,
      data: dcmapBytes,
    });
  }

  const effectiveOptions: DcvttExportOptions = {
    ...options,
    imageFormat: actualFormat,
    plateMode: effectivePlateMode,
  };
  const pixelsPerCell = pixelWidth / Math.max(1, doc.canvas.widthCells);

  const manifest = buildDcvttManifest({
    doc,
    targetLevels,
    options: effectiveOptions,
    pixelWidth,
    pixelHeight,
    pixelsPerCell,
    bakedGrid: {
      baked: params.includeGrid,
      type: params.bakedGrid.type,
      colorHex: params.bakedGrid.colorHex,
      opacity: params.bakedGrid.opacity,
    },
    tvCalibration: params.tvCalibration,
    thumbnailPath: thumbEntry?.path ?? `thumb.${actualFormat}`,
    sourceDcmapPath,
    floorImagesByLevelId,
  });

  const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest, null, 2));
  // Put manifest.json first so readers scanning from offset 0 hit metadata immediately
  zipEntries.unshift({
    path: "manifest.json",
    data: manifestBytes,
  });

  params.onProgress?.(`Compressing ${fileName}…`, 92);
  const bytes = await buildZipBytes(zipEntries);
  return { fileName, bytes, manifest };
}
