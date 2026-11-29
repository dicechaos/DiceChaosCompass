/**
 * Dice Chaos Compass — Multi-Pass Art-Directed Builder for:
 *   "Harvest-Hollow Manor & Feast Grounds" ("A Nightmare Before Thanksgiving")
 *
 * Target: 48×27 cells · 55" 4K Tabletop LCD (exact 1.00" physical mini scale, 256 PPI master)
 * Levels: B1 (Cider Vault, Root Larder & Holiday-Door Gravy Crypt)
 *         1F (Foggy Pumpkin Courtyard, Bakehouse, Foyer, Study, Grand Banquet Hall, Scullery & Graveyard Garden)
 *         2F (Crooked Guest Bedrooms, Pilgrim Parlor, Dumbwaiter & Banquet Overlook Balcony)
 *         ROOF (Burtonesque Charcoal Mansard, Burgundy Slate, Turret Cones & Bakehouse Cedar Shakes)
 *
 * Usage: node scripts/build_harvest_hollow_map.ts
 */

import fs from "node:fs";
import path from "node:path";
import type {
  CaveDungeonSystem,
  DcMapDocument,
  DmNotePin,
  LightNode,
  MapLayer,
  MapLevel,
  ObjectStamp,
  Point2D,
  PortalNode,
  RgbRecolor,
  RoofStructure,
  SplinePath,
  TerrainStroke,
  WallSegment,
} from "../src/types/map.ts";

const DEFAULT_RECOLOR: RgbRecolor = {
  enabled: false,
  mode: "auto",
  tintHex: "#C93B3B",
  strength: 0.9,
  brightness: 1.0,
  saturation: 1.0,
};

function recolorTint(
  tintHex: string,
  strength = 0.85,
  brightness = 1.0,
  saturation = 1.0,
  mode: RgbRecolor["mode"] = "auto",
): RgbRecolor {
  return { enabled: true, mode, tintHex, strength, brightness, saturation };
}

function recolorGrade(brightness: number, saturation = 1.0, tintHex = "#808080", strength = 0): RgbRecolor {
  return { enabled: true, mode: "full", tintHex, strength, brightness, saturation };
}

let seq = 0;
const uid = (prefix: string) => `${prefix}-${++seq}`;

function rectPts(x0: number, y0: number, x1: number, y1: number): Point2D[] {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

function mkPolyFill(
  assetId: string,
  points: Point2D[],
  opts?: {
    opacity?: number;
    softness?: number;
    textureScale?: number;
    rotationDeg?: number;
    slopeShade?: number;
    segmentCurves?: Array<number | null>;
    holes?: Point2D[][];
    recolor?: RgbRecolor;
    id?: string;
  },
): TerrainStroke {
  return {
    id: opts?.id ?? uid("tf"),
    assetId,
    points,
    radiusCells: 1.5,
    opacity: opts?.opacity ?? 1,
    softness: opts?.softness ?? 0.04,
    shape: "polygon",
    textureScale: opts?.textureScale ?? 1.0,
    rotationDeg: opts?.rotationDeg ?? 0,
    slopeShade: opts?.slopeShade ?? 0,
    segmentCurves: opts?.segmentCurves,
    holes: opts?.holes,
    recolor: opts?.recolor,
  };
}

function mkBrush(
  assetId: string,
  points: Point2D[],
  radiusCells: number,
  opts?: {
    opacity?: number;
    softness?: number;
    textureScale?: number;
    recolor?: RgbRecolor;
    id?: string;
  },
): TerrainStroke {
  return {
    id: opts?.id ?? uid("tb"),
    assetId,
    points,
    radiusCells,
    opacity: opts?.opacity ?? 0.72,
    softness: opts?.softness ?? 0.78,
    continuous: true,
    shape: "brush",
    textureScale: opts?.textureScale ?? 1.0,
    recolor: opts?.recolor,
  };
}

function mkProp(
  assetId: string,
  x: number,
  y: number,
  w: number,
  h?: number,
  opts?: {
    rotDeg?: number;
    z?: number;
    shadow?: boolean;
    opacity?: number;
    flipX?: boolean;
    flipY?: boolean;
    recolor?: RgbRecolor;
    tintHex?: string;
    tintStrength?: number;
    id?: string;
  },
): ObjectStamp {
  const rec =
    opts?.recolor ??
    (opts?.tintHex
      ? recolorTint(opts.tintHex, opts.tintStrength ?? 0.85)
      : { ...DEFAULT_RECOLOR });
  return {
    id: opts?.id ?? uid("obj"),
    assetId,
    x,
    y,
    widthCells: w,
    heightCells: h ?? w,
    rotationRad: ((opts?.rotDeg ?? 0) * Math.PI) / 180,
    flipX: opts?.flipX ?? false,
    flipY: opts?.flipY ?? false,
    opacity: opts?.opacity ?? 1,
    castsShadow: opts?.shadow ?? true,
    locked: false,
    recolor: rec,
    zOrder: opts?.z ?? 20,
  };
}

function mkWall(
  assetId: string,
  points: Point2D[],
  opts?: {
    closed?: boolean;
    curved?: boolean;
    segmentCurves?: Array<number | null>;
    thickness?: number;
    blocksLight?: boolean;
    recolor?: RgbRecolor;
    id?: string;
  },
): WallSegment {
  return {
    id: opts?.id ?? uid("w"),
    assetId,
    points,
    closed: opts?.closed ?? false,
    curved: opts?.curved ?? false,
    segmentCurves: opts?.segmentCurves,
    thicknessCells: opts?.thickness ?? 0.36,
    blocksLight: opts?.blocksLight ?? true,
    recolor: opts?.recolor,
  };
}

function mkPortal(
  assetId: string,
  kind: PortalNode["kind"],
  x: number,
  y: number,
  widthCells: number,
  rotDeg: number,
  opts?: {
    wallId?: string;
    closed?: boolean;
    locked?: boolean;
    blocksLightWhenClosed?: boolean;
    swingInvert?: boolean;
    hingeFlip?: boolean;
    recolor?: RgbRecolor;
    id?: string;
  },
): PortalNode {
  return {
    id: opts?.id ?? uid("p"),
    assetId,
    kind,
    wallId: opts?.wallId,
    x,
    y,
    rotationRad: (rotDeg * Math.PI) / 180,
    widthCells,
    closed: opts?.closed ?? true,
    locked: opts?.locked ?? false,
    blocksLightWhenClosed: opts?.blocksLightWhenClosed ?? kind !== "window",
    swingInvert: opts?.swingInvert,
    hingeFlip: opts?.hingeFlip,
    recolor: opts?.recolor,
  };
}

function mkPath(
  assetId: string,
  points: Point2D[],
  widthCells: number,
  opts?: {
    curved?: boolean;
    segmentCurves?: Array<number | null>;
    opacity?: number;
    taperEnds?: boolean;
    fadeEnds?: boolean;
    flipSide?: boolean;
    recolor?: RgbRecolor;
    id?: string;
  },
): SplinePath {
  return {
    id: opts?.id ?? uid("pth"),
    assetId,
    points,
    widthCells,
    curved: opts?.curved ?? true,
    segmentCurves: opts?.segmentCurves,
    flipSide: opts?.flipSide,
    taperEnds: opts?.taperEnds ?? false,
    fadeEnds: opts?.fadeEnds ?? false,
    opacity: opts?.opacity ?? 1,
    blocksScatter: true,
    recolor: opts?.recolor,
  };
}

function mkLight(
  name: string,
  x: number,
  y: number,
  radiusCells: number,
  colorHex: string,
  intensity = 1.0,
  opts?: {
    castShadows?: boolean;
    coneAngleDeg?: number;
    dirDeg?: number;
    flicker?: boolean;
    id?: string;
  },
): LightNode {
  return {
    id: opts?.id ?? uid("lgt"),
    name,
    x,
    y,
    radiusCells,
    intensity,
    colorHex,
    castShadows: opts?.castShadows ?? true,
    coneAngleDeg: opts?.coneAngleDeg ?? 360,
    directionRad: ((opts?.dirDeg ?? 0) * Math.PI) / 180,
    flicker: opts?.flicker ?? false,
  };
}

function mkNote(
  x: number,
  y: number,
  badge: DmNotePin["badge"],
  title: string,
  body: string,
  opts?: { colorHex?: string; pinNumber?: number; readAloud?: string },
): DmNotePin {
  const defaultColors: Record<DmNotePin["badge"], string> = {
    NOTE: "#F59E0B",
    SECRET: "#A855F7",
    TRAP: "#EF4444",
    HAZARD: "#10B981",
    AMBUSH: "#F97316",
    TREASURE: "#EAB308",
    NPC: "#38BDF8",
    LORE: "#60A5FA",
  };
  return {
    id: uid("dm"),
    x,
    y,
    ...(opts?.pinNumber !== undefined ? { pinNumber: opts.pinNumber } : {}),
    badge,
    title,
    body,
    ...(opts?.readAloud ? { readAloud: opts.readAloud } : {}),
    colorHex: opts?.colorHex ?? defaultColors[badge],
  };
}

// ===========================================================================
// ASSET ID CONSTANTS (All verified against bundled CC0 manifests!)
// ===========================================================================
const HN = {
  turkey: "modular-suite/props/harvest_nightmare/hn_cursed_roast_turkey_centerpiece.png",
  pumpkinPie: "modular-suite/props/harvest_nightmare/hn_pumpkin_pie_feast_platter.png",
  mashedPotato: "modular-suite/props/harvest_nightmare/hn_mashed_potato_gravy_volcano.png",
  stuffing: "modular-suite/props/harvest_nightmare/hn_stuffing_casserole_dish.png",
  jackCluster: "modular-suite/props/harvest_nightmare/hn_jackolantern_cluster_lit.png",
  jackSingle: "modular-suite/props/harvest_nightmare/hn_jackolantern_single_grim.png",
  cornucopia: "modular-suite/props/harvest_nightmare/hn_twisted_cornucopia_spill.png",
  gourdBasket: "modular-suite/props/harvest_nightmare/hn_gourd_squash_basket.png",
  gravyCauldron: "modular-suite/props/harvest_nightmare/hn_bubbling_gravy_cauldron.png",
  cranberryFountain: "modular-suite/props/harvest_nightmare/hn_cranberry_ritual_fountain.png",
  holidayPortal: "modular-suite/props/harvest_nightmare/hn_holiday_tree_portal_door.png",
  scarecrow: "modular-suite/props/harvest_nightmare/hn_crooked_scarecrow_post.png",
  wreathArch: "modular-suite/props/harvest_nightmare/hn_autumn_wreath_arch.png",
  cornSheaf: "modular-suite/props/harvest_nightmare/hn_harvest_sheaf_cornstalks.png",
  feathers: "modular-suite/props/harvest_nightmare/hn_burnt_feather_scatter.png",
  spiralRug: "modular-suite/props/harvest_nightmare/hn_spiral_nightmare_rug.png",
  // Wave 2 Harmonized Polish Assets (12 props)
  pumpkinPatch: "modular-suite/props/harvest_nightmare/hn_lush_pumpkin_patch_bed.png",
  ironLanternPost: "modular-suite/props/harvest_nightmare/hn_crooked_iron_lantern_post.png",
  ciderCart: "modular-suite/props/harvest_nightmare/hn_harvest_cider_cart.png",
  leafWhirl: "modular-suite/props/harvest_nightmare/hn_autumn_leaf_whirl_decal.png",
  spilledBanquet: "modular-suite/props/harvest_nightmare/hn_spilled_banquet_chaos.png",
  pieRack: "modular-suite/props/harvest_nightmare/hn_pie_cooling_rack_loaded.png",
  carvingCart: "modular-suite/props/harvest_nightmare/hn_carving_station_cart.png",
  invitations: "modular-suite/props/harvest_nightmare/hn_gourdlord_wax_invitations.png",
  skullConsole: "modular-suite/props/harvest_nightmare/hn_gothic_skull_candelabra_table.png",
  pilgrimCoatRack: "modular-suite/props/harvest_nightmare/hn_pilgrim_hat_coat_rack.png",
  gravyPuddle: "modular-suite/props/harvest_nightmare/hn_gravy_slime_puddle_glow.png",
  gargoylePerch: "modular-suite/props/harvest_nightmare/hn_rooftop_gargoyle_crow_perch.png",
  // Modular Splits Showcase Pieces (individually editable bare bases & loose sub-props!)
  crowPerched: "modular-suite/props/harvest_nightmare/hn_part_black_crow_perched.png",
  crowWings: "modular-suite/props/harvest_nightmare/hn_part_black_crow_wings.png",
  gourdWarty: "modular-suite/props/harvest_nightmare/hn_part_gourd_warty_green.png",
  gourdCushaw: "modular-suite/props/harvest_nightmare/hn_part_gourd_striped_cushaw.png",
  pumpkinGhost: "modular-suite/props/harvest_nightmare/hn_part_pumpkin_ghost_white.png",
  applesPile: "modular-suite/props/harvest_nightmare/hn_part_ruby_apples_pile.png",
  jackGrinA: "modular-suite/props/harvest_nightmare/hn_part_jackolantern_grin_a.png",
  jackSmirkB: "modular-suite/props/harvest_nightmare/hn_part_jackolantern_smirk_b.png",
  jackWideC: "modular-suite/props/harvest_nightmare/hn_part_jackolantern_wide_c.png",
  vineCurl: "modular-suite/props/harvest_nightmare/hn_part_pumpkin_vine_curl.png",
  pieSlice: "modular-suite/props/harvest_nightmare/hn_part_pumpkin_pie_slice.png",
  gravyBoat: "modular-suite/props/harvest_nightmare/hn_part_silver_gravy_boat.png",
  cranberryBowl: "modular-suite/props/harvest_nightmare/hn_part_cranberry_sauce_bowl.png",
  forkNapkin: "modular-suite/props/harvest_nightmare/hn_part_carving_fork_napkin.png",
  pilgrimHat: "modular-suite/props/harvest_nightmare/hn_part_pilgrim_buckled_hat.png",
  crackedPlate: "modular-suite/props/harvest_nightmare/hn_part_cracked_porcelain_plate.png",
  spilledGoblet: "modular-suite/props/harvest_nightmare/hn_part_spilled_goblet_cranberry.png",
  inviteSingle: "modular-suite/props/harvest_nightmare/hn_part_wax_sealed_invitation_single.png",
  inkwellQuill: "modular-suite/props/harvest_nightmare/hn_part_inkwell_crow_quill.png",
  singleFeather: "modular-suite/props/harvest_nightmare/hn_part_single_turkey_feather.png",
  leafTrio: "modular-suite/props/harvest_nightmare/hn_part_autumn_leaf_trio.png",
  kitBareBoard: "modular-suite/props/kitchen/kit_bare_chopping_board.png",
  kitChefKnife: "modular-suite/props/kitchen/kit_part_chef_carving_knife.png",
  kitCleaver: "modular-suite/props/kitchen/kit_part_butcher_cleaver.png",
} as const;

const WTH = {
  leavesCurb: "modular-suite/props/weathering_overlays/wth_autumn_leaves_curb_drift.png",
  cobweb: "modular-suite/props/weathering_overlays/wth_obj_cobweb_dust_corner.png",
  soot: "modular-suite/props/weathering_overlays/wth_obj_soot_smudge_cap.png",
  puddle: "modular-suite/props/weathering_overlays/wth_puddle_rain_film_sheen.png",
  cracks: "modular-suite/props/weathering_overlays/wth_tar_cobble_crack_network.png",
  mossFilm: "modular-suite/props/weathering_overlays/wth_damp_lichen_moss_film.png",
  curbMoss: "modular-suite/props/weathering_overlays/wth_curb_moss_weed_tufts.png",
  cinder: "modular-suite/props/weathering_overlays/wth_street_grit_cinder_scatter.png",
  grime: "modular-suite/props/weathering_overlays/wth_colorable_grime_wash.png",
  drip: "modular-suite/props/weathering_overlays/wth_colorable_drip_stain.png",
  dustVeil: "modular-suite/props/weathering_overlays/wth_obj_dust_film_veil.png",
  ichor: "core-fantasy/colorable/ichor_splatter_colorable.png",
} as const;

// ===========================================================================
// LEVEL 1F — FOGGY PUMPKIN COURTYARD, BAKEHOUSE, MANOR & GRAVEYARD GARDEN
// ===========================================================================
function build1F(): MapLayer[] {
  const lv = "lvl-1f";

  // --- PASS 1: Layered Autumn Terrains & Interior Floors ---
  const terrainStrokes: TerrainStroke[] = [
    // Rich autumn courtyard soil / mossy dark grass wash over cobble base
    mkPolyFill("modular-suite/terrain/graveyard_moss_grass.png", rectPts(0, 0, 48, 27), {
      opacity: 0.92,
      softness: 0,
      textureScale: 1.15,
      recolor: recolorGrade(0.84, 0.92),
    }),
    // Heavy autumn leaf litter drifts across NW, SW, and East perimeter trees
    mkBrush("core-fantasy/terrain/autumn_leaf_litter.png", [
      { x: 1.5, y: 1.5 }, { x: 8, y: 1.5 }, { x: 15, y: 1.8 }, { x: 1.8, y: 12 }, { x: 2.5, y: 24 },
    ], 3.4, { opacity: 0.88, softness: 0.85 }),
    mkBrush("core-fantasy/terrain/autumn_leaf_litter.png", [
      { x: 45.5, y: 2.0 }, { x: 46.2, y: 12.0 }, { x: 45.5, y: 24.5 }, { x: 37.5, y: 25.5 },
    ], 3.2, { opacity: 0.84, softness: 0.85 }),
    mkBrush("core-fantasy/terrain/autumn_leaf_litter.png", [
      { x: 12.5, y: 23.5 }, { x: 18, y: 25.5 }, { x: 32, y: 25.6 },
    ], 2.5, { opacity: 0.78, softness: 0.85 }),
    // Winding wet cobblestone carriage drive from South-West Gate -> Wishing Well -> Manor Front Doors & Bakehouse
    mkBrush("terrain/berlin_wet_cobble.png", [
      { x: 6.8, y: 26.8 },
      { x: 7.4, y: 23.0 },
      { x: 9.2, y: 19.6 },
      { x: 11.4, y: 16.0 },
      { x: 13.0, y: 12.4 },
      { x: 15.8, y: 11.8 },
    ], 2.1, { opacity: 0.96, softness: 0.45 }),
    // Cobble plaza ring around Courtyard Wishing Well
    mkBrush("terrain/granite_cobblestone.png", [
      { x: 9.2, y: 15.8 },
    ], 2.6, { opacity: 0.92, softness: 0.48 }),
    // Cobble spur from Well North to Bakehouse South door & East door (earthy mossy stone — no pale chalk!)
    mkBrush("core-fantasy/terrain/crypt_mossy_cobble.png", [
      { x: 9.2, y: 13.6 },
      { x: 8.6, y: 10.6 },
      { x: 13.6, y: 9.8 },
      { x: 14.2, y: 6.2 },
    ], 1.45, { opacity: 0.9, softness: 0.55, recolor: recolorGrade(0.84, 0.92) }),
    // Muddy pumpkin-patch garden earth around West Scarecrow & Vines
    mkBrush("core-fantasy/terrain/muddy_mire.png", [
      { x: 3.6, y: 12.2 },
      { x: 4.5, y: 15.2 },
      { x: 3.4, y: 18.2 },
    ], 2.2, { opacity: 0.78, softness: 0.82 }),
    // Straw spill under overturned harvest wagon
    mkBrush("modular-suite/terrain/barn_straw_earth.png", [
      { x: 4.2, y: 21.0 },
      { x: 5.5, y: 21.8 },
    ], 1.9, { opacity: 0.85, softness: 0.72 }),
    // East Graveyard-Edge Herb Garden brick patio & earthy stone paths around Cranberry Fountain
    mkBrush("modular-suite/terrain/garden_brick_patio.png", [
      { x: 41.2, y: 20.0 },
    ], 2.9, { opacity: 0.92, softness: 0.35, recolor: recolorGrade(0.84, 0.95) }),
    mkBrush("core-fantasy/terrain/dirt_trail_earth.png", [
      { x: 35.6, y: 19.6 },
      { x: 38.5, y: 20.0 },
      { x: 41.2, y: 16.8 },
      { x: 43.8, y: 11.4 },
    ], 1.3, { opacity: 0.86, softness: 0.62, recolor: recolorGrade(0.76, 0.9) }),

    // --- INTERIOR FLOORS (Crisp polygon room fills) ---
    // Bakehouse (x=2.5..13.0, y=2.5..9.5) — warm terracotta bakehouse tile
    mkPolyFill("modular-suite/terrain/bakery_terracotta_tile.png", rectPts(2.5, 2.5, 13.0, 9.5), {
      opacity: 1,
      softness: 0.02,
      textureScale: 0.95,
    }),
    // Study & Conservatory NW Wing (x=16.0..24.5, y=3.0..9.0, curved north turret bay!)
    mkPolyFill(
      "modular-suite/terrain/funeral_dark_parquet.png",
      [
        { x: 16.0, y: 3.0 },
        { x: 20.5, y: 3.0 },
        { x: 24.5, y: 3.0 },
        { x: 24.5, y: 9.0 },
        { x: 16.0, y: 9.0 },
      ],
      {
        opacity: 1,
        softness: 0.02,
        segmentCurves: [-1.15, null, null, null, null],
      },
    ),
    // Grand Foyer & Coat Vestibule (x=16.0..24.5, y=9.0..14.5) — gothic checkered marble!
    mkPolyFill("core-fantasy/terrain/mansion_checkered_marble.png", rectPts(16.0, 9.0, 24.5, 14.5), {
      opacity: 1,
      softness: 0.02,
      textureScale: 0.9,
      recolor: recolorGrade(0.92, 0.88),
    }),
    // Grand Banquet Hall (x=16.0..35.0, y=14.5..24.0 + OUTWARD curved South Gothic Bay Window!)
    mkPolyFill(
      "terrain/herringbone_parquet.png",
      [
        { x: 16.0, y: 14.5 },
        { x: 35.0, y: 14.5 },
        { x: 35.0, y: 24.0 },
        { x: 29.0, y: 24.0 },
        { x: 22.0, y: 24.0 },
        { x: 16.0, y: 24.0 },
      ],
      {
        opacity: 1,
        softness: 0.02,
        segmentCurves: [null, null, null, -1.85, null, null],
        recolor: recolorGrade(0.86, 1.05),
      },
    ),
    // Main Hearth Kitchen (x=24.5..35.0, y=3.0..14.5) — checkerboard tavern/kitchen stone tile
    mkPolyFill("modular-suite/terrain/tavern_checker_tile.png", rectPts(24.5, 3.0, 35.0, 14.5), {
      opacity: 1,
      softness: 0.02,
      textureScale: 0.9,
      recolor: recolorGrade(0.9, 0.92),
    }),
    // Butcher's Scullery & Cellar Vestibule (x=35.0..43.5, y=3.0..14.5) — dark flagstone
    mkPolyFill("core-fantasy/terrain/dungeon_flagstone.png", rectPts(35.0, 3.0, 43.5, 14.5), {
      opacity: 1,
      softness: 0.02,
      textureScale: 1.0,
      recolor: recolorGrade(0.88, 0.95),
    }),
  ];

  // --- PATHS: Crimson Runners, Wagon Ruts, Golden Autumn Ivy, Stairs & Chains ---
  const paths: SplinePath[] = [
    // Wagon wheel ruts curving through South-West Gate past overturned cart
    mkPath("core-fantasy/paths/wagon_wheel_ruts.png", [
      { x: 6.5, y: 26.9 },
      { x: 6.9, y: 23.6 },
      { x: 5.3, y: 21.3 },
    ], 1.45, { opacity: 0.72, fadeEnds: true }),
    // Grand Crimson Banquet Carpet running from Foyer through Grand Banquet Hall
    mkPath("core-fantasy/paths/royal_crimson_runner.png", [
      { x: 16.4, y: 11.8 },
      { x: 20.5, y: 11.8 },
      { x: 20.5, y: 19.2 },
      { x: 33.6, y: 19.2 },
    ], 2.2, { curved: false, opacity: 0.95 }),
    // Grand Crimson Staircase ascending 1F Foyer -> 2F Landing (x=18.2..23.2, y=10.2)
    mkPath("modular-suite/paths/harmony/path_stairs_crimson_carpet.png", [
      { x: 18.4, y: 10.3 },
      { x: 23.2, y: 10.3 },
    ], 2.2, { curved: false }),
    // Stone Cellar Stair Descent in Scullery (x=37.6..41.2, y=5.5) -> B1 Cider Vault
    mkPath("core-fantasy/paths/stone_dungeon_stairs.png", [
      { x: 37.6, y: 5.5 },
      { x: 41.2, y: 5.5 },
    ], 2.0, { curved: false }),
    // Golden Autumn Ivy creeping along Manor Exterior & Bakehouse Walls
    mkPath("modular-suite/paths/harmony/path_golden_ivy_autumn.png", [
      { x: 15.8, y: 4.5 },
      { x: 15.8, y: 8.8 },
    ], 0.85, { opacity: 0.92, taperEnds: true }),
    mkPath("modular-suite/paths/harmony/path_golden_ivy_autumn.png", [
      { x: 35.2, y: 15.2 },
      { x: 35.2, y: 22.8 },
    ], 0.9, { opacity: 0.92, taperEnds: true }),
    mkPath("modular-suite/paths/harmony/path_golden_ivy_autumn.png", [
      { x: 2.4, y: 3.5 },
      { x: 2.4, y: 8.8 },
    ], 0.8, { opacity: 0.88, taperEnds: true }),
    // Stepping stone path through East Graveyard-Edge Garden to Cranberry Fountain
    mkPath("core-fantasy/paths/forest_stepping_stones.png", [
      { x: 35.4, y: 19.2 },
      { x: 38.2, y: 19.8 },
      { x: 41.2, y: 17.5 },
      { x: 41.2, y: 15.6 },
    ], 1.15, { opacity: 0.9 }),
    // Iron Chains wrapped around the Outdoor Cellar Storm Bulkhead
    mkPath("core-fantasy/paths/dungeon_iron_chains.png", [
      { x: 40.0, y: 15.0 },
      { x: 41.2, y: 15.6 },
      { x: 42.3, y: 15.1 },
    ], 0.45, { opacity: 0.92 }),
    // Golden autumn ivy weaving along North stone walls & garden hedges (replaces stiff horizontal berm!)
    mkPath("modular-suite/paths/harmony/path_golden_ivy_autumn.png", [
      { x: 25.2, y: 2.8 },
      { x: 34.5, y: 2.8 },
      { x: 43.0, y: 2.8 },
    ], 0.85, { opacity: 0.9, taperEnds: true }),
  ];

  // --- WALLS & PORTALS (Burtonesque Curved Bay Windows + Crooked Wrought-Iron Estate Fencing) ---
  const manorWall = "modular-suite/walls/harmony/wall_victorian_soot_brick.png";
  const interiorWall = "core-fantasy/walls/mansion_wainscot_wall.png";
  const bakeWall = "modular-suite/walls/wall_bakery_brick.png";
  const ironFence = "modular-suite/walls/wall_cemetery_iron.png";

  const walls: WallSegment[] = [
    // 1. Main Manor Outer Shell (with curved NW Study Turret & sweeping OUTWARD South Banquet Bay!)
    mkWall(
      manorWall,
      [
        { x: 16.0, y: 3.0 },  // 0: NW turret west corner
        { x: 20.5, y: 3.0 },  // 1: NW turret east join (edge 0->1 bulges -1.15 North!)
        { x: 43.5, y: 3.0 },  // 2: NE Scullery corner
        { x: 43.5, y: 14.5 }, // 3: SE Scullery corner
        { x: 35.0, y: 14.5 }, // 4: East Banquet step-in
        { x: 35.0, y: 24.0 }, // 5: SE Banquet corner
        { x: 29.0, y: 24.0 }, // 6: South Bay east shoulder
        { x: 22.0, y: 24.0 }, // 7: South Bay west shoulder (edge 6->7 bulges -1.85 OUTWARD South!)
        { x: 16.0, y: 24.0 }, // 8: SW Banquet corner
      ],
      {
        id: "w-1f-manor-outer",
        closed: true,
        thickness: 0.44,
        segmentCurves: [-1.15, null, null, null, null, null, -1.85, null, null],
      },
    ),
    // 2. Interior Manor Partitions
    mkWall(interiorWall, [{ x: 16.0, y: 9.0 }, { x: 24.5, y: 9.0 }], { id: "w-1f-study-foyer", thickness: 0.3 }),
    mkWall(interiorWall, [{ x: 24.5, y: 3.0 }, { x: 24.5, y: 14.5 }], { id: "w-1f-west-kitchen", thickness: 0.32 }),
    mkWall(interiorWall, [{ x: 16.0, y: 14.5 }, { x: 35.0, y: 14.5 }], { id: "w-1f-hall-north", thickness: 0.34 }),
    mkWall(interiorWall, [{ x: 35.0, y: 3.0 }, { x: 35.0, y: 14.5 }], { id: "w-1f-kitchen-scullery", thickness: 0.32 }),
    // Cellar Stairwell enclosure inside Scullery (x=37.2..41.8, y=4.0..7.2)
    mkWall(manorWall, [
      { x: 37.2, y: 7.2 },
      { x: 41.8, y: 7.2 },
      { x: 41.8, y: 4.0 },
      { x: 37.2, y: 4.0 },
    ], { id: "w-1f-cellar-stair", thickness: 0.28 }),
    // Dumbwaiter Shaft Enclosure (x=29.1..30.5, y=11.5..12.9) — exact alignment on 2F, 1F, B1!
    mkWall("walls/jugendstil_iron_balustrade.png", rectPts(29.1, 11.5, 30.5, 12.9), {
      id: "w-1f-dumbwaiter",
      closed: true,
      thickness: 0.18,
      blocksLight: false,
    }),

    // 3. Bakehouse Outbuilding (x=2.5..13.0, y=2.5..9.5)
    mkWall(bakeWall, rectPts(2.5, 2.5, 13.0, 9.5), {
      id: "w-1f-bakehouse",
      closed: true,
      thickness: 0.38,
    }),

    // 4. Crooked Wrought-Iron Perimeter Estate Fencing (West, South, East) with gentle Burtonesque curve!
    mkWall(
      ironFence,
      [
        { x: 1.0, y: 11.5 },
        { x: 1.0, y: 25.8 },
        { x: 15.5, y: 25.8 },
      ],
      {
        id: "w-1f-fence-sw",
        thickness: 0.24,
        blocksLight: false,
        segmentCurves: [-0.55, 0.45],
      },
    ),
    mkWall(
      ironFence,
      [
        { x: 35.5, y: 25.8 },
        { x: 46.8, y: 25.8 },
        { x: 46.8, y: 14.5 },
      ],
      {
        id: "w-1f-fence-se",
        thickness: 0.24,
        blocksLight: false,
        segmentCurves: [0.5, -0.45],
      },
    ),
    // Autumn Hedgerow dividing East Graveyard Garden from North Service Yard
    mkWall("core-fantasy/walls/estate_hedgerow_wall.png", [
      { x: 43.5, y: 14.5 },
      { x: 46.8, y: 14.5 },
    ], { id: "w-1f-east-hedge", thickness: 0.55, blocksLight: false }),
  ];

  const portals: PortalNode[] = [
    // South-West Estate Iron Gate (curving fence entrance)
    mkPortal("modular-suite/portals/harmony/gate_cemetery_mossy_iron.png", "gate", 6.8, 26.0, 2.6, 0, {
      wallId: "w-1f-fence-sw",
      closed: false,
    }),
    // Manor Grand Front Double Door (West Foyer)
    mkPortal("modular-suite/portals/harmony/door_gothic_cathedral_oak.png", "door", 16.0, 11.8, 2.2, 90, {
      wallId: "w-1f-manor-outer",
      closed: true,
    }),
    // Manor West Banquet Terrace Doors
    mkPortal("modular-suite/portals/harmony/door_grunderzeit_double_glass.png", "door", 16.0, 19.2, 2.0, 90, {
      wallId: "w-1f-manor-outer",
      closed: true,
    }),
    // Foyer -> Grand Banquet Hall Open Stone Arch (seated flush in jambs!)
    mkPortal("modular-suite/portals/harmony/arch_gothic_stone_open.png", "door", 20.5, 14.5, 2.6, 0, {
      wallId: "w-1f-hall-north",
      closed: true,
      blocksLightWhenClosed: false,
    }),
    // Study -> Foyer Carved Walnut Door
    mkPortal("modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 20.2, 9.0, 1.6, 0, {
      wallId: "w-1f-study-foyer",
      closed: true,
    }),
    // Study -> Kitchen SECRET BOOKCASE DOOR!
    mkPortal("modular-suite/portals/harmony/door_secret_library_walnut.png", "door", 24.5, 6.2, 1.5, 90, {
      wallId: "w-1f-west-kitchen",
      closed: true,
      locked: true,
    }),
    // Foyer -> Kitchen Service Door
    mkPortal("modular-suite/portals/harmony/door_tavern_heavy_plank.png", "door", 24.5, 12.2, 1.5, 90, {
      wallId: "w-1f-west-kitchen",
      closed: true,
    }),
    // Kitchen -> Banquet Hall Swinging Serving Door
    mkPortal("modular-suite/portals/harmony/door_tavern_batwing_dark.png", "door", 28.0, 14.5, 1.8, 0, {
      wallId: "w-1f-hall-north",
      closed: true,
    }),
    // Kitchen -> Scullery Door
    mkPortal("modular-suite/portals/harmony/door_tavern_heavy_plank.png", "door", 35.0, 10.8, 1.6, 90, {
      wallId: "w-1f-kitchen-scullery",
      closed: true,
    }),
    // Scullery -> B1 Cellar Stair Reinforced Oak Door
    mkPortal("modular-suite/portals/harmony/door_dungeon_oak_reinforced.png", "door", 37.2, 5.5, 1.5, 90, {
      wallId: "w-1f-cellar-stair",
      closed: true,
      locked: true,
    }),
    // Scullery Back Garden Door (East)
    mkPortal("modular-suite/portals/harmony/door_cottage_sage_dutch.png", "door", 43.5, 11.4, 1.6, 90, {
      wallId: "w-1f-manor-outer",
      closed: true,
    }),
    // East Garden Door from Banquet Hall? No, East Wall of Banquet Hall has Hearth + Tall Windows!
    // Stained Glass Windows along Sweeping Curved South Banquet Bay!
    mkPortal("modular-suite/portals/harmony/win_cathedral_shattered_stained.png", "window", 25.5, 25.85, 2.2, 0, {
      wallId: "w-1f-manor-outer",
    }),
    mkPortal("modular-suite/portals/portal_stained_lancet.png", "window", 19.0, 24.0, 1.8, 0, {
      wallId: "w-1f-manor-outer",
    }),
    mkPortal("modular-suite/portals/portal_stained_lancet.png", "window", 32.0, 24.0, 1.8, 0, {
      wallId: "w-1f-manor-outer",
    }),
    // East Banquet Hall flanking windows
    mkPortal("modular-suite/portals/portal_stained_lancet.png", "window", 35.0, 16.5, 1.6, 90, {
      wallId: "w-1f-manor-outer",
    }),
    mkPortal("modular-suite/portals/portal_stained_lancet.png", "window", 35.0, 22.0, 1.6, 90, {
      wallId: "w-1f-manor-outer",
    }),
    // North Kitchen & Study Windows
    mkPortal("core-fantasy/portals/mansion_mullion_window.png", "window", 18.2, 1.9, 1.8, 0, {
      wallId: "w-1f-manor-outer",
    }),
    mkPortal("core-fantasy/portals/mansion_mullion_window.png", "window", 28.5, 3.0, 1.8, 0, {
      wallId: "w-1f-manor-outer",
    }),
    mkPortal("core-fantasy/portals/mansion_mullion_window.png", "window", 39.5, 3.0, 1.6, 0, {
      wallId: "w-1f-manor-outer",
    }),
    // Bakehouse Doors & Warm Display Window (seated flush in brick wall!)
    mkPortal("modular-suite/portals/harmony/door_bakery_warm_oak_glass.png", "door", 8.6, 9.5, 1.8, 0, {
      wallId: "w-1f-bakehouse",
      closed: true,
      blocksLightWhenClosed: false,
    }),
    mkPortal("modular-suite/portals/harmony/door_cottage_painted_red.png", "door", 13.0, 6.2, 1.5, 90, {
      wallId: "w-1f-bakehouse",
      closed: true,
    }),
    mkPortal("modular-suite/portals/portal_bakery_window.png", "window", 5.5, 9.5, 2.0, 0, {
      wallId: "w-1f-bakehouse",
    }),
    mkPortal("modular-suite/portals/portal_bakery_window.png", "window", 8.0, 2.5, 1.8, 0, {
      wallId: "w-1f-bakehouse",
    }),
    // Outdoor Chained Storm Bulkhead Hatch in East Garden -> B1 Cider Vault
    mkPortal("modular-suite/portals/harmony/hatch_oak_cellar_bulkhead.png", "hatch", 41.2, 15.5, 1.8, 0, {
      closed: true,
      locked: true,
    }),
  ];

  // --- PASS 2, 3 & 4: MACRO SET-PIECES, MICRO FEAST CLUTTER & WEATHERING OVERLAYS ---
  const objects: ObjectStamp[] = [
    // =========================================================================
    // PASS 4 BASE LAYER (z=4..9): Weathering, Puddles, Leaf Drifts, Cobble Cracks & Splatters
    // =========================================================================
    mkProp(WTH.puddle, 8.2, 22.4, 2.8, 1.8, { rotDeg: 22, z: 5, shadow: false, opacity: 0.72 }),
    mkProp(WTH.puddle, 12.8, 13.8, 2.4, 1.5, { rotDeg: -15, z: 5, shadow: false, opacity: 0.65 }),
    mkProp(WTH.cracks, 9.5, 19.2, 2.6, 2.2, { rotDeg: 35, z: 5, shadow: false, opacity: 0.6 }),
    mkProp(WTH.cracks, 40.8, 22.8, 2.4, 2.0, { rotDeg: -40, z: 5, shadow: false, opacity: 0.55 }),
    mkProp(WTH.leavesCurb, 14.8, 15.8, 3.2, 1.4, { rotDeg: 90, z: 6, shadow: false, opacity: 0.92 }),
    mkProp(WTH.leavesCurb, 14.8, 22.4, 3.0, 1.4, { rotDeg: 88, z: 6, shadow: false, opacity: 0.92 }),
    mkProp(WTH.leavesCurb, 4.5, 25.0, 3.4, 1.3, { rotDeg: 6, z: 6, shadow: false, opacity: 0.9 }),
    mkProp(WTH.leavesCurb, 11.2, 25.0, 3.4, 1.3, { rotDeg: -8, z: 6, shadow: false, opacity: 0.9 }),
    mkProp(WTH.leavesCurb, 38.2, 25.0, 3.4, 1.3, { rotDeg: 5, z: 6, shadow: false, opacity: 0.9 }),
    mkProp(WTH.leavesCurb, 10.6, 10.1, 2.8, 1.2, { rotDeg: 4, z: 6, shadow: false, opacity: 0.88 }),
    mkProp(WTH.mossFilm, 44.5, 19.2, 3.2, 2.6, { rotDeg: 18, z: 5, shadow: false, opacity: 0.7 }),
    mkProp(WTH.mossFilm, 9.2, 15.8, 3.4, 3.4, { rotDeg: 40, z: 5, shadow: false, opacity: 0.62 }),
    // Flour Dust Explosion inside Bakehouse & Kitchen (recolored pale ivory!)
    mkProp(WTH.ichor, 8.2, 6.2, 3.2, 2.8, {
      rotDeg: 25,
      z: 6,
      shadow: false,
      opacity: 0.72,
      recolor: recolorTint("#F5EFE2", 0.95, 1.18, 0.2, "full"),
    }),
    mkProp(WTH.ichor, 27.6, 6.4, 2.4, 2.0, {
      rotDeg: -32,
      z: 6,
      shadow: false,
      opacity: 0.6,
      recolor: recolorTint("#F3EBDD", 0.95, 1.16, 0.2, "full"),
    }),
    // Spilled Cranberry Glaze & Luminous Enchanted Emerald Gravy Puddles! (Wave 2 upgraded!)
    mkProp(HN.spilledBanquet, 23.6, 21.8, 1.55, 1.35, { rotDeg: 22, z: 12, shadow: false }),
    mkProp(HN.spilledBanquet, 28.1, 16.5, 1.45, 1.25, { rotDeg: -145, flipX: true, z: 12, shadow: false }),
    mkProp(HN.gravyPuddle, 29.8, 12.2, 2.35, 2.25, { rotDeg: 18, z: 10, shadow: false, opacity: 0.94 }),
    mkProp(HN.gravyPuddle, 33.2, 11.4, 2.8, 2.7, { rotDeg: -32, z: 10, shadow: false, opacity: 0.95 }),
    // Swirling Autumn Maple Leaf Vortex Decals framing exterior courtyard, drive & manor doors!
    mkProp(HN.leafWhirl, 11.2, 22.8, 2.8, 2.8, { rotDeg: 18, z: 7, shadow: false, opacity: 0.94 }),
    mkProp(HN.leafWhirl, 6.4, 17.8, 2.6, 2.6, { rotDeg: -115, z: 7, shadow: false, opacity: 0.92 }),
    mkProp(HN.leafWhirl, 14.0, 15.2, 2.4, 2.4, { rotDeg: 68, z: 7, shadow: false, opacity: 0.9 }),
    mkProp(HN.leafWhirl, 37.2, 18.8, 2.5, 2.5, { rotDeg: -42, z: 7, shadow: false, opacity: 0.92 }),
    mkProp(HN.leafWhirl, 44.0, 21.8, 2.4, 2.4, { rotDeg: 145, z: 7, shadow: false, opacity: 0.9 }),
    mkProp(HN.leafWhirl, 17.1, 19.3, 1.85, 1.85, { rotDeg: 35, z: 10, shadow: false, opacity: 0.85 }),
    // Soot Smudges in front of Bakehouse Ovens, Kitchen Stoves & Banquet Hearth
    mkProp(WTH.soot, 5.2, 4.3, 1.8, 1.4, { z: 6, shadow: false, opacity: 0.7 }),
    mkProp(WTH.soot, 5.2, 7.6, 1.8, 1.4, { z: 6, shadow: false, opacity: 0.7 }),
    mkProp(WTH.soot, 33.6, 19.2, 2.0, 2.6, { z: 6, shadow: false, opacity: 0.65 }),
    // Storytelling Turkey Feather Trails (from Bakehouse -> Foyer -> Banquet Hall -> Kitchen -> Cellar!)
    mkProp(HN.feathers, 10.6, 10.8, 1.5, 1.5, { rotDeg: 28, z: 7, shadow: false }),
    mkProp(HN.feathers, 14.5, 11.9, 1.4, 1.4, { rotDeg: -45, z: 7, shadow: false }),
    mkProp(HN.feathers, 21.8, 15.8, 1.6, 1.6, { rotDeg: 112, z: 7, shadow: false }),
    mkProp(HN.feathers, 28.4, 13.8, 1.5, 1.5, { rotDeg: 165, z: 7, shadow: false }),
    mkProp(HN.feathers, 36.2, 7.4, 1.4, 1.4, { rotDeg: -15, z: 7, shadow: false }),

    // =========================================================================
    // ZONE 1E — THE CURSED GRAND BANQUET HALL (x=16..35, y=14.5..24.0)
    // =========================================================================
    // Rugs under the grand feast & foyer thresholds (z=8)
    mkProp(HN.spiralRug, 19.8, 11.8, 2.4, 4.6, { rotDeg: 90, z: 8, shadow: false }),
    mkProp(HN.spiralRug, 25.5, 24.4, 2.2, 4.2, { rotDeg: 90, z: 8, shadow: false }),
    mkProp("core-fantasy/colorable/parlor_rug_rect_colorable.png", 25.5, 19.2, 11.8, 5.4, {
      z: 8,
      shadow: false,
      tintHex: "#581C38",
      tintStrength: 0.88,
    }),
    // Massive Blazing Castle Hearth on East Wall (x=34.2, y=19.2)
    mkProp("core-fantasy/hero/hero_castle_hearth.png", 34.15, 19.2, 1.8, 4.2, { rotDeg: 0, z: 16 }),
    mkProp("modular-suite/props/bedroom_home/home_fireplace_tools.png", 33.4, 16.9, 0.75, 0.75, { rotDeg: 20, z: 18 }),
    mkProp("modular-suite/props/kitchen/kit_kindling_basket.png", 33.4, 21.4, 0.9, 0.9, { rotDeg: -12, z: 18 }),
    // Grand Twin-Length Banquet Table (2 aligned hero banquet tables + lavish custom feast centerpiece!)
    mkProp("core-fantasy/hero/hero_banquet_table.png", 22.8, 19.2, 3.0, 5.6, { rotDeg: 90, z: 16 }),
    mkProp("core-fantasy/hero/hero_banquet_table.png", 28.2, 19.2, 3.0, 5.6, { rotDeg: 90, z: 16 }),
    // Crimson-gold feast tablecloth overlay across center seam
    mkProp("core-fantasy/colorable/tablecloth_banquet_colorable.png", 25.5, 19.2, 5.2, 2.15, {
      z: 18,
      shadow: false,
      tintHex: "#7F1D1D",
      tintStrength: 0.9,
    }),
    // SHOWSTOPPER CENTERPIECE: COLOSSAL CURSED ROAST TURKEY! (z=26)
    mkProp(HN.turkey, 25.5, 19.2, 2.35, 2.65, { rotDeg: 90, z: 26 }),
    // Feast Dishes Lining Both Ends of the Colossal Table (z=24..27)
    mkProp(HN.mashedPotato, 23.0, 18.8, 1.05, 1.05, { rotDeg: 18, z: 25 }),
    mkProp(HN.stuffing, 27.9, 19.5, 1.2, 1.1, { rotDeg: -12, z: 25 }),
    mkProp(HN.pumpkinPie, 21.3, 19.5, 1.0, 1.0, { rotDeg: 35, z: 25 }),
    mkProp(HN.pumpkinPie, 29.6, 18.8, 0.95, 0.95, { rotDeg: -50, z: 25 }),
    mkProp(HN.cornucopia, 20.3, 19.0, 1.35, 1.45, { rotDeg: 78, z: 26 }),
    mkProp(HN.cornucopia, 30.6, 19.3, 1.3, 1.4, { rotDeg: -102, flipX: true, z: 26 }),
    mkProp("modular-suite/props/bakery/bak_lattice_cherry_pie.png", 23.8, 19.6, 0.85, 0.85, { rotDeg: 12, z: 25 }),
    mkProp("modular-suite/props/kitchen/kit_ham_sausage_platter.png", 27.2, 18.6, 1.0, 0.85, { rotDeg: -8, z: 25 }),
    mkProp("modular-suite/props/tavern_clutter/tav_hot_stew_bowl.png", 22.1, 18.6, 0.65, 0.65, { z: 25 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wine_bottle_goblet.png", 24.1, 18.4, 0.62, 0.62, { rotDeg: 30, z: 25 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wine_bottle_goblet.png", 26.8, 19.8, 0.62, 0.62, { rotDeg: -22, z: 25 }),
    mkProp("modular-suite/props/tavern_clutter/tav_pewter_place_setting.png", 21.8, 18.2, 0.6, 0.6, { z: 24 }),
    mkProp("modular-suite/props/tavern_clutter/tav_pewter_place_setting.png", 29.0, 20.0, 0.6, 0.6, { rotDeg: 180, z: 24 }),
    mkProp("modular-suite/props/bakery/bak_braided_loaf.png", 28.9, 18.6, 0.78, 0.55, { rotDeg: 15, z: 25 }),
    mkProp("modular-suite/props/music_theater_tea/tea_silver_candelabra.png", 23.8, 18.9, 0.75, 0.75, { z: 27 }),
    mkProp("modular-suite/props/music_theater_tea/tea_silver_candelabra.png", 27.2, 19.4, 0.75, 0.75, { z: 27 }),
    mkProp("modular-suite/props/music_theater_tea/tea_crystal_decanter.png", 24.4, 19.7, 0.55, 0.55, { z: 25 }),
    // Chaos around the Banquet Table: knocked-over chairs, spilled wine, dropped plates & loose modular tableware!
    mkProp("modular-suite/props/tavern_clutter/tav_wooden_chair.png", 23.2, 22.1, 0.95, 0.95, { rotDeg: 142, z: 18 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wooden_chair.png", 27.8, 22.2, 0.95, 0.95, { rotDeg: -128, z: 18 }),
    mkProp("modular-suite/props/tavern_clutter/tav_spilled_ale_mug.png", 24.1, 21.7, 0.65, 0.65, { rotDeg: 55, z: 19 }),
    mkProp(HN.crackedPlate, 26.8, 22.4, 0.72, 0.72, { rotDeg: 38, z: 12, shadow: false }),
    mkProp(HN.spilledGoblet, 21.6, 21.2, 0.78, 0.76, { rotDeg: -42, z: 12, shadow: false }),
    mkProp(HN.kitChefKnife, 24.7, 19.9, 0.66, 0.12, { rotDeg: 28, z: 27, shadow: false }),
    mkProp(HN.forkNapkin, 26.4, 18.5, 0.44, 0.58, { rotDeg: -16, z: 27, shadow: false }),
    mkProp(HN.gravyBoat, 26.2, 19.7, 0.68, 0.32, { rotDeg: 14, z: 26 }),
    mkProp(HN.cranberryBowl, 23.5, 19.9, 0.52, 0.52, { rotDeg: -22, z: 26 }),
    mkProp(HN.pieSlice, 24.9, 24.7, 0.46, 0.56, { rotDeg: 35, z: 24, shadow: false }),
    mkProp(HN.singleFeather, 20.6, 15.0, 0.48, 0.54, { rotDeg: -28, z: 12, shadow: false }),
    mkProp(HN.leafTrio, 16.8, 11.9, 0.68, 0.64, { rotDeg: 22, z: 12, shadow: false }),
    // Grand Host's Head Throne & Gothic Candelabras framing the Banquet Hall
    mkProp("core-fantasy/colorable/royal_throne_colorable.png", 32.1, 19.2, 1.35, 1.35, {
      rotDeg: -90,
      z: 20,
      tintHex: "#581C38",
    }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_iron.png", 17.5, 16.0, 1.15, 1.15, { z: 22 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_iron.png", 17.5, 22.5, 1.15, 1.15, { z: 22 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_iron.png", 33.4, 15.8, 1.15, 1.15, { z: 22 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_iron.png", 33.4, 22.8, 1.15, 1.15, { z: 22 }),
    // Gothic Clustered Stone Pillars framing the double-height hall
    mkProp("modular-suite/props/harmony_arch/col_gothic_clustered_stone.png", 21.4, 15.6, 0.95, 0.95, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_gothic_clustered_stone.png", 21.4, 22.8, 0.95, 0.95, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_gothic_clustered_stone.png", 30.2, 15.6, 0.95, 0.95, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_gothic_clustered_stone.png", 30.2, 22.8, 0.95, 0.95, { z: 24 }),
    // Sideboard Dessert Buffet tucked cleanly inside the OUTWARD Curved South Bay Window Alcove!
    mkProp("core-fantasy/objects/oak_table_long.png", 25.5, 24.4, 3.6, 1.25, { z: 16 }),
    mkProp("modular-suite/props/music_theater_tea/tea_pastry_stand.png", 24.2, 24.4, 0.85, 0.85, { z: 22 }),
    mkProp(HN.pumpkinPie, 25.4, 24.4, 0.95, 0.95, { rotDeg: 22, z: 22 }),
    mkProp("modular-suite/props/bakery/bak_cinnamon_rolls_tray.png", 26.6, 24.4, 0.9, 0.7, { rotDeg: -10, z: 22 }),
    // Pass 6 Banquet Corner Enrichment: Twin Brass Carving Trolleys, Skull Console Tables, Wine Punch Corner & Musicians' Nook!
    mkProp(HN.carvingCart, 23.6, 15.8, 1.95, 1.4, { rotDeg: 8, z: 18 }),
    mkProp(HN.carvingCart, 31.8, 22.7, 1.95, 1.4, { rotDeg: -162, z: 18 }),
    mkProp(HN.skullConsole, 31.8, 15.3, 2.0, 1.15, { rotDeg: 0, z: 18 }),
    mkProp(HN.skullConsole, 19.0, 23.2, 2.0, 1.15, { rotDeg: 180, z: 18 }),
    mkProp(HN.pieRack, 28.0, 15.5, 1.85, 1.35, { z: 18 }),
    mkProp("core-fantasy/hero/hero_ale_keg_rack.png", 33.8, 16.5, 1.25, 2.1, { z: 17 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wooden_chair.png", 21.8, 16.7, 0.95, 0.95, { rotDeg: -22, z: 18 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wooden_chair.png", 29.4, 16.7, 0.95, 0.95, { rotDeg: 34, z: 18 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wooden_chair.png", 26.0, 22.3, 0.95, 0.95, { rotDeg: 165, z: 18 }),
    mkProp("modular-suite/props/music_theater_tea/mus_violin_bow.png", 17.5, 20.5, 0.85, 0.55, { rotDeg: 40, z: 19 }),
    mkProp("modular-suite/props/music_theater_tea/mus_velvet_curtain.png", 16.4, 17.5, 0.7, 1.6, { rotDeg: 90, z: 22 }),
    mkProp("modular-suite/props/music_theater_tea/mus_velvet_curtain.png", 16.4, 21.0, 0.7, 1.6, { rotDeg: 90, z: 22 }),
    mkProp(HN.gourdBasket, 33.2, 23.0, 1.15, 1.15, { rotDeg: -35, z: 19 }),
    // Grand Piano & Gramophone in SW Banquet Corner (playing eerie waltz music by itself!)
    mkProp("core-fantasy/hero/hero_grand_piano.png", 18.2, 21.6, 2.3, 2.1, { rotDeg: 28, z: 18 }),
    mkProp("modular-suite/props/music_theater_tea/mus_brass_gramophone.png", 17.3, 17.1, 0.9, 0.9, { rotDeg: 15, z: 20 }),
    // Harvest garlands & glowing jack-o'-lanterns decorating the Banquet arches & hearth
    mkProp(HN.wreathArch, 20.5, 14.5, 2.6, 1.15, { z: 28 }),
    mkProp(HN.wreathArch, 34.0, 19.2, 2.8, 1.15, { rotDeg: 90, z: 28 }),
    mkProp(HN.jackSingle, 22.3, 23.6, 0.82, 0.82, { rotDeg: 25, z: 22 }),
    mkProp(HN.jackSingle, 28.7, 23.6, 0.82, 0.82, { rotDeg: -35, z: 22 }),
    mkProp(HN.cornSheaf, 16.9, 15.3, 1.2, 1.2, { z: 20 }),
    mkProp(HN.cornSheaf, 34.0, 15.2, 1.2, 1.2, { rotDeg: 40, z: 20 }),

    // =========================================================================
    // ZONE 1D — GRAND FOYER & COAT VESTIBULE (x=16..24.5, y=9.0..14.5)
    // =========================================================================
    mkProp(HN.wreathArch, 16.2, 11.8, 2.4, 1.05, { rotDeg: 90, z: 28 }),
    mkProp("modular-suite/props/bedroom_home/home_woven_doormat.png", 17.0, 11.8, 1.0, 1.7, { z: 9, shadow: false }),
    mkProp(HN.pilgrimCoatRack, 17.2, 10.1, 1.45, 1.45, { rotDeg: 18, z: 20 }),
    mkProp("modular-suite/props/funeral/fun_weeping_angel.png", 17.2, 13.6, 1.25, 1.25, { rotDeg: -45, z: 18 }),
    mkProp(HN.skullConsole, 23.6, 13.7, 1.75, 1.0, { rotDeg: -90, z: 18 }),
    mkProp(HN.invitations, 19.6, 12.6, 0.95, 0.85, { rotDeg: 22, z: 14, shadow: false }),
    mkProp(HN.gourdBasket, 18.5, 13.7, 1.05, 1.05, { rotDeg: 18, z: 18 }),
    mkProp(HN.jackSingle, 22.8, 13.6, 0.8, 0.8, { rotDeg: -15, z: 20 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_brass.png", 23.3, 11.3, 1.05, 1.05, { z: 22 }),

    // =========================================================================
    // ZONE 1D-NORTH — CLOCKMAKER'S HARVEST STUDY (x=16..24.5, y=3.0..9.0)
    // =========================================================================
    mkProp("core-fantasy/colorable/medallion_round_rug_colorable.png", 20.2, 6.1, 4.2, 4.2, {
      z: 8,
      shadow: false,
      tintHex: "#4C1D95",
      tintStrength: 0.72,
    }),
    mkProp("core-fantasy/hero/hero_scholar_desk.png", 20.1, 5.4, 2.4, 1.5, { rotDeg: 0, z: 16 }),
    mkProp("modular-suite/props/library_alchemy/arc_glowing_grimoire.png", 19.6, 5.4, 0.7, 0.7, { rotDeg: 12, z: 22 }),
    mkProp("modular-suite/props/library_alchemy/arc_candle_skull.png", 20.8, 5.2, 0.58, 0.58, { z: 23 }),
    mkProp(HN.invitations, 20.4, 5.8, 0.85, 0.75, { rotDeg: -15, z: 23, shadow: false }),
    mkProp("core-fantasy/colorable/padded_chair_colorable.png", 20.1, 6.7, 0.95, 0.95, {
      rotDeg: 180,
      z: 17,
      tintHex: "#7C2D12",
    }),
    mkProp("core-fantasy/hero/hero_library_bookcase.png", 23.9, 4.4, 0.9, 2.4, { rotDeg: 0, z: 16 }),
    mkProp("core-fantasy/hero/hero_library_bookcase.png", 23.9, 7.8, 0.9, 2.0, { rotDeg: 0, z: 16 }),
    mkProp("core-fantasy/hero/hero_library_bookcase.png", 16.6, 5.8, 0.9, 2.4, { rotDeg: 0, z: 16 }),
    mkProp("modular-suite/props/library_alchemy/arc_terrestrial_globe.png", 17.8, 3.6, 0.95, 0.95, { z: 18 }),
    mkProp("modular-suite/props/library_alchemy/arc_brass_telescope.png", 18.8, 2.9, 1.1, 0.75, { rotDeg: -72, z: 20 }),
    mkProp("modular-suite/props/library_alchemy/arc_brass_astrolabe.png", 22.4, 4.1, 0.85, 0.85, { z: 18 }),
    mkProp("core-fantasy/hero/hero_velvet_sofa.png", 22.0, 7.8, 2.3, 1.1, { rotDeg: 180, z: 16 }),
    mkProp("modular-suite/props/library_alchemy/arc_stacked_tomes.png", 17.7, 7.8, 0.85, 0.85, { rotDeg: 25, z: 18 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_tiffany_stained_lamp.png", 23.0, 7.8, 0.9, 0.9, { z: 20 }),
    mkProp(HN.jackSingle, 17.4, 4.6, 0.72, 0.72, { rotDeg: 30, z: 20 }),

    // =========================================================================
    // ZONE 1F — CHAOTIC GRAND KITCHEN & BUTCHER'S SCULLERY (x=24.5..43.5, y=3.0..14.5)
    // =========================================================================
    // Twin Cast-Iron Cookstoves along North Kitchen Wall
    mkProp("modular-suite/props/kitchen/kit_iron_cookstove.png", 26.6, 4.0, 2.1, 1.45, { z: 16 }),
    mkProp("modular-suite/props/kitchen/kit_iron_cookstove.png", 31.4, 4.0, 2.1, 1.45, { z: 16 }),
    mkProp("modular-suite/props/kitchen/kit_cast_iron_skillet.png", 26.2, 4.0, 0.65, 0.65, { rotDeg: 35, z: 22 }),
    mkProp("modular-suite/props/kitchen/kit_copper_stockpot.png", 31.8, 4.0, 0.75, 0.75, { z: 22 }),
    // Central Prep Island, Pie Cooling Rack & Butcher Blocks
    mkProp("core-fantasy/hero/hero_kitchen_prep.png", 29.4, 7.5, 3.4, 1.6, { z: 16 }),
    mkProp("modular-suite/props/kitchen/kit_butcher_block.png", 26.2, 8.2, 1.35, 1.35, { rotDeg: 8, z: 17 }),
    // Modular Chopping Board + Separately Movable Chef Carving Knife & Heavy Butcher Cleaver!
    mkProp(HN.kitBareBoard, 26.2, 8.2, 0.58, 0.90, { rotDeg: -14, z: 22 }),
    mkProp(HN.kitChefKnife, 26.02, 8.24, 0.68, 0.12, { rotDeg: 72, z: 24, shadow: false }),
    mkProp(HN.kitCleaver, 26.40, 8.15, 0.62, 0.22, { rotDeg: -68, z: 24, shadow: false }),
    mkProp(HN.stuffing, 29.0, 7.4, 1.05, 0.95, { rotDeg: 6, z: 23 }),
    mkProp(HN.mashedPotato, 30.4, 7.6, 0.95, 0.95, { z: 23 }),
    mkProp("modular-suite/props/kitchen/kit_cheese_wheel.png", 28.1, 7.6, 0.65, 0.65, { z: 23 }),
    mkProp("modular-suite/props/kitchen/kit_spice_jars.png", 31.0, 7.2, 0.75, 0.55, { z: 23 }),
    mkProp(HN.pieRack, 32.8, 13.5, 1.85, 1.35, { z: 18 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wooden_chair.png", 27.6, 9.6, 0.9, 0.9, { rotDeg: 130, z: 17 }),
    // BUBBLING EMERALD GRAVY CAULDRON IN KITCHEN SE CORNER!
    mkProp(HN.gravyCauldron, 33.1, 11.3, 2.25, 2.0, { rotDeg: -22, z: 20 }),
    // Creaking Dumbwaiter Shaft Top Deck / Hatch Marker (x=29.8, y=12.2)
    mkProp("portals/machine_steel_hatch.png", 29.8, 12.2, 1.2, 1.2, {
      z: 14,
      recolor: recolorTint("#65A30D", 0.45, 0.9, 1.0),
    }),
    // Kitchen Perimeter Clutter: flour sacks, gourd baskets, pies, stacked plates, herbs
    mkProp("modular-suite/props/bakery/bak_flour_sack.png", 25.5, 5.8, 0.9, 0.9, { rotDeg: 22, z: 17 }),
    mkProp("modular-suite/props/bakery/bak_open_flour_barrel.png", 25.5, 10.6, 1.0, 1.0, { z: 17 }),
    mkProp(HN.gourdBasket, 33.6, 6.2, 1.15, 1.15, { rotDeg: 42, z: 18 }),
    mkProp("modular-suite/props/kitchen/kit_vegetable_basket.png", 33.8, 8.0, 0.95, 0.95, { rotDeg: -15, z: 18 }),
    mkProp("modular-suite/props/kitchen/kit_egg_basket.png", 27.6, 10.8, 0.75, 0.75, { z: 18 }),
    mkProp("modular-suite/props/kitchen/kit_ceramic_plate_stack.png", 26.2, 13.5, 0.8, 0.8, { z: 18 }),
    mkProp("modular-suite/props/tavern_clutter/tav_straw_broom.png", 25.3, 13.4, 1.1, 0.45, { rotDeg: 52, z: 18 }),
    // PASS 6 ENRICHED BUTCHER'S SCULLERY & CELLAR VESTIBULE (x=35..43.5, y=3..14.5) — zero empty void!
    mkProp("core-fantasy/objects/oak_table_long.png", 39.2, 10.2, 3.2, 1.45, { z: 16 }),
    mkProp(HN.feathers, 39.0, 10.2, 1.5, 1.5, { rotDeg: 18, z: 22, shadow: false }),
    mkProp("modular-suite/props/kitchen/kit_chopping_board_knives.png", 40.1, 10.1, 0.9, 0.72, { rotDeg: -12, z: 23 }),
    mkProp("modular-suite/props/kitchen/kit_copper_stockpot.png", 38.2, 10.3, 0.8, 0.8, { z: 23 }),
    mkProp("modular-suite/props/kitchen/kit_spice_jars.png", 39.5, 9.7, 0.75, 0.55, { z: 23 }),
    mkProp(HN.gourdBasket, 37.9, 8.4, 1.15, 1.15, { rotDeg: 35, z: 17 }),
    mkProp(HN.spilledBanquet, 37.8, 11.7, 1.35, 1.15, { rotDeg: -40, z: 12, shadow: false }),
    mkProp("modular-suite/props/kitchen/kit_soapy_washtub.png", 36.4, 13.2, 1.25, 1.25, { z: 17 }),
    mkProp("modular-suite/props/kitchen/kit_butcher_block.png", 42.2, 8.6, 1.35, 1.35, { z: 17 }),
    mkProp("modular-suite/props/kitchen/kit_ham_sausage_platter.png", 42.2, 8.6, 0.95, 0.8, { rotDeg: 90, z: 23 }),
    mkProp("modular-suite/props/kitchen/kit_grain_sack.png", 36.0, 4.1, 1.0, 1.0, { rotDeg: 18, z: 17 }),
    mkProp("modular-suite/props/bakery/bak_flour_sack.png", 36.1, 5.4, 0.95, 0.95, { rotDeg: -24, z: 17 }),
    mkProp("modular-suite/props/kitchen/kit_butter_churn.png", 38.4, 13.4, 0.85, 0.85, { z: 18 }),
    mkProp("core-fantasy/objects/ale_barrel.png", 42.4, 4.3, 1.05, 1.05, { z: 17 }),
    mkProp("core-fantasy/objects/ale_barrel.png", 42.4, 5.5, 1.05, 1.05, { rotDeg: 30, z: 17 }),
    mkProp("core-fantasy/objects/ale_barrel.png", 42.4, 6.7, 1.05, 1.05, { rotDeg: -18, z: 17 }),
    mkProp("core-fantasy/objects/wooden_crate.png", 40.4, 13.3, 1.15, 1.15, { rotDeg: 12, z: 17 }),
    mkProp("modular-suite/props/farm_stable/frm_cabbage_carrot_crate.png", 41.9, 13.3, 1.1, 1.1, { rotDeg: -16, z: 17 }),
    mkProp(HN.jackSingle, 36.3, 7.6, 0.78, 0.78, { rotDeg: 28, z: 20 }),
    mkProp("modular-suite/props/tavern_clutter/tav_mop_water_bucket.png", 36.2, 9.5, 0.85, 0.85, { z: 18 }),

    // =========================================================================
    // ZONE 1C — THE CHAOTIC PIE & HEARTH BAKEHOUSE (x=2.5..13.0, y=2.5..9.5)
    // =========================================================================
    mkProp("modular-suite/props/bakery/bak_brick_bread_oven.png", 3.9, 4.3, 2.1, 2.0, { rotDeg: 90, z: 16 }),
    mkProp("modular-suite/props/bakery/bak_brick_bread_oven.png", 3.9, 7.6, 2.1, 2.0, { rotDeg: 90, z: 16 }),
    mkProp("modular-suite/props/bakery/bak_bare_baker_table.png", 8.2, 5.8, 3.2, 1.5, { z: 16 }),
    mkProp("modular-suite/props/bakery/bak_bare_baker_table.png", 11.4, 4.2, 1.4, 2.4, { z: 16 }),
    // Loaded Wave 2 Baker's Pie Cooling Rack right beside the South Display Window!
    mkProp(HN.pieRack, 6.0, 8.6, 2.1, 1.5, { z: 18 }),
    // Pies, Loaves & Chaos heaped across Bakehouse Tables!
    mkProp(HN.pumpkinPie, 7.3, 5.7, 0.9, 0.9, { rotDeg: 15, z: 23 }),
    mkProp("modular-suite/props/bakery/bak_lattice_cherry_pie.png", 8.3, 5.9, 0.88, 0.88, { rotDeg: -22, z: 23 }),
    mkProp("modular-suite/props/bakery/bak_rolling_pin_board.png", 9.3, 5.7, 0.85, 0.7, { rotDeg: 12, z: 22 }),
    mkProp("modular-suite/props/bakery/bak_cinnamon_rolls_tray.png", 11.4, 3.6, 0.95, 0.78, { z: 23 }),
    mkProp("modular-suite/props/bakery/bak_braided_loaf.png", 11.4, 4.7, 0.9, 0.65, { rotDeg: 90, z: 23 }),
    mkProp("modular-suite/props/bakery/bak_wooden_bread_peel.png", 5.8, 4.9, 1.4, 0.55, { rotDeg: 28, z: 18 }),
    mkProp("modular-suite/props/bakery/bak_dough_trough.png", 6.8, 3.5, 1.7, 1.0, { z: 16 }),
    mkProp("modular-suite/props/bakery/bak_flour_sack.png", 9.8, 8.4, 0.95, 0.95, { rotDeg: 18, z: 17 }),
    mkProp("modular-suite/props/bakery/bak_open_flour_barrel.png", 10.9, 8.5, 1.0, 1.0, { z: 17 }),
    mkProp("modular-suite/props/bakery/bak_baguette_basket.png", 12.0, 8.3, 0.95, 0.95, { z: 18 }),
    mkProp("modular-suite/props/bakery/bak_jam_honey_jars.png", 9.4, 3.3, 0.85, 0.65, { z: 18 }),
    mkProp("modular-suite/props/bakery/bak_brass_balance_scale.png", 7.9, 5.2, 0.6, 0.6, { z: 23 }),
    mkProp("core-fantasy/objects/wooden_stool.png", 8.2, 7.1, 0.68, 0.68, { z: 17 }),
    mkProp(HN.gourdBasket, 12.1, 7.2, 1.0, 1.0, { z: 18 }),
    mkProp(HN.jackSingle, 10.1, 9.8, 0.8, 0.8, { rotDeg: 15, z: 20 }),
    mkProp(HN.jackSingle, 7.1, 9.8, 0.78, 0.78, { rotDeg: -20, z: 20 }),

    // =========================================================================
    // ZONES 1A & 1B — MOONLIT PUMPKIN COURTYARD, WISHING WELL & HARVEST CART
    // =========================================================================
    // Mossy Wishing Well directly over the B1 Holiday-Door Crypt!
    mkProp("core-fantasy/hero/hero_courtyard_well.png", 9.2, 15.8, 2.5, 2.5, { z: 18 }),
    // Glowing enchanted emerald gravy/mist core inside the Wishing Well (no more red bug!)
    mkProp(HN.gravyPuddle, 9.2, 15.8, 1.25, 1.25, { z: 21, shadow: false, opacity: 0.85 }),
    // Crooked Pumpkin-Headed Scarecrow guarding the Lush Haunted Pumpkin Patch!
    mkProp(HN.scarecrow, 4.3, 14.4, 2.35, 1.08, { rotDeg: 24, z: 22 }),
    // Wave 2 LUSH HEIRLOOM PUMPKIN PATCH VINE BEDS (replaces plain circles!)
    mkProp(HN.pumpkinPatch, 3.3, 12.2, 2.8, 2.8, { rotDeg: 14, z: 14 }),
    mkProp(HN.pumpkinPatch, 5.4, 16.4, 2.7, 2.7, { rotDeg: -38, flipX: true, z: 14 }),
    mkProp(HN.pumpkinPatch, 2.8, 17.6, 2.6, 2.6, { rotDeg: 72, z: 14 }),
    // Crooked Burtonesque Iron Pumpkin Lantern Posts lining the cobble carriage drive!
    mkProp(HN.ironLanternPost, 11.0, 21.8, 1.45, 1.45, { rotDeg: -35, z: 25 }),
    mkProp(HN.ironLanternPost, 11.4, 13.6, 1.45, 1.45, { rotDeg: 145, z: 25 }),
    mkProp(HN.ironLanternPost, 37.8, 21.4, 1.4, 1.4, { rotDeg: 22, z: 25 }),
    // Gothic Gargoyles & Crows flanking the Manor Grand Porch!
    mkProp(HN.gargoylePerch, 15.0, 10.2, 1.35, 1.4, { rotDeg: -90, z: 24 }),
    mkProp(HN.gargoylePerch, 15.0, 13.4, 1.35, 1.4, { rotDeg: -90, flipX: true, z: 24 }),
    mkProp(HN.jackCluster, 5.2, 24.4, 1.65, 1.6, { rotDeg: 14, z: 20 }),
    mkProp(HN.jackCluster, 8.6, 24.4, 1.65, 1.6, { rotDeg: -22, flipX: true, z: 20 }),
    mkProp(HN.jackCluster, 14.3, 17.4, 1.5, 1.45, { rotDeg: 40, z: 20 }),
    mkProp(HN.jackSingle, 10.6, 17.1, 0.85, 0.85, { rotDeg: 35, z: 20 }),
    mkProp(HN.jackSingle, 7.6, 14.7, 0.82, 0.82, { rotDeg: -42, z: 20 }),
    // Wave 2 OVERFLOWING HARVEST CIDER & PUMPKIN CART along the drive + Loose Spilled Modular Produce, Crows & Pumpkins!
    mkProp(HN.ciderCart, 4.1, 21.1, 2.25, 2.85, { rotDeg: 42, z: 19 }),
    mkProp(HN.applesPile, 5.1, 22.7, 0.72, 0.72, { rotDeg: 18, z: 17 }),
    mkProp(HN.gourdWarty, 6.4, 21.2, 0.50, 0.50, { rotDeg: -24, z: 17 }),
    mkProp(HN.pumpkinGhost, 5.4, 19.7, 0.52, 0.51, { rotDeg: 36, z: 17 }),
    mkProp(HN.gourdCushaw, 6.5, 20.1, 0.50, 0.56, { rotDeg: -52, z: 17 }),
    mkProp(HN.jackGrinA, 14.6, 10.9, 0.72, 0.72, { rotDeg: -18, z: 21 }),
    mkProp(HN.jackSmirkB, 14.6, 12.7, 0.74, 0.67, { rotDeg: 22, z: 21 }),
    mkProp(HN.jackWideC, 8.4, 16.8, 0.68, 0.68, { rotDeg: -28, z: 21 }),
    mkProp(HN.vineCurl, 14.3, 13.3, 1.05, 1.12, { rotDeg: 40, z: 15, shadow: false }),
    mkProp(HN.crowPerched, 11.2, 25.5, 0.25, 0.70, { rotDeg: 85, z: 25 }),
    mkProp(HN.crowPerched, 3.5, 20.3, 0.24, 0.68, { rotDeg: 145, z: 25 }),
    mkProp(HN.crowWings, 5.4, 14.8, 0.80, 0.50, { rotDeg: -32, z: 26 }),
    mkProp("modular-suite/props/farm_stable/frm_rect_hay_bale.png", 5.6, 22.1, 1.3, 0.95, { rotDeg: -22, z: 16 }),
    mkProp("modular-suite/props/farm_stable/frm_round_straw_bale.png", 2.3, 22.5, 1.35, 1.35, { z: 16 }),
    mkProp(HN.gourdBasket, 5.8, 20.5, 1.15, 1.15, { rotDeg: 72, z: 17 }),
    mkProp(HN.cornSheaf, 14.0, 21.6, 1.45, 1.45, { rotDeg: 55, z: 18 }),
    mkProp("modular-suite/props/farm_stable/frm_wheelbarrow.png", 12.1, 22.8, 1.55, 0.95, { rotDeg: -32, z: 17 }),
    mkProp("modular-suite/props/farm_stable/frm_iron_scythe.png", 5.2, 13.0, 1.2, 0.6, { rotDeg: 64, z: 17 }),
    mkProp("modular-suite/props/neighborhood_park/pk_worn_park_bench.png", 11.4, 18.2, 1.8, 0.85, { rotDeg: -68, z: 16 }),
    mkProp("modular-suite/props/funeral/fun_cemetery_lantern.png", 5.3, 25.3, 0.78, 0.78, { z: 24 }),
    mkProp("modular-suite/props/funeral/fun_cemetery_lantern.png", 8.4, 25.3, 0.78, 0.78, { z: 24 }),
    mkProp("modular-suite/props/rocks_nature/nature_mossy_log.png", 2.5, 19.6, 2.2, 0.9, { rotDeg: 18, z: 14 }),
    mkProp("modular-suite/props/rocks_nature/nature_firewood_bundle.png", 1.7, 6.2, 1.2, 0.95, { rotDeg: 85, z: 16 }),
    // Organic Autumn Forest Framing West, East & North Borders (replaces stiff horizontal berm!)
    mkProp("modular-suite/props/trees_deciduous/tree_autumn_maple_red.png", 1.8, 24.4, 3.8, 3.8, { rotDeg: 22, z: 32 }),
    mkProp("core-fantasy/hero/hero_autumn_maple.png", 12.8, 24.8, 3.6, 3.6, { rotDeg: -35, z: 32 }),
    mkProp("modular-suite/props/trees_biomes/tree_dead_gnarled.png", 2.0, 10.6, 3.4, 3.4, { rotDeg: 15, z: 31 }),
    mkProp("modular-suite/props/trees_deciduous/tree_golden_birch.png", 14.5, 2.0, 3.5, 3.5, { rotDeg: 45, z: 32 }),
    mkProp("modular-suite/props/trees_deciduous/tree_autumn_maple_red.png", 1.5, 1.5, 3.5, 3.5, { rotDeg: -15, z: 32 }),
    mkProp("core-fantasy/hero/hero_autumn_maple.png", 6.2, 1.1, 3.2, 3.2, { rotDeg: 55, z: 32 }),
    mkProp("modular-suite/props/trees_biomes/tree_dead_gnarled.png", 23.6, 1.2, 3.0, 3.0, { rotDeg: -40, z: 31 }),
    mkProp("modular-suite/props/trees_deciduous/tree_autumn_maple_red.png", 34.8, 1.1, 3.4, 3.4, { rotDeg: 28, z: 32 }),
    mkProp("modular-suite/props/trees_deciduous/tree_golden_birch.png", 42.0, 1.2, 3.2, 3.2, { rotDeg: -18, z: 32 }),
    mkProp("modular-suite/props/flora/bush_autumn_russet.png", 14.2, 24.2, 1.7, 1.7, { rotDeg: 20, z: 24 }),
    mkProp("modular-suite/props/flora/bush_autumn_gold.png", 2.0, 16.5, 1.5, 1.5, { rotDeg: -40, z: 24 }),
    mkProp("modular-suite/props/flora/bush_thorny_bramble.png", 1.6, 20.8, 1.6, 1.4, { rotDeg: 12, z: 24 }),
    mkProp("modular-suite/props/flora/bush_autumn_russet.png", 10.6, 1.4, 1.9, 1.7, { rotDeg: 35, z: 24 }),
    mkProp("modular-suite/props/flora/bush_autumn_gold.png", 28.8, 1.3, 2.0, 1.7, { rotDeg: -22, z: 24 }),
    mkProp("modular-suite/props/flora/bush_autumn_russet.png", 38.6, 1.4, 1.8, 1.6, { rotDeg: 14, z: 24 }),

    // =========================================================================
    // ZONE 1G — EAST GRAVEYARD-EDGE HERB GARDEN & CRANBERRY RITUAL FOUNTAIN
    // =========================================================================
    // CENTERPIECE: Octagonal Cranberry Ritual Stone Fountain!
    mkProp(HN.cranberryFountain, 41.2, 20.0, 3.2, 3.2, { z: 20 }),
    // Raised Harvest & Cabbage Beds + Lush Pumpkin Patch overtaken by Halloween Tombstones!
    mkProp("modular-suite/props/neighborhood_park/pk_community_garden_bed.png", 37.6, 23.0, 2.4, 1.4, { rotDeg: 0, z: 14 }),
    mkProp(HN.pumpkinPatch, 37.6, 16.6, 2.5, 2.5, { rotDeg: -18, z: 14 }),
    mkProp("modular-suite/props/neighborhood_park/pk_cabbage_head_plant.png", 37.2, 22.8, 0.85, 0.85, { z: 18 }),
    mkProp("modular-suite/props/neighborhood_park/pk_cabbage_head_plant.png", 38.2, 23.1, 0.85, 0.85, { rotDeg: 40, z: 18 }),
    // Encroaching Halloween Town Tombstones, Celtic Cross, Gargoyle, Vigil Candles & Open Grave!
    mkProp("modular-suite/props/funeral/fun_mossy_tombstone.png", 45.2, 17.5, 1.1, 0.85, { rotDeg: -82, z: 18 }),
    mkProp("modular-suite/props/funeral/fun_celtic_cross_grave.png", 45.3, 20.2, 1.35, 1.15, { rotDeg: -95, z: 18 }),
    mkProp("modular-suite/props/funeral/fun_stone_headstone_slab.png", 44.8, 22.8, 1.15, 0.9, { rotDeg: -72, z: 18 }),
    mkProp("modular-suite/props/funeral/fun_open_dug_grave.png", 43.2, 23.8, 2.2, 1.25, { rotDeg: -12, z: 12 }),
    mkProp("modular-suite/props/funeral/fun_shovel_pickaxe.png", 42.1, 24.4, 1.15, 0.7, { rotDeg: 32, z: 16 }),
    mkProp("modular-suite/props/funeral/fun_vigil_candles_roses.png", 44.2, 18.0, 0.8, 0.8, { z: 20 }),
    mkProp("modular-suite/props/funeral/fun_vigil_candles_roses.png", 44.0, 21.0, 0.8, 0.8, { rotDeg: 55, z: 20 }),
    mkProp(HN.gargoylePerch, 44.4, 16.1, 1.35, 1.4, { rotDeg: 135, z: 22 }),
    mkProp(HN.jackCluster, 39.2, 17.3, 1.55, 1.5, { rotDeg: -30, z: 20 }),
    mkProp(HN.jackSingle, 43.4, 16.9, 0.85, 0.85, { rotDeg: 25, z: 20 }),
    mkProp(HN.jackSingle, 41.2, 23.4, 0.85, 0.85, { rotDeg: -15, z: 20 }),
    mkProp("modular-suite/props/flora/bush_thorny_bramble.png", 43.4, 15.2, 1.65, 1.35, { rotDeg: 18, z: 22 }),
    mkProp("modular-suite/props/trees_biomes/tree_dead_gnarled.png", 45.8, 24.8, 3.6, 3.6, { rotDeg: -28, z: 32 }),
    mkProp("core-fantasy/hero/hero_autumn_maple.png", 45.8, 4.2, 3.8, 3.8, { rotDeg: 40, z: 32 }),
    mkProp("modular-suite/props/trees_deciduous/tree_golden_birch.png", 45.6, 10.6, 3.4, 3.4, { rotDeg: -22, z: 32 }),
    mkProp("modular-suite/props/flora/bush_autumn_gold.png", 36.6, 24.6, 1.6, 1.6, { z: 24 }),

    // =========================================================================
    // PASS 4 UPPER LAYER (z=29): Corner Cobwebs across Manor, Scullery & Bakehouse
    // =========================================================================
    mkProp(WTH.cobweb, 16.5, 15.0, 1.3, 1.3, { rotDeg: 0, z: 29, shadow: false, opacity: 0.78 }),
    mkProp(WTH.cobweb, 34.4, 15.0, 1.3, 1.3, { rotDeg: 90, z: 29, shadow: false, opacity: 0.78 }),
    mkProp(WTH.cobweb, 16.5, 23.4, 1.3, 1.3, { rotDeg: -90, z: 29, shadow: false, opacity: 0.75 }),
    mkProp(WTH.cobweb, 42.9, 3.6, 1.4, 1.4, { rotDeg: 90, z: 29, shadow: false, opacity: 0.85 }),
    mkProp(WTH.cobweb, 25.0, 3.6, 1.2, 1.2, { rotDeg: 0, z: 29, shadow: false, opacity: 0.75 }),
    mkProp(WTH.cobweb, 12.4, 3.1, 1.2, 1.2, { rotDeg: 90, z: 29, shadow: false, opacity: 0.72 }),
  ];

  // --- PASS 5: BURTONESQUE THREE-TEMPERATURE LIGHTING (1F) ---
  const lights: LightNode[] = [
    // Cool Twilight Indigo & Plum Moonwash Outdoors (keeps exterior dramatic & readable!)
    mkLight("Harvest Moonwash SW Gate", 7.0, 22.0, 10.5, "#6366F1", 0.52, { castShadows: false }),
    mkLight("Plum Moonwash Pumpkin Patch", 4.5, 14.5, 8.5, "#7E22CE", 0.38, { castShadows: false }),
    mkLight("Moonlight East Graveyard", 43.0, 21.0, 10.0, "#6366F1", 0.48, { castShadows: false }),
    // Stained-Glass Directional Moonbeams cutting across the Banquet Hall!
    mkLight("South Bay Moonbeam", 25.5, 25.5, 8.5, "#818CF8", 0.72, {
      coneAngleDeg: 75,
      dirDeg: -90,
      castShadows: true,
    }),
    // Warm Pumpkin-Amber Jack-o'-Lanterns & Cemetery Lanterns
    mkLight("SW Gate Jack-o'-Lanterns", 6.8, 24.8, 5.2, "#F97316", 1.05, { flicker: true }),
    mkLight("Front Porch Jack-o'-Lanterns", 14.4, 11.8, 5.0, "#F59E0B", 1.1, { flicker: true }),
    mkLight("Bakehouse Entry Glow", 8.6, 9.6, 4.5, "#FB923C", 0.95, { flicker: true }),
    mkLight("Garden Jack-o'-Lanterns", 39.2, 17.5, 4.5, "#F97316", 0.95, { flicker: true }),
    // Eerie Emerald Nightmare Underglow bleeding out of Wishing Well & Kitchen Cauldron & Dumbwaiter!
    mkLight("Wishing Well Crypt Glow", 9.2, 15.8, 4.6, "#34D399", 1.05, { flicker: true }),
    mkLight("Kitchen Gravy Cauldron Glow", 33.1, 11.3, 5.2, "#34D399", 1.15, { flicker: true }),
    mkLight("Dumbwaiter Emerald Seep", 29.8, 12.2, 3.6, "#10B981", 0.85, { flicker: true }),
    // Cranberry Ritual Fountain Crimson Glow
    mkLight("Cranberry Fountain Shimmer", 41.2, 20.0, 4.8, "#E11D48", 0.92, { flicker: true }),
    // Warm Cozy Hearth & Bakehouse Ovens
    mkLight("Bakehouse Twin Ovens", 5.4, 6.0, 6.8, "#EA580C", 1.25, { flicker: true }),
    mkLight("Bakehouse Baker Table Lamp", 10.5, 5.5, 5.0, "#FBBF24", 0.85),
    // Manor Foyer & Study Warm Candlelight
    mkLight("Grand Foyer Candelabra", 20.5, 11.8, 6.5, "#F59E0B", 1.05, { flicker: true }),
    mkLight("Study Tiffany Lamp & Skull Candle", 20.2, 6.0, 5.8, "#FBBF24", 0.95, { flicker: true }),
    // Grand Banquet Hall Theatrical Lighting (Blazing Hearth + Twin Candelabras + Cursed Violet Turkey Aura!)
    mkLight("Banquet Grand Hearth Blaze", 33.2, 19.2, 8.8, "#EA580C", 1.38, {
      coneAngleDeg: 155,
      dirDeg: 180,
      flicker: true,
    }),
    mkLight("Banquet West Candelabras", 19.5, 19.2, 7.2, "#F59E0B", 1.05, { flicker: true }),
    mkLight("Banquet Center Candelabras", 25.5, 17.5, 6.8, "#FDE68A", 0.95, { flicker: true }),
    mkLight("Cursed Turkey Arcane Aura", 25.5, 19.2, 4.4, "#A855F7", 0.95, { flicker: true, castShadows: false }),
    // Kitchen & Scullery Stoves
    mkLight("Kitchen Twin Cookstoves", 29.0, 5.2, 7.0, "#F97316", 1.1, { flicker: true }),
    mkLight("Scullery Sconce", 39.2, 9.8, 6.2, "#F59E0B", 0.9, { flicker: true }),
  ];

  // --- DM-ONLY RP MURDER-MYSTERY PINS (1F: Act 2 #5–#13) ---
  const dmNotes: DmNotePin[] = [
    mkNote(
      19.6,
      11.8,
      "NPC",
      "Suspect #4: Master Julian Ashcroft & Fog Ward",
      "THE TRUE CULPRIT (Playing the 'Helpful Old Friend'): Master Julian Ashcroft, Bartholomew's charming clockmaker companion, waits by the sealed gothic front doors. Violet mist locks the manor exit until the murder is solved and the Holiday Door sealed.\n• SOCIAL RP: Julian acts deeply worried and smoothly steers suspicion toward Lady Vivienne ('She argued over the will!') and Chef Gretta ('That spiced cider knocked us all out!').\n• SUBTLE TELLS (DC 15 Perception/Insight): His coat smells strongly of the same lavender soap from 2F Bath (#3), he favors his left heel slightly (broken silver buckle at #13!), and his pocket watch is frozen at 11:15 PM.\n• IF CONFRONTED EARLY UPSTAIRS: If cornered with 2+ hard clues before B1, Julian smashes a violet smoke ampoule (DC 13 Con or blinded 1 rd) and slips through the Study bookcase (#7) or Kitchen toward B1 (#18) to finish his midnight ritual!",
      {
        pinNumber: 5,
        readAloud:
          "A tall, silver-haired gentleman in a dark waistcoat turns from the fog-sealed oak doors, pressing a gloved hand to his chest. 'Thank heavens—you're lucid! Bartholomew vanished before the toast, and the estate gates refuse to open. Help me find out who did this before midnight.'",
      },
    ),
    mkNote(
      25.5,
      19.2,
      "AMBUSH",
      "Crime Scene & Combat #2: The Cursed Gobbler",
      "THE MURDER SCENE (11:15 PM): At the empty crimson Host's Throne (32.1, 19.2) lie Lord Vance's shattered spectacles, a toppled silver goblet (DC 12 Medicine/Nature: Nightshade Cranberry Glaze matching #3 & #13!), and HALF #1 OF THE BRASS WISHBONE SEAL tucked beneath the velvet cushion (DC 12 Investigation).\n\nD&D COMBAT TURN #2 (Level 4–5): Approaching within 10 ft of the table animates THE CURSED GOBBLER (Owlbear stats, 59 HP, AC 14 + Gravy Splash 15-ft cone DC 13 Dex 2d6 acid) + 2 FLYING CARVING KNIVES (Flying Sword stats, AC 15, 17 HP). Remind players of the 2F Chandelier (#4)!\n• RP SOCIAL BYPASS: Calling out Lord Bartholomew's true name or holding up his spectacles/Wishbone half lets a PC make a DC 13 Persuasion/Religion check as an Action—calming the construct after 1–2 rounds so Bartholomew's lingering ghost whispers one final clue: 'The chimes… my old friend stopped the chimes before midnight…'",
      {
        pinNumber: 6,
        readAloud:
          "The grand piano plays a crooked waltz all by itself. Beneath the blazing hearth, the colossal golden roast turkey twitches—purple mist curling from its platter as silver carving knives rise trembling off the tablecloth.",
      },
    ),
    mkNote(
      20.1,
      5.4,
      "SECRET",
      "Study Forensics: Burnt Will, Eclipse Ledger & Secret Door",
      "THREE CRUCIAL DISCOVERIES:\n1. CLEARS VIVIENNE: Charred paper in the corner (DC 11 Investigation) is the altered will—burnt at 11:00 PM with ordinary candle wax, proving Vivienne's crime was petty greed, not murder.\n2. IMPLICATES JULIAN: Tucked beside the brass astrolabe & telescope (DC 13 Investigation/Arcana) is a leather-bound ECLIPSE LEDGER in Julian's crisp hand: '11:47 PM — Holiday Alignment. Pry the Turkey Seal, seat the Pumpkin Crest, and the Gourdlord cancels the Ashcroft blood-debt forever.'\n3. SECRET BOOKCASE DOOR (24.5, 6.2): Pulling the brass-spined cookbook '101 Ways to Serve Guests' (DC 13 Investigation, or automatic with Vivienne's hint from #2) pivots the bookcase silently into the 1F Kitchen (#8)!",
      {
        pinNumber: 7,
        readAloud:
          "Brass astrolabes and star-charts clutter the walnut desk beside a glowing grimoire. A faint curl of burnt parchment smell lingers near the fireplace, while the tall eastern bookcase seems just a hair's breadth crooked.",
      },
    ),
    mkNote(
      26.2,
      8.2,
      "SECRET",
      "Kitchen Forensics: Wiped Cleaver & Dumbwaiter",
      "MURDER WEAPON & BODY ROUTE:\n• MODULAR CHOPPING BOARD (26.2, 8.2): The heavy iron butcher cleaver was hurriedly rinsed—DC 12 Investigation finds a snagged VIOLET VELVET THREAD (exact match to #3's cuff!) and luminous emerald gravy crusted inside its hanging hole.\n• BUBBLING GRAVY CAULDRON (33.1, 11.3): Spilling cursed emerald magic from the B1 portal directly below; touching it deals 1d6 acid.\n• DUMBWAITER SHAFT (29.8, 12.2): Dripping green gravy down the ropes! Small PCs (or Medium DC 12 Acrobatics squeeze) can lower themselves silently straight into the B1 Root Pantry (#15).",
      {
        pinNumber: 8,
      },
    ),
    mkNote(
      8.2,
      5.8,
      "NPC",
      "Suspect #2: Chef Gretta & Combat #1 (Pie-Mimics!)",
      "D&D COMBAT TURN #1 + SOCIAL RP (Innocent of Murder · Guilty of Spiking Cider):\n• TRIGGER: Entering the Bakehouse finds flour-covered Chef Gretta fenced onto her dough trough by 3 SPICED PIE MIMICS (use Animated Rug/Lite Mimic: AC 12, 22 HP each, +4 bite 1d6+2 + sticky crust grapple DC 12)!\n• ROOM HAZARD: Thick suspended flour fills the room—any open flame/Fire Bolt triggers a DC 13 Dex dust-flash (2d6 fire, clears haze).\n• POST-COMBAT SOCIAL RP: Rescuing Gretta unlocks her tearful confession: she DID slip harmless Poppy-Sleep Tincture (bottle stashed in B1 Cider Vault #14) into the pre-dinner cider only to stall impatient guests while her pies baked! She swears someone else stole her kitchen cleaver (#8) and tapped the poisonous Cranberry Ritual Font (#13) for tonight's banquet glaze.",
      {
        pinNumber: 9,
        readAloud:
          "A white haze of flour hangs thick beneath the twin brick ovens. A plump baker brandishes a wooden rolling pin as three steaming pumpkin pies sprout jagged pastry teeth and skitter across the table toward her!",
      },
    ),
    mkNote(
      4.3,
      14.4,
      "NPC",
      "Suspect #3: Barnaby Stitch (Courtyard Witness)",
      "PURE SOCIAL RP (Whimsical Key Witness): Barnaby, the manor's awakened patchwork scarecrow, leans crookedly in the pumpkin patch conversing with restless black crows.\n• RED HERRING: He admits digging the Open Grave in the East Garden (#13) at dusk—Lord Vance paid him to unearth a rusted heirloom strongbox.\n• WINNING HIS TRUST (DC 12 Persuasion/Performance, speaking in rhyme, or soothing the crows): Barnaby drops his riddles and whispers what he saw at 11:15 PM: 'A figure in a dark coat dragging a heavy bundle toward the East Cellar Bulkhead (#13)—limping sharply on one heel, cursing as a SILVER BUCKLE snapped off into the mud, smelling of sweet cranberry and lavender soap!'",
      {
        pinNumber: 10,
        readAloud:
          "A burlap scarecrow topped with a grinning gourd tilts its stitched head as black crows rustle along its straw arms. 'Tick-tock, lost guests, the feast ran late—one host went down through the graveyard gate!'",
      },
    ),
    mkNote(
      9.2,
      15.8,
      "SECRET",
      "Wishing Well Shaft -> B1 Crypt Shortcut",
      "STEALTH SCOUTING & FLANK ROUTE:\n• Peering down the mossy stone well reveals eerie emerald firelight and faint chanting 20 ft below (#16 B1 Crypt Rotunda).\n• DC 12 Perception from the rim lets players spot the glowing Holiday-Tree Portal below before ever descending!\n• Tying a rope to the iron well frame lets the party rappel straight down into the B1 Boss Arena (#16), bypassing locked cellar doors completely.",
      {
        pinNumber: 11,
      },
    ),
    mkNote(
      39.2,
      10.2,
      "TRAP",
      "Scullery: Clockwork-Jammed Cellar Door",
      "SKILL PUZZLE & FORENSIC LINK:\n• The reinforced cellar stair door (37.2, 5.5) leading to B1 Cider Vault (#14) has been deliberately wedged shut from the inside with a precision BRASS CLOCK-GEAR WEDGE.\n• DC 14 Thieves' Tools or DC 15 Athletics pries it open quietly (failing by 5+ snaps the spring with a loud metallic CLANG alerting Julian below!).\n• DC 11 Investigation recognizes the machined brass gear matches Julian Ashcroft's clockmaker craft (#5/#7). Wet muddy boot prints and dark feathers lead straight out the East Back Door (43.5, 11.4) into the Graveyard Garden (#13).",
      {
        pinNumber: 12,
      },
    ),
    mkNote(
      41.2,
      20.0,
      "TRAP",
      "East Garden: Nightshade Font, Silver Buckle & Bulkhead Key",
      "TWO SMOKING GUNS + CELLAR ENTRY:\n• CRANBERRY RITUAL FONT (41.2, 20.0): Bubbling ruby glaze smells delicious. DC 12 Nature/Medicine proves it's laced with nightshade & enchantment—matching the Banquet goblet (#6) and 2F Bathwater (#3). Tasting it heals 2d4 HP, but DC 14 Wis save or Charmed to walk back and sit politely at the Banquet Table!\n• OPEN DUG GRAVE (43.2, 23.8 — DC 11 Investigation): Embedded in the fresh mud beside the skeleton lies a snapped SILVER CLOCK-GEAR SHOE BUCKLE (exact fit for the torn violet cuff in #3 and Barnaby's testimony at #10!), plus the rusted brass key unlocking the Chained Cellar Bulkhead (41.2, 15.5) down to #14!",
      {
        pinNumber: 13,
        readAloud:
          "Crimson liquid burbles gently over mossy octagonal stone while leaning headstones crowd the garden's eastern hedge. Beside a freshly turned grave, rusted iron chains bind wooden storm-cellar doors shut.",
      },
    ),
  ];

  return [
    {
      id: "layer-1f-terrain",
      name: "1F Courtyard & Manor Floors",
      kind: "terrain",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      terrainStrokes,
    },
    {
      id: "layer-1f-paths",
      name: "1F Runners, Stairs & Autumn Ivy",
      kind: "paths",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      paths,
    },
    {
      id: "layer-1f-walls",
      name: "1F Manor, Bakehouse & Iron Fencing",
      kind: "walls",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      walls,
      portals,
    },
    {
      id: "layer-1f-objects",
      name: "1F Feast Props, Trees & Weathering",
      kind: "objects",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      objects,
    },
    {
      id: "layer-1f-lights",
      name: "1F Moonlight, Hearths & Nightmare Glow",
      kind: "lights",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      levelId: lv,
      lights,
    },
    {
      id: "layer-1f-dm",
      name: "1F DM Encounter & Clue Notes",
      kind: "dm_notes",
      visible: true,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      dmNotes,
    },
  ];
}

// ===========================================================================
// LEVEL 2F — CROOKED GUEST BEDROOMS, PILGRIM PARLOR & BANQUET OVERLOOK BALCONY
// ===========================================================================
function build2F(): MapLayer[] {
  const lv = "lvl-2f";
  const manorWall = "modular-suite/walls/harmony/wall_victorian_soot_brick.png";
  const interiorWall = "core-fantasy/walls/mansion_wainscot_wall.png";
  const balustrade = "walls/jugendstil_iron_balustrade.png";

  // Notice: The Banquet Hall void (x=21.5..34.8, y=14.6..23.8) has NO 2F floor fill,
  // so players on the 2F West Overlook Balcony peer straight down onto the 1F Feast!
  const terrainStrokes: TerrainStroke[] = [
    // Guest Chamber 2A (NW Curved Turret Suite, x=16..24.5, y=3..9)
    mkPolyFill(
      "core-fantasy/terrain/aged_dark_floorboards.png",
      [
        { x: 16.0, y: 3.0 },
        { x: 20.5, y: 3.0 },
        { x: 24.5, y: 3.0 },
        { x: 24.5, y: 9.0 },
        { x: 16.0, y: 9.0 },
      ],
      {
        opacity: 1,
        softness: 0.02,
        segmentCurves: [-1.15, null, null, null, null],
      },
    ),
    // Guest Chamber 2B (North Center, x=24.5..33.5, y=3..9.5)
    mkPolyFill("core-fantasy/terrain/tavern_oak_planks.png", rectPts(24.5, 3.0, 33.5, 9.5), {
      opacity: 1,
      softness: 0.02,
      recolor: recolorGrade(0.86, 0.95),
    }),
    // Upper Service Corridor & Dumbwaiter Hall (x=24.5..33.5, y=9.5..14.5)
    mkPolyFill("core-fantasy/terrain/aged_dark_floorboards.png", rectPts(24.5, 9.5, 33.5, 14.5), {
      opacity: 1,
      softness: 0.02,
    }),
    // 2F Grand Stair Landing (x=16..24.5, y=9..14.5)
    mkPolyFill("terrain/herringbone_parquet.png", rectPts(16.0, 9.0, 24.5, 14.5), {
      opacity: 1,
      softness: 0.02,
      recolor: recolorGrade(0.9, 1.0),
    }),
    // 2F West Overlook Balcony (x=16..21.5, y=14.5..24.0) overlooking 1F Grand Banquet Hall!
    mkPolyFill("modular-suite/terrain/funeral_dark_parquet.png", rectPts(16.0, 14.5, 21.5, 24.0), {
      opacity: 1,
      softness: 0.02,
    }),
    // 2F East Bath & Linen Alcove (x=33.5..43.5, y=3..8.5) — checkered tile
    mkPolyFill("modular-suite/terrain/tavern_checker_tile.png", rectPts(33.5, 3.0, 43.5, 8.5), {
      opacity: 1,
      softness: 0.02,
    }),
    // 2F Pilgrim-Portrait Parlor (x=33.5..43.5, y=8.5..14.5) — herringbone parquet
    mkPolyFill("terrain/herringbone_parquet.png", rectPts(33.5, 8.5, 43.5, 14.5), {
      opacity: 1,
      softness: 0.02,
      recolor: recolorGrade(0.88, 1.02),
    }),
  ];

  const paths: SplinePath[] = [
    // Grand Staircase Landing Top (matches 1F x=18.4..23.2, y=10.3!)
    mkPath("modular-suite/paths/harmony/path_stairs_crimson_carpet.png", [
      { x: 18.4, y: 10.3 },
      { x: 23.2, y: 10.3 },
    ], 2.2, { curved: false }),
    // Crimson Corridor Runner connecting Guest Wing -> Parlor -> Overlook Balcony
    mkPath("core-fantasy/paths/royal_crimson_runner.png", [
      { x: 18.8, y: 22.8 },
      { x: 18.8, y: 12.6 },
      { x: 32.8, y: 12.6 },
    ], 1.75, { curved: false, opacity: 0.94 }),
  ];

  const walls: WallSegment[] = [
    // 2F Manor Outer Perimeter (exact alignment with 1F Manor outer walls — OUTWARD South Bay!)
    mkWall(
      manorWall,
      [
        { x: 16.0, y: 3.0 },
        { x: 20.5, y: 3.0 },
        { x: 43.5, y: 3.0 },
        { x: 43.5, y: 14.5 },
        { x: 35.0, y: 14.5 },
        { x: 35.0, y: 24.0 },
        { x: 29.0, y: 24.0 },
        { x: 22.0, y: 24.0 },
        { x: 16.0, y: 24.0 },
      ],
      {
        id: "w-2f-outer",
        closed: true,
        thickness: 0.42,
        segmentCurves: [-1.15, null, null, null, null, null, -1.85, null, null],
      },
    ),
    // Interior Bedroom & Parlor Partitions
    mkWall(interiorWall, [{ x: 16.0, y: 9.0 }, { x: 24.5, y: 9.0 }], { id: "w-2f-bedA-south", thickness: 0.28 }),
    mkWall(interiorWall, [{ x: 24.5, y: 3.0 }, { x: 24.5, y: 11.2 }], { id: "w-2f-bedA-east", thickness: 0.28 }),
    mkWall(interiorWall, [{ x: 24.5, y: 9.5 }, { x: 33.5, y: 9.5 }], { id: "w-2f-bedB-south", thickness: 0.28 }),
    mkWall(interiorWall, [{ x: 33.5, y: 3.0 }, { x: 33.5, y: 14.5 }], { id: "w-2f-east-wing", thickness: 0.3 }),
    mkWall(interiorWall, [{ x: 33.5, y: 8.5 }, { x: 43.5, y: 8.5 }], { id: "w-2f-bath-parlor", thickness: 0.28 }),
    // South wall of Service Corridor overlooking the Banquet Hall Void (x=21.5..35.0, y=14.5)
    mkWall(balustrade, [
      { x: 21.5, y: 24.0 },
      { x: 21.5, y: 14.5 },
      { x: 35.0, y: 14.5 },
    ], { id: "w-2f-balcony-rail", thickness: 0.24, blocksLight: false }),
    // Dumbwaiter Shaft Top Hatch Enclosure (x=29.1..30.5, y=11.5..12.9) — locked to 1F & B1!
    mkWall(balustrade, rectPts(29.1, 11.5, 30.5, 12.9), {
      id: "w-2f-dumbwaiter",
      closed: true,
      thickness: 0.18,
      blocksLight: false,
    }),
  ];

  const portals: PortalNode[] = [
    mkPortal("modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 17.6, 9.0, 1.5, 0, {
      wallId: "w-2f-bedA-south",
      closed: true,
    }),
    mkPortal("modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 27.6, 9.5, 1.5, 0, {
      wallId: "w-2f-bedB-south",
      closed: true,
    }),
    mkPortal("modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 33.5, 6.2, 1.4, 90, {
      wallId: "w-2f-east-wing",
      closed: true,
    }),
    mkPortal("modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 33.5, 11.8, 1.6, 90, {
      wallId: "w-2f-east-wing",
      closed: false,
    }),
    // Upper Floor Windows
    mkPortal("core-fantasy/portals/mansion_mullion_window.png", "window", 18.2, 1.9, 1.8, 0, { wallId: "w-2f-outer" }),
    mkPortal("core-fantasy/portals/mansion_mullion_window.png", "window", 29.0, 3.0, 1.8, 0, { wallId: "w-2f-outer" }),
    mkPortal("core-fantasy/portals/mansion_mullion_window.png", "window", 38.5, 3.0, 1.6, 0, { wallId: "w-2f-outer" }),
    mkPortal("core-fantasy/portals/mansion_mullion_window.png", "window", 43.5, 11.5, 1.8, 90, { wallId: "w-2f-outer" }),
    mkPortal("core-fantasy/portals/mansion_mullion_window.png", "window", 16.0, 19.2, 1.8, 90, { wallId: "w-2f-outer" }),
  ];

  const objects: ObjectStamp[] = [
    // --- ROOM 2A: Autumn Canopy Guest Chamber (Party Wake-Up Room #1!) ---
    mkProp(HN.spiralRug, 20.5, 6.4, 2.2, 4.0, { rotDeg: 90, z: 8, shadow: false }),
    mkProp("core-fantasy/hero/hero_noble_canopy_bed.png", 21.8, 4.9, 2.5, 2.8, {
      rotDeg: 180,
      z: 16,
      tintHex: "#9A3412",
      tintStrength: 0.45,
    }),
    mkProp("modular-suite/props/bedroom_home/home_bare_nightstand.png", 23.6, 4.0, 0.9, 0.9, { z: 16 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_table_bedside_amber_lamp.png", 23.6, 4.0, 0.55, 0.55, { z: 22 }),
    mkProp("modular-suite/props/bedroom_home/home_oak_wardrobe.png", 16.7, 6.2, 0.95, 2.0, { z: 16 }),
    mkProp("modular-suite/props/bedroom_home/home_vanity_mirror_brush.png", 18.2, 3.3, 1.35, 0.85, { z: 17 }),
    mkProp("modular-suite/props/bedroom_home/home_rocking_chair.png", 18.2, 7.2, 1.05, 1.05, { rotDeg: 35, z: 18 }),
    mkProp("modular-suite/props/bedroom_home/home_sleeping_tabby_cat.png", 20.8, 7.6, 0.72, 0.72, { rotDeg: -22, z: 18 }),
    mkProp("core-fantasy/hero/hero_adventurer_gear.png", 23.2, 7.5, 1.35, 1.1, { rotDeg: -18, z: 17 }),
    // Mysterious blown autumn leaves, Gourdlord invitations, loose pilgrim hat & feathers on bedroom floor!
    mkProp(HN.leafWhirl, 18.4, 4.1, 2.0, 2.0, { rotDeg: 22, z: 10, shadow: false, opacity: 0.9 }),
    mkProp(HN.invitations, 21.0, 6.6, 0.9, 0.8, { rotDeg: -24, z: 12, shadow: false }),
    mkProp(HN.pilgrimHat, 19.2, 6.7, 0.68, 0.68, { rotDeg: 32, z: 18 }),
    mkProp(HN.inviteSingle, 22.6, 5.9, 0.44, 0.61, { rotDeg: -18, z: 13, shadow: false }),
    mkProp(HN.feathers, 19.8, 7.8, 1.25, 1.25, { rotDeg: 65, z: 10, shadow: false }),

    // --- ROOM 2B: Clockmaker & Tailor's Guest Chamber (Party Wake-Up Room #2!) ---
    mkProp("core-fantasy/colorable/woven_oval_rug_colorable.png", 29.0, 6.6, 4.0, 2.6, {
      z: 8,
      shadow: false,
      tintHex: "#92400E",
      tintStrength: 0.85,
    }),
    mkProp("core-fantasy/colorable/inn_double_bed_colorable.png", 26.5, 4.8, 2.1, 2.4, {
      rotDeg: 180,
      z: 16,
      tintHex: "#581C38",
    }),
    mkProp("core-fantasy/colorable/inn_single_bed_colorable.png", 31.8, 4.8, 1.45, 2.3, {
      rotDeg: 180,
      z: 16,
      tintHex: "#B45309",
    }),
    mkProp("modular-suite/props/bedroom_home/home_brass_footlocker.png", 26.5, 6.7, 1.35, 0.75, { z: 17 }),
    mkProp("modular-suite/props/bedroom_home/home_patchwork_quilts.png", 31.6, 7.2, 1.05, 0.95, { rotDeg: 24, z: 17 }),
    mkProp("core-fantasy/hero/hero_scholar_desk.png", 29.3, 4.0, 1.85, 1.15, { z: 16 }),
    mkProp("modular-suite/props/library_alchemy/arc_candle_skull.png", 29.7, 3.9, 0.52, 0.52, { z: 22 }),
    mkProp(HN.invitations, 28.9, 4.1, 0.88, 0.78, { rotDeg: -14, z: 22, shadow: false }),
    mkProp(HN.inkwellQuill, 28.45, 3.9, 0.46, 0.50, { rotDeg: 18, z: 23 }),
    mkProp("modular-suite/props/bedroom_home/home_potted_fern.png", 32.6, 8.6, 0.9, 0.9, { z: 18 }),
    mkProp(HN.jackSingle, 25.3, 8.6, 0.78, 0.78, { rotDeg: 32, z: 20 }),

    // --- ROOM 2C-NORTH: Upper Bath & Linen Alcove (x=33.5..43.5, y=3.0..8.5) — PASS 6 DRESSED! ---
    mkProp(HN.spiralRug, 38.6, 6.2, 2.1, 4.2, { rotDeg: 90, z: 8, shadow: false }),
    mkProp("modular-suite/props/bedroom_home/home_copper_bathtub.png", 41.2, 4.6, 2.3, 1.25, { rotDeg: 0, z: 16 }),
    mkProp("modular-suite/props/bedroom_home/home_washstand_basin.png", 36.2, 3.9, 1.2, 0.9, { z: 16 }),
    mkProp("modular-suite/props/bedroom_home/home_laundry_basket.png", 34.8, 7.3, 1.05, 1.05, { z: 17 }),
    mkProp("modular-suite/props/bedroom_home/home_oak_wardrobe.png", 38.4, 3.8, 1.8, 0.95, { z: 16 }),
    mkProp("modular-suite/props/bedroom_home/home_vanity_mirror_brush.png", 39.2, 7.6, 1.4, 0.85, { rotDeg: 180, z: 17 }),
    mkProp("modular-suite/props/bedroom_home/home_rush_seat_stool.png", 39.2, 6.6, 0.72, 0.72, { z: 17 }),
    mkProp("modular-suite/props/bedroom_home/home_potted_fern.png", 34.4, 4.0, 0.9, 0.9, { z: 18 }),
    mkProp("modular-suite/props/bedroom_home/home_chamber_pot.png", 42.3, 7.4, 0.65, 0.65, { z: 17 }),
    mkProp("modular-suite/props/crowded_family/cf_folded_baby_blankets_stack.png", 36.6, 7.5, 0.9, 0.9, { z: 17 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_parlor_pleated_cream.png", 42.4, 5.8, 0.9, 0.9, { z: 20 }),
    // Faint ruby-cranberry tinted puddle beside the copper tub — visual forensic clue (#3)!
    mkProp(WTH.puddle, 41.0, 5.9, 1.75, 1.25, {
      rotDeg: 14,
      z: 9,
      shadow: false,
      opacity: 0.78,
      recolor: recolorTint("#BE123C", 0.58, 0.96, 1.15),
    }),

    // --- ROOM 2C-SOUTH: Pilgrim-Portrait Parlor (x=33.5..43.5, y=8.5..14.5) ---
    mkProp(HN.spiralRug, 38.5, 11.5, 2.5, 5.0, { rotDeg: 90, z: 8, shadow: false }),
    mkProp("core-fantasy/hero/hero_tavern_hearth.png", 42.7, 11.5, 1.4, 3.0, { rotDeg: 90, z: 16 }),
    mkProp("core-fantasy/hero/hero_velvet_sofa.png", 38.0, 9.6, 2.4, 1.15, { rotDeg: 0, z: 16 }),
    mkProp("core-fantasy/colorable/padded_chair_colorable.png", 36.2, 12.8, 1.05, 1.05, {
      rotDeg: -40,
      z: 17,
      tintHex: "#9A3412",
    }),
    mkProp("core-fantasy/colorable/padded_chair_colorable.png", 40.4, 13.0, 1.05, 1.05, {
      rotDeg: 140,
      z: 17,
      tintHex: "#581C38",
    }),
    mkProp("objects/grand_tea_table.png", 38.4, 11.6, 1.85, 1.35, { z: 16 }),
    mkProp("modular-suite/props/music_theater_tea/tea_porcelain_set.png", 38.1, 11.6, 0.72, 0.72, { z: 22 }),
    mkProp("modular-suite/props/music_theater_tea/tea_chess_board.png", 38.9, 11.6, 0.65, 0.65, { z: 22 }),
    mkProp("modular-suite/props/music_theater_tea/mus_mahogany_harp.png", 42.0, 9.4, 1.1, 1.1, { rotDeg: -35, z: 18 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_parlor_fringed_crimson.png", 35.0, 9.5, 0.95, 0.95, { z: 20 }),
    mkProp(HN.cornucopia, 35.2, 13.4, 1.3, 1.4, { rotDeg: 35, z: 18 }),

    // --- UPPER SERVICE CORRIDOR & CREAKING DUMBWAITER (x=24.5..33.5, y=9.5..14.5) ---
    mkProp("portals/machine_steel_hatch.png", 29.8, 12.2, 1.2, 1.2, {
      z: 14,
      recolor: recolorTint("#34D399", 0.55, 0.95, 1.1),
    }),
    mkProp(HN.gravyPuddle, 29.8, 12.2, 2.25, 2.15, { rotDeg: 24, z: 9, shadow: false, opacity: 0.92 }),
    mkProp(HN.pilgrimCoatRack, 25.6, 10.6, 1.35, 1.35, { rotDeg: -22, z: 19 }),
    mkProp(HN.jackSingle, 25.4, 13.5, 0.8, 0.8, { rotDeg: 18, z: 20 }),
    mkProp(HN.jackSingle, 32.4, 13.5, 0.8, 0.8, { rotDeg: -22, z: 20 }),

    // --- 2F WEST OVERLOOK BALCONY & HANGING BANQUET CHANDELIERS! ---
    mkProp(HN.skullConsole, 16.8, 17.0, 1.85, 1.05, { rotDeg: 90, z: 18 }),
    mkProp(HN.skullConsole, 16.8, 21.6, 1.85, 1.05, { rotDeg: 90, z: 18 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_iron.png", 17.4, 15.4, 1.1, 1.1, { z: 20 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_iron.png", 17.4, 23.0, 1.1, 1.1, { z: 20 }),
    mkProp("modular-suite/props/bedroom_home/home_rocking_chair.png", 17.6, 19.2, 1.1, 1.1, { rotDeg: 90, z: 18 }),
    mkProp(HN.leafWhirl, 19.8, 18.0, 1.75, 1.75, { rotDeg: -20, z: 10, shadow: false, opacity: 0.82 }),
    mkProp(HN.cornSheaf, 17.0, 23.3, 1.2, 1.2, { z: 19 }),
    mkProp(HN.wreathArch, 21.5, 19.2, 2.8, 1.05, { rotDeg: 90, z: 24 }),
    // Grand Hanging Chandeliers suspended out over the Open Banquet Hall Void (tactical swing/drop!)
    mkProp("modular-suite/props/harmony_lighting/lgt_ceiling_banquet_brass_chandelier.png", 25.5, 19.2, 2.6, 2.6, { z: 28 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_ceiling_banquet_brass_chandelier.png", 30.8, 19.2, 2.2, 2.2, { z: 28 }),
    // Cobwebs in 2F corners
    mkProp(WTH.cobweb, 16.5, 23.4, 1.3, 1.3, { rotDeg: -90, z: 29, shadow: false, opacity: 0.78 }),
    mkProp(WTH.cobweb, 42.8, 3.6, 1.3, 1.3, { rotDeg: 90, z: 29, shadow: false, opacity: 0.78 }),
  ];

  const lights: LightNode[] = [
    mkLight("2F Bedroom A Bedside Lamp", 23.0, 4.5, 5.8, "#F59E0B", 0.98, { flicker: true }),
    mkLight("2F Bedroom B Skull Candle", 29.5, 4.5, 5.5, "#F97316", 0.92, { flicker: true }),
    mkLight("2F Bath Warm Lamp", 39.2, 5.8, 5.6, "#F59E0B", 0.92, { flicker: true }),
    mkLight("2F Parlor Hearth & Crimson Lamp", 40.2, 11.5, 6.8, "#EA580C", 1.15, { flicker: true }),
    mkLight("2F Dumbwaiter Emerald Glow", 29.8, 12.2, 4.2, "#34D399", 1.0, { flicker: true }),
    mkLight("2F Balcony Candelabras", 18.8, 19.2, 6.5, "#F59E0B", 1.05, { flicker: true }),
    mkLight("2F Hanging Banquet Chandelier W", 25.5, 19.2, 7.2, "#FDE68A", 1.15, { flicker: true, castShadows: false }),
    mkLight("2F Hanging Banquet Chandelier E", 30.8, 19.2, 6.0, "#FBBF24", 0.95, { flicker: true, castShadows: false }),
  ];

  // --- DM-ONLY RP MURDER-MYSTERY PINS (2F: Act 1 #1–#4) ---
  const dmNotes: DmNotePin[] = [
    mkNote(
      20.5,
      6.0,
      "NOTE",
      "ACT 1 START: Waking Up at 11:47 PM",
      "MYSTERY SETUP: Lord Bartholomew Vance was murdered at 11:15 PM just before his Midnight Toast. A violet Hospitality Ward seals the manor until the party unmasks the killer (Master Julian Ashcroft) and reunites BOTH halves of the Brass Wishbone Seal (#6 & #14) at the B1 Holiday Portal (#18).\n\nCLUES IN 2A & 2B: Every PC holds a wax-sealed invitation ('Midnight Feast — Attendance Mandatory'). On 2A's rug sits a dropped buckled pilgrim hat (red herring: belongs to Lady Vivienne from her 11:00 PM hurry). On 2B's desk sits a crow-quill receipt noting '11:00 PM — Final Cider Tasting in Banquet Hall' in Julian's hand. DC 12 Medicine: everyone's grogginess came from harmless Poppy-Sleep Tincture (#9/#14), NOT deadly poison.",
      {
        pinNumber: 1,
        readAloud:
          "You jolt awake to the chime of a grandfather clock striking a quarter to midnight—heads swimming, mouths tasting of spiced apple cider, burnt cinnamon, and ozone. Outside the crooked windows, violet fog presses tight against the iron gates.",
      },
    ),
    mkNote(
      38.5,
      11.5,
      "NPC",
      "Suspect #1: Lady Vivienne Vance (Parlor)",
      "SOCIAL RP (Innocent of Murder · Guilty of Theft): Lord Vance's sharp-tongued gothic niece sits sipping cold tea while the oil portraits track the PCs.\n• HER LIE: Claims she stayed in the Parlor all night.\n• DC 12 Insight: She's terrified of scandal, not blood—her fingertips smell faintly of scorched paper.\n• BREAK HER ALIBI (with burnt will from #7 Study, or DC 14 Persuasion/Intimidation): She admits sneaking into the Study at 11:00 PM to burn her uncle's altered will (which left the estate to the Bakehouse Guild). Leaving at 11:05 PM, she heard heavy dragging and smelled emerald gravy near the Dumbwaiter (#4), and saw someone duck into the 2F Bath (#3)!\n• REWARD: Reveals the Study's secret bookcase title ('101 Ways to Serve Guests' at #7) and confirms the manor sits atop an ancient Holiday Door.",
      {
        pinNumber: 2,
        readAloud:
          "A brass harp hums softly on its own as a pale woman in mourning plum looks up over her teacup. 'Finally awake? How convenient. My uncle is missing, the doors won't budge, and I'd appreciate it if you didn't touch the heirlooms.'",
      },
    ),
    mkNote(
      41.0,
      5.2,
      "SECRET",
      "2F Bath Forensics: Washed Glaze & Torn Cuff",
      "CRITICAL EVIDENCE (Links Killer to #6, #8 & #13): Someone rushed in here at ~11:25 PM to wash blood and spiced glaze off their hands and sleeves.\n• COPPER TUB & RUBY PUDDLE (DC 12 Nature/Medicine): The faintly crimson bathwater isn't just wine—it's Nightshade-laced Cranberry Glaze, an exact chemical match to the Banquet goblet (#6) and East Garden Fountain (#13).\n• LAUNDRY BASKET (34.8, 7.3 — DC 11 Investigation): Stuffed beneath clean linens is a torn VIOLET VELVET CUFF reeking of lavender soap—with fresh thread tears where a heavy SILVER CLOCK-GEAR BUCKLE snapped off (matching the buckle in #13's open grave and Barnaby's testimony at #10!).",
      {
        pinNumber: 3,
        readAloud:
          "Steam still clings faintly to the copper bathtub's rim. A thin pinkish-ruby puddle glistens across the checkered tile, smelling sharply of spiced cranberries masked beneath too much lavender soap.",
      },
    ),
    mkNote(
      21.5,
      19.2,
      "SECRET",
      "Dumbwaiter Smear & Overlook Balcony",
      "VERTICAL CLUE & TACTICAL ADVANTAGE:\n• DUMBWAITER HATCH (29.8, 12.2): Fresh emerald gravy smears the wooden frame. Listening (DC 12 Perception) catches bubbling cauldrons on 1F (#8) and faint metallic ticking deep underground in B1 (#15/#18).\n• OVERLOOK BALCONY (16 ft above #6 Banquet Hall): Players peering over the iron railing spot the overturned chairs, shattered plates, and Lord Vance's empty throne below BEFORE walking into #6.\n• TACTICAL OPTION FOR COMBAT #2: Severing either chandelier chain (AC 13, 10 HP) drops a blazing brass chandelier straight onto the banquet table (4d6 bludgeoning + 2d6 fire, DC 14 Dex half)—auto-breaking the Cursed Gobbler's carapace!",
      {
        pinNumber: 4,
        readAloud:
          "From the creaking iron balustrade you peer sixteen feet down into the candlelit Banquet Hall. Chairs lie toppled, silver plates lie cracked—and the crimson Host's Throne at the head of the feast sits ominously empty.",
      },
    ),
  ];

  return [
    {
      id: "layer-2f-terrain",
      name: "2F Guest Wing & Balcony Floors",
      kind: "terrain",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      terrainStrokes,
    },
    {
      id: "layer-2f-paths",
      name: "2F Crimson Runners & Stair Landing",
      kind: "paths",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      paths,
    },
    {
      id: "layer-2f-walls",
      name: "2F Manor Walls & Balcony Balustrade",
      kind: "walls",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      walls,
      portals,
    },
    {
      id: "layer-2f-objects",
      name: "2F Bedrooms, Parlor & Chandeliers",
      kind: "objects",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      objects,
    },
    {
      id: "layer-2f-lights",
      name: "2F Lamps, Hearth & Chandelier Glow",
      kind: "lights",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      levelId: lv,
      lights,
    },
    {
      id: "layer-2f-dm",
      name: "2F DM Wake-Up & Balcony Notes",
      kind: "dm_notes",
      visible: false,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      dmNotes,
    },
  ];
}

// ===========================================================================
// LEVEL B1 — SPICED-CIDER VAULT, ROOT LARDER & THE HOLIDAY-DOOR GRAVY CRYPT
// ===========================================================================
function buildB1(): MapLayer[] {
  const lv = "lvl-b1";
  const cellarWall = "modular-suite/walls/wall_cellar_brick.png";
  const cryptWall = "modular-suite/walls/harmony/wall_lichen_crypt_masonry.png";

  // 1. Subterranean Cavern System (Breached Tunnel + Circular Holiday-Door Gravy Crypt!)
  // Uses undergroundFill: false over an opaque midnight subterranean bedrock terrain base so
  // brick cellars (East) and jagged organic cavern crypts (West) blend seamlessly!
  const caveSystem: CaveDungeonSystem = {
    id: "cave-b1-holiday-crypt",
    themeId: "mossy_grotto",
    floorAssetId: "core-fantasy/terrain/cavern_rough_stone.png",
    wallAssetId: "modular-suite/walls/cave_mossy_grotto.png",
    wallThicknessCells: 0.72,
    outerRimCells: 0.65,
    outerRimColorHex: "#1E1630",
    roughness: 0.68,
    blocksLight: true,
    undergroundFill: false,
    undergroundColorHex: "#0B0914",
    floorRecolor: recolorGrade(0.82, 0.92),
    operations: [
      // Circular Boss Rotunda centered right around the Wishing Well shaft & Holiday Portal (x=4.8..18.2, y=9.2..22.8)
      {
        id: "cave-op-rotunda-core",
        kind: "brush",
        points: [
          { x: 11.4, y: 16.0 },
          { x: 10.0, y: 13.8 },
          { x: 13.0, y: 13.8 },
          { x: 14.2, y: 16.0 },
          { x: 12.6, y: 18.4 },
          { x: 9.8, y: 18.4 },
          { x: 8.6, y: 16.0 },
        ],
        radiusCells: 4.3,
        organicRoughness: 0.52,
        seed: 1126,
      },
      // Breached Cavern Passage linking Root Larder (x=23.5, y=14.8) cleanly into the Crypt Rotunda!
      {
        id: "cave-op-breach-tunnel",
        kind: "brush",
        points: [
          { x: 22.0, y: 14.8 },
          { x: 19.6, y: 15.5 },
          { x: 17.4, y: 16.0 },
          { x: 15.2, y: 16.0 },
        ],
        radiusCells: 1.95,
        organicRoughness: 0.58,
        seed: 1127,
      },
      // Small Ossuary Alcove off North side of Crypt
      {
        id: "cave-op-ossuary-alcove",
        kind: "brush",
        points: [
          { x: 11.4, y: 10.6 },
          { x: 11.4, y: 9.4 },
        ],
        radiusCells: 2.1,
        organicRoughness: 0.58,
        seed: 1128,
      },
    ],
    entrances: [
      {
        id: "cave-ent-larder-breach",
        x: 23.85,
        y: 14.8,
        normalRad: 0,
        widthCells: 3.1,
        fadeLengthCells: 2.0,
        thresholdStyle: "rock_mouth",
        showMarker: false,
        markerLabel: "",
        markerDmOnly: true,
      },
    ],
  };

  // 2. Opaque Subterranean Earth Void + Brick Cellar Floors
  const terrainStrokes: TerrainStroke[] = [
    // Deep Burtonesque Midnight Bedrock covering entire B1 canvas (blocks any 1F bleed!)
    mkPolyFill("core-fantasy/terrain/soot_ash_floor.png", rectPts(0, 0, 48, 27), {
      opacity: 1,
      softness: 0,
      textureScale: 1.4,
      recolor: recolorTint("#130E20", 0.88, 0.36, 0.7, "full"),
    }),
    // Spiced-Cider & Wine Cellar Vault (x=31.5..43.5, y=3.5..15.5)
    mkPolyFill("core-fantasy/terrain/crypt_mossy_cobble.png", rectPts(31.5, 3.5, 43.5, 15.5), {
      opacity: 1,
      softness: 0.02,
      recolor: recolorGrade(0.86, 0.95),
    }),
    // Root Pantry & Dumbwaiter Larder (x=23.5..31.5, y=9.5..17.5)
    mkPolyFill("core-fantasy/terrain/dungeon_flagstone.png", rectPts(23.5, 9.5, 31.5, 17.5), {
      opacity: 1,
      softness: 0.02,
      recolor: recolorGrade(0.85, 0.92),
    }),
    // Ritual Stone Dais centered in the Holiday-Door Gravy Crypt (x=8.2..14.6, y=13.0..19.0)
    mkBrush("modular-suite/terrain/temple_mosaic_atrium.png", [{ x: 11.4, y: 16.0 }], 3.5, {
      opacity: 0.72,
      softness: 0.45,
      recolor: recolorTint("#4C1D95", 0.4, 0.75, 0.9),
    }),
  ];

  const paths: SplinePath[] = [
    // Cellar Stone Stairs rising back up to 1F Scullery (exact lock: x=37.6..41.2, y=5.5!)
    mkPath("core-fantasy/paths/stone_dungeon_stairs.png", [
      { x: 37.6, y: 5.5 },
      { x: 41.2, y: 5.5 },
    ], 2.0, { curved: false }),
    // Outdoor Storm Bulkhead Steps rising to 1F East Garden (exact lock: x=41.2, y=15.0!)
    mkPath("core-fantasy/paths/stone_dungeon_stairs.png", [
      { x: 41.2, y: 13.0 },
      { x: 41.2, y: 15.2 },
    ], 1.7, { curved: false }),
    // Hanging Dungeon Chains draped across the Crypt Ritual Floor
    mkPath("core-fantasy/paths/dungeon_iron_chains.png", [
      { x: 7.4, y: 13.2 },
      { x: 10.2, y: 14.2 },
      { x: 13.2, y: 15.5 },
    ], 0.42, { opacity: 0.85 }),
    mkPath("core-fantasy/paths/dungeon_iron_chains.png", [
      { x: 7.4, y: 18.8 },
      { x: 10.4, y: 17.8 },
      { x: 13.2, y: 16.5 },
    ], 0.42, { opacity: 0.85 }),
  ];

  const walls: WallSegment[] = [
    // Spiced-Cider & Wine Cellar Masonry Enclosure
    mkWall(
      cellarWall,
      [
        { x: 31.5, y: 3.5 },
        { x: 43.5, y: 3.5 },
        { x: 43.5, y: 15.5 },
        { x: 31.5, y: 15.5 },
      ],
      { id: "w-b1-cider-vault", closed: true, thickness: 0.42 },
    ),
    // Root Pantry & Dumbwaiter Larder Masonry Walls (Open West Breach into Cave Tunnel!)
    mkWall(
      cryptWall,
      [
        { x: 23.5, y: 13.2 },
        { x: 23.5, y: 9.5 },
        { x: 31.5, y: 9.5 },
      ],
      { id: "w-b1-larder-north", thickness: 0.4 },
    ),
    mkWall(
      cryptWall,
      [
        { x: 23.5, y: 16.4 },
        { x: 23.5, y: 17.5 },
        { x: 31.5, y: 17.5 },
        { x: 31.5, y: 15.5 },
      ],
      { id: "w-b1-larder-south", thickness: 0.4 },
    ),
    // Dumbwaiter Shaft Bottom Cage (exact lock x=29.1..30.5, y=11.5..12.9!)
    mkWall("walls/jugendstil_iron_balustrade.png", rectPts(29.1, 11.5, 30.5, 12.9), {
      id: "w-b1-dumbwaiter",
      closed: true,
      thickness: 0.18,
      blocksLight: false,
    }),
  ];

  const portals: PortalNode[] = [
    // Iron-Barred Arch between Cider Vault & Root Larder
    mkPortal("modular-suite/portals/harmony/gate_dungeon_spiked_portcullis.png", "gate", 31.5, 12.8, 2.0, 90, {
      wallId: "w-b1-cider-vault",
      closed: false,
    }),
    // Top of B1 Stone Bulkhead Hatch (aligned with 1F East Garden!)
    mkPortal("modular-suite/portals/harmony/hatch_oak_cellar_bulkhead.png", "hatch", 41.2, 15.3, 1.8, 0, {
      wallId: "w-b1-cider-vault",
      closed: true,
    }),
  ];

  const objects: ObjectStamp[] = [
    // =========================================================================
    // ZONE B1D — THE HOLIDAY-DOOR GRAVY CRYPT (ACT 3 CLIMAX BOSS ARENA!)
    // =========================================================================
    // Arcane Glowing Ritual Circle centered around the Crypt Dais (z=10)
    mkProp("core-fantasy/colorable/arcane_ritual_circle_colorable.png", 11.4, 16.0, 8.6, 8.6, {
      z: 10,
      shadow: false,
      opacity: 0.88,
      tintHex: "#A855F7",
      tintStrength: 0.95,
    }),
    // Swirling Luminous Emerald Gravy Puddle radiating out from the Boss Cauldron!
    mkProp(HN.gravyPuddle, 13.5, 16.0, 4.2, 4.0, { rotDeg: 22, z: 11, shadow: false, opacity: 0.95 }),
    // SHOWSTOPPER #1: CARVED HOLIDAY-TREE PORTAL THRESHOLD (West Focal Point!)
    mkProp(HN.holidayPortal, 7.0, 16.0, 3.8, 3.7, { rotDeg: 0, z: 22 }),
    // Flanking Crypt Gargoyle Sentinels & Underground Moonlight Pumpkins!
    mkProp(HN.gargoylePerch, 7.4, 12.6, 1.4, 1.45, { rotDeg: 35, z: 22 }),
    mkProp(HN.gargoylePerch, 7.4, 19.4, 1.4, 1.45, { rotDeg: -35, flipX: true, z: 22 }),
    mkProp(HN.pumpkinPatch, 9.6, 14.2, 2.1, 2.1, { rotDeg: 40, z: 14 }),
    mkProp(HN.skullConsole, 11.4, 21.3, 2.0, 1.15, { rotDeg: 180, z: 19 }),
    mkProp(HN.spilledBanquet, 12.4, 13.4, 1.4, 1.2, { rotDeg: 35, z: 14, shadow: false }),
    // SHOWSTOPPER #2: COLOSSAL BUBBLING EMERALD GRAVY CAULDRON (Center-East Boss Anchor!)
    mkProp(HN.gravyCauldron, 13.5, 16.0, 2.85, 2.55, { rotDeg: 15, z: 22 }),
    // Moonlit Wishing-Well Shaft Drop Spot (exact lock to 1F Well at x=9.2, y=15.8!)
    mkProp(WTH.puddle, 9.2, 15.8, 2.4, 2.4, { z: 12, shadow: false, opacity: 0.82 }),
    // Ritual Offerings, Cornucopias, Jack-o'-Lanterns & Mossy Pillars Ringing the Arena!
    mkProp("modular-suite/props/harmony_arch/col_gothic_clustered_mossy.png", 9.0, 12.2, 1.1, 1.1, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_gothic_clustered_mossy.png", 14.0, 12.2, 1.1, 1.1, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_gothic_clustered_mossy.png", 9.0, 19.8, 1.1, 1.1, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_gothic_clustered_mossy.png", 14.0, 19.8, 1.1, 1.1, { z: 24 }),
    mkProp("modular-suite/props/temple_ritual/tmp_fire_brazier.png", 8.2, 13.4, 1.1, 1.1, { z: 20 }),
    mkProp("modular-suite/props/temple_ritual/tmp_fire_brazier.png", 8.2, 18.6, 1.1, 1.1, { z: 20 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_iron.png", 15.2, 13.8, 1.15, 1.15, { z: 20 }),
    mkProp("modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_iron.png", 15.2, 18.2, 1.15, 1.15, { z: 20 }),
    mkProp(HN.cornucopia, 10.6, 12.6, 1.65, 1.75, { rotDeg: 45, z: 19 }),
    mkProp(HN.cornucopia, 10.6, 19.4, 1.65, 1.75, { rotDeg: -45, flipX: true, z: 19 }),
    mkProp(HN.jackCluster, 12.4, 11.4, 1.65, 1.6, { rotDeg: 20, z: 20 }),
    mkProp(HN.jackCluster, 12.4, 20.6, 1.65, 1.6, { rotDeg: -28, z: 20 }),
    mkProp(HN.jackSingle, 6.2, 13.6, 0.9, 0.9, { rotDeg: 35, z: 20 }),
    mkProp(HN.jackSingle, 6.2, 18.4, 0.9, 0.9, { rotDeg: -22, z: 20 }),
    mkProp(HN.cornSheaf, 16.0, 14.4, 1.35, 1.35, { z: 18 }),
    mkProp(HN.cornSheaf, 16.0, 17.6, 1.35, 1.35, { rotDeg: 40, z: 18 }),
    // North Ossuary Alcove (x=11.4, y=9.4)
    mkProp("modular-suite/props/subterranean_caves/sub_ossuary_skull_alcove.png", 11.4, 8.6, 2.4, 1.3, { z: 18 }),
    mkProp("core-fantasy/hero/hero_bone_pile.png", 10.4, 10.2, 1.4, 1.2, { rotDeg: 25, z: 16 }),
    mkProp("modular-suite/props/library_alchemy/arc_alembic_still.png", 12.8, 10.2, 1.15, 1.15, { z: 18 }),
    // Glowing Cavern Mushrooms & Skeleton Clutter along Breached Tunnel (x=17..23, y=14..17.5)
    mkProp("core-fantasy/colorable/giant_mushroom_colorable.png", 18.4, 14.4, 1.1, 1.1, {
      z: 18,
      tintHex: "#A855F7",
    }),
    mkProp("core-fantasy/colorable/mushroom_cluster_colorable.png", 20.8, 17.1, 1.1, 1.1, {
      z: 18,
      tintHex: "#10B981",
    }),
    mkProp("modular-suite/props/subterranean_caves/sub_scattered_skeleton_remains.png", 19.6, 15.8, 1.4, 1.1, {
      rotDeg: 38,
      z: 15,
    }),
    mkProp(HN.feathers, 21.8, 15.4, 1.5, 1.5, { rotDeg: -25, z: 14, shadow: false }),
    mkProp(HN.feathers, 16.8, 16.0, 1.6, 1.6, { rotDeg: 80, z: 14, shadow: false }),

    // =========================================================================
    // ZONE B1B — ROOT PANTRY & DUMBWAITER LARDER (x=23.5..31.5, y=9.5..17.5)
    // =========================================================================
    mkProp("portals/machine_steel_hatch.png", 29.8, 12.2, 1.2, 1.2, {
      z: 14,
      recolor: recolorTint("#10B981", 0.6, 0.9, 1.1),
    }),
    mkProp(HN.gravyPuddle, 29.8, 12.4, 2.6, 2.5, { rotDeg: -18, z: 10, shadow: false, opacity: 0.94 }),
    mkProp("modular-suite/props/subterranean_caves/sub_root_cellar_potato_bins.png", 26.2, 10.6, 2.6, 1.3, { z: 16 }),
    mkProp("modular-suite/props/subterranean_caves/sub_preserved_jars_pantry_shelf.png", 29.5, 10.3, 2.4, 1.0, { z: 16 }),
    mkProp("modular-suite/props/subterranean_caves/sub_preserved_jars_pantry_shelf.png", 26.8, 16.6, 2.6, 1.0, { z: 16 }),
    mkProp("modular-suite/props/farm_stable/frm_cabbage_carrot_crate.png", 24.7, 12.2, 1.15, 1.15, { rotDeg: 14, z: 17 }),
    mkProp(HN.gourdBasket, 29.8, 16.2, 1.25, 1.25, { rotDeg: -25, z: 17 }),
    mkProp("modular-suite/props/bakery/bak_flour_sack.png", 24.8, 16.4, 0.95, 0.95, { rotDeg: 28, z: 17 }),
    mkProp("modular-suite/props/kitchen/kit_grain_sack.png", 28.4, 14.4, 1.0, 1.0, { rotDeg: -12, z: 17 }),
    mkProp(HN.jackSingle, 24.4, 13.8, 0.8, 0.8, { rotDeg: 22, z: 20 }),

    // =========================================================================
    // ZONE B1A — SPICED-CIDER & WINE BARREL VAULT (x=31.5..43.5, y=3.5..15.5)
    // =========================================================================
    mkProp("modular-suite/props/subterranean_caves/sub_wine_cask_rack_double.png", 33.8, 5.2, 2.8, 1.5, { z: 16 }),
    mkProp("modular-suite/props/subterranean_caves/sub_wine_cask_rack_double.png", 33.8, 7.6, 2.8, 1.5, { z: 16 }),
    mkProp("modular-suite/props/subterranean_caves/sub_dusty_wine_bottle_shelf.png", 35.4, 14.5, 2.8, 1.0, { z: 16 }),
    mkProp("core-fantasy/hero/hero_wine_rack.png", 38.4, 14.4, 2.4, 1.1, { z: 16 }),
    mkProp("core-fantasy/hero/hero_ale_keg_rack.png", 42.2, 9.2, 1.4, 2.6, { rotDeg: 0, z: 16 }),
    // Spiced Pumpkin Moonshine Copper Still + Cider Tasting Table & Crate Stacks!
    mkProp("modular-suite/props/subterranean_caves/sub_moonshine_copper_still.png", 38.6, 9.8, 2.3, 2.0, { z: 18 }),
    mkProp("core-fantasy/objects/oak_table_round.png", 36.6, 8.2, 1.5, 1.5, { z: 16 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wine_bottle_goblet.png", 36.4, 8.1, 0.62, 0.62, { rotDeg: 22, z: 22 }),
    mkProp("modular-suite/props/tavern_clutter/tav_brass_chamberstick.png", 36.9, 8.3, 0.55, 0.55, { z: 22 }),
    mkProp("modular-suite/props/tavern_clutter/tav_wooden_chair.png", 35.4, 8.2, 0.9, 0.9, { rotDeg: 85, z: 17 }),
    mkProp(HN.gourdBasket, 36.8, 10.6, 1.15, 1.15, { rotDeg: 40, z: 17 }),
    mkProp("modular-suite/props/farm_stable/frm_cabbage_carrot_crate.png", 39.2, 7.6, 1.1, 1.1, { rotDeg: -14, z: 17 }),
    mkProp("core-fantasy/objects/ale_barrel.png", 42.3, 12.2, 1.05, 1.05, { z: 17 }),
    mkProp("core-fantasy/objects/ale_barrel.png", 42.2, 4.4, 1.05, 1.05, { rotDeg: 35, z: 17 }),
    mkProp("core-fantasy/objects/wooden_crate.png", 32.8, 10.4, 1.15, 1.15, { rotDeg: 18, z: 17 }),
    mkProp("modular-suite/props/bakery/bak_flour_sack.png", 33.4, 13.8, 0.95, 0.95, { rotDeg: -22, z: 17 }),
    mkProp(HN.jackSingle, 39.5, 12.4, 0.8, 0.8, { rotDeg: 25, z: 20 }),
    mkProp(WTH.puddle, 36.2, 8.6, 2.2, 1.6, { rotDeg: 25, z: 10, shadow: false, opacity: 0.72 }),
    // Heavy B1 Cobwebs
    mkProp(WTH.cobweb, 32.1, 4.1, 1.5, 1.5, { rotDeg: 0, z: 29, shadow: false, opacity: 0.85 }),
    mkProp(WTH.cobweb, 42.8, 4.1, 1.5, 1.5, { rotDeg: 90, z: 29, shadow: false, opacity: 0.85 }),
    mkProp(WTH.cobweb, 32.1, 14.9, 1.4, 1.4, { rotDeg: -90, z: 29, shadow: false, opacity: 0.82 }),
    mkProp(WTH.cobweb, 24.1, 10.1, 1.4, 1.4, { rotDeg: 0, z: 29, shadow: false, opacity: 0.85 }),
  ];

  const lights: LightNode[] = [
    // Holiday-Tree Portal Blazing Amber-Violet!
    mkLight("Holiday-Tree Portal Blaze", 7.2, 16.0, 6.8, "#F97316", 1.35, { flicker: true }),
    mkLight("Holiday-Tree Portal Arcane Violet", 8.2, 16.0, 7.6, "#A855F7", 0.95, { flicker: true, castShadows: false }),
    // Colossal Bubbling Gravy Cauldron Luminous Emerald!
    mkLight("Boss Gravy Cauldron Emerald", 13.5, 16.0, 7.5, "#10B981", 1.35, { flicker: true }),
    // Pale Silver-Blue Moonlight Shaft pouring down from 1F Wishing Well!
    mkLight("Wishing Well Moonlight Drop", 9.2, 15.8, 4.2, "#93C5FD", 0.82, { castShadows: false }),
    // Flanking Braziers & Candelabras in Crypt Rotunda
    mkLight("Crypt Brazier North", 8.2, 13.4, 4.6, "#EA580C", 0.9, { flicker: true }),
    mkLight("Crypt Brazier South", 8.2, 18.6, 4.6, "#EA580C", 0.9, { flicker: true }),
    mkLight("Crypt Candelabra NE", 15.2, 13.8, 4.8, "#F59E0B", 0.85, { flicker: true }),
    mkLight("Crypt Candelabra SE", 15.2, 18.2, 4.8, "#F59E0B", 0.85, { flicker: true }),
    // Tunnel Arcane Mushroom Glow
    mkLight("Breach Tunnel Glow", 19.8, 15.6, 4.5, "#A855F7", 0.72, { castShadows: false }),
    // Root Larder Dumbwaiter Emerald Glow + Lantern
    mkLight("B1 Dumbwaiter Gravy Glow", 29.8, 12.2, 4.8, "#34D399", 0.95, { flicker: true }),
    mkLight("Root Pantry Jack-o'-Lantern", 24.4, 13.8, 4.2, "#F97316", 0.85, { flicker: true }),
    // Spiced-Cider Vault Warm Sconces
    mkLight("Cider Vault Moonshine Still", 38.6, 9.8, 6.5, "#F59E0B", 1.05, { flicker: true }),
    mkLight("Cellar Stairs Torch", 39.2, 5.5, 5.5, "#EA580C", 0.95, { flicker: true }),
  ];

  // --- DM-ONLY RP MURDER-MYSTERY PINS (B1: Act 3 #14–#18) ---
  const dmNotes: DmNotePin[] = [
    mkNote(
      38.6,
      9.8,
      "TREASURE",
      "Cider Vault: Sleep Vial, Satchel & Wishbone Half #2",
      "FINAL PROOFS + KEY ITEM:\n• CLEARS CHEF GRETTA: Beside the wine casks sits Gretta's labeled bottle of 'Sweet Poppy-Sleep Tincture'—confirming she only meant a short nap (#9).\n• JULIAN'S CLOCKMAKER SATCHEL (on round tasting table 36.6, 8.2): Monogrammed 'J.A.'—holds matching brass gear wedges (#12), spare silver shoe buckles (#13), and HALF #2 OF THE BRASS WISHBONE SEAL!\n• IMPROVISED TRAP: Rupturing the pressurized pumpkin-moonshine still (AC 12, 15 HP) vents a 15-ft volatile cider vapor cloud (any spark deals 3d6 fire, DC 13 Dex half)—great trap if Julian chases or retreats!",
      {
        pinNumber: 14,
      },
    ),
    mkNote(
      28.0,
      13.5,
      "LORE",
      "Root Pantry: Dumbwaiter Drag Trail & Breached Wall",
      "CONNECTS UPSTAIRS TO THE CRYPT:\n• Thick emerald gravy drips down the Dumbwaiter cage (29.8, 12.2) alongside heavy boot drag-marks leading straight west through the freshly breached cavern stone.\n• Snagged on the pantry shelf is Lord Vance's monogrammed crimson cloak—torn during the descent, with faint ticking echoes drifting from the cavern ahead (#16–#18).",
      {
        pinNumber: 15,
      },
    ),
    mkNote(
      13.5,
      16.0,
      "HAZARD",
      "Crypt Arena: Moonlight Drop & Eternal Gravy Cauldron",
      "TACTICAL BOSS ARENA MECHANICS:\n• MOONLIGHT SHAFT (9.2, 15.8): Direct 20-ft vertical shaft from 1F Wishing Well (#11). Bright silver moonlight grants Advantage on Perception/attacks against invisible Halloween-Town imp minions lurking under the ceiling!\n• ETERNAL GRAVY CAULDRON (13.5, 16.0): During Combat #3, on Initiative 20 the cauldron belches a 10-ft scalding emerald wave (DC 13 Dex, 2d6 acid/fire + difficult terrain) or spawns 1d2 Gravy Oozelings—unless a PC caps/overturns it (DC 15 Athletics) or neutralizes it with cold/radiant magic.",
      {
        pinNumber: 16,
      },
    ),
    mkNote(
      11.4,
      9.4,
      "SECRET",
      "North Ossuary Alcove: Lord Vance's Slain Body",
      "THE INDISPUTABLE MURDER REVEAL:\n• Concealed behind the ossuary bone pile lies the slain body of LORD BARTHOLOMEW VANCE—lips stained dark ruby from the Nightshade Cranberry Glaze (#6/#13), a decisive cleaver strike matching the wiped Kitchen blade (#8), and his right hand still clutching a single snapped silver gear from Julian's pocket watch!\n• Discovering Lord Vance before confronting Julian (#18) grants every PC Inspiration (1 free Advantage roll during the Accusation or Finale!).",
      {
        pinNumber: 17,
        readAloud:
          "Tucked inside the cold limestone alcove behind the skulls lies your host, Lord Bartholomew Vance—his velvet coat dusted with cellar earth, his lips stained dark cranberry, his fingers curled tight around a tiny silver clockwork gear.",
      },
    ),
    mkNote(
      7.0,
      16.0,
      "AMBUSH",
      "CLIMAX: Unmasking Julian & Sealing the Holiday Door",
      "SOCIAL ACCUSATION + COMBAT TURN #3 (Level 4–5 Finale):\nMaster Julian Ashcroft stands before the hijacked Holiday-Tree Portal, prying the last runes loose as midnight strikes!\n\n1. THE ACCUSATION ROUND (RP PAYOFF!): Before rolling Initiative, let the party lay out their case! For EACH verified clue they cite (#3 Torn Cuff, #7 Eclipse Ledger, #8 Kitchen Cleaver, #10/#13 Silver Buckle, #14 Satchel, #17 Body), Julian's Gourdlord Pact fractures—strip 1 Legendary Resistance, drop his AC by 1 (max -2), or remove 15 HP!\n2. BOSS STATS (Julian, Clockwork Herald of the Gourdlord): AC 16 (base), 85 HP (reduced by clues!), Multiattack (2× Clockwork Pendulum +6, 1d8+3 + 1d6 necrotic) + Spellcasting (Misty Step, Hold Person, Shatter — Save DC 14), aided by 2 Pumpkin Imps.\n3. BREAKING THE CURSE: Reuniting BOTH Brass Wishbone Seal Halves (#6 & #14) lets any adjacent PC slam the Holiday Door shut in 1 Action (or 3× DC 14 Arcana/Athletics checks without both halves). The violet fog evaporates, the manor bells chime cleanly, and the survivors step out into a crisp Thanksgiving dawn!",
      {
        pinNumber: 18,
        readAloud:
          "Amber firelight and violet lightning pour from the gnarled wooden Holiday Door, where a grinning Jack-o'-Lantern crest is wedged over a carved golden turkey. Master Julian turns slowly, his polished smile cracking into brass clockwork seams. 'Two minutes too early, my clever guests—unless you'd care to prove your accusation?'",
      },
    ),
  ];

  return [
    {
      id: "layer-b1-terrain",
      name: "B1 Bedrock & Cellar Floors",
      kind: "terrain",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      terrainStrokes,
    },
    {
      id: "layer-b1-caves",
      name: "B1 Breached Crypt Cavern",
      kind: "caves",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      caveSystem,
    },
    {
      id: "layer-b1-paths",
      name: "B1 Cellar Stairs & Ritual Chains",
      kind: "paths",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      paths,
    },
    {
      id: "layer-b1-walls",
      name: "B1 Cider Vault & Larder Masonry",
      kind: "walls",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      walls,
      portals,
    },
    {
      id: "layer-b1-objects",
      name: "B1 Holiday Portal, Cauldron & Casks",
      kind: "objects",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      objects,
    },
    {
      id: "layer-b1-lights",
      name: "B1 Portal Blaze & Emerald Cauldron Glow",
      kind: "lights",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      levelId: lv,
      lights,
    },
    {
      id: "layer-b1-dm",
      name: "B1 Boss Arena & Portal DM Notes",
      kind: "dm_notes",
      visible: false,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      dmNotes,
    },
  ];
}

// ===========================================================================
// LEVEL ROOF — CROOKED VICTORIAN-GOTHIC MANSARD ROOFS, TURRETS & BAKEHOUSE
// ===========================================================================
function buildRoof(): MapLayer[] {
  const lv = "lvl-roof";

  const roofs: RoofStructure[] = [
    // 1. Kitchen & Scullery East Wing Mansard Roof (x=24.3..44.0, y=2.5..15.0)
    {
      id: "roof-east-kitchen",
      style: "mansard",
      assetId: "modular-suite/terrain/harmony/roof_berlin_charcoal_mansard.png",
      points: [
        { x: 24.4, y: 8.75 },
        { x: 43.9, y: 8.75 },
      ],
      widthCells: 12.6,
      curved: false,
      sunAngleDeg: 315,
      slopeShade: 0.62,
      ridgeCapStyle: "copper",
      ridgeCapWidthCells: 0.3,
      eaveTrim: true,
      dropShadow: 0.72,
      shadowDistanceCells: 0.85,
      textureScale: 1.0,
      weathering: 0.35,
      mansardCrownRatio: 0.42,
      hipInsetRatio: 0.65,
      opacity: 1,
    },
    // 2. Study & Foyer West Wing Steep Burgundy Diamond Slate Hip Roof (x=15.5..25.0, y=2.4..15.0)
    {
      id: "roof-west-study",
      style: "hip",
      assetId: "modular-suite/terrain/harmony/roof_burgundy_diamond_slate.png",
      points: [
        { x: 20.2, y: 2.8 },
        { x: 20.2, y: 14.8 },
      ],
      widthCells: 9.6,
      curved: false,
      sunAngleDeg: 315,
      slopeShade: 0.64,
      ridgeCapStyle: "copper",
      ridgeCapWidthCells: 0.28,
      eaveTrim: true,
      dropShadow: 0.72,
      shadowDistanceCells: 0.8,
      textureScale: 0.95,
      weathering: 0.32,
      hipInsetRatio: 0.6,
      opacity: 1,
    },
    // 3. Grand Banquet Hall Main Charcoal Mansard Roof (x=15.4..35.6, y=14.0..24.6)
    {
      id: "roof-banquet-main",
      style: "mansard",
      assetId: "modular-suite/terrain/harmony/roof_berlin_charcoal_mansard.png",
      points: [
        { x: 15.6, y: 19.25 },
        { x: 35.4, y: 19.25 },
      ],
      widthCells: 10.6,
      curved: false,
      sunAngleDeg: 315,
      slopeShade: 0.66,
      ridgeCapStyle: "copper",
      ridgeCapWidthCells: 0.32,
      eaveTrim: true,
      dropShadow: 0.78,
      shadowDistanceCells: 0.95,
      textureScale: 1.0,
      weathering: 0.38,
      mansardCrownRatio: 0.44,
      hipInsetRatio: 0.68,
      opacity: 1,
    },
    // 4. Sweeping South Banquet Bay Conical Gothic Turret Cap! (center x=25.5, y=24.3)
    {
      id: "roof-south-bay-turret",
      style: "cone",
      assetId: "modular-suite/terrain/harmony/roof_burgundy_diamond_slate.png",
      points: [
        { x: 25.5, y: 24.1 },
        { x: 25.5, y: 26.5 },
      ],
      widthCells: 4.8,
      coneFacets: 8,
      sunAngleDeg: 315,
      slopeShade: 0.68,
      ridgeCapStyle: "copper",
      ridgeCapWidthCells: 0.24,
      eaveTrim: true,
      dropShadow: 0.75,
      shadowDistanceCells: 0.85,
      textureScale: 0.9,
      weathering: 0.3,
      opacity: 1,
    },
    // 5. NW Study Witch-Hat Octagonal Spire Turret! (center x=18.2, y=3.2)
    {
      id: "roof-nw-witch-turret",
      style: "cone",
      assetId: "modular-suite/terrain/harmony/roof_burgundy_diamond_slate.png",
      points: [
        { x: 18.2, y: 3.3 },
        { x: 18.2, y: 1.1 },
      ],
      widthCells: 4.4,
      coneFacets: 8,
      sunAngleDeg: 315,
      slopeShade: 0.7,
      ridgeCapStyle: "copper",
      ridgeCapWidthCells: 0.24,
      eaveTrim: true,
      dropShadow: 0.78,
      shadowDistanceCells: 0.9,
      textureScale: 0.85,
      weathering: 0.3,
      opacity: 1,
    },
    // 6. Bakehouse Outbuilding Weathered Cedar Shakes Gable Roof (x=2.1..13.4, y=2.1..9.9)
    {
      id: "roof-bakehouse-gable",
      style: "gable",
      assetId: "modular-suite/terrain/harmony/roof_weathered_cedar_shakes.png",
      points: [
        { x: 2.2, y: 6.0 },
        { x: 13.3, y: 6.0 },
      ],
      widthCells: 7.8,
      curved: false,
      sunAngleDeg: 315,
      slopeShade: 0.6,
      ridgeCapStyle: "timber",
      ridgeCapWidthCells: 0.26,
      eaveTrim: true,
      dropShadow: 0.7,
      shadowDistanceCells: 0.75,
      textureScale: 1.0,
      weathering: 0.4,
      opacity: 1,
    },
  ];

  // Rooftop storytelling props: stained-glass skylight domes, chimney stacks, perched gargoyles & autumn leaf swirls!
  const roofObjects: ObjectStamp[] = [
    mkProp("modular-suite/portals/harmony/hatch_skylight_stained_dome.png", 25.5, 19.25, 3.0, 2.4, { z: 22 }),
    mkProp("modular-suite/portals/harmony/hatch_skylight_iron_square.png", 8.2, 5.8, 1.8, 1.4, { z: 22 }),
    mkProp("modular-suite/props/harmony_arch/col_soot_brick_pier.png", 34.4, 19.25, 1.55, 2.2, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_red_brick_pier.png", 3.9, 4.3, 1.25, 1.25, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_red_brick_pier.png", 3.9, 7.6, 1.25, 1.25, { z: 24 }),
    mkProp("modular-suite/props/harmony_arch/col_soot_brick_pier.png", 29.0, 4.0, 1.35, 1.35, { z: 24 }),
    mkProp(HN.gargoylePerch, 16.4, 23.6, 1.5, 1.55, { rotDeg: 45, z: 26 }),
    mkProp(HN.gargoylePerch, 34.6, 23.6, 1.5, 1.55, { rotDeg: -45, flipX: true, z: 26 }),
    mkProp(HN.gargoylePerch, 42.8, 3.6, 1.45, 1.5, { rotDeg: 135, z: 26 }),
    mkProp(WTH.soot, 34.4, 19.25, 2.8, 2.8, { z: 25, shadow: false, opacity: 0.55 }),
    mkProp(WTH.soot, 3.9, 5.9, 2.6, 3.8, { z: 25, shadow: false, opacity: 0.5 }),
    mkProp(HN.leafWhirl, 21.8, 14.6, 2.6, 2.6, { rotDeg: 14, z: 26, shadow: false, opacity: 0.88 }),
    mkProp(HN.leafWhirl, 35.0, 14.4, 2.4, 2.4, { rotDeg: -65, z: 26, shadow: false, opacity: 0.88 }),
    mkProp(HN.leafWhirl, 11.4, 8.2, 2.1, 2.1, { rotDeg: 48, z: 26, shadow: false, opacity: 0.85 }),
    // Loose Modular Rooftop Crows & Scattered Maple Leaf Trios!
    mkProp(HN.crowPerched, 22.6, 19.25, 0.25, 0.70, { rotDeg: 90, z: 27 }),
    mkProp(HN.crowWings, 28.8, 19.1, 0.84, 0.53, { rotDeg: -28, z: 27 }),
    mkProp(HN.crowPerched, 9.8, 6.0, 0.25, 0.70, { rotDeg: -85, z: 27 }),
    mkProp(HN.leafTrio, 19.6, 8.5, 0.72, 0.68, { rotDeg: 25, z: 26, shadow: false }),
    mkProp(HN.leafTrio, 31.2, 16.2, 0.72, 0.68, { rotDeg: -48, z: 26, shadow: false }),
  ];

  const roofLights: LightNode[] = [
    // Cool silver-indigo moonlight grazing across the mansard slates & burgundy witch-hat turrets!
    mkLight("Roof Moonlight Grazing NW", 19.0, 6.5, 12.5, "#818CF8", 0.55, { castShadows: false }),
    mkLight("Roof Moonlight Grazing East", 34.5, 9.5, 12.5, "#6366F1", 0.48, { castShadows: false }),
    mkLight("Roof Moonlight Grazing South", 25.5, 22.5, 11.5, "#818CF8", 0.5, { castShadows: false }),
    // Warm skylight & chimney embers glowing out into the autumn night!
    mkLight("Skylight Feast Glow", 25.5, 19.25, 5.2, "#F59E0B", 0.95, { castShadows: false, flicker: true }),
    mkLight("Bakehouse Skylight Warmth", 8.2, 5.8, 4.4, "#EA580C", 0.85, { castShadows: false, flicker: true }),
    mkLight("Banquet Chimney Embers", 34.4, 19.25, 2.8, "#EA580C", 0.72, { castShadows: false, flicker: true }),
    mkLight("Bakehouse Chimney Embers", 3.9, 5.9, 3.4, "#EA580C", 0.68, { castShadows: false, flicker: true }),
  ];

  return [
    {
      id: "layer-roof-structures",
      name: "ROOF Mansard, Turrets & Bakehouse",
      kind: "roofs",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      roofs,
    },
    {
      id: "layer-roof-objects",
      name: "ROOF Chimneys, Skylight & Leaf Drifts",
      kind: "objects",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: lv,
      objects: roofObjects,
    },
    {
      id: "layer-roof-lights",
      name: "ROOF Skylight & Chimney Glow",
      kind: "lights",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      levelId: lv,
      lights: roofLights,
    },
  ];
}

// ===========================================================================
// ASSEMBLE FULL 4-LEVEL DOCUMENT & VALIDATE 100% ASSET INTEGRITY
// ===========================================================================
export function buildHarvestHollowDocument(): DcMapDocument {
  const now = new Date().toISOString();

  const levels: MapLevel[] = [
    {
      id: "lvl-b1",
      shortCode: "B1",
      name: "B1: Cider Vault, Root Larder & Holiday-Door Gravy Crypt",
      kind: "underground",
      elevationFt: -14,
      visible: false,
    },
    {
      id: "lvl-1f",
      shortCode: "1F",
      name: "1F: Pumpkin Courtyard, Bakehouse, Scullery & Grand Banquet Hall",
      kind: "ground",
      elevationFt: 0,
      visible: true,
    },
    {
      id: "lvl-2f",
      shortCode: "2F",
      name: "2F: Crooked Guest Bedrooms, Parlor & Banquet Overlook Balcony",
      kind: "upper",
      elevationFt: 16,
      visible: false,
    },
    {
      id: "lvl-roof",
      shortCode: "ROOF",
      name: "ROOF: Mansard Rooftops, Witch-Hat Turrets & Bakehouse",
      kind: "roof",
      elevationFt: 32,
      visible: false,
    },
  ];

  const layers: MapLayer[] = [
    ...buildB1(),
    ...build1F(),
    ...build2F(),
    ...buildRoof(),
  ];

  return {
    schemaVersion: "1.0.0",
    id: "map-harvest-hollow-manor-55in-4k",
    mode: "battlemap",
    meta: {
      title: "Harvest_Hollow_Manor.dcmap",
      author: "Dice Chaos Compass Art Direction",
      createdAt: now,
      updatedAt: now,
    },
    canvas: {
      widthCells: 48,
      heightCells: 27,
      ppi: 256,
      baseTerrainAssetId: "terrain/berlin_wet_cobble.png",
      grid: {
        type: "square",
        visible: true,
        colorHex: "#FDE68A",
        opacity: 0.14,
      },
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
    levels,
    activeLevelId: "lvl-1f",
    activeLayerId: "layer-1f-objects",
    layers,
    lighting: {
      enabled: true,
      activePresetId: "harvest_twilight",
      ambientColorHex: "#1E1A36",
      ambientIntensity: 0.42,
      shadowSoftness: 0.58,
      presets: [
        { id: "harvest_twilight", name: "Burtonesque Harvest Twilight", ambientColorHex: "#1E1A36", ambientIntensity: 0.42 },
        { id: "midnight_nightmare", name: "11:47 PM Midnight Feast", ambientColorHex: "#120E24", ambientIntensity: 0.28 },
        { id: "autumn_dusk", name: "Amber Autumn Dusk", ambientColorHex: "#362520", ambientIntensity: 0.56 },
        { id: "overcast_morning", name: "Morning After (Daylight)", ambientColorHex: "#D9CFC1", ambientIntensity: 0.88 },
      ],
    },
  };
}

function validateAllAssetIds(doc: DcMapDocument): void {
  const validIds = new Set<string>();
  const loadPack = (relPath: string, prefix: string) => {
    const raw = JSON.parse(fs.readFileSync(path.resolve(relPath), "utf-8"));
    for (const a of raw.assets) {
      validIds.add(a.id ?? `${prefix}${a.path}`);
    }
  };
  loadPack("public/assets/starter-cc0/manifest.json", "");
  loadPack("public/assets/core-fantasy-cc0/manifest.json", "core-fantasy/");
  loadPack("public/assets/modular-suite-cc0/manifest.json", "modular-suite/");

  const used = new Set<string>([doc.canvas.baseTerrainAssetId]);
  for (const l of doc.layers) {
    for (const s of l.terrainStrokes ?? []) used.add(s.assetId);
    if (l.caveSystem) {
      used.add(l.caveSystem.floorAssetId);
      used.add(l.caveSystem.wallAssetId);
    }
    for (const w of l.waterRegions ?? []) if (w.textureAssetId) used.add(w.textureAssetId);
    for (const p of l.paths ?? []) used.add(p.assetId);
    for (const w of l.walls ?? []) used.add(w.assetId);
    for (const po of l.portals ?? []) used.add(po.assetId);
    for (const o of l.objects ?? []) used.add(o.assetId);
    for (const r of l.roofs ?? []) used.add(r.assetId);
  }

  const missing = [...used].filter((id) => !validIds.has(id));
  if (missing.length > 0) {
    throw new Error(`Invalid / missing assetIds (${missing.length}):\n  - ${missing.join("\n  - ")}`);
  }

  const objTotal = doc.layers.reduce((n, l) => n + (l.objects?.length ?? 0), 0);
  const lgtTotal = doc.layers.reduce((n, l) => n + (l.lights?.length ?? 0), 0);
  const dmTotal = doc.layers.reduce((n, l) => n + (l.dmNotes?.length ?? 0), 0);
  const customUsed = [...used].filter((id) => id.includes("/harvest_nightmare/"));
  console.log(
    `Validated 100% of ${used.size} unique assetIds (${customUsed.length} Harvest-Nightmare hero props)!`,
  );
  console.log(
    `Map Totals -> ${doc.levels.length} levels | ${doc.layers.length} layers | ${objTotal} objects | ${lgtTotal} lights | ${dmTotal} DM notes`,
  );
}

const doc = buildHarvestHollowDocument();
validateAllAssetIds(doc);

const jsonOut = JSON.stringify(doc, null, 2) + "\n";
fs.writeFileSync(path.resolve("src/data/harvestHollowDoc.json"), jsonOut, "utf-8");
fs.writeFileSync(path.resolve("Harvest_Hollow_Manor.dcmap"), jsonOut, "utf-8");
console.log("Wrote src/data/harvestHollowDoc.json and Harvest_Hollow_Manor.dcmap successfully!");
