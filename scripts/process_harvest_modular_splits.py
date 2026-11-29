"""
Extract all 52 separated modular assets (15 bare containers/bases + 37 standalone loose
sub-props) from sheets M1-M13 into crisp, zero-halo transparent RGBA PNGs, register them
in public/assets/modular-suite-cc0/manifest.json (with 'modular', 'modular_split_v3', and
'bare' tags so the Asset Vault's Modular Splits facet surfaces them automatically),
rebuild public/assets/DiceChaos_Modular_Suite_CC0.dcpack, and emit 3 dark-checkerboard QA
contact sheets for visual Art Director sign-off!
"""

from __future__ import annotations

import collections
import json
import pathlib
import zipfile
import numpy as np
from PIL import Image, ImageDraw

ARTIFACTS_DIR = pathlib.Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\0480803f-3e03-4bb2-804a-59d906e78757"
)
MODULAR_DIR = pathlib.Path("public/assets/modular-suite-cc0")
MANIFEST_PATH = MODULAR_DIR / "manifest.json"
DCPACK_PATH = pathlib.Path("public/assets/DiceChaos_Modular_Suite_CC0.dcpack")
SCRATCH_DIR = ARTIFACTS_DIR / "scratch"

M1 = "hn_mod_sheet_m1_1795672042441.jpg"
M2 = "hn_mod_sheet_m2_1795672004577.jpg"
M3 = "hn_mod_sheet_m3_1795672022871.jpg"
M4 = "hn_mod_sheet_m4_1795672005712.jpg"
M5 = "hn_mod_sheet_m5_1795672047728.jpg"
M6 = "hn_mod_sheet_m6_1795672030641.jpg"
M7 = "hn_mod_sheet_m7_1795672014270.jpg"
M8 = "hn_mod_sheet_m8_1795672052946.jpg"
M9 = "hn_mod_sheet_m9_1795672053751.jpg"
M10 = "hn_mod_sheet_m10_1795672147358.jpg"
M11 = "hn_mod_sheet_m11_1795672095147.jpg"
M12 = "hn_mod_sheet_m12_1795672058589.jpg"
M13 = "hn_mod_sheet_m13_1795672127577.jpg"


def base_tags(extra: list[str], *, bare: bool = False, kitchen: bool = False) -> list[str]:
    tags = list(extra)
    if bare and "bare" not in tags:
        tags.append("bare")
    if kitchen:
        for t in ("kitchen", "modular", "modular_split_v3", "cc0", "modular_cc0"):
            if t not in tags:
                tags.append(t)
    else:
        for t in ("harvest_nightmare", "thanksgiving", "modular", "modular_split_v3", "cc0", "modular_cc0"):
            if t not in tags:
                tags.append(t)
    return tags


# Batch A: M1-M4 (16 assets)
BATCH_A: list[dict] = [
    # --- M1: Gargoyle Plinth, Gargoyle, Crows ---
    {
        "sheet": M1,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_gothic_stone_plinth.png",
        "displayName": "Bare Gothic Carved Stone Plinth",
        "max_dim": 320,
        "target_cells_max": 1.35,
        "casts_shadow": True,
        "tags": base_tags(["plinth", "pedestal", "stone", "gothic", "roof", "statue_base", "nightmare"], bare=True),
    },
    {
        "sheet": M1,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_gothic_gargoyle_bare.png",
        "displayName": "Crouched Gothic Stone Gargoyle",
        "max_dim": 300,
        "target_cells_max": 1.15,
        "casts_shadow": True,
        "tags": base_tags(["gargoyle", "statue", "stone", "gothic", "roof", "halloween", "nightmare"]),
    },
    {
        "sheet": M1,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_black_crow_perched.png",
        "displayName": "Perched Black Crow",
        "max_dim": 180,
        "target_cells_max": 0.52,
        "casts_shadow": True,
        "tags": base_tags(["crow", "raven", "bird", "gothic", "halloween", "roof", "courtyard", "nightmare"]),
    },
    {
        "sheet": M1,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_black_crow_wings.png",
        "displayName": "Cawing Wing-Spread Black Crow",
        "max_dim": 220,
        "target_cells_max": 0.78,
        "casts_shadow": True,
        "tags": base_tags(["crow", "raven", "bird", "wings", "gothic", "halloween", "roof", "nightmare"]),
    },
    # --- M2: Wicker Basket + 3 Heirloom Gourds ---
    {
        "sheet": M2,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_wicker_harvest_basket.png",
        "displayName": "Bare Round Braided Wicker Basket",
        "max_dim": 300,
        "target_cells_max": 1.35,
        "casts_shadow": True,
        "tags": base_tags(["basket", "wicker", "container", "harvest", "autumn", "kitchen", "market"], bare=True),
    },
    {
        "sheet": M2,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_gourd_warty_green.png",
        "displayName": "Heirloom Warty Green Pumpkin",
        "max_dim": 180,
        "target_cells_max": 0.58,
        "casts_shadow": True,
        "tags": base_tags(["gourd", "pumpkin", "squash", "heirloom", "harvest", "autumn", "food"]),
    },
    {
        "sheet": M2,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_gourd_striped_round.png",
        "displayName": "Striped Carnival Squash",
        "max_dim": 180,
        "target_cells_max": 0.55,
        "casts_shadow": True,
        "tags": base_tags(["gourd", "squash", "pumpkin", "heirloom", "harvest", "autumn", "food"]),
    },
    {
        "sheet": M2,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_gourd_striped_cushaw.png",
        "displayName": "Curved Striped Cushaw Gourd",
        "max_dim": 200,
        "target_cells_max": 0.65,
        "casts_shadow": True,
        "tags": base_tags(["gourd", "squash", "cushaw", "heirloom", "harvest", "autumn", "food"]),
    },
    # --- M3: 3 More Gourds/Pumpkins + Bare Vine Bed ---
    {
        "sheet": M3,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_gourd_golden_pear.png",
        "displayName": "Golden Pear Autumn Gourd",
        "max_dim": 180,
        "target_cells_max": 0.55,
        "casts_shadow": True,
        "tags": base_tags(["gourd", "squash", "golden", "harvest", "autumn", "food"]),
    },
    {
        "sheet": M3,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_pumpkin_ghost_white.png",
        "displayName": "Heirloom Ghost-White Pumpkin",
        "max_dim": 190,
        "target_cells_max": 0.60,
        "cut_interior_white": False,
        "bg_lum_thresh": 244,
        "bg_sat_thresh": 10,
        "casts_shadow": True,
        "tags": base_tags(["pumpkin", "ghost", "white", "gourd", "heirloom", "halloween", "harvest", "autumn"]),
    },
    {
        "sheet": M3,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_pumpkin_mini_orange.png",
        "displayName": "Mini Ribbed Orange Pie Pumpkin",
        "max_dim": 170,
        "target_cells_max": 0.50,
        "casts_shadow": True,
        "tags": base_tags(["pumpkin", "mini", "orange", "gourd", "harvest", "autumn", "kitchen", "food"]),
    },
    {
        "sheet": M3,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_pumpkin_vine_patch.png",
        "displayName": "Bare Leafy Pumpkin Vine Bed",
        "max_dim": 400,
        "target_cells_max": 2.45,
        "cut_interior_white": True,
        "min_hole_px": 16,
        "casts_shadow": False,
        "tags": base_tags(["vine", "patch", "pumpkin", "garden", "leaves", "courtyard", "autumn", "decal"], bare=True),
    },
    # --- M4: Kitchen Chopping Board, Chef Knife, Butcher Cleaver + Bare Scarecrow ---
    # Sheet M4 has a thin 2px black dividing crosshair right at 50%/50% -> inset inner edges by 14px!
    {
        "sheet": M4,
        "quad": (0, 0),
        "inner_inset_px": 14,
        "subdir": "kitchen",
        "filename": "kit_bare_chopping_board.png",
        "displayName": "Bare Oak Handled Chopping Board",
        "max_dim": 240,
        "target_cells_max": 0.82,
        "cut_interior_white": True,
        "min_hole_px": 16,
        "casts_shadow": True,
        "tags": base_tags(["chopping_board", "cutting_board", "butcher", "wood", "cook", "tavern", "prop"], bare=True, kitchen=True),
    },
    {
        "sheet": M4,
        "quad": (1, 0),
        "inner_inset_px": 14,
        "subdir": "kitchen",
        "filename": "kit_part_chef_carving_knife.png",
        "displayName": "Steel Chef Carving Knife",
        "max_dim": 220,
        "target_cells_max": 0.68,
        "casts_shadow": False,
        "tags": base_tags(["knife", "carving", "blade", "chef", "cutlery", "butcher", "weapon", "feast"], kitchen=True),
    },
    {
        "sheet": M4,
        "quad": (0, 1),
        "inner_inset_px": 14,
        "subdir": "kitchen",
        "filename": "kit_part_butcher_cleaver.png",
        "displayName": "Heavy Iron Butcher Cleaver",
        "max_dim": 220,
        "target_cells_max": 0.65,
        "cut_interior_white": True,
        "min_hole_px": 10,
        "casts_shadow": False,
        "tags": base_tags(["cleaver", "butcher", "knife", "blade", "chop", "weapon", "tavern"], kitchen=True),
    },
    {
        "sheet": M4,
        "quad": (1, 1),
        "inner_inset_px": 14,
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_scarecrow_no_crows.png",
        "displayName": "Bare Crooked Pumpkin Scarecrow",
        "max_dim": 360,
        "target_cells_max": 1.85,
        "casts_shadow": True,
        "tags": base_tags(["scarecrow", "pumpkin", "halloween", "courtyard", "autumn", "nightmare"], bare=True),
    },
]

# Batch B: M5-M8 (16 assets)
BATCH_B: list[dict] = [
    # --- M5: Bare Harvest Cart + Cider Keg + Wheat Sheaf + Ruby Apples ---
    {
        "sheet": M5,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_timber_harvest_cart.png",
        "displayName": "Bare Empty Timber Harvest Cart",
        "max_dim": 420,
        "target_cells_max": 2.40,
        "cut_interior_white": True,
        "min_hole_px": 16,
        "casts_shadow": True,
        "tags": base_tags(["cart", "wagon", "handcart", "timber", "harvest", "market", "courtyard", "vehicle"], bare=True),
    },
    {
        "sheet": M5,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_cider_keg_small.png",
        "displayName": "Compact Spiced Cider Keg",
        "max_dim": 240,
        "target_cells_max": 0.92,
        "casts_shadow": True,
        "tags": base_tags(["keg", "barrel", "cider", "ale", "drink", "harvest", "tavern", "cellar"]),
    },
    {
        "sheet": M5,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_wheat_sheaf_tied.png",
        "displayName": "Tied Golden Wheat Sheaf",
        "max_dim": 260,
        "target_cells_max": 1.10,
        "casts_shadow": True,
        "tags": base_tags(["wheat", "sheaf", "grain", "hay", "farm", "harvest", "autumn"]),
    },
    {
        "sheet": M5,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_ruby_apples_pile.png",
        "displayName": "Glossy Ruby Harvest Apples Pile",
        "max_dim": 240,
        "target_cells_max": 0.90,
        "casts_shadow": True,
        "tags": base_tags(["apples", "fruit", "harvest", "autumn", "food", "market", "cider"]),
    },
    # --- M6: 3 Individual Carved Lit Jack-o'-Lanterns + Vine Curl ---
    {
        "sheet": M6,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_jackolantern_grin_a.png",
        "displayName": "Lit Carved Jack-o'-Lantern Grin A",
        "max_dim": 240,
        "target_cells_max": 0.85,
        "casts_shadow": True,
        "tags": base_tags(["jackolantern", "pumpkin", "halloween", "lit", "light", "nightmare", "autumn"]),
    },
    {
        "sheet": M6,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_jackolantern_smirk_b.png",
        "displayName": "Lit Carved Jack-o'-Lantern Smirk B",
        "max_dim": 240,
        "target_cells_max": 0.85,
        "casts_shadow": True,
        "tags": base_tags(["jackolantern", "pumpkin", "halloween", "lit", "light", "nightmare", "autumn"]),
    },
    {
        "sheet": M6,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_jackolantern_wide_c.png",
        "displayName": "Lit Carved Jack-o'-Lantern Wide-Eyed C",
        "max_dim": 240,
        "target_cells_max": 0.82,
        "casts_shadow": True,
        "tags": base_tags(["jackolantern", "pumpkin", "halloween", "lit", "light", "nightmare", "autumn"]),
    },
    {
        "sheet": M6,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_pumpkin_vine_curl.png",
        "displayName": "Curling Pumpkin Vine Tendril",
        "max_dim": 280,
        "target_cells_max": 1.25,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "casts_shadow": False,
        "tags": base_tags(["vine", "tendril", "pumpkin", "leaves", "autumn", "garden", "decal"]),
    },
    # --- M7: Bare Silver Platter, Plain Roast Turkey, Arcane Mist Ring, Pie Slice ---
    {
        "sheet": M7,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_silver_feast_platter.png",
        "displayName": "Bare Ornate Oval Silver Platter",
        "max_dim": 360,
        "target_cells_max": 1.85,
        "casts_shadow": True,
        "tags": base_tags(["platter", "tray", "silver", "feast", "banquet", "dining", "tableware"], bare=True),
    },
    {
        "sheet": M7,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_roast_turkey_plain.png",
        "displayName": "Golden Roast Thanksgiving Turkey",
        "max_dim": 320,
        "target_cells_max": 1.35,
        "casts_shadow": True,
        "tags": base_tags(["turkey", "roast", "feast", "banquet", "food", "tavern", "dining"]),
    },
    {
        "sheet": M7,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_arcane_mist_wisps.png",
        "displayName": "Arcane Emerald-Violet Mist Ring",
        "max_dim": 380,
        "target_cells_max": 2.15,
        "cut_interior_white": True,
        "keep_smoke": True,
        "pure_smoke_overlay": True,
        "casts_shadow": False,
        "tags": base_tags(["mist", "smoke", "arcane", "cursed", "emerald", "violet", "magic", "effect", "overlay", "nightmare"]),
    },
    {
        "sheet": M7,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_pumpkin_pie_slice.png",
        "displayName": "Cut Pumpkin Pie Slice & Brass Server",
        "max_dim": 200,
        "target_cells_max": 0.62,
        "casts_shadow": False,
        "tags": base_tags(["pie", "pumpkin", "slice", "dessert", "feast", "food", "bakery"]),
    },
    # --- M8: Bare Pie Cooling Rack + Berry Pie + Pecan Tart + Cinnamon Rolls ---
    {
        "sheet": M8,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_pie_cooling_rack.png",
        "displayName": "Bare Wire Baker's Cooling Rack",
        "max_dim": 360,
        "target_cells_max": 1.85,
        "cut_interior_white": True,
        "min_hole_px": 10,
        "casts_shadow": True,
        "tags": base_tags(["rack", "cooling_rack", "bakery", "kitchen", "wire", "shelf", "table"], bare=True),
    },
    {
        "sheet": M8,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_berry_lattice_pie.png",
        "displayName": "Blackberry Lattice Autumn Pie",
        "max_dim": 220,
        "target_cells_max": 0.78,
        "casts_shadow": True,
        "tags": base_tags(["pie", "berry", "lattice", "dessert", "bakery", "feast", "food"]),
    },
    {
        "sheet": M8,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_pecan_harvest_tart.png",
        "displayName": "Glazed Autumn Pecan Tart",
        "max_dim": 220,
        "target_cells_max": 0.76,
        "casts_shadow": True,
        "tags": base_tags(["tart", "pecan", "pie", "dessert", "bakery", "feast", "food"]),
    },
    {
        "sheet": M8,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_cinnamon_buns_square.png",
        "displayName": "Glazed Cinnamon Rolls on Parchment",
        "max_dim": 240,
        "target_cells_max": 0.82,
        "casts_shadow": True,
        "tags": base_tags(["cinnamon", "rolls", "buns", "pastry", "bakery", "dessert", "food"]),
    },
]

# Batch C: M9-M13 (20 assets)
BATCH_C: list[dict] = [
    # --- M9: Bare Victorian Trolley + Gravy Boat + Cranberry Bowl + Fork & Napkin ---
    {
        "sheet": M9,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_victorian_serving_trolley.png",
        "displayName": "Bare Victorian Brass Serving Trolley",
        "max_dim": 380,
        "target_cells_max": 1.95,
        "cut_interior_white": True,
        "min_hole_px": 28,
        "casts_shadow": True,
        "tags": base_tags(["trolley", "cart", "serving", "brass", "victorian", "banquet", "furniture"], bare=True),
    },
    {
        "sheet": M9,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_silver_gravy_boat.png",
        "displayName": "Ornate Silver Gravy Boat",
        "max_dim": 200,
        "target_cells_max": 0.68,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "casts_shadow": True,
        "tags": base_tags(["gravy", "sauce", "silver", "tableware", "feast", "banquet", "food"]),
    },
    {
        "sheet": M9,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_cranberry_sauce_bowl.png",
        "displayName": "Porcelain Cranberry Relish Bowl",
        "max_dim": 190,
        "target_cells_max": 0.62,
        "casts_shadow": True,
        "tags": base_tags(["cranberry", "bowl", "relish", "sauce", "feast", "banquet", "food"]),
    },
    {
        "sheet": M9,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_carving_fork_napkin.png",
        "displayName": "Carving Fork & Folded Napkin",
        "max_dim": 200,
        "target_cells_max": 0.66,
        "casts_shadow": False,
        "tags": base_tags(["fork", "napkin", "cutlery", "carving", "tableware", "feast", "banquet"]),
    },
    # --- M10: Bare Half-Moon Console + Triple Candelabra + Skull + Pilgrim Hat ---
    {
        "sheet": M10,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_halfmoon_console_table.png",
        "displayName": "Bare Half-Moon Walnut Console Table",
        "max_dim": 360,
        "target_cells_max": 1.85,
        "casts_shadow": True,
        "tags": base_tags(["console", "table", "halfmoon", "gothic", "manor", "furniture"], bare=True),
    },
    {
        "sheet": M10,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_iron_triple_candelabra.png",
        "displayName": "Twisted Iron Triple Candelabra",
        "max_dim": 240,
        "target_cells_max": 0.90,
        "casts_shadow": True,
        "tags": base_tags(["candelabra", "candles", "iron", "light", "gothic", "manor", "halloween"]),
    },
    {
        "sheet": M10,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_aged_human_skull.png",
        "displayName": "Aged Ivory Human Skull",
        "max_dim": 180,
        "target_cells_max": 0.52,
        "casts_shadow": True,
        "tags": base_tags(["skull", "bones", "gothic", "crypt", "halloween", "nightmare", "decor"]),
    },
    {
        "sheet": M10,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_pilgrim_buckled_hat.png",
        "displayName": "Charcoal Buckled Pilgrim Hat",
        "max_dim": 220,
        "target_cells_max": 0.74,
        "casts_shadow": True,
        "tags": base_tags(["hat", "pilgrim", "clothing", "foyer", "bedroom", "manor", "clue"]),
    },
    # --- M11: Cracked Plate + Spilled Goblet + Single Invitation + Inkwell & Quill ---
    {
        "sheet": M11,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_cracked_porcelain_plate.png",
        "displayName": "Shattered Gold-Rimmed Dinner Plate",
        "max_dim": 240,
        "target_cells_max": 0.82,
        "cut_interior_white": False,
        "casts_shadow": False,
        "tags": base_tags(["plate", "porcelain", "broken", "shattered", "banquet", "chaos", "clutter"]),
    },
    {
        "sheet": M11,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_spilled_goblet_cranberry.png",
        "displayName": "Toppled Goblet & Cranberry Spill",
        "max_dim": 240,
        "target_cells_max": 0.88,
        "casts_shadow": False,
        "tags": base_tags(["goblet", "wine", "cranberry", "spill", "banquet", "chaos", "clutter"]),
    },
    {
        "sheet": M11,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_wax_sealed_invitation_single.png",
        "displayName": "Wax-Sealed Feast Invitation Letter",
        "max_dim": 200,
        "target_cells_max": 0.60,
        "casts_shadow": False,
        "tags": base_tags(["letter", "invitation", "wax", "seal", "parchment", "clue", "desk"]),
    },
    {
        "sheet": M11,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_inkwell_crow_quill.png",
        "displayName": "Brass Inkwell & Crow-Feather Quill",
        "max_dim": 200,
        "target_cells_max": 0.60,
        "casts_shadow": True,
        "tags": base_tags(["inkwell", "quill", "feather", "writing", "desk", "clue", "study"]),
    },
    # --- M12: Bare Cauldron + Ladle + Bare Fountain + Bare Cornucopia ---
    {
        "sheet": M12,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_iron_cauldron_empty.png",
        "displayName": "Bare Empty Cast-Iron Cauldron",
        "max_dim": 360,
        "target_cells_max": 1.85,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "casts_shadow": True,
        "tags": base_tags(["cauldron", "iron", "kettle", "pot", "ritual", "crypt", "kitchen", "halloween"], bare=True),
    },
    {
        "sheet": M12,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_iron_cauldron_ladle.png",
        "displayName": "Wrought-Iron Cauldron Ladle",
        "max_dim": 240,
        "target_cells_max": 0.95,
        "casts_shadow": True,
        "tags": base_tags(["ladle", "spoon", "iron", "cauldron", "kitchen", "ritual", "utensil"]),
    },
    {
        "sheet": M12,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_octagonal_stone_fountain.png",
        "displayName": "Bare Mossy Octagonal Stone Fountain",
        "max_dim": 440,
        "target_cells_max": 2.75,
        "casts_shadow": True,
        "tags": base_tags(["fountain", "basin", "stone", "octagonal", "courtyard", "garden", "gothic"], bare=True),
    },
    {
        "sheet": M12,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_wicker_cornucopia_empty.png",
        "displayName": "Bare Empty Wicker Cornucopia Horn",
        "max_dim": 340,
        "target_cells_max": 1.65,
        "casts_shadow": True,
        "tags": base_tags(["cornucopia", "wicker", "basket", "horn", "harvest", "autumn", "feast"], bare=True),
    },
    # --- M13 (Bonus): Bare Rune Portal Ring + Single Turkey Feather + Maple Leaf Trio + Bare Coat Stand ---
    {
        "sheet": M13,
        "quad": (0, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_holiday_tree_stone_ring.png",
        "displayName": "Bare Rune Stone & Root Portal Ring",
        "max_dim": 440,
        "target_cells_max": 2.95,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "casts_shadow": True,
        "tags": base_tags(["portal", "rune", "stone", "ring", "roots", "crypt", "ritual", "nightmare"], bare=True),
    },
    {
        "sheet": M13,
        "quad": (1, 0),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_single_turkey_feather.png",
        "displayName": "Barred Iridescent Turkey Feather",
        "max_dim": 200,
        "target_cells_max": 0.62,
        "casts_shadow": False,
        "tags": base_tags(["feather", "turkey", "clue", "trail", "scatter", "autumn", "decal"]),
    },
    {
        "sheet": M13,
        "quad": (0, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_part_autumn_leaf_trio.png",
        "displayName": "Trio of Autumn Maple Leaves",
        "max_dim": 220,
        "target_cells_max": 0.78,
        "cut_interior_white": True,
        "min_hole_px": 10,
        "casts_shadow": False,
        "tags": base_tags(["leaves", "maple", "autumn", "scatter", "foliage", "decal"]),
    },
    {
        "sheet": M13,
        "quad": (1, 1),
        "subdir": "harvest_nightmare",
        "filename": "hn_bare_coat_stand_empty.png",
        "displayName": "Bare Victorian Brass Coat Stand",
        "max_dim": 300,
        "target_cells_max": 1.30,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "casts_shadow": True,
        "tags": base_tags(["coat_stand", "hat_rack", "brass", "mahogany", "foyer", "manor", "furniture"], bare=True),
    },
]


def extract_clean_transparent(
    crop_im: Image.Image,
    max_dim: int,
    *,
    cut_interior_white: bool = False,
    min_hole_px: int = 24,
    keep_smoke: bool = False,
    pure_smoke_overlay: bool = False,
    bg_lum_thresh: int | None = None,
    bg_sat_thresh: int | None = None,
) -> Image.Image:
    im = crop_im.convert("RGB")
    arr = np.asarray(im, dtype=np.uint8)
    h, w, _ = arr.shape

    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    sat = max_c - min_c
    lum = (r * 299 + g * 587 + b * 114) // 1000

    if pure_smoke_overlay:
        # Pure translucent smoke/mist ring on white background: un-premultiply white smoothly!
        dist_from_white = np.maximum(255.0 - min_c.astype(np.float32), sat.astype(np.float32) * 1.15)
        alpha_f = np.clip((dist_from_white - 10.0) / 115.0, 0.0, 1.0)
        # Boost visibility of deep vibrant wisps while keeping near-white completely transparent
        alpha_f = np.where(dist_from_white < 12.0, 0.0, np.power(alpha_f, 0.85))
        safe_a = np.maximum(alpha_f, 0.14)[:, :, None]
        rgb_out = np.clip(255.0 - (255.0 - arr.astype(np.float32)) / safe_a, 0.0, 255.0)
        rgba = np.dstack([rgb_out.astype(np.uint8), np.clip(alpha_f * 255.0, 0, 255).astype(np.uint8)])
        out_im = Image.fromarray(rgba, "RGBA")
    else:
        lum_th = bg_lum_thresh if bg_lum_thresh is not None else (244 if keep_smoke else 234)
        sat_th = bg_sat_thresh if bg_sat_thresh is not None else (10 if keep_smoke else 18)
        bg_cand = (lum >= lum_th) & (sat <= sat_th)

        visited = np.zeros((h, w), dtype=np.uint8)
        q = collections.deque()
        for x in range(w):
            if bg_cand[0, x]:
                visited[0, x] = 1
                q.append((0, x))
            if bg_cand[h - 1, x]:
                visited[h - 1, x] = 1
                q.append((h - 1, x))
        for y in range(h):
            if bg_cand[y, 0] and not visited[y, 0]:
                visited[y, 0] = 1
                q.append((y, 0))
            if bg_cand[y, w - 1] and not visited[y, w - 1]:
                visited[y, w - 1] = 1
                q.append((y, w - 1))

        while q:
            cy, cx = q.popleft()
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_cand[ny, nx]:
                    visited[ny, nx] = 1
                    q.append((ny, nx))

        if cut_interior_white:
            pure_white_hole = (lum >= 242) & (sat <= 12) & (visited == 0)
            hole_vis = np.zeros((h, w), dtype=np.uint8)
            ys, xs = np.nonzero(pure_white_hole)
            for sy, sx in zip(ys.tolist(), xs.tolist()):
                if hole_vis[sy, sx]:
                    continue
                comp = []
                hq = collections.deque([(sy, sx)])
                hole_vis[sy, sx] = 1
                while hq:
                    cy, cx = hq.popleft()
                    comp.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and not hole_vis[ny, nx] and pure_white_hole[ny, nx]:
                            hole_vis[ny, nx] = 1
                            hq.append((ny, nx))
                if len(comp) >= min_hole_px:
                    for cy, cx in comp:
                        visited[cy, cx] = 1

        alpha = np.where(visited == 1, 0, 255).astype(np.float32)

        bg = visited.astype(bool)
        bg1 = bg.copy()
        bg1[1:, :] |= bg[:-1, :]
        bg1[:-1, :] |= bg[1:, :]
        bg1[:, 1:] |= bg[:, :-1]
        bg1[:, :-1] |= bg[:, 1:]

        bg2 = bg1.copy()
        bg2[1:, :] |= bg1[:-1, :]
        bg2[:-1, :] |= bg1[1:, :]
        bg2[:, 1:] |= bg1[:, :-1]
        bg2[:, :-1] |= bg1[:, 1:]

        ring1 = bg1 & (~bg)
        ring2 = bg2 & (~bg1)

        rgb_out = arr.astype(np.float32)
        bright_ring1 = ring1 & (lum >= 205) & (sat <= 28)
        alpha[bright_ring1] = np.clip((240.0 - lum[bright_ring1]) / 35.0, 0.0, 1.0) * 255.0

        semi = (ring1 | ring2) & (alpha > 0) & (lum >= 175) & (sat <= 32)
        alpha[semi] = np.minimum(alpha[semi], np.clip((244.0 - lum[semi]) / 60.0, 0.12, 1.0) * 255.0)

        halo = ring1 & (alpha > 0) & (lum >= 155) & (sat <= 35)
        rgb_out[halo] = np.clip(rgb_out[halo] * 0.68, 0, 255)

        if keep_smoke:
            dist_from_white = np.maximum(255.0 - min_c.astype(np.float32), sat.astype(np.float32))
            pastel_wisp = (visited == 0) & (lum >= 205) & (dist_from_white < 95.0)
            wisp_alpha = np.clip((dist_from_white - 12.0) / 72.0, 0.0, 1.0)
            alpha[pastel_wisp] = np.minimum(alpha[pastel_wisp], wisp_alpha[pastel_wisp] * 255.0)
            safe_a = np.maximum(wisp_alpha[pastel_wisp], 0.18)[:, None]
            rgb_out[pastel_wisp] = np.clip(
                255.0 - (255.0 - rgb_out[pastel_wisp]) / safe_a,
                0.0,
                255.0,
            )

        rgba = np.dstack([rgb_out.astype(np.uint8), np.clip(alpha, 0, 255).astype(np.uint8)])
        out_im = Image.fromarray(rgba, "RGBA")

    bbox = out_im.split()[3].point(lambda a: 255 if a > 20 else 0).getbbox()
    if bbox:
        x0 = max(0, bbox[0] - 6)
        y0 = max(0, bbox[1] - 6)
        x1 = min(w, bbox[2] + 6)
        y1 = min(h, bbox[3] + 6)
        out_im = out_im.crop((x0, y0, x1, y1))

    cw, ch = out_im.size
    scale = min(1.0, max_dim / max(cw, ch))
    nw = max(32, int(round(cw * scale)))
    nh = max(32, int(round(ch * scale)))
    if (nw, nh) != (cw, ch):
        out_im = out_im.resize((nw, nh), Image.Resampling.LANCZOS)
    return out_im


def make_checker(w: int, h: int, sq: int = 16) -> Image.Image:
    y, x = np.indices((h, w))
    c = ((x // sq) + (y // sq)) % 2
    img = np.where(c[:, :, None] == 0, np.array([28, 32, 44], np.uint8), np.array([44, 50, 66], np.uint8))
    return Image.fromarray(img, "RGB")


def main() -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    sheet_cache: dict[str, Image.Image] = {}
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict] = manifest.get("assets", [])
    by_path = {a["path"]: i for i, a in enumerate(assets)}

    def run_batch(specs: list[dict], qa_path: pathlib.Path, cols: int, rows: int, batch_label: str) -> None:
        cell_w, cell_h = 260, 290
        qa = Image.new("RGB", (cols * cell_w, rows * cell_h), (18, 22, 30))
        draw = ImageDraw.Draw(qa)

        for idx, spec in enumerate(specs):
            sname = spec["sheet"]
            if sname not in sheet_cache:
                src = ARTIFACTS_DIR / sname
                if not src.exists():
                    raise FileNotFoundError(f"Missing generated sheet: {src}")
                sheet_cache[sname] = Image.open(src).convert("RGB")
            full = sheet_cache[sname]
            fw, fh = full.size
            qc, qr = spec["quad"]
            hw, hh = fw // 2, fh // 2
            inset = spec.get("inner_inset_px", 0)
            x0 = qc * hw + (inset if qc == 1 else 0)
            x1 = (qc + 1) * hw - (inset if qc == 0 else 0)
            y0 = qr * hh + (inset if qr == 1 else 0)
            y1 = (qr + 1) * hh - (inset if qr == 0 else 0)
            crop = full.crop((x0, y0, x1, y1))

            im = extract_clean_transparent(
                crop,
                spec["max_dim"],
                cut_interior_white=spec.get("cut_interior_white", False),
                min_hole_px=spec.get("min_hole_px", 24),
                keep_smoke=spec.get("keep_smoke", False),
                pure_smoke_overlay=spec.get("pure_smoke_overlay", False),
                bg_lum_thresh=spec.get("bg_lum_thresh"),
                bg_sat_thresh=spec.get("bg_sat_thresh"),
            )

            out_dir = MODULAR_DIR / "props" / spec["subdir"]
            out_dir.mkdir(parents=True, exist_ok=True)
            out_path = out_dir / spec["filename"]
            im.save(out_path, optimize=True)
            w, h = im.size
            default_ppi = max(96, int(round(max(w, h) / spec["target_cells_max"])))

            arr = np.asarray(im)
            opaque = arr[arr[:, :, 3] > 120][:, :3]
            if len(opaque) > 0:
                mr, mg, mb = opaque.mean(axis=0).astype(int)
                dom_hex = f"#{mr:02x}{mg:02x}{mb:02x}"
            else:
                dom_hex = "#8b5a2b"

            rel_path = f"props/{spec['subdir']}/{spec['filename']}"
            entry = {
                "path": rel_path,
                "displayName": spec["displayName"],
                "category": "object",
                "tags": spec["tags"],
                "drawMode": "normal",
                "defaultPpi": default_ppi,
                "castsShadow": spec.get("casts_shadow", True),
                "dominantHex": dom_hex,
                "widthPx": w,
                "heightPx": h,
            }
            if rel_path in by_path:
                assets[by_path[rel_path]] = entry
            else:
                by_path[rel_path] = len(assets)
                assets.append(entry)

            r_idx, c_idx = divmod(idx, cols)
            ox, oy = c_idx * cell_w + 10, r_idx * cell_h + 10
            chk = make_checker(240, 240)
            preview = im.copy()
            preview.thumbnail((232, 232), Image.Resampling.LANCZOS)
            px = (240 - preview.width) // 2
            py = (240 - preview.height) // 2
            chk.paste(preview, (px, py), preview)
            qa.paste(chk, (ox, oy))
            draw.text((ox, oy + 244), f"{batch_label}{idx + 1}. {spec['displayName'][:30]}", fill=(238, 242, 248))
            draw.text((ox, oy + 260), f"{w}x{h} (ppi {default_ppi}) | {spec['filename'][:26]}", fill=(148, 163, 184))
            print(f"Extracted {rel_path} ({w}x{h}, ppi={default_ppi}, hex={dom_hex})")

        qa.save(qa_path)
        print(f"Saved QA sheet: {qa_path}")

    run_batch(BATCH_A, SCRATCH_DIR / "modular_splits_qa_a.png", 4, 4, "A")
    run_batch(BATCH_B, SCRATCH_DIR / "modular_splits_qa_b.png", 4, 4, "B")
    run_batch(BATCH_C, SCRATCH_DIR / "modular_splits_qa_c.png", 4, 5, "C")

    manifest["assets"] = assets
    manifest["assetCount"] = len(assets)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {MANIFEST_PATH} -> {len(assets)} total assets (+52 modular splits)")

    with zipfile.ZipFile(DCPACK_PATH, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for f in sorted(MODULAR_DIR.rglob("*")):
            if f.is_file():
                zf.write(f, f.relative_to(MODULAR_DIR).as_posix())
    print(f"Rebuilt {DCPACK_PATH} ({DCPACK_PATH.stat().st_size / (1024 * 1024):.2f} MB)")


if __name__ == "__main__":
    main()
