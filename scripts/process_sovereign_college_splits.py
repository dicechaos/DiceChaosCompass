"""
Extract all 64 Sovereign's Ley College Studio Harmony modular assets (bare architectural/
furniture bases + standalone loose detail sub-props + 3 dd_red House-colorable textiles)
from sheets C1-C16 into crisp, zero-halo transparent RGBA PNGs under
public/assets/modular-suite-cc0/props/sovereign_college/, register them in
public/assets/modular-suite-cc0/manifest.json, rebuild
public/assets/DiceChaos_Modular_Suite_CC0.dcpack, and emit 4 dark-checkerboard QA
contact sheets for visual Art Director sign-off.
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

C1 = "slc_sheet_c1_1795765320612.jpg"
C2 = "slc_sheet_c2_1795765422964.jpg"
C3 = "slc_sheet_c3_1795765326020.jpg"
C4 = "slc_sheet_c4_1795765346669.jpg"
C5 = "slc_sheet_c5_1795765314350.jpg"
C6 = "slc_sheet_c6_v2_1795765333646.jpg"
C7 = "slc_sheet_c7_1795765341399.jpg"
C8 = "slc_sheet_c8_1795765318222.jpg"
C9 = "slc_sheet_c9_1795765350660.jpg"
C10 = "slc_sheet_c10_1795765454894.jpg"
C11 = "slc_sheet_c11_1795765370558.jpg"
C12 = "slc_sheet_c12_1795765357273.jpg"
C13 = "slc_sheet_c13_1795765421714.jpg"
C14 = "slc_sheet_c14_final_1795765508284.jpg"
C15 = "slc_sheet_c15_final_1795765506440.jpg"
C16 = "slc_sheet_c16_1795765415578.jpg"


def slc_tags(extra: list[str], *, bare: bool = False, colorable: bool = False) -> list[str]:
    tags = list(extra)
    if bare and "bare" not in tags:
        tags.append("bare")
    if colorable:
        for t in ("colorable", "dd_red"):
            if t not in tags:
                tags.append(t)
    for t in ("sovereign_college", "college", "academy", "arcane", "modular", "modular_split_v4", "cc0", "modular_cc0"):
        if t not in tags:
            tags.append(t)
    return tags


# Batch A: C1-C4 (Courtyard & Ley Quad — 16 assets)
BATCH_A: list[dict] = [
    {"sheet": C1, "quad": (0, 0), "filename": "slc_bare_ley_obelisk_plinth.png", "displayName": "Bare Sovereign Ley-Obelisk Plinth", "max_dim": 360, "target_cells_max": 2.2, "casts_shadow": True, "tags": slc_tags(["plinth", "pedestal", "obelisk", "courtyard", "stone", "ley"], bare=True)},
    {"sheet": C1, "quad": (1, 0), "filename": "slc_ley_crystal_spire.png", "displayName": "Glowing Cyan Ley-Crystal Spire", "max_dim": 300, "target_cells_max": 1.45, "casts_shadow": True, "tags": slc_tags(["crystal", "obelisk", "spire", "ley", "courtyard", "glow"])},
    {"sheet": C1, "quad": (0, 1), "filename": "slc_ley_conduit_rune_ring.png", "displayName": "Ley-Conduit Brass Rune Floor Ring", "max_dim": 420, "target_cells_max": 3.2, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 24, "tags": slc_tags(["rune", "ring", "floor", "decal", "ley", "courtyard", "conduit"])},
    {"sheet": C1, "quad": (1, 1), "filename": "slc_ley_channel_strip.png", "displayName": "Ley-Energy Floor Channel Strip", "max_dim": 360, "target_cells_max": 2.4, "casts_shadow": False, "tags": slc_tags(["conduit", "channel", "floor", "decal", "ley", "courtyard"])},

    {"sheet": C2, "quad": (0, 0), "filename": "slc_bare_cloister_bench.png", "displayName": "Bare Limestone Cloister Bench", "max_dim": 320, "target_cells_max": 1.85, "casts_shadow": True, "tags": slc_tags(["bench", "stone", "courtyard", "seating", "cloister"], bare=True)},
    {"sheet": C2, "quad": (1, 0), "filename": "slc_bare_stone_planter.png", "displayName": "Bare Carved Stone Courtyard Planter", "max_dim": 300, "target_cells_max": 1.55, "casts_shadow": True, "tags": slc_tags(["planter", "stone", "courtyard", "garden"], bare=True)},
    {"sheet": C2, "quad": (0, 1), "filename": "slc_iron_ley_lamppost.png", "displayName": "Wrought-Iron Ley Lamppost", "max_dim": 240, "target_cells_max": 0.88, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": slc_tags(["lamp", "lamppost", "lantern", "iron", "courtyard", "light"])},
    {"sheet": C2, "quad": (1, 1), "filename": "slc_brass_sundial_pedestal.png", "displayName": "Brass Academy Sundial Pedestal", "max_dim": 280, "target_cells_max": 1.25, "casts_shadow": True, "tags": slc_tags(["sundial", "pedestal", "brass", "courtyard", "monument"])},

    {"sheet": C3, "quad": (0, 0), "filename": "slc_bare_noticeboard.png", "displayName": "Bare Campus Noticeboard Stand", "max_dim": 300, "target_cells_max": 1.65, "casts_shadow": True, "tags": slc_tags(["noticeboard", "board", "wood", "courtyard"], bare=True)},
    {"sheet": C3, "quad": (1, 0), "filename": "slc_pinned_arcane_flyers.png", "displayName": "Pinned Arcane Flyers & Notices", "max_dim": 200, "target_cells_max": 0.65, "casts_shadow": False, "tags": slc_tags(["paper", "letter", "scroll", "flyers", "clutter"])},
    {"sheet": C3, "quad": (0, 1), "filename": "slc_owl_topiary_statue.png", "displayName": "Boxwood Owl Topiary Statue", "max_dim": 280, "target_cells_max": 1.15, "casts_shadow": True, "tags": slc_tags(["statue", "topiary", "owl", "courtyard", "garden"])},
    {"sheet": C3, "quad": (1, 1), "filename": "slc_bare_fountain_basin.png", "displayName": "Bare Carved Limestone Fountain Basin", "max_dim": 380, "target_cells_max": 2.6, "casts_shadow": True, "tags": slc_tags(["fountain", "basin", "stone", "courtyard"], bare=True)},

    {"sheet": C4, "quad": (0, 0), "filename": "slc_fountain_water_jet.png", "displayName": "Luminous Arcane Fountain Water Pool", "max_dim": 320, "target_cells_max": 2.0, "casts_shadow": False, "tags": slc_tags(["fountain", "water", "pool", "ripple", "courtyard", "ley"])},
    {"sheet": C4, "quad": (1, 0), "filename": "slc_iron_gate_arch.png", "displayName": "Sovereign Iron Courtyard Gate Arch", "max_dim": 380, "target_cells_max": 2.6, "casts_shadow": True, "tags": slc_tags(["gate", "arch", "iron", "stone", "courtyard"])},
    {"sheet": C4, "quad": (0, 1), "filename": "slc_birch_leaf_scatter.png", "displayName": "Fallen Silver-Birch Leaf Cluster", "max_dim": 240, "target_cells_max": 1.35, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 10, "tags": slc_tags(["leaves", "floor", "decal", "autumn", "courtyard"])},
    {"sheet": C4, "quad": (1, 1), "filename": "slc_brass_courtyard_drain.png", "displayName": "Verdigris Brass Courtyard Drain Grate", "max_dim": 220, "target_cells_max": 0.85, "casts_shadow": False, "tags": slc_tags(["drain", "grate", "floor", "decal", "brass", "courtyard"])},
]

# Batch B: C5-C8 (Wizard Tower & Observatory — 16 assets)
BATCH_B: list[dict] = [
    {"sheet": C5, "quad": (0, 0), "filename": "slc_curved_arcane_bookcase.png", "displayName": "Bare Curved Wizard Tower Bookcase", "max_dim": 340, "target_cells_max": 2.15, "casts_shadow": True, "tags": slc_tags(["bookcase", "bookshelf", "curved", "tower", "library"], bare=True)},
    {"sheet": C5, "quad": (1, 0), "filename": "slc_glowing_grimoire_stack.png", "displayName": "Glowing Arcane Grimoire Stack", "max_dim": 200, "target_cells_max": 0.65, "casts_shadow": True, "tags": slc_tags(["book", "grimoire", "tome", "library", "clutter"])},
    {"sheet": C5, "quad": (0, 1), "filename": "slc_bare_enchanter_table.png", "displayName": "Bare Enchanter's Runic Workbench", "max_dim": 340, "target_cells_max": 2.1, "casts_shadow": True, "tags": slc_tags(["workbench", "desk", "table", "enchanter", "tower"], bare=True)},
    {"sheet": C5, "quad": (1, 1), "filename": "slc_floating_crystal_array.png", "displayName": "Brass Tripod Floating Ley-Crystal Array", "max_dim": 220, "target_cells_max": 0.72, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 10, "tags": slc_tags(["crystal", "ley", "array", "tower", "clutter"])},

    {"sheet": C6, "quad": (0, 0), "filename": "slc_brass_ley_telescope.png", "displayName": "Brass Astronomical Ley-Telescope", "max_dim": 300, "target_cells_max": 1.65, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 12, "tags": slc_tags(["telescope", "observatory", "brass", "tower", "astral"])},
    {"sheet": C6, "quad": (1, 0), "filename": "slc_star_chart_rack.png", "displayName": "Walnut Rolled Star-Chart Rack", "max_dim": 280, "target_cells_max": 1.35, "casts_shadow": True, "tags": slc_tags(["scroll", "rack", "chart", "observatory", "tower"])},
    {"sheet": C6, "quad": (0, 1), "filename": "slc_celestial_armillary_stand.png", "displayName": "Obsidian Celestial Armillary Stand", "max_dim": 260, "target_cells_max": 1.05, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 12, "tags": slc_tags(["globe", "armillary", "orrery", "observatory", "tower"])},
    {"sheet": C6, "quad": (1, 1), "filename": "slc_arcane_chalk_circle.png", "displayName": "Luminous Arcane Chalk Ritual Circle", "max_dim": 400, "target_cells_max": 2.8, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 18, "tags": slc_tags(["rune", "ritual", "circle", "floor", "decal", "tower"])},

    {"sheet": C7, "quad": (0, 0), "filename": "slc_bare_alchemy_fume_desk.png", "displayName": "Bare Slate Alchemical Fume Desk", "max_dim": 340, "target_cells_max": 2.05, "casts_shadow": True, "tags": slc_tags(["desk", "workbench", "alchemy", "tower"], bare=True)},
    {"sheet": C7, "quad": (1, 0), "filename": "slc_glass_distillation_coil.png", "displayName": "Copper & Glass Distillation Condenser", "max_dim": 220, "target_cells_max": 0.78, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 10, "tags": slc_tags(["alembic", "alchemy", "distillation", "tower", "clutter"])},
    {"sheet": C7, "quad": (0, 1), "filename": "slc_mana_flask_rack.png", "displayName": "Glowing Mana Potion Flask Rack", "max_dim": 200, "target_cells_max": 0.68, "casts_shadow": True, "tags": slc_tags(["potion", "flask", "vial", "alchemy", "clutter"])},
    {"sheet": C7, "quad": (1, 1), "filename": "slc_ley_tome_lectern.png", "displayName": "Carved Oak & Brass Ley-Tome Lectern", "max_dim": 240, "target_cells_max": 1.05, "casts_shadow": True, "tags": slc_tags(["lectern", "podium", "study", "tower"])},

    {"sheet": C8, "quad": (0, 0), "filename": "slc_archmage_velvet_chair.png", "displayName": "Archmage Ebony & Velvet Study Chair", "max_dim": 240, "target_cells_max": 1.05, "casts_shadow": True, "tags": slc_tags(["chair", "armchair", "throne", "study", "tower"])},
    {"sheet": C8, "quad": (1, 0), "filename": "slc_silver_floor_candelabra.png", "displayName": "Silver 5-Branch Arcane Candelabra", "max_dim": 220, "target_cells_max": 0.82, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 10, "tags": slc_tags(["candelabra", "lamp", "candle", "light", "tower"])},
    {"sheet": C8, "quad": (0, 1), "filename": "slc_levitating_scroll_halo.png", "displayName": "Levitating Arcane Scroll Halo", "max_dim": 220, "target_cells_max": 0.85, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 12, "tags": slc_tags(["scroll", "rune", "magic", "tower", "clutter"])},
    {"sheet": C8, "quad": (1, 1), "filename": "slc_bare_planar_map_table.png", "displayName": "Bare Octagonal Planar Map Table", "max_dim": 360, "target_cells_max": 2.15, "casts_shadow": True, "tags": slc_tags(["table", "map", "planar", "observatory", "tower"], bare=True)},
]

# Batch C: C9-C12 (Dorms + Greenhouse A — 16 assets)
BATCH_C: list[dict] = [
    {"sheet": C9, "quad": (0, 0), "filename": "slc_bare_dorm_bed.png", "displayName": "Bare Sovereign Dorm Single Bed", "max_dim": 340, "target_cells_max": 1.95, "casts_shadow": True, "tags": slc_tags(["bed", "dorm", "dormitory", "bedroom"], bare=True)},
    {"sheet": C9, "quad": (1, 0), "filename": "slc_house_quilt_blanket_col.png", "displayName": "House-Crest Wool Quilt (Colorable)", "max_dim": 260, "target_cells_max": 1.1, "casts_shadow": False, "draw_mode": "dd_red", "tags": slc_tags(["quilt", "blanket", "bed", "dorm", "textile"], colorable=True)},
    {"sheet": C9, "quad": (0, 1), "filename": "slc_dorm_bolster_pillow_col.png", "displayName": "Dorm Bolster Pillow (Colorable)", "max_dim": 200, "target_cells_max": 0.72, "casts_shadow": False, "draw_mode": "dd_red", "tags": slc_tags(["pillow", "cushion", "dorm", "textile"], colorable=True)},
    {"sheet": C9, "quad": (1, 1), "filename": "slc_house_runner_rug_col.png", "displayName": "Academy House Runner Rug (Colorable)", "max_dim": 360, "target_cells_max": 2.35, "casts_shadow": False, "draw_mode": "dd_red", "tags": slc_tags(["rug", "runner", "carpet", "dorm", "textile"], colorable=True)},

    {"sheet": C10, "quad": (0, 0), "filename": "slc_bare_student_trunk.png", "displayName": "Bare Student Brass-Banded Footlocker", "max_dim": 260, "target_cells_max": 1.15, "casts_shadow": True, "tags": slc_tags(["trunk", "footlocker", "chest", "dorm"], bare=True)},
    {"sheet": C10, "quad": (1, 0), "filename": "slc_open_study_trunk.png", "displayName": "Open Student Trunk w/ Spellbooks", "max_dim": 260, "target_cells_max": 1.25, "casts_shadow": True, "tags": slc_tags(["trunk", "chest", "book", "dorm"])},
    {"sheet": C10, "quad": (0, 1), "filename": "slc_student_desk_blotter.png", "displayName": "Student Leather Desk Blotter & Notes", "max_dim": 220, "target_cells_max": 0.75, "casts_shadow": False, "tags": slc_tags(["paper", "quill", "inkwell", "desk", "dorm", "clutter"])},
    {"sheet": C10, "quad": (1, 1), "filename": "slc_midnight_candle_trio.png", "displayName": "Midnight Study Candle Saucer Trio", "max_dim": 180, "target_cells_max": 0.5, "casts_shadow": True, "tags": slc_tags(["candle", "light", "dorm", "clutter"])},

    {"sheet": C11, "quad": (0, 0), "filename": "slc_wizard_hat_cloak_stand.png", "displayName": "Wizard Hat & Cloak Stand", "max_dim": 240, "target_cells_max": 0.88, "casts_shadow": True, "tags": slc_tags(["coat_rack", "stand", "hat", "cloak", "dorm"])},
    {"sheet": C11, "quad": (1, 0), "filename": "slc_strapped_textbooks.png", "displayName": "Strapped Academy Textbook Stack", "max_dim": 180, "target_cells_max": 0.56, "casts_shadow": True, "tags": slc_tags(["book", "books", "dorm", "study", "clutter"])},
    {"sheet": C11, "quad": (0, 1), "filename": "slc_student_tea_tray.png", "displayName": "Late-Night Copper Tea & Biscuit Tray", "max_dim": 190, "target_cells_max": 0.62, "casts_shadow": True, "tags": slc_tags(["tea", "tray", "mug", "dorm", "clutter"])},
    {"sheet": C11, "quad": (1, 1), "filename": "slc_parchment_tube_basket.png", "displayName": "Wicker Rolled Parchment Basket", "max_dim": 220, "target_cells_max": 0.78, "casts_shadow": True, "tags": slc_tags(["basket", "scroll", "dorm", "study"])},

    {"sheet": C12, "quad": (0, 0), "filename": "slc_bare_greenhouse_planter.png", "displayName": "Bare Iron-Frame Greenhouse Planter Bench", "max_dim": 340, "target_cells_max": 2.15, "casts_shadow": True, "tags": slc_tags(["planter", "table", "greenhouse", "garden"], bare=True)},
    {"sheet": C12, "quad": (1, 0), "filename": "slc_glowing_ley_orchids.png", "displayName": "Glowing Cyan-Violet Ley-Orchid Cluster", "max_dim": 240, "target_cells_max": 0.92, "casts_shadow": True, "tags": slc_tags(["flower", "flora", "greenhouse", "ley", "clutter"])},
    {"sheet": C12, "quad": (0, 1), "filename": "slc_potted_mandrake.png", "displayName": "Potted Magical Mandrake Plant", "max_dim": 200, "target_cells_max": 0.68, "casts_shadow": True, "tags": slc_tags(["potted", "plant", "herb", "greenhouse", "clutter"])},
    {"sheet": C12, "quad": (1, 1), "filename": "slc_bell_jar_cloche.png", "displayName": "Glass Bell-Jar Crystal Fern Cloche", "max_dim": 190, "target_cells_max": 0.58, "casts_shadow": True, "tags": slc_tags(["jar", "specimen", "greenhouse", "clutter"])},
]

# Batch D: C13-C16 (Greenhouse B + Dueling Pavilion + Owlery & Caretaker — 16 assets)
BATCH_D: list[dict] = [
    {"sheet": C13, "quad": (0, 0), "filename": "slc_bare_potting_bench.png", "displayName": "Bare Wooden Greenhouse Potting Bench", "max_dim": 320, "target_cells_max": 1.95, "casts_shadow": True, "tags": slc_tags(["workbench", "bench", "greenhouse", "garden"], bare=True)},
    {"sheet": C13, "quad": (1, 0), "filename": "slc_terracotta_pot_stack.png", "displayName": "Terracotta Flowerpot Stack & Trowel", "max_dim": 200, "target_cells_max": 0.68, "casts_shadow": True, "tags": slc_tags(["pot", "tool", "greenhouse", "clutter"])},
    {"sheet": C13, "quad": (0, 1), "filename": "slc_mist_watering_cistern.png", "displayName": "Copper Arcane Mist-Watering Cistern", "max_dim": 260, "target_cells_max": 1.05, "casts_shadow": True, "tags": slc_tags(["cistern", "barrel", "copper", "greenhouse"])},
    {"sheet": C13, "quad": (1, 1), "filename": "slc_hanging_vine_planter.png", "displayName": "Brass Hanging Ivy & Blossom Planter", "max_dim": 240, "target_cells_max": 0.88, "casts_shadow": True, "tags": slc_tags(["potted", "planter", "vine", "greenhouse"])},

    {"sheet": C14, "quad": (0, 0), "filename": "slc_dueling_ward_circle.png", "displayName": "Spell-Dueling Arena Ward Ring", "max_dim": 420, "target_cells_max": 3.2, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 24, "tags": slc_tags(["rune", "ring", "floor", "decal", "dueling"])},
    {"sheet": C14, "quad": (1, 0), "filename": "slc_spell_target_dummy.png", "displayName": "Arcane Spell-Practice Target Dummy", "max_dim": 260, "target_cells_max": 1.05, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": slc_tags(["dummy", "target", "dueling", "training"])},
    {"sheet": C14, "quad": (0, 1), "filename": "slc_scorched_ward_shield.png", "displayName": "Scorched Runic Training Ward Shield", "max_dim": 210, "target_cells_max": 0.75, "casts_shadow": True, "tags": slc_tags(["shield", "rune", "dueling", "clutter"])},
    {"sheet": C14, "quad": (1, 1), "filename": "slc_duelist_staff_rack.png", "displayName": "Duelist Wand & Arcane Staff Rack", "max_dim": 300, "target_cells_max": 1.75, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": slc_tags(["weapon_rack", "rack", "staff", "dueling"])},

    {"sheet": C15, "quad": (0, 0), "filename": "slc_bare_judge_lectern.png", "displayName": "Bare Duel Judge's Scoring Lectern", "max_dim": 240, "target_cells_max": 1.1, "casts_shadow": True, "tags": slc_tags(["lectern", "podium", "dueling"], bare=True)},
    {"sheet": C15, "quad": (1, 0), "filename": "slc_duel_timer_hourglass.png", "displayName": "Brass Arcane Duel Timer Hourglass", "max_dim": 180, "target_cells_max": 0.52, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 10, "tags": slc_tags(["hourglass", "brass", "dueling", "clutter"])},
    {"sheet": C15, "quad": (0, 1), "filename": "slc_arcane_ward_brazier.png", "displayName": "Cyan-Flame Arcane Ward Brazier", "max_dim": 240, "target_cells_max": 0.92, "casts_shadow": True, "tags": slc_tags(["brazier", "light", "fire", "dueling"])},
    {"sheet": C15, "quad": (1, 1), "filename": "slc_arena_spectator_bench.png", "displayName": "Stepped Stone Arena Spectator Bench", "max_dim": 320, "target_cells_max": 1.95, "casts_shadow": True, "tags": slc_tags(["bench", "stone", "seating", "dueling"])},

    {"sheet": C16, "quad": (0, 0), "filename": "slc_bare_owl_perch_rail.png", "displayName": "Bare Oak Owlery Perch Rail & Trough", "max_dim": 320, "target_cells_max": 1.85, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": slc_tags(["shelf", "rack", "owlery", "perch"], bare=True)},
    {"sheet": C16, "quad": (1, 0), "filename": "slc_perched_owls_nest.png", "displayName": "Perched Snowy & Barn Owls w/ Nest", "max_dim": 230, "target_cells_max": 0.85, "casts_shadow": True, "tags": slc_tags(["owl", "bird", "nest", "owlery", "clutter"])},
    {"sheet": C16, "quad": (0, 1), "filename": "slc_owl_post_desk.png", "displayName": "Brass Owl-Post Mail Dispatch Desk", "max_dim": 320, "target_cells_max": 1.75, "casts_shadow": True, "tags": slc_tags(["desk", "post_office", "owlery", "mail"])},
    {"sheet": C16, "quad": (1, 1), "filename": "slc_caretaker_tool_rack.png", "displayName": "Caretaker's Ley-Wrench & Lantern Rack", "max_dim": 300, "target_cells_max": 1.65, "casts_shadow": True, "tags": slc_tags(["rack", "tool", "lantern", "workshop", "owlery"])},
]


def extract_clean_transparent(
    crop_im: Image.Image,
    max_dim: int,
    *,
    cut_interior_white: bool = False,
    min_hole_px: int = 24,
    bg_lum_thresh: int = 234,
    bg_sat_thresh: int = 18,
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

    bg_cand = (lum >= bg_lum_thresh) & (sat <= bg_sat_thresh)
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

    def run_batch(specs: list[dict], qa_path: pathlib.Path, label: str) -> None:
        cols, rows = 4, 4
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
            crop = full.crop((qc * hw, qr * hh, (qc + 1) * hw, (qr + 1) * hh))

            im = extract_clean_transparent(
                crop,
                spec["max_dim"],
                cut_interior_white=spec.get("cut_interior_white", False),
                min_hole_px=spec.get("min_hole_px", 24),
            )

            out_dir = MODULAR_DIR / "props" / "sovereign_college"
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

            rel_path = f"props/sovereign_college/{spec['filename']}"
            entry = {
                "path": rel_path,
                "displayName": spec["displayName"],
                "category": "object",
                "tags": spec["tags"],
                "drawMode": spec.get("draw_mode", "normal"),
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
            draw.text((ox, oy + 244), f"{label}{idx + 1}. {spec['displayName'][:30]}", fill=(238, 242, 248))
            draw.text((ox, oy + 260), f"{w}x{h} (ppi {default_ppi}) | {spec['filename'][:26]}", fill=(148, 163, 184))

        qa.save(qa_path)
        print(f"Saved QA sheet: {qa_path} ({len(specs)} assets)")

    run_batch(BATCH_A, SCRATCH_DIR / "slc_qa_a.png", "A")
    run_batch(BATCH_B, SCRATCH_DIR / "slc_qa_b.png", "B")
    run_batch(BATCH_C, SCRATCH_DIR / "slc_qa_c.png", "C")
    run_batch(BATCH_D, SCRATCH_DIR / "slc_qa_d.png", "D")

    manifest["assets"] = assets
    manifest["assetCount"] = len(assets)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {MANIFEST_PATH} -> {len(assets)} total assets (+64 Sovereign College modular splits)")

    with zipfile.ZipFile(DCPACK_PATH, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for f in sorted(MODULAR_DIR.rglob("*")):
            if f.is_file():
                zf.write(f, f.relative_to(MODULAR_DIR).as_posix())
    print(f"Rebuilt {DCPACK_PATH} ({DCPACK_PATH.stat().st_size / (1024 * 1024):.2f} MB)")


if __name__ == "__main__":
    main()
