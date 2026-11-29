import { computeTvCalibration } from "@/engine/geometry";
import type {
  AppPreferences,
  DcMapDocument,
  GridType,
  MapCellScaleUnit,
  MapMode,
  MapPrintPaperSize,
  MapStarterLevelPreset,
  MapTargetKind,
  MapTargetProfile,
  Point2D,
  UserMapPreset,
  WorldLandmassPreset,
} from "@/types/map";

export const MIN_MAP_CELLS = 8;
export const MAX_MAP_CELLS = 160;
export const MAX_WORLD_CELLS = 120;

const USER_PRESETS_STORAGE_KEY = "dice-chaos-compass-map-presets-v1";
const LAST_NEW_MAP_STORAGE_KEY = "dice-chaos-compass-last-map-v1";

export interface BuiltInBattlemapPreset {
  id: string;
  category: MapTargetKind;
  name: string;
  subtitle: string;
  widthCells: number;
  heightCells: number;
  ppi: number;
  gridType: GridType;
  targetProfile: MapTargetProfile;
}

export interface BuiltInWorldPreset {
  id: string;
  name: string;
  subtitle: string;
  widthCells: number;
  heightCells: number;
  ppi: number;
  aspectLabel: string;
}

export interface StarterTerrainOption {
  id: string;
  label: string;
  assetId: string;
  transparent?: boolean;
  swatchHex: string;
}

export const STARTER_TERRAIN_OPTIONS: StarterTerrainOption[] = [
  {
    id: "void",
    label: "Transparent Void",
    assetId: "terrain/berlin_wet_cobble.png",
    transparent: true,
    swatchHex: "#151926",
  },
  {
    id: "cobble",
    label: "Wet Cobblestone",
    assetId: "terrain/berlin_wet_cobble.png",
    swatchHex: "#3F4654",
  },
  {
    id: "cavern",
    label: "Dungeon Stone",
    assetId: "core-fantasy/terrain/cavern_rough_stone.png",
    swatchHex: "#4D4F56",
  },
  {
    id: "wood",
    label: "Parquet Wood",
    assetId: "terrain/herringbone_parquet.png",
    swatchHex: "#6E4D32",
  },
  {
    id: "granite",
    label: "Aged Granite Setts",
    assetId: "modular-suite/terrain/city_streets/terr_berlin_aged_granite_setts.png",
    swatchHex: "#5C5B58",
  },
  {
    id: "grass",
    label: "Wild Meadow",
    assetId: "core-fantasy/terrain/grass_meadow_lush.png",
    swatchHex: "#4B6B3B",
  },
  {
    id: "parchment",
    label: "Drafting Parchment",
    assetId: "world-atlas/textures/world_paper_aged_parchment.png",
    swatchHex: "#C9B793",
  },
];

export const BUILTIN_BATTLEMAP_PRESETS: BuiltInBattlemapPreset[] = [
  // Online VTT (Foundry, Roll20, Owlbear Rodeo, Alchemy)
  {
    id: "vtt-small",
    category: "vtt",
    name: "Small Encounter",
    subtitle: "Roadside ambush, shop interior, quick skirmish",
    widthCells: 20,
    heightCells: 15,
    ppi: 140,
    gridType: "square",
    targetProfile: { kind: "vtt", label: "VTT", cellScaleValue: 5, cellScaleUnit: "ft" },
  },
  {
    id: "vtt-standard",
    category: "vtt",
    name: "Classic Tavern / Dungeon",
    subtitle: "Foundry & Roll20 everyday tactical sweet spot",
    widthCells: 30,
    heightCells: 20,
    ppi: 140,
    gridType: "square",
    targetProfile: { kind: "vtt", label: "VTT", cellScaleValue: 5, cellScaleUnit: "ft" },
  },
  {
    id: "vtt-square",
    category: "vtt",
    name: "Square Arena / Keep",
    subtitle: "Symmetrical boss hall, sanctum, or tower floor",
    widthCells: 25,
    heightCells: 25,
    ppi: 140,
    gridType: "square",
    targetProfile: { kind: "vtt", label: "VTT", cellScaleValue: 5, cellScaleUnit: "ft" },
  },
  {
    id: "vtt-large",
    category: "vtt",
    name: "Large Dungeon / Hamlet",
    subtitle: "Multi-wing crawl, manor grounds, or village",
    widthCells: 45,
    heightCells: 35,
    ppi: 140,
    gridType: "square",
    targetProfile: { kind: "vtt", label: "VTT", cellScaleValue: 5, cellScaleUnit: "ft" },
  },
  {
    id: "vtt-mega",
    category: "vtt",
    name: "Megadungeon / District",
    subtitle: "RAM-friendly 100 PPI sprawling complex",
    widthCells: 70,
    heightCells: 50,
    ppi: 100,
    gridType: "square",
    targetProfile: { kind: "vtt", label: "VTT", cellScaleValue: 5, cellScaleUnit: "ft" },
  },

  // Tabletop TV (DiceChaosDisplay 1.00" Physical Miniature Calibration)
  {
    id: "tv-32-1080p",
    category: "tv",
    name: '32" 1080p / 4K Tabletop TV',
    subtitle: "Compact travel case · 1.00\" = 1 sq",
    widthCells: 28,
    heightCells: 16,
    ppi: 140,
    gridType: "square",
    targetProfile: {
      kind: "tv",
      label: '32" TV',
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      tvDiagonalInches: 32,
      tvResWidth: 1920,
      tvResHeight: 1080,
    },
  },
  {
    id: "tv-43-4k",
    category: "tv",
    name: '43" 4K Tabletop TV',
    subtitle: "102.46 PPI · Exact 1-inch mini grid",
    widthCells: 37,
    heightCells: 21,
    ppi: 256,
    gridType: "square",
    targetProfile: {
      kind: "tv",
      label: '43" 4K TV',
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      tvDiagonalInches: 43,
      tvResWidth: 3840,
      tvResHeight: 2160,
    },
  },
  {
    id: "tv-50-4k",
    category: "tv",
    name: '50" 4K Tabletop TV',
    subtitle: "88.12 PPI · Exact 1-inch mini grid",
    widthCells: 44,
    heightCells: 25,
    ppi: 256,
    gridType: "square",
    targetProfile: {
      kind: "tv",
      label: '50" 4K TV',
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      tvDiagonalInches: 50,
      tvResWidth: 3840,
      tvResHeight: 2160,
    },
  },
  {
    id: "tv-55-4k",
    category: "tv",
    name: '55" 4K Tabletop TV',
    subtitle: "80.11 PPI · Dice Chaos Display flagship",
    widthCells: 48,
    heightCells: 27,
    ppi: 256,
    gridType: "square",
    targetProfile: {
      kind: "tv",
      label: '55" 4K TV',
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      tvDiagonalInches: 55,
      tvResWidth: 3840,
      tvResHeight: 2160,
    },
  },
  {
    id: "tv-65-4k",
    category: "tv",
    name: '65" 4K Tabletop TV',
    subtitle: "67.78 PPI · Grand dining-table screen",
    widthCells: 57,
    heightCells: 32,
    ppi: 256,
    gridType: "square",
    targetProfile: {
      kind: "tv",
      label: '65" 4K TV',
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      tvDiagonalInches: 65,
      tvResWidth: 3840,
      tvResHeight: 2160,
    },
  },

  // Physical Tabletop Print (1.00-Inch Calibrated Grid)
  {
    id: "print-letter",
    category: "print",
    name: "Single US Letter (8.5×11\")",
    subtitle: "10×7 usable 1-inch squares (0.5\" print margin)",
    widthCells: 10,
    heightCells: 7,
    ppi: 300,
    gridType: "square",
    targetProfile: {
      kind: "print",
      label: "Letter Print",
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      paperSize: "letter",
      paperOrientation: "landscape",
    },
  },
  {
    id: "print-a4",
    category: "print",
    name: "Single A4 Sheet (210×297 mm)",
    subtitle: "10×7 usable 1-inch squares (European standard)",
    widthCells: 10,
    heightCells: 7,
    ppi: 300,
    gridType: "square",
    targetProfile: {
      kind: "print",
      label: "A4 Print",
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      paperSize: "a4",
      paperOrientation: "landscape",
    },
  },
  {
    id: "print-tabloid",
    category: "print",
    name: "Tabloid / Ledger (11×17\")",
    subtitle: "16×10 usable 1-inch squares · Single large sheet",
    widthCells: 16,
    heightCells: 10,
    ppi: 300,
    gridType: "square",
    targetProfile: {
      kind: "print",
      label: "Tabloid Print",
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      paperSize: "tabloid",
      paperOrientation: "landscape",
    },
  },
  {
    id: "print-tiled-2x2",
    category: "print",
    name: "2×2 Tiled Poster (4 Letter Sheets)",
    subtitle: "20×14 exact 1-inch grid · Home printer assembly",
    widthCells: 20,
    heightCells: 14,
    ppi: 300,
    gridType: "square",
    targetProfile: {
      kind: "print",
      label: "2×2 Letter Print",
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      paperSize: "letter",
      paperOrientation: "landscape",
    },
  },
  {
    id: "print-poster-24x36",
    category: "print",
    name: "Battlemat Poster (36×24\")",
    subtitle: "Print-shop laminated mat · 150 PPI crisp print",
    widthCells: 36,
    heightCells: 24,
    ppi: 150,
    gridType: "square",
    targetProfile: {
      kind: "print",
      label: '36×24" Poster',
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      paperSize: "poster_24x36",
      paperOrientation: "landscape",
    },
  },
];

export const BUILTIN_WORLD_PRESETS: BuiltInWorldPreset[] = [
  {
    id: "world-16-9",
    name: "Widescreen Atlas (16:9)",
    subtitle: "48×27 · Great for TVs, VTT landing pages & monitors",
    widthCells: 48,
    heightCells: 27,
    ppi: 128,
    aspectLabel: "16:9",
  },
  {
    id: "world-4-3",
    name: "Classic Cartographer Atlas (4:3)",
    subtitle: "48×36 · Traditional fantasy book & poster proportions",
    widthCells: 48,
    heightCells: 36,
    ppi: 128,
    aspectLabel: "4:3",
  },
  {
    id: "world-3-2",
    name: "Grand Poster Map (3:2)",
    subtitle: "54×36 · Ideal for 36×24\" wall prints & wide realms",
    widthCells: 54,
    heightCells: 36,
    ppi: 128,
    aspectLabel: "3:2",
  },
  {
    id: "world-square",
    name: "Square Continent / Island (1:1)",
    subtitle: "40×40 · Balanced regional hex-crawl or archipelago",
    widthCells: 40,
    heightCells: 40,
    ppi: 128,
    aspectLabel: "1:1",
  },
  {
    id: "world-portrait",
    name: "Portrait Campaign Scroll (2:3)",
    subtitle: "32×48 · Tall peninsula, valley, or book-page map",
    widthCells: 32,
    heightCells: 48,
    ppi: 128,
    aspectLabel: "2:3",
  },
  {
    id: "world-banner",
    name: "Equirectangular World Banner (2:1)",
    subtitle: "60×30 · Full globe projection across two hemispheres",
    widthCells: 60,
    heightCells: 30,
    ppi: 128,
    aspectLabel: "2:1",
  },
];

export function computeCustomTvDimensions(
  diagonalInches: number,
  resWidth: number,
  resHeight: number,
) {
  const safeDiag = Math.max(15, Math.min(120, diagonalInches || 55));
  const safeW = Math.max(640, Math.min(15360, resWidth || 3840));
  const safeH = Math.max(480, Math.min(8640, resHeight || 2160));
  const cal = computeTvCalibration(safeDiag, safeW, safeH);
  const cols = Math.max(MIN_MAP_CELLS, Math.min(MAX_MAP_CELLS, cal.recommendedGridCols));
  const rows = Math.max(MIN_MAP_CELLS, Math.min(MAX_MAP_CELLS, cal.recommendedGridRows));
  const resTag =
    safeW >= 7680
      ? "8K"
      : safeW >= 3840
        ? "4K"
        : safeW >= 2560
          ? "1440p"
          : safeW >= 1920
            ? "1080p"
            : `${safeW}×${safeH}`;
  return {
    cal,
    widthCells: cols,
    heightCells: rows,
    resTag,
    label: `${Math.round(safeDiag)}" ${resTag} TV`,
  };
}

/**
 * Resolves the effective authoring target profile for any document (including legacy .dcmap
 * files created before `canvas.targetProfile` existed).
 */
export function resolveEffectiveTargetProfile(
  doc: DcMapDocument,
  prefs?: AppPreferences,
): MapTargetProfile {
  if (doc.canvas.targetProfile) {
    return doc.canvas.targetProfile;
  }
  if (doc.mode === "world") {
    return { kind: "custom", label: "World Atlas" };
  }
  // Legacy 48×27 battlemaps default to the user's configured TV calibration; other dimensions default cleanly to VTT/Custom
  if (doc.canvas.widthCells === 48 && doc.canvas.heightCells === 27) {
    const diag = prefs?.defaultTvDiagonal ?? 55;
    const rw = prefs?.defaultTvWidth ?? 3840;
    const rh = prefs?.defaultTvHeight ?? 2160;
    const { label } = computeCustomTvDimensions(diag, rw, rh);
    return {
      kind: "tv",
      label,
      cellScaleValue: 5,
      cellScaleUnit: "ft",
      tvDiagonalInches: diag,
      tvResWidth: rw,
      tvResHeight: rh,
    };
  }
  return {
    kind: "vtt",
    label: "VTT",
    cellScaleValue: 5,
    cellScaleUnit: "ft",
  };
}

export function formatCanvasHudBadge(
  doc: DcMapDocument,
  prefs?: AppPreferences,
): { text: string; tooltip: string; kind: MapTargetKind | "world" } {
  const { widthCells, heightCells, ppi } = doc.canvas;
  if (doc.mode === "world") {
    return {
      kind: "world",
      text: `${widthCells}×${heightCells} · World Atlas`,
      tooltip: `World Atlas (${widthCells}×${heightCells} cells · ${ppi} PPI) — Click to Resize Canvas or Adjust Settings (Ctrl+Shift+R)`,
    };
  }

  const profile = resolveEffectiveTargetProfile(doc, prefs);
  if (profile.kind === "tv") {
    const diag = profile.tvDiagonalInches ?? prefs?.defaultTvDiagonal ?? 55;
    const rw = profile.tvResWidth ?? prefs?.defaultTvWidth ?? 3840;
    const rh = profile.tvResHeight ?? prefs?.defaultTvHeight ?? 2160;
    const { cal, resTag } = computeCustomTvDimensions(diag, rw, rh);
    return {
      kind: "tv",
      text: `${Math.round(diag)}" ${resTag} · 1" (${cal.exactPpi} PPI)`,
      tooltip: `Tabletop TV Calibration: ${Math.round(diag)}" ${resTag} (${cal.exactPpi} PPI = 1.00" per sq · ${widthCells}×${heightCells}) — Click to Resize Canvas or Switch Target (Ctrl+Shift+R)`,
    };
  }
  if (profile.kind === "print") {
    return {
      kind: "print",
      text: `${widthCells}×${heightCells} · Print ${widthCells}"×${heightCells}"`,
      tooltip: `Physical 1.00-Inch Print Grid (${widthCells}" × ${heightCells}" @ ${ppi} PPI) — Click to Resize Canvas or Switch Target (Ctrl+Shift+R)`,
    };
  }
  if (profile.kind === "vtt") {
    return {
      kind: "vtt",
      text: `${widthCells}×${heightCells} · VTT (${ppi} PPI)`,
      tooltip: `Online VTT Battlemap (${widthCells}×${heightCells} sq · ${widthCells * ppi}×${heightCells * ppi} px @ ${ppi} PPI) — Click to Resize Canvas or Switch Target (Ctrl+Shift+R)`,
    };
  }
  return {
    kind: "custom",
    text: `${widthCells}×${heightCells} · ${ppi} PPI`,
    tooltip: `Custom Battlemap (${widthCells}×${heightCells} sq @ ${ppi} PPI) — Click to Resize Canvas or Switch Target (Ctrl+Shift+R)`,
  };
}

export function formatCellScaleDistance(
  cells: number,
  profile: MapTargetProfile,
): string {
  const val = (profile.cellScaleValue ?? 5) * cells;
  const unit: MapCellScaleUnit = profile.cellScaleUnit ?? "ft";
  if (unit === "m") {
    return `${val.toFixed(val % 1 === 0 ? 0 : 1)} m`;
  }
  return `${Math.round(val)} ${unit}`;
}

export function formatBattlemapRulerLabel(
  distCells: number,
  doc: DcMapDocument,
  prefs?: AppPreferences,
): string {
  const profile = resolveEffectiveTargetProfile(doc, prefs);
  const tactical = formatCellScaleDistance(distCells, profile);
  if (profile.kind === "tv") {
    return `${distCells.toFixed(1)} sq · ${tactical} · ${distCells.toFixed(1)}" TV`;
  }
  if (profile.kind === "print") {
    return `${distCells.toFixed(1)} sq · ${tactical} · ${distCells.toFixed(1)}" Print`;
  }
  return `${distCells.toFixed(1)} sq · ${tactical}`;
}

export function formatStatusBarCursor(
  pt: Point2D,
  doc: DcMapDocument,
  prefs?: AppPreferences,
): string {
  if (doc.mode === "world" && doc.world) {
    const mpc = doc.world.overlays.scaleBar.milesPerCell;
    const unit = doc.world.overlays.scaleBar.unit;
    const mult = unit === "km" ? mpc * 1.60934 : unit === "leagues" ? mpc / 3 : mpc;
    const uLbl = unit === "km" ? "km" : unit === "leagues" ? "lg" : "mi";
    return `${pt.x.toFixed(1)}, ${pt.y.toFixed(1)} (${Math.round(pt.x * mult)} × ${Math.round(pt.y * mult)} ${uLbl})`;
  }
  const profile = resolveEffectiveTargetProfile(doc, prefs);
  if (profile.kind === "tv") {
    return `${pt.x.toFixed(1)}, ${pt.y.toFixed(1)} (${pt.x.toFixed(1)}" × ${pt.y.toFixed(1)}" TV)`;
  }
  if (profile.kind === "print") {
    return `${pt.x.toFixed(1)}, ${pt.y.toFixed(1)} (${pt.x.toFixed(1)}" × ${pt.y.toFixed(1)}" Print)`;
  }
  const scaleVal = profile.cellScaleValue ?? 5;
  const unit: MapCellScaleUnit = profile.cellScaleUnit ?? "ft";
  return `${pt.x.toFixed(1)}, ${pt.y.toFixed(1)} (${(pt.x * scaleVal).toFixed(0)} × ${(pt.y * scaleVal).toFixed(0)} ${unit})`;
}

export function estimateCanvasOutputStats(
  widthCells: number,
  heightCells: number,
  ppi: number,
): {
  pixelW: number;
  pixelH: number;
  megapixels: number;
  severity: "ok" | "large" | "heavy";
  advice: string | null;
  recommendedPpi: number;
} {
  const pixelW = Math.round(widthCells * ppi);
  const pixelH = Math.round(heightCells * ppi);
  const megapixels = (pixelW * pixelH) / 1_000_000;
  const maxSide = Math.max(pixelW, pixelH);

  if (maxSide > 12288 || megapixels > 80) {
    const recPpi = maxSide > 18000 ? 100 : 140;
    return {
      pixelW,
      pixelH,
      megapixels,
      severity: "heavy",
      advice: `Very high output resolution (${pixelW.toLocaleString()}×${pixelH.toLocaleString()} px · ${megapixels.toFixed(0)} MP). Recommend ${recPpi} PPI for smooth VTT uploads & fast exports.`,
      recommendedPpi: recPpi,
    };
  }
  if (maxSide > 8192 || megapixels > 42) {
    return {
      pixelW,
      pixelH,
      megapixels,
      severity: "large",
      advice: `Large map (${megapixels.toFixed(0)} MP) — 140 PPI is ideal for crisp Foundry/Roll20 play with smaller file sizes.`,
      recommendedPpi: 140,
    };
  }
  return {
    pixelW,
    pixelH,
    megapixels,
    severity: "ok",
    advice: null,
    recommendedPpi: ppi,
  };
}

export function computeWorldHeightfieldGrid(
  widthCells: number,
  heightCells: number,
  targetLongSide = 260,
): { gridW: number; gridH: number } {
  const w = Math.max(8, widthCells);
  const h = Math.max(8, heightCells);
  if (w >= h) {
    const gridW = Math.max(120, Math.min(360, targetLongSide));
    const gridH = Math.max(80, Math.round(gridW * (h / w)));
    return { gridW, gridH };
  }
  const gridH = Math.max(120, Math.min(360, targetLongSide));
  const gridW = Math.max(80, Math.round(gridH * (w / h)));
  return { gridW, gridH };
}

export function loadUserMapPresets(): UserMapPreset[] {
  try {
    const raw = localStorage.getItem(USER_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is UserMapPreset =>
        Boolean(
          p &&
            typeof p.id === "string" &&
            typeof p.name === "string" &&
            typeof p.widthCells === "number" &&
            typeof p.heightCells === "number",
        ),
    );
  } catch {
    return [];
  }
}

export function saveUserMapPreset(preset: UserMapPreset): UserMapPreset[] {
  const existing = loadUserMapPresets().filter((p) => p.id !== preset.id);
  const next = [preset, ...existing].slice(0, 20);
  try {
    localStorage.setItem(USER_PRESETS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write errors
  }
  return next;
}

export function deleteUserMapPreset(id: string): UserMapPreset[] {
  const next = loadUserMapPresets().filter((p) => p.id !== id);
  try {
    localStorage.setItem(USER_PRESETS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write errors
  }
  return next;
}

export interface SavedLastNewMapSettings {
  mode: MapMode;
  battlemapCategory: MapTargetKind;
  widthCells: number;
  heightCells: number;
  ppi: number;
  gridType: GridType;
  cellScaleValue: number;
  cellScaleUnit: MapCellScaleUnit;
  tvDiagonalInches: number;
  tvResWidth: number;
  tvResHeight: number;
  paperSize: MapPrintPaperSize;
  paperOrientation: "landscape" | "portrait";
  baseTerrainAssetId: string;
  baseTerrainTransparent: boolean;
  starterLevels: MapStarterLevelPreset;
  worldWidthCells: number;
  worldHeightCells: number;
  worldThemeId: string;
  worldPreset: WorldLandmassPreset;
  worldScaleUnit: "miles" | "km" | "leagues";
}

export const DEFAULT_LAST_NEW_MAP: SavedLastNewMapSettings = {
  mode: "battlemap",
  battlemapCategory: "vtt",
  widthCells: 30,
  heightCells: 20,
  ppi: 140,
  gridType: "square",
  cellScaleValue: 5,
  cellScaleUnit: "ft",
  tvDiagonalInches: 55,
  tvResWidth: 3840,
  tvResHeight: 2160,
  paperSize: "letter",
  paperOrientation: "landscape",
  baseTerrainAssetId: "terrain/berlin_wet_cobble.png",
  baseTerrainTransparent: false,
  starterLevels: "multi_story",
  worldWidthCells: 48,
  worldHeightCells: 36,
  worldThemeId: "parchment",
  worldPreset: "continents",
  worldScaleUnit: "miles",
};

export function loadLastNewMapSettings(prefs?: AppPreferences): SavedLastNewMapSettings {
  const base: SavedLastNewMapSettings = {
    ...DEFAULT_LAST_NEW_MAP,
    battlemapCategory: prefs?.defaultTargetKind ?? DEFAULT_LAST_NEW_MAP.battlemapCategory,
    widthCells: prefs?.defaultMapWidthCells ?? DEFAULT_LAST_NEW_MAP.widthCells,
    heightCells: prefs?.defaultMapHeightCells ?? DEFAULT_LAST_NEW_MAP.heightCells,
    ppi: prefs?.defaultPpi ?? DEFAULT_LAST_NEW_MAP.ppi,
    cellScaleValue: prefs?.defaultCellScaleValue ?? 5,
    cellScaleUnit: prefs?.defaultCellScaleUnit ?? "ft",
    tvDiagonalInches: prefs?.defaultTvDiagonal ?? 55,
    tvResWidth: prefs?.defaultTvWidth ?? 3840,
    tvResHeight: prefs?.defaultTvHeight ?? 2160,
  };
  try {
    const raw = localStorage.getItem(LAST_NEW_MAP_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return { ...base, ...parsed };
  } catch {
    return base;
  }
}

export function saveLastNewMapSettings(next: Partial<SavedLastNewMapSettings>): void {
  try {
    const merged = { ...loadLastNewMapSettings(), ...next };
    localStorage.setItem(LAST_NEW_MAP_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage write errors
  }
}
