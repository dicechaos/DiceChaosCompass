/**
 * Dice Chaos Compass — Showcase Builder #3 ("Surprise Me!"):
 *   "Sunspire Oasis Bazaar & Sunken Djinn Vault (48×27 · 3F)"
 *
 * Vibrant Arabian-Fantasy Multi-Floor Desert Oasis, Rooftop Chase & Underground Vault:
 *   - 1F (0 ft — Sunlit Oasis & Grand Silk Bazaar): Wind-rippled golden dunes, crystal turquoise
 *     Palm Oasis Lagoon w/ Central Tea Pavilion Island & arched sandstone bridges, West Grand Silk
 *     Spice Bazaar w/ jewel-toned colorable tents & awnings, North Caravanserai Tea-Court & Inn,
 *     East Circular Sandstone Minaret (spiral stairs), SE Camel Caravan Yard w/ secret Brass
 *     Sun-Seal Trapdoor, and South Octagonal Turquoise Fountain Plaza w/ twin Sphinx Guardians!
 *   - 2F (+14 ft — Sunspire Rooftop Terraces & Magic-Carpet Landing): Parapet sandstone rooftops
 *     linked by Plank & Carpet Chase Bridges, fluttering silk clotheslines, colorable shade sails,
 *     Whitewashed & Turquoise Glazed Cupola Domes, Giant Brass Minaret Astrolabe Observatory,
 *     and Gilded Magic-Carpet Landing Pad w/ hovering Enchanted Flying Carpets!
 *   - B1 (-16 ft — Sunken Djinn Vault & Starlight Cistern): Subterranean Lapis-and-Gold mosaic
 *     vault fed by glowing turquoise cistern springs, Minaret spiral descent + Secret Trapdoor
 *     smuggler entry, Sun-Rune Pressure-Plate Gauntlet, Twin-Sphinx Royal Sarcophagus Tomb,
 *     and the Octagonal Star Sanctum Dais holding the Glowing Brass Djinn Oil-Lamp Pedestal!
 *
 * Writes: `src/data/sunspireOasisDoc.json`
 * Usage:  npx tsx scripts/build_sunspire_oasis_map.ts
 */

import fs from "node:fs";
import path from "node:path";
import {
  generateRoomLightsForZone,
  generateSmartScatterPlacements,
  type SiblingZoneSummary,
} from "../src/engine/smartScatterEngine";
import {
  DEFAULT_RECOLOR,
  type DcMapDocument,
  type DmNotePin,
  type LightNode,
  type MapLayer,
  type MapLevel,
  type ObjectStamp,
  type Point2D,
  type PortalNode,
  type RgbRecolor,
  type ScatterZone,
  type SplinePath,
  type TerrainStroke,
  type VaultAsset,
  type WallSegment,
  type WaterRegion,
} from "../src/types/map";

let seq = 0;
const uid = (prefix: string) => `so-${prefix}-${++seq}`;

function regularPoly(cx: number, cy: number, rx: number, ry: number, sides: number, rotOffset = 0): Point2D[] {
  const out: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * Math.PI * 2;
    out.push({
      x: Math.round((cx + Math.cos(a) * rx) * 1000) / 1000,
      y: Math.round((cy + Math.sin(a) * ry) * 1000) / 1000,
    });
  }
  return out;
}

function rectPoly(x0: number, y0: number, x1: number, y1: number): Point2D[] {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

function mkTint(tintHex: string, strength = 0.9, mode: RgbRecolor["mode"] = "dd_red"): RgbRecolor {
  return {
    ...DEFAULT_RECOLOR,
    enabled: true,
    mode,
    tintHex,
    channelR: tintHex,
    strength,
    brightness: 1.0,
    saturation: 1.06,
  };
}

function loadAllVaultAssets(): Map<string, VaultAsset> {
  const packs: Array<{ dir: string; prefix: string; srcId: string; srcName: string }> = [
    { dir: "public/assets/starter-cc0", prefix: "", srcId: "src-starter", srcName: "Starter CC0" },
    { dir: "public/assets/core-fantasy-cc0", prefix: "core-fantasy/", srcId: "src-core", srcName: "Core Fantasy CC0" },
    { dir: "public/assets/modular-suite-cc0", prefix: "modular-suite/", srcId: "src-modular", srcName: "Modular Suite CC0" },
  ];
  const map = new Map<string, VaultAsset>();
  for (const p of packs) {
    const manifest = JSON.parse(fs.readFileSync(path.join(p.dir, "manifest.json"), "utf8"));
    for (const a of manifest.assets ?? []) {
      const rel = a.path || a.internalPath || a.id;
      const id = a.id ? `${p.prefix}${a.id}` : `${p.prefix}${rel}`;
      map.set(id, {
        id,
        sourceId: p.srcId,
        sourceName: p.srcName,
        sourceKind: "dcpack",
        internalPath: rel,
        url: `/${p.dir.replace(/^public\//, "")}/${rel}`,
        thumbUrl: `/${p.dir.replace(/^public\//, "")}/${rel}`,
        displayName: a.displayName || a.name || rel,
        category: a.category,
        widthPx: a.widthPx || 256,
        heightPx: a.heightPx || 256,
        defaultPpi: a.defaultPpi || 256,
        drawMode: a.drawMode || "normal",
        dominantHex: a.dominantHex || "#64748B",
        castsShadow: a.castsShadow !== false,
        isFavorite: false,
        tags: a.tags || [],
      });
    }
  }
  return map;
}

interface FloorData {
  terrain: TerrainStroke[];
  water: WaterRegion[];
  paths: SplinePath[];
  walls: WallSegment[];
  portals: PortalNode[];
  objects: ObjectStamp[];
  scatterZones: ScatterZone[];
  lights: LightNode[];
  dmNotes: DmNotePin[];
}

function makeFloor(): FloorData {
  return { terrain: [], water: [], paths: [], walls: [], portals: [], objects: [], scatterZones: [], lights: [], dmNotes: [] };
}

function addPolyFloor(f: FloorData, assetId: string, points: Point2D[], opts: Partial<TerrainStroke> = {}) {
  f.terrain.push({
    id: uid("ter"),
    assetId,
    points,
    radiusCells: 1.0,
    opacity: opts.opacity ?? 1,
    softness: opts.softness ?? 0.22,
    shape: "polygon",
    rotationDeg: opts.rotationDeg ?? 0,
    textureScale: opts.textureScale ?? 1.0,
    ...opts,
  });
}

function addPath(f: FloorData, assetId: string, points: Point2D[], widthCells: number, opts: Partial<SplinePath> = {}) {
  f.paths.push({
    id: uid("pth"),
    assetId,
    points,
    widthCells,
    curved: opts.curved ?? false,
    taperEnds: opts.taperEnds ?? false,
    fadeEnds: opts.fadeEnds ?? true,
    opacity: opts.opacity ?? 0.9,
    blocksScatter: opts.blocksScatter ?? true,
    ...opts,
  });
}

function addWall(
  f: FloorData,
  assetId: string,
  points: Point2D[],
  closed = true,
  thicknessCells = 0.36,
  opts: Partial<WallSegment> = {},
): WallSegment {
  const wall: WallSegment = {
    id: uid("wll"),
    assetId,
    points,
    thicknessCells,
    closed,
    curved: opts.curved ?? false,
    blocksLight: opts.blocksLight ?? true,
    ...opts,
  };
  f.walls.push(wall);
  return wall;
}

function addPortal(
  f: FloorData,
  assetId: string,
  kind: PortalNode["kind"],
  x: number,
  y: number,
  rotationDeg: number,
  widthCells: number,
  wallId?: string,
  closed = true,
) {
  f.portals.push({
    id: uid("prt"),
    assetId,
    kind,
    wallId,
    x,
    y,
    rotationRad: (rotationDeg * Math.PI) / 180,
    widthCells,
    closed,
    locked: false,
    blocksLightWhenClosed: kind === "door",
  });
}

function addObj(
  f: FloorData,
  vault: Map<string, VaultAsset>,
  assetId: string,
  x: number,
  y: number,
  opts: {
    scale?: number;
    rotationDeg?: number;
    zOrder?: number;
    castsShadow?: boolean;
    opacity?: number;
    recolor?: RgbRecolor;
    flipX?: boolean;
  } = {},
) {
  const a = vault.get(assetId);
  if (!a) {
    throw new Error(`Missing vault asset in Sunspire Oasis builder: ${assetId}`);
  }
  const natW = Math.max(0.3, a.widthPx / (a.defaultPpi || 256));
  const natH = Math.max(0.3, a.heightPx / (a.defaultPpi || 256));
  const s = opts.scale ?? 1.0;
  f.objects.push({
    id: uid("obj"),
    assetId,
    x,
    y,
    widthCells: Number((natW * s).toFixed(3)),
    heightCells: Number((natH * s).toFixed(3)),
    rotationRad: ((opts.rotationDeg ?? 0) * Math.PI) / 180,
    flipX: opts.flipX ?? false,
    flipY: false,
    opacity: opts.opacity ?? 1,
    blendMode: "normal",
    castsShadow: opts.castsShadow ?? a.castsShadow,
    zOrder: opts.zOrder ?? 10,
    recolor: opts.recolor ?? { ...DEFAULT_RECOLOR },
  });
}

function addLight(
  f: FloorData,
  name: string,
  x: number,
  y: number,
  radiusCells: number,
  colorHex: string,
  intensity = 0.85,
  flicker = true,
) {
  f.lights.push({
    id: uid("lgt"),
    name,
    x,
    y,
    radiusCells,
    intensity,
    colorHex,
    castShadows: true,
    coneAngleDeg: 360,
    directionRad: 0,
    flicker,
  });
}

function addDmNote(
  f: FloorData,
  title: string,
  x: number,
  y: number,
  badge: DmNotePin["badge"],
  keyNumber: string,
  body: string,
  readAloud: string,
) {
  const colorMap: Record<NonNullable<DmNotePin["badge"]>, string> = {
    note: "#94A3B8",
    encounter: "#EF4444",
    trap: "#F97316",
    loot: "#E5A93C",
    secret: "#38BDF8",
    npc: "#A855F7",
    lore: "#10B981",
    hazard: "#F59E0B",
  };
  f.dmNotes.push({
    id: uid("dm"),
    title,
    x,
    y,
    badge,
    keyNumber,
    body,
    readAloud,
    colorHex: colorMap[badge ?? "note"],
    dmOnly: false,
  });
}

function addSmartZone(
  f: FloorData,
  vault: Map<string, VaultAsset>,
  cfg: {
    id: string;
    name: string;
    polygon: Point2D[];
    assetIds: string[];
    seed: number;
    layoutMode?: ScatterZone["layoutMode"];
    colorPaletteId?: string;
    minSpacingCells?: number;
    minScale?: number;
    maxScale?: number;
    autoLights?: boolean;
  },
  siblings: SiblingZoneSummary[],
) {
  const zone: ScatterZone = {
    id: cfg.id,
    name: cfg.name,
    polygon: cfg.polygon,
    assetIds: cfg.assetIds,
    seed: cfg.seed,
    minSpacingCells: cfg.minSpacingCells ?? 1.8,
    minScale: cfg.minScale ?? 0.85,
    maxScale: cfg.maxScale ?? 1.02,
    avoidWalls: true,
    avoidPaths: true,
    avoidWater: true,
    avoidObjects: true,
    layoutMode: cfg.layoutMode ?? "smart_room",
    roomArchetypeId: null,
    roomPersonality: "auto",
    colorPaletteId: cfg.colorPaletteId ?? "amber_parchment",
    orderliness: 0.78,
    clutterDensity: 0.45,
    respectDoorsAndWindows: true,
    pairSeating: false,
    dressSurfaces: false,
    placements: [],
  };
  zone.placements = generateSmartScatterPlacements(zone, {
    walls: f.walls,
    portals: f.portals,
    paths: f.paths,
    waterRegions: f.water,
    objects: f.objects,
    vaultLookup: vault,
    siblingZones: siblings,
  });
  f.scatterZones.push(zone);
  siblings.push({ id: zone.id, roomArchetypeId: null, roomPersonality: "auto", colorPaletteId: zone.colorPaletteId });
  if (cfg.autoLights) {
    f.lights.push(...generateRoomLightsForZone(zone));
  }
}

export function buildSunspireOasisDocument(): DcMapDocument {
  const vault = loadAllVaultAssets();
  const must = (id: string): string => {
    if (!vault.has(id)) {
      throw new Error(`Missing vault asset in manifest: ${id}`);
    }
    return id;
  };
  const SO = (name: string) => must(`modular-suite/props/sunspire_oasis/${name}`);

  const TER_DUNES = must("modular-suite/terrain/desert_wind_rippled_dunes.png");
  const TER_PLAZA = must("modular-suite/terrain/desert_carved_sandstone_plaza.png");
  const TER_VAULT = must("modular-suite/terrain/desert_lapis_gold_mosaic_floor.png");
  const TER_WATER = must("modular-suite/terrain/water_alpine_crystal.png");

  const WALL_SANDSTONE = must("modular-suite/walls/harmony/wall_rose_sandstone_temple.png");
  const WALL_DRESSED = must("modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png");
  const WALL_VAULT_GOLD = must("modular-suite/walls/harmony/wall_temple_mosaic_gold.png");
  const WALL_BALUSTRADE = must("modular-suite/walls/harmony/wall_marble_terrace_balustrade.png");
  const WALL_RUIN_LOW = must("modular-suite/walls/harmony/wall_crumbled_sandstone_ruin.png");
  const WALL_CANYON = must("modular-suite/walls/cave_sandstone_canyon.png");

  const ARCH_OASIS = must("modular-suite/portals/harmony/arch_sandstone_oasis.png");
  const WIN_SLIT = must("modular-suite/portals/harmony/win_sandstone_desert_slit.png");
  const DOOR_PALACE = must("modular-suite/portals/harmony/door_palace_ivory_gilded.png");
  const DOOR_BRONZE = must("modular-suite/portals/harmony/door_dwarven_bronze_rune.png");
  const DOOR_SECRET = must("modular-suite/portals/harmony/door_secret_stone_pivot.png");
  const PATH_SANDSTONE = must("modular-suite/paths/harmony/path_sandstone_desert_walk.png");
  const PATH_MOSAIC_TRIM = must("modular-suite/paths/harmony/path_border_marble_mosaic.png");

  const b1 = makeFloor();
  const f1 = makeFloor();
  const f2 = makeFloor();
  const f1Sibs: SiblingZoneSummary[] = [];
  const b1Sibs: SiblingZoneSummary[] = [];

  // =========================================================================
  // 1F (0 ft) — SUNLIT OASIS LAGOON, GRAND SILK BAZAAR & CARAVANSERAI
  // =========================================================================
  addPolyFloor(f1, TER_PLAZA, rectPoly(1.6, 2.2, 15.2, 24.4), { softness: 0.35 });
  addPolyFloor(f1, TER_PLAZA, rectPoly(14.5, 1.5, 34.2, 25.0), { softness: 0.4 });
  addPolyFloor(f1, TER_PLAZA, rectPoly(33.5, 2.5, 45.8, 24.5), { softness: 0.4 });
  addPolyFloor(f1, TER_VAULT, regularPoly(24.0, 14.0, 2.55, 2.25, 8, Math.PI / 8), { softness: 0.08 });

  // Turquoise Palm Oasis Lagoon with central Tea Pavilion island cutout!
  f1.water.push({
    id: uid("wat"),
    kind: "water",
    presetId: "tropical_lagoon",
    shape: "polygon",
    curved: true,
    textureAssetId: TER_WATER,
    points: [
      { x: 16.5, y: 12.2 },
      { x: 18.2, y: 9.8 },
      { x: 21.5, y: 9.2 },
      { x: 26.8, y: 9.3 },
      { x: 30.2, y: 10.4 },
      { x: 31.6, y: 13.4 },
      { x: 30.8, y: 16.8 },
      { x: 28.0, y: 18.5 },
      { x: 24.0, y: 18.8 },
      { x: 19.6, y: 18.3 },
      { x: 16.8, y: 16.4 },
      { x: 16.0, y: 14.2 },
    ],
    deepColorHex: "#0E7490",
    shallowColorHex: "#22D3EE",
    rimColorHex: "#E8CFA0",
    opacity: 0.92,
    rippleIntensity: 0.65,
    causticsIntensity: 0.85,
    depthFeather: 0.55,
    shoreBankIntensity: 0.42,
    cutouts: [regularPoly(24.0, 14.0, 2.55, 2.25, 8, Math.PI / 8)],
  });

  // Desert flagstone market spine & caravan entry road
  addPath(f1, PATH_SANDSTONE, [{ x: 10.6, y: 0.8 }, { x: 10.6, y: 26.2 }], 2.1, { opacity: 0.82 });
  addPath(
    f1,
    PATH_SANDSTONE,
    [{ x: 47.4, y: 18.6 }, { x: 33.8, y: 18.6 }, { x: 31.5, y: 22.0 }, { x: 15.8, y: 22.0 }, { x: 10.6, y: 22.0 }],
    1.75,
    { curved: true, opacity: 0.84 },
  );
  addPath(f1, PATH_MOSAIC_TRIM, [{ x: 15.6, y: 8.5 }, { x: 33.4, y: 8.5 }], 0.85, { opacity: 0.9 });

  // --- WEST BAZAAR SHOPS (Spice & Perfume House + Brass-Lamp & Carpet Emporium) ---
  const wShopN = addWall(f1, WALL_SANDSTONE, rectPoly(2.0, 3.0, 7.6, 11.0), true, 0.36);
  addPortal(f1, ARCH_OASIS, "gate", 7.6, 7.0, 90, 1.9, wShopN.id, false);
  addPortal(f1, WIN_SLIT, "window", 2.0, 5.4, 90, 1.2, wShopN.id);
  addPortal(f1, WIN_SLIT, "window", 2.0, 8.8, 90, 1.2, wShopN.id);
  addPortal(f1, WIN_SLIT, "window", 4.8, 3.0, 0, 1.3, wShopN.id);

  const wShopS = addWall(f1, WALL_SANDSTONE, rectPoly(2.0, 15.0, 7.6, 23.6), true, 0.36);
  addPortal(f1, ARCH_OASIS, "gate", 7.6, 19.3, 90, 1.9, wShopS.id, false);
  addPortal(f1, WIN_SLIT, "window", 2.0, 17.5, 90, 1.2, wShopS.id);
  addPortal(f1, WIN_SLIT, "window", 2.0, 21.2, 90, 1.2, wShopS.id);
  addPortal(f1, WIN_SLIT, "window", 4.8, 23.6, 0, 1.3, wShopS.id);

  // West Spice & Perfume House props
  addObj(f1, vault, SO("so_ornate_persian_rug_col.png"), 4.8, 7.0, { scale: 1.0, zOrder: 4, castsShadow: false, recolor: mkTint("#1D4ED8") });
  addObj(f1, vault, SO("so_perfume_vial_stand.png"), 4.0, 4.4, { scale: 1.0 });
  addObj(f1, vault, SO("so_spice_baskets_quartet.png"), 6.1, 4.6, { scale: 0.95 });
  addObj(f1, vault, SO("so_silk_bolt_display_rack.png"), 4.2, 9.6, { scale: 1.0 });
  addObj(f1, vault, SO("so_terracotta_amphorae_cluster.png"), 6.3, 9.5, { scale: 0.95 });

  // West Brass-Lamp & Carpet Emporium props
  addObj(f1, vault, SO("so_ornate_persian_rug_col.png"), 4.8, 19.3, { scale: 1.05, zOrder: 4, castsShadow: false, recolor: mkTint("#B91C1C") });
  addObj(f1, vault, SO("so_brass_lamp_merchant_table.png"), 4.2, 16.8, { scale: 1.04 });
  addObj(f1, vault, SO("so_rolled_carpet_stack.png"), 6.1, 16.8, { scale: 1.0 });
  addObj(f1, vault, SO("so_coin_changer_scale_desk.png"), 4.2, 21.8, { scale: 1.0 });
  addObj(f1, vault, SO("so_woven_wicker_laundry_baskets.png"), 6.2, 22.0, { scale: 0.95 });
  addObj(f1, vault, SO("so_pierced_moroccan_lantern.png"), 6.9, 15.9, { scale: 0.9, castsShadow: false, zOrder: 16 });

  // --- OPEN-AIR GRAND SILK BAZAAR ARCADE (jewel-toned colorable tents & awnings!) ---
  const bazaarTents: Array<[number, number, string, string, number]> = [
    [13.4, 4.4, "so_striped_bazaar_tent_col.png", "#B91C1C", 0],
    [13.4, 8.6, "so_market_stall_awning_col.png", "#D97706", 90],
    [13.4, 13.0, "so_striped_bazaar_tent_col.png", "#0D9488", 12],
    [13.4, 17.6, "so_market_stall_awning_col.png", "#1D4ED8", 90],
    [13.4, 22.0, "so_striped_bazaar_tent_col.png", "#7E22CE", -8],
  ];
  for (const [tx, ty, fname, hex, deg] of bazaarTents) {
    addObj(f1, vault, SO(fname), tx, ty, { scale: 0.96, rotationDeg: deg, zOrder: 18, recolor: mkTint(hex, 0.92) });
  }
  addObj(f1, vault, SO("so_spice_baskets_quartet.png"), 11.4, 4.6, { scale: 0.92 });
  addObj(f1, vault, SO("so_clay_tandoor_bread_oven.png"), 11.5, 8.8, { scale: 0.95 });
  addObj(f1, vault, SO("so_copper_spice_cauldron.png"), 11.3, 10.6, { scale: 0.95 });
  addObj(f1, vault, SO("so_brass_lamp_merchant_table.png"), 11.4, 13.2, { scale: 0.92, rotationDeg: 90 });
  addObj(f1, vault, SO("so_silk_bolt_display_rack.png"), 11.5, 17.8, { scale: 0.95, rotationDeg: 90 });
  addObj(f1, vault, SO("so_rolled_carpet_stack.png"), 11.4, 21.6, { scale: 0.95, rotationDeg: 18 });
  addObj(f1, vault, SO("so_date_fig_fruit_tray.png"), 11.7, 6.4, { scale: 1.0, castsShadow: false });
  addObj(f1, vault, SO("so_terracotta_amphorae_cluster.png"), 8.6, 12.6, { scale: 0.92 });
  // Overhead silk street banners across Bazaar promenade
  addObj(f1, vault, SO("so_draped_silk_banner_col.png"), 10.6, 6.4, { scale: 1.15, zOrder: 22, castsShadow: false, recolor: mkTint("#D97706") });
  addObj(f1, vault, SO("so_draped_silk_banner_col.png"), 10.6, 15.4, { scale: 1.15, zOrder: 22, castsShadow: false, recolor: mkTint("#0D9488") });
  addObj(f1, vault, SO("so_draped_silk_banner_col.png"), 10.6, 20.2, { scale: 1.15, zOrder: 22, castsShadow: false, recolor: mkTint("#B91C1C") });

  // --- NORTH CARAVANSERAI TEA-COURT & OASIS INN (x=15.5..33.5, y=1.8..7.8) ---
  const wInnW = addWall(f1, WALL_SANDSTONE, rectPoly(15.5, 1.8, 21.5, 7.8), true, 0.36);
  addPortal(f1, DOOR_PALACE, "door", 18.5, 7.8, 0, 1.5, wInnW.id, false);
  addPortal(f1, ARCH_OASIS, "gate", 21.5, 5.0, 90, 1.6, wInnW.id, false);
  addPortal(f1, WIN_SLIT, "window", 18.5, 1.8, 0, 1.4, wInnW.id);

  const wTeaBack = addWall(f1, WALL_SANDSTONE, [{ x: 21.5, y: 1.8 }, { x: 27.5, y: 1.8 }], false, 0.36);
  addPortal(f1, WIN_SLIT, "window", 23.5, 1.8, 0, 1.3, wTeaBack.id);
  addPortal(f1, WIN_SLIT, "window", 25.6, 1.8, 0, 1.3, wTeaBack.id);

  const wInnE = addWall(f1, WALL_SANDSTONE, rectPoly(27.5, 1.8, 33.5, 7.8), true, 0.36);
  addPortal(f1, ARCH_OASIS, "gate", 27.5, 5.0, 90, 1.6, wInnE.id, false);
  addPortal(f1, DOOR_PALACE, "door", 30.5, 7.8, 0, 1.5, wInnE.id, false);
  addPortal(f1, WIN_SLIT, "window", 30.5, 1.8, 0, 1.4, wInnE.id);

  // West Inn Guest Suite
  addObj(f1, vault, SO("so_ornate_persian_rug_col.png"), 18.5, 5.0, { scale: 1.0, zOrder: 4, castsShadow: false, recolor: mkTint("#0D9488") });
  addObj(f1, vault, SO("so_carved_cedar_inn_bed_col.png"), 17.2, 3.6, { scale: 0.95, recolor: mkTint("#B91C1C") });
  addObj(f1, vault, SO("so_carved_cedar_inn_bed_col.png"), 19.8, 3.6, { scale: 0.95, recolor: mkTint("#1D4ED8") });
  addObj(f1, vault, SO("so_mashrabiya_lattice_screen.png"), 18.5, 3.6, { scale: 0.85, rotationDeg: 90 });
  addObj(f1, vault, SO("so_inlaid_writing_chest.png"), 16.8, 6.4, { scale: 0.95 });

  // Central Caravanserai Grand Tea Court
  addObj(f1, vault, SO("so_ornate_persian_rug_col.png"), 24.5, 5.0, { scale: 1.32, zOrder: 4, castsShadow: false, recolor: mkTint("#1E3A8A") });
  addObj(f1, vault, SO("so_caravanserai_divan_col.png"), 24.5, 2.8, { scale: 1.05, recolor: mkTint("#D97706") });
  addObj(f1, vault, SO("so_brass_tea_table_set.png"), 24.5, 5.1, { scale: 1.05 });
  addObj(f1, vault, SO("so_plush_floor_cushions_col.png"), 22.8, 5.4, { scale: 0.95, recolor: mkTint("#B91C1C") });
  addObj(f1, vault, SO("so_plush_floor_cushions_col.png"), 26.2, 5.2, { scale: 0.95, recolor: mkTint("#0D9488") });
  addObj(f1, vault, SO("so_ornate_brass_hookah_mat.png"), 23.0, 3.6, { scale: 0.95 });
  addObj(f1, vault, SO("so_date_fig_fruit_tray.png"), 26.1, 3.7, { scale: 0.95, castsShadow: false });

  // East Counting-House & Caravanserai Kitchen
  addObj(f1, vault, SO("so_palace_runner_carpet_col.png"), 30.5, 5.0, { scale: 1.0, zOrder: 4, castsShadow: false, recolor: mkTint("#991B1B") });
  addObj(f1, vault, SO("so_coin_changer_scale_desk.png"), 29.5, 3.2, { scale: 0.95 });
  addObj(f1, vault, SO("so_clay_tandoor_bread_oven.png"), 32.0, 3.4, { scale: 0.92 });
  addObj(f1, vault, SO("so_copper_spice_cauldron.png"), 32.1, 5.8, { scale: 0.95 });
  addObj(f1, vault, SO("so_woven_wicker_laundry_baskets.png"), 29.0, 6.5, { scale: 0.95 });

  // --- CENTRAL OASIS LAGOON PAVILION, FOOTBRIDGES & WATER STEPS ---
  addObj(f1, vault, SO("so_lapis_gold_star_dais.png"), 24.0, 14.0, { scale: 0.92, zOrder: 6, castsShadow: false });
  addObj(f1, vault, SO("so_brass_tea_table_set.png"), 24.0, 14.0, { scale: 0.95, zOrder: 12 });
  addObj(f1, vault, SO("so_plush_floor_cushions_col.png"), 23.0, 13.3, { scale: 0.85, zOrder: 11, recolor: mkTint("#D97706") });
  addObj(f1, vault, SO("so_ornate_brass_hookah_mat.png"), 25.0, 14.7, { scale: 0.85, zOrder: 12 });
  addObj(f1, vault, SO("so_arched_sandstone_footbridge.png"), 19.1, 14.0, { scale: 1.08, zOrder: 14 });
  addObj(f1, vault, SO("so_arched_sandstone_footbridge.png"), 28.9, 14.0, { scale: 1.08, zOrder: 14 });
  addObj(f1, vault, SO("so_sandstone_water_steps.png"), 24.0, 9.2, { scale: 1.0, zOrder: 6, castsShadow: false });
  addObj(f1, vault, SO("so_sandstone_water_steps.png"), 24.0, 18.8, { scale: 1.0, rotationDeg: 180, zOrder: 6, castsShadow: false });
  addObj(f1, vault, SO("so_floating_oasis_rose_petals.png"), 20.4, 11.3, { scale: 1.0, rotationDeg: 22, zOrder: 5, castsShadow: false });
  addObj(f1, vault, SO("so_floating_oasis_rose_petals.png"), 27.6, 11.5, { scale: 0.95, rotationDeg: -40, zOrder: 5, castsShadow: false });
  addObj(f1, vault, SO("so_floating_oasis_rose_petals.png"), 21.0, 16.9, { scale: 0.95, rotationDeg: 110, zOrder: 5, castsShadow: false });
  addObj(f1, vault, SO("so_floating_oasis_rose_petals.png"), 27.4, 16.6, { scale: 1.05, rotationDeg: 195, zOrder: 5, castsShadow: false });

  // --- SOUTH FOUNTAIN PLAZA & TWIN SPHINX GUARDIANS ---
  addObj(f1, vault, SO("so_turquoise_octagonal_fountain.png"), 24.0, 22.3, { scale: 1.08 });
  addObj(f1, vault, SO("so_sandstone_sphinx_statue.png"), 19.6, 22.3, { scale: 0.95, rotationDeg: 90 });
  addObj(f1, vault, SO("so_sandstone_sphinx_statue.png"), 28.4, 22.3, { scale: 0.95, rotationDeg: -90 });
  addObj(f1, vault, SO("so_tripod_fire_brazier.png"), 21.4, 20.6, { scale: 0.85 });
  addObj(f1, vault, SO("so_tripod_fire_brazier.png"), 26.6, 20.6, { scale: 0.85 });

  // --- EAST SUNSPIRE CIRCULAR MINARET (center 40.5, 7.5) ---
  const wMinaret = addWall(f1, WALL_SANDSTONE, regularPoly(40.5, 7.5, 3.5, 3.5, 16), true, 0.38, { curved: true });
  addPortal(f1, ARCH_OASIS, "gate", 40.5, 11.0, 0, 1.6, wMinaret.id, false);
  addPortal(f1, WIN_SLIT, "window", 37.0, 7.5, 90, 1.1, wMinaret.id);
  addPortal(f1, WIN_SLIT, "window", 44.0, 7.5, 90, 1.1, wMinaret.id);
  addPortal(f1, WIN_SLIT, "window", 40.5, 4.0, 0, 1.1, wMinaret.id);
  addObj(f1, vault, SO("so_minaret_spiral_staircase.png"), 40.5, 7.5, { scale: 1.08 });
  addObj(f1, vault, SO("so_terracotta_amphorae_cluster.png"), 38.4, 9.2, { scale: 0.88 });
  addObj(f1, vault, SO("so_inlaid_writing_chest.png"), 42.4, 6.2, { scale: 0.88, rotationDeg: -35 });

  // --- SE CARAVAN CAMEL YARD & SECRET SUN-SEAL TRAPDOOR ---
  const wYard = addWall(
    f1,
    WALL_RUIN_LOW,
    [{ x: 34.0, y: 13.5 }, { x: 45.5, y: 13.5 }, { x: 45.5, y: 16.6 }],
    false,
    0.34,
    { blocksLight: false },
  );
  addWall(
    f1,
    WALL_RUIN_LOW,
    [{ x: 45.5, y: 20.6 }, { x: 45.5, y: 24.5 }, { x: 34.0, y: 24.5 }, { x: 34.0, y: 20.8 }],
    false,
    0.34,
    { blocksLight: false },
  );
  addPortal(f1, ARCH_OASIS, "gate", 39.8, 13.5, 0, 1.8, wYard.id, false);
  addObj(f1, vault, SO("so_desert_caravan_wagon_col.png"), 36.8, 16.5, { scale: 1.0, rotationDeg: -14, recolor: mkTint("#D97706") });
  addObj(f1, vault, SO("so_saddled_pack_camel.png"), 41.2, 16.2, { scale: 1.0, rotationDeg: -75 });
  addObj(f1, vault, SO("so_saddled_pack_camel.png"), 43.2, 17.8, { scale: 0.96, rotationDeg: -102 });
  addObj(f1, vault, SO("so_resting_dromedary_camel.png"), 36.5, 22.0, { scale: 1.0, rotationDeg: 28 });
  addObj(f1, vault, SO("so_resting_dromedary_camel.png"), 39.4, 22.6, { scale: 0.95, rotationDeg: -18 });
  addObj(f1, vault, SO("so_leather_waterskins_saddlebags.png"), 39.0, 19.6, { scale: 1.0 });
  addObj(f1, vault, SO("so_terracotta_amphorae_cluster.png"), 44.0, 14.8, { scale: 0.95 });
  addObj(f1, vault, SO("so_brass_sun_seal_trapdoor.png"), 42.5, 21.0, { scale: 1.05, zOrder: 5, castsShadow: false });
  addObj(f1, vault, SO("so_rooftop_shade_sail_col.png"), 42.5, 22.8, { scale: 0.85, zOrder: 20, opacity: 0.8, recolor: mkTint("#15803D") });

  // --- OASIS DATE PALMS, FAN PALMS, CACTI & SAND DRIFTS ---
  const palms1F: Array<[number, number, number, number]> = [
    [16.2, 10.0, 1.05, 18], [16.0, 18.0, 0.96, 122], [32.0, 10.2, 1.08, 64], [32.2, 17.8, 0.98, 215],
    [19.2, 9.0, 0.85, 88], [29.2, 9.0, 0.88, 172], [15.4, 24.4, 1.02, 42], [32.8, 24.2, 1.0, 290],
    [36.0, 4.0, 0.95, 15], [45.5, 4.2, 1.02, 145],
  ];
  for (const [px, py, sc, deg] of palms1F) {
    addObj(f1, vault, SO("so_oasis_date_palm_crown.png"), px, py, { scale: sc, rotationDeg: deg, zOrder: 24 });
  }
  const fanPalms: Array<[number, number, number]> = [
    [17.6, 18.8, 0.95], [30.4, 18.8, 0.92], [15.5, 14.0, 0.9], [32.8, 14.0, 0.92],
    [35.2, 10.6, 0.95], [45.0, 11.4, 0.9], [8.8, 24.6, 0.9],
  ];
  for (const [fx, fy, sc] of fanPalms) {
    addObj(f1, vault, SO("so_desert_fan_palm_clump.png"), fx, fy, { scale: sc, rotationDeg: Math.round((fx * 37) % 360), zOrder: 9 });
  }
  addObj(f1, vault, SO("so_sandstone_rock_cactus_cluster.png"), 2.4, 1.5, { scale: 0.95, rotationDeg: 18 });
  addObj(f1, vault, SO("so_sandstone_rock_cactus_cluster.png"), 46.2, 11.5, { scale: 1.05, rotationDeg: 140 });
  addObj(f1, vault, SO("so_sandstone_rock_cactus_cluster.png"), 2.8, 25.4, { scale: 1.0, rotationDeg: -45 });
  addObj(f1, vault, SO("so_sandstone_rock_cactus_cluster.png"), 45.6, 25.5, { scale: 0.92, rotationDeg: 62 });
  addObj(f1, vault, SO("so_windblown_sand_drift.png"), 1.0, 13.0, { scale: 1.15, rotationDeg: 14, zOrder: 3, castsShadow: false });
  addObj(f1, vault, SO("so_windblown_sand_drift.png"), 46.5, 2.0, { scale: 1.1, rotationDeg: -22, zOrder: 3, castsShadow: false });
  addObj(f1, vault, SO("so_windblown_sand_drift.png"), 38.0, 25.8, { scale: 1.2, rotationDeg: 8, zOrder: 3, castsShadow: false });

  // Live Smart Scatter Zones on 1F
  addSmartZone(
    f1,
    vault,
    {
      id: "so-zone-1f-bazaar",
      name: "1F Spice & Silk House Clutter",
      polygon: rectPoly(2.4, 3.4, 7.2, 10.6),
      assetIds: [
        SO("so_woven_wicker_laundry_baskets.png"),
        SO("so_date_fig_fruit_tray.png"),
        SO("so_pierced_moroccan_lantern.png"),
        SO("so_plush_floor_cushions_col.png"),
      ],
      seed: 3301,
      minSpacingCells: 1.8,
      colorPaletteId: "amber_parchment",
    },
    f1Sibs,
  );
  addSmartZone(
    f1,
    vault,
    {
      id: "so-zone-1f-caravanserai",
      name: "1F Caravanserai Guest Accents",
      polygon: rectPoly(15.9, 2.2, 21.1, 7.4),
      assetIds: [
        SO("so_inlaid_writing_chest.png"),
        SO("so_plush_floor_cushions_col.png"),
        SO("so_date_fig_fruit_tray.png"),
        SO("so_pierced_moroccan_lantern.png"),
      ],
      seed: 3302,
      minSpacingCells: 1.85,
      colorPaletteId: "verdigris_sage",
    },
    f1Sibs,
  );

  // 1F Warm Moroccan Lanterns & Turquoise Lagoon Lights
  addLight(f1, "Bazaar North Lanterns", 10.6, 6.4, 6.5, "#FDBA74", 0.72, true);
  addLight(f1, "Bazaar South Lanterns", 10.6, 15.6, 6.5, "#FBBF24", 0.72, true);
  addLight(f1, "Clay Tandoor Hearth", 11.5, 8.8, 4.8, "#FB923C", 0.82, true);
  addLight(f1, "Caravanserai Tea Court Glow", 24.5, 5.0, 7.5, "#FDE68A", 0.78, true);
  addLight(f1, "Turquoise Oasis Spring Shimmer", 24.0, 14.0, 7.2, "#67E8F9", 0.68, false);
  addLight(f1, "South Plaza Brazier West", 21.4, 20.6, 5.6, "#FB923C", 0.84, true);
  addLight(f1, "South Plaza Brazier East", 26.6, 20.6, 5.6, "#FB923C", 0.84, true);
  addLight(f1, "Minaret Spiral Stair Lamp", 40.5, 7.5, 5.5, "#FDBA74", 0.75, true);
  addLight(f1, "Caravan Brass Trapdoor Glint", 42.5, 21.0, 4.4, "#F59E0B", 0.65, false);

  // =========================================================================
  // 2F (+14 ft) — ROOFTOP CHASE TERRACES, MINARET OBSERVATORY & CARPET PAD
  // =========================================================================
  addPolyFloor(f2, TER_PLAZA, rectPoly(2.0, 3.0, 7.6, 11.0), { softness: 0.1 });
  addPolyFloor(f2, TER_PLAZA, rectPoly(2.0, 15.0, 7.6, 23.6), { softness: 0.1 });
  addPolyFloor(f2, TER_PLAZA, rectPoly(15.5, 1.8, 33.5, 7.8), { softness: 0.1 });
  addPolyFloor(f2, TER_PLAZA, regularPoly(40.5, 7.5, 3.55, 3.55, 16), { softness: 0.1 });

  addWall(f2, WALL_BALUSTRADE, rectPoly(2.0, 3.0, 7.6, 11.0), true, 0.28, { blocksLight: false });
  addWall(f2, WALL_BALUSTRADE, rectPoly(2.0, 15.0, 7.6, 23.6), true, 0.28, { blocksLight: false });
  addWall(f2, WALL_BALUSTRADE, rectPoly(15.5, 1.8, 33.5, 7.8), true, 0.28, { blocksLight: false });
  addWall(f2, WALL_BALUSTRADE, regularPoly(40.5, 7.5, 3.55, 3.55, 16), true, 0.28, { blocksLight: false, curved: true });

  // West Bazaar Roofs + Chase Bridges
  addObj(f2, vault, SO("so_whitewashed_sandstone_dome.png"), 4.8, 6.2, { scale: 1.05, zOrder: 14 });
  addObj(f2, vault, SO("so_rooftop_shade_sail_col.png"), 4.8, 9.6, { scale: 0.85, rotationDeg: 8, zOrder: 16, recolor: mkTint("#B91C1C") });
  addObj(f2, vault, SO("so_rooftop_carpet_chase_bridge.png"), 4.8, 13.0, { scale: 1.25, rotationDeg: 90, zOrder: 12 });
  addObj(f2, vault, SO("so_clothesline_colorful_silks.png"), 4.8, 16.5, { scale: 1.1, zOrder: 18, castsShadow: false });
  addObj(f2, vault, SO("so_rooftop_shade_sail_col.png"), 4.8, 20.4, { scale: 1.02, rotationDeg: -12, zOrder: 16, recolor: mkTint("#0D9488") });
  addObj(f2, vault, SO("so_plush_floor_cushions_col.png"), 4.2, 20.6, { scale: 0.92, zOrder: 10, recolor: mkTint("#D97706") });
  addObj(f2, vault, SO("so_terracotta_amphorae_cluster.png"), 6.2, 18.2, { scale: 0.88, zOrder: 10 });

  // West Roof -> North Caravanserai Rooftop Chase Bridge (two proportionate linked spans!)
  addObj(f2, vault, SO("so_rooftop_carpet_chase_bridge.png"), 9.6, 5.0, { scale: 1.2, zOrder: 12 });
  addObj(f2, vault, SO("so_rooftop_carpet_chase_bridge.png"), 13.5, 5.0, { scale: 1.2, zOrder: 12 });
  addObj(f2, vault, SO("so_clothesline_colorful_silks.png"), 11.5, 7.4, { scale: 1.25, rotationDeg: -6, zOrder: 18, castsShadow: false });

  // North Caravanserai Sky-Terrace: Turquoise Palace Dome + Magic-Carpet Landing Pad!
  addObj(f2, vault, SO("so_turquoise_glazed_dome.png"), 18.5, 4.8, { scale: 1.08, zOrder: 14 });
  addObj(f2, vault, SO("so_magic_carpet_landing_pad.png"), 24.5, 4.8, { scale: 1.12, zOrder: 6, castsShadow: false });
  addObj(f2, vault, SO("so_flying_magic_carpet_col.png"), 23.7, 4.3, { scale: 0.92, rotationDeg: -14, zOrder: 15, recolor: mkTint("#1D4ED8") });
  addObj(f2, vault, SO("so_flying_magic_carpet_col.png"), 26.2, 5.6, { scale: 0.86, rotationDeg: 22, zOrder: 15, recolor: mkTint("#B91C1C") });
  addObj(f2, vault, SO("so_rooftop_shade_sail_col.png"), 30.6, 4.6, { scale: 0.96, rotationDeg: 12, zOrder: 18, recolor: mkTint("#D97706") });
  addObj(f2, vault, SO("so_ornate_persian_rug_col.png"), 30.5, 5.2, { scale: 0.95, zOrder: 6, castsShadow: false, recolor: mkTint("#0D9488") });
  addObj(f2, vault, SO("so_brass_tea_table_set.png"), 30.6, 5.2, { scale: 0.9, zOrder: 11 });
  addObj(f2, vault, SO("so_plush_floor_cushions_col.png"), 29.2, 5.4, { scale: 0.85, zOrder: 10, recolor: mkTint("#7E22CE") });
  addObj(f2, vault, SO("so_pierced_moroccan_lantern.png"), 21.8, 3.0, { scale: 0.9, zOrder: 16, castsShadow: false });
  addObj(f2, vault, SO("so_pierced_moroccan_lantern.png"), 27.2, 3.0, { scale: 0.9, zOrder: 16, castsShadow: false });

  // Caravanserai East -> Minaret Observatory Rooftop Bridge
  addObj(f2, vault, SO("so_rooftop_carpet_chase_bridge.png"), 35.4, 6.2, { scale: 1.25, rotationDeg: 18, zOrder: 12 });

  // East Sunspire Minaret Star-Observatory Deck (40.5, 7.5)
  addObj(f2, vault, SO("so_minaret_spiral_staircase.png"), 40.5, 7.5, { scale: 1.0, zOrder: 8 });
  addObj(f2, vault, SO("so_giant_brass_astrolabe.png"), 40.5, 4.9, { scale: 0.96, zOrder: 12 });
  addObj(f2, vault, SO("so_star_chart_scroll_chest.png"), 42.5, 8.2, { scale: 0.92, rotationDeg: -28, zOrder: 11 });
  addObj(f2, vault, SO("so_plush_floor_cushions_col.png"), 38.4, 8.2, { scale: 0.85, zOrder: 10, recolor: mkTint("#1D4ED8") });
  addObj(f2, vault, SO("so_pierced_moroccan_lantern.png"), 40.5, 10.2, { scale: 0.9, zOrder: 16, castsShadow: false });

  addLight(f2, "Magic-Carpet Pad Cyan Beacon", 24.5, 4.8, 7.4, "#38BDF8", 0.86, false);
  addLight(f2, "Minaret Observatory Lantern", 40.5, 5.2, 6.6, "#FDE68A", 0.82, true);
  addLight(f2, "West Roof Lounge Lantern", 4.8, 20.4, 5.8, "#FDBA74", 0.72, true);

  // =========================================================================
  // B1 (-16 ft) — SUNKEN SANDSTONE DJINN VAULT & STARLIGHT CISTERN
  // =========================================================================
  addPolyFloor(b1, TER_PLAZA, rectPoly(3.5, 2.5, 45.0, 24.8), { softness: 0.25 });
  addPolyFloor(b1, TER_VAULT, rectPoly(15.2, 8.2, 31.8, 18.8), { softness: 0.08 });
  addPolyFloor(b1, TER_VAULT, rectPoly(4.5, 9.2, 13.8, 17.8), { softness: 0.08 });

  // Subterranean Starlight Cistern Water Basins (North & South of the Djinn Sanctum)
  b1.water.push({
    id: uid("wat"),
    kind: "water",
    presetId: "tropical_lagoon",
    shape: "polygon",
    curved: false,
    textureAssetId: TER_WATER,
    points: rectPoly(15.5, 3.2, 31.5, 7.6),
    deepColorHex: "#0C4A6E",
    shallowColorHex: "#22D3EE",
    rimColorHex: "#1E3A8A",
    opacity: 0.94,
    rippleIntensity: 0.45,
    causticsIntensity: 0.9,
    depthFeather: 0.45,
    shoreBankIntensity: 0.35,
  });
  b1.water.push({
    id: uid("wat"),
    kind: "water",
    presetId: "tropical_lagoon",
    shape: "polygon",
    curved: false,
    textureAssetId: TER_WATER,
    points: rectPoly(15.5, 19.4, 31.5, 23.8),
    deepColorHex: "#0C4A6E",
    shallowColorHex: "#22D3EE",
    rimColorHex: "#1E3A8A",
    opacity: 0.94,
    rippleIntensity: 0.45,
    causticsIntensity: 0.9,
    depthFeather: 0.45,
    shoreBankIntensity: 0.35,
  });

  // Outer carved canyon perimeter & inner gilded vault masonry
  addWall(b1, WALL_CANYON, rectPoly(3.5, 2.5, 45.0, 24.8), true, 0.54);

  const wSanctum = addWall(b1, WALL_VAULT_GOLD, rectPoly(15.2, 8.2, 31.8, 18.8), true, 0.4);
  addPortal(b1, DOOR_BRONZE, "door", 31.8, 13.5, 90, 2.0, wSanctum.id, true);
  addPortal(b1, ARCH_OASIS, "gate", 15.2, 13.5, 90, 2.0, wSanctum.id, false);
  addPortal(b1, ARCH_OASIS, "gate", 23.5, 8.2, 0, 1.8, wSanctum.id, false);
  addPortal(b1, ARCH_OASIS, "gate", 23.5, 18.8, 0, 1.8, wSanctum.id, false);

  const wTomb = addWall(b1, WALL_SANDSTONE, rectPoly(4.5, 9.2, 13.8, 17.8), true, 0.38);
  addPortal(b1, ARCH_OASIS, "gate", 13.8, 13.5, 90, 2.0, wTomb.id, false);

  const wMinB1 = addWall(b1, WALL_DRESSED, rectPoly(36.5, 3.5, 44.2, 11.2), true, 0.38);
  addPortal(b1, DOOR_SECRET, "door", 39.2, 11.2, 0, 1.6, wMinB1.id, true);

  const wSmugB1 = addWall(b1, WALL_SANDSTONE, rectPoly(37.5, 16.8, 44.5, 24.2), true, 0.38);
  addPortal(b1, DOOR_BRONZE, "door", 37.5, 19.6, 90, 1.6, wSmugB1.id, true);

  // Sun-Rune Pressure-Plate Trap Hall (x=31.8..39.2, y=11.5..15.5)
  addPath(b1, PATH_MOSAIC_TRIM, [{ x: 32.0, y: 13.5 }, { x: 40.5, y: 13.5 }], 2.0, { opacity: 0.92 });
  for (const px of [33.6, 35.4, 37.2, 39.0]) {
    addObj(b1, vault, SO("so_sun_rune_pressure_plate.png"), px, 13.5, { scale: 0.95, zOrder: 6, castsShadow: false });
  }
  for (const [px, py] of [[34.5, 11.8], [38.2, 11.8], [34.5, 15.2], [38.2, 15.2]]) {
    addObj(b1, vault, SO("so_sandstone_relief_pillar.png"), px, py, { scale: 0.88, zOrder: 12 });
  }
  addObj(b1, vault, SO("so_tripod_fire_brazier.png"), 33.0, 11.9, { scale: 0.85 });
  addObj(b1, vault, SO("so_tripod_fire_brazier.png"), 33.0, 15.1, { scale: 0.85 });

  // Central Octagonal Djinn Sanctum Hero Props
  addObj(b1, vault, SO("so_lapis_gold_star_dais.png"), 23.5, 13.5, { scale: 1.38, zOrder: 5, castsShadow: false });
  addObj(b1, vault, SO("so_djinn_oil_lamp_pedestal.png"), 23.5, 13.5, { scale: 1.18, zOrder: 14 });
  for (const [px, py] of [[18.2, 10.4], [28.8, 10.4], [18.2, 16.6], [28.8, 16.6]]) {
    addObj(b1, vault, SO("so_sandstone_relief_pillar.png"), px, py, { scale: 1.0, zOrder: 12 });
  }
  for (const [ux, uy] of [[20.5, 10.6], [26.5, 10.6], [20.5, 16.4], [26.5, 16.4]]) {
    addObj(b1, vault, SO("so_glowing_djinn_fire_urn.png"), ux, uy, { scale: 1.0, zOrder: 12 });
  }
  addObj(b1, vault, SO("so_gilded_treasure_chest_open.png"), 17.0, 13.5, { scale: 1.05, rotationDeg: 90 });
  addObj(b1, vault, SO("so_gilded_treasure_chest_open.png"), 30.0, 11.4, { scale: 1.0, rotationDeg: -32 });
  addObj(b1, vault, SO("so_gilded_treasure_chest_open.png"), 30.0, 15.6, { scale: 1.0, rotationDeg: 32 });
  addObj(b1, vault, SO("so_jeweled_golden_ewer_goblets.png"), 21.4, 15.6, { scale: 1.0, castsShadow: false });
  addObj(b1, vault, SO("so_jeweled_golden_ewer_goblets.png"), 25.8, 11.4, { scale: 1.0, castsShadow: false });
  addObj(b1, vault, SO("so_palace_runner_carpet_col.png"), 28.0, 13.5, { scale: 1.0, zOrder: 4, castsShadow: false, recolor: mkTint("#1D4ED8") });
  addObj(b1, vault, SO("so_palace_runner_carpet_col.png"), 19.0, 13.5, { scale: 1.0, zOrder: 4, castsShadow: false, recolor: mkTint("#1D4ED8") });
  addObj(b1, vault, SO("so_arched_sandstone_footbridge.png"), 23.5, 5.4, { scale: 1.08, rotationDeg: 90, zOrder: 14 });
  addObj(b1, vault, SO("so_arched_sandstone_footbridge.png"), 23.5, 21.6, { scale: 1.08, rotationDeg: 90, zOrder: 14 });
  addObj(f1, vault, SO("so_pierced_moroccan_lantern.png"), 24.5, 7.6, { scale: 0.9, zOrder: 16, castsShadow: false });
  addObj(b1, vault, SO("so_floating_oasis_rose_petals.png"), 18.8, 5.4, { scale: 0.95, zOrder: 6, castsShadow: false });
  addObj(b1, vault, SO("so_floating_oasis_rose_petals.png"), 28.2, 21.6, { scale: 0.95, zOrder: 6, castsShadow: false });

  // West Royal Genie-Binder's Tomb Props
  addObj(b1, vault, SO("so_gilded_sarcophagus.png"), 8.6, 13.5, { scale: 1.18, rotationDeg: 90 });
  addObj(b1, vault, SO("so_sandstone_sphinx_statue.png"), 12.2, 11.2, { scale: 0.95, rotationDeg: 90 });
  addObj(b1, vault, SO("so_sandstone_sphinx_statue.png"), 12.2, 15.8, { scale: 0.95, rotationDeg: 90 });
  addObj(b1, vault, SO("so_gilded_treasure_chest_open.png"), 6.4, 10.8, { scale: 0.95, rotationDeg: 25 });
  addObj(b1, vault, SO("so_gilded_treasure_chest_open.png"), 6.4, 16.2, { scale: 0.95, rotationDeg: -25 });
  addObj(b1, vault, SO("so_glowing_djinn_fire_urn.png"), 6.2, 13.5, { scale: 0.95 });
  addObj(b1, vault, SO("so_jeweled_golden_ewer_goblets.png"), 10.2, 11.0, { scale: 0.95, castsShadow: false });

  // NE Minaret Descent & SE Smuggler Trapdoor Chamber
  addObj(b1, vault, SO("so_minaret_spiral_staircase.png"), 40.5, 7.5, { scale: 1.08 });
  addObj(b1, vault, SO("so_tripod_fire_brazier.png"), 38.0, 5.2, { scale: 0.88 });
  addObj(b1, vault, SO("so_terracotta_amphorae_cluster.png"), 42.8, 5.4, { scale: 0.95 });
  addObj(b1, vault, SO("so_brass_sun_seal_trapdoor.png"), 42.5, 21.0, { scale: 1.05, zOrder: 5, castsShadow: false });
  addObj(b1, vault, SO("so_leather_waterskins_saddlebags.png"), 39.4, 22.0, { scale: 0.95 });
  addObj(b1, vault, SO("so_inlaid_writing_chest.png"), 40.0, 18.4, { scale: 0.95 });
  addObj(b1, vault, SO("so_rolled_carpet_stack.png"), 42.6, 18.2, { scale: 0.92, rotationDeg: 90 });

  // Live Smart Scatter Zone in B1 Tomb Treasury
  addSmartZone(
    b1,
    vault,
    {
      id: "so-zone-b1-treasury",
      name: "B1 Royal Tomb Relic Clutter",
      polygon: rectPoly(5.0, 9.6, 13.3, 17.3),
      assetIds: [
        SO("so_jeweled_golden_ewer_goblets.png"),
        SO("so_terracotta_amphorae_cluster.png"),
        SO("so_pierced_moroccan_lantern.png"),
      ],
      seed: 3309,
      layoutMode: "organic",
      minSpacingCells: 2.1,
      colorPaletteId: "sovereign_navy",
    },
    b1Sibs,
  );

  // Dramatic B1 Sunken Djinn Vault Lighting (Cyan Djinn-Fire + Warm Braziers!)
  addLight(b1, "Djinn Oil-Lamp Pedestal Core", 23.5, 13.5, 8.8, "#22D3EE", 0.96, false);
  addLight(b1, "Sanctum Djinn-Fire Urn NW", 20.5, 10.6, 5.2, "#38BDF8", 0.82, true);
  addLight(b1, "Sanctum Djinn-Fire Urn NE", 26.5, 10.6, 5.2, "#38BDF8", 0.82, true);
  addLight(b1, "Sanctum Djinn-Fire Urn SW", 20.5, 16.4, 5.2, "#38BDF8", 0.82, true);
  addLight(b1, "Sanctum Djinn-Fire Urn SE", 26.5, 16.4, 5.2, "#38BDF8", 0.82, true);
  addLight(b1, "Royal Sarcophagus Halo", 8.6, 13.5, 6.4, "#FBBF24", 0.85, true);
  addLight(b1, "Tomb Djinn-Fire Urn", 6.2, 13.5, 4.8, "#22D3EE", 0.82, false);
  addLight(b1, "Gauntlet Brazier North", 33.0, 11.9, 5.2, "#FB923C", 0.86, true);
  addLight(b1, "Gauntlet Brazier South", 33.0, 15.1, 5.2, "#FB923C", 0.86, true);
  addLight(b1, "Minaret Descent Brazier", 38.0, 5.2, 5.4, "#FB923C", 0.8, true);
  addLight(b1, "Smuggler Trapdoor Torch", 42.5, 21.0, 4.6, "#F59E0B", 0.72, true);

  // =========================================================================
  // 12 DM ENCOUNTER PINS (5 on 1F · 3 on 2F · 4 on B1)
  // =========================================================================
  addDmNote(
    f1, "Grand Silk Spice Bazaar", 13.4, 13.0, "npc", "#1",
    "DC 13 Persuasion haggles down rare elixirs, flying-carpet charters, or whispered rumors of the Sunken Djinn Vault beneath the oasis lagoon.",
    "Saffron, cardamom, and rosewater perfume the air beneath billowing crimson and turquoise silk canopies.",
  );
  addDmNote(
    f1, "Emerald Oasis Pavilion", 24.0, 14.0, "lore", "#2",
    "Drinking the crystal oasis spring grants advantage on CON saves vs. desert exhaustion; beneath the lagoon floor glints a submerged lapis star-seal.",
    "Arched sandstone footbridges lead to a jewel-tiled island pavilion surrounded by drifting rose petals and sparkling turquoise shallows.",
  );
  addDmNote(
    f1, "Caravanserai Tea Court", 24.5, 5.0, "npc", "#3",
    "Merchant-Prince Rashid hosts guests over mint tea and shisha while his guards monitor both the rooftop carpet pad and the Minaret steps.",
    "Plush saffron divans and Persian rugs frame an open sandstone colonnade looking directly over the shimmering oasis.",
  );
  addDmNote(
    f1, "Sunspire Circular Minaret", 40.5, 7.5, "secret", "#4",
    "Spiral sandstone stair ascends +14 ft to the Brass Astrolabe Observatory (2F) and descends -16 ft to a hidden stone pivot door guarding B1.",
    "Cool desert drafts swirl up the carved spiral sandstone tower, carrying faint scents of ozone and incense.",
  );
  addDmNote(
    f1, "Brass Sun-Seal Vault Trapdoor", 42.5, 21.0, "secret", "#5",
    "Hidden behind the green caravan shade sail (DC 15 Investigation / DC 16 Thieves' Tools) — drops straight down into the B1 Smuggler Chamber.",
    "Half-buried beneath wind-blown sand and camel packs lies a heavy sun-engraved brass floor hatch.",
  );

  addDmNote(
    f2, "Gilded Magic-Carpet Landing Pad", 24.5, 4.8, "loot", "#6",
    "Two tethered enchanted flying carpets rest atop the glowing cyan landing mosaic; speaking the DC 14 Arcana command word lifts a carpet 60 ft/round!",
    "Twin fringed silk carpets hover three inches above an inlaid lapis-and-gold octagonal rooftop landing pad.",
  );
  addDmNote(
    f2, "Rooftop Chase Bridges", 11.5, 5.0, "encounter", "#7",
    "High-altitude skirmish bridges (+14 ft) connecting West Bazaar roofs to the Caravanserai & Minaret; slashing shade-sail ropes drops foes onto soft bazaar tents below.",
    "Carpet-draped plank bridges sway above fluttering silk clotheslines and the crowded bazaar street far below.",
  );
  addDmNote(
    f2, "Sunspire Brass Astrolabe", 40.5, 5.2, "lore", "#8",
    "Aligning the three brass rings to the Solstice Star silently unlocks the rotating stone pivot door at the base of the Minaret in B1!",
    "Concentric hammered-brass celestial rings gleam around a glowing cyan crystal core atop the circular observatory parapet.",
  );

  addDmNote(
    b1, "Lamp of the Bound Marid", 23.5, 13.5, "encounter", "#9",
    "Rubbing the gleaming brass oil-lamp summons Noble Djinn Zephyrus (grants 3 perilous wishes — or triggers a mythic elemental boss battle if looted by force!).",
    "Electric cyan vapor curls off a gleaming golden oil-lamp resting dead center on an octagonal lapis-and-gold star dais.",
  );
  addDmNote(
    b1, "Sun-Rune Pressure-Plate Gauntlet", 36.3, 13.5, "trap", "#10",
    "Four glowing sandstone pressure plates fire scything radiant beams (DC 15 DEX, 3d8 radiant) unless crossed in solstice sequence or flanked via the cistern bridges.",
    "Warm amber runes pulse inside four flush sandstone flagstones between towering lapis-inlaid pillars.",
  );
  addDmNote(
    b1, "Gilded Royal Sarcophagus", 8.6, 13.5, "hazard", "#11",
    "The twin Sandstone Sphinx Guardians animate as Stone Golems if the gilded sarcophagus is forced open without speaking the Astrologer's riddle from 2F.",
    "Two regal lapis-crowned sandstone sphinxes flank a gleaming gilded sarcophagus overflowing with royal offerings.",
  );
  addDmNote(
    b1, "Minaret Secret Stone Pivot", 39.2, 11.2, "secret", "#12",
    "Concealed rotating masonry slab at the foot of the Minaret spiral descent (DC 16 Perception from B1, or auto-opens when the 2F Astrolabe aligns).",
    "Fine desert sand trickles from a hairline vertical seam in the dressed sandstone wall at the bottom of the stairwell.",
  );

  // Levels (B1, 1F [default active & visible], 2F)
  const levels: MapLevel[] = [
    { id: "lv-b1", name: "B1 · Sunken Djinn Vault & Starlight Cistern", shortCode: "B1", kind: "underground", elevationFt: -16, visible: false },
    { id: "lv-1f", name: "1F · Sunlit Oasis Lagoon & Silk Bazaar", shortCode: "1F", kind: "ground", elevationFt: 0, visible: true },
    { id: "lv-2f", name: "2F · Rooftop Terraces & Magic-Carpet Pad", shortCode: "2F", kind: "upper", elevationFt: 14, visible: false },
  ];

  const buildFloorLayers = (lvId: string, code: string, d: FloorData): MapLayer[] => {
    const startVisible = lvId === "lv-1f";
    const out: MapLayer[] = [];
    if (d.terrain.length > 0) {
      out.push({ id: `ly-${lvId}-terrain`, name: `${code} Sandstone Plaza & Mosaic`, kind: "terrain", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", terrainStrokes: d.terrain });
    }
    if (d.water.length > 0) {
      out.push({ id: `ly-${lvId}-water`, name: `${code} Oasis Lagoon & Cistern`, kind: "water", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", waterRegions: d.water });
    }
    if (d.paths.length > 0) {
      out.push({ id: `ly-${lvId}-paths`, name: `${code} Bazaar Flagstone Lanes`, kind: "paths", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", paths: d.paths });
    }
    if (d.walls.length > 0 || d.portals.length > 0) {
      out.push({ id: `ly-${lvId}-walls`, name: `${code} Rose-Sandstone Architecture`, kind: "walls", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", walls: d.walls, portals: d.portals });
    }
    if (d.objects.length > 0) {
      out.push({ id: `ly-${lvId}-objects`, name: `${code} Bazaar, Palms & Vault Relics`, kind: "objects", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", objects: d.objects });
    }
    if (d.scatterZones.length > 0) {
      out.push({ id: `ly-${lvId}-scatter`, name: `${code} Smart Scatter Zones`, kind: "scatter_zone", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", scatterZones: d.scatterZones });
    }
    if (d.lights.length > 0) {
      out.push({ id: `ly-${lvId}-lights`, name: `${code} Lanterns & Djinn Glow`, kind: "lights", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "add", lights: d.lights });
    }
    if (d.dmNotes.length > 0) {
      out.push({ id: `ly-${lvId}-dm`, name: `${code} DM Encounter Pins`, kind: "dm_notes", levelId: lvId, visible: startVisible, locked: false, dmOnly: true, opacity: 1, blendMode: "normal", dmNotes: d.dmNotes });
    }
    return out;
  };

  return {
    schemaVersion: "1.0.0",
    id: "map-sunspire-oasis-3f",
    mode: "battlemap",
    meta: {
      title: "Sunspire Oasis Bazaar & Sunken Djinn Vault (3F)",
      author: "Dice Chaos Compass — Studio Harmony Showcase",
      createdAt: "2026-11-27T09:45:00.000Z",
      updatedAt: "2026-11-27T09:45:00.000Z",
      tags: ["oasis", "desert", "bazaar", "arabian", "djinn", "vault", "minaret", "rooftop", "showcase"],
    },
    canvas: {
      widthCells: 48,
      heightCells: 27,
      ppi: 256,
      baseTerrainAssetId: TER_DUNES,
      baseTerrainTransparent: false,
      targetProfile: {
        kind: "tv",
        label: '55" 4K Tabletop TV (1.0" grid)',
        cellScaleValue: 5,
        cellScaleUnit: "ft",
        tvDiagonalInches: 55,
        tvResWidth: 3840,
        tvResHeight: 2160,
      },
      grid: {
        type: "square",
        visible: true,
        colorHex: "#FDE68A",
        opacity: 0.14,
      },
    },
    lighting: {
      enabled: true,
      activePresetId: "oasis_high_sun",
      ambientColorHex: "#FFF4DC",
      ambientIntensity: 0.84,
      shadowSoftness: 0.55,
      presets: [
        { id: "oasis_high_sun", name: "High Desert Sun", ambientColorHex: "#FFF4DC", ambientIntensity: 0.84 },
        { id: "oasis_saffron_sunset", name: "Saffron Desert Sunset", ambientColorHex: "#F59E6C", ambientIntensity: 0.62 },
        { id: "oasis_starlight_bazaar", name: "Arabian Starlight Bazaar", ambientColorHex: "#1E2D59", ambientIntensity: 0.34 },
        { id: "oasis_djinn_vault", name: "Torchlit Djinn Vault", ambientColorHex: "#0E1A33", ambientIntensity: 0.24 },
      ],
    },
    levels,
    activeLevelId: "lv-1f",
    activeLayerId: "ly-lv-1f-objects",
    layers: [
      ...buildFloorLayers("lv-b1", "B1", b1),
      ...buildFloorLayers("lv-1f", "1F", f1),
      ...buildFloorLayers("lv-2f", "2F", f2),
    ],
  };
}

function main() {
  const doc = buildSunspireOasisDocument();
  const outPath = path.resolve("src/data/sunspireOasisDoc.json");
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2), "utf8");
  const totalObj = doc.layers.reduce((s, l) => s + (l.objects?.length ?? 0), 0);
  const totalZones = doc.layers.reduce((s, l) => s + (l.scatterZones?.length ?? 0), 0);
  const totalLights = doc.layers.reduce((s, l) => s + (l.lights?.length ?? 0), 0);
  const totalNotes = doc.layers.reduce((s, l) => s + (l.dmNotes?.length ?? 0), 0);
  console.log(`Built Sunspire Oasis Bazaar & Sunken Djinn Vault -> ${outPath}`);
  console.log(`  Objects: ${totalObj} | Scatter Zones: ${totalZones} | Lights: ${totalLights} | DM Notes: ${totalNotes}`);
}

main();
