import { classifyLightEmitter } from "@/engine/autoLightEngine";
import {
  computeFacingRotationRad,
  getAssetNaturalFootprint,
  getPropWallSpanAndDepth,
  normalizeAngleRad,
  resolveAssetPlacementProfile,
} from "@/engine/assetPlacementProfile";
import {
  distanceToSegment,
  generateScatterPlacements,
  pointInPolygon,
  sampleWallPoints,
} from "@/engine/geometry";
import type {
  AssetPlacementProfile,
  AssetPlacementRole,
  LightNode,
  ObjectStamp,
  Point2D,
  PortalNode,
  RgbRecolor,
  ScatterLayoutMode,
  ScatterPlacement,
  ScatterZone,
  SplinePath,
  VaultAsset,
  WallSegment,
} from "@/types/map";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// House / Room Color Palettes & Auto-Recoloring
// ---------------------------------------------------------------------------

export interface ScatterColorPaletteDef {
  id: string;
  label: string;
  shortLabel: string;
  /** Major textiles: rugs, bed quilts, blankets */
  primaryHex: string;
  /** Accents: bolster pillows, upholstery chairs, lampshades, banners */
  accentHex: string;
  /** Secondary trim / channel B */
  trimHex: string;
}

export const SCATTER_COLOR_PALETTES: ScatterColorPaletteDef[] = [
  {
    id: "sovereign_navy",
    label: "Sovereign Navy & Gold",
    shortLabel: "Navy",
    primaryHex: "#21436B",
    accentHex: "#C99B3B",
    trimHex: "#365F8F",
  },
  {
    id: "crimson_scholar",
    label: "Crimson Scholar",
    shortLabel: "Crimson",
    primaryHex: "#8A2229",
    accentHex: "#B97A2B",
    trimHex: "#6B1D24",
  },
  {
    id: "verdigris_sage",
    label: "Verdigris Sage",
    shortLabel: "Sage",
    primaryHex: "#235E59",
    accentHex: "#557D53",
    trimHex: "#357B74",
  },
  {
    id: "astral_violet",
    label: "Astral Violet",
    shortLabel: "Violet",
    primaryHex: "#53327D",
    accentHex: "#398BB5",
    trimHex: "#7149A3",
  },
  {
    id: "amber_parchment",
    label: "Amber Hearth",
    shortLabel: "Amber",
    primaryHex: "#9A4E1C",
    accentHex: "#C48A2C",
    trimHex: "#7A3D18",
  },
  {
    id: "obsidian_silver",
    label: "Obsidian & Slate",
    shortLabel: "Slate",
    primaryHex: "#364559",
    accentHex: "#647B96",
    trimHex: "#4E6178",
  },
];

export function isColorableScatterAsset(assetId: string, asset?: VaultAsset): boolean {
  if (asset?.drawMode === "dd_red" || asset?.drawMode === "tint" || asset?.drawMode === "rgb_channels") {
    return true;
  }
  return /(?:colorable|_col\.png$|\/colorable\/)/i.test(assetId);
}

export function buildScatterRecolor(
  palette: ScatterColorPaletteDef,
  variant: "primary" | "accent" = "primary",
): RgbRecolor {
  const hex = variant === "accent" ? palette.accentHex : palette.primaryHex;
  return {
    enabled: true,
    mode: "auto",
    tintHex: hex,
    channelR: hex,
    channelG: palette.accentHex,
    channelB: palette.trimHex,
    strength: 0.92,
    hueShift: 0,
    saturation: 1,
    brightness: 1,
    contrast: 1,
  };
}

// ---------------------------------------------------------------------------
// Room Archetypes & Sibling-Room Personalities (23 Curated Archetypes)
// ---------------------------------------------------------------------------

export type RoomArchetypeCategory = "academic" | "living" | "utility";

export interface RoomPersonalityDef {
  id: string;
  label: string;
  description: string;
  orderlinessDelta?: number;
  clutterDensityDelta?: number;
  /** Signature props boosted & auto-injected for this occupant */
  preferredAssetIds?: string[];
  /** Props strongly deprioritized so sibling rooms look distinctly inhabited */
  avoidAssetIds?: string[];
  preferredPaletteId?: string;
}

export interface RoomArchetypeDef {
  id: string;
  label: string;
  shortLabel: string;
  category: RoomArchetypeCategory;
  description: string;
  defaultLayoutMode?: ScatterLayoutMode;
  spacing: number;
  minScale: number;
  maxScale: number;
  orderliness: number;
  clutterDensity: number;
  assetIds: string[];
  personalities?: RoomPersonalityDef[];
}

export const ROOM_ARCHETYPES: RoomArchetypeDef[] = [
  // ======================== EXISTING 12 ARCHETYPES ========================
  {
    id: "room-inn-bedroom",
    label: "Inn Bedroom",
    shortLabel: "Bedroom",
    category: "living",
    description: "Bed & wardrobe flush to walls, bedside nightstand, parlor rug, potted fern & chamberstick.",
    spacing: 1.4,
    minScale: 0.9,
    maxScale: 1.05,
    orderliness: 0.84,
    clutterDensity: 0.5,
    assetIds: [
      "core-fantasy/colorable/parlor_rug_rect_colorable.png",
      "core-fantasy/colorable/inn_double_bed_colorable.png",
      "core-fantasy/colorable/inn_single_bed_colorable.png",
      "modular-suite/props/bedroom_home/home_oak_wardrobe.png",
      "modular-suite/props/bedroom_home/home_bare_nightstand.png",
      "modular-suite/props/bedroom_home/home_washstand_basin.png",
      "modular-suite/props/bedroom_home/home_vanity_mirror_brush.png",
      "modular-suite/props/bedroom_home/home_brass_footlocker.png",
      "modular-suite/props/bedroom_home/home_potted_fern.png",
      "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
      "modular-suite/props/tavern_clutter/tav_brass_chamberstick.png",
      "modular-suite/props/bedroom_home/home_blue_flower_vase.png",
    ],
    personalities: [
      {
        id: "tidy_guest",
        label: "Tidy Guest",
        description: "Crisp double bed, oak wardrobe, clean vanity & blue flower vase.",
        orderlinessDelta: 0.08,
        preferredAssetIds: ["core-fantasy/colorable/inn_double_bed_colorable.png"],
        avoidAssetIds: ["core-fantasy/colorable/inn_single_bed_colorable.png"],
        preferredPaletteId: "sovereign_navy",
      },
      {
        id: "traveling_scholar",
        label: "Traveler",
        description: "Single bed, brass footlocker, stacked tomes & warm candlelight.",
        orderlinessDelta: -0.06,
        clutterDensityDelta: 0.12,
        preferredAssetIds: [
          "core-fantasy/colorable/inn_single_bed_colorable.png",
          "modular-suite/props/bedroom_home/home_brass_footlocker.png",
          "modular-suite/props/library_alchemy/arc_stacked_tomes.png",
        ],
        avoidAssetIds: ["core-fantasy/colorable/inn_double_bed_colorable.png"],
        preferredPaletteId: "amber_parchment",
      },
      {
        id: "cozy_noble",
        label: "Cozy Noble",
        description: "Plush parlor rug, washstand, flower vase & velvet seating.",
        orderlinessDelta: 0.06,
        preferredAssetIds: [
          "core-fantasy/colorable/inn_double_bed_colorable.png",
          "modular-suite/colorable/col_armchair_club.png",
        ],
        preferredPaletteId: "crimson_scholar",
      },
    ],
  },
  {
    id: "room-tavern-common",
    label: "Tavern Common Room",
    shortLabel: "Tavern",
    category: "living",
    description: "Bar counter, hearth & keg rack along walls, oak dining tables w/ facing chairs, ale mugs & stew.",
    spacing: 1.5,
    minScale: 0.9,
    maxScale: 1.06,
    orderliness: 0.72,
    clutterDensity: 0.65,
    assetIds: [
      "objects/threadbare_rug.png",
      "core-fantasy/hero/hero_tavern_bar.png",
      "core-fantasy/hero/hero_tavern_hearth.png",
      "core-fantasy/hero/hero_ale_keg_rack.png",
      "core-fantasy/objects/oak_table_round.png",
      "core-fantasy/objects/oak_table_long.png",
      "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
      "modular-suite/props/tavern_clutter/tav_round_bar_stool.png",
      "core-fantasy/objects/ale_barrel.png",
      "modular-suite/props/tavern_clutter/tav_foamy_ale_mug.png",
      "modular-suite/props/tavern_clutter/tav_wine_bottle_goblet.png",
      "modular-suite/props/tavern_clutter/tav_hot_stew_bowl.png",
      "modular-suite/props/tavern_clutter/tav_brass_chamberstick.png",
      "modular-suite/props/tavern_clutter/tav_playing_cards.png",
    ],
  },
  {
    id: "room-scholar-study",
    label: "Scholar Study & Library",
    shortLabel: "Study / Library",
    category: "academic",
    description: "Bookcases avoiding windows, scholar desk favoring window light, armchair, globe, grimoires & quills.",
    spacing: 1.35,
    minScale: 0.9,
    maxScale: 1.04,
    orderliness: 0.85,
    clutterDensity: 0.6,
    assetIds: [
      "objects/ornate_persian_carpet.png",
      "core-fantasy/hero/hero_library_bookcase.png",
      "objects/arcane_bookshelf_cabinet.png",
      "core-fantasy/hero/hero_scholar_desk.png",
      "modular-suite/props/library_alchemy/arc_wooden_lectern.png",
      "modular-suite/props/school_courtroom/sch_leather_armchair.png",
      "modular-suite/props/library_alchemy/arc_terrestrial_globe.png",
      "modular-suite/props/harmony_lighting/lgt_floor_tiffany_stained_lamp.png",
      "modular-suite/props/library_alchemy/arc_glowing_grimoire.png",
      "modular-suite/props/library_alchemy/arc_stacked_tomes.png",
      "modular-suite/props/library_alchemy/arc_ribbon_scrolls.png",
      "modular-suite/props/post_office/po_quill_inkwell.png",
      "modular-suite/props/library_alchemy/arc_brass_hourglass.png",
    ],
  },
  {
    id: "room-bakery-cafe",
    label: "Bakery & Café",
    shortLabel: "Bakery & Café",
    category: "living",
    description: "Brick bread oven & shelves along walls, baker's worktable & café tables with chairs, loaves & pies.",
    spacing: 1.45,
    minScale: 0.9,
    maxScale: 1.05,
    orderliness: 0.78,
    clutterDensity: 0.65,
    assetIds: [
      "modular-suite/props/bakery/bak_brick_bread_oven.png",
      "modular-suite/props/bakery/bak_dough_trough.png",
      "modular-suite/props/bakery/bak_bare_baker_table.png",
      "objects/aristocrat_cafe_table.png",
      "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
      "modular-suite/props/bakery/bak_flour_sack.png",
      "modular-suite/props/bakery/bak_braided_loaf.png",
      "modular-suite/props/bakery/bak_baguette_basket.png",
      "modular-suite/props/bakery/bak_lattice_cherry_pie.png",
      "modular-suite/props/bakery/bak_croissant_tray.png",
      "modular-suite/props/bakery/bak_cinnamon_rolls_tray.png",
      "modular-suite/props/bakery/bak_strawberry_cake.png",
    ],
  },
  {
    id: "room-kitchen-pantry",
    label: "Kitchen & Pantry",
    shortLabel: "Kitchen",
    category: "utility",
    description: "Cast-iron stove & prep counter, center butcher block, grain sacks, skillets, pots & spice jars.",
    spacing: 1.4,
    minScale: 0.9,
    maxScale: 1.05,
    orderliness: 0.74,
    clutterDensity: 0.68,
    assetIds: [
      "objects/potbelly_cast_stove.png",
      "core-fantasy/hero/hero_kitchen_prep.png",
      "modular-suite/props/kitchen/kit_butcher_block.png",
      "modular-suite/props/tavern_clutter/tav_round_bar_stool.png",
      "modular-suite/props/kitchen/kit_grain_sack.png",
      "modular-suite/props/kitchen/kit_vegetable_basket.png",
      "modular-suite/props/kitchen/kit_soapy_washtub.png",
      "modular-suite/props/kitchen/kit_butter_churn.png",
      "modular-suite/props/kitchen/kit_cast_iron_skillet.png",
      "modular-suite/props/kitchen/kit_copper_stockpot.png",
      "modular-suite/props/kitchen/kit_chopping_board_knives.png",
      "modular-suite/props/kitchen/kit_cheese_wheel.png",
      "modular-suite/props/kitchen/kit_spice_jars.png",
      "modular-suite/props/kitchen/kit_sourdough_boule.png",
    ],
  },
  {
    id: "room-apothecary-clinic",
    label: "Apothecary & Clinic",
    shortLabel: "Clinic",
    category: "utility",
    description: "Apothecary cabinets, infirmary cots, center exam table with stool, vials, mortar, bandages & scrolls.",
    spacing: 1.4,
    minScale: 0.9,
    maxScale: 1.04,
    orderliness: 0.85,
    clutterDensity: 0.62,
    assetIds: [
      "modular-suite/props/doctor_apothecary/doc_apothecary_cabinet.png",
      "modular-suite/props/doctor_apothecary/doc_infirmary_cot.png",
      "modular-suite/props/doctor_apothecary/doc_exam_table.png",
      "modular-suite/props/doctor_apothecary/doc_leather_stool.png",
      "modular-suite/props/doctor_apothecary/doc_wash_basin_pitcher.png",
      "modular-suite/props/doctor_apothecary/doc_surgical_tray.png",
      "modular-suite/props/doctor_apothecary/doc_mortar_pestle.png",
      "modular-suite/props/doctor_apothecary/doc_medicine_vials.png",
      "modular-suite/props/doctor_apothecary/doc_brass_microscope.png",
      "modular-suite/props/doctor_apothecary/doc_bandages_gauze.png",
      "modular-suite/props/doctor_apothecary/doc_specimen_jar.png",
      "modular-suite/props/doctor_apothecary/doc_anatomy_scroll.png",
    ],
  },
  {
    id: "room-victorian-parlor",
    label: "Victorian Parlor",
    shortLabel: "Parlor",
    category: "living",
    description: "Persian carpet, velvet sofas & grand piano along walls, tea table with armchairs, Tiffany lamp & tea set.",
    spacing: 1.55,
    minScale: 0.92,
    maxScale: 1.06,
    orderliness: 0.88,
    clutterDensity: 0.5,
    assetIds: [
      "objects/ornate_persian_carpet.png",
      "core-fantasy/hero/hero_velvet_sofa.png",
      "objects/velvet_lounge_divan.png",
      "core-fantasy/hero/hero_grand_piano.png",
      "objects/grand_tea_table.png",
      "modular-suite/props/school_courtroom/sch_leather_armchair.png",
      "modular-suite/props/harmony_lighting/lgt_floor_tiffany_stained_lamp.png",
      "modular-suite/props/bedroom_home/home_potted_fern.png",
      "modular-suite/props/music_theater_tea/mus_brass_gramophone.png",
      "modular-suite/props/music_theater_tea/tea_porcelain_set.png",
      "modular-suite/props/music_theater_tea/tea_chess_board.png",
    ],
  },
  {
    id: "room-guardhouse-armory",
    label: "Guardhouse & Armory",
    shortLabel: "Armory",
    category: "utility",
    description: "Weapon racks, armor stands & bunks on walls, training dummy & watch table, iron braziers & gear.",
    spacing: 1.45,
    minScale: 0.9,
    maxScale: 1.06,
    orderliness: 0.8,
    clutterDensity: 0.52,
    assetIds: [
      "core-fantasy/hero/hero_weapon_rack.png",
      "core-fantasy/hero/hero_plate_armor_stand.png",
      "objects/tenement_iron_bed.png",
      "objects/worn_dining_table.png",
      "modular-suite/props/armory_dungeon/arm_training_dummy.png",
      "modular-suite/props/tavern_clutter/tav_round_bar_stool.png",
      "core-fantasy/hero/hero_iron_brazier.png",
      "modular-suite/modular/crate_walnut_iron.png",
      "modular-suite/props/armory_dungeon/arm_round_shield.png",
      "modular-suite/props/armory_dungeon/arm_crossed_swords.png",
      "modular-suite/props/armory_dungeon/arm_iron_shackles.png",
    ],
  },
  {
    id: "room-blacksmith-forge",
    label: "Blacksmith Forge & Workshop",
    shortLabel: "Forge",
    category: "utility",
    description: "Stone forge hearth & carpenter workbenches on walls, center anvil, quench barrel, bellows & tools.",
    spacing: 1.45,
    minScale: 0.9,
    maxScale: 1.06,
    orderliness: 0.68,
    clutterDensity: 0.62,
    assetIds: [
      "modular-suite/props/blacksmith/bs_stone_forge_hearth.png",
      "objects/tool_workbench.png",
      "modular-suite/props/blacksmith/bs_carpenter_workbench.png",
      "modular-suite/props/blacksmith/bs_iron_anvil_stump.png",
      "modular-suite/props/blacksmith/bs_quench_barrel.png",
      "modular-suite/props/blacksmith/bs_grindstone_wheel.png",
      "modular-suite/props/blacksmith/bs_leather_bellows.png",
      "modular-suite/props/blacksmith/bs_iron_ingot_stack.png",
      "modular-suite/props/blacksmith/bs_tongs_hammer.png",
      "modular-suite/props/blacksmith/bs_horseshoes_set.png",
      "modular-suite/props/blacksmith/bs_open_toolbox.png",
      "modular-suite/props/blacksmith/bs_glowing_blade.png",
    ],
  },
  {
    id: "room-storage-cellar",
    label: "Storage Cellar & Warehouse",
    shortLabel: "Storage Cellar",
    category: "utility",
    description: "Wine racks & keg racks along walls, corner crates, oak barrels & stacked burlap grain sacks.",
    spacing: 1.45,
    minScale: 0.86,
    maxScale: 1.08,
    orderliness: 0.65,
    clutterDensity: 0.72,
    assetIds: [
      "core-fantasy/hero/hero_wine_rack.png",
      "core-fantasy/hero/hero_ale_keg_rack.png",
      "modular-suite/modular/crate_oak_md.png",
      "modular-suite/modular/crate_oak_sm.png",
      "modular-suite/modular/crate_walnut_iron.png",
      "modular-suite/modular/barrel_oak_closed.png",
      "modular-suite/modular/barrel_walnut_closed.png",
      "modular-suite/modular/barrel_lying_oak.png",
      "modular-suite/modular/sack_burlap_sm.png",
      "modular-suite/modular/sack_burlap_lg.png",
      "modular-suite/props/armory_dungeon/arm_gunpowder_keg.png",
    ],
  },
  {
    id: "room-temple-chapel",
    label: "Temple Chapel & Sanctuary",
    shortLabel: "Chapel",
    category: "utility",
    description: "Ornate prayer rug, stone altar & pulpit, rows of pews, tall candelabras, chalices & reliquary.",
    spacing: 1.5,
    minScale: 0.92,
    maxScale: 1.06,
    orderliness: 0.92,
    clutterDensity: 0.45,
    assetIds: [
      "modular-suite/props/temple_ritual/tmp_ornate_prayer_rug.png",
      "modular-suite/props/temple_ritual/tmp_bare_stone_altar.png",
      "modular-suite/props/temple_ritual/tmp_wooden_pulpit.png",
      "modular-suite/props/temple_ritual/tmp_wooden_pew.png",
      "modular-suite/props/temple_ritual/tmp_baptismal_font.png",
      "modular-suite/props/funeral/fun_tall_candelabra.png",
      "modular-suite/props/temple_ritual/tmp_stone_gargoyle.png",
      "modular-suite/props/temple_ritual/tmp_golden_chalice.png",
      "modular-suite/props/temple_ritual/tmp_smoking_censer.png",
      "modular-suite/props/temple_ritual/tmp_votive_candle_tray.png",
      "modular-suite/props/temple_ritual/tmp_golden_reliquary.png",
    ],
  },
  {
    id: "room-captains-cabin",
    label: "Captain's Cabin",
    shortLabel: "Captain's Cabin",
    category: "living",
    description: "Medallion rug, captain's bunk, liquor cabinet & navigator desk, center chart table, globe & chronometer.",
    spacing: 1.45,
    minScale: 0.9,
    maxScale: 1.05,
    orderliness: 0.85,
    clutterDensity: 0.58,
    assetIds: [
      "core-fantasy/colorable/medallion_round_rug_colorable.png",
      "modular-suite/props/ship_captain_cabin/ship_captain_bunk_bed.png",
      "modular-suite/props/ship_captain_cabin/ship_officer_liquor_cabinet.png",
      "modular-suite/props/ship_captain_cabin/ship_folding_navigator_desk.png",
      "modular-suite/props/ship_captain_cabin/ship_stern_velvet_bench.png",
      "modular-suite/props/ship_captain_cabin/ship_captain_chart_table.png",
      "modular-suite/props/ship_captain_cabin/ship_captain_swivel_chair.png",
      "modular-suite/props/ship_captain_cabin/ship_captain_sea_chest_closed.png",
      "modular-suite/props/ship_captain_cabin/ship_brass_armillary_globe.png",
      "modular-suite/props/ship_captain_cabin/ship_brass_chronometer_box.png",
      "modular-suite/props/ship_captain_cabin/ship_captain_tea_tray.png",
      "modular-suite/props/ship_captain_cabin/ship_gimbaled_oil_lamp.png",
    ],
  },

  // ======================== 11 NEW SOVEREIGN COLLEGE ARCHETYPES ========================
  {
    id: "room-college-dorm",
    label: "College Dorm Room",
    shortLabel: "College Dorm",
    category: "academic",
    description: "House-colored dorm bed w/ quilt, pillow & foot trunk, window study desk w/ tucked chair, wardrobe & student hobby clutter (6 unique student personalities!).",
    spacing: 1.25,
    minScale: 0.9,
    maxScale: 1.03,
    orderliness: 0.78,
    clutterDensity: 0.62,
    assetIds: [
      "modular-suite/props/sovereign_college/slc_house_runner_rug_col.png",
      "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
      "modular-suite/props/sovereign_college/slc_house_quilt_blanket_col.png",
      "modular-suite/props/sovereign_college/slc_dorm_bolster_pillow_col.png",
      "modular-suite/props/school_courtroom/sch_bare_student_desk.png",
      "modular-suite/colorable/col_dining_chair_walnut.png",
      "modular-suite/props/bedroom_home/home_bare_nightstand.png",
      "modular-suite/props/sovereign_college/slc_bare_student_trunk.png",
      "modular-suite/props/sovereign_college/slc_open_study_trunk.png",
      "modular-suite/props/sovereign_college/slc_wizard_hat_cloak_stand.png",
      "modular-suite/props/sovereign_college/slc_parchment_tube_basket.png",
      "modular-suite/props/sovereign_college/slc_student_desk_blotter.png",
      "modular-suite/props/sovereign_college/slc_midnight_candle_trio.png",
      "modular-suite/props/sovereign_college/slc_strapped_textbooks.png",
      "modular-suite/props/sovereign_college/slc_student_tea_tray.png",
    ],
    personalities: [
      {
        id: "neat_scholar",
        label: "Tidy Scholar",
        description: "Orderly dorm bed, blotter desk, stacked textbooks, tea tray & Sovereign Navy House crest.",
        orderlinessDelta: 0.14,
        clutterDensityDelta: -0.04,
        preferredAssetIds: [
          "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
          "modular-suite/props/school_courtroom/sch_bare_student_desk.png",
          "modular-suite/props/sovereign_college/slc_bare_student_trunk.png",
          "modular-suite/props/sovereign_college/slc_student_desk_blotter.png",
          "modular-suite/props/sovereign_college/slc_strapped_textbooks.png",
          "modular-suite/props/sovereign_college/slc_student_tea_tray.png",
          "modular-suite/props/harmony_lighting/lgt_table_banker_amber_desk.png",
        ],
        avoidAssetIds: [
          "modular-suite/props/sovereign_college/slc_open_study_trunk.png",
        ],
        preferredPaletteId: "sovereign_navy",
      },
      {
        id: "alchemist_student",
        label: "Alchemist",
        description: "Slate alchemy fume desk, glass distillation coil, glowing mana flasks & midnight brew clutter.",
        orderlinessDelta: -0.14,
        clutterDensityDelta: 0.2,
        preferredAssetIds: [
          "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
          "modular-suite/props/sovereign_college/slc_bare_alchemy_fume_desk.png",
          "modular-suite/props/sovereign_college/slc_glass_distillation_coil.png",
          "modular-suite/props/sovereign_college/slc_mana_flask_rack.png",
          "modular-suite/props/sovereign_college/slc_open_study_trunk.png",
          "modular-suite/props/library_alchemy/arc_glowing_mortar.png",
          "modular-suite/props/harmony_lighting/lgt_table_aether_cyan_desk.png",
        ],
        avoidAssetIds: [
          "modular-suite/props/school_courtroom/sch_bare_student_desk.png",
          "modular-suite/props/sovereign_college/slc_bare_student_trunk.png",
        ],
        preferredPaletteId: "verdigris_sage",
      },
      {
        id: "spell_duelist",
        label: "Spell-Duelist",
        description: "Duelist wand & staff rack, scorched ward shield, duel hourglass & Crimson Scholar House colors.",
        orderlinessDelta: -0.02,
        clutterDensityDelta: 0.08,
        preferredAssetIds: [
          "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
          "modular-suite/props/sovereign_college/slc_duelist_staff_rack.png",
          "modular-suite/props/sovereign_college/slc_scorched_ward_shield.png",
          "modular-suite/props/sovereign_college/slc_duel_timer_hourglass.png",
          "modular-suite/props/sovereign_college/slc_wizard_hat_cloak_stand.png",
          "modular-suite/props/sovereign_college/slc_bare_enchanter_table.png",
        ],
        avoidAssetIds: [
          "modular-suite/props/school_courtroom/sch_bare_student_desk.png",
          "modular-suite/props/sovereign_college/slc_student_tea_tray.png",
        ],
        preferredPaletteId: "crimson_scholar",
      },
      {
        id: "botanist_student",
        label: "Botanist",
        description: "Glowing ley-orchids, potted mandrake, glass bell-jar cloche & hanging ivy planter.",
        orderlinessDelta: -0.05,
        clutterDensityDelta: 0.16,
        preferredAssetIds: [
          "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
          "modular-suite/props/sovereign_college/slc_bare_potting_bench.png",
          "modular-suite/props/sovereign_college/slc_potted_mandrake.png",
          "modular-suite/props/sovereign_college/slc_glowing_ley_orchids.png",
          "modular-suite/props/sovereign_college/slc_bell_jar_cloche.png",
          "modular-suite/props/sovereign_college/slc_hanging_vine_planter.png",
          "modular-suite/props/sovereign_college/slc_terracotta_pot_stack.png",
        ],
        avoidAssetIds: [
          "modular-suite/props/school_courtroom/sch_bare_student_desk.png",
          "modular-suite/props/sovereign_college/slc_wizard_hat_cloak_stand.png",
        ],
        preferredPaletteId: "amber_parchment",
      },
      {
        id: "shared_bunk",
        label: "Shared Bunk",
        description: "Double-decker student bunk, padlock locker bank, open study trunk & late-night snacks.",
        orderlinessDelta: -0.18,
        clutterDensityDelta: 0.18,
        preferredAssetIds: [
          "modular-suite/props/hostel_living/hs_hostel_bunk_bed_colorable.png",
          "modular-suite/props/hostel_living/hs_padlock_locker_bank.png",
          "modular-suite/props/sovereign_college/slc_open_study_trunk.png",
          "modular-suite/props/tavern_clutter/tav_playing_cards.png",
          "modular-suite/props/sovereign_college/slc_student_tea_tray.png",
          "modular-suite/colorable/col_rug_round_braid.png",
        ],
        avoidAssetIds: [
          "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
          "modular-suite/props/sovereign_college/slc_house_runner_rug_col.png",
        ],
        preferredPaletteId: "obsidian_silver",
      },
      {
        id: "astronomer_student",
        label: "Astronomer",
        description: "Window brass ley-telescope, star-chart rack, celestial armillary stand & Astral Violet rug.",
        orderlinessDelta: 0.08,
        clutterDensityDelta: 0.06,
        preferredAssetIds: [
          "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
          "modular-suite/props/sovereign_college/slc_brass_ley_telescope.png",
          "modular-suite/props/sovereign_college/slc_star_chart_rack.png",
          "modular-suite/props/sovereign_college/slc_celestial_armillary_stand.png",
          "modular-suite/props/sovereign_college/slc_glowing_grimoire_stack.png",
          "modular-suite/props/harmony_lighting/lgt_table_aether_violet_lamp.png",
        ],
        avoidAssetIds: [
          "modular-suite/props/sovereign_college/slc_bare_student_trunk.png",
        ],
        preferredPaletteId: "astral_violet",
      },
    ],
  },
  {
    id: "room-prefect-suite",
    label: "Senior Prefect Suite",
    shortLabel: "Prefect Suite",
    category: "academic",
    description: "Noble double bed, scholar desk & bookcase, armchair reading nook, round rug, candelabra & globe.",
    spacing: 1.4,
    minScale: 0.92,
    maxScale: 1.05,
    orderliness: 0.88,
    clutterDensity: 0.56,
    assetIds: [
      "modular-suite/colorable/col_rug_round_noble.png",
      "core-fantasy/colorable/inn_double_bed_colorable.png",
      "core-fantasy/hero/hero_scholar_desk.png",
      "core-fantasy/hero/hero_library_bookcase.png",
      "modular-suite/props/bedroom_home/home_bare_nightstand.png",
      "modular-suite/props/sovereign_college/slc_bare_student_trunk.png",
      "modular-suite/props/sovereign_college/slc_archmage_velvet_chair.png",
      "modular-suite/colorable/col_armchair_noble.png",
      "modular-suite/props/sovereign_college/slc_silver_floor_candelabra.png",
      "modular-suite/props/sovereign_college/slc_wizard_hat_cloak_stand.png",
      "modular-suite/props/sovereign_college/slc_student_desk_blotter.png",
      "modular-suite/props/sovereign_college/slc_glowing_grimoire_stack.png",
      "modular-suite/props/sovereign_college/slc_student_tea_tray.png",
      "modular-suite/props/harmony_lighting/lgt_table_tiffany_sovereign_lamp.png",
    ],
  },
  {
    id: "room-student-lounge",
    label: "Student Common Lounge",
    shortLabel: "Common Lounge",
    category: "living",
    description: "Warm hearth & woven rugs, study settees, bookcases, tea/chess tables with armchairs, tea & cards.",
    spacing: 1.5,
    minScale: 0.92,
    maxScale: 1.06,
    orderliness: 0.78,
    clutterDensity: 0.58,
    assetIds: [
      "modular-suite/colorable/col_rug_rect_woven.png",
      "core-fantasy/hero/hero_tavern_hearth.png",
      "modular-suite/colorable/col_study_settee.png",
      "core-fantasy/hero/hero_library_bookcase.png",
      "modular-suite/props/sovereign_college/slc_bare_noticeboard.png",
      "objects/grand_tea_table.png",
      "core-fantasy/objects/oak_table_round.png",
      "modular-suite/colorable/col_armchair_club.png",
      "modular-suite/props/harmony_lighting/lgt_floor_tiffany_stained_lamp.png",
      "modular-suite/props/sovereign_college/slc_parchment_tube_basket.png",
      "modular-suite/props/sovereign_college/slc_student_tea_tray.png",
      "modular-suite/props/music_theater_tea/tea_chess_board.png",
      "modular-suite/props/sovereign_college/slc_strapped_textbooks.png",
      "modular-suite/props/sovereign_college/slc_pinned_arcane_flyers.png",
      "modular-suite/props/sovereign_college/slc_midnight_candle_trio.png",
    ],
  },
  {
    id: "room-wizard-sanctum",
    label: "Wizard Tower Sanctum",
    shortLabel: "Wizard Sanctum",
    category: "academic",
    description: "Curved arcane bookcases hugging circular walls, enchanter's runic desk, planar map table, glowing crystals & grimoires.",
    spacing: 1.45,
    minScale: 0.92,
    maxScale: 1.06,
    orderliness: 0.86,
    clutterDensity: 0.65,
    assetIds: [
      "modular-suite/props/sovereign_college/slc_arcane_chalk_circle.png",
      "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
      "modular-suite/props/sovereign_college/slc_bare_enchanter_table.png",
      "modular-suite/props/sovereign_college/slc_bare_alchemy_fume_desk.png",
      "modular-suite/props/sovereign_temple/sov_scrying_console.png",
      "modular-suite/props/sovereign_college/slc_bare_planar_map_table.png",
      "modular-suite/props/sovereign_college/slc_ley_tome_lectern.png",
      "modular-suite/props/sovereign_college/slc_archmage_velvet_chair.png",
      "modular-suite/props/sovereign_college/slc_silver_floor_candelabra.png",
      "modular-suite/props/harmony_lighting/lgt_floor_arcane_crystal_stand.png",
      "modular-suite/props/sovereign_college/slc_glowing_grimoire_stack.png",
      "modular-suite/props/sovereign_college/slc_floating_crystal_array.png",
      "modular-suite/props/sovereign_college/slc_glass_distillation_coil.png",
      "modular-suite/props/sovereign_college/slc_mana_flask_rack.png",
      "modular-suite/props/sovereign_college/slc_levitating_scroll_halo.png",
      "modular-suite/props/sovereign_temple/sov_open_ledger_quill.png",
    ],
    personalities: [
      {
        id: "archmage_enchanter",
        label: "Enchanter",
        description: "Curved bookcases, runic enchanter bench, scrying console & levitating spell scrolls.",
        preferredAssetIds: [
          "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
          "modular-suite/props/sovereign_college/slc_bare_enchanter_table.png",
          "modular-suite/props/sovereign_college/slc_floating_crystal_array.png",
          "modular-suite/props/sovereign_college/slc_levitating_scroll_halo.png",
        ],
        preferredPaletteId: "astral_violet",
      },
      {
        id: "ley_alchemist",
        label: "Ley-Alchemist",
        description: "Slate fume workbenches, copper distillation coils & glowing mana potion racks.",
        orderlinessDelta: -0.08,
        clutterDensityDelta: 0.14,
        preferredAssetIds: [
          "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
          "modular-suite/props/sovereign_college/slc_bare_alchemy_fume_desk.png",
          "modular-suite/props/sovereign_college/slc_glass_distillation_coil.png",
          "modular-suite/props/sovereign_college/slc_mana_flask_rack.png",
        ],
        preferredPaletteId: "verdigris_sage",
      },
      {
        id: "planar_cartographer",
        label: "Planar Scholar",
        description: "Planar map table, curved stacks, star-chart rack & ley-tome lectern.",
        orderlinessDelta: 0.06,
        preferredAssetIds: [
          "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
          "modular-suite/props/sovereign_college/slc_bare_planar_map_table.png",
          "modular-suite/props/sovereign_college/slc_star_chart_rack.png",
        ],
        preferredPaletteId: "sovereign_navy",
      },
    ],
  },
  {
    id: "room-astral-observatory",
    label: "Astral Observatory",
    shortLabel: "Observatory",
    category: "academic",
    description: "Circular astral orrery centerpiece, window brass ley-telescope, curved bookcases, star-chart racks & chalk ritual ring.",
    spacing: 1.5,
    minScale: 0.92,
    maxScale: 1.06,
    orderliness: 0.9,
    clutterDensity: 0.56,
    assetIds: [
      "modular-suite/props/sovereign_college/slc_arcane_chalk_circle.png",
      "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
      "modular-suite/props/sovereign_college/slc_brass_ley_telescope.png",
      "modular-suite/props/sovereign_college/slc_star_chart_rack.png",
      "modular-suite/props/sovereign_college/slc_bare_enchanter_table.png",
      "modular-suite/props/sovereign_temple/sov_astral_orrery.png",
      "modular-suite/props/sovereign_college/slc_archmage_velvet_chair.png",
      "modular-suite/props/sovereign_college/slc_celestial_armillary_stand.png",
      "modular-suite/props/sovereign_college/slc_silver_floor_candelabra.png",
      "modular-suite/props/sovereign_college/slc_glowing_grimoire_stack.png",
      "modular-suite/props/sovereign_college/slc_levitating_scroll_halo.png",
      "modular-suite/props/sovereign_college/slc_floating_crystal_array.png",
      "modular-suite/props/library_alchemy/arc_brass_astrolabe.png",
      "modular-suite/props/sovereign_college/slc_student_desk_blotter.png",
    ],
  },
  {
    id: "room-arcane-lecture",
    label: "Arcane Lecture Hall",
    shortLabel: "Lecture Hall",
    category: "academic",
    description: "Slate chalkboard, speaker lectern, rows of student desks with chairs, world map & textbooks.",
    spacing: 1.45,
    minScale: 0.92,
    maxScale: 1.04,
    orderliness: 0.94,
    clutterDensity: 0.52,
    assetIds: [
      "modular-suite/props/school_courtroom/sch_guildhall_rug.png",
      "modular-suite/props/school_courtroom/sch_slate_chalkboard.png",
      "core-fantasy/hero/hero_library_bookcase.png",
      "modular-suite/props/school_courtroom/sch_bare_student_desk.png",
      "modular-suite/props/sovereign_college/slc_ley_tome_lectern.png",
      "modular-suite/colorable/col_dining_chair_oak.png",
      "modular-suite/props/library_alchemy/arc_terrestrial_globe.png",
      "modular-suite/props/sovereign_college/slc_parchment_tube_basket.png",
      "modular-suite/props/sovereign_college/slc_strapped_textbooks.png",
      "modular-suite/props/sovereign_college/slc_student_desk_blotter.png",
      "modular-suite/props/school_courtroom/sch_brass_inkstand.png",
    ],
  },
  {
    id: "room-arcane-greenhouse",
    label: "Arcane Botanical Greenhouse",
    shortLabel: "Greenhouse",
    category: "academic",
    description: "Iron-and-glass planter beds brimming with glowing ley-orchids, mandrakes & bell-jar cloches, potting bench & mist cistern.",
    spacing: 1.45,
    minScale: 0.9,
    maxScale: 1.06,
    orderliness: 0.84,
    clutterDensity: 0.78,
    assetIds: [
      "modular-suite/props/sovereign_college/slc_brass_courtyard_drain.png",
      "modular-suite/props/sovereign_college/slc_bare_potting_bench.png",
      "modular-suite/props/sovereign_college/slc_bare_stone_planter.png",
      "modular-suite/props/sovereign_college/slc_bare_greenhouse_planter.png",
      "modular-suite/props/sovereign_college/slc_mist_watering_cistern.png",
      "modular-suite/props/sovereign_college/slc_hanging_vine_planter.png",
      "modular-suite/props/bedroom_home/home_potted_fern.png",
      "modular-suite/props/sovereign_college/slc_glowing_ley_orchids.png",
      "modular-suite/props/sovereign_college/slc_potted_mandrake.png",
      "modular-suite/props/sovereign_college/slc_bell_jar_cloche.png",
      "modular-suite/props/sovereign_college/slc_terracotta_pot_stack.png",
      "modular-suite/props/flora/flora_tropical_fern.png",
    ],
  },
  {
    id: "room-dueling-pavilion",
    label: "Spell-Dueling Pavilion",
    shortLabel: "Dueling Arena",
    category: "academic",
    description: "Warded dueling circle, judge's scoring lectern w/ hourglass, staff racks, spectator benches, practice targets & cyan braziers.",
    spacing: 1.65,
    minScale: 0.92,
    maxScale: 1.06,
    orderliness: 0.9,
    clutterDensity: 0.48,
    assetIds: [
      "modular-suite/props/sovereign_college/slc_dueling_ward_circle.png",
      "modular-suite/props/sovereign_college/slc_duelist_staff_rack.png",
      "modular-suite/props/sovereign_college/slc_bare_judge_lectern.png",
      "modular-suite/props/sovereign_college/slc_arena_spectator_bench.png",
      "modular-suite/props/sovereign_college/slc_spell_target_dummy.png",
      "modular-suite/props/sovereign_college/slc_arcane_ward_brazier.png",
      "modular-suite/props/sovereign_college/slc_duel_timer_hourglass.png",
      "modular-suite/props/sovereign_college/slc_scorched_ward_shield.png",
      "modular-suite/props/sovereign_college/slc_glowing_grimoire_stack.png",
    ],
  },
  {
    id: "room-owlery-roost",
    label: "Owlery & Familiar Roost",
    shortLabel: "Owlery Roost",
    category: "utility",
    description: "Oak owl perch rails lined with snowy & barn owls, brass owl-post dispatch desk, parchment baskets & wax-sealed letters.",
    spacing: 1.35,
    minScale: 0.9,
    maxScale: 1.05,
    orderliness: 0.74,
    clutterDensity: 0.74,
    assetIds: [
      "modular-suite/props/sovereign_college/slc_bare_owl_perch_rail.png",
      "modular-suite/props/sovereign_college/slc_owl_post_desk.png",
      "modular-suite/props/tavern_clutter/tav_round_bar_stool.png",
      "modular-suite/props/sovereign_college/slc_parchment_tube_basket.png",
      "modular-suite/props/harmony_lighting/lgt_lantern_hooded_iron.png",
      "modular-suite/props/sovereign_college/slc_perched_owls_nest.png",
      "modular-suite/props/post_office/po_tied_letter_stack.png",
      "modular-suite/props/post_office/po_wax_sealed_envelope.png",
      "modular-suite/props/post_office/po_quill_inkwell.png",
      "modular-suite/props/sovereign_college/slc_midnight_candle_trio.png",
    ],
  },
  {
    id: "room-caretaker-shed",
    label: "Caretaker's Ley-Shed",
    shortLabel: "Caretaker Shed",
    category: "utility",
    description: "Ley-wrench & lantern wall rack, repair workbench, mist cistern, storage crates, oak barrels & toolbox.",
    spacing: 1.35,
    minScale: 0.88,
    maxScale: 1.05,
    orderliness: 0.66,
    clutterDensity: 0.68,
    assetIds: [
      "modular-suite/props/sovereign_college/slc_caretaker_tool_rack.png",
      "objects/tool_workbench.png",
      "modular-suite/props/sovereign_college/slc_owl_post_desk.png",
      "modular-suite/props/tavern_clutter/tav_round_bar_stool.png",
      "modular-suite/props/sovereign_college/slc_mist_watering_cistern.png",
      "modular-suite/modular/crate_walnut_iron.png",
      "modular-suite/modular/barrel_oak_closed.png",
      "modular-suite/props/blacksmith/bs_open_toolbox.png",
      "modular-suite/props/blacksmith/bs_tongs_hammer.png",
      "modular-suite/props/harmony_lighting/lgt_lantern_aether_portable.png",
      "modular-suite/props/sovereign_college/slc_terracotta_pot_stack.png",
    ],
  },
  {
    id: "room-ley-courtyard",
    label: "Ley-Line Courtyard / Quad",
    shortLabel: "Ley Courtyard",
    category: "academic",
    defaultLayoutMode: "courtyard_quad",
    description: "Central ley-obelisk & rune ring, radial inward cloister benches, perimeter planters, noticeboards, lampposts, corner trees & fallen birch leaves.",
    spacing: 2.1,
    minScale: 0.9,
    maxScale: 1.08,
    orderliness: 0.86,
    clutterDensity: 0.58,
    assetIds: [
      "modular-suite/props/sovereign_college/slc_ley_conduit_rune_ring.png",
      "modular-suite/props/sovereign_college/slc_bare_ley_obelisk_plinth.png",
      "modular-suite/props/sovereign_college/slc_ley_crystal_spire.png",
      "modular-suite/props/sovereign_college/slc_bare_cloister_bench.png",
      "modular-suite/props/sovereign_college/slc_bare_stone_planter.png",
      "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png",
      "modular-suite/props/sovereign_college/slc_bare_noticeboard.png",
      "modular-suite/props/sovereign_college/slc_pinned_arcane_flyers.png",
      "modular-suite/props/sovereign_college/slc_owl_topiary_statue.png",
      "modular-suite/props/sovereign_college/slc_birch_leaf_scatter.png",
      "modular-suite/props/sovereign_college/slc_brass_courtyard_drain.png",
      "modular-suite/props/sovereign_college/slc_glowing_ley_orchids.png",
      "modular-suite/props/trees_deciduous/tree_birch_silver.png",
      "modular-suite/props/trees_deciduous/tree_autumn_maple_red.png",
    ],
  },
  // ======================== FARMSTEAD, DRYAD FOREST & OASIS ARCHETYPES ========================
  {
    id: "room-pastoral-farmhouse",
    label: "Pastoral Farmhouse Kitchen & Living",
    shortLabel: "Farmhouse",
    category: "living",
    description: "Cast-iron hearth stove, bare pine dining & butcher-block tables, braided oval rug, rocking chair, apple pies, sourdough & milk cans.",
    spacing: 1.4,
    minScale: 0.9,
    maxScale: 1.04,
    orderliness: 0.82,
    clutterDensity: 0.62,
    assetIds: [
      "modular-suite/props/bramblebrook_farm/bf_braided_oval_rug_col.png",
      "modular-suite/props/bramblebrook_farm/bf_cast_iron_hearth_stove.png",
      "modular-suite/props/bramblebrook_farm/bf_pantry_preserves_shelf.png",
      "modular-suite/props/bramblebrook_farm/bf_split_bare_timber_washstand.png",
      "modular-suite/props/bramblebrook_farm/bf_split_bare_pine_dining_table.png",
      "modular-suite/props/bramblebrook_farm/bf_split_bare_butcher_block.png",
      "modular-suite/props/bramblebrook_farm/bf_honey_oak_rocking_chair.png",
      "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
      "modular-suite/props/bramblebrook_farm/bf_split_lattice_apple_pie.png",
      "modular-suite/props/bramblebrook_farm/bf_split_sourdough_bread_board.png",
      "modular-suite/props/bramblebrook_farm/bf_split_stew_pot_steaming.png",
      "modular-suite/props/bramblebrook_farm/bf_split_waxed_cheddar_wheel.png",
      "modular-suite/props/bramblebrook_farm/bf_tin_milk_cans_trio.png",
      "modular-suite/props/bramblebrook_farm/bf_dried_corn_garlic_braids.png",
    ],
  },
  {
    id: "room-timber-barn",
    label: "Timber Barn & Gristmill Floor",
    shortLabel: "Timber Barn",
    category: "utility",
    description: "Stacked hay bales, feed troughs, open flour sacks, cider barrels, apple baskets, sawhorse & milk cans for rustic farm barns.",
    spacing: 1.55,
    minScale: 0.9,
    maxScale: 1.06,
    orderliness: 0.64,
    clutterDensity: 0.58,
    assetIds: [
      "modular-suite/props/bramblebrook_farm/bf_stacked_hay_bale_mound.png",
      "modular-suite/props/bramblebrook_farm/bf_wooden_feed_trough.png",
      "modular-suite/props/bramblebrook_farm/bf_split_open_flour_sacks.png",
      "modular-suite/props/bramblebrook_farm/bf_open_apple_cider_barrel.png",
      "modular-suite/props/bramblebrook_farm/bf_split_apple_harvest_basket.png",
      "modular-suite/props/bramblebrook_farm/bf_split_timber_sawhorse.png",
      "modular-suite/props/bramblebrook_farm/bf_wheat_sheaf_bundle.png",
      "modular-suite/props/bramblebrook_farm/bf_tin_milk_cans_trio.png",
      "modular-suite/props/bramblebrook_farm/bf_sleeping_barn_cat.png",
    ],
  },
  {
    id: "room-dryad-glade",
    label: "Dryad Fey Glade & Shrine",
    shortLabel: "Dryad Glade",
    category: "living",
    defaultLayoutMode: "organic",
    description: "Glowing toadstools, velvet-moss boulders, fern glowberry bushes, wisp blossoms, fallen cherry petals, silver lotuses & fey butterflies.",
    spacing: 1.75,
    minScale: 0.88,
    maxScale: 1.12,
    orderliness: 0.42,
    clutterDensity: 0.65,
    assetIds: [
      "modular-suite/props/dryad_forest/df_violet_biolum_mushrooms.png",
      "modular-suite/props/dryad_forest/df_glowberry_fern_bush.png",
      "modular-suite/props/dryad_forest/df_floating_wisp_blossoms.png",
      "modular-suite/props/dryad_forest/df_fallen_cherry_petal_drift.png",
      "modular-suite/props/dryad_forest/df_luminous_fey_butterflies.png",
      "modular-suite/props/dryad_forest/df_velvet_moss_forest_boulder.png",
      "modular-suite/props/dryad_forest/df_split_aqua_quartz_cluster.png",
      "modular-suite/props/dryad_forest/df_dewdrop_crystal_pedestal.png",
    ],
  },
  {
    id: "room-canopy-treehouse",
    label: "Sylvan Canopy Treehouse Bower",
    shortLabel: "Treehouse",
    category: "living",
    description: "Woven willow dryad bed, petal floor mat, bare curved living-wood desk, root armchair, sylvan harp, toadstool stool & glowing fey elixirs.",
    spacing: 1.38,
    minScale: 0.9,
    maxScale: 1.04,
    orderliness: 0.78,
    clutterDensity: 0.58,
    assetIds: [
      "modular-suite/props/dryad_forest/df_woven_petal_rug_col.png",
      "modular-suite/props/dryad_forest/df_willow_petal_bed_col.png",
      "modular-suite/props/dryad_forest/df_split_bare_living_wood_desk.png",
      "modular-suite/props/dryad_forest/df_root_cushioned_chair_col.png",
      "modular-suite/props/dryad_forest/df_split_toadstool_musician_stool.png",
      "modular-suite/props/dryad_forest/df_split_silver_antler_harp.png",
      "modular-suite/props/dryad_forest/df_split_fey_herbal_mortar.png",
      "modular-suite/props/dryad_forest/df_split_leaf_parchment_scroll.png",
      "modular-suite/props/dryad_forest/df_split_glowing_elixir_vials.png",
      "modular-suite/props/dryad_forest/df_firefly_glass_orb_lantern.png",
      "modular-suite/props/dryad_forest/df_split_birch_bark_scrolls.png",
    ],
  },
  {
    id: "room-oasis-bazaar",
    label: "Sunspire Oasis Bazaar & Tea Court",
    shortLabel: "Oasis Bazaar",
    category: "living",
    description: "Ornate Persian rugs, plush caravanserai divans, bare cedar bazaar tables & octagonal brass tea tables, spice baskets, lamps, teapots & lanterns.",
    spacing: 1.45,
    minScale: 0.9,
    maxScale: 1.05,
    orderliness: 0.8,
    clutterDensity: 0.64,
    assetIds: [
      "modular-suite/props/sunspire_oasis/so_ornate_persian_rug_col.png",
      "modular-suite/props/sunspire_oasis/so_caravanserai_divan_col.png",
      "modular-suite/props/sunspire_oasis/so_split_bare_cedar_bazaar_table.png",
      "modular-suite/props/sunspire_oasis/so_split_bare_octagonal_tea_table.png",
      "modular-suite/props/sunspire_oasis/so_split_single_floor_cushion_col.png",
      "modular-suite/props/sunspire_oasis/so_ornate_brass_hookah_mat.png",
      "modular-suite/props/sunspire_oasis/so_split_saffron_spice_basket.png",
      "modular-suite/props/sunspire_oasis/so_split_sumac_spice_basket.png",
      "modular-suite/props/sunspire_oasis/so_split_brass_genie_oil_lamp.png",
      "modular-suite/props/sunspire_oasis/so_split_moroccan_copper_teapot.png",
      "modular-suite/props/sunspire_oasis/so_split_mint_tea_glasses_set.png",
      "modular-suite/props/sunspire_oasis/so_split_jewel_perfume_vials.png",
      "modular-suite/props/sunspire_oasis/so_terracotta_amphorae_cluster.png",
      "modular-suite/props/sunspire_oasis/so_pierced_moroccan_lantern.png",
    ],
  },
  {
    id: "room-djinn-vault",
    label: "Sunken Djinn Treasury & Vault",
    shortLabel: "Djinn Vault",
    category: "utility",
    description: "Palace carpet runners, lapis-inlaid pillars, gilded treasure chests, glowing cyan djinn-fire urns, brass genie lamps, gold dinars & jeweled goblets.",
    spacing: 1.55,
    minScale: 0.9,
    maxScale: 1.06,
    orderliness: 0.82,
    clutterDensity: 0.56,
    assetIds: [
      "modular-suite/props/sunspire_oasis/so_palace_runner_carpet_col.png",
      "modular-suite/props/sunspire_oasis/so_gilded_treasure_chest_open.png",
      "modular-suite/props/sunspire_oasis/so_inlaid_writing_chest.png",
      "modular-suite/props/sunspire_oasis/so_glowing_djinn_fire_urn.png",
      "modular-suite/props/sunspire_oasis/so_tripod_fire_brazier.png",
      "modular-suite/props/sunspire_oasis/so_jeweled_golden_ewer_goblets.png",
      "modular-suite/props/sunspire_oasis/so_split_gold_dinar_coin_piles.png",
      "modular-suite/props/sunspire_oasis/so_split_brass_genie_oil_lamp.png",
      "modular-suite/props/sunspire_oasis/so_rolled_carpet_stack.png",
      "modular-suite/props/sunspire_oasis/so_terracotta_amphorae_cluster.png",
    ],
  },
];

export type SiblingZoneSummary = Pick<
  ScatterZone,
  "id" | "roomArchetypeId" | "roomPersonality" | "colorPaletteId" | "placements"
>;

export function resolveEffectivePersonality(
  zone: Pick<ScatterZone, "roomArchetypeId" | "roomPersonality" | "seed">,
  siblingZones?: SiblingZoneSummary[],
): RoomPersonalityDef | undefined {
  if (!zone.roomArchetypeId) return undefined;
  const arch = ROOM_ARCHETYPES.find((a) => a.id === zone.roomArchetypeId);
  if (!arch?.personalities || arch.personalities.length === 0) return undefined;

  if (zone.roomPersonality && zone.roomPersonality !== "auto") {
    const exact = arch.personalities.find((p) => p.id === zone.roomPersonality);
    if (exact) return exact;
  }

  // Count how many siblings with the same archetype already picked each personality
  const sameArchetypeSiblings = (siblingZones ?? []).filter(
    (s) => s.roomArchetypeId === zone.roomArchetypeId,
  );
  const usedIds = new Set<string>();
  for (const s of sameArchetypeSiblings) {
    if (s.roomPersonality && s.roomPersonality !== "auto") {
      usedIds.add(s.roomPersonality);
    }
  }
  // Pick first unused personality if available, else cycle cleanly by sibling count + seed
  const unused = arch.personalities.filter((p) => !usedIds.has(p.id));
  if (unused.length > 0) {
    const idx = sameArchetypeSiblings.length > 0 ? 0 : Math.abs(zone.seed || 0) % unused.length;
    return unused[idx];
  }
  const idx = (sameArchetypeSiblings.length + Math.abs(zone.seed || 0)) % arch.personalities.length;
  return arch.personalities[idx];
}

export function resolveEffectivePalette(
  zone: Pick<ScatterZone, "colorPaletteId" | "seed" | "roomArchetypeId">,
  siblingZones?: SiblingZoneSummary[],
  personality?: RoomPersonalityDef,
): ScatterColorPaletteDef {
  if (zone.colorPaletteId && zone.colorPaletteId !== "auto") {
    const exact = SCATTER_COLOR_PALETTES.find((p) => p.id === zone.colorPaletteId);
    if (exact) return exact;
  }

  // Prioritize avoiding palettes already taken by same-archetype sibling rooms (e.g. 6 adjacent Dorms)
  const relevantSiblings = zone.roomArchetypeId
    ? (siblingZones ?? []).filter((s) => s.roomArchetypeId === zone.roomArchetypeId)
    : siblingZones ?? [];
  const usedPalettes = new Set<string>();
  for (const s of relevantSiblings) {
    if (s.colorPaletteId && s.colorPaletteId !== "auto") {
      usedPalettes.add(s.colorPaletteId);
    }
  }

  if (personality?.preferredPaletteId && !usedPalettes.has(personality.preferredPaletteId)) {
    const pref = SCATTER_COLOR_PALETTES.find((p) => p.id === personality.preferredPaletteId);
    if (pref) return pref;
  }

  const unused = SCATTER_COLOR_PALETTES.filter((p) => !usedPalettes.has(p.id));
  if (unused.length > 0) {
    return unused[Math.abs(zone.seed || 0) % unused.length];
  }
  return SCATTER_COLOR_PALETTES[Math.abs(zone.seed || 0) % SCATTER_COLOR_PALETTES.length];
}

// ---------------------------------------------------------------------------
// Oriented Bounding Box (OBB) 2D SAT Geometry Helpers
// ---------------------------------------------------------------------------

export interface OrientedBox {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  rotRad: number;
}

function getObbAxesAndCorners(b: OrientedBox, pad = 0) {
  const c = Math.cos(b.rotRad);
  const s = Math.sin(b.rotRad);
  const ux = c;
  const uy = s;
  const vx = -s;
  const vy = c;
  const hw = Math.max(0.05, b.halfW + pad);
  const hh = Math.max(0.05, b.halfH + pad);
  const corners: Point2D[] = [
    { x: b.cx + ux * hw + vx * hh, y: b.cy + uy * hw + vy * hh },
    { x: b.cx - ux * hw + vx * hh, y: b.cy - uy * hw + vy * hh },
    { x: b.cx - ux * hw - vx * hh, y: b.cy - uy * hw - vy * hh },
    { x: b.cx + ux * hw - vx * hh, y: b.cy + uy * hw - vy * hh },
  ];
  return { ux, uy, vx, vy, corners };
}

export function obbIntersectsObb(a: OrientedBox, b: OrientedBox, pad = 0): boolean {
  const rA = Math.hypot(a.halfW + pad, a.halfH + pad);
  const rB = Math.hypot(b.halfW, b.halfH);
  const dx = a.cx - b.cx;
  const dy = a.cy - b.cy;
  if (dx * dx + dy * dy > (rA + rB) * (rA + rB)) return false;

  const ga = getObbAxesAndCorners(a, pad);
  const gb = getObbAxesAndCorners(b, 0);
  const axes: Array<[number, number]> = [
    [ga.ux, ga.uy],
    [ga.vx, ga.vy],
    [gb.ux, gb.uy],
    [gb.vx, gb.vy],
  ];

  for (const [ax, ay] of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    for (const p of ga.corners) {
      const proj = p.x * ax + p.y * ay;
      if (proj < minA) minA = proj;
      if (proj > maxA) maxA = proj;
    }
    let minB = Infinity;
    let maxB = -Infinity;
    for (const p of gb.corners) {
      const proj = p.x * ax + p.y * ay;
      if (proj < minB) minB = proj;
      if (proj > maxB) maxB = proj;
    }
    if (maxA <= minB || maxB <= minA) return false;
  }
  return true;
}

export function obbInsidePolygon(b: OrientedBox, poly: Point2D[], inset = 0): boolean {
  if (!pointInPolygon({ x: b.cx, y: b.cy }, poly)) return false;
  const { corners } = getObbAxesAndCorners(b, -inset);
  for (const p of corners) {
    if (!pointInPolygon(p, poly)) return false;
  }
  return true;
}

/** Minimum Euclidean distance between a 2D line segment and an OBB (0 if intersecting). */
export function distanceSegmentToObb(a: Point2D, b: Point2D, box: OrientedBox): number {
  const cos = Math.cos(-box.rotRad);
  const sin = Math.sin(-box.rotRad);
  const toLocal = (p: Point2D): Point2D => {
    const rx = p.x - box.cx;
    const ry = p.y - box.cy;
    return { x: rx * cos - ry * sin, y: rx * sin + ry * cos };
  };
  const la = toLocal(a);
  const lb = toLocal(b);

  let best = Infinity;
  const checks = 5;
  for (let i = 0; i <= checks; i++) {
    const t = i / checks;
    const px = la.x + (lb.x - la.x) * t;
    const py = la.y + (lb.y - la.y) * t;
    const dx = Math.max(0, Math.abs(px) - box.halfW);
    const dy = Math.max(0, Math.abs(py) - box.halfH);
    const d = Math.hypot(dx, dy);
    if (d < best) best = d;
    if (best <= 1e-4) return 0;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Room Topology Analysis + Curved Wall Arc-Bridging (Pass 0)
// ---------------------------------------------------------------------------

export interface RoomWallSpan {
  a: Point2D;
  b: Point2D;
  len: number;
  tx: number;
  ty: number;
  nx: number; // inward unit normal into zone.polygon
  ny: number;
  normalAngle: number;
  tangentAngle: number;
  thickness: number;
}

export interface WallArcChain {
  spanIndices: number[];
  spans: RoomWallSpan[];
  cumLen: number[];
  totalLen: number;
  isCurved: boolean;
  isClosedLoop: boolean;
  estimatedRadius: number;
}

interface RoomCorner {
  x: number;
  y: number;
  bx: number; // inward bisector unit vector
  by: number;
  bisectorAngle: number;
  wallThickness: number;
}

interface DoorZone {
  portal: PortalNode;
  strictBox: OrientedBox;
  swingBox: OrientedBox;
  landingPt: Point2D;
}

interface WindowSpan {
  x: number;
  y: number;
  halfWidth: number;
}

export interface RoomLayoutTopology {
  centroid: Point2D;
  area: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  dominantAxisRad: number;
  wallSpans: RoomWallSpan[];
  wallArcChains: WallArcChain[];
  corners: RoomCorner[];
  doorZones: DoorZone[];
  windowSpans: WindowSpan[];
  walkways: Array<[Point2D, Point2D]>;
}

function computePolygonAreaAndCentroid(poly: Point2D[]): { area: number; centroid: Point2D } {
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = a.x * b.y - b.x * a.y;
    area2 += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  const area = Math.abs(area2) * 0.5;
  if (Math.abs(area2) < 1e-6) {
    const sx = poly.reduce((s, p) => s + p.x, 0) / Math.max(1, poly.length);
    const sy = poly.reduce((s, p) => s + p.y, 0) / Math.max(1, poly.length);
    return { area: Math.max(1, area), centroid: { x: sx, y: sy } };
  }
  return {
    area,
    centroid: { x: cx / (3 * area2), y: cy / (3 * area2) },
  };
}

function pointNearPolygonEdges(pt: Point2D, poly: Point2D[], maxDist: number): boolean {
  for (let i = 0; i < poly.length; i++) {
    const d = distanceToSegment(pt, poly[i], poly[(i + 1) % poly.length]).dist;
    if (d <= maxDist) return true;
  }
  return false;
}

/**
 * Merges consecutive wall chords that meet smoothly (< 38° bend, e.g. circular Wizard Tower walls
 * or curved bays) into continuous `WallArcChain` runs so wide furniture (`1.6–2.4 sq`) snaps flush
 * along curved walls rather than being rejected by short tessellated chord lengths.
 */
export function mergeCurvedWallChains(wallSpans: RoomWallSpan[]): WallArcChain[] {
  const n = wallSpans.length;
  if (n === 0) return [];

  const smoothCosThresh = Math.cos((38 * Math.PI) / 180); // ~0.788
  const joinDistTol = 0.25;

  const nextOf = new Array<number>(n).fill(-1);
  const prevOf = new Array<number>(n).fill(-1);

  for (let i = 0; i < n; i++) {
    const s1 = wallSpans[i];
    let bestJ = -1;
    let bestDot = smoothCosThresh;
    for (let j = 0; j < n; j++) {
      if (i === j || prevOf[j] !== -1) continue;
      const s2 = wallSpans[j];
      const d = Math.hypot(s1.b.x - s2.a.x, s1.b.y - s2.a.y);
      if (d > joinDistTol) continue;
      const dotT = s1.tx * s2.tx + s1.ty * s2.ty;
      const dotN = s1.nx * s2.nx + s1.ny * s2.ny;
      if (dotT >= bestDot && dotN >= smoothCosThresh) {
        bestDot = dotT;
        bestJ = j;
      }
    }
    if (bestJ >= 0) {
      nextOf[i] = bestJ;
      prevOf[bestJ] = i;
    }
  }

  const visited = new Uint8Array(n);
  const chains: WallArcChain[] = [];

  const emitChain = (startIdx: number, closedLoop: boolean) => {
    const spanIndices: number[] = [];
    const spans: RoomWallSpan[] = [];
    const cumLen: number[] = [0];
    let cur = startIdx;
    let totalLen = 0;
    let totalBend = 0;

    while (cur >= 0 && !visited[cur]) {
      visited[cur] = 1;
      const sp = wallSpans[cur];
      if (spans.length > 0) {
        const prev = spans[spans.length - 1];
        const dot = Math.max(-1, Math.min(1, prev.tx * sp.tx + prev.ty * sp.ty));
        totalBend += Math.acos(dot);
      }
      spanIndices.push(cur);
      spans.push(sp);
      totalLen += sp.len;
      cumLen.push(totalLen);
      cur = nextOf[cur];
    }

    if (closedLoop && spans.length >= 2) {
      const last = spans[spans.length - 1];
      const first = spans[0];
      const dot = Math.max(-1, Math.min(1, last.tx * first.tx + last.ty * first.ty));
      totalBend += Math.acos(dot);
    }

    const isCurved = spans.length >= 2 && totalBend > 0.18;
    const estimatedRadius = isCurved && totalBend > 0.15 ? totalLen / totalBend : Infinity;

    chains.push({
      spanIndices,
      spans,
      cumLen,
      totalLen,
      isCurved,
      isClosedLoop: closedLoop,
      estimatedRadius,
    });
  };

  // Emit open chains first (starting from heads with no predecessor)
  for (let i = 0; i < n; i++) {
    if (!visited[i] && prevOf[i] === -1) {
      emitChain(i, false);
    }
  }
  // Emit closed smooth loops (e.g. circular Wizard Tower!)
  for (let i = 0; i < n; i++) {
    if (!visited[i]) {
      emitChain(i, true);
    }
  }

  return chains;
}

function sampleWallArcChain(
  chain: WallArcChain,
  arcDist: number,
): {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  normalAngle: number;
  thickness: number;
  localIdx: number;
} {
  const clamped = Math.max(0, Math.min(chain.totalLen, arcDist));
  let idx = 0;
  while (idx < chain.spans.length - 1 && chain.cumLen[idx + 1] < clamped) {
    idx++;
  }
  const sp = chain.spans[idx];
  const localDist = Math.max(0, Math.min(sp.len, clamped - chain.cumLen[idx]));
  const x = sp.a.x + sp.tx * localDist;
  const y = sp.a.y + sp.ty * localDist;

  // For smooth curved chains, blend normal gently with adjacent span near joints for silky furniture tangents
  let nx = sp.nx;
  let ny = sp.ny;
  let tx = sp.tx;
  let ty = sp.ty;
  if (chain.isCurved && chain.spans.length >= 2) {
    const tFrac = sp.len > 1e-4 ? localDist / sp.len : 0.5;
    if (tFrac < 0.35 && (idx > 0 || chain.isClosedLoop)) {
      const prev = chain.spans[(idx - 1 + chain.spans.length) % chain.spans.length];
      const w = (0.35 - tFrac) / 0.7;
      nx = sp.nx * (1 - w) + prev.nx * w;
      ny = sp.ny * (1 - w) + prev.ny * w;
      tx = sp.tx * (1 - w) + prev.tx * w;
      ty = sp.ty * (1 - w) + prev.ty * w;
    } else if (tFrac > 0.65 && (idx < chain.spans.length - 1 || chain.isClosedLoop)) {
      const next = chain.spans[(idx + 1) % chain.spans.length];
      const w = (tFrac - 0.65) / 0.7;
      nx = sp.nx * (1 - w) + next.nx * w;
      ny = sp.ny * (1 - w) + next.ny * w;
      tx = sp.tx * (1 - w) + next.tx * w;
      ty = sp.ty * (1 - w) + next.ty * w;
    }
    const nLen = Math.hypot(nx, ny) || 1;
    const tLen = Math.hypot(tx, ty) || 1;
    nx /= nLen;
    ny /= nLen;
    tx /= tLen;
    ty /= tLen;
  }

  return {
    x,
    y,
    tx,
    ty,
    nx,
    ny,
    normalAngle: Math.atan2(ny, nx),
    thickness: sp.thickness,
    localIdx: idx,
  };
}

export function analyzeRoomTopology(
  polygon: Point2D[],
  walls: WallSegment[],
  portals: PortalNode[],
): RoomLayoutTopology {
  const { area, centroid } = computePolygonAreaAndCentroid(polygon);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of polygon) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  const wallSpans: RoomWallSpan[] = [];
  const pushSpanIfInward = (a: Point2D, b: Point2D, thickness: number) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.25) return;
    const tx = dx / len;
    const ty = dy / len;
    const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
    const probeDist = Math.max(0.22, thickness * 0.5 + 0.14);
    const n1 = { x: -ty, y: tx };
    const n2 = { x: ty, y: -tx };
    const in1 = pointInPolygon({ x: mid.x + n1.x * probeDist, y: mid.y + n1.y * probeDist }, polygon);
    const in2 = pointInPolygon({ x: mid.x + n2.x * probeDist, y: mid.y + n2.y * probeDist }, polygon);
    const tangentAngle = Math.atan2(ty, tx);
    if (in1) {
      wallSpans.push({
        a,
        b,
        len,
        tx,
        ty,
        nx: n1.x,
        ny: n1.y,
        normalAngle: Math.atan2(n1.y, n1.x),
        tangentAngle,
        thickness,
      });
    }
    if (in2) {
      wallSpans.push({
        a: b,
        b: a,
        len,
        tx: -tx,
        ty: -ty,
        nx: n2.x,
        ny: n2.y,
        normalAngle: Math.atan2(n2.y, n2.x),
        tangentAngle: normalizeAngleRad(tangentAngle + Math.PI),
        thickness,
      });
    }
  };

  for (const w of walls) {
    if (w.points.length < 2) continue;
    const pts = sampleWallPoints(w, 8);
    const segCount = w.closed ? pts.length : pts.length - 1;
    const prox = Math.max(0.85, w.thicknessCells + 0.55);
    for (let i = 0; i < segCount; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
      if (
        pointInPolygon(mid, polygon) ||
        pointNearPolygonEdges(mid, polygon, prox) ||
        pointNearPolygonEdges(a, polygon, prox) ||
        pointNearPolygonEdges(b, polygon, prox)
      ) {
        pushSpanIfInward(a, b, w.thicknessCells || 0.28);
      }
    }
  }

  if (wallSpans.length === 0 && polygon.length >= 3) {
    for (let i = 0; i < polygon.length; i++) {
      pushSpanIfInward(polygon[i], polygon[(i + 1) % polygon.length], 0.16);
    }
  }

  const wallArcChains = mergeCurvedWallChains(wallSpans);

  let sumCos2 = 0;
  let sumSin2 = 0;
  for (const sp of wallSpans) {
    sumCos2 += sp.len * Math.cos(sp.tangentAngle * 2);
    sumSin2 += sp.len * Math.sin(sp.tangentAngle * 2);
  }
  const dominantAxisRad =
    Math.hypot(sumCos2, sumSin2) > 1e-4 ? normalizeAngleRad(0.5 * Math.atan2(sumSin2, sumCos2)) : 0;

  // Detect interior wall corners (adjacent spans whose normals meet at ~50°..140°)
  const corners: RoomCorner[] = [];
  for (let i = 0; i < wallSpans.length; i++) {
    const s1 = wallSpans[i];
    for (let j = i + 1; j < wallSpans.length; j++) {
      const s2 = wallSpans[j];
      const pairs: Array<[Point2D, Point2D]> = [
        [s1.a, s2.a],
        [s1.a, s2.b],
        [s1.b, s2.a],
        [s1.b, s2.b],
      ];
      let shared: Point2D | null = null;
      for (const [p1, p2] of pairs) {
        if (Math.hypot(p1.x - p2.x, p1.y - p2.y) <= 0.35) {
          shared = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
          break;
        }
      }
      if (!shared) continue;
      const dot = s1.nx * s2.nx + s1.ny * s2.ny;
      if (dot > 0.72 || dot < -0.72) continue;
      const bxRaw = s1.nx + s2.nx;
      const byRaw = s1.ny + s2.ny;
      const bLen = Math.hypot(bxRaw, byRaw);
      if (bLen < 0.2) continue;
      const bx = bxRaw / bLen;
      const by = byRaw / bLen;
      const probe = { x: shared.x + bx * 0.55, y: shared.y + by * 0.55 };
      if (!pointInPolygon(probe, polygon)) continue;
      if (corners.some((c) => Math.hypot(c.x - shared!.x, c.y - shared!.y) < 0.7)) continue;
      corners.push({
        x: shared.x,
        y: shared.y,
        bx,
        by,
        bisectorAngle: Math.atan2(by, bx),
        wallThickness: Math.max(s1.thickness, s2.thickness),
      });
    }
  }

  // Fallback corners from polygon vertices if curved/open courtyard has few sharp wall corners
  if (corners.length === 0 && polygon.length >= 4 && polygon.length <= 12) {
    for (let i = 0; i < polygon.length; i++) {
      const prev = polygon[(i - 1 + polygon.length) % polygon.length];
      const curr = polygon[i];
      const next = polygon[(i + 1) % polygon.length];
      const dx1 = curr.x - prev.x;
      const dy1 = curr.y - prev.y;
      const l1 = Math.hypot(dx1, dy1) || 1;
      const dx2 = next.x - curr.x;
      const dy2 = next.y - curr.y;
      const l2 = Math.hypot(dx2, dy2) || 1;
      const dot = (dx1 * dx2 + dy1 * dy2) / (l1 * l2);
      if (dot > 0.65) continue;
      const toCx = centroid.x - curr.x;
      const toCy = centroid.y - curr.y;
      const toLen = Math.hypot(toCx, toCy) || 1;
      const bx = toCx / toLen;
      const by = toCy / toLen;
      if (!pointInPolygon({ x: curr.x + bx * 0.6, y: curr.y + by * 0.6 }, polygon)) continue;
      corners.push({
        x: curr.x,
        y: curr.y,
        bx,
        by,
        bisectorAngle: Math.atan2(by, bx),
        wallThickness: 0.25,
      });
    }
  }

  const doorZones: DoorZone[] = [];
  const windowSpans: WindowSpan[] = [];
  for (const p of portals) {
    const nearRoom =
      pointInPolygon({ x: p.x, y: p.y }, polygon) || pointNearPolygonEdges({ x: p.x, y: p.y }, polygon, 1.15);
    if (!nearRoom) continue;

    if (p.kind === "window") {
      windowSpans.push({ x: p.x, y: p.y, halfWidth: p.widthCells * 0.5 + 0.25 });
      continue;
    }

    const pnx1 = -Math.sin(p.rotationRad);
    const pny1 = Math.cos(p.rotationRad);
    const in1 = pointInPolygon({ x: p.x + pnx1 * 0.65, y: p.y + pny1 * 0.65 }, polygon);
    const in2 = pointInPolygon({ x: p.x - pnx1 * 0.65, y: p.y - pny1 * 0.65 }, polygon);
    let inX = pnx1;
    let inY = pny1;
    if (!in1 && in2) {
      inX = -pnx1;
      inY = -pny1;
    } else if (!in1 && !in2) {
      const toCx = centroid.x - p.x;
      const toCy = centroid.y - p.y;
      if (toCx * pnx1 + toCy * pny1 < 0) {
        inX = -pnx1;
        inY = -pny1;
      }
    }

    const strictDepth = Math.max(1.55, p.widthCells + 0.55);
    const swingDepth = Math.max(1.15, p.widthCells + 0.2);
    const strictBox: OrientedBox = {
      cx: p.x + inX * (strictDepth * 0.45),
      cy: p.y + inY * (strictDepth * 0.45),
      halfW: p.widthCells * 0.5 + 0.35,
      halfH: strictDepth * 0.55,
      rotRad: p.rotationRad,
    };
    const swingBox: OrientedBox = {
      cx: p.x + inX * (swingDepth * 0.4),
      cy: p.y + inY * (swingDepth * 0.4),
      halfW: p.widthCells * 0.5 + 0.2,
      halfH: swingDepth * 0.5,
      rotRad: p.rotationRad,
    };
    const landingPt = { x: p.x + inX * 1.15, y: p.y + inY * 1.15 };
    doorZones.push({ portal: p, strictBox, swingBox, landingPt });
  }

  const walkways: Array<[Point2D, Point2D]> = [];
  if (doorZones.length >= 2) {
    const n = doorZones.length;
    const visited = new Set<number>([0]);
    while (visited.size < n) {
      let bestU = -1;
      let bestV = -1;
      let bestDist = Infinity;
      for (const u of visited) {
        for (let v = 0; v < n; v++) {
          if (visited.has(v)) continue;
          const d = Math.hypot(
            doorZones[u].landingPt.x - doorZones[v].landingPt.x,
            doorZones[u].landingPt.y - doorZones[v].landingPt.y,
          );
          if (d < bestDist) {
            bestDist = d;
            bestU = u;
            bestV = v;
          }
        }
      }
      if (bestU < 0 || bestV < 0) break;
      visited.add(bestV);
      const a = doorZones[bestU].landingPt;
      const b = doorZones[bestV].landingPt;
      const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
      if (pointInPolygon(mid, polygon) || !pointInPolygon(centroid, polygon)) {
        walkways.push([a, b]);
      } else {
        walkways.push([a, centroid], [centroid, b]);
      }
    }
  } else if (doorZones.length === 1 && pointInPolygon(centroid, polygon)) {
    const a = doorZones[0].landingPt;
    const dx = centroid.x - a.x;
    const dy = centroid.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.35) {
      const reach = Math.min(len * 0.65, 2.0);
      walkways.push([a, { x: a.x + (dx / len) * reach, y: a.y + (dy / len) * reach }]);
    }
  }

  return {
    centroid,
    area,
    minX,
    minY,
    maxX,
    maxY,
    dominantAxisRad,
    wallSpans,
    wallArcChains,
    corners,
    doorZones,
    windowSpans,
    walkways,
  };
}

// ---------------------------------------------------------------------------
// Smart Scatter v2 Multi-Pass Architectural & Courtyard Solver
// ---------------------------------------------------------------------------

export interface SmartScatterContext {
  walls: WallSegment[];
  paths: SplinePath[];
  portals?: PortalNode[];
  objects?: ObjectStamp[];
  waterRegions?: Array<{
    points: Point2D[];
    shape?: "polygon" | "river";
    widthCells?: number;
    curved?: boolean;
    segmentCurves?: Array<number | null>;
    cutouts?: Point2D[][];
  }>;
  assetById?: Map<string, VaultAsset>;
  placementOverrides?: Record<string, Partial<AssetPlacementProfile>>;
  /** Same-floor sibling ScatterZones used for automatic personality, palette & prop anti-repetition */
  siblingZones?: SiblingZoneSummary[];
}

interface ResolvedPropCandidate {
  assetId: string;
  asset?: VaultAsset;
  profile: AssetPlacementProfile;
  footprint: { widthCells: number; heightCells: number };
  colorable: boolean;
}

interface SurfaceHost {
  box: OrientedBox;
  zOrder: number;
  hostAssetId?: string;
}

function shuffled<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeFallbackAsset(assetId: string): VaultAsset {
  const leaf = assetId.split("/").pop()?.replace(/\.[^.]+$/, "") ?? assetId;
  return {
    id: assetId,
    sourceId: "fallback",
    sourceName: "Fallback",
    sourceKind: "dcpack",
    internalPath: assetId,
    url: "",
    thumbUrl: "",
    displayName: leaf.replace(/[_-]+/g, " "),
    category: "object",
    widthPx: 256,
    heightPx: 256,
    defaultPpi: 256,
    drawMode: isColorableScatterAsset(assetId) ? "dd_red" : "normal",
    dominantHex: "#808080",
    castsShadow: true,
    isFavorite: false,
    tags: leaf.split(/[_-]+/),
  };
}

export function generateSmartScatterPlacements(
  zone: Pick<
    ScatterZone,
    | "polygon"
    | "assetIds"
    | "seed"
    | "minSpacingCells"
    | "minScale"
    | "maxScale"
    | "avoidWalls"
    | "avoidPaths"
    | "avoidWater"
    | "avoidObjects"
    | "layoutMode"
    | "roomArchetypeId"
    | "roomPersonality"
    | "colorPaletteId"
    | "orderliness"
    | "clutterDensity"
    | "respectDoorsAndWindows"
    | "pairSeating"
    | "dressSurfaces"
  >,
  ctx: SmartScatterContext,
): ScatterPlacement[] {
  if (zone.polygon.length < 3 || zone.assetIds.length === 0) return [];
  const mode: ScatterLayoutMode = zone.layoutMode ?? "organic";
  const portals = ctx.portals ?? [];
  const objects = ctx.objects ?? [];
  const waterRegions = ctx.waterRegions ?? [];

  if (mode === "organic") {
    const raw = generateScatterPlacements(zone, ctx.walls, ctx.paths, portals, objects, waterRegions);
    return raw.map((pl) => {
      const meta = ctx.assetById?.get(pl.assetId);
      const fp = getAssetNaturalFootprint(meta);
      return {
        ...pl,
        widthCells: Math.round(fp.widthCells * pl.scale * 1000) / 1000,
        heightCells: Math.round(fp.heightCells * pl.scale * 1000) / 1000,
        zOrder: meta?.castsShadow === false ? 9 : 14,
        castsShadow: meta?.castsShadow !== false,
        role: "free_organic" as const,
      };
    });
  }

  // Resolve sibling-aware Personality & House Color Palette
  const personality = resolveEffectivePersonality(zone, ctx.siblingZones);
  const palette = resolveEffectivePalette(zone, ctx.siblingZones, personality);
  const preferredSet = new Set(personality?.preferredAssetIds ?? []);
  const avoidSet = new Set(personality?.avoidAssetIds ?? []);

  // Track props already placed by sibling rooms with the same archetype for subtle variety boosting
  const siblingPropUsage = new Map<string, number>();
  for (const sib of ctx.siblingZones ?? []) {
    if (zone.roomArchetypeId && sib.roomArchetypeId && sib.roomArchetypeId !== zone.roomArchetypeId) {
      continue;
    }
    const seenInSib = new Set<string>();
    for (const pl of sib.placements ?? []) {
      seenInSib.add(pl.assetId);
    }
    for (const id of seenInSib) {
      siblingPropUsage.set(id, (siblingPropUsage.get(id) ?? 0) + 1);
    }
  }

  const rng = mulberry32(zone.seed || 1337);
  const baseOrderliness = zone.orderliness ?? 0.78;
  const baseClutter = zone.clutterDensity ?? 0.55;
  const orderliness = Math.max(0, Math.min(1, baseOrderliness + (personality?.orderlinessDelta ?? 0)));
  const clutterDensity = Math.max(0, Math.min(1, baseClutter + (personality?.clutterDensityDelta ?? 0)));
  const respectDoors = zone.respectDoorsAndWindows !== false;
  const pairSeating = zone.pairSeating !== false;
  const dressSurfaces = mode === "surface_dress" || zone.dressSurfaces !== false;
  const minScale = Math.max(0.45, Math.min(1.6, zone.minScale || 0.9));
  const maxScale = Math.max(minScale, Math.min(2.0, zone.maxScale || 1.05));
  const sampleScale = () => minScale + rng() * (maxScale - minScale);
  const jitterRad = (maxSpread: number) => (rng() * 2 - 1) * maxSpread * (1 - orderliness * 0.88);

  const topo = analyzeRoomTopology(zone.polygon, ctx.walls, portals);

  // Merge zone assetIds with personality-preferred signature props (deduplicated)
  const effectiveAssetIds: string[] = [];
  const seenIds = new Set<string>();
  for (const id of zone.assetIds) {
    if (!seenIds.has(id)) {
      seenIds.add(id);
      effectiveAssetIds.push(id);
    }
  }
  for (const id of personality?.preferredAssetIds ?? []) {
    if (!seenIds.has(id)) {
      seenIds.add(id);
      effectiveAssetIds.push(id);
    }
  }

  const candidates: ResolvedPropCandidate[] = effectiveAssetIds.map((assetId) => {
    const asset = ctx.assetById?.get(assetId);
    const resolvedAsset = asset ?? makeFallbackAsset(assetId);
    const userOv = ctx.placementOverrides?.[assetId];
    const profile = resolveAssetPlacementProfile(resolvedAsset, userOv);
    const footprint = getAssetNaturalFootprint(asset ?? resolvedAsset);
    const colorable = isColorableScatterAsset(assetId, asset);
    return { assetId, asset, profile, footprint, colorable };
  });

  const candById = new Map<string, ResolvedPropCandidate>();
  const byRole: Record<AssetPlacementRole, ResolvedPropCandidate[]> = {
    floor_overlay: [],
    wall_hug: [],
    corner_hug: [],
    center_anchor: [],
    satellite: [],
    surface_clutter: [],
    free_organic: [],
  };
  for (const c of candidates) {
    candById.set(c.assetId, c);
    byRole[c.profile.role].push(c);
  }

  const wallHugPool =
    mode === "wall_perimeter"
      ? candidates.filter((c) => c.profile.role !== "floor_overlay")
      : byRole.wall_hug;

  const solidObbs: OrientedBox[] = [];
  const existingSurfaceHosts: SurfaceHost[] = [];
  for (const o of objects) {
    const meta = ctx.assetById?.get(o.assetId);
    const prof = resolveAssetPlacementProfile(
      meta ?? makeFallbackAsset(o.assetId),
      ctx.placementOverrides?.[o.assetId],
    );
    const box: OrientedBox = {
      cx: o.x,
      cy: o.y,
      halfW: o.widthCells * 0.5,
      halfH: o.heightCells * 0.5,
      rotRad: o.rotationRad,
    };
    if (prof.role !== "floor_overlay" && zone.avoidObjects !== false) {
      solidObbs.push(box);
    }
    if (prof.supportSurface && pointInPolygon({ x: o.x, y: o.y }, zone.polygon)) {
      existingSurfaceHosts.push({ box, zOrder: o.zOrder ?? 14, hostAssetId: o.assetId });
    }
  }

  const sampledPaths = zone.avoidPaths
    ? ctx.paths
        .filter((p) => p.blocksScatter && p.points.length >= 2)
        .map((p) => ({
          pts: sampleWallPoints(
            {
              points: p.points,
              closed: false,
              curved: p.curved !== false,
              segmentCurves: p.segmentCurves,
            },
            5,
          ),
          clearance: p.widthCells * 0.5 + 0.35,
        }))
    : [];

  const activeWater = zone.avoidWater
    ? waterRegions
        .filter((wr) => wr.points.length >= 2)
        .map((wr) => ({
          shape: wr.shape ?? "polygon",
          pts: sampleWallPoints(
            {
              points: wr.points,
              closed: wr.shape !== "river",
              curved: wr.curved !== false,
              segmentCurves: wr.segmentCurves,
            },
            6,
          ),
          halfW: (wr.widthCells ?? 2.4) * 0.5 + 0.3,
          cutouts: wr.cutouts ?? [],
        }))
    : [];

  const hitsWaterOrPath = (box: OrientedBox): boolean => {
    for (const p of sampledPaths) {
      for (let i = 0; i < p.pts.length - 1; i++) {
        if (distanceSegmentToObb(p.pts[i], p.pts[i + 1], box) < p.clearance) return true;
      }
    }
    for (const wr of activeWater) {
      if (wr.shape === "river") {
        for (let i = 0; i < wr.pts.length - 1; i++) {
          if (distanceSegmentToObb(wr.pts[i], wr.pts[i + 1], box) < wr.halfW) return true;
        }
      } else if (wr.pts.length >= 3 && pointInPolygon({ x: box.cx, y: box.cy }, wr.pts)) {
        const onIsland = wr.cutouts.some((c) => c.length >= 3 && pointInPolygon({ x: box.cx, y: box.cy }, c));
        if (!onIsland) return true;
      }
    }
    return false;
  };

  const hitsDoorsOrWalkway = (box: OrientedBox, behavior: AssetPlacementProfile["doorBehavior"]): boolean => {
    if (!respectDoors || behavior === "allow") return false;
    for (const dz of topo.doorZones) {
      const target = behavior === "strict_clear" ? dz.strictBox : dz.swingBox;
      if (obbIntersectsObb(box, target, 0.04)) return true;
    }
    if (behavior === "strict_clear") {
      for (const [wa, wb] of topo.walkways) {
        if (distanceSegmentToObb(wa, wb, box) < 0.55) return true;
      }
    }
    return false;
  };

  const hitsAnySolid = (box: OrientedBox, pad = 0.08, ignoreBox?: OrientedBox): boolean => {
    for (const other of solidObbs) {
      if (other === ignoreBox) continue;
      if (obbIntersectsObb(box, other, pad)) return true;
    }
    return false;
  };

  const hitsOtherWall = (
    box: OrientedBox,
    ignoreSpanIndices?: Set<number> | number,
    minClear = 0.14,
  ): boolean => {
    if (!zone.avoidWalls) return false;
    for (let i = 0; i < topo.wallSpans.length; i++) {
      if (typeof ignoreSpanIndices === "number") {
        if (i === ignoreSpanIndices) continue;
      } else if (ignoreSpanIndices?.has(i)) {
        continue;
      }
      const sp = topo.wallSpans[i];
      const d = distanceSegmentToObb(sp.a, sp.b, box);
      if (d < sp.thickness * 0.5 + minClear) return true;
    }
    return false;
  };

  const placements: ScatterPlacement[] = [];
  const surfaceHosts: SurfaceHost[] = [...existingSurfaceHosts];
  const placedCounts = new Map<string, number>();
  const placedRugs: OrientedBox[] = [];

  const recordPlacement = (
    cand: ResolvedPropCandidate,
    x: number,
    y: number,
    scale: number,
    rotRad: number,
    opts: {
      zOrder: number;
      castsShadow?: boolean;
      addSolid?: boolean;
      flipX?: boolean;
      roleOverride?: AssetPlacementRole;
      recolorVariant?: "primary" | "accent" | "none";
    },
  ): OrientedBox => {
    const w = Math.round(cand.footprint.widthCells * scale * 1000) / 1000;
    const h = Math.round(cand.footprint.heightCells * scale * 1000) / 1000;
    const box: OrientedBox = { cx: x, cy: y, halfW: w * 0.5, halfH: h * 0.5, rotRad };
    const recolorVariant =
      opts.recolorVariant ??
      (cand.profile.role === "satellite" ||
      /pillow|lamp|banner|chair|stool|armchair/i.test(cand.assetId)
        ? "accent"
        : "primary");
    const recolor =
      cand.colorable && recolorVariant !== "none"
        ? buildScatterRecolor(palette, recolorVariant)
        : undefined;

    placements.push({
      assetId: cand.assetId,
      x: Math.round(x * 1000) / 1000,
      y: Math.round(y * 1000) / 1000,
      scale: Math.round(scale * 1000) / 1000,
      rotationRad: Math.round(normalizeAngleRad(rotRad) * 1000) / 1000,
      flipX: Boolean(opts.flipX),
      widthCells: w,
      heightCells: h,
      zOrder: opts.zOrder,
      castsShadow: opts.castsShadow ?? (cand.asset?.castsShadow !== false),
      role: opts.roleOverride ?? cand.profile.role,
      ...(recolor ? { recolor } : {}),
    });
    placedCounts.set(cand.assetId, (placedCounts.get(cand.assetId) ?? 0) + 1);
    if (opts.addSolid) {
      solidObbs.push(box);
      if (cand.profile.supportSurface) {
        surfaceHosts.push({ box, zOrder: opts.zOrder, hostAssetId: cand.assetId });
      }
    }
    return box;
  };

  // =========================================================================
  // SPECIALIZED MODE: COURTYARD / QUAD OUTDOOR LAYOUT (5th Layout Mode!)
  // =========================================================================
  if (mode === "courtyard_quad") {
    // 1. Focal Centerpiece (Rune Ring + Plinth/Basin/Sundial + Crystal Spire/Water Jet)
    const focalRing = candidates.find((c) =>
      /(rune_ring|sovereign_seal|dueling_ward_circle|chalk_circle)/i.test(c.assetId),
    );
    const focalBase = candidates.find((c) =>
      /(obelisk_plinth|fountain_basin|sundial_pedestal)/i.test(c.assetId),
    );
    const focalTop = candidates.find((c) =>
      /(crystal_spire|fountain_water_jet)/i.test(c.assetId),
    );

    let focalCenter: Point2D = topo.centroid;
    let focalRadius = 1.4;
    if (focalRing || focalBase) {
      const probeOffsets: Point2D[] = [
        { x: 0, y: 0 },
        { x: 0, y: -1.2 },
        { x: 0, y: 1.2 },
        { x: -1.2, y: 0 },
        { x: 1.2, y: 0 },
      ];
      for (const off of probeOffsets) {
        const pt = { x: topo.centroid.x + off.x, y: topo.centroid.y + off.y };
        const baseW = (focalBase?.footprint.widthCells ?? 2.0) * 1.0;
        const testBox: OrientedBox = { cx: pt.x, cy: pt.y, halfW: baseW * 0.5, halfH: baseW * 0.5, rotRad: 0 };
        if (
          pointInPolygon(pt, zone.polygon) &&
          !hitsAnySolid(testBox, 0.25) &&
          !hitsWaterOrPath(testBox)
        ) {
          focalCenter = pt;
          if (focalRing) {
            recordPlacement(focalRing, pt.x, pt.y, 1.08, 0, {
              zOrder: 8,
              castsShadow: false,
              addSolid: false,
              roleOverride: "floor_overlay",
            });
            focalRadius = Math.max(focalRadius, focalRing.footprint.widthCells * 0.54);
          }
          if (focalBase) {
            const bBox = recordPlacement(focalBase, pt.x, pt.y, 1.0, 0, {
              zOrder: 14,
              addSolid: true,
              roleOverride: "center_anchor",
            });
            focalRadius = Math.max(focalRadius, Math.max(bBox.halfW, bBox.halfH));
          }
          if (focalTop) {
            recordPlacement(focalTop, pt.x, pt.y, 0.96, 0, {
              zOrder: 17,
              castsShadow: true,
              addSolid: !focalBase,
              roleOverride: "center_anchor",
            });
          }
          break;
        }
      }
    }

    // 2. Radial Inward-Facing Seating Ring around focal monument (diagonal slots keep N/S/E/W walkways wide open!)
    const benchPool = candidates.filter((c) => /bench/i.test(c.assetId));
    if (benchPool.length > 0) {
      const benchAngles = [
        Math.PI * 0.25,
        Math.PI * 0.75,
        -Math.PI * 0.75,
        -Math.PI * 0.25,
      ];
      for (const ang of benchAngles) {
        const cand = benchPool[Math.floor(rng() * benchPool.length)];
        const scale = Math.min(1.0, sampleScale());
        for (const extraR of [1.45, 1.75, 1.2]) {
          const ringRadius = focalRadius + extraR;
          const bx = focalCenter.x + Math.cos(ang) * ringRadius;
          const by = focalCenter.y + Math.sin(ang) * ringRadius;
          const faceInAngle = Math.atan2(focalCenter.y - by, focalCenter.x - bx);
          const rotRad = computeFacingRotationRad(faceInAngle, cand.profile.frontDir) + jitterRad(0.04);
          const box: OrientedBox = {
            cx: bx,
            cy: by,
            halfW: cand.footprint.widthCells * scale * 0.48,
            halfH: cand.footprint.heightCells * scale * 0.48,
            rotRad,
          };
          if (!obbInsidePolygon(box, zone.polygon, 0.2)) continue;
          if (hitsOtherWall(box, undefined, 0.25)) continue;
          if (hitsDoorsOrWalkway(box, "strict_clear")) continue;
          if (hitsWaterOrPath(box)) continue;
          if (hitsAnySolid(box, 0.2)) continue;

          recordPlacement(cand, bx, by, scale, rotRad, {
            zOrder: 14,
            addSolid: true,
            roleOverride: "satellite",
          });
          break;
        }
      }
    }

    // 3. Perimeter Benches, Planters, Noticeboards & Lampposts along courtyard bounds
    const perimPool = candidates.filter((c) =>
      /(bench|planter|noticeboard|lamppost|lantern)/i.test(c.assetId),
    );
    if (perimPool.length > 0) {
      const spacing = Math.max(2.0, zone.minSpacingCells * 1.15);
      for (const chain of topo.wallArcChains) {
        if (chain.totalLen < 2.2) continue;
        let cursor = 1.1;
        while (cursor < chain.totalLen - 1.1) {
          const sample = sampleWallArcChain(chain, cursor);
          const ranked = [...perimPool].sort((a, b) => {
            const ua = placedCounts.get(a.assetId) ?? 0;
            const ub = placedCounts.get(b.assetId) ?? 0;
            return ua - ub + (rng() - 0.5) * 1.5;
          });
          let placed = false;
          for (const cand of ranked.slice(0, 3)) {
            const scale = sampleScale();
            const { spanAlongWall, depthFromWall } = getPropWallSpanAndDepth(
              cand.footprint,
              cand.profile.frontDir,
            );
            const scaledDepth = depthFromWall * scale;
            const inset = sample.thickness * 0.5 + scaledDepth * 0.5 + 0.16;
            const cx = sample.x + sample.nx * inset;
            const cy = sample.y + sample.ny * inset;
            const rotRad =
              cand.profile.frontDir === "none"
                ? rng() * Math.PI * 2
                : computeFacingRotationRad(sample.normalAngle, cand.profile.frontDir) + jitterRad(0.05);
            const box: OrientedBox = {
              cx,
              cy,
              halfW: cand.footprint.widthCells * scale * 0.5,
              halfH: cand.footprint.heightCells * scale * 0.5,
              rotRad,
            };
            const ignoreSet = new Set<number>([chain.spanIndices[sample.localIdx]]);
            if (!obbInsidePolygon(box, zone.polygon, 0.12)) continue;
            if (hitsOtherWall(box, ignoreSet, 0.14)) continue;
            if (hitsDoorsOrWalkway(box, "strict_clear")) continue;
            if (hitsWaterOrPath(box)) continue;
            if (hitsAnySolid(box, 0.35)) continue;

            recordPlacement(cand, cx, cy, scale, rotRad, {
              zOrder: 14,
              addSolid: true,
              roleOverride: "wall_hug",
            });
            cursor += spanAlongWall * scale + spacing * (0.85 + rng() * 0.35);
            placed = true;
            break;
          }
          if (!placed) cursor += 1.4;
        }
      }
    }

    // 4. Corner Trees, Owl Topiaries & Lampposts anchoring quad corners
    const cornerAccentPool = candidates.filter((c) =>
      /(tree_|topiary|statue|lamppost|bush_)/i.test(c.assetId),
    );
    if (cornerAccentPool.length > 0 && topo.corners.length > 0) {
      const trees = cornerAccentPool.filter((c) => /tree_/i.test(c.assetId));
      const accents = cornerAccentPool.filter((c) => !/tree_/i.test(c.assetId));
      const ordered = shuffled(topo.corners, rng);
      for (let i = 0; i < ordered.length; i++) {
        const corner = ordered[i];
        const primaryCand =
          trees.length > 0 && i % 2 === 0
            ? trees[i % trees.length]
            : accents.length > 0
              ? accents[i % accents.length]
              : cornerAccentPool[i % cornerAccentPool.length];
        const scale = /tree_/i.test(primaryCand.assetId)
          ? Math.max(0.82, Math.min(1.02, sampleScale() * 0.92))
          : sampleScale();
        const w = primaryCand.footprint.widthCells * scale;
        const h = primaryCand.footprint.heightCells * scale;
        const offset = corner.wallThickness * 0.5 + Math.max(w, h) * 0.48 + 0.22;
        const cx = corner.x + corner.bx * offset;
        const cy = corner.y + corner.by * offset;
        const rotRad =
          primaryCand.profile.frontDir === "none"
            ? rng() * Math.PI * 2
            : computeFacingRotationRad(corner.bisectorAngle, primaryCand.profile.frontDir);
        const box: OrientedBox = { cx, cy, halfW: w * 0.45, halfH: h * 0.45, rotRad };
        if (!pointInPolygon({ x: cx, y: cy }, zone.polygon)) continue;
        if (hitsDoorsOrWalkway(box, "strict_clear")) continue;
        if (hitsWaterOrPath(box)) continue;
        if (hitsAnySolid(box, 0.2)) continue;

        recordPlacement(primaryCand, cx, cy, scale, rotRad, {
          zOrder: /tree_/i.test(primaryCand.assetId) ? 20 : 15,
          addSolid: true,
          roleOverride: "corner_hug",
        });
      }
    }

    // 5. Dress Placed Stone Planters (flowers/orchids) & Noticeboards (pinned flyers)
    const floraDress = candidates.filter((c) => /(orchid|flower|fern|mandrake|bush_)/i.test(c.assetId));
    const flyerDress = candidates.filter((c) => /(flyer|paper|scroll)/i.test(c.assetId));
    for (const host of surfaceHosts) {
      const isBoard = /noticeboard/i.test(host.hostAssetId ?? "");
      const isPlanter = /planter/i.test(host.hostAssetId ?? "");
      const pool = isBoard ? flyerDress : isPlanter ? floraDress : [];
      if (pool.length === 0) continue;
      const cand = pool[Math.floor(rng() * pool.length)];
      const fitScale = Math.min(
        0.92,
        (host.box.halfW * 1.4) / Math.max(0.25, cand.footprint.widthCells),
        (host.box.halfH * 1.4) / Math.max(0.25, cand.footprint.heightCells),
      );
      recordPlacement(cand, host.box.cx, host.box.cy, Math.max(0.45, fitScale), host.box.rotRad + jitterRad(0.15), {
        zOrder: host.zOrder + 3,
        addSolid: false,
        castsShadow: false,
        roleOverride: "surface_clutter",
      });
    }

    // 6. Quiet Perimeter Ground Scatter (fallen birch leaves, courtyard drains)
    const groundDecals = candidates.filter((c) =>
      /(leaf|leaves|drain|pebble|wildflower|petal)/i.test(c.assetId),
    );
    if (groundDecals.length > 0 && clutterDensity > 0.05) {
      const targetDecals = Math.max(3, Math.min(14, Math.round(topo.area * 0.05 * (0.4 + clutterDensity))));
      const placedDecalBoxes: OrientedBox[] = [];
      let placedDecals = 0;
      for (let attempt = 0; attempt < targetDecals * 14 && placedDecals < targetDecals; attempt++) {
        const cand = groundDecals[Math.floor(rng() * groundDecals.length)];
        // Cap courtyard metal drains to max 2 so fallen leaves dominate naturally
        if (/drain|grate|manhole/i.test(cand.assetId) && (placedCounts.get(cand.assetId) ?? 0) >= 2) {
          continue;
        }
        const px = topo.minX + 0.9 + rng() * Math.max(0.5, topo.maxX - topo.minX - 1.8);
        const py = topo.minY + 0.9 + rng() * Math.max(0.5, topo.maxY - topo.minY - 1.8);
        const scale = sampleScale() * 0.9;
        const box: OrientedBox = {
          cx: px,
          cy: py,
          halfW: cand.footprint.widthCells * scale * 0.45,
          halfH: cand.footprint.heightCells * scale * 0.45,
          rotRad: rng() * Math.PI * 2,
        };
        if (!pointInPolygon({ x: px, y: py }, zone.polygon)) continue;
        if (hitsOtherWall(box, undefined, 0.2)) continue;
        if (hitsWaterOrPath(box)) continue;
        if (hitsAnySolid(box, 0.15)) continue;
        if (placedDecalBoxes.some((b) => obbIntersectsObb(box, b, 0.45))) continue;

        recordPlacement(cand, px, py, scale, box.rotRad, {
          zOrder: 9,
          castsShadow: false,
          addSolid: false,
          flipX: rng() > 0.5,
          roleOverride: "floor_overlay",
        });
        placedDecalBoxes.push(box);
        placedDecals++;
      }
    }

    return placements;
  }

  // =========================================================================
  // PASS 1: Floor Overlays (Rugs / Ritual Circles — zOrder 8, allowed near doors!)
  // =========================================================================
  if (mode === "smart_room" && byRole.floor_overlay.length > 0) {
    // Score rugs preferring personality-preferred overlays & unused sibling rugs
    const rugPool = [...byRole.floor_overlay].sort((a, b) => {
      let sa = rng() * 2;
      let sb = rng() * 2;
      if (preferredSet.has(a.assetId)) sa += 8;
      if (preferredSet.has(b.assetId)) sb += 8;
      if (avoidSet.has(a.assetId)) sa -= 20;
      if (avoidSet.has(b.assetId)) sb -= 20;
      sa -= (siblingPropUsage.get(a.assetId) ?? 0) * 1.2;
      sb -= (siblingPropUsage.get(b.assetId) ?? 0) * 1.2;
      return sb - sa;
    });
    const activeRugs = rugPool.filter((r) => !avoidSet.has(r.assetId));
    const finalRugPool = activeRugs.length > 0 ? activeRugs : rugPool;
    const rugTargetCount = topo.area > 52 ? 2 : 1;

    const tryPlaceRugAt = (cx: number, cy: number, cand: ResolvedPropCandidate): boolean => {
      const scale = Math.min(maxScale * 1.12, Math.max(minScale, 0.95 + rng() * 0.14));
      const rot = normalizeAngleRad(topo.dominantAxisRad + jitterRad(0.05));
      const w = cand.footprint.widthCells * scale;
      const h = cand.footprint.heightCells * scale;
      const box: OrientedBox = { cx, cy, halfW: w * 0.5, halfH: h * 0.5, rotRad: rot };
      if (!obbInsidePolygon(box, zone.polygon, 0.08)) return false;
      if (hitsOtherWall(box, undefined, 0.06)) return false;
      if (hitsWaterOrPath(box)) return false;
      if (placedRugs.some((r) => obbIntersectsObb(box, r, 0.35))) return false;
      recordPlacement(cand, cx, cy, scale, rot, {
        zOrder: 8,
        castsShadow: false,
        addSolid: false,
      });
      placedRugs.push(box);
      return true;
    };

    for (let r = 0; r < rugTargetCount; r++) {
      const cand = finalRugPool[r % finalRugPool.length];
      const anchors: Point2D[] =
        r === 0
          ? [topo.centroid, ...(topo.doorZones.length > 0 ? [topo.doorZones[0].landingPt] : [])]
          : [
              {
                x: topo.centroid.x + Math.cos(topo.dominantAxisRad) * 2.5,
                y: topo.centroid.y + Math.sin(topo.dominantAxisRad) * 2.5,
              },
              {
                x: topo.centroid.x - Math.cos(topo.dominantAxisRad) * 2.5,
                y: topo.centroid.y - Math.sin(topo.dominantAxisRad) * 2.5,
              },
              ...(topo.doorZones.length > 0 ? [topo.doorZones[0].landingPt] : []),
            ];
      let placed = false;
      for (const a of anchors) {
        if (tryPlaceRugAt(a.x, a.y, cand)) {
          placed = true;
          break;
        }
      }
      if (!placed) {
        for (let tries = 0; tries < 24; tries++) {
          const rx = topo.minX + rng() * (topo.maxX - topo.minX);
          const ry = topo.minY + rng() * (topo.maxY - topo.minY);
          if (tryPlaceRugAt(rx, ry, cand)) break;
        }
      }
    }
  }

  // =========================================================================
  // PASS 2: Wall-Hugging Hero Furniture (Curved Arc-Bridging + Paired Vignettes!)
  // =========================================================================
  if ((mode === "smart_room" || mode === "wall_perimeter") && wallHugPool.length > 0) {
    const gapBetween = Math.max(0.16, Math.min(1.5, zone.minSpacingCells * 0.24));
    const maxPerHero = topo.area > 45 ? 3 : topo.area > 22 ? 2 : 1;

    // Sort wall arc chains longest-first (so primary walls & circular tower arcs get hero furniture first!)
    const orderedChains = [...topo.wallArcChains].sort(
      (a, b) => b.totalLen - a.totalLen + (rng() - 0.5) * 0.55,
    );

    const overlapsWindow = (px: number, py: number, halfSpan: number): boolean => {
      if (!respectDoors) return false;
      for (const win of topo.windowSpans) {
        if (Math.hypot(px - win.x, py - win.y) < win.halfWidth + halfSpan * 0.75) {
          return true;
        }
      }
      return false;
    };

    const isSingletonHero = (assetId: string): boolean =>
      /(hearth|fireplace|stove|bread_oven|forge|piano|altar|pulpit|tavern_bar|bar\.png|bathtub|judge_lectern|chalkboard|scrying_console|telescope)/i.test(
        assetId,
      );

    const isBedAsset = (assetId: string): boolean =>
      /(bed|bunk|cot)/i.test(assetId) && !/(blanket|pillow|quilt|bedside)/i.test(assetId);

    const isDeskAsset = (assetId: string): boolean =>
      /(desk|workbench|potting_bench|enchanter_table|fume_desk|post_desk)/i.test(assetId) &&
      !/(blotter|lamp|chair|stool)/i.test(assetId);

    const placedBedCount = () => {
      let total = 0;
      for (const [id, count] of placedCounts.entries()) {
        if (isBedAsset(id)) total += count;
      }
      return total;
    };

    const placedDeskCount = () => {
      let total = 0;
      for (const [id, count] of placedCounts.entries()) {
        if (isDeskAsset(id)) total += count;
      }
      return total;
    };

    const pickWallCandidate = (nearWin: boolean, onCurvedWall: boolean): ResolvedPropCandidate[] => {
      const bedsAlready = placedBedCount();
      const desksAlready = placedDeskCount();
      const singleOccupantRoom = topo.area < 58 && personality?.id !== "shared_bunk";
      const scored = wallHugPool.map((c) => {
        const used = placedCounts.get(c.assetId) ?? 0;
        if (mode === "smart_room" && wallHugPool.length > 1 && isSingletonHero(c.assetId) && used >= 1) {
          return { c, score: -100 };
        }
        // Single-occupant dorms & bedrooms get 1 signature bed + 1 desk so furniture breathes cleanly without duplicates!
        if (mode === "smart_room" && singleOccupantRoom && isBedAsset(c.assetId) && bedsAlready >= 1) {
          return { c, score: -100 };
        }
        if (
          mode === "smart_room" &&
          topo.area < 58 &&
          zone.roomArchetypeId !== "room-arcane-lecture" &&
          zone.roomArchetypeId !== "room-arcane-greenhouse" &&
          isDeskAsset(c.assetId) &&
          desksAlready >= 1
        ) {
          return { c, score: -100 };
        }
        let score = 10 - used * 5.2 + rng() * 3.0;
        if (preferredSet.has(c.assetId)) score += 11.5;
        if (avoidSet.has(c.assetId)) score -= 45;
        if (nearWin && c.profile.windowBehavior === "prefer") score += 6.8;
        if (nearWin && c.profile.windowBehavior === "avoid") score -= 100;
        // Telescopes belong strictly at windows (never pointing into blank stone masonry!)
        if (/telescope/i.test(c.assetId)) {
          if (topo.windowSpans.length > 0) {
            score += nearWin ? 14 : -60;
          }
        }
        if (onCurvedWall && /curved/i.test(c.assetId)) score += 8.5;
        if (used >= maxPerHero && mode === "smart_room" && !(onCurvedWall && /curved/i.test(c.assetId))) {
          score -= 12;
        }
        // Subtle sibling-room anti-repetition bonus for props not heavily overused in sibling rooms
        const sibUse = siblingPropUsage.get(c.assetId) ?? 0;
        if (sibUse > 0 && !preferredSet.has(c.assetId)) {
          score -= Math.min(3.5, sibUse * 0.9);
        }
        return { c, score };
      });
      scored.sort((a, b) => b.score - a.score);
      return scored.filter((s) => s.score > -30).map((s) => s.c);
    };

    // Paired Wall Micro-Vignette Helper (Desk+Chair, Bed+Quilt/Pillow+Nightstand+Trunk, Hearth+Rug)
    const placePairedWallVignette = (
      hostCand: ResolvedPropCandidate,
      hostBox: OrientedBox,
      hostSpan: number,
      hostDepth: number,
      sample: ReturnType<typeof sampleWallArcChain>,
      chain: WallArcChain,
      cursorArcDist: number,
      ignoreSpanSet: Set<number>,
    ) => {
      if (mode !== "smart_room") return;

      // A) Bare Sovereign Dorm Bed auto-dressing (House-colored quilt + matching bolster pillow!)
      if (/slc_bare_dorm_bed/i.test(hostCand.assetId)) {
        const quiltCand = candById.get("modular-suite/props/sovereign_college/slc_house_quilt_blanket_col.png");
        const pillowCand = candById.get("modular-suite/props/sovereign_college/slc_dorm_bolster_pillow_col.png");
        if (quiltCand) {
          const qScale = Math.min(0.92, (hostSpan * 0.88) / Math.max(0.25, quiltCand.footprint.widthCells));
          recordPlacement(
            quiltCand,
            hostBox.cx + sample.nx * (hostDepth * 0.14),
            hostBox.cy + sample.ny * (hostDepth * 0.14),
            qScale,
            hostBox.rotRad,
            {
              zOrder: 15,
              castsShadow: false,
              addSolid: false,
              roleOverride: "surface_clutter",
              recolorVariant: "primary",
            },
          );
        }
        if (pillowCand) {
          const pScale = Math.min(0.86, (hostSpan * 0.72) / Math.max(0.25, pillowCand.footprint.widthCells));
          recordPlacement(
            pillowCand,
            hostBox.cx - sample.nx * (hostDepth * 0.30),
            hostBox.cy - sample.ny * (hostDepth * 0.30),
            pScale,
            hostBox.rotRad,
            {
              zOrder: 16,
              castsShadow: false,
              addSolid: false,
              roleOverride: "surface_clutter",
              recolorVariant: "accent",
            },
          );
        }
      }

      const vignette = hostCand.profile.pairedSatellite;
      if (!vignette) return;

      // B) Desk / Workbench / Scrying Console -> Tucked Chair directly in front facing the desk!
      if (vignette === "chair_front" && pairSeating && byRole.satellite.length > 0) {
        const chairCand = byRole.satellite[Math.floor(rng() * byRole.satellite.length)];
        const cScale = Math.min(1.02, Math.max(0.84, sampleScale()));
        const { depthFromWall: cDepth } = getPropWallSpanAndDepth(chairCand.footprint, chairCand.profile.frontDir);
        const scaledCDepth = cDepth * cScale;
        const distOut = hostDepth * 0.5 + scaledCDepth * 0.44 + 0.1;
        const sx = hostBox.cx + sample.nx * distOut;
        const sy = hostBox.cy + sample.ny * distOut;
        // Chair faces BACK toward the desk (opposite to wall inward normal!)
        const faceDeskAngle = normalizeAngleRad(sample.normalAngle + Math.PI);
        const sRot = computeFacingRotationRad(faceDeskAngle, chairCand.profile.frontDir) + jitterRad(0.14);
        const sBox: OrientedBox = {
          cx: sx,
          cy: sy,
          halfW: chairCand.footprint.widthCells * cScale * 0.5,
          halfH: chairCand.footprint.heightCells * cScale * 0.5,
          rotRad: sRot,
        };
        if (
          obbInsidePolygon(sBox, zone.polygon, 0.06) &&
          !hitsOtherWall(sBox, undefined, 0.1) &&
          !hitsDoorsOrWalkway(sBox, chairCand.profile.doorBehavior) &&
          !hitsAnySolid(sBox, 0.04, hostBox) &&
          !hitsWaterOrPath(sBox)
        ) {
          recordPlacement(chairCand, sx, sy, cScale, sRot, {
            zOrder: 13,
            addSolid: true,
            recolorVariant: "accent",
          });
        }
      }

      // C) Bed -> Flanking Nightstand beside headboard AND/OR Study Trunk at foot of bed!
      if (vignette === "nightstand_side" || vignette === "trunk_foot") {
        // 1) Try flanking nightstand beside headboard
        const nightstandPool = candidates.filter(
          (c) =>
            /nightstand|side_table/i.test(c.assetId) &&
            !avoidSet.has(c.assetId) &&
            (placedCounts.get(c.assetId) ?? 0) < 2,
        );
        if (vignette === "nightstand_side" && nightstandPool.length > 0 && !chain.isCurved) {
          const nsCand = nightstandPool[0];
          const nsScale = sampleScale();
          const { spanAlongWall: nsSpan, depthFromWall: nsDepth } = getPropWallSpanAndDepth(
            nsCand.footprint,
            nsCand.profile.frontDir,
          );
          const sSpan = nsSpan * nsScale;
          const sDepth = nsDepth * nsScale;
          for (const dir of [-1, 1]) {
            const flankArc = cursorArcDist + dir * (hostSpan * 0.5 + sSpan * 0.5 + 0.14);
            if (flankArc < 0.25 || flankArc > chain.totalLen - 0.25) continue;
            const fSample = sampleWallArcChain(chain, flankArc);
            const inset = fSample.thickness * 0.5 + sDepth * 0.5 + 0.04;
            const nx = fSample.x + fSample.nx * inset;
            const ny = fSample.y + fSample.ny * inset;
            const nRot = computeFacingRotationRad(fSample.normalAngle, nsCand.profile.frontDir);
            const nBox: OrientedBox = {
              cx: nx,
              cy: ny,
              halfW: nsCand.footprint.widthCells * nsScale * 0.5,
              halfH: nsCand.footprint.heightCells * nsScale * 0.5,
              rotRad: nRot,
            };
            if (
              obbInsidePolygon(nBox, zone.polygon, 0.04) &&
              !hitsOtherWall(nBox, ignoreSpanSet, 0.05) &&
              !hitsDoorsOrWalkway(nBox, nsCand.profile.doorBehavior) &&
              !hitsAnySolid(nBox, 0.05) &&
              !hitsWaterOrPath(nBox)
            ) {
              recordPlacement(nsCand, nx, ny, nsScale, nRot, {
                zOrder: 14,
                addSolid: true,
              });
              break;
            }
          }
        }

        // 2) Try Footlocker / Study Trunk neatly tucked at the foot of the bed!
        const trunkPool = candidates.filter(
          (c) =>
            /(footlocker|student_trunk|study_trunk|sea_chest)/i.test(c.assetId) &&
            !avoidSet.has(c.assetId) &&
            (placedCounts.get(c.assetId) ?? 0) === 0,
        );
        if (trunkPool.length > 0) {
          trunkPool.sort((a, b) => (preferredSet.has(b.assetId) ? 1 : 0) - (preferredSet.has(a.assetId) ? 1 : 0));
          const trunkCand = trunkPool[0];
          const tScale = Math.min(0.96, sampleScale());
          const { depthFromWall: tDepth } = getPropWallSpanAndDepth(
            trunkCand.footprint,
            trunkCand.profile.frontDir,
          );
          const distFoot = hostDepth * 0.5 + tDepth * tScale * 0.5 + 0.14;
          const tx = hostBox.cx + sample.nx * distFoot;
          const ty = hostBox.cy + sample.ny * distFoot;
          const tRot = computeFacingRotationRad(sample.normalAngle, trunkCand.profile.frontDir) + jitterRad(0.06);
          const tBox: OrientedBox = {
            cx: tx,
            cy: ty,
            halfW: trunkCand.footprint.widthCells * tScale * 0.5,
            halfH: trunkCand.footprint.heightCells * tScale * 0.5,
            rotRad: tRot,
          };
          if (
            obbInsidePolygon(tBox, zone.polygon, 0.08) &&
            !hitsOtherWall(tBox, undefined, 0.14) &&
            !hitsDoorsOrWalkway(tBox, trunkCand.profile.doorBehavior) &&
            !hitsAnySolid(tBox, 0.06, hostBox) &&
            !hitsWaterOrPath(tBox)
          ) {
            recordPlacement(trunkCand, tx, ty, tScale, tRot, {
              zOrder: 14,
              addSolid: true,
            });
          }
        }
      }

      // D) Hearth -> Facing Floor Rug right in front of the fireplace!
      if (vignette === "rug_front" && byRole.floor_overlay.length > 0) {
        const rugCand = byRole.floor_overlay[0];
        const rScale = Math.min(1.05, Math.max(0.85, sampleScale()));
        const { depthFromWall: rDepth } = getPropWallSpanAndDepth(rugCand.footprint, rugCand.profile.frontDir);
        const dist = hostDepth * 0.5 + rDepth * rScale * 0.5 + 0.32;
        const rx = hostBox.cx + sample.nx * dist;
        const ry = hostBox.cy + sample.ny * dist;
        const rRot = computeFacingRotationRad(sample.normalAngle, rugCand.profile.frontDir);
        const rBox: OrientedBox = {
          cx: rx,
          cy: ry,
          halfW: rugCand.footprint.widthCells * rScale * 0.5,
          halfH: rugCand.footprint.heightCells * rScale * 0.5,
          rotRad: rRot,
        };
        if (
          obbInsidePolygon(rBox, zone.polygon, 0.08) &&
          !hitsOtherWall(rBox, undefined, 0.06) &&
          !placedRugs.some((r) => obbIntersectsObb(rBox, r, 0.25))
        ) {
          recordPlacement(rugCand, rx, ry, rScale, rRot, {
            zOrder: 8,
            castsShadow: false,
            addSolid: false,
          });
          placedRugs.push(rBox);
        }
      }
    };

    for (const chain of orderedChains) {
      if (chain.totalLen < 1.05) continue;
      const cornerInset = chain.isClosedLoop ? 0.1 : Math.min(0.42, chain.totalLen * 0.11);
      let cursor = cornerInset;

      while (cursor < chain.totalLen - cornerInset) {
        const probe = sampleWallArcChain(chain, Math.min(chain.totalLen - 0.1, cursor + 0.55));
        const nearWin = overlapsWindow(probe.x, probe.y, 0.5);
        const ranked = pickWallCandidate(nearWin, chain.isCurved);

        let placedHere = false;
        for (const cand of ranked.slice(0, 6)) {
          const scale = sampleScale();
          const { spanAlongWall, depthFromWall } = getPropWallSpanAndDepth(
            cand.footprint,
            cand.profile.frontDir,
          );
          const scaledSpan = spanAlongWall * scale;
          const scaledDepth = depthFromWall * scale;
          if (cursor + scaledSpan > chain.totalLen - cornerInset + 0.08) continue;

          const centerAlong = cursor + scaledSpan * 0.5;
          const sample = sampleWallArcChain(chain, centerAlong);

          if (
            cand.profile.windowBehavior === "avoid" &&
            overlapsWindow(sample.x, sample.y, scaledSpan * 0.5)
          ) {
            continue;
          }

          // Adaptive curvature sagitta inset keeps curved wall furniture flush without poking outside circular walls!
          const sagitta =
            chain.isCurved && Number.isFinite(chain.estimatedRadius) && chain.estimatedRadius > 1.2
              ? Math.min(0.28, (scaledSpan * scaledSpan) / (8 * chain.estimatedRadius))
              : 0;
          const margin = (cand.profile.wallMarginCells ?? 0.04) + sagitta;
          const insetDist = sample.thickness * 0.5 + scaledDepth * 0.5 + margin;
          const cx = sample.x + sample.nx * insetDist;
          const cy = sample.y + sample.ny * insetDist;
          const rotRad =
            computeFacingRotationRad(sample.normalAngle, cand.profile.frontDir) + jitterRad(0.05);

          const w = cand.footprint.widthCells * scale;
          const h = cand.footprint.heightCells * scale;
          const box: OrientedBox = { cx, cy, halfW: w * 0.5, halfH: h * 0.5, rotRad };

          // Collect local arc spans bridged by this furniture piece so hitsOtherWall doesn't reject its own curved host wall!
          const ignoreSpanSet = new Set<number>();
          const spanStart = Math.max(0, centerAlong - scaledSpan * 0.65);
          const spanEnd = Math.min(chain.totalLen, centerAlong + scaledSpan * 0.65);
          for (let k = 0; k < chain.spans.length; k++) {
            const s0 = chain.cumLen[k];
            const s1 = chain.cumLen[k + 1];
            if (s1 >= spanStart && s0 <= spanEnd) {
              ignoreSpanSet.add(chain.spanIndices[k]);
            }
          }
          if (chain.isClosedLoop) {
            // Also ignore immediate wrap-around span at seam
            if (spanStart < 0.5) ignoreSpanSet.add(chain.spanIndices[chain.spans.length - 1]);
            if (spanEnd > chain.totalLen - 0.5) ignoreSpanSet.add(chain.spanIndices[0]);
          }

          if (!pointInPolygon({ x: cx, y: cy }, zone.polygon)) continue;
          if (!obbInsidePolygon(box, zone.polygon, chain.isCurved ? 0.02 : 0.04)) continue;
          if (hitsDoorsOrWalkway(box, cand.profile.doorBehavior)) continue;
          if (hitsOtherWall(box, ignoreSpanSet, 0.05)) continue;
          if (hitsAnySolid(box, 0.09)) continue;
          if (hitsWaterOrPath(box)) continue;

          const frontProbe = {
            x: cx + sample.nx * (scaledDepth * 0.5 + 0.36),
            y: cy + sample.ny * (scaledDepth * 0.5 + 0.36),
          };
          if (!pointInPolygon(frontProbe, zone.polygon)) continue;

          const hostBox = recordPlacement(cand, cx, cy, scale, rotRad, {
            zOrder: 14,
            addSolid: true,
          });

          // Immediately build paired micro-vignette (chair in front of desk, quilt+pillow+nightstand+trunk on bed, rug at hearth!)
          placePairedWallVignette(
            cand,
            hostBox,
            scaledSpan,
            scaledDepth,
            sample,
            chain,
            centerAlong,
            ignoreSpanSet,
          );

          cursor += scaledSpan + gapBetween + rng() * 0.32;
          placedHere = true;
          break;
        }

        if (!placedHere) {
          cursor += 0.62;
        }
      }
    }
  }

  // =========================================================================
  // PASS 3: Center Anchors + Auto-Paired Seating Facing Table Center
  // =========================================================================
  if (mode === "smart_room" && byRole.center_anchor.length > 0) {
    const centerPool = [...byRole.center_anchor]
      .filter((c) => !avoidSet.has(c.assetId))
      .sort((a, b) => {
        const pa = (preferredSet.has(a.assetId) ? 10 : 0) + rng() * 2;
        const pb = (preferredSet.has(b.assetId) ? 10 : 0) + rng() * 2;
        return pb - pa;
      });
    const seatingPool = byRole.satellite.filter((c) => !avoidSet.has(c.assetId));
    const step = Math.max(1.3, zone.minSpacingCells * 1.05);
    const wallBreath = 0.55;

    const gridPts: Point2D[] = [];
    // Always test exact centroid first so signature centerpieces (orrery, map table, altar) land dead-center!
    if (pointInPolygon(topo.centroid, zone.polygon)) {
      gridPts.push(topo.centroid);
    }
    for (let y = topo.minY + 0.9; y <= topo.maxY - 0.9; y += step * 0.6) {
      for (let x = topo.minX + 0.9; x <= topo.maxX - 0.9; x += step * 0.6) {
        const jx = x + (rng() - 0.5) * step * 0.22 * (1 - orderliness * 0.5);
        const jy = y + (rng() - 0.5) * step * 0.22 * (1 - orderliness * 0.5);
        if (pointInPolygon({ x: jx, y: jy }, zone.polygon)) {
          gridPts.push({ x: jx, y: jy });
        }
      }
    }
    if (gridPts.length > 1) {
      const rest = gridPts.slice(1).sort(
        (a, b) =>
          Math.hypot(a.x - topo.centroid.x, a.y - topo.centroid.y) -
          Math.hypot(b.x - topo.centroid.x, b.y - topo.centroid.y) +
          (rng() - 0.5) * 1.0,
      );
      gridPts.splice(1, gridPts.length - 1, ...rest);
    }

    const maxCenterItems = Math.max(1, Math.min(12, Math.floor(topo.area / (step * step * 2.1)) + 1));
    let centerPlaced = 0;

    for (const pt of gridPts) {
      if (centerPlaced >= maxCenterItems || centerPool.length === 0) break;
      const cand = centerPool[centerPlaced % centerPool.length];
      // Prevent duplicating signature circular centerpieces like Astral Orrery or Planar Map Table
      if (/(orrery|planar_map_table|obelisk|fountain|sundial)/i.test(cand.assetId) && (placedCounts.get(cand.assetId) ?? 0) >= 1) {
        centerPlaced++;
        continue;
      }

      const scale = sampleScale();
      const rotBase =
        cand.profile.frontDir === "none"
          ? topo.dominantAxisRad + (rng() > 0.5 ? Math.PI / 2 : 0)
          : topo.dominantAxisRad;
      const rotRad = normalizeAngleRad(rotBase + jitterRad(0.08));
      const w = cand.footprint.widthCells * scale;
      const h = cand.footprint.heightCells * scale;
      const isRoundCenterpiece = cand.profile.frontDir === "none" && Math.abs(w - h) <= 0.45;
      // Round centerpieces (orrery, round oak tables, octagonal planar map tables) shouldn't be blocked by square-corner diagonal bloat
      const colFactor = isRoundCenterpiece ? 0.82 : 1.0;
      const box: OrientedBox = { cx: pt.x, cy: pt.y, halfW: w * 0.5 * colFactor, halfH: h * 0.5 * colFactor, rotRad };
      const solidPad = centerPlaced === 0 && isRoundCenterpiece ? 0.24 : Math.max(0.26, step * 0.24);

      if (!obbInsidePolygon(box, zone.polygon, 0.22)) continue;
      if (hitsOtherWall(box, undefined, isRoundCenterpiece ? 0.65 : wallBreath)) continue;
      if (hitsDoorsOrWalkway(box, cand.profile.doorBehavior)) continue;
      if (hitsAnySolid(box, solidPad)) continue;
      if (hitsWaterOrPath(box)) continue;

      const tableBox = recordPlacement(cand, pt.x, pt.y, scale, rotRad, {
        zOrder: 14,
        addSolid: true,
      });
      centerPlaced++;

      const isAlreadySet = /_set\b|dining_set|round_set|greenhouse_planter|target_dummy/i.test(cand.assetId);
      if (pairSeating && cand.profile.supportSurface && !isAlreadySet && seatingPool.length > 0) {
        const chairCand = seatingPool[Math.floor(rng() * seatingPool.length)];
        const cScale = Math.min(1.05, Math.max(0.85, sampleScale()));
        const cW = chairCand.footprint.widthCells * cScale;
        const cH = chairCand.footprint.heightCells * cScale;
        const chairDepth =
          chairCand.profile.frontDir === "east" || chairCand.profile.frontDir === "west" ? cW : cH;

        const ux = Math.cos(tableBox.rotRad);
        const uy = Math.sin(tableBox.rotRad);
        const vx = -uy;
        const vy = ux;
        const seats: Array<{ x: number; y: number; faceAngle: number }> = [];

        const longSlots = Math.max(1, Math.min(3, Math.floor((tableBox.halfW * 2) / Math.max(0.75, cW + 0.18))));
        for (let s = 0; s < longSlots; s++) {
          const offsetAlong =
            longSlots === 1
              ? 0
              : ((s / (longSlots - 1)) * 2 - 1) * Math.max(0, tableBox.halfW - cW * 0.55);
          const distOut = tableBox.halfH + chairDepth * 0.42 + 0.08;
          seats.push({
            x: tableBox.cx + ux * offsetAlong - vx * distOut,
            y: tableBox.cy + uy * offsetAlong - vy * distOut,
            faceAngle: Math.atan2(vy, vx),
          });
          seats.push({
            x: tableBox.cx + ux * offsetAlong + vx * distOut,
            y: tableBox.cy + uy * offsetAlong + vy * distOut,
            faceAngle: Math.atan2(-vy, -vx),
          });
        }
        if (tableBox.halfH >= 0.45) {
          const distEnd = tableBox.halfW + chairDepth * 0.42 + 0.08;
          seats.push(
            {
              x: tableBox.cx - ux * distEnd,
              y: tableBox.cy - uy * distEnd,
              faceAngle: Math.atan2(uy, ux),
            },
            {
              x: tableBox.cx + ux * distEnd,
              y: tableBox.cy + uy * distEnd,
              faceAngle: Math.atan2(-uy, -ux),
            },
          );
        }

        for (const seat of seats) {
          const slideJitter = (rng() - 0.5) * 0.14 * (1 - orderliness * 0.8);
          const sx = seat.x + Math.cos(seat.faceAngle + Math.PI / 2) * slideJitter;
          const sy = seat.y + Math.sin(seat.faceAngle + Math.PI / 2) * slideJitter;
          const sRot =
            computeFacingRotationRad(seat.faceAngle, chairCand.profile.frontDir) + jitterRad(0.18);
          const sBox: OrientedBox = { cx: sx, cy: sy, halfW: cW * 0.5, halfH: cH * 0.5, rotRad: sRot };

          if (!obbInsidePolygon(sBox, zone.polygon, 0.06)) continue;
          if (hitsOtherWall(sBox, undefined, 0.12)) continue;
          if (hitsDoorsOrWalkway(sBox, chairCand.profile.doorBehavior)) continue;
          if (hitsAnySolid(sBox, 0.04, tableBox)) continue;
          if (hitsWaterOrPath(sBox)) continue;

          recordPlacement(chairCand, sx, sy, cScale, sRot, {
            zOrder: 13,
            addSolid: true,
            recolorVariant: "accent",
          });
        }
      }
    }
  }

  // =========================================================================
  // PASS 4: Corner Accents (Lamps, Potted Plants, Cloak Stands, Braziers, Armillaries)
  // =========================================================================
  if ((mode === "smart_room" || mode === "wall_perimeter") && byRole.corner_hug.length > 0 && topo.corners.length > 0) {
    const cornerPool = [...byRole.corner_hug]
      .filter((c) => !avoidSet.has(c.assetId))
      .sort((a, b) => {
        const sa = (preferredSet.has(a.assetId) ? 8 : 0) + rng() * 3;
        const sb = (preferredSet.has(b.assetId) ? 8 : 0) + rng() * 3;
        return sb - sa;
      });
    const orderedCorners = shuffled(topo.corners, rng);
    let cornerIdx = 0;

    for (const corner of orderedCorners) {
      if (cornerPool.length === 0) break;
      const cand = cornerPool[cornerIdx % cornerPool.length];
      const scale = sampleScale();
      const w = cand.footprint.widthCells * scale;
      const h = cand.footprint.heightCells * scale;
      const radius = Math.max(w, h) * 0.5;
      const offset = corner.wallThickness * 0.5 + radius + (cand.profile.wallMarginCells ?? 0.1);
      const cx = corner.x + corner.bx * offset;
      const cy = corner.y + corner.by * offset;
      const rotRad =
        cand.profile.frontDir === "none"
          ? rng() * Math.PI * 2
          : computeFacingRotationRad(corner.bisectorAngle, cand.profile.frontDir) + jitterRad(0.12);
      const box: OrientedBox = { cx, cy, halfW: w * 0.5, halfH: h * 0.5, rotRad };

      if (!obbInsidePolygon(box, zone.polygon, 0.04)) continue;
      if (hitsDoorsOrWalkway(box, cand.profile.doorBehavior)) continue;
      if (hitsAnySolid(box, 0.08)) continue;
      if (hitsWaterOrPath(box)) continue;

      recordPlacement(cand, cx, cy, scale, rotRad, {
        zOrder: 15,
        addSolid: true,
      });
      cornerIdx++;
    }
  }

  // =========================================================================
  // PASS 5: Tabletop & Surface Dressing (zOrder 18 ON TOP of tables/desks/planters!)
  // =========================================================================
  const rawSurfacePool =
    mode === "surface_dress"
      ? candidates.filter((c) => c.profile.role !== "floor_overlay")
      : byRole.surface_clutter.filter(
          (c) => !avoidSet.has(c.assetId) && !/(quilt_blanket|bolster_pillow)/i.test(c.assetId),
        );

  if (dressSurfaces && rawSurfacePool.length > 0 && surfaceHosts.length > 0 && clutterDensity > 0.02) {
    // Weighted pool gives personality-preferred tabletop props 3x higher draw rate
    const weightedSurfacePool: ResolvedPropCandidate[] = [];
    for (const c of rawSurfacePool) {
      const copies = preferredSet.has(c.assetId) ? 3 : 1;
      for (let k = 0; k < copies; k++) weightedSurfacePool.push(c);
    }

    for (const host of surfaceHosts) {
      const hostArea = host.box.halfW * 2 * (host.box.halfH * 2);
      const targetItems = Math.max(
        1,
        Math.min(6, Math.round(hostArea * (0.45 + clutterDensity * 1.15))),
      );
      const surfacePlaced: OrientedBox[] = [];
      const ux = Math.cos(host.box.rotRad);
      const uy = Math.sin(host.box.rotRad);
      const vx = -uy;
      const vy = ux;

      // Semantic match boost for specialized surfaces (e.g., owls onto perch rails, flyers onto noticeboards!)
      const isOwlPerch = /owl_perch/i.test(host.hostAssetId ?? "");
      const isNoticeboard = /noticeboard/i.test(host.hostAssetId ?? "");
      const hostPool = isOwlPerch
        ? rawSurfacePool.filter((c) => /owl/i.test(c.assetId))
        : isNoticeboard
          ? rawSurfacePool.filter((c) => /flyer|paper|scroll/i.test(c.assetId))
          : weightedSurfacePool;
      const effectivePool = hostPool.length > 0 ? hostPool : weightedSurfacePool;

      for (let attempt = 0; attempt < targetItems * 7 && surfacePlaced.length < targetItems; attempt++) {
        const cand = effectivePool[Math.floor(rng() * effectivePool.length)];
        const baseScale = Math.min(0.95, Math.max(0.55, sampleScale() * 0.82));
        const fitScale = Math.min(
          baseScale,
          (host.box.halfW * 1.35) / Math.max(0.25, cand.footprint.widthCells),
          (host.box.halfH * 1.35) / Math.max(0.25, cand.footprint.heightCells),
        );
        if (fitScale < 0.35) continue;

        const w = cand.footprint.widthCells * fitScale;
        const h = cand.footprint.heightCells * fitScale;
        const availW = Math.max(0.02, host.box.halfW * 0.78 - w * 0.45);
        const availH = Math.max(0.02, host.box.halfH * 0.78 - h * 0.45);
        const lx = (rng() * 2 - 1) * availW;
        const ly = (rng() * 2 - 1) * availH;
        const wx = host.box.cx + ux * lx + vx * ly;
        const wy = host.box.cy + uy * lx + vy * ly;
        const rotRad =
          cand.profile.frontDir === "none"
            ? rng() * Math.PI * 2
            : normalizeAngleRad(host.box.rotRad + jitterRad(0.32));
        const itemBox: OrientedBox = { cx: wx, cy: wy, halfW: w * 0.5, halfH: h * 0.5, rotRad };

        if (surfacePlaced.some((p) => obbIntersectsObb(itemBox, p, 0.04))) continue;
        recordPlacement(cand, wx, wy, fitScale, rotRad, {
          zOrder: Math.max(18, host.zOrder + 3),
          addSolid: false,
          flipX: rng() > 0.5,
          roleOverride: "surface_clutter",
        });
        surfacePlaced.push(itemBox);
      }
    }
  }

  // =========================================================================
  // PASS 6: Ambient Floor Clutter (Leftover organic/storage props in open floor)
  // =========================================================================
  const spareFloorPool =
    mode === "smart_room"
      ? [
          ...byRole.free_organic.filter((c) => !avoidSet.has(c.assetId)),
          ...(byRole.wall_hug.length === 0 && byRole.center_anchor.length === 0 ? byRole.corner_hug : []),
          ...(surfaceHosts.length === 0 ? rawSurfacePool : []),
        ]
      : [];

  if (spareFloorPool.length > 0 && clutterDensity > 0.05) {
    const spacing = Math.max(0.7, zone.minSpacingCells);
    const maxSpare = Math.max(
      1,
      Math.min(28, Math.round((topo.area / (spacing * spacing)) * (0.25 + clutterDensity * 0.65))),
    );
    let placedSpare = 0;

    for (let attempt = 0; attempt < maxSpare * 14 && placedSpare < maxSpare; attempt++) {
      const cand = spareFloorPool[Math.floor(rng() * spareFloorPool.length)];
      const scale = sampleScale();
      const w = cand.footprint.widthCells * scale;
      const h = cand.footprint.heightCells * scale;
      const px = topo.minX + rng() * (topo.maxX - topo.minX);
      const py = topo.minY + rng() * (topo.maxY - topo.minY);
      const rotRad = rng() * Math.PI * 2;
      const box: OrientedBox = { cx: px, cy: py, halfW: w * 0.5, halfH: h * 0.5, rotRad };

      if (!obbInsidePolygon(box, zone.polygon, 0.15)) continue;
      if (hitsOtherWall(box, undefined, 0.28)) continue;
      if (hitsDoorsOrWalkway(box, cand.profile.doorBehavior)) continue;
      if (hitsAnySolid(box, Math.max(0.18, spacing * 0.25))) continue;
      if (hitsWaterOrPath(box)) continue;

      recordPlacement(cand, px, py, scale, rotRad, {
        zOrder: 13,
        addSolid: true,
        flipX: rng() > 0.5,
      });
      placedSpare++;
    }
  }

  return placements;
}

// ---------------------------------------------------------------------------
// Optional Room Auto-Lighting Helper (Generates Atmospheric 2D Lights!)
// ---------------------------------------------------------------------------

export function generateRoomLightsForZone(
  zone: Pick<ScatterZone, "id" | "name" | "polygon" | "placements" | "layoutMode">,
): LightNode[] {
  const lights: LightNode[] = [];
  const minDistSq = 3.2 * 3.2;

  const isFarEnough = (x: number, y: number) =>
    lights.every((l) => (l.x - x) * (l.x - x) + (l.y - y) * (l.y - y) >= minDistSq);

  // Prioritize strongest emitters first (hearths, crystals, braziers, floor lamps, then candles)
  const prioritized = [...zone.placements].sort((a, b) => {
    const sa = classifyLightEmitter(a.assetId)?.priority ?? 0;
    const sb = classifyLightEmitter(b.assetId)?.priority ?? 0;
    return sb - sa;
  });

  const maxLights = zone.layoutMode === "courtyard_quad" ? 6 : 3;
  for (const pl of prioritized) {
    if (lights.length >= maxLights) break;
    const spec = classifyLightEmitter(pl.assetId);
    if (!spec) continue;
    if (!isFarEnough(pl.x, pl.y)) continue;
    lights.push({
      id: `lgt-auto-${zone.id}-${lights.length}`,
      name: `${zone.name} · ${spec.label}`,
      x: Math.round(pl.x * 100) / 100,
      y: Math.round(pl.y * 100) / 100,
      radiusCells: spec.radiusCells,
      intensity: spec.intensity,
      colorHex: spec.colorHex,
      castShadows: true,
      coneAngleDeg: 360,
      directionRad: 0,
      flicker: spec.flicker,
    });
  }

  // Fallback ambient warm sconce/pendant at room centroid if no emissive prop was placed
  if (lights.length === 0 && zone.polygon.length >= 3) {
    const { centroid } = computePolygonAreaAndCentroid(zone.polygon);
    lights.push({
      id: `lgt-auto-${zone.id}-0`,
      name: `${zone.name} · Ambient Glow`,
      x: Math.round(centroid.x * 100) / 100,
      y: Math.round(centroid.y * 100) / 100,
      radiusCells: 5.0,
      intensity: 0.72,
      colorHex: "#FBBF24",
      castShadows: true,
      coneAngleDeg: 360,
      directionRad: 0,
      flicker: false,
    });
  }

  return lights;
}

/**
 * Summarizes placed roles for crisp Inspector readouts (e.g. "1 rug · 5 wall · 2 tables · 6 seats · 8 clutter").
 */
export function summarizeScatterRoles(placements: ScatterPlacement[]): string {
  const counts: Partial<Record<AssetPlacementRole, number>> = {};
  for (const p of placements) {
    if (!p.role) continue;
    counts[p.role] = (counts[p.role] ?? 0) + 1;
  }
  const parts: string[] = [];
  if (counts.floor_overlay) parts.push(`${counts.floor_overlay} rug${counts.floor_overlay > 1 ? "s" : ""}`);
  if (counts.wall_hug) parts.push(`${counts.wall_hug} wall`);
  if (counts.center_anchor) parts.push(`${counts.center_anchor} center`);
  if (counts.satellite) parts.push(`${counts.satellite} seat${counts.satellite > 1 ? "s" : ""}`);
  if (counts.corner_hug) parts.push(`${counts.corner_hug} corner`);
  if (counts.surface_clutter) parts.push(`${counts.surface_clutter} tabletop`);
  if (counts.free_organic) parts.push(`${counts.free_organic} organic`);
  return parts.join(" · ");
}
