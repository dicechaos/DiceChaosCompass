"""
Dice Chaos Compass — 500-Asset TTRPG Expansion (Role 3: Seamless Materials, Colorables & World Textures)

Generates 124 mathematically seamless 2x-supersampled painterly assets in strict Studio Harmony style:
  - 32 Seamless 512x512 Battlemap Terrains (`modular-suite-cc0/terrain/ttrpg_gaps/`)
  - 24 Seamless 512x128 Battlemap Smart Walls (`modular-suite-cc0/walls/ttrpg_gaps/`, incl. 3 `dd_red`)
  - 20 Seamless 512x128 Battlemap Paths (`modular-suite-cc0/paths/ttrpg_gaps/`, incl. 2 `dd_red`)
  - 16 Carve-Ready 256x128 Battlemap Portals (`modular-suite-cc0/portals/ttrpg_gaps/`, incl. 2 `dd_red`)
  - 16 Native `dd_red` Colorable TTRPG Props (`modular-suite-cc0/colorable/ttrpg_gaps/`)
  - 16 Seamless 512x512 World Atlas Paper, Realm & Ocean Textures (`world-atlas-cc0/textures/`)

Exports dark-checkerboard QA contact sheets + 2x2 terrain repeat sheets into scratch/ for visual inspection!
"""

from __future__ import annotations

import json
import math
import random
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw

from harmony_arch_generators import render_path, render_portal, render_wall
from harmony_art_engine import (
    DD_RED_BASE,
    DD_RED_DEEP,
    DD_RED_HI,
    INK,
    INK_DARK,
    INK_IRON,
    INK_MID,
    INK_WARM,
    MOD_DIR,
    apply_painterly_finish,
    blend_rgb,
    clamp8,
    dominant_hex,
    draw_beveled_rect,
    draw_stone_block,
    draw_wood_planks_box,
    fbm_periodic,
    new_hi,
    periodic_noise,
    save_qa_sheet,
    shade_rgb,
    upsert_manifest_entries,
    vary_rgb,
)

ARTIFACTS_SCRATCH = Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\0480803f-3e03-4bb2-804a-59d906e78757\scratch"
)
WORLD_DIR = Path("public/assets/world-atlas-cc0")
WORLD_TEX_DIR = WORLD_DIR / "textures"

TERR_DIR = MOD_DIR / "terrain" / "ttrpg_gaps"
WALL_DIR = MOD_DIR / "walls" / "ttrpg_gaps"
PATH_DIR = MOD_DIR / "paths" / "ttrpg_gaps"
PORT_DIR = MOD_DIR / "portals" / "ttrpg_gaps"
COL_DIR = MOD_DIR / "colorable" / "ttrpg_gaps"


# =============================================================================
# 1. BESPOKE SEAMLESS 512x512 BATTLEMAP TERRAINS (32 UNIQUE)
# =============================================================================
def render_gap_terrain(spec: dict[str, Any], seed: int) -> Image.Image:
    S = 512
    rng = random.Random(seed)
    kind = spec["kind"]
    base = spec["base"]
    alt = spec.get("alt", shade_rgb(base, 0.78)[:3])
    accent = spec.get("accent", (220, 184, 84))

    n1 = fbm_periodic(S, S, ((4, 4, 0.50), (10, 10, 0.30), (24, 24, 0.20)), seed=seed)
    n2 = fbm_periodic(S, S, ((16, 16, 0.55), (40, 40, 0.45)), seed=seed + 317)
    arr = np.zeros((S, S, 4), dtype=np.uint8)
    for c in range(3):
        v = base[c] * (1.0 - n1 * 0.46) + alt[c] * (n1 * 0.46) + (n2 - 0.5) * 28.0
        arr[:, :, c] = np.clip(v, 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255
    im = Image.fromarray(arr, "RGBA")
    d = ImageDraw.Draw(im)

    def wrap_draw(fn, x: float, y: float, margin: float = 48.0):
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                nx, ny = x + ox, y + oy
                if -margin <= nx <= S + margin and -margin <= ny <= S + margin:
                    fn(nx, ny)

    if kind == "mycelium":
        # Glowing Underdark fungal veins & tiny luminescent spore dots (periodic)
        for i in range(42):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            ang = rng.uniform(0, math.tau)
            pts = []
            cx, cy = px, py
            for _ in range(7):
                pts.append((cx, cy))
                ang += rng.uniform(-0.55, 0.55)
                cx += math.cos(ang) * 14
                cy += math.sin(ang) * 14
            for ox in (-S, 0, S):
                for oy in (-S, 0, S):
                    spts = [(x + ox, y + oy) for x, y in pts]
                    if any(-20 <= x <= S + 20 and -20 <= y <= S + 20 for x, y in spts):
                        d.line(spts, fill=blend_rgb(base, accent, 0.42), width=3)
                        d.line(spts, fill=blend_rgb(base, accent, 0.78), width=1)
        for _ in range(85):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            r = rng.uniform(2.5, 6.0)
            col = vary_rgb(accent, rng, 18)
            wrap_draw(
                lambda x, y, rr=r, cc=col: (
                    d.ellipse([x - rr * 1.6, y - rr * 1.6, x + rr * 1.6, y + rr * 1.6], fill=blend_rgb(base, cc, 0.35)),
                    d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(*cc, 255), outline=INK_MID, width=1),
                ),
                px, py, 20,
            )

    elif kind == "magma_cracks":
        # Cracked volcanic basalt slabs with glowing molten magma veins!
        n_cells = int(spec.get("cells", 26))
        pts_c = [(rng.uniform(0, S), rng.uniform(0, S)) for _ in range(n_cells)]
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
        d1 = np.full((S, S), 1e9, dtype=np.float32)
        d2 = np.full((S, S), 1e9, dtype=np.float32)
        for px, py in pts_c:
            dx = np.abs(xx - px)
            dx = np.minimum(dx, S - dx)
            dy = np.abs(yy - py)
            dy = np.minimum(dy, S - dy)
            dist = np.sqrt(dx * dx + dy * dy)
            swap = dist < d1
            d2 = np.where(swap, d1, np.minimum(d2, dist))
            d1 = np.where(swap, dist, d1)
        edge = d2 - d1
        glow_w = float(spec.get("glow_w", 9.0))
        hot = np.clip(1.0 - edge / glow_w, 0.0, 1.0) ** 1.5
        core = np.clip(1.0 - edge / (glow_w * 0.42), 0.0, 1.0) ** 1.8
        a_out = np.array(im, dtype=np.float32)
        hi = spec.get("hi", (255, 224, 92))
        for c in range(3):
            a_out[:, :, c] = (
                a_out[:, :, c] * (1.0 - hot * 0.92)
                + accent[c] * (hot * 0.92)
                + (hi[c] - accent[c]) * (core * 0.85)
            )
        im = Image.fromarray(np.clip(a_out, 0, 255).astype(np.uint8), "RGBA")

    elif kind == "astral_marble":
        # Ethereal dark-indigo starfield / gold-veined astral floor with subtle constellation geometry
        vein = np.abs(fbm_periodic(S, S, ((4, 4, 0.6), (12, 12, 0.4)), seed=seed + 71) - 0.5)
        gold_mask = np.clip(1.0 - vein / 0.038, 0.0, 1.0) ** 2.2
        a_out = np.array(im, dtype=np.float32)
        for c in range(3):
            a_out[:, :, c] = a_out[:, :, c] * (1.0 - gold_mask * 0.72) + accent[c] * (gold_mask * 0.72)
        im = Image.fromarray(np.clip(a_out, 0, 255).astype(np.uint8), "RGBA")
        d = ImageDraw.Draw(im)
        for _ in range(110):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            sr = rng.choice([1.2, 1.6, 2.4, 3.2])
            sc = accent if rng.random() < 0.35 else (238, 246, 255)
            wrap_draw(
                lambda x, y, r=sr, c=sc: d.ellipse([x - r, y - r, x + r, y + r], fill=(*c, 255)),
                px, py, 10,
            )
        if spec.get("tile_grid", True):
            step = 128
            for g in range(0, S, step):
                d.line([(g, 0), (g, S)], fill=blend_rgb(base, accent, 0.38), width=2)
                d.line([(0, g), (S, g)], fill=blend_rgb(base, accent, 0.38), width=2)

    elif kind == "flagstone_runic":
        # Periodic stone flagstones with optional dwarven bronze inlay, cracks, or moss
        rows, cols = int(spec.get("rows", 4)), int(spec.get("cols", 4))
        bw, bh = S // cols, S // rows
        moss = float(spec.get("moss", 0.0))
        runic = bool(spec.get("runic", False))
        checker = bool(spec.get("checker", False))
        for r in range(rows):
            off = 0 if checker else ((bw // 2) if r % 2 == 1 else 0)
            for c in range(-1, cols + 1):
                b_rng = random.Random(seed + r * 101 + (c % cols) * 31)
                col_blk = (alt if (r + c) % 2 == 1 else base) if checker else base
                x0, y0 = c * bw + off + 2, r * bh + 2
                x1, y1 = (c + 1) * bw + off - 2, (r + 1) * bh - 2
                draw_stone_block(d, x0, y0, x1, y1, col_blk, b_rng, ink_w=2, moss=moss, cracks=float(spec.get("cracks", 0.35)), radius=3)
                if runic:
                    d.rectangle([x0 + 7, y0 + 7, x1 - 7, y1 - 7], outline=blend_rgb(col_blk, accent, 0.72), width=2)
                    mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
                    d.polygon([(mx, my - 9), (mx + 9, my), (mx, my + 9), (mx - 9, my)], outline=(*accent, 255), width=2)

    elif kind == "treasure_coins":
        # Seamless dragon-hoard bed of glittering gold, silver & ruby coins!
        for _ in range(560):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            cr = rng.uniform(5.5, 9.5)
            roll = rng.random()
            if roll < 0.78:
                cc = vary_rgb((226, 178, 56), rng, 20)
            elif roll < 0.92:
                cc = vary_rgb((196, 204, 214), rng, 14)
            else:
                cc = rng.choice([(214, 48, 56), (44, 178, 126), (62, 138, 224)])
            hi = blend_rgb(cc, (255, 252, 220), 0.5)
            wrap_draw(
                lambda x, y, r=cr, c=cc, h=hi: (
                    d.ellipse([x - r, y - r, x + r, y + r], fill=(*c, 255), outline=INK_WARM, width=1),
                    d.arc([x - r * 0.65, y - r * 0.65, x + r * 0.65, y + r * 0.65], 200, 340, fill=h, width=2),
                ),
                px, py, 16,
            )

    elif kind == "ice_cracked":
        # Seamless blue glacial ice with crystalline fracture lines & snow frost pockets
        for _ in range(36):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            ang = rng.uniform(0, math.tau)
            pts = []
            cx, cy = px, py
            for _ in range(5):
                pts.append((cx, cy))
                ang += rng.uniform(-0.7, 0.7)
                cx += math.cos(ang) * rng.uniform(18, 34)
                cy += math.sin(ang) * rng.uniform(18, 34)
            for ox in (-S, 0, S):
                for oy in (-S, 0, S):
                    spts = [(x + ox, y + oy) for x, y in pts]
                    if any(-20 <= x <= S + 20 and -20 <= y <= S + 20 for x, y in spts):
                        d.line(spts, fill=blend_rgb(base, (44, 86, 126), 0.65), width=3)
                        d.line([(x - 1, y - 1) for x, y in spts], fill=(238, 250, 255, 255), width=1)

    elif kind == "bog_swamp":
        # Murky swamp peat with floating duckweed clusters, mossy tufts & murky ripples
        for _ in range(180):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            rx = rng.uniform(6, 18)
            ry = rng.uniform(4, 13)
            cc = vary_rgb(accent, rng, 18)
            wrap_draw(
                lambda x, y, a=rx, b=ry, c=cc: d.ellipse([x - a, y - b, x + a, y + b], fill=(*c, 255), outline=INK_MID, width=1),
                px, py, 24,
            )

    elif kind == "wood_siege":
        # Rough weathered siege timber decking planks (periodic!)
        planks = int(spec.get("planks", 8))
        ph = S // planks
        for r in range(planks):
            y0, y1 = r * ph, (r + 1) * ph
            col = vary_rgb(base, rng, 14)
            d.rectangle([0, y0, S, y1], fill=(*col, 255), outline=INK, width=2)
            for _ in range(5):
                gy = rng.randint(y0 + 5, y1 - 5)
                d.line([(0, gy), (S, gy)], fill=shade_rgb(col, 0.86), width=1)
            jx = (r * 137 + seed * 19) % S
            d.line([(jx, y0), (jx, y1)], fill=INK, width=2)
            for nx in (jx - 10, jx + 10):
                nxm = nx % S
                d.ellipse([nxm - 2, y0 + 8, nxm + 2, y0 + 12], fill=INK_IRON)
                d.ellipse([nxm - 2, y1 - 12, nxm + 2, y1 - 8], fill=INK_IRON)

    elif kind == "iron_grate":
        # Industrial / Dungeon rusted iron grating over dark abyss
        d.rectangle([0, 0, S, S], fill=(24, 22, 24, 255))
        step = 32
        for x in range(0, S, step):
            col = vary_rgb(base, rng, 12)
            d.rectangle([x, 0, x + 9, S], fill=(*col, 255), outline=INK, width=1)
        for y in range(0, S, step):
            col = vary_rgb(base, rng, 12)
            d.rectangle([0, y, S, y + 9], fill=(*col, 255), outline=INK, width=1)
            for x in range(0, S, step):
                d.ellipse([x + 2, y + 2, x + 7, y + 7], fill=(*accent, 255))

    elif kind == "organic_scatter":
        # Organic ash, sand, blossoms, coral, bones, mud trenches, rubble
        sub = spec.get("sub", "pebbles")
        count = int(spec.get("details", 130))
        for _ in range(count):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            r = rng.uniform(4, 13)
            cc = vary_rgb(accent if rng.random() < 0.3 else alt, rng, 18)
            if sub == "blossom":
                wrap_draw(
                    lambda x, y, rr=r, c=cc: d.ellipse([x - rr, y - rr * 0.7, x + rr, y + rr * 0.7], fill=(*c, 255), outline=INK_MID, width=1),
                    px, py, 20,
                )
            elif sub == "bones":
                ang = rng.uniform(0, math.tau)
                dx, dy = math.cos(ang) * r, math.sin(ang) * r
                wrap_draw(
                    lambda x, y, a=dx, b=dy, c=cc: d.line([(x - a, y - b), (x + a, y + b)], fill=(*c, 255), width=3),
                    px, py, 24,
                )
            elif sub == "rubble":
                wrap_draw(
                    lambda x, y, rr=r, c=cc: d.rounded_rectangle([x - rr, y - rr * 0.75, x + rr, y + rr * 0.75], radius=2, fill=(*c, 255), outline=INK, width=1),
                    px, py, 20,
                )
            else:
                wrap_draw(
                    lambda x, y, rr=r, c=cc: d.ellipse([x - rr, y - rr * 0.8, x + rr, y + rr * 0.8], fill=(*c, 255), outline=INK_MID, width=1),
                    px, py, 20,
                )

    return apply_painterly_finish(im, S, S, seed=seed, grain=4.2, periodic_xy=True, warm_bevel=False)


TERRAIN_SPECS: list[tuple[str, str, list[str], dict[str, Any]]] = [
    ("terr_underdark_mycelium", "Underdark Bioluminescent Mycelium Floor", ["terrain", "underdark", "fungal", "mushroom", "cave", "glow"], dict(kind="mycelium", base=(46, 40, 62), alt=(32, 28, 48), accent=(56, 212, 218))),
    ("terr_underdark_obsidian_cobble", "Underdark Drow Obsidian Flagstone", ["terrain", "underdark", "drow", "obsidian", "stone", "dungeon"], dict(kind="flagstone_runic", base=(52, 48, 66), alt=(38, 34, 52), accent=(168, 92, 232), runic=True, rows=4, cols=4)),
    ("terr_underdark_violet_spores", "Underdark Violet Fungal Spore Carpet", ["terrain", "underdark", "fungal", "violet", "cave"], dict(kind="mycelium", base=(58, 38, 68), alt=(38, 26, 48), accent=(214, 96, 224))),
    ("terr_magma_cracked_basalt", "Volcanic Magma-Cracked Basalt Floor", ["terrain", "volcanic", "lava", "magma", "basalt", "infernal"], dict(kind="magma_cracks", base=(48, 42, 42), alt=(30, 26, 28), accent=(238, 96, 24), hi=(255, 226, 96), glow_w=10.5, cells=24)),
    ("terr_cooling_lava_crust", "Cooling Ember-Veined Lava Crust", ["terrain", "volcanic", "lava", "magma", "ember", "cave"], dict(kind="magma_cracks", base=(58, 52, 52), alt=(38, 34, 34), accent=(216, 62, 24), hi=(252, 168, 58), glow_w=6.5, cells=32)),
    ("terr_scorched_ash_battlefield", "Scorched Volcanic Ash Battlefield", ["terrain", "volcanic", "ash", "siege", "battlefield", "ruin"], dict(kind="organic_scatter", sub="rubble", base=(78, 74, 72), alt=(56, 52, 52), accent=(116, 108, 104), details=120)),
    ("terr_muddy_war_trench", "Rain-Soaked Siege War-Trench Mud", ["terrain", "siege", "battlefield", "mud", "trench", "camp"], dict(kind="bog_swamp", base=(88, 66, 48), alt=(62, 46, 34), accent=(108, 84, 58))),
    ("terr_swamp_bog_duckweed", "Swamp Peat & Green Duckweed Marsh", ["terrain", "swamp", "bog", "bayou", "marsh", "mud"], dict(kind="bog_swamp", base=(58, 72, 46), alt=(42, 54, 36), accent=(96, 128, 62))),
    ("terr_sunken_swamp_moss", "Sunken Cypress Mossy Bog Ground", ["terrain", "swamp", "bog", "moss", "forest", "wilderness"], dict(kind="bog_swamp", base=(68, 86, 52), alt=(48, 64, 38), accent=(116, 146, 74))),
    ("terr_astral_starfield_marble", "Astral Starfield Indigo Marble", ["terrain", "astral", "planar", "celestial", "marble", "magic"], dict(kind="astral_marble", base=(28, 34, 64), alt=(18, 22, 46), accent=(232, 194, 88), tile_grid=True)),
    ("terr_ethereal_gold_slate", "Ethereal Gold-Veined Celestial Slate", ["terrain", "astral", "planar", "slate", "gold", "temple"], dict(kind="astral_marble", base=(54, 62, 88), alt=(38, 44, 66), accent=(122, 224, 244), tile_grid=False)),
    ("terr_dwarven_bronze_flagstone", "Dwarven Bronze-Inlaid Granite Hall", ["terrain", "dwarven", "forge", "granite", "bronze", "dungeon"], dict(kind="flagstone_runic", base=(116, 114, 118), alt=(94, 92, 98), accent=(206, 152, 68), runic=True, rows=4, cols=4)),
    ("terr_dwarven_runic_slate", "Dwarven Deep-Hold Dark Runic Slate", ["terrain", "dwarven", "rune", "slate", "dungeon", "forge"], dict(kind="flagstone_runic", base=(84, 88, 96), alt=(66, 70, 78), accent=(92, 206, 232), runic=True, rows=3, cols=3)),
    ("terr_dragon_hoard_coins", "Dragon Lair Scattered Gold-Coin Floor", ["terrain", "dragon", "hoard", "treasure", "gold", "lair"], dict(kind="treasure_coins", base=(128, 96, 44), alt=(92, 68, 32), accent=(236, 194, 72))),
    ("terr_gothic_cathedral_checker", "Gothic Black & Ivory Cathedral Marble", ["terrain", "gothic", "cathedral", "castle", "marble", "crypt"], dict(kind="flagstone_runic", base=(216, 212, 202), alt=(56, 54, 62), accent=(182, 148, 72), checker=True, rows=4, cols=4, cracks=0.18)),
    ("terr_crypt_bone_dust_slate", "Ancient Crypt Bone-Strewn Dark Slate", ["terrain", "gothic", "crypt", "necropolis", "bones", "dungeon"], dict(kind="organic_scatter", sub="bones", base=(74, 76, 82), alt=(54, 56, 62), accent=(214, 206, 186), details=110)),
    ("terr_elven_luminous_roots", "Feywild Luminous Silver-Root Meadow", ["terrain", "fey", "elven", "sylvan", "magic", "forest"], dict(kind="mycelium", base=(62, 98, 72), alt=(44, 76, 56), accent=(174, 242, 198))),
    ("terr_feywild_blossom_glade", "Feywild Enchanted Blossom Glade", ["terrain", "fey", "elven", "flower", "meadow", "forest"], dict(kind="organic_scatter", sub="blossom", base=(74, 118, 66), alt=(58, 98, 54), accent=(236, 152, 206), details=160)),
    ("terr_glacial_cracked_ice", "Glacial Cracked Deep-Blue Ice Sheet", ["terrain", "arctic", "ice", "glacier", "snow", "frozen"], dict(kind="ice_cracked", base=(146, 196, 224), alt=(108, 162, 198), accent=(232, 248, 255))),
    ("terr_frozen_permafrost_stone", "Frozen Frost-Rimed Permafrost Stone", ["terrain", "arctic", "snow", "stone", "tundra", "cave"], dict(kind="flagstone_runic", base=(138, 154, 168), alt=(112, 128, 144), accent=(224, 242, 252), rows=4, cols=4, cracks=0.55)),
    ("terr_desert_sandstone_mosaic", "Sun-Baked Desert Sandstone Mosaic", ["terrain", "desert", "sandstone", "pyramid", "tomb", "oasis"], dict(kind="flagstone_runic", base=(208, 178, 126), alt=(184, 148, 96), accent=(62, 156, 168), runic=True, rows=4, cols=4, cracks=0.35)),
    ("terr_sand_drifted_tomb", "Wind-Drifted Tomb Sandstone Flagstone", ["terrain", "desert", "tomb", "sand", "ruin", "pyramid"], dict(kind="flagstone_runic", base=(192, 162, 114), alt=(166, 134, 92), accent=(224, 198, 148), rows=3, cols=3, cracks=0.65)),
    ("terr_ancient_overgrown_courtyard", "Overgrown Mossy Ruined Courtyard", ["terrain", "ruin", "courtyard", "moss", "castle", "stone"], dict(kind="flagstone_runic", base=(126, 126, 118), alt=(102, 106, 98), accent=(82, 124, 62), rows=4, cols=4, moss=0.65, cracks=0.72)),
    ("terr_blood_arena_sand", "Gladiatorial Scarred Arena Sand", ["terrain", "arena", "siege", "sand", "battlefield", "combat"], dict(kind="organic_scatter", sub="pebbles", base=(194, 164, 114), alt=(168, 134, 88), accent=(136, 48, 42), details=110)),
    ("terr_timber_siege_decking", "Rough-Hewn Siege Tower Timber Deck", ["terrain", "siege", "wood", "timber", "fortress", "camp"], dict(kind="wood_siege", base=(134, 96, 62), alt=(104, 72, 44), planks=8)),
    ("terr_rusted_iron_grating", "Rusted Dungeon & Foundry Iron Grate", ["terrain", "dwarven", "forge", "dungeon", "iron", "grate"], dict(kind="iron_grate", base=(102, 82, 72), alt=(68, 56, 52), accent=(162, 92, 52))),
    ("terr_arcane_leyline_stone", "Arcane Leyline Glowing Runic Paving", ["terrain", "astral", "magic", "rune", "temple", "stone"], dict(kind="magma_cracks", base=(78, 82, 96), alt=(56, 60, 74), accent=(56, 196, 232), hi=(212, 248, 255), glow_w=7.0, cells=22)),
    ("terr_necropolis_grave_soil", "Damp Necropolis Graveyard Earth", ["terrain", "gothic", "crypt", "necropolis", "dirt", "graveyard"], dict(kind="organic_scatter", sub="rubble", base=(68, 64, 58), alt=(48, 46, 42), accent=(92, 96, 84), details=130)),
    ("terr_sulfur_volcanic_crust", "Sulfur-Stained Volcanic Caldera Crust", ["terrain", "volcanic", "sulfur", "infernal", "hazard", "stone"], dict(kind="magma_cracks", base=(96, 88, 62), alt=(68, 62, 46), accent=(214, 188, 46), hi=(248, 240, 128), glow_w=6.5, cells=28)),
    ("terr_coral_reef_shallows", "Sunken Turquoise Coral Reef Floor", ["terrain", "water", "ocean", "coral", "coast", "swamp"], dict(kind="organic_scatter", sub="blossom", base=(46, 128, 138), alt=(32, 98, 114), accent=(224, 126, 118), details=150)),
    ("terr_sunken_temple_mosaic", "Flooded Sunken Temple Jade Mosaic", ["terrain", "swamp", "temple", "ruin", "mosaic", "water"], dict(kind="flagstone_runic", base=(72, 112, 102), alt=(52, 86, 78), accent=(196, 168, 82), runic=True, rows=4, cols=4, moss=0.45)),
    ("terr_ruined_rubble_debris", "Shattered Masonry & Dungeon Rubble", ["terrain", "ruin", "rubble", "debris", "battlefield", "lair"], dict(kind="organic_scatter", sub="rubble", base=(112, 108, 102), alt=(84, 80, 76), accent=(148, 142, 132), details=180)),
]


# =============================================================================
# 2. 24 SEAMLESS 512x128 SMART VECTOR WALLS (INCL. 3 NATIVE DD_RED COLORABLES)
# =============================================================================
WALL_SPECS: list[tuple[str, str, list[str], dict[str, Any]]] = [
    ("wall_underdark_obsidian", "Underdark Carved Obsidian Wall", ["wall", "underdark", "drow", "obsidian", "dungeon"], dict(kind="ashlar", base=(54, 48, 72), trim=(132, 78, 186))),
    ("wall_underdark_fungal_rock", "Bioluminescent Fungal Cavern Rock Wall", ["wall", "underdark", "fungal", "cave", "rock"], dict(kind="cavern_rock", base=(64, 58, 82), moss=0.55)),
    ("wall_drow_spiked_iron", "Drow Spiked Dark-Iron Palisade Wall", ["wall", "underdark", "drow", "iron", "fence"], dict(kind="balustrade", base=(48, 44, 62), trim=(168, 92, 224))),
    ("wall_volcanic_magma_basalt", "Magma-Veined Volcanic Basalt Wall", ["wall", "volcanic", "lava", "basalt", "infernal"], dict(kind="cavern_rock", base=(56, 42, 42), cracks=0.75)),
    ("wall_infernal_iron_fence", "Infernal Black-Iron Spiked Fortress Fence", ["wall", "volcanic", "infernal", "iron", "fence"], dict(kind="balustrade", base=(46, 34, 36), trim=(226, 86, 34))),
    ("wall_dwarven_runic_granite", "Dwarven Carved Runic Granite Wall", ["wall", "dwarven", "granite", "rune", "fortress"], dict(kind="ashlar", base=(116, 114, 120), trim=(208, 156, 72))),
    ("wall_dwarven_bronze_vault", "Dwarven Riveted Bronze Vault Bulkhead", ["wall", "dwarven", "bronze", "forge", "vault"], dict(kind="bulkhead", base=(146, 102, 54), trim=(224, 182, 82))),
    ("wall_astral_gold_marble", "Astral Gold-Filigree Starlight Marble Wall", ["wall", "astral", "planar", "marble", "gold"], dict(kind="ashlar", base=(44, 52, 86), trim=(232, 194, 84))),
    ("wall_ethereal_crystal_barrier", "Ethereal Glowing Crystal Sanctum Wall", ["wall", "astral", "planar", "crystal", "glass"], dict(kind="glass_wall", base=(74, 188, 226), trim=(226, 196, 98))),
    ("wall_siege_log_palisade", "Siege Sharpened Timber Log Palisade", ["wall", "siege", "battlefield", "palisade", "wood", "camp"], dict(kind="palisade", base=(128, 88, 52), trim=(74, 52, 32))),
    ("wall_siege_gabion_barricade", "Siege Sandbag & Gabion Earth Barricade", ["wall", "siege", "battlefield", "barricade", "trench"], dict(kind="barricade", base=(166, 144, 106), trim=(112, 84, 54))),
    ("wall_swamp_cypress_piling", "Swamp Moss-Draped Cypress Timber Wall", ["wall", "swamp", "bog", "timber", "wood"], dict(kind="palisade", base=(88, 82, 62), trim=(74, 112, 54))),
    ("wall_swamp_woven_reed", "Bayou Woven Reed & Mud-Daub Fence", ["wall", "swamp", "bog", "fence", "village"], dict(kind="picket", base=(126, 114, 78), trim=(76, 68, 48))),
    ("wall_gothic_ribbed_buttress", "Gothic Ribbed Dark-Stone Buttress Wall", ["wall", "gothic", "castle", "cathedral", "stone"], dict(kind="ashlar", base=(88, 86, 96), trim=(142, 138, 148))),
    ("wall_catacomb_bone_ossuary", "Catacomb Stacked-Bone Ossuary Wall", ["wall", "gothic", "crypt", "necropolis", "bones"], dict(kind="brick", base=(194, 182, 156), trim=(92, 84, 74))),
    ("wall_elven_living_bark", "Feywild Elven Living-Bark & Vine Wall", ["wall", "fey", "elven", "forest", "hedge"], dict(kind="hedgerow", base=(68, 128, 76), trim=(208, 178, 124))),
    ("wall_glacial_solid_ice", "Glacial Carved Solid-Ice Fortress Wall", ["wall", "arctic", "ice", "glacier", "snow"], dict(kind="glass_wall", base=(158, 214, 238), trim=(226, 246, 255))),
    ("wall_crumbling_ruin_castle", "Crumbling Overgrown Castle Ruin Wall", ["wall", "ruin", "castle", "dungeon", "moss"], dict(kind="ruined_wall", base=(124, 122, 116), moss=0.6)),
    ("wall_collapsed_dungeon_rubble", "Collapsed Dungeon Stone Breach Wall", ["wall", "ruin", "rubble", "dungeon", "lair"], dict(kind="ruined_wall", base=(96, 94, 98), moss=0.15)),
    ("wall_pyramid_sandstone_relief", "Desert Pyramid Carved Sandstone Wall", ["wall", "desert", "pyramid", "sandstone", "tomb"], dict(kind="ashlar", base=(208, 174, 118), trim=(168, 128, 72))),
    ("wall_arena_timber_iron", "Arena Reinforced Timber & Iron Barrier", ["wall", "arena", "siege", "wood", "iron"], dict(kind="ship_hull", base=(122, 82, 48), trim=(72, 76, 84))),
    ("wall_colorable_runic_stone", "Colorable Runic Citadel Wall (Tintable)", ["wall", "colorable", "dd_red", "dwarven", "astral", "castle"], dict(kind="ashlar", base=DD_RED_BASE, trim=DD_RED_HI, colorable=True)),
    ("wall_colorable_war_pavilion", "Colorable Siege War-Pavilion Canvas Wall", ["wall", "colorable", "dd_red", "siege", "tent", "camp"], dict(kind="plaster_timber", base=DD_RED_BASE, trim=(112, 78, 46), colorable=True)),
    ("wall_colorable_castle_tapestry", "Colorable Royal Tapestry Banner Wall", ["wall", "colorable", "dd_red", "gothic", "castle", "noble"], dict(kind="tile_wall", base=DD_RED_BASE, trim=(218, 182, 76), colorable=True)),
]


# =============================================================================
# 3. 20 SEAMLESS 512x128 PATHS & TRACKS (INCL. 2 NATIVE DD_RED COLORABLES)
# =============================================================================
PATH_SPECS: list[tuple[str, str, list[str], dict[str, Any]]] = [
    ("path_swamp_cypress_boardwalk", "Swamp Mossy Cypress Plank Boardwalk", ["path", "swamp", "bog", "boardwalk", "wood"], dict(kind="wood_deck", base=(104, 92, 68), trim=(68, 92, 52), rails=False, planks=22, gap=4)),
    ("path_underdark_spore_trail", "Underdark Glowing Cyan Spore Trail", ["path", "underdark", "fungal", "glow", "cave"], dict(kind="cobble_lane", base=(58, 198, 206), bed_rgb=(42, 36, 58), stones=38)),
    ("path_drow_spiderweb_bridge", "Drow Woven Silk-Web Walkway", ["path", "underdark", "drow", "web", "bridge"], dict(kind="rope_fence", base=(216, 212, 224), trim=(126, 92, 168))),
    ("path_obsidian_lava_stones", "Obsidian Stepping-Stones Over Magma", ["path", "volcanic", "lava", "obsidian", "stepping"], dict(kind="cobble_lane", base=(54, 48, 52), bed=False, stepping=True, stones=14)),
    ("path_volcanic_magma_fissure", "Volcanic Glowing Magma Floor Fissure", ["path", "volcanic", "lava", "fissure", "crack", "hazard"], dict(kind="cracks_fissure", base=(242, 102, 28), trim=(54, 42, 40))),
    ("path_astral_starlight_ribbon", "Astral Gold-Trimmed Starlight Walkway", ["path", "astral", "planar", "magic", "runner"], dict(kind="runner_carpet", base=(38, 48, 96), accent=(232, 196, 86))),
    ("path_dwarven_runic_runner", "Dwarven Bronze-Inlaid Granite Runner", ["path", "dwarven", "rune", "stone", "forge"], dict(kind="curb_stone", base=(118, 116, 122), rows=2, cols=10, gutter=True)),
    ("path_dwarven_minecart_rail", "Dwarven Deep-Mine Iron Double Rail Track", ["path", "dwarven", "mine", "rail", "track"], dict(kind="rail_track", w=512, h=128, base=(134, 140, 148), trim=(112, 76, 46), ballast=True, ties=16)),
    ("path_siege_mud_wagon_ruts", "Siege Cannon & Supply Wagon Mud Ruts", ["path", "siege", "battlefield", "mud", "wagon", "road"], dict(kind="dirt_ruts", base=(96, 72, 48))),
    ("path_trench_timber_duckboards", "Battlefield Mud Trench Timber Duckboards", ["path", "siege", "trench", "wood", "boardwalk"], dict(kind="wood_deck", base=(122, 88, 56), trim=(74, 54, 36), rails=False, planks=26, gap=5)),
    ("path_ruined_broken_flagstones", "Ruined Cracked Temple Flagstone Trail", ["path", "ruin", "temple", "stone", "dungeon"], dict(kind="cobble_lane", base=(132, 130, 124), bed_rgb=(78, 84, 72), stones=28, moss=0.45)),
    ("path_blood_ichor_drag_trail", "Crimson Blood & Battle Drag Trail", ["path", "combat", "lair", "blood", "crypt", "hazard"], dict(kind="water_stream", base=(136, 26, 28), accent=(186, 48, 46))),
    ("path_glacial_ice_fissure", "Glacial Deep-Blue Ice Crevasse Crack", ["path", "arctic", "ice", "glacier", "crack", "hazard"], dict(kind="cracks_fissure", base=(88, 168, 218), trim=(226, 246, 255))),
    ("path_crypt_bone_strewn", "Catacomb Bone-Edged Stone Walkway", ["path", "gothic", "crypt", "bones", "dungeon"], dict(kind="curb_stone", base=(94, 92, 98), rows=2, cols=10, moss=0.1)),
    ("path_elven_mossy_stones", "Feywild Silver-Moss Stepping Stones", ["path", "fey", "elven", "stepping", "forest"], dict(kind="cobble_lane", base=(192, 198, 188), bed=False, stepping=True, stones=14, moss=0.7)),
    ("path_desert_caravan_tracks", "Desert Caravan Sand & Camel Trail", ["path", "desert", "sand", "caravan", "road"], dict(kind="dirt_ruts", base=(208, 178, 124))),
    ("path_magma_bronze_conduit", "Dwarven & Infernal Molten Conduit Pipe", ["path", "dwarven", "volcanic", "forge", "pipe"], dict(kind="conduit_pipe", base=(174, 114, 58), trim=(242, 124, 34))),
    ("path_arcane_leyline_crack", "Glowing Cyan Arcane Leyline Floor Rift", ["path", "astral", "magic", "leyline", "crack"], dict(kind="cracks_fissure", base=(56, 214, 242), trim=(42, 48, 72))),
    ("path_colorable_royal_carpet", "Colorable Royal Processional Runner", ["path", "colorable", "dd_red", "gothic", "castle", "carpet"], dict(kind="runner_carpet", base=DD_RED_BASE, accent=(226, 188, 78), colorable=True)),
    ("path_colorable_ritual_line", "Colorable Painted Arcane Ritual Line", ["path", "colorable", "dd_red", "astral", "ritual", "magic"], dict(kind="cracks_fissure", base=DD_RED_BASE, trim=(72, 66, 78), colorable=True)),
]


# =============================================================================
# 4. 16 CARVE-READY 256x128 PORTALS & DOORS (INCL. 2 NATIVE DD_RED COLORABLES)
# =============================================================================
PORTAL_SPECS: list[tuple[str, str, list[str], dict[str, Any]]] = [
    ("portal_dwarven_runic_vault", "Dwarven Colossal Runic Bronze Vault Door", ["portal", "door", "dwarven", "vault", "bronze"], dict(kind="door_vault", base=(128, 92, 54), trim=(226, 184, 82), glow=(255, 178, 64), jamb=(96, 94, 102), jamb_style="iron")),
    ("portal_drow_spider_gate", "Drow Obsidian & Spider-Filigree Iron Gate", ["portal", "gate", "underdark", "drow", "iron"], dict(kind="gate_iron", base=(44, 40, 58), trim=(168, 96, 232), jamb=(56, 50, 72))),
    ("portal_infernal_obsidian_door", "Infernal Spiked Obsidian Hellfire Door", ["portal", "door", "volcanic", "infernal", "obsidian"], dict(kind="door_double", base=(48, 36, 38), trim=(232, 92, 32), jamb=(62, 48, 48), gilded_frame=True)),
    ("portal_astral_rift_arch", "Astral Glowing Starlight Rift Archway", ["portal", "arch", "astral", "planar", "magic"], dict(kind="door_archway", base=(46, 56, 96), trim=(104, 218, 246), jamb=(214, 182, 88))),
    ("portal_gothic_stained_lancet", "Gothic Crimson & Gold Stained-Glass Window", ["portal", "window", "gothic", "cathedral", "glass"], dict(kind="window_stained", base=(168, 36, 52), trim=(224, 186, 78), jamb=(86, 84, 94))),
    ("portal_crypt_sliding_slab", "Crypt Heavy Carved Sliding Stone Slab", ["portal", "door", "gothic", "crypt", "secret"], dict(kind="door_single", base=(104, 102, 108), trim=(74, 74, 80), jamb=(86, 86, 92), planks=2)),
    ("portal_siege_gatehouse_portcullis", "Siege Fortified Timber & Iron Portcullis", ["portal", "gate", "siege", "castle", "fortress"], dict(kind="gate_iron", base=(74, 78, 86), trim=(132, 92, 54), jamb=(112, 108, 104))),
    ("portal_swamp_rickety_door", "Swamp Moss-Draped Rickety Plank Door", ["portal", "door", "swamp", "bog", "wood"], dict(kind="door_single", base=(96, 86, 62), trim=(64, 88, 52), jamb=(82, 74, 52), jamb_style="wood", planks=5)),
    ("portal_elven_silver_double", "Feywild Elven Silver-Leaf Double Door", ["portal", "door", "fey", "elven", "silver"], dict(kind="door_double", base=(212, 222, 206), trim=(172, 212, 224), jamb=(148, 178, 146), gilded_frame=True)),
    ("portal_dungeon_cell_bars", "Dungeon Rusted-Iron Prisoner Cell Gate", ["portal", "gate", "dungeon", "prison", "iron"], dict(kind="gate_iron", base=(88, 72, 64), trim=(132, 82, 54), jamb=(96, 94, 98))),
    ("portal_secret_bookcase_door", "Secret Rotating Library Bookcase Door", ["portal", "door", "secret", "library", "gothic"], dict(kind="door_bookcase", base=(108, 68, 42), trim=(186, 148, 68), jamb=(94, 60, 38))),
    ("portal_ruined_broken_frame", "Shattered Ruined Stone Archway Frame", ["portal", "arch", "ruin", "lair", "dungeon"], dict(kind="door_archway", base=(116, 114, 108), trim=(84, 96, 74), jamb=(102, 100, 96))),
    ("portal_glacial_ice_arch", "Glacial Carved Crystalline Ice Archway", ["portal", "arch", "arctic", "ice", "glacier"], dict(kind="door_archway", base=(146, 204, 232), trim=(226, 246, 255), jamb=(118, 176, 212))),
    ("portal_arena_beast_gate", "Gladiatorial Spiked-Iron Arena Beast Gate", ["portal", "gate", "arena", "siege", "iron"], dict(kind="gate_iron", base=(64, 68, 74), trim=(194, 146, 66), jamb=(152, 134, 102))),
    ("portal_colorable_castle_curtain", "Colorable Royal Banner-Draped Archway", ["portal", "curtain", "colorable", "dd_red", "gothic", "castle"], dict(kind="door_curtain", base=DD_RED_BASE, trim=(222, 184, 78), jamb=(128, 124, 118), colorable=True)),
    ("portal_colorable_guild_double", "Colorable Ornate Guildhall Double Door", ["portal", "door", "colorable", "dd_red", "dwarven", "noble"], dict(kind="door_double", base=DD_RED_BASE, trim=(224, 186, 78), jamb=(148, 142, 132), gilded_frame=True, colorable=True)),
]


# =============================================================================
# 5. 16 NATIVE DD_RED COLORABLE TTRPG PROPS (2x SUPERSAMPLED HAND-INKED)
# =============================================================================
def render_dd_red_prop(kind: str, w: int, h: int, seed: int) -> Image.Image:
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    W, H = w * 2, h * 2
    cx, cy = W // 2, H // 2
    WOOD = (128, 86, 52, 255)
    WOOD_DK = (88, 58, 34, 255)
    GOLD = (218, 178, 74, 255)
    IRON = (74, 78, 86, 255)
    R_BASE = (*DD_RED_BASE, 255)
    R_DEEP = (*DD_RED_DEEP, 255)
    R_HI = (*DD_RED_HI, 255)

    if kind == "war_pavilion":
        # Square pitched commander war tent seen from directly above
        pad = 36
        d.polygon([(pad, pad), (W - pad, pad), (cx, cy)], fill=R_HI, outline=INK, width=5)
        d.polygon([(W - pad, pad), (W - pad, H - pad), (cx, cy)], fill=R_BASE, outline=INK, width=5)
        d.polygon([(W - pad, H - pad), (pad, H - pad), (cx, cy)], fill=R_DEEP, outline=INK, width=5)
        d.polygon([(pad, H - pad), (pad, pad), (cx, cy)], fill=R_BASE, outline=INK, width=5)
        d.rectangle([pad + 22, pad + 22, W - pad - 22, H - pad - 22], outline=GOLD, width=5)
        for rx, ry in [(pad, pad), (W - pad, pad), (W - pad, H - pad), (pad, H - pad)]:
            d.line([(rx, ry), (rx + (18 if rx > cx else -18), ry + (18 if ry > cy else -18))], fill=WOOD_DK, width=5)
        d.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], fill=GOLD, outline=INK, width=5)

    elif kind == "war_standard":
        # Heraldic swallowtail war banner laid/mounted with brass finial pole
        d.rounded_rectangle([cx - 10, 26, cx + 10, H - 26], radius=6, fill=WOOD, outline=INK, width=5)
        d.polygon([(cx - 95, 58), (cx + 95, 58), (cx + 95, H - 56), (cx, H - 110), (cx - 95, H - 56)], fill=R_BASE, outline=INK, width=5)
        d.polygon([(cx - 72, 78), (cx + 72, 78), (cx + 72, H - 86), (cx, H - 130), (cx - 72, H - 86)], outline=GOLD, width=5)
        d.polygon([(cx, 130), (cx + 34, 180), (cx, 230), (cx - 34, 180)], fill=R_HI, outline=GOLD, width=4)
        d.rectangle([cx - 108, 48, cx + 108, 66], fill=GOLD, outline=INK, width=4)

    elif kind == "royal_throne":
        # Top-down ornate castle throne with colorable velvet cushion & gold-trimmed wood
        d.rounded_rectangle([54, 48, W - 54, H - 48], radius=24, fill=WOOD_DK, outline=INK, width=6)
        d.rounded_rectangle([76, 62, W - 76, 132], radius=14, fill=GOLD, outline=INK, width=5)
        d.rounded_rectangle([92, 132, W - 92, H - 72], radius=16, fill=R_BASE, outline=INK, width=5)
        d.rounded_rectangle([110, 150, W - 110, H - 90], radius=12, fill=R_HI, outline=R_DEEP, width=4)
        d.rounded_rectangle([58, 126, 98, H - 64], radius=10, fill=WOOD, outline=INK, width=5)
        d.rounded_rectangle([W - 98, 126, W - 58, H - 64], radius=10, fill=WOOD, outline=INK, width=5)

    elif kind == "ritual_carpet":
        # Circular ornate wizard ritual rug with geometric border
        r = min(W, H) // 2 - 28
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=R_DEEP, outline=INK, width=6)
        d.ellipse([cx - r + 18, cy - r + 18, cx + r - 18, cy + r - 18], fill=R_BASE, outline=GOLD, width=5)
        d.ellipse([cx - r + 48, cy - r + 48, cx + r - 48, cy + r - 48], fill=R_HI, outline=GOLD, width=4)
        for k in range(8):
            a = k * math.pi / 4
            d.line([(cx + math.cos(a) * 44, cy + math.sin(a) * 44), (cx + math.cos(a) * (r - 22), cy + math.sin(a) * (r - 22))], fill=GOLD, width=4)
        d.ellipse([cx - 38, cy - 38, cx + 38, cy + 38], fill=R_DEEP, outline=GOLD, width=5)

    elif kind == "canopy_bed":
        # Noble 4-poster canopy bed with colorable draped velvet top & gold tassels
        d.rounded_rectangle([40, 34, W - 40, H - 34], radius=18, fill=WOOD_DK, outline=INK, width=6)
        d.rounded_rectangle([58, 52, W - 58, H - 52], radius=14, fill=R_BASE, outline=INK, width=5)
        d.rounded_rectangle([84, 78, W - 84, H - 78], radius=10, fill=R_HI, outline=GOLD, width=5)
        for px, py in [(54, 48), (W - 54, 48), (54, H - 48), (W - 54, H - 48)]:
            d.ellipse([px - 18, py - 18, px + 18, py + 18], fill=GOLD, outline=INK, width=5)

    elif kind == "market_stall":
        # Striped merchant awning canopy roof (alternating dd_red stripes & cream stripes)
        pad = 34
        d.rounded_rectangle([pad, pad, W - pad, H - pad], radius=14, fill=WOOD_DK, outline=INK, width=6)
        stripes = 7
        sw = (W - 2 * pad - 16) / stripes
        for i in range(stripes):
            x0 = pad + 8 + i * sw
            x1 = x0 + sw
            col = R_BASE if i % 2 == 0 else (232, 224, 206, 255)
            d.rectangle([x0, pad + 8, x1, H - pad - 8], fill=col, outline=INK_MID, width=2)
        d.line([(pad + 8, cy), (W - pad - 8, cy)], fill=INK, width=5)
        d.rounded_rectangle([pad + 6, pad + 6, W - pad - 6, H - pad - 6], radius=10, outline=INK, width=5)

    elif kind == "arena_banner":
        # Long rectangular horizontal arena barricade cloth banner
        d.rounded_rectangle([24, cy - 72, W - 24, cy + 72], radius=14, fill=WOOD, outline=INK, width=6)
        d.rounded_rectangle([42, cy - 56, W - 42, cy + 56], radius=10, fill=R_BASE, outline=INK, width=5)
        d.rounded_rectangle([62, cy - 38, W - 62, cy + 38], radius=6, fill=R_HI, outline=GOLD, width=5)
        for sx in (cx - 110, cx, cx + 110):
            d.polygon([(sx, cy - 26), (sx + 24, cy), (sx, cy + 26), (sx - 24, cy)], fill=GOLD, outline=INK, width=3)

    elif kind == "clan_tapestry":
        # Dwarven angular geometric wall-to-floor woven tapestry runner
        d.rectangle([48, 28, W - 48, H - 28], fill=R_DEEP, outline=INK, width=6)
        d.rectangle([68, 48, W - 68, H - 48], fill=R_BASE, outline=GOLD, width=5)
        for y in range(88, H - 78, 84):
            d.polygon([(cx, y - 26), (cx + 52, y), (cx, y + 26), (cx - 52, y)], fill=R_HI, outline=GOLD, width=4)

    elif kind == "siege_shield_wall":
        # Three interlocking pavise war shields painted in dd_red heraldry
        for ox in (-132, 0, 132):
            sx = cx + ox
            d.rounded_rectangle([sx - 58, 70, sx + 58, H - 70], radius=16, fill=IRON, outline=INK, width=5)
            d.rounded_rectangle([sx - 46, 84, sx + 46, H - 84], radius=10, fill=R_BASE, outline=GOLD, width=4)
            d.line([(sx, 92), (sx, H - 92)], fill=R_HI, width=10)
            d.ellipse([sx - 18, cy - 18, sx + 18, cy + 18], fill=GOLD, outline=INK, width=4)

    elif kind == "bedroll_cluster":
        # Three fanned adventurers' camp bedrolls in colorable wool
        for dx, dy in [(-115, 22), (0, -28), (115, 22)]:
            bx, by = cx + dx, cy + dy
            d.rounded_rectangle([bx - 52, by - 96, bx + 52, by + 96], radius=18, fill=R_BASE, outline=INK, width=5)
            d.rounded_rectangle([bx - 42, by - 82, bx + 42, by - 28], radius=14, fill=(230, 222, 204, 255), outline=INK, width=4)
            d.rounded_rectangle([bx - 42, by - 16, bx + 42, by + 80], radius=12, fill=R_HI, outline=R_DEEP, width=4)

    elif kind == "arcane_circle":
        # Glowing tintable arcane summoning circle decal
        r = min(W, H) // 2 - 26
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=R_HI, width=12)
        d.ellipse([cx - r + 24, cy - r + 24, cx + r - 24, cy + r - 24], outline=R_BASE, width=6)
        pts = [(cx + math.cos(k * math.tau / 5 - math.pi / 2) * (r - 28), cy + math.sin(k * math.tau / 5 - math.pi / 2) * (r - 28)) for k in range(5)]
        star = [pts[0], pts[2], pts[4], pts[1], pts[3], pts[0]]
        d.line(star, fill=R_HI, width=9)
        d.ellipse([cx - 52, cy - 52, cx + 52, cy + 52], fill=R_DEEP, outline=R_HI, width=6)

    elif kind == "altar_cloth":
        # Stone sanctuary altar draped with a colorable ceremonial cloth & gold trim
        d.rounded_rectangle([38, 92, W - 38, H - 92], radius=14, fill=(142, 138, 134, 255), outline=INK, width=6)
        d.rounded_rectangle([88, 66, W - 88, H - 66], radius=10, fill=R_BASE, outline=INK, width=5)
        d.rounded_rectangle([106, 82, W - 106, H - 82], radius=6, fill=R_HI, outline=GOLD, width=5)
        d.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], fill=GOLD, outline=INK, width=4)

    elif kind == "elven_pavilion":
        # Octagonal elven silk pavilion canopy seen from above
        r = min(W, H) // 2 - 28
        pts = [(cx + math.cos(k * math.tau / 8) * r, cy + math.sin(k * math.tau / 8) * r) for k in range(8)]
        for k in range(8):
            p1, p2 = pts[k], pts[(k + 1) % 8]
            col = R_HI if k % 2 == 0 else R_BASE
            d.polygon([p1, p2, (cx, cy)], fill=col, outline=INK, width=4)
        d.polygon(pts, outline=GOLD, width=6)
        d.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], fill=GOLD, outline=INK, width=5)

    elif kind == "wagon_canopy":
        # Covered caravan wagon ribbed canvas roof seen directly from above
        d.rounded_rectangle([36, 82, W - 36, H - 82], radius=34, fill=WOOD_DK, outline=INK, width=6)
        d.rounded_rectangle([54, 96, W - 54, H - 96], radius=26, fill=R_BASE, outline=INK, width=5)
        for rx in range(110, W - 90, 68):
            d.line([(rx, 98), (rx, H - 98)], fill=R_DEEP, width=6)
            d.line([(rx + 5, 102), (rx + 5, H - 102)], fill=R_HI, width=4)
        d.line([(56, cy), (W - 56, cy)], fill=R_HI, width=10)

    elif kind == "jousting_tent":
        # Conical medieval tournament tent with alternating dd_red wedges
        r = min(W, H) // 2 - 28
        for k in range(12):
            a0 = k * math.tau / 12
            a1 = (k + 1) * math.tau / 12
            col = R_BASE if k % 2 == 0 else (234, 226, 208, 255)
            d.polygon([(cx, cy), (cx + math.cos(a0) * r, cy + math.sin(a0) * r), (cx + math.cos(a1) * r, cy + math.sin(a1) * r)], fill=col, outline=INK, width=3)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=INK, width=6)
        d.ellipse([cx - 24, cy - 24, cx + 24, cy + 24], fill=GOLD, outline=INK, width=5)

    else:  # dragon_drape
        # Wall/floor heraldic dragon-scale draped banner rug
        d.rounded_rectangle([42, 42, W - 42, H - 42], radius=16, fill=R_DEEP, outline=INK, width=6)
        d.rounded_rectangle([62, 62, W - 62, H - 62], radius=10, fill=R_BASE, outline=GOLD, width=5)
        for ry in range(100, H - 80, 48):
            for rx in range(100, W - 80, 56):
                ox = 28 if ((ry // 48) % 2 == 1) else 0
                d.arc([rx + ox - 24, ry - 18, rx + ox + 24, ry + 18], 0, 180, fill=R_HI, width=4)
        d.ellipse([cx - 46, cy - 46, cx + 46, cy + 46], fill=GOLD, outline=INK, width=5)
        d.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], fill=R_HI, outline=INK, width=3)

    return apply_painterly_finish(im, w, h, seed=seed, grain=3.2, warm_bevel=False)


COLORABLE_SPECS: list[tuple[str, str, str, int, int, bool, list[str]]] = [
    ("col_siege_war_pavilion", "Commander Siege War Pavilion (Colorable)", "war_pavilion", 340, 340, True, ["colorable", "dd_red", "siege", "tent", "camp", "military"]),
    ("col_heraldic_war_standard", "Heraldic Swallowtail War Standard (Colorable)", "war_standard", 240, 320, True, ["colorable", "dd_red", "siege", "banner", "heraldry", "castle"]),
    ("col_gothic_royal_throne", "Ornate Velvet Castle Throne (Colorable)", "royal_throne", 260, 260, True, ["colorable", "dd_red", "gothic", "castle", "throne", "noble"]),
    ("col_wizard_ritual_carpet", "Arcane Octagram Ritual Rug (Colorable)", "ritual_carpet", 340, 340, False, ["colorable", "dd_red", "astral", "magic", "rug", "ritual"]),
    ("col_noble_canopy_bed", "Noble Four-Poster Canopy Bed (Colorable)", "canopy_bed", 300, 340, True, ["colorable", "dd_red", "gothic", "castle", "bed", "bedroom"]),
    ("col_market_merchant_stall", "Striped Market Stall Awning (Colorable)", "market_stall", 340, 240, True, ["colorable", "dd_red", "market", "shop", "tent", "city"]),
    ("col_arena_barricade_banner", "Arena Tournament Rail Banner (Colorable)", "arena_banner", 340, 200, True, ["colorable", "dd_red", "arena", "siege", "banner"]),
    ("col_dwarven_clan_tapestry", "Dwarven Clan Runic Tapestry (Colorable)", "clan_tapestry", 240, 340, False, ["colorable", "dd_red", "dwarven", "rug", "banner", "forge"]),
    ("col_siege_pavise_shields", "Interlocking Siege Pavise Shield Wall (Colorable)", "siege_shield_wall", 340, 220, True, ["colorable", "dd_red", "siege", "shield", "barricade", "battlefield"]),
    ("col_adventurer_bedroll_trio", "Adventurer Camp Bedroll Trio (Colorable)", "bedroll_cluster", 320, 240, False, ["colorable", "dd_red", "camp", "bedroll", "travel", "siege"]),
    ("col_arcane_summoning_circle", "Glowing Arcane Summoning Circle (Colorable)", "arcane_circle", 340, 340, False, ["colorable", "dd_red", "astral", "magic", "ritual", "portal"]),
    ("col_sanctuary_altar_cloth", "Sanctuary Ceremonial Altar & Cloth (Colorable)", "altar_cloth", 320, 220, True, ["colorable", "dd_red", "temple", "gothic", "altar", "ritual"]),
    ("col_elven_silk_pavilion", "Elven Octagonal Silk Pavilion (Colorable)", "elven_pavilion", 340, 340, True, ["colorable", "dd_red", "fey", "elven", "tent", "camp"]),
    ("col_caravan_wagon_canopy", "Caravan Covered Wagon Canopy (Colorable)", "wagon_canopy", 360, 240, True, ["colorable", "dd_red", "wagon", "caravan", "siege", "vehicle"]),
    ("col_tournament_jousting_tent", "Conical Tournament Jousting Tent (Colorable)", "jousting_tent", 340, 340, True, ["colorable", "dd_red", "siege", "tent", "castle", "camp"]),
    ("col_dragon_heraldic_drape", "Dragon-Scale Heraldic Hall Rug (Colorable)", "dragon_drape", 300, 300, False, ["colorable", "dd_red", "dragon", "lair", "castle", "rug"]),
]


# =============================================================================
# 6. 16 SEAMLESS 512x512 WORLD ATLAS PAPER, REALM & OCEAN TEXTURES
# =============================================================================
def render_world_texture(
    light_rgb: tuple[int, int, int],
    dark_rgb: tuple[int, int, int],
    style: str,
    seed: int,
) -> Image.Image:
    S = 512
    n_lo = fbm_periodic(S, S, ((3, 3, 0.50), (7, 7, 0.30), (16, 16, 0.20)), seed=seed)
    n_hi = fbm_periodic(S, S, ((24, 24, 0.55), (64, 64, 0.45)), seed=seed + 509)
    t = np.clip(n_lo * 0.72 + n_hi * 0.28, 0.0, 1.0)
    arr = np.zeros((S, S, 4), dtype=np.uint8)
    for c in range(3):
        v = dark_rgb[c] + (light_rgb[c] - dark_rgb[c]) * t
        arr[:, :, c] = np.clip(v, 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255

    if style == "linen":
        yy, xx = np.mgrid[0:S, 0:S]
        weave = (np.sin(xx * math.tau / 6.0) * 4.5 + np.sin(yy * math.tau / 6.0) * 4.5)
        for c in range(3):
            arr[:, :, c] = np.clip(arr[:, :, c].astype(np.float32) + weave, 0, 255).astype(np.uint8)
    elif style == "waves":
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
        wave = np.sin(yy * math.tau / 28.0 + np.sin(xx * math.tau / 64.0) * 2.2) * 7.5
        for c in range(3):
            arr[:, :, c] = np.clip(arr[:, :, c].astype(np.float32) + wave, 0, 255).astype(np.uint8)
    elif style == "cracks":
        vein = np.abs(fbm_periodic(S, S, ((5, 5, 0.6), (14, 14, 0.4)), seed=seed + 91) - 0.5)
        crack = np.clip(1.0 - vein / 0.032, 0.0, 1.0) ** 2.0
        ember = (232, 92, 30)
        for c in range(3):
            arr[:, :, c] = np.clip(
                arr[:, :, c].astype(np.float32) * (1.0 - crack * 0.65) + ember[c] * (crack * 0.65),
                0, 255,
            ).astype(np.uint8)
    elif style == "stars":
        im_s = Image.fromarray(arr, "RGBA")
        ds = ImageDraw.Draw(im_s)
        rng = random.Random(seed + 77)
        for _ in range(140):
            x, y = rng.uniform(0, S), rng.uniform(0, S)
            r = rng.choice([1.0, 1.4, 2.0])
            col = (242, 224, 152, 255) if rng.random() < 0.3 else (228, 240, 255, 255)
            ds.ellipse([x - r, y - r, x + r, y + r], fill=col)
        return im_s
    elif style == "blueprint":
        im_b = Image.fromarray(arr, "RGBA")
        db = ImageDraw.Draw(im_b)
        for g in range(0, S, 32):
            col = blend_rgb(light_rgb, (255, 255, 255), 0.22)
            db.line([(g, 0), (g, S)], fill=col, width=1)
            db.line([(0, g), (S, g)], fill=col, width=1)
        return im_b

    return Image.fromarray(arr, "RGBA")


WORLD_TEX_SPECS: list[tuple[str, str, tuple[int, int, int], tuple[int, int, int], str, list[str]]] = [
    ("world_paper_underdark_slate", "Underdark Deep-Slate Cavern Vellum", (62, 58, 78), (34, 30, 48), "smooth", ["underdark", "cavern", "dark", "land"]),
    ("world_paper_biolum_cavern", "Bioluminescent Underdark Spore Vellum", (54, 72, 82), (28, 38, 48), "linen", ["underdark", "fungal", "bioluminescent", "land"]),
    ("world_paper_obsidian_ash", "Obsidian Caldera Ash Parchment", (78, 66, 62), (42, 34, 34), "cracks", ["volcanic", "obsidian", "ash", "land"]),
    ("world_paper_astral_starchart", "Astral Star-Chart Indigo Vellum", (42, 52, 88), (20, 26, 52), "stars", ["astral", "planar", "celestial", "land"]),
    ("world_paper_city_linen", "City Architect Drafting Linen Paper", (236, 228, 206), (204, 192, 166), "blueprint", ["city", "architect", "urban", "blueprint", "land"]),
    ("world_paper_cartographer_rag", "Antique Cartographer Rag Parchment", (228, 210, 174), (186, 158, 118), "linen", ["parchment", "vintage", "antique", "land"]),
    ("world_paper_glacier_ice", "Glacial Frost-Sheet Arctic Vellum", (222, 238, 246), (176, 204, 220), "smooth", ["arctic", "glacier", "snow", "land"]),
    ("world_paper_bayou_moss", "Bayou Moss-Stained Swamp Parchment", (184, 192, 154), (132, 144, 106), "linen", ["swamp", "bayou", "bog", "land"]),
    ("world_paper_fey_iridescent", "Feywild Iridescent Blossom Vellum", (226, 214, 228), (182, 168, 194), "smooth", ["fey", "elven", "arcane", "land"]),
    ("world_paper_imperial_gilded", "Imperial Gilded Vellum Chronicle", (238, 218, 168), (194, 164, 108), "linen", ["imperial", "royal", "gold", "land"]),
    ("world_paper_pirate_seachart", "Salt-Stained Pirate Sea-Chart Linen", (206, 182, 140), (154, 124, 84), "linen", ["pirate", "nautical", "vintage", "land"]),
    ("world_ocean_abyssal_trench", "Deep Abyssal Trench Dark Ocean", (46, 64, 82), (24, 36, 52), "waves", ["ocean", "abyssal", "deep", "sea"]),
    ("world_ocean_storm_northsea", "Stormy North-Sea Slate Ocean", (86, 104, 114), (52, 66, 76), "waves", ["ocean", "storm", "arctic", "sea"]),
    ("world_ocean_coral_turquoise", "Tropical Coral Turquoise Shallows", (118, 184, 186), (68, 134, 142), "waves", ["ocean", "tropical", "coral", "sea"]),
    ("world_ocean_magma_sea", "Volcanic Molten Magma Sea Crust", (84, 48, 42), (42, 24, 24), "cracks", ["ocean", "volcanic", "lava", "magma"]),
    ("world_ocean_subterranean_lake", "Underdark Subterranean Sunless Sea", (48, 72, 86), (26, 42, 54), "waves", ["ocean", "underdark", "cavern", "sea"]),
]


def main() -> None:
    ARTIFACTS_SCRATCH.mkdir(parents=True, exist_ok=True)
    for d in (TERR_DIR, WALL_DIR, PATH_DIR, PORT_DIR, COL_DIR, WORLD_TEX_DIR):
        d.mkdir(parents=True, exist_ok=True)

    mod_entries: list[dict[str, Any]] = []
    qa_terr: list[tuple[str, Image.Image]] = []
    qa_walls: list[tuple[str, Image.Image]] = []
    qa_paths: list[tuple[str, Image.Image]] = []
    qa_ports: list[tuple[str, Image.Image]] = []
    qa_cols: list[tuple[str, Image.Image]] = []
    qa_wtex: list[tuple[str, Image.Image]] = []

    # 1. 32 Battlemap Seamless Terrains
    for i, (slug, name, tags, spec) in enumerate(TERRAIN_SPECS):
        im = render_gap_terrain(spec, seed=5000 + i * 97)
        rel = f"terrain/ttrpg_gaps/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_terr.append((name[:22], im))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "terrain",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "normal",
            "defaultPpi": 256,
            "castsShadow": False,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    # 2. 24 Battlemap Seamless Smart Walls
    for i, (slug, name, tags, spec) in enumerate(WALL_SPECS):
        im = render_wall({**spec, "seed": 6000 + i * 89})
        rel = f"walls/ttrpg_gaps/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_walls.append((name[:22], im))
        is_col = bool(spec.get("colorable"))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "wall",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "dd_red" if is_col else "normal",
            "defaultPpi": 256,
            "castsShadow": True,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    # 3. 20 Battlemap Seamless Paths
    for i, (slug, name, tags, spec) in enumerate(PATH_SPECS):
        im = render_path({**spec, "seed": 7000 + i * 83})
        rel = f"paths/ttrpg_gaps/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_paths.append((name[:22], im))
        is_col = bool(spec.get("colorable"))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "path",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "dd_red" if is_col else "normal",
            "defaultPpi": 256,
            "castsShadow": False,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    # 4. 16 Carve-Ready Battlemap Portals
    for i, (slug, name, tags, spec) in enumerate(PORTAL_SPECS):
        im = render_portal({**spec, "seed": 8000 + i * 79})
        rel = f"portals/ttrpg_gaps/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_ports.append((name[:22], im))
        is_col = bool(spec.get("colorable"))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "portal",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "dd_red" if is_col else "normal",
            "defaultPpi": 256,
            "castsShadow": True,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    # 5. 16 Native dd_red Colorable TTRPG Props
    for i, (slug, name, kind, w, h, shadow, tags) in enumerate(COLORABLE_SPECS):
        im = render_dd_red_prop(kind, w, h, seed=9000 + i * 73)
        rel = f"colorable/ttrpg_gaps/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_cols.append((name[:22], im))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "object",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "dd_red",
            "defaultPpi": 180,
            "castsShadow": shadow,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    # Upsert Battlemap materials into modular-suite-cc0/manifest.json
    upsert_manifest_entries(MOD_DIR / "manifest.json", mod_entries)

    # 6. 16 Seamless World Atlas Paper, Realm & Ocean Textures
    world_manifest_path = WORLD_DIR / "manifest.json"
    world_data = json.loads(world_manifest_path.read_text(encoding="utf-8"))
    world_by_path = {a["path"]: i for i, a in enumerate(world_data["assets"])}
    for i, (slug, name, lrgb, drgb, style, tags) in enumerate(WORLD_TEX_SPECS):
        im = render_world_texture(lrgb, drgb, style, seed=9500 + i * 67)
        rel = f"textures/{slug}.png"
        im.save(WORLD_DIR / rel, "PNG", optimize=True)
        qa_wtex.append((name[:22], im))
        entry = {
            "path": rel,
            "displayName": name,
            "category": "terrain",
            "worldGroup": "textures",
            "tags": list(dict.fromkeys(["world", "atlas", "textures"] + tags + ["world_texture", "texture", "paper", "ttrpg_500", "cc0"])),
            "drawMode": "normal",
            "defaultPpi": 256,
            "castsShadow": False,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
            "anchorOffsetX": 0,
            "anchorOffsetY": 0,
        }
        if rel in world_by_path:
            world_data["assets"][world_by_path[rel]] = entry
        else:
            world_by_path[rel] = len(world_data["assets"])
            world_data["assets"].append(entry)
    if "assetCount" in world_data:
        world_data["assetCount"] = len(world_data["assets"])
    world_manifest_path.write_text(json.dumps(world_data, indent=2) + "\n", encoding="utf-8")

    # Emit dark-checkerboard QA Contact Sheets
    save_qa_sheet(qa_terr, ARTIFACTS_SCRATCH / "qa_500_bm_terrains.png", cols=8, cw=176, ch=176)
    save_qa_sheet(qa_walls, ARTIFACTS_SCRATCH / "qa_500_bm_walls.png", cols=4, cw=320, ch=112)
    save_qa_sheet(qa_paths, ARTIFACTS_SCRATCH / "qa_500_bm_paths.png", cols=4, cw=320, ch=112)
    save_qa_sheet(qa_ports, ARTIFACTS_SCRATCH / "qa_500_bm_portals.png", cols=4, cw=240, ch=136)
    save_qa_sheet(qa_cols, ARTIFACTS_SCRATCH / "qa_500_bm_colorables.png", cols=4, cw=200, ch=200)
    save_qa_sheet(qa_wtex, ARTIFACTS_SCRATCH / "qa_500_world_textures.png", cols=4, cw=200, ch=200)

    print(
        f"Generated 124 seamless/colorable assets! "
        f"Battlemap: {len(mod_entries)} (32 terr + 24 walls + 20 paths + 16 portals + 16 dd_red) | "
        f"World Textures: {len(WORLD_TEX_SPECS)}"
    )


if __name__ == "__main__":
    main()
