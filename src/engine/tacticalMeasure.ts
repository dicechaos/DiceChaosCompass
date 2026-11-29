import type {
  Point2D,
  TacticalDiagonalRule,
  TacticalMeasureShape,
} from "@/types/map";

export interface TacticalLightPreset {
  id: string;
  label: string;
  shortLabel: string;
  colorHex: string;
  radiusCells: number;
  intensity: number;
  coneAngleDeg: number;
  castShadows: boolean;
  flicker: boolean;
}

export const TACTICAL_LIGHT_PRESETS: TacticalLightPreset[] = [
  {
    id: "candle",
    label: "Candle (10 ft dim)",
    shortLabel: "Candle",
    colorHex: "#FFB86C",
    radiusCells: 2.5,
    intensity: 0.72,
    coneAngleDeg: 360,
    castShadows: true,
    flicker: true,
  },
  {
    id: "torch",
    label: "Wall Torch (20 ft bright / 40 ft dim)",
    shortLabel: "Torch",
    colorHex: "#FF9F43",
    radiusCells: 6.0,
    intensity: 1.05,
    coneAngleDeg: 360,
    castShadows: true,
    flicker: true,
  },
  {
    id: "lantern",
    label: "Hooded Lantern (30 ft bright)",
    shortLabel: "Lantern",
    colorHex: "#FFD166",
    radiusCells: 8.5,
    intensity: 1.15,
    coneAngleDeg: 360,
    castShadows: true,
    flicker: false,
  },
  {
    id: "campfire",
    label: "Roaring Campfire (25 ft)",
    shortLabel: "Campfire",
    colorHex: "#FF7849",
    radiusCells: 7.5,
    intensity: 1.3,
    coneAngleDeg: 360,
    castShadows: true,
    flicker: true,
  },
  {
    id: "moonbeam",
    label: "Moonbeam / Skylight",
    shortLabel: "Moonlight",
    colorHex: "#A8D8FF",
    radiusCells: 9.0,
    intensity: 0.85,
    coneAngleDeg: 360,
    castShadows: false,
    flicker: false,
  },
  {
    id: "arcane",
    label: "Arcane Crystal / Eldritch Brazier",
    shortLabel: "Arcane",
    colorHex: "#8B5CF6",
    radiusCells: 5.5,
    intensity: 1.1,
    coneAngleDeg: 360,
    castShadows: true,
    flicker: true,
  },
  {
    id: "bullseye",
    label: "Bullseye Lantern / Spotlight (60°)",
    shortLabel: "Spotlight",
    colorHex: "#FFE6A7",
    radiusCells: 12.0,
    intensity: 1.35,
    coneAngleDeg: 60,
    castShadows: true,
    flicker: false,
  },
];

export interface TacticalPathMetrics {
  totalCells: number;
  totalUnits: number;
  unitLabel: string;
  moveBudgetLabel: string;
  physicalInches: number;
  physicalCm: number;
  legCount: number;
}

export interface TacticalAoEMetrics {
  shape: TacticalMeasureShape;
  radiusOrSizeCells: number;
  radiusOrSizeUnits: number;
  affectedSquares: number;
  affectedCenters: Point2D[];
  angleRad: number;
}

export function computeTacticalSegmentCells(
  a: Point2D,
  b: Point2D,
  rule: TacticalDiagonalRule = "exact",
): number {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  if (rule === "5e") {
    return Math.max(dx, dy);
  }
  if (rule === "pf2e") {
    const diag = Math.min(dx, dy);
    const straight = Math.max(dx, dy) - diag;
    return straight + diag + Math.floor(diag / 2);
  }
  return Math.hypot(dx, dy);
}

export function computeTacticalPathMetrics(
  points: Point2D[],
  rule: TacticalDiagonalRule = "exact",
  cellScaleValue = 5,
  cellScaleUnit: string = "ft",
  baseSpeedUnits = 30,
): TacticalPathMetrics {
  let totalCells = 0;
  for (let i = 1; i < points.length; i++) {
    totalCells += computeTacticalSegmentCells(points[i - 1], points[i], rule);
  }
  const safeScale = Math.max(0.5, cellScaleValue);
  const totalUnits = totalCells * safeScale;
  const speed = Math.max(5, baseSpeedUnits);
  const moveRatio = totalUnits / speed;
  const moveBudgetLabel =
    totalUnits <= 0.01
      ? "0 Move"
      : moveRatio <= 1.001
        ? `1 Move (${Math.round(moveRatio * 100)}%)`
        : moveRatio <= 2.001
          ? `Dash (${moveRatio.toFixed(1)}×)`
          : `${Math.ceil(moveRatio)} Turns`;

  return {
    totalCells,
    totalUnits,
    unitLabel: cellScaleUnit,
    moveBudgetLabel,
    physicalInches: totalCells,
    physicalCm: totalCells * 2.54,
    legCount: Math.max(0, points.length - 1),
  };
}

export function computeTacticalAoEMetrics(
  origin: Point2D,
  target: Point2D,
  shape: TacticalMeasureShape,
  cellScaleValue = 5,
  maxGridW = 120,
  maxGridH = 120,
): TacticalAoEMetrics {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  const angleRad = Math.atan2(dy, dx);
  const safeScale = Math.max(0.5, cellScaleValue);

  if (shape === "line" || dist < 0.15) {
    return {
      shape,
      radiusOrSizeCells: dist,
      radiusOrSizeUnits: dist * safeScale,
      affectedSquares: 0,
      affectedCenters: [],
      angleRad,
    };
  }

  const centers: Point2D[] = [];
  const pad = Math.ceil(dist) + 2;
  const minX = Math.max(0, Math.floor(origin.x - pad));
  const maxX = Math.min(maxGridW - 1, Math.ceil(origin.x + pad));
  const minY = Math.max(0, Math.floor(origin.y - pad));
  const maxY = Math.min(maxGridH - 1, Math.ceil(origin.y + pad));

  if (shape === "sphere") {
    const r2 = dist * dist + 1e-4;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const cx = gx + 0.5;
        const cy = gy + 0.5;
        const ex = cx - origin.x;
        const ey = cy - origin.y;
        if (ex * ex + ey * ey <= r2) {
          centers.push({ x: cx, y: cy });
        }
      }
    }
  } else if (shape === "cone") {
    // Standard 5e / PF2e cone: width at distance d equals d -> half-angle = atan(0.5) ≈ 26.565° (53.1° full cone)
    const halfAngle = Math.atan(0.5);
    const cosDir = Math.cos(angleRad);
    const sinDir = Math.sin(angleRad);
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const cx = gx + 0.5;
        const cy = gy + 0.5;
        const ex = cx - origin.x;
        const ey = cy - origin.y;
        const d = Math.hypot(ex, ey);
        if (d < 0.05 || d > dist + 0.02) continue;
        const dot = (ex * cosDir + ey * sinDir) / d;
        const ang = Math.acos(Math.max(-1, Math.min(1, dot)));
        if (ang <= halfAngle + 1e-4) {
          centers.push({ x: cx, y: cy });
        }
      }
    }
  } else if (shape === "cube") {
    // Oriented cube extending from origin along angleRad (width = dist, depth = dist)
    const cosDir = Math.cos(angleRad);
    const sinDir = Math.sin(angleRad);
    const half = dist * 0.5;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const cx = gx + 0.5;
        const cy = gy + 0.5;
        const ex = cx - origin.x;
        const ey = cy - origin.y;
        const along = ex * cosDir + ey * sinDir;
        const perp = -ex * sinDir + ey * cosDir;
        if (along >= -0.02 && along <= dist + 0.02 && Math.abs(perp) <= half + 0.02) {
          centers.push({ x: cx, y: cy });
        }
      }
    }
  }

  return {
    shape,
    radiusOrSizeCells: dist,
    radiusOrSizeUnits: dist * safeScale,
    affectedSquares: centers.length,
    affectedCenters: centers,
    angleRad,
  };
}
