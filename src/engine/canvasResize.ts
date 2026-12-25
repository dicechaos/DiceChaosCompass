import { MAX_MAP_CELLS, MAX_WORLD_CELLS, MIN_MAP_CELLS } from "@/engine/mapPresets";
import { decodeMaskB64Cached, encodeMaskB64, sampleHeightAt } from "@/engine/worldEngine";
import type {
  CanvasEdgeDeltas,
  CanvasResizeAnchor,
  CanvasResizeRequest,
  DcMapDocument,
  MapLayer,
  Point2D,
  WorldMapData,
} from "@/types/map";

export interface ClampedResizeGeometry {
  top: number;
  right: number;
  bottom: number;
  left: number;
  newWidth: number;
  newHeight: number;
}

export interface ResizeCropImpact {
  willCrop: boolean;
  outOfBoundsCount: number;
  breakdown: {
    walls: number;
    objects: number;
    lights: number;
    portals: number;
    paths: number;
    roofs: number;
    water: number;
    notes: number;
    labels: number;
    regions: number;
  };
}

export interface ContentBoundsResult {
  hasContent: boolean;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  deltas: CanvasEdgeDeltas;
  newWidth: number;
  newHeight: number;
}

export interface ResizeDocumentResult {
  doc: DcMapDocument;
  dx: number;
  dy: number;
  newWidth: number;
  newHeight: number;
  prunedCount: number;
}

/**
 * Converts a target (newWidth, newHeight) and 9-point anchor into integer N/S/E/W edge deltas.
 * Positive values expand outward; negative values crop inward.
 */
export function computeEdgeDeltasFromAnchor(
  oldWidth: number,
  oldHeight: number,
  newWidth: number,
  newHeight: number,
  anchor: CanvasResizeAnchor,
): CanvasEdgeDeltas {
  const dw = Math.round(newWidth) - Math.round(oldWidth);
  const dh = Math.round(newHeight) - Math.round(oldHeight);

  let left = 0;
  let right = 0;
  if (anchor === "top_left" || anchor === "left" || anchor === "bottom_left") {
    left = 0;
    right = dw;
  } else if (anchor === "top_right" || anchor === "right" || anchor === "bottom_right") {
    left = dw;
    right = 0;
  } else {
    left = Math.trunc(dw / 2);
    right = dw - left;
  }

  let top = 0;
  let bottom = 0;
  if (anchor === "top_left" || anchor === "top" || anchor === "top_right") {
    top = 0;
    bottom = dh;
  } else if (anchor === "bottom_left" || anchor === "bottom" || anchor === "bottom_right") {
    top = dh;
    bottom = 0;
  } else {
    top = Math.trunc(dh / 2);
    bottom = dh - top;
  }

  return { top, right, bottom, left };
}

/**
 * Clamps edge deltas so resulting dimensions always stay within [MIN_MAP_CELLS..maxSize].
 */
export function clampResizeDeltas(
  oldWidth: number,
  oldHeight: number,
  raw: CanvasEdgeDeltas,
  mode: DcMapDocument["mode"] = "battlemap",
): ClampedResizeGeometry {
  const maxSize = mode === "world" ? MAX_WORLD_CELLS : MAX_MAP_CELLS;
  let top = Math.round(raw.top || 0);
  let right = Math.round(raw.right || 0);
  let bottom = Math.round(raw.bottom || 0);
  let left = Math.round(raw.left || 0);

  let newWidth = oldWidth + left + right;
  if (newWidth < MIN_MAP_CELLS) {
    const deficit = MIN_MAP_CELLS - newWidth;
    if (right < 0) {
      const give = Math.min(deficit, -right);
      right += give;
      left += deficit - give;
    } else {
      left += deficit;
    }
    newWidth = oldWidth + left + right;
  } else if (newWidth > maxSize) {
    const excess = newWidth - maxSize;
    if (right > 0) {
      const take = Math.min(excess, right);
      right -= take;
      left -= excess - take;
    } else {
      left -= excess;
    }
    newWidth = oldWidth + left + right;
  }

  let newHeight = oldHeight + top + bottom;
  if (newHeight < MIN_MAP_CELLS) {
    const deficit = MIN_MAP_CELLS - newHeight;
    if (bottom < 0) {
      const give = Math.min(deficit, -bottom);
      bottom += give;
      top += deficit - give;
    } else {
      top += deficit;
    }
    newHeight = oldHeight + top + bottom;
  } else if (newHeight > maxSize) {
    const excess = newHeight - maxSize;
    if (bottom > 0) {
      const take = Math.min(excess, bottom);
      bottom -= take;
      top -= excess - take;
    } else {
      top -= excess;
    }
    newHeight = oldHeight + top + bottom;
  }

  return {
    top,
    right,
    bottom,
    left,
    newWidth: Math.max(MIN_MAP_CELLS, Math.min(maxSize, newWidth)),
    newHeight: Math.max(MIN_MAP_CELLS, Math.min(maxSize, newHeight)),
  };
}

function pointOutside(pt: Point2D, w: number, h: number, margin = 0): boolean {
  return pt.x < -margin || pt.x > w + margin || pt.y < -margin || pt.y > h + margin;
}

function allPointsOutside(pts: Point2D[], dx: number, dy: number, w: number, h: number, margin = 0.2): boolean {
  if (pts.length === 0) return true;
  return pts.every((p) => pointOutside({ x: p.x + dx, y: p.y + dy }, w, h, margin));
}

function anyPointOutside(pts: Point2D[], dx: number, dy: number, w: number, h: number): boolean {
  return pts.some((p) => pointOutside({ x: p.x + dx, y: p.y + dy }, w, h, 0));
}

function collectUniqueWorldRealms(doc: DcMapDocument): WorldMapData[] {
  const realms: WorldMapData[] = [];
  const seen = new Set<WorldMapData>();
  if (doc.world) {
    realms.push(doc.world);
    seen.add(doc.world);
  }
  if (doc.worldRealms) {
    for (const [realmId, realmWorld] of Object.entries(doc.worldRealms)) {
      if (!realmWorld || realmId === doc.activeLevelId || seen.has(realmWorld)) continue;
      realms.push(realmWorld);
      seen.add(realmWorld);
    }
  }
  return realms;
}

/**
 * Computes how many entities extend beyond the new canvas rectangle when cropping.
 */
export function analyzeResizeCropImpact(
  doc: DcMapDocument,
  deltas: CanvasEdgeDeltas,
): ResizeCropImpact {
  const geom = clampResizeDeltas(doc.canvas.widthCells, doc.canvas.heightCells, deltas, doc.mode);
  const willCrop = geom.top < 0 || geom.right < 0 || geom.bottom < 0 || geom.left < 0;
  const breakdown = {
    walls: 0,
    objects: 0,
    lights: 0,
    portals: 0,
    paths: 0,
    roofs: 0,
    water: 0,
    notes: 0,
    labels: 0,
    regions: 0,
  };
  if (!willCrop) {
    return { willCrop: false, outOfBoundsCount: 0, breakdown };
  }

  const dx = geom.left;
  const dy = geom.top;
  const nw = geom.newWidth;
  const nh = geom.newHeight;

  for (const layer of doc.layers) {
    for (const w of layer.walls ?? []) {
      if (anyPointOutside(w.points, dx, dy, nw, nh)) breakdown.walls++;
    }
    for (const o of layer.objects ?? []) {
      if (pointOutside({ x: o.x + dx, y: o.y + dy }, nw, nh, 0)) breakdown.objects++;
    }
    for (const lt of layer.lights ?? []) {
      if (pointOutside({ x: lt.x + dx, y: lt.y + dy }, nw, nh, 0)) breakdown.lights++;
    }
    for (const p of layer.portals ?? []) {
      if (pointOutside({ x: p.x + dx, y: p.y + dy }, nw, nh, 0)) breakdown.portals++;
    }
    for (const pa of layer.paths ?? []) {
      if (anyPointOutside(pa.points, dx, dy, nw, nh)) breakdown.paths++;
    }
    for (const rf of layer.roofs ?? []) {
      if (anyPointOutside(rf.points, dx, dy, nw, nh)) breakdown.roofs++;
    }
    for (const wr of layer.waterRegions ?? []) {
      if (anyPointOutside(wr.points, dx, dy, nw, nh)) breakdown.water++;
    }
    for (const n of layer.dmNotes ?? []) {
      if (pointOutside({ x: n.x + dx, y: n.y + dy }, nw, nh, 0)) breakdown.notes++;
    }
  }

  for (const realmWorld of collectUniqueWorldRealms(doc)) {
    for (const lb of realmWorld.labels) {
      if (pointOutside({ x: lb.x + dx, y: lb.y + dy }, nw, nh, 0)) breakdown.labels++;
    }
    for (const rg of realmWorld.regions) {
      if (anyPointOutside(rg.polygon, dx, dy, nw, nh)) breakdown.regions++;
    }
  }

  const outOfBoundsCount = Object.values(breakdown).reduce((sum, n) => sum + n, 0);
  return { willCrop, outOfBoundsCount, breakdown };
}

/**
 * Scans all authored geometry across all floors/layers to compute a tight "Fit Canvas to Content"
 * bounding box with configurable margin padding (in grid cells).
 */
export function computeContentBounds(
  doc: DcMapDocument,
  paddingCells = 2,
): ContentBoundsResult {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includePt = (x: number, y: number, pad = 0) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x - pad < minX) minX = x - pad;
    if (y - pad < minY) minY = y - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (y + pad > maxY) maxY = y + pad;
  };

  for (const layer of doc.layers) {
    for (const w of layer.walls ?? []) {
      for (const p of w.points) includePt(p.x, p.y, w.thicknessCells * 0.5);
    }
    for (const p of layer.portals ?? []) {
      includePt(p.x, p.y, p.widthCells * 0.5);
    }
    for (const pa of layer.paths ?? []) {
      for (const pt of pa.points) includePt(pt.x, pt.y, pa.widthCells * 0.5);
    }
    for (const rf of layer.roofs ?? []) {
      for (const pt of rf.points) includePt(pt.x, pt.y, rf.widthCells * 0.5);
    }
    for (const o of layer.objects ?? []) {
      const half = Math.max(o.widthCells, o.heightCells) * 0.5;
      includePt(o.x, o.y, half);
    }
    for (const wr of layer.waterRegions ?? []) {
      const pad = wr.shape === "river" ? (wr.widthCells ?? 2) * 0.5 : 0;
      for (const pt of wr.points) includePt(pt.x, pt.y, pad);
    }
    for (const st of layer.terrainStrokes ?? []) {
      if (st.erase) continue;
      const pad = st.shape === "polygon" ? 0 : st.radiusCells;
      for (const pt of st.points) includePt(pt.x, pt.y, pad);
    }
    for (const op of layer.caveSystem?.operations ?? []) {
      const pad = op.radiusCells ?? 0.5;
      for (const pt of op.points) includePt(pt.x, pt.y, pad);
    }
    for (const sc of layer.scatterZones ?? []) {
      for (const pt of sc.polygon) includePt(pt.x, pt.y, 0.5);
    }
    for (const lt of layer.lights ?? []) {
      includePt(lt.x, lt.y, 1.0);
    }
    for (const n of layer.dmNotes ?? []) {
      includePt(n.x, n.y, 0.5);
    }
  }

  for (const realmWorld of collectUniqueWorldRealms(doc)) {
    for (const r of realmWorld.rivers) for (const pt of r.points) includePt(pt.x, pt.y, 0.5);
    for (const t of realmWorld.trails) for (const pt of t.points) includePt(pt.x, pt.y, 0.5);
    for (const rg of realmWorld.regions) for (const pt of rg.polygon) includePt(pt.x, pt.y, 0.5);
    for (const lb of realmWorld.labels) includePt(lb.x, lb.y, 1.5);
    // Also scan dry land pixels on world heightfield so continents across all realms are never clipped!
    const hm = decodeMaskB64Cached(realmWorld.heightmapB64, realmWorld.gridW * realmWorld.gridH);
    const sx = doc.canvas.widthCells / Math.max(1, realmWorld.gridW - 1);
    const sy = doc.canvas.heightCells / Math.max(1, realmWorld.gridH - 1);
    for (let gy = 0; gy < realmWorld.gridH; gy += 2) {
      for (let gx = 0; gx < realmWorld.gridW; gx += 2) {
        if (hm[gy * realmWorld.gridW + gx] >= realmWorld.seaLevel) {
          includePt(gx * sx, gy * sy, 0.5);
        }
      }
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return {
      hasContent: false,
      minX: 0,
      minY: 0,
      maxX: doc.canvas.widthCells,
      maxY: doc.canvas.heightCells,
      deltas: { top: 0, right: 0, bottom: 0, left: 0 },
      newWidth: doc.canvas.widthCells,
      newHeight: doc.canvas.heightCells,
    };
  }

  const pad = Math.max(0, Math.round(paddingCells));
  const x0 = Math.floor(minX) - pad;
  const y0 = Math.floor(minY) - pad;
  const x1 = Math.ceil(maxX) + pad;
  const y1 = Math.ceil(maxY) + pad;

  const rawDeltas: CanvasEdgeDeltas = {
    left: -x0,
    top: -y0,
    right: x1 - doc.canvas.widthCells,
    bottom: y1 - doc.canvas.heightCells,
  };
  const clamped = clampResizeDeltas(doc.canvas.widthCells, doc.canvas.heightCells, rawDeltas, doc.mode);

  return {
    hasContent: true,
    minX,
    minY,
    maxX,
    maxY,
    deltas: {
      top: clamped.top,
      right: clamped.right,
      bottom: clamped.bottom,
      left: clamped.left,
    },
    newWidth: clamped.newWidth,
    newHeight: clamped.newHeight,
  };
}

function shiftPt(p: Point2D, dx: number, dy: number): Point2D {
  return { x: p.x + dx, y: p.y + dy };
}

function shiftPts(pts: Point2D[], dx: number, dy: number): Point2D[] {
  return pts.map((p) => shiftPt(p, dx, dy));
}

function resizeWorldData(
  world: WorldMapData,
  oldW: number,
  oldH: number,
  newW: number,
  newH: number,
  dx: number,
  dy: number,
  strategy: "pad_crop" | "stretch",
  pruneOutside: boolean,
): { world: WorldMapData; pruned: number } {
  const MAX_HM_SIDE = 420;
  let pruned = 0;

  if (strategy === "stretch") {
    const sx = newW / Math.max(1, oldW);
    const sy = newH / Math.max(1, oldH);
    const avgS = (sx + sy) * 0.5;
    const scalePt = (p: Point2D): Point2D => ({ x: p.x * sx, y: p.y * sy });

    const targetRatio = newW / Math.max(1, newH);
    const baseLong = Math.min(MAX_HM_SIDE, Math.max(world.gridW, world.gridH));
    const nextGridW = targetRatio >= 1 ? baseLong : Math.max(96, Math.round(baseLong * targetRatio));
    const nextGridH = targetRatio >= 1 ? Math.max(96, Math.round(baseLong / targetRatio)) : baseLong;
    const srcHm = decodeMaskB64Cached(world.heightmapB64, world.gridW * world.gridH);
    const srcFw = world.freshwaterB64
      ? decodeMaskB64Cached(world.freshwaterB64, world.gridW * world.gridH)
      : null;
    const nextHm = new Uint8Array(nextGridW * nextGridH);
    const nextFw = srcFw ? new Uint8Array(nextGridW * nextGridH) : null;

    for (let y = 0; y < nextGridH; y++) {
      const oy = (y / Math.max(1, nextGridH - 1)) * oldH;
      for (let x = 0; x < nextGridW; x++) {
        const ox = (x / Math.max(1, nextGridW - 1)) * oldW;
        nextHm[y * nextGridW + x] = Math.round(sampleHeightAt(world, { x: ox, y: oy }, oldW, oldH, srcHm));
        if (nextFw && srcFw) {
          nextFw[y * nextGridW + x] = Math.round(sampleHeightAt(world, { x: ox, y: oy }, oldW, oldH, srcFw));
        }
      }
    }

    return {
      pruned: 0,
      world: {
        ...world,
        gridW: nextGridW,
        gridH: nextGridH,
        heightmapB64: encodeMaskB64(nextHm),
        freshwaterB64: nextFw ? encodeMaskB64(nextFw) : undefined,
        biomeStrokes: world.biomeStrokes.map((b) => ({
          ...b,
          points: b.points.map(scalePt),
          radiusCells: b.radiusCells * avgS,
        })),
        rivers: world.rivers.map((r) => ({ ...r, points: r.points.map(scalePt) })),
        trails: world.trails.map((t) => ({ ...t, points: t.points.map(scalePt) })),
        regions: world.regions.map((rg) => ({ ...rg, polygon: rg.polygon.map(scalePt) })),
        labels: world.labels.map((lb) => ({ ...lb, x: lb.x * sx, y: lb.y * sy })),
        subMapPins: world.subMapPins.map((pin) => ({
          ...pin,
          x: pin.x * sx,
          y: pin.y * sy,
          bounds: pin.bounds
            ? {
                x0: pin.bounds.x0 * sx,
                y0: pin.bounds.y0 * sy,
                x1: pin.bounds.x1 * sx,
                y1: pin.bounds.y1 * sy,
              }
            : undefined,
        })),
        overlays: {
          ...world.overlays,
          compass: {
            ...world.overlays.compass,
            x: world.overlays.compass.x * sx,
            y: world.overlays.compass.y * sy,
          },
          scaleBar: {
            ...world.overlays.scaleBar,
            x: world.overlays.scaleBar.x * sx,
            y: world.overlays.scaleBar.y * sy,
          },
          legend: world.overlays.legend
            ? {
                ...world.overlays.legend,
                x: world.overlays.legend.x * sx,
                y: world.overlays.legend.y * sy,
              }
            : undefined,
        },
      },
    };
  }

  // Default "pad_crop": preserve exact pixel-per-cell coastline density, pad new edges with deep ocean!
  const pxPerCellX = world.gridW / Math.max(1, oldW);
  const pxPerCellY = world.gridH / Math.max(1, oldH);
  let nextGridW = Math.max(64, Math.round(newW * pxPerCellX));
  let nextGridH = Math.max(64, Math.round(newH * pxPerCellY));
  const maxSide = Math.max(nextGridW, nextGridH);
  if (maxSide > MAX_HM_SIDE) {
    const down = MAX_HM_SIDE / maxSide;
    nextGridW = Math.max(64, Math.round(nextGridW * down));
    nextGridH = Math.max(64, Math.round(nextGridH * down));
  }

  const srcHm = decodeMaskB64Cached(world.heightmapB64, world.gridW * world.gridH);
  const srcFw = world.freshwaterB64
    ? decodeMaskB64Cached(world.freshwaterB64, world.gridW * world.gridH)
    : null;
  const nextHm = new Uint8Array(nextGridW * nextGridH);
  const nextFw = srcFw ? new Uint8Array(nextGridW * nextGridH) : null;
  const OCEAN_FILL = Math.max(12, Math.min(64, Math.round(world.seaLevel * 0.22)));

  for (let y = 0; y < nextGridH; y++) {
    const newCellY = (y / Math.max(1, nextGridH - 1)) * newH;
    const oldCellY = newCellY - dy;
    for (let x = 0; x < nextGridW; x++) {
      const newCellX = (x / Math.max(1, nextGridW - 1)) * newW;
      const oldCellX = newCellX - dx;
      const idx = y * nextGridW + x;
      if (oldCellX < 0 || oldCellX > oldW || oldCellY < 0 || oldCellY > oldH) {
        nextHm[idx] = OCEAN_FILL;
        if (nextFw) nextFw[idx] = 0;
      } else {
        nextHm[idx] = Math.round(sampleHeightAt(world, { x: oldCellX, y: oldCellY }, oldW, oldH, srcHm));
        if (nextFw && srcFw) {
          nextFw[idx] = Math.round(sampleHeightAt(world, { x: oldCellX, y: oldCellY }, oldW, oldH, srcFw));
        }
      }
    }
  }

  const clampIn = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

  const nextBiomeStrokes = world.biomeStrokes
    .map((b) => ({ ...b, points: shiftPts(b.points, dx, dy) }))
    .filter((b) => {
      if (!pruneOutside) return true;
      const out = allPointsOutside(b.points, 0, 0, newW, newH, b.radiusCells);
      if (out) pruned++;
      return !out;
    });

  const nextRivers = world.rivers
    .map((r) => ({ ...r, points: shiftPts(r.points, dx, dy) }))
    .filter((r) => {
      if (!pruneOutside) return true;
      const out = allPointsOutside(r.points, 0, 0, newW, newH, 0.5);
      if (out) pruned++;
      return !out;
    });

  const nextTrails = world.trails
    .map((t) => ({ ...t, points: shiftPts(t.points, dx, dy) }))
    .filter((t) => {
      if (!pruneOutside) return true;
      const out = allPointsOutside(t.points, 0, 0, newW, newH, 0.5);
      if (out) pruned++;
      return !out;
    });

  const nextRegions = world.regions
    .map((rg) => ({ ...rg, polygon: shiftPts(rg.polygon, dx, dy) }))
    .filter((rg) => {
      if (!pruneOutside) return true;
      const out = allPointsOutside(rg.polygon, 0, 0, newW, newH, 0.5);
      if (out) pruned++;
      return !out;
    });

  const nextLabels = world.labels
    .map((lb) => ({ ...lb, x: lb.x + dx, y: lb.y + dy }))
    .filter((lb) => {
      if (!pruneOutside) return true;
      const out = pointOutside({ x: lb.x, y: lb.y }, newW, newH, 0.5);
      if (out) pruned++;
      return !out;
    });

  const nextSubPins = world.subMapPins
    .map((pin) => ({
      ...pin,
      x: pin.x + dx,
      y: pin.y + dy,
      bounds: pin.bounds
        ? {
            x0: pin.bounds.x0 + dx,
            y0: pin.bounds.y0 + dy,
            x1: pin.bounds.x1 + dx,
            y1: pin.bounds.y1 + dy,
          }
        : undefined,
    }))
    .filter((pin) => {
      if (!pruneOutside) return true;
      const out = pointOutside({ x: pin.x, y: pin.y }, newW, newH, 0.5);
      if (out) pruned++;
      return !out;
    });

  return {
    pruned,
    world: {
      ...world,
      gridW: nextGridW,
      gridH: nextGridH,
      heightmapB64: encodeMaskB64(nextHm),
      freshwaterB64: nextFw ? encodeMaskB64(nextFw) : undefined,
      // Preserve Wonderdraft/imported base watercolor paint across pad/crop by shifting its world-cell bounds!
      biomeRasterB64: world.biomeRasterB64,
      biomeRasterBounds: world.biomeRasterB64
        ? (() => {
            const b = world.biomeRasterBounds ?? { x0: 0, y0: 0, x1: oldW, y1: oldH };
            return {
              x0: b.x0 + dx,
              y0: b.y0 + dy,
              x1: b.x1 + dx,
              y1: b.y1 + dy,
            };
          })()
        : undefined,
      biomeStrokes: nextBiomeStrokes,
      rivers: nextRivers,
      trails: nextTrails,
      regions: nextRegions,
      labels: nextLabels,
      subMapPins: nextSubPins,
      overlays: {
        ...world.overlays,
        compass: {
          ...world.overlays.compass,
          x: clampIn(world.overlays.compass.x + dx, 1.5, Math.max(2, newW - 1.5)),
          y: clampIn(world.overlays.compass.y + dy, 1.5, Math.max(2, newH - 1.5)),
        },
        scaleBar: {
          ...world.overlays.scaleBar,
          x: clampIn(world.overlays.scaleBar.x + dx, 1.5, Math.max(2, newW - 2.5)),
          y: clampIn(world.overlays.scaleBar.y + dy, 1.5, Math.max(2, newH - 1.5)),
        },
        legend: world.overlays.legend
          ? {
              ...world.overlays.legend,
              x: clampIn(world.overlays.legend.x + dx, 1.5, Math.max(2, newW - 2.5)),
              y: clampIn(world.overlays.legend.y + dy, 1.5, Math.max(2, newH - 1.5)),
            }
          : undefined,
        traceOverlay: world.overlays.traceOverlay
          ? {
              ...world.overlays.traceOverlay,
              offsetXCells: world.overlays.traceOverlay.offsetXCells + dx,
              offsetYCells: world.overlays.traceOverlay.offsetYCells + dy,
            }
          : undefined,
      },
    },
  };
}

/**
 * Pure, immutable canvas resize / expand / crop transformation for both Battlemap and World Atlas
 * documents. Translates every entity type cleanly across all floors and layers.
 */
export function resizeDocumentCanvas(
  doc: DcMapDocument,
  req: CanvasResizeRequest,
): ResizeDocumentResult {
  const oldW = doc.canvas.widthCells;
  const oldH = doc.canvas.heightCells;
  const geom = clampResizeDeltas(oldW, oldH, req.deltas, doc.mode);
  const newW = geom.newWidth;
  const newH = geom.newHeight;
  const dx = geom.left;
  const dy = geom.top;
  const pruneOutside = Boolean(req.pruneOutsideItems);
  const worldStrategy = req.worldStrategy ?? "pad_crop";

  const isWorldStretch = doc.mode === "world" && worldStrategy === "stretch";
  const sx = isWorldStretch ? newW / Math.max(1, oldW) : 1;
  const sy = isWorldStretch ? newH / Math.max(1, oldH) : 1;

  let prunedCount = 0;

  const transformPoint = (p: Point2D): Point2D =>
    isWorldStretch ? { x: p.x * sx, y: p.y * sy } : shiftPt(p, dx, dy);

  const transformPoints = (pts: Point2D[]): Point2D[] => pts.map(transformPoint);

  const nextLayers: MapLayer[] = doc.layers.map((layer) => {
    const next: MapLayer = { ...layer };

    if (layer.terrainStrokes) {
      next.terrainStrokes = layer.terrainStrokes
        .map((st) => ({
          ...st,
          points: transformPoints(st.points),
          holes: st.holes?.map((h) => transformPoints(h)),
        }))
        .filter((st) => {
          if (!pruneOutside) return true;
          const pad = st.shape === "polygon" ? 0.5 : st.radiusCells;
          const out = allPointsOutside(st.points, 0, 0, newW, newH, pad);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.caveSystem) {
      next.caveSystem = {
        ...layer.caveSystem,
        operations: layer.caveSystem.operations
          .map((op) => ({
            ...op,
            points: transformPoints(op.points),
          }))
          .filter((op) => {
            if (!pruneOutside) return true;
            const out = allPointsOutside(op.points, 0, 0, newW, newH, op.radiusCells ?? 1);
            if (out) prunedCount++;
            return !out;
          }),
        entrances: layer.caveSystem.entrances
          .map((ent) => {
            const p = transformPoint({ x: ent.x, y: ent.y });
            return { ...ent, x: p.x, y: p.y };
          })
          .filter((ent) => {
            if (!pruneOutside) return true;
            const out = pointOutside({ x: ent.x, y: ent.y }, newW, newH, ent.widthCells);
            if (out) prunedCount++;
            return !out;
          }),
      };
    }

    if (layer.waterRegions) {
      next.waterRegions = layer.waterRegions
        .map((wr) => ({
          ...wr,
          points: transformPoints(wr.points),
          cutouts: wr.cutouts?.map((c) => transformPoints(c)),
        }))
        .filter((wr) => {
          if (!pruneOutside) return true;
          const out = allPointsOutside(wr.points, 0, 0, newW, newH, wr.widthCells ?? 0.5);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.walls) {
      next.walls = layer.walls
        .map((w) => ({
          ...w,
          points: transformPoints(w.points),
        }))
        .filter((w) => {
          if (!pruneOutside) return true;
          const out = allPointsOutside(w.points, 0, 0, newW, newH, w.thicknessCells);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.portals) {
      next.portals = layer.portals
        .map((p) => {
          const np = transformPoint({ x: p.x, y: p.y });
          return { ...p, x: np.x, y: np.y };
        })
        .filter((p) => {
          if (!pruneOutside) return true;
          const out = pointOutside({ x: p.x, y: p.y }, newW, newH, p.widthCells * 0.5);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.paths) {
      next.paths = layer.paths
        .map((pa) => ({
          ...pa,
          points: transformPoints(pa.points),
        }))
        .filter((pa) => {
          if (!pruneOutside) return true;
          const out = allPointsOutside(pa.points, 0, 0, newW, newH, pa.widthCells * 0.5);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.roofs) {
      next.roofs = layer.roofs
        .map((rf) => ({
          ...rf,
          points: transformPoints(rf.points),
        }))
        .filter((rf) => {
          if (!pruneOutside) return true;
          const out = allPointsOutside(rf.points, 0, 0, newW, newH, rf.widthCells * 0.5);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.objects) {
      next.objects = layer.objects
        .map((o) => {
          const np = transformPoint({ x: o.x, y: o.y });
          return { ...o, x: np.x, y: np.y };
        })
        .filter((o) => {
          if (!pruneOutside) return true;
          const margin = Math.max(o.widthCells, o.heightCells) * 0.5;
          const out = pointOutside({ x: o.x, y: o.y }, newW, newH, margin);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.scatterZones) {
      next.scatterZones = layer.scatterZones
        .map((sc) => ({
          ...sc,
          polygon: transformPoints(sc.polygon),
          placements: sc.placements
            .map((pl) => {
              const np = transformPoint({ x: pl.x, y: pl.y });
              return { ...pl, x: np.x, y: np.y };
            })
            .filter((pl) => !pruneOutside || !pointOutside({ x: pl.x, y: pl.y }, newW, newH, 0.5)),
        }))
        .filter((sc) => {
          if (!pruneOutside) return true;
          const out = allPointsOutside(sc.polygon, 0, 0, newW, newH, 0.5);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.lights) {
      next.lights = layer.lights
        .map((lt) => {
          const np = transformPoint({ x: lt.x, y: lt.y });
          return { ...lt, x: np.x, y: np.y };
        })
        .filter((lt) => {
          if (!pruneOutside) return true;
          const out = pointOutside({ x: lt.x, y: lt.y }, newW, newH, 0.5);
          if (out) prunedCount++;
          return !out;
        });
    }

    if (layer.dmNotes) {
      next.dmNotes = layer.dmNotes
        .map((n) => {
          const np = transformPoint({ x: n.x, y: n.y });
          return { ...n, x: np.x, y: np.y };
        })
        .filter((n) => {
          if (!pruneOutside) return true;
          const out = pointOutside({ x: n.x, y: n.y }, newW, newH, 0.5);
          if (out) prunedCount++;
          return !out;
        });
    }

    return next;
  });

  let nextWorld = doc.world;
  let nextWorldRealms = doc.worldRealms;
  if (doc.mode === "world" && doc.world) {
    const worldRes = resizeWorldData(
      doc.world,
      oldW,
      oldH,
      newW,
      newH,
      dx,
      dy,
      worldStrategy,
      pruneOutside,
    );
    nextWorld = worldRes.world;
    prunedCount += worldRes.pruned;

    if (doc.worldRealms) {
      const updatedRealms: Record<string, WorldMapData> = {};
      for (const [realmId, realmWorld] of Object.entries(doc.worldRealms)) {
        if (realmId === doc.activeLevelId || realmWorld === doc.world) {
          updatedRealms[realmId] = nextWorld;
        } else {
          const realmRes = resizeWorldData(
            realmWorld,
            oldW,
            oldH,
            newW,
            newH,
            dx,
            dy,
            worldStrategy,
            pruneOutside,
          );
          updatedRealms[realmId] = realmRes.world;
          prunedCount += realmRes.pruned;
        }
      }
      nextWorldRealms = updatedRealms;
    }
  }

  let nextReferenceOverlay = doc.referenceOverlay;
  if (doc.referenceOverlay) {
    if (isWorldStretch) {
      nextReferenceOverlay = {
        ...doc.referenceOverlay,
        centerXCells: doc.referenceOverlay.centerXCells * sx,
        centerYCells: doc.referenceOverlay.centerYCells * sy,
        widthCells: doc.referenceOverlay.widthCells * sx,
        heightCells: doc.referenceOverlay.heightCells * sy,
      };
    } else {
      nextReferenceOverlay = {
        ...doc.referenceOverlay,
        centerXCells: doc.referenceOverlay.centerXCells + dx,
        centerYCells: doc.referenceOverlay.centerYCells + dy,
      };
    }
  }

  const nextDoc: DcMapDocument = {
    ...doc,
    meta: {
      ...doc.meta,
      updatedAt: new Date().toISOString(),
    },
    canvas: {
      ...doc.canvas,
      widthCells: newW,
      heightCells: newH,
      ppi: req.ppi !== undefined ? req.ppi : doc.canvas.ppi,
      targetProfile: req.targetProfile !== undefined ? req.targetProfile : doc.canvas.targetProfile,
      grid:
        req.gridType !== undefined
          ? {
              ...doc.canvas.grid,
              type: req.gridType,
              visible: req.gridType === "none" ? false : true,
            }
          : doc.canvas.grid,
    },
    layers: nextLayers,
    world: nextWorld,
    ...(nextWorldRealms ? { worldRealms: nextWorldRealms } : {}),
    referenceOverlay: nextReferenceOverlay,
  };

  return {
    doc: nextDoc,
    dx: isWorldStretch ? 0 : dx,
    dy: isWorldStretch ? 0 : dy,
    newWidth: newW,
    newHeight: newH,
    prunedCount,
  };
}
