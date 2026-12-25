/**
 * Dice Chaos Compass — Flagship Island Beach Showcase Builder:
 *   "Coralbreak Atoll — Smuggler's Cove & Sunlit Beach (48×32 · 4F)"
 *
 * Built strictly following `docs/AI_MAP_MAKING_MANUAL.md`:
 *   - B1 (-14 ft): Sunken Sea-Cave Grotto & Smuggler's Tide-Vault (bioluminescent turquoise tide
 *     cavern, Siren Pearl Coral Shrine, iron sea-sluice flood trap, rum/silk/gold contraband hoard,
 *     moored smuggler skiff, aligned ascent shafts to Waterfall Sinkhole, Cantina & Lighthouse).
 *   - 1F (0 ft): Complete sun-drenched tropical crescent island ringed by 3-depth meshed ocean
 *     (deep sapphire -> turquoise coral reef -> crystal swimming shallows), sunlit coral sand &
 *     wet tidal shoreline, beached galleon shipwreck "The Gilded Siren", driftwood beach bonfire
 *     camp, emerald waterfall plunge lagoon & bamboo footbridge, ancient Sun-Tide Kraken ruins,
 *     "The Salty Sextant" timber pier & tiki cantina, and Coralbreak Stone Lighthouse.
 *   - 2F (+14 ft): Galleon elevated Quarterdeck, Jungle Cliff Overlook & Canopy Treehouse linked
 *     by swaying vine bridge, Cantina upper deck lounge, and Lighthouse Gallery Deck.
 *   - ROOF (+28 ft): Golden Thatch Cantina Roof, Verdigris Copper Lighthouse Cone crowned by
 *     glowing Fresnel Beacon & sweeping 42° spotlight beam, tattered galleon sails & palm crowns.
 *
 * Writes: `src/data/coralbreakAtollDoc.json`
 * Usage:  npx tsx scripts/build_coralbreak_island_map.ts
 */

import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_RECOLOR,
  type CaveDungeonSystem,
  type DcMapDocument,
  type DmNoteBadge,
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
const uid = (prefix: string) => `cb-${prefix}-${++seq}`;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const pt = (x: number, y: number): Point2D => ({ x: r3(x), y: r3(y) });

function rotPt(cx: number, cy: number, lx: number, ly: number, rad: number): Point2D {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return pt(cx + lx * c - ly * s, cy + lx * s + ly * c);
}

function regularPoly(cx: number, cy: number, rx: number, ry: number, sides: number, rotOffset = 0): Point2D[] {
  const out: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * Math.PI * 2;
    out.push(pt(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry));
  }
  return out;
}

function rectPoly(x0: number, y0: number, x1: number, y1: number): Point2D[] {
  return [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];
}

function scalePolyFromCenter(poly: Point2D[], sx: number, sy = sx): Point2D[] {
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  return poly.map((p) => pt(cx + (p.x - cx) * sx, cy + (p.y - cy) * sy));
}

function insetPoly(poly: Point2D[], insetCells: number): Point2D[] {
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  return poly.map((p) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const f = Math.max(0.2, (d - insetCells) / d);
    return pt(cx + dx * f, cy + dy * f);
  });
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
    saturation: 1.08,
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
      const va: VaultAsset = {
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
      };
      map.set(id, va);
      map.set(`${p.prefix}${rel}`, va);
    }
  }
  return map;
}

const VAULT = loadAllVaultAssets();

function requireAsset(assetId: string): VaultAsset {
  const a = VAULT.get(assetId);
  if (!a) {
    throw new Error(`Missing vault assetId referenced in Coralbreak builder: "${assetId}"`);
  }
  return a;
}

/** Strict aspect-ratio-preserving ObjectStamp factory (0% stretch!) */
function mkObj(
  assetId: string,
  x: number,
  y: number,
  opts: {
    width?: number;
    scale?: number;
    rotDeg?: number;
    flipX?: boolean;
    flipY?: boolean;
    opacity?: number;
    castsShadow?: boolean;
    zOrder?: number;
    recolor?: RgbRecolor;
    blendMode?: "normal" | "multiply" | "overlay";
  } = {},
): ObjectStamp {
  const meta = requireAsset(assetId);
  const natRatio = meta.widthPx / Math.max(1, meta.heightPx);
  const defaultW = meta.widthPx / Math.max(64, meta.defaultPpi);
  const w = r3(opts.width ?? defaultW * (opts.scale ?? 1.0));
  const h = r3(w / natRatio);
  return {
    id: uid("obj"),
    assetId,
    x: r3(x),
    y: r3(y),
    widthCells: w,
    heightCells: h,
    rotationRad: r3(((opts.rotDeg ?? 0) * Math.PI) / 180),
    flipX: opts.flipX ?? false,
    flipY: opts.flipY ?? false,
    opacity: opts.opacity ?? 1,
    castsShadow: opts.castsShadow ?? meta.castsShadow,
    locked: false,
    recolor: opts.recolor ?? { ...DEFAULT_RECOLOR },
    zOrder: opts.zOrder ?? 14,
    ...(opts.blendMode ? { blendMode: opts.blendMode } : {}),
  };
}

function mkTerrain(
  assetId: string,
  points: Point2D[],
  opts: Partial<TerrainStroke> = {},
): TerrainStroke {
  requireAsset(assetId);
  return {
    id: uid("ter"),
    assetId,
    points,
    radiusCells: 1.0,
    opacity: opts.opacity ?? 1,
    softness: opts.softness ?? 0.35,
    shape: opts.shape ?? "polygon",
    textureScale: opts.textureScale ?? 1.0,
    rotationDeg: opts.rotationDeg ?? 0,
    ...opts,
  };
}

function mkPath(
  assetId: string,
  points: Point2D[],
  widthCells: number,
  opts: Partial<SplinePath> = {},
): SplinePath {
  requireAsset(assetId);
  return {
    id: uid("pth"),
    assetId,
    points,
    widthCells,
    curved: opts.curved ?? true,
    taperEnds: opts.taperEnds ?? false,
    fadeEnds: opts.fadeEnds ?? false,
    opacity: opts.opacity ?? 1,
    blocksScatter: opts.blocksScatter ?? true,
    ...opts,
  };
}

function mkWall(
  assetId: string,
  points: Point2D[],
  opts: Partial<WallSegment> = {},
): WallSegment {
  requireAsset(assetId);
  return {
    id: opts.id ?? uid("wal"),
    assetId,
    points,
    closed: opts.closed ?? false,
    curved: opts.curved ?? false,
    thicknessCells: opts.thicknessCells ?? 0.36,
    blocksLight: opts.blocksLight ?? true,
    ...opts,
  };
}

function mkPortal(
  assetId: string,
  kind: PortalNode["kind"],
  wallId: string,
  x: number,
  y: number,
  rotDeg: number,
  widthCells: number,
  opts: Partial<PortalNode> = {},
): PortalNode {
  requireAsset(assetId);
  return {
    id: uid("prt"),
    assetId,
    kind,
    wallId,
    x: r3(x),
    y: r3(y),
    rotationRad: r3((rotDeg * Math.PI) / 180),
    widthCells,
    closed: opts.closed ?? true,
    locked: opts.locked ?? false,
    blocksLightWhenClosed: opts.blocksLightWhenClosed ?? kind !== "window",
    ...opts,
  };
}

function mkLight(
  name: string,
  x: number,
  y: number,
  radiusCells: number,
  colorHex: string,
  opts: Partial<LightNode> = {},
): LightNode {
  return {
    id: uid("lgt"),
    name,
    x: r3(x),
    y: r3(y),
    radiusCells,
    intensity: opts.intensity ?? 1.05,
    colorHex,
    castShadows: opts.castShadows ?? true,
    coneAngleDeg: opts.coneAngleDeg ?? 360,
    directionRad: opts.directionRad ?? 0,
    flicker: opts.flicker ?? false,
  };
}

function mkNote(
  pinNumber: number,
  badge: DmNoteBadge,
  title: string,
  x: number,
  y: number,
  colorHex: string,
  body: string,
  readAloud: string,
  tags: string[] = [],
): DmNotePin {
  return {
    id: uid("dm"),
    pinNumber,
    badge,
    title,
    x: r3(x),
    y: r3(y),
    colorHex,
    body,
    readAloud,
    tags: ["coralbreak-atoll", ...tags],
  };
}

// Deterministic seeded PRNG for organic foliage/pebble jitter
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// ASSET CONSTANTS (100% Verified Against Manifest)
// ============================================================================
// Bespoke Coralbreak Island Terrains (4)
const TER_CORAL_SAND = "modular-suite/terrain/cb_coral_white_sand.png";
const TER_WET_SAND = "modular-suite/terrain/cb_wet_tidal_sand.png";
const TER_JUNGLE = "modular-suite/terrain/cb_tropical_jungle_floor.png";
const TER_BASALT = "modular-suite/terrain/cb_volcanic_cliff_basalt.png";

// Core & Modular Terrains
const TER_DEEP_OCEAN = "modular-suite/terrain/water_deep_ocean_swell.png";
const TER_TROP_LAGOON = "modular-suite/terrain/water_tropical_lagoon.png";
const TER_CRYSTAL_CREEK = "core-fantasy/terrain/shallow_creek_bed.png";
const TER_ALPINE_WATER = "modular-suite/terrain/water_alpine_crystal.png";
const TER_PIER_PLANKS = "modular-suite/terrain/pier_weathered_planks.png";
const TER_SHIP_DECK = "modular-suite/terrain/ship_deck_weathered_oak.png";
const TER_SHIP_TEAK = "modular-suite/terrain/ship_deck_teak_planks.png";
const TER_SANDSTONE_PAVING = "core-fantasy/terrain/royal_sandstone_paving.png";
const TER_CAVE_GROTTO = "modular-suite/terrain/cave_floor_wet_grotto.png";
const TER_ROOF_THATCH = "modular-suite/terrain/roof_golden_thatch_straw.png";
const TER_ROOF_COPPER = "modular-suite/terrain/roof_oxidized_verdigris_copper.png";
const TER_ROOF_CEDAR = "modular-suite/terrain/roof_cedar_wood_shakes.png";

// Walls, Portals & Paths
const WAL_ASHLAR = "core-fantasy/walls/castle_ashlar_wall.png";
const WAL_BAMBOO = "modular-suite/walls/wall_bamboo_screen.png";
const WAL_LOG = "core-fantasy/walls/log_cabin_wall.png";
const WAL_SHIP_HULL = "modular-suite/walls/ship_hull_oak_gunwale.png";
const WAL_SHIP_RAIL = "modular-suite/walls/ship_railing_carved_oak.png";
const WAL_PIER_ROPE = "modular-suite/walls/water_pier_rope_railing.png";
const WAL_CAVE_MOSSY = "modular-suite/walls/cave_mossy_grotto.png";
const WAL_IRON_BARS = "core-fantasy/walls/dungeon_iron_bars.png";

const PRT_OAK_DOOR = "core-fantasy/portals/oak_tavern_door.png";
const PRT_SALOON = "modular-suite/portals/portal_tavern_saloon.png";
const PRT_SHUTTER_WIN = "core-fantasy/portals/shuttered_cottage_window.png";
const PRT_CELL_GATE = "core-fantasy/portals/prison_cell_gate.png";

const PTH_WATERFALL = "modular-suite/paths/water_waterfall_cascade.png";
const PTH_SHORE_FOAM = "modular-suite/paths/water_shore_foam_wave.png";
const PTH_PIER_EDGE = "modular-suite/paths/water_timber_pier_edge.png";
const PTH_CLIFF = "modular-suite/paths/embankment_rocky_cliff.png";
const PTH_ANCHOR_CHAIN = "modular-suite/paths/ship_anchor_chain_path.png";
const PTH_GANGPLANK = "modular-suite/paths/ship_gangplank_walkway.png";
const PTH_RIGGING = "modular-suite/paths/ship_rigging_rope_net.png";
const PTH_STEPPING_STONES = "core-fantasy/paths/forest_stepping_stones.png";
const PTH_RAPIDS = "modular-suite/paths/water_river_current_rapids.png";

// All 32 Bespoke Coralbreak Island Hero Props
const CB_PALM_A = "modular-suite/props/coralbreak_island/cb_leaning_coconut_palm_a.png";
const CB_PALM_B = "modular-suite/props/coralbreak_island/cb_leaning_coconut_palm_b.png";
const CB_HIBISCUS = "modular-suite/props/coralbreak_island/cb_hibiscus_bird_of_paradise.png";
const CB_DUNE_GRASS = "modular-suite/props/coralbreak_island/cb_sea_grape_dune_grass.png";
const CB_CORAL_REEF = "modular-suite/props/coralbreak_island/cb_brain_staghorn_coral_reef.png";
const CB_SEA_TURTLE = "modular-suite/props/coralbreak_island/cb_giant_sea_turtle_swimming.png";
const CB_MANTA_RAY = "modular-suite/props/coralbreak_island/cb_manta_ray_reef_shadow.png";
const CB_SHELL_SCATTER = "modular-suite/props/coralbreak_island/cb_starfish_conch_shell_scatter.png";
const CB_HAMMOCK = "modular-suite/props/coralbreak_island/cb_woven_palm_hammock_col.png";
const CB_BONFIRE = "modular-suite/props/coralbreak_island/cb_beach_bonfire_roast_pit.png";
const CB_OUTRIGGER = "modular-suite/props/coralbreak_island/cb_painted_outrigger_canoe.png";
const CB_SUN_UMBRELLA = "modular-suite/props/coralbreak_island/cb_palm_thatch_sun_umbrella.png";
const CB_TIKI_BAR = "modular-suite/props/coralbreak_island/cb_bamboo_tiki_bar_counter.png";
const CB_FLOAT_ARCH = "modular-suite/props/coralbreak_island/cb_glass_float_lantern_arch.png";
const CB_WHEEL_CHANDELIER = "modular-suite/props/coralbreak_island/cb_hanging_shipwheel_chandelier.png";
const CB_FEAST_TABLE = "modular-suite/props/coralbreak_island/cb_tropical_feast_table.png";
const CB_GALLEON_BOW = "modular-suite/props/coralbreak_island/cb_broken_galleon_bow_ribs.png";
const CB_SAIL_CANOPY = "modular-suite/props/coralbreak_island/cb_tattered_boom_sail_canopy.png";
const CB_BRASS_CANNON = "modular-suite/props/coralbreak_island/cb_beached_brass_cannon_sand.png";
const CB_CASTAWAY_TABLE = "modular-suite/props/coralbreak_island/cb_castaway_message_bottles_crate.png";
const CB_FRESNEL_BEACON = "modular-suite/props/coralbreak_island/cb_lighthouse_fresnel_beacon.png";
const CB_SPIRAL_STAIR = "modular-suite/props/coralbreak_island/cb_stone_beacon_spiral_stair.png";
const CB_CLIFF_STEPS = "modular-suite/props/coralbreak_island/cb_driftwood_cliff_steps.png";
const CB_BAMBOO_BRIDGE = "modular-suite/props/coralbreak_island/cb_bamboo_arched_footbridge.png";
const CB_SUN_MOSAIC = "modular-suite/props/coralbreak_island/cb_tidal_sun_dial_mosaic.png";
const CB_KRAKEN_OBELISK = "modular-suite/props/coralbreak_island/cb_carved_kraken_idol_obelisk.png";
const CB_SPLASH_POOL = "modular-suite/props/coralbreak_island/cb_tropical_waterfall_splash_pool.png";
const CB_SEA_ARCH = "modular-suite/props/coralbreak_island/cb_coastal_sea_arch_rock.png";
const CB_BIOLUM_CRYSTAL = "modular-suite/props/coralbreak_island/cb_biolum_coral_crystal_cluster.png";
const CB_SIREN_PEARL = "modular-suite/props/coralbreak_island/cb_siren_pearl_pedestal.png";
const CB_SMUGGLER_HOARD = "modular-suite/props/coralbreak_island/cb_smuggler_contraband_hoard.png";
const CB_TIDE_GRATE = "modular-suite/props/coralbreak_island/cb_cave_tide_flood_grate.png";

// Curated Supporting Props from Modular & Core Vaults
const PR_TREASURE_X = "modular-suite/props/pirate_jungle/pr_buried_treasure_xmark_pit.png";
const PR_CORAL_CANNON = "modular-suite/props/pirate_jungle/pr_sunken_coral_cannon.png";
const PR_CROWSNEST = "modular-suite/props/pirate_jungle/pr_shattered_crowsnest_mast.png";
const PR_CHART_TABLE = "modular-suite/props/pirate_jungle/pr_captain_sea_chart_table.png";
const PR_TIDEPOOL = "modular-suite/props/pirate_jungle/pr_turquoise_coral_tidepool.png";
const PR_SKULL_TOTEM = "modular-suite/props/pirate_jungle/pr_driftwood_skull_totem.png";
const PR_KELP_ANCHOR = "modular-suite/props/pirate_jungle/pr_kelp_tangled_anchor.png";
const PR_RUM_FLOATS = "modular-suite/props/pirate_jungle/pr_rum_barrels_glass_floats.png";
const PR_WHALE_RIBS = "modular-suite/props/pirate_jungle/pr_bleached_whale_ribcage.png";
const PR_SPLIT_CRATE = "modular-suite/props/pirate_jungle/pr_split_coin_spice_crate.png";
const PR_LOOKOUT_DECK = "modular-suite/props/pirate_jungle/pr_bamboo_lookout_platform.png";
const JG_GIANT_PALM = "modular-suite/props/pirate_jungle/jg_giant_tropical_palm_canopy.png";
const JG_VINE_BRIDGE = "modular-suite/props/pirate_jungle/jg_vine_plank_rope_bridge.png";
const JG_RUIN_ARCH = "modular-suite/props/pirate_jungle/jg_liana_choked_ruin_arch.png";
const JG_MONSTERA = "modular-suite/props/pirate_jungle/jg_monstera_hibiscus_clump.png";
const JG_SINKHOLE = "modular-suite/props/pirate_jungle/jg_root_lined_sinkhole_pit.png";

const WAT_WAVE_CREST = "modular-suite/props/water_ripples_foam/wat_wave_shore_crest.png";
const WAT_FOAM_SPLASH = "modular-suite/props/water_ripples_foam/wat_foam_splash_ring.png";
const WAT_OVAL_RIPPLE = "modular-suite/props/water_ripples_foam/wat_ripple_oval_hull.png";
const WAT_KELP = "modular-suite/props/water_flora_banks/wat_submerged_kelp.png";
const WAT_DRIFTWOOD = "modular-suite/props/water_flora_banks/wat_forked_driftwood.png";
const WAT_SHORE_ROCK = "modular-suite/props/water_flora_banks/wat_shore_granite_wet.png";
const WAT_SUB_BOULDER = "modular-suite/props/water_flora_banks/wat_submerged_boulder.png";
const WAT_SUNKEN_ANCHOR = "modular-suite/props/water_wildlife_submerged/wat_sunken_anchor.png";
const WAT_SUNKEN_CHEST = "modular-suite/props/water_wildlife_submerged/wat_sunken_chest_amphora.png";
const WAT_SANDBAR = "modular-suite/props/water_wildlife_submerged/wat_sandy_shoal_bar.png";
const WAT_SUB_CRYSTAL = "modular-suite/props/water_wildlife_submerged/wat_submerged_crystals.png";
const WAT_PILING = "modular-suite/props/water_docks_fishing/wat_dock_piling_rope.png";
const WAT_PIER_LANTERN = "modular-suite/props/water_docks_fishing/wat_pier_lantern_top.png";
const WAT_FISH_RACK = "modular-suite/props/water_docks_fishing/wat_fish_drying_rack.png";
const WAT_CRAB_TRAP = "modular-suite/props/water_docks_fishing/wat_wicker_crab_trap.png";
const WAT_FISHING_NET = "modular-suite/props/water_docks_fishing/wat_cork_fishing_net.png";
const WAT_SWIM_LADDER = "modular-suite/props/water_docks_fishing/wat_pier_swim_ladder.png";
const WAT_BOLLARD = "modular-suite/props/water_docks_fishing/wat_brass_bollard_navy.png";
const WAT_SAILBOAT = "modular-suite/props/water_boats_craft/wat_furled_sailboat.png";
const WAT_DINGHY = "modular-suite/props/ship_boats_oars/boat_wooden_rowboat_dinghy.png";
const WAT_BENCH_RING = "modular-suite/props/water_bridges_structures/wat_driftwood_bench_ring.png";
const WAT_WF_LIP = "modular-suite/props/water_bridges_structures/wat_waterfall_lip_arch.png";
const DF_WF_LEDGE = "modular-suite/props/dryad_forest/df_mossy_waterfall_ledge.png";
const DF_CANOPY_DECK = "modular-suite/props/dryad_forest/df_woven_canopy_treehouse_deck.png";

const SHIP_WHEEL = "modular-suite/props/ship_helm_nav/ship_wheel_brass_oak.png";
const SHIP_BINNACLE = "modular-suite/props/ship_helm_nav/ship_binnacle_compass.png";
const SHIP_SPYGLASS = "modular-suite/props/ship_helm_nav/ship_spyglass_cradle.png";
const SHIP_BELL = "modular-suite/props/ship_helm_nav/ship_brass_bell_mount.png";
const SHIP_PIRATE_SAIL = "modular-suite/props/ship_masts_sails/ship_pirate_patched_sail.png";
const SHIP_CROWS_BASKET = "modular-suite/props/ship_masts_sails/ship_crows_nest_basket.png";
const SHIP_MAST_STUMP = "modular-suite/props/ship_masts_sails/ship_oak_mast_stump.png";
const SHIP_TATTERED_SAIL = "modular-suite/props/ship_masts_sails/ship_tattered_sail_scrap.png";
const SHIP_HATCH_OPEN = "modular-suite/props/ship_hatches_deck/ship_cargo_hatch_open.png";
const SHIP_MERMAID = "modular-suite/props/ship_ornaments_damage/ship_figurehead_mermaid.png";
const SHIP_DEBRIS = "modular-suite/props/ship_ornaments_damage/ship_splintered_hull_debris.png";
const SHIP_SNAPPED_MAST = "modular-suite/props/ship_ornaments_damage/ship_snapped_mast_tangle.png";
const SHIP_BARNACLES = "modular-suite/props/ship_ornaments_damage/ship_barnacle_kelp_cluster.png";
const SHIP_STERN_LANTERN = "modular-suite/props/ship_ornaments_damage/ship_stern_gallery_lantern.png";
const SHIP_CAPTAIN_TABLE = "modular-suite/props/ship_captain_cabin/ship_captain_chart_table.png";
const SHIP_CAPTAIN_CHAIR = "modular-suite/props/ship_captain_cabin/ship_captain_swivel_chair.png";
const SHIP_CAPTAIN_BUNK = "modular-suite/props/ship_captain_cabin/ship_captain_bunk_bed.png";
const SHIP_LIQUOR_CAB = "modular-suite/props/ship_captain_cabin/ship_officer_liquor_cabinet.png";
const SHIP_COILED_ROPE = "modular-suite/props/ship_masts_sails/ship_coiled_halyard_rope.png";

const SO_PERSIAN_RUG = "modular-suite/props/sunspire_oasis/so_ornate_persian_rug_col.png";
const SO_TEA_TABLE = "modular-suite/props/sunspire_oasis/so_brass_tea_table_set.png";
const SO_DIVAN = "modular-suite/props/sunspire_oasis/so_caravanserai_divan_col.png";
const MKT_SIGNBOARD = "modular-suite/props/market_tailor/mkt_sidewalk_chalkboard.png";
const POTTED_FERN = "modular-suite/props/bedroom_home/home_potted_fern.png";
const TAV_STOOL = "modular-suite/props/tavern_clutter/tav_round_bar_stool.png";
const TAV_ALE_MUG = "modular-suite/props/tavern_clutter/tav_foamy_ale_mug.png";
const TAV_WINE = "modular-suite/props/tavern_clutter/tav_wine_bottle_goblet.png";
const TAV_CARDS = "modular-suite/props/tavern_clutter/tav_playing_cards.png";
const TAV_LUTE = "modular-suite/props/tavern_clutter/tav_wooden_lute.png";
const TAV_BARREL = "modular-suite/modular/barrel_oak_closed.png";
const TAV_CRATE_MD = "modular-suite/modular/crate_oak_md.png";
const TAV_CRATE_SM = "modular-suite/modular/crate_oak_sm.png";
const WOOD_STAIR = "core-fantasy/objects/wood_stair_landing.png";
const IRON_BRAZIER = "core-fantasy/hero/hero_iron_brazier.png";
const CELLAR_TRAPDOOR = "core-fantasy/portals/wooden_trapdoor_hatch.png";
const TROP_FERN = "modular-suite/props/flora/flora_tropical_fern.png";
const BANANA_PALM = "modular-suite/props/trees_biomes/tree_banana_palm.png";
const ROCK_MOSSY = "modular-suite/props/rocks_nature/rock_mossy_boulder.png";
const ROCK_JAGGED = "modular-suite/props/rocks_nature/rock_jagged_granite.png";
const LOG_DRIFTWOOD = "modular-suite/props/rocks_nature/nature_driftwood_log.png";
const SUB_SMUGGLER_BOAT = "modular-suite/props/subterranean_caves/sub_smuggler_rowboat_moored.png";
const SUB_ROPE_SINKHOLE = "modular-suite/props/subterranean_caves/sub_rope_sinkhole_descent.png";
const SUB_LADDER_SHAFT = "modular-suite/props/subterranean_caves/sub_iron_shaft_ladder_down.png";
const SUB_STALAGMITE = "modular-suite/props/subterranean_caves/sub_cave_stalagmite_cluster_lg.png";
const SUB_GLOW_SHROOM = "modular-suite/props/subterranean_caves/sub_cave_glow_shroom_cluster_cyan.png";
const SUB_CAVE_BRIDGE = "modular-suite/props/subterranean_caves/sub_rickety_cave_plank_bridge.png";
const SUB_STEP_STONES = "modular-suite/props/subterranean_caves/sub_cave_stepping_stones_wet.png";
const SUB_STILL = "modular-suite/props/subterranean_caves/sub_moonshine_copper_still.png";
const SUB_SKELETON = "modular-suite/props/subterranean_caves/sub_scattered_skeleton_remains.png";
const SUB_WINE_CASK = "modular-suite/props/subterranean_caves/sub_wine_cask_rack_double.png";

// ============================================================================
// MAIN DOCUMENT BUILDER
// ============================================================================
function buildCoralbreakAtollDocument(): DcMapDocument {
  const rand = mulberry32(42077);

  // --------------------------------------------------------------------------
  // SHARED ISLAND COASTLINE & ISLET POLYGONS (Organic sculpted tropical atoll!)
  // Sculpted with NW Smuggler's Tide Inlet & NE Reef Cove so the Lighthouse sits
  // on a dramatic rocky basalt peninsula!
  // --------------------------------------------------------------------------
  const mainIslandCoast: Point2D[] = [
    // NW Rocky Headland & Sea-Arch Point
    pt(6.0, 9.0),
    pt(7.2, 5.9),
    pt(10.2, 4.0),
    pt(13.6, 3.8),
    // NW Smuggler's Tide Inlet (organic concave north bay!)
    pt(16.0, 5.2),
    pt(18.4, 4.8),
    // North Volcanic Waterfall Peak
    pt(21.4, 2.7),
    pt(25.2, 2.3),
    pt(29.2, 2.8),
    // NE Reef Cove Inlet (carves Lighthouse out onto a dramatic sea-peninsula!)
    pt(31.8, 5.0),
    pt(34.2, 4.6),
    // NE Lighthouse Promontory
    pt(37.2, 2.6),
    pt(41.2, 3.6),
    pt(43.2, 6.2),
    pt(42.4, 9.4),
    // East Cove Harbor Curve (wraps gracefully behind The Salty Sextant Cantina!)
    pt(40.2, 11.4),
    pt(40.0, 14.5),
    pt(39.8, 17.5),
    pt(37.6, 18.9),
    pt(34.8, 19.3),
    // Sweeping South-Central Crescent Swimming Bay (concave golden beach!)
    pt(31.6, 19.1),
    pt(28.2, 20.4),
    pt(24.4, 21.2),
    pt(20.4, 21.3),
    pt(16.6, 20.6),
    // SW Shipwreck Sandspit
    pt(13.0, 21.1),
    pt(9.6, 20.6),
    pt(7.6, 18.2),
    pt(6.6, 15.0),
    pt(5.8, 11.8),
  ];

  // Satellite West Reef Rock Islet (frames the shipwreck channel!)
  const westReefIslet: Point2D[] = [
    pt(2.2, 22.8),
    pt(4.4, 21.8),
    pt(6.2, 23.0),
    pt(6.4, 25.4),
    pt(4.6, 27.0),
    pt(2.4, 26.2),
    pt(1.6, 24.4),
  ];

  // Satellite SE Coral Cay Sandbar Islet (frames the pier & turquoise bay!)
  const eastCoralCay: Point2D[] = [
    pt(39.4, 27.6),
    pt(42.2, 26.5),
    pt(44.8, 27.4),
    pt(45.6, 29.2),
    pt(43.4, 30.2),
    pt(40.2, 29.8),
    pt(38.6, 28.8),
  ];

  // Satellite NW Sea-Stack Rock Islet (balances the upper-left ocean corner!)
  const nwSeaStackIslet: Point2D[] = [
    pt(2.4, 4.0),
    pt(4.1, 3.2),
    pt(5.2, 4.4),
    pt(4.6, 6.0),
    pt(2.8, 5.8),
  ];

  // Reef shelf boundary (Mid-depth Tropical Turquoise Lagoon wrapping 4–7 sq around the atoll)
  const tropicalShelfPoly: Point2D[] = [
    pt(1.2, 7.5),
    pt(3.8, 1.8),
    pt(12.0, 0.5),
    pt(24.5, 0.3),
    pt(38.5, 0.5),
    pt(45.8, 2.5),
    pt(47.2, 9.5),
    pt(46.8, 19.5),
    pt(47.2, 28.5),
    pt(42.5, 31.4),
    pt(34.0, 30.8),
    pt(23.5, 29.4),
    pt(13.0, 29.8),
    pt(4.0, 29.5),
    pt(0.6, 24.5),
    pt(1.0, 15.5),
  ];

  // Inner crystal swimming shallows hugging the crescent beach, shipwreck shoal & pier cove
  const crystalShallowsPoly: Point2D[] = [
    pt(4.4, 14.2),
    pt(8.2, 11.5),
    pt(41.8, 11.2),
    pt(44.8, 16.5),
    pt(44.6, 25.5),
    pt(39.0, 27.2),
    pt(31.5, 25.8),
    pt(24.0, 26.2),
    pt(16.2, 25.8),
    pt(9.2, 25.4),
    pt(4.5, 22.8),
    pt(3.6, 18.2),
  ];

  // Inner dry coral white-gold sand polygon (inset ~1.25 sq inside wet tidal shore!)
  const dryCoralBeachPoly = insetPoly(mainIslandCoast, 1.2);

  // Tropical lush jungle interior polygon (covers north-central heart & rises toward basalt cliff)
  const jungleInteriorPoly: Point2D[] = [
    pt(8.2, 10.6),
    pt(9.8, 6.2),
    pt(14.5, 5.6),
    pt(21.4, 4.0),
    pt(29.0, 4.4),
    pt(33.4, 6.2),
    pt(38.8, 9.4),
    pt(38.6, 12.6),
    pt(34.5, 13.4),
    pt(30.4, 14.8),
    pt(25.2, 14.6),
    pt(19.6, 14.8),
    pt(14.8, 13.8),
    pt(10.6, 12.8),
  ];

  // North Volcanic Basalt Cliff Ridge & NE Lighthouse Promontory
  const volcanicRidgePoly: Point2D[] = [
    pt(18.8, 5.0),
    pt(21.6, 3.2),
    pt(28.8, 3.3),
    pt(31.8, 5.4),
    pt(34.8, 5.0),
    pt(37.4, 3.2),
    pt(41.2, 4.3),
    pt(42.2, 7.6),
    pt(39.2, 9.5),
    pt(34.6, 8.8),
    pt(30.0, 8.2),
    pt(27.2, 7.6),
    pt(21.2, 7.8),
    pt(17.8, 7.4),
  ];

  // NW Sea-Arch Basalt Headland
  const nwHeadlandPoly: Point2D[] = [
    pt(6.6, 8.8),
    pt(8.0, 5.9),
    pt(11.0, 4.4),
    pt(14.2, 4.8),
    pt(14.8, 9.6),
    pt(10.8, 11.4),
    pt(7.2, 10.4),
  ];

  // ==========================================================================
  // 1F — CORALBREAK ATOLL SURFACE (GROUND LEVEL, 0 FT)
  // ==========================================================================
  const f1GroundTerrain: TerrainStroke[] = [
    // 1. Glistening Wet Tidal Sand across the entire island + reef islets
    mkTerrain(TER_WET_SAND, mainIslandCoast, { softness: 0.18, textureScale: 1.0 }),
    mkTerrain(TER_WET_SAND, westReefIslet, { softness: 0.18, textureScale: 0.9 }),
    mkTerrain(TER_WET_SAND, eastCoralCay, { softness: 0.18, textureScale: 0.9 }),
    mkTerrain(TER_WET_SAND, nwSeaStackIslet, { softness: 0.18, textureScale: 0.85 }),
    // 2. Warm Sunlit Ivory-Gold Coral Beach Sand (soft painterly wet-to-dry transition!)
    mkTerrain(TER_CORAL_SAND, dryCoralBeachPoly, { softness: 0.55, textureScale: 1.05 }),
    mkTerrain(TER_CORAL_SAND, scalePolyFromCenter(eastCoralCay, 0.72), { softness: 0.42, textureScale: 0.9 }),
    // 3. Lush Tropical Jungle Moss & Fern Interior
    mkTerrain(TER_JUNGLE, jungleInteriorPoly, { softness: 0.62, textureScale: 0.95 }),
    // 4. Volcanic Basalt Cliff Ridge & Headlands with directional sun slope shading
    mkTerrain(TER_BASALT, volcanicRidgePoly, { softness: 0.42, slopeShade: 0.34, rotationDeg: 135, textureScale: 0.95 }),
    mkTerrain(TER_BASALT, nwHeadlandPoly, { softness: 0.38, slopeShade: 0.28, rotationDeg: 145, textureScale: 0.9 }),
    mkTerrain(TER_BASALT, scalePolyFromCenter(westReefIslet, 0.76), { softness: 0.35, slopeShade: 0.25, rotationDeg: 135 }),
    mkTerrain(TER_BASALT, scalePolyFromCenter(nwSeaStackIslet, 0.78), { softness: 0.30, slopeShade: 0.28, rotationDeg: 135 }),
  ];

  // Deep underwater coral reef & sunken relics (drawn beneath translucent ocean!)
  const f1UnderwaterObjs: ObjectStamp[] = [
    mkObj(WAT_SANDBAR, 18.0, 24.5, { width: 4.2, rotDeg: 8, opacity: 0.65, castsShadow: false, zOrder: 3 }),
    mkObj(WAT_SANDBAR, 29.5, 24.0, { width: 4.0, rotDeg: -12, opacity: 0.62, castsShadow: false, zOrder: 3 }),
    mkObj(WAT_SANDBAR, 11.2, 24.2, { width: 3.4, rotDeg: 22, opacity: 0.58, castsShadow: false, zOrder: 3 }),
    mkObj(WAT_KELP, 3.6, 17.0, { width: 2.6, rotDeg: 35, opacity: 0.75, castsShadow: false, zOrder: 4 }),
    mkObj(WAT_KELP, 7.8, 25.8, { width: 2.5, rotDeg: -20, opacity: 0.72, castsShadow: false, zOrder: 4 }),
    mkObj(WAT_KELP, 43.8, 12.8, { width: 2.4, rotDeg: 75, opacity: 0.72, castsShadow: false, zOrder: 4 }),
    mkObj(WAT_KELP, 32.8, 27.6, { width: 2.6, rotDeg: 15, opacity: 0.70, castsShadow: false, zOrder: 4 }),
    mkObj(WAT_SUNKEN_ANCHOR, 14.5, 25.2, { width: 2.1, rotDeg: 32, opacity: 0.72, castsShadow: false, zOrder: 5 }),
    mkObj(WAT_SUNKEN_CHEST, 8.6, 24.4, { width: 1.9, rotDeg: -18, opacity: 0.75, castsShadow: false, zOrder: 5 }),
    mkObj(PR_CORAL_CANNON, 6.2, 19.6, { width: 2.2, rotDeg: 40, opacity: 0.78, castsShadow: false, zOrder: 5 }),
    mkObj(WAT_SUB_CRYSTAL, 4.8, 12.2, { width: 1.8, rotDeg: 12, opacity: 0.80, castsShadow: false, zOrder: 5 }),
  ];

  // 3-Depth Unified Meshed Tropical Ocean (Deep Sapphire -> Turquoise Reef -> Crystal Shallows)
  const f1OceanWater: WaterRegion[] = [
    {
      id: uid("wat"),
      kind: "water",
      presetId: "deep_ocean",
      shape: "polygon",
      curved: false,
      textureAssetId: TER_DEEP_OCEAN,
      points: rectPoly(-2, -2, 50, 34),
      cutouts: [mainIslandCoast, westReefIslet, eastCoralCay, nwSeaStackIslet],
      deepColorHex: "#062542",
      shallowColorHex: "#125E8A",
      rimColorHex: "#BAE6FD",
      opacity: 0.94,
      rippleIntensity: 0.78,
      causticsIntensity: 0.34,
      depthFeather: 0.65,
      shoreBankIntensity: 0.58,
      organicRoughness: 0.16,
      seed: 101,
    },
    {
      id: uid("wat"),
      kind: "water",
      presetId: "tropical_lagoon",
      shape: "polygon",
      curved: true,
      textureAssetId: TER_TROP_LAGOON,
      points: tropicalShelfPoly,
      cutouts: [mainIslandCoast, westReefIslet, eastCoralCay, nwSeaStackIslet],
      deepColorHex: "#087A96",
      shallowColorHex: "#2DD4BF",
      rimColorHex: "#ECFEFF",
      opacity: 0.88,
      rippleIntensity: 0.76,
      causticsIntensity: 0.86,
      depthFeather: 0.82,
      shoreBankIntensity: 0.50,
      organicRoughness: 0.18,
      seed: 202,
    },
    {
      id: uid("wat"),
      kind: "water",
      presetId: "crystal_creek",
      shape: "polygon",
      curved: true,
      textureAssetId: TER_CRYSTAL_CREEK,
      points: crystalShallowsPoly,
      cutouts: [mainIslandCoast, westReefIslet, eastCoralCay, nwSeaStackIslet],
      deepColorHex: "#14A3B8",
      shallowColorHex: "#5EEAD4",
      rimColorHex: "#F0FDFA",
      opacity: 0.78,
      rippleIntensity: 0.82,
      causticsIntensity: 0.92,
      depthFeather: 0.88,
      shoreBankIntensity: 0.44,
      organicRoughness: 0.16,
      seed: 303,
    },
  ];

  // Crystal-Clear Shallow Reef Props (vivid coral heads, sea turtles, manta rays, wave crests & boat ripples!)
  const f1ShallowReefObjs: ObjectStamp[] = [
    // Vivid coral heads gleaming in the shallow turquoise lagoon
    mkObj(CB_CORAL_REEF, 15.2, 24.4, { width: 2.8, rotDeg: 18, opacity: 0.82, castsShadow: false, zOrder: 5 }),
    mkObj(CB_CORAL_REEF, 28.4, 24.8, { width: 2.5, rotDeg: 132, opacity: 0.80, castsShadow: false, zOrder: 5 }),
    mkObj(CB_CORAL_REEF, 32.8, 23.0, { width: 2.2, rotDeg: -45, opacity: 0.78, castsShadow: false, zOrder: 5 }),
    mkObj(CB_CORAL_REEF, 6.2, 21.8, { width: 2.4, rotDeg: 68, opacity: 0.84, castsShadow: false, zOrder: 5 }),
    mkObj(CB_CORAL_REEF, 43.2, 16.0, { width: 2.5, rotDeg: -105, opacity: 0.80, castsShadow: false, zOrder: 5 }),
    mkObj(CB_CORAL_REEF, 37.8, 28.2, { width: 2.3, rotDeg: 210, opacity: 0.78, castsShadow: false, zOrder: 5 }),
    mkObj(CB_CORAL_REEF, 4.0, 14.0, { width: 2.2, rotDeg: 52, opacity: 0.75, castsShadow: false, zOrder: 5 }),
    // Graceful Marine Wildlife gliding through the crystal bay!
    mkObj(CB_SEA_TURTLE, 22.8, 25.0, { width: 1.75, rotDeg: -28, opacity: 0.88, castsShadow: false, zOrder: 6 }),
    mkObj(CB_SEA_TURTLE, 32.2, 26.8, { width: 1.45, rotDeg: 145, opacity: 0.82, castsShadow: false, zOrder: 6 }),
    mkObj(CB_MANTA_RAY, 18.6, 27.6, { width: 2.9, rotDeg: 24, opacity: 0.80, castsShadow: false, zOrder: 6 }),
    mkObj(CB_MANTA_RAY, 44.5, 20.5, { width: 2.4, rotDeg: -62, opacity: 0.76, castsShadow: false, zOrder: 6 }),
    // Extra reef coral heads framing the sculpted North Inlets & NE Reef Cove!
    mkObj(CB_CORAL_REEF, 16.4, 3.6, { width: 2.3, rotDeg: 45, opacity: 0.80, castsShadow: false, zOrder: 5 }),
    mkObj(CB_CORAL_REEF, 32.8, 3.5, { width: 2.3, rotDeg: -82, opacity: 0.80, castsShadow: false, zOrder: 5 }),
    mkObj(CB_SEA_TURTLE, 33.4, 2.2, { width: 1.45, rotDeg: 35, opacity: 0.82, castsShadow: false, zOrder: 6 }),
    // Half-submerged volcanic reef boulders & whitewater rock splash rings
    mkObj(WAT_FOAM_SPLASH, 3.8, 21.5, { width: 2.8, rotDeg: 15, opacity: 0.75, castsShadow: false, zOrder: 6 }),
    mkObj(WAT_SUB_BOULDER, 3.8, 21.5, { width: 1.8, rotDeg: 22, opacity: 0.92, castsShadow: false, zOrder: 7 }),
    mkObj(WAT_FOAM_SPLASH, 7.6, 22.8, { width: 2.5, rotDeg: 85, opacity: 0.72, castsShadow: false, zOrder: 6 }),
    mkObj(WAT_SUB_BOULDER, 7.6, 22.8, { width: 1.5, rotDeg: -35, opacity: 0.92, castsShadow: false, zOrder: 7 }),
    mkObj(WAT_FOAM_SPLASH, 43.3, 4.2, { width: 2.35, rotDeg: 65, opacity: 0.72, castsShadow: false, zOrder: 6 }),
    mkObj(WAT_FOAM_SPLASH, 44.8, 7.2, { width: 2.8, rotDeg: 140, opacity: 0.72, castsShadow: false, zOrder: 6 }),
    mkObj(WAT_SUB_BOULDER, 44.8, 7.2, { width: 1.9, rotDeg: 65, opacity: 0.92, castsShadow: false, zOrder: 7 }),
    mkObj(WAT_FOAM_SPLASH, 45.2, 13.4, { width: 2.5, rotDeg: 25, opacity: 0.70, castsShadow: false, zOrder: 6 }),
    mkObj(WAT_SUB_BOULDER, 45.2, 13.4, { width: 1.65, rotDeg: -50, opacity: 0.90, castsShadow: false, zOrder: 7 }),
    mkObj(WAT_FOAM_SPLASH, 5.4, 7.2, { width: 2.6, rotDeg: 40, opacity: 0.70, castsShadow: false, zOrder: 6 }),
    mkObj(WAT_SUB_BOULDER, 5.4, 7.2, { width: 1.7, rotDeg: -10, opacity: 0.90, castsShadow: false, zOrder: 7 }),
    // Curved shoreline wave crests rolling into the crescent swimming bay + creek-mouth surf merge!
    mkObj(WAT_WAVE_CREST, 20.4, 22.6, { width: 3.6, rotDeg: 174, opacity: 0.76, castsShadow: false, zOrder: 7 }),
    mkObj(WAT_WAVE_CREST, 26.2, 21.8, { width: 4.1, rotDeg: 184, opacity: 0.85, castsShadow: false, zOrder: 8 }),
    mkObj(WAT_WAVE_CREST, 31.2, 21.3, { width: 3.2, rotDeg: 202, opacity: 0.72, castsShadow: false, zOrder: 7 }),
    mkObj(WAT_WAVE_CREST, 13.8, 22.4, { width: 3.2, rotDeg: 162, opacity: 0.70, castsShadow: false, zOrder: 7 }),
    mkObj(WAT_WAVE_CREST, 7.8, 20.6, { width: 3.0, rotDeg: 146, opacity: 0.72, castsShadow: false, zOrder: 8 }),
    // Hull ripples under moored sailboat & dinghy by the pier
    mkObj(WAT_OVAL_RIPPLE, 42.6, 21.6, { width: 4.2, rotDeg: -12, opacity: 0.68, castsShadow: false, zOrder: 7 }),
    mkObj(WAT_OVAL_RIPPLE, 34.4, 21.8, { width: 3.1, rotDeg: 15, opacity: 0.66, castsShadow: false, zOrder: 7 }),
  ];

  // Elevated Island Freshwater Spring & Emerald Waterfall Plunge Lagoon (Separate water layer!)
  const f1FreshWater: WaterRegion[] = [
    {
      id: uid("wat"),
      kind: "water",
      presetId: "alpine_lake",
      shape: "polygon",
      curved: true,
      textureAssetId: TER_ALPINE_WATER,
      points: [
        pt(22.2, 3.8),
        pt(25.0, 3.4),
        pt(27.2, 4.2),
        pt(26.8, 5.8),
        pt(24.5, 6.2),
        pt(22.2, 5.5),
      ],
      deepColorHex: "#0B5D6B",
      shallowColorHex: "#34D3C8",
      rimColorHex: "#ECFEFF",
      opacity: 0.93,
      rippleIntensity: 0.62,
      causticsIntensity: 0.78,
      depthFeather: 0.72,
      shoreBankIntensity: 0.55,
      organicRoughness: 0.22,
      seed: 404,
    },
    {
      id: uid("wat"),
      kind: "water",
      presetId: "tropical_lagoon",
      shape: "polygon",
      curved: true,
      textureAssetId: TER_TROP_LAGOON,
      points: [
        pt(21.2, 8.6),
        pt(24.5, 7.6),
        pt(28.0, 8.4),
        pt(28.6, 10.8),
        pt(27.0, 12.6),
        pt(24.6, 13.0),
        pt(21.8, 12.4),
        pt(20.6, 10.6),
      ],
      deepColorHex: "#0C6E7C",
      shallowColorHex: "#3BE0CC",
      rimColorHex: "#F0FDFA",
      opacity: 0.92,
      rippleIntensity: 0.74,
      causticsIntensity: 0.88,
      depthFeather: 0.78,
      shoreBankIntensity: 0.52,
      organicRoughness: 0.20,
      seed: 405,
    },
    // Sparkling crystal outlet creek ending cleanly at the wet sand tideline (zero floating bay endcap!)
    {
      id: uid("wat"),
      kind: "water",
      presetId: "crystal_creek",
      shape: "river",
      widthCells: 1.45,
      curved: true,
      textureAssetId: TER_CRYSTAL_CREEK,
      points: [pt(24.7, 12.4), pt(25.5, 14.5), pt(26.6, 16.8), pt(26.5, 19.2), pt(26.2, 20.5)],
      deepColorHex: "#158CA3",
      shallowColorHex: "#67E8F9",
      rimColorHex: "#ECFEFF",
      opacity: 0.84,
      rippleIntensity: 0.45,
      causticsIntensity: 0.82,
      depthFeather: 0.75,
      shoreBankIntensity: 0.30,
      organicRoughness: 0.14,
      seed: 406,
    },
  ];

  // ==========================================================================
  // 1F ELEVATED DECKS, TIMBER PIER & BEACHED GALLEON HULL (AFTER WATER -> AUTO WATER SHADOWS!)
  // ==========================================================================
  // Shipwreck "The Gilded Siren" centered at (10.4, 17.5), angled -22° (bow pointing SW into reef!)
  const shipCx = 10.6;
  const shipCy = 17.6;
  const shipRad = (-22 * Math.PI) / 180;
  const sp = (lx: number, ly: number) => rotPt(shipCx, shipCy, lx, ly, shipRad);

  // Trimmed tapered hull deck so zero rectangular deck corner pokes beneath curved bow ribs!
  const galleonDeck1F: Point2D[] = [
    sp(-3.2, -1.12),
    sp(-1.1, -1.96),
    sp(2.4, -1.96),
    sp(3.95, -1.42),
    sp(4.15, 0.0),
    sp(3.95, 1.42),
    sp(2.4, 1.96),
    sp(-1.1, 1.96),
    sp(-3.2, 1.12),
    sp(-4.1, 0.0),
  ];

  // Lighthouse octagonal interior stone slab (cx=38.5, cy=6.2, r=3.0)
  const lhCx = 38.5;
  const lhCy = 6.2;
  const lhFloorPoly = regularPoly(lhCx, lhCy, 3.0, 3.0, 8, Math.PI / 8);

  const f1ElevatedDecks: TerrainStroke[] = [
    // Beached Galleon main deck (softness 0.04 -> crisp drop shadow over reef water!)
    mkTerrain(TER_SHIP_DECK, galleonDeck1F, { softness: 0.04, rotationDeg: -22, textureScale: 0.95 }),
    // The Salty Sextant Cantina raised timber floor + wraparound beach deck
    mkTerrain(TER_PIER_PLANKS, rectPoly(32.2, 12.6, 40.8, 18.6), { softness: 0.04, rotationDeg: 0, textureScale: 0.95 }),
    // Sweeping Harbor Pier stretching south into crystal cove water
    mkTerrain(TER_PIER_PLANKS, rectPoly(36.4, 18.5, 38.8, 25.0), { softness: 0.04, rotationDeg: 90, textureScale: 0.95 }),
    // Pier T-Head mooring wharf
    mkTerrain(TER_PIER_PLANKS, rectPoly(34.2, 23.0, 43.2, 25.2), { softness: 0.04, rotationDeg: 0, textureScale: 0.95 }),
    // Coralbreak Stone Lighthouse ground floor
    mkTerrain(TER_SANDSTONE_PAVING, lhFloorPoly, { softness: 0.04, textureScale: 0.9 }),
  ];

  // ==========================================================================
  // 1F PATHS: WATERFALL, CLIFFS, SHORELINE FOAM, PIER EDGES, CHAINS & STEPPING TRAILS
  // ==========================================================================
  const f1Paths: SplinePath[] = [
    // Plunging tropical waterfall cascade!
    mkPath(PTH_WATERFALL, [pt(24.5, 5.7), pt(24.5, 8.2)], 2.35, { curved: false, fadeEnds: true, opacity: 0.96 }),
    // Sparkling stream rapids running down outlet creek under the bamboo footbridge into the surf
    mkPath(PTH_RAPIDS, [pt(24.8, 12.3), pt(25.6, 14.6), pt(26.6, 17.0), pt(26.4, 19.6), pt(26.2, 21.3)], 1.0, {
      curved: true,
      taperEnds: true,
      fadeEnds: true,
      opacity: 0.68,
    }),
    // Volcanic cliff embankments framing the North Waterfall Ridge (cleanly east of Sun-Tide Ruins!) & Lighthouse headland
    mkPath(PTH_CLIFF, [pt(16.6, 7.5), pt(19.0, 7.8), pt(21.4, 7.8)], 1.35, { curved: true, flipSide: true }),
    mkPath(PTH_CLIFF, [pt(27.5, 7.8), pt(31.8, 8.4), pt(35.6, 9.2), pt(39.4, 9.8), pt(42.2, 7.4)], 1.35, {
      curved: true,
      flipSide: true,
    }),
    // Lapping shoreline foam arcs along the crescent beach & shipwreck cove
    mkPath(PTH_SHORE_FOAM, [pt(15.2, 21.0), pt(20.0, 21.8), pt(24.8, 21.7), pt(29.8, 20.6), pt(34.4, 19.8)], 1.1, {
      curved: true,
      fadeEnds: true,
      opacity: 0.72,
    }),
    mkPath(PTH_SHORE_FOAM, [pt(6.2, 13.8), pt(7.0, 17.8), pt(9.8, 21.2), pt(13.8, 21.5)], 0.95, {
      curved: true,
      fadeEnds: true,
      opacity: 0.66,
    }),
    // Pier timber edge framing
    mkPath(PTH_PIER_EDGE, [pt(36.4, 18.6), pt(36.4, 23.0), pt(34.2, 23.0), pt(34.2, 25.2), pt(43.2, 25.2), pt(43.2, 23.0), pt(38.8, 23.0), pt(38.8, 18.6)], 0.42, {
      curved: false,
    }),
    // Heavy anchor chain dragging from the shipwreck bow across the wet sandbar
    mkPath(PTH_ANCHOR_CHAIN, [sp(-4.6, 0.2), pt(5.4, 19.4), pt(4.6, 20.8)], 0.34, { curved: true }),
    // Shipwreck boarding gangplank down onto the warm golden beach
    mkPath(PTH_GANGPLANK, [sp(2.4, 1.8), pt(14.8, 19.0)], 1.15, { curved: false }),
    // Fallen rigging net draping across the shipwreck break
    mkPath(PTH_RIGGING, [sp(-0.4, -1.9), sp(1.2, -0.4), sp(2.6, 1.6)], 0.75, { curved: true, opacity: 0.85 }),
    // Mossy stepping-stone trail linking Crescent Beach -> Sun-Tide Ruins -> Waterfall Bridge -> Lighthouse Climb
    mkPath(PTH_STEPPING_STONES, [pt(16.6, 16.4), pt(14.5, 13.4), pt(12.8, 10.6)], 1.0, { curved: true, fadeEnds: true, opacity: 0.88 }),
    mkPath(PTH_STEPPING_STONES, [pt(18.6, 15.8), pt(22.0, 14.2), pt(24.5, 13.1), pt(28.2, 13.4), pt(32.0, 14.8)], 1.0, {
      curved: true,
      fadeEnds: true,
      opacity: 0.88,
    }),
    mkPath(PTH_STEPPING_STONES, [pt(31.2, 9.2), pt(34.6, 8.0), pt(36.8, 7.2)], 1.0, { curved: true, fadeEnds: true, opacity: 0.90 }),
  ];

  // ==========================================================================
  // 1F WALLS & PORTALS (LIGHTHOUSE TOWER, SALTY SEXTANT CANTINA, GALLEON HULL)
  // ==========================================================================
  const f1Walls: WallSegment[] = [];
  const f1Portals: PortalNode[] = [];

  // 1. Coralbreak Stone Lighthouse (Curved circular masonry walls using segmentCurves!)
  const lhWallPts = regularPoly(lhCx, lhCy, 3.05, 3.05, 8, Math.PI / 8);
  const lhWallId = "cb-wal-1f-lighthouse";
  f1Walls.push(
    mkWall(WAL_ASHLAR, lhWallPts, {
      id: lhWallId,
      closed: true,
      curved: false,
      segmentCurves: Array(8).fill(-0.22),
      thicknessCells: 0.42,
      blocksLight: true,
    }),
  );
  // Lighthouse main door snapped flush & tangent along SW curved masonry wall (+45°)
  f1Portals.push(mkPortal(PRT_OAK_DOOR, "door", lhWallId, lhCx - 2.15, lhCy + 2.15, 45, 1.15, { closed: false }));
  // Lighthouse windows on N, E, S faces
  f1Portals.push(mkPortal(PRT_SHUTTER_WIN, "window", lhWallId, lhCx, lhCy - 3.02, 0, 1.0));
  f1Portals.push(mkPortal(PRT_SHUTTER_WIN, "window", lhWallId, lhCx + 3.02, lhCy, 90, 1.0));
  f1Portals.push(mkPortal(PRT_SHUTTER_WIN, "window", lhWallId, lhCx, lhCy + 3.02, 0, 1.0));

  // 2. The Salty Sextant Beachside Cantina (x: 32.6..40.4, y: 12.8..18.0)
  // Open-air tropical cantina: solid back/side walls, breezy rope-railed ocean patio!
  const cantinaWallId = "cb-wal-1f-cantina";
  f1Walls.push(
    mkWall(
      WAL_LOG,
      [pt(32.6, 17.8), pt(32.6, 12.8), pt(40.4, 12.8), pt(40.4, 17.8), pt(38.6, 17.8)],
      { id: cantinaWallId, closed: false, thicknessCells: 0.34, blocksLight: true },
    ),
  );
  // Bamboo partition screening the rum storage pantry in NW corner
  f1Walls.push(
    mkWall(WAL_BAMBOO, [pt(32.6, 15.0), pt(35.0, 15.0)], { thicknessCells: 0.24, blocksLight: true }),
  );
  // Rope deck railings edging the waterfront patio (low, doesn't block sunset light!)
  f1Walls.push(
    mkWall(WAL_PIER_ROPE, [pt(32.6, 17.8), pt(36.2, 17.8)], { thicknessCells: 0.22, blocksLight: false }),
  );
  // Cantina swinging saloon doors (West beach side) & shuttered windows
  f1Portals.push(mkPortal(PRT_SALOON, "door", cantinaWallId, 32.6, 16.4, 90, 1.35, { closed: false }));
  f1Portals.push(mkPortal(PRT_SHUTTER_WIN, "window", cantinaWallId, 36.5, 12.8, 0, 1.4));
  f1Portals.push(mkPortal(PRT_SHUTTER_WIN, "window", cantinaWallId, 40.4, 15.6, 90, 1.3));

  // 3. Beached Galleon "The Gilded Siren" Broken Oak Hull Gunwales (breached on beach side!)
  f1Walls.push(
    mkWall(WAL_SHIP_HULL, [sp(-3.5, -1.3), sp(-1.2, -2.05), sp(2.4, -2.05), sp(4.0, -1.45), sp(4.2, 0.0), sp(4.0, 1.45), sp(2.7, 1.98)], {
      thicknessCells: 0.36,
      blocksLight: true,
    }),
  );
  // Shattered starboard forward rail section (leaving dramatic walkable hull breach!)
  f1Walls.push(
    mkWall(WAL_SHIP_HULL, [sp(-3.5, 1.3), sp(-1.1, 2.02), sp(0.3, 2.02)], {
      thicknessCells: 0.34,
      blocksLight: true,
    }),
  );

  // ==========================================================================
  // 1F HERO PROPS, VIGNETTES, PALMS & MICRO-STORYTELLING
  // ==========================================================================
  const f1Objs: ObjectStamp[] = [];

  // --- ZONE A: BEACHED GALLEON SHIPWRECK ("THE GILDED SIREN") ---
  f1Objs.push(
    // Bespoke splintered broken galleon bow & curved hull ribs jutting into the surf!
    mkObj(CB_GALLEON_BOW, sp(-4.0, 0.0).x, sp(-4.0, 0.0).y, { width: 3.6, rotDeg: -112, zOrder: 15 }),
    // Carved mermaid figurehead half-submerged ahead of the bow
    mkObj(SHIP_MERMAID, sp(-6.0, 0.1).x, sp(-6.0, 0.1).y, { width: 1.5, rotDeg: -112, opacity: 0.88, zOrder: 14 }),
    // Open cargo hatch in mid-deck
    mkObj(SHIP_HATCH_OPEN, sp(0.2, 0.0).x, sp(0.2, 0.0).y, { width: 1.85, rotDeg: -22, castsShadow: false, zOrder: 12 }),
    // Snapped main mast stump & tangled rigging debris
    mkObj(SHIP_MAST_STUMP, sp(-1.8, -0.1).x, sp(-1.8, -0.1).y, { width: 1.15, rotDeg: -22, zOrder: 16 }),
    mkObj(SHIP_SNAPPED_MAST, sp(-0.5, -1.1).x, sp(-0.5, -1.1).y, { width: 2.1, rotDeg: 18, zOrder: 16 }),
    mkObj(SHIP_DEBRIS, sp(1.5, 1.8).x, sp(1.5, 1.8).y, { width: 1.9, rotDeg: 35, zOrder: 13 }),
    mkObj(SHIP_BARNACLES, sp(-2.8, -1.9).x, sp(-2.8, -1.9).y, { width: 1.4, rotDeg: -40, zOrder: 14 }),
    mkObj(SHIP_BARNACLES, sp(3.6, -1.6).x, sp(3.6, -1.6).y, { width: 1.3, rotDeg: 72, zOrder: 14 }),
    // Bespoke verdigris brass naval cannons (one tilted on deck, one half-buried in beach sand!)
    mkObj(CB_BRASS_CANNON, sp(1.4, -1.1).x, sp(1.4, -1.1).y, { width: 1.65, rotDeg: -112, zOrder: 16 }),
    mkObj(CB_BRASS_CANNON, 12.6, 20.2, { width: 1.8, rotDeg: 148, zOrder: 15 }),
    // Castaway shelter & spilled cargo vignette cleanly on dry sand NE of the shipwreck (zero stern overlap!)
    mkObj(CB_SAIL_CANOPY, 15.2, 14.0, { width: 3.1, rotDeg: 22, zOrder: 20 }),
    mkObj(CB_CASTAWAY_TABLE, 15.3, 14.5, { width: 1.8, rotDeg: -10, zOrder: 16 }),
    mkObj(PR_SPLIT_CRATE, 13.6, 16.4, { width: 1.5, rotDeg: 25, zOrder: 14 }),
    mkObj(PR_KELP_ANCHOR, 4.6, 20.9, { width: 1.9, rotDeg: -30, zOrder: 13 }),
    mkObj(PR_WHALE_RIBS, 8.2, 12.8, { width: 2.5, rotDeg: 35, zOrder: 13 }),
    mkObj(PR_TREASURE_X, 16.0, 17.6, { width: 2.05, rotDeg: -10, castsShadow: false, zOrder: 9 }),
    mkObj(SHIP_STERN_LANTERN, sp(4.1, 0.0).x, sp(4.1, 0.0).y, { width: 0.9, rotDeg: -22, zOrder: 18 }),
  );

  // --- ZONE B: SOUTH-CENTRAL GOLDEN CRESCENT BEACH & BONFIRE CAMP ---
  // Clean dry-sand spacing on BOTH banks of the sparkling outlet creek (zero creek overlap!)
  f1Objs.push(
    // Blazing Driftwood Bonfire & Roasting Fish Centerpiece!
    mkObj(WAT_BENCH_RING, 21.0, 17.6, { width: 3.1, rotDeg: 14, zOrder: 13 }),
    mkObj(CB_BONFIRE, 21.0, 17.6, { width: 2.2, rotDeg: 0, castsShadow: false, zOrder: 15 }),
    // Driftwood Feast Table cleanly on the west bank of the creek
    mkObj(CB_FEAST_TABLE, 23.8, 17.3, { width: 2.2, rotDeg: -6, zOrder: 15 }),
    // Two vibrant colorable beach hammocks slung near the palms!
    mkObj(CB_HAMMOCK, 18.2, 16.8, { width: 2.3, rotDeg: -30, recolor: mkTint("#E11D48", 0.92), zOrder: 16 }),
    mkObj(CB_HAMMOCK, 29.4, 16.6, { width: 2.3, rotDeg: 24, recolor: mkTint("#0EA5E9", 0.92), zOrder: 16 }),
    // Woven Palm-Thatch Beach Sun Umbrellas cleanly on dry sand on each side of the creek
    mkObj(CB_SUN_UMBRELLA, 28.6, 18.8, { width: 2.4, rotDeg: 18, zOrder: 21 }),
    mkObj(CB_SUN_UMBRELLA, 20.0, 19.6, { width: 2.25, rotDeg: -35, zOrder: 21 }),
    // Painted Tropical Outrigger Canoe pulled halfway onto the glistening wet sand!
    mkObj(CB_OUTRIGGER, 17.8, 20.9, { width: 3.3, rotDeg: 16, zOrder: 16 }),
    // Soft surf-foam wash masking the creek mouth seamlessly into the turquoise bay
    mkObj(WAT_FOAM_SPLASH, 26.2, 20.8, { width: 2.3, rotDeg: 35, opacity: 0.72, castsShadow: false, zOrder: 8 }),
    // Turquoise Starfish & Coral Tidepools + Shell/Conch Scatters + Driftwood along tide line
    mkObj(PR_TIDEPOOL, 31.4, 19.5, { width: 2.2, rotDeg: 22, castsShadow: false, zOrder: 8 }),
    mkObj(PR_TIDEPOOL, 14.8, 20.4, { width: 2.0, rotDeg: -45, castsShadow: false, zOrder: 8 }),
    mkObj(CB_SHELL_SCATTER, 23.2, 20.2, { width: 1.5, rotDeg: 12, castsShadow: false, zOrder: 6 }),
    mkObj(CB_SHELL_SCATTER, 29.6, 19.6, { width: 1.35, rotDeg: 118, castsShadow: false, zOrder: 6 }),
    mkObj(CB_SHELL_SCATTER, 16.4, 19.8, { width: 1.4, rotDeg: -65, castsShadow: false, zOrder: 6 }),
    mkObj(CB_SHELL_SCATTER, 42.2, 28.4, { width: 1.45, rotDeg: 40, castsShadow: false, zOrder: 6 }),
    mkObj(LOG_DRIFTWOOD, 21.8, 20.5, { width: 2.1, rotDeg: 8, zOrder: 12 }),
    mkObj(WAT_DRIFTWOOD, 30.4, 18.0, { width: 1.9, rotDeg: -34, zOrder: 12 }),
    mkObj(TAV_LUTE, 22.3, 18.6, { width: 0.82, rotDeg: 38, zOrder: 16 }),
    mkObj(PR_RUM_FLOATS, 24.4, 18.8, { width: 1.55, rotDeg: 15, zOrder: 14 }),
  );

  // --- ZONE C: THE SALTY SEXTANT BEACHSIDE CANTINA & EAST COVE TIMBER PIER ---
  f1Objs.push(
    // Bespoke Curved Bamboo Tiki Bar Counter + Bar Stools + Hanging Ship's Wheel Chandelier!
    mkObj(CB_TIKI_BAR, 36.4, 14.9, { width: 3.3, rotDeg: 0, zOrder: 15 }),
    mkObj(TAV_STOOL, 34.4, 15.6, { width: 0.72, rotDeg: 15, zOrder: 14 }),
    mkObj(TAV_STOOL, 35.1, 16.5, { width: 0.72, rotDeg: 42, zOrder: 14 }),
    mkObj(TAV_STOOL, 36.4, 16.8, { width: 0.72, rotDeg: -10, zOrder: 14 }),
    mkObj(TAV_STOOL, 37.7, 16.5, { width: 0.72, rotDeg: 65, zOrder: 14 }),
    mkObj(TAV_STOOL, 38.4, 15.6, { width: 0.72, rotDeg: 28, zOrder: 14 }),
    mkObj(CB_WHEEL_CHANDELIER, 36.4, 15.2, { width: 1.85, rotDeg: 18, zOrder: 24 }),
    // Feast table on outdoor waterfront patio + woven rug + tavern signboard + corner pilings!
    mkObj(SO_PERSIAN_RUG, 34.4, 17.0, { width: 2.8, rotDeg: 0, recolor: mkTint("#0D9488", 0.88), castsShadow: false, zOrder: 10 }),
    mkObj(CB_FEAST_TABLE, 34.4, 17.0, { width: 2.15, rotDeg: 0, zOrder: 15 }),
    mkObj(MKT_SIGNBOARD, 31.9, 17.2, { width: 0.82, rotDeg: -14, zOrder: 15 }),
    mkObj(POTTED_FERN, 39.8, 17.5, { width: 0.85, rotDeg: 20, zOrder: 15 }),
    mkObj(WAT_PILING, 32.3, 18.5, { width: 0.78, rotDeg: 0, zOrder: 15 }),
    mkObj(WAT_PILING, 40.7, 18.5, { width: 0.78, rotDeg: 45, zOrder: 15 }),
    mkObj(WAT_PILING, 40.7, 12.7, { width: 0.78, rotDeg: -30, zOrder: 15 }),
    mkObj(TAV_ALE_MUG, 36.0, 13.7, { width: 0.4, rotDeg: 20, zOrder: 18 }),
    mkObj(TAV_WINE, 37.1, 13.8, { width: 0.44, rotDeg: -15, zOrder: 18 }),
    mkObj(TAV_CARDS, 35.4, 14.3, { width: 0.45, rotDeg: 12, zOrder: 18 }),
    // NW Pantry storage + Concealed Cellar Trapdoor (EXACT (34.2, 13.6) aligned w/ B1!)
    mkObj(CELLAR_TRAPDOOR, 34.2, 13.6, { width: 1.15, rotDeg: 0, castsShadow: false, zOrder: 9 }),
    mkObj(TAV_BARREL, 33.2, 13.5, { width: 0.92, rotDeg: 10, zOrder: 14 }),
    mkObj(TAV_BARREL, 33.2, 14.4, { width: 0.92, rotDeg: 55, zOrder: 14 }),
    mkObj(TAV_CRATE_MD, 39.2, 13.5, { width: 1.05, rotDeg: 5, zOrder: 14 }),
    // Exterior stairs up to 2F Cantina Mezzanine (EXACT (39.6, 14.0) aligned w/ 2F!)
    mkObj(WOOD_STAIR, 39.6, 14.0, { width: 1.15, rotDeg: 0, zOrder: 13 }),
    // Pier Entrance Glass-Float Lantern Arch!
    mkObj(CB_FLOAT_ARCH, 37.6, 18.8, { width: 3.1, rotDeg: 0, zOrder: 23 }),
    // Pier Pilings, Lantern Posts, Fishing Gear, Crab Traps & Moored Boats
    mkObj(WAT_PILING, 36.3, 20.6, { width: 0.85, rotDeg: 20, zOrder: 15 }),
    mkObj(WAT_PILING, 38.9, 20.6, { width: 0.85, rotDeg: -35, zOrder: 15 }),
    mkObj(WAT_PIER_LANTERN, 36.3, 22.8, { width: 0.78, rotDeg: 0, zOrder: 18 }),
    mkObj(WAT_PIER_LANTERN, 38.9, 22.8, { width: 0.78, rotDeg: 0, zOrder: 18 }),
    mkObj(WAT_PIER_LANTERN, 34.4, 25.0, { width: 0.78, rotDeg: 0, zOrder: 18 }),
    mkObj(WAT_PIER_LANTERN, 43.0, 25.0, { width: 0.78, rotDeg: 0, zOrder: 18 }),
    mkObj(WAT_BOLLARD, 41.2, 23.2, { width: 0.82, rotDeg: 0, zOrder: 15 }),
    mkObj(WAT_BOLLARD, 35.0, 23.2, { width: 0.82, rotDeg: 0, zOrder: 15 }),
    mkObj(WAT_FISH_RACK, 39.6, 17.0, { width: 1.65, rotDeg: 8, zOrder: 15 }),
    mkObj(WAT_CRAB_TRAP, 34.8, 24.2, { width: 1.05, rotDeg: 24, zOrder: 15 }),
    mkObj(WAT_FISHING_NET, 40.6, 24.2, { width: 1.35, rotDeg: -15, zOrder: 15 }),
    mkObj(WAT_SWIM_LADDER, 37.6, 25.4, { width: 0.95, rotDeg: 180, zOrder: 14 }),
    mkObj(PR_RUM_FLOATS, 39.6, 23.8, { width: 1.55, rotDeg: -22, zOrder: 15 }),
    mkObj(SHIP_COILED_ROPE, 42.2, 23.9, { width: 0.9, rotDeg: 40, zOrder: 15 }),
    // Moored Sailboat & Dinghy bobbing gracefully beside the pier!
    mkObj(WAT_SAILBOAT, 42.5, 21.5, { width: 3.1, rotDeg: -14, zOrder: 17 }),
    mkObj(WAT_DINGHY, 34.5, 21.6, { width: 1.45, rotDeg: 16, zOrder: 16 }),
  );

  // --- ZONE D: EMERALD WATERFALL LAGOON, BAMBOO FOOTBRIDGE & ANCIENT SUN-TIDE RUINS ---
  f1Objs.push(
    // Waterfall boulder arch, mossy ledge & frothy turquoise splash plunge pool!
    mkObj(WAT_WF_LIP, 24.5, 5.7, { width: 3.0, rotDeg: 0, zOrder: 15 }),
    mkObj(DF_WF_LEDGE, 24.5, 6.7, { width: 3.2, rotDeg: 0, zOrder: 16 }),
    mkObj(CB_SPLASH_POOL, 24.5, 8.3, { width: 2.95, rotDeg: 0, castsShadow: false, opacity: 0.92, zOrder: 17 }),
    // Arched Lashed-Bamboo Footbridge over the crystal outlet creek!
    mkObj(CB_BAMBOO_BRIDGE, 24.8, 13.0, { width: 3.55, rotDeg: -6, zOrder: 17 }),
    // Notched Driftwood Cliff Steps climbing cleanly over the eastern volcanic cliff onto the Lighthouse trail!
    mkObj(CB_CLIFF_STEPS, 31.6, 8.7, { width: 2.0, rotDeg: 18, zOrder: 16 }),
    // Hidden Root-Lined Sinkhole tucked behind the NW waterfall boulders (EXACT (19.2, 6.2) aligned w/ B1!)
    mkObj(JG_SINKHOLE, 19.2, 6.2, { width: 2.25, rotDeg: 0, castsShadow: false, zOrder: 13 }),
    // Wave-carved Volcanic Sea-Arch on NW rocky headland (marks the B1 sea-cave mouth!)
    mkObj(CB_SEA_ARCH, 7.2, 9.4, { width: 3.6, rotDeg: -38, zOrder: 18 }),
    mkObj(PR_SKULL_TOTEM, 8.4, 11.2, { width: 1.3, rotDeg: 25, zOrder: 16 }),
    // Ancient Coral-Stone Tidal Sun-Dial Mosaic & Moss-Draped Kraken Obelisk Shrine!
    mkObj(CB_SUN_MOSAIC, 12.2, 8.4, { width: 3.8, rotDeg: 15, castsShadow: false, zOrder: 9 }),
    mkObj(CB_KRAKEN_OBELISK, 12.2, 5.2, { width: 1.85, rotDeg: 0, zOrder: 17 }),
    mkObj(JG_RUIN_ARCH, 9.8, 6.8, { width: 2.2, rotDeg: -22, zOrder: 16 }),
    mkObj(JG_RUIN_ARCH, 14.8, 7.2, { width: 2.1, rotDeg: 115, zOrder: 16 }),
    // Mossy coastal boulders framing the waterfall lagoon & headland
    mkObj(WAT_SHORE_ROCK, 21.0, 7.8, { width: 2.1, rotDeg: 22, zOrder: 15 }),
    mkObj(WAT_SHORE_ROCK, 28.0, 7.8, { width: 2.2, rotDeg: -45, zOrder: 15 }),
    mkObj(ROCK_MOSSY, 20.6, 11.4, { width: 1.65, rotDeg: 35, zOrder: 14 }),
    mkObj(ROCK_MOSSY, 28.6, 10.6, { width: 1.75, rotDeg: -60, zOrder: 14 }),
    mkObj(ROCK_JAGGED, 4.2, 24.4, { width: 2.1, rotDeg: 14, zOrder: 15 }),
    mkObj(ROCK_JAGGED, 3.8, 4.6, { width: 1.95, rotDeg: -40, zOrder: 15 }),
    mkObj(ROCK_JAGGED, 43.3, 4.2, { width: 1.55, rotDeg: 88, zOrder: 15 }),
    mkObj(ROCK_JAGGED, 42.9, 8.0, { width: 1.6, rotDeg: -25, zOrder: 15 }),
  );

  // --- ZONE E: CORALBREAK LIGHTHOUSE INTERIOR (1F) ---
  f1Objs.push(
    // Coastal Limestone Spiral Staircase centered EXACTLY at (38.5, 6.2) across B1 <-> 1F <-> 2F!
    mkObj(CB_SPIRAL_STAIR, lhCx, lhCy, { width: 2.35, rotDeg: 0, castsShadow: false, zOrder: 12 }),
    mkObj(PR_CHART_TABLE, lhCx + 1.45, lhCy - 1.2, { width: 1.55, rotDeg: 35, zOrder: 14 }),
    mkObj(SHIP_CAPTAIN_BUNK, lhCx - 1.5, lhCy - 1.1, { width: 1.2, rotDeg: -40, zOrder: 14 }),
    mkObj(TAV_BARREL, lhCx + 1.55, lhCy + 1.25, { width: 0.85, rotDeg: 0, zOrder: 14 }),
    mkObj(TAV_CRATE_SM, lhCx + 0.75, lhCy + 1.75, { width: 0.8, rotDeg: 18, zOrder: 14 }),
  );

  // --- ZONE F: SIGNATURE SWAYING COCONUT PALMS & LUSH TROPICAL FOLIAGE ---
  const palmPlacements: Array<[string, number, number, number, number]> = [
    // Sweeping leaning palms framing the crescent golden beach!
    [CB_PALM_A, 17.8, 15.4, 3.5, -24],
    [CB_PALM_B, 20.6, 14.4, 3.8, 18],
    [CB_PALM_A, 29.0, 14.8, 3.7, 138],
    [CB_PALM_B, 31.4, 16.6, 3.5, -52],
    [CB_PALM_A, 15.0, 11.8, 3.5, -68],
    [CB_PALM_B, 34.4, 10.6, 3.9, 44],
    [CB_PALM_A, 17.8, 8.8, 3.7, 25],
    [CB_PALM_B, 29.6, 5.4, 3.8, -110],
    [CB_PALM_A, 21.8, 4.2, 3.5, 62],
    [CB_PALM_B, 14.2, 5.4, 3.5, -32],
    // Satellite SE Coral Cay lone paradise palm!
    [CB_PALM_A, 42.8, 28.0, 3.3, -145],
    // Broadleaf banana palms & giant tropical crowns deepening the jungle heart
    [JG_GIANT_PALM, 18.8, 11.4, 3.4, 15],
    [BANANA_PALM, 27.6, 12.2, 3.1, -40],
    [BANANA_PALM, 33.2, 8.8, 3.0, 75],
    [JG_GIANT_PALM, 16.4, 5.8, 3.2, 112],
  ];
  for (const [aid, px, py, pw, prot] of palmPlacements) {
    f1Objs.push(mkObj(aid, px, py, { width: pw, rotDeg: prot, zOrder: 26 }));
  }

  // Lush coastal hibiscus bushes, dune sea-oats & tropical ferns softening sand-to-jungle transitions!
  const floraSpots: Array<[string, number, number, number]> = [
    [CB_HIBISCUS, 22.8, 13.8, 1.8],
    [CB_HIBISCUS, 27.4, 13.6, 1.75],
    [CB_HIBISCUS, 14.2, 10.6, 1.85],
    [CB_HIBISCUS, 34.0, 11.8, 1.75],
    [CB_HIBISCUS, 20.4, 9.6, 1.7],
    [CB_HIBISCUS, 36.2, 9.6, 1.65],
    [CB_DUNE_GRASS, 16.2, 18.8, 1.65],
    [CB_DUNE_GRASS, 19.6, 19.0, 1.55],
    [CB_DUNE_GRASS, 24.5, 19.8, 1.55],
    [CB_DUNE_GRASS, 30.2, 17.8, 1.65],
    [CB_DUNE_GRASS, 10.2, 14.4, 1.6],
    [CB_DUNE_GRASS, 41.2, 28.8, 1.5],
    [CB_DUNE_GRASS, 4.0, 25.8, 1.45],
    [JG_MONSTERA, 18.4, 7.6, 1.9],
    [JG_MONSTERA, 29.8, 8.8, 1.85],
    [JG_MONSTERA, 22.4, 6.4, 1.75],
    [JG_MONSTERA, 26.8, 6.4, 1.75],
    [TROP_FERN, 17.0, 10.6, 1.35],
    [TROP_FERN, 29.4, 12.2, 1.35],
    [TROP_FERN, 35.2, 8.0, 1.3],
    [TROP_FERN, 11.8, 11.4, 1.3],
  ];
  for (const [aid, fx, fy, fw] of floraSpots) {
    f1Objs.push(mkObj(aid, fx, fy, { width: fw, rotDeg: Math.round(rand() * 360), flipX: rand() > 0.5, zOrder: 19 }));
  }

  // Live non-destructive Smart Scatter Zone for lush tropical undergrowth along north jungle ridge
  const f1ScatterZones: ScatterZone[] = [
    {
      id: uid("scz"),
      name: "1F Tropical Jungle Undergrowth",
      polygon: [pt(15.2, 4.4), pt(21.4, 3.8), pt(22.0, 7.2), pt(15.6, 7.6)],
      assetIds: [CB_HIBISCUS, TROP_FERN, CB_DUNE_GRASS],
      seed: 9101,
      minSpacingCells: 1.55,
      minScale: 0.78,
      maxScale: 1.08,
      avoidWalls: true,
      avoidPaths: true,
      avoidWater: true,
      avoidObjects: true,
      layoutMode: "organic",
      placements: [
        { assetId: TROP_FERN, x: 16.4, y: 5.0, scale: 0.95, rotationRad: 0.4, flipX: false, zOrder: 14 },
        { assetId: CB_HIBISCUS, x: 18.2, y: 5.2, scale: 0.88, rotationRad: 1.9, flipX: true, zOrder: 14 },
        { assetId: TROP_FERN, x: 20.1, y: 4.9, scale: 0.92, rotationRad: 2.7, flipX: false, zOrder: 14 },
        { assetId: CB_DUNE_GRASS, x: 17.5, y: 6.8, scale: 0.85, rotationRad: 0.9, flipX: false, zOrder: 14 },
      ],
    },
  ];

  // 1F Dynamic 2D Raycast Lights (warm bonfire, pier floats, cantina chandelier, arcane runes & sweeping lighthouse beam!)
  const f1Lights: LightNode[] = [
    mkLight("Crescent Beach Driftwood Bonfire", 21.0, 17.6, 8.8, "#FF9B3D", { intensity: 1.4, flicker: true }),
    mkLight("The Salty Sextant Ship-Wheel Chandelier", 36.4, 15.2, 7.2, "#FFB85C", { intensity: 1.25, flicker: true }),
    mkLight("Pier Glass-Float Arch Glow (Turquoise)", 36.8, 18.8, 4.8, "#38E8D4", { intensity: 1.08 }),
    mkLight("Pier Glass-Float Arch Glow (Amber)", 38.4, 18.8, 4.8, "#FBBF24", { intensity: 1.08 }),
    mkLight("Pier Lantern Post West", 36.3, 22.8, 4.8, "#FDBA74", { intensity: 1.0, flicker: true }),
    mkLight("Pier Lantern Post East", 38.9, 22.8, 4.8, "#FDBA74", { intensity: 1.0, flicker: true }),
    mkLight("Wharf End Lantern West", 34.4, 25.0, 4.5, "#FDBA74", { intensity: 0.95 }),
    mkLight("Wharf End Lantern East", 43.0, 25.0, 4.5, "#FDBA74", { intensity: 0.95 }),
    mkLight("Gilded Siren Stern Gallery Lantern", sp(4.1, 0.0).x, sp(4.1, 0.0).y, 5.2, "#F59E0B", { intensity: 1.05, flicker: true }),
    mkLight("Castaway Shelter Candle", 15.3, 14.5, 4.2, "#FCD34D", { intensity: 0.95, flicker: true }),
    mkLight("Kraken Obelisk Tidal Runes", 12.2, 5.2, 5.6, "#22D3EE", { intensity: 1.1, castShadows: true }),
    mkLight("Waterfall Plunge Bioluminescent Mist", 24.5, 8.8, 5.0, "#34D3C8", { intensity: 0.78, castShadows: false }),
    mkLight("Lighthouse Keeper's Desk Lamp", lhCx + 1.3, lhCy - 1.0, 4.8, "#FDE68A", { intensity: 1.1 }),
    // Sweeping overhead Fresnel Beacon ground-projection beam emerging cleanly past the Lighthouse parapet!
    mkLight("Lighthouse Overhead Beacon Sweep", r3(lhCx - 2.95), r3(lhCy + 1.84), 28.0, "#FDE68A", {
      intensity: 1.15,
      coneAngleDeg: 38,
      directionRad: r3((148 * Math.PI) / 180),
      castShadows: false,
    }),
  ];

  // 1F DM-Only Secret Notes (#1–#9)
  const f1DmNotes: DmNotePin[] = [
    mkNote(
      1, "LORE", "Wreck of The Gilded Siren", shipCx, shipCy, "#F59E0B",
      "A merchant galleon driven onto Coralbreak Reef three winters ago. The hull breach allows easy boarding from the beach; the open mid-deck hatch drops 12 ft into flooded bilge salvage (DC 13 Athletics to dive for 140 gp in silver trade bars).",
      "Salt-bleached oak ribs jut from the turquoise surf like the skeleton of a leviathan, while a tattered sail snaps lazily in the trade wind.",
      ["shipwreck", "loot"],
    ),
    mkNote(
      2, "TREASURE", "Red-X Buried Smuggler's Chest", 16.0, 17.6, "#EAB308",
      "Partially unearthed chest marked in crimson chalk. Contains 280 gp, a Potion of Water Breathing, and a ciphered ledger linking [[The Salty Sextant Cantina]] to the [[Siren Pearl Shrine]] below.",
      "Two crossed driftwood planks mark a freshly dug hollow in the warm coral sand, revealing the iron-banded corner of a brine-stained chest.",
      ["treasure", "beach"],
    ),
    mkNote(
      3, "NPC", "Driftwood Bonfire & Castaway Feast", 21.0, 17.6, "#FB923C",
      "Captain Maris 'Tide-Walker' roasts reef snapper here at dusk. Friendly to travelers who share rumors; offers passage on her moored sloop or warns of the rising tide inside [[Coralbreak Sea-Cave]].",
      "Crackling driftwood sparks spiral into the salty air as the mouthwatering aroma of lime-basted reef snapper drifts across the golden crescent beach.",
      ["npc", "camp"],
    ),
    mkNote(
      4, "SECRET", "Hidden Waterfall Sinkhole (→ B1)", 19.2, 6.2, "#06B6D4",
      "Concealed behind mossy volcanic boulders west of the waterfall crest (DC 14 Perception). A knotted hemp descent rope drops straight into the [[B1 Bioluminescent Grotto]] at (19.2, 6.2).",
      "Cool, brine-scented air breathes upward from a root-draped cleft tucked behind the thunderous spray of the waterfall.",
      ["secret", "entrance", "b1"],
    ),
    mkNote(
      5, "LORE", "Ancient Sun-Tide Ruins & Kraken Obelisk", 12.2, 8.4, "#38BDF8",
      "When moonlight or a radiant spell strikes the coral-stone Sun-Dial Mosaic, the turquoise runes on the Kraken Obelisk flare—revealing low-tide safe passage through the [[NW Sea-Arch Entrance]].",
      "Turquoise tiles gleam faintly through blown beach sand around an ancient stone compass ring, watched over by a moss-draped monolith carved with coiling tentacles.",
      ["ruins", "puzzle"],
    ),
    mkNote(
      6, "AMBUSH", "NW Volcanic Sea-Arch Reef", 7.2, 9.4, "#EF4444",
      "At low tide, smugglers row skiffs directly beneath this wave-carved basalt arch into the [[B1 Sea-Cave Grotto]]. Two Reef Sahaugin scouts lurk among the kelp-draped boulders (DC 15 Perception).",
      "Foaming swells surge beneath a jagged arch of dark volcanic rock crowned with salt-crusted skulls tied in hemp twine.",
      ["ambush", "entrance"],
    ),
    mkNote(
      7, "NPC", "The Salty Sextant Cantina & Trapdoor", 36.4, 14.9, "#10B981",
      "Open-air beachside tavern run by quartermaster Barnaby 'Glass-Float' Vance. Behind the bamboo pantry screen sits a locked cellar trapdoor at (34.2, 13.6) dropping directly into the [[B1 Smuggler Contraband Vault]] (DC 15 Thieves' Tools).",
      "Glowing glass fishing floats sway overhead as laughter, clinking rum mugs, and the strum of a salt-warped lute spill out across the timber pier.",
      ["tavern", "secret", "b1"],
    ),
    mkNote(
      8, "HAZARD", "Coral Reef Shallows & Sandbar Crossing", 22.8, 25.0, "#0EA5E9",
      "Crystal turquoise water is 3–6 ft deep (difficult terrain for Small creatures; vibrant staghorn coral deals 1d4 piercing if knocked prone). Friendly green sea turtles and spotted manta rays glide peacefully along the sandbar.",
      "Sunlight dances in shimmering golden nets across white submerged coral sand, where emerald sea turtles drift lazily above bright magenta reef heads.",
      ["reef", "water"],
    ),
    mkNote(
      9, "NOTE", "Coralbreak Stone Lighthouse", lhCx, lhCy, "#A855F7",
      "Three-level coastal beacon tower. The limestone spiral stair at (38.5, 6.2) connects [[B1 Secret Beacon Tunnel]], 1F Keeper's Quarters, [[2F Lighthouse Gallery]], and the [[ROOF Rotating Fresnel Beacon]].",
      "Weathered limestone blocks rise proudly atop the eastern headland, smelling of whale oil, sea salt, and warm sunlit mortar.",
      ["lighthouse", "stairs"],
    ),
  ];

  // ==========================================================================
  // B1 (-14 FT) — CORALBREAK SEA-CAVE GROTTO & SMUGGLER'S TIDE-VAULT
  // ==========================================================================
  const b1Cave: CaveDungeonSystem = {
    id: "cb-cave-b1-grotto",
    themeId: "mossy_grotto",
    floorAssetId: TER_CAVE_GROTTO,
    wallAssetId: WAL_CAVE_MOSSY,
    wallThicknessCells: 0.78,
    outerRimCells: 0.65,
    outerRimColorHex: "#082436",
    roughness: 0.64,
    blocksLight: true,
    undergroundFill: true,
    undergroundColorHex: "#050E17",
    operations: [
      // 1. NW Sea-Arch Tunnel Mouth -> Main Bioluminescent Lagoon Cavern
      {
        id: "cb-op-sea-entry",
        kind: "brush",
        points: [pt(7.8, 9.6), pt(10.8, 10.6), pt(14.5, 11.4)],
        radiusCells: 2.3,
        organicRoughness: 0.65,
        seed: 701,
      },
      // 2. Grand Bioluminescent Sea-Cave Grotto & Siren Pearl Chamber
      {
        id: "cb-op-grotto-hall",
        kind: "brush",
        points: [pt(14.5, 11.4), pt(17.5, 10.4), pt(21.2, 11.2), pt(20.0, 14.2), pt(15.6, 14.0)],
        radiusCells: 3.1,
        organicRoughness: 0.62,
        seed: 702,
      },
      // 3. North Waterfall Sinkhole Chamber (aligns with 1F sinkhole at (19.2, 6.2)!)
      {
        id: "cb-op-sinkhole-shaft",
        kind: "brush",
        points: [pt(19.2, 6.2), pt(19.0, 8.8), pt(18.4, 10.6)],
        radiusCells: 2.1,
        organicRoughness: 0.58,
        seed: 703,
      },
      // 4. Tide-Sluice Chokepoint Tunnel (holds the Iron Sea-Sluice Flood Grate!)
      {
        id: "cb-op-sluice-tunnel",
        kind: "brush",
        points: [pt(21.8, 12.2), pt(25.2, 12.6), pt(28.6, 13.0)],
        radiusCells: 1.9,
        organicRoughness: 0.52,
        seed: 704,
      },
      // 5. Smuggler Contraband Vault (aligns with 1F Cantina trapdoor at (34.2, 13.6)!)
      {
        id: "cb-op-smuggler-vault",
        kind: "brush",
        points: [pt(29.8, 12.6), pt(34.2, 13.2), pt(35.0, 15.2), pt(30.4, 15.4)],
        radiusCells: 2.7,
        organicRoughness: 0.45,
        seed: 705,
      },
      // 6. Secret Beacon Tunnel -> Lighthouse Sub-Basement (aligns with 1F/2F spiral stair at (38.5, 6.2)!)
      {
        id: "cb-op-beacon-tunnel",
        kind: "brush",
        points: [pt(34.8, 11.8), pt(36.6, 9.2), pt(38.5, 6.2)],
        radiusCells: 1.75,
        organicRoughness: 0.48,
        seed: 706,
      },
      {
        id: "cb-op-lh-cellar",
        kind: "brush",
        points: [pt(38.5, 6.2)],
        radiusCells: 2.85,
        organicRoughness: 0.25,
        seed: 707,
      },
    ],
    entrances: [
      {
        id: "cb-ent-sea-arch",
        x: 7.4,
        y: 9.5,
        normalRad: Math.PI,
        widthCells: 3.4,
        fadeLengthCells: 2.2,
        thresholdStyle: "rock_mouth",
        markerLabel: "Sea-Arch Tide Entrance",
        showMarker: true,
        markerDmOnly: true,
      },
    ],
  };

  // Subterranean bioluminescent turquoise tidewater filling the sea-cave inlet & grotto lagoon!
  const b1Water: WaterRegion[] = [
    {
      id: uid("wat"),
      kind: "water",
      presetId: "tropical_lagoon",
      shape: "polygon",
      curved: true,
      textureAssetId: TER_TROP_LAGOON,
      points: [
        pt(5.8, 8.2),
        pt(11.6, 9.2),
        pt(17.2, 9.6),
        pt(22.4, 10.6),
        pt(22.2, 14.4),
        pt(14.8, 14.6),
        pt(9.8, 12.4),
        pt(5.8, 11.0),
      ],
      cutouts: [regularPoly(16.6, 12.0, 2.0, 1.85, 8)],
      deepColorHex: "#063C54",
      shallowColorHex: "#18C9C4",
      rimColorHex: "#99F6E4",
      opacity: 0.90,
      rippleIntensity: 0.65,
      causticsIntensity: 0.85,
      depthFeather: 0.72,
      shoreBankIntensity: 0.48,
      organicRoughness: 0.20,
      seed: 801,
    },
  ];

  // Iron portcullis gate separating the Grotto from the Smuggler Contraband Vault
  const b1VaultWallId = "cb-wal-b1-vault-gate";
  const b1Walls: WallSegment[] = [
    mkWall(WAL_IRON_BARS, [pt(27.6, 11.0), pt(27.6, 15.0)], {
      id: b1VaultWallId,
      thicknessCells: 0.30,
      blocksLight: false,
    }),
  ];
  const b1Portals: PortalNode[] = [
    mkPortal(PRT_CELL_GATE, "gate", b1VaultWallId, 27.6, 13.0, 90, 1.35, {
      closed: true,
      locked: true,
      blocksLightWhenClosed: false,
    }),
  ];

  const b1Objs: ObjectStamp[] = [
    // Giant Siren Pearl Coral Shrine centered on the natural cavern dais!
    mkObj(CB_SIREN_PEARL, 16.6, 12.0, { width: 2.35, rotDeg: 0, zOrder: 16 }),
    // Bioluminescent Sea-Cave Coral Crystal Clusters illuminating the grotto!
    mkObj(CB_BIOLUM_CRYSTAL, 12.8, 9.8, { width: 1.85, rotDeg: 24, zOrder: 15 }),
    mkObj(CB_BIOLUM_CRYSTAL, 20.6, 9.6, { width: 1.95, rotDeg: -42, zOrder: 15 }),
    mkObj(CB_BIOLUM_CRYSTAL, 14.0, 14.8, { width: 1.75, rotDeg: 118, zOrder: 15 }),
    mkObj(CB_BIOLUM_CRYSTAL, 19.6, 14.8, { width: 1.8, rotDeg: -135, zOrder: 15 }),
    mkObj(CB_BIOLUM_CRYSTAL, 17.6, 6.4, { width: 1.55, rotDeg: 45, zOrder: 15 }),
    mkObj(SUB_GLOW_SHROOM, 22.8, 10.6, { width: 1.25, rotDeg: 18, zOrder: 14 }),
    mkObj(SUB_GLOW_SHROOM, 35.8, 10.2, { width: 1.2, rotDeg: -30, zOrder: 14 }),
    // Moored underground smuggler skiff & cavern plank bridge + wet stepping stones
    mkObj(SUB_SMUGGLER_BOAT, 11.4, 11.4, { width: 2.4, rotDeg: 14, zOrder: 15 }),
    mkObj(SUB_CAVE_BRIDGE, 19.8, 12.2, { width: 2.3, rotDeg: 4, zOrder: 14 }),
    mkObj(SUB_STEP_STONES, 14.0, 12.0, { width: 1.65, rotDeg: 10, castsShadow: false, zOrder: 11 }),
    // Barnacle-Crusted Iron Sea-Sluice Flood Grate Trap in the chokepoint tunnel!
    mkObj(CB_TIDE_GRATE, 24.8, 12.8, { width: 2.25, rotDeg: 0, castsShadow: false, zOrder: 11 }),
    // Smuggler Contraband Hoards (rum, silk, spice crates & spilling gold doubloons!)
    mkObj(CB_SMUGGLER_HOARD, 30.8, 14.6, { width: 2.85, rotDeg: 12, zOrder: 15 }),
    mkObj(CB_SMUGGLER_HOARD, 33.8, 15.6, { width: 2.5, rotDeg: -85, zOrder: 15 }),
    mkObj(SUB_STILL, 30.2, 11.8, { width: 1.65, rotDeg: 15, zOrder: 15 }),
    mkObj(SUB_WINE_CASK, 32.4, 11.6, { width: 1.55, rotDeg: 0, zOrder: 15 }),
    mkObj(SUB_SKELETON, 26.4, 14.0, { width: 1.15, rotDeg: 48, castsShadow: false, zOrder: 12 }),
    mkObj(SUB_STALAGMITE, 10.4, 8.8, { width: 1.5, rotDeg: 0, zOrder: 16 }),
    mkObj(SUB_STALAGMITE, 22.8, 14.4, { width: 1.6, rotDeg: 75, zOrder: 16 }),
    mkObj(CB_CORAL_REEF, 13.6, 12.6, { width: 1.85, rotDeg: 40, opacity: 0.78, castsShadow: false, zOrder: 10 }),
    mkObj(WAT_SUB_CRYSTAL, 18.8, 13.6, { width: 1.55, rotDeg: -22, opacity: 0.85, castsShadow: false, zOrder: 11 }),
    mkObj(SUB_STALAGMITE, 28.6, 11.2, { width: 1.35, rotDeg: 130, zOrder: 16 }),
    // ALIGNED VERTICAL ASCENTS (<= 0.00 sq error vs 1F!)
    mkObj(SUB_ROPE_SINKHOLE, 19.2, 6.2, { width: 1.65, rotDeg: 0, castsShadow: false, zOrder: 12 }),
    mkObj(SUB_LADDER_SHAFT, 34.2, 13.6, { width: 1.15, rotDeg: 0, castsShadow: false, zOrder: 13 }),
    mkObj(CB_SPIRAL_STAIR, lhCx, lhCy, { width: 2.35, rotDeg: 0, castsShadow: false, zOrder: 13 }),
    mkObj(TAV_BARREL, lhCx - 1.5, lhCy + 1.1, { width: 0.9, rotDeg: 22, zOrder: 14 }),
    mkObj(TAV_CRATE_MD, lhCx + 1.5, lhCy - 0.8, { width: 1.05, rotDeg: -14, zOrder: 14 }),
  ];

  const b1Lights: LightNode[] = [
    mkLight("Giant Siren Pearl Iridescent Aura", 16.6, 12.0, 8.5, "#67E8F9", { intensity: 1.45 }),
    mkLight("Bioluminescent Crystals West", 12.8, 9.8, 5.6, "#22D3EE", { intensity: 1.15 }),
    mkLight("Bioluminescent Crystals East", 20.6, 9.6, 5.6, "#2DD4BF", { intensity: 1.15 }),
    mkLight("Waterfall Sinkhole Daylight Shaft", 19.2, 6.2, 5.2, "#BAE6FD", { intensity: 1.0 }),
    mkLight("Sea-Arch Tide Reflections", 7.8, 9.8, 5.8, "#38BDF8", { intensity: 0.95 }),
    mkLight("Smuggler Vault Rum-Still Lantern", 32.2, 13.6, 7.2, "#F59E0B", { intensity: 1.3, flicker: true }),
    mkLight("Vault Iron-Gate Watch Lantern", 27.0, 12.8, 5.0, "#FBBF24", { intensity: 1.1, flicker: true }),
    mkLight("Lighthouse Cellar Oil Brazier", lhCx, lhCy, 5.5, "#FDBA74", { intensity: 1.15, flicker: true }),
  ];

  const b1DmNotes: DmNotePin[] = [
    mkNote(
      10, "TREASURE", "Altar of the Giant Siren Pearl", 16.6, 12.0, "#22D3EE",
      "A fist-sized opalescent Siren Pearl (worth 2,500 gp; acts as a Pearl of Power + Water Breathing charm) rests upon a coral pedestal. Removing it without placing an offering wakes the tide currents and triggers [[B1 Sea-Sluice Flood Grate]].",
      "Bioluminescent cyan crystals bathe a natural stone dais in ethereal light, illuminating a colossal iridescent pearl cradled in sculpted mother-of-pearl.",
      ["treasure", "shrine", "b1"],
    ),
    mkNote(
      11, "TRAP", "Barnacle-Crusted Sea-Sluice Flood Grate", 24.8, 12.8, "#EF4444",
      "Pressure-linked iron tide grate (DC 15 Investigation to spot trip-chain). Triggering it opens the lower reef valve: surging seafoam floods the chokepoint (DC 14 STR save or swept 15 ft west + 2d6 bludgeoning).",
      "Dark turquoise seawater churns ominously beneath a heavy wrought-iron floor grate encrusted with razor-sharp barnacles.",
      ["trap", "hazard", "b1"],
    ),
    mkNote(
      12, "TREASURE", "Smuggler Contraband Vault & Cantina Ladder", 32.4, 14.0, "#EAB308",
      "Locked behind iron prison bars (DC 15 Thieves' Tools; Barnaby holds the key in [[The Salty Sextant Cantina]]). Holds 650 gp in stamped trade bars, spiced rum casks, silk bolts, and the ladder shaft at (34.2, 13.6) straight up into the Cantina pantry.",
      "Stacked rum hogsheads, waxed spice crates, and bolts of crimson silk gleam beneath the warm flicker of a brass smuggler's lantern.",
      ["smuggler", "loot", "b1"],
    ),
    mkNote(
      13, "SECRET", "Secret Lighthouse Foundation Tunnel", lhCx, lhCy, "#A855F7",
      "The Lighthouse Keeper secretly turns off the Fresnel beacon on moonless nights to guide smuggling skiffs in. The spiral stair at (38.5, 6.2) ascends cleanly through 1F, 2F, and ROOF.",
      "Chiseled limestone steps spiral upward into the hollow core of the lighthouse, carrying the faint scent of lamp oil down from above.",
      ["secret", "lighthouse", "b1"],
    ),
  ];

  // ==========================================================================
  // 2F (+14 FT) — QUARTERDECK, CLIFF TREEHOUSE, CANTINA LOFT & LIGHTHOUSE GALLERY
  // ==========================================================================
  // 1. Galleon Elevated Quarterdeck (stern half of The Gilded Siren!)
  const qDeck2F: Point2D[] = [
    sp(0.6, -1.95),
    sp(3.9, -1.42),
    sp(4.15, 0.0),
    sp(3.9, 1.42),
    sp(0.6, 1.95),
  ];

  // 2. Cantina Upper Terrace & Captain's Balcony (x: 32.4..40.6, y: 12.6..18.2)
  const cantina2FPoly = rectPoly(32.4, 12.6, 40.6, 18.2);

  // 3. Lighthouse 2F Gallery Deck (cx=38.5, cy=6.2, r=3.15)
  const lh2FPoly = regularPoly(lhCx, lhCy, 3.15, 3.15, 8, Math.PI / 8);

  const f2Terrain: TerrainStroke[] = [
    mkTerrain(TER_SHIP_TEAK, qDeck2F, { softness: 0.04, rotationDeg: -22, textureScale: 0.9 }),
    mkTerrain(TER_PIER_PLANKS, cantina2FPoly, { softness: 0.04, textureScale: 0.92 }),
    mkTerrain(TER_SANDSTONE_PAVING, lh2FPoly, { softness: 0.04, textureScale: 0.9 }),
  ];

  const f2Walls: WallSegment[] = [
    // Galleon Quarterdeck carved oak railing
    mkWall(WAL_SHIP_RAIL, [sp(0.6, -1.95), sp(3.9, -1.42), sp(4.15, 0.0), sp(3.9, 1.42), sp(0.6, 1.95)], {
      thicknessCells: 0.28,
      blocksLight: false,
    }),
    // Cantina 2F breezy balcony railing & captain's suite back wall
    mkWall(WAL_BAMBOO, [pt(32.5, 16.0), pt(32.5, 12.7), pt(40.5, 12.7), pt(40.5, 16.0)], {
      thicknessCells: 0.28,
      blocksLight: true,
    }),
    mkWall(WAL_PIER_ROPE, [pt(32.5, 16.0), pt(32.5, 18.1), pt(40.5, 18.1), pt(40.5, 16.0)], {
      thicknessCells: 0.22,
      blocksLight: false,
    }),
    // Lighthouse 2F circular stone parapet gallery wall
    mkWall(WAL_ASHLAR, regularPoly(lhCx, lhCy, 3.1, 3.1, 8, Math.PI / 8), {
      closed: true,
      segmentCurves: Array(8).fill(-0.22),
      thicknessCells: 0.34,
      blocksLight: false,
    }),
  ];

  const f2Objs: ObjectStamp[] = [
    // Galleon Quarterdeck helm & ruined captain's desk
    mkObj(SHIP_WHEEL, sp(3.0, 0.0).x, sp(3.0, 0.0).y, { width: 1.25, rotDeg: -22, zOrder: 16 }),
    mkObj(SHIP_BINNACLE, sp(2.0, 0.0).x, sp(2.0, 0.0).y, { width: 0.85, rotDeg: -22, zOrder: 15 }),
    mkObj(SHIP_CAPTAIN_TABLE, sp(1.6, -1.0).x, sp(1.6, -1.0).y, { width: 1.65, rotDeg: -22, zOrder: 15 }),
    mkObj(SHIP_CAPTAIN_CHAIR, sp(1.5, 0.95).x, sp(1.5, 0.95).y, { width: 0.95, rotDeg: 145, zOrder: 15 }),
    mkObj(SHIP_BELL, sp(0.9, 0.0).x, sp(0.9, 0.0).y, { width: 0.78, rotDeg: -22, zOrder: 16 }),
    // Jungle Canopy Treehouse Lookout & Swaying Vine Rope Bridge arcing dramatically across the roaring waterfall canyon!
    mkObj(DF_CANOPY_DECK, 18.4, 11.0, { width: 4.4, rotDeg: 12, zOrder: 14 }),
    mkObj(JG_VINE_BRIDGE, 23.0, 8.4, { width: 4.2, rotDeg: -32, zOrder: 16 }),
    mkObj(PR_LOOKOUT_DECK, 27.6, 5.8, { width: 2.8, rotDeg: 8, zOrder: 15 }),
    mkObj(CB_CASTAWAY_TABLE, 18.4, 10.8, { width: 1.65, rotDeg: 22, zOrder: 16 }),
    mkObj(SHIP_SPYGLASS, 27.7, 6.7, { width: 0.75, rotDeg: 185, zOrder: 17 }),
    // Cantina Upper Balcony Lounge (rich coastal captain's lounge!) + ALIGNED STAIR (39.6, 14.0)!
    mkObj(WOOD_STAIR, 39.6, 14.0, { width: 1.15, rotDeg: 0, zOrder: 13 }),
    mkObj(SO_PERSIAN_RUG, 36.4, 15.2, { width: 3.4, rotDeg: 0, recolor: mkTint("#0E7490", 0.88), castsShadow: false, zOrder: 10 }),
    mkObj(SO_TEA_TABLE, 36.4, 15.2, { width: 1.65, rotDeg: 15, zOrder: 15 }),
    mkObj(SO_DIVAN, 34.0, 15.3, { width: 1.95, rotDeg: 90, recolor: mkTint("#E11D48", 0.88), zOrder: 15 }),
    mkObj(CB_HAMMOCK, 34.8, 17.0, { width: 2.3, rotDeg: -6, recolor: mkTint("#F59E0B", 0.92), zOrder: 15 }),
    mkObj(SHIP_CAPTAIN_BUNK, 34.0, 13.7, { width: 1.45, rotDeg: 90, zOrder: 15 }),
    mkObj(SHIP_LIQUOR_CAB, 37.2, 13.4, { width: 1.35, rotDeg: 0, zOrder: 15 }),
    mkObj(CB_FEAST_TABLE, 37.9, 17.0, { width: 2.1, rotDeg: 0, zOrder: 15 }),
    mkObj(POTTED_FERN, 39.8, 17.4, { width: 0.85, rotDeg: 18, zOrder: 15 }),
    mkObj(POTTED_FERN, 33.1, 17.4, { width: 0.85, rotDeg: -35, zOrder: 15 }),
    // Lighthouse 2F Gallery Deck + ALIGNED SPIRAL STAIR (38.5, 6.2)!
    mkObj(CB_SPIRAL_STAIR, lhCx, lhCy, { width: 2.35, rotDeg: 0, castsShadow: false, zOrder: 13 }),
    mkObj(IRON_BRAZIER, lhCx - 2.1, lhCy + 1.4, { width: 1.15, rotDeg: 0, zOrder: 16 }),
    mkObj(IRON_BRAZIER, lhCx + 2.1, lhCy + 1.4, { width: 1.15, rotDeg: 0, zOrder: 16 }),
    mkObj(SHIP_SPYGLASS, lhCx - 2.2, lhCy - 1.2, { width: 0.8, rotDeg: -135, zOrder: 16 }),
  ];

  const f2Lights: LightNode[] = [
    mkLight("Lighthouse Gallery Brazier West", lhCx - 2.1, lhCy + 1.4, 6.5, "#FF9B3D", { intensity: 1.25, flicker: true }),
    mkLight("Lighthouse Gallery Brazier East", lhCx + 2.1, lhCy + 1.4, 6.5, "#FF9B3D", { intensity: 1.25, flicker: true }),
    mkLight("Cantina Balcony Warm Lantern", 36.5, 16.6, 6.5, "#FBBF24", { intensity: 1.15, flicker: true }),
    mkLight("Canopy Treehouse Lookout Lamp", 18.2, 11.2, 5.2, "#FCD34D", { intensity: 1.0, flicker: true }),
  ];

  const f2DmNotes: DmNotePin[] = [
    mkNote(
      14, "AMBUSH", "Canopy Treehouse & Vine Bridge", 18.2, 11.4, "#10B981",
      "Perched 14 ft above the emerald palms with commanding sightlines across the crescent beach and waterfall. Cutting the swaying vine rope bridge drops pursuers cleanly into the deep waterfall plunge pool below (zero fall damage into water!).",
      "A woven platform of living boughs sways gently among the coconut fronds, linked by a creaking rope bridge to a bamboo overlook above the roaring falls.",
      ["elevation", "treehouse", "2f"],
    ),
    mkNote(
      15, "LORE", "Quarterdeck of The Gilded Siren", sp(2.4, 0.0).x, sp(2.4, 0.0).y, "#F59E0B",
      "High ground (+14 ft) with half-cover railings overlooking the entire western beach. The mahogany chart table still holds the captain's log naming the exact reef gap.",
      "Above the splintered lower deck, the canted oak quarterdeck still boasts an intact brass-rimmed helm wheel aimed perpetually toward open sea.",
      ["shipwreck", "high-ground", "2f"],
    ),
    mkNote(
      16, "NOTE", "Lighthouse Signal Gallery", lhCx, lhCy, "#A855F7",
      "360° stone parapet overlooking the entire island, reef shoals, and incoming vessels. Two signal braziers can be lit with green copper salt to signal allied smuggler captains offshore.",
      "Salt breeze whips across the stone gallery deck as twin iron braziers crackle beside a brass spyglass aimed down at the shipwrecked reef.",
      ["lighthouse", "overlook", "2f"],
    ),
  ];

  // ==========================================================================
  // ROOF (+28 FT) — ROOFS LAYER STRICTLY FIRST, OBJECTS LAYER SECOND!
  // ==========================================================================
  const fRoofRoofs: RoofStructure[] = [
    // 1. The Salty Sextant Cantina Golden Reed Thatch Hip Roof!
    {
      id: uid("rof"),
      style: "hip",
      assetId: TER_ROOF_THATCH,
      points: [pt(32.1, 15.5), pt(40.9, 15.5)],
      widthCells: 6.4,
      hipInsetRatio: 0.72,
      sunAngleDeg: 315,
      slopeShade: 0.50,
      ridgeCapStyle: "timber",
      ridgeCapWidthCells: 0.28,
      eaveTrim: true,
      dropShadow: 0.55,
      shadowDistanceCells: 0.72,
      textureScale: 0.95,
      weathering: 0.26,
      opacity: 1.0,
    },
    // 2. Coralbreak Lighthouse Verdigris Copper Octagonal Turret Collar!
    {
      id: uid("rof"),
      style: "cone",
      assetId: TER_ROOF_COPPER,
      points: [pt(lhCx, lhCy), pt(lhCx + 3.45, lhCy)],
      widthCells: 6.9,
      coneFacets: 8,
      sunAngleDeg: 315,
      slopeShade: 0.56,
      ridgeCapStyle: "copper",
      ridgeCapWidthCells: 0.22,
      eaveTrim: true,
      dropShadow: 0.58,
      shadowDistanceCells: 0.85,
      textureScale: 0.95,
      weathering: 0.20,
      opacity: 1.0,
    },
    // 3. Cliff Lookout Overhang Weathered Cedar Shed Roof (aligned over 2F lookout at (27.6, 5.8)!)
    {
      id: uid("rof"),
      style: "shed",
      assetId: TER_ROOF_CEDAR,
      points: [pt(26.1, 5.8), pt(29.1, 5.8)],
      widthCells: 2.9,
      sunAngleDeg: 315,
      slopeShade: 0.48,
      ridgeCapStyle: "timber",
      ridgeCapWidthCells: 0.22,
      eaveTrim: true,
      dropShadow: 0.45,
      shadowDistanceCells: 0.6,
      textureScale: 0.95,
      weathering: 0.30,
      opacity: 1.0,
    },
  ];

  // Rooftop Objects (Rendered ON TOP of Roofs per Manual Rule #1!)
  const fRoofObjs: ObjectStamp[] = [
    // Bespoke Octagonal Copper & Glass Fresnel Lighthouse Beacon crowning the turret!
    mkObj(CB_FRESNEL_BEACON, lhCx, lhCy, { width: 3.4, rotDeg: 0, zOrder: 24 }),
    // Shipwreck towering crow's nest & tattered patched pirate sails overhead!
    mkObj(SHIP_PIRATE_SAIL, sp(-1.4, -0.3).x, sp(-1.4, -0.3).y, { width: 3.1, rotDeg: -22, opacity: 0.94, zOrder: 22 }),
    mkObj(SHIP_CROWS_BASKET, sp(-1.8, -0.1).x, sp(-1.8, -0.1).y, { width: 1.65, rotDeg: -22, zOrder: 25 }),
    mkObj(SHIP_TATTERED_SAIL, sp(1.2, 0.4).x, sp(1.2, 0.4).y, { width: 1.9, rotDeg: 18, opacity: 0.88, zOrder: 21 }),
    // Soaring Upper Palm Frond Canopies framing the ROOF view
    mkObj(CB_PALM_B, 17.6, 15.8, { width: 4.1, rotDeg: -14, zOrder: 26 }),
    mkObj(CB_PALM_A, 29.0, 14.8, { width: 4.0, rotDeg: 130, zOrder: 26 }),
    mkObj(CB_PALM_B, 20.6, 14.2, { width: 4.2, rotDeg: 28, zOrder: 26 }),
    mkObj(CB_PALM_A, 34.4, 10.4, { width: 4.0, rotDeg: 45, zOrder: 26 }),
    mkObj(JG_GIANT_PALM, 18.2, 11.4, { width: 3.8, rotDeg: 65, zOrder: 26 }),
  ];

  const fRoofLights: LightNode[] = [
    // Blazing 42-degree directional sweeping Lighthouse Fresnel Beacon beam across the reef & cove!!
    mkLight("Coralbreak Fresnel Rotating Beacon Beam", lhCx, lhCy, 28.0, "#FDE68A", {
      intensity: 1.65,
      coneAngleDeg: 42,
      directionRad: r3((152 * Math.PI) / 180),
      castShadows: false,
    }),
    mkLight("Lighthouse Fresnel Lantern Core Glow", lhCx, lhCy, 6.2, "#FEF08A", {
      intensity: 1.4,
      castShadows: false,
    }),
  ];

  const fRoofDmNotes: DmNotePin[] = [
    mkNote(
      17, "LORE", "Rotating Fresnel Beacon Lantern", lhCx, lhCy, "#FACC15",
      "A masterwork clockwork Fresnel lens sweeps a blazing golden beam 140 ft across Coralbreak Reef. Dousing or pivoting the beam away from the reef lets a ship run dark—or lures pursuit vessels onto the shoals (DC 14 Sleight of Hand / Investigation).",
      "Through eight panes of salt-streaked glass, a faceted golden crystal lens turns with a steady brass tick, carving a radiant sunbeam across the turquoise reef.",
      ["lighthouse", "beacon", "roof"],
    ),
    mkNote(
      18, "AMBUSH", "Shattered Crow's Nest Sniper Perch", sp(-1.8, -0.1).x, sp(-1.8, -0.1).y, "#FB7185",
      "Perched 28 ft above the surf with three-quarters cover behind splintered basket staves. Ideal lookout nest for a pirate sharpshooter or harpy scout.",
      "High above the canted shipwreck, tattered canvas snaps around a swaying timber crow's nest overlooking the entire southern cove.",
      ["shipwreck", "sniper", "roof"],
    ),
  ];

  // ==========================================================================
  // ASSEMBLE 4-LEVEL MULTI-FLOOR DOCUMENT (STRICT LAYER ORDER!)
  // ==========================================================================
  const levels: MapLevel[] = [
    { id: "lv-b1", shortCode: "B1", name: "B1 · Sunken Sea-Cave & Smuggler's Tide-Vault", kind: "underground", elevationFt: -14, visible: false },
    { id: "lv-1f", shortCode: "1F", name: "1F · Coralbreak Beach, Shipwreck, Pier & Waterfall", kind: "ground", elevationFt: 0, visible: true },
    { id: "lv-2f", shortCode: "2F", name: "2F · Quarterdeck, Canopy Treehouse & Lighthouse Gallery", kind: "upper", elevationFt: 14, visible: false },
    { id: "lv-roof", shortCode: "ROOF", name: "ROOF · Thatch Roofs, Palm Canopies & Fresnel Beacon", kind: "roof", elevationFt: 28, visible: false },
  ];

  const layers: MapLayer[] = [
    // --- B1 LAYERS (start hidden) ---
    {
      id: "ly-lv-b1-caves",
      name: "B1 Sea-Cave Grotto & Tunnels",
      kind: "caves",
      levelId: "lv-b1",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      caveSystem: b1Cave,
    },
    {
      id: "ly-lv-b1-water",
      name: "B1 Subterranean Bioluminescent Tidewater",
      kind: "water",
      levelId: "lv-b1",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      waterMeshEnabled: true,
      waterBlendRadiusCells: 1.2,
      waterRegions: b1Water,
    },
    {
      id: "ly-lv-b1-walls",
      name: "B1 Smuggler Vault Iron Bars",
      kind: "walls",
      levelId: "lv-b1",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      walls: b1Walls,
      portals: b1Portals,
    },
    {
      id: "ly-lv-b1-objects",
      name: "B1 Siren Pearl Shrine, Crystals & Contraband",
      kind: "objects",
      levelId: "lv-b1",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      objects: b1Objs,
    },
    {
      id: "ly-lv-b1-lights",
      name: "B1 Bioluminescent & Smuggler Glow",
      kind: "lights",
      levelId: "lv-b1",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      lights: b1Lights,
    },
    {
      id: "ly-lv-b1-dm",
      name: "B1 DM Secret Notes",
      kind: "dm_notes",
      levelId: "lv-b1",
      visible: false,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      dmNotes: b1DmNotes,
    },

    // --- 1F LAYERS (default visible = true!) ---
    {
      id: "ly-lv-1f-ground",
      name: "1F Coral Beach, Wet Shore, Jungle & Basalt",
      kind: "terrain",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      terrainStrokes: f1GroundTerrain,
    },
    {
      id: "ly-lv-1f-underwater",
      name: "1F Submerged Reef Sandbars & Sunken Relics",
      kind: "objects",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      objects: f1UnderwaterObjs,
    },
    {
      id: "ly-lv-1f-ocean",
      name: "1F 3-Depth Tropical Ocean & Coral Lagoon",
      kind: "water",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      waterMeshEnabled: true,
      waterBlendRadiusCells: 2.3,
      waterRegions: f1OceanWater,
    },
    {
      id: "ly-lv-1f-shallow-reef",
      name: "1F Crystal Coral Heads, Sea Turtles & Surf",
      kind: "objects",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 0.92,
      blendMode: "normal",
      objects: f1ShallowReefObjs,
    },
    {
      id: "ly-lv-1f-freshwater",
      name: "1F Hilltop Spring & Waterfall Plunge Lagoon",
      kind: "water",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      waterMeshEnabled: true,
      waterBlendRadiusCells: 1.0,
      waterRegions: f1FreshWater,
    },
    {
      id: "ly-lv-1f-decks",
      name: "1F Timber Pier, Galleon Deck & Cantina Floors",
      kind: "terrain",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      terrainStrokes: f1ElevatedDecks,
    },
    {
      id: "ly-lv-1f-paths",
      name: "1F Waterfall, Cliffs, Foam & Stepping Trails",
      kind: "paths",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      paths: f1Paths,
    },
    {
      id: "ly-lv-1f-walls",
      name: "1F Lighthouse, Cantina & Shipwreck Hull Walls",
      kind: "walls",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      walls: f1Walls,
      portals: f1Portals,
    },
    {
      id: "ly-lv-1f-scatter",
      name: "1F Live Jungle Undergrowth Scatter",
      kind: "scatter_zone",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      scatterZones: f1ScatterZones,
    },
    {
      id: "ly-lv-1f-objects",
      name: "1F Beach Vignettes, Palms, Cantina & Ruins",
      kind: "objects",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      objects: f1Objs,
    },
    {
      id: "ly-lv-1f-lights",
      name: "1F Bonfire, Pier Floats & Arcane Runes",
      kind: "lights",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      lights: f1Lights,
    },
    {
      id: "ly-lv-1f-dm",
      name: "1F DM Secret Notes",
      kind: "dm_notes",
      levelId: "lv-1f",
      visible: true,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      dmNotes: f1DmNotes,
    },

    // --- 2F LAYERS (start hidden) ---
    {
      id: "ly-lv-2f-terrain",
      name: "2F Quarterdeck, Cantina Terrace & Gallery",
      kind: "terrain",
      levelId: "lv-2f",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      terrainStrokes: f2Terrain,
    },
    {
      id: "ly-lv-2f-walls",
      name: "2F Deck Railings & Lighthouse Parapet",
      kind: "walls",
      levelId: "lv-2f",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      walls: f2Walls,
      portals: [],
    },
    {
      id: "ly-lv-2f-objects",
      name: "2F Treehouse, Rope Bridge, Helm & Lounge",
      kind: "objects",
      levelId: "lv-2f",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      objects: f2Objs,
    },
    {
      id: "ly-lv-2f-lights",
      name: "2F Signal Braziers & Balcony Lanterns",
      kind: "lights",
      levelId: "lv-2f",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      lights: f2Lights,
    },
    {
      id: "ly-lv-2f-dm",
      name: "2F DM Secret Notes",
      kind: "dm_notes",
      levelId: "lv-2f",
      visible: false,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      dmNotes: f2DmNotes,
    },

    // --- ROOF LAYERS (ROOFS STRICTLY BEFORE OBJECTS!) ---
    {
      id: "ly-lv-roof-roofs",
      name: "ROOF Golden Thatch, Copper Turret & Overhang",
      kind: "roofs",
      levelId: "lv-roof",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      roofs: fRoofRoofs,
    },
    {
      id: "ly-lv-roof-objects",
      name: "ROOF Fresnel Beacon, Sails & Palm Crowns",
      kind: "objects",
      levelId: "lv-roof",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      objects: fRoofObjs,
    },
    {
      id: "ly-lv-roof-lights",
      name: "ROOF Rotating Lighthouse Fresnel Beam",
      kind: "lights",
      levelId: "lv-roof",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      lights: fRoofLights,
    },
    {
      id: "ly-lv-roof-dm",
      name: "ROOF DM Secret Notes",
      kind: "dm_notes",
      levelId: "lv-roof",
      visible: false,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      dmNotes: fRoofDmNotes,
    },
  ];

  return {
    schemaVersion: "1.0.0",
    id: "map-coralbreak-atoll-4f",
    mode: "battlemap",
    meta: {
      title: "Coralbreak Atoll — Smuggler's Cove & Sunlit Beach (4F)",
      author: "Dice Chaos Compass — Studio Harmony Showcase",
      createdAt: "2026-12-18T06:00:00.000Z",
      updatedAt: "2026-12-18T06:00:00.000Z",
      tags: ["island", "beach", "tropical", "shipwreck", "pirate", "lighthouse", "waterfall", "cave", "cove", "showcase"],
    },
    canvas: {
      widthCells: 48,
      heightCells: 32,
      ppi: 256,
      baseTerrainAssetId: TER_DEEP_OCEAN,
      baseTerrainTransparent: false,
      targetProfile: {
        kind: "tv",
        label: '55" 4K Tabletop TV (1.0" grid · 3:2 Island Panorama)',
        cellScaleValue: 5,
        cellScaleUnit: "ft",
        tvDiagonalInches: 55,
        tvResWidth: 3840,
        tvResHeight: 2160,
      },
      grid: {
        type: "square",
        visible: true,
        colorHex: "#E0F2FE",
        opacity: 0.13,
      },
    },
    lighting: {
      enabled: true,
      activePresetId: "tropical_sunlit_noon",
      ambientColorHex: "#FFFBF2",
      ambientIntensity: 0.94,
      shadowSoftness: 0.52,
      presets: [
        { id: "tropical_sunlit_noon", name: "Sunlit Coral Cove", ambientColorHex: "#FFFBF2", ambientIntensity: 0.94 },
        { id: "golden_hour_sunset", name: "Golden Hour Sunset", ambientColorHex: "#F59E6C", ambientIntensity: 0.60 },
        { id: "biolum_starlight", name: "Bioluminescent Starlight", ambientColorHex: "#183666", ambientIntensity: 0.32 },
        { id: "monsoon_squall", name: "Monsoon Sea-Squall", ambientColorHex: "#2F485E", ambientIntensity: 0.44 },
      ],
    },
    levels,
    activeLevelId: "lv-1f",
    activeLayerId: "ly-lv-1f-objects",
    layers,
  };
}

function main() {
  const doc = buildCoralbreakAtollDocument();
  const outPath = path.resolve("src/data/coralbreakAtollDoc.json");
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2), "utf8");
  const totalObj = doc.layers.reduce((s, l) => s + (l.objects?.length ?? 0), 0);
  const totalLights = doc.layers.reduce((s, l) => s + (l.lights?.length ?? 0), 0);
  const totalNotes = doc.layers.reduce((s, l) => s + (l.dmNotes?.length ?? 0), 0);
  const totalRoofs = doc.layers.reduce((s, l) => s + (l.roofs?.length ?? 0), 0);
  console.log(`Built Coralbreak Atoll -> ${outPath}`);
  console.log(`  Levels: ${doc.levels.length} | Layers: ${doc.layers.length} | Objects: ${totalObj} | Roofs: ${totalRoofs} | Lights: ${totalLights} | DM Notes: ${totalNotes}`);
}

main();
