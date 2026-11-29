/**
 * Dice Chaos Compass — Showcase Builder #1:
 *   "Bramblebrook Mill & Homestead (48×27 · 3F)"
 *
 * Sunlit Golden-Hour Pastoral Fantasy Farmstead featuring:
 *   - 1F: Two-room Stone & Timber Farmhouse + Porch + Root Cellar & Farm Well,
 *         Grand Timber Barn & Horse Stables, Waterwheel Gristmill straddling a meandering
 *         crystal creek with Oak Cart Bridge & Stepping Stones, Golden Wheat & Tilled
 *         Corn/Pumpkin Fields w/ Scarecrow, Fenced Livestock Paddock & Chicken Coop,
 *         and East Apple Orchard w/ Cider Press & Beehive Apiary!
 *   - 2F: Farmhouse Sleeping Lofts (Master Quilt Bedroom + Sewing Loft),
 *         Barn Hayloft Balconies w/ Pulley Hoist, and Gristmill Grain Hopper Loft!
 *   - ROOF: Golden Straw-Thatch Farmhouse Roof, Weathered Cedar Barn Roof crowned by
 *         our Red Barn Cupola & Rooster Weathervane, and Mossy Mill Roof!
 *
 * Writes: `src/data/bramblebrookFarmDoc.json`
 * Usage:  npx tsx scripts/build_bramblebrook_farm_map.ts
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
  type RoofStructure,
  type ScatterZone,
  type SplinePath,
  type TerrainStroke,
  type VaultAsset,
  type WallSegment,
  type WaterRegion,
} from "../src/types/map";

let seq = 0;
const uid = (prefix: string) => `bf-${prefix}-${++seq}`;

function rectPts(x0: number, y0: number, x1: number, y1: number): Point2D[] {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

function mkTint(
  tintHex: string,
  strength = 0.85,
  mode: RgbRecolor["mode"] = "dd_red",
  brightness = 1.0,
  saturation = 1.0,
): RgbRecolor {
  return {
    ...DEFAULT_RECOLOR,
    enabled: true,
    mode,
    tintHex,
    channelR: tintHex,
    strength,
    brightness,
    saturation,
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
  roofs: RoofStructure[];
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
    roofs: [],
    lights: [],
    dmNotes: [],
  };
}

function addPolyFloor(
  f: FloorData,
  assetId: string,
  points: Point2D[],
  opts: Partial<TerrainStroke> = {},
) {
  f.terrain.push({
    id: uid("ter"),
    assetId,
    points,
    radiusCells: 1.0,
    opacity: opts.opacity ?? 1,
    softness: opts.softness ?? 0.08,
    shape: "polygon",
    curved: opts.curved ?? false,
    rotationDeg: opts.rotationDeg ?? 0,
    textureScale: opts.textureScale ?? 1.0,
    ...opts,
  });
}

function addPath(
  f: FloorData,
  assetId: string,
  points: Point2D[],
  widthCells: number,
  opts: Partial<SplinePath> = {},
) {
  f.paths.push({
    id: uid("pth"),
    assetId,
    points,
    widthCells,
    curved: opts.curved ?? false,
    taperEnds: opts.taperEnds ?? false,
    fadeEnds: opts.fadeEnds ?? false,
    opacity: opts.opacity ?? 0.94,
    blocksScatter: opts.blocksScatter ?? true,
    ...opts,
  });
}

function addWall(
  f: FloorData,
  assetId: string,
  points: Point2D[],
  closed = true,
  thicknessCells = 0.28,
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
    blocksSight: opts.blocksSight ?? true,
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
  rotationRad: number,
  widthCells = 1.4,
  wallId?: string,
) {
  f.portals.push({
    id: uid("prt"),
    kind,
    assetId,
    x,
    y,
    rotationRad,
    widthCells,
    isOpen: false,
    blocksLightWhenClosed: kind !== "window",
    wallId,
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
    widthCells?: number;
    heightCells?: number;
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
    throw new Error(`Missing vault asset in Bramblebrook Farm builder: ${assetId}`);
  }
  const natW = Math.max(0.3, a.widthPx / (a.defaultPpi || 256));
  const natH = Math.max(0.3, a.heightPx / (a.defaultPpi || 256));
  const s = opts.scale ?? 1.0;
  f.objects.push({
    id: uid("obj"),
    assetId,
    x,
    y,
    widthCells: opts.widthCells ?? Number((natW * s).toFixed(3)),
    heightCells: opts.heightCells ?? Number((natH * s).toFixed(3)),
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
  intensity = 0.82,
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
    roomArchetypeId?: string | null;
    colorPaletteId?: ScatterZone["colorPaletteId"];
    minSpacingCells?: number;
    minScale?: number;
    maxScale?: number;
    orderliness?: number;
    clutterDensity?: number;
    avoidWalls?: boolean;
    avoidPaths?: boolean;
    avoidObjects?: boolean;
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
    minSpacingCells: cfg.minSpacingCells ?? 1.4,
    minScale: cfg.minScale ?? 0.9,
    maxScale: cfg.maxScale ?? 1.06,
    avoidWalls: cfg.avoidWalls ?? true,
    avoidPaths: cfg.avoidPaths ?? true,
    avoidWater: true,
    avoidObjects: cfg.avoidObjects ?? true,
    layoutMode: cfg.layoutMode ?? "smart_room",
    roomArchetypeId: cfg.roomArchetypeId ?? null,
    roomPersonality: "auto",
    colorPaletteId: cfg.colorPaletteId ?? "amber_parchment",
    orderliness: cfg.orderliness ?? 0.78,
    clutterDensity: cfg.clutterDensity ?? 0.55,
    respectDoorsAndWindows: true,
    pairSeating: true,
    dressSurfaces: true,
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
  siblings.push({
    id: zone.id,
    roomArchetypeId: zone.roomArchetypeId ?? null,
    roomPersonality: zone.roomPersonality ?? "auto",
    colorPaletteId: zone.colorPaletteId ?? "auto",
  });

  if (cfg.autoLights) {
    const autoLights = generateRoomLightsForZone(zone);
    f.lights.push(...autoLights);
  }
}

export function buildBramblebrookFarmDocument(): DcMapDocument {
  const vault = loadAllVaultAssets();
  const f1 = makeFloor();
  const f2 = makeFloor();
  const fRoof = makeFloor();
  const f1Siblings: SiblingZoneSummary[] = [];
  const f2Siblings: SiblingZoneSummary[] = [];

  // =========================================================================
  // 1F — HOMESTEAD GROUNDS, FARMHOUSE, TIMBER BARN, GRISTMILL & CREEK
  // =========================================================================

  // 1. Creek Water Region meandering from North through the Gristmill race & south
  f1.water.push({
    id: uid("wat"),
    presetId: "crystal_creek",
    name: "Bramblebrook Millstream",
    points: [
      { x: 31.8, y: 0.0 },
      { x: 35.6, y: 0.0 },
      { x: 34.4, y: 5.5 },
      { x: 33.4, y: 10.5 },
      { x: 35.2, y: 16.5 },
      { x: 36.2, y: 21.5 },
      { x: 35.4, y: 27.0 },
      { x: 31.4, y: 27.0 },
      { x: 32.0, y: 21.5 },
      { x: 31.4, y: 16.5 },
      { x: 30.2, y: 10.5 },
      { x: 30.8, y: 5.5 },
    ],
    curved: true,
    shallowColorHex: "#4FA8B8",
    deepColorHex: "#1E556B",
    foamColorHex: "#E8FAFF",
    shoreColorHex: "#7A6A52",
    depthCells: 1.5,
    shoreWidthCells: 0.55,
    opacity: 0.9,
    rippleIntensity: 0.65,
    causticsIntensity: 0.55,
    textureAssetId: "core-fantasy/terrain/shallow_creek_bed.png",
    blocksScatter: true,
  });

  // Creek current foam lines
  addPath(
    f1,
    "modular-suite/paths/water_river_current_rapids.png",
    [
      { x: 33.0, y: 1.2 },
      { x: 32.2, y: 6.5 },
      { x: 31.5, y: 10.2 },
      { x: 33.1, y: 16.5 },
      { x: 33.9, y: 22.0 },
      { x: 33.4, y: 26.2 },
    ],
    1.15,
    { curved: true, opacity: 0.55, fadeEnds: true, blocksScatter: false },
  );

  // 2. Ground Terrains — Farmyard Earth, Crop Fields, Pasture & Orchard Meadow
  addPolyFloor(
    f1,
    "modular-suite/terrain/farm_sunlit_dirt_yard.png",
    [
      { x: 0.0, y: 11.2 },
      { x: 15.8, y: 10.6 },
      { x: 31.0, y: 11.2 },
      { x: 31.6, y: 17.6 },
      { x: 15.2, y: 17.8 },
      { x: 0.0, y: 15.6 },
    ],
    { curved: true, softness: 0.35, opacity: 0.96 },
  );

  // East Apple Orchard Wildflower Meadow
  addPolyFloor(
    f1,
    "modular-suite/terrain/wildflower_meadow.png",
    [
      { x: 36.2, y: 0.6 },
      { x: 47.6, y: 0.6 },
      { x: 47.6, y: 26.4 },
      { x: 36.6, y: 26.4 },
    ],
    { softness: 0.4, opacity: 0.88 },
  );

  // North-Center Crop Fields: Golden Wheat (West) + Plowed Furrows (East)
  addPolyFloor(f1, "modular-suite/terrain/farm_golden_wheat_field.png", rectPts(16.2, 1.8, 22.6, 9.8), {
    softness: 0.14,
  });
  addPolyFloor(f1, "modular-suite/terrain/farm_tilled_crop_furrows.png", rectPts(23.2, 1.8, 29.4, 9.8), {
    softness: 0.14,
  });

  // Curved Sunlit Wagon-Rut Country Road crossing the farm & bridge
  addPath(
    f1,
    "modular-suite/paths/path_wagon_ruts.png",
    [
      { x: 0.2, y: 13.0 },
      { x: 10.0, y: 13.1 },
      { x: 20.5, y: 14.2 },
      { x: 29.5, y: 16.0 },
      { x: 33.4, y: 16.4 },
      { x: 40.0, y: 16.6 },
      { x: 47.8, y: 16.2 },
    ],
    2.45,
    { curved: true, opacity: 0.82, blocksScatter: true },
  );

  // Gravel footpath from Farmhouse Porch to Field Gate & Well
  addPath(
    f1,
    "modular-suite/paths/path_garden_gravel.png",
    [
      { x: 9.8, y: 10.8 },
      { x: 14.5, y: 11.8 },
      { x: 22.8, y: 10.6 },
    ],
    1.15,
    { curved: true, opacity: 0.78, blocksScatter: true },
  );

  // 3. Farmhouse 1F (x=2.5..14.0, y=2.5..10.5)
  addPolyFloor(f1, "modular-suite/terrain/bakery_terracotta_tile.png", rectPts(2.5, 2.5, 8.4, 10.5), {
    softness: 0.02,
  });
  addPolyFloor(f1, "modular-suite/terrain/school_light_pine.png", rectPts(8.4, 2.5, 14.0, 10.5), {
    softness: 0.02,
  });
  // Timber front porch deck
  addPolyFloor(f1, "modular-suite/terrain/pier_weathered_planks.png", rectPts(6.2, 10.5, 13.6, 12.1), {
    softness: 0.03,
  });

  const houseWall = addWall(f1, "modular-suite/walls/wall_garden_cobble.png", rectPts(2.5, 2.5, 14.0, 10.5), true, 0.3);
  const houseDiv = addWall(
    f1,
    "modular-suite/walls/wall_barn_timber.png",
    [
      { x: 8.4, y: 2.5 },
      { x: 8.4, y: 10.5 },
    ],
    false,
    0.22,
  );
  addPortal(f1, "modular-suite/portals/harmony/door_cottage_painted_red.png", "door", 10.2, 10.5, 0, 1.45, houseWall.id);
  addPortal(f1, "modular-suite/portals/portal_cottage_door.png", "door", 5.2, 2.5, 0, 1.3, houseWall.id);
  addPortal(f1, "modular-suite/portals/portal_cottage_door.png", "door", 8.4, 6.6, Math.PI / 2, 1.35, houseDiv.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 5.4, 10.5, 0, 1.5, houseWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 12.4, 10.5, 0, 1.4, houseWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 14.0, 6.4, Math.PI / 2, 1.5, houseWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 2.5, 6.4, Math.PI / 2, 1.5, houseWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 11.2, 2.5, 0, 1.5, houseWall.id);

  // Farmhouse Hero Props (Kitchen + Parlor + Porch)
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_brick_bake_oven_hearth.png", 3.8, 3.8, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_cast_iron_hearth_stove.png", 6.5, 3.6, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_butcher_block_pie_table.png", 5.4, 6.6, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_pantry_preserves_shelf.png", 3.5, 8.6, { rotationDeg: 90, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_copper_pot_herb_rack.png", 6.8, 9.2, { zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_dried_corn_garlic_braids.png", 3.4, 5.8, { zOrder: 15 });

  // Dining Parlor Hero Props
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_braided_oval_rug_col.png", 11.2, 6.4, {
    zOrder: 6,
    castsShadow: false,
    recolor: mkTint("#B45309", 0.88),
  });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_pine_dining_feast_table.png", 11.2, 6.4, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_sleeping_barn_cat.png", 9.6, 8.8, { zOrder: 13 });
  // Interior wooden stairs up to 2F Sleeping Loft
  addObj(f1, vault, "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png", 12.6, 3.8, {
    scale: 0.72,
    rotationDeg: 90,
    zOrder: 12,
  });
  // Front Porch Rocking Chairs & Sunflowers
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_honey_oak_rocking_chair.png", 7.6, 11.3, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_honey_oak_rocking_chair.png", 12.3, 11.3, { rotationDeg: -12, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_sunflower_garden_hedge.png", 4.1, 11.4, { scale: 0.9, zOrder: 12 });

  // Root Cellar, Rainwater Cistern, Woodpile & Stone Farm Well around Farmhouse
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_root_cellar_storm_doors.png", 1.6, 8.4, { rotationDeg: -90, zOrder: 11 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_rainwater_cistern_barrel.png", 1.7, 3.6, { zOrder: 12 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_firewood_sawhorse_stack.png", 1.6, 5.6, { rotationDeg: 90, zOrder: 12 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_fieldstone_farm_well.png", 15.1, 11.4, { zOrder: 14 });

  // 4. Grand Red-Timber Barn & Stables 1F (x=2.5..14.6, y=15.0..24.6)
  addPolyFloor(f1, "modular-suite/terrain/barn_straw_earth.png", rectPts(2.5, 15.0, 14.6, 24.6), {
    softness: 0.04,
  });
  const barnWall = addWall(f1, "modular-suite/walls/wall_barn_timber.png", rectPts(2.5, 15.0, 14.6, 24.6), true, 0.3);
  // 3 Interior horse/cow stall dividers along South Barn Wall
  addWall(f1, "modular-suite/walls/wall_barn_timber.png", [{ x: 6.0, y: 21.2 }, { x: 6.0, y: 24.6 }], false, 0.18, { blocksLight: false });
  addWall(f1, "modular-suite/walls/wall_barn_timber.png", [{ x: 9.5, y: 21.2 }, { x: 9.5, y: 24.6 }], false, 0.18, { blocksLight: false });
  addWall(f1, "modular-suite/walls/wall_barn_timber.png", [{ x: 12.6, y: 21.2 }, { x: 12.6, y: 24.6 }], false, 0.18, { blocksLight: false });

  addPortal(f1, "modular-suite/portals/portal_barn_sliding.png", "gate", 14.6, 18.6, Math.PI / 2, 2.5, barnWall.id);
  addPortal(f1, "modular-suite/portals/harmony/door_stable_timber_double.png", "door", 8.5, 15.0, 0, 2.0, barnWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 4.5, 15.0, 0, 1.3, barnWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 12.2, 15.0, 0, 1.3, barnWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 2.5, 18.6, Math.PI / 2, 1.4, barnWall.id);

  // Barn Interior Hero Props
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_loaded_hay_cart.png", 9.4, 18.4, { rotationDeg: 90, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_chestnut_draft_horse.png", 4.3, 22.8, { rotationDeg: 0, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_chestnut_draft_horse.png", 7.8, 22.8, { rotationDeg: 8, flipX: true, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_dairy_cow_spotted.png", 11.1, 22.8, { rotationDeg: -10, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wooden_feed_trough.png", 4.3, 24.0, { scale: 0.78, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wooden_feed_trough.png", 7.8, 24.0, { scale: 0.78, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_stacked_hay_bale_mound.png", 4.2, 16.8, { zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_iron_hand_plow.png", 5.8, 19.2, { rotationDeg: -22, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_dairy_cheese_aging_rack.png", 13.4, 22.8, { rotationDeg: 90, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_tin_milk_cans_trio.png", 13.2, 20.6, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_hayloft_wooden_ladder.png", 12.8, 16.2, { zOrder: 15 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_timber_outhouse_privy.png", 15.8, 24.1, { zOrder: 13 });

  // 5. Stone Waterwheel Gristmill 1F (x=33.0..39.8, y=6.2..13.4)
  addPolyFloor(f1, "modular-suite/terrain/pier_weathered_planks.png", rectPts(33.0, 6.2, 39.8, 13.4), {
    softness: 0.02,
  });
  const millWall = addWall(f1, "modular-suite/walls/wall_chapel_stone.png", rectPts(33.0, 6.2, 39.8, 13.4), true, 0.34);
  addPortal(f1, "modular-suite/portals/harmony/door_tavern_heavy_plank.png", "door", 36.6, 13.4, 0, 1.5, millWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 39.8, 9.8, Math.PI / 2, 1.4, millWall.id);
  addPortal(f1, "modular-suite/portals/portal_bakery_window.png", "window", 36.4, 6.2, 0, 1.4, millWall.id);

  // Overshot Waterwheel turning in creek race right against west mill wall!
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_timber_waterwheel.png", 32.0, 9.8, { zOrder: 15 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_mill_oak_gearworks.png", 34.4, 9.8, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_granite_millstone_hopper.png", 36.4, 9.8, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_flour_chute_sacks.png", 38.2, 11.4, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_hayloft_wooden_ladder.png", 38.6, 7.6, { zOrder: 15 });

  // Creek Bridge, Stepping Stones & Swimming Mallard Ducks
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_oak_creek_footbridge.png", 33.4, 16.4, { scale: 1.32, zOrder: 16 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_mossy_stepping_stones.png", 33.6, 22.0, { rotationDeg: -14, zOrder: 9, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_creek_mallard_ducks.png", 32.8, 4.2, { zOrder: 10, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_creek_mallard_ducks.png", 33.5, 19.3, { rotationDeg: 140, zOrder: 10, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/flora/flora_cattail_reeds.png", 30.8, 7.2, { zOrder: 12 });
  addObj(f1, vault, "modular-suite/props/flora/flora_cattail_reeds.png", 35.6, 18.8, { zOrder: 12 });
  addObj(f1, vault, "modular-suite/props/flora/flora_cattail_reeds.png", 31.6, 24.4, { zOrder: 12 });

  // 6. North Crop Fields & Scarecrow Props
  addPath(
    f1,
    "modular-suite/paths/path_rope_post_fence.png",
    [
      { x: 16.0, y: 10.2 },
      { x: 21.8, y: 10.2 },
    ],
    0.34,
    { blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_rope_post_fence.png",
    [
      { x: 24.2, y: 10.2 },
      { x: 29.6, y: 10.2 },
      { x: 29.6, y: 1.6 },
      { x: 16.0, y: 1.6 },
      { x: 16.0, y: 10.2 },
    ],
    0.34,
    { blocksScatter: true },
  );
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_split_rail_farm_gate.png", 23.0, 10.2, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_field_scarecrow.png", 26.2, 5.6, { zOrder: 16 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wheat_sheaf_bundle.png", 17.8, 3.2, { rotationDeg: 18, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wheat_sheaf_bundle.png", 20.6, 7.4, { rotationDeg: -26, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wheat_sheaf_bundle.png", 18.4, 8.6, { rotationDeg: 64, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_cornstalk_row_cluster.png", 24.6, 3.2, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_cornstalk_row_cluster.png", 27.6, 3.3, { rotationDeg: 12, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_pumpkin_vine_patch.png", 24.8, 7.9, { zOrder: 12 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_pumpkin_vine_patch.png", 27.8, 8.1, { rotationDeg: 95, zOrder: 12 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_sunflower_garden_hedge.png", 17.8, 10.6, { scale: 0.85, zOrder: 13 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_sunflower_garden_hedge.png", 27.4, 10.6, { scale: 0.85, zOrder: 13 });

  // Farmyard Covered Wagon & Crossroads Signpost
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_covered_farm_wagon_col.png", 20.6, 13.5, {
    rotationDeg: -82,
    zOrder: 15,
    recolor: mkTint("#1E40AF", 0.85),
  });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wooden_crossroads_signpost.png", 29.8, 14.5, { zOrder: 15 });

  // 7. South Fenced Livestock Paddock & Chicken Run (x=17.0..29.6, y=18.2..25.4)
  addPath(
    f1,
    "modular-suite/paths/path_rope_post_fence.png",
    [
      { x: 17.0, y: 18.2 },
      { x: 21.8, y: 18.2 },
    ],
    0.34,
    { blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_rope_post_fence.png",
    [
      { x: 24.2, y: 18.2 },
      { x: 29.6, y: 18.2 },
      { x: 29.6, y: 25.4 },
      { x: 17.0, y: 25.4 },
      { x: 17.0, y: 18.2 },
    ],
    0.34,
    { blocksScatter: true },
  );
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_split_rail_farm_gate.png", 23.0, 18.2, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wooden_chicken_coop.png", 18.9, 23.4, { zOrder: 15 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_rooster_hen_flock.png", 21.2, 23.6, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_muddy_pig_wallow.png", 27.1, 23.2, { zOrder: 8, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_spotted_farm_pig.png", 26.6, 22.9, { rotationDeg: 35, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_spotted_farm_pig.png", 27.8, 23.6, { rotationDeg: -120, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_dairy_cow_spotted.png", 20.0, 20.1, { rotationDeg: 24, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wool_sheep.png", 24.6, 20.4, { rotationDeg: -18, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wool_sheep.png", 26.0, 19.6, { rotationDeg: 42, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wool_sheep.png", 23.6, 21.8, { rotationDeg: 112, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_farm_sheepdog.png", 22.2, 19.6, { rotationDeg: 55, zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_wooden_feed_trough.png", 27.8, 19.8, { rotationDeg: 90, zOrder: 13 });

  // 8. East Apple Orchard & Apiary Meadow (x=38.0..46.8, y=2.0..25.0)
  const orchardTrees: Array<[number, number, number]> = [
    [41.4, 3.6, 1.15],
    [45.2, 3.8, 1.05],
    [42.2, 9.4, 1.1],
    [45.6, 12.2, 1.08],
    [39.8, 20.2, 1.12],
    [44.6, 20.0, 1.18],
    [42.0, 24.2, 1.06],
    [45.8, 24.4, 1.02],
  ];
  for (const [tx, ty, ts] of orchardTrees) {
    addObj(f1, vault, "modular-suite/props/trees_deciduous/tree_apple_orchard.png", tx, ty, {
      scale: ts,
      rotationDeg: Math.round((tx * 37 + ty * 19) % 360),
      zOrder: 24,
    });
  }
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_apple_cider_press.png", 40.4, 14.0, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_open_apple_cider_barrel.png", 42.1, 13.8, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_apple_basket_stepstool.png", 41.2, 10.8, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_fallen_apples_cluster.png", 40.5, 4.9, { zOrder: 11, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_fallen_apples_cluster.png", 44.0, 21.4, { rotationDeg: 75, zOrder: 11, castsShadow: false });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_skep_beehive_stand.png", 44.8, 7.2, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_skep_beehive_stand.png", 45.6, 8.6, { zOrder: 14 });
  addObj(f1, vault, "modular-suite/props/bramblebrook_farm/bf_skep_beehive_stand.png", 44.5, 9.8, { zOrder: 14 });
  // West edge shade oaks framing the map border
  addObj(f1, vault, "modular-suite/props/trees_deciduous/tree_oak_broad.png", 1.2, 1.4, { scale: 1.15, zOrder: 24 });
  addObj(f1, vault, "modular-suite/props/trees_deciduous/tree_oak_broad.png", 1.2, 25.8, { scale: 1.1, rotationDeg: 85, zOrder: 24 });
  addObj(f1, vault, "modular-suite/props/trees_deciduous/tree_weeping_willow.png", 37.6, 2.8, { scale: 1.15, zOrder: 24 });

  // 9. 1F Live Smart Scatter Zones (Non-Destructive Editable Rooms!)
  addSmartZone(
    f1,
    vault,
    {
      id: "bf-zone-1f-parlor",
      name: "1F Farmhouse Parlor",
      polygon: rectPts(8.7, 2.8, 13.7, 10.2),
      assetIds: [
        "modular-suite/props/farm_stable/frm_milking_stool.png",
        "modular-suite/props/bare_furniture/bare_rustic_bench.png",
        "modular-suite/props/kitchen/kit_vegetable_basket.png",
        "modular-suite/props/kitchen/kit_egg_basket.png",
        "modular-suite/props/bramblebrook_farm/bf_dried_corn_garlic_braids.png",
      ],
      seed: 4101,
      roomArchetypeId: "room-kitchen",
      minSpacingCells: 1.5,
      clutterDensity: 0.45,
      autoLights: true,
    },
    f1Siblings,
  );
  addSmartZone(
    f1,
    vault,
    {
      id: "bf-zone-1f-barn",
      name: "1F Timber Barn Floor",
      polygon: rectPts(2.9, 15.4, 14.2, 20.8),
      assetIds: [
        "modular-suite/props/farm_stable/frm_rect_hay_bale.png",
        "modular-suite/props/farm_stable/frm_round_straw_bale.png",
        "modular-suite/props/farm_stable/frm_wheelbarrow.png",
        "modular-suite/props/farm_stable/frm_pitchfork.png",
        "modular-suite/props/farm_stable/frm_milk_churn.png",
        "modular-suite/props/farm_stable/frm_milking_stool.png",
        "modular-suite/props/kitchen/kit_grain_sack.png",
      ],
      seed: 4102,
      layoutMode: "wall_hug",
      minSpacingCells: 1.6,
      clutterDensity: 0.45,
      autoLights: true,
    },
    f1Siblings,
  );
  addSmartZone(
    f1,
    vault,
    {
      id: "bf-zone-1f-mill",
      name: "1F Gristmill Floor",
      polygon: rectPts(33.4, 6.6, 39.4, 13.0),
      assetIds: [
        "modular-suite/props/kitchen/kit_grain_sack.png",
        "modular-suite/props/market_tailor/mkt_open_grain_barrel.png",
        "modular-suite/props/market_tailor/mkt_tied_burlap_sack.png",
      ],
      seed: 4103,
      layoutMode: "wall_hug",
      minSpacingCells: 1.4,
      clutterDensity: 0.5,
      autoLights: true,
    },
    f1Siblings,
  );

  // 1F Warm Hearth, Porch, Barn & Mill Lanterns
  addLight(f1, "Farmhouse Bake-Oven Hearth", 4.1, 4.1, 6.4, "#FF9B3D", 0.9, true);
  addLight(f1, "Farmhouse Porch Lantern", 10.2, 11.4, 5.2, "#FBBF24", 0.78, true);
  addLight(f1, "Barn Double-Door Lantern", 14.8, 18.6, 5.8, "#FBBF24", 0.8, true);
  addLight(f1, "Gristmill Door Lantern", 36.6, 13.8, 5.4, "#FBBF24", 0.78, true);
  addLight(f1, "Creek Cart Bridge Lantern", 31.2, 15.8, 5.2, "#FDE68A", 0.72, false);

  // 1F DM Encounter Notes (8 on 1F + 4 on 2F = 12 total)
  addDmNote(
    f1,
    "The Scarecrow That Walks at Dusk",
    26.2,
    5.6,
    "encounter",
    "#1",
    "This pumpkin-field scarecrow shifts 10 ft closer to the farmhouse every sunset. A DC 14 Perception check spots fresh mud on its boots and faint crimson embers beneath its straw hat (animated Construct CR 1).",
    "A tattered straw-hatted scarecrow leans over the corn rows; as a breeze rustles the leaves, its stitched burlap head seems to tilt slightly toward you.",
  );
  addDmNote(
    f1,
    "Miller Barnaby's Jammed Waterwheel",
    32.0,
    9.8,
    "npc",
    "#2",
    "Old Miller Barnaby offers 50 gp and fresh flour loaves to anyone who clears whatever wedged his oak waterwheel last night — a waterlogged bandit strongbox and two territorial giant creek toads lurking beneath the paddles.",
    "The heavy timber waterwheel groans to a halt, icy creek spray arcing over mossy paddles while muffled croaking echoes from beneath the race.",
  );
  addDmNote(
    f1,
    "Root Cellar Smuggler Tunnel",
    1.6,
    8.4,
    "secret",
    "#3",
    "Behind the cider barrels inside the root cellar lies a loose fieldstone grate (DC 15 Investigation) leading to an old creek-bank drainage culvert used during the border wars.",
    "Heavy iron-strapped cellar doors slant against the mossy stone foundation, cool damp air smelling of apples and turned earth drifting through the seam.",
  );
  addDmNote(
    f1,
    "Creek Cart Bridge Toll Ambush",
    33.4,
    16.4,
    "trap",
    "#4",
    "Three loose center oak planks (DC 13 Perception) hide a tripwire linked to a net drop rigged from the willow overhanging the north bank.",
    "Weathered oak bridge timbers creak over clear rushing water where speckled trout dart between river cobbles.",
  );
  addDmNote(
    f1,
    "Orchard Apiary Golden Honeycomb",
    44.8,
    8.5,
    "hazard",
    "#5",
    "Disturbing the three straw-skep beehives without smoke provokes a Swarm of Wasps/Bees (20 ft radius). Harvesting carefully (DC 13 Nature) yields 3 jars of Fey-Blossom Royal Honey (restores 2d4+2 HP).",
    "A warm golden hum rises from three woven straw beehives nestled among apple blossoms, heavy with the sweet scent of clover honey.",
  );
  addDmNote(
    f1,
    "Farmhouse Hearth & Pies",
    5.4,
    6.6,
    "npc",
    "#6",
    "Matriarch Clara Bramblebrook knows every rumor along the King's Road and feeds polite travelers fresh lattice apple pie and spiced cider for free.",
    "Warm cinnamon and woodsmoke drift from the brick bake-oven, where a golden lattice apple pie cools atop a scarred oak butcher block.",
  );
  addDmNote(
    f1,
    "Barn Stables & Draft Team",
    7.8,
    22.8,
    "loot",
    "#7",
    "Two sturdy chestnut draft horses (Bramble & Clover) and a serviceable covered supply wagon in the yard can be hired for 15 gp/day — plus a silver horseshoe charm hidden in the feed trough.",
    "Sweet hay and warm leather fill the shadowed timber barn as two broad-shouldered draft horses stamp softly in their stalls.",
  );
  addDmNote(
    f1,
    "Wellspring Coin Offering",
    15.1,
    11.4,
    "lore",
    "#8",
    "Tossing a silver coin into the cold spring well grants 1d4 Inspiration on the next Nature or Survival check within 24 hours; peering down with darkvision reveals an ancient carved dryad emblem at water level.",
    "Moss-rimmed fieldstones encircle a deep, crystal-cold farm well whose iron windlass creaks gently in the breeze.",
  );

  // =========================================================================
  // 2F — FARMHOUSE SLEEPING LOFT, BARN HAYLOFT & MILL GRAIN LOFT
  // =========================================================================
  // Farmhouse 2F Sleeping Lofts
  addPolyFloor(f2, "modular-suite/terrain/school_light_pine.png", rectPts(2.5, 2.5, 14.0, 10.5), { softness: 0.02 });
  const house2Wall = addWall(f2, "modular-suite/walls/wall_barn_timber.png", rectPts(2.5, 2.5, 14.0, 10.5), true, 0.26);
  const house2Div = addWall(f2, "modular-suite/walls/wall_barn_timber.png", [{ x: 8.4, y: 2.5 }, { x: 8.4, y: 10.5 }], false, 0.2);
  addPortal(f2, "modular-suite/portals/portal_cottage_door.png", "door", 8.4, 6.8, Math.PI / 2, 1.3, house2Div.id);
  addPortal(f2, "modular-suite/portals/portal_bakery_window.png", "window", 5.4, 10.5, 0, 1.4, house2Wall.id);
  addPortal(f2, "modular-suite/portals/portal_bakery_window.png", "window", 11.4, 10.5, 0, 1.4, house2Wall.id);

  // Master Quilt Bedroom (West 2F)
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_braided_oval_rug_col.png", 5.6, 6.8, {
    scale: 0.9,
    zOrder: 6,
    castsShadow: false,
    recolor: mkTint("#15803D", 0.85),
  });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_bare_pine_double_bed.png", 4.4, 4.4, { zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_patchwork_quilt_col.png", 4.4, 4.85, {
    zOrder: 14,
    castsShadow: false,
    recolor: mkTint("#991B1B", 0.9),
  });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_cottage_washstand_basin.png", 7.3, 3.6, { zOrder: 13 });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_spinning_wheel_wool.png", 4.1, 8.8, { zOrder: 14 });

  // East Sewing & Bunk Loft (2F)
  addObj(f2, vault, "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png", 12.6, 3.8, {
    scale: 0.72,
    rotationDeg: 90,
    zOrder: 12,
  });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_bare_pine_double_bed.png", 10.2, 8.4, {
    scale: 0.85,
    rotationDeg: 180,
    zOrder: 13,
  });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_patchwork_quilt_col.png", 10.2, 8.05, {
    scale: 0.85,
    zOrder: 14,
    castsShadow: false,
    recolor: mkTint("#1D4ED8", 0.88),
  });

  // Barn 2F Hayloft Platforms (North & West Haylofts overlooking open threshing bay)
  addPolyFloor(f2, "modular-suite/terrain/pier_weathered_planks.png", rectPts(2.5, 15.0, 14.6, 18.8), { softness: 0.02 });
  addPolyFloor(f2, "modular-suite/terrain/pier_weathered_planks.png", rectPts(2.5, 18.8, 7.2, 24.6), { softness: 0.02 });
  addWall(f2, "modular-suite/walls/wall_barn_timber.png", rectPts(2.5, 15.0, 14.6, 24.6), true, 0.28);
  // Hayloft railings overlooking open 1F floor
  addPath(f2, "modular-suite/paths/path_rope_post_fence.png", [{ x: 7.2, y: 24.4 }, { x: 7.2, y: 18.8 }, { x: 14.4, y: 18.8 }], 0.28, { blocksScatter: true });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_barn_pulley_hoist_beam.png", 11.2, 18.6, { zOrder: 16 });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_stacked_hay_bale_mound.png", 4.6, 16.8, { zOrder: 14 });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_stacked_hay_bale_mound.png", 4.7, 22.0, { rotationDeg: 65, zOrder: 14 });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_hayloft_wooden_ladder.png", 12.8, 16.2, { zOrder: 15 });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_sleeping_barn_cat.png", 8.8, 16.6, { zOrder: 14 });

  // Gristmill 2F Upper Grain Loft
  addPolyFloor(f2, "modular-suite/terrain/pier_weathered_planks.png", rectPts(33.0, 6.2, 39.8, 13.4), { softness: 0.02 });
  addWall(f2, "modular-suite/walls/wall_chapel_stone.png", rectPts(33.0, 6.2, 39.8, 13.4), true, 0.3);
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_mill_oak_gearworks.png", 35.8, 9.6, { scale: 0.9, zOrder: 14 });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_flour_chute_sacks.png", 34.8, 11.6, { zOrder: 14 });
  addObj(f2, vault, "modular-suite/props/bramblebrook_farm/bf_hayloft_wooden_ladder.png", 38.6, 7.6, { zOrder: 15 });

  // 2F Live Smart Scatter Zones
  addSmartZone(
    f2,
    vault,
    {
      id: "bf-zone-2f-hayloft",
      name: "2F Barn Hayloft Storage",
      polygon: rectPts(2.9, 15.4, 14.2, 18.4),
      assetIds: [
        "modular-suite/props/farm_stable/frm_rect_hay_bale.png",
        "modular-suite/props/farm_stable/frm_round_straw_bale.png",
        "modular-suite/props/farm_stable/frm_horse_saddle.png",
        "modular-suite/props/kitchen/kit_grain_sack.png",
      ],
      seed: 4201,
      layoutMode: "organic",
      minSpacingCells: 1.5,
      autoLights: true,
    },
    f2Siblings,
  );
  addSmartZone(
    f2,
    vault,
    {
      id: "bf-zone-2f-mill-loft",
      name: "2F Gristmill Grain Loft",
      polygon: rectPts(33.4, 6.6, 39.4, 13.0),
      assetIds: [
        "modular-suite/props/kitchen/kit_grain_sack.png",
        "modular-suite/props/market_tailor/mkt_open_grain_barrel.png",
        "modular-suite/props/market_tailor/mkt_tied_burlap_sack.png",
      ],
      seed: 4202,
      layoutMode: "wall_hug",
      minSpacingCells: 1.35,
      autoLights: true,
    },
    f2Siblings,
  );

  addLight(f2, "2F Master Bedroom Lamp", 5.6, 6.2, 5.5, "#FBBF24", 0.78, true);
  addLight(f2, "2F Bunk Loft Candle", 10.6, 6.8, 5.0, "#FBBF24", 0.72, true);
  addLight(f2, "2F Barn Hayloft Lantern", 9.0, 17.2, 6.2, "#F59E0B", 0.76, true);
  addLight(f2, "2F Gristmill Loft Lamp", 36.4, 9.8, 5.2, "#FBBF24", 0.75, true);

  addDmNote(
    f2,
    "Hayloft Loose Floorboard Stash",
    4.7,
    22.0,
    "loot",
    "#9",
    "Beneath a mound of hay bales sits a pry-able pine board (DC 14 Investigation) hiding a runaway tax-collector's leather satchel (85 gp and an unsigned writ).",
    "Sunbeams slice through the slatted barn gable onto towering mounds of sweet-smelling golden hay.",
  );
  addDmNote(
    f2,
    "Overhead Pulley Drop",
    11.2,
    18.6,
    "hazard",
    "#10",
    "Cutting the lashed hemp hoist rope drops a 200 lb hay-bale pallet onto the 1F threshing floor (DC 14 Dex save, 2d8 bludgeoning and restrained).",
    "A heavy oak hoist beam juts over the open hayloft drop, iron pulley taut with coiled hemp rope.",
  );
  addDmNote(
    f2,
    "Grandmother's Spinning Wheel",
    4.1,
    8.8,
    "lore",
    "#11",
    "Spun with silver-fleeced wool from the eastern hills; a fey thread still clings to the spindle and glows faintly blue whenever fey creatures come within 300 ft.",
    "A polished beechwood spinning wheel rests beside a wicker basket of uncarded cream wool.",
  );
  addDmNote(
    f2,
    "Gristmill Upper Hopper Sabotage",
    35.8,
    9.6,
    "secret",
    "#12",
    "An iron wedge painted dark grey is poised to drop into the upper wooden cogwheel teeth—proof the mill jam wasn't an accident.",
    "Flour dust hangs like golden snow in the dim timber loft above the groaning oak gear shaft.",
  );

  // =========================================================================
  // ROOF — THATCH FARMHOUSE, RED-CEDAR BARN & CUPOLA, MOSSY MILL SKYLINE
  // =========================================================================
  fRoof.roofs.push(
    {
      id: uid("rf"),
      name: "Farmhouse Golden Thatch Gable",
      style: "gable",
      assetId: "modular-suite/terrain/harmony/roof_golden_straw_thatch.png",
      points: [
        { x: 2.2, y: 6.5 },
        { x: 14.3, y: 6.5 },
      ],
      widthCells: 9.0,
      overhangCells: 0.45,
      curved: false,
      flipSlope: false,
      ridgeOffset: 0,
      hipInsetRatio: 0.25,
      mansardCrownRatio: 0.35,
      coneFacets: 12,
      sunAngleDeg: 315,
      slopeShade: 0.42,
      ridgeCapStyle: "timber",
      ridgeCapWidthCells: 0.32,
      eaveTrim: true,
      dropShadow: true,
      shadowDistanceCells: 0.85,
      textureScale: 1.0,
      weathering: 0.25,
      opacity: 1,
    },
    {
      id: uid("rf"),
      name: "Grand Barn Weathered Cedar Gable",
      style: "gable",
      assetId: "modular-suite/terrain/harmony/roof_weathered_cedar_shakes.png",
      points: [
        { x: 2.2, y: 19.8 },
        { x: 14.9, y: 19.8 },
      ],
      widthCells: 10.4,
      overhangCells: 0.5,
      curved: false,
      flipSlope: false,
      ridgeOffset: 0,
      hipInsetRatio: 0.25,
      mansardCrownRatio: 0.35,
      coneFacets: 12,
      sunAngleDeg: 315,
      slopeShade: 0.45,
      ridgeCapStyle: "timber",
      ridgeCapWidthCells: 0.36,
      eaveTrim: true,
      dropShadow: true,
      shadowDistanceCells: 0.95,
      textureScale: 1.0,
      weathering: 0.3,
      opacity: 1,
    },
    {
      id: uid("rf"),
      name: "Waterwheel Gristmill Mossy Tile Roof",
      style: "hip",
      assetId: "modular-suite/terrain/harmony/roof_mossy_medieval_clay.png",
      points: [
        { x: 32.8, y: 9.8 },
        { x: 40.0, y: 9.8 },
      ],
      widthCells: 7.8,
      overhangCells: 0.45,
      curved: false,
      flipSlope: false,
      ridgeOffset: 0,
      hipInsetRatio: 0.28,
      mansardCrownRatio: 0.35,
      coneFacets: 12,
      sunAngleDeg: 315,
      slopeShade: 0.44,
      ridgeCapStyle: "clay",
      ridgeCapWidthCells: 0.34,
      eaveTrim: true,
      dropShadow: true,
      shadowDistanceCells: 0.8,
      textureScale: 1.0,
      weathering: 0.38,
      opacity: 1,
    },
  );
  // Crown the Grand Barn Ridge with our custom Red Barn Cupola & Rooster Weathervane!
  addObj(fRoof, vault, "modular-suite/props/bramblebrook_farm/bf_red_barn_cupola_vane.png", 8.5, 19.8, {
    scale: 1.15,
    zOrder: 30,
  });
  addLight(fRoof, "Golden Noon Roof Sunlight", 18.0, 13.5, 24.0, "#FFF3DC", 0.5, false);

  const levels: MapLevel[] = [
    { id: "lv-1f", name: "1F · Homestead, Barn & Millstream", shortCode: "1F", kind: "ground", elevationFt: 0, visible: true },
    { id: "lv-2f", name: "2F · Sleeping Loft, Hayloft & Grain Loft", shortCode: "2F", kind: "upper", elevationFt: 12, visible: false },
    { id: "lv-roof", name: "ROOF · Thatch, Cedar & Cupola Skyline", shortCode: "ROOF", kind: "roof", elevationFt: 24, visible: false },
  ];

  const buildFloorLayers = (lvId: string, code: string, d: FloorData): MapLayer[] => {
    const startVisible = lvId === "lv-1f";
    const out: MapLayer[] = [];
    if (d.terrain.length > 0) {
      out.push({
        id: `ly-${lvId}-terrain`,
        name: `${code} Fields, Yards & Floors`,
        kind: "terrain",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        terrainStrokes: d.terrain,
      });
    }
    if (d.water.length > 0) {
      out.push({
        id: `ly-${lvId}-water`,
        name: `${code} Bramblebrook Millstream`,
        kind: "water",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        waterRegions: d.water,
      });
    }
    if (d.paths.length > 0) {
      out.push({
        id: `ly-${lvId}-paths`,
        name: `${code} Wagon Lanes & Fences`,
        kind: "paths",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        paths: d.paths,
      });
    }
    if (d.walls.length > 0 || d.portals.length > 0) {
      out.push({
        id: `ly-${lvId}-walls`,
        name: `${code} Walls, Barn Doors & Windows`,
        kind: "walls",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        walls: d.walls,
        portals: d.portals,
      });
    }
    if (d.objects.length > 0) {
      out.push({
        id: `ly-${lvId}-objects`,
        name: `${code} Farmstead Props & Livestock`,
        kind: "objects",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        objects: d.objects,
      });
    }
    if (d.scatterZones.length > 0) {
      out.push({
        id: `ly-${lvId}-scatter`,
        name: `${code} Smart Scatter Interiors`,
        kind: "scatter_zone",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        scatterZones: d.scatterZones,
      });
    }
    if (d.roofs.length > 0) {
      out.push({
        id: `ly-${lvId}-roofs`,
        name: `${code} Thatch, Cedar & Tile Roofs`,
        kind: "roofs",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        roofs: d.roofs,
      });
    }
    if (d.lights.length > 0) {
      out.push({
        id: `ly-${lvId}-lights`,
        name: `${code} Hearth & Lantern Lights`,
        kind: "lights",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "add",
        lights: d.lights,
      });
    }
    if (d.dmNotes.length > 0) {
      out.push({
        id: `ly-${lvId}-dm`,
        name: `${code} DM Encounter Pins`,
        kind: "dm_notes",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: true,
        opacity: 1,
        blendMode: "normal",
        dmNotes: d.dmNotes,
      });
    }
    return out;
  };

  return {
    schemaVersion: "1.0.0",
    id: "map-bramblebrook-farm-3f",
    mode: "battlemap",
    meta: {
      title: "Bramblebrook Mill & Homestead (3F)",
      author: "Dice Chaos Compass — Studio Harmony Showcase",
      createdAt: "2026-11-27T09:25:00.000Z",
      updatedAt: "2026-11-27T09:25:00.000Z",
      tags: ["farm", "homestead", "gristmill", "barn", "pastoral", "creek", "livestock", "showcase"],
    },
    canvas: {
      widthCells: 48,
      heightCells: 27,
      ppi: 256,
      baseTerrainAssetId: "modular-suite/terrain/terrain_lush_clover_grass.png",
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
        colorHex: "#E2E8F0",
        opacity: 0.14,
      },
    },
    lighting: {
      enabled: true,
      activePresetId: "golden_harvest_noon",
      ambientColorHex: "#FFF3DC",
      ambientIntensity: 0.88,
      shadowSoftness: 0.55,
      presets: [
        { id: "golden_harvest_noon", name: "Golden Harvest Noon", ambientColorHex: "#FFF3DC", ambientIntensity: 0.88 },
        { id: "amber_sunset_chores", name: "Amber Sunset Chores", ambientColorHex: "#FFD09B", ambientIntensity: 0.72 },
        { id: "harvest_moon_night", name: "Harvest Moon Night", ambientColorHex: "#1C2742", ambientIntensity: 0.36 },
        { id: "autumn_squall", name: "Stormy Autumn Squall", ambientColorHex: "#526278", ambientIntensity: 0.58 },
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
  const doc = buildBramblebrookFarmDocument();
  const outPath = path.resolve("src/data/bramblebrookFarmDoc.json");
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2), "utf8");
  const totalObj = doc.layers.reduce((s, l) => s + (l.objects?.length ?? 0), 0);
  const totalZones = doc.layers.reduce((s, l) => s + (l.scatterZones?.length ?? 0), 0);
  const totalLights = doc.layers.reduce((s, l) => s + (l.lights?.length ?? 0), 0);
  const totalNotes = doc.layers.reduce((s, l) => s + (l.dmNotes?.length ?? 0), 0);
  console.log(`Built Bramblebrook Mill & Homestead -> ${outPath}`);
  console.log(`  Objects: ${totalObj} | Scatter Zones: ${totalZones} | Lights: ${totalLights} | DM Notes: ${totalNotes}`);
}

main();
