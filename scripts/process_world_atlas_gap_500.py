#!/usr/bin/env python3
"""
Processes all 21 World Atlas vintage cartography plates (184 unique hand-inked icons)
into 552 World Atlas Vault entries (normal + _paintable sample_color + _ink tint)
for the 500-Asset TTRPG Vault Expansion (Dice Chaos Compass).

Outputs:
  - public/assets/world-atlas-cc0/<worldGroup>/*.png (552 PNGs = 184 x 3 modes)
  - Upserts all 552 entries into public/assets/world-atlas-cc0/manifest.json
  - Emits 7 dark-checkerboard QA contact sheets in scratch/qa_500_wa_1..7.png
"""

from __future__ import annotations

import collections
import json
import pathlib
from typing import Any

import numpy as np
from PIL import Image

from harmony_art_engine import dominant_hex, save_qa_sheet

ROOT = pathlib.Path(__file__).resolve().parent.parent
ARTIFACTS_DIR = pathlib.Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\0480803f-3e03-4bb2-804a-59d906e78757"
)
WORLD_DIR = ROOT / "public" / "assets" / "world-atlas-cc0"
MANIFEST_PATH = WORLD_DIR / "manifest.json"
SCRATCH_DIR = ARTIFACTS_DIR / "scratch"


def strip_white_bg_perimeter(
    im: Image.Image,
    *,
    punch_interior_holes: bool = False,
    hole_lum: int = 243,
    hole_sat: int = 12,
    min_hole_area: int = 0,
    max_dim: int = 320,
) -> Image.Image:
    """Exact clean-room World Atlas perimeter-BFS cutout with anti-halo defringe & bleed-sliver pruning."""
    rgb_im = im.convert("RGB")
    pw, ph = rgb_im.size
    padded = Image.new("RGB", (pw + 8, ph + 8), (255, 255, 255))
    padded.paste(rgb_im, (4, 4))
    rgba = padded.convert("RGBA")
    arr = np.asarray(rgba, dtype=np.uint8).copy()
    h, w, _ = arr.shape
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    lum = (r * 30 + g * 59 + b * 11) // 100
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    is_bg_cand = (lum >= 232) & (sat <= 24)

    visited = np.zeros((h, w), dtype=bool)
    q: collections.deque[tuple[int, int]] = collections.deque()

    for x in range(w):
        if is_bg_cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_cand[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if is_bg_cand[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_cand[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    if punch_interior_holes:
        hole_cand = (~visited) & (lum >= hole_lum) & (sat <= hole_sat)
        if min_hole_area <= 0:
            visited |= hole_cand
        else:
            h_seen = np.zeros((h, w), dtype=bool)
            for sy in range(h):
                for sx in range(w):
                    if hole_cand[sy, sx] and not h_seen[sy, sx]:
                        h_seen[sy, sx] = True
                        st = [(sy, sx)]
                        pxs: list[tuple[int, int]] = []
                        while st:
                            cy, cx = st.pop()
                            pxs.append((cy, cx))
                            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                                if 0 <= ny < h and 0 <= nx < w and hole_cand[ny, nx] and not h_seen[ny, nx]:
                                    h_seen[ny, nx] = True
                                    st.append((ny, nx))
                        if len(pxs) >= min_hole_area:
                            for py, px in pxs:
                                visited[py, px] = True

    alpha = np.where(visited, 0, 255).astype(np.float32)

    edge_band = np.zeros((h, w), dtype=bool)
    edge_band[1:, :] |= visited[:-1, :] & (~visited[1:, :])
    edge_band[:-1, :] |= visited[1:, :] & (~visited[:-1, :])
    edge_band[:, 1:] |= visited[:, :-1] & (~visited[:, 1:])
    edge_band[:, :-1] |= visited[:, 1:] & (~visited[:, :-1])

    fringe = edge_band & (lum >= 186) & (sat <= 36)
    taper = np.clip((240.0 - lum) / 56.0, 0.0, 1.0)
    alpha = np.where(fringe, alpha * taper, alpha)
    for c in range(3):
        arr[:, :, c] = np.where(
            fringe,
            np.clip(arr[:, :, c].astype(np.float32) * 0.64, 0, 255).astype(np.uint8),
            arr[:, :, c],
        )

    arr[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)

    # Prune tiny disconnected neighbor-cell bleed slivers touching raw cell border
    fg = arr[:, :, 3] > 24
    comp_seen = np.zeros((h, w), dtype=bool)
    comps: list[tuple[int, bool, list[tuple[int, int]]]] = []
    for sy in range(h):
        for sx in range(w):
            if fg[sy, sx] and not comp_seen[sy, sx]:
                comp_seen[sy, sx] = True
                stack = [(sy, sx)]
                pixels: list[tuple[int, int]] = []
                touches_edge = False
                while stack:
                    cy, cx = stack.pop()
                    pixels.append((cy, cx))
                    if cy <= 5 or cy >= h - 6 or cx <= 5 or cx >= w - 6:
                        touches_edge = True
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not comp_seen[ny, nx]:
                            comp_seen[ny, nx] = True
                            stack.append((ny, nx))
                comps.append((len(pixels), touches_edge, pixels))
    if len(comps) > 1:
        max_area = max(c[0] for c in comps)
        for area, touches_edge, pixels in comps:
            if touches_edge and area < max(140, int(max_area * 0.045)):
                for py, px in pixels:
                    arr[py, px, 3] = 0

    out = Image.fromarray(arr, "RGBA")
    bbox = out.split()[3].point(lambda a: 255 if a > 20 else 0).getbbox()
    if not bbox:
        return out
    x0, y0, x1, y1 = bbox
    pad = 6
    cropped = out.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))
    cw, ch = cropped.size
    if max(cw, ch) > max_dim:
        scale = max_dim / max(cw, ch)
        cropped = cropped.resize(
            (max(24, int(round(cw * scale))), max(24, int(round(ch * scale)))),
            Image.Resampling.LANCZOS,
        )
    return cropped


def make_sample_color_variant(rgba: Image.Image) -> Image.Image:
    """Wonderdraft `sample_color` paintable neutral-ink sprite (inherits sampled biome ground color)."""
    arr = np.asarray(rgba.convert("RGBA"), dtype=np.float32)
    lum = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]) / 255.0
    pos = np.maximum(0.0, lum - 0.32)
    lifted = np.where(lum < 0.32, lum * 0.82, 0.262 + (pos / 0.68) ** 0.72 * 0.72)
    v = np.clip(lifted * 255.0, 0, 255).astype(np.uint8)
    out = np.stack([v, v, v, arr[:, :, 3].astype(np.uint8)], axis=-1)
    return Image.fromarray(out, "RGBA")


def make_sepia_ink_engraving(rgba: Image.Image) -> Image.Image:
    """Antique monochrome woodcut/sepia-ink engraving variant (`tint`)."""
    arr = np.asarray(rgba.convert("RGBA"), dtype=np.float32)
    lum = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]) / 255.0
    k = np.clip((lum - 0.14) / 0.80, 0.0, 1.0) ** 0.88
    r = np.clip(38.0 + k * (240.0 - 38.0), 0, 255).astype(np.uint8)
    g = np.clip(29.0 + k * (229.0 - 29.0), 0, 255).astype(np.uint8)
    b = np.clip(22.0 + k * (206.0 - 22.0), 0, 255).astype(np.uint8)
    out = np.stack([r, g, b, arr[:, :, 3].astype(np.uint8)], axis=-1)
    return Image.fromarray(out, "RGBA")


# (artifact_file, cols, rows, qa_bucket, [(slug, title, worldGroup, tags, anchorYFrac, punchHoles), ...])
PLATES: list[tuple[str, int, int, str, list[tuple[str, str, str, list[str], float, bool]]]] = [
    # ══════════════════════════════════════════════════════════════════════════
    # W1: CITY-SCALE & LOCAL WORLD CARTOGRAPHY (6 x 3x3 = 54 Unique Icons)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_wa_w1_city_a_1795911036304.jpg", 3, 3, "city_a",
        [
            ("cw_timber_rowhouse_block", "Medieval Timber Rowhouse Block", "settlements", ["set_city_wards", "city", "ward", "houses", "residential", "medieval"], 0.86, False),
            ("cw_corner_courtyard_block", "Curved Corner Townhouse Block", "settlements", ["set_city_wards", "city", "ward", "courtyard", "townhouse"], 0.86, False),
            ("cw_thatched_slum_cluster", "Thatched Tenement Slum Cluster", "settlements", ["set_city_wards", "city", "ward", "slum", "cottage", "poor"], 0.86, False),
            ("cw_noble_walled_manor", "Walled Stone Noble Manor Villa", "settlements", ["set_city_wards", "city", "noble", "manor", "villa", "estate"], 0.86, False),
            ("cw_canal_merchant_row", "Canal-Side Merchant Townhouses", "settlements", ["set_city_wards", "city", "canal", "merchant", "harbor", "houses"], 0.86, False),
            ("cw_terraced_hill_cottages", "Terraced Hillside Cottage Ward", "settlements", ["set_city_wards", "city", "hillside", "terraced", "cottages"], 0.86, False),
            ("cw_coaching_inn_courtyard", "Coaching Inn & Courtyard Tavern", "settlements", ["set_city_wards", "city", "inn", "tavern", "courtyard"], 0.86, False),
            ("cw_artisan_bakery_row", "Artisan Brick Bakery & Oven Row", "settlements", ["set_city_wards", "city", "craft", "bakery", "workshop"], 0.86, False),
            ("cw_circular_roof_plaza", "Circular Cobblestone House Plaza", "settlements", ["set_city_wards", "city", "plaza", "square", "houses"], 0.86, False),
        ],
    ),
    (
        "ttrpg_wa_w1_city_b_1795911036601.jpg", 3, 3, "city_a",
        [
            ("cw_open_market_square", "Open-Air Awning Market Square", "settlements", ["set_city_wards", "city", "market", "bazaar", "plaza", "trade"], 0.86, False),
            ("cw_merchant_guildhall", "Grand Vaulted Merchant Guildhall", "settlements", ["set_city_wards", "city", "guildhall", "hall", "trade"], 0.88, False),
            ("cw_domed_bazaar_pavilion", "Octagonal Copper-Domed Bazaar", "settlements", ["set_city_wards", "city", "bazaar", "dome", "market"], 0.88, False),
            ("cw_stone_fountain_plaza", "Ornate Flagstone Fountain Plaza", "settlements", ["set_city_wards", "city", "plaza", "fountain", "square"], 0.84, False),
            ("cw_council_bell_townhall", "City Council Hall & Bell-Tower", "settlements", ["set_city_wards", "city", "townhall", "civic", "tower"], 0.88, False),
            ("cw_domed_library_rotunda", "Grand Archive Library Rotunda", "settlements", ["set_city_wards", "city", "library", "scholar", "temple"], 0.88, False),
            ("cw_apothecary_herb_house", "Apothecary & Terraced Herb House", "settlements", ["set_city_wards", "city", "apothecary", "alchemist", "garden"], 0.86, False),
            ("cw_blacksmith_forge_yard", "City Blacksmith & Chimney Yard", "settlements", ["set_city_wards", "city", "forge", "blacksmith", "craft"], 0.86, False),
            ("cw_civic_stone_amphitheater", "Tiered Stone Civic Amphitheater", "settlements", ["set_city_wards", "city", "amphitheater", "forum", "plaza"], 0.86, False),
        ],
    ),
    (
        "ttrpg_wa_w1_city_c_1795911037159.jpg", 3, 3, "city_a",
        [
            ("cm_twin_tower_gatehouse", "Twin-Tower Fortified City Gatehouse", "settlements", ["set_city_monuments", "city", "gate", "fort", "wall", "castle"], 0.88, False),
            ("cm_star_bastion_fort", "Star-Shaped Stone Bastion Fort", "settlements", ["set_city_monuments", "city", "bastion", "fort", "star", "defense"], 0.86, False),
            ("cm_curtain_wall_hoarding", "Crenellated Curtain Wall & Hoarding", "settlements", ["set_city_monuments", "city", "wall", "rampart", "defense"], 0.86, False),
            ("cm_slate_corner_watchtower", "Conical-Slate Corner Watchtower", "settlements", ["set_city_monuments", "city", "tower", "watchtower", "defense"], 0.90, False),
            ("cm_river_barbican_watergate", "Fortified River Barbican Water-Gate", "settlements", ["set_city_monuments", "city", "gate", "river", "bridge", "fort"], 0.88, False),
            ("cm_garrison_barracks_quad", "Walled Garrison Barracks Quadrangle", "settlements", ["set_city_monuments", "city", "barracks", "military", "fort"], 0.86, False),
            ("cm_siege_trebuchet_rampart", "Elevated Trebuchet Bastion Rampart", "settlements", ["set_city_monuments", "city", "siege", "rampart", "trebuchet"], 0.88, True),
            ("cm_noble_ward_archway", "Wrought-Iron Noble District Archway", "settlements", ["set_city_monuments", "city", "gate", "arch", "noble"], 0.88, True),
            ("cm_inner_citadel_keep", "Hilltop Inner Citadel Stone Keep", "settlements", ["set_city_monuments", "city", "citadel", "keep", "castle"], 0.88, False),
        ],
    ),
    (
        "ttrpg_wa_w1_city_d_1795911038434.jpg", 3, 3, "city_b",
        [
            ("cm_gothic_flying_cathedral", "Soaring Gothic Flying-Buttress Cathedral", "settlements", ["set_city_monuments", "city", "cathedral", "gothic", "temple"], 0.90, False),
            ("cm_gladiator_coliseum_arena", "Colossal Stone Gladiator Coliseum", "settlements", ["set_city_monuments", "city", "arena", "coliseum", "monument"], 0.86, False),
            ("cm_gilded_royal_palace", "Gilded Royal Palace & Formal Gardens", "settlements", ["set_city_monuments", "city", "palace", "royal", "capital"], 0.88, False),
            ("cm_astronomical_clocktower", "Ornate Astronomical Clocktower Spire", "settlements", ["set_city_monuments", "city", "clocktower", "tower", "monument"], 0.92, False),
            ("cm_wizard_university_campus", "Wizard University & Telescope Campus", "settlements", ["set_city_monuments", "city", "wizard", "university", "arcane"], 0.88, False),
            ("cm_tournament_jousting_yard", "Circular Heraldic Jousting Tilt-Yard", "settlements", ["set_city_monuments", "city", "tournament", "arena", "camp"], 0.86, False),
            ("cm_bronze_hero_monument", "Colossal Bronze Hero Plinth Statue", "settlements", ["set_city_monuments", "city", "statue", "monument", "plaza"], 0.90, False),
            ("cm_walled_necropolis_ward", "Walled Gothic Cemetery & Mausoleums", "settlements", ["set_city_monuments", "city", "cemetery", "gothic", "crypt"], 0.86, False),
            ("cm_hanging_garden_ziggurat", "Hanging-Garden Stepped Ziggurat Temple", "settlements", ["set_city_monuments", "city", "temple", "ziggurat", "garden"], 0.88, False),
        ],
    ),
    (
        "ttrpg_wa_w1_city_e_1795911039004.jpg", 3, 3, "city_b",
        [
            ("cw_shop_lined_stone_bridge", "Shop-Lined Arched Merchant Bridge", "settlements", ["set_city_wards", "city", "bridge", "shops", "river", "canal"], 0.86, False),
            ("cw_harbor_crane_quay", "Timber Harbor Quay & Cargo Cranes", "settlements", ["set_city_wards", "city", "harbor", "dock", "port", "crane"], 0.86, False),
            ("cw_stone_shipyard_drydock", "Stone Shipyard Drydock & Hull", "settlements", ["set_city_wards", "city", "shipyard", "dock", "harbor", "maritime"], 0.86, False),
            ("cw_multi_arch_aqueduct", "Multi-Arch Classical Water Aqueduct", "settlements", ["set_city_wards", "city", "aqueduct", "bridge", "water"], 0.86, False),
            ("cw_chain_harbor_seagate", "Twin Sea-Gate Towers & Harbor Chain", "settlements", ["set_city_wards", "city", "harbor", "gate", "tower", "defense"], 0.88, False),
            ("cw_canal_lock_sluice", "Stone Canal Lock & Timber Sluices", "settlements", ["set_city_wards", "city", "canal", "water", "dock"], 0.86, False),
            ("cw_waterfront_warehouses", "Gabled Brick Waterfront Warehouses", "settlements", ["set_city_wards", "city", "warehouse", "harbor", "granary"], 0.86, False),
            ("cw_ferry_pier_barges", "River Ferry Landing Pier & Barges", "settlements", ["set_city_wards", "city", "pier", "ferry", "river", "dock"], 0.86, False),
            ("cw_breakwater_beacon_tower", "Curved Breakwater Harbor Beacon", "settlements", ["set_city_wards", "city", "lighthouse", "harbor", "beacon"], 0.88, False),
        ],
    ),
    (
        "ttrpg_wa_w1_city_f_1795911072923.jpg", 3, 3, "city_b",
        [
            ("cw_terraced_windmill_row", "Terraced Hillside Grain Windmills", "settlements", ["set_city_wards", "city", "windmill", "farm", "rural"], 0.88, False),
            ("cw_twin_wheel_watermill", "Riverfront Twin-Wheel Watermill", "settlements", ["set_city_wards", "city", "watermill", "mill", "river"], 0.86, False),
            ("cw_walled_monastic_abbey", "Walled Monastic Abbey & Cloister", "settlements", ["set_city_wards", "city", "abbey", "monastery", "temple"], 0.88, False),
            ("cw_countryside_vineyard_villa", "Noble Countryside Vineyard Villa", "settlements", ["set_city_wards", "city", "vineyard", "estate", "rural"], 0.86, False),
            ("cw_caravan_stables_yard", "Suburban Caravan Stables & Wagons", "settlements", ["set_city_wards", "city", "stables", "caravan", "camp"], 0.86, False),
            ("cw_botanical_glasshouse", "Domed Botanical Glass Conservatory", "settlements", ["set_city_wards", "city", "conservatory", "garden", "noble"], 0.88, False),
            ("cw_livestock_stockyard_barn", "Timber Stockyard Pens & Barn", "settlements", ["set_city_wards", "city", "barn", "farm", "stockyard"], 0.86, False),
            ("cw_roadside_tollhouse_inn", "Roadside Stone Tollhouse & Inn", "settlements", ["set_city_wards", "city", "tollhouse", "gate", "road", "inn"], 0.88, False),
            ("cw_royal_hedge_maze_estate", "Royal Hedge-Maze Garden Estate", "settlements", ["set_city_wards", "city", "garden", "maze", "palace", "noble"], 0.86, False),
        ],
    ),

    # ══════════════════════════════════════════════════════════════════════════
    # W2: UNDERDARK & SUBTERRANEAN REALMS (4 x 3x3 = 36 Unique Icons)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_wa_w2_underdark_a_1795911044434.jpg", 3, 3, "underdark",
        [
            ("ud_teal_toadstool_trees", "Giant Teal Bioluminescent Toadstools", "trees", ["set_underdark_flora", "underdark", "mushroom", "fungi", "forest", "glow"], 0.88, False),
            ("ud_violet_parasol_grove", "Towering Violet Parasol Fungi Grove", "trees", ["set_underdark_flora", "underdark", "mushroom", "fungi", "forest"], 0.88, False),
            ("ud_amber_shelf_fungi_spire", "Amber Shelf-Fungi Giant Trunk", "trees", ["set_underdark_flora", "underdark", "mushroom", "fungi", "tree"], 0.90, False),
            ("ud_cyan_spore_stalk_thicket", "Glowing Cyan Spore-Stalk Thicket", "trees", ["set_underdark_flora", "underdark", "spore", "fungi", "glow"], 0.88, False),
            ("ud_hollow_mushroom_stump", "Hollow Giant Mushroom Stump", "trees", ["set_underdark_flora", "underdark", "mushroom", "stump", "fungi"], 0.88, False),
            ("ud_mycelial_arch_bridge", "Intertwined Mycelial Stem Arch", "trees", ["set_underdark_flora", "underdark", "mushroom", "bridge", "arch"], 0.88, False),
            ("ud_ghost_trumpet_fungi", "Pale Ghost-White Trumpet Fungi", "trees", ["set_underdark_flora", "underdark", "mushroom", "fungi", "pale"], 0.88, False),
            ("ud_crimson_amanita_grove", "Crimson-Spotted Giant Amanita Grove", "trees", ["set_underdark_flora", "underdark", "mushroom", "fungi", "forest"], 0.88, False),
            ("ud_lichen_draped_stalagmite", "Lichen-Draped Cavern Stalagmite", "trees", ["set_underdark_flora", "underdark", "stalagmite", "lichen", "glow"], 0.88, False),
        ],
    ),
    (
        "ttrpg_wa_w2_underdark_b_1795911114497.jpg", 3, 3, "underdark",
        [
            ("ud_slate_stalagmite_range", "Jagged Slate Stalagmite Range", "mountains", ["set_underdark_realms", "underdark", "stalagmite", "mountain", "cave"], 0.88, False),
            ("ud_ribbed_cavern_pillars", "Colossal Ribbed Cavern Pillars", "mountains", ["set_underdark_realms", "underdark", "pillar", "mountain", "cave"], 0.88, False),
            ("ud_amethyst_crystal_peaks", "Amethyst Quartz Crystal Peaks", "mountains", ["set_underdark_realms", "underdark", "crystal", "mountain", "magic"], 0.88, False),
            ("ud_dripstone_waterfall_ridge", "Terraced Dripstone Waterfall Ridge", "mountains", ["set_underdark_realms", "underdark", "waterfall", "mountain", "cave"], 0.88, False),
            ("ud_abyssal_sinkhole_crag", "Yawning Abyssal Cavern Sinkhole", "mountains", ["set_underdark_realms", "underdark", "chasm", "pit", "hazard"], 0.84, False),
            ("ud_magma_obsidian_massif", "Magma-Veined Obsidian Crag Massif", "mountains", ["set_underdark_realms", "underdark", "obsidian", "volcanic", "mountain"], 0.88, False),
            ("ud_crystal_grotto_arch", "Subterranean Crystal Grotto Arch", "mountains", ["set_underdark_realms", "underdark", "crystal", "cave", "arch"], 0.88, False),
            ("ud_fossil_ribcage_canyon", "Giant Fossil Ribcage Canyon Arch", "mountains", ["set_underdark_realms", "underdark", "bones", "fossil", "canyon"], 0.88, False),
            ("ud_spiral_cavern_quarry", "Terraced Spiral Cavern Descent", "mountains", ["set_underdark_realms", "underdark", "quarry", "chasm", "mine"], 0.86, False),
        ],
    ),
    (
        "ttrpg_wa_w2_underdark_c_1795911116381.jpg", 3, 3, "underdark",
        [
            ("ud_drow_spider_citadel", "Drow Obsidian Spider-Spire Citadel", "settlements", ["set_underdark_realms", "underdark", "drow", "citadel", "city", "castle"], 0.90, True),
            ("ud_duergar_iron_foundry", "Duergar Iron Subterranean Fortress", "settlements", ["set_underdark_realms", "underdark", "duergar", "dwarven", "fort", "city"], 0.88, False),
            ("ud_deep_gnome_crystal_town", "Deep-Gnome Crystal-Dome Town", "settlements", ["set_underdark_realms", "underdark", "gnome", "crystal", "town"], 0.88, False),
            ("ud_myconid_fungal_village", "Myconid Giant-Mushroom Village", "settlements", ["set_underdark_realms", "underdark", "myconid", "mushroom", "village"], 0.88, False),
            ("ud_chasm_hanging_bridgetown", "Suspended Chasm Hanging Bridge-Town", "settlements", ["set_underdark_realms", "underdark", "bridge", "city", "chasm"], 0.88, True),
            ("ud_eldritch_obsidian_hive", "Eldritch Spiral Obsidian Hive Spire", "settlements", ["set_underdark_realms", "underdark", "illithid", "eldritch", "tower"], 0.90, True),
            ("ud_cavern_harbor_quay", "Subterranean Cavern Boat Quay", "settlements", ["set_underdark_realms", "underdark", "harbor", "dock", "underground"], 0.86, False),
            ("ud_spiked_iron_outpost", "Walled Underground Iron Outpost", "settlements", ["set_underdark_realms", "underdark", "outpost", "fort", "iron"], 0.88, True),
            ("ud_sunken_obsidian_pyramid", "Sunken Underground Lake Pyramid", "settlements", ["set_underdark_realms", "underdark", "temple", "pyramid", "ruin"], 0.88, False),
        ],
    ),
    (
        "ttrpg_wa_w2_underdark_d_1795911116875.jpg", 3, 3, "underdark",
        [
            ("ud_gothic_chasm_bridge", "Spiked Gothic Obsidian Chasm Bridge", "landmarks", ["set_underdark_realms", "underdark", "bridge", "chasm", "obsidian"], 0.86, True),
            ("ud_chained_prison_platform", "Chained Suspended Fortress Platform", "landmarks", ["set_underdark_realms", "underdark", "prison", "chains", "fort"], 0.86, True),
            ("ud_aquamarine_crystal_obelisk", "Faceted Aquamarine Crystal Obelisk", "landmarks", ["set_underdark_realms", "underdark", "crystal", "obelisk", "magic"], 0.90, True),
            ("ud_root_ringed_sinkhole", "Surface-to-Underdark Root Sinkhole", "landmarks", ["set_underdark_realms", "underdark", "entrance", "cave", "sinkhole"], 0.86, False),
            ("ud_subterranean_lavafall", "Basalt Subterranean Molten Lava-Fall", "landmarks", ["set_underdark_realms", "underdark", "lava", "volcanic", "cliff"], 0.88, False),
            ("ud_glowing_mushroom_islet", "Bioluminescent Cavern Pool Islet", "landmarks", ["set_underdark_realms", "underdark", "lake", "mushroom", "island"], 0.84, False),
            ("ud_spiderweb_spire_crossing", "Spider-Web Stalagmite Chasm Crossing", "landmarks", ["set_underdark_realms", "underdark", "drow", "spider", "bridge"], 0.86, True),
            ("ud_sealed_adamantine_bulkhead", "Sealed Dwarven Adamantine Bulkhead", "landmarks", ["set_underdark_realms", "underdark", "dwarven", "gate", "dungeon"], 0.88, False),
            ("ud_terraced_mushroom_farms", "Terraced Lantern Mushroom Farms", "landmarks", ["set_underdark_realms", "underdark", "farm", "mushroom", "terrace"], 0.86, False),
        ],
    ),

    # ══════════════════════════════════════════════════════════════════════════
    # W3: WEATHER, MAGICAL STORMS & CARTOGRAPHIC OMENS (3 x 3x3 = 27 Icons)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_wa_w3_storms_a_1795911151991.jpg", 3, 3, "storms",
        [
            ("st_engraved_hurricane_vortex", "Swirling Engraved Hurricane Cyclone", "cartography", ["set_magical_storms", "storm", "weather", "hurricane", "hazard"], 0.50, False),
            ("st_thunderhead_lightning", "Thunderhead Cloud & Forked Lightning", "cartography", ["set_magical_storms", "storm", "weather", "lightning", "cloud"], 0.50, False),
            ("st_desert_sandstorm_wall", "Rolling Desert Sandstorm Cloud Bank", "cartography", ["set_magical_storms", "storm", "weather", "sandstorm", "desert"], 0.50, False),
            ("st_icy_blizzard_squall", "Swirling Icy Blizzard Snow-Squall", "cartography", ["set_magical_storms", "storm", "weather", "blizzard", "snow"], 0.50, False),
            ("st_volcanic_ash_plume", "Volcanic Ember & Ash Plume Column", "cartography", ["set_magical_storms", "storm", "volcano", "ash", "smoke"], 0.72, False),
            ("st_toxic_blight_miasma", "Coiling Toxic Blight Miasma Fog", "cartography", ["set_magical_storms", "storm", "fog", "blight", "poison", "swamp"], 0.50, False),
            ("st_ocean_waterspout_funnel", "Ocean Waterspout Tornado Funnel", "cartography", ["set_magical_storms", "storm", "maritime", "ocean", "tornado"], 0.80, False),
            ("st_engraved_gale_ribbons", "Classical Engraved Gale Wind Ribbons", "cartography", ["set_magical_storms", "weather", "wind", "ornament", "ocean"], 0.50, False),
            ("st_rainstorm_squall_curtain", "Rainstorm Squall Cloud & Rain Lines", "cartography", ["set_magical_storms", "storm", "weather", "rain", "cloud"], 0.50, False),
        ],
    ),
    (
        "ttrpg_wa_w3_storms_b_1795911136813.jpg", 3, 3, "storms",
        [
            ("st_arcane_maelstrom_vortex", "Swirling Violet Arcane Maelstrom", "landmarks", ["set_magical_storms", "storm", "arcane", "magic", "vortex", "planar"], 0.50, False),
            ("st_dimensional_planar_rift", "Jagged Dimensional Planar Rift Tear", "landmarks", ["set_magical_storms", "rift", "planar", "astral", "magic", "hazard"], 0.60, False),
            ("st_celestial_aurora_curtain", "Arching Celestial Aurora Curtain", "landmarks", ["set_magical_storms", "aurora", "celestial", "sky", "magic", "arctic"], 0.50, False),
            ("st_crimson_blood_moon", "Crimson Blood-Moon Solar Eclipse", "landmarks", ["set_magical_storms", "moon", "eclipse", "omen", "gothic", "vampire"], 0.50, False),
            ("st_blazing_celestial_comet", "Blazing Golden Celestial Comet", "landmarks", ["set_magical_storms", "comet", "star", "astral", "omen", "celestial"], 0.50, False),
            ("st_leyline_nexus_spiral", "Concentric Leyline Convergence Spiral", "landmarks", ["set_magical_storms", "leyline", "magic", "arcane", "circle"], 0.50, False),
            ("st_astral_meteor_crater", "Smoking Astral Meteor Impact Crater", "landmarks", ["set_magical_storms", "meteor", "crater", "astral", "hazard"], 0.72, False),
            ("st_wild_magic_tempest", "Emerald Wild-Magic Tempest Cloud", "landmarks", ["set_magical_storms", "storm", "wild_magic", "arcane", "fey"], 0.50, False),
            ("st_chained_floating_skyisles", "Chain-Tethered Floating Sky-Islands", "landmarks", ["set_magical_storms", "sky", "floating", "astral", "island", "magic"], 0.55, True),
        ],
    ),
    (
        "ttrpg_wa_w3_storms_c_1795911142454.jpg", 3, 3, "storms",
        [
            ("st_cursed_skull_emblem", "Engraved Cursed Skull Danger Marker", "cartography", ["set_magical_storms", "skull", "danger", "hazard", "marker", "omen"], 0.50, False),
            ("st_crossed_swords_battle", "Crossed Swords & Shield Battle Marker", "cartography", ["set_magical_storms", "battle", "war", "siege", "marker", "heraldry"], 0.50, False),
            ("st_sun_moon_celestial_dial", "Gilded Sun & Crescent Moon Dial", "cartography", ["set_magical_storms", "sun", "moon", "celestial", "compass", "ornament"], 0.50, False),
            ("st_serpent_warning_hourglass", "Serpent-Entwined Warning Hourglass", "cartography", ["set_magical_storms", "hourglass", "time", "omen", "serpent"], 0.50, False),
            ("st_cartographer_wind_cherub", "Renaissance Cartographer Wind Head", "cartography", ["set_magical_storms", "wind", "cherub", "nautical", "ornament"], 0.50, False),
            ("st_gilded_astrolabe_sigil", "Gilded Astrolabe & Eye-of-Storm Sigil", "cartography", ["set_magical_storms", "astrolabe", "arcane", "compass", "celestial"], 0.50, True),
            ("st_war_camp_pennants_marker", "Crossed Heraldic War-Camp Pennants", "cartography", ["set_magical_storms", "banner", "war", "siege", "camp", "marker"], 0.78, False),
            ("st_ribbon_scalebar_dividers", "Cartographer Scale Ribbon & Dividers", "cartography", ["set_magical_storms", "scale", "ribbon", "cartography", "ornament"], 0.50, False),
            ("st_dragon_wing_corner_flourish", "Gothic Dragon-Wing Corner Flourish", "cartography", ["set_magical_storms", "border", "corner", "dragon", "ornament"], 0.50, False),
        ],
    ),

    # ══════════════════════════════════════════════════════════════════════════
    # W4: DWARVEN INFRASTRUCTURE & GREAT WORKS (3 x 3x3 = 27 Unique Icons)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_wa_w4_infra_a_1795911150917.jpg", 3, 3, "infra",
        [
            ("dw_twin_statue_mountain_gate", "Dwarven Twin-Guardian Mountain Gate", "settlements", ["set_dwarven_infra", "dwarven", "gate", "mountain", "fort", "statue"], 0.88, False),
            ("dw_cliffside_basalt_citadel", "Stepped Cliffside Basalt Citadel", "settlements", ["set_dwarven_infra", "dwarven", "citadel", "mountain", "castle"], 0.88, False),
            ("dw_gorge_barrier_gatehouse", "Mountain-Pass Gorge Barrier Wall", "settlements", ["set_dwarven_infra", "dwarven", "wall", "gate", "pass", "fort"], 0.88, False),
            ("dw_bronze_blast_furnaces", "Twin Bronze Blast-Furnace Towers", "settlements", ["set_dwarven_infra", "dwarven", "forge", "foundry", "tower"], 0.88, False),
            ("dw_mountain_switchback_stairs", "Carved Granite Mountain Switchbacks", "landmarks", ["set_dwarven_infra", "dwarven", "stairs", "pass", "mountain"], 0.88, False),
            ("dw_vaulted_rail_tunnel_mouth", "Vaulted Iron-Rail Tunnel Portal", "landmarks", ["set_dwarven_infra", "dwarven", "tunnel", "mine", "rail", "mountain"], 0.88, False),
            ("dw_mountaintop_signal_beacon", "Octagonal Mountaintop Signal Beacon", "landmarks", ["set_dwarven_infra", "dwarven", "beacon", "tower", "fire", "mountain"], 0.90, False),
            ("dw_cliffside_royal_tomb", "Monumental Cliffside Royal Tomb", "landmarks", ["set_dwarven_infra", "dwarven", "tomb", "monument", "mountain"], 0.88, False),
            ("dw_ridge_border_turret_wall", "Angular Mountain-Ridge Border Wall", "landmarks", ["set_dwarven_infra", "dwarven", "wall", "fort", "border"], 0.86, False),
        ],
    ),
    (
        "ttrpg_wa_w4_infra_b_1795911211192.jpg", 3, 3, "infra",
        [
            ("dw_gothic_gorge_viaduct", "Colossal Multi-Tier Gorge Viaduct", "landmarks", ["set_dwarven_infra", "bridge", "viaduct", "dwarven", "arch"], 0.86, True),
            ("dw_curved_masonry_dam", "Curved Stone River Dam & Spillway", "landmarks", ["set_dwarven_infra", "dam", "river", "water", "stone"], 0.86, False),
            ("dw_fortified_toll_bridge", "Twin-Tower Fortified Toll Bridge", "landmarks", ["set_dwarven_infra", "bridge", "fort", "tower", "river"], 0.86, False),
            ("dw_iron_chain_suspension_bridge", "Iron-Chain Suspension Chasm Bridge", "landmarks", ["set_dwarven_infra", "bridge", "chains", "chasm", "rope"], 0.86, True),
            ("dw_canal_lock_staircase", "Stepped Stone Canal Water-Locks", "landmarks", ["set_dwarven_infra", "canal", "lock", "water", "engineering"], 0.86, False),
            ("dw_bronze_railway_trestle", "Arched Stone & Bronze Rail Trestle", "landmarks", ["set_dwarven_infra", "bridge", "railway", "dwarven", "magipunk"], 0.86, True),
            ("dw_mossy_cascade_arch_bridge", "Carved Mossy Waterfall Arch Bridge", "landmarks", ["set_dwarven_infra", "bridge", "waterfall", "elven", "stone"], 0.86, False),
            ("dw_military_pontoon_bridge", "Chained Barge Military Pontoon Bridge", "landmarks", ["set_dwarven_infra", "bridge", "siege", "river", "military"], 0.84, False),
            ("dw_ruined_viaduct_piers", "Broken Ruined Viaduct Bridge Piers", "landmarks", ["set_dwarven_infra", "bridge", "ruin", "river", "broken"], 0.84, False),
        ],
    ),
    (
        "ttrpg_wa_w4_infra_c_1795911179776.jpg", 3, 3, "infra",
        [
            ("dw_open_pit_marble_quarry", "Terraced Open-Pit Marble Quarry", "landmarks", ["set_dwarven_infra", "quarry", "mine", "stone", "crane"], 0.86, False),
            ("dw_gold_mine_sluice_shed", "Hillside Gold-Mine & Sluice Trestle", "landmarks", ["set_dwarven_infra", "mine", "gold", "cave", "dwarven"], 0.88, False),
            ("dw_slate_strip_mine_smelter", "Terraced Slate Mine & Iron Smelter", "landmarks", ["set_dwarven_infra", "mine", "forge", "smelter", "dwarven"], 0.88, False),
            ("dw_imperial_great_border_wall", "Imperial Great Ridge Border Wall", "landmarks", ["set_dwarven_infra", "wall", "border", "fort", "great_wall"], 0.86, False),
            ("dw_pass_toll_checkpoint", "Mountain-Pass Toll Checkpoint Fort", "settlements", ["set_dwarven_infra", "toll", "gate", "fort", "pass", "caravan"], 0.88, False),
            ("dw_geothermal_steam_tower", "Dwarven Geothermal Brass Steam Tower", "landmarks", ["set_dwarven_infra", "dwarven", "steam", "magipunk", "tower"], 0.90, False),
            ("dw_river_sawmill_logflume", "River Lumber Sawmill & Log Flume", "settlements", ["set_dwarven_infra", "sawmill", "mill", "river", "timber"], 0.86, False),
            ("dw_frontier_star_fort_outpost", "Highland Frontier Star-Fort Outpost", "settlements", ["set_dwarven_infra", "fort", "outpost", "bastion", "military"], 0.88, False),
            ("dw_cliffside_funicular_lift", "Cliffside Funicular Cargo Lift Tower", "landmarks", ["set_dwarven_infra", "dwarven", "lift", "mine", "cliff"], 0.88, False),
        ],
    ),

    # ══════════════════════════════════════════════════════════════════════════
    # W5: DUNGEON ENTRANCES, RUINS, FEYWILD & VOLCANIC POIS (4x3x3 + 1x2x2 = 40)
    # ══════════════════════════════════════════════════════════════════════════
    (
        "ttrpg_wa_w5_pois_a_1795911197555.jpg", 3, 3, "pois",
        [
            ("poi_giant_skull_cavern", "Yawning Giant-Skull Crag Cavern", "landmarks", ["set_dungeon_entrances", "dungeon", "cave", "skull", "lair", "entrance"], 0.88, False),
            ("poi_volcanic_dragon_lair", "Bone-Ringed Volcanic Dragon Lair", "landmarks", ["set_dungeon_entrances", "dungeon", "dragon", "lair", "cave", "volcanic"], 0.88, False),
            ("poi_sunken_crypt_stairs", "Mossy Sunken Burial Crypt Stairs", "landmarks", ["set_dungeon_entrances", "dungeon", "crypt", "tomb", "entrance"], 0.86, False),
            ("poi_swamp_submerged_temple", "Submerged Swamp Marsh Temple Gate", "landmarks", ["set_dungeon_entrances", "dungeon", "swamp", "temple", "ruin"], 0.86, False),
            ("poi_iron_catacomb_grate", "Barred Brick Catacomb Tunnel Arch", "landmarks", ["set_dungeon_entrances", "dungeon", "sewer", "catacomb", "entrance"], 0.88, False),
            ("poi_spiral_dungeon_wellhead", "Crumbled Spiral-Stair Dungeon Well", "landmarks", ["set_dungeon_entrances", "dungeon", "well", "tower", "ruin"], 0.88, False),
            ("poi_gnarled_oak_portal_mouth", "Hollow Dead-Oak Shadow Portal", "landmarks", ["set_dungeon_entrances", "dungeon", "tree", "portal", "forest", "swamp"], 0.88, False),
            ("poi_collapsed_marble_vault", "Collapsed Marble Temple Vault Mouth", "landmarks", ["set_dungeon_entrances", "dungeon", "ruin", "temple", "vault"], 0.88, False),
            ("poi_coastal_smuggler_seacave", "Coastal Sea-Cave Smuggler Grotto", "landmarks", ["set_dungeon_entrances", "dungeon", "cave", "coast", "pirate", "maritime"], 0.86, False),
        ],
    ),
    (
        "ttrpg_wa_w5_pois_b_1795911179419.jpg", 3, 3, "pois",
        [
            ("poi_druid_megalith_ring", "Mossy Druid Megalith Trilithon Ring", "landmarks", ["set_dungeon_entrances", "megalith", "druid", "ruin", "stones", "altar"], 0.86, False),
            ("poi_ancient_kings_barrow", "Grassy Ancient King's Barrow Mound", "landmarks", ["set_dungeon_entrances", "barrow", "tomb", "crypt", "mound"], 0.86, False),
            ("poi_shattered_acropolis", "Shattered Marble Acropolis Colonnade", "landmarks", ["set_dungeon_entrances", "ruin", "temple", "marble", "ancient"], 0.88, False),
            ("poi_buried_titan_statue", "Half-Buried Broken Stone Titan", "landmarks", ["set_dungeon_entrances", "statue", "titan", "ruin", "ancient"], 0.88, False),
            ("poi_gothic_abbey_rose_ruin", "Ruined Gothic Abbey Rose-Window", "landmarks", ["set_dungeon_entrances", "ruin", "gothic", "abbey", "church"], 0.90, False),
            ("poi_overgrown_jungle_pyramid", "Overgrown Jungle Sandstone Pyramid", "landmarks", ["set_dungeon_entrances", "pyramid", "jungle", "temple", "ruin"], 0.88, False),
            ("poi_mossy_hill_ringfort", "Crumbling Mossy Hilltop Ring-Fort", "landmarks", ["set_dungeon_entrances", "ruin", "fort", "hill", "ancient"], 0.86, False),
            ("poi_battlefield_bone_cairn", "Bleached Battlefield Bone & Sword Cairn", "landmarks", ["set_dungeon_entrances", "battlefield", "bones", "war", "ruin"], 0.88, False),
            ("poi_sunken_stone_labyrinth", "Mossy Carved-Stone Labyrinth Plaza", "landmarks", ["set_dungeon_entrances", "labyrinth", "maze", "ruin", "ancient"], 0.84, False),
        ],
    ),
    (
        "ttrpg_wa_w5_pois_c_1795911182173.jpg", 3, 3, "pois",
        [
            ("poi_elven_world_tree_city", "Colossal Elven World-Tree Citadel", "settlements", ["set_fey_flora", "elven", "fey", "tree", "city", "forest"], 0.90, False),
            ("poi_fey_silver_moonwell", "Ivory-Arched Fey Silver Moonwell", "landmarks", ["set_fey_flora", "fey", "elven", "moonwell", "shrine", "magic"], 0.86, True),
            ("poi_fairy_ring_portal_arch", "Golden Fairy-Ring Stone Portal Arch", "landmarks", ["set_fey_flora", "fey", "mushroom", "portal", "magic", "forest"], 0.88, True),
            ("poi_living_willow_cathedral", "Woven Silver-Willow Living Pavilion", "landmarks", ["set_fey_flora", "fey", "elven", "tree", "temple", "forest"], 0.88, False),
            ("poi_floating_sylvan_skyisle", "Floating Sylvan Spire Sky-Island", "landmarks", ["set_fey_flora", "fey", "elven", "floating", "spire", "magic"], 0.82, False),
            ("poi_sacred_blossom_shrine", "Sacred Weeping Cherry-Blossom Shrine", "trees", ["set_fey_flora", "tree", "blossom", "shrine", "fey", "eastern"], 0.90, False),
            ("poi_sylvan_cascade_cliff", "Carved Sylvan Turquoise Waterfall", "landmarks", ["set_fey_flora", "waterfall", "fey", "cliff", "forest", "water"], 0.88, False),
            ("poi_stag_antler_forest_gate", "Mossy Stag-Antler Ivy Forest Gate", "landmarks", ["set_fey_flora", "fey", "gate", "arch", "druid", "forest"], 0.88, False),
            ("poi_druid_sundial_oracle", "Stone Hedge-Ring Druid Oracle Grove", "landmarks", ["set_fey_flora", "druid", "shrine", "sundial", "fey"], 0.86, False),
        ],
    ),
    (
        "ttrpg_wa_w5_pois_d_1795911188056.jpg", 3, 3, "pois",
        [
            ("poi_obsidian_volcano_citadel", "Obsidian Dark-Lord Volcano Citadel", "mountains", ["set_volcanic", "volcano", "obsidian", "castle", "fort", "infernal"], 0.88, False),
            ("poi_tectonic_lava_fissure", "Glowing Tectonic Lava Fissure Canyon", "mountains", ["set_volcanic", "volcano", "lava", "canyon", "chasm", "hazard"], 0.86, False),
            ("poi_floating_obsidian_monolith", "Levitating Violet-Obsidian Monolith", "landmarks", ["set_volcanic", "monolith", "obelisk", "arcane", "magic", "floating"], 0.88, True),
            ("poi_volcanic_sulfur_seastacks", "Smoking Volcanic Basalt Sea-Stacks", "mountains", ["set_volcanic", "volcano", "rock", "smoke", "maritime", "coast"], 0.88, False),
            ("poi_infernal_magma_cathedral", "Infernal Spiked Magma-Isle Cathedral", "settlements", ["set_volcanic", "infernal", "gothic", "lava", "castle", "volcano"], 0.88, False),
            ("poi_glacial_ice_citadel", "Glittering Glacial Ice-Crystal Citadel", "settlements", ["set_volcanic", "glacial", "ice", "arctic", "castle", "tundra"], 0.88, False),
            ("poi_sunken_desert_colossus", "Half-Buried Desert Pharaoh Colossus", "landmarks", ["set_volcanic", "desert", "statue", "ruin", "colossus", "sand"], 0.88, False),
            ("poi_hilltop_teleport_circle", "Elevated Runic Teleportation Plinth", "landmarks", ["set_volcanic", "portal", "teleport", "arcane", "rune", "magic"], 0.86, False),
            ("poi_obsidian_dragon_roost", "Scorched Obsidian Dragon-Roost Caldera", "mountains", ["set_volcanic", "dragon", "volcano", "mountain", "lair", "crag"], 0.88, False),
        ],
    ),
    (
        "ttrpg_wa_w5_pois_e_1795911184830.jpg", 2, 2, "pois",
        [
            ("poi_hero_vampire_crag_castle", "Cursed Gothic Vampire Crag Castle", "settlements", ["set_dungeon_entrances", "gothic", "vampire", "castle", "cliff", "hero"], 0.90, True),
            ("poi_hero_arcane_glass_spire", "Cracked Arcane-Glass Wizard Spire", "settlements", ["set_dungeon_entrances", "wizard", "spire", "arcane", "tower", "hero"], 0.92, False),
            ("poi_hero_hag_swamp_village", "Sunken Swamp Witch-Coven Village", "settlements", ["set_dungeon_entrances", "swamp", "hag", "witch", "village", "hero"], 0.88, False),
            ("poi_hero_obsidian_dragon_ziggurat", "Obsidian Dragon-Temple Ziggurat", "landmarks", ["set_volcanic", "dragon", "temple", "ziggurat", "obsidian", "hero"], 0.88, False),
        ],
    ),
]


def main() -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict[str, Any]] = manifest.get("assets", [])
    by_path: dict[str, int] = {a["path"]: i for i, a in enumerate(assets)}

    qa_buckets: dict[str, list[tuple[str, Image.Image]]] = {
        "city_a": [],
        "city_b": [],
        "underdark": [],
        "storms": [],
        "infra": [],
        "pois": [],
    }
    qa_styles: list[tuple[str, Image.Image]] = []
    style_sample_slugs = {
        "cw_open_market_square",
        "cm_gothic_flying_cathedral",
        "ud_drow_spider_citadel",
        "st_arcane_maelstrom_vortex",
        "dw_twin_statue_mountain_gate",
        "poi_giant_skull_cavern",
        "poi_elven_world_tree_city",
        "poi_hero_vampire_crag_castle",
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
        all_tags = list(dict.fromkeys(["world", "atlas", wgroup, "ttrpg_500", "cc0"] + tags))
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
            raise FileNotFoundError(f"Missing World Atlas source plate: {src}")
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

            norm_im = strip_white_bg_perimeter(crop, punch_interior_holes=punch, max_dim=max_dim)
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

    # Emit 7 dark-checkerboard QA contact sheets
    save_qa_sheet(qa_buckets["city_a"], SCRATCH_DIR / "qa_500_wa_1_city_a.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["city_b"], SCRATCH_DIR / "qa_500_wa_2_city_b.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["underdark"], SCRATCH_DIR / "qa_500_wa_3_underdark.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["storms"], SCRATCH_DIR / "qa_500_wa_4_storms.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["infra"], SCRATCH_DIR / "qa_500_wa_5_infra.png", cols=9, cw=168, ch=168)
    save_qa_sheet(qa_buckets["pois"], SCRATCH_DIR / "qa_500_wa_6_pois.png", cols=8, cw=176, ch=176)
    save_qa_sheet(qa_styles, SCRATCH_DIR / "qa_500_wa_7_styles.png", cols=6, cw=192, ch=192)

    print(
        f"Processed {unique_count} unique World Atlas icons -> {total_entries} Vault entries (3 styles)! "
        f"World Atlas manifest total = {len(assets)} assets."
    )


if __name__ == "__main__":
    main()
