/**
 * Dice Chaos Compass — Showcase Builder #2:
 *   "Heartwood Glade of the Elder Dryad (48×27 · 3F)"
 *
 * Luminous Enchanted Fey Forest & Ancient Living-Tree Sanctuary:
 *   - 1F (Forest Floor): Colossal Hollowed Heartwood Great-Tree Sanctuary w/ Heart-Sap Pool
 *     & Living-Root Spiral Staircase, Turquoise Moonpool Cascade w/ Silver Lotuses & Fallen Log
 *     Bridge, Druidic Standing-Stone Fairy Ring & Elven Altar, Bioluminescent Mushroom Grove,
 *     and Whispering Birch & Bramble Glade w/ White Fey Stag & Sleeping Fox!
 *   - 2F (Canopy Treehouses): Central Heartwood Crown + 4 suspended satellite Living-Branch
 *     Treehouse Decks (Dryad Blossom Bower, Owl Roost & Hammock, Moonpool Lookout, Singing Gazebo)
 *     linked by Curved Oak Bough Walkways & Swaying Vine-and-Plank Rope Bridges!
 *   - ROOF (Canopy Crown): Layered Emerald Fey Oaks, Flowering Cherry-Blossom Crowns, Silver
 *     Birches, Weeping Willows & Woven Petal Pavilion Canopy framing sunlit glade shafts!
 *
 * Writes: `src/data/dryadForestDoc.json`
 * Usage:  npx tsx scripts/build_dryad_forest_map.ts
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
const uid = (prefix: string) => `df-${prefix}-${++seq}`;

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

function mkTint(tintHex: string, strength = 0.88, mode: RgbRecolor["mode"] = "dd_red"): RgbRecolor {
  return {
    ...DEFAULT_RECOLOR,
    enabled: true,
    mode,
    tintHex,
    channelR: tintHex,
    strength,
    brightness: 1.0,
    saturation: 1.05,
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
  return {
    terrain: [],
    water: [],
    paths: [],
    walls: [],
    portals: [],
    objects: [],
    scatterZones: [],
    lights: [],
    dmNotes: [],
  };
}

function addPolyFloor(f: FloorData, assetId: string, points: Point2D[], opts: Partial<TerrainStroke> = {}) {
  f.terrain.push({
    id: uid("ter"),
    assetId,
    points,
    radiusCells: 1.0,
    opacity: opts.opacity ?? 1,
    softness: opts.softness ?? 0.25,
    shape: "polygon",
    curved: opts.curved ?? true,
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
    curved: opts.curved ?? true,
    taperEnds: opts.taperEnds ?? false,
    fadeEnds: opts.fadeEnds ?? true,
    opacity: opts.opacity ?? 0.88,
    blocksScatter: opts.blocksScatter ?? true,
    ...opts,
  });
}

function addWall(
  f: FloorData,
  assetId: string,
  points: Point2D[],
  closed = false,
  thicknessCells = 0.42,
  opts: Partial<WallSegment> = {},
): WallSegment {
  const wall: WallSegment = {
    id: uid("wll"),
    assetId,
    points,
    thicknessCells,
    closed,
    curved: opts.curved ?? true,
    blocksLight: opts.blocksLight ?? true,
    blocksSight: opts.blocksSight ?? true,
    ...opts,
  };
  f.walls.push(wall);
  return wall;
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
    throw new Error(`Missing vault asset in Dryad Forest builder: ${assetId}`);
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
    maxScale: cfg.maxScale ?? 1.15,
    avoidWalls: true,
    avoidPaths: true,
    avoidWater: true,
    avoidObjects: true,
    layoutMode: cfg.layoutMode ?? "organic",
    roomArchetypeId: null,
    roomPersonality: "auto",
    colorPaletteId: "verdigris_sage",
    orderliness: 0.45,
    clutterDensity: 0.5,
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
  siblings.push({ id: zone.id, roomArchetypeId: null, roomPersonality: "auto", colorPaletteId: "verdigris_sage" });
  if (cfg.autoLights) {
    f.lights.push(...generateRoomLightsForZone(zone));
  }
}

export function buildDryadForestDocument(): DcMapDocument {
  const vault = loadAllVaultAssets();
  const f1 = makeFloor();
  const f2 = makeFloor();
  const fRoof = makeFloor();
  const f1Sibs: SiblingZoneSummary[] = [];
  const f2Sibs: SiblingZoneSummary[] = [];

  // =========================================================================
  // 1F — ENCHANTED FOREST FLOOR, MOONPOOL CASCADE & HEARTWOOD SANCTUARY
  // =========================================================================

  // 1. Forest Floor Sub-Biomes
  // NE Bioluminescent Mushroom Grove
  addPolyFloor(
    f1,
    "modular-suite/terrain/fey_bioluminescent_forest_floor.png",
    regularPoly(39.8, 7.2, 8.2, 5.8, 12),
    { softness: 0.45, opacity: 0.94 },
  );
  // NW Whispering Birch Leafy Loam
  addPolyFloor(
    f1,
    "modular-suite/terrain/terrain_packed_forest_dirt.png",
    regularPoly(9.8, 6.4, 7.6, 4.6, 10),
    { softness: 0.45, opacity: 0.52 },
  );
  // SE Standing-Stone Fairy Clearing
  addPolyFloor(
    f1,
    "modular-suite/terrain/terrain_lush_mossy_turf.png",
    regularPoly(39.6, 19.6, 7.2, 5.6, 12),
    { softness: 0.42, opacity: 0.85 },
  );

  // 2. Luminous Moonpool Lagoon & Sylvan Brook (SW Quadrant)
  f1.water.push({
    id: uid("wat"),
    kind: "water",
    presetId: "alpine_lake",
    shape: "polygon",
    points: [
      { x: 3.4, y: 21.8 },
      { x: 5.5, y: 15.8 },
      { x: 9.8, y: 13.4 },
      { x: 14.5, y: 14.6 },
      { x: 16.4, y: 18.2 },
      { x: 15.6, y: 22.8 },
      { x: 12.2, y: 25.4 },
      { x: 6.4, y: 25.6 },
    ],
    curved: true,
    shallowColorHex: "#38D9D9",
    deepColorHex: "#104E64",
    rimColorHex: "#D8FBFF",
    depthFeather: 0.6,
    shoreBankIntensity: 0.45,
    opacity: 0.92,
    rippleIntensity: 0.72,
    causticsIntensity: 0.85,
    textureAssetId: "modular-suite/terrain/water_alpine_crystal.png",
  });

  // Winding Woodland Moss Trails connecting West Entrance, Sanctuary, Grove & Fairy Ring
  addPath(
    f1,
    "modular-suite/paths/path_garden_gravel.png",
    [
      { x: 0.4, y: 7.4 },
      { x: 8.5, y: 8.8 },
      { x: 16.8, y: 12.6 },
      { x: 19.5, y: 13.5 },
    ],
    1.8,
    { opacity: 0.56, blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_garden_gravel.png",
    [
      { x: 30.5, y: 13.5 },
      { x: 35.0, y: 15.4 },
      { x: 38.2, y: 18.4 },
    ],
    1.65,
    { opacity: 0.54, blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_garden_gravel.png",
    [
      { x: 25.0, y: 8.2 },
      { x: 29.8, y: 6.4 },
      { x: 36.8, y: 7.2 },
    ],
    1.55,
    { opacity: 0.52, blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_garden_gravel.png",
    [
      { x: 25.0, y: 19.0 },
      { x: 21.8, y: 22.8 },
      { x: 23.2, y: 26.8 },
    ],
    1.7,
    { opacity: 0.55, blocksScatter: true },
  );

  // 3. Colossal Hollowed Heartwood Great-Tree Sanctuary (Center x=25.0, y=13.5, r=5.2)
  addPolyFloor(
    f1,
    "modular-suite/terrain/fey_living_heartwood_bark_floor.png",
    regularPoly(25.0, 13.5, 5.25, 5.05, 16),
    { softness: 0.05 },
  );
  // 4 Curved Living-Bark Wall Arcs leaving clean 2.4-sq living-root arch openings at N, E, S, W!
  const arcRanges: Array<[number, number]> = [
    [0.24, Math.PI * 0.5 - 0.24],
    [Math.PI * 0.5 + 0.24, Math.PI - 0.24],
    [Math.PI + 0.24, Math.PI * 1.5 - 0.24],
    [Math.PI * 1.5 + 0.24, Math.PI * 2 - 0.24],
  ];
  for (const [a0, a1] of arcRanges) {
    const pts: Point2D[] = [];
    for (let i = 0; i <= 4; i++) {
      const a = a0 + (i / 4) * (a1 - a0);
      pts.push({
        x: Math.round((25.0 + Math.cos(a) * 5.25) * 1000) / 1000,
        y: Math.round((13.5 + Math.sin(a) * 5.05) * 1000) / 1000,
      });
    }
    addWall(f1, "modular-suite/walls/cave_mossy_grotto.png", pts, false, 0.52);
  }
  // 4 Gnarled Living-Root Archways framing the N, S, E, W entrances
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_heartwood_root_arch.png", 25.0, 8.45, { zOrder: 16 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_heartwood_root_arch.png", 25.0, 18.55, { rotationDeg: 180, zOrder: 16 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_heartwood_root_arch.png", 19.75, 13.5, { rotationDeg: -90, zOrder: 16 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_heartwood_root_arch.png", 30.25, 13.5, { rotationDeg: 90, zOrder: 16 });

  // 4 Structural Hollow Mossy Heartwood Pillars anchoring the Great-Tree trunk
  for (const [px, py] of [[21.4, 10.1], [28.6, 10.1], [21.4, 16.9], [28.6, 16.9]]) {
    addObj(f1, vault, "modular-suite/props/dryad_forest/df_hollow_mossy_trunk_pillar.png", px, py, { zOrder: 17 });
  }
  // Sanctuary Centerpiece: Silver-Stone Moon-Dial Mosaic + Glowing Golden Heart-Sap Pool + Root Spiral Staircase
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_silver_moon_dial_mosaic.png", 25.0, 13.5, { scale: 1.38, zOrder: 6, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_glowing_heartsap_pool.png", 25.0, 13.5, { zOrder: 10, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_living_root_spiral_stair.png", 27.6, 11.4, { scale: 0.92, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_living_wood_herbalist_desk.png", 22.3, 11.6, { rotationDeg: 135, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_root_cushioned_chair_col.png", 23.1, 12.2, {
    rotationDeg: -45,
    zOrder: 14,
    recolor: mkTint("#0D9488", 0.88),
  });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_mossy_dryad_statue.png", 22.5, 15.6, { rotationDeg: 40, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_antler_sylvan_harp_stool.png", 27.4, 15.7, { rotationDeg: -35, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_dewdrop_crystal_pedestal.png", 25.0, 10.4, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_dewdrop_crystal_pedestal.png", 25.0, 16.6, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_mossy_bracket_fungi_steps.png", 20.6, 15.2, { rotationDeg: 70, zOrder: 13 });

  // 4. SW Moonpool Waterfall Cascade, Silver Lotuses & Fallen Log Bridge
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_mossy_waterfall_ledge.png", 5.8, 23.2, { scale: 1.25, rotationDeg: -38, zOrder: 15 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_fallen_mossy_log_bridge.png", 15.0, 17.6, { rotationDeg: -22, zOrder: 15 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_moonpool_silver_lotus_pads.png", 9.6, 16.4, { zOrder: 9, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_moonpool_silver_lotus_pads.png", 12.4, 21.8, { rotationDeg: 115, scale: 0.92, zOrder: 9, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_moonpool_silver_lotus_pads.png", 7.8, 20.4, { rotationDeg: -60, scale: 0.85, zOrder: 9, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_floating_wisp_blossoms.png", 10.4, 19.0, { zOrder: 12, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_velvet_moss_forest_boulder.png", 3.2, 18.2, { scale: 1.15, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_velvet_moss_forest_boulder.png", 16.8, 24.4, { scale: 1.0, rotationDeg: 70, zOrder: 14 });

  // 5. SE Ancient Druidic Standing-Stone Fairy Ring & Elven Altar
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_glowing_spore_magic_ring.png", 39.6, 19.8, { scale: 1.45, zOrder: 7, castsShadow: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const mx = 39.6 + Math.cos(a) * 4.55;
    const my = 19.8 + Math.sin(a) * 4.05;
    addObj(f1, vault, "modular-suite/props/dryad_forest/df_rune_standing_menhir.png", mx, my, {
      rotationDeg: Math.round((a * 180) / Math.PI),
      zOrder: 15,
    });
  }
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_fairy_ring_red_toadstools.png", 38.2, 18.4, { rotationDeg: -35, zOrder: 11, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_fairy_ring_red_toadstools.png", 41.0, 21.0, { rotationDeg: 145, zOrder: 11, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_elven_mossy_altar_offerings.png", 39.6, 15.2, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_white_fey_forest_stag.png", 35.8, 22.4, { rotationDeg: 35, zOrder: 15 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_luminous_fey_butterflies.png", 39.6, 19.8, { zOrder: 16, castsShadow: false });

  // 6. NE Bioluminescent Mushroom Grove
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_giant_cyan_toadstool.png", 36.8, 5.2, { scale: 1.18, zOrder: 16 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_giant_cyan_toadstool.png", 43.2, 8.8, { scale: 1.05, rotationDeg: 55, zOrder: 16 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_giant_cyan_toadstool.png", 40.4, 3.4, { scale: 0.85, rotationDeg: 140, zOrder: 15 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_violet_biolum_mushrooms.png", 35.4, 8.4, { zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_violet_biolum_mushrooms.png", 40.2, 9.6, { rotationDeg: 85, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_violet_biolum_mushrooms.png", 44.8, 4.6, { rotationDeg: -45, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_gnarled_root_mist_cleft.png", 41.2, 6.4, { zOrder: 9, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_amber_resin_cocoon_pod.png", 34.4, 3.6, { rotationDeg: 25, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_amber_resin_cocoon_pod.png", 45.2, 11.4, { rotationDeg: -40, zOrder: 14 });

  // 7. NW Whispering Birch, Overgrown Elven Ruins & Bramble Thicket
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_vine_wrapped_elven_column.png", 7.4, 4.8, { rotationDeg: 22, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_vine_wrapped_elven_column.png", 13.8, 3.8, { rotationDeg: -48, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_stump_herbal_mortar_basin.png", 10.6, 5.4, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_birch_scroll_seed_basket.png", 11.8, 5.2, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_sleeping_woodland_fox.png", 6.2, 9.4, { rotationDeg: -20, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_thorny_bramble_patch.png", 3.6, 3.6, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_thorny_bramble_patch.png", 16.4, 6.2, { rotationDeg: 85, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_thorn_briar_snare_ring.png", 14.2, 9.8, { zOrder: 11, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_strangler_vine_coils.png", 29.8, 22.8, { zOrder: 11, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_fallen_cherry_petal_drift.png", 11.2, 8.2, { zOrder: 8, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/dryad_forest/df_fallen_cherry_petal_drift.png", 24.4, 21.8, { rotationDeg: 75, zOrder: 8, castsShadow: false });

  // Perimeter Canopy Trees framing map edges on 1F (leaving central glade & paths wide open!)
  const borderTrees: Array<[string, number, number, number]> = [
    ["modular-suite/props/dryad_forest/df_fey_emerald_oak_canopy.png", 2.2, 11.8, 0.92],
    ["modular-suite/props/dryad_forest/df_dryad_cherry_blossom_canopy.png", 19.2, 3.2, 0.88],
    ["modular-suite/props/dryad_forest/df_whispering_silver_birch.png", 5.8, 2.2, 0.85],
    ["modular-suite/props/dryad_forest/df_weeping_fey_willow_canopy.png", 2.6, 25.0, 0.92],
    ["modular-suite/props/dryad_forest/df_fey_emerald_oak_canopy.png", 46.2, 15.2, 0.92],
    ["modular-suite/props/dryad_forest/df_dryad_cherry_blossom_canopy.png", 45.8, 24.6, 0.88],
    ["modular-suite/props/dryad_forest/df_whispering_silver_birch.png", 31.2, 2.2, 0.85],
    ["modular-suite/props/dryad_forest/df_weeping_fey_willow_canopy.png", 28.4, 25.4, 0.86],
  ];
  for (const [aid, tx, ty, ts] of borderTrees) {
    addObj(f1, vault, aid, tx, ty, { scale: ts, rotationDeg: Math.round((tx * 31 + ty * 17) % 360), zOrder: 24 });
  }

  // 1F Live Smart Scatter Zones (Organic Fey Undergrowth & Fern Glades)
  addSmartZone(
    f1,
    vault,
    {
      id: "df-zone-1f-west-glade",
      name: "1F Whispering Birch Glade",
      polygon: regularPoly(10.5, 6.8, 6.2, 4.0, 8),
      assetIds: [
        "modular-suite/props/dryad_forest/df_glowberry_fern_bush.png",
        "modular-suite/props/dryad_forest/df_fallen_cherry_petal_drift.png",
        "modular-suite/props/dryad_forest/df_violet_biolum_mushrooms.png",
        "modular-suite/props/dryad_forest/df_floating_wisp_blossoms.png",
      ],
      seed: 5101,
      minSpacingCells: 2.1,
    },
    f1Sibs,
  );
  addSmartZone(
    f1,
    vault,
    {
      id: "df-zone-1f-mushroom-grove",
      name: "1F Bioluminescent Mushroom Grove",
      polygon: regularPoly(39.4, 7.2, 6.4, 4.4, 8),
      assetIds: [
        "modular-suite/props/dryad_forest/df_violet_biolum_mushrooms.png",
        "modular-suite/props/dryad_forest/df_glowberry_fern_bush.png",
        "modular-suite/props/dryad_forest/df_floating_wisp_blossoms.png",
        "modular-suite/props/dryad_forest/df_luminous_fey_butterflies.png",
      ],
      seed: 5102,
      minSpacingCells: 2.0,
    },
    f1Sibs,
  );

  // 1F Enchanted Bioluminescent & Heart-Sap Lights
  addLight(f1, "Heart-Sap Sanctuary Core", 25.0, 13.5, 8.8, "#67E8F9", 0.95, true);
  addLight(f1, "Heartwood Golden Amber Glow", 25.0, 13.5, 5.2, "#FBBF24", 0.72, false);
  addLight(f1, "Moonpool Silver Lotus Glow", 10.2, 18.8, 7.6, "#38BDF8", 0.85, true);
  addLight(f1, "Fairy-Ring Teleportation Pulse", 39.6, 19.8, 7.2, "#A855F7", 0.85, true);
  addLight(f1, "Elven Altar Crystal Radiance", 39.6, 15.2, 5.2, "#5EEAD4", 0.78, false);
  addLight(f1, "Bioluminescent Toadstool Canopy W", 36.8, 5.2, 6.2, "#22D3EE", 0.82, true);
  addLight(f1, "Bioluminescent Toadstool Canopy E", 43.2, 8.8, 6.0, "#C084FC", 0.78, true);
  addLight(f1, "Whispering Birch Firefly Glade", 10.6, 5.8, 5.8, "#FDE68A", 0.68, true);

  // =========================================================================
  // 2F — LIVING-BOUGH CANOPY WALKWAYS & DRYAD TREEHOUSE BOWERS (+18ft)
  // =========================================================================
  // Central Heartwood Crown Deck (x=25.0, y=13.5)
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_woven_canopy_treehouse_deck.png", 25.0, 13.5, { scale: 1.48, zOrder: 6 });
  // 4 Satellite Treehouse Decks
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_woven_canopy_treehouse_deck.png", 11.4, 7.6, { scale: 1.24, rotationDeg: 25, zOrder: 6 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_woven_canopy_treehouse_deck.png", 38.4, 7.6, { scale: 1.22, rotationDeg: -18, zOrder: 6 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_woven_canopy_treehouse_deck.png", 11.6, 19.6, { scale: 1.18, rotationDeg: 65, zOrder: 6 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_woven_canopy_treehouse_deck.png", 38.4, 19.6, { scale: 1.22, rotationDeg: -50, zOrder: 6 });

  // Living-Oak Bough Walkways & Swaying Vine Rope Bridges linking ALL 5 Canopy Decks!
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_living_oak_bough_walkway.png", 18.2, 10.5, { scale: 2.15, rotationDeg: 24, zOrder: 5 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_living_oak_bough_walkway.png", 31.8, 10.5, { scale: 2.15, rotationDeg: -24, flipX: true, zOrder: 5 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_vine_canopy_rope_bridge.png", 18.2, 16.6, { scale: 2.15, rotationDeg: -24, zOrder: 7 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_vine_canopy_rope_bridge.png", 31.8, 16.6, { scale: 2.15, rotationDeg: 24, zOrder: 7 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_vine_canopy_rope_bridge.png", 11.5, 13.6, { scale: 1.75, rotationDeg: 90, zOrder: 7 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_vine_canopy_rope_bridge.png", 38.4, 13.6, { scale: 1.75, rotationDeg: 90, zOrder: 7 });

  // Central Crown Furnishings (Spiral Stair Arrival, Hatch, Loom, Herb Rack, Dew Basin)
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_living_root_spiral_stair.png", 27.2, 11.6, { scale: 0.88, zOrder: 12 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_vine_treehouse_rope_hatch.png", 22.8, 15.2, { zOrder: 11 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_woven_petal_rug_col.png", 25.0, 13.6, {
    scale: 1.05,
    zOrder: 8,
    castsShadow: false,
    recolor: mkTint("#8B5CF6", 0.88),
  });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_birch_tapestry_loom.png", 23.0, 11.4, { rotationDeg: 35, zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_dried_fey_herb_rack.png", 26.8, 15.4, { rotationDeg: -30, zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_leaf_dew_rain_basin.png", 25.0, 10.6, { zOrder: 13 });

  // NW Dryad Queen's Blossom Bower Deck (11.4, 7.6)
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_woven_petal_rug_col.png", 11.4, 7.6, {
    scale: 0.95,
    zOrder: 8,
    castsShadow: false,
    recolor: mkTint("#EC4899", 0.86),
  });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_willow_petal_bed_col.png", 10.0, 6.4, {
    rotationDeg: 35,
    zOrder: 13,
    recolor: mkTint("#BE185D", 0.88),
  });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_living_wood_herbalist_desk.png", 12.8, 6.8, { rotationDeg: -50, zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_root_cushioned_chair_col.png", 12.0, 8.8, {
    rotationDeg: 180,
    zOrder: 13,
    recolor: mkTint("#DB2777", 0.88),
  });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_crystal_bamboo_windchimes.png", 9.4, 8.6, { zOrder: 15, castsShadow: false });

  // NE Starlight Hammock & Sylvan Owl Roost Deck (38.4, 7.6)
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_starlight_hammock_col.png", 37.2, 6.8, {
    rotationDeg: 28,
    zOrder: 13,
    recolor: mkTint("#0EA5E9", 0.88),
  });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_giant_fey_owl_nest.png", 39.8, 8.2, { zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_sylvan_horned_owl.png", 39.2, 7.8, { rotationDeg: -25, zOrder: 15 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_firefly_glass_orb_lantern.png", 36.8, 9.0, { zOrder: 15, castsShadow: false });

  // SW Moonpool Lookout Perch Deck (11.6, 19.6)
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_tree_branch_lookout_perch.png", 9.8, 20.6, { rotationDeg: 135, zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_dewdrop_crystal_pedestal.png", 11.6, 19.4, { zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_birch_scroll_seed_basket.png", 13.0, 18.8, { zOrder: 13 });

  // SE Elder's Singing Gazebo Deck (38.4, 19.6)
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_jasmine_vine_gazebo_arch.png", 38.4, 19.6, { scale: 1.35, zOrder: 15 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_antler_sylvan_harp_stool.png", 38.4, 19.6, { zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_floating_wisp_blossoms.png", 37.0, 20.8, { zOrder: 14, castsShadow: false });
  addObj(f2, vault, "modular-suite/props/dryad_forest/df_crystal_bamboo_windchimes.png", 39.8, 18.2, { zOrder: 15, castsShadow: false });

  // 2F Live Smart Scatter Zone on Central Canopy Deck
  addSmartZone(
    f2,
    vault,
    {
      id: "df-zone-2f-canopy",
      name: "2F Canopy Blossom Accents",
      polygon: regularPoly(25.0, 13.5, 3.6, 3.4, 8),
      assetIds: [
        "modular-suite/props/dryad_forest/df_fallen_cherry_petal_drift.png",
        "modular-suite/props/dryad_forest/df_luminous_fey_butterflies.png",
        "modular-suite/props/dryad_forest/df_floating_wisp_blossoms.png",
      ],
      seed: 5201,
      minSpacingCells: 1.8,
    },
    f2Sibs,
  );

  // 2F Warm Firefly & Starlight Canopy Lanterns
  addLight(f2, "2F Heartwood Crown Lantern", 25.0, 13.5, 8.0, "#FDE68A", 0.85, true);
  addLight(f2, "2F Blossom Bower Glow", 11.4, 7.6, 6.8, "#F9A8D4", 0.82, true);
  addLight(f2, "2F Owl Roost Firefly Orb", 38.4, 7.6, 6.8, "#FBBF24", 0.82, true);
  addLight(f2, "2F Moonpool Lookout Crystal", 11.6, 19.6, 6.6, "#38BDF8", 0.82, true);
  addLight(f2, "2F Singing Gazebo Wisp Light", 38.4, 19.6, 6.8, "#5EEAD4", 0.85, true);

  // =========================================================================
  // ROOF — SUN-DAPPLED FEY CANOPY CROWN (+36ft)
  // =========================================================================
  addObj(fRoof, vault, "modular-suite/props/dryad_forest/df_petal_pavilion_canopy_col.png", 25.0, 13.5, {
    scale: 1.65,
    zOrder: 18,
    recolor: mkTint("#059669", 0.85),
  });
  const crownCanopies: Array<[string, number, number, number]> = [
    ["modular-suite/props/dryad_forest/df_dryad_cherry_blossom_canopy.png", 11.4, 7.6, 1.48],
    ["modular-suite/props/dryad_forest/df_fey_emerald_oak_canopy.png", 38.4, 7.6, 1.52],
    ["modular-suite/props/dryad_forest/df_weeping_fey_willow_canopy.png", 11.6, 19.6, 1.48],
    ["modular-suite/props/dryad_forest/df_whispering_silver_birch.png", 38.4, 19.6, 1.52],
    ["modular-suite/props/dryad_forest/df_fey_emerald_oak_canopy.png", 18.8, 12.0, 1.25],
    ["modular-suite/props/dryad_forest/df_dryad_cherry_blossom_canopy.png", 31.4, 15.0, 1.22],
    ["modular-suite/props/dryad_forest/df_whispering_silver_birch.png", 25.0, 5.8, 1.28],
    ["modular-suite/props/dryad_forest/df_weeping_fey_willow_canopy.png", 25.0, 21.4, 1.24],
  ];
  for (const [aid, cx, cy, cs] of crownCanopies) {
    addObj(fRoof, vault, aid, cx, cy, { scale: cs, rotationDeg: Math.round((cx * 19 + cy * 41) % 360), zOrder: 14 });
  }
  addObj(fRoof, vault, "modular-suite/props/dryad_forest/df_luminous_fey_butterflies.png", 25.0, 13.5, { scale: 1.3, zOrder: 24, castsShadow: false });
  addLight(fRoof, "Sun-Dappled Canopy Crown Shaft", 25.0, 13.5, 16.0, "#D8F2E2", 0.62, false);

  // =========================================================================
  // 12 DM ENCOUNTER PINS (8 on 1F + 4 on 2F)
  // =========================================================================
  addDmNote(f1, "Elder Dryad's Heart-Sap Oath Pool", 25.0, 13.5, "npc", "#1",
    "Elder Dryad Sylvara steps seamlessly from the Heartwood pillars. Drinking a drop of glowing Heart-Sap cures any curse or poison—but binds the drinker to a Fey promise.",
    "Golden-cyan sap shimmers within a living burl basin at the heart of the hollowed oak while fireflies drift upward through the spiral roots.");
  addDmNote(f1, "Moonpool Naiad Mirror", 10.2, 18.8, "lore", "#2",
    "Gazing into the moonlit reflection shows a vision of a lost ally or approaching threat 1 hour ahead (once per long rest; DC 14 Wis save or Charmed for 1 minute by the curious Naiad).",
    "Silver lotuses float atop water so clear it mirrors stars that aren't yet visible in the twilight sky.");
  addDmNote(f1, "Fairy-Ring Feywild Crossing", 39.6, 19.8, "secret", "#3",
    "Stepping inside the glowing spore ring while speaking a Sylvan rhyme opens a shimmering 1-round portal to the Autumn Court of the Feywild.",
    "Six rune-carved menhirs hum softly around a ring of scarlet toadstools and drifting silver-teal spores.");
  addDmNote(f1, "Mossy Elven Offering Altar", 39.6, 15.2, "loot", "#4",
    "Leaving a song, fresh flower, or silver coin grants the party Bless for 1 hour; stealing the silver leaf chalice awakens 2 Awakened Trees and 4 Twig Blights.",
    "Luminous aqua quartz crystals frame a tarnished silver chalice resting upon a vine-draped elven altar.");
  addDmNote(f1, "Bramble Thorn Snare", 14.2, 9.8, "trap", "#5",
    "A coiled ring of razor-sharp briars camouflaged beneath fallen cherry petals (DC 14 Perception). Triggering it restrains the creature (DC 13 Str save, 2d6 piercing).",
    "Pink cherry petals drift innocently over a dark spiral of crimson-tipped thorns coiled beside the mossy trail.");
  addDmNote(f1, "Gnarled Root Mist Cleft", 41.2, 6.4, "hazard", "#6",
    "Violent violet fey mist drifts from the cleft; creatures starting their turn within 10 ft must pass a DC 13 Con save or suffer Hallucinatory Spores (disadvantage on attacks for 1 round).",
    "Twisted mossy roots part over a breathing fissure exhaling shimmering violet vapor beneath giant cyan toadstools.");
  addDmNote(f1, "White Fey Stag Guide", 35.8, 22.4, "encounter", "#7",
    "An antlered snow-white Fey Stag watches silently. Characters who bow or lower weapons are guided directly to the hidden root stair or a safe trail out of the woods.",
    "A snow-white stag crowned with leaf-twined silver antlers turns its luminous eyes calmly toward you.");
  addDmNote(f1, "Amber Resin Cocoon", 34.4, 3.6, "secret", "#8",
    "Suspended inside the warm golden amber cocoon is a slumbering Sprite messenger clutching a wax-sealed scroll from the Sovereign's Ley College.",
    "Warm amber sap glows softly like a lantern inside splayed mossy bark fronds.");

  addDmNote(f2, "Swaying Vine Rope-Bridge Ambush", 18.2, 16.6, "encounter", "#9",
    "At +18 ft elevation, cutting a vine rope drops combatants onto soft moss below (2d6 bludgeoning) or into the Moonpool edge! Displacer sprites & thorn archers favor this choke point.",
    "Weathered oak bridge slats sway gently on flowering vines eighteen feet above the glowing forest floor.");
  addDmNote(f2, "Dryad Queen's Blossom Bower", 11.4, 7.6, "loot", "#10",
    "Herbalist desk contains 2 Potions of Greater Healing, a vial of Pixie Dust, and a living-wood Wand of Entangle wrapped in rose ribbons.",
    "Sweet jasmine and lavender perfume the woven willow treehouse deck draped with crimson-and-rose petal silks.");
  addDmNote(f2, "Giant Fey-Owl Nest", 39.8, 8.2, "npc", "#11",
    "Arch-Owl Oruun guards two pearlescent eggs and speaks Sylvan and Common; trading a shiny trinket earns an aerial scout report of the entire forest.",
    "A massive silver-twig nest cradles two glowing speckled eggs under the watchful amber eyes of a horned sylvan owl.");
  addDmNote(f2, "Elder's Singing Gazebo", 38.4, 19.6, "lore", "#12",
    "Plucking the silver-antler harp harmonizes with the crystal wind-chimes, pacifying hostile woodland beasts within 60 ft (DC 15 Performance).",
    "Jasmine-draped vine arches frame a glowing silver-antler harp whose strings hum softly in the breeze.");

  const levels: MapLevel[] = [
    { id: "lv-1f", name: "1F · Forest Floor, Moonpool & Heartwood", shortCode: "1F", kind: "ground", elevationFt: 0, visible: true },
    { id: "lv-2f", name: "2F · Canopy Treehouses & Vine Bridges", shortCode: "2F", kind: "upper", elevationFt: 18, visible: false },
    { id: "lv-roof", name: "ROOF · Sun-Dappled Fey Canopy Crown", shortCode: "ROOF", kind: "roof", elevationFt: 36, visible: false },
  ];

  const buildFloorLayers = (lvId: string, code: string, d: FloorData): MapLayer[] => {
    const startVisible = lvId === "lv-1f";
    const out: MapLayer[] = [];
    if (d.terrain.length > 0) {
      out.push({ id: `ly-${lvId}-terrain`, name: `${code} Moss, Glades & Heartwood`, kind: "terrain", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", terrainStrokes: d.terrain });
    }
    if (d.water.length > 0) {
      out.push({ id: `ly-${lvId}-water`, name: `${code} Silverleaf Moonpool`, kind: "water", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", waterRegions: d.water });
    }
    if (d.paths.length > 0) {
      out.push({ id: `ly-${lvId}-paths`, name: `${code} Mossy Woodland Trails`, kind: "paths", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", paths: d.paths });
    }
    if (d.walls.length > 0 || d.portals.length > 0) {
      out.push({ id: `ly-${lvId}-walls`, name: `${code} Living Great-Tree Trunk Walls`, kind: "walls", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", walls: d.walls, portals: d.portals });
    }
    if (d.objects.length > 0) {
      out.push({ id: `ly-${lvId}-objects`, name: `${code} Fey Flora, Ruins & Treehouses`, kind: "objects", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", objects: d.objects });
    }
    if (d.scatterZones.length > 0) {
      out.push({ id: `ly-${lvId}-scatter`, name: `${code} Smart Scatter Glades`, kind: "scatter_zone", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "normal", scatterZones: d.scatterZones });
    }
    if (d.lights.length > 0) {
      out.push({ id: `ly-${lvId}-lights`, name: `${code} Fey Bioluminescence & Wisps`, kind: "lights", levelId: lvId, visible: startVisible, locked: false, dmOnly: false, opacity: 1, blendMode: "add", lights: d.lights });
    }
    if (d.dmNotes.length > 0) {
      out.push({ id: `ly-${lvId}-dm`, name: `${code} DM Encounter Pins`, kind: "dm_notes", levelId: lvId, visible: startVisible, locked: false, dmOnly: true, opacity: 1, blendMode: "normal", dmNotes: d.dmNotes });
    }
    return out;
  };

  return {
    schemaVersion: "1.0.0",
    id: "map-dryad-forest-3f",
    mode: "battlemap",
    meta: {
      title: "Heartwood Glade of the Elder Dryad (3F)",
      author: "Dice Chaos Compass — Studio Harmony Showcase",
      createdAt: "2026-11-27T09:32:00.000Z",
      updatedAt: "2026-11-27T09:32:00.000Z",
      tags: ["dryad", "forest", "fey", "feywild", "treehouse", "canopy", "moonpool", "druid", "showcase"],
    },
    canvas: {
      widthCells: 48,
      heightCells: 27,
      ppi: 256,
      baseTerrainAssetId: "modular-suite/terrain/fey_velvet_emerald_moss.png",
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
        colorHex: "#A7F3D0",
        opacity: 0.13,
      },
    },
    lighting: {
      enabled: true,
      activePresetId: "fey_twilight_glow",
      ambientColorHex: "#172B3A",
      ambientIntensity: 0.52,
      shadowSoftness: 0.58,
      presets: [
        { id: "fey_twilight_glow", name: "Fey Twilight Glow", ambientColorHex: "#172B3A", ambientIntensity: 0.52 },
        { id: "dappled_sunbeams", name: "Dappled Emerald Sunbeams", ambientColorHex: "#D8F2E2", ambientIntensity: 0.84 },
        { id: "blood_moon_bramble", name: "Blood-Moon Bramble", ambientColorHex: "#2B1328", ambientIntensity: 0.34 },
        { id: "starlight_solstice", name: "Starlight Solstice", ambientColorHex: "#0E1A30", ambientIntensity: 0.28 },
      ],
    },
    levels,
    activeLevelId: "lv-1f",
    activeLayerId: "ly-lv-1f-objects",
    layers: [
      ...buildFloorLayers("lv-1f", "1F", f1),
      ...buildFloorLayers("lv-2f", "2F", f2),
      ...buildFloorLayers("lv-roof", "ROOF", fRoof),
    ],
  };
}

function main() {
  const doc = buildDryadForestDocument();
  const outPath = path.resolve("src/data/dryadForestDoc.json");
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2), "utf8");
  const totalObj = doc.layers.reduce((s, l) => s + (l.objects?.length ?? 0), 0);
  const totalZones = doc.layers.reduce((s, l) => s + (l.scatterZones?.length ?? 0), 0);
  const totalLights = doc.layers.reduce((s, l) => s + (l.lights?.length ?? 0), 0);
  const totalNotes = doc.layers.reduce((s, l) => s + (l.dmNotes?.length ?? 0), 0);
  console.log(`Built Heartwood Glade of the Elder Dryad -> ${outPath}`);
  console.log(`  Objects: ${totalObj} | Scatter Zones: ${totalZones} | Lights: ${totalLights} | DM Notes: ${totalNotes}`);
}

main();
