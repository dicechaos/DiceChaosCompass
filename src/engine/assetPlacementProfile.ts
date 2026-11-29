import { getAssetTokenSet } from "@/engine/vaultTaxonomy";
import type {
  AssetDoorBehavior,
  AssetFrontDir,
  AssetPlacementProfile,
  AssetPlacementRole,
  VaultAsset,
} from "@/types/map";

/**
 * Base facing angle of each local front direction in HTML5 Canvas 2D coordinates
 * (+X = East = 0, +Y = South = +PI/2, -X = West = PI, -Y = North = -PI/2).
 */
export const FRONT_DIR_BASE_ANGLE: Record<Exclude<AssetFrontDir, "none">, number> = {
  east: 0,
  south: Math.PI / 2,
  west: Math.PI,
  north: -Math.PI / 2,
};

export const PLACEMENT_ROLE_LABELS: Record<AssetPlacementRole, string> = {
  floor_overlay: "Floor Rug / Decal",
  wall_hug: "Wall Furniture",
  corner_hug: "Corner Accent",
  center_anchor: "Center Table / Hero",
  satellite: "Chair / Seating",
  surface_clutter: "Tabletop Clutter",
  free_organic: "Organic / Free",
};

export const FRONT_DIR_LABELS: Record<AssetFrontDir, string> = {
  south: "↓ South",
  north: "↑ North",
  east: "→ East",
  west: "← West",
  none: "○ Free",
};

export const DOOR_BEHAVIOR_LABELS: Record<AssetDoorBehavior, string> = {
  strict_clear: "Keep Doors Clear",
  avoid_swing: "Avoid Door Swing",
  allow: "Allow at Doors",
};

export function normalizeAngleRad(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Computes canvas `rotationRad` so that a prop whose artwork faces `frontDir`
 * aligns to face along `targetNormalAngleRad`.
 */
export function computeFacingRotationRad(
  targetNormalAngleRad: number,
  frontDir: AssetFrontDir,
): number {
  if (frontDir === "none") return normalizeAngleRad(targetNormalAngleRad);
  return normalizeAngleRad(targetNormalAngleRad - FRONT_DIR_BASE_ANGLE[frontDir]);
}

/**
 * Single source of truth for an asset's natural unscaled footprint in grid cells,
 * matching SceneRenderer's scatter sizing clamp so solver, renderer, and bake agree 1:1.
 */
export function getAssetNaturalFootprint(
  asset?: Pick<VaultAsset, "widthPx" | "heightPx" | "defaultPpi"> | null,
): { widthCells: number; heightCells: number } {
  if (!asset) return { widthCells: 1.4, heightCells: 1.4 };
  const ppi = Math.max(64, asset.defaultPpi || 256);
  return {
    widthCells: Math.max(0.32, Math.min(4.8, asset.widthPx / ppi)),
    heightCells: Math.max(0.32, Math.min(4.8, asset.heightPx / ppi)),
  };
}

/**
 * Given a prop's natural footprint and front direction, returns:
 * - `spanAlongWall`: width parallel to a wall when back is flush against that wall
 * - `depthFromWall`: depth projecting perpendicular into the room from the wall
 */
export function getPropWallSpanAndDepth(
  footprint: { widthCells: number; heightCells: number },
  frontDir: AssetFrontDir,
): { spanAlongWall: number; depthFromWall: number } {
  if (frontDir === "east" || frontDir === "west") {
    return {
      spanAlongWall: footprint.heightCells,
      depthFromWall: footprint.widthCells,
    };
  }
  return {
    spanAlongWall: footprint.widthCells,
    depthFromWall: footprint.heightCells,
  };
}

/**
 * Tier-2a Curated overrides for known bundled assets where visual composition
 * or functional role deserves explicit specialization beyond token inference.
 */
export const CURATED_PLACEMENT_OVERRIDES: Record<string, Partial<AssetPlacementProfile>> = {
  // Multi-piece hero sets already include chairs — treat as center anchors without extra chair pairing
  "core-fantasy/hero/hero_tavern_dining_set.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "core-fantasy/hero/hero_tavern_round_set.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  // Tables & benches that host tabletop clutter
  "core-fantasy/objects/oak_table_round.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "core-fantasy/objects/oak_table_long.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "core-fantasy/hero/hero_banquet_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "core-fantasy/hero/hero_kitchen_prep.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "objects/aristocrat_cafe_table.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "objects/worn_dining_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "objects/grand_tea_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/bakery/bak_bare_baker_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/kitchen/kit_butcher_block.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/doctor_apothecary/doc_exam_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/ship_captain_cabin/ship_captain_chart_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/ship_captain_cabin/ship_captain_dining_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/temple_ritual/tmp_bare_stone_altar.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
    wallMarginCells: 0.35,
  },
  "core-fantasy/hero/hero_crypt_altar.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
    wallMarginCells: 0.35,
  },
  "modular-suite/props/temple_ritual/tmp_wooden_pew.png": {
    role: "center_anchor",
    frontDir: "north",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/blacksmith/bs_iron_anvil_stump.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/armory_dungeon/arm_training_dummy.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/library_alchemy/arc_wooden_lectern.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "core-fantasy/hero/hero_scholar_desk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "core-fantasy/hero/hero_tavern_hearth.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "avoid",
    pairedSatellite: "rug_front",
  },
  "modular-suite/props/school_courtroom/sch_bare_student_desk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "modular-suite/props/hostel_living/hs_hostel_bunk_bed_colorable.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    pairedSatellite: "trunk_foot",
  },
  "modular-suite/props/sovereign_temple/sov_astral_orrery.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_temple/sov_scrying_console.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "modular-suite/props/sovereign_temple/sov_sovereign_seal_floor.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/ship_captain_cabin/ship_folding_navigator_desk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "modular-suite/props/bedroom_home/home_bare_nightstand.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "objects/tool_workbench.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/blacksmith/bs_carpenter_workbench.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  // Sovereign's Ley College Studio Harmony Modular Suite (64 assets)
  "modular-suite/props/sovereign_college/slc_bare_ley_obelisk_plinth.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_ley_crystal_spire.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_ley_conduit_rune_ring.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_ley_channel_strip.png": {
    role: "floor_overlay",
    frontDir: "south",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_bare_cloister_bench.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
  },
  "modular-suite/props/sovereign_college/slc_bare_stone_planter.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "avoid_swing",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png": {
    role: "corner_hug",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_brass_sundial_pedestal.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_bare_noticeboard.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "avoid",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_pinned_arcane_flyers.png": {
    role: "surface_clutter",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_birch_leaf_scatter.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_brass_courtyard_drain.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_silver_floor_candelabra.png": {
    role: "corner_hug",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_house_quilt_blanket_col.png": {
    role: "surface_clutter",
    frontDir: "south",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_dorm_bolster_pillow_col.png": {
    role: "surface_clutter",
    frontDir: "south",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_parchment_tube_basket.png": {
    role: "corner_hug",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_glowing_ley_orchids.png": {
    role: "surface_clutter",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_potted_mandrake.png": {
    role: "surface_clutter",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_bell_jar_cloche.png": {
    role: "surface_clutter",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_terracotta_pot_stack.png": {
    role: "surface_clutter",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_hanging_vine_planter.png": {
    role: "corner_hug",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "prefer",
  },
  "modular-suite/props/sovereign_college/slc_perched_owls_nest.png": {
    role: "surface_clutter",
    frontDir: "south",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_owl_topiary_statue.png": {
    role: "corner_hug",
    frontDir: "south",
    doorBehavior: "avoid_swing",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_bare_fountain_basin.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "avoid",
  },
  "modular-suite/props/sovereign_college/slc_bare_enchanter_table.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "modular-suite/props/sovereign_college/slc_brass_ley_telescope.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    wallMarginCells: 0.22,
  },
  "modular-suite/props/sovereign_college/slc_star_chart_rack.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "avoid",
  },
  "modular-suite/props/sovereign_college/slc_celestial_armillary_stand.png": {
    role: "corner_hug",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "prefer",
  },
  "modular-suite/props/sovereign_college/slc_arcane_chalk_circle.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_bare_alchemy_fume_desk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "modular-suite/props/sovereign_college/slc_ley_tome_lectern.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_archmage_velvet_chair.png": {
    role: "satellite",
    frontDir: "south",
    doorBehavior: "avoid_swing",
    windowBehavior: "prefer",
  },
  "modular-suite/props/sovereign_college/slc_bare_planar_map_table.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    pairedSatellite: "nightstand_side",
  },
  "modular-suite/props/sovereign_college/slc_house_runner_rug_col.png": {
    role: "floor_overlay",
    frontDir: "south",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_bare_student_trunk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_open_study_trunk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_wizard_hat_cloak_stand.png": {
    role: "corner_hug",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_bare_greenhouse_planter.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_bare_potting_bench.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_mist_watering_cistern.png": {
    role: "corner_hug",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_dueling_ward_circle.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_spell_target_dummy.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_duelist_staff_rack.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "avoid",
  },
  "modular-suite/props/sovereign_college/slc_bare_judge_lectern.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_arcane_ward_brazier.png": {
    role: "corner_hug",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sovereign_college/slc_arena_spectator_bench.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
  },
  "modular-suite/props/sovereign_college/slc_bare_owl_perch_rail.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/sovereign_college/slc_owl_post_desk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "modular-suite/props/sovereign_college/slc_caretaker_tool_rack.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "avoid",
  },
  // Bramblebrook Farmstead, Heartwood Dryad Forest & Sunspire Oasis Curated Profiles
  "modular-suite/props/bramblebrook_farm/bf_braided_oval_rug_col.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/bramblebrook_farm/bf_cast_iron_hearth_stove.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "avoid",
  },
  "modular-suite/props/bramblebrook_farm/bf_pantry_preserves_shelf.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "avoid",
  },
  "modular-suite/props/bramblebrook_farm/bf_bare_pine_double_bed.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    pairedSatellite: "nightstand_side",
  },
  "modular-suite/props/bramblebrook_farm/bf_split_bare_pine_dining_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/bramblebrook_farm/bf_split_bare_butcher_block.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/bramblebrook_farm/bf_split_bare_timber_washstand.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/bramblebrook_farm/bf_honey_oak_rocking_chair.png": {
    role: "satellite",
    frontDir: "south",
    doorBehavior: "avoid_swing",
    windowBehavior: "prefer",
  },
  "modular-suite/props/dryad_forest/df_woven_petal_rug_col.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/dryad_forest/df_willow_petal_bed_col.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/dryad_forest/df_split_bare_living_wood_desk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "modular-suite/props/dryad_forest/df_split_bare_elven_mossy_altar.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/dryad_forest/df_root_cushioned_chair_col.png": {
    role: "satellite",
    frontDir: "south",
    doorBehavior: "avoid_swing",
    windowBehavior: "prefer",
  },
  "modular-suite/props/sunspire_oasis/so_ornate_persian_rug_col.png": {
    role: "floor_overlay",
    frontDir: "none",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sunspire_oasis/so_palace_runner_carpet_col.png": {
    role: "floor_overlay",
    frontDir: "south",
    doorBehavior: "allow",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sunspire_oasis/so_caravanserai_divan_col.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
  },
  "modular-suite/props/sunspire_oasis/so_carved_cedar_inn_bed_col.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
  },
  "modular-suite/props/sunspire_oasis/so_split_bare_cedar_bazaar_table.png": {
    role: "center_anchor",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "ignore",
    supportSurface: true,
  },
  "modular-suite/props/sunspire_oasis/so_split_bare_octagonal_tea_table.png": {
    role: "center_anchor",
    frontDir: "none",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
  },
  "modular-suite/props/sunspire_oasis/so_split_bare_merchant_ledger_desk.png": {
    role: "wall_hug",
    frontDir: "south",
    doorBehavior: "strict_clear",
    windowBehavior: "prefer",
    supportSurface: true,
    pairedSatellite: "chair_front",
  },
  "modular-suite/props/sunspire_oasis/so_split_single_floor_cushion_col.png": {
    role: "satellite",
    frontDir: "none",
    doorBehavior: "avoid_swing",
    windowBehavior: "ignore",
  },
};

const FLOOR_OVERLAY_TOKENS = new Set([
  "rug",
  "carpet",
  "mat",
  "doormat",
  "runner",
  "puddle",
  "spill",
  "stain",
  "decal",
  "blood",
  "ripple",
  "caustic",
  "caustics",
  "leaves",
  "petals",
  "sawdust",
  "rubble",
  "pebble",
  "pebbles",
  "cobweb",
  "drain",
  "manhole",
  "grate",
  "towel",
  "towels",
  "drop_cloth",
  "tidepool",
]);

const WALL_TALL_TOKENS = new Set([
  "bookshelf",
  "bookcase",
  "shelf",
  "shelving",
  "wardrobe",
  "armoire",
  "cabinet",
  "cupboard",
  "dresser",
  "sideboard",
  "hearth",
  "fireplace",
  "oven",
  "forge",
  "stove",
  "bar",
  "counter",
  "keg_rack",
  "wine_rack",
  "weapon_rack",
  "armor_stand",
  "catalog",
  "organ",
  "piano",
  "booth",
  "kiosk",
  "stall",
  "display_case",
  "blackboard",
  "chalkboard",
  "noticeboard",
  "pulpit",
  "alcove",
  "ossuary",
  "plaque",
  "sconce",
]);

const WALL_LOW_WINDOW_FRIENDLY_TOKENS = new Set([
  "bed",
  "bunk",
  "cot",
  "crib",
  "desk",
  "workbench",
  "vanity",
  "washstand",
  "bathtub",
  "sink",
  "nightstand",
  "footlocker",
  "sofa",
  "couch",
  "divan",
  "settee",
  "bench",
  "pew",
  "altar",
  "trough",
]);

const SUPPORT_SURFACE_TOKENS = new Set([
  "table",
  "desk",
  "counter",
  "bar",
  "workbench",
  "bench",
  "altar",
  "nightstand",
  "sideboard",
  "vanity",
  "butcher_block",
  "prep",
  "banquet",
  "lectern",
  "stand",
  "pedestal",
]);

const CENTER_TABLE_TOKENS = new Set([
  "table",
  "banquet",
  "bistro",
  "dining",
  "poker",
  "anvil",
  "campfire",
  "firepit",
  "fountain",
  "sarcophagus",
  "coffin",
  "font",
  "baptismal",
  "butcher",
  "prep",
  "lectern",
  "stage",
]);

const SEATING_TOKENS = new Set([
  "chair",
  "stool",
  "armchair",
  "recliner",
  "lounger",
  "throne",
  "swivel",
  "highchair",
]);

const CORNER_ACCENT_TOKENS = new Set([
  "lamp",
  "lantern",
  "candelabra",
  "brazier",
  "torch",
  "fern",
  "potted",
  "planter",
  "vase",
  "barrel",
  "keg",
  "crate",
  "sack",
  "chest",
  "trunk",
  "basket",
  "bucket",
  "washtub",
  "churn",
  "globe",
  "gramophone",
  "gargoyle",
  "statue",
  "bin",
  "amphora",
  "amphorae",
  "quench",
  "grindstone",
  "bellows",
  "hamper",
  "cage",
  "stack",
  "pile",
]);

const SURFACE_CLUTTER_TOKENS = new Set([
  "mug",
  "cup",
  "goblet",
  "chalice",
  "bottle",
  "plate",
  "platter",
  "bowl",
  "setting",
  "skillet",
  "pot",
  "stockpot",
  "pan",
  "board",
  "knife",
  "knives",
  "bread",
  "loaf",
  "baguette",
  "pie",
  "cake",
  "croissant",
  "roll",
  "rolls",
  "cheese",
  "boule",
  "spice",
  "jar",
  "jars",
  "book",
  "grimoire",
  "spellbook",
  "tome",
  "tomes",
  "scroll",
  "scrolls",
  "quill",
  "inkwell",
  "ledger",
  "letter",
  "envelope",
  "paper",
  "stamp",
  "parcel",
  "potion",
  "vial",
  "vials",
  "mortar",
  "alembic",
  "astrolabe",
  "crystal_ball",
  "hourglass",
  "candle",
  "chamberstick",
  "censer",
  "reliquary",
  "tray",
  "surgical",
  "forceps",
  "microscope",
  "bandage",
  "bandages",
  "specimen",
  "lavender",
  "satchel",
  "cards",
  "dice",
  "chess",
  "tea",
  "porcelain",
  "chronometer",
  "coin",
  "coins",
  "tongs",
  "hammer",
  "ingot",
  "horseshoe",
  "horseshoes",
  "saw",
  "mallet",
  "toolbox",
  "shield",
  "sword",
  "swords",
  "blade",
  "spear",
  "halberd",
  "shackle",
  "shackles",
  "skull",
  "key",
  "keys",
  "quilt",
  "quilts",
  "peel",
]);

const NATURE_ORGANIC_TOKENS = new Set([
  "tree",
  "trees",
  "sapling",
  "bush",
  "bushes",
  "shrub",
  "bramble",
  "hedge",
  "hedgerow",
  "rock",
  "rocks",
  "boulder",
  "stump",
  "log",
  "mushroom",
  "stalagmite",
  "crystal",
  "flower",
  "wildflower",
  "wildflowers",
  "lily",
  "lotus",
  "cattail",
  "sedge",
  "kelp",
  "koi",
  "trout",
  "grass",
  "moss",
  "vine",
  "tombstone",
  "headstone",
  "grave",
  "wreath",
  "debris",
  "trash",
  "rubble",
]);

function hasAny(tokens: Set<string>, candidates: Set<string>): boolean {
  for (const c of candidates) {
    if (tokens.has(c)) return true;
  }
  return false;
}

const baseProfileCache = new WeakMap<VaultAsset, AssetPlacementProfile>();

function inferBasePlacementProfile(asset: VaultAsset): AssetPlacementProfile {
  const cached = baseProfileCache.get(asset);
  if (cached) return cached;

  const tokens = getAssetTokenSet(asset);
  const hay = `${asset.id} ${asset.displayName}`.toLowerCase();
  const fp = getAssetNaturalFootprint(asset);
  const maxDim = Math.max(fp.widthCells, fp.heightCells);

  let profile: AssetPlacementProfile;

  // 1. Floor overlays (rugs, carpets, puddles, stains, grates) — allowed in front of doors!
  if (
    hasAny(tokens, FLOOR_OVERLAY_TOKENS) ||
    (!asset.castsShadow && /(rug|carpet|mat|puddle|spill|stain|decal|floor|ripple|caustic)/.test(hay))
  ) {
    const isRug = /(rug|carpet|mat|runner)/.test(hay);
    profile = {
      role: "floor_overlay",
      frontDir: isRug ? "south" : "none",
      doorBehavior: "allow",
      windowBehavior: "ignore",
      supportSurface: false,
      wallMarginCells: 0.12,
    };
  }
  // 2. Outdoor / nature organic props
  else if (hasAny(tokens, NATURE_ORGANIC_TOKENS) && !tokens.has("potted") && !tokens.has("planter") && !tokens.has("vase")) {
    profile = {
      role: "free_organic",
      frontDir: "none",
      doorBehavior: "avoid_swing",
      windowBehavior: "ignore",
    };
  }
  // 3. Seating satellites (chairs, stools, armchairs — tucked around tables!)
  else if (hasAny(tokens, SEATING_TOKENS) && maxDim <= 1.6) {
    const isRoundStool = tokens.has("stool");
    profile = {
      role: "satellite",
      frontDir: isRoundStool ? "none" : "south",
      doorBehavior: "avoid_swing",
      windowBehavior: "prefer",
    };
  }
  // 4. Tall wall-hugging furniture (bookshelves, wardrobes, hearths, ovens, bars, racks)
  else if (
    hasAny(tokens, WALL_TALL_TOKENS) ||
    /(keg_rack|wine_rack|weapon_rack|armor_stand|display_case|bread_oven|forge_hearth|liquor_cabinet|apothecary_cabinet)/.test(hay)
  ) {
    const isSurface =
      hasAny(tokens, SUPPORT_SURFACE_TOKENS) ||
      /(bar|counter|sideboard|cabinet|dresser|booth|stall)/.test(hay);
    const isLowCounter = /(bar|counter|sideboard|dresser|stall)/.test(hay);
    const isHearth = /(hearth|fireplace)/.test(hay);
    profile = {
      role: "wall_hug",
      frontDir: "south",
      doorBehavior: "strict_clear",
      windowBehavior: isLowCounter ? "ignore" : "avoid",
      supportSurface: isSurface,
      pairedSatellite: isHearth ? "rug_front" : undefined,
      wallMarginCells: 0.04,
    };
  }
  // 5. Low wall-hugging furniture (beds, desks, workbenches, sofas, tubs, altars)
  else if (hasAny(tokens, WALL_LOW_WINDOW_FRIENDLY_TOKENS)) {
    const isWindowFriendly = /(desk|workbench|vanity|sofa|couch|divan|settee|bench)/.test(hay);
    const isSurface =
      hasAny(tokens, SUPPORT_SURFACE_TOKENS) ||
      /(desk|workbench|vanity|nightstand|altar)/.test(hay);
    const isDesk = /(desk|vanity|writing|study|worktable)/.test(hay);
    const isBed = /\b(bed|bunk|cot)\b/.test(hay);
    profile = {
      role: "wall_hug",
      frontDir: "south",
      doorBehavior: "strict_clear",
      windowBehavior: isWindowFriendly ? "prefer" : "ignore",
      supportSurface: isSurface,
      pairedSatellite: isDesk ? "chair_front" : isBed ? "nightstand_side" : undefined,
      wallMarginCells: 0.04,
    };
  }
  // 6. Center anchors (tables, banquet tables, prep tables, anvils, hearths/altars/fonts)
  else if (hasAny(tokens, CENTER_TABLE_TOKENS)) {
    const isRound = /(round|circular|bistro|cafe|poker|anvil|firepit|campfire|fountain|font)/.test(hay);
    const isSurface =
      hasAny(tokens, SUPPORT_SURFACE_TOKENS) ||
      /(table|banquet|bistro|dining|poker|butcher|prep|lectern)/.test(hay);
    profile = {
      role: "center_anchor",
      frontDir: isRound ? "none" : "south",
      doorBehavior: "strict_clear",
      windowBehavior: /(cafe|bistro|tea|chart|exam)/.test(hay) ? "prefer" : "ignore",
      supportSurface: isSurface,
    };
  }
  // 7. Small tabletop / surface clutter (mugs, plates, books, candles, vials, pastries, tools)
  else if (hasAny(tokens, SURFACE_CLUTTER_TOKENS) && maxDim <= 1.25) {
    profile = {
      role: "surface_clutter",
      frontDir: "none",
      doorBehavior: "avoid_swing",
      windowBehavior: "ignore",
    };
  }
  // 8. Corner & perimeter accents (lamps, braziers, potted plants, barrels, crates, chests)
  else if (hasAny(tokens, CORNER_ACCENT_TOKENS)) {
    const prefersWindow = /(fern|potted|planter|vase|lamp|globe)/.test(hay);
    profile = {
      role: "corner_hug",
      frontDir: /(chest|trunk|gramophone|gargoyle|statue)/.test(hay) ? "south" : "none",
      doorBehavior: "avoid_swing",
      windowBehavior: prefersWindow ? "prefer" : "ignore",
      wallMarginCells: 0.08,
    };
  }
  // 9. Fallback: small props act as surface/organic clutter, large props as free organic
  else if (maxDim <= 0.85) {
    profile = {
      role: "surface_clutter",
      frontDir: "none",
      doorBehavior: "avoid_swing",
      windowBehavior: "ignore",
    };
  } else {
    profile = {
      role: "free_organic",
      frontDir: "none",
      doorBehavior: "avoid_swing",
      windowBehavior: "ignore",
    };
  }

  baseProfileCache.set(asset, profile);
  return profile;
}

/**
 * Resolves the effective 3-tier placement profile for an asset:
 * Tier 1 (Auto-inferred) -> Tier 2a (Curated bundled overrides) -> Manifest override -> Tier 2b (User override).
 */
export function resolveAssetPlacementProfile(
  asset: VaultAsset,
  userOverride?: Partial<AssetPlacementProfile>,
): AssetPlacementProfile {
  const base = inferBasePlacementProfile(asset);
  const curated = CURATED_PLACEMENT_OVERRIDES[asset.id];
  const manifest = asset.placement;
  if (!curated && !manifest && !userOverride) return base;
  return {
    ...base,
    ...(curated ?? {}),
    ...(manifest ?? {}),
    ...(userOverride ?? {}),
  };
}
