"""
Process all 59 Heartwood Glade of the Elder Dryad Studio Harmony assets:
  - 52 AI-illustrated top-down props from sheets D1-D13
  - 1 AI-illustrated seamless emerald moss terrain (dryad_terrain_emerald_moss)
  - 4 2x-supersampled Harmony-Engine canopy props (Giant Fey-Owl Nest, Crystal Wind-Chimes,
    Branch Lookout Perch, Giant Leaf Dew-Catcher Basin)
  - 2 2x-supersampled seamless Harmony-Engine terrains (Bioluminescent Fey Forest Floor,
    Living Heartwood Bark Interior Floor)
Saves crisp transparent RGBA PNGs under public/assets/modular-suite-cc0/props/dryad_forest/
& terrain/, upserts manifest.json, and emits dark-checkerboard + terrain 2x2 QA sheets.
"""

from __future__ import annotations

import json
import math
import random
import numpy as np
from PIL import Image, ImageDraw
from harmony_sheet_utils import (
    MANIFEST_PATH,
    MODULAR_DIR,
    SCRATCH_DIR,
    compute_dominant_hex,
    make_checker,
    process_prop_batches,
    process_terrain_batch,
    save_manifest_and_rebuild_dcpack,
)
from harmony_art_engine import (
    INK,
    INK_MID,
    INK_WARM,
    add_glow,
    apply_painterly_finish,
    blend_rgb,
    draw_foliage_cluster,
    fbm_periodic,
    new_hi,
    vary_rgb,
)


def dryad_tags(extra: list[str], *, bare: bool = False, colorable: bool = False) -> list[str]:
    tags = list(extra)
    if bare and "bare" not in tags:
        tags.append("bare")
    if colorable:
        for t in ("colorable", "dd_red"):
            if t not in tags:
                tags.append(t)
    for t in ("dryad_forest", "dryad", "fey", "forest", "sylvan", "woodland", "cc0", "modular_cc0"):
        if t not in tags:
            tags.append(t)
    return tags


BATCH_A: list[dict] = [
    {"sheet_prefix": "dryad_sheet_d1", "quad": (0, 0), "filename": "df_heartwood_root_arch.png", "displayName": "Gnarled Heartwood Living-Root Arch", "max_dim": 360, "target_cells_max": 2.4, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 18, "tags": dryad_tags(["arch", "roots", "tree", "gate", "sanctuary"])},
    {"sheet_prefix": "dryad_sheet_d1", "quad": (1, 0), "filename": "df_hollow_mossy_trunk_pillar.png", "displayName": "Hollow Mossy Heartwood Pillar", "max_dim": 300, "target_cells_max": 1.65, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 24, "tags": dryad_tags(["pillar", "trunk", "tree", "heartwood", "column"])},
    {"sheet_prefix": "dryad_sheet_d1", "quad": (0, 1), "filename": "df_living_root_spiral_stair.png", "displayName": "Spiraling Living-Root Staircase", "max_dim": 360, "target_cells_max": 2.5, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 18, "tags": dryad_tags(["stairs", "spiral", "roots", "treehouse", "canopy"])},
    {"sheet_prefix": "dryad_sheet_d1", "quad": (1, 1), "filename": "df_glowing_heartsap_pool.png", "displayName": "Glowing Golden Heart-Sap Pool", "max_dim": 360, "target_cells_max": 2.6, "casts_shadow": False, "tags": dryad_tags(["pool", "fountain", "heartsap", "glow", "shrine", "sanctuary"])},

    {"sheet_prefix": "dryad_sheet_d2", "quad": (0, 0), "filename": "df_fey_emerald_oak_canopy.png", "displayName": "Ancient Luminous Emerald Fey Oak", "max_dim": 440, "target_cells_max": 4.4, "casts_shadow": True, "crop_inset": (6, 6, 8, 8), "tags": dryad_tags(["tree", "canopy", "oak", "emerald", "glow"])},
    {"sheet_prefix": "dryad_sheet_d2", "quad": (1, 0), "filename": "df_dryad_cherry_blossom_canopy.png", "displayName": "Flowering Dryad Cherry-Blossom Crown", "max_dim": 440, "target_cells_max": 4.2, "casts_shadow": True, "crop_inset": (8, 6, 6, 8), "tags": dryad_tags(["tree", "canopy", "blossom", "cherry", "pink"])},
    {"sheet_prefix": "dryad_sheet_d2", "quad": (0, 1), "filename": "df_whispering_silver_birch.png", "displayName": "Whispering Silver-Mint Birch Crown", "max_dim": 400, "target_cells_max": 3.6, "casts_shadow": True, "crop_inset": (6, 8, 8, 6), "tags": dryad_tags(["tree", "canopy", "birch", "silver"])},
    {"sheet_prefix": "dryad_sheet_d2", "quad": (1, 1), "filename": "df_weeping_fey_willow_canopy.png", "displayName": "Luminous Weeping Fey-Willow Crown", "max_dim": 440, "target_cells_max": 4.3, "casts_shadow": True, "crop_inset": (8, 8, 6, 6), "tags": dryad_tags(["tree", "canopy", "willow", "teal"])},

    {"sheet_prefix": "dryad_sheet_d3", "quad": (0, 0), "filename": "df_giant_cyan_toadstool.png", "displayName": "Giant Glowing Cyan Fey Toadstool", "max_dim": 330, "target_cells_max": 2.25, "casts_shadow": True, "tags": dryad_tags(["mushroom", "toadstool", "fungi", "glow", "cyan"])},
    {"sheet_prefix": "dryad_sheet_d3", "quad": (1, 0), "filename": "df_violet_biolum_mushrooms.png", "displayName": "Violet Bioluminescent Mushroom Cluster", "max_dim": 260, "target_cells_max": 1.35, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": dryad_tags(["mushroom", "fungi", "glow", "violet", "flora"])},
    {"sheet_prefix": "dryad_sheet_d3", "quad": (0, 1), "filename": "df_fairy_ring_red_toadstools.png", "displayName": "Red-Cap Fairy-Ring Toadstool Arc", "max_dim": 300, "target_cells_max": 1.85, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["mushroom", "fairy_ring", "toadstool", "circle", "decal"])},
    {"sheet_prefix": "dryad_sheet_d3", "quad": (1, 1), "filename": "df_mossy_bracket_fungi_steps.png", "displayName": "Stepped Mossy Shelf-Fungus Stairs", "max_dim": 270, "target_cells_max": 1.45, "casts_shadow": True, "tags": dryad_tags(["fungi", "stairs", "steps", "moss", "trunk"])},

    {"sheet_prefix": "dryad_sheet_d4", "quad": (0, 0), "filename": "df_rune_standing_menhir.png", "displayName": "Rune-Carved Mossy Standing Menhir", "max_dim": 280, "target_cells_max": 1.45, "casts_shadow": True, "tags": dryad_tags(["menhir", "standing_stone", "rune", "druid", "stone"])},
    {"sheet_prefix": "dryad_sheet_d4", "quad": (1, 0), "filename": "df_elven_mossy_altar_offerings.png", "displayName": "Mossy Elven Altar w/ Crystals & Chalice", "max_dim": 340, "target_cells_max": 2.15, "casts_shadow": True, "tags": dryad_tags(["altar", "shrine", "elven", "crystal", "chalice"])},
    {"sheet_prefix": "dryad_sheet_d4", "quad": (0, 1), "filename": "df_vine_wrapped_elven_column.png", "displayName": "Fallen Vine-Wrapped Elven Column", "max_dim": 310, "target_cells_max": 1.9, "casts_shadow": True, "tags": dryad_tags(["ruin", "column", "marble", "elven", "vines"])},
    {"sheet_prefix": "dryad_sheet_d4", "quad": (1, 1), "filename": "df_mossy_dryad_statue.png", "displayName": "Mossy Carved Dryad Guardian Statue", "max_dim": 290, "target_cells_max": 1.55, "casts_shadow": True, "tags": dryad_tags(["statue", "monument", "dryad", "moss", "shrine"])},
]

BATCH_B: list[dict] = [
    {"sheet_prefix": "dryad_sheet_d5", "quad": (0, 0), "filename": "df_woven_canopy_treehouse_deck.png", "displayName": "Woven Living-Branch Canopy Platform", "max_dim": 480, "target_cells_max": 5.4, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 16, "tags": dryad_tags(["platform", "deck", "treehouse", "canopy", "wood"])},
    {"sheet_prefix": "dryad_sheet_d5", "quad": (1, 0), "filename": "df_vine_canopy_rope_bridge.png", "displayName": "Swaying Vine & Plank Canopy Bridge", "max_dim": 420, "target_cells_max": 3.8, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": dryad_tags(["bridge", "rope_bridge", "canopy", "vine", "treehouse"])},
    {"sheet_prefix": "dryad_sheet_d5", "quad": (0, 1), "filename": "df_living_oak_bough_walkway.png", "displayName": "Curved Living-Oak Bough Walkway", "max_dim": 420, "target_cells_max": 3.8, "casts_shadow": True, "tags": dryad_tags(["branch", "bough", "walkway", "bridge", "canopy"])},
    {"sheet_prefix": "dryad_sheet_d5", "quad": (1, 1), "filename": "df_vine_treehouse_rope_hatch.png", "displayName": "Woven Treehouse Rope-Ladder Hatch", "max_dim": 270, "target_cells_max": 1.5, "casts_shadow": False, "tags": dryad_tags(["hatch", "ladder", "stairs", "canopy", "treehouse"])},

    {"sheet_prefix": "dryad_sheet_d6", "quad": (0, 0), "filename": "df_willow_petal_bed_col.png", "displayName": "Woven Willow Dryad Bed (Colorable)", "max_dim": 340, "target_cells_max": 2.15, "casts_shadow": True, "draw_mode": "dd_red", "tags": dryad_tags(["bed", "bower", "willow", "treehouse", "textile"], colorable=True)},
    {"sheet_prefix": "dryad_sheet_d6", "quad": (1, 0), "filename": "df_root_cushioned_chair_col.png", "displayName": "Twisted-Root Armchair (Colorable)", "max_dim": 230, "target_cells_max": 1.05, "casts_shadow": True, "draw_mode": "dd_red", "cut_interior_white": True, "min_hole_px": 14, "tags": dryad_tags(["chair", "armchair", "seating", "treehouse"], colorable=True)},
    {"sheet_prefix": "dryad_sheet_d6", "quad": (0, 1), "filename": "df_living_wood_herbalist_desk.png", "displayName": "Living-Wood Dryad Herbalist Desk", "max_dim": 330, "target_cells_max": 2.0, "casts_shadow": True, "tags": dryad_tags(["desk", "table", "herbalist", "alchemy", "treehouse"])},
    {"sheet_prefix": "dryad_sheet_d6", "quad": (1, 1), "filename": "df_woven_petal_rug_col.png", "displayName": "Woven Vine & Petal Floor Mat (Colorable)", "max_dim": 350, "target_cells_max": 2.55, "casts_shadow": False, "draw_mode": "dd_red", "tags": dryad_tags(["rug", "mat", "carpet", "floor", "textile"], colorable=True)},

    {"sheet_prefix": "dryad_sheet_d7", "quad": (0, 0), "filename": "df_firefly_glass_orb_lantern.png", "displayName": "Hanging Firefly Glass-Orb Lantern", "max_dim": 200, "target_cells_max": 0.72, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 10, "tags": dryad_tags(["lantern", "lamp", "firefly", "light", "glow"])},
    {"sheet_prefix": "dryad_sheet_d7", "quad": (1, 0), "filename": "df_floating_wisp_blossoms.png", "displayName": "Floating Fey Wisp Blossom Cluster", "max_dim": 240, "target_cells_max": 1.15, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 10, "tags": dryad_tags(["wisp", "blossom", "glow", "magic", "decal"])},
    {"sheet_prefix": "dryad_sheet_d7", "quad": (0, 1), "filename": "df_dewdrop_crystal_pedestal.png", "displayName": "Root Pedestal w/ Dewdrop Crystal", "max_dim": 250, "target_cells_max": 1.1, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["crystal", "pedestal", "shrine", "glow", "magic"])},
    {"sheet_prefix": "dryad_sheet_d7", "quad": (1, 1), "filename": "df_silver_moon_dial_mosaic.png", "displayName": "Silver-Stone Crescent Moon-Dial Mosaic", "max_dim": 380, "target_cells_max": 2.9, "casts_shadow": False, "tags": dryad_tags(["mosaic", "rune", "moon", "circle", "floor", "decal"])},

    {"sheet_prefix": "dryad_sheet_d8", "quad": (0, 0), "filename": "df_moonpool_silver_lotus_pads.png", "displayName": "Moonpool Giant Lily Pads & Silver Lotus", "max_dim": 280, "target_cells_max": 1.65, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["lily", "lotus", "water", "moonpool", "flora"])},
    {"sheet_prefix": "dryad_sheet_d8", "quad": (1, 0), "filename": "df_mossy_waterfall_ledge.png", "displayName": "Mossy Granite Waterfall Ledge", "max_dim": 380, "target_cells_max": 2.9, "casts_shadow": True, "tags": dryad_tags(["waterfall", "cliff", "rocks", "water", "moonpool"])},
    {"sheet_prefix": "dryad_sheet_d8", "quad": (0, 1), "filename": "df_glowberry_fern_bush.png", "displayName": "Emerald Fern & Fey Glow-Berry Bush", "max_dim": 270, "target_cells_max": 1.5, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["fern", "bush", "berries", "flora", "glow"])},
    {"sheet_prefix": "dryad_sheet_d8", "quad": (1, 1), "filename": "df_thorny_bramble_patch.png", "displayName": "Tangled Thorn-Bramble & Rose Barrier", "max_dim": 340, "target_cells_max": 2.35, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": dryad_tags(["bramble", "thorns", "hedge", "hazard", "flora"])},
]

BATCH_C: list[dict] = [
    {"sheet_prefix": "dryad_sheet_d9", "quad": (0, 0), "filename": "df_white_fey_forest_stag.png", "displayName": "Noble White Fey Forest Stag", "max_dim": 320, "target_cells_max": 1.85, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["stag", "deer", "creature", "spirit", "animal"])},
    {"sheet_prefix": "dryad_sheet_d9", "quad": (1, 0), "filename": "df_sylvan_horned_owl.png", "displayName": "Perched Sylvan Horned Owl", "max_dim": 230, "target_cells_max": 0.92, "casts_shadow": True, "tags": dryad_tags(["owl", "bird", "creature", "canopy", "animal"])},
    {"sheet_prefix": "dryad_sheet_d9", "quad": (0, 1), "filename": "df_sleeping_woodland_fox.png", "displayName": "Curled Sleeping Woodland Fox", "max_dim": 200, "target_cells_max": 0.8, "casts_shadow": False, "tags": dryad_tags(["fox", "creature", "animal", "forest"])},
    {"sheet_prefix": "dryad_sheet_d9", "quad": (1, 1), "filename": "df_luminous_fey_butterflies.png", "displayName": "Swirl of Luminous Fey Butterflies", "max_dim": 240, "target_cells_max": 1.25, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 8, "tags": dryad_tags(["butterflies", "insects", "glow", "decal", "magic"])},

    {"sheet_prefix": "dryad_sheet_d10", "quad": (0, 0), "filename": "df_stump_herbal_mortar_basin.png", "displayName": "Hollowed Stump Mortar & Pestle Basin", "max_dim": 260, "target_cells_max": 1.3, "casts_shadow": True, "tags": dryad_tags(["mortar", "stump", "herbalist", "alchemy", "druid"])},
    {"sheet_prefix": "dryad_sheet_d10", "quad": (1, 0), "filename": "df_dried_fey_herb_rack.png", "displayName": "Dried Fey-Herb & Blossom Drying Frame", "max_dim": 280, "target_cells_max": 1.55, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["herbs", "rack", "blossoms", "herbalist", "treehouse"])},
    {"sheet_prefix": "dryad_sheet_d10", "quad": (0, 1), "filename": "df_birch_scroll_seed_basket.png", "displayName": "Birch-Bark Scroll & Seed Pod Basket", "max_dim": 220, "target_cells_max": 0.92, "casts_shadow": True, "tags": dryad_tags(["basket", "scrolls", "seeds", "clutter", "druid"])},
    {"sheet_prefix": "dryad_sheet_d10", "quad": (1, 1), "filename": "df_antler_sylvan_harp_stool.png", "displayName": "Silver-Antler Sylvan Harp & Stool", "max_dim": 260, "target_cells_max": 1.35, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["harp", "music", "stool", "instrument", "fey"])},

    {"sheet_prefix": "dryad_sheet_d11", "quad": (0, 0), "filename": "df_fallen_mossy_log_bridge.png", "displayName": "Fallen Hollowed Mossy Log Bridge", "max_dim": 420, "target_cells_max": 3.6, "casts_shadow": True, "tags": dryad_tags(["log", "bridge", "moss", "crossing", "forest"])},
    {"sheet_prefix": "dryad_sheet_d11", "quad": (1, 0), "filename": "df_velvet_moss_forest_boulder.png", "displayName": "Velvet-Moss Giant Woodland Boulder", "max_dim": 310, "target_cells_max": 2.0, "casts_shadow": True, "tags": dryad_tags(["boulder", "rock", "moss", "cover", "forest"])},
    {"sheet_prefix": "dryad_sheet_d11", "quad": (0, 1), "filename": "df_fallen_cherry_petal_drift.png", "displayName": "Fallen Cherry Blossom Petal Drift", "max_dim": 280, "target_cells_max": 1.75, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 10, "tags": dryad_tags(["petals", "blossom", "leaves", "decal", "floor"])},
    {"sheet_prefix": "dryad_sheet_d11", "quad": (1, 1), "filename": "df_glowing_spore_magic_ring.png", "displayName": "Luminous Fairy-Spore Magic Ring", "max_dim": 420, "target_cells_max": 3.4, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 16, "tags": dryad_tags(["rune", "fairy_ring", "magic", "circle", "decal", "glow"])},

    {"sheet_prefix": "dryad_sheet_d12", "quad": (0, 0), "filename": "df_petal_pavilion_canopy_col.png", "displayName": "Woven Petal Dryad Pavilion (Colorable)", "max_dim": 420, "target_cells_max": 3.6, "casts_shadow": True, "draw_mode": "dd_red", "tags": dryad_tags(["pavilion", "canopy", "roof", "treehouse", "gazebo"], colorable=True)},
    {"sheet_prefix": "dryad_sheet_d12", "quad": (1, 0), "filename": "df_starlight_hammock_col.png", "displayName": "Sylvan Starlight Hammock (Colorable)", "max_dim": 300, "target_cells_max": 1.9, "casts_shadow": True, "draw_mode": "dd_red", "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["hammock", "bed", "seating", "treehouse", "canopy"], colorable=True)},
    {"sheet_prefix": "dryad_sheet_d12", "quad": (0, 1), "filename": "df_birch_tapestry_loom.png", "displayName": "Silver-Birch Sylvan Tapestry Loom", "max_dim": 290, "target_cells_max": 1.65, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 12, "tags": dryad_tags(["loom", "craft", "birch", "treehouse", "furniture"])},
    {"sheet_prefix": "dryad_sheet_d12", "quad": (1, 1), "filename": "df_jasmine_vine_gazebo_arch.png", "displayName": "Jasmine-Blossom Vine Gazebo Crown", "max_dim": 360, "target_cells_max": 2.6, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 18, "tags": dryad_tags(["gazebo", "arch", "vines", "blossom", "shrine"])},
]

BATCH_D_AI: list[dict] = [
    {"sheet_prefix": "dryad_sheet_d13", "quad": (0, 0), "filename": "df_thorn_briar_snare_ring.png", "displayName": "Coiled Thorn-Briar Snare Trap Ring", "max_dim": 300, "target_cells_max": 1.85, "casts_shadow": False, "crop_inset": (12, 12, 12, 12), "cut_interior_white": True, "min_hole_px": 16, "tags": dryad_tags(["trap", "bramble", "thorns", "hazard", "snare"])},
    {"sheet_prefix": "dryad_sheet_d13", "quad": (1, 0), "filename": "df_amber_resin_cocoon_pod.png", "displayName": "Glowing Amber Forest Resin Cocoon", "max_dim": 260, "target_cells_max": 1.35, "casts_shadow": True, "crop_inset": (12, 12, 12, 12), "tags": dryad_tags(["cocoon", "amber", "pod", "glow", "hazard"])},
    {"sheet_prefix": "dryad_sheet_d13", "quad": (0, 1), "filename": "df_gnarled_root_mist_cleft.png", "displayName": "Gnarled Root Cleft w/ Fey Mist", "max_dim": 330, "target_cells_max": 2.2, "casts_shadow": False, "crop_inset": (10, 10, 10, 10), "cut_interior_white": True, "min_hole_px": 16, "tags": dryad_tags(["cleft", "roots", "chasm", "mist", "secret"])},
    {"sheet_prefix": "dryad_sheet_d13", "quad": (1, 1), "filename": "df_strangler_vine_coils.png", "displayName": "Creeping Strangler-Vine Coils", "max_dim": 310, "target_cells_max": 2.0, "casts_shadow": False, "crop_inset": (12, 12, 12, 12), "cut_interior_white": True, "min_hole_px": 14, "tags": dryad_tags(["vines", "hazard", "roots", "flora", "decal"])},
]


# =============================================================================
# 4 NATIVE STUDIO HARMONY CANOPY PROPS (D14) + 2 SEAMLESS DRYAD TERRAINS
# =============================================================================
def paint_giant_fey_owl_nest() -> Image.Image:
    w, h = 320, 320
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(2141)
    cx, cy = w, h
    # Outer woven silver-oak twig ring
    d.ellipse([cx - 250, cy - 245, cx + 250, cy + 245], fill=(92, 72, 54, 255), outline=INK, width=7)
    for i in range(72):
        ang = rng.uniform(0, math.tau)
        r = rng.uniform(145, 240)
        x0 = cx + math.cos(ang) * r
        y0 = cy + math.sin(ang) * r
        tang = ang + math.pi * 0.5 + rng.uniform(-0.32, 0.32)
        ln = rng.uniform(45, 95)
        x1 = x0 + math.cos(tang) * ln
        y1 = y0 + math.sin(tang) * ln
        c = vary_rgb((132, 108, 86), rng, 20) if i % 3 else vary_rgb((164, 156, 146), rng, 14)
        d.line([(x0, y0), (x1, y1)], fill=INK, width=14)
        d.line([(x0, y0), (x1, y1)], fill=(*c, 255), width=8)
    # Velvet mossy interior bowl
    d.ellipse([cx - 150, cy - 146, cx + 150, cy + 146], fill=(56, 98, 58, 255), outline=INK, width=5)
    for _ in range(36):
        ang = rng.uniform(0, math.tau)
        rr = rng.uniform(20, 125)
        mx, my = cx + math.cos(ang) * rr, cy + math.sin(ang) * rr
        mr = rng.uniform(16, 36)
        mc = vary_rgb((74, 128, 72), rng, 16)
        d.ellipse([mx - mr, my - mr * 0.85, mx + mr, my + mr * 0.85], fill=(*mc, 255))
    # Two pearlescent speckled fey-owl eggs
    for ex, ey, erx, ery in [(cx - 42, cy - 10, 44, 56), (cx + 46, cy + 22, 42, 52)]:
        d.ellipse([ex - erx, ey - ery, ex + erx, ey + ery], fill=(224, 238, 232, 255), outline=INK, width=5)
        d.ellipse([ex - erx * 0.65, ey - ery * 0.65, ex + erx * 0.2, ey + ery * 0.15], fill=(246, 252, 250, 255))
        for _ in range(9):
            sx = ex + rng.uniform(-erx * 0.6, erx * 0.6)
            sy = ey + rng.uniform(-ery * 0.6, ery * 0.6)
            d.ellipse([sx - 4, sy - 4, sx + 4, sy + 4], fill=(112, 168, 174, 255))
    return apply_painterly_finish(im, w, h, seed=2141, grain=5.0)


def paint_crystal_windchimes() -> Image.Image:
    w, h = 220, 220
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 170, 170, (82, 232, 245), alpha=72, blur=26)
    # Woven bamboo hoop
    d.ellipse([cx - 140, cy - 140, cx + 140, cy + 140], outline=INK, width=26)
    d.ellipse([cx - 140, cy - 140, cx + 140, cy + 140], outline=(188, 152, 92, 255), width=16)
    d.ellipse([cx - 140, cy - 140, cx + 140, cy + 140], outline=(228, 198, 134, 255), width=5)
    # Crossed cords & 6 radiant turquoise crystal chimes
    for i in range(6):
        ang = (i / 6) * math.tau
        px = cx + math.cos(ang) * 140
        py = cy + math.sin(ang) * 140
        d.line([(cx, cy), (px, py)], fill=INK_WARM, width=4)
        cr = 26
        d.ellipse([px - cr, py - cr, px + cr, py + cr], fill=(56, 214, 232, 255), outline=INK, width=5)
        d.ellipse([px - 12, py - 12, px + 8, py + 8], fill=(212, 252, 255, 255))
    # Central glowing star-gem knot
    d.ellipse([cx - 34, cy - 34, cx + 34, cy + 34], fill=(142, 108, 66, 255), outline=INK, width=5)
    d.ellipse([cx - 18, cy - 18, cx + 18, cy + 18], fill=(116, 244, 255, 255), outline=INK, width=3)
    return apply_painterly_finish(im, w, h, seed=2142, grain=4.0)


def paint_branch_lookout_perch() -> Image.Image:
    w, h = 300, 260
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(2143)
    cx, cy = w, h
    # Curved crescent carved oak lookout deck
    pts = []
    for i in range(18):
        a = -math.pi * 0.85 + (i / 17) * math.pi * 1.7
        r = 215 + rng.uniform(-8, 8)
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r * 0.82))
    d.polygon(pts, fill=(138, 96, 58, 255), outline=INK, width=7)
    # Concentric deck plank arcs
    for r in (175, 130, 85):
        d.ellipse([cx - r, cy - r * 0.82, cx + r, cy + r * 0.82], outline=INK_MID, width=3)
    # Mossy vine rail along outer arc
    for i in range(len(pts) - 1):
        d.line([pts[i], pts[i + 1]], fill=INK, width=18)
        d.line([pts[i], pts[i + 1]], fill=(92, 136, 68, 255), width=10)
    draw_foliage_cluster(d, cx - 175, cy - 60, 48, 42, (62, 134, 72), rng, n_leaves=10, blossom_rgb=(244, 178, 206))
    draw_foliage_cluster(d, cx + 170, cy + 50, 46, 40, (62, 134, 72), rng, n_leaves=10, blossom_rgb=(244, 178, 206))
    # Tiny brass spyglass resting on rail
    d.line([(cx + 30, cy - 115), (cx + 125, cy - 145)], fill=INK, width=22)
    d.line([(cx + 30, cy - 115), (cx + 125, cy - 145)], fill=(214, 172, 82, 255), width=14)
    d.line([(cx + 34, cy - 118), (cx + 122, cy - 148)], fill=(248, 224, 146, 255), width=4)
    return apply_painterly_finish(im, w, h, seed=2143, grain=5.0)


def paint_leaf_dew_basin() -> Image.Image:
    w, h = 250, 250
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(2144)
    cx, cy = w, h
    # Giant scalloped cupped lotus leaf
    pts = []
    for i in range(48):
        a = (i / 48) * math.tau
        wob = 1.0 + 0.08 * math.sin(a * 8)
        pts.append((cx + math.cos(a) * 205 * wob, cy + math.sin(a) * 195 * wob))
    d.polygon(pts, fill=(52, 128, 72, 255), outline=INK, width=7)
    # Leaf veins
    for i in range(8):
        a = (i / 8) * math.tau
        d.line([(cx, cy), (cx + math.cos(a) * 195, cy + math.sin(a) * 185)], fill=(86, 168, 96, 255), width=5)
    # Sparkling blue-white dew pool in center
    d.ellipse([cx - 122, cy - 116, cx + 122, cy + 116], fill=(64, 178, 214, 255), outline=INK_MID, width=4)
    d.ellipse([cx - 95, cy - 90, cx + 88, cy + 84], fill=(122, 224, 248, 255))
    d.ellipse([cx - 56, cy - 58, cx + 18, cy + 8], fill=(212, 250, 255, 255))
    # Floating tiny pale-pink blossom
    for i in range(5):
        a = (i / 5) * math.tau
        px, py = cx + 38 + math.cos(a) * 18, cy + 28 + math.sin(a) * 18
        d.ellipse([px - 12, py - 12, px + 12, py + 12], fill=(248, 198, 218, 255), outline=INK_MID, width=2)
    d.ellipse([cx + 30, cy + 20, cx + 46, cy + 36], fill=(252, 224, 114, 255))
    return apply_painterly_finish(im, w, h, seed=2144, grain=4.2)


def paint_biolum_forest_terrain() -> Image.Image:
    sz = 512
    n1 = fbm_periodic(sz, sz, ((4, 4, 0.5), (10, 10, 0.3), (24, 24, 0.2)), seed=2201)
    n2 = fbm_periodic(sz, sz, ((6, 6, 0.55), (18, 18, 0.45)), seed=2202)
    r = np.clip(24 + n1 * 34 + n2 * 14, 0, 255)
    g = np.clip(48 + n1 * 56 + n2 * 22, 0, 255)
    b = np.clip(44 + n1 * 40 + n2 * 28, 0, 255)
    rgba = np.dstack([r, g, b, np.full((sz, sz), 255)]).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA")
    d = ImageDraw.Draw(im)
    rng = random.Random(2201)
    # Periodic twisting roots
    for _ in range(18):
        x0, y0 = rng.uniform(0, sz), rng.uniform(0, sz)
        ang = rng.uniform(0, math.tau)
        pts = [(x0, y0)]
        for _ in range(5):
            ang += rng.uniform(-0.45, 0.45)
            x0 += math.cos(ang) * rng.uniform(18, 34)
            y0 += math.sin(ang) * rng.uniform(18, 34)
            pts.append((x0, y0))
        col = vary_rgb((66, 54, 44), rng, 10)
        for ox in (-sz, 0, sz):
            for oy in (-sz, 0, sz):
                sp = [(p[0] + ox, p[1] + oy) for p in pts]
                d.line(sp, fill=INK, width=7)
                d.line(sp, fill=(*col, 255), width=4)
    # Scattered tiny glowing cyan & violet fey mushrooms + spore specks
    for _ in range(42):
        mx, my = rng.uniform(0, sz), rng.uniform(0, sz)
        mr = rng.uniform(3.5, 8.0)
        glow_col = rng.choice([(74, 232, 248), (184, 118, 252), (112, 248, 188)])
        for ox in (-sz, 0, sz):
            for oy in (-sz, 0, sz):
                if -20 <= mx + ox <= sz + 20 and -20 <= my + oy <= sz + 20:
                    d.ellipse([mx + ox - mr, my + oy - mr, mx + ox + mr, my + oy + mr], fill=(*glow_col, 255), outline=INK, width=1)
                    d.ellipse([mx + ox - mr * 0.45, my + oy - mr * 0.45, mx + ox + mr * 0.3, my + oy + mr * 0.3], fill=(236, 252, 255, 255))
    return im


def paint_heartwood_interior_terrain() -> Image.Image:
    sz = 512
    yy, xx = np.mgrid[0:sz, 0:sz].astype(np.float32) / sz
    n1 = fbm_periodic(sz, sz, ((3, 3, 0.55), (8, 8, 0.3), (18, 18, 0.15)), seed=2203)
    rings = np.sin((np.hypot((xx - 0.5) * 2, (yy - 0.5) * 2) * 8.0 + n1 * 3.8) * math.pi) * 0.5 + 0.5
    # Periodic smooth swirl grain blended cleanly across borders
    swirl = np.sin((xx * 4.0 + n1 * 2.2) * math.tau) * 0.5 + 0.5
    grain = rings * 0.35 + swirl * 0.65
    r = np.clip(118 + grain * 62 + (n1 - 0.5) * 26, 0, 255)
    g = np.clip(82 + grain * 44 + (n1 - 0.5) * 20, 0, 255)
    b = np.clip(48 + grain * 24 + (n1 - 0.5) * 14, 0, 255)
    # Soft emerald moss flecks tucked in grain crevices
    moss_mask = (n1 < 0.26) & (grain < 0.32)
    r = np.where(moss_mask, r * 0.52 + 32, r)
    g = np.where(moss_mask, g * 0.55 + 58, g)
    b = np.where(moss_mask, b * 0.52 + 26, b)
    rgba = np.dstack([r, g, b, np.full((sz, sz), 255)]).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def main() -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict] = manifest.get("assets", [])
    by_path = {a["path"]: i for i, a in enumerate(assets)}

    prop_count = process_prop_batches(
        "dryad_forest",
        [
            ("DA", BATCH_A, SCRATCH_DIR / "dryad_qa_a.png"),
            ("DB", BATCH_B, SCRATCH_DIR / "dryad_qa_b.png"),
            ("DC", BATCH_C, SCRATCH_DIR / "dryad_qa_c.png"),
            ("DD", BATCH_D_AI, SCRATCH_DIR / "dryad_qa_d_ai.png"),
        ],
        assets,
        by_path,
    )

    # Paint 4 native Studio Harmony canopy props (D14)
    native_specs = [
        ("df_giant_fey_owl_nest.png", "Giant Woven Fey-Owl Canopy Nest", paint_giant_fey_owl_nest, 2.05, True, dryad_tags(["nest", "owl", "canopy", "treehouse"])),
        ("df_crystal_bamboo_windchimes.png", "Crystal & Bamboo Fey Wind-Chimes", paint_crystal_windchimes, 0.9, False, dryad_tags(["windchimes", "crystal", "canopy", "clutter", "magic"])),
        ("df_tree_branch_lookout_perch.png", "Carved Branch Canopy Lookout Perch", paint_branch_lookout_perch, 1.85, True, dryad_tags(["perch", "lookout", "platform", "canopy", "treehouse"])),
        ("df_leaf_dew_rain_basin.png", "Giant Leaf Dew-Catcher Rain Basin", paint_leaf_dew_basin, 1.25, True, dryad_tags(["basin", "water", "leaf", "canopy", "shrine"])),
    ]
    out_dir = MODULAR_DIR / "props" / "dryad_forest"
    qa_native = Image.new("RGB", (4 * 260, 290), (18, 22, 30))
    draw_n = ImageDraw.Draw(qa_native)
    for idx, (fname, dname, fn, target_cells, shadow, tags) in enumerate(native_specs):
        im = fn()
        im.save(out_dir / fname, optimize=True)
        w, h = im.size
        default_ppi = max(96, int(round(max(w, h) / target_cells)))
        rel_path = f"props/dryad_forest/{fname}"
        entry = {
            "path": rel_path,
            "displayName": dname,
            "category": "object",
            "tags": tags,
            "drawMode": "normal",
            "defaultPpi": default_ppi,
            "castsShadow": shadow,
            "dominantHex": compute_dominant_hex(im),
            "widthPx": w,
            "heightPx": h,
        }
        if rel_path in by_path:
            assets[by_path[rel_path]] = entry
        else:
            by_path[rel_path] = len(assets)
            assets.append(entry)
        prop_count += 1
        ox = idx * 260 + 10
        chk = make_checker(240, 240)
        prev = im.copy()
        prev.thumbnail((232, 232), Image.Resampling.LANCZOS)
        chk.paste(prev, ((240 - prev.width) // 2, (240 - prev.height) // 2), prev)
        qa_native.paste(chk, (ox, 10))
        draw_n.text((ox, 254), f"DN{idx + 1}. {dname[:30]}", fill=(238, 242, 248))
    qa_native.save(SCRATCH_DIR / "dryad_qa_d_native.png")

    # Terrains: 1 AI emerald moss + 2 native Harmony seamless terrains
    ter_count = process_terrain_batch(
        [
            {
                "prefix": "dryad_terrain_emerald_moss",
                "filename": "fey_velvet_emerald_moss.png",
                "displayName": "Enchanted Velvet Emerald Forest Moss",
                "tags": ["dryad_forest", "fey", "moss", "forest", "emerald", "grass", "woodland", "outdoor", "terrain"],
            }
        ],
        SCRATCH_DIR / "dryad_terrain_moss_qa.png",
        assets,
        by_path,
    )
    ter_dir = MODULAR_DIR / "terrain"
    for fname, dname, fn, tags in [
        ("fey_bioluminescent_forest_floor.png", "Bioluminescent Fey Forest Floor", paint_biolum_forest_terrain, ["dryad_forest", "fey", "forest", "bioluminescent", "mushrooms", "glow", "moss", "outdoor", "terrain"]),
        ("fey_living_heartwood_bark_floor.png", "Polished Living Heartwood Timber Floor", paint_heartwood_interior_terrain, ["dryad_forest", "fey", "heartwood", "wood", "treehouse", "bark", "interior", "floor", "terrain"]),
    ]:
        tile = fn()
        tile.save(ter_dir / fname, optimize=True)
        rel_path = f"terrain/{fname}"
        entry = {
            "path": rel_path,
            "displayName": dname,
            "category": "terrain",
            "tags": tags,
            "drawMode": "normal",
            "defaultPpi": 256,
            "castsShadow": False,
            "dominantHex": compute_dominant_hex(tile),
            "widthPx": 512,
            "heightPx": 512,
        }
        if rel_path in by_path:
            assets[by_path[rel_path]] = entry
        else:
            by_path[rel_path] = len(assets)
            assets.append(entry)
        ter_count += 1

    save_manifest_and_rebuild_dcpack(manifest, assets, rebuild_zip=False)
    print(f"Processed Heartwood Dryad Forest: {prop_count} props + {ter_count} terrains = {prop_count + ter_count} assets")


if __name__ == "__main__":
    main()
