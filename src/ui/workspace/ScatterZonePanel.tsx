import React, { useMemo, useState } from "react";
import {
  Check,
  Compass,
  Copy,
  Layers,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import {
  DOOR_BEHAVIOR_LABELS,
  FRONT_DIR_LABELS,
  PLACEMENT_ROLE_LABELS,
  resolveAssetPlacementProfile,
} from "@/engine/assetPlacementProfile";
import {
  ROOM_ARCHETYPES,
  SCATTER_COLOR_PALETTES,
  summarizeScatterRoles,
} from "@/engine/smartScatterEngine";
import { useVaultStore } from "@/store/vaultStore";
import type {
  AssetDoorBehavior,
  AssetFrontDir,
  AssetPlacementRole,
  ScatterDrawMode,
  ScatterLayoutMode,
  ScatterPlacement,
  VaultAsset,
} from "@/types/map";

export interface ScatterPreset {
  id: string;
  label: string;
  group: "outdoor" | "indoor";
  spacing: number;
  minScale: number;
  maxScale: number;
  assetIds: string[];
}

export const SCATTER_PRESETS: ScatterPreset[] = [
  // --- OUTDOOR SCATTER PRESETS ---
  {
    id: "woodland",
    label: "Woodland Trees",
    group: "outdoor",
    spacing: 2.6,
    minScale: 0.78,
    maxScale: 1.15,
    assetIds: [
      "modular-suite/props/trees_deciduous/tree_oak_broad.png",
      "modular-suite/props/trees_deciduous/tree_ancient_oak.png",
      "modular-suite/props/trees_deciduous/tree_birch_silver.png",
      "modular-suite/props/trees_biomes/tree_dark_pine.png",
      "modular-suite/props/trees_biomes/tree_tall_spruce.png",
      "modular-suite/props/flora/bush_round_green.png",
    ],
  },
  {
    id: "autumn",
    label: "Autumn Grove",
    group: "outdoor",
    spacing: 2.4,
    minScale: 0.78,
    maxScale: 1.12,
    assetIds: [
      "modular-suite/props/trees_deciduous/tree_autumn_maple_red.png",
      "modular-suite/props/trees_deciduous/tree_golden_birch.png",
      "modular-suite/props/flora/bush_autumn_russet.png",
      "modular-suite/props/flora/bush_autumn_gold.png",
      "modular-suite/modular/dec_autumn_leaves_a.png",
      "modular-suite/modular/dec_autumn_leaves_b.png",
    ],
  },
  {
    id: "garden",
    label: "Park & Flora",
    group: "outdoor",
    spacing: 1.7,
    minScale: 0.75,
    maxScale: 1.08,
    assetIds: [
      "modular-suite/props/trees_deciduous/tree_cherry_blossom.png",
      "modular-suite/props/flora/bush_white_blossom.png",
      "modular-suite/props/flora/bush_trimmed_boxwood.png",
      "modular-suite/props/flora/flora_woodland_fern.png",
      "modular-suite/props/flora/flora_yellow_wildflowers.png",
      "modular-suite/props/flora/flora_lavender_clump.png",
    ],
  },
  {
    id: "rocks",
    label: "Rocks & Forest",
    group: "outdoor",
    spacing: 1.9,
    minScale: 0.75,
    maxScale: 1.15,
    assetIds: [
      "modular-suite/props/rocks_nature/rock_smooth_river.png",
      "modular-suite/props/rocks_nature/rock_jagged_granite.png",
      "modular-suite/props/rocks_nature/rock_mossy_boulder.png",
      "modular-suite/props/rocks_nature/nature_fresh_stump.png",
      "modular-suite/props/rocks_nature/nature_mossy_log.png",
      "modular-suite/props/rocks_nature/nature_mushroom_ring.png",
      "modular-suite/props/rocks_nature/nature_pebble_scatter.png",
    ],
  },
  {
    id: "alley",
    label: "Alley Clutter",
    group: "outdoor",
    spacing: 1.75,
    minScale: 0.76,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/docks_streets/doc_stenciled_crate.png",
      "modular-suite/props/sewers_alleys/sew_alley_trash_barrel.png",
      "modular-suite/props/sewers_alleys/sew_broken_crate_debris.png",
      "modular-suite/props/sewers_alleys/sew_burlap_trash_sack.png",
      "modular-suite/props/sewers_alleys/sew_scattered_bottles.png",
      "modular-suite/modular/crate_oak_sm.png",
      "modular-suite/modular/barrel_oak_closed.png",
    ],
  },
  {
    id: "market",
    label: "Market Cargo",
    group: "outdoor",
    spacing: 1.75,
    minScale: 0.8,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/market_tailor/mkt_apple_crate.png",
      "modular-suite/props/market_tailor/mkt_produce_crate.png",
      "modular-suite/props/market_tailor/mkt_open_grain_barrel.png",
      "modular-suite/props/market_tailor/mkt_tied_burlap_sack.png",
      "modular-suite/props/market_tailor/mkt_coiled_rope_basket.png",
      "modular-suite/modular/crate_pine_slatted.png",
    ],
  },
  {
    id: "graveyard",
    label: "Graveyard",
    group: "outdoor",
    spacing: 2.2,
    minScale: 0.82,
    maxScale: 1.08,
    assetIds: [
      "modular-suite/props/funeral/fun_mossy_tombstone.png",
      "modular-suite/props/funeral/fun_celtic_cross_grave.png",
      "modular-suite/props/funeral/fun_white_lily_wreath.png",
      "modular-suite/props/trees_biomes/tree_dead_gnarled.png",
      "modular-suite/props/flora/bush_thorny_bramble.png",
      "modular-suite/modular/arch_grave_headstone_rd.png",
    ],
  },
  {
    id: "lakeshore",
    label: "Lakeshore & Reeds",
    group: "outdoor",
    spacing: 1.75,
    minScale: 0.78,
    maxScale: 1.1,
    assetIds: [
      "modular-suite/props/water_flora_banks/wat_lily_lotus_pink.png",
      "modular-suite/props/water_flora_banks/wat_lily_pad_bed.png",
      "modular-suite/props/water_flora_banks/wat_cattail_tuft_top.png",
      "modular-suite/props/water_flora_banks/wat_sedge_grass_bank.png",
      "modular-suite/props/water_flora_banks/wat_marsh_marigold.png",
      "modular-suite/props/water_flora_banks/wat_wet_cobble_cluster.png",
      "modular-suite/props/water_flora_banks/wat_riverbank_fern.png",
    ],
  },
  {
    id: "lakebed",
    label: "Submerged Lakebed",
    group: "outdoor",
    spacing: 2.1,
    minScale: 0.76,
    maxScale: 1.08,
    assetIds: [
      "modular-suite/props/water_wildlife_submerged/wat_submerged_pebbles.png",
      "modular-suite/props/water_wildlife_submerged/wat_koi_school.png",
      "modular-suite/props/water_wildlife_submerged/wat_alpine_trout_trio.png",
      "modular-suite/props/water_flora_banks/wat_submerged_kelp.png",
      "modular-suite/props/water_flora_banks/wat_submerged_boulder.png",
      "modular-suite/props/water_ripples_foam/wat_caustics_patch.png",
    ],
  },
  {
    id: "shipyard",
    label: "Shipyard & Cargo",
    group: "outdoor",
    spacing: 1.9,
    minScale: 0.78,
    maxScale: 1.08,
    assetIds: [
      "modular-suite/props/shipyard_building/yard_pine_deck_planks.png",
      "modular-suite/props/shipyard_building/yard_curved_hull_ribs.png",
      "modular-suite/props/shipyard_building/yard_wood_shavings_pile.png",
      "modular-suite/props/shipyard_building/yard_caulking_mallet_oakum.png",
      "modular-suite/props/ship_cargo_hold/cargo_braced_shipping_crate.png",
      "modular-suite/props/ship_cargo_hold/cargo_hemp_rope_bales.png",
      "modular-suite/props/ship_cargo_hold/cargo_strapped_lumber_spars.png",
    ],
  },
  {
    id: "cavern",
    label: "Cavern & Ruins",
    group: "outdoor",
    spacing: 2.0,
    minScale: 0.78,
    maxScale: 1.15,
    assetIds: [
      "modular-suite/props/mining_cavern/min_cyan_crystals.png",
      "modular-suite/props/mining_cavern/min_amethyst_crystals.png",
      "modular-suite/props/mining_cavern/min_cave_stalagmite.png",
      "modular-suite/props/mining_cavern/min_giant_glow_shroom.png",
      "modular-suite/props/mining_cavern/min_cavern_rubble.png",
      "modular-suite/modular/dec_pebbles_b.png",
    ],
  },

  // --- INDOOR CLUTTER SCATTER PRESETS ---
  {
    id: "indoor-tavern",
    label: "Tavern Clutter",
    group: "indoor",
    spacing: 1.35,
    minScale: 0.8,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/tavern_clutter/tav_foamy_ale_mug.png",
      "modular-suite/props/tavern_clutter/tav_wine_bottle_goblet.png",
      "modular-suite/props/tavern_clutter/tav_pewter_place_setting.png",
      "modular-suite/props/tavern_clutter/tav_hot_stew_bowl.png",
      "modular-suite/props/tavern_clutter/tav_playing_cards.png",
      "modular-suite/props/tavern_clutter/tav_leather_dice_cup.png",
      "modular-suite/props/tavern_clutter/tav_brass_chamberstick.png",
      "modular-suite/props/tavern_clutter/tav_spilled_ale_mug.png",
    ],
  },
  {
    id: "indoor-bakery",
    label: "Bakery & Pantry",
    group: "indoor",
    spacing: 1.4,
    minScale: 0.8,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/bakery/bak_braided_loaf.png",
      "modular-suite/props/bakery/bak_baguette_basket.png",
      "modular-suite/props/bakery/bak_lattice_cherry_pie.png",
      "modular-suite/props/bakery/bak_croissant_tray.png",
      "modular-suite/props/bakery/bak_flour_sack.png",
      "modular-suite/props/bakery/bak_open_flour_barrel.png",
      "modular-suite/props/bakery/bak_jam_honey_jars.png",
      "modular-suite/modular/dec_flour_spill.png",
    ],
  },
  {
    id: "indoor-kitchen",
    label: "Kitchen Clutter",
    group: "indoor",
    spacing: 1.35,
    minScale: 0.78,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/kitchen/kit_cast_iron_skillet.png",
      "modular-suite/props/kitchen/kit_copper_stockpot.png",
      "modular-suite/props/kitchen/kit_chopping_board_knives.png",
      "modular-suite/props/kitchen/kit_cheese_wheel.png",
      "modular-suite/props/kitchen/kit_sourdough_boule.png",
      "modular-suite/props/kitchen/kit_spice_jars.png",
      "modular-suite/props/kitchen/kit_vegetable_basket.png",
      "modular-suite/props/kitchen/kit_ceramic_plate_stack.png",
    ],
  },
  {
    id: "indoor-clinic",
    label: "Doctor & Clinic",
    group: "indoor",
    spacing: 1.4,
    minScale: 0.8,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/doctor_apothecary/doc_surgical_tray.png",
      "modular-suite/props/doctor_apothecary/doc_mortar_pestle.png",
      "modular-suite/props/doctor_apothecary/doc_medicine_vials.png",
      "modular-suite/props/doctor_apothecary/doc_bandages_gauze.png",
      "modular-suite/props/doctor_apothecary/doc_specimen_jar.png",
      "modular-suite/props/doctor_apothecary/doc_anatomy_scroll.png",
      "modular-suite/props/doctor_apothecary/doc_dried_lavender.png",
      "modular-suite/props/doctor_apothecary/doc_leather_satchel.png",
    ],
  },
  {
    id: "indoor-office",
    label: "Post & Study",
    group: "indoor",
    spacing: 1.3,
    minScale: 0.8,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/post_office/po_tied_letter_stack.png",
      "modular-suite/props/post_office/po_wax_sealed_envelope.png",
      "modular-suite/props/post_office/po_quill_inkwell.png",
      "modular-suite/props/post_office/po_open_ledger.png",
      "modular-suite/props/post_office/po_brown_parcel.png",
      "modular-suite/props/post_office/po_rubber_stamp_pad.png",
      "modular-suite/props/post_office/po_gold_coin_stacks.png",
      "modular-suite/props/school_courtroom/sch_legal_ledger_stack.png",
    ],
  },
  {
    id: "indoor-library",
    label: "Library & Alchemy",
    group: "indoor",
    spacing: 1.35,
    minScale: 0.8,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/library_alchemy/arc_glowing_grimoire.png",
      "modular-suite/props/library_alchemy/arc_stacked_tomes.png",
      "modular-suite/props/library_alchemy/arc_ribbon_scrolls.png",
      "modular-suite/props/library_alchemy/arc_potion_trio.png",
      "modular-suite/props/library_alchemy/arc_candle_skull.png",
      "modular-suite/props/library_alchemy/arc_brass_hourglass.png",
      "modular-suite/props/library_alchemy/arc_glowing_mortar.png",
      "modular-suite/props/library_alchemy/arc_alembic_still.png",
    ],
  },
  {
    id: "indoor-forge",
    label: "Forge & Workshop",
    group: "indoor",
    spacing: 1.5,
    minScale: 0.8,
    maxScale: 1.08,
    assetIds: [
      "modular-suite/props/blacksmith/bs_tongs_hammer.png",
      "modular-suite/props/blacksmith/bs_iron_ingot_stack.png",
      "modular-suite/props/blacksmith/bs_horseshoes_set.png",
      "modular-suite/props/blacksmith/bs_saw_mallet.png",
      "modular-suite/props/blacksmith/bs_chain_rope_coil.png",
      "modular-suite/props/blacksmith/bs_open_toolbox.png",
      "modular-suite/props/blacksmith/bs_coal_pile.png",
      "modular-suite/modular/dec_sawdust_pile.png",
    ],
  },
  {
    id: "indoor-cellar",
    label: "Cellar Storage",
    group: "indoor",
    spacing: 1.65,
    minScale: 0.8,
    maxScale: 1.08,
    assetIds: [
      "modular-suite/modular/crate_oak_sm.png",
      "modular-suite/modular/crate_oak_md.png",
      "modular-suite/modular/crate_walnut_iron.png",
      "modular-suite/modular/barrel_oak_closed.png",
      "modular-suite/modular/barrel_walnut_closed.png",
      "modular-suite/modular/barrel_lying_dark.png",
      "modular-suite/modular/sack_burlap_sm.png",
      "modular-suite/modular/basket_empty_round.png",
    ],
  },
  {
    id: "indoor-home",
    label: "Home & Parlor",
    group: "indoor",
    spacing: 1.45,
    minScale: 0.8,
    maxScale: 1.05,
    assetIds: [
      "modular-suite/props/bedroom_home/home_laundry_basket.png",
      "modular-suite/props/bedroom_home/home_potted_fern.png",
      "modular-suite/props/bedroom_home/home_blue_flower_vase.png",
      "modular-suite/props/bedroom_home/home_patchwork_quilts.png",
      "modular-suite/props/bedroom_home/home_rush_seat_stool.png",
      "modular-suite/props/bedroom_home/home_sleeping_tabby_cat.png",
      "modular-suite/props/music_theater_tea/tea_porcelain_set.png",
      "modular-suite/props/music_theater_tea/tea_chess_board.png",
    ],
  },
  {
    id: "indoor-ship-deck",
    label: "Ship Deck & Hold",
    group: "indoor",
    spacing: 1.6,
    minScale: 0.78,
    maxScale: 1.06,
    assetIds: [
      "modular-suite/props/ship_masts_sails/ship_coiled_halyard_rope.png",
      "modular-suite/props/ship_anchors_mooring/ship_coiled_anchor_chain.png",
      "modular-suite/props/ship_crew_galley/ship_mop_holystone_bucket.png",
      "modular-suite/props/ship_crew_galley/ship_sailor_ditty_bag.png",
      "modular-suite/props/ship_crew_galley/ship_hardtack_barrel.png",
      "modular-suite/props/ship_cargo_hold/cargo_braced_shipping_crate.png",
      "modular-suite/props/ship_cargo_hold/cargo_burlap_grain_sacks.png",
      "modular-suite/props/ship_ornaments_damage/ship_plank_repair_patch.png",
    ],
  },
  {
    id: "indoor-dungeon",
    label: "Dungeon & Armory",
    group: "indoor",
    spacing: 1.55,
    minScale: 0.8,
    maxScale: 1.08,
    assetIds: [
      "modular-suite/props/armory_dungeon/arm_iron_shackles.png",
      "modular-suite/props/armory_dungeon/arm_round_shield.png",
      "modular-suite/props/armory_dungeon/arm_crossed_swords.png",
      "modular-suite/props/armory_dungeon/arm_bear_trap.png",
      "modular-suite/props/armory_dungeon/arm_iron_caltrops.png",
      "modular-suite/props/armory_dungeon/arm_rusty_bucket.png",
      "modular-suite/props/mining_cavern/min_corner_cobweb.png",
      "modular-suite/modular/dec_rubble_chips_a.png",
    ],
  },
];

const QUICK_FILTERS = [
  { id: "all", label: "All" },
  { id: "furniture", label: "Furniture" },
  { id: "rug", label: "Rugs" },
  { id: "tree", label: "Trees" },
  { id: "bush", label: "Bushes" },
  { id: "rock", label: "Rocks" },
  { id: "crate", label: "Crates" },
  { id: "food", label: "Food" },
  { id: "office", label: "Study" },
  { id: "medical", label: "Clinic" },
  { id: "arcane", label: "Arcane" },
  { id: "ship", label: "Ships" },
];

const LAYOUT_MODE_OPTIONS: Array<{
  id: ScatterLayoutMode;
  label: string;
  hint: string;
}> = [
  {
    id: "smart_room",
    label: "Room",
    hint: "Rugs → Wall-hugging furniture facing inward + paired desk chairs/bed trunks → Tables + chairs → Corners → Tabletop clutter",
  },
  {
    id: "wall_perimeter",
    label: "Wall Hug",
    hint: "Snap selected props flush along straight or curved walls and corners facing inward (skips doors)",
  },
  {
    id: "surface_dress",
    label: "Tabletop",
    hint: "Sprinkle mugs, food, books & clutter strictly on top of existing tables/desks/counters",
  },
  {
    id: "courtyard_quad",
    label: "Courtyard",
    hint: "Focal monument/fountain → Radial inward benches → Perimeter planters/lampposts → Corner trees → Fallen leaves",
  },
  {
    id: "organic",
    label: "Organic",
    hint: "Classic Poisson-disc scatter for forests, rocks, alley debris & water flora",
  },
];

const FRONT_DIRS: AssetFrontDir[] = ["south", "north", "east", "west", "none"];
const ROLES: AssetPlacementRole[] = [
  "wall_hug",
  "center_anchor",
  "satellite",
  "floor_overlay",
  "corner_hug",
  "surface_clutter",
  "free_organic",
];
const DOOR_BEHAVIORS: AssetDoorBehavior[] = ["strict_clear", "avoid_swing", "allow"];

interface ScatterZonePanelProps {
  mode: "edit" | "tool";
  name: string;
  assetIds: string[];
  drawMode?: ScatterDrawMode;
  layoutMode?: ScatterLayoutMode;
  roomArchetypeId?: string | null;
  roomPersonality?: string;
  colorPaletteId?: string;
  minSpacingCells: number;
  minScale: number;
  maxScale: number;
  avoidWalls: boolean;
  avoidPaths: boolean;
  avoidWater?: boolean;
  avoidObjects?: boolean;
  orderliness?: number;
  clutterDensity?: number;
  respectDoorsAndWindows?: boolean;
  pairSeating?: boolean;
  dressSurfaces?: boolean;
  placements?: ScatterPlacement[];
  sourceWallId?: string;
  placedCount?: number;
  seed?: number;
  onChangeName?: (name: string) => void;
  onChangeDrawMode?: (mode: ScatterDrawMode) => void;
  onChangeAssets: (
    nextAssetIds: string[],
    presetLabel?: string,
    extra?: {
      layoutMode?: ScatterLayoutMode;
      roomArchetypeId?: string | null;
      roomPersonality?: string;
      colorPaletteId?: string;
      minSpacingCells?: number;
      minScale?: number;
      maxScale?: number;
      orderliness?: number;
      clutterDensity?: number;
    },
  ) => void;
  onChangeSettings: (partial: {
    layoutMode?: ScatterLayoutMode;
    roomPersonality?: string;
    colorPaletteId?: string;
    minSpacingCells?: number;
    minScale?: number;
    maxScale?: number;
    avoidWalls?: boolean;
    avoidPaths?: boolean;
    avoidWater?: boolean;
    avoidObjects?: boolean;
    orderliness?: number;
    clutterDensity?: number;
    respectDoorsAndWindows?: boolean;
    pairSeating?: boolean;
    dressSurfaces?: boolean;
  }) => void;
  onPlacementOverrideChanged?: () => void;
  onReseed?: () => void;
  onReseedAllFloor?: () => void;
  onAddMatchingLights?: () => void;
  onResyncWalls?: () => void;
  onBakeToObjects?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
}

export const ScatterZonePanel: React.FC<ScatterZonePanelProps> = ({
  mode,
  name,
  assetIds,
  drawMode = "room_fill",
  layoutMode = "organic",
  roomArchetypeId = null,
  roomPersonality = "auto",
  colorPaletteId = "auto",
  minSpacingCells,
  minScale,
  maxScale,
  avoidWalls,
  avoidPaths,
  avoidWater = true,
  avoidObjects = true,
  orderliness = 0.78,
  clutterDensity = 0.55,
  respectDoorsAndWindows = true,
  pairSeating = true,
  dressSurfaces = true,
  placements,
  sourceWallId,
  placedCount,
  seed,
  onChangeName,
  onChangeDrawMode,
  onChangeAssets,
  onChangeSettings,
  onPlacementOverrideChanged,
  onReseed,
  onReseedAllFloor,
  onAddMatchingLights,
  onResyncWalls,
  onBakeToObjects,
  onDuplicate,
  onDelete,
}) => {
  const [search, setSearch] = useState("");
  const [quickFilter, setQuickFilter] = useState("all");
  const [presetTab, setPresetTab] = useState<"rooms" | "outdoor" | "indoor">(
    layoutMode === "organic" ? "outdoor" : "rooms",
  );
  const [editingPropId, setEditingPropId] = useState<string | null>(null);

  const allAssets = useVaultStore((s) => s.assets);
  const selectedVaultAssetId = useVaultStore((s) => s.selectedAssetId);
  const placementOverrides = useVaultStore((s) => s.placementOverrides);
  const setAssetPlacementOverride = useVaultStore((s) => s.setAssetPlacementOverride);
  const clearAssetPlacementOverride = useVaultStore((s) => s.clearAssetPlacementOverride);

  const objectAssets = useMemo(
    () => allAssets.filter((a) => a.category === "object"),
    [allAssets],
  );
  const assetById = useMemo(() => {
    const m = new Map<string, VaultAsset>();
    for (const a of allAssets) m.set(a.id, a);
    return m;
  }, [allAssets]);

  const activeSet = useMemo(() => new Set(assetIds), [assetIds]);

  const selectedVaultObject = useMemo(() => {
    if (!selectedVaultAssetId) return null;
    const found = assetById.get(selectedVaultAssetId);
    return found && found.category === "object" ? found : null;
  }, [assetById, selectedVaultAssetId]);

  const roleBreakdown = useMemo(
    () => (placements && placements.length > 0 ? summarizeScatterRoles(placements) : ""),
    [placements],
  );

  const pickerList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = objectAssets.filter((a) => {
      const hay = `${a.displayName} ${a.id} ${a.tags.join(" ")}`.toLowerCase();
      if (quickFilter !== "all") {
        if (quickFilter === "furniture") {
          if (
            ![
              "bed",
              "table",
              "chair",
              "stool",
              "sofa",
              "desk",
              "bookcase",
              "bookshelf",
              "wardrobe",
              "cabinet",
              "hearth",
              "bar",
              "counter",
              "bench",
              "altar",
            ].some((k) => hay.includes(k))
          ) {
            return false;
          }
        } else if (quickFilter === "rug") {
          if (!["rug", "carpet", "mat", "runner"].some((k) => hay.includes(k))) {
            return false;
          }
        } else if (quickFilter === "crate") {
          if (!["crate", "barrel", "sack", "basket", "chest", "storage"].some((k) => hay.includes(k))) {
            return false;
          }
        } else if (quickFilter === "food") {
          if (
            !["food", "bakery", "kitchen", "tavern", "bread", "cake", "pie", "drink", "tea", "tableware"].some((k) =>
              hay.includes(k),
            )
          ) {
            return false;
          }
        } else if (quickFilter === "office") {
          if (
            !["post_office", "study", "school", "courtroom", "book", "ledger", "letter", "paper", "quill"].some((k) =>
              hay.includes(k),
            )
          ) {
            return false;
          }
        } else if (quickFilter === "medical") {
          if (
            !["doctor", "clinic", "medical", "apothecary", "bandage", "surgical", "herb"].some((k) =>
              hay.includes(k),
            )
          ) {
            return false;
          }
        } else if (quickFilter === "arcane") {
          if (
            !["arcane", "alchemy", "magic", "potion", "crystal", "rune", "grimoire", "scroll"].some((k) =>
              hay.includes(k),
            )
          ) {
            return false;
          }
        } else if (!hay.includes(quickFilter)) {
          return false;
        }
      }
      if (q && !hay.includes(q)) return false;
      return true;
    });
    filtered.sort((a, b) => {
      const aMod = a.id.startsWith("modular-suite/") ? 0 : a.sourceKind === "dcpack" ? 1 : 2;
      const bMod = b.id.startsWith("modular-suite/") ? 0 : b.sourceKind === "dcpack" ? 1 : 2;
      if (aMod !== bMod) return aMod - bMod;
      return a.displayName.localeCompare(b.displayName);
    });
    return filtered.slice(0, 48);
  }, [objectAssets, search, quickFilter]);

  const toggleAsset = (id: string) => {
    if (activeSet.has(id)) {
      if (assetIds.length <= 1) return;
      if (editingPropId === id) setEditingPropId(null);
      onChangeAssets(assetIds.filter((x) => x !== id));
    } else {
      onChangeAssets([...assetIds, id]);
    }
  };

  const editingAsset =
    editingPropId && activeSet.has(editingPropId) ? assetById.get(editingPropId) : null;
  const editingProfile = editingAsset
    ? resolveAssetPlacementProfile(editingAsset, placementOverrides[editingAsset.id])
    : null;
  const hasUserOverride = Boolean(editingPropId && placementOverrides[editingPropId]);
  const isSmartMode = layoutMode !== "organic";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {/* Tool-mode Draw Method Switcher (1-Click Fill Room vs. Draw Polygon) */}
      {mode === "tool" && onChangeDrawMode && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 4,
            padding: 3,
            borderRadius: 6,
            background: "var(--bg-canvas)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <button
            type="button"
            className={`dc-chip ${drawMode === "room_fill" ? "active" : ""}`}
            style={{ justifyContent: "center", height: 24, fontSize: 10 }}
            onClick={() => onChangeDrawMode("room_fill")}
            title="Click inside any walled room to auto-detect its walls & doors and furnish it in 1 click"
          >
            1-Click Room Fill
          </button>
          <button
            type="button"
            className={`dc-chip ${drawMode === "polygon" ? "active" : ""}`}
            style={{ justifyContent: "center", height: 24, fontSize: 10 }}
            onClick={() => onChangeDrawMode("polygon")}
            title="Click custom polygon points on the map (double-click or Enter to finish)"
          >
            Draw Polygon
          </button>
        </div>
      )}

      {/* Edit-mode Name, Live Stats & Re-Seed Bar */}
      {mode === "edit" && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input
              type="text"
              className="dc-input"
              style={{ flex: 1, fontSize: 11, height: 26 }}
              value={name}
              aria-label="Scatter Zone Name"
              onChange={(e) => onChangeName?.(e.target.value)}
            />
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
              padding: "6px 8px",
              borderRadius: 6,
              background: "var(--bg-panel)",
              border: "1px solid var(--border-subtle)",
              fontSize: 11,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4, flexWrap: "wrap" }}>
              <span style={{ color: "var(--text-secondary)" }}>
                <strong style={{ color: "var(--accent-gold)", fontFamily: "var(--font-mono)" }}>
                  {placedCount ?? 0}
                </strong>{" "}
                props ·{" "}
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)" }}>
                  #{seed}
                </span>
              </span>
              <div style={{ display: "inline-flex", gap: 3, flexWrap: "wrap" }}>
                {onAddMatchingLights && (
                  <button
                    type="button"
                    className="dc-chip"
                    style={{ height: 22, fontSize: 9.5, gap: 3, padding: "0 5px" }}
                    onClick={onAddMatchingLights}
                    title="Auto-place warm or arcane 2D lights on hearths, lamps, braziers & crystals in this zone"
                  >
                    <Sun size={10} />
                    <span>+ Lights</span>
                  </button>
                )}
                {sourceWallId && onResyncWalls && (
                  <button
                    type="button"
                    className="dc-chip"
                    style={{ height: 22, fontSize: 9.5, gap: 3, padding: "0 5px" }}
                    onClick={onResyncWalls}
                    title="Re-fit scatter zone polygon to the linked room's current walls"
                  >
                    <span>Re-Fit</span>
                  </button>
                )}
                <button
                  type="button"
                  className="dc-chip active"
                  style={{ height: 22, fontSize: 9.5, gap: 3, padding: "0 6px" }}
                  onClick={onReseed}
                  title="Generate a fresh arrangement with a new seed"
                >
                  <RefreshCw size={10} />
                  <span>Re-Seed</span>
                </button>
                {onReseedAllFloor && (
                  <button
                    type="button"
                    className="dc-chip"
                    style={{ height: 22, fontSize: 9.5, padding: "0 5px" }}
                    onClick={onReseedAllFloor}
                    title="Re-seed every Smart Scatter Zone on this floor with sibling diversity"
                  >
                    <span>All</span>
                  </button>
                )}
              </div>
            </div>
            {roleBreakdown && (
              <div style={{ fontSize: 9.5, color: "#93C5FD", fontFamily: "var(--font-mono)" }}>
                {roleBreakdown}
              </div>
            )}
          </div>
        </>
      )}

      {/* Layout Mode 5-Way Segmented Selector */}
      <div>
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "var(--text-muted)",
            marginBottom: 4,
          }}
        >
          Layout Intelligence
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 3 }}>
          {LAYOUT_MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`dc-chip ${layoutMode === opt.id ? "active" : ""}`}
              style={{ height: 23, fontSize: 9, padding: "0 2px", justifyContent: "center" }}
              title={opt.hint}
              onClick={() => onChangeSettings({ layoutMode: opt.id })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Room Personality & House Color Palette (Smart Scatter v2 Diversity Controls) */}
      {isSmartMode && (() => {
        const activeArch = roomArchetypeId
          ? ROOM_ARCHETYPES.find((a) => a.id === roomArchetypeId)
          : undefined;
        const personalities = activeArch?.personalities ?? [];
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {personalities.length > 0 && (
              <div>
                <div
                  style={{
                    fontSize: 9.5,
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: "var(--text-muted)",
                    marginBottom: 4,
                  }}
                >
                  Room Personality (Sibling Diversity)
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                  <button
                    type="button"
                    className={`dc-chip ${!roomPersonality || roomPersonality === "auto" ? "active" : ""}`}
                    style={{ height: 20, fontSize: 9.5, padding: "0 6px" }}
                    title="Automatically picks an unused personality across sibling rooms on this floor"
                    onClick={() => onChangeSettings({ roomPersonality: "auto" })}
                  >
                    Auto
                  </button>
                  {personalities.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`dc-chip ${roomPersonality === p.id ? "active" : ""}`}
                      style={{ height: 20, fontSize: 9.5, padding: "0 6px" }}
                      title={p.description}
                      onClick={() => onChangeSettings({ roomPersonality: p.id })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 9.5,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "var(--text-muted)",
                  marginBottom: 4,
                }}
              >
                <Palette size={10} />
                <span>House / Room Palette</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                <button
                  type="button"
                  className={`dc-chip ${!colorPaletteId || colorPaletteId === "auto" ? "active" : ""}`}
                  style={{ height: 20, fontSize: 9.5, padding: "0 6px" }}
                  title="Automatically rotates palettes across sibling rooms so adjacent dorms never look identical"
                  onClick={() => onChangeSettings({ colorPaletteId: "auto" })}
                >
                  Auto
                </button>
                {SCATTER_COLOR_PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    className={`dc-chip ${colorPaletteId === pal.id ? "active" : ""}`}
                    style={{ height: 20, fontSize: 9.5, padding: "0 5px", gap: 4 }}
                    title={pal.label}
                    onClick={() => onChangeSettings({ colorPaletteId: pal.id })}
                  >
                    <span
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: "50%",
                        background: `linear-gradient(135deg, ${pal.primaryHex} 50%, ${pal.accentHex} 50%)`,
                        border: "1px solid rgba(255,255,255,0.35)",
                        flexShrink: 0,
                      }}
                    />
                    <span>{pal.shortLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 1. Curated Presets (Room Archetypes / Outdoor / Indoor Clutter) */}
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 5,
            gap: 4,
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--accent-gold)",
            }}
          >
            <Sparkles size={11} />
            <span>Presets</span>
          </span>
          <div style={{ display: "inline-flex", gap: 3 }}>
            <button
              type="button"
              className={`dc-chip ${presetTab === "rooms" ? "active" : ""}`}
              style={{ height: 19, fontSize: 9, padding: "0 5px" }}
              onClick={() => setPresetTab("rooms")}
            >
              Rooms ({ROOM_ARCHETYPES.length})
            </button>
            <button
              type="button"
              className={`dc-chip ${presetTab === "outdoor" ? "active" : ""}`}
              style={{ height: 19, fontSize: 9, padding: "0 5px" }}
              onClick={() => setPresetTab("outdoor")}
            >
              Outdoor ({SCATTER_PRESETS.filter((p) => p.group === "outdoor").length})
            </button>
            <button
              type="button"
              className={`dc-chip ${presetTab === "indoor" ? "active" : ""}`}
              style={{ height: 19, fontSize: 9, padding: "0 5px" }}
              onClick={() => setPresetTab("indoor")}
            >
              Clutter ({SCATTER_PRESETS.filter((p) => p.group === "indoor").length})
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {presetTab === "rooms"
            ? ROOM_ARCHETYPES.map((arch) => (
                <button
                  key={arch.id}
                  type="button"
                  className={`dc-chip ${roomArchetypeId === arch.id ? "active" : ""}`}
                  style={{ height: 22, fontSize: 10, padding: "0 7px" }}
                  title={arch.description}
                  onClick={() => {
                    onChangeAssets([...arch.assetIds], arch.label, {
                      layoutMode: arch.defaultLayoutMode ?? "smart_room",
                      roomArchetypeId: arch.id,
                      roomPersonality: "auto",
                      minSpacingCells: arch.spacing,
                      minScale: arch.minScale,
                      maxScale: arch.maxScale,
                      orderliness: arch.orderliness,
                      clutterDensity: arch.clutterDensity,
                    });
                  }}
                >
                  {arch.shortLabel}
                </button>
              ))
            : SCATTER_PRESETS.filter((p) => p.group === presetTab).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="dc-chip"
                  style={{ height: 22, fontSize: 10, padding: "0 7px" }}
                  onClick={() => {
                    onChangeAssets([...preset.assetIds], preset.label, {
                      layoutMode: presetTab === "indoor" && layoutMode === "surface_dress" ? "surface_dress" : "organic",
                      roomArchetypeId: null,
                      minSpacingCells: preset.spacing,
                      minScale: preset.minScale,
                      maxScale: preset.maxScale,
                    });
                  }}
                >
                  {preset.label}
                </button>
              ))}
        </div>
      </div>

      {/* 2. Active Prop Palette + Inline Tier-2 Front/Role Override */}
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 5,
          }}
        >
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--text-secondary)",
            }}
          >
            Active Props ({assetIds.length})
          </span>
          {selectedVaultObject && !activeSet.has(selectedVaultObject.id) && (
            <button
              type="button"
              className="dc-chip active"
              style={{ height: 20, fontSize: 9, padding: "0 6px", gap: 3 }}
              title={`Add "${selectedVaultObject.displayName}" from the Asset Vault`}
              onClick={() => onChangeAssets([...assetIds, selectedVaultObject.id])}
            >
              <Plus size={10} />
              <span>Add Vault Prop</span>
            </button>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 4,
            padding: 5,
            borderRadius: 6,
            background: "var(--bg-panel)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          {assetIds.map((id) => {
            const meta = assetById.get(id);
            const fallbackUrl = id.startsWith("modular-suite/")
              ? `/assets/modular-suite-cc0/${id.slice("modular-suite/".length)}`
              : id.startsWith("core-fantasy/")
                ? `/assets/core-fantasy-cc0/${id.slice("core-fantasy/".length)}`
                : `/assets/starter-cc0/${id}`;
            const prof = meta ? resolveAssetPlacementProfile(meta, placementOverrides[id]) : null;
            const isEditing = editingPropId === id;
            const hasOv = Boolean(placementOverrides[id]);
            const arrowBadge =
              prof?.frontDir === "south"
                ? "↓"
                : prof?.frontDir === "north"
                  ? "↑"
                  : prof?.frontDir === "east"
                    ? "→"
                    : prof?.frontDir === "west"
                      ? "←"
                      : "○";
            return (
              <div
                key={id}
                title={`${meta?.displayName ?? id}${prof ? ` · ${PLACEMENT_ROLE_LABELS[prof.role]} · Front: ${FRONT_DIR_LABELS[prof.frontDir]}` : ""} — Click tile to tweak Front/Role`}
                onClick={() => setEditingPropId(isEditing ? null : id)}
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  padding: "4px 2px 3px",
                  borderRadius: 5,
                  cursor: "pointer",
                  background: isEditing
                    ? "rgba(56, 189, 248, 0.22)"
                    : "rgba(229, 169, 60, 0.1)",
                  border: `1px solid ${
                    isEditing
                      ? "#38BDF8"
                      : hasOv
                        ? "rgba(56, 189, 248, 0.65)"
                        : "rgba(229, 169, 60, 0.45)"
                  }`,
                }}
              >
                <img
                  src={meta?.thumbUrl ?? fallbackUrl}
                  alt={meta?.displayName ?? id}
                  style={{ width: 28, height: 28, objectFit: "contain" }}
                />
                <span
                  style={{
                    fontSize: 8.5,
                    color: "var(--text-secondary)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    width: "100%",
                    textAlign: "center",
                    marginTop: 2,
                  }}
                >
                  {meta?.displayName ?? id.split("/").pop()?.replace(".png", "")}
                </span>
                {isSmartMode && prof && (
                  <span
                    style={{
                      position: "absolute",
                      top: 1,
                      left: 2,
                      fontSize: 8,
                      fontWeight: 700,
                      color: hasOv ? "#38BDF8" : "var(--text-muted)",
                      lineHeight: 1,
                    }}
                  >
                    {arrowBadge}
                  </span>
                )}
                {assetIds.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${meta?.displayName ?? id}`}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      toggleAsset(id);
                    }}
                    style={{
                      position: "absolute",
                      top: -4,
                      right: -4,
                      width: 15,
                      height: 15,
                      borderRadius: "50%",
                      border: "1px solid var(--border-strong)",
                      background: "#181B24",
                      color: "#FCA5A5",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    <X size={9} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Tier-2 Prop Orientation & Rule Override Drawer */}
        {editingAsset && editingProfile && (
          <div
            style={{
              marginTop: 5,
              padding: "7px 8px",
              borderRadius: 6,
              background: "rgba(15, 23, 42, 0.85)",
              border: "1px solid rgba(56, 189, 248, 0.45)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 10,
                  fontWeight: 700,
                  color: "#7DD3FC",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                <Compass size={11} />
                <span>{editingAsset.displayName}</span>
              </span>
              <div style={{ display: "inline-flex", gap: 4 }}>
                {hasUserOverride && (
                  <button
                    type="button"
                    className="dc-chip"
                    style={{ height: 18, fontSize: 9, padding: "0 5px", gap: 3 }}
                    onClick={() => {
                      clearAssetPlacementOverride(editingAsset.id);
                      onPlacementOverrideChanged?.();
                    }}
                    title="Reset orientation & placement rules back to auto-inferred defaults"
                  >
                    <RotateCcw size={9} />
                    <span>Auto</span>
                  </button>
                )}
                <button
                  type="button"
                  className="dc-chip"
                  style={{ height: 18, fontSize: 9, padding: "0 4px" }}
                  aria-label="Close prop override editor"
                  onClick={() => setEditingPropId(null)}
                >
                  <X size={10} />
                </button>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 9, color: "var(--text-muted)", marginBottom: 3 }}>
                Front Direction (Which edge faces INTO the room?)
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 3 }}>
                {FRONT_DIRS.map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    className={`dc-chip ${editingProfile.frontDir === dir ? "active" : ""}`}
                    style={{ height: 20, fontSize: 9, padding: "0 2px", justifyContent: "center" }}
                    onClick={() => {
                      setAssetPlacementOverride(editingAsset.id, { frontDir: dir });
                      onPlacementOverrideChanged?.();
                    }}
                  >
                    {FRONT_DIR_LABELS[dir]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 9, color: "var(--text-muted)", marginBottom: 3 }}>
                Placement Role
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`dc-chip ${editingProfile.role === r ? "active" : ""}`}
                    style={{ height: 19, fontSize: 9, padding: "0 5px" }}
                    onClick={() => {
                      setAssetPlacementOverride(editingAsset.id, {
                        role: r,
                        ...(r === "floor_overlay" ? { doorBehavior: "allow" } : {}),
                      });
                      onPlacementOverrideChanged?.();
                    }}
                  >
                    {PLACEMENT_ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 9, color: "var(--text-muted)", marginBottom: 3 }}>
                Doorway Rule
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 3 }}>
                {DOOR_BEHAVIORS.map((db) => (
                  <button
                    key={db}
                    type="button"
                    className={`dc-chip ${editingProfile.doorBehavior === db ? "active" : ""}`}
                    style={{ height: 19, fontSize: 8.5, padding: "0 3px", justifyContent: "center" }}
                    onClick={() => {
                      setAssetPlacementOverride(editingAsset.id, { doorBehavior: db });
                      onPlacementOverrideChanged?.();
                    }}
                  >
                    {DOOR_BEHAVIOR_LABELS[db]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Interactive Visual Prop Picker */}
      <div>
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "var(--text-muted)",
            marginBottom: 4,
          }}
        >
          Pick Props to Scatter (Click to Toggle)
        </div>
        <div className="dc-search-input" style={{ height: 24, padding: "0 7px", marginBottom: 5 }}>
          <Search size={11} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
          <input
            type="search"
            placeholder="Search beds, tables, rugs, trees, crates…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ fontSize: 10 }}
          />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 3, marginBottom: 5 }}>
          {QUICK_FILTERS.map((qf) => (
            <button
              key={qf.id}
              type="button"
              className={`dc-chip ${quickFilter === qf.id ? "active" : ""}`}
              style={{ height: 19, fontSize: 9.5, padding: "0 6px" }}
              onClick={() => setQuickFilter(qf.id)}
            >
              {qf.label}
            </button>
          ))}
        </div>
        <div
          className="dc-scroll"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 4,
            maxHeight: 146,
            overflowY: "auto",
            padding: 4,
            borderRadius: 6,
            background: "var(--bg-canvas)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          {pickerList.map((item) => {
            const included = activeSet.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                title={item.displayName}
                aria-pressed={included}
                onClick={() => toggleAsset(item.id)}
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  padding: "4px 2px 3px",
                  borderRadius: 5,
                  border: `1px solid ${included ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                  background: included ? "rgba(229, 169, 60, 0.16)" : "var(--bg-panel)",
                  cursor: "pointer",
                  minWidth: 0,
                }}
              >
                <img
                  src={item.thumbUrl}
                  alt={item.displayName}
                  loading="lazy"
                  style={{ width: 30, height: 30, objectFit: "contain" }}
                />
                <span
                  style={{
                    fontSize: 8.5,
                    color: included ? "#FDE68A" : "var(--text-secondary)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    width: "100%",
                    textAlign: "center",
                    marginTop: 2,
                  }}
                >
                  {item.displayName}
                </span>
                {included && (
                  <span
                    style={{
                      position: "absolute",
                      top: 2,
                      right: 2,
                      width: 13,
                      height: 13,
                      borderRadius: "50%",
                      background: "var(--accent-gold)",
                      color: "#11131A",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Check size={9} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Smart Room Sliders + Density, Scale & Collision Controls */}
      <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 6 }}>
        {isSmartMode && (
          <>
            <div className="dc-field-row">
              <span className="dc-field-label">
                Orderliness ({Math.round(orderliness * 100)}%)
              </span>
              <input
                type="range"
                className="dc-range"
                style={{ width: 112 }}
                min={0}
                max={1}
                step={0.05}
                value={orderliness}
                onChange={(e) => onChangeSettings({ orderliness: Number(e.target.value) })}
              />
            </div>
            {(layoutMode === "smart_room" || layoutMode === "surface_dress") && (
              <div className="dc-field-row">
                <span className="dc-field-label">
                  Clutter Richness ({Math.round(clutterDensity * 100)}%)
                </span>
                <input
                  type="range"
                  className="dc-range"
                  style={{ width: 112 }}
                  min={0}
                  max={1}
                  step={0.05}
                  value={clutterDensity}
                  onChange={(e) => onChangeSettings({ clutterDensity: Number(e.target.value) })}
                />
              </div>
            )}
            <div className="dc-field-row">
              <span className="dc-field-label">Clear Doors &amp; Windows</span>
              <button
                type="button"
                role="switch"
                aria-checked={respectDoorsAndWindows}
                className="dc-switch"
                onClick={() =>
                  onChangeSettings({ respectDoorsAndWindows: !respectDoorsAndWindows })
                }
              />
            </div>
            {layoutMode === "smart_room" && (
              <>
                <div className="dc-field-row">
                  <span className="dc-field-label">Auto-Pair Chairs to Tables</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pairSeating}
                    className="dc-switch"
                    onClick={() => onChangeSettings({ pairSeating: !pairSeating })}
                  />
                </div>
                <div className="dc-field-row">
                  <span className="dc-field-label">Dress Tabletops &amp; Counters</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dressSurfaces}
                    className="dc-switch"
                    onClick={() => onChangeSettings({ dressSurfaces: !dressSurfaces })}
                  />
                </div>
              </>
            )}
          </>
        )}

        <div className="dc-field-row">
          <span className="dc-field-label">Spacing ({minSpacingCells.toFixed(1)} sq)</span>
          <input
            type="range"
            className="dc-range"
            style={{ width: 112 }}
            min={0.7}
            max={5.5}
            step={0.1}
            value={minSpacingCells}
            onChange={(e) => onChangeSettings({ minSpacingCells: Number(e.target.value) })}
          />
        </div>
        <div className="dc-field-row">
          <span className="dc-field-label">Min Scale ({minScale.toFixed(2)}×)</span>
          <input
            type="range"
            className="dc-range"
            style={{ width: 112 }}
            min={0.35}
            max={1.6}
            step={0.05}
            value={minScale}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChangeSettings({ minScale: v, maxScale: Math.max(v, maxScale) });
            }}
          />
        </div>
        <div className="dc-field-row">
          <span className="dc-field-label">Max Scale ({maxScale.toFixed(2)}×)</span>
          <input
            type="range"
            className="dc-range"
            style={{ width: 112 }}
            min={0.45}
            max={2.0}
            step={0.05}
            value={maxScale}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChangeSettings({ maxScale: v, minScale: Math.min(minScale, v) });
            }}
          />
        </div>
        <div className="dc-field-row">
          <span className="dc-field-label">Avoid Walls</span>
          <button
            type="button"
            role="switch"
            aria-checked={avoidWalls}
            className="dc-switch"
            onClick={() => onChangeSettings({ avoidWalls: !avoidWalls })}
          />
        </div>
        <div className="dc-field-row">
          <span className="dc-field-label">Avoid Tracks &amp; Paths</span>
          <button
            type="button"
            role="switch"
            aria-checked={avoidPaths}
            className="dc-switch"
            onClick={() => onChangeSettings({ avoidPaths: !avoidPaths })}
          />
        </div>
        <div className="dc-field-row">
          <span className="dc-field-label">Avoid Water &amp; Chasms</span>
          <button
            type="button"
            role="switch"
            aria-checked={avoidWater}
            className="dc-switch"
            onClick={() => onChangeSettings({ avoidWater: !avoidWater })}
          />
        </div>
        <div className="dc-field-row">
          <span className="dc-field-label">Avoid Existing Props</span>
          <button
            type="button"
            role="switch"
            aria-checked={avoidObjects}
            className="dc-switch"
            onClick={() => onChangeSettings({ avoidObjects: !avoidObjects })}
          />
        </div>
      </div>

      {mode === "edit" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {onBakeToObjects && (
            <button
              type="button"
              className="dc-btn dc-btn-primary"
              style={{ width: "100%", justifyContent: "center", fontSize: 11, height: 28, gap: 5 }}
              disabled={(placedCount ?? 0) === 0}
              title="Convert every procedural scatter placement into real selectable, rotatable Object Stamps preserving true aspect ratio & z-order (Undo restores zone)"
              onClick={onBakeToObjects}
            >
              <Layers size={12} />
              <span>Bake {placedCount ?? 0} Props to Editable Objects</span>
            </button>
          )}
          <div style={{ display: "grid", gridTemplateColumns: onDuplicate && onDelete ? "1fr 1fr" : "1fr", gap: 5 }}>
            {onDuplicate && (
              <button
                type="button"
                className="dc-btn"
                style={{ justifyContent: "center", fontSize: 11 }}
                onClick={onDuplicate}
                title="Duplicate Scatter Zone (Ctrl+D)"
              >
                <Copy size={12} />
                <span>Duplicate</span>
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                className="dc-btn"
                style={{
                  justifyContent: "center",
                  color: "#fca5a5",
                  borderColor: "rgba(239, 68, 68, 0.45)",
                  fontSize: 11,
                }}
                onClick={onDelete}
              >
                <Trash2 size={12} />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
