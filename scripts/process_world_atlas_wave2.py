#!/usr/bin/env python3
"""
Wave 2 — Processes all 21 World Atlas vintage cartography plates (184 unique hand-inked icons)
into 552 World Atlas Vault entries (normal + _paintable sample_color + _ink tint)
for the Wave 2 500-Asset TTRPG Vault Expansion (Dice Chaos Compass).

Outputs:
  - public/assets/world-atlas-cc0/<worldGroup>/*.png (552 PNGs = 184 x 3 modes)
  - Upserts all 552 entries into public/assets/world-atlas-cc0/manifest.json
  - Emits 7 dark-checkerboard QA contact sheets in scratch/qa_w2_wa_1..7.png
"""

from __future__ import annotations

import json
import pathlib
from typing import Any

from PIL import Image

from harmony_art_engine import dominant_hex, save_qa_sheet
from process_world_atlas_gap_500 import (
    ARTIFACTS_DIR,
    MANIFEST_PATH,
    SCRATCH_DIR,
    WORLD_DIR,
    make_sample_color_variant,
    make_sepia_ink_engraving,
    strip_white_bg_perimeter,
)

# (artifact_file, cols, rows, qa_bucket, [(slug, title, worldGroup, tags, anchorYFrac, punchHoles), ...])
PLATES: list[tuple[str, int, int, str, list[tuple[str, str, str, list[str], float, bool]]]] = [
    # ══════════════════════════════════════════════════════════════════════════
    # W6: WORLD CULTURES — EASTERN, NORDIC, JUNGLE & DESERT (6 x 3x3 = 54)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_w2_wa_w6_cultures_a_1795929279163.jpg", 3, 3, "cultures_a",
        [
            ("ea_feudal_hilltop_castle", "Multi-Tiered Feudal Hilltop Castle", "settlements", ["set_eastern_realms", "eastern", "castle", "fort", "city", "pagoda"], 0.88, False),
            ("ea_five_story_pagoda", "Five-Story Vermilion & Jade Pagoda", "settlements", ["set_eastern_realms", "eastern", "pagoda", "temple", "spire"], 0.90, False),
            ("ea_cliffside_monastery", "Mountain Cliffside Wooden Monastery", "settlements", ["set_eastern_realms", "eastern", "monastery", "temple", "mountain"], 0.88, False),
            ("ea_torii_shrine_pathway", "Winding Vermilion Torii Shrine Path", "settlements", ["set_eastern_realms", "eastern", "torii", "shrine", "temple"], 0.88, False),
            ("ea_imperial_dragon_palace", "Imperial Dragon-Roof Courtyard Palace", "settlements", ["set_eastern_realms", "eastern", "palace", "capital", "city"], 0.88, False),
            ("ea_koi_garden_pavilion", "Vermilion Bridge & Koi Garden Pavilion", "settlements", ["set_eastern_realms", "eastern", "garden", "bridge", "pavilion"], 0.86, False),
            ("ea_samurai_castle_town", "Walled Samurai Castle-Town Quarter", "settlements", ["set_eastern_realms", "eastern", "town", "city", "walled"], 0.88, False),
            ("ea_coastal_sampan_village", "Coastal Thatched Fishing & Sampan Village", "settlements", ["set_eastern_realms", "eastern", "village", "coast", "harbor"], 0.86, False),
            ("ea_terraced_rice_paddies", "Terraced Emerald Rice-Paddy Farmsteads", "settlements", ["set_eastern_realms", "eastern", "farm", "village", "terrace"], 0.86, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w6_cultures_b_1795929278636.jpg", 3, 3, "cultures_a",
        [
            ("ea_bamboo_teahouse_village", "Bamboo-Grove Riverside Tea-House Village", "settlements", ["set_eastern_realms", "eastern", "bamboo", "village", "mill"], 0.86, False),
            ("ea_imperial_lacquer_gatehouse", "Red-Lacquer Imperial City Gatehouse", "settlements", ["set_eastern_realms", "eastern", "gate", "fort", "city"], 0.88, False),
            ("ea_sakura_mountain_shrine", "Cherry-Blossom Mountaintop Golden Shrine", "settlements", ["set_eastern_realms", "eastern", "sakura", "shrine", "temple"], 0.88, False),
            ("ea_floating_lake_pavilion", "Floating Lake Pavilion & Zigzag Bridge", "settlements", ["set_eastern_realms", "eastern", "lake", "bridge", "temple"], 0.86, False),
            ("ea_fortress_bell_monastery", "Terraced Mountain Bell-Tower Monastery", "settlements", ["set_eastern_realms", "eastern", "monastery", "fort", "mountain"], 0.88, False),
            ("ea_silk_market_courtyard", "Traditional Silk-Market Banner Town", "settlements", ["set_eastern_realms", "eastern", "market", "town", "trade"], 0.86, False),
            ("ea_cliff_meditative_colossus", "Seated Mountain-Carved Stone Colossus", "settlements", ["set_eastern_realms", "eastern", "statue", "colossus", "shrine"], 0.90, False),
            ("ea_coastal_samurai_harbor", "Coastal Samurai Harbor Castle & Beacon", "settlements", ["set_eastern_realms", "eastern", "harbor", "castle", "coast"], 0.88, False),
            ("ea_bamboo_dojo_compound", "Bamboo-Walled Martial-Arts Dojo Compound", "settlements", ["set_eastern_realms", "eastern", "dojo", "bamboo", "temple"], 0.88, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w6_cultures_c_1795929278359.jpg", 3, 3, "cultures_a",
        [
            ("nr_viking_dragon_longhall", "Dragon-Gabled Viking Chieftain Longhall", "settlements", ["set_nordic_realms", "nordic", "viking", "hall", "village"], 0.88, False),
            ("nr_carved_stave_church", "Carved Dark-Timber Nordic Stave Church", "settlements", ["set_nordic_realms", "nordic", "viking", "temple", "church"], 0.90, False),
            ("nr_fjord_longship_harbor", "Fortified Fjord Harbor & Longships", "settlements", ["set_nordic_realms", "nordic", "viking", "harbor", "port", "fjord"], 0.86, False),
            ("nr_glacier_crag_citadel", "Frost-Rimmed Glacier Crag Citadel", "settlements", ["set_nordic_realms", "nordic", "glacier", "castle", "snow", "fort"], 0.88, False),
            ("nr_snowy_palisade_hillfort", "Snowy Timber-Palisaded Viking Hill-Fort", "settlements", ["set_nordic_realms", "nordic", "viking", "fort", "snow"], 0.88, False),
            ("nr_snowy_runestone_circle", "Snow-Dusted Nordic Granite Runestones", "settlements", ["set_nordic_realms", "nordic", "rune", "stone", "snow", "shrine"], 0.86, False),
            ("nr_cliffside_whaling_stilts", "Cliffside Nordic Fishing Stilt Village", "settlements", ["set_nordic_realms", "nordic", "coast", "village", "fishing"], 0.86, False),
            ("nr_snowy_lumber_stockade", "Snowy Mountain Timber Camp & Watchtower", "settlements", ["set_nordic_realms", "nordic", "camp", "snow", "timber"], 0.88, False),
            ("nr_frost_giant_tusk_hall", "Ice-Carved Frost-Giant Mammoth-Tusk Hall", "settlements", ["set_nordic_realms", "nordic", "giant", "ice", "hall", "snow"], 0.88, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w6_cultures_d_1795929280818.jpg", 3, 3, "cultures_b",
        [
            ("nr_snowy_iron_mining_town", "Snowy Nordic Iron-Mining & Smelter Town", "settlements", ["set_nordic_realms", "nordic", "mine", "snow", "village"], 0.88, False),
            ("nr_frozen_headland_beacon", "Frozen Headland Lighthouse & Fire Beacon", "settlements", ["set_nordic_realms", "nordic", "lighthouse", "coast", "snow"], 0.90, False),
            ("nr_tundra_nomad_camp", "Tundra Fur-Tent Nomad Camp & Dog-Sleds", "settlements", ["set_nordic_realms", "nordic", "camp", "tundra", "snow"], 0.86, False),
            ("nr_arched_fjord_stone_bridge", "Arched Stone & Oak Fjord Crossing Bridge", "settlements", ["set_nordic_realms", "nordic", "bridge", "fjord", "snow"], 0.86, False),
            ("nr_jarl_winter_motte_keep", "Walled Jarl's Motte-and-Bailey Winter Keep", "settlements", ["set_nordic_realms", "nordic", "castle", "keep", "snow"], 0.88, False),
            ("nr_snowy_pass_coaching_inn", "Snowy Mountain-Pass Coaching Inn & Stables", "settlements", ["set_nordic_realms", "nordic", "inn", "snow", "road"], 0.86, False),
            ("nr_geothermal_snow_baths", "Steaming Hot-Spring Bathhouse Snow Village", "settlements", ["set_nordic_realms", "nordic", "village", "snow", "spring"], 0.86, False),
            ("nr_viking_ship_burial_barrow", "Frost-Covered Viking Ship-Burial Barrow", "settlements", ["set_nordic_realms", "nordic", "barrow", "tomb", "snow"], 0.86, False),
            ("nr_icy_longship_shipyard", "Icy Cove Timber Longship Shipyard", "settlements", ["set_nordic_realms", "nordic", "shipyard", "harbor", "snow"], 0.86, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w6_cultures_e_1795929284572.jpg", 3, 3, "cultures_b",
        [
            ("jg_mayan_stepped_pyramid_city", "Colossal Mayan Stepped Pyramid City", "settlements", ["set_jungle_realms", "jungle", "mayan", "pyramid", "city"], 0.88, False),
            ("jg_sacred_cenote_temple", "Sacred Turquoise Jungle Cenote Temple", "settlements", ["set_jungle_realms", "jungle", "cenote", "temple", "water"], 0.86, False),
            ("jg_canopy_treetop_village", "Rainforest Treetop Rope-Bridge Village", "settlements", ["set_jungle_realms", "jungle", "tree", "village", "canopy"], 0.90, False),
            ("jg_aztec_lake_chinampa_city", "Aztec Lake-Island Chinampa Causeway City", "settlements", ["set_jungle_realms", "jungle", "city", "island", "lake"], 0.86, False),
            ("jg_jaguar_waterfall_fortress", "Mossy Jaguar-Head Jungle Waterfall Fort", "settlements", ["set_jungle_realms", "jungle", "fort", "temple", "waterfall"], 0.88, False),
            ("jg_bamboo_river_stilt_town", "Riverfront Bamboo Stilt Trading Village", "settlements", ["set_jungle_realms", "jungle", "village", "river", "bamboo"], 0.86, False),
            ("jg_astronomical_jungle_dome", "Stepped Jungle Astronomical Observatory", "settlements", ["set_jungle_realms", "jungle", "temple", "observatory", "ruin"], 0.88, False),
            ("jg_bamboo_frontier_palisade", "Jungle Frontier Bamboo Palisade Outpost", "settlements", ["set_jungle_realms", "jungle", "fort", "outpost", "bamboo"], 0.88, False),
            ("jg_ancient_serpent_ballcourt", "Overgrown Jungle Twin-Serpent Ball-Court", "settlements", ["set_jungle_realms", "jungle", "ruin", "plaza", "temple"], 0.86, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w6_cultures_f_1795929283439.jpg", 3, 3, "cultures_b",
        [
            ("ds_sultanate_turquoise_palace", "Grand Sultanate Turquoise-Dome Palace", "settlements", ["set_jungle_realms", "desert", "sultanate", "palace", "city"], 0.88, False),
            ("ds_walled_oasis_caravanserai", "Walled Desert Caravan Oasis Caravanserai", "settlements", ["set_jungle_realms", "desert", "caravanserai", "oasis", "fort"], 0.86, False),
            ("ds_red_canyon_cliff_city", "Red-Canyon Sandstone Cliff-Dwelling City", "settlements", ["set_jungle_realms", "desert", "cliff", "canyon", "city"], 0.88, False),
            ("ds_windcatcher_adobe_town", "Terraced Adobe Wind-Catcher Desert Town", "settlements", ["set_jungle_realms", "desert", "adobe", "town", "city"], 0.88, False),
            ("ds_golden_sphinx_pyramids", "Golden Desert Sphinx & Twin Pyramids", "settlements", ["set_jungle_realms", "desert", "sphinx", "pyramid", "monument"], 0.88, False),
            ("ds_mudbrick_kasbah_citadel", "Fortified Desert Trade-Road Kasbah", "settlements", ["set_jungle_realms", "desert", "kasbah", "fort", "castle"], 0.88, False),
            ("ds_date_palm_oasis_village", "Emerald Date-Palm Oasis Spring Village", "settlements", ["set_jungle_realms", "desert", "oasis", "village", "palm"], 0.86, False),
            ("ds_nomad_silk_bazaar_city", "Sprawling Nomad Striped-Silk Tent Bazaar", "settlements", ["set_jungle_realms", "desert", "bazaar", "camp", "tent"], 0.86, False),
            ("ds_coastal_spice_port_dhows", "Sandstone Coastal Spice-Port & Dhows", "settlements", ["set_jungle_realms", "desert", "harbor", "port", "coast"], 0.86, False),
        ],
    ),

    # ══════════════════════════════════════════════════════════════════════════
    # W7: OVERLAND MAP BEASTS, TITANS & MARITIME FLEETS (4 x 3x3 = 36)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_w2_wa_w7_beasts_a_1795929289375.jpg", 3, 3, "beasts",
        [
            ("bs_crimson_mountain_dragon", "Heraldic Crimson-Gold Mountain Dragon", "landmarks", ["set_beasts", "dragon", "beast", "monster", "mountain"], 0.88, True),
            ("bs_glacial_frost_wyrm", "Spiked Glacial Frost Wyrm Dragon", "landmarks", ["set_beasts", "dragon", "frost", "snow", "beast"], 0.88, False),
            ("bs_obsidian_shadow_drake", "Obsidian Shadow-Drake Over Ruined Spire", "landmarks", ["set_beasts", "dragon", "shadow", "dark", "beast"], 0.88, True),
            ("bs_giant_mountain_roc", "Colossal Golden Mountain Roc & Eyrie", "landmarks", ["set_beasts", "roc", "bird", "mountain", "beast"], 0.88, False),
            ("bs_rising_golden_phoenix", "Blazing Golden-Amber Rising Phoenix", "landmarks", ["set_beasts", "phoenix", "fire", "bird", "magic"], 0.80, False),
            ("bs_noble_cliff_griffon", "Noble Winged Cliff-Peak Griffon", "landmarks", ["set_beasts", "griffon", "beast", "mountain", "heraldry"], 0.88, True),
            ("bs_horned_crag_manticore", "Swooping Horned Crag Manticore", "landmarks", ["set_beasts", "manticore", "monster", "beast", "hazard"], 0.88, True),
            ("bs_feathered_jungle_serpent", "Emerald Feathered Winged Jungle Serpent", "landmarks", ["set_beasts", "serpent", "dragon", "jungle", "beast"], 0.88, True),
            ("bs_spectral_barrow_dracolich", "Skeletal Bone-Dragon Dracolich Barrow", "landmarks", ["set_beasts", "dragon", "undead", "skull", "dark"], 0.88, True),
        ],
    ),
    (
        "ttrpg_w2_wa_w7_beasts_b_1795929394086.jpg", 3, 3, "beasts",
        [
            ("bs_armored_tarrasque_titan", "Colossal Armored Tarrasque Behemoth", "landmarks", ["set_beasts", "tarrasque", "behemoth", "monster", "titan"], 0.88, False),
            ("bs_five_head_swamp_hydra", "Five-Headed Emerald Swamp Hydra", "landmarks", ["set_beasts", "hydra", "swamp", "monster", "beast"], 0.88, False),
            ("bs_desert_giant_sandworm", "Colossal Ringed Desert Dune Sandworm", "landmarks", ["set_beasts", "sandworm", "desert", "monster", "hazard"], 0.88, False),
            ("bs_radiant_white_stag", "Radiant Branching-Antler White Stag", "landmarks", ["set_beasts", "stag", "fey", "forest", "beast"], 0.88, True),
            ("bs_frost_giant_titan", "Towering Axe-Wielding Frost-Giant Titan", "landmarks", ["set_beasts", "giant", "titan", "snow", "nordic"], 0.90, True),
            ("bs_mossy_stone_colossus", "Walking Mossy Stone Golem Colossus", "landmarks", ["set_beasts", "golem", "colossus", "titan", "ruin"], 0.90, True),
            ("bs_awakened_oak_treant", "Ancient Awakened Oak Treant Elder", "landmarks", ["set_beasts", "treant", "tree", "forest", "fey"], 0.90, True),
            ("bs_mammoth_yeti_ridge", "Shaggy Horned Mammoth & Arctic Yeti", "landmarks", ["set_beasts", "mammoth", "yeti", "snow", "arctic"], 0.88, False),
            ("bs_obsidian_desert_scorpion", "Giant Armored Obsidian Desert Scorpion", "landmarks", ["set_beasts", "scorpion", "desert", "monster", "hazard"], 0.86, True),
        ],
    ),
    (
        "ttrpg_w2_wa_w7_beasts_c_1795929395481.jpg", 3, 3, "beasts",
        [
            ("ms_spectral_ghost_galleon", "Spectral Mist-Shrouded Ghost Galleon", "maritime", ["set_sea_hazards", "ship", "ghost", "undead", "ocean"], 0.84, False),
            ("ms_island_turtle_leviathan", "Colossal Island-Turtle Sea Leviathan", "maritime", ["set_sea_hazards", "turtle", "island", "leviathan", "ocean"], 0.82, False),
            ("ms_siren_harp_reef", "Rocky Siren Reef & Harp Mermaids", "maritime", ["set_sea_hazards", "siren", "mermaid", "reef", "hazard"], 0.86, False),
            ("ms_coiled_emerald_seadragon", "Horned Coiling Emerald Sea-Dragon", "maritime", ["set_sea_hazards", "dragon", "serpent", "ocean", "monster"], 0.84, False),
            ("ms_abyssal_giant_crab", "Crimson Abyssal Giant Ocean Crab", "maritime", ["set_sea_hazards", "crab", "monster", "ocean", "coast"], 0.84, False),
            ("ms_engraved_narwhal_orca", "Engraved Narwhal & Orca Ocean Pod", "maritime", ["set_sea_hazards", "whale", "narwhal", "ocean", "arctic"], 0.78, False),
            ("ms_abyssal_eel_hydra", "Tentacled Abyssal Ocean Eel-Hydra", "maritime", ["set_sea_hazards", "hydra", "kraken", "ocean", "monster"], 0.84, False),
            ("ms_giant_manta_skimmer", "Giant Winged Ocean Manta-Ray Skimmer", "maritime", ["set_sea_hazards", "manta", "ocean", "beast", "water"], 0.76, False),
            ("ms_sunken_sea_colossus_hand", "Sunken Stone Sea-Colossus Hand & Mast", "maritime", ["set_sea_hazards", "statue", "shipwreck", "ocean", "ruin"], 0.86, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w7_beasts_d_1795929428417.jpg", 3, 3, "beasts",
        [
            ("ms_black_pirate_corsair", "Black-Sailed Pirate Corsair Brigantine", "maritime", ["set_ships", "ship", "pirate", "corsair", "ocean"], 0.84, False),
            ("ms_eastern_dragon_junk", "Red & Gold Eastern Dragon Sailing Junk", "maritime", ["set_ships", "ship", "eastern", "junk", "ocean"], 0.84, False),
            ("ms_elven_swan_caravel", "White-Winged Elven Swan-Prow Caravel", "maritime", ["set_ships", "ship", "elven", "sail", "ocean"], 0.84, False),
            ("ms_dwarven_ironclad_dreadnought", "Dwarven Steam-Paddle Ironclad Dreadnought", "maritime", ["set_ships", "ship", "dwarven", "ironclad", "steampunk"], 0.84, False),
            ("ms_desert_lateen_spice_dhow", "Lateen-Rigged Desert Spice Dhow", "maritime", ["set_ships", "ship", "desert", "dhow", "trade"], 0.84, False),
            ("ms_bronze_ram_war_galley", "Classical Oared Bronze-Ram War-Galley", "maritime", ["set_ships", "ship", "galley", "war", "ocean"], 0.84, False),
            ("ms_merchant_carrack_armada", "Three-Ship Merchant Carrack Armada Fleet", "maritime", ["set_ships", "ship", "fleet", "armada", "ocean"], 0.82, False),
            ("ms_arctic_icebreaker_whaler", "Arctic Timber Icebreaker Whaling Ship", "maritime", ["set_ships", "ship", "arctic", "ice", "nordic"], 0.84, False),
            ("ms_gilded_royal_barge", "Gilded Crimson-Canopy Royal Barge", "maritime", ["set_ships", "ship", "royal", "barge", "river"], 0.84, False),
        ],
    ),

    # ══════════════════════════════════════════════════════════════════════════
    # W8: GRAND CARTOGRAPHY — COMPASSES, HERALDRY, BANNERS & BORDERS (4 x 3x3 = 36)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_w2_wa_w8_carto_a_1795929401178.jpg", 3, 3, "carto",
        [
            ("ct_32pt_nautical_compass", "Grand 32-Point Fleur-de-Lis Compass Rose", "cartography", ["set_compasses", "compass", "rose", "nautical", "ornament"], 0.50, True),
            ("ct_brass_armillary_astrolabe", "Gilded Brass Celestial Armillary Astrolabe", "cartography", ["set_compasses", "astrolabe", "compass", "celestial", "arcane"], 0.50, True),
            ("ct_lunar_phase_compass", "Lunar-Phase Starry Circle Compass Dial", "cartography", ["set_compasses", "moon", "compass", "celestial", "night"], 0.50, True),
            ("ct_slender_navigator_star", "Minimalist 8-Point Copperplate Navigator Star", "cartography", ["set_compasses", "compass", "star", "nautical", "engraved"], 0.50, True),
            ("ct_sunburst_serpent_compass", "Sunburst & Serpent Arcane Compass Rose", "cartography", ["set_compasses", "compass", "sun", "arcane", "ornament"], 0.50, True),
            ("ct_ships_wheel_rope_compass", "Ship's-Wheel & Hemp-Rope Compass Rose", "cartography", ["set_compasses", "compass", "nautical", "pirate", "wheel"], 0.50, True),
            ("ct_gothic_iron_compass", "Gothic Dark-Iron & Gold Compass Rose", "cartography", ["set_compasses", "compass", "gothic", "dark", "ornament"], 0.50, True),
            ("ct_dwarven_octagonal_compass", "Dwarven Angular Bronze Octagonal Compass", "cartography", ["set_compasses", "compass", "dwarven", "bronze", "geometric"], 0.50, False),
            ("ct_elven_botanical_compass", "Elven Silver Vine-and-Leaf Compass Rose", "cartography", ["set_compasses", "compass", "elven", "fey", "botanical"], 0.50, True),
        ],
    ),
    (
        "ttrpg_w2_wa_w8_carto_b_1795929397714.jpg", 3, 3, "carto",
        [
            ("ct_crest_golden_lion", "Crowned Crimson & Gold Lion Faction Crest", "cartography", ["set_heraldry", "crest", "shield", "lion", "royal"], 0.50, False),
            ("ct_crest_navy_griffin", "Royal Navy & Silver Winged Griffin Crest", "cartography", ["set_heraldry", "crest", "shield", "griffin", "royal"], 0.50, False),
            ("ct_crest_crimson_dragon", "Spiked Obsidian & Crimson Dragon Crest", "cartography", ["set_heraldry", "crest", "shield", "dragon", "dark"], 0.50, False),
            ("ct_crest_nordic_wolf", "Frost-Blue Nordic Axes & Howling Wolf Shield", "cartography", ["set_heraldry", "crest", "shield", "wolf", "nordic"], 0.50, False),
            ("ct_crest_elven_oak", "Emerald & Gold Elven Oak-Tree Leaf Crest", "cartography", ["set_heraldry", "crest", "shield", "elven", "tree"], 0.50, False),
            ("ct_crest_dwarven_hammers", "Granite & Bronze Dwarven Warhammers Crest", "cartography", ["set_heraldry", "crest", "shield", "dwarven", "anvil"], 0.50, False),
            ("ct_crest_nautical_anchor", "Teal & Gold Fouled-Anchor Trident Crest", "cartography", ["set_heraldry", "crest", "shield", "anchor", "maritime"], 0.50, False),
            ("ct_crest_arcane_eye", "Indigo & Gold Crescent-Eye Arcane Crest", "cartography", ["set_heraldry", "crest", "shield", "arcane", "magic"], 0.50, False),
            ("ct_crest_sun_phoenix", "Desert Sun-Crest Rising Phoenix Shield", "cartography", ["set_heraldry", "crest", "shield", "phoenix", "desert"], 0.50, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w8_carto_c_1795929403220.jpg", 3, 3, "carto",
        [
            ("ct_sweeping_title_ribbon", "Sweeping Forked Parchment Title Ribbon", "cartography", ["set_banners", "banner", "ribbon", "scroll", "title"], 0.50, False),
            ("ct_wax_sealed_scroll", "Horizontal Wax-Sealed Antique Parchment Scroll", "cartography", ["set_banners", "scroll", "wax", "banner", "title"], 0.50, False),
            ("ct_baroque_oval_cartouche", "Baroque Acanthus Stone & Gold Cartouche", "cartography", ["set_banners", "cartouche", "frame", "title", "ornament"], 0.50, False),
            ("ct_crowned_double_ribbon", "Crowned Double-Tiered Heraldic Banner", "cartography", ["set_banners", "banner", "crown", "ribbon", "royal"], 0.50, False),
            ("ct_riveted_legend_frame", "Weathered Timber & Brass Legend Frame", "cartography", ["set_banners", "frame", "legend", "cartouche", "title"], 0.50, False),
            ("ct_vertical_crimson_tapestry", "Vertical Crimson & Gold Tapestry Banner", "cartography", ["set_banners", "banner", "tapestry", "heraldry", "title"], 0.50, False),
            ("ct_nautical_rope_cartouche", "Nautical Rope & Shell Oval Sea Cartouche", "cartography", ["set_banners", "cartouche", "nautical", "maritime", "frame"], 0.50, False),
            ("ct_gothic_iron_plaque", "Gothic Pointed-Arch Wrought-Iron Plaque", "cartography", ["set_banners", "cartouche", "gothic", "frame", "title"], 0.50, False),
            ("ct_botanical_ivy_wreath", "Botanical Ivy & Oak-Leaf Title Cartouche", "cartography", ["set_banners", "cartouche", "fey", "elven", "frame"], 0.50, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w8_carto_d_1795929404614.jpg", 3, 3, "carto",
        [
            ("ct_acanthus_corner_flourish", "Gilded Acanthus & Star Corner Flourish", "cartography", ["set_banners", "corner", "border", "ornament", "frame"], 0.50, False),
            ("ct_nautical_rope_corner", "Nautical Rope & Brass Anchor Corner Frame", "cartography", ["set_banners", "corner", "border", "nautical", "maritime"], 0.50, True),
            ("ct_elven_vine_corner", "Elven Silver Vine & Leaf Corner Flourish", "cartography", ["set_banners", "corner", "border", "elven", "fey"], 0.50, False),
            ("ct_brass_filigree_divider", "Symmetrical Brass Filigree Title Divider", "cartography", ["set_banners", "divider", "border", "ornament", "brass"], 0.50, False),
            ("ct_halberd_laurel_divider", "Crossed-Halberd & Laurel Section Divider", "cartography", ["set_banners", "divider", "border", "war", "heraldry"], 0.50, True),
            ("ct_ruby_map_pushpins", "Engraved Ruby Pushpin & Wax-Seal Markers", "cartography", ["set_heraldry", "pin", "marker", "legend", "wax"], 0.50, False),
            ("ct_cartographer_lens_dividers", "Cartographer Magnifying Lens & Dividers", "cartography", ["set_compasses", "tools", "ornament", "brass", "cartography"], 0.50, False),
            ("ct_folded_chart_quill", "Folded Sea-Chart & Feather Quill Emblem", "cartography", ["set_banners", "scroll", "quill", "ornament", "cartography"], 0.50, False),
            ("ct_serpent_wave_border", "Engraved Sea-Serpent Wave Border Flourish", "cartography", ["set_banners", "border", "serpent", "nautical", "ornament"], 0.50, False),
        ],
    ),

    # ══════════════════════════════════════════════════════════════════════════
    # W9: NATURAL TERRAIN WONDERS — WATERFALLS, CANYONS, GEYSERS & GROVES (4 x 3x3 = 36)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_w2_wa_w9_wonders_a_1795929484864.jpg", 3, 3, "wonders",
        [
            ("nw_twin_highland_waterfalls", "Twin White-Foam Highland Cliff Waterfalls", "mountains", ["set_cliffs", "waterfall", "cliff", "river", "mountain"], 0.88, False),
            ("nw_red_mesa_slot_canyon", "Terracotta Red-Rock Mesa Slot Canyon", "mountains", ["set_cliffs", "canyon", "mesa", "desert", "cliff"], 0.86, False),
            ("nw_coastal_limestone_seaarch", "Coastal Limestone Natural Sea-Arch", "mountains", ["set_cliffs", "arch", "coast", "cliff", "maritime"], 0.86, True),
            ("nw_stepped_travertine_pools", "Stepped Emerald Travertine Thermal Pools", "mountains", ["set_cliffs", "pools", "waterfall", "spring", "terrace"], 0.86, False),
            ("nw_basalt_organ_sea_cliff", "Hexagonal Basalt Organ-Pipe Sea-Cliff", "mountains", ["set_cliffs", "basalt", "cliff", "coast", "maritime"], 0.88, False),
            ("nw_misty_emerald_gorge", "Misty Emerald Mountain River Gorge", "mountains", ["set_cliffs", "gorge", "river", "mountain", "valley"], 0.86, False),
            ("nw_natural_stone_skybridge", "Colossal Natural Stone Forest Sky-Bridge", "mountains", ["set_cliffs", "arch", "bridge", "cliff", "forest"], 0.86, True),
            ("nw_twin_granite_needles", "Twin Razor-Sharp Granite Needle Spires", "mountains", ["set_cliffs", "peak", "mountain", "crag", "spire"], 0.90, False),
            ("nw_sandstone_amphitheater", "Stepped Sandstone Canyon Amphitheater", "mountains", ["set_cliffs", "canyon", "desert", "cliff", "mesa"], 0.86, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w9_wonders_b_1795929487277.jpg", 3, 3, "wonders",
        [
            ("nw_geothermal_geyser_basin", "Steaming Turquoise Geothermal Geyser", "mountains", ["set_terrain_features", "geyser", "spring", "steam", "volcanic"], 0.88, False),
            ("nw_tropical_coral_atoll", "Ring-Shaped Tropical Turquoise Coral Atoll", "mountains", ["set_terrain_features", "atoll", "coral", "island", "tropical"], 0.82, False),
            ("nw_alpine_glacier_tongue", "Carved Pale-Blue Alpine Glacier Tongue", "mountains", ["set_terrain_features", "glacier", "ice", "snow", "alpine"], 0.86, False),
            ("nw_polar_packice_floes", "Drifting Polar Pack-Ice Floes & Icebergs", "mountains", ["set_terrain_features", "iceberg", "arctic", "ice", "ocean"], 0.82, False),
            ("nw_alpine_mountain_tarn", "Crystal Alpine Mountain Tarn Bowl Lake", "mountains", ["set_terrain_features", "lake", "alpine", "mountain", "water"], 0.84, False),
            ("nw_sulfur_fumarole_field", "Smoking Volcanic Sulfur Fumarole Craters", "mountains", ["set_terrain_features", "volcanic", "sulfur", "smoke", "hazard"], 0.86, False),
            ("nw_terraced_salt_pan_flats", "Terraced Pastel-Ochre Mineral Salt Pans", "mountains", ["set_terrain_features", "salt", "desert", "flats", "arid"], 0.84, False),
            ("nw_coastal_seastack_cluster", "Coastal Sea-Stack Pinnacle Archipelago", "mountains", ["set_terrain_features", "coast", "rock", "maritime", "island"], 0.86, False),
            ("nw_bubbling_tarpit_ribs", "Bubbling Tar-Pit Swamp & Fossil Ribs", "mountains", ["set_terrain_features", "swamp", "tar", "bones", "hazard"], 0.84, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w9_wonders_c_1795929503777.jpg", 3, 3, "wonders",
        [
            ("nw_petrified_stone_forest", "Ancient Petrified Fossilized Stone Forest", "trees", ["set_deadwood", "petrified", "forest", "stone", "ancient"], 0.88, False),
            ("nw_weeping_willow_riverbend", "Weeping-Willow Riverbend Woodland Grove", "trees", ["set_oak", "willow", "tree", "river", "forest"], 0.88, False),
            ("nw_cypress_bayou_hammock", "Spanish-Moss Cypress Bayou Swamp Hammock", "trees", ["set_deadwood", "cypress", "swamp", "bayou", "tree"], 0.88, False),
            ("nw_desert_datepalm_oasis", "Golden Desert Date-Palm Spring Oasis", "trees", ["set_desert_flora", "oasis", "palm", "desert", "water"], 0.88, False),
            ("nw_giant_kapok_rainforest", "Giant Rainforest Kapok Canopy & Lianas", "trees", ["set_tropical", "jungle", "tree", "rainforest", "tropical"], 0.88, False),
            ("nw_crimson_autumn_maple_ridge", "Crimson & Gold Autumn Maple Ridge Grove", "trees", ["set_autumn", "autumn", "maple", "tree", "forest"], 0.88, False),
            ("nw_windswept_coastal_cedars", "Windswept Coastal Cedar Cliffside Grove", "trees", ["set_pine", "cedar", "coast", "tree", "cliff"], 0.88, False),
            ("nw_frosted_winter_birches", "Frosted Silver Birch & Snow-Spruce Copse", "trees", ["set_snow_trees", "snow", "winter", "birch", "spruce"], 0.88, False),
            ("nw_savanna_baobab_cluster", "Giant Savanna Baobab Tree Cluster", "trees", ["set_desert_flora", "baobab", "savanna", "tree", "desert"], 0.88, True),
        ],
    ),
    (
        "ttrpg_w2_wa_w9_wonders_d_1795929494152.jpg", 3, 3, "wonders",
        [
            ("nw_jungle_oxbow_riverbend", "Winding Emerald Jungle Oxbow River-Bend", "mountains", ["set_terrain_features", "river", "jungle", "water", "tropical"], 0.84, False),
            ("nw_reed_marsh_boardwalk_fen", "Sunken Reed Marshland Fen & Boardwalks", "mountains", ["set_terrain_features", "swamp", "marsh", "fen", "water"], 0.84, False),
            ("nw_terraced_vineyard_hills", "Sunlit Terraced Vineyard Hills & Brook", "mountains", ["set_hills", "hills", "vineyard", "farm", "valley"], 0.86, False),
            ("nw_badlands_hoodoo_spires", "Windswept Desert Badlands Hoodoo Spires", "mountains", ["set_desert_dunes", "hoodoo", "desert", "canyon", "rock"], 0.88, False),
            ("nw_crater_lake_pine_islet", "Circular Meteor Crater Lake & Pine Islet", "mountains", ["set_terrain_features", "lake", "crater", "island", "water"], 0.84, False),
            ("nw_chalk_white_sea_cliffs", "Chalk-White Coastal Headland Sea Cliffs", "mountains", ["set_cliffs", "cliff", "coast", "white", "maritime"], 0.88, False),
            ("nw_snowy_hotspring_waterfall", "Snowy Geothermal Hot-Spring Waterfall", "mountains", ["set_terrain_features", "spring", "waterfall", "snow", "arctic"], 0.88, False),
            ("nw_tidal_sandspit_delta", "Golden Coastal Sand-Spit & Tidal Delta", "mountains", ["set_terrain_features", "delta", "coast", "sand", "river"], 0.84, False),
            ("nw_twin_crag_mountain_pass", "Dark Slate Twin-Crag Mountain Pass Road", "mountains", ["set_rocky_peaks", "pass", "mountain", "road", "crag"], 0.88, False),
        ],
    ),

    # ══════════════════════════════════════════════════════════════════════════
    # W10: SKY-REALMS, AIRSHIPS & 2x2 HERO WORLD WONDERS (2x3x3 + 1x2x2 = 22)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_w2_wa_w10_sky_a_1795929494309.jpg", 3, 3, "sky_hero",
        [
            ("sk_floating_cloud_skyport", "Floating Cloud-Citadel Sky-Port & Falls", "settlements", ["set_sky_realms", "sky", "floating", "city", "airship", "port"], 0.78, False),
            ("sk_brass_airship_mooring_spire", "Brass & Stone Airship Mooring Spire", "settlements", ["set_sky_realms", "sky", "airship", "tower", "magipunk"], 0.90, False),
            ("sk_chained_crystal_skyisles", "Chained Floating Crystal Sky-Archipelago", "landmarks", ["set_sky_realms", "sky", "floating", "island", "crystal"], 0.65, True),
            ("sk_cumulus_cloud_observatory", "Gilded Cumulus Cloud-Palace Observatory", "settlements", ["set_sky_realms", "sky", "palace", "cloud", "arcane"], 0.80, False),
            ("sk_skypirate_floating_crag", "Floating Sky-Pirate Crag & Rope Ladders", "settlements", ["set_sky_realms", "sky", "pirate", "floating", "fort"], 0.78, False),
            ("sk_floating_arcane_lighthouse", "Levitating Brass Arcane Sky-Lighthouse", "landmarks", ["set_sky_realms", "sky", "lighthouse", "floating", "beacon"], 0.82, False),
            ("sk_levitating_sky_monastery", "Levitating Tree-Rooted Marble Monastery", "settlements", ["set_sky_realms", "sky", "floating", "temple", "monastery"], 0.80, False),
            ("sk_dwarven_floating_skyfoundry", "Dwarven Anchored Floating Sky-Foundry", "settlements", ["set_sky_realms", "sky", "dwarven", "floating", "forge"], 0.80, False),
            ("sk_botanical_sky_garden_isle", "Floating Ivory-Arched Botanical Sky-Isle", "landmarks", ["set_sky_realms", "sky", "floating", "garden", "elven"], 0.78, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w10_sky_b_1795929532277.jpg", 3, 3, "sky_hero",
        [
            ("sk_magipunk_zeppelin_dirigible", "Brass-Ribbed Magipunk Zeppelin Dirigible", "maritime", ["set_sky_realms", "airship", "skyship", "steampunk", "magipunk"], 0.55, False),
            ("sk_elven_crystal_skygalleon", "Elven White-Winged Crystal Sky-Galleon", "maritime", ["set_sky_realms", "airship", "skyship", "elven", "crystal"], 0.55, False),
            ("sk_dwarven_sky_dreadnought", "Dwarven Steam Ironclad Sky-Dreadnought", "maritime", ["set_sky_realms", "airship", "skyship", "dwarven", "ironclad"], 0.55, False),
            ("sk_spelljammer_nautilus_ship", "Golden Spelljammer Astral Nautilus Ship", "maritime", ["set_sky_realms", "airship", "spelljammer", "astral", "planar"], 0.55, False),
            ("sk_sky_corsair_windskiff", "Crimson-Sailed Sky-Corsair Wind-Skiff", "maritime", ["set_sky_realms", "airship", "pirate", "skyship", "corsair"], 0.55, True),
            ("sk_eastern_lantern_skyjunk", "Eastern Red-Silk Hot-Air Sky-Junk", "maritime", ["set_sky_realms", "airship", "eastern", "skyship", "lantern"], 0.55, False),
            ("sk_wizard_glass_skybarge", "Wizard's Glass-Domed Arcane Sky-Barge", "maritime", ["set_sky_realms", "airship", "wizard", "arcane", "skyship"], 0.55, True),
            ("sk_twin_balloon_explorer", "Twin-Balloon Brass Explorer Scout Airship", "maritime", ["set_sky_realms", "airship", "explorer", "steampunk", "skyship"], 0.55, True),
            ("sk_spelljammer_asteroid_port", "Spelljammer Asteroid Harbor & Docks", "landmarks", ["set_sky_realms", "spelljammer", "asteroid", "port", "astral"], 0.65, False),
        ],
    ),
    (
        "ttrpg_w2_wa_w10_hero_c_1795929512933.jpg", 2, 2, "sky_hero",
        [
            ("w2_hero_titan_sword_valley", "Colossal Titan's Great-Sword Valley", "landmarks", ["set_sky_realms", "hero", "titan", "sword", "monument", "mountain"], 0.90, False),
            ("w2_hero_rainbow_light_bridge", "World-Spanning Crystal Bridge of Light", "landmarks", ["set_sky_realms", "hero", "bridge", "crystal", "arcane", "wonder"], 0.86, True),
            ("w2_hero_leviathan_rib_island", "Sunken Leviathan Ribcage Pirate Island", "landmarks", ["set_sky_realms", "hero", "leviathan", "bones", "pirate", "island"], 0.86, False),
            ("w2_hero_celestial_observatory", "Celestial Mountain Grand Observatory", "landmarks", ["set_sky_realms", "hero", "observatory", "celestial", "mountain", "citadel"], 0.90, True),
        ],
    ),
]


def main() -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict[str, Any]] = manifest.get("assets", [])
    by_path: dict[str, int] = {a["path"]: i for i, a in enumerate(assets)}

    qa_buckets: dict[str, list[tuple[str, Image.Image]]] = {
        "cultures_a": [],
        "cultures_b": [],
        "beasts": [],
        "carto": [],
        "wonders": [],
        "sky_hero": [],
    }
    qa_styles: list[tuple[str, Image.Image]] = []
    style_sample_slugs = {
        "ea_feudal_hilltop_castle",
        "nr_viking_dragon_longhall",
        "jg_mayan_stepped_pyramid_city",
        "bs_crimson_mountain_dragon",
        "ct_32pt_nautical_compass",
        "nw_twin_highland_waterfalls",
        "sk_floating_cloud_skyport",
        "w2_hero_titan_sword_valley",
    }

    unique_count = 0
    total_entries = 0

    def upsert(
        rel_path: str,
        im: Image.Image,
        display_name: str,
        wgroup: str,
        draw_mode: str,
        tags: list[str],
        anchor_y_frac: float,
    ) -> None:
        nonlocal total_entries
        out_path = WORLD_DIR / rel_path
        out_path.parent.mkdir(parents=True, exist_ok=True)
        im.save(out_path, "PNG", optimize=True)
        w, h = im.size
        offset_y = int(round((0.5 - anchor_y_frac) * h))
        all_tags = list(dict.fromkeys(["world", "atlas", wgroup, "ttrpg_500_w2", "cc0"] + tags))
        entry = {
            "path": rel_path.replace("\\", "/"),
            "displayName": display_name,
            "category": "symbol",
            "worldGroup": wgroup,
            "widthPx": w,
            "heightPx": h,
            "defaultPpi": 128,
            "drawMode": draw_mode,
            "dominantHex": dominant_hex(im),
            "castsShadow": False,
            "anchorOffsetX": 0,
            "anchorOffsetY": offset_y,
            "tags": all_tags,
        }
        key = entry["path"]
        if key in by_path:
            assets[by_path[key]] = entry
        else:
            by_path[key] = len(assets)
            assets.append(entry)
        total_entries += 1

    for filename, cols, rows, bucket, items in PLATES:
        src = ARTIFACTS_DIR / filename
        if not src.exists():
            raise FileNotFoundError(f"Missing Wave 2 World Atlas source plate: {src}")
        plate = Image.open(src).convert("RGB")
        pw, ph = plate.size
        cw = pw / cols
        ch = ph / rows
        assert len(items) == cols * rows, f"Expected {cols*rows} items for {filename}, got {len(items)}"
        max_dim = 420 if cols == 2 else 320

        for idx, (slug, title, wgroup, tags, anc_y, punch) in enumerate(items):
            r_i, c_i = divmod(idx, cols)
            x0 = max(0, int(round(c_i * cw)) + 2)
            y0 = max(0, int(round(r_i * ch)) + 2)
            x1 = min(pw, int(round((c_i + 1) * cw)) - 2)
            y1 = min(ph, int(round((r_i + 1) * ch)) - 2)
            crop = plate.crop((x0, y0, x1, y1))

            strict_hole = slug in {
                "bs_radiant_white_stag",
                "w2_hero_celestial_observatory",
                "sk_wizard_glass_skybarge",
            }
            min_hole = 80 if slug in {"bs_radiant_white_stag", "sk_wizard_glass_skybarge"} else 0
            norm_im = strip_white_bg_perimeter(
                crop,
                punch_interior_holes=punch,
                hole_lum=250 if strict_hole else 243,
                hole_sat=6 if strict_hole else 12,
                min_hole_area=min_hole,
                max_dim=max_dim,
            )
            samp_im = make_sample_color_variant(norm_im)
            ink_im = make_sepia_ink_engraving(norm_im)

            upsert(f"{wgroup}/{slug}.png", norm_im, title, wgroup, "normal", tags, anc_y)
            upsert(
                f"{wgroup}/{slug}_paintable.png",
                samp_im,
                f"{title} (Paintable)",
                wgroup,
                "sample_color",
                tags + ["paintable", "sample_color"],
                anc_y,
            )
            upsert(
                f"{wgroup}/{slug}_ink.png",
                ink_im,
                f"{title} (Engraved Ink)",
                wgroup,
                "tint",
                tags + ["ink", "monochrome", "engraved", "tintable"],
                anc_y,
            )

            unique_count += 1
            qa_buckets[bucket].append((title[:22], norm_im))
            if slug in style_sample_slugs:
                qa_styles.append((f"[Col] {title[:16]}", norm_im))
                qa_styles.append((f"[Bmp] {title[:16]}", samp_im))
                qa_styles.append((f"[Ink] {title[:16]}", ink_im))

    manifest["assets"] = assets
    if "assetCount" in manifest:
        manifest["assetCount"] = len(assets)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    save_qa_sheet(qa_buckets["cultures_a"], SCRATCH_DIR / "qa_w2_wa_1_cultures_a.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["cultures_b"], SCRATCH_DIR / "qa_w2_wa_2_cultures_b.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["beasts"], SCRATCH_DIR / "qa_w2_wa_3_beasts.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["carto"], SCRATCH_DIR / "qa_w2_wa_4_carto.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["wonders"], SCRATCH_DIR / "qa_w2_wa_5_wonders.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["sky_hero"], SCRATCH_DIR / "qa_w2_wa_6_sky_hero.png", cols=6, cw=192, ch=192)
    save_qa_sheet(qa_styles, SCRATCH_DIR / "qa_w2_wa_7_styles.png", cols=6, cw=192, ch=192)

    print(
        f"Processed {unique_count} Wave-2 unique World Atlas icons -> {total_entries} Vault entries (3 styles)! "
        f"World Atlas manifest total = {len(assets)} assets."
    )


if __name__ == "__main__":
    main()
