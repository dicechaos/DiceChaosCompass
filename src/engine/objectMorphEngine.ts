import type { ObjectMorph, ObjectMorphAxis, ObjectMorphMode, ObjectStamp, Point2D } from "@/types/map";

export interface LocalMorphBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface MorphedSpriteResult {
  canvas: HTMLCanvasElement;
  minXCells: number;
  minYCells: number;
  widthCells: number;
  heightCells: number;
}

export type MorphShapeRef = Pick<
  ObjectStamp,
  "widthCells" | "heightCells" | "morph"
>;

const MORPH_EPS = 1e-3;
const MAX_BEND_CURVATURE_HALF_T = 0.86;
const MAX_BEND_PERP_RATIO = 0.58;
const MAX_BEND_ALONG_RATIO = 0.30;
const MAX_PULL_RADIUS = 0.56;
const HALF_PI = Math.PI * 0.5;

export function hasActiveObjectMorph(
  obj: Pick<ObjectStamp, "morph"> | null | undefined,
): boolean {
  const m = obj?.morph;
  if (!m) return false;
  return Math.hypot(m.dx || 0, m.dy || 0) >= MORPH_EPS;
}

export function resolveObjectMorphAxis(
  obj: Pick<ObjectStamp, "widthCells" | "heightCells" | "morph">,
): ObjectMorphAxis {
  if (obj.morph?.axis === "x" || obj.morph?.axis === "y") {
    return obj.morph.axis;
  }
  return obj.widthCells >= obj.heightCells ? "x" : "y";
}

export function normalizeObjectMorph(
  morph: ObjectMorph | null | undefined,
): ObjectMorph | undefined {
  if (!morph) return undefined;
  const dx = Number.isFinite(morph.dx) ? Math.round(morph.dx * 10000) / 10000 : 0;
  const dy = Number.isFinite(morph.dy) ? Math.round(morph.dy * 10000) / 10000 : 0;
  if (Math.hypot(dx, dy) < MORPH_EPS) return undefined;
  return {
    mode: morph.mode === "pull" ? "pull" : "bend",
    dx,
    dy,
    ...(morph.axis === "x" || morph.axis === "y" ? { axis: morph.axis } : {}),
  };
}

/**
 * Evaluates maximum `|curvature(s)| * (T / 2)` along a quadratic Bezier spine
 * P0 = (-L/2, 0), P1 = (2*mAlong, 2*mPerp), P2 = (+L/2, 0).
 * Guaranteed fold-free whenever this value stays strictly < 1.
 */
function maxBendCurvatureHalfT(
  L: number,
  T: number,
  mAlong: number,
  mPerp: number,
): number {
  const halfL = L * 0.5;
  const halfT = T * 0.5;
  const p1x = 2 * mAlong;
  const p1y = 2 * mPerp;
  const d0x = p1x + halfL;
  const d0y = p1y;
  const d1x = halfL - p1x;
  const d1y = -p1y;
  const ddX = -4 * p1x;
  const ddY = -4 * p1y;

  let maxVal = 0;
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const bx = 2 * ((1 - s) * d0x + s * d1x);
    const by = 2 * ((1 - s) * d0y + s * d1y);
    const speedSq = bx * bx + by * by;
    if (speedSq < 1e-8) return Infinity;
    const speed = Math.sqrt(speedSq);
    const cross = Math.abs(bx * ddY - by * ddX);
    const kappa = cross / (speedSq * speed);
    const v = kappa * halfT;
    if (v > maxVal) maxVal = v;
  }
  return maxVal;
}

/**
 * Clamps a normalized center-handle offset `(dx, dy)` inside the mathematically fold-free
 * envelope for the selected mode and asset dimensions.
 */
export function clampObjectMorphOffset(
  dims: Pick<ObjectStamp, "widthCells" | "heightCells">,
  mode: ObjectMorphMode,
  axis: ObjectMorphAxis,
  dx: number,
  dy: number,
): { dx: number; dy: number; clamped: boolean } {
  const W = Math.max(0.05, dims.widthCells);
  const H = Math.max(0.05, dims.heightCells);
  const rawDx = Number.isFinite(dx) ? dx : 0;
  const rawDy = Number.isFinite(dy) ? dy : 0;

  if (mode === "pull") {
    const r = Math.hypot(rawDx, rawDy);
    if (r <= MAX_PULL_RADIUS) {
      return { dx: rawDx, dy: rawDy, clamped: false };
    }
    const scale = MAX_PULL_RADIUS / r;
    return { dx: rawDx * scale, dy: rawDy * scale, clamped: true };
  }

  // Bend mode: convert normalized (dx, dy) into spine-local cell units (mAlong, mPerp)
  const isX = axis === "x";
  const L = isX ? W : H;
  const T = isX ? H : W;
  const rawAlong = isX ? rawDx * (W * 0.5) : rawDy * (H * 0.5);
  const rawPerp = isX ? rawDy * (H * 0.5) : rawDx * (W * 0.5);

  const maxAlong = L * MAX_BEND_ALONG_RATIO;
  const maxPerpGeom = L * MAX_BEND_PERP_RATIO;

  let mAlong = Math.max(-maxAlong, Math.min(maxAlong, rawAlong));
  let mPerp = Math.max(-maxPerpGeom, Math.min(maxPerpGeom, rawPerp));
  let clamped = Math.abs(mAlong - rawAlong) > 1e-5 || Math.abs(mPerp - rawPerp) > 1e-5;

  if (Math.abs(mPerp) > 1e-5 && maxBendCurvatureHalfT(L, T, mAlong, mPerp) > MAX_BEND_CURVATURE_HALF_T) {
    clamped = true;
    let lo = 0;
    let hi = Math.abs(mPerp);
    const sign = mPerp >= 0 ? 1 : -1;
    for (let iter = 0; iter < 12; iter++) {
      const mid = (lo + hi) * 0.5;
      if (maxBendCurvatureHalfT(L, T, mAlong, sign * mid) <= MAX_BEND_CURVATURE_HALF_T) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    mPerp = sign * lo;
  }

  const outDx = isX ? mAlong / (W * 0.5) : mPerp / (W * 0.5);
  const outDy = isX ? mPerp / (H * 0.5) : mAlong / (H * 0.5);
  return { dx: outDx, dy: outDy, clamped };
}

interface CompiledBendParams {
  isX: boolean;
  W: number;
  H: number;
  L: number;
  T: number;
  halfL: number;
  halfT: number;
  p1x: number;
  p1y: number;
  ax: number; // B(s) = a*s^2 + b*s + c
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  ddx: number; // constant B''(s) = 2*a
  ddy: number;
  lutX: Float64Array;
  lutY: Float64Array;
  lutSteps: number;
}

function compileBendParams(obj: MorphShapeRef): CompiledBendParams {
  const W = Math.max(0.05, obj.widthCells);
  const H = Math.max(0.05, obj.heightCells);
  const axis = resolveObjectMorphAxis(obj);
  const isX = axis === "x";
  const L = isX ? W : H;
  const T = isX ? H : W;
  const halfL = L * 0.5;
  const halfT = T * 0.5;
  const clamped = clampObjectMorphOffset(
    obj,
    "bend",
    axis,
    obj.morph?.dx ?? 0,
    obj.morph?.dy ?? 0,
  );
  const mAlong = isX ? clamped.dx * (W * 0.5) : clamped.dy * (H * 0.5);
  const mPerp = isX ? clamped.dy * (H * 0.5) : clamped.dx * (W * 0.5);
  const p1x = 2 * mAlong;
  const p1y = 2 * mPerp;

  // B(s) = (1-s)^2 (-halfL, 0) + 2(1-s)s (p1x, p1y) + s^2 (halfL, 0)
  //      = (-2*p1x)*s^2 + (2*p1x + L)*s + (-halfL)  for x
  //      = (-2*p1y)*s^2 + (2*p1y)*s                 for y
  const ax = -2 * p1x;
  const ay = -2 * p1y;
  const bx = 2 * p1x + L;
  const by = 2 * p1y;
  const cx = -halfL;
  const cy = 0;
  const ddx = 2 * ax;
  const ddy = 2 * ay;

  const lutSteps = 24;
  const lutX = new Float64Array(lutSteps + 1);
  const lutY = new Float64Array(lutSteps + 1);
  for (let i = 0; i <= lutSteps; i++) {
    const s = i / lutSteps;
    lutX[i] = (ax * s + bx) * s + cx;
    lutY[i] = (ay * s + by) * s + cy;
  }

  return {
    isX,
    W,
    H,
    L,
    T,
    halfL,
    halfT,
    p1x,
    p1y,
    ax,
    ay,
    bx,
    by,
    cx,
    cy,
    ddx,
    ddy,
    lutX,
    lutY,
    lutSteps,
  };
}

function evalBendSpine(
  p: CompiledBendParams,
  s: number,
): { x: number; y: number; tx: number; ty: number; nx: number; ny: number } {
  const x = (p.ax * s + p.bx) * s + p.cx;
  const y = (p.ay * s + p.by) * s + p.cy;
  const dx = 2 * p.ax * s + p.bx;
  const dy = 2 * p.ay * s + p.by;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  return { x, y, tx, ty, nx: -ty, ny: tx };
}

/**
 * Forward-maps a normalized source coordinate `(u, v) in [-1, 1]^2` to unflipped local cell
 * coordinates `(lx, ly)` under the object's morph.
 */
export function forwardMapObjectMorphLocal(
  obj: MorphShapeRef,
  u: number,
  v: number,
): Point2D {
  const W = Math.max(0.05, obj.widthCells);
  const H = Math.max(0.05, obj.heightCells);
  if (!hasActiveObjectMorph(obj) || !obj.morph) {
    return { x: u * (W * 0.5), y: v * (H * 0.5) };
  }

  if (obj.morph.mode === "pull") {
    const clamped = clampObjectMorphOffset(obj, "pull", "x", obj.morph.dx, obj.morph.dy);
    const cu = Math.cos(u * HALF_PI);
    const cv = Math.cos(v * HALF_PI);
    const w = cu * cu * cv * cv;
    return {
      x: (u + clamped.dx * w) * (W * 0.5),
      y: (v + clamped.dy * w) * (H * 0.5),
    };
  }

  const p = compileBendParams(obj);
  const s = p.isX ? (u + 1) * 0.5 : (v + 1) * 0.5;
  const t = p.isX ? v : u;
  const sp = evalBendSpine(p, s);
  const qAlong = sp.x + t * p.halfT * sp.nx;
  const qPerp = sp.y + t * p.halfT * sp.ny;
  return p.isX ? { x: qAlong, y: qPerp } : { x: qPerp, y: qAlong };
}

/**
 * Returns the unflipped local position `(lx, ly)` of the movable center morph handle.
 */
export function getObjectMorphHandleLocal(obj: MorphShapeRef): Point2D {
  return forwardMapObjectMorphLocal(obj, 0, 0);
}

/**
 * Returns the local bent spine polyline (for Bend mode) or center-pull segment (for Pull mode)
 * in unflipped local grid cells so the canvas overlay can draw a subtle geometric guide.
 */
export function getObjectMorphGuideLocal(
  obj: MorphShapeRef,
  samples = 18,
): { kind: ObjectMorphMode; spine: Point2D[]; handle: Point2D } {
  const mode: ObjectMorphMode = obj.morph?.mode ?? "bend";
  const handle = getObjectMorphHandleLocal(obj);
  if (mode === "pull" || !hasActiveObjectMorph(obj)) {
    return {
      kind: mode,
      spine: [{ x: 0, y: 0 }, handle],
      handle,
    };
  }
  const axis = resolveObjectMorphAxis(obj);
  const pts: Point2D[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = -1 + (2 * i) / samples;
    pts.push(
      axis === "x"
        ? forwardMapObjectMorphLocal(obj, t, 0)
        : forwardMapObjectMorphLocal(obj, 0, t),
    );
  }
  return { kind: "bend", spine: pts, handle };
}

/**
 * Computes tight unflipped local bounds `[minX..maxX, minY..maxY]` in grid cells enclosing
 * the entire deformed sprite (expanding cleanly for curved arches).
 */
export function getObjectMorphLocalBounds(obj: MorphShapeRef): LocalMorphBounds {
  const hw = Math.max(0.05, obj.widthCells) * 0.5;
  const hh = Math.max(0.05, obj.heightCells) * 0.5;
  if (!hasActiveObjectMorph(obj) || obj.morph?.mode === "pull") {
    return {
      minX: -hw,
      minY: -hh,
      maxX: hw,
      maxY: hh,
      width: hw * 2,
      height: hh * 2,
    };
  }

  const p = compileBendParams(obj);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const sp = evalBendSpine(p, s);
    for (const t of [-1, 1]) {
      const qAlong = sp.x + t * p.halfT * sp.nx;
      const qPerp = sp.y + t * p.halfT * sp.ny;
      const lx = p.isX ? qAlong : qPerp;
      const ly = p.isX ? qPerp : qAlong;
      if (lx < minX) minX = lx;
      if (lx > maxX) maxX = lx;
      if (ly < minY) minY = ly;
      if (ly > maxY) maxY = ly;
    }
  }
  // Small 1.5% AA safety pad so anti-aliased silhouettes never touch canvas border
  const pad = Math.max(0.03, Math.min(p.W, p.H) * 0.02);
  minX -= pad;
  maxX += pad;
  minY -= pad;
  maxY += pad;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Inverts Elastic Pull `F(u, v) = (x, y)` via exact 2x2 Newton-Raphson iterations.
 */
function inversePullUv(
  x: number,
  y: number,
  du: number,
  dv: number,
): { u: number; v: number } {
  const cx0 = Math.cos(x * HALF_PI);
  const cy0 = Math.cos(y * HALF_PI);
  const w0 = cx0 * cx0 * cy0 * cy0;
  let u = Math.max(-1, Math.min(1, x - du * w0));
  let v = Math.max(-1, Math.min(1, y - dv * w0));

  for (let iter = 0; iter < 5; iter++) {
    const cu = Math.cos(u * HALF_PI);
    const cv = Math.cos(v * HALF_PI);
    const cu2 = cu * cu;
    const cv2 = cv * cv;
    const w = cu2 * cv2;

    const fx = u + du * w - x;
    const fy = v + dv * w - y;
    if (fx * fx + fy * fy < 1e-11) break;

    const wu = -HALF_PI * Math.sin(Math.PI * u) * cv2;
    const wv = -HALF_PI * cu2 * Math.sin(Math.PI * v);
    const det = 1 + du * wu + dv * wv;
    if (Math.abs(det) < 1e-6) break;
    const invDet = 1 / det;

    const stepU = ((1 + dv * wv) * fx - du * wv * fy) * invDet;
    const stepV = (-dv * wu * fx + (1 + du * wu) * fy) * invDet;
    u = Math.max(-1, Math.min(1, u - stepU));
    v = Math.max(-1, Math.min(1, v - stepV));
  }
  return { u, v };
}

/**
 * Solves `(B(s) - q) . B'(s) = 0` for Bend mode using optional warm-start + LUT fallback.
 */
function inverseBendSt(
  p: CompiledBendParams,
  qAlong: number,
  qPerp: number,
  warmS?: number,
): { s: number; t: number } {
  const refine = (sInit: number, iters: number) => {
    let s = sInit;
    for (let k = 0; k < iters; k++) {
      const bx = (p.ax * s + p.bx) * s + p.cx;
      const by = (p.ay * s + p.by) * s + p.cy;
      const rx = bx - qAlong;
      const ry = by - qPerp;
      const dpx = 2 * p.ax * s + p.bx;
      const dpy = 2 * p.ay * s + p.by;
      const g = rx * dpx + ry * dpy;
      if (Math.abs(g) < 1e-7) break;
      const gp = dpx * dpx + dpy * dpy + rx * p.ddx + ry * p.ddy;
      if (gp <= 1e-7) break;
      const next = s - g / gp;
      if (Math.abs(next - s) < 1e-6) {
        s = next;
        break;
      }
      s = Math.max(-0.35, Math.min(1.35, next));
    }
    return s;
  };

  let sBest = 0;
  let usedWarm = false;
  if (warmS !== undefined && warmS >= -0.2 && warmS <= 1.2) {
    const sCand = refine(warmS, 3);
    const bx = (p.ax * sCand + p.bx) * sCand + p.cx;
    const by = (p.ay * sCand + p.by) * sCand + p.cy;
    const dpx = 2 * p.ax * sCand + p.bx;
    const dpy = 2 * p.ay * sCand + p.by;
    const gAbs = Math.abs((bx - qAlong) * dpx + (by - qPerp) * dpy);
    const distSq = (bx - qAlong) * (bx - qAlong) + (by - qPerp) * (by - qPerp);
    if (gAbs < 1e-3 && distSq <= (p.halfT * 1.45) * (p.halfT * 1.45)) {
      sBest = sCand;
      usedWarm = true;
    }
  }

  if (!usedWarm) {
    let bestDistSq = Infinity;
    let bestIdx = 0;
    const n = p.lutSteps;
    for (let i = 0; i <= n; i++) {
      const dx = p.lutX[i] - qAlong;
      const dy = p.lutY[i] - qPerp;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
    sBest = refine(bestIdx / n, 5);
  }

  const sp = evalBendSpine(p, sBest);
  const rx = qAlong - sp.x;
  const ry = qPerp - sp.y;
  const alongErr = rx * sp.tx + ry * sp.ty;
  // Reject non-orthogonal fallback roots (e.g., deep concave hollow where Newton hit a boundary)
  if (Math.abs(alongErr) > Math.max(0.04, p.L * 0.02)) {
    return { s: -999, t: -999 };
  }
  const tFinal = (rx * sp.nx + ry * sp.ny) / p.halfT;
  return { s: sBest, t: tFinal };
}

/**
 * Inverse-maps an unflipped local point `(lx, ly)` (in grid cells) back to normalized source
 * sprite space `(u, v)`. Points inside the morphed sprite satisfy `|u| <= 1 && |v| <= 1`.
 */
export function inverseMapObjectMorphLocal(
  obj: MorphShapeRef,
  lx: number,
  ly: number,
): { u: number; v: number } {
  const W = Math.max(0.05, obj.widthCells);
  const H = Math.max(0.05, obj.heightCells);
  const hw = W * 0.5;
  const hh = H * 0.5;
  if (!hasActiveObjectMorph(obj) || !obj.morph) {
    return { u: lx / hw, v: ly / hh };
  }

  if (obj.morph.mode === "pull") {
    const x = lx / hw;
    const y = ly / hh;
    if (Math.abs(x) > 1.05 || Math.abs(y) > 1.05) {
      return { u: x, v: y };
    }
    const clamped = clampObjectMorphOffset(obj, "pull", "x", obj.morph.dx, obj.morph.dy);
    return inversePullUv(x, y, clamped.dx, clamped.dy);
  }

  const p = compileBendParams(obj);
  const qAlong = p.isX ? lx : ly;
  const qPerp = p.isX ? ly : lx;
  const { s, t } = inverseBendSt(p, qAlong, qPerp);
  const uSpine = s * 2 - 1;
  return p.isX ? { u: uSpine, v: t } : { u: t, v: uSpine };
}

/**
 * Exact hit-test for a world-grid point `pt` against a (potentially rotated, flipped, and morphed)
 * ObjectStamp, returning true when `pt` falls on the morphed silhouette.
 */
export function hitTestMorphedObjectPoint(
  obj: Pick<
    ObjectStamp,
    "x" | "y" | "widthCells" | "heightCells" | "rotationRad" | "flipX" | "flipY" | "morph"
  >,
  pt: Point2D,
  minHitCells = 0.1,
): boolean {
  const dx = pt.x - obj.x;
  const dy = pt.y - obj.y;
  const cos = Math.cos(-(obj.rotationRad || 0));
  const sin = Math.sin(-(obj.rotationRad || 0));
  const fx = dx * cos - dy * sin;
  const fy = dx * sin + dy * cos;
  const lx = obj.flipX ? -fx : fx;
  const ly = obj.flipY ? -fy : fy;

  if (!hasActiveObjectMorph(obj)) {
    return (
      Math.abs(lx) <= Math.max(minHitCells, obj.widthCells * 0.52) &&
      Math.abs(ly) <= Math.max(minHitCells, obj.heightCells * 0.52)
    );
  }

  const bounds = getObjectMorphLocalBounds(obj);
  const pad = Math.max(minHitCells, 0.08);
  if (
    lx < bounds.minX - pad ||
    lx > bounds.maxX + pad ||
    ly < bounds.minY - pad ||
    ly > bounds.maxY + pad
  ) {
    return false;
  }

  const { u, v } = inverseMapObjectMorphLocal(obj, lx, ly);
  const uTol = 1 + Math.max(0.04, (minHitCells * 2) / Math.max(0.1, obj.widthCells));
  const vTol = 1 + Math.max(0.04, (minHitCells * 2) / Math.max(0.1, obj.heightCells));
  return Math.abs(u) <= uTol && Math.abs(v) <= vTol;
}

// ============================================================================
// LRU-Cached Offscreen Inverse-Mapped Sprite Rasterizer (Zero Triangle Seams!)
// ============================================================================

const MAX_MORPH_CACHE_ENTRIES = 128;
const morphCanvasCache = new Map<string, MorphedSpriteResult>();
const sourcePixelCache = new WeakMap<
  HTMLImageElement | HTMLCanvasElement,
  { w: number; h: number; data: Uint8ClampedArray }
>();

export function clearObjectMorphCache(): void {
  morphCanvasCache.clear();
}

function getSourceImageData(
  src: HTMLImageElement | HTMLCanvasElement,
  maxSide: number,
): { w: number; h: number; data: Uint8ClampedArray } | null {
  if (typeof document === "undefined") return null;
  const rawW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const rawH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  if (rawW <= 0 || rawH <= 0) return null;

  const cached = sourcePixelCache.get(src);
  if (cached && Math.max(cached.w, cached.h) >= Math.min(maxSide, Math.max(rawW, rawH))) {
    return cached;
  }

  const cap = Math.max(maxSide, 512);
  const scale = Math.min(1, cap / Math.max(rawW, rawH));
  const w = Math.max(1, Math.round(rawW * scale));
  const h = Math.max(1, Math.round(rawH * scale));

  const tmp = document.createElement("canvas");
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext("2d", { willReadFrequently: true });
  if (!tctx) return null;
  tctx.drawImage(src, 0, 0, w, h);
  try {
    const imgData = tctx.getImageData(0, 0, w, h);
    const entry = { w, h, data: imgData.data };
    sourcePixelCache.set(src, entry);
    return entry;
  } catch {
    return null;
  }
}

/**
 * Premultiplied-alpha bilinear sampler — eliminates dark halo fringes around transparent PNG edges!
 */
function sampleBilinearPremult(
  srcData: Uint8ClampedArray,
  sw: number,
  sh: number,
  fx: number,
  fy: number,
  edgeAlpha: number,
  outData: Uint8ClampedArray,
  outIdx: number,
): void {
  const cx = Math.max(0, Math.min(sw - 1, fx));
  const cy = Math.max(0, Math.min(sh - 1, fy));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = x0 + 1 < sw ? x0 + 1 : x0;
  const y1 = y0 + 1 < sh ? y0 + 1 : y0;
  const tx = cx - x0;
  const ty = cy - y0;
  const itx = 1 - tx;
  const ity = 1 - ty;

  const w00 = itx * ity;
  const w10 = tx * ity;
  const w01 = itx * ty;
  const w11 = tx * ty;

  const i00 = (y0 * sw + x0) * 4;
  const i10 = (y0 * sw + x1) * 4;
  const i01 = (y1 * sw + x0) * 4;
  const i11 = (y1 * sw + x1) * 4;

  const a00 = srcData[i00 + 3] * w00;
  const a10 = srcData[i10 + 3] * w10;
  const a01 = srcData[i01 + 3] * w01;
  const a11 = srcData[i11 + 3] * w11;

  const aSum = a00 + a10 + a01 + a11;
  if (aSum <= 0.5) return;

  const invA = 1 / aSum;
  outData[outIdx] = Math.round(
    (srcData[i00] * a00 + srcData[i10] * a10 + srcData[i01] * a01 + srcData[i11] * a11) * invA,
  );
  outData[outIdx + 1] = Math.round(
    (srcData[i00 + 1] * a00 + srcData[i10 + 1] * a10 + srcData[i01 + 1] * a01 + srcData[i11 + 1] * a11) *
      invA,
  );
  outData[outIdx + 2] = Math.round(
    (srcData[i00 + 2] * a00 + srcData[i10 + 2] * a10 + srcData[i01 + 2] * a01 + srcData[i11 + 2] * a11) *
      invA,
  );
  outData[outIdx + 3] = Math.round(aSum * edgeAlpha);
}

/**
 * Returns an LRU-cached offscreen warped `HTMLCanvasElement` for a morphed ObjectStamp.
 * Uses a fast preview cap (`220px`) while actively dragging, and crisp high-res (`512–1024px`)
 * when settled or exporting.
 */
export function getMorphedObjectCanvas(
  sourceImg: HTMLImageElement | HTMLCanvasElement,
  baseCacheKey: string,
  obj: MorphShapeRef,
  ppc: number,
  opts?: { preview?: boolean; maxDimPx?: number },
): MorphedSpriteResult | null {
  if (typeof document === "undefined" || !hasActiveObjectMorph(obj) || !obj.morph) {
    return null;
  }

  const mode = obj.morph.mode;
  const axis = resolveObjectMorphAxis(obj);
  const clamped = clampObjectMorphOffset(obj, mode, axis, obj.morph.dx, obj.morph.dy);
  const bounds = getObjectMorphLocalBounds(obj);

  const preview = Boolean(opts?.preview);
  const desiredMaxDim = preview
    ? 220
    : Math.min(
        opts?.maxDimPx ?? 1024,
        Math.max(256, Math.ceil(Math.max(bounds.width, bounds.height) * ppc)),
      );
  // Quantize resolution bucket slightly so gentle zoom tweaks reuse the cached warp!
  const resBucket = preview
    ? 220
    : desiredMaxDim <= 384
      ? 384
      : desiredMaxDim <= 640
        ? 640
        : 1024;

  const qDx = Math.round(clamped.dx * 250);
  const qDy = Math.round(clamped.dy * 250);
  const arBucket = Math.round((obj.widthCells / Math.max(0.05, obj.heightCells)) * 100);
  const key = `${baseCacheKey}|${mode}|${axis}|${qDx}|${qDy}|ar${arBucket}@${resBucket}`;

  const cached = morphCanvasCache.get(key);
  if (cached) {
    morphCanvasCache.delete(key);
    morphCanvasCache.set(key, cached);
    return {
      canvas: cached.canvas,
      minXCells: bounds.minX,
      minYCells: bounds.minY,
      widthCells: bounds.width,
      heightCells: bounds.height,
    };
  }

  const srcPixels = getSourceImageData(sourceImg, resBucket);
  if (!srcPixels) return null;

  const scale = resBucket / Math.max(bounds.width, bounds.height);
  const outW = Math.max(2, Math.min(resBucket, Math.round(bounds.width * scale)));
  const outH = Math.max(2, Math.min(resBucket, Math.round(bounds.height * scale)));

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const octx = outCanvas.getContext("2d");
  if (!octx) return null;

  const outImg = octx.createImageData(outW, outH);
  const outData = outImg.data;
  const sw = srcPixels.w;
  const sh = srcPixels.h;
  const srcData = srcPixels.data;

  const cellStepX = bounds.width / outW;
  const cellStepY = bounds.height / outH;

  if (mode === "pull") {
    const hw = Math.max(0.05, obj.widthCells) * 0.5;
    const hh = Math.max(0.05, obj.heightCells) * 0.5;
    const du = clamped.dx;
    const dv = clamped.dy;

    for (let py = 0; py < outH; py++) {
      const ly = bounds.minY + (py + 0.5) * cellStepY;
      const ny = ly / hh;
      if (ny < -1 || ny > 1) continue;
      for (let px = 0; px < outW; px++) {
        const lx = bounds.minX + (px + 0.5) * cellStepX;
        const nx = lx / hw;
        if (nx < -1 || nx > 1) continue;
        const { u, v } = inversePullUv(nx, ny, du, dv);
        const fx = (u + 1) * 0.5 * (sw - 1);
        const fy = (v + 1) * 0.5 * (sh - 1);
        sampleBilinearPremult(srcData, sw, sh, fx, fy, 1, outData, (py * outW + px) * 4);
      }
    }
  } else {
    const p = compileBendParams(obj);
    const aaS = Math.max(1e-3, (Math.max(cellStepX, cellStepY) * 1.1) / p.L);
    const aaT = Math.max(1e-3, (Math.max(cellStepX, cellStepY) * 1.1) / p.halfT);

    for (let py = 0; py < outH; py++) {
      const ly = bounds.minY + (py + 0.5) * cellStepY;
      let warmS: number | undefined = undefined;
      for (let px = 0; px < outW; px++) {
        const lx = bounds.minX + (px + 0.5) * cellStepX;
        const qAlong = p.isX ? lx : ly;
        const qPerp = p.isX ? ly : lx;
        const { s, t } = inverseBendSt(p, qAlong, qPerp, warmS);
        warmS = s >= -0.05 && s <= 1.05 && Math.abs(t) <= 1.15 ? s : undefined;

        if (s < -aaS || s > 1 + aaS || t < -1 - aaT || t > 1 + aaT) continue;

        let edgeAlpha = 1;
        if (s < 0) edgeAlpha *= Math.max(0, 1 + s / aaS);
        else if (s > 1) edgeAlpha *= Math.max(0, 1 - (s - 1) / aaS);
        if (t < -1) edgeAlpha *= Math.max(0, 1 + (t + 1) / aaT);
        else if (t > 1) edgeAlpha *= Math.max(0, 1 - (t - 1) / aaT);
        if (edgeAlpha <= 0.01) continue;

        const cs = Math.max(0, Math.min(1, s));
        const ct = Math.max(-1, Math.min(1, t));
        const u = p.isX ? cs * 2 - 1 : ct;
        const v = p.isX ? ct : cs * 2 - 1;
        const fx = (u + 1) * 0.5 * (sw - 1);
        const fy = (v + 1) * 0.5 * (sh - 1);
        sampleBilinearPremult(srcData, sw, sh, fx, fy, edgeAlpha, outData, (py * outW + px) * 4);
      }
    }
  }

  octx.putImageData(outImg, 0, 0);

  const res: MorphedSpriteResult = {
    canvas: outCanvas,
    minXCells: bounds.minX,
    minYCells: bounds.minY,
    widthCells: bounds.width,
    heightCells: bounds.height,
  };

  if (morphCanvasCache.size >= MAX_MORPH_CACHE_ENTRIES) {
    const oldest = morphCanvasCache.keys().next().value;
    if (oldest !== undefined) morphCanvasCache.delete(oldest);
  }
  morphCanvasCache.set(key, res);
  return res;
}
