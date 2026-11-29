#!/usr/bin/env python3
"""
Slices and processes all 12 Battlemap 4x4 hand-inked prop sheets (192 unique props)
for the 500-Asset TTRPG Vault Expansion (Dice Chaos Compass).

Outputs:
  - public/assets/modular-suite-cc0/props/<pack_folder>/*.png (192 clean zero-halo RGBA PNGs)
  - Upserts all 192 entries into public/assets/modular-suite-cc0/manifest.json
  - Emits 6 dark-checkerboard QA contact sheets in scratch/qa_500_bm_props_1..6.png
"""

from __future__ import annotations

import pathlib
from typing import Any
from PIL import Image

from harmony_art_engine import dominant_hex, save_qa_sheet, upsert_manifest_entries
from harmony_sheet_utils import ARTIFACTS_DIR, MANIFEST_PATH, MODULAR_DIR, SCRATCH_DIR, extract_clean_transparent

# (artifact_filename, subfolder, pack_tags, [(slug, displayName, target_cells, casts_shadow, cut_holes, extra_tags), ...])
PLATES: list[tuple[str, str, list[str], list[tuple[str, str, float, bool, bool, list[str]]]]] = [
    # ── B1A: Underdark & Bioluminescent Fungal Realms (16) ────────────────────
    (
        "ttrpg_bm_b1_underdark_a_1795910715445.jpg",
        "underdark_realms",
        ["underdark", "cavern", "subterranean", "fungal"],
        [
            ("ud_giant_cyan_mushroom_cap", "Giant Bioluminescent Mushroom Cap", 2.2, True, False, ["mushroom", "fungi", "glow", "plant", "nature"]),
            ("ud_purple_mushroom_cluster", "Violet Cavern Mushroom Cluster", 1.6, True, False, ["mushroom", "fungi", "violet", "plant", "nature"]),
            ("ud_glowing_spore_pool", "Bioluminescent Spore Pool", 2.2, False, False, ["pool", "water", "spore", "glow", "hazard"]),
            ("ud_jagged_slate_stalagmite", "Stepped Underdark Stalagmite Spire", 1.8, True, False, ["stalagmite", "rock", "stone", "pillar", "terrain"]),
            ("ud_drow_spiderweb_bridge", "Drow Silk-Web Plank Bridge", 2.4, False, True, ["drow", "spider", "web", "bridge", "chasm"]),
            ("ud_obsidian_spider_brazier", "Obsidian Spider-Leg Brazier", 1.5, True, False, ["drow", "spider", "brazier", "fire", "light", "obsidian"]),
            ("ud_amethyst_crystal_cluster", "Luminous Amethyst Crystal Cluster", 1.7, True, False, ["crystal", "amethyst", "gem", "magic", "glow"]),
            ("ud_emerald_crystal_cluster", "Glowing Jade Crystal Formation", 1.6, True, False, ["crystal", "emerald", "jade", "magic", "glow"]),
            ("ud_iron_hanging_cage", "Underdark Hanging Iron Prisoner Cage", 1.6, True, True, ["cage", "prison", "iron", "dungeon", "torture"]),
            ("ud_myconid_spore_nest", "Myconid Mycelium Spore Nest", 1.7, True, False, ["myconid", "nest", "fungi", "mushroom", "camp"]),
            ("ud_drow_spider_altar", "Carved Obsidian Spider Altar Slab", 2.0, True, False, ["drow", "spider", "altar", "shrine", "obsidian"]),
            ("ud_luminous_moss_boulder", "Bioluminescent Lichen Cavern Boulder", 1.6, True, False, ["boulder", "rock", "moss", "glow", "nature"]),
            ("ud_coiled_climbing_rope_ladder", "Coiled Grappling Rope Ladder", 1.4, False, True, ["rope", "ladder", "gear", "camp", "dungeon"]),
            ("ud_fungal_lantern_shrine", "Glowing Blue Fungal Lantern Pedestal", 1.3, True, False, ["lantern", "light", "mushroom", "shrine", "glow"]),
            ("ud_drow_amethyst_supply_crate", "Drow Amethyst-Studded Supply Crate", 1.4, True, False, ["drow", "crate", "chest", "storage", "obsidian"]),
            ("ud_giant_spider_egg_clutch", "Webbed Giant Spider Egg Clutch", 1.8, True, True, ["spider", "eggs", "web", "nest", "monster", "hazard"]),
        ],
    ),
    # ── B1B: Underdark Strongholds & Deep Caverns (16) ────────────────────────
    (
        "ttrpg_bm_b1_underdark_b_1795910713373.jpg",
        "underdark_realms",
        ["underdark", "cavern", "subterranean", "drow"],
        [
            ("ud_cracked_arcane_seal_plate", "Cracked Violet Runic Seal Plate", 2.0, False, False, ["rune", "seal", "magic", "obsidian", "arcane"]),
            ("ud_drow_velvet_obsidian_throne", "Drow Obsidian & Violet Throne", 1.6, True, False, ["throne", "chair", "drow", "noble", "furniture"]),
            ("ud_chained_binding_stone", "Chained Runic Prisoner Binding Stone", 1.8, True, True, ["chains", "shackles", "prison", "rune", "altar"]),
            ("ud_amber_mushroom_patch", "Glowing Amber Cavern Mushrooms", 1.6, True, False, ["mushroom", "fungi", "amber", "glow", "nature"]),
            ("ud_subterranean_skiff_boat", "Underdark Lantern Rowboat Skiff", 2.4, True, False, ["boat", "skiff", "water", "lantern", "vehicle"]),
            ("ud_myconid_hut_dome", "Myconid Stitched Fungal Hut Roof", 2.6, True, False, ["myconid", "hut", "camp", "tent", "mushroom", "roof"]),
            ("ud_abyssal_sinkhole_pit", "Deep Underdark Sinkhole Chasm Pit", 2.6, False, False, ["pit", "chasm", "hole", "hazard", "cave"]),
            ("ud_ruined_fungal_guardian_statue", "Mossy Fungal-Overgrown Armor Statue", 2.0, True, False, ["statue", "ruin", "armor", "fungi", "glow"]),
            ("ud_poison_alchemist_bench", "Drow Venom & Alchemy Workbench", 2.0, True, False, ["alchemy", "poison", "table", "potions", "furniture"]),
            ("ud_drow_weapon_rack", "Drow Hand-Crossbow & Scimitar Rack", 1.8, True, True, ["weapon", "rack", "armory", "crossbow", "shield"]),
            ("ud_root_bound_chasm_bridge", "Root-Tangled Cavern Plank Bridge", 2.4, False, True, ["bridge", "chasm", "plank", "roots", "cave"]),
            ("ud_luminous_cavern_well", "Glowing Subterranean Well Basin", 1.8, True, False, ["well", "water", "glow", "stone", "shrine"]),
            ("ud_spiderweb_silk_rug", "Woven Drow Spiderweb Round Rug", 2.4, False, False, ["rug", "carpet", "spider", "drow", "furniture"]),
            ("ud_giant_cavern_scarab_shell", "Giant Iridescent Cavern Beetle Shell", 1.8, True, False, ["beetle", "scarab", "monster", "carapace", "nature"]),
            ("ud_obsidian_rune_obelisk_top", "Octagonal Violet Runic Pillar Cap", 1.6, True, False, ["pillar", "obelisk", "rune", "magic", "obsidian"]),
            ("ud_crystal_ore_vein_pickaxe", "Deep Crystal Ore Vein & Pickaxe", 1.7, True, False, ["mine", "ore", "crystal", "pickaxe", "dwarven"]),
        ],
    ),
    # ── B2A: Astral, Planar & Spelljammer Sanctum (16) ────────────────────────
    (
        "ttrpg_bm_b2_astral_a_1795910688166.jpg",
        "astral_planar",
        ["astral", "planar", "arcane", "celestial", "spelljammer"],
        [
            ("as_swirling_planar_portal", "Swirling Astral Rift Floor Portal", 2.5, False, False, ["portal", "rift", "vortex", "magic", "circle"]),
            ("as_brass_celestial_orrery", "Grand Brass Celestial Orrery", 2.2, True, True, ["orrery", "brass", "astronomy", "clockwork", "arcane"]),
            ("as_gold_veined_asteroid_slab", "Gold-Veined Floating Asteroid Rock", 2.4, True, False, ["asteroid", "rock", "floating", "space", "stone"]),
            ("as_star_chart_navigation_table", "Spelljammer Star-Chart Map Table", 2.2, True, False, ["table", "map", "chart", "navigation", "furniture"]),
            ("as_spelljammer_crystal_helm", "Spelljammer Arcane Crystal Helm", 2.0, True, True, ["helm", "throne", "ship", "crystal", "brass"]),
            ("as_ethereal_crystal_ship_sail", "Spelljammer Crystalline Wing Sail", 2.8, True, False, ["sail", "ship", "crystal", "wing", "magic"]),
            ("as_celestial_sun_moon_obelisk", "Celestial Marble Sun-Moon Obelisk", 1.8, True, False, ["obelisk", "pillar", "sun", "moon", "temple"]),
            ("as_brass_observatory_telescope", "Observatory Brass Star Telescope", 2.0, True, False, ["telescope", "observatory", "brass", "wizard"]),
            ("as_pentagram_summoning_dais", "Gilded Pentagram Summoning Dais", 2.4, False, False, ["summoning", "pentagram", "circle", "altar", "magic"]),
            ("as_ethereal_rune_light_bridge", "Ethereal Hard-Light Runic Bridge", 2.6, False, False, ["bridge", "ethereal", "light", "rune", "magic"]),
            ("as_silver_void_flame_brazier", "Celestial Silver-Fire Brazier", 1.5, True, False, ["brazier", "fire", "light", "flame", "brass"]),
            ("as_lapis_celestial_compass_medallion", "Lapis & Gold Celestial Compass Floor", 2.4, False, False, ["compass", "floor", "mosaic", "medallion", "gold"]),
            ("as_prismatic_crystal_focus_ring", "Prismatic Crystal Astral Focus", 1.8, True, True, ["crystal", "focus", "magic", "prism", "brass"]),
            ("as_galaxy_scrying_mirror_pool", "Astral Galaxy Scrying Pool Basin", 2.0, True, False, ["scrying", "pool", "mirror", "galaxy", "portal"]),
            ("as_gilded_grimoire_lectern", "Gilded Astral Grimoire Dais", 1.6, True, False, ["book", "grimoire", "lectern", "wizard", "library"]),
            ("as_floating_asteroid_cluster", "Shattered Gold-Veined Asteroid Cluster", 2.0, True, False, ["asteroid", "rocks", "debris", "space", "floating"]),
        ],
    ),
    # ── B2B: Planar Sanctum & Cosmic Observatory (16) ─────────────────────────
    (
        "ttrpg_bm_b2_astral_b_1795910714571.jpg",
        "astral_planar",
        ["astral", "planar", "arcane", "celestial", "spelljammer"],
        [
            ("as_dimensional_lightning_tear", "Jagged Dimensional Rift Floor Tear", 2.4, False, False, ["rift", "tear", "lightning", "portal", "hazard"]),
            ("as_cyan_rune_teleport_pad", "Arcane Cyan Teleportation Circle Pad", 2.2, False, False, ["teleport", "circle", "rune", "brass", "pad"]),
            ("as_marble_starwell_portal", "Marble Rim Cosmic Starwell Portal", 2.2, False, False, ["portal", "well", "stars", "marble", "magic"]),
            ("as_celestial_clock_floor_tile", "Astral Brass Chronometer Floor Dais", 2.2, False, False, ["clock", "tile", "brass", "mosaic", "time"]),
            ("as_brass_astrolabe_turret", "Spelljammer Brass Ballista Astrolabe", 2.0, True, False, ["turret", "astrolabe", "brass", "ship", "weapon"]),
            ("as_aether_engine_core_pod", "Glowing Aether Core Engine Pod", 1.8, True, False, ["engine", "core", "aether", "magipunk", "glow"]),
            ("as_planar_scroll_crystal_chest", "Arcane Scroll & Crystal Supply Chest", 1.6, True, False, ["chest", "scrolls", "crystal", "loot", "treasure"]),
            ("as_twin_aether_arc_pylons", "Twin Brass Aether Arc Pylons", 2.0, True, True, ["pylon", "lightning", "tesla", "magipunk", "hazard"]),
            ("as_lunar_phase_marble_ring", "Marble Lunar-Phase Ritual Ring", 2.2, False, False, ["moon", "lunar", "ring", "marble", "ritual"]),
            ("as_brass_bound_soul_crystal", "Brass-Caged Astral Core Crystal", 1.8, True, True, ["crystal", "cage", "brass", "core", "magic"]),
            ("as_starlight_velvet_settee", "Starlight Indigo Velvet Lounge Sofa", 2.0, True, False, ["sofa", "couch", "furniture", "noble", "stars"]),
            ("as_shattered_celestial_sundial", "Shattered Astral Sundial in Stardust", 2.2, False, False, ["sundial", "ruin", "stardust", "time", "arcane"]),
            ("as_opalescent_scrying_dome", "Opalescent Planar Lens Medallion", 2.0, True, False, ["lens", "dome", "crystal", "brass", "magic"]),
            ("as_obsidian_constellation_disc", "Obsidian Golden Solar System Disc", 2.4, False, False, ["solar", "stars", "obsidian", "floor", "astronomy"]),
            ("as_jade_leyline_altar_slab", "Runic Jade Leyline Stone Slab", 2.0, True, False, ["altar", "slab", "rune", "leyline", "stone"]),
            ("as_void_singularity_fissure", "Abyssal Void Singularity Pit", 2.4, False, False, ["void", "pit", "singularity", "rift", "hazard"]),
        ],
    ),
    # ── B3A: Siege, Battlefield & Military War Camp (16) ──────────────────────
    (
        "ttrpg_bm_b3_siege_a_final_1795910717119.jpg",
        "siege_warfare",
        ["siege", "military", "war", "battlefield", "camp"],
        [
            ("sg_heavy_counterweight_trebuchet", "Heavy Counterweight Trebuchet", 3.4, True, True, ["trebuchet", "engine", "artillery", "wood", "weapon"]),
            ("sg_wheeled_stone_catapult", "Wheeled Timber Mangonel Catapult", 2.8, True, True, ["catapult", "engine", "artillery", "wood", "weapon"]),
            ("sg_heavy_wheeled_ballista", "Heavy Wheeled Siege Ballista", 2.4, True, True, ["ballista", "crossbow", "artillery", "weapon"]),
            ("sg_roofed_battering_ram", "Timber-Roofed Siege Battering Ram", 2.8, True, False, ["ram", "battering", "engine", "wood", "roof"]),
            ("sg_wheeled_siege_tower_top", "Wheeled Timber Siege Tower Deck", 3.0, True, False, ["tower", "siege", "fort", "wood", "platform"]),
            ("sg_spiked_chevaux_de_frise", "Spiked Timber Chevaux-de-Frise", 2.4, True, False, ["barricade", "spikes", "defense", "wood", "trap"]),
            ("sg_sandbag_gabion_barricade", "Sandbag & Earth Gabion Emplacement", 2.4, True, False, ["sandbag", "gabion", "barricade", "cover", "trench"]),
            ("sg_wheeled_assault_mantlet", "Armored Wheeled Siege Mantlet", 2.2, True, True, ["mantlet", "shield", "cover", "cart", "defense"]),
            ("sg_crimson_commander_pavilion", "Crimson & Gold War Pavilion Tent", 3.2, True, False, ["tent", "pavilion", "command", "camp", "royal"]),
            ("sg_tactical_war_map_table", "Commander Tactical War Map Table", 2.2, True, False, ["table", "map", "strategy", "command", "furniture"]),
            ("sg_ballista_bolt_ammo_rack", "Heavy Ballista Bolt Rack", 1.8, True, True, ["ammo", "bolts", "rack", "weapon", "armory"]),
            ("sg_catapult_boulder_pallet", "Catapult Stone Boulder Ammo Pallet", 2.0, True, False, ["ammo", "boulders", "stones", "supply"]),
            ("sg_iron_camp_signal_brazier", "Iron Tripod War-Camp Fire Brazier", 1.5, True, False, ["fire", "brazier", "light", "camp", "signal"]),
            ("sg_field_medic_tent", "Field Medic Canvas Hospital Tent", 3.0, True, False, ["tent", "medic", "hospital", "camp", "canvas"]),
            ("sg_field_blacksmith_forge", "Mobile Battlefield Blacksmith Forge", 2.2, True, False, ["forge", "anvil", "blacksmith", "craft", "camp"]),
            ("sg_polearm_shield_weapon_rack", "Military Halberd & Shield Rack", 2.0, True, True, ["weapons", "rack", "shields", "halberd", "armory"]),
        ],
    ),
    # ── B3B: War Camp, Artillery & Battlefield Debris (16) ────────────────────
    (
        "ttrpg_bm_b3_siege_b_1795910722326.jpg",
        "siege_warfare",
        ["siege", "military", "war", "battlefield", "camp"],
        [
            ("sg_bronze_field_cannon", "Bronze Wheeled Field Cannon", 2.4, True, True, ["cannon", "artillery", "gunpowder", "weapon", "brass"]),
            ("sg_powder_kegs_cannonballs", "Powder Kegs & Cannonball Stack", 1.8, True, False, ["ammo", "cannonball", "barrel", "gunpowder", "hazard"]),
            ("sg_military_supply_wagon", "Loaded Military Supply Wagon", 2.8, True, False, ["wagon", "cart", "supply", "crates", "vehicle"]),
            ("sg_trench_wooden_stakes", "Earthen Trench Sharpened Stakes", 2.4, True, False, ["stakes", "spikes", "barricade", "trench", "defense"]),
            ("sg_soldier_canvas_aframe_tent", "Canvas Soldier A-Frame Camp Tent", 2.2, True, False, ["tent", "camp", "canvas", "shelter"]),
            ("sg_cooking_campfire_tripod", "War-Camp Cooking Fire & Woodpile", 2.0, True, True, ["campfire", "fire", "cooking", "camp", "light"]),
            ("sg_cavalry_saddle_tack_post", "Cavalry Saddle Rack, Bucket & Hay", 2.2, True, True, ["cavalry", "saddle", "horse", "hay", "camp"]),
            ("sg_artillery_blast_crater", "Splintered Mud Artillery Crater", 2.6, False, False, ["crater", "explosion", "mud", "debris", "hazard"]),
            ("sg_wooden_siege_scaling_ladder", "Timber Siege Ladder & Grapples", 2.4, True, True, ["ladder", "grapple", "siege", "climb", "gear"]),
            ("sg_battlefield_broken_weapons", "Muddy Broken Shields & Arrows Pile", 2.0, False, False, ["debris", "battle", "arrows", "shield", "corpse"]),
            ("sg_chained_war_paychest", "Chained Ironbound Army Paychest", 1.8, True, True, ["chest", "treasure", "chains", "loot", "supply"]),
            ("sg_war_kettle_drums_horn", "War Kettle-Drums & Brass Warhorn", 2.0, True, False, ["drums", "horn", "music", "command", "camp"]),
            ("sg_field_medic_stretcher", "Canvas Field Stretcher & Bandages", 1.8, True, False, ["stretcher", "medic", "camp", "cot"]),
            ("sg_heraldic_war_banner_rack", "Heraldic Blue & Gold Banner Rack", 2.0, True, True, ["banner", "flags", "heraldry", "spears", "camp"]),
            ("sg_trench_duckboard_section", "Muddy Trench Plank Duckboards", 2.4, False, False, ["trench", "planks", "bridge", "mud", "defense"]),
            ("sg_burning_wagon_wreckage", "Burning Smashed War-Wagon Wreck", 2.6, True, False, ["fire", "wreckage", "wagon", "debris", "hazard"]),
        ],
    ),
    # ── B4: Volcanic, Infernal & Magma Forge (16) ─────────────────────────────
    (
        "ttrpg_bm_b4_volcanic_1795910895948.jpg",
        "volcanic_infernal",
        ["volcanic", "infernal", "lava", "magma", "fire", "hell"],
        [
            ("vl_molten_magma_trough", "Stone Molten Magma Conduit Trough", 2.4, False, False, ["lava", "trough", "channel", "forge", "hazard"]),
            ("vl_chained_obsidian_bridge", "Chained Obsidian Slab Bridge", 2.6, True, True, ["bridge", "obsidian", "chains", "dungeon"]),
            ("vl_spiked_hellfire_brazier", "Spiked Iron Hellfire Brazier", 1.8, True, False, ["brazier", "fire", "light", "infernal", "spikes"]),
            ("vl_cracked_brimstone_vent", "Cracked Sulfur & Magma Fissure Vent", 2.0, False, False, ["vent", "sulfur", "lava", "rock", "hazard"]),
            ("vl_spiked_obsidian_throne", "Spiked Obsidian & Crimson Throne", 1.8, True, False, ["throne", "chair", "infernal", "boss", "furniture"]),
            ("vl_spiked_iron_gibbet_cage", "Spiked Infernal Chained Iron Cage", 2.0, True, True, ["cage", "chains", "prison", "torture", "infernal"]),
            ("vl_charred_skull_cairn", "Basalt Scorched Skull & Bone Pile", 1.8, True, False, ["skulls", "bones", "gore", "debris", "necropolis"]),
            ("vl_charred_war_chariot_wreck", "Charred Smoldering Chariot Wreck", 2.4, True, True, ["wreckage", "chariot", "cart", "burned", "debris"]),
            ("vl_hexagonal_basalt_columns", "Hexagonal Volcanic Basalt Pillars", 2.0, True, False, ["basalt", "pillar", "rock", "stone", "cliff"]),
            ("vl_lava_stepping_stones", "Molten Lava Basalt Stepping Stones", 2.4, False, False, ["lava", "stones", "path", "bridge", "hazard"]),
            ("vl_infernal_rune_altar_slab", "Glowing Infernal Runic Altar Slab", 2.2, True, False, ["altar", "rune", "infernal", "ritual", "obsidian"]),
            ("vl_basalt_prisoner_shackles", "Basalt Rock & Heavy Iron Shackles", 1.8, True, False, ["chains", "shackles", "prison", "rock"]),
            ("vl_bubbling_magma_caldera_pit", "Bubbling Molten Magma Pool Pit", 2.4, False, False, ["lava", "pool", "pit", "hazard", "glow"]),
            ("vl_charred_ash_fallen_tree", "Charred Fallen Log in Volcanic Ash", 2.4, True, False, ["tree", "log", "ash", "burned", "cover"]),
            ("vl_hellfire_weapon_rack", "Obsidian Hellfire Blade & Shield Rack", 1.8, True, True, ["weapon", "sword", "shield", "rack", "armory"]),
            ("vl_sulfur_crystal_cluster", "Glowing Yellow Brimstone Crystals", 1.7, True, False, ["crystal", "sulfur", "brimstone", "glow", "rock"]),
        ],
    ),
    # ── B5: Swamp, Bayou & Hag's Bog (16) ─────────────────────────────────────
    (
        "ttrpg_bm_b5_swamp_final_1795910930327.jpg",
        "swamp_bog",
        ["swamp", "bayou", "bog", "marsh", "hag", "nature"],
        [
            ("sw_mossy_cypress_boardwalk", "Mossy Cypress Swamp Boardwalk", 2.4, False, True, ["boardwalk", "bridge", "dock", "wood", "path"]),
            ("sw_bubbling_hag_cauldron", "Bubbling Green Hag's Iron Cauldron", 1.8, True, False, ["cauldron", "witch", "potion", "magic", "glow"]),
            ("sw_bone_skull_fetish_totem", "Hag Bone & Candle Ritual Totem", 1.8, True, False, ["totem", "skulls", "candles", "witch", "ritual"]),
            ("sw_mossy_hollow_cypress_log", "Mossy Hollow Log with Shelf Fungi", 2.4, True, False, ["log", "tree", "moss", "fungi", "cover"]),
            ("sw_sunken_toad_stone_idol", "Sunken Mossy Stone Toad Idol", 2.0, True, False, ["idol", "statue", "frog", "toad", "water", "ruin"]),
            ("sw_wisp_jar_lantern_post", "Crooked Bog Will-o-Wisp Lantern Post", 1.6, True, True, ["lantern", "light", "wisp", "glow", "post"]),
            ("sw_flat_bottom_bayou_skiff", "Flat-Bottom Bayou Skiff & Pole", 2.8, True, False, ["boat", "skiff", "canoe", "water", "vehicle"]),
            ("sw_giant_croc_skeleton_mud", "Giant Swamp Gator Skeleton in Mud", 2.4, False, False, ["skeleton", "bones", "skull", "monster", "mud"]),
            ("sw_gnarled_mangrove_stump", "Gnarled Mangrove Root Stump in Pool", 2.4, True, False, ["stump", "roots", "tree", "water", "cover"]),
            ("sw_bubbling_quicksand_bog", "Bubbling Mire & Quicksand Mud Pool", 2.4, False, False, ["mud", "quicksand", "pool", "hazard", "water"]),
            ("sw_hag_thatched_hut_roof", "Mossy Hag's Thatched Hut Roof", 3.2, True, False, ["hut", "roof", "building", "witch", "camp"]),
            ("sw_blooming_waterlily_cattails", "Blooming Pink Lilypads & Cattails", 2.0, False, False, ["lilypad", "flower", "reeds", "water", "plant"]),
            ("sw_wicker_eel_trap_rope", "Wicker Swamp Eel Trap & Coiled Rope", 1.8, True, False, ["trap", "basket", "fishing", "rope", "mud"]),
            ("sw_sunken_mossy_rowboat_wreck", "Sunken Moss-Covered Bayou Wreck", 2.6, False, False, ["boat", "wreck", "ruin", "water", "debris"]),
            ("sw_witch_herb_drying_rack", "Hag's Hanging Herbs & Potion Rack", 2.0, True, True, ["herbs", "potions", "mushroom", "witch", "rack"]),
            ("sw_mossy_mire_stepping_stones", "Mossy Mud-Pit Stepping Stones", 2.0, False, False, ["stones", "mud", "path", "stepping", "nature"]),
        ],
    ),
    # ── B6: Dwarven Runic Hold & Deep Foundry (16) ────────────────────────────
    (
        "ttrpg_bm_b6_dwarven_1795910876808.jpg",
        "dwarven_hold",
        ["dwarven", "dwarf", "foundry", "forge", "runic", "stone"],
        [
            ("dw_colossal_guardian_statue", "Colossal Dwarven Guardian Bust", 2.4, True, False, ["statue", "guardian", "monument", "stone", "gold"]),
            ("dw_runic_forging_anvil", "Dwarven Gilded Runic Forge Anvil", 1.7, True, False, ["anvil", "forge", "blacksmith", "rune", "craft"]),
            ("dw_molten_crucible_vat", "Round Molten Gold Crucible Furnace", 2.2, True, False, ["crucible", "furnace", "lava", "forge", "light"]),
            ("dw_leather_forge_bellows", "Twin-Handled Brass Forge Bellows", 1.8, True, False, ["bellows", "forge", "craft", "brass", "wood"]),
            ("dw_mithril_vault_safe", "Armored Mithril & Bronze Vault Safe", 2.0, True, False, ["vault", "safe", "treasure", "door", "steel"]),
            ("dw_octagonal_runic_pillar", "Octagonal Bronze-Runed Stone Pillar", 1.8, True, False, ["pillar", "column", "rune", "architecture"]),
            ("dw_minecart_rail_turntable", "Dwarven Minecart Rail Turntable", 2.6, False, False, ["minecart", "rail", "track", "mine", "turntable"]),
            ("dw_bronze_clockwork_gears", "Interlocking Dwarven Bronze Gears", 2.2, False, True, ["gears", "clockwork", "bronze", "machinery", "steampunk"]),
            ("dw_carved_stone_feast_table", "Dwarven Carved Stone Feast Table", 2.6, True, False, ["table", "feast", "tavern", "food", "furniture"]),
            ("dw_clan_lord_stone_throne", "Dwarven Lord's Granite & Gold Throne", 1.8, True, False, ["throne", "chair", "royal", "gold", "furniture"]),
            ("dw_loaded_ore_minecart", "Steel Minecart Loaded with Gold Ore", 2.0, True, False, ["minecart", "ore", "gold", "mine", "vehicle"]),
            ("dw_battleaxe_hammer_rack", "Dwarven Battleaxe & Hammer Rack", 2.0, True, True, ["weapon", "axe", "hammer", "shield", "armory"]),
            ("dw_stacked_gold_ingot_pallet", "Stacked Gold & Copper Ingot Pallet", 1.8, True, False, ["gold", "ingots", "treasure", "vault", "loot"]),
            ("dw_angular_coal_forge_hearth", "Angular Bronze Coal Forge Hearth", 1.8, True, False, ["brazier", "coal", "hearth", "fire", "light"]),
            ("dw_double_ale_keg_rack", "Carved Stone Double Ale Keg Rack", 2.0, True, True, ["barrel", "keg", "ale", "tavern", "drink"]),
            ("dw_glowing_mithril_rune_pad", "Glowing Cyan Runic Forge Medallion", 2.0, False, False, ["rune", "circle", "magic", "mithril", "glow"]),
        ],
    ),
    # ── B7A: Dragon Lair, Boss Arena & Ancient Ruins (16) ─────────────────────
    (
        "ttrpg_bm_b7_lairs_a_1795910915387.jpg",
        "lairs_ruins",
        ["lair", "dragon", "boss", "ruins", "dungeon", "treasure"],
        [
            ("lr_colossal_dragon_gold_hoard", "Colossal Dragon Gold & Gem Hoard", 3.4, True, False, ["hoard", "gold", "coins", "crown", "loot"]),
            ("lr_scattered_treasure_chalices", "Scattered Coins, Chalices & Chest", 2.6, False, False, ["gold", "chest", "chalice", "gems", "loot"]),
            ("lr_crimson_dragon_egg_nest", "Obsidian Crimson Dragon Egg Clutch", 2.2, True, False, ["dragon", "eggs", "nest", "gold", "boss"]),
            ("lr_fossilized_dragon_skull", "Colossal Fossilized Dragon Skull", 2.6, True, False, ["dragon", "skull", "bones", "fossil", "giant"]),
            ("lr_giant_fossil_ribcage", "Giant Fossilized Dragon Ribcage", 2.8, True, False, ["ribcage", "bones", "skeleton", "fossil", "cover"]),
            ("lr_shattered_marble_column", "Shattered Fluted Marble Column", 2.6, True, False, ["column", "pillar", "ruin", "marble", "rubble"]),
            ("lr_obsidian_boss_rune_dais", "Crimson-Runed Boss Summoning Dais", 2.8, False, False, ["dais", "circle", "rune", "boss", "ritual"]),
            ("lr_radial_stone_blast_crater", "Cracked Radial Impact Blast Crater", 2.8, False, False, ["crater", "impact", "explosion", "stone", "hazard"]),
            ("lr_blood_sacrificial_altar", "Blood-Stained Sacrificial Stone Altar", 2.2, True, False, ["altar", "blood", "ritual", "chains", "gore"]),
            ("lr_collapsed_masonry_corner", "Collapsed Ruined Stone Wall Rubble", 2.8, True, False, ["rubble", "ruin", "wall", "debris", "cover"]),
            ("lr_ambushed_caravan_wagon", "Smashed Ambushed Caravan Wagon", 3.0, True, True, ["wagon", "ambush", "wreckage", "arrows", "crates"]),
            ("lr_toppled_bronze_hero_statue", "Toppled Mossy Bronze Hero Statue", 2.8, True, False, ["statue", "bronze", "ruin", "broken", "monument"]),
            ("lr_fallen_adventurer_skeleton", "Fallen Armored Adventurer Skeleton", 1.8, False, False, ["skeleton", "corpse", "sword", "lantern", "dungeon"]),
            ("lr_runic_sword_in_stone", "Enchanted Glowing Sword in Boulder", 1.8, True, False, ["sword", "stone", "magic", "shrine", "quest"]),
            ("lr_open_gilded_treasure_chest", "Open Gilded Gem & Scroll Chest", 1.6, True, False, ["chest", "treasure", "loot", "gems", "gold"]),
            ("lr_labyrinth_skull_medallion", "Stone Labyrinth Skull Floor Seal", 2.2, False, False, ["trap", "medallion", "skull", "puzzle", "seal"]),
        ],
    ),
    # ── B7B: Dungeon Traps, Boss Hazards & Relics (16) ────────────────────────
    (
        "ttrpg_bm_b7_lairs_b_1795910920185.jpg",
        "lairs_ruins",
        ["lair", "dungeon", "boss", "trap", "ruins", "hazard"],
        [
            ("lr_spiked_dungeon_pit_trap", "Open Spiked Iron Dungeon Pit Trap", 2.4, False, False, ["pit", "trap", "spikes", "chasm", "dungeon"]),
            ("lr_emerald_crystal_floor_burst", "Shattered Emerald Crystal Burst", 2.2, True, False, ["crystal", "emerald", "magic", "floor", "glow"]),
            ("lr_carved_serpent_floor_disc", "Carved Coiled Serpent Medallion", 2.2, False, False, ["serpent", "snake", "statue", "puzzle", "temple"]),
            ("lr_fallen_iron_chandelier", "Fallen Wax-Drenched Chandelier", 2.4, False, False, ["chandelier", "candles", "debris", "ruin", "castle"]),
            ("lr_overgrown_stone_arch_ruin", "Fallen Mossy Ruined Stone Archway", 2.6, True, False, ["arch", "ruin", "moss", "forest", "stone"]),
            ("lr_necromantic_skull_circle", "Necromantic Bone & Candle Circle", 2.6, False, False, ["necromancy", "skulls", "candles", "ritual", "circle"]),
            ("lr_bubbling_acid_well_basin", "Overflowing Acidic Slime Basin", 2.2, False, False, ["acid", "slime", "poison", "well", "hazard"]),
            ("lr_discarded_armor_weapon_pile", "Pile of Discarded Armor & Shields", 2.2, True, False, ["armor", "helmets", "shields", "battle", "debris"]),
            ("lr_dragon_head_wall_fountain", "Carved Dragon-Head Water Fountain", 2.2, True, False, ["fountain", "dragon", "water", "statue", "temple"]),
            ("lr_overgrown_roman_sundial", "Mossy Roman-Numeral Stone Sundial", 2.2, True, False, ["sundial", "garden", "ruin", "clock", "puzzle"]),
            ("lr_collapsed_mine_timbers", "Collapsed Mine Shaft Beams & Rocks", 2.4, True, False, ["rubble", "mine", "wood", "debris", "cover"]),
            ("lr_bear_trap_caltrops_floor", "Iron Bear Trap, Caltrops & Flail", 2.0, False, False, ["trap", "caltrops", "spikes", "dungeon", "hazard"]),
            ("lr_arcane_leyline_crack_floor", "Glowing Arcane Energy Floor Fissure", 2.4, False, False, ["arcane", "crack", "glow", "leyline", "hazard"]),
            ("lr_open_marble_secret_vault", "Open Marble Slab Secret Floor Vault", 2.2, False, False, ["secret", "vault", "crypt", "trapdoor", "marble"]),
            ("lr_dragonfire_scorch_mark", "Smoldering Dragonfire Blast Scorch", 2.6, False, False, ["fire", "scorch", "burn", "dragon", "hazard"]),
            ("lr_jeweled_reliquary_dais", "Jeweled Gold Reliquary on Red Dais", 2.0, True, False, ["reliquary", "chest", "treasure", "gold", "royal"]),
        ],
    ),
    # ── B8: Gothic Crypt, Necropolis & Noble Castle (16) ──────────────────────
    (
        "ttrpg_bm_b8_gothic_1795910921316.jpg",
        "gothic_castle",
        ["gothic", "crypt", "castle", "vampire", "necropolis", "noble"],
        [
            ("gt_sealed_obsidian_coffin", "Sealed Black-Stone Vampire Coffin", 2.0, True, False, ["coffin", "sarcophagus", "tomb", "vampire", "crypt"]),
            ("gt_open_velvet_vampire_coffin", "Open Crimson-Lined Vampire Coffin", 2.2, True, False, ["coffin", "sarcophagus", "vampire", "crypt", "velvet"]),
            ("gt_winged_stone_gargoyle", "Perched Winged Stone Gargoyle", 1.8, True, False, ["gargoyle", "statue", "monster", "stone", "castle"]),
            ("gt_spiked_iron_maiden", "Spiked Torture Iron Maiden", 1.8, True, False, ["torture", "dungeon", "iron", "spikes", "prison"]),
            ("gt_seven_branch_candelabra", "Gilded Seven-Branch Candelabra", 1.6, True, True, ["candelabra", "candles", "light", "gold", "noble"]),
            ("gt_crimson_velvet_royal_throne", "Tufted Crimson Velvet Royal Throne", 1.8, True, False, ["throne", "chair", "royal", "king", "furniture"]),
            ("gt_cathedral_pipe_organ", "Gothic Cathedral Brass Pipe Organ", 2.6, True, False, ["organ", "music", "church", "cathedral", "furniture"]),
            ("gt_catacomb_skull_ossuary", "Arched Stone Skull Ossuary Alcove", 2.2, True, False, ["ossuary", "skulls", "bones", "crypt", "catacomb"]),
            ("gt_wrought_iron_crypt_gate", "Ornate Wrought-Iron Cemetery Gate", 2.6, True, True, ["gate", "fence", "iron", "cemetery", "castle"]),
            ("gt_mossy_celtic_gravestones", "Mossy Cemetery Gravestones & Cross", 2.0, True, False, ["grave", "tombstone", "cemetery", "cross", "undead"]),
            ("gt_wooden_torture_rack", "Timber & Rope Dungeon Torture Rack", 2.2, True, True, ["torture", "rack", "dungeon", "prison", "wood"]),
            ("gt_royal_crimson_banquet_table", "Crimson & Gold Royal Banquet Table", 2.6, True, False, ["table", "banquet", "dining", "noble", "furniture"]),
            ("gt_cracked_heraldic_floor_slab", "Cracked Stone Heraldic Tomb Slab", 2.0, False, False, ["tomb", "slab", "shield", "crypt", "stone"]),
            ("gt_cracked_gilded_mirror", "Cracked Gilded Gothic Wall Mirror", 1.8, True, False, ["mirror", "gold", "haunted", "noble", "furniture"]),
            ("gt_carved_oak_confessional", "Carved Oak Cathedral Confessional", 2.2, True, False, ["confessional", "church", "cathedral", "wood", "furniture"]),
            ("gt_gargoyle_blood_font_basin", "Octagonal Gargoyle Blood Font Basin", 2.2, True, False, ["font", "blood", "vampire", "fountain", "altar"]),
        ],
    ),
]


GLOW_HALO_SLUGS = {
    "ud_fungal_lantern_shrine",
    "ud_subterranean_skiff_boat",
    "sw_wisp_jar_lantern_post",
}


def strip_pastel_outer_glow(crop: Image.Image, sprite: Image.Image) -> Image.Image:
    """Removes faint pale cyan/green outer aura around glowing lamps drawn on #FFFFFF."""
    import numpy as np
    import collections

    arr = np.asarray(sprite.convert("RGBA"), dtype=np.uint8).copy()
    h, w, _ = arr.shape
    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    a = arr[:, :, 3]
    lum = (r * 299 + g * 587 + b * 114) // 1000
    # Outer faint white-pastel glow has high luminance (>=198) and is reachable from transparent edge!
    # Solid inked objects have dark outlines (#1E1816, lum < 90) blocking flood-fill from entering inside!
    glow_cand = (a == 0) | (lum >= 196)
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
    # Soft 1-pixel defringe on newly exposed dark ink edge
    out_im = Image.fromarray(arr, "RGBA")
    bbox = out_im.split()[3].point(lambda v: 255 if v > 20 else 0).getbbox()
    if bbox:
        out_im = out_im.crop((max(0, bbox[0] - 4), max(0, bbox[1] - 4), min(w, bbox[2] + 4), min(h, bbox[3] + 4)))
    return out_im


def main() -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    new_entries: list[dict[str, Any]] = []
    all_qa: list[tuple[str, Image.Image]] = []

    for filename, subfolder, pack_tags, specs in PLATES:
        src = ARTIFACTS_DIR / filename
        if not src.exists():
            raise FileNotFoundError(f"Missing Battlemap source plate: {src}")
        sheet = Image.open(src).convert("RGB")
        sw, sh = sheet.size
        cell_w = sw / 4.0
        cell_h = sh / 4.0

        out_dir = MODULAR_DIR / "props" / subfolder
        out_dir.mkdir(parents=True, exist_ok=True)

        assert len(specs) == 16, f"Expected 16 specs for {filename}, got {len(specs)}"

        for idx, (slug, display_name, target_cells, casts_shadow, cut_holes, extra_tags) in enumerate(specs):
            r_i, c_i = divmod(idx, 4)
            # Slight 4px inset from nominal cell edge avoids any stray pixel from neighboring cells
            # while pad_white=True guarantees clean flood-fill around the entire perimeter.
            x0 = max(0, int(round(c_i * cell_w)) + 2)
            y0 = max(0, int(round(r_i * cell_h)) + 2)
            x1 = min(sw, int(round((c_i + 1) * cell_w)) - 2)
            y1 = min(sh, int(round((r_i + 1) * cell_h)) - 2)
            crop = sheet.crop((x0, y0, x1, y1))

            max_dim = 448 if target_cells >= 2.8 else (384 if target_cells >= 2.0 else 320)
            sprite = extract_clean_transparent(
                crop,
                max_dim=max_dim,
                cut_interior_white=cut_holes,
                min_hole_px=28,
                pad_white=True,
            )
            if slug in GLOW_HALO_SLUGS:
                sprite = strip_pastel_outer_glow(crop, sprite)

            rel_path = f"props/{subfolder}/{slug}.png"
            sprite.save(MODULAR_DIR / rel_path, "PNG", optimize=True)

            # Calibrate defaultPpi so the prop stamps at its natural tabletop cell scale
            natural_ppi = int(round(max(sprite.width, sprite.height) / max(0.8, target_cells)))
            default_ppi = max(96, min(256, natural_ppi))

            tags = list(dict.fromkeys(["prop", "object", "hand_inked", "ttrpg_500", "cc0"] + pack_tags + extra_tags))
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

    # Emit 6 dark-checkerboard QA contact sheets (32 items each: 8x4)
    for page in range(6):
        chunk = all_qa[page * 32 : (page + 1) * 32]
        save_qa_sheet(
            chunk,
            SCRATCH_DIR / f"qa_500_bm_props_{page + 1}.png",
            cols=8,
            cw=176,
            ch=176,
        )

    print(
        f"Processed {len(new_entries)} Battlemap props across 12 plates! "
        f"Modular Suite manifest total = {total_mod} assets."
    )


if __name__ == "__main__":
    main()
