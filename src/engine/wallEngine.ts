import {
  convertLegacyWallCurveToSegments,
  distanceToSegment,
  distanceToWall,
  getWallSegmentArcInfo,
  getWallSegmentCount,
  hasWallSegmentCurves,
  normalizeWallSegmentCurves,
  sampleCatmullRom,
  sampleWallPoints,
  sampleWallSegmentArc,
} from "@/engine/geometry";
import type {
  MapLayer,
  Point2D,
  PortalNode,
  SplinePath,
  WallPolygonShape,
  WallSegment,
  WorldRiver,
  WorldTrail,
} from "@/types/map";

export interface BoxWallResult {
  points: Point2D[];
  width: number;
  height: number;
  center: Point2D;
  rotationDeg: number;
}

export interface CircleWallResult {
  points: Point2D[];
  curved: boolean;
  radiusX: number;
  radiusY: number;
}

export interface ThreePointArcResult {
  points: Point2D[];
  curved: boolean;
  radius: number;
  sweepDeg: number;
  sagitta: number;
}

export interface CorridorWallsResult {
  walls: Array<{ points: Point2D[]; closed: boolean; curved: boolean }>;
  floorPolygon: Point2D[];
}

export interface WallSnapTarget {
  point: Point2D;
  kind: "vertex" | "edge";
  wallId: string;
  dist: number;
}

export interface WallCutHit {
  layerId: string;
  wall: WallSegment;
  point: Point2D;
  arcLength: number;
  totalLength: number;
  tangentRad: number;
  dist: number;
}

function signedPolyArea(pts: Point2D[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum * 0.5;
}

function roundPt(p: Point2D): Point2D {
  return {
    x: Math.round(p.x * 1000) / 1000,
    y: Math.round(p.y * 1000) / 1000,
  };
}

/**
 * Builds a crisp 4-corner clockwise Box / Rectangular room wall polygon,
 * supporting Square lock (Shift), Center-Out drawing (Ctrl), and angled
 * city-street rotation (`rotationDeg` via Q/E or Shift+Wheel).
 */
export function buildBoxWallPoints(
  start: Point2D,
  end: Point2D,
  opts?: { square?: boolean; fromCenter?: boolean; rotationDeg?: number },
): BoxWallResult | null {
  const rotDeg = ((opts?.rotationDeg ?? 0) % 360 + 360) % 360;
  const rad = (rotDeg * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const vx = -uy;
  const vy = ux;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  let du = dx * ux + dy * uy;
  let dv = dx * vx + dy * vy;

  if (opts?.square) {
    const side = Math.max(Math.abs(du), Math.abs(dv));
    du = (du < 0 ? -1 : 1) * side;
    dv = (dv < 0 ? -1 : 1) * side;
  }

  let corners: Point2D[];
  let width: number;
  let height: number;
  let center: Point2D;

  if (opts?.fromCenter) {
    const hx = Math.abs(du);
    const hy = Math.abs(dv);
    width = hx * 2;
    height = hy * 2;
    if (width < 0.25 || height < 0.25) return null;
    center = { x: start.x, y: start.y };
    corners = [
      { x: center.x - hx * ux - hy * vx, y: center.y - hx * uy - hy * vy },
      { x: center.x + hx * ux - hy * vx, y: center.y + hx * uy - hy * vy },
      { x: center.x + hx * ux + hy * vx, y: center.y + hx * uy + hy * vy },
      { x: center.x - hx * ux + hy * vx, y: center.y - hx * uy + hy * vy },
    ];
  } else {
    width = Math.abs(du);
    height = Math.abs(dv);
    if (width < 0.25 || height < 0.25) return null;
    center = {
      x: start.x + 0.5 * du * ux + 0.5 * dv * vx,
      y: start.y + 0.5 * du * uy + 0.5 * dv * vy,
    };
    corners = [
      { x: start.x, y: start.y },
      { x: start.x + du * ux, y: start.y + du * uy },
      { x: start.x + du * ux + dv * vx, y: start.y + du * uy + dv * vy },
      { x: start.x + dv * vx, y: start.y + dv * vy },
    ];
  }

  // Ensure consistent clockwise screen-space winding (positive signed area in Y-down grid)
  if (signedPolyArea(corners) < 0) {
    corners.reverse();
  }

  return {
    points: corners.map(roundPt),
    width,
    height,
    center: roundPt(center),
    rotationDeg: rotDeg,
  };
}

/**
 * Builds a closed circular, oval, or regular polygonal tower/turret wall loop.
 * Matches Roof Studio's cone facets (Round, 6 Hex, 8 Octagon, 12 Dodecagon) 1:1.
 */
export function buildCircleOrPolygonWallPoints(
  center: Point2D,
  edgePt: Point2D,
  shape: WallPolygonShape,
  opts?: { rotationDeg?: number; snapRadiusStep?: number },
): CircleWallResult | null {
  const rotRad = ((opts?.rotationDeg ?? 0) * Math.PI) / 180;
  const step = opts?.snapRadiusStep ?? 0;
  const snapVal = (v: number) => (step > 0 ? Math.round(v / step) * step : v);

  if (shape === "oval") {
    const cos = Math.cos(-rotRad);
    const sin = Math.sin(-rotRad);
    const dx = edgePt.x - center.x;
    const dy = edgePt.y - center.y;
    const rx = snapVal(Math.abs(dx * cos - dy * sin));
    const ry = snapVal(Math.abs(dx * sin + dy * cos));
    if (rx < 0.25 || ry < 0.25) return null;
    const count = 16;
    const rCos = Math.cos(rotRad);
    const rSin = Math.sin(rotRad);
    const pts: Point2D[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      pts.push(
        roundPt({
          x: center.x + lx * rCos - ly * rSin,
          y: center.y + lx * rSin + ly * rCos,
        }),
      );
    }
    return { points: pts, curved: true, radiusX: rx, radiusY: ry };
  }

  const rawR = Math.hypot(edgePt.x - center.x, edgePt.y - center.y);
  const r = snapVal(rawR);
  if (r < 0.3) return null;

  const isRound = shape === "round";
  const sides =
    shape === "hex" ? 6 : shape === "octagon" ? 8 : shape === "dodecagon" ? 12 : 16;
  // Octagons default flat-top (classic fortress turret); hex/dodecagon align cleanly with cardinal axes
  const baseOffset = shape === "octagon" ? Math.PI / 8 : -Math.PI / 2;
  const startAngle = baseOffset + rotRad;

  const pts: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const a = startAngle + (i / sides) * Math.PI * 2;
    pts.push(
      roundPt({
        x: center.x + Math.cos(a) * r,
        y: center.y + Math.sin(a) * r,
      }),
    );
  }
  return { points: pts, curved: isRound, radiusX: r, radiusY: r };
}

/**
 * Builds an exact circular arc wall passing through `start`, `end`, and the
 * perpendicular bulge point derived from `bulgeHandle` (for bay windows,
 * cathedral apses, amphitheaters, and curved street facades).
 */
export function buildThreePointArcWallPoints(
  start: Point2D,
  end: Point2D,
  bulgeHandle: Point2D,
  opts?: { snapArcPreset?: boolean },
): ThreePointArcResult | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const chord = Math.hypot(dx, dy);
  if (chord < 0.25) return null;

  const midX = (start.x + end.x) * 0.5;
  const midY = (start.y + end.y) * 0.5;
  const nx = -dy / chord;
  const ny = dx / chord;

  let sagitta = (bulgeHandle.x - midX) * nx + (bulgeHandle.y - midY) * ny;
  // Clamp extreme bulge so we stay within <= 260° clean architectural arcs
  const maxSagitta = chord * 1.15;
  sagitta = Math.max(-maxSagitta, Math.min(maxSagitta, sagitta));

  if (opts?.snapArcPreset) {
    const sign = sagitta < 0 ? -1 : 1;
    const absS = Math.abs(sagitta);
    const presets = [0, chord * 0.20710678, chord * 0.5]; // Straight, 90° quarter-arc, 180° semicircle
    let best = presets[0];
    let bestDiff = Infinity;
    for (const p of presets) {
      const d = Math.abs(absS - p);
      if (d < bestDiff) {
        bestDiff = d;
        best = p;
      }
    }
    sagitta = sign * best;
  }

  if (Math.abs(sagitta) < 0.08) {
    return {
      points: [roundPt(start), roundPt(end)],
      curved: false,
      radius: Infinity,
      sweepDeg: 0,
      sagitta: 0,
    };
  }

  const halfChord = chord * 0.5;
  const absS = Math.abs(sagitta);
  const sign = sagitta >= 0 ? 1 : -1;
  const radius = (absS * absS + halfChord * halfChord) / (2 * absS);
  const centerDist = radius - absS;
  // Circle center sits on the OPPOSITE side of the chord from the bulge apex when absS < halfChord
  const cx = midX - nx * sign * centerDist;
  const cy = midY - ny * sign * centerDist;

  const angStart = Math.atan2(start.y - cy, start.x - cx);
  const angEnd = Math.atan2(end.y - cy, end.x - cx);
  const apexX = midX + nx * sagitta;
  const apexY = midY + ny * sagitta;
  const angApex = Math.atan2(apexY - cy, apexX - cx);

  // Determine signed sweep from angStart -> angEnd that passes through angApex
  const normPos = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const ccwEnd = normPos(angEnd - angStart);
  const ccwApex = normPos(angApex - angStart);
  const sweepRad = ccwApex <= ccwEnd ? ccwEnd : -(Math.PI * 2 - ccwEnd);

  const segCount = Math.max(4, Math.min(16, Math.ceil(Math.abs(sweepRad) / (Math.PI / 8))));
  const pts: Point2D[] = [];
  for (let i = 0; i <= segCount; i++) {
    const t = i / segCount;
    const a = angStart + sweepRad * t;
    pts.push(
      roundPt({
        x: cx + Math.cos(a) * radius,
        y: cy + Math.sin(a) * radius,
      }),
    );
  }
  // Pin exact start & end so snapped wall junctions never drift by 0.001
  pts[0] = roundPt(start);
  pts[pts.length - 1] = roundPt(end);

  return {
    points: pts,
    curved: true,
    radius,
    sweepDeg: Math.round((Math.abs(sweepRad) * 180) / Math.PI),
    sagitta,
  };
}

/**
 * Builds parallel corridor/hallway walls at `widthCells` spacing from a centerline polyline.
 * Supports mitered L/T turns, optional Catmull-Rom curvature, optional sealed end caps,
 * and returns the enclosed interior `floorPolygon` for Auto-Fill Closed Rooms.
 */
export function buildCorridorWalls(
  centerline: Point2D[],
  widthCells: number,
  opts?: { curved?: boolean; capEnds?: boolean },
): CorridorWallsResult | null {
  if (centerline.length < 2) return null;
  const halfW = Math.max(0.4, widthCells * 0.5);
  const rawPts =
    opts?.curved && centerline.length >= 3
      ? sampleCatmullRom(centerline, 8, false)
      : centerline;

  // Deduplicate near-identical consecutive points
  const pts: Point2D[] = [rawPts[0]];
  for (let i = 1; i < rawPts.length; i++) {
    const prev = pts[pts.length - 1];
    if (Math.hypot(rawPts[i].x - prev.x, rawPts[i].y - prev.y) > 1e-3) {
      pts.push(rawPts[i]);
    }
  }
  if (pts.length < 2) return null;

  const leftPts: Point2D[] = [];
  const rightPts: Point2D[] = [];

  for (let i = 0; i < pts.length; i++) {
    let nx = 0;
    let ny = 0;
    let miterScale = 1;

    if (i === 0) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const len = Math.max(1e-6, Math.hypot(dx, dy));
      nx = -dy / len;
      ny = dx / len;
    } else if (i === pts.length - 1) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      const len = Math.max(1e-6, Math.hypot(dx, dy));
      nx = -dy / len;
      ny = dx / len;
    } else {
      const d1x = pts[i].x - pts[i - 1].x;
      const d1y = pts[i].y - pts[i - 1].y;
      const l1 = Math.max(1e-6, Math.hypot(d1x, d1y));
      const n1x = -d1y / l1;
      const n1y = d1x / l1;

      const d2x = pts[i + 1].x - pts[i].x;
      const d2y = pts[i + 1].y - pts[i].y;
      const l2 = Math.max(1e-6, Math.hypot(d2x, d2y));
      const n2x = -d2y / l2;
      const n2y = d2x / l2;

      const bx = n1x + n2x;
      const by = n1y + n2y;
      const bLen = Math.hypot(bx, by);
      if (bLen < 1e-4) {
        nx = n1x;
        ny = n1y;
      } else {
        nx = bx / bLen;
        ny = by / bLen;
        const dot = nx * n1x + ny * n1y;
        miterScale = dot > 0.25 ? Math.min(2.4, 1 / dot) : 2.4;
      }
    }

    const offset = halfW * miterScale;
    leftPts.push(roundPt({ x: pts[i].x + nx * offset, y: pts[i].y + ny * offset }));
    rightPts.push(roundPt({ x: pts[i].x - nx * offset, y: pts[i].y - ny * offset }));
  }

  const floorPolygon = [...leftPts, ...[...rightPts].reverse()];
  if (opts?.capEnds) {
    return {
      walls: [{ points: floorPolygon, closed: true, curved: false }],
      floorPolygon,
    };
  }
  return {
    walls: [
      { points: leftPts, closed: false, curved: false },
      { points: rightPts, closed: false, curved: false },
    ],
    floorPolygon,
  };
}

/**
 * Locks `(target - anchor)` to the nearest 45° architectural increment (0°, 45°, 90°, ...).
 */
export function constrainAngle45Deg(anchor: Point2D, target: Point2D): Point2D {
  const dx = target.x - anchor.x;
  const dy = target.y - anchor.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-5) return { ...target };
  const ang = Math.atan2(dy, dx);
  const step = Math.PI / 4;
  const locked = Math.round(ang / step) * step;
  return roundPt({
    x: anchor.x + Math.cos(locked) * len,
    y: anchor.y + Math.sin(locked) * len,
  });
}

/**
 * Finds the nearest existing wall corner (highest priority) or wall edge
 * within `maxDistCells` for airtight architectural T-junctions & room joins.
 */
export function findWallSnapTarget(
  point: Point2D,
  walls: WallSegment[],
  maxDistCells = 0.45,
): WallSnapTarget | null {
  let bestVertex: WallSnapTarget | null = null;
  for (const wall of walls) {
    for (const pt of wall.points) {
      const dist = Math.hypot(point.x - pt.x, point.y - pt.y);
      if (dist <= maxDistCells && (!bestVertex || dist < bestVertex.dist)) {
        bestVertex = { point: { x: pt.x, y: pt.y }, kind: "vertex", wallId: wall.id, dist };
      }
    }
  }
  // Prefer vertex/corner snap whenever reasonably close so corners never miss
  if (bestVertex) return bestVertex;

  let bestEdge: WallSnapTarget | null = null;
  for (const wall of walls) {
    if (wall.points.length < 2) continue;
    const pts = sampleWallPoints(wall, 8);
    const segCount = wall.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const hit = distanceToSegment(point, a, b);
      if (hit.dist <= maxDistCells && (!bestEdge || hit.dist < bestEdge.dist)) {
        bestEdge = {
          point: roundPt(hit.closest),
          kind: "edge",
          wallId: wall.id,
          dist: hit.dist,
        };
      }
    }
  }
  return bestEdge;
}

export type PolylineSplitShape = Pick<
  WallSegment,
  "points" | "closed" | "curved" | "segmentCurves"
>;

function getShapeWorkingPolyline(shape: PolylineSplitShape): Point2D[] {
  if (shape.points.length < 2) return [...shape.points];
  return sampleWallPoints(shape, 8).map((p) => ({ ...p }));
}

function getWallWorkingPolyline(wall: WallSegment): Point2D[] {
  return getShapeWorkingPolyline(wall);
}

interface ExactWallPiece {
  a: Point2D;
  b: Point2D;
  sagitta: number;
  length: number;
  startS: number;
  endS: number;
}

function buildExactWallPieces(
  wall: PolylineSplitShape,
  opts?: { convertLegacyCurves?: boolean },
): { pieces: ExactWallPiece[]; total: number } | null {
  const isLegacyCurved = wall.curved && !hasWallSegmentCurves(wall) && wall.points.length >= 3;
  if (isLegacyCurved && !opts?.convertLegacyCurves) {
    return null;
  }
  const pts = wall.points;
  const segCount = getWallSegmentCount(pts, wall.closed);
  if (segCount === 0) return null;
  const curves = isLegacyCurved ? convertLegacyWallCurveToSegments(wall) : wall.segmentCurves;
  const pieces: ExactWallPiece[] = [];
  let acc = 0;
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const info = getWallSegmentArcInfo(a, b, curves?.[i]);
    const len = info.curved ? info.radius * Math.abs(info.sweepRad) : info.chord;
    pieces.push({
      a,
      b,
      sagitta: info.curved ? info.sagitta : 0,
      length: len,
      startS: acc,
      endS: acc + len,
    });
    acc += len;
  }
  return { pieces, total: acc };
}

function sliceExactPiece(
  piece: ExactWallPiece,
  u0: number,
  u1: number,
): { a: Point2D; b: Point2D; sagitta: number } | null {
  const c0 = Math.max(0, Math.min(1, u0));
  const c1 = Math.max(0, Math.min(1, u1));
  if (c1 - c0 < 1e-4) return null;
  if (Math.abs(piece.sagitta) < 0.04) {
    return {
      a: roundPt({
        x: piece.a.x + (piece.b.x - piece.a.x) * c0,
        y: piece.a.y + (piece.b.y - piece.a.y) * c0,
      }),
      b: roundPt({
        x: piece.a.x + (piece.b.x - piece.a.x) * c1,
        y: piece.a.y + (piece.b.y - piece.a.y) * c1,
      }),
      sagitta: 0,
    };
  }
  const info = getWallSegmentArcInfo(piece.a, piece.b, piece.sagitta);
  if (!info.curved) {
    return {
      a: roundPt({
        x: piece.a.x + (piece.b.x - piece.a.x) * c0,
        y: piece.a.y + (piece.b.y - piece.a.y) * c0,
      }),
      b: roundPt({
        x: piece.a.x + (piece.b.x - piece.a.x) * c1,
        y: piece.a.y + (piece.b.y - piece.a.y) * c1,
      }),
      sagitta: 0,
    };
  }
  const ang0 = info.angStart + info.sweepRad * c0;
  const ang1 = info.angStart + info.sweepRad * c1;
  const subSweep = Math.abs(ang1 - ang0);
  const subStart =
    c0 <= 1e-5
      ? roundPt(piece.a)
      : roundPt({
          x: info.center.x + Math.cos(ang0) * info.radius,
          y: info.center.y + Math.sin(ang0) * info.radius,
        });
  const subEnd =
    c1 >= 1 - 1e-5
      ? roundPt(piece.b)
      : roundPt({
          x: info.center.x + Math.cos(ang1) * info.radius,
          y: info.center.y + Math.sin(ang1) * info.radius,
        });
  const subSagitta =
    Math.sign(info.sagitta) * info.radius * (1 - Math.cos(subSweep * 0.5));
  return {
    a: subStart,
    b: subEnd,
    sagitta: Math.abs(subSagitta) >= 0.04 ? Math.round(subSagitta * 1000) / 1000 : 0,
  };
}

function extractExactSubpath(
  pieces: ExactWallPiece[],
  sStart: number,
  sEnd: number,
): { points: Point2D[]; segmentCurves: Array<number | null> } {
  const points: Point2D[] = [];
  const segmentCurves: Array<number | null> = [];
  if (sEnd <= sStart + 1e-4) return { points, segmentCurves };
  for (const p of pieces) {
    if (p.endS <= sStart + 1e-4 || p.startS >= sEnd - 1e-4 || p.length < 1e-5) continue;
    const u0 = Math.max(0, (sStart - p.startS) / p.length);
    const u1 = Math.min(1, (sEnd - p.startS) / p.length);
    const sliced = sliceExactPiece(p, u0, u1);
    if (!sliced) continue;
    if (Math.hypot(sliced.b.x - sliced.a.x, sliced.b.y - sliced.a.y) < 1e-3 && Math.abs(sliced.sagitta) < 0.04) {
      continue;
    }
    if (points.length === 0) {
      points.push(sliced.a);
    }
    points.push(sliced.b);
    segmentCurves.push(Math.abs(sliced.sagitta) >= 0.04 ? sliced.sagitta : null);
  }
  return { points, segmentCurves };
}

function concatExactSubpaths(
  first: { points: Point2D[]; segmentCurves: Array<number | null> },
  second: { points: Point2D[]; segmentCurves: Array<number | null> },
): { points: Point2D[]; segmentCurves: Array<number | null> } {
  if (first.points.length < 2) return second;
  if (second.points.length < 2) return first;
  const points = [...first.points];
  const segmentCurves = [...first.segmentCurves];
  const tailPt = points[points.length - 1];
  const headPt = second.points[0];
  if (Math.hypot(tailPt.x - headPt.x, tailPt.y - headPt.y) <= 0.02) {
    points.push(...second.points.slice(1));
    segmentCurves.push(...second.segmentCurves);
  } else {
    points.push(...second.points);
    segmentCurves.push(null, ...second.segmentCurves);
  }
  return { points, segmentCurves };
}

function buildArcLengths(pts: Point2D[], closed: boolean): { cum: number[]; total: number } {
  const segCount = closed ? pts.length : pts.length - 1;
  const cum: number[] = [0];
  let total = 0;
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
    cum.push(total);
  }
  return { cum, total };
}

function extractOpenSubpath(
  pts: Point2D[],
  closed: boolean,
  cum: number[],
  sStart: number,
  sEnd: number,
): Point2D[] {
  const total = cum[cum.length - 1];
  if (total < 1e-5 || sEnd <= sStart + 1e-4) return [];
  const segCount = closed ? pts.length : pts.length - 1;

  const sampleAt = (s: number): Point2D => {
    const clamped = Math.max(0, Math.min(total, s));
    for (let i = 0; i < segCount; i++) {
      const c0 = cum[i];
      const c1 = cum[i + 1];
      if (clamped <= c1 + 1e-6 || i === segCount - 1) {
        const span = Math.max(1e-6, c1 - c0);
        const t = Math.max(0, Math.min(1, (clamped - c0) / span));
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        return roundPt({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return roundPt(pts[pts.length - 1]);
  };

  const out: Point2D[] = [sampleAt(sStart)];
  for (let i = 1; i <= segCount; i++) {
    const c = cum[i];
    if (c > sStart + 1e-4 && c < sEnd - 1e-4) {
      const v = roundPt(pts[i % pts.length]);
      const prev = out[out.length - 1];
      if (Math.hypot(v.x - prev.x, v.y - prev.y) > 1e-3) {
        out.push(v);
      }
    }
  }
  const endPt = sampleAt(sEnd);
  const prev = out[out.length - 1];
  if (Math.hypot(endPt.x - prev.x, endPt.y - prev.y) > 1e-3) {
    out.push(endPt);
  }
  return out.length >= 2 ? out : [];
}

/**
 * Locates the nearest visible, unlocked active-floor wall and exact arc-length position
 * for live Split / Breach hover previews and clicks.
 */
export function findWallCutHit(
  point: Point2D,
  layers: MapLayer[],
  activeLevelId: string,
  maxDistCells = 0.75,
): WallCutHit | null {
  let best: WallCutHit | null = null;
  for (let li = layers.length - 1; li >= 0; li--) {
    const layer = layers[li];
    if (!layer.visible || layer.locked || layer.levelId !== activeLevelId) continue;
    for (const wall of layer.walls ?? []) {
      if (wall.points.length < 2) continue;
      const pts = getWallWorkingPolyline(wall);
      const { cum, total } = buildArcLengths(pts, wall.closed);
      if (total < 1e-4) continue;
      const segCount = wall.closed ? pts.length : pts.length - 1;
      const threshold = Math.max(maxDistCells, wall.thicknessCells * 1.4);

      for (let i = 0; i < segCount; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const hit = distanceToSegment(point, a, b);
        if (hit.dist <= threshold && (!best || hit.dist < best.dist)) {
          const segLen = cum[i + 1] - cum[i];
          best = {
            layerId: layer.id,
            wall,
            point: roundPt(hit.closest),
            arcLength: cum[i] + hit.t * segLen,
            totalLength: total,
            tangentRad: Math.atan2(b.y - a.y, b.x - a.x),
            dist: hit.dist,
          };
        }
      }
    }
  }
  return best;
}

/**
 * Splits a wall cleanly at `arcLength`.
 * - Open wall -> 2 independent open WallSegments sharing the split vertex.
 * - Closed wall (e.g. Box Room or Tower) -> opens a seam cleanly at `arcLength`
 *   so a second click splits off any desired section without losing corners!
 */
export function splitWallAtArcLength(
  wall: WallSegment,
  arcLength: number,
  idPrefix = "wsplit",
): WallSegment[] {
  // Preserve exact per-segment circular arcs when splitting straight or mixed-curve walls!
  const exact = buildExactWallPieces(wall);
  if (exact && exact.total >= 0.2) {
    const { pieces, total } = exact;
    // Map polyline-based arcLength smoothly into exact analytical arcLength scale
    const workingPts = getWallWorkingPolyline(wall);
    const { total: workingTotal } = buildArcLengths(workingPts, wall.closed);
    const ratio = workingTotal > 1e-4 ? total / workingTotal : 1;
    const s = Math.max(0, Math.min(total, arcLength * ratio));

    if (wall.closed) {
      const seamS = s < 1e-3 || total - s < 1e-3 ? 0 : s;
      const combined =
        seamS === 0
          ? extractExactSubpath(pieces, 0, total)
          : concatExactSubpaths(extractExactSubpath(pieces, seamS, total), extractExactSubpath(pieces, 0, seamS));
      if (combined.points.length < 2) return [wall];
      return [
        {
          ...wall,
          id: wall.id,
          points: combined.points,
          closed: false,
          curved: false,
          segmentCurves: normalizeWallSegmentCurves(
            combined.points.length,
            false,
            combined.segmentCurves,
          ),
        },
      ];
    }

    if (s < 0.12 || total - s < 0.12) return [wall];
    const left = extractExactSubpath(pieces, 0, s);
    const right = extractExactSubpath(pieces, s, total);
    const out: WallSegment[] = [];
    if (left.points.length >= 2) {
      out.push({
        ...wall,
        id: `${idPrefix}-a-${wall.id}`,
        points: left.points,
        closed: false,
        curved: false,
        segmentCurves: normalizeWallSegmentCurves(left.points.length, false, left.segmentCurves),
      });
    }
    if (right.points.length >= 2) {
      out.push({
        ...wall,
        id: `${idPrefix}-b-${wall.id}`,
        points: right.points,
        closed: false,
        curved: false,
        segmentCurves: normalizeWallSegmentCurves(right.points.length, false, right.segmentCurves),
      });
    }
    return out.length > 0 ? out : [wall];
  }

  const pts = getWallWorkingPolyline(wall);
  const { cum, total } = buildArcLengths(pts, wall.closed);
  if (total < 0.2) return [wall];

  const s = Math.max(0, Math.min(total, arcLength));
  if (wall.closed) {
    // Open the closed loop cleanly at `s`: path runs [s..total] + [0..s]
    const tail = extractOpenSubpath(pts, true, cum, s, total);
    const head = extractOpenSubpath(pts, true, cum, 0, s);
    const combined: Point2D[] = [];
    for (const p of [...tail, ...head]) {
      const prev = combined[combined.length - 1];
      if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 1e-3) {
        combined.push(p);
      }
    }
    if (combined.length < 2) return [wall];
    return [
      {
        ...wall,
        id: wall.id,
        points: combined,
        closed: false,
        curved: false,
        segmentCurves: undefined,
      },
    ];
  }

  // Open wall: ignore splits right on the start/end tip
  if (s < 0.12 || total - s < 0.12) return [wall];
  const left = extractOpenSubpath(pts, false, cum, 0, s);
  const right = extractOpenSubpath(pts, false, cum, s, total);
  const out: WallSegment[] = [];
  if (left.length >= 2) {
    out.push({
      ...wall,
      id: `${idPrefix}-a-${wall.id}`,
      points: left,
      closed: false,
      curved: false,
      segmentCurves: undefined,
    });
  }
  if (right.length >= 2) {
    out.push({
      ...wall,
      id: `${idPrefix}-b-${wall.id}`,
      points: right,
      closed: false,
      curved: false,
      segmentCurves: undefined,
    });
  }
  return out.length > 0 ? out : [wall];
}

/**
 * Carves a clean open archway / demolished breach of width `breachWidthCells`
 * centered at `arcLength` along any open or closed wall.
 */
export function carveWallBreachAtArcLength(
  wall: WallSegment,
  arcLength: number,
  breachWidthCells: number,
  idPrefix = "wbreach",
): WallSegment[] {
  const halfGap = Math.max(0.2, breachWidthCells * 0.5);

  const exact = buildExactWallPieces(wall);
  if (exact && exact.total >= 0.2) {
    const { pieces, total } = exact;
    const workingPts = getWallWorkingPolyline(wall);
    const { total: workingTotal } = buildArcLengths(workingPts, wall.closed);
    const ratio = workingTotal > 1e-4 ? total / workingTotal : 1;
    const sCenter = arcLength * ratio;

    if (wall.closed) {
      if (halfGap * 2 >= total - 0.15) return [];
      const sStart = ((sCenter + halfGap) % total + total) % total;
      const sEnd = ((sCenter - halfGap) % total + total) % total;
      const remaining =
        sStart < sEnd
          ? extractExactSubpath(pieces, sStart, sEnd)
          : concatExactSubpaths(
              extractExactSubpath(pieces, sStart, total),
              extractExactSubpath(pieces, 0, sEnd),
            );
      if (remaining.points.length < 2) return [];
      return [
        {
          ...wall,
          id: wall.id,
          points: remaining.points,
          closed: false,
          curved: false,
          segmentCurves: normalizeWallSegmentCurves(
            remaining.points.length,
            false,
            remaining.segmentCurves,
          ),
        },
      ];
    }

    const cut0 = Math.max(0, sCenter - halfGap);
    const cut1 = Math.min(total, sCenter + halfGap);
    const out: WallSegment[] = [];
    if (cut0 > 0.15) {
      const left = extractExactSubpath(pieces, 0, cut0);
      if (left.points.length >= 2) {
        out.push({
          ...wall,
          id: `${idPrefix}-a-${wall.id}`,
          points: left.points,
          closed: false,
          curved: false,
          segmentCurves: normalizeWallSegmentCurves(left.points.length, false, left.segmentCurves),
        });
      }
    }
    if (total - cut1 > 0.15) {
      const right = extractExactSubpath(pieces, cut1, total);
      if (right.points.length >= 2) {
        out.push({
          ...wall,
          id: `${idPrefix}-b-${wall.id}`,
          points: right.points,
          closed: false,
          curved: false,
          segmentCurves: normalizeWallSegmentCurves(
            right.points.length,
            false,
            right.segmentCurves,
          ),
        });
      }
    }
    return out;
  }

  const pts = getWallWorkingPolyline(wall);
  const { cum, total } = buildArcLengths(pts, wall.closed);

  if (wall.closed) {
    if (halfGap * 2 >= total - 0.15) return [];
    const sStart = ((arcLength + halfGap) % total + total) % total;
    const sEnd = ((arcLength - halfGap) % total + total) % total;
    let remaining: Point2D[];
    if (sStart < sEnd) {
      remaining = extractOpenSubpath(pts, true, cum, sStart, sEnd);
    } else {
      const partA = extractOpenSubpath(pts, true, cum, sStart, total);
      const partB = extractOpenSubpath(pts, true, cum, 0, sEnd);
      remaining = [];
      for (const p of [...partA, ...partB]) {
        const prev = remaining[remaining.length - 1];
        if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 1e-3) {
          remaining.push(p);
        }
      }
    }
    if (remaining.length < 2) return [];
    return [
      {
        ...wall,
        id: wall.id,
        points: remaining,
        closed: false,
        curved: false,
        segmentCurves: undefined,
      },
    ];
  }

  const cut0 = Math.max(0, arcLength - halfGap);
  const cut1 = Math.min(total, arcLength + halfGap);
  const out: WallSegment[] = [];
  if (cut0 > 0.15) {
    const left = extractOpenSubpath(pts, false, cum, 0, cut0);
    if (left.length >= 2) {
      out.push({
        ...wall,
        id: `${idPrefix}-a-${wall.id}`,
        points: left,
        closed: false,
        curved: false,
        segmentCurves: undefined,
      });
    }
  }
  if (total - cut1 > 0.15) {
    const right = extractOpenSubpath(pts, false, cum, cut1, total);
    if (right.length >= 2) {
      out.push({
        ...wall,
        id: `${idPrefix}-b-${wall.id}`,
        points: right,
        closed: false,
        curved: false,
        segmentCurves: undefined,
      });
    }
  }
  return out;
}

/**
 * Samples a curve-editable shape per original control edge (`0..segCount-1`) so we can
 * compute exact working-polyline arc lengths at any point or control vertex with zero drift.
 */
function sampleShapePerEdge(shape: PolylineSplitShape): Point2D[][] {
  const pts = shape.points;
  const segCount = getWallSegmentCount(pts, shape.closed);
  const edges: Point2D[][] = [];
  if (segCount <= 0) return edges;
  const useSegCurves = hasWallSegmentCurves(shape);
  const useLegacySpline = !useSegCurves && shape.curved && pts.length >= 3;
  const splineSub = 8;
  const legacyPts = useLegacySpline ? sampleCatmullRom(pts, splineSub, shape.closed) : null;

  for (let i = 0; i < segCount; i++) {
    if (useSegCurves) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      edges.push(sampleWallSegmentArc(a, b, shape.segmentCurves?.[i], 8));
    } else if (legacyPts) {
      const sub: Point2D[] = [];
      const start = i * splineSub;
      for (let k = 0; k <= splineSub; k++) {
        sub.push(legacyPts[(start + k) % legacyPts.length]);
      }
      edges.push(sub);
    } else {
      edges.push([pts[i], pts[(i + 1) % pts.length]]);
    }
  }
  return edges;
}

/**
 * Projects `point` onto any straight, arched, or Catmull-Rom polyline/polygon and returns
 * the exact working-polyline `arcLength`, `totalLength`, `segmentIndex`, and closest point.
 * When `preferredSegIdx` is provided, projects directly onto that edge first so overlapping
 * or tight-corner shapes always resolve to the exact section the user right-clicked.
 */
export function computeArcLengthAtPoint(
  shape: PolylineSplitShape,
  point: Point2D,
  preferredSegIdx?: number,
): { arcLength: number; totalLength: number; segmentIndex: number; closest: Point2D; dist: number } | null {
  const edges = sampleShapePerEdge(shape);
  if (edges.length === 0) return null;

  const edgeStartS: number[] = [];
  let totalLength = 0;
  for (const sub of edges) {
    edgeStartS.push(totalLength);
    for (let k = 0; k < sub.length - 1; k++) {
      totalLength += Math.hypot(sub[k + 1].x - sub[k].x, sub[k + 1].y - sub[k].y);
    }
  }
  if (totalLength < 1e-4) return null;

  const scanEdge = (ei: number) => {
    const sub = edges[ei];
    let acc = edgeStartS[ei];
    let best: { arcLength: number; totalLength: number; segmentIndex: number; closest: Point2D; dist: number } | null =
      null;
    for (let k = 0; k < sub.length - 1; k++) {
      const a = sub[k];
      const b = sub[k + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const hit = distanceToSegment(point, a, b);
      if (!best || hit.dist < best.dist) {
        best = {
          arcLength: acc + hit.t * len,
          totalLength,
          segmentIndex: ei,
          closest: roundPt(hit.closest),
          dist: hit.dist,
        };
      }
      acc += len;
    }
    return best;
  };

  if (preferredSegIdx !== undefined && preferredSegIdx >= 0 && preferredSegIdx < edges.length) {
    return scanEdge(preferredSegIdx);
  }

  let overall: { arcLength: number; totalLength: number; segmentIndex: number; closest: Point2D; dist: number } | null =
    null;
  for (let ei = 0; ei < edges.length; ei++) {
    const cand = scanEdge(ei);
    if (cand && (!overall || cand.dist < overall.dist)) {
      overall = cand;
    }
  }
  return overall;
}

/**
 * Returns the exact working-polyline arc length at control vertex `vertexIndex` (`0..points.length-1`),
 * enabling crisp splitting directly at an interior node (or opening a closed room at a corner vertex).
 */
export function computeVertexArcLength(
  shape: PolylineSplitShape,
  vertexIndex: number,
): { arcLength: number; totalLength: number } | null {
  const edges = sampleShapePerEdge(shape);
  if (edges.length === 0 || vertexIndex < 0 || vertexIndex >= shape.points.length) return null;
  let totalLength = 0;
  let arcLength = 0;
  for (let ei = 0; ei < edges.length; ei++) {
    const sub = edges[ei];
    let segLen = 0;
    for (let k = 0; k < sub.length - 1; k++) {
      segLen += Math.hypot(sub[k + 1].x - sub[k].x, sub[k + 1].y - sub[k].y);
    }
    if (ei < vertexIndex) {
      arcLength += segLen;
    }
    totalLength += segLen;
  }
  if (totalLength < 1e-4) return null;
  return { arcLength, totalLength };
}

/**
 * Generic analytical polyline splitter preserving exact per-segment circular arcs
 * (and converting legacy Catmull-Rom splines to clean per-segment arcs so split pieces
 * retain compact editable control vertices instead of exploding into dozens of points!).
 */
export function splitPolylineGeometryAtArcLength(
  shape: PolylineSplitShape,
  arcLength: number,
): PolylineSplitShape[] {
  const exact = buildExactWallPieces(shape, { convertLegacyCurves: true });
  if (!exact || exact.total < 0.2) return [shape];

  const { pieces, total } = exact;
  const workingPts = getShapeWorkingPolyline(shape);
  const { total: workingTotal } = buildArcLengths(workingPts, shape.closed);
  const ratio = workingTotal > 1e-4 ? total / workingTotal : 1;
  const s = Math.max(0, Math.min(total, arcLength * ratio));

  if (shape.closed) {
    // Handle exact seam at start vertex (s ~ 0 or s ~ total) cleanly without degenerate subpaths
    const seamS = s < 1e-3 || total - s < 1e-3 ? 0 : s;
    const combined =
      seamS === 0
        ? extractExactSubpath(pieces, 0, total)
        : concatExactSubpaths(extractExactSubpath(pieces, seamS, total), extractExactSubpath(pieces, 0, seamS));
    if (combined.points.length < 2) return [shape];
    return [
      {
        points: combined.points,
        closed: false,
        curved: false,
        segmentCurves: normalizeWallSegmentCurves(combined.points.length, false, combined.segmentCurves),
      },
    ];
  }

  if (s < 0.12 || total - s < 0.12) return [shape];
  const left = extractExactSubpath(pieces, 0, s);
  const right = extractExactSubpath(pieces, s, total);
  const out: PolylineSplitShape[] = [];
  if (left.points.length >= 2) {
    out.push({
      points: left.points,
      closed: false,
      curved: false,
      segmentCurves: normalizeWallSegmentCurves(left.points.length, false, left.segmentCurves),
    });
  }
  if (right.points.length >= 2) {
    out.push({
      points: right.points,
      closed: false,
      curved: false,
      segmentCurves: normalizeWallSegmentCurves(right.points.length, false, right.segmentCurves),
    });
  }
  return out.length > 0 ? out : [shape];
}

/**
 * Splits a `SplinePath` cleanly at `arcLength` into 2 independent paths inheriting
 * full styling (`assetId`, `widthCells`, `taperEnds`, `fadeEnds`, `flipSide`, `recolor`, etc.)
 * and preserving exact per-segment curves.
 */
export function splitPathAtArcLength(
  path: SplinePath,
  arcLength: number,
  idPrefix = "psplit",
): SplinePath[] {
  const shape: PolylineSplitShape = {
    points: path.points,
    closed: false,
    curved: path.curved !== false,
    segmentCurves: path.segmentCurves,
  };
  const pieces = splitPolylineGeometryAtArcLength(shape, arcLength);
  if (pieces.length < 2) return [path];

  return pieces.map((geom, idx) => ({
    ...path,
    id: `${idPrefix}-${idx === 0 ? "a" : "b"}-${path.id}`,
    points: geom.points,
    curved: false,
    segmentCurves: geom.segmentCurves,
    recolor: path.recolor ? { ...path.recolor } : undefined,
  }));
}

/**
 * Splits an open World Atlas `WorldRiver` cleanly at `arcLength`, interpolating the river width
 * at the split point so upstream and downstream halves connect seamlessly.
 */
export function splitWorldRiverAtArcLength(
  river: WorldRiver,
  arcLength: number,
  idPrefix = "rsplit",
): WorldRiver[] {
  const shape: PolylineSplitShape = {
    points: river.points,
    closed: false,
    curved: river.curved,
    segmentCurves: river.segmentCurves,
  };
  const workingPts = getShapeWorkingPolyline(shape);
  const { total: workingTotal } = buildArcLengths(workingPts, false);
  const pieces = splitPolylineGeometryAtArcLength(shape, arcLength);
  if (pieces.length < 2 || workingTotal < 0.2) return [river];

  const frac = Math.max(0.05, Math.min(0.95, arcLength / workingTotal));
  const midWidth =
    Math.round((river.startWidthCells + (river.endWidthCells - river.startWidthCells) * frac) * 100) /
    100;

  return [
    {
      ...river,
      id: `${idPrefix}-a-${river.id}`,
      points: pieces[0].points,
      curved: false,
      segmentCurves: pieces[0].segmentCurves,
      endWidthCells: midWidth,
    },
    {
      ...river,
      id: `${idPrefix}-b-${river.id}`,
      points: pieces[1].points,
      curved: false,
      segmentCurves: pieces[1].segmentCurves,
      startWidthCells: midWidth,
    },
  ];
}

/**
 * Splits an open World Atlas `WorldTrail` (road, caravan route, sea lane) cleanly at `arcLength`.
 */
export function splitWorldTrailAtArcLength(
  trail: WorldTrail,
  arcLength: number,
  idPrefix = "tsplit",
): WorldTrail[] {
  const shape: PolylineSplitShape = {
    points: trail.points,
    closed: false,
    curved: trail.curved,
    segmentCurves: trail.segmentCurves,
  };
  const pieces = splitPolylineGeometryAtArcLength(shape, arcLength);
  if (pieces.length < 2) return [trail];

  return pieces.map((geom, idx) => ({
    ...trail,
    id: `${idPrefix}-${idx === 0 ? "a" : "b"}-${trail.id}`,
    points: geom.points,
    curved: false,
    segmentCurves: geom.segmentCurves,
  }));
}

/**
 * Re-parents doors, windows, gates, and hatches attached to `originalWallId` after a wall
 * is split or breached so portals never hold stale wall IDs. Portals that still sit on a
 * surviving split segment re-bind to that segment; portals inside a carved breach gap cleanly
 * detach (`wallId: undefined`) without being destroyed.
 */
export function rebindPortalsAfterWallCut(
  portals: PortalNode[] | undefined,
  originalWallId: string,
  replacementWalls: WallSegment[],
): PortalNode[] | undefined {
  if (!portals || portals.length === 0) return portals;
  let changed = false;
  const next = portals.map((portal) => {
    if (portal.wallId !== originalWallId) return portal;
    let bestWall: WallSegment | null = null;
    let bestDist = Infinity;
    for (const w of replacementWalls) {
      if (w.points.length < 2) continue;
      const hit = distanceToWall({ x: portal.x, y: portal.y }, w);
      const maxAttach = Math.max(0.65, w.thicknessCells * 1.6);
      if (hit.dist <= maxAttach && hit.dist < bestDist) {
        bestDist = hit.dist;
        bestWall = w;
      }
    }
    const nextWallId = bestWall ? bestWall.id : undefined;
    if (nextWallId !== portal.wallId) {
      changed = true;
      return { ...portal, wallId: nextWallId };
    }
    return portal;
  });
  return changed ? next : portals;
}

// ============================================================================
// Topology-Aware Wall -> Portal Sync Engine (Doors, Windows, Gates & Hatches)
// ============================================================================

interface EdgeProjection {
  segIdx: number;
  segT: number; // normalized [0..1] arc-length fraction within segment `segIdx`
  segLen: number;
  closest: Point2D;
  tangentRad: number;
  dist: number;
}

function edgePolylineLength(sub: Point2D[]): number {
  let len = 0;
  for (let i = 0; i < sub.length - 1; i++) {
    len += Math.hypot(sub[i + 1].x - sub[i].x, sub[i + 1].y - sub[i].y);
  }
  return len;
}

function projectPointOntoEdges(
  edges: Point2D[][],
  pt: Point2D,
  onlySegIdx?: number,
): EdgeProjection | null {
  if (edges.length === 0) return null;
  let best: EdgeProjection | null = null;
  const startEi = onlySegIdx !== undefined ? onlySegIdx : 0;
  const endEi = onlySegIdx !== undefined ? onlySegIdx : edges.length - 1;

  for (let ei = startEi; ei <= endEi; ei++) {
    const sub = edges[ei];
    if (!sub || sub.length < 2) continue;
    const totalSegLen = edgePolylineLength(sub);
    if (totalSegLen < 1e-5) continue;
    let acc = 0;
    for (let k = 0; k < sub.length - 1; k++) {
      const a = sub[k];
      const b = sub[k + 1];
      const chordLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (chordLen < 1e-6) continue;
      const hit = distanceToSegment(pt, a, b);
      if (!best || hit.dist < best.dist) {
        const sLocal = acc + hit.t * chordLen;
        best = {
          segIdx: ei,
          segT: Math.max(0, Math.min(1, sLocal / totalSegLen)),
          segLen: totalSegLen,
          closest: hit.closest,
          tangentRad: Math.atan2(b.y - a.y, b.x - a.x),
          dist: hit.dist,
        };
      }
      acc += chordLen;
    }
  }
  return best;
}

function vertexTangentOnSub(sub: Point2D[], idx: number): number {
  const prev = sub[Math.max(0, idx - 1)];
  const next = sub[Math.min(sub.length - 1, idx + 1)];
  return Math.atan2(next.y - prev.y, next.x - prev.x);
}

function lerpAngleRad(a: number, b: number, t: number): number {
  const diff = normalizeRadSigned(b - a);
  return normalizeRadSigned(a + diff * t);
}

function evaluateEdgeAtT(
  edges: Point2D[][],
  segIdx: number,
  segT: number,
): { x: number; y: number; tangentRad: number; segLen: number } | null {
  const sub = edges[segIdx];
  if (!sub || sub.length < 2) return null;
  const totalSegLen = edgePolylineLength(sub);
  if (totalSegLen < 1e-5) {
    return { x: sub[0].x, y: sub[0].y, tangentRad: 0, segLen: 0 };
  }
  const targetS = Math.max(0, Math.min(1, segT)) * totalSegLen;
  let acc = 0;
  for (let k = 0; k < sub.length - 1; k++) {
    const a = sub[k];
    const b = sub[k + 1];
    const chordLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (chordLen < 1e-6) continue;
    if (acc + chordLen >= targetS - 1e-6 || k === sub.length - 2) {
      const localT = Math.max(0, Math.min(1, (targetS - acc) / chordLen));
      const tangentRad =
        sub.length > 2
          ? lerpAngleRad(vertexTangentOnSub(sub, k), vertexTangentOnSub(sub, k + 1), localT)
          : Math.atan2(b.y - a.y, b.x - a.x);
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
        tangentRad,
        segLen: totalSegLen,
      };
    }
    acc += chordLen;
  }
  const lastA = sub[sub.length - 2];
  const lastB = sub[sub.length - 1];
  return {
    x: lastB.x,
    y: lastB.y,
    tangentRad: Math.atan2(lastB.y - lastA.y, lastB.x - lastA.x),
    segLen: totalSegLen,
  };
}

function normalizeRadSigned(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out <= -Math.PI) out += Math.PI * 2;
  return out;
}

/**
 * Preserves whether `oldRot` pointed parallel or anti-parallel to `oldTangent` so
 * inward/outward swing direction (`swingInvert`) and hinge jamb (`hingeFlip`) NEVER flip
 * when a wall curves, rotates, or reshapes.
 */
function preservePortalRotationParity(
  oldRot: number,
  oldTangent: number,
  newTangent: number,
): number {
  const dot =
    Math.cos(oldRot) * Math.cos(oldTangent) + Math.sin(oldRot) * Math.sin(oldTangent);
  return normalizeRadSigned(dot < 0 ? newTangent + Math.PI : newTangent);
}

function edgesPracticallyEqual(a: Point2D[] | undefined, b: Point2D[] | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y) > 1e-4) return false;
  }
  return true;
}

function detectUniformWallTranslation(
  prevWall: WallSegment,
  nextWall: WallSegment,
): Point2D | null {
  if (
    prevWall.points.length !== nextWall.points.length ||
    prevWall.points.length < 2 ||
    prevWall.closed !== nextWall.closed ||
    prevWall.curved !== nextWall.curved
  ) {
    return null;
  }
  const dx = nextWall.points[0].x - prevWall.points[0].x;
  const dy = nextWall.points[0].y - prevWall.points[0].y;
  for (let i = 1; i < prevWall.points.length; i++) {
    if (
      Math.abs(nextWall.points[i].x - prevWall.points[i].x - dx) > 1e-4 ||
      Math.abs(nextWall.points[i].y - prevWall.points[i].y - dy) > 1e-4
    ) {
      return null;
    }
  }
  const pc = prevWall.segmentCurves;
  const nc = nextWall.segmentCurves;
  const segCount = getWallSegmentCount(prevWall.points, prevWall.closed);
  for (let i = 0; i < segCount; i++) {
    const pv = pc?.[i] ?? 0;
    const nv = nc?.[i] ?? 0;
    if (Math.abs(pv - nv) > 1e-4) return null;
  }
  return { x: dx, y: dy };
}

function detectInsertedVertexIndex(prevPts: Point2D[], nextPts: Point2D[]): number {
  if (nextPts.length !== prevPts.length + 1) return -1;
  for (let cand = 0; cand < nextPts.length; cand++) {
    let ok = true;
    for (let i = 0; i < prevPts.length; i++) {
      const ni = i < cand ? i : i + 1;
      if (Math.hypot(prevPts[i].x - nextPts[ni].x, prevPts[i].y - nextPts[ni].y) > 1e-3) {
        ok = false;
        break;
      }
    }
    if (ok) return cand;
  }
  return -1;
}

function detectRemovedVertexIndex(prevPts: Point2D[], nextPts: Point2D[]): number {
  if (nextPts.length !== prevPts.length - 1) return -1;
  for (let cand = 0; cand < prevPts.length; cand++) {
    let ok = true;
    for (let i = 0; i < nextPts.length; i++) {
      const pi = i < cand ? i : i + 1;
      if (Math.hypot(prevPts[pi].x - nextPts[i].x, prevPts[pi].y - nextPts[i].y) > 1e-3) {
        ok = false;
        break;
      }
    }
    if (ok) return cand;
  }
  return -1;
}

/**
 * Resolves all doors, windows, gates, and hatches hosted on `wall` — including both explicitly
 * linked portals (`p.wallId === wall.id`) AND legacy/imported unbound portals (`!p.wallId`)
 * physically seated flush inside `wall` (when `wall` is their uniquely closest wall).
 */
export function findAttachedWallPortals(
  wall: WallSegment,
  layerPortals: PortalNode[] | undefined,
  allWalls?: WallSegment[],
): PortalNode[] {
  if (!layerPortals || layerPortals.length === 0 || wall.points.length < 2) return [];
  const maxFlushDist = Math.max(0.38, wall.thicknessCells * 1.15);
  const out: PortalNode[] = [];

  for (const p of layerPortals) {
    if (p.wallId) {
      if (p.wallId === wall.id) out.push(p);
      continue;
    }
    const selfHit = distanceToWall({ x: p.x, y: p.y }, wall);
    if (selfHit.dist > maxFlushDist) continue;
    let anotherCloser = false;
    if (allWalls) {
      for (const other of allWalls) {
        if (other.id === wall.id || other.points.length < 2) continue;
        const oh = distanceToWall({ x: p.x, y: p.y }, other);
        if (oh.dist < selfHit.dist - 1e-4) {
          anotherCloser = true;
          break;
        }
      }
    }
    if (!anotherCloser) out.push(p);
  }
  return out;
}

export interface SyncPortalsForWallEditResult {
  portals: PortalNode[];
  movedPortalIds: string[];
  changed: boolean;
}

/**
 * Synchronizes every door, window, gate, and hatch hosted on `prevWall` when `prevWall` moves,
 * reshapes, curves, inserts/removes vertices, or toggles closed loop.
 *
 * Uses topology-aware per-segment `(segIdx, segT)` parametric tracking so:
 * - Untouched segments of a room NEVER shift their portals.
 * - Curved/rotated segments smoothly carry portals at exact local arc fraction & tangent angle
 *   while preserving swing/hinge direction parity.
 * - Splitting a segment via midpoint `+` drag cleanly seats hosted doors beside the new corner
 *   rather than abandoning them in mid-air or straddling a sharp 90° bend.
 */
export function syncPortalsForWallEdit(
  prevWall: WallSegment,
  nextWall: WallSegment,
  layerPortals: PortalNode[] | undefined,
  opts?: {
    allWalls?: WallSegment[];
    insertedVertexIndex?: number;
    removedVertexIndex?: number;
  },
): SyncPortalsForWallEditResult {
  if (!layerPortals || layerPortals.length === 0) {
    return { portals: layerPortals ?? [], movedPortalIds: [], changed: false };
  }
  const attached = findAttachedWallPortals(prevWall, layerPortals, opts?.allWalls);
  if (attached.length === 0) {
    return { portals: layerPortals, movedPortalIds: [], changed: false };
  }
  const attachedIds = new Set(attached.map((p) => p.id));

  // Fast Path 1: Pure uniform wall translation (whole-wall drag) -> exact (dx, dy), zero drift!
  const uniformDelta = detectUniformWallTranslation(prevWall, nextWall);
  if (uniformDelta) {
    const movedIds: string[] = [];
    let changed = false;
    const isZero = Math.hypot(uniformDelta.x, uniformDelta.y) < 1e-6;
    const nextPortals = layerPortals.map((p) => {
      if (!attachedIds.has(p.id)) return p;
      const needsBind = p.wallId !== nextWall.id;
      if (isZero && !needsBind) return p;
      changed = true;
      movedIds.push(p.id);
      return {
        ...p,
        wallId: nextWall.id,
        x: Math.round((p.x + uniformDelta.x) * 10000) / 10000,
        y: Math.round((p.y + uniformDelta.y) * 10000) / 10000,
      };
    });
    return { portals: changed ? nextPortals : layerPortals, movedPortalIds: movedIds, changed };
  }

  const prevEdges = sampleShapePerEdge(prevWall);
  const nextEdges = sampleShapePerEdge(nextWall);
  if (prevEdges.length === 0 || nextEdges.length === 0) {
    return { portals: layerPortals, movedPortalIds: [], changed: false };
  }

  const insIdx =
    opts?.insertedVertexIndex !== undefined
      ? opts.insertedVertexIndex
      : detectInsertedVertexIndex(prevWall.points, nextWall.points);
  const remIdx =
    insIdx < 0
      ? opts?.removedVertexIndex !== undefined
        ? opts.removedVertexIndex
        : detectRemovedVertexIndex(prevWall.points, nextWall.points)
      : -1;

  const movedIds: string[] = [];
  let changed = false;

  const nextPortals = layerPortals.map((p) => {
    if (!attachedIds.has(p.id)) return p;
    const proj = projectPointOntoEdges(prevEdges, { x: p.x, y: p.y });
    if (!proj) return p;

    let targetSegIdx = -1;
    let targetT = proj.segT;
    let cornerClearSide: "start" | "end" | null = null;
    let shouldDetach = false;

    if (insIdx >= 0 && nextWall.points.length === prevWall.points.length + 1) {
      // Vertex inserted at `insIdx`, splitting old segment `splitSeg = insIdx - 1`
      const splitSeg = insIdx === 0 ? prevEdges.length - 1 : insIdx - 1;
      if (proj.segIdx < splitSeg) {
        targetSegIdx = proj.segIdx;
      } else if (proj.segIdx > splitSeg) {
        targetSegIdx = proj.segIdx + 1;
      } else {
        // Portal lived ON the split segment -> seat cleanly on left half (splitSeg) or right half (splitSeg + 1)
        const insPt = nextWall.points[insIdx];
        const insProj = projectPointOntoEdges(prevEdges, insPt, splitSeg);
        const uSplit = insProj ? Math.max(0.08, Math.min(0.92, insProj.segT)) : 0.5;
        const firstHalfIdx = splitSeg;
        const secondHalfIdx = (splitSeg + 1) % nextEdges.length;

        // Check corner bend angle at the newly inserted vertex
        const evA = evaluateEdgeAtT(nextEdges, firstHalfIdx, 1);
        const evB = evaluateEdgeAtT(nextEdges, secondHalfIdx, 0);
        let bendRad = 0;
        if (evA && evB) {
          const dAng = Math.abs(normalizeRadSigned(evB.tangentRad - evA.tangentRad));
          bendRad = dAng;
        }
        const sharpCorner = bendRad > 0.28; // > ~16 deg bend at inserted vertex

        if (proj.segT < uSplit) {
          targetSegIdx = firstHalfIdx;
          targetT = Math.max(0, Math.min(1, proj.segT / uSplit));
          if (sharpCorner) cornerClearSide = "end";
        } else {
          targetSegIdx = secondHalfIdx;
          targetT = Math.max(0, Math.min(1, (proj.segT - uSplit) / (1 - uSplit)));
          if (sharpCorner) cornerClearSide = "start";
        }
      }
    } else if (remIdx >= 0 && nextWall.points.length === prevWall.points.length - 1) {
      // Vertex removed at `remIdx`
      const prevCount = prevEdges.length;
      if (!prevWall.closed && remIdx === 0) {
        if (proj.segIdx === 0) {
          shouldDetach = true;
        } else {
          targetSegIdx = proj.segIdx - 1;
        }
      } else if (!prevWall.closed && remIdx === prevWall.points.length - 1) {
        if (proj.segIdx === prevCount - 1) {
          shouldDetach = true;
        } else {
          targetSegIdx = proj.segIdx;
        }
      } else {
        // Interior (or closed-loop) vertex removed: old segA and segB merge into one segment
        const segA = (remIdx - 1 + prevCount) % prevCount;
        const segB = remIdx % prevCount;
        const mergedIdx = remIdx === 0 ? nextEdges.length - 1 : remIdx - 1;
        if (proj.segIdx === segA || proj.segIdx === segB) {
          const lenA = edgePolylineLength(prevEdges[segA]);
          const lenB = edgePolylineLength(prevEdges[segB]);
          const totalAB = Math.max(1e-5, lenA + lenB);
          targetSegIdx = mergedIdx;
          targetT =
            proj.segIdx === segA
              ? (proj.segT * lenA) / totalAB
              : (lenA + proj.segT * lenB) / totalAB;
        } else if (proj.segIdx > remIdx) {
          targetSegIdx = proj.segIdx - 1;
        } else {
          targetSegIdx = proj.segIdx;
        }
      }
    } else if (prevWall.points.length === nextWall.points.length) {
      // Same vertex count (corner move, curve drag, straighten, flip curve, close/open loop)
      if (proj.segIdx >= nextEdges.length) {
        // Closing segment disappeared when toggling closed -> open
        shouldDetach = true;
      } else {
        targetSegIdx = proj.segIdx;
      }
    } else {
      // Fallback for arbitrary multi-point replacement: nearest point on updated wall
      const fb = projectPointOntoEdges(nextEdges, { x: p.x, y: p.y });
      if (fb) {
        targetSegIdx = fb.segIdx;
        targetT = fb.segT;
      }
    }

    if (shouldDetach) {
      if (p.wallId !== undefined) {
        changed = true;
        movedIds.push(p.id);
        return { ...p, wallId: undefined };
      }
      return p;
    }

    if (targetSegIdx < 0 || targetSegIdx >= nextEdges.length) {
      return p;
    }

    // If the mapped segment's geometry didn't move at all, leave portal coordinates 100% untouched!
    if (
      cornerClearSide === null &&
      Math.abs(targetT - proj.segT) < 1e-5 &&
      edgesPracticallyEqual(prevEdges[proj.segIdx], nextEdges[targetSegIdx])
    ) {
      if (p.wallId !== nextWall.id) {
        changed = true;
        return { ...p, wallId: nextWall.id };
      }
      return p;
    }

    // Apply clean corner clearance when a newly inserted sharp corner sits right beside the door
    const targetSegLen = edgePolylineLength(nextEdges[targetSegIdx]);
    if (cornerClearSide && targetSegLen > 1e-4) {
      const marginT = Math.min(0.46, (p.widthCells * 0.52) / targetSegLen);
      if (cornerClearSide === "end") {
        targetT = Math.min(targetT, 1 - marginT);
      } else {
        targetT = Math.max(targetT, marginT);
      }
    } else if (targetSegLen > 1e-4) {
      // Keep portal strictly inside [0.02, 0.98] on reshaped edges
      targetT = Math.max(0.02, Math.min(0.98, targetT));
    }

    const ev = evaluateEdgeAtT(nextEdges, targetSegIdx, targetT);
    if (!ev) return p;

    const nextRot = preservePortalRotationParity(p.rotationRad, proj.tangentRad, ev.tangentRad);
    const nx = Math.round(ev.x * 10000) / 10000;
    const ny = Math.round(ev.y * 10000) / 10000;
    const nr = Math.round(nextRot * 10000) / 10000;

    if (
      p.wallId !== nextWall.id ||
      Math.abs(nx - p.x) > 1e-4 ||
      Math.abs(ny - p.y) > 1e-4 ||
      Math.abs(normalizeRadSigned(nr - p.rotationRad)) > 1e-4
    ) {
      changed = true;
      movedIds.push(p.id);
      return {
        ...p,
        wallId: nextWall.id,
        x: nx,
        y: ny,
        rotationRad: nr,
      };
    }
    return p;
  });

  return {
    portals: changed ? nextPortals : layerPortals,
    movedPortalIds: movedIds,
    changed,
  };
}

export interface WallBoundsAndPivot {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface WallRotateGizmoGeometry {
  pivotScr: Point2D;
  stalkStartScr: Point2D;
  knobScr: Point2D;
  flipBottom: boolean;
  stalkDistPx: number;
}

/**
 * Computes the sampled axis-aligned bounds and center pivot of a wall (including any
 * curved `segmentCurves` arches so rotate anchors never collide with bowed wall arcs).
 */
export function getWallBoundsAndPivot(
  wall: Pick<WallSegment, "points" | "closed" | "curved" | "segmentCurves">,
): WallBoundsAndPivot | null {
  if (!wall.points || wall.points.length < 2) return null;
  const sampled = sampleWallPoints(wall, 8);
  const pts = sampled.length >= 2 ? sampled : wall.points;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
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
 * Rigidly rotates every control vertex around `pivot` by `deltaRad` (clockwise in screen space).
 * Because rigid 2D rotation preserves chord lengths and left-normals, `segmentCurves` signed
 * sagittas remain 100% invariant with zero distortion.
 */
export function rotateWallPointsAroundPivot(
  points: ReadonlyArray<Point2D>,
  pivot: Point2D,
  deltaRad: number,
): Point2D[] {
  const cos = Math.cos(deltaRad);
  const sin = Math.sin(deltaRad);
  return points.map((pt) => {
    const dx = pt.x - pivot.x;
    const dy = pt.y - pivot.y;
    return {
      x: Math.round((pivot.x + dx * cos - dy * sin) * 10000) / 10000,
      y: Math.round((pivot.y + dx * sin + dy * cos) * 10000) / 10000,
    };
  });
}

/**
 * Single source of truth for the Selected Wall Rotate Anchor (stalk + lollipop knob) shared
 * by both `MapCanvas` rendering and pointer hit-testing. Automatically flips below the wall
 * when the top handle would clip near the top viewport edge.
 */
export function computeWallRotateGizmo(
  bounds: WallBoundsAndPivot,
  cam: { x: number; y: number; cellPx: number },
  deltaRad = 0,
  forcedFlipBottom?: boolean,
): WallRotateGizmoGeometry {
  const pivotScr: Point2D = {
    x: cam.x + bounds.cx * cam.cellPx,
    y: cam.y + bounds.cy * cam.cellPx,
  };
  const halfHPx = bounds.height * cam.cellPx * 0.5;
  const padPx = 12;
  const stalkLenPx = 24;
  const startDist = halfHPx + padPx;
  const knobDist = startDist + stalkLenPx;
  const flipBottom =
    forcedFlipBottom !== undefined
      ? forcedFlipBottom
      : pivotScr.y - knobDist < 20;

  const dirX = flipBottom ? -Math.sin(deltaRad) : Math.sin(deltaRad);
  const dirY = flipBottom ? Math.cos(deltaRad) : -Math.cos(deltaRad);

  return {
    pivotScr,
    stalkStartScr: {
      x: pivotScr.x + dirX * startDist,
      y: pivotScr.y + dirY * startDist,
    },
    knobScr: {
      x: pivotScr.x + dirX * knobDist,
      y: pivotScr.y + dirY * knobDist,
    },
    flipBottom,
    stalkDistPx: knobDist,
  };
}
