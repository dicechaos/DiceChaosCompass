import {
  resolveWorldEntityLayerId,
  resolveWorldLabelLayerId,
} from "@/engine/layerMeta";
import { getObjectMorphLocalBounds, hasActiveObjectMorph } from "@/engine/objectMorphEngine";
import type {
  DcMapDocument,
  ObjectStamp,
  Point2D,
  WorldLabel,
} from "@/types/map";

export type MultiWorldEntityKind =
  | "world_label"
  | "world_river"
  | "world_trail"
  | "world_region"
  | "world_pin";

export interface MultiWorldEntityRef {
  kind: MultiWorldEntityKind;
  layerId: string;
  id: string;
}

export function isMultiWorldEntityKind(kind: string): kind is MultiWorldEntityKind {
  return (
    kind === "world_label" ||
    kind === "world_river" ||
    kind === "world_trail" ||
    kind === "world_region" ||
    kind === "world_pin"
  );
}

export interface GroupRect2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface MultiObjectRef {
  layerId: string;
  id: string;
}

export type MarqueeHitMode = "touch" | "contain";
export type GroupRotateMode = "group" | "in_place";
export type GroupFlipAxis = "horizontal" | "vertical";

export interface GroupAffineTransform {
  dx: number;
  dy: number;
  pivotX: number;
  pivotY: number;
  deltaRad: number;
  scale: number;
  scaleProps: boolean;
  rotateMode: GroupRotateMode;
}

/**
 * Returns the 4 world-grid corners of an ObjectStamp's rotated bounding box.
 * `insetRatio` (< 1) slightly shrinks the box to avoid snagging transparent PNG margins.
 */
export function getObjectObbCorners(
  obj: Pick<ObjectStamp, "x" | "y" | "widthCells" | "heightCells" | "rotationRad"> & {
    flipX?: boolean;
    flipY?: boolean;
    morph?: ObjectStamp["morph"];
  },
  insetRatio = 1,
): [Point2D, Point2D, Point2D, Point2D] {
  const cos = Math.cos(obj.rotationRad || 0);
  const sin = Math.sin(obj.rotationRad || 0);
  if (hasActiveObjectMorph(obj)) {
    const b = getObjectMorphLocalBounds(obj);
    const sx = obj.flipX ? -1 : 1;
    const sy = obj.flipY ? -1 : 1;
    const x0 = Math.min(b.minX * sx, b.maxX * sx) * insetRatio;
    const x1 = Math.max(b.minX * sx, b.maxX * sx) * insetRatio;
    const y0 = Math.min(b.minY * sy, b.maxY * sy) * insetRatio;
    const y1 = Math.max(b.minY * sy, b.maxY * sy) * insetRatio;
    const toWorld = (lx: number, ly: number): Point2D => ({
      x: obj.x + lx * cos - ly * sin,
      y: obj.y + lx * sin + ly * cos,
    });
    return [toWorld(x0, y0), toWorld(x1, y0), toWorld(x1, y1), toWorld(x0, y1)];
  }
  const hw = Math.max(0.05, obj.widthCells * 0.5 * insetRatio);
  const hh = Math.max(0.05, obj.heightCells * 0.5 * insetRatio);
  const ux = hw * cos;
  const uy = hw * sin;
  const vx = -hh * sin;
  const vy = hh * cos;
  return [
    { x: obj.x - ux - vx, y: obj.y - uy - vy },
    { x: obj.x + ux - vx, y: obj.y + uy - vy },
    { x: obj.x + ux + vx, y: obj.y + uy + vy },
    { x: obj.x - ux + vx, y: obj.y - uy + vy },
  ];
}

/**
 * Axis-aligned bounding box tightly enclosing an ObjectStamp's rotated corners.
 */
export function getObjectWorldAabb(
  obj: Pick<ObjectStamp, "x" | "y" | "widthCells" | "heightCells" | "rotationRad"> & {
    flipX?: boolean;
    flipY?: boolean;
    morph?: ObjectStamp["morph"];
  },
  insetRatio = 1,
): GroupRect2D {
  const corners = getObjectObbCorners(obj, insetRatio);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
  };
}

/**
 * Unified axis-aligned bounding box tightly enclosing all rotated corners of a group of props.
 */
export function getGroupBounds(
  objects: ReadonlyArray<
    Pick<ObjectStamp, "x" | "y" | "widthCells" | "heightCells" | "rotationRad"> & {
      flipX?: boolean;
      flipY?: boolean;
      morph?: ObjectStamp["morph"];
    }
  >,
): GroupRect2D | null {
  if (objects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const obj of objects) {
    const corners = getObjectObbCorners(obj, 1);
    for (const c of corners) {
      if (c.x < minX) minX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.x > maxX) maxX = c.x;
      if (c.y > maxY) maxY = c.y;
    }
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
  };
}

/**
 * Exact SAT check between an axis-aligned marquee rectangle and a rotated ObjectStamp OBB.
 * - `touch`: true if any part of the object's slightly-inset footprint overlaps the marquee.
 * - `contain`: true only if all 4 rotated corners of the footprint lie inside the marquee.
 */
export function doesObjectMatchMarquee(
  obj: Pick<ObjectStamp, "x" | "y" | "widthCells" | "heightCells" | "rotationRad">,
  rect: { x0: number; y0: number; x1: number; y1: number },
  mode: MarqueeHitMode = "touch",
): boolean {
  const x0 = Math.min(rect.x0, rect.x1);
  const x1 = Math.max(rect.x0, rect.x1);
  const y0 = Math.min(rect.y0, rect.y1);
  const y1 = Math.max(rect.y0, rect.y1);

  if (mode === "contain") {
    const corners = getObjectObbCorners(obj, 0.92);
    for (const c of corners) {
      if (c.x < x0 || c.x > x1 || c.y < y0 || c.y > y1) return false;
    }
    return true;
  }

  // Fast AABB reject on the world axes (first 2 SAT axes)
  const insetRatio = 0.96;
  const aabb = getObjectWorldAabb(obj, insetRatio);
  if (aabb.maxX < x0 || aabb.minX > x1 || aabb.maxY < y0 || aabb.minY > y1) {
    return false;
  }

  // Project the 4 marquee rectangle corners onto the OBB's 2 local axes
  const hw = Math.max(0.05, obj.widthCells * 0.5 * insetRatio);
  const hh = Math.max(0.05, obj.heightCells * 0.5 * insetRatio);
  const cos = Math.cos(-(obj.rotationRad || 0));
  const sin = Math.sin(-(obj.rotationRad || 0));

  let minLx = Infinity;
  let maxLx = -Infinity;
  let minLy = Infinity;
  let maxLy = -Infinity;
  const rx = [x0 - obj.x, x1 - obj.x];
  const ry = [y0 - obj.y, y1 - obj.y];
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      const dx = rx[ix];
      const dy = ry[iy];
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (lx < minLx) minLx = lx;
      if (lx > maxLx) maxLx = lx;
      if (ly < minLy) minLy = ly;
      if (ly > maxLy) maxLy = ly;
    }
  }
  return maxLx >= -hw && minLx <= hw && maxLy >= -hh && minLy <= hh;
}

/**
 * Collects all eligible unlocked objects inside a marquee rectangle.
 * Shared by live drag-preview highlighting and pointerup commit so preview is 100% WYSIWYG.
 */
export function collectMarqueeObjects(
  doc: DcMapDocument,
  rect: { x0: number; y0: number; x1: number; y1: number },
  opts: {
    dmViewMode: boolean;
    restrictFloor: boolean;
    mode: MarqueeHitMode;
    baseSelection?: ReadonlyArray<MultiObjectRef>;
    additive?: boolean;
  },
): MultiObjectRef[] {
  const result: MultiObjectRef[] = [];
  const seen = new Set<string>();
  if (opts.additive && opts.baseSelection) {
    for (const ref of opts.baseSelection) {
      const key = `${ref.layerId}:${ref.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push({ layerId: ref.layerId, id: ref.id });
      }
    }
  }
  for (const lyr of doc.layers) {
    if (!lyr.visible || lyr.locked || !lyr.objects?.length) continue;
    if (lyr.dmOnly && !opts.dmViewMode) continue;
    if (opts.restrictFloor && lyr.levelId !== doc.activeLevelId) continue;
    for (const o of lyr.objects) {
      if (o.locked) continue;
      if (doesObjectMatchMarquee(o, rect, opts.mode)) {
        const key = `${lyr.id}:${o.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          result.push({ layerId: lyr.id, id: o.id });
        }
      }
    }
  }
  return result;
}

/**
 * Resolves MultiObjectRef entries against a document, preserving only live unlocked objects on unlocked visible layers.
 */
export function resolveMultiSelectedObjects(
  doc: DcMapDocument,
  refs: ReadonlyArray<MultiObjectRef>,
  includeLocked = false,
): Array<{ layerId: string; obj: ObjectStamp }> {
  if (refs.length === 0) return [];
  const byLayer = new Map<string, Set<string>>();
  for (const r of refs) {
    let s = byLayer.get(r.layerId);
    if (!s) {
      s = new Set();
      byLayer.set(r.layerId, s);
    }
    s.add(r.id);
  }
  const out: Array<{ layerId: string; obj: ObjectStamp }> = [];
  for (const lyr of doc.layers) {
    const ids = byLayer.get(lyr.id);
    if (!ids || !lyr.visible || (!includeLocked && lyr.locked) || !lyr.objects?.length) continue;
    for (const o of lyr.objects) {
      if (ids.has(o.id) && (includeLocked || !o.locked)) {
        out.push({ layerId: lyr.id, obj: o });
      }
    }
  }
  return out;
}

/**
 * Uniformly clamps a group scale factor so every member remains within [minSize, maxSize]
 * without breaking relative proportions across the cluster.
 */
export function computeSafeGroupScale(
  objects: ReadonlyArray<Pick<ObjectStamp, "widthCells" | "heightCells">>,
  rawScale: number,
  minSize: number,
  maxSize: number,
  scaleProps: boolean,
): number {
  if (!Number.isFinite(rawScale) || rawScale <= 0) return 1;
  if (!scaleProps || objects.length === 0) {
    return Math.max(0.15, Math.min(6.0, rawScale));
  }
  const hardFloor = Math.min(minSize, 0.06);
  let minRatio = 0.1;
  let maxRatio = 10.0;
  for (const o of objects) {
    const w = Math.max(0.04, o.widthCells);
    const h = Math.max(0.04, o.heightCells);
    // Allow shrinking even when a group includes tiny tabletop clutter (mugs, goblets, candles)
    const objMinW = Math.min(minSize, Math.max(hardFloor, w * 0.25));
    const objMinH = Math.min(minSize, Math.max(hardFloor, h * 0.25));
    minRatio = Math.max(minRatio, objMinW / w, objMinH / h);
    maxRatio = Math.min(maxRatio, Math.max(1, maxSize / w), Math.max(1, maxSize / h));
  }
  if (minRatio > maxRatio) {
    return 1;
  }
  return Math.max(minRatio, Math.min(maxRatio, rawScale));
}

/**
 * Applies a rigid/affine group transform (scale around pivot, orbit or in-place rotate, translate)
 * to a single ObjectStamp, returning the updated spatial properties.
 */
export function applyGroupTransformToObject(
  obj: Pick<ObjectStamp, "x" | "y" | "widthCells" | "heightCells" | "rotationRad">,
  xform: GroupAffineTransform,
): Pick<ObjectStamp, "x" | "y" | "widthCells" | "heightCells" | "rotationRad"> {
  const ox = (obj.x - xform.pivotX) * xform.scale;
  const oy = (obj.y - xform.pivotY) * xform.scale;

  let rx = ox;
  let ry = oy;
  if (xform.rotateMode === "group" && xform.deltaRad !== 0) {
    const cos = Math.cos(xform.deltaRad);
    const sin = Math.sin(xform.deltaRad);
    rx = ox * cos - oy * sin;
    ry = ox * sin + oy * cos;
  }

  return {
    x: xform.pivotX + rx + xform.dx,
    y: xform.pivotY + ry + xform.dy,
    widthCells: xform.scaleProps ? obj.widthCells * xform.scale : obj.widthCells,
    heightCells: xform.scaleProps ? obj.heightCells * xform.scale : obj.heightCells,
    rotationRad: (obj.rotationRad || 0) + xform.deltaRad,
  };
}

/**
 * Mirrors an ObjectStamp across a horizontal (x = pivotX) or vertical (y = pivotY) group axis.
 * Uses exact 2D reflection algebra: S_x * R(theta) = R(-theta) * S_x and S_y * R(theta) = R(-theta) * S_y.
 */
export function applyGroupFlipToObject(
  obj: Pick<ObjectStamp, "x" | "y" | "rotationRad" | "flipX" | "flipY">,
  axis: GroupFlipAxis,
  pivotX: number,
  pivotY: number,
): Pick<ObjectStamp, "x" | "y" | "rotationRad" | "flipX" | "flipY"> {
  if (axis === "horizontal") {
    return {
      x: 2 * pivotX - obj.x,
      y: obj.y,
      rotationRad: -(obj.rotationRad || 0),
      flipX: !obj.flipX,
      flipY: Boolean(obj.flipY),
    };
  }
  return {
    x: obj.x,
    y: 2 * pivotY - obj.y,
    rotationRad: -(obj.rotationRad || 0),
    flipX: Boolean(obj.flipX),
    flipY: !obj.flipY,
  };
}

// ---------------------------------------------------------------------------
// Unified Multi-Entity Marquee & Bounds Helpers for World Atlas
// (Rivers, Labels, Trails / Roads, Political Regions, Sub-Map Pins)
// ---------------------------------------------------------------------------

/** Exact Liang-Barsky segment-vs-AABB intersection test (catches long rivers/trails crossing a box!). */
function segmentIntersectsRect(
  a: Point2D,
  b: Point2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const checks: Array<[number, number]> = [
    [-dx, a.x - x0],
    [dx, x1 - a.x],
    [-dy, a.y - y0],
    [dy, y1 - a.y],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

function pointInPolygon2D(pt: Point2D, poly: ReadonlyArray<Point2D>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const hit =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function doesPolylineMatchMarquee(
  points: ReadonlyArray<Point2D>,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  mode: MarqueeHitMode,
  closed = false,
): boolean {
  if (points.length === 0) return false;
  if (mode === "contain") {
    for (const p of points) {
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) return false;
    }
    return true;
  }
  for (const p of points) {
    if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) return true;
  }
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    if (segmentIntersectsRect(points[i], points[i + 1], x0, y0, x1, y1)) return true;
  }
  if (closed && n >= 3) {
    if (segmentIntersectsRect(points[n - 1], points[0], x0, y0, x1, y1)) return true;
    const mid = { x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5 };
    if (pointInPolygon2D(mid, points)) return true;
  }
  return false;
}

export function getWorldLabelApproxBounds(lbl: Pick<WorldLabel, "x" | "y" | "text" | "fontSizePx" | "lineHeight">): GroupRect2D {
  const lines = (lbl.text || "Label").split(/\r?\n/);
  const maxChars = Math.max(2, ...lines.map((l) => l.length));
  const cellH = Math.max(0.28, (lbl.fontSizePx || 12) / 30);
  const halfW = Math.max(0.35, maxChars * cellH * 0.31);
  const halfH = Math.max(0.22, lines.length * cellH * (lbl.lineHeight ?? 1.15) * 0.52);
  return {
    minX: lbl.x - halfW,
    minY: lbl.y - halfH,
    maxX: lbl.x + halfW,
    maxY: lbl.y + halfH,
    width: halfW * 2,
    height: halfH * 2,
    cx: lbl.x,
    cy: lbl.y,
  };
}

/**
 * Collects eligible unlocked World Atlas entities (Rivers, Labels, Trails, Political Regions,
 * Sub-Map Pins) inside a marquee rectangle, respecting layer visibility/locks, DM view, and
 * active World Selection Filter.
 */
export function collectMarqueeWorldEntities(
  doc: DcMapDocument,
  rect: { x0: number; y0: number; x1: number; y1: number },
  opts: {
    dmViewMode: boolean;
    filter: "all" | MultiWorldEntityKind;
    mode: MarqueeHitMode;
    baseSelection?: ReadonlyArray<MultiWorldEntityRef>;
    additive?: boolean;
  },
): MultiWorldEntityRef[] {
  if (doc.mode !== "world" || !doc.world) return [];
  const world = doc.world;
  const x0 = Math.min(rect.x0, rect.x1);
  const x1 = Math.max(rect.x0, rect.x1);
  const y0 = Math.min(rect.y0, rect.y1);
  const y1 = Math.max(rect.y0, rect.y1);

  const result: MultiWorldEntityRef[] = [];
  const seen = new Set<string>();
  const pushUnique = (ref: MultiWorldEntityRef) => {
    const key = `${ref.kind}:${ref.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(ref);
    }
  };

  if (opts.additive && opts.baseSelection) {
    for (const ref of opts.baseSelection) pushUnique(ref);
  }

  const layerById = new Map(doc.layers.map((l) => [l.id, l]));
  const isLayerEditable = (layerId: string | null | undefined): boolean => {
    if (!layerId || layerId === "__world__") return true;
    const lyr = layerById.get(layerId);
    if (!lyr) return true;
    if (!lyr.visible || lyr.locked) return false;
    if (lyr.dmOnly && !opts.dmViewMode) return false;
    return true;
  };

  const allow = (k: MultiWorldEntityKind) => opts.filter === "all" || opts.filter === k;

  if (allow("world_river") && world.riversVisible !== false) {
    for (const riv of world.rivers) {
      const lyrId = resolveWorldEntityLayerId(doc, "world_rivers", riv, doc.activeLevelId) ?? "__world__";
      if (!isLayerEditable(lyrId)) continue;
      if (doesPolylineMatchMarquee(riv.points, x0, y0, x1, y1, opts.mode, false)) {
        pushUnique({ kind: "world_river", layerId: lyrId, id: riv.id });
      }
    }
  }

  if (allow("world_trail") && world.trailsVisible !== false) {
    for (const tr of world.trails) {
      const lyrId = resolveWorldEntityLayerId(doc, "world_trails", tr, doc.activeLevelId) ?? "__world__";
      if (!isLayerEditable(lyrId)) continue;
      if (doesPolylineMatchMarquee(tr.points, x0, y0, x1, y1, opts.mode, false)) {
        pushUnique({ kind: "world_trail", layerId: lyrId, id: tr.id });
      }
    }
  }

  if (allow("world_region") && world.politicalOverlayVisible !== false) {
    for (const reg of world.regions) {
      const lyrId = resolveWorldEntityLayerId(doc, "world_regions", reg, doc.activeLevelId) ?? "__world__";
      if (!isLayerEditable(lyrId)) continue;
      if (doesPolylineMatchMarquee(reg.polygon, x0, y0, x1, y1, opts.mode, true)) {
        pushUnique({ kind: "world_region", layerId: lyrId, id: reg.id });
      }
    }
  }

  if (allow("world_label") && world.labelsVisible !== false) {
    for (const lbl of world.labels) {
      if (lbl.dmOnly && !opts.dmViewMode) continue;
      const lyrId = resolveWorldLabelLayerId(doc, lbl, doc.activeLevelId) ?? "__world__";
      if (!isLayerEditable(lyrId)) continue;
      const b = getWorldLabelApproxBounds(lbl);
      const hit =
        opts.mode === "contain"
          ? b.minX >= x0 && b.maxX <= x1 && b.minY >= y0 && b.maxY <= y1
          : b.maxX >= x0 && b.minX <= x1 && b.maxY >= y0 && b.minY <= y1;
      if (hit) {
        pushUnique({ kind: "world_label", layerId: lyrId, id: lbl.id });
      }
    }
  }

  if (allow("world_pin")) {
    const pad = opts.mode === "contain" ? 0 : 0.35;
    for (const pin of world.subMapPins) {
      if (pin.x >= x0 - pad && pin.x <= x1 + pad && pin.y >= y0 - pad && pin.y <= y1 + pad) {
        pushUnique({ kind: "world_pin", layerId: "__world__", id: pin.id });
      }
    }
  }

  return result;
}

export function getWorldEntitiesBounds(
  doc: DcMapDocument,
  refs: ReadonlyArray<MultiWorldEntityRef>,
): GroupRect2D | null {
  if (!doc.world || refs.length === 0) return null;
  const world = doc.world;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const expandPt = (x: number, y: number, pad = 0) => {
    if (x - pad < minX) minX = x - pad;
    if (y - pad < minY) minY = y - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (y + pad > maxY) maxY = y + pad;
  };

  for (const r of refs) {
    if (r.kind === "world_river") {
      const riv = world.rivers.find((x) => x.id === r.id);
      if (riv) for (const p of riv.points) expandPt(p.x, p.y, 0.15);
    } else if (r.kind === "world_trail") {
      const tr = world.trails.find((x) => x.id === r.id);
      if (tr) for (const p of tr.points) expandPt(p.x, p.y, 0.12);
    } else if (r.kind === "world_region") {
      const reg = world.regions.find((x) => x.id === r.id);
      if (reg) for (const p of reg.polygon) expandPt(p.x, p.y, 0.1);
    } else if (r.kind === "world_label") {
      const lbl = world.labels.find((x) => x.id === r.id);
      if (lbl) {
        const b = getWorldLabelApproxBounds(lbl);
        expandPt(b.minX, b.minY);
        expandPt(b.maxX, b.maxY);
      }
    } else if (r.kind === "world_pin") {
      const pin = world.subMapPins.find((x) => x.id === r.id);
      if (pin) expandPt(pin.x, pin.y, 0.35);
    }
  }

  if (!Number.isFinite(minX)) return null;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
  };
}

export function describeMultiWorldEntities(
  refs: ReadonlyArray<MultiWorldEntityRef>,
): {
  count: number;
  singleKind: MultiWorldEntityKind | null;
  uniformKind: MultiWorldEntityKind | null;
  nounSingular: string;
  nounPlural: string;
  noun: string;
  label: string;
} {
  const count = refs.length;
  if (count === 0) {
    return {
      count: 0,
      singleKind: null,
      uniformKind: null,
      nounSingular: "item",
      nounPlural: "items",
      noun: "Items",
      label: "0 Items",
    };
  }
  const firstKind = refs[0].kind;
  const allSame = refs.every((r) => r.kind === firstKind);
  if (!allSame) {
    const noun = count === 1 ? "World Item" : "World Items";
    return {
      count,
      singleKind: null,
      uniformKind: null,
      nounSingular: "world item",
      nounPlural: "world items",
      noun,
      label: `${count} ${noun}`,
    };
  }
  const nouns: Record<MultiWorldEntityKind, [string, string, string, string]> = {
    world_river: ["river", "rivers", "River", "Rivers"],
    world_label: ["label", "labels", "Label", "Labels"],
    world_trail: ["trail", "trails", "Trail", "Trails"],
    world_region: ["region", "regions", "Region", "Regions"],
    world_pin: ["pin", "pins", "Pin", "Pins"],
  };
  const [nounSingular, nounPlural, titleSingular, titlePlural] = nouns[firstKind];
  const noun = count === 1 ? titleSingular : titlePlural;
  return {
    count,
    singleKind: firstKind,
    uniformKind: firstKind,
    nounSingular,
    nounPlural,
    noun,
    label: `${count} ${noun}`,
  };
}
