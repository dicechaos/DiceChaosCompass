#!/usr/bin/env python3
"""
Wave 2 — Slices and processes all 12 Battlemap 4x4 hand-inked prop sheets (192 unique props)
for the 500-Asset TTRPG Vault Expansion (Dice Chaos Compass).

Outputs:
  - public/assets/modular-suite-cc0/props/<pack_folder>/*.png (192 clean zero-halo RGBA PNGs)
  - Upserts all 192 entries into public/assets/modular-suite-cc0/manifest.json
  - Emits 6 dark-checkerboard QA contact sheets in scratch/qa_w2_bm_props_1..6.png
"""

from __future__ import annotations

import collections
from typing import Any

import numpy as np
from PIL import Image

from harmony_art_engine import dominant_hex, save_qa_sheet, upsert_manifest_entries
from harmony_sheet_utils import ARTIFACTS_DIR, MANIFEST_PATH, MODULAR_DIR, SCRATCH_DIR, extract_clean_transparent

# Optional per-plate exact cell boxes (x0f, y0f, x1f, y1f) for tightly-packed rows
CELL_BOX_OVERRIDES: dict[tuple[str, int], tuple[float, float, float, float]] = {
    # B9B tall Row-1 props: table (0) & firepit (1) extend to y=0.335; shields (3) & chest (6) stay tighter
    ("ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg", 0): (0.00, 0.00, 0.25, 0.34),
    ("ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg", 1): (0.25, 0.00, 0.50, 0.34),
    ("ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg", 2): (0.50, 0.00, 0.75, 0.30),
    ("ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg", 3): (0.75, 0.00, 1.00, 0.28),
    ("ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg", 4): (0.00, 0.34, 0.25, 0.54),
    ("ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg", 5): (0.25, 0.34, 0.50, 0.54),
    ("ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg", 6): (0.50, 0.30, 0.75, 0.50),
    ("ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg", 7): (0.75, 0.29, 1.00, 0.51),
}

# Optional cell-level source override: (plate_filename, cell_index_0_to_15) -> override_filename
CELL_OVERRIDES: dict[tuple[str, int], str] = {
    # Use the strict 90-degree overhead frost-giant ice throne from the edited B9A plate!
    ("ttrpg_w2_bm_b9_arctic_a_1795912744862.jpg", 2): "ttrpg_w2_bm_b9_arctic_a_1795912759559.jpg",
}

GLOW_HALO_SLUGS = {
    "tv_wagon_wheel_chandelier",
    "fx_teleportation_sigil",
    "fx_armed_rune_mines",
    "fx_healing_spring_ring",
}

PLATES: list[tuple[str, str, list[str], list[tuple[str, str, float, bool, bool, list[str]]]]] = [
    # ── B9A: Arctic Tundra & Frost Giant Caverns (16) ─────────────────────────
    (
        "ttrpg_w2_bm_b9_arctic_a_1795912744862.jpg",
        "arctic_nordic",
        ["arctic", "nordic", "winter", "snow", "ice", "tundra"],
        [
            ("ar_glacial_ice_bridge", "Natural Glacial Blue Ice Bridge", 2.8, False, False, ["bridge", "glacier", "chasm", "frozen"]),
            ("ar_woolly_mammoth_skull", "Woolly Mammoth Skull & Tusks in Snow", 2.2, True, False, ["skull", "bones", "mammoth", "fossil", "lair"]),
            ("ar_frost_giant_ice_throne", "Crystalline Frost-Giant Ice Throne", 2.0, True, False, ["throne", "chair", "crystal", "giant", "boss"]),
            ("ar_frozen_cracked_pond", "Dark Cracked Frozen Alpine Pond", 2.6, False, False, ["pond", "water", "hazard", "frozen", "terrain"]),
            ("ar_arctic_loaded_dogsled", "Loaded Timber Arctic Dog-Sled", 2.2, True, True, ["sled", "vehicle", "camp", "furs", "travel"]),
            ("ar_white_wolf_pelt_rug", "Plush White Arctic Wolf-Pelt Rug", 2.0, False, False, ["rug", "carpet", "pelt", "fur", "furniture"]),
            ("ar_nordic_runestone_cairn", "Snow-Dusted Nordic Runestone Cairn", 1.6, True, False, ["rune", "stone", "cairn", "landmark", "magic"]),
            ("ar_fur_nomad_war_tent", "Conical Fur-and-Hide Tundra Tent", 3.0, True, False, ["tent", "camp", "shelter", "fur", "nomad"]),
            ("ar_snow_laden_pine_boughs", "Snow-Laden Evergreen Pines & Stumps", 2.4, True, False, ["tree", "pine", "forest", "nature", "cover"]),
            ("ar_frozen_shipwreck_bow", "Ice-Trapped Wooden Shipwreck Bow", 2.6, True, False, ["ship", "wreck", "boat", "ice", "debris"]),
            ("ar_wind_sculpted_snowdrift", "Wind-Sculpted Snowdrift & Boulders", 2.4, False, False, ["snowdrift", "boulder", "rock", "cover", "nature"]),
            ("ar_glacial_ice_stalagmites", "Faceted Glacial Blue Ice Spires", 2.0, True, False, ["stalagmite", "crystal", "cave", "pillar", "hazard"]),
            ("ar_frost_rune_summon_slab", "Glowing Frost-Giant Rune Stone Disc", 2.2, False, False, ["rune", "circle", "magic", "summoning", "giant"]),
            ("ar_shaman_antler_totem_wreath", "Arctic Shaman Bone & Antler Wreath", 2.0, True, False, ["totem", "bones", "antler", "ritual", "shrine"]),
            ("ar_ice_fishing_hole_saw", "Timber Ice-Fishing Hole, Bucket & Saw", 2.0, False, False, ["fishing", "camp", "hole", "water", "tool"]),
            ("ar_frozen_sword_in_ice", "Ancient Rusted Sword Frozen in Ice", 1.8, True, False, ["sword", "crystal", "relic", "quest", "shrine"]),
        ],
    ),
    # ── B9B: Nordic Mead Hall & Viking Hold (16) ──────────────────────────────
    (
        "ttrpg_w2_bm_b9_arctic_b_1795912768809.jpg",
        "arctic_nordic",
        ["arctic", "nordic", "viking", "winter", "tavern", "hall"],
        [
            ("nr_carved_oak_feast_table", "Nordic Carved Oak Mead-Hall Table", 2.8, True, False, ["table", "feast", "food", "drinking", "furniture"]),
            ("nr_longhall_stone_firepit", "Stone-Rimmed Longhall Hearth Firepit", 2.6, False, False, ["firepit", "hearth", "fire", "light", "stone"]),
            ("nr_ironbound_mead_barrels", "Iron-Banded Mead Barrels & Tankards", 1.8, True, True, ["barrel", "mead", "ale", "keg", "drink"]),
            ("nr_viking_shield_axe_rack", "Painted Viking Round-Shield & Axe Rack", 2.0, True, False, ["shield", "axe", "weapon", "armory", "rack"]),
            ("nr_jarl_bearfur_throne", "Carved Oak Jarl's Bear-Fur Throne", 1.8, True, False, ["throne", "chair", "noble", "fur", "furniture"]),
            ("nr_nordic_knotwork_runner", "Woven Red Nordic Knotwork Wool Rug", 2.4, False, False, ["rug", "carpet", "tapestry", "textile", "furniture"]),
            ("nr_dragon_iron_viking_chest", "Dragon-Strap Iron Viking Treasure Chest", 1.6, True, False, ["chest", "treasure", "loot", "storage", "wood"]),
            ("nr_frosted_chopping_firewood", "Frosted Firewood Stack & Splitting Axe", 2.0, True, False, ["firewood", "stump", "axe", "camp", "wood"]),
            ("nr_stone_knotwork_medallion", "Carved Nordic Stone Knotwork Medallion", 2.2, False, False, ["medallion", "rune", "stone", "floor", "temple"]),
            ("nr_hearth_iron_cauldron", "Stone-Ringed Iron Hearth Cauldron", 1.9, True, False, ["cauldron", "cooking", "fire", "campfire", "light"]),
            ("nr_wooden_skis_snowshoes", "Nordic Wooden Skis, Snowshoes & Cloak", 2.0, False, False, ["skis", "snowshoes", "gear", "travel", "winter"]),
            ("nr_smoked_venison_fish_rack", "Timber Smoked-Meat & Dried-Fish Rack", 2.0, True, True, ["food", "meat", "fish", "camp", "rack"]),
            ("nr_horned_brass_war_brazier", "Brass-Horned Glowing Coal War Brazier", 1.6, True, False, ["brazier", "fire", "coal", "light", "brass"]),
            ("nr_dragon_prow_figurehead", "Carved Wooden Longship Dragon Prow", 2.4, True, False, ["ship", "dragon", "figurehead", "carving", "wood"]),
            ("nr_fur_lined_viking_cot", "Fur-Lined Oak Viking Camp Bed", 2.0, True, False, ["bed", "cot", "fur", "camp", "furniture"]),
            ("nr_frosted_trail_lantern_post", "Frosted Nordic Signpost & Trail Lantern", 1.8, True, False, ["signpost", "lantern", "light", "road", "trail"]),
        ],
    ),
    # ── B10A: Pirate Cove, Shipwreck & Coral Reef (16) ────────────────────────
    (
        "ttrpg_w2_bm_b10_pirate_a_1795912770231.jpg",
        "pirate_jungle",
        ["pirate", "tropical", "coastal", "beach", "maritime", "water"],
        [
            ("pr_buried_treasure_xmark_pit", "Red-X Buried Treasure Sand Pit & Chest", 2.4, False, False, ["treasure", "chest", "gold", "sand", "shovel", "quest"]),
            ("pr_cove_plank_rum_bar", "Pirate Cove Plank Bar & Spilled Grog", 2.2, True, False, ["tavern", "bar", "rum", "barrel", "bottles"]),
            ("pr_sunken_coral_cannon", "Barnacle-Encrusted Coral Reef Cannon", 2.2, True, False, ["cannon", "coral", "shipwreck", "weapon", "reef"]),
            ("pr_shattered_crowsnest_mast", "Shattered Galleon Mast & Crow's-Nest", 2.8, True, True, ["ship", "mast", "wreck", "sail", "debris"]),
            ("pr_captain_sea_chart_table", "Pirate Captain's Sea-Chart & Cutlass Table", 2.2, True, False, ["table", "map", "compass", "cutlass", "furniture"]),
            ("pr_turquoise_coral_tidepool", "Turquoise Starfish & Coral Rockpool", 2.4, False, False, ["tidepool", "water", "coral", "reef", "nature"]),
            ("pr_driftwood_skull_totem", "Weathered Beach Skull & Bones Warning", 1.6, True, False, ["skull", "bones", "totem", "warning", "hazard"]),
            ("pr_kelp_tangled_anchor", "Kelp-Tangled Iron Anchor & Chain", 2.2, True, True, ["anchor", "chain", "kelp", "maritime", "metal"]),
            ("pr_captain_cutlass_chair", "Pirate Captain's Leather Cutlass Chair", 1.8, True, False, ["chair", "throne", "cutlass", "captain", "furniture"]),
            ("pr_bamboo_beach_hut_roof", "Lashed Bamboo & Palm Thatch Hut Roof", 3.2, True, False, ["roof", "hut", "building", "bamboo", "camp"]),
            ("pr_rum_barrels_glass_floats", "Rum Barrels, Glass Floats & Hemp Rope", 2.0, True, True, ["barrel", "rope", "dock", "cargo", "fishing"]),
            ("pr_bleached_whale_ribcage", "Bleached Whale Ribcage on Beach Sand", 2.8, True, False, ["bones", "skeleton", "whale", "beach", "cover"]),
            ("pr_split_coin_spice_crate", "Split Cargo Crate Spilling Gold & Spices", 1.8, True, False, ["crate", "loot", "coins", "cargo", "treasure"]),
            ("pr_tiki_beach_campfire_ring", "Beach Stone Campfire & Four Tiki Torches", 2.4, False, False, ["campfire", "fire", "torch", "light", "camp"]),
            ("pr_bamboo_lookout_platform", "Lashed Bamboo Coastal Lookout Deck", 2.6, True, True, ["platform", "tower", "bamboo", "ladder", "camp"]),
            ("pr_sunken_gold_ships_wheel", "Sunken Golden Ship's-Wheel & Compass", 2.0, True, False, ["wheel", "coral", "shipwreck", "compass", "relic"]),
        ],
    ),
    # ── B10B: Tropical Jungle Temple & Ancient Ruin (16) ──────────────────────
    (
        "ttrpg_w2_bm_b10_pirate_b_1795912778462.jpg",
        "pirate_jungle",
        ["jungle", "pirate", "temple", "tropical", "ruin", "nature"],
        [
            ("jg_mayan_mossy_idol_head", "Mossy Carved Mayan Stone Idol Head", 2.2, True, False, ["idol", "statue", "mayan", "stone", "relic"]),
            ("jg_temple_dart_spike_trap", "Mossy Temple Dart & Spike Trap Slab", 2.2, False, False, ["trap", "spikes", "stone", "dungeon", "hazard"]),
            ("jg_giant_tropical_palm_canopy", "Giant Radial Tropical Palm Tree Canopy", 3.2, True, False, ["tree", "palm", "forest", "foliage", "nature"]),
            ("jg_vine_plank_rope_bridge", "Jungle Vine-and-Plank Rope Bridge", 2.6, False, True, ["bridge", "rope", "plank", "chasm", "wood"]),
            ("jg_aztec_sun_calendar_disc", "Gilded Turquoise Aztec Sun Medallion", 2.6, False, False, ["medallion", "sun", "gold", "floor", "puzzle"]),
            ("jg_jaguar_sacrificial_altar", "Carved Stone Jaguar Temple Altar", 2.4, True, False, ["altar", "jaguar", "shrine", "vines", "gold"]),
            ("jg_carnivorous_pitcher_vines", "Giant Carnivorous Jungle Pitcher Plants", 2.2, True, True, ["plant", "monster", "hazard", "vines", "flora"]),
            ("jg_jade_fire_temple_brazier", "Mossy Temple Jade-Fire Brazier Basin", 1.8, True, False, ["brazier", "fire", "jade", "glow", "light"]),
            ("jg_liana_choked_ruin_arch", "Vine-Choked Ruined Mayan Stone Corner", 2.6, True, False, ["ruin", "wall", "vines", "cover", "stone"]),
            ("jg_jade_serpent_fountain", "Jade Serpent-Head Spring Water Basin", 2.2, True, False, ["fountain", "serpent", "water", "shrine", "statue"]),
            ("jg_golden_monkey_idol_plinth", "Stepped Plinth & Golden Monkey Idol", 1.8, True, False, ["idol", "gold", "relic", "treasure", "quest"]),
            ("jg_monstera_hibiscus_clump", "Monstera Leaves & Exotic Hibiscus", 2.0, False, False, ["flower", "plant", "foliage", "flora", "nature"]),
            ("jg_emerald_offering_chest", "Mossy Jungle Gold & Emerald Chest", 1.8, True, False, ["chest", "treasure", "gems", "gold", "loot"]),
            ("jg_root_lined_sinkhole_pit", "Root-Lined Dark Jungle Sinkhole Pit", 2.6, False, False, ["pit", "chasm", "hole", "hazard", "cave"]),
            ("jg_tribal_drum_feather_mat", "Woven Mat, Tribal Drums & Feathers", 2.2, False, False, ["drums", "camp", "music", "tribal", "rug"]),
            ("jg_fallen_mayan_glyph_lintel", "Fallen Mossy Mayan Glyph Lintel Block", 2.4, True, False, ["ruin", "stone", "glyphs", "rubble", "cover"]),
        ],
    ),
    # ── B11: Eastern Monastery, Wuxia & Zen Garden (16) ───────────────────────
    (
        "ttrpg_w2_bm_b11_eastern_1795912783977.jpg",
        "eastern_monastery",
        ["eastern", "monastery", "zen", "garden", "wuxia", "temple"],
        [
            ("ea_vermilion_torii_lintel", "Vermilion & Slate Torii Gate Top Beam", 2.8, True, False, ["torii", "gate", "arch", "shrine", "roof"]),
            ("ea_red_koi_garden_bridge", "Curved Red-Lacquer Koi Garden Bridge", 2.8, True, False, ["bridge", "wood", "red", "water", "garden"]),
            ("ea_mossy_toro_stone_lantern", "Mossy Carved Granite Toro Lantern", 1.4, True, False, ["lantern", "stone", "light", "shrine"]),
            ("ea_zen_raked_gravel_island", "Zen Raked Gravel, Rocks & Bonsai Isle", 2.8, False, False, ["zen", "bonsai", "rocks", "gravel", "nature"]),
            ("ea_lacquer_tea_table_cushions", "Low Lacquer Tea Table & Silk Cushions", 2.2, True, False, ["table", "tea", "cushions", "furniture", "interior"]),
            ("ea_katana_naginata_rack", "Lacquered Katana & Naginata Stand", 1.8, True, True, ["weapon", "katana", "sword", "rack", "armory"]),
            ("ea_temple_taiko_drum_stand", "Red & Gold Ceremonial Temple Taiko Drum", 2.0, True, False, ["drum", "music", "ceremonial", "shrine"]),
            ("ea_bronze_lotus_incense_censer", "Bronze Lotus Temple Incense Censer", 1.8, True, False, ["censer", "incense", "bronze", "altar", "shrine"]),
            ("ea_blooming_sakura_canopy", "Blooming Pink Cherry-Blossom Canopy", 3.2, True, False, ["tree", "sakura", "blossom", "pink", "nature"]),
            ("ea_bamboo_tsukubai_basin", "Mossy Stone Tsukubai Water Basin", 1.6, True, False, ["water", "fountain", "bamboo", "basin", "stone"]),
            ("ea_gilded_folding_silk_screen", "Zigzag Gilded Folding Silk Divider", 2.2, True, False, ["screen", "divider", "gold", "furniture", "interior"]),
            ("ea_pagoda_tile_roof_awning", "Curved Slate Pagoda Corner Roof", 2.8, True, False, ["roof", "pagoda", "building", "architecture"]),
            ("ea_golden_dragon_shrine_altar", "Golden Dragon-Medallion Silk Altar", 2.2, True, False, ["altar", "dragon", "gold", "shrine", "scroll"]),
            ("ea_hanging_paper_lanterns", "Trio of Red & Gold Paper Lanterns", 1.6, True, False, ["lantern", "light", "festival", "red", "glow"]),
            ("ea_stone_guardian_foo_lions", "Pair of Mossy Stone Guardian Foo-Lions", 2.2, True, False, ["statue", "lion", "guardian", "stone", "temple"]),
            ("ea_sakura_petal_leaf_scatter", "Fallen Cherry-Blossom Petals & Bamboo", 2.2, False, False, ["petals", "blossom", "decal", "leaves", "nature"]),
        ],
    ),
    # ── B12: Feywild Glade & Sylvan Enchanted Court (16) ──────────────────────
    (
        "ttrpg_w2_bm_b12_feywild_1795912768186.jpg",
        "feywild_glade",
        ["feywild", "fey", "sylvan", "elven", "forest", "magic"],
        [
            ("fy_crimson_fairy_ring", "Complete Crimson-Cap Fairy Mushroom Ring", 2.6, False, False, ["mushroom", "circle", "portal", "fungi", "nature"]),
            ("fy_silver_crescent_moonwell", "Ivory & Silver Crescent Moonwell Pool", 2.4, False, False, ["moonwell", "pool", "water", "moon", "shrine"]),
            ("fy_blossom_birch_fey_throne", "Woven Birch & Blossom Fey Throne", 1.8, True, True, ["throne", "chair", "noble", "elven", "furniture"]),
            ("fy_stump_tea_party_table", "Whimsical Mossy Stump Tea-Party Table", 2.0, True, False, ["table", "tea", "food", "stump", "camp"]),
            ("fy_braided_rose_vine_bridge", "Living Braided Vine & White-Rose Bridge", 2.6, False, False, ["bridge", "vines", "flowers", "garden", "nature"]),
            ("fy_luminescent_lotus_lilypads", "Giant Lavender Lotus Blooms & Lilypads", 2.2, False, False, ["lotus", "lilypad", "flower", "water", "plant"]),
            ("fy_ivory_elven_harp_pedestal", "Sculpted Ivory Elven Harp Pedestal", 1.8, True, False, ["harp", "music", "statue", "shrine", "elven"]),
            ("fy_stag_antler_forest_altar", "Mossy Stag-Antler Woodland Altar", 2.2, True, False, ["altar", "stag", "druid", "shrine", "stone"]),
            ("fy_moth_wing_starlight_rug", "Iridescent Moth-Wing Starlight Court Rug", 2.4, False, False, ["rug", "carpet", "butterfly", "stars", "furniture"]),
            ("fy_silver_bark_hollow_tree", "Silver-Bark Hollow Fey Tree Canopy", 3.2, True, False, ["tree", "canopy", "hollow", "forest", "cover"]),
            ("fy_ivy_silver_trellis_arch", "Flowering Ivy & Silver Trellis Archway", 2.4, True, True, ["arch", "trellis", "garden", "flowers", "gate"]),
            ("fy_crystal_mirror_scrying_pool", "Pastel-Quartz Mirror Scrying Pool", 2.2, False, False, ["scrying", "mirror", "crystal", "pool", "arcane"]),
            ("fy_giant_enchanted_dandelions", "Giant Fluffy Enchanted Dandelion Puffs", 2.0, True, False, ["flower", "plant", "dandelion", "flora", "nature"]),
            ("fy_golden_honeycomb_stump", "Hollow Stump Overflowing with Honeycomb", 1.8, True, False, ["stump", "honey", "nature", "forest", "food"]),
            ("fy_rose_quartz_crystal_spires", "Rose-Quartz & Aquamarine Crystal Spires", 1.8, True, False, ["crystal", "gem", "glow", "magic", "rock"]),
            ("fy_gilded_oak_acorn_medallion", "Gilded Oak-Leaf & Acorn Floor Dais", 2.2, False, False, ["medallion", "druid", "gold", "floor", "circle"]),
        ],
    ),
    # ── B13A: Classic Tavern & Guildhall (16) ─────────────────────────────────
    (
        "ttrpg_w2_bm_b13_tavern_a_1795912841719.jpg",
        "tavern_guild",
        ["tavern", "inn", "guild", "interior", "furniture", "wood"],
        [
            ("tv_curved_oak_ale_bar", "L-Shaped Oak Tavern Bar & Brass Taps", 3.0, True, False, ["bar", "counter", "ale", "drink", "pub"]),
            ("tv_guild_quest_noticeboard", "Guildhall Quest & Bounty Noticeboard", 2.0, True, False, ["quest", "board", "scrolls", "notice", "guild"]),
            ("tv_spit_roast_stone_hearth", "Stone Tavern Hearth & Roasting Pig Spit", 2.6, True, False, ["hearth", "fireplace", "fire", "food", "light"]),
            ("tv_felt_dice_gambling_table", "Green-Felt Dice & Cards Gambling Table", 2.2, True, False, ["table", "gambling", "dice", "cards", "pub"]),
            ("tv_bard_lute_harp_stage", "Raised Oak Bard Stage, Lute & Harp", 2.6, True, False, ["stage", "bard", "music", "lute", "harp"]),
            ("tv_long_ale_feast_table", "Oak Tavern Table, Benches & Cheese Feast", 2.6, True, False, ["table", "bench", "food", "ale", "dining"]),
            ("tv_iron_hinged_cellar_trapdoor", "Heavy Iron-Hinged Secret Oak Trapdoor", 1.8, False, False, ["trapdoor", "secret", "cellar", "hatch", "floor"]),
            ("tv_stacked_wine_cask_rack", "Timber Cellar Quad Wine-Cask Rack", 2.4, True, False, ["barrel", "wine", "cask", "cellar", "storage"]),
            ("tv_guild_campaign_map_table", "Guildhall Strategy Map & Pawn Table", 2.4, True, False, ["table", "map", "strategy", "command", "guild"]),
            ("tv_copper_moonshine_still", "Brick & Copper Cellar Moonshine Still", 2.2, True, False, ["still", "brewery", "copper", "alchemy", "cellar"]),
            ("tv_wagon_wheel_chandelier", "Iron Wagon-Wheel Candle Chandelier", 2.2, True, True, ["chandelier", "candles", "light", "ceiling", "iron"]),
            ("tv_kitchen_butcher_soup_stove", "Tavern Butcher Block & Soup Hearth", 2.4, True, False, ["kitchen", "stove", "cooking", "food", "table"]),
            ("tv_adventurer_gear_bench", "Adventurer Gear Bench, Packs & Torches", 2.0, True, False, ["gear", "backpack", "rope", "torch", "bench"]),
            ("tv_curved_leather_pub_booth", "Curved Leather-Padded Pub Booth & Table", 2.6, True, False, ["booth", "seating", "table", "pub", "furniture"]),
            ("tv_guildmaster_ledger_desk", "Guildmaster Ledger, Quill & Scale Desk", 2.2, True, False, ["desk", "ledger", "office", "study", "guild"]),
            ("tv_smashed_stool_spilled_ale", "Crates, Smashed Barstool & Spilled Ale", 2.0, False, False, ["brawl", "debris", "crates", "ale", "stool"]),
        ],
    ),
    # ── B13B: Thieves' Guild, Black Market & Town Square (16) ─────────────────
    (
        "ttrpg_w2_bm_b13_tavern_b_1795912825642.jpg",
        "tavern_guild",
        ["tavern", "thieves", "guild", "city", "street", "dungeon"],
        [
            ("th_fence_stolen_loot_table", "Thieves' Fence Velvet Crown & Dagger Table", 2.2, True, False, ["loot", "treasure", "daggers", "table", "market"]),
            ("th_chained_guild_strongbox", "Chained & Padlocked Guild Strongbox", 1.7, True, False, ["chest", "strongbox", "chains", "vault", "treasure"]),
            ("th_town_square_pillory_stocks", "Timber Town-Square Prisoner Stocks", 2.0, True, True, ["stocks", "prison", "punishment", "street", "wood"]),
            ("th_timber_gallows_platform", "Raised Timber Gallows Deck & Trapdoor", 2.8, True, False, ["gallows", "platform", "street", "execution", "wood"]),
            ("th_smuggler_potion_mask_crate", "Smuggler Crate of Potions, Masks & Silk", 1.8, True, False, ["crate", "smuggler", "potions", "contraband"]),
            ("th_secret_spiral_floor_hatch", "Rotating Stone Secret Spiral Stair Hatch", 2.2, False, False, ["secret", "stairs", "hatch", "dungeon", "stone"]),
            ("th_underground_pit_fight_ring", "Chalked Underground Pit-Fighting Ring", 2.8, False, False, ["arena", "fight", "ring", "stools", "stone"]),
            ("th_poison_brewer_alchemy_bench", "Thieves' Poison-Brewer Retort Table", 2.2, True, False, ["alchemy", "poison", "potions", "table", "lab"]),
            ("th_climbing_gear_cloak_tarp", "Thieves' Grappling Hooks, Cloaks & Crowbars", 2.0, False, False, ["gear", "grapple", "rope", "lantern", "stealth"]),
            ("th_town_square_roofed_well", "Cobblestone Town-Square Roofed Well", 2.2, True, False, ["well", "water", "town", "street", "stone"]),
            ("th_produce_vendor_pushcart", "Street Vendor Produce & Scale Pushcart", 2.4, True, False, ["cart", "market", "food", "street", "vendor"]),
            ("th_guard_checkpoint_barrier", "Guard Checkpoint Barrier, Booth & Lantern", 2.4, True, False, ["guard", "checkpoint", "gate", "street", "barricade"]),
            ("th_counterfeiter_coin_press", "Counterfeiter Gold Coin-Stamping Press", 2.0, True, False, ["press", "coins", "gold", "craft", "workshop"]),
            ("th_sewer_smuggler_dock_boat", "Sewer Smuggler Rowboat & Plank Dock", 2.6, False, False, ["boat", "sewer", "dock", "smuggler", "water"]),
            ("th_alley_trash_barrels_cats", "Alley Trash Barrels, Crates & Stray Cats", 2.2, True, False, ["alley", "trash", "crates", "cats", "street"]),
            ("th_stone_floor_iron_vault", "Embedded Stone-Floor Iron Wheel Vault", 2.2, False, False, ["vault", "safe", "iron", "secret", "dungeon"]),
        ],
    ),
    # ── B14: Desert Bazaar, Pharaoh Tomb & Pyramid (16) ───────────────────────
    (
        "ttrpg_w2_bm_b14_desert_1795912844429.jpg",
        "desert_tomb",
        ["desert", "pharaoh", "tomb", "pyramid", "bazaar", "sandstone"],
        [
            ("ds_sealed_pharaoh_sarcophagus", "Gilded Lapis Sealed Pharaoh Sarcophagus", 2.2, True, False, ["sarcophagus", "coffin", "gold", "crypt", "ancient"]),
            ("ds_open_mummy_sarcophagus", "Open Pharaoh Sarcophagus & Linen Mummy", 2.4, True, False, ["mummy", "sarcophagus", "undead", "crypt", "gold"]),
            ("ds_canopic_jar_burial_altar", "Sandstone Altar & Four Golden Canopic Jars", 2.0, True, False, ["altar", "urns", "gold", "ritual", "temple"]),
            ("ds_basalt_jackal_statues", "Pair of Black-Basalt Jackal Guardians", 2.2, True, False, ["statue", "jackal", "guardian", "temple", "stone"]),
            ("ds_scarab_floor_pressure_trap", "Turquoise & Gold Scarab Floor Trap", 2.0, False, False, ["trap", "scarab", "puzzle", "dungeon", "stone"]),
            ("ds_colorful_spice_bazaar_stall", "Desert Merchant Saffron & Spice Stall", 2.2, True, False, ["bazaar", "market", "spices", "food", "shop"]),
            ("ds_oasis_silk_hookah_rug", "Crimson Oasis Silk Rug, Cushions & Hookah", 2.4, False, False, ["rug", "carpet", "cushions", "lounge", "furniture"]),
            ("ds_fallen_hieroglyph_obelisk", "Fallen Hieroglyph Sandstone Obelisk", 2.6, True, False, ["obelisk", "ruin", "sand", "pillar", "cover"]),
            ("ds_terracotta_urns_gold_coins", "Terracotta Burial Amphorae & Spilled Gold", 1.8, True, False, ["urns", "pottery", "gold", "loot", "treasure"]),
            ("ds_golden_sun_mirror_pedestal", "Polished Gold Sun-Disc Mirror Pedestal", 1.8, True, False, ["mirror", "sun", "puzzle", "light", "temple"]),
            ("ds_caravan_camel_hitch_rack", "Caravan Hitching Rail, Rugs & Waterskins", 2.2, True, True, ["caravan", "camp", "travel", "rug", "water"]),
            ("ds_carved_lotus_column_base", "Circular Carved Lotus Sandstone Column", 2.0, True, False, ["pillar", "column", "lotus", "temple", "stone"]),
            ("ds_papyrus_scroll_relic_chest", "Sand-Filled Papyrus Scroll & Relic Chest", 1.8, True, False, ["chest", "scrolls", "relic", "loot", "study"]),
            ("ds_sunburst_bronze_brazier", "Sunburst Bronze Desert Temple Brazier", 1.8, True, False, ["brazier", "fire", "sun", "light", "bronze"]),
            ("ds_scales_of_judgment_altar", "Gilded Ceremonial Scales of Judgment", 2.0, True, False, ["altar", "scales", "gold", "puzzle", "temple"]),
            ("ds_iron_grate_scorpion_pit", "Iron-Grated Desert Scorpion Pit Trap", 2.2, False, False, ["pit", "trap", "scorpion", "hazard", "sand"]),
        ],
    ),
    # ── B15: Clockwork Vault, Airship Dock & Alchemy Lab (16) ─────────────────
    (
        "ttrpg_w2_bm_b15_clockwork_1795912841929.jpg",
        "clockwork_alchemy",
        ["clockwork", "steampunk", "magipunk", "alchemy", "brass", "airship"],
        [
            ("ck_copper_steam_boiler", "Riveted Copper Pressurized Steam Boiler", 2.4, True, False, ["boiler", "steam", "copper", "machinery", "engine"]),
            ("ck_recessed_brass_gear_pit", "Recessed Interlocking Brass Gear Pit", 2.4, False, False, ["gears", "pit", "floor", "machinery", "trap"]),
            ("ck_twin_tesla_coil_bank", "Twin Copper Tesla Lightning-Coil Base", 2.2, True, False, ["tesla", "lightning", "coil", "aether", "hazard"]),
            ("ck_quad_alchemical_vats", "Quad Glowing Teal Specimen Glass Vats", 2.4, True, False, ["vats", "specimen", "lab", "glow", "tank"]),
            ("ck_pneumatic_dispatch_console", "Brass Pneumatic-Tube Lever Console", 2.0, True, False, ["console", "desk", "levers", "office", "machinery"]),
            ("ck_airship_mooring_bollard", "Bolted Iron Airship Mooring Bollard", 2.0, True, False, ["bollard", "rope", "dock", "harbor", "iron"]),
            ("ck_copper_diving_bell_dome", "Riveted Copper Deep-Sea Diving Bell", 2.2, True, False, ["diving", "bell", "copper", "water", "vehicle"]),
            ("ck_automaton_assembly_table", "Steel Construct Table & Brass Automaton", 2.4, True, False, ["automaton", "construct", "table", "lab", "workshop"]),
            ("ck_astrolabe_gear_vault_hatch", "Gilded Astrolabe Clockwork Vault Hatch", 2.4, False, False, ["vault", "hatch", "door", "gears", "secret"]),
            ("ck_alchemist_alembic_bench", "Alchemist Copper Alembic & Flask Bench", 2.2, True, False, ["alchemy", "potions", "bench", "table", "lab"]),
            ("ck_cyan_aether_cell_rack", "Quad Glowing Cyan Aether Power Cells", 2.0, True, False, ["crystal", "battery", "aether", "glow", "power"]),
            ("ck_airship_dock_loading_crane", "Pivoting Iron Airship Dock Winch Crane", 2.6, True, False, ["crane", "winch", "dock", "cargo", "machinery"]),
            ("ck_brass_steam_valve_manifold", "Industrial Brass Wheel-Valve Manifold", 2.0, True, True, ["pipes", "valves", "steam", "machinery", "dungeon"]),
            ("ck_clockwork_spider_chassis", "Clockwork Mechanical Spider Blueprint Mat", 2.2, False, False, ["spider", "automaton", "construct", "workshop"]),
            ("ck_inventor_blueprint_desk", "Inventor Drafting Desk & Blue Blueprints", 2.2, True, False, ["desk", "blueprint", "study", "office", "gears"]),
            ("ck_octagonal_steel_hatch", "Octagonal Riveted Steel Inspection Hatch", 2.0, False, False, ["hatch", "trapdoor", "steel", "floor", "dungeon"]),
        ],
    ),
    # ── B16A: Tactical Spell AoE & Magic Hazard Decals (16) ───────────────────
    (
        "ttrpg_w2_bm_b16_fx_a_1795912839289.jpg",
        "tactical_fx",
        ["tactical", "spell", "fx", "magic", "combat", "hazard", "decal"],
        [
            ("fx_fireball_scorch_ring", "Fireball Explosion Charred Scorch Ring", 3.0, False, True, ["fireball", "fire", "scorch", "explosion", "aoe"]),
            ("fx_cone_of_cold_frost", "Cone of Cold Crystalline Frost Burst", 3.0, False, False, ["cold", "ice", "frost", "cone", "aoe"]),
            ("fx_entangling_thorny_vines", "Entangling Dark Emerald Thorny Vines", 2.8, False, True, ["entangle", "vines", "nature", "druid", "aoe"]),
            ("fx_wall_of_force_arc", "Arcane Cyan Wall-of-Force Energy Arc", 3.0, False, False, ["wall", "force", "barrier", "arcane", "shield"]),
            ("fx_bubbling_acid_splash", "Bubbling Neon-Green Acid Splash Pool", 2.4, False, False, ["acid", "poison", "slime", "pool", "aoe"]),
            ("fx_magical_grease_slick", "Glossy Dark Oil & Grease Slick Puddle", 2.4, False, False, ["grease", "oil", "slip", "trap", "aoe"]),
            ("fx_spike_growth_brambles", "Jagged Spike-Growth Thorn Bramble Bed", 2.8, False, True, ["spikes", "thorns", "bramble", "druid", "aoe"]),
            ("fx_lightning_bolt_scar", "Forked Electric Lightning Scorch Scar", 3.0, False, False, ["lightning", "electric", "storm", "scorch", "aoe"]),
            ("fx_necrotic_wither_circle", "Necrotic Wither Cracked Purple Circle", 2.6, False, False, ["necrotic", "undead", "curse", "circle", "aoe"]),
            ("fx_consecrated_sunburst_ring", "Radiant Golden Consecrated Sun Ring", 2.8, False, True, ["radiant", "holy", "paladin", "cleric", "circle"]),
            ("fx_magical_web_snare_net", "Hand-Inked Magical Spider-Web Snare", 3.0, False, True, ["web", "spider", "snare", "trap", "aoe"]),
            ("fx_toxic_poison_cloud_ring", "Swirling Toxic Poison Cloud Ring", 2.8, False, True, ["poison", "cloud", "gas", "fog", "aoe"]),
            ("fx_teleportation_sigil", "Glowing Blue Arcane Teleportation Sigil", 2.6, False, True, ["teleport", "rune", "circle", "portal", "arcane"]),
            ("fx_healing_spring_ring", "Emerald Forest Healing-Spring Circle", 2.6, False, True, ["healing", "druid", "circle", "nature", "buff"]),
            ("fx_silence_sphere_ward", "Violet Arcane Silence-Sphere Ward Ring", 2.8, False, True, ["silence", "ward", "circle", "arcane", "aoe"]),
            ("fx_prismatic_wall_band", "Curved Rainbow Prismatic Wall Arc", 3.0, False, False, ["prismatic", "rainbow", "wall", "barrier", "arcane"]),
        ],
    ),
    # ── B16B: Tactical Cover, Traps & Battlefield Aftermath (16) ──────────────
    (
        "ttrpg_w2_bm_b16_fx_b_1795912848237.jpg",
        "tactical_fx",
        ["tactical", "combat", "battlefield", "debris", "cover", "hazard"],
        [
            ("fx_fallen_oak_barricade", "Crossed Fallen Oak Trunk Barricade", 2.8, True, False, ["log", "tree", "barricade", "forest", "wilderness"]),
            ("fx_overturned_cart_cover", "Overturned Handcart & Barrels Cover", 2.8, True, True, ["cart", "wagon", "barrels", "street", "barricade"]),
            ("fx_broken_arrows_spears", "Scatter of Crossbow, Arrows & Spears", 2.2, False, True, ["arrows", "spears", "weapons", "battle", "decal"]),
            ("fx_crimson_blood_splatter", "Crimson Battle Blood-Splatter Decal", 2.2, False, False, ["blood", "gore", "decal", "battle", "crypt"]),
            ("fx_flaming_oil_flask_fire", "Flaming Spilled Oil-Flask Fire Patch", 2.4, False, True, ["fire", "oil", "flame", "light", "aoe"]),
            ("fx_shattered_potion_glass", "Shattered Colored Potion Glass Shards", 2.0, False, False, ["glass", "potions", "shards", "decal", "alchemy"]),
            ("fx_crumbling_pitfall_collapse", "Crumbling Cobble Pitfall Collapse", 2.6, False, False, ["pit", "trap", "chasm", "hole", "dungeon"]),
            ("fx_curling_smoke_fog_cloud", "Tactical Grey Smoke & Fog-Cloud Cover", 2.8, False, False, ["smoke", "fog", "cloud", "obscure", "spell"]),
            ("fx_iron_caltrops_scatter", "Floor Scatter of Forged Iron Caltrops", 2.0, False, False, ["caltrops", "spikes", "trap", "metal", "thieves"]),
            ("fx_armed_iron_bear_trap", "Armed Toothed Iron Bear Trap & Chain", 1.8, False, False, ["trap", "iron", "chains", "hunt", "wilderness"]),
            ("fx_ceiling_collapse_rubble", "Fresh Stone Rubble & Broken Beams", 2.4, True, False, ["rubble", "stone", "beams", "ruin", "dungeon"]),
            ("fx_armed_rune_mines", "Trio of Glowing Crimson Floor Rune-Mines", 2.2, False, False, ["mine", "rune", "trap", "magic", "arcane"]),
            ("fx_meteor_impact_crater", "Smoking Radial Meteor Impact Crater", 3.0, False, False, ["crater", "meteor", "explosion", "scorch", "aoe"]),
            ("fx_water_whirlpool_vortex", "Swirling Turquoise Water Whirlpool", 2.8, False, False, ["whirlpool", "water", "vortex", "ocean", "spell"]),
            ("fx_broken_portcullis_debris", "Broken Iron Portcullis & Door Debris", 2.6, True, True, ["portcullis", "door", "ruin", "dungeon", "iron"]),
            ("fx_street_table_barricade", "Improvised Table, Chairs & Cobble Cover", 2.6, True, False, ["barricade", "table", "chairs", "street", "tavern"]),
        ],
    ),
]


def strip_pastel_outer_glow(sprite: Image.Image) -> Image.Image:
    """Removes faint pastel outer aura around glowing lamps/runes drawn on #FFFFFF."""
    arr = np.asarray(sprite.convert("RGBA"), dtype=np.uint8).copy()
    h, w, _ = arr.shape
    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    a = arr[:, :, 3]
    lum = (r * 299 + g * 587 + b * 114) // 1000
    glow_cand = (a == 0) | (lum >= 198)
    visited = np.zeros((h, w), dtype=bool)
    q: collections.deque[tuple[int, int]] = collections.deque()
    for y in range(h):
        for x in range(w):
            if a[y, x] == 0:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and glow_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    arr[visited, 3] = 0
    out_im = Image.fromarray(arr, "RGBA")
    bbox = out_im.split()[3].point(lambda v: 255 if v > 20 else 0).getbbox()
    if bbox:
        out_im = out_im.crop((max(0, bbox[0] - 4), max(0, bbox[1] - 4), min(w, bbox[2] + 4), min(h, bbox[3] + 4)))
    return out_im


def main() -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    new_entries: list[dict[str, Any]] = []
    all_qa: list[tuple[str, Image.Image]] = []
    loaded_sheets: dict[str, Image.Image] = {}

    def get_sheet(fname: str) -> Image.Image:
        if fname not in loaded_sheets:
            src = ARTIFACTS_DIR / fname
            if not src.exists():
                raise FileNotFoundError(f"Missing Wave 2 Battlemap plate: {src}")
            loaded_sheets[fname] = Image.open(src).convert("RGB")
        return loaded_sheets[fname]

    for filename, subfolder, pack_tags, specs in PLATES:
        out_dir = MODULAR_DIR / "props" / subfolder
        out_dir.mkdir(parents=True, exist_ok=True)
        assert len(specs) == 16, f"Expected 16 specs for {filename}, got {len(specs)}"

        for idx, (slug, display_name, target_cells, casts_shadow, cut_holes, extra_tags) in enumerate(specs):
            src_name = CELL_OVERRIDES.get((filename, idx), filename)
            sheet = get_sheet(src_name)
            sw, sh = sheet.size
            r_i, c_i = divmod(idx, 4)
            if (src_name, idx) in CELL_BOX_OVERRIDES:
                fx0, fy0, fx1, fy1 = CELL_BOX_OVERRIDES[(src_name, idx)]
                x0 = max(0, int(round(fx0 * sw)) + 3)
                y0 = max(0, int(round(fy0 * sh)) + 3)
                x1 = min(sw, int(round(fx1 * sw)) - 3)
                y1 = min(sh, int(round(fy1 * sh)) - 3)
            else:
                cell_w = sw / 4.0
                cell_h = sh / 4.0
                x0 = max(0, int(round(c_i * cell_w)) + 4)
                y0 = max(0, int(round(r_i * cell_h)) + 3)
                x1 = min(sw, int(round((c_i + 1) * cell_w)) - 4)
                y1 = min(sh, int(round((r_i + 1) * cell_h)) - 3)
            crop = sheet.crop((x0, y0, x1, y1))

            max_dim = 448 if target_cells >= 2.8 else (384 if target_cells >= 2.0 else 320)
            sprite = extract_clean_transparent(
                crop,
                max_dim=max_dim,
                cut_interior_white=cut_holes,
                min_hole_px=24,
                pad_white=True,
            )
            if slug in GLOW_HALO_SLUGS:
                sprite = strip_pastel_outer_glow(sprite)
            if filename == "ttrpg_w2_bm_b11_eastern_1795912783977.jpg" and slug in (
                "ea_red_koi_garden_bridge",
                "ea_temple_taiko_drum_stand",
            ):
                # Trim tiny disconnected 4px neighbor-cell speck on the far-left edge
                arr = np.asarray(sprite.convert("RGBA"), dtype=np.uint8).copy()
                arr[:, :16, 3] = 0
                sprite = Image.fromarray(arr, "RGBA")
                bb = sprite.split()[3].point(lambda v: 255 if v > 20 else 0).getbbox()
                if bb:
                    sprite = sprite.crop((max(0, bb[0] - 4), max(0, bb[1] - 4), min(sprite.width, bb[2] + 4), min(sprite.height, bb[3] + 4)))

            rel_path = f"props/{subfolder}/{slug}.png"
            sprite.save(MODULAR_DIR / rel_path, "PNG", optimize=True)

            natural_ppi = int(round(max(sprite.width, sprite.height) / max(0.8, target_cells)))
            default_ppi = max(96, min(256, natural_ppi))

            tags = list(dict.fromkeys(["prop", "object", "hand_inked", "ttrpg_500_w2", "cc0"] + pack_tags + extra_tags))
            new_entries.append(
                {
                    "path": rel_path,
                    "displayName": display_name,
                    "category": "object",
                    "tags": tags,
                    "drawMode": "normal",
                    "defaultPpi": default_ppi,
                    "castsShadow": casts_shadow,
                    "dominantHex": dominant_hex(sprite),
                    "widthPx": sprite.width,
                    "heightPx": sprite.height,
                }
            )
            all_qa.append((display_name[:22], sprite))

    total_mod = upsert_manifest_entries(MANIFEST_PATH, new_entries)

    for page in range(6):
        chunk = all_qa[page * 32 : (page + 1) * 32]
        save_qa_sheet(
            chunk,
            SCRATCH_DIR / f"qa_w2_bm_props_{page + 1}.png",
            cols=8,
            cw=176,
            ch=176,
        )

    print(
        f"Processed {len(new_entries)} Wave-2 Battlemap props across 12 plates! "
        f"Modular Suite manifest total = {total_mod} assets."
    )


if __name__ == "__main__":
    main()
