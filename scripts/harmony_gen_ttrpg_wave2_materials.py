#!/usr/bin/env python3
"""
Wave 2 — Harmony Seamless Materials, Portals, Native dd_red Colorables & World Textures Generator
for Dice Chaos Compass (124 Unique Assets):
  - 32 Battlemap 512x512 Seamless Terrains (modular-suite-cc0/terrain/ttrpg_wave2/)
  - 24 Battlemap 512x128 Seamless Smart Walls (incl. 4 dd_red colorables) (modular-suite-cc0/walls/ttrpg_wave2/)
  - 20 Battlemap 512x128 Seamless Paths (incl. 3 dd_red colorables) (modular-suite-cc0/paths/ttrpg_wave2/)
  - 16 Battlemap 256x128 Carve-Ready Portals (incl. 2 dd_red colorables) (modular-suite-cc0/portals/ttrpg_wave2/)
  - 16 Battlemap Native dd_red Colorable TTRPG Props (modular-suite-cc0/colorable/ttrpg_wave2/)
  - 16 World Atlas 512x512 Seamless Paper, Regional & Ocean Textures (world-atlas-cc0/textures/)

Upserts all entries into modular-suite-cc0/manifest.json & world-atlas-cc0/manifest.json
and emits 6 dark-checkerboard QA contact sheets in scratch/qa_w2_*.png.
"""

from __future__ import annotations

import json
import math
import pathlib
import random
from typing import Any

import numpy as np
from PIL import Image, ImageDraw

from harmony_arch_generators import render_path, render_portal, render_wall
from harmony_art_engine import (
    INK,
    INK_IRON,
    INK_MID,
    MOD_DIR,
    apply_painterly_finish,
    dominant_hex,
    fbm_periodic,
    new_hi,
    save_qa_sheet,
    shade_rgb,
    upsert_manifest_entries,
    vary_rgb,
)

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORLD_DIR = ROOT / "public" / "assets" / "world-atlas-cc0"
ARTIFACTS_SCRATCH = pathlib.Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\0480803f-3e03-4bb2-804a-59d906e78757\scratch"
)

DD_RED_BASE = (212, 34, 34)
DD_RED_DEEP = (158, 22, 22)
DD_RED_HI = (242, 76, 68)


def render_wave2_terrain(spec: dict[str, Any], seed: int) -> Image.Image:
    """Renders a mathematically periodic 512x512 hand-inked painterly terrain tile."""
    S = 512
    rng = random.Random(seed)
    kind = spec["kind"]
    base = spec["base"]
    alt = spec["alt"]
    accent = spec.get("accent", base)

    n1 = fbm_periodic(S, S, ((4, 4, 0.50), (8, 8, 0.30), (16, 16, 0.20)), seed=seed)
    n2 = fbm_periodic(S, S, ((12, 12, 0.55), (28, 28, 0.45)), seed=seed + 713)
    t = np.clip(n1 * 0.65 + n2 * 0.35, 0.0, 1.0)
    arr = np.zeros((S, S, 4), dtype=np.uint8)
    for c in range(3):
        arr[:, :, c] = np.clip(alt[c] + (base[c] - alt[c]) * t, 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255
    im = Image.fromarray(arr, "RGBA")
    d = ImageDraw.Draw(im)

    def wrap_draw(fn, x: float, y: float, margin: float = 48.0) -> None:
        xs = [x]
        if x < margin:
            xs.append(x + S)
        if x > S - margin:
            xs.append(x - S)
        ys = [y]
        if y < margin:
            ys.append(y + S)
        if y > S - margin:
            ys.append(y - S)
        for ox in xs:
            for oy in ys:
                fn(ox, oy)

    if kind == "snow_drifts":
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
        wave = np.sin((xx * 2 + yy) * math.tau / S * 2.0 + n1 * 4.5) * 0.5 + 0.5
        a = np.array(im, dtype=np.float32)
        for c in range(3):
            a[:, :, c] = np.clip(a[:, :, c] * (0.91 + 0.14 * wave), 0, 255)
        im = Image.fromarray(a.astype(np.uint8), "RGBA")
        d = ImageDraw.Draw(im)
        for _ in range(36):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            r = rng.uniform(2, 5)
            wrap_draw(lambda x, y, rr=r: d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(*accent, 210)), px, py, 12)

    elif kind == "ice_cracks":
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
        pts = [(rng.uniform(0, S), rng.uniform(0, S)) for _ in range(int(spec.get("cells", 18)))]
        d1 = np.full((S, S), 1e9, dtype=np.float32)
        d2 = np.full((S, S), 1e9, dtype=np.float32)
        for px, py in pts:
            dx = np.abs(xx - px)
            dx = np.minimum(dx, S - dx)
            dy = np.abs(yy - py)
            dy = np.minimum(dy, S - dy)
            dist = np.sqrt(dx * dx + dy * dy)
            closer = dist < d1
            d2 = np.where(closer, d1, np.minimum(d2, dist))
            d1 = np.where(closer, dist, d1)
        edge = d2 - d1
        a = np.array(im, dtype=np.float32)
        crack = np.clip(1.0 - edge / 4.2, 0.0, 1.0) ** 1.5
        hi = spec.get("hi", (238, 250, 255))
        for c in range(3):
            a[:, :, c] = np.clip(a[:, :, c] * (1.0 - crack * 0.45) + hi[c] * crack * 0.75, 0, 255)
        im = Image.fromarray(a.astype(np.uint8), "RGBA")

    elif kind == "wood_planks":
        planks = int(spec.get("planks", 8))
        ph = S // planks
        for r in range(planks):
            y0, y1 = r * ph, (r + 1) * ph
            col = vary_rgb(base, rng, 14)
            d.rectangle([0, y0, S, y1], fill=(*col, 255), outline=INK, width=2)
            for _ in range(6):
                gy = rng.randint(y0 + 4, y1 - 4)
                d.line([(0, gy), (S, gy)], fill=shade_rgb(col, 0.86), width=1)
            jx = (r * 157 + seed * 23) % S
            d.line([(jx, y0), (jx, y1)], fill=INK, width=2)
            for nx in (jx - 10, jx + 10):
                nxm = nx % S
                d.ellipse([nxm - 2, y0 + 7, nxm + 2, y0 + 11], fill=INK_IRON)
                d.ellipse([nxm - 2, y1 - 11, nxm + 2, y1 - 7], fill=INK_IRON)
            if spec.get("stains"):
                sx = rng.randint(24, S - 24)
                sy = (y0 + y1) // 2
                d.ellipse([sx - 18, sy - 10, sx + 18, sy + 10], fill=(*accent, 52))

    elif kind == "tatami":
        # Authentic periodic Eastern woven tatami mats with dark brocade borders
        cols, rows = 2, 4
        cw, ch = S // cols, S // rows
        for r in range(rows):
            for c in range(cols):
                x0, y0 = c * cw, r * ch
                x1, y1 = x0 + cw, y0 + ch
                col = vary_rgb(base, rng, 8)
                d.rectangle([x0, y0, x1, y1], fill=(*col, 255))
                # Fine rush weave lines
                for y in range(y0 + 4, y1 - 4, 4):
                    d.line([(x0 + 6, y), (x1 - 6, y)], fill=shade_rgb(col, 0.92), width=1)
                # Dark brocade border on top & bottom edges
                d.rectangle([x0, y0, x1, y0 + 9], fill=(*accent, 255), outline=INK, width=2)
                d.rectangle([x0, y1 - 9, x1, y1], fill=(*accent, 255), outline=INK, width=2)
                d.rectangle([x0, y0, x1, y1], outline=INK, width=2)

    elif kind == "zen_raked":
        # Periodic concentric / sinusoidal raked white-gravel zen grooves
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
        grooves = np.sin(yy * math.tau / 18.0 + np.sin(xx * math.tau / S * 2.0) * 1.4)
        a = np.array(im, dtype=np.float32)
        for c in range(3):
            a[:, :, c] = np.clip(a[:, :, c] + grooves * 16.0, 0, 255)
        im = Image.fromarray(a.astype(np.uint8), "RGBA")
        d = ImageDraw.Draw(im)
        for _ in range(95):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            r = rng.uniform(1.5, 3.2)
            wrap_draw(lambda x, y, rr=r: d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(*accent, 220)), px, py, 8)

    elif kind == "stone_blocks":
        rows = int(spec.get("rows", 4))
        cols = int(spec.get("cols", 4))
        rh, cw = S // rows, S // cols
        glyphs = bool(spec.get("glyphs", False))
        moss = float(spec.get("moss", 0.0))
        mosaic = bool(spec.get("mosaic", False))
        for r in range(rows):
            off = (cw // 2) if (r % 2 == 1 and not mosaic) else 0
            for c in range(-1, cols + 1):
                x0 = c * cw + off
                y0 = r * rh
                col = vary_rgb(base if (r + c) % 2 == 0 or not mosaic else alt, rng, 14)
                d.rectangle([x0 + 2, y0 + 2, x0 + cw - 2, y0 + rh - 2], fill=(*col, 255), outline=INK, width=3)
                d.rectangle([x0 + 6, y0 + 6, x0 + cw - 6, y0 + rh - 6], outline=shade_rgb(col, 1.14), width=2)
                if glyphs:
                    cx, cy = x0 + cw // 2, y0 + rh // 2
                    d.rectangle([x0 + 18, y0 + 18, x0 + cw - 18, y0 + rh - 18], outline=(*accent, 185), width=2)
                    d.polygon([(cx, cy - 12), (cx + 12, cy), (cx, cy + 12), (cx - 12, cy)], outline=(*accent, 210), width=2)
                if moss > 0 and rng.random() < moss:
                    mx = x0 + rng.randint(10, max(12, cw - 10))
                    my = y0 + rng.randint(4, 12)
                    d.ellipse([mx - 12, my - 6, mx + 12, my + 6], fill=(74, 114, 58, 220), outline=INK_MID, width=1)

    elif kind == "carpet_ornate":
        # Rich periodic geometric bazaar / palace carpet
        step = 64
        for y in range(0, S, step):
            for x in range(0, S, step):
                cx, cy = x + step // 2, y + step // 2
                d.polygon([(cx, y + 6), (x + step - 6, cy), (cx, y + step - 6), (x + 6, cy)], fill=(*alt, 255), outline=(*accent, 255), width=3)
                d.polygon([(cx, y + 18), (x + step - 18, cy), (cx, y + step - 18), (x + 18, cy)], fill=(*base, 255), outline=INK_MID, width=2)
                d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=(*accent, 255))

    elif kind == "clockwork_plates":
        # Riveted brass / copper clockwork airship deck plates with subtle gears
        step = 128
        for y in range(0, S, step):
            for x in range(0, S, step):
                col = vary_rgb(base, rng, 10)
                d.rectangle([x + 2, y + 2, x + step - 2, y + step - 2], fill=(*col, 255), outline=INK, width=3)
                d.rectangle([x + 10, y + 10, x + step - 10, y + step - 10], outline=(*accent, 190), width=2)
                for rx, ry in [(x + 14, y + 14), (x + step - 14, y + 14), (x + 14, y + step - 14), (x + step - 14, y + step - 14)]:
                    d.ellipse([rx - 4, ry - 4, rx + 4, ry + 4], fill=(*accent, 255), outline=INK, width=1)

    elif kind == "water_waves":
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
        wave = np.sin(yy * math.tau / 32.0 + np.sin(xx * math.tau / 64.0) * 1.8)
        crest = np.clip((wave - 0.65) * 2.8, 0.0, 1.0)
        a = np.array(im, dtype=np.float32)
        for c in range(3):
            a[:, :, c] = np.clip(a[:, :, c] * (1.0 - crest * 0.35) + accent[c] * crest * 0.65, 0, 255)
        im = Image.fromarray(a.astype(np.uint8), "RGBA")

    elif kind == "blueprint_grid":
        step = 32
        for x in range(0, S, step):
            w = 3 if x % 128 == 0 else 1
            d.line([(x, 0), (x, S)], fill=(*accent, 165 if w > 1 else 95), width=w)
        for y in range(0, S, step):
            w = 3 if y % 128 == 0 else 1
            d.line([(0, y), (S, y)], fill=(*accent, 165 if w > 1 else 95), width=w)

    elif kind == "organic_scatter":
        sub = spec.get("sub", "leaves")
        count = int(spec.get("details", 140))
        hi = spec.get("hi", accent)
        for _ in range(count):
            px, py = rng.uniform(0, S), rng.uniform(0, S)
            r = rng.uniform(5, 14)
            cc = vary_rgb(hi if rng.random() < 0.35 else accent, rng, 18)
            if sub == "pebbles":
                wrap_draw(lambda x, y, rr=r, c=cc: d.ellipse([x - rr, y - rr * 0.72, x + rr, y + rr * 0.72], fill=(*c, 255), outline=INK_MID, width=2), px, py, 20)
            elif sub == "coral":
                wrap_draw(lambda x, y, rr=r, c=cc: d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(*c, 225), outline=INK_MID, width=1), px, py, 20)
            elif sub == "fey_glow":
                wrap_draw(lambda x, y, rr=r * 0.55, c=cc: d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(*c, 235)), px, py, 16)
            else:
                wrap_draw(lambda x, y, rr=r, c=cc: d.ellipse([x - rr, y - rr * 0.62, x + rr, y + rr * 0.62], fill=(*c, 255), outline=INK_MID, width=1), px, py, 20)

    elif kind == "bamboo_mat":
        strips = 16
        sw = S // strips
        for c_i in range(strips):
            x0 = c_i * sw
            col = vary_rgb(base, rng, 12)
            d.rectangle([x0, 0, x0 + sw, S], fill=(*col, 255), outline=INK_MID, width=2)
            for node_y in range((c_i * 47) % 128, S, 128):
                d.line([(x0 + 2, node_y), (x0 + sw - 2, node_y)], fill=INK, width=3)

    return apply_painterly_finish(im, S, S, seed=seed, grain=4.0, periodic_xy=True, warm_bevel=False)


TERRAIN_SPECS: list[tuple[str, str, list[str], dict[str, Any]]] = [
    ("terr_w2_arctic_snowdrifts", "Arctic Wind-Sculpted Snowdrifts", ["terrain", "arctic", "snow", "winter", "tundra"], dict(kind="snow_drifts", base=(232, 240, 248), alt=(198, 214, 232), accent=(250, 254, 255))),
    ("terr_w2_glacial_blue_ice", "Glacial Cracked Deep-Blue Ice", ["terrain", "arctic", "ice", "glacier", "winter"], dict(kind="ice_cracks", base=(134, 192, 226), alt=(92, 152, 198), hi=(236, 250, 255), cells=20)),
    ("terr_w2_nordic_oak_planks", "Nordic Carved Longhall Oak Planks", ["terrain", "nordic", "viking", "wood", "tavern"], dict(kind="wood_planks", base=(132, 92, 58), alt=(104, 72, 44), planks=8)),
    ("terr_w2_jungle_moss_flags", "Jungle Temple Mossy Flagstones", ["terrain", "jungle", "pirate", "temple", "stone", "ruin"], dict(kind="stone_blocks", base=(118, 122, 108), alt=(96, 102, 88), moss=0.72, rows=4, cols=4)),
    ("terr_w2_tropical_white_sand", "Tropical White-Sand Cove Beach", ["terrain", "pirate", "tropical", "beach", "sand"], dict(kind="snow_drifts", base=(234, 216, 174), alt=(212, 190, 146), accent=(246, 236, 206))),
    ("terr_w2_coral_shallow_reef", "Turquoise Shallow Coral Reef Bed", ["terrain", "pirate", "coral", "water", "tropical", "ocean"], dict(kind="organic_scatter", sub="coral", base=(58, 172, 178), alt=(42, 144, 154), accent=(232, 118, 112), hi=(238, 196, 98), details=110)),
    ("terr_w2_eastern_tatami", "Eastern Woven Rush Tatami Mats", ["terrain", "eastern", "monastery", "tatami", "interior"], dict(kind="tatami", base=(198, 188, 134), alt=(176, 166, 114), accent=(56, 72, 62))),
    ("terr_w2_zen_raked_gravel", "Zen Monastery Raked White Gravel", ["terrain", "eastern", "zen", "garden", "gravel"], dict(kind="zen_raked", base=(216, 214, 206), alt=(192, 190, 182), accent=(142, 140, 134))),
    ("terr_w2_sakura_garden_stone", "Cherry-Blossom Garden Stone Paving", ["terrain", "eastern", "sakura", "blossom", "garden"], dict(kind="organic_scatter", sub="leaves", base=(136, 134, 130), alt=(114, 112, 108), accent=(242, 172, 192), hi=(252, 212, 224), details=145)),
    ("terr_w2_feywild_iridescent_moss", "Feywild Iridescent Luminous Moss", ["terrain", "feywild", "fey", "moss", "forest", "glow"], dict(kind="organic_scatter", sub="fey_glow", base=(68, 134, 108), alt=(48, 106, 86), accent=(168, 246, 222), hi=(236, 168, 242), details=150)),
    ("terr_w2_fey_crystal_paving", "Feywild Silver & Pastel Crystal Tile", ["terrain", "feywild", "fey", "crystal", "marble"], dict(kind="stone_blocks", base=(208, 214, 224), alt=(184, 196, 216), accent=(164, 216, 238), glyphs=True, rows=4, cols=4)),
    ("terr_w2_pharaoh_hieroglyph", "Pharaoh Sandstone Hieroglyph Floor", ["terrain", "desert", "pharaoh", "tomb", "pyramid", "sandstone"], dict(kind="stone_blocks", base=(214, 184, 128), alt=(188, 158, 104), accent=(198, 148, 54), glyphs=True, rows=4, cols=4)),
    ("terr_w2_bazaar_woven_carpet", "Desert Bazaar Crimson Geometric Rug", ["terrain", "desert", "bazaar", "carpet", "market"], dict(kind="carpet_ornate", base=(158, 44, 48), alt=(56, 78, 114), accent=(224, 184, 78))),
    ("terr_w2_tavern_ale_oak", "Ale-Stained Tavern Oak Floorboards", ["terrain", "tavern", "inn", "wood", "guild"], dict(kind="wood_planks", base=(118, 78, 46), alt=(92, 60, 36), accent=(62, 38, 18), planks=10, stains=True)),
    ("terr_w2_thieves_alley_cobble", "Damp Thieves' Guild Alley Cobbles", ["terrain", "tavern", "thieves", "alley", "cobble", "city"], dict(kind="organic_scatter", sub="pebbles", base=(88, 90, 96), alt=(62, 66, 72), accent=(114, 116, 120), hi=(96, 102, 92), details=165)),
    ("terr_w2_clockwork_brass_deck", "Riveted Brass Clockwork Airship Deck", ["terrain", "clockwork", "steampunk", "magipunk", "brass", "airship"], dict(kind="clockwork_plates", base=(164, 122, 66), alt=(134, 96, 48), accent=(224, 186, 92))),
    ("terr_w2_architect_blueprint", "Arcane Cartographer Blueprint Grid", ["terrain", "clockwork", "arcane", "blueprint", "study"], dict(kind="blueprint_grid", base=(38, 68, 112), alt=(28, 52, 92), accent=(182, 224, 250))),
    ("terr_w2_stormy_ocean_waves", "Stormy Deep-Indigo Ocean Waves", ["terrain", "pirate", "water", "ocean", "sea", "storm"], dict(kind="water_waves", base=(38, 74, 106), alt=(26, 52, 82), accent=(186, 218, 236))),
    ("terr_w2_clear_brook_pebbles", "Clear Forest Brook Smooth Pebbles", ["terrain", "water", "river", "pebbles", "wilderness"], dict(kind="organic_scatter", sub="pebbles", base=(88, 146, 154), alt=(64, 118, 126), accent=(148, 142, 128), hi=(118, 124, 116), details=160)),
    ("terr_w2_autumn_leaf_carpet", "Golden Autumn Fallen Leaf Carpet", ["terrain", "forest", "autumn", "leaves", "wilderness"], dict(kind="organic_scatter", sub="leaves", base=(116, 78, 44), alt=(88, 58, 32), accent=(212, 112, 38), hi=(234, 174, 48), details=190)),
    ("terr_w2_alkali_salt_flats", "Sun-Cracked White Alkali Salt Flats", ["terrain", "desert", "salt", "arid", "wasteland"], dict(kind="ice_cracks", base=(224, 218, 206), alt=(202, 194, 180), hi=(152, 142, 126), cells=28)),
    ("terr_w2_jade_palace_tile", "Polished Imperial Jade Palace Tile", ["terrain", "eastern", "jade", "palace", "temple"], dict(kind="stone_blocks", base=(68, 138, 108), alt=(52, 112, 88), accent=(224, 192, 96), glyphs=True, rows=4, cols=4)),
    ("terr_w2_gilded_sun_mosaic", "Gilded Sun-Temple Marble Mosaic", ["terrain", "desert", "temple", "mosaic", "gold", "palace"], dict(kind="stone_blocks", base=(226, 216, 196), alt=(188, 148, 66), mosaic=True, rows=8, cols=8)),
    ("terr_w2_red_lacquer_deck", "Polished Eastern Vermilion Lacquer Deck", ["terrain", "eastern", "lacquer", "wood", "palace"], dict(kind="wood_planks", base=(146, 42, 38), alt=(116, 32, 30), planks=8)),
    ("terr_w2_frost_tundra_grass", "Frost-Rimed Arctic Tundra Grass", ["terrain", "arctic", "tundra", "grass", "winter"], dict(kind="organic_scatter", sub="leaves", base=(128, 148, 136), alt=(96, 118, 110), accent=(222, 236, 246), hi=(164, 182, 168), details=140)),
    ("terr_w2_jungle_root_mud", "Dense Jungle Root-Tangled Mud", ["terrain", "jungle", "mud", "forest", "wilderness"], dict(kind="organic_scatter", sub="leaves", base=(86, 68, 46), alt=(62, 48, 34), accent=(72, 116, 54), hi=(108, 86, 56), details=150)),
    ("terr_w2_limestone_karst", "Pale Limestone Karst Cavern Floor", ["terrain", "cave", "limestone", "stone", "dungeon"], dict(kind="ice_cracks", base=(166, 162, 150), alt=(138, 134, 122), hi=(94, 90, 82), cells=22)),
    ("terr_w2_tropical_bamboo_mat", "Lashed Tropical Bamboo Floor Matting", ["terrain", "pirate", "jungle", "bamboo", "wood"], dict(kind="bamboo_mat", base=(176, 152, 96), alt=(148, 126, 76))),
    ("terr_w2_verdigris_copper", "Patina Verdigris Copper Vault Plates", ["terrain", "clockwork", "copper", "magipunk", "vault"], dict(kind="clockwork_plates", base=(88, 142, 132), alt=(66, 114, 106), accent=(188, 134, 78))),
    ("terr_w2_starlight_marble", "Fey Starlight Lavender Marble Tile", ["terrain", "feywild", "marble", "arcane", "palace"], dict(kind="stone_blocks", base=(196, 184, 214), alt=(168, 154, 192), accent=(238, 206, 116), glyphs=True, rows=4, cols=4)),
    ("terr_w2_crimson_velvet_hall", "Royal Crimson Velvet Carpet Floor", ["terrain", "tavern", "palace", "castle", "carpet"], dict(kind="carpet_ornate", base=(142, 30, 38), alt=(114, 22, 30), accent=(218, 178, 76))),
    ("terr_w2_weathered_adobe", "Weathered Sun-Baked Adobe Bricks", ["terrain", "desert", "adobe", "bazaar", "sandstone"], dict(kind="stone_blocks", base=(198, 154, 108), alt=(174, 132, 90), rows=6, cols=4)),
]


WALL_SPECS: list[tuple[str, str, list[str], dict[str, Any]]] = [
    ("wall_w2_glacial_ice_blocks", "Arctic Solid Glacial Ice Block Wall", ["wall", "arctic", "ice", "glacier", "winter"], dict(kind="glass_wall", base=(158, 214, 242), trim=(232, 248, 255))),
    ("wall_w2_nordic_stave_timber", "Nordic Carved Stave-Timber Wall", ["wall", "nordic", "viking", "wood", "timber"], dict(kind="ship_hull", base=(116, 78, 48), trim=(168, 132, 68))),
    ("wall_w2_mayan_jungle_stone", "Overgrown Mayan Carved Jungle Wall", ["wall", "jungle", "pirate", "temple", "stone"], dict(kind="ashlar", base=(126, 128, 114), trim=(76, 116, 62), moss=0.68)),
    ("wall_w2_bamboo_palm_palisade", "Tropical Lashed Bamboo Palisade", ["wall", "pirate", "jungle", "bamboo", "wood"], dict(kind="palisade", base=(168, 146, 92), trim=(112, 92, 52))),
    ("wall_w2_eastern_shoji_screen", "Eastern Paper Shoji Lattice Wall", ["wall", "eastern", "monastery", "shoji", "paper"], dict(kind="plaster_timber", base=(236, 228, 208), trim=(64, 44, 32))),
    ("wall_w2_eastern_lacquer_wall", "Eastern Vermilion Lacquer Temple Wall", ["wall", "eastern", "lacquer", "temple", "palace"], dict(kind="bulkhead", base=(156, 38, 34), trim=(226, 186, 82))),
    ("wall_w2_fey_rose_hedge", "Feywild Flowering Briar Rose Hedge", ["wall", "feywild", "fey", "hedge", "nature"], dict(kind="hedgerow", base=(68, 134, 82), trim=(236, 138, 178))),
    ("wall_w2_fey_silver_birch", "Feywild Silver-Bark Crystal Wall", ["wall", "feywild", "fey", "elven", "crystal"], dict(kind="ashlar", base=(216, 222, 226), trim=(168, 212, 232), moss=0.35)),
    ("wall_w2_pharaoh_hieroglyph", "Pharaoh Hieroglyph Sandstone Wall", ["wall", "desert", "pharaoh", "pyramid", "sandstone"], dict(kind="ashlar", base=(214, 182, 124), trim=(188, 142, 62))),
    ("wall_w2_clockwork_brass", "Clockwork Riveted Brass Bulkhead", ["wall", "clockwork", "steampunk", "magipunk", "brass"], dict(kind="bulkhead", base=(168, 126, 66), trim=(228, 192, 92))),
    ("wall_w2_tavern_halftimber", "Tavern Warm Half-Timber Plaster Wall", ["wall", "tavern", "inn", "plaster", "wood"], dict(kind="plaster_timber", base=(218, 204, 174), trim=(98, 64, 38))),
    ("wall_w2_frost_icicle_ridge", "Frost Cavern Jagged Ice Ridge Wall", ["wall", "arctic", "ice", "cave", "rock"], dict(kind="cavern_rock", base=(124, 168, 204), cracks=0.45)),
    ("wall_w2_living_coral_reef", "Tropical Living Coral Reef Barrier", ["wall", "pirate", "coral", "water", "cave"], dict(kind="cavern_rock", base=(186, 98, 102), moss=0.35)),
    ("wall_w2_bazaar_adobe_arcade", "Desert Bazaar Sun-Baked Adobe Wall", ["wall", "desert", "bazaar", "adobe", "sandstone"], dict(kind="brick", base=(198, 152, 106), trim=(154, 114, 72))),
    ("wall_w2_imperial_jade_wall", "Imperial Polished Jade Palace Wall", ["wall", "eastern", "jade", "palace", "stone"], dict(kind="tile_wall", base=(64, 136, 106), trim=(224, 188, 86))),
    ("wall_w2_charred_ruin_timber", "Charred Battlefield Timber Barricade", ["wall", "tactical", "battlefield", "ruin", "burned"], dict(kind="barricade", base=(78, 68, 62), trim=(48, 42, 38))),
    ("wall_w2_thieves_iron_grate", "Thieves' Guild Iron Cellar Grate Wall", ["wall", "tavern", "thieves", "iron", "fence"], dict(kind="balustrade", base=(68, 72, 80), trim=(182, 138, 68))),
    ("wall_w2_spice_crate_barrier", "Bazaar Stacked Timber Crate Barrier", ["wall", "desert", "pirate", "crates", "barricade"], dict(kind="barricade", base=(158, 114, 68), trim=(108, 74, 42))),
    ("wall_w2_verdigris_copper", "Copper-Patina Airship Hull Wall", ["wall", "clockwork", "airship", "copper", "steel"], dict(kind="bulkhead", base=(88, 144, 134), trim=(188, 136, 78))),
    ("wall_w2_sunken_mossy_ruin", "Sunken Jungle Ruined Stone Wall", ["wall", "jungle", "ruin", "stone", "moss"], dict(kind="ruined_wall", base=(118, 122, 108), moss=0.75)),
    ("wall_w2_colorable_guild_oak", "Colorable Guildhall Painted Wainscot Wall", ["wall", "colorable", "dd_red", "tavern", "guild"], dict(kind="plaster_timber", base=DD_RED_BASE, trim=(118, 78, 44), colorable=True)),
    ("wall_w2_colorable_velvet_drape", "Colorable Embroidered Velvet Curtain Wall", ["wall", "colorable", "dd_red", "palace", "feywild"], dict(kind="bulkhead", base=DD_RED_BASE, trim=(226, 186, 78), colorable=True)),
    ("wall_w2_colorable_eastern_silk", "Colorable Eastern Silk Partition Wall", ["wall", "colorable", "dd_red", "eastern", "palace"], dict(kind="tile_wall", base=DD_RED_BASE, trim=(224, 188, 82), colorable=True)),
    ("wall_w2_colorable_festival_wall", "Colorable Festival Timber & Cloth Wall", ["wall", "colorable", "dd_red", "bazaar", "camp"], dict(kind="ashlar", base=DD_RED_BASE, trim=DD_RED_HI, colorable=True)),
]


PATH_SPECS: list[tuple[str, str, list[str], dict[str, Any]]] = [
    ("path_w2_snow_boot_tracks", "Arctic Deep-Snow Boot & Sled Tracks", ["path", "arctic", "snow", "winter", "trail"], dict(kind="dirt_ruts", base=(216, 228, 240))),
    ("path_w2_frozen_ice_bridge", "Glacial Frosted Blue Ice Walkway", ["path", "arctic", "ice", "bridge", "glacier"], dict(kind="curb_stone", base=(152, 206, 236), rows=2, cols=8)),
    ("path_w2_jungle_rope_bridge", "Jungle Suspended Rope & Plank Bridge", ["path", "jungle", "pirate", "bridge", "wood"], dict(kind="wood_deck", base=(134, 96, 58), trim=(168, 146, 98), rails=True, planks=20, gap=6)),
    ("path_w2_mayan_temple_steps", "Mossy Carved Mayan Stone Temple Steps", ["path", "jungle", "temple", "stone", "stairs"], dict(kind="curb_stone", base=(132, 134, 120), rows=2, cols=10, moss=0.55)),
    ("path_w2_koi_stepping_stones", "Eastern Garden Pond Stepping Stones", ["path", "eastern", "garden", "stones", "water"], dict(kind="cobble_lane", base=(146, 148, 142), bed=False, stepping=True, stones=14, moss=0.4)),
    ("path_w2_sakura_gravel_walk", "Cherry-Blossom Petal Gravel Path", ["path", "eastern", "sakura", "garden", "gravel"], dict(kind="cobble_lane", base=(238, 184, 198), bed_rgb=(208, 204, 194), stones=32)),
    ("path_w2_fey_fairy_trail", "Feywild Luminous Fairy-Ring Trail", ["path", "feywild", "fey", "glow", "mushroom"], dict(kind="cobble_lane", base=(178, 242, 222), bed_rgb=(66, 118, 92), stones=34)),
    ("path_w2_desert_sandstone_walk", "Pharaoh Carved Sandstone Flagstone Path", ["path", "desert", "pharaoh", "sandstone", "road"], dict(kind="curb_stone", base=(212, 182, 126), rows=2, cols=10)),
    ("path_w2_bazaar_lantern_lane", "Desert Bazaar Rope & Lantern Walkway", ["path", "desert", "bazaar", "market", "rope"], dict(kind="rope_fence", base=(214, 174, 86), trim=(158, 48, 48))),
    ("path_w2_brass_steam_conduit", "Clockwork Brass Pressurized Steam Pipe", ["path", "clockwork", "steampunk", "magipunk", "pipe"], dict(kind="conduit_pipe", base=(186, 138, 68), trim=(112, 176, 192))),
    ("path_w2_thorny_briar_line", "Entangling Thorny Briar Vine Barrier", ["path", "tactical", "feywild", "vines", "hazard"], dict(kind="rope_fence", base=(68, 108, 56), trim=(126, 62, 68))),
    ("path_w2_thieves_gutter_lane", "Cobbled Thieves' Alley Drainage Gutter", ["path", "tavern", "thieves", "alley", "cobble"], dict(kind="curb_stone", base=(96, 98, 104), rows=2, cols=10, gutter=True)),
    ("path_w2_bamboo_beach_walk", "Tropical Lashed Bamboo Beach Walk", ["path", "pirate", "tropical", "bamboo", "boardwalk"], dict(kind="wood_deck", base=(178, 152, 94), trim=(136, 112, 66), rails=False, planks=24, gap=4)),
    ("path_w2_arctic_sled_runners", "Arctic Wooden Dog-Sled Twin Tracks", ["path", "arctic", "sled", "snow", "track"], dict(kind="rail_track", w=512, h=128, base=(164, 186, 206), trim=(128, 96, 64), ballast=False, ties=14)),
    ("path_w2_arcane_ward_line", "Glowing Arcane Violet Ward Boundary", ["path", "tactical", "arcane", "magic", "ward"], dict(kind="cracks_fissure", base=(176, 96, 246), trim=(64, 48, 92))),
    ("path_w2_clockwork_conveyor", "Clockwork Iron Slat Conveyor Track", ["path", "clockwork", "magipunk", "machinery", "track"], dict(kind="rail_track", w=512, h=128, base=(164, 128, 72), trim=(84, 88, 96), ballast=True, ties=18)),
    ("path_w2_shallow_creek_stream", "Sparkling Shallow Forest Brook Stream", ["path", "water", "river", "stream", "wilderness"], dict(kind="water_stream", base=(72, 156, 178), accent=(198, 236, 246))),
    ("path_w2_colorable_guild_rug", "Colorable Ornate Guildhall Runner Carpet", ["path", "colorable", "dd_red", "tavern", "guild", "carpet"], dict(kind="runner_carpet", base=DD_RED_BASE, accent=(224, 186, 78), colorable=True)),
    ("path_w2_colorable_silk_runner", "Colorable Eastern Silk Festival Runner", ["path", "colorable", "dd_red", "eastern", "bazaar", "carpet"], dict(kind="runner_carpet", base=DD_RED_BASE, accent=(238, 212, 134), colorable=True)),
    ("path_w2_colorable_ward_crack", "Colorable Painted Spell Boundary Line", ["path", "colorable", "dd_red", "tactical", "arcane", "magic"], dict(kind="cracks_fissure", base=DD_RED_BASE, trim=(64, 58, 70), colorable=True)),
]


PORTAL_SPECS: list[tuple[str, str, list[str], dict[str, Any]]] = [
    ("portal_w2_nordic_rune_gate", "Nordic Rune-Carved Oak Double Gate", ["portal", "door", "nordic", "viking", "wood"], dict(kind="door_double", base=(116, 78, 48), trim=(178, 146, 76), jamb=(94, 92, 98), gilded_frame=True)),
    ("portal_w2_glacial_ice_door", "Arctic Frost-Rimed Crystal Ice Door", ["portal", "door", "arctic", "ice", "glacier"], dict(kind="door_single", base=(158, 214, 242), trim=(226, 246, 255), jamb=(118, 168, 206), planks=3)),
    ("portal_w2_mayan_sliding_slab", "Jungle Temple Carved Stone Sliding Slab", ["portal", "door", "jungle", "temple", "secret"], dict(kind="door_single", base=(128, 130, 114), trim=(74, 108, 62), jamb=(106, 108, 96), planks=2)),
    ("portal_w2_eastern_shoji_door", "Eastern Paper Shoji Sliding Lattice Door", ["portal", "door", "eastern", "monastery", "shoji"], dict(kind="door_double", base=(236, 228, 206), trim=(74, 48, 34), jamb=(92, 58, 38))),
    ("portal_w2_vermilion_temple_door", "Eastern Vermilion Lacquer Double Doors", ["portal", "door", "eastern", "lacquer", "temple"], dict(kind="door_double", base=(156, 38, 34), trim=(226, 188, 82), jamb=(84, 48, 36), gilded_frame=True)),
    ("portal_w2_fey_vine_archway", "Feywild Woven Living-Branch Archway", ["portal", "arch", "feywild", "fey", "nature"], dict(kind="door_archway", base=(76, 136, 86), trim=(236, 152, 188), jamb=(188, 198, 184))),
    ("portal_w2_pharaoh_gold_seal", "Pharaoh Gilded Sandstone Tomb Seal", ["portal", "door", "desert", "pharaoh", "tomb"], dict(kind="door_vault", base=(212, 178, 114), trim=(232, 194, 78), glow=(255, 212, 96), jamb=(178, 146, 94), jamb_style="stone")),
    ("portal_w2_clockwork_iris_vault", "Clockwork Brass Iris Gear Vault Door", ["portal", "door", "clockwork", "vault", "brass"], dict(kind="door_vault", base=(164, 122, 64), trim=(226, 190, 92), glow=(106, 226, 242), jamb=(96, 102, 112), jamb_style="iron")),
    ("portal_w2_tavern_saloon_doors", "Tavern Swinging Half-Height Oak Doors", ["portal", "door", "tavern", "inn", "wood"], dict(kind="door_double", base=(134, 88, 52), trim=(178, 138, 66), jamb=(96, 62, 36))),
    ("portal_w2_secret_hearth_door", "Secret Rotating Stone Fireplace Passage", ["portal", "door", "tavern", "secret", "dungeon"], dict(kind="door_bookcase", base=(116, 74, 48), trim=(226, 124, 42), jamb=(98, 96, 102))),
    ("portal_w2_thieves_cellar_grate", "Thieves' Guild Iron Cellar Security Gate", ["portal", "gate", "tavern", "thieves", "iron"], dict(kind="gate_iron", base=(72, 76, 84), trim=(154, 112, 58), jamb=(98, 96, 100))),
    ("portal_w2_bamboo_jungle_gate", "Tropical Lashed Bamboo Village Gate", ["portal", "gate", "pirate", "jungle", "bamboo"], dict(kind="door_single", base=(172, 148, 92), trim=(126, 92, 52), jamb=(136, 112, 66), jamb_style="wood", planks=5)),
    ("portal_w2_bazaar_silk_curtain", "Desert Bazaar Jeweled Silk Curtain Arch", ["portal", "curtain", "desert", "bazaar", "market"], dict(kind="door_curtain", base=(58, 126, 148), trim=(226, 188, 78), jamb=(198, 162, 108))),
    ("portal_w2_airship_bulkhead", "Airship Steel Watertight Bulkhead Door", ["portal", "door", "clockwork", "airship", "steel"], dict(kind="door_vault", base=(88, 104, 116), trim=(194, 146, 68), glow=(118, 222, 236), jamb=(74, 82, 92), jamb_style="iron")),
    ("portal_w2_colorable_guild_door", "Colorable Heraldic Guildhall Double Doors", ["portal", "door", "colorable", "dd_red", "tavern", "guild"], dict(kind="door_double", base=DD_RED_BASE, trim=(224, 186, 78), jamb=(128, 124, 118), gilded_frame=True, colorable=True)),
    ("portal_w2_colorable_tent_flap", "Colorable Embroidered Pavilion Tent Flap", ["portal", "curtain", "colorable", "dd_red", "bazaar", "camp"], dict(kind="door_curtain", base=DD_RED_BASE, trim=(226, 190, 86), jamb=(124, 88, 52), colorable=True)),
]


def render_dd_red_prop_w2(kind: str, w: int, h: int, seed: int) -> Image.Image:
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

    if kind == "eastern_lantern_banner":
        d.rounded_rectangle([cx - 86, 28, cx + 86, H - 28], radius=16, fill=R_BASE, outline=INK, width=6)
        d.rounded_rectangle([cx - 66, 48, cx + 66, H - 48], radius=10, fill=R_HI, outline=GOLD, width=5)
        d.rectangle([cx - 98, 22, cx + 98, 44], fill=WOOD_DK, outline=INK, width=5)
        d.rectangle([cx - 98, H - 44, cx + 98, H - 22], fill=WOOD_DK, outline=INK, width=5)
        d.ellipse([cx - 32, cy - 32, cx + 32, cy + 32], fill=GOLD, outline=INK, width=5)

    elif kind == "nordic_shield_drape":
        d.rounded_rectangle([24, cy - 68, W - 24, cy + 68], radius=14, fill=WOOD_DK, outline=INK, width=6)
        d.rounded_rectangle([38, cy - 52, W - 38, cy + 52], radius=10, fill=R_BASE, outline=GOLD, width=5)
        for sx in (cx - 140, cx, cx + 140):
            d.ellipse([sx - 44, cy - 44, sx + 44, cy + 44], fill=R_HI, outline=INK, width=5)
            d.ellipse([sx - 14, cy - 14, sx + 14, cy + 14], fill=IRON, outline=INK, width=4)

    elif kind == "bazaar_silk_canopy":
        pad = 30
        d.rounded_rectangle([pad, pad, W - pad, H - pad], radius=24, fill=R_DEEP, outline=INK, width=6)
        d.rounded_rectangle([pad + 22, pad + 22, W - pad - 22, H - pad - 22], radius=16, fill=R_BASE, outline=GOLD, width=5)
        d.polygon([(cx, pad + 44), (W - pad - 44, cy), (cx, H - pad - 44), (pad + 44, cy)], fill=R_HI, outline=GOLD, width=5)
        d.ellipse([cx - 18, cy - 18, cx + 18, cy + 18], fill=GOLD, outline=INK, width=5)

    elif kind == "noble_carriage_roof":
        d.rounded_rectangle([34, 48, W - 34, H - 48], radius=28, fill=WOOD_DK, outline=INK, width=6)
        d.rounded_rectangle([58, 70, W - 58, H - 70], radius=20, fill=R_BASE, outline=GOLD, width=5)
        d.rounded_rectangle([94, 96, W - 94, H - 96], radius=12, fill=R_HI, outline=GOLD, width=4)
        for wx in (110, W - 110):
            d.rounded_rectangle([wx - 22, 24, wx + 22, 52], radius=6, fill=IRON, outline=INK, width=4)
            d.rounded_rectangle([wx - 22, H - 52, wx + 22, H - 24], radius=6, fill=IRON, outline=INK, width=4)

    elif kind == "wizard_tower_roof":
        r = min(W, H) // 2 - 26
        pts = [(cx + math.cos(k * math.tau / 10) * r, cy + math.sin(k * math.tau / 10) * r) for k in range(10)]
        for k in range(10):
            col = R_HI if k % 2 == 0 else R_BASE
            d.polygon([pts[k], pts[(k + 1) % 10], (cx, cy)], fill=col, outline=INK, width=5)
        d.polygon(pts, outline=GOLD, width=5)
        d.ellipse([cx - 24, cy - 24, cx + 24, cy + 24], fill=GOLD, outline=INK, width=5)

    elif kind == "guildhall_oct_rug":
        r = min(W, H) // 2 - 26
        pts = [(cx + math.cos(k * math.tau / 8 + math.pi / 8) * r, cy + math.sin(k * math.tau / 8 + math.pi / 8) * r) for k in range(8)]
        pts2 = [(cx + math.cos(k * math.tau / 8 + math.pi / 8) * (r - 28), cy + math.sin(k * math.tau / 8 + math.pi / 8) * (r - 28)) for k in range(8)]
        d.polygon(pts, fill=R_DEEP, outline=INK, width=6)
        d.polygon(pts2, fill=R_BASE, outline=GOLD, width=5)
        d.ellipse([cx - 56, cy - 56, cx + 56, cy + 56], fill=R_HI, outline=GOLD, width=5)

    elif kind == "arena_awning":
        pad = 28
        d.rounded_rectangle([pad, pad + 30, W - pad, H - pad - 30], radius=18, fill=R_DEEP, outline=INK, width=6)
        stripes = 6
        sw = (W - 2 * pad - 24) / stripes
        for i in range(stripes):
            x0 = pad + 12 + i * sw
            d.rectangle([x0, pad + 42, x0 + sw, H - pad - 42], fill=R_HI if i % 2 == 0 else R_BASE, outline=INK, width=3)
        d.rectangle([pad + 12, pad + 42, W - pad - 12, H - pad - 42], outline=GOLD, width=5)

    elif kind == "alchemist_draped_bench":
        d.rounded_rectangle([28, 62, W - 28, H - 62], radius=16, fill=WOOD_DK, outline=INK, width=6)
        d.rounded_rectangle([46, 78, W - 46, H - 78], radius=12, fill=R_BASE, outline=GOLD, width=5)
        d.rounded_rectangle([72, 98, W - 72, H - 98], radius=8, fill=R_HI, outline=R_DEEP, width=4)
        for bx in (120, cx, W - 120):
            d.ellipse([bx - 18, cy - 18, bx + 18, cy + 18], fill=GOLD, outline=INK, width=4)

    elif kind == "stepped_dais_carpet":
        d.rectangle([28, 28, W - 28, H - 28], fill=(134, 130, 124, 255), outline=INK, width=6)
        d.rectangle([52, 52, W - 52, H - 52], fill=R_DEEP, outline=INK, width=5)
        d.rectangle([76, 76, W - 76, H - 76], fill=R_BASE, outline=GOLD, width=5)
        d.rectangle([108, 108, W - 108, H - 108], fill=R_HI, outline=GOLD, width=4)

    elif kind == "festival_bunting_stage":
        d.rounded_rectangle([24, 34, W - 24, H - 34], radius=16, fill=WOOD, outline=INK, width=6)
        d.rounded_rectangle([48, 56, W - 48, H - 56], radius=12, fill=R_BASE, outline=GOLD, width=5)
        for x in range(74, W - 74, 58):
            d.polygon([(x - 22, 56), (x + 22, 56), (x, 104)], fill=R_HI, outline=INK, width=4)
            d.polygon([(x - 22, H - 56), (x + 22, H - 56), (x, H - 104)], fill=R_HI, outline=INK, width=4)

    elif kind == "tavern_booth_cushions":
        d.rounded_rectangle([28, 36, W - 28, H - 36], radius=22, fill=WOOD_DK, outline=INK, width=6)
        d.rounded_rectangle([48, 54, W - 48, 140], radius=14, fill=R_BASE, outline=INK, width=5)
        d.rounded_rectangle([48, H - 140, W - 48, H - 54], radius=14, fill=R_BASE, outline=INK, width=5)
        d.rounded_rectangle([94, 152, W - 94, H - 152], radius=10, fill=WOOD, outline=INK, width=5)

    elif kind == "furled_ship_sail":
        d.rounded_rectangle([24, cy - 18, W - 24, cy + 18], radius=10, fill=WOOD_DK, outline=INK, width=6)
        d.rounded_rectangle([54, cy - 52, W - 54, cy + 52], radius=26, fill=R_BASE, outline=INK, width=6)
        d.rounded_rectangle([68, cy - 34, W - 68, cy + 34], radius=18, fill=R_HI, outline=R_DEEP, width=4)
        for rx in (120, cx - 70, cx + 70, W - 120):
            d.rectangle([rx - 8, cy - 54, rx + 8, cy + 54], fill=GOLD, outline=INK, width=4)

    elif kind == "jousting_pavilion":
        d.rounded_rectangle([32, 46, W - 32, H - 46], radius=24, fill=R_DEEP, outline=INK, width=6)
        d.polygon([(32, 46), (W - 32, 46), (cx, cy)], fill=R_HI, outline=INK, width=5)
        d.polygon([(32, H - 46), (W - 32, H - 46), (cx, cy)], fill=R_BASE, outline=INK, width=5)
        d.rectangle([62, 74, W - 62, H - 74], outline=GOLD, width=5)
        d.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], fill=GOLD, outline=INK, width=5)

    elif kind == "pirate_captain_flag":
        d.rounded_rectangle([26, 48, W - 26, H - 48], radius=12, fill=R_DEEP, outline=INK, width=6)
        d.rounded_rectangle([46, 68, W - 46, H - 68], radius=8, fill=R_BASE, outline=GOLD, width=5)
        d.line([(cx - 56, cy - 42), (cx + 56, cy + 42)], fill=GOLD, width=10)
        d.line([(cx + 56, cy - 42), (cx - 56, cy + 42)], fill=GOLD, width=10)
        d.ellipse([cx - 34, cy - 34, cx + 34, cy + 34], fill=R_HI, outline=GOLD, width=5)

    elif kind == "ceremonial_altar_canopy":
        pad = 36
        d.rounded_rectangle([pad, pad, W - pad, H - pad], radius=20, fill=R_BASE, outline=INK, width=6)
        d.rounded_rectangle([pad + 26, pad + 26, W - pad - 26, H - pad - 26], radius=12, fill=R_HI, outline=GOLD, width=5)
        for px, py in [(pad + 14, pad + 14), (W - pad - 14, pad + 14), (pad + 14, H - pad - 14), (W - pad - 14, H - pad - 14)]:
            d.ellipse([px - 18, py - 18, px + 18, py + 18], fill=GOLD, outline=INK, width=5)
        d.ellipse([cx - 42, cy - 42, cx + 42, cy + 42], fill=R_DEEP, outline=GOLD, width=5)

    else:  # grand_banquet_runner
        d.rounded_rectangle([24, cy - 64, W - 24, cy + 64], radius=12, fill=R_DEEP, outline=INK, width=6)
        d.rounded_rectangle([40, cy - 48, W - 40, cy + 48], radius=8, fill=R_BASE, outline=GOLD, width=5)
        for dx in (110, cx - 80, cx + 80, W - 110):
            d.polygon([(dx, cy - 28), (dx + 28, cy), (dx, cy + 28), (dx - 28, cy)], fill=R_HI, outline=GOLD, width=4)

    return apply_painterly_finish(im, w, h, seed=seed, grain=3.2, warm_bevel=True)


COLORABLE_SPECS: list[tuple[str, str, str, int, int, bool, list[str]]] = [
    ("col_w2_eastern_banner", "Colorable Eastern Temple Lantern Banner", "eastern_lantern_banner", 224, 384, True, ["colorable", "dd_red", "eastern", "banner", "temple"]),
    ("col_w2_nordic_shield_drape", "Colorable Nordic Shield-Row Hall Drape", "nordic_shield_drape", 384, 192, True, ["colorable", "dd_red", "nordic", "viking", "shield"]),
    ("col_w2_bazaar_silk_canopy", "Colorable Desert Bazaar Silk Canopy", "bazaar_silk_canopy", 320, 320, True, ["colorable", "dd_red", "desert", "bazaar", "tent"]),
    ("col_w2_noble_carriage_roof", "Colorable Noble Coach Carriage Roof", "noble_carriage_roof", 384, 240, True, ["colorable", "dd_red", "city", "carriage", "vehicle"]),
    ("col_w2_wizard_tower_roof", "Colorable Wizard Conical Tower Roof", "wizard_tower_roof", 352, 352, True, ["colorable", "dd_red", "arcane", "roof", "tower"]),
    ("col_w2_guildhall_oct_rug", "Colorable Octagonal Guildhall Crest Rug", "guildhall_oct_rug", 320, 320, False, ["colorable", "dd_red", "tavern", "guild", "rug"]),
    ("col_w2_arena_awning", "Colorable Striped Gladiator Arena Awning", "arena_awning", 352, 256, True, ["colorable", "dd_red", "arena", "bazaar", "awning"]),
    ("col_w2_alchemist_bench", "Colorable Alchemist Draped Cloth Bench", "alchemist_draped_bench", 352, 208, True, ["colorable", "dd_red", "clockwork", "alchemy", "table"]),
    ("col_w2_stepped_dais_carpet", "Colorable Stepped Royal Dais Carpet", "stepped_dais_carpet", 320, 320, False, ["colorable", "dd_red", "palace", "throne", "carpet"]),
    ("col_w2_festival_stage", "Colorable Festival Bunting Timber Stage", "festival_bunting_stage", 384, 256, True, ["colorable", "dd_red", "tavern", "festival", "stage"]),
    ("col_w2_tavern_booth", "Colorable Tavern Cushioned Booth Table", "tavern_booth_cushions", 320, 288, True, ["colorable", "dd_red", "tavern", "inn", "furniture"]),
    ("col_w2_furled_ship_sail", "Colorable Furled Galleon Yardarm Sail", "furled_ship_sail", 384, 176, True, ["colorable", "dd_red", "pirate", "ship", "sail"]),
    ("col_w2_jousting_pavilion", "Colorable Tournament Heraldic Pavilion", "jousting_pavilion", 352, 288, True, ["colorable", "dd_red", "tournament", "tent", "camp"]),
    ("col_w2_pirate_flag", "Colorable Pirate Crossed-Saber Standard", "pirate_captain_flag", 320, 224, True, ["colorable", "dd_red", "pirate", "banner", "flag"]),
    ("col_w2_ceremonial_canopy", "Colorable Ceremonial Four-Post Canopy", "ceremonial_altar_canopy", 320, 320, True, ["colorable", "dd_red", "temple", "feywild", "altar"]),
    ("col_w2_banquet_runner", "Colorable Grand Banquet Table Runner", "grand_banquet_runner", 384, 176, False, ["colorable", "dd_red", "tavern", "banquet", "carpet"]),
]


def render_world_texture_w2(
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
        arr[:, :, c] = np.clip(dark_rgb[c] + (light_rgb[c] - dark_rgb[c]) * t, 0, 255).astype(np.uint8)
    arr[:, :, 3] = 255

    if style == "linen":
        yy, xx = np.mgrid[0:S, 0:S]
        weave = np.sin(xx * math.tau / 6.0) * 4.5 + np.sin(yy * math.tau / 6.0) * 4.5
        for c in range(3):
            arr[:, :, c] = np.clip(arr[:, :, c].astype(np.float32) + weave, 0, 255).astype(np.uint8)
    elif style == "waves":
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
        wave = np.sin(yy * math.tau / 28.0 + np.sin(xx * math.tau / 64.0) * 2.2) * 7.5
        for c in range(3):
            arr[:, :, c] = np.clip(arr[:, :, c].astype(np.float32) + wave, 0, 255).astype(np.uint8)
    elif style == "grid":
        im = Image.fromarray(arr, "RGBA")
        d = ImageDraw.Draw(im)
        for x in range(0, S, 32):
            d.line([(x, 0), (x, S)], fill=(255, 250, 234, 42), width=1)
        for y in range(0, S, 32):
            d.line([(0, y), (S, y)], fill=(255, 250, 234, 42), width=1)
        return im
    elif style == "rhumb":
        im = Image.fromarray(arr, "RGBA")
        d = ImageDraw.Draw(im)
        for k in range(0, S, 64):
            d.line([(k, 0), (k, S)], fill=(78, 58, 40, 38), width=1)
            d.line([(0, k), (S, k)], fill=(78, 58, 40, 38), width=1)
        d.line([(0, 0), (S, S)], fill=(78, 58, 40, 34), width=1)
        d.line([(S, 0), (0, S)], fill=(78, 58, 40, 34), width=1)
        return im
    elif style == "stars":
        rng = random.Random(seed + 17)
        im = Image.fromarray(arr, "RGBA")
        d = ImageDraw.Draw(im)
        for _ in range(130):
            sx, sy = rng.randint(0, S - 1), rng.randint(0, S - 1)
            r = 1 if rng.random() < 0.78 else 2
            d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(246, 232, 184, 195))
        return im
    elif style == "stipple":
        rng_np = np.random.default_rng(seed + 31)
        dots = (rng_np.random((S, S)) > 0.94).astype(np.float32) * 18.0
        for c in range(3):
            arr[:, :, c] = np.clip(arr[:, :, c].astype(np.float32) - dots, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


WORLD_TEX_SPECS: list[tuple[str, str, tuple[int, int, int], tuple[int, int, int], str, list[str]]] = [
    ("tex_w2_eastern_ricepaper", "Eastern Ink-Wash Rice Paper", (244, 238, 222), (218, 208, 188), "linen", ["eastern", "paper", "parchment", "light"]),
    ("tex_w2_nordic_frost_linen", "Nordic Pale Frost-Linen Parchment", (218, 228, 236), (176, 194, 208), "linen", ["nordic", "arctic", "snow", "paper"]),
    ("tex_w2_jungle_emerald_vellum", "Jungle Emerald Leaf-Tinted Vellum", (166, 188, 146), (124, 152, 108), "vellum", ["jungle", "tropical", "forest", "paper"]),
    ("tex_w2_desert_sandstone_paper", "Sun-Baked Desert Sandstone Paper", (226, 196, 148), (192, 156, 106), "stipple", ["desert", "sand", "arid", "parchment"]),
    ("tex_w2_royal_atlas_cream", "Gilded Royal Imperial Atlas Cream", (242, 230, 196), (212, 194, 152), "vellum", ["royal", "imperial", "parchment", "light"]),
    ("tex_w2_nautical_rhumb_chart", "Sepia Nautical Rhumb-Line Chart", (218, 198, 162), (182, 158, 122), "rhumb", ["maritime", "nautical", "pirate", "chart"]),
    ("tex_w2_volcanic_charcoal_linen", "Volcanic Dark Charcoal Basalt Linen", (82, 74, 72), (52, 46, 46), "linen", ["volcanic", "dark", "obsidian", "paper"]),
    ("tex_w2_weathered_hide_leather", "Dark Fantasy Weathered Leather Hide", (134, 102, 74), (92, 68, 48), "stipple", ["dark", "vintage", "leather", "parchment"]),
    ("tex_w2_cartographer_grid", "Cartographer Square-Grid Parchment", (232, 220, 192), (202, 188, 156), "grid", ["city", "grid", "blueprint", "parchment"]),
    ("tex_w2_celestial_zodiac", "Celestial Night-Indigo Zodiac Vellum", (48, 56, 98), (26, 32, 64), "stars", ["astral", "celestial", "sky", "night"]),
    ("tex_w2_antique_ink_vellum", "Antique Tea-Stained Ink Vellum", (206, 182, 142), (168, 142, 104), "vellum", ["antique", "vintage", "parchment", "paper"]),
    ("tex_w2_twilight_indigo_ocean", "Deep Twilight Indigo Atlas Ocean", (46, 68, 106), (28, 44, 74), "waves", ["ocean", "water", "sea", "night"]),
    ("tex_w2_emerald_shelf_ocean", "Emerald Coastal-Shelf Atlas Ocean", (72, 142, 138), (44, 102, 102), "waves", ["ocean", "water", "tropical", "coastal"]),
    ("tex_w2_polar_packice_ocean", "Polar Arctic Pack-Ice Sea", (128, 164, 188), (88, 126, 154), "waves", ["ocean", "water", "arctic", "ice"]),
    ("tex_w2_copperplate_ocean", "Copperplate Stippled Vintage Sea", (158, 174, 178), (118, 136, 144), "stipple", ["ocean", "water", "vintage", "engraved"]),
    ("tex_w2_gilded_sunset_sea", "Warm Gilded Sunset Atlas Sea", (166, 146, 122), (126, 108, 92), "waves", ["ocean", "water", "parchment", "warm"]),
]


def main() -> None:
    for sub in ("terrain/ttrpg_wave2", "walls/ttrpg_wave2", "paths/ttrpg_wave2", "portals/ttrpg_wave2", "colorable/ttrpg_wave2"):
        (MOD_DIR / sub).mkdir(parents=True, exist_ok=True)
    (WORLD_DIR / "textures").mkdir(parents=True, exist_ok=True)
    ARTIFACTS_SCRATCH.mkdir(parents=True, exist_ok=True)

    mod_entries: list[dict[str, Any]] = []
    qa_terr: list[tuple[str, Image.Image]] = []
    qa_walls: list[tuple[str, Image.Image]] = []
    qa_paths: list[tuple[str, Image.Image]] = []
    qa_ports: list[tuple[str, Image.Image]] = []
    qa_cols: list[tuple[str, Image.Image]] = []
    qa_wtex: list[tuple[str, Image.Image]] = []

    for i, (slug, name, tags, spec) in enumerate(TERRAIN_SPECS):
        im = render_wave2_terrain(spec, seed=15000 + i * 97)
        rel = f"terrain/ttrpg_wave2/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_terr.append((name[:22], im))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "terrain",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500_w2", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "normal",
            "defaultPpi": 256,
            "castsShadow": False,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    for i, (slug, name, tags, spec) in enumerate(WALL_SPECS):
        im = render_wall({**spec, "seed": 16000 + i * 89})
        rel = f"walls/ttrpg_wave2/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_walls.append((name[:22], im))
        is_col = bool(spec.get("colorable"))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "wall",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500_w2", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "dd_red" if is_col else "normal",
            "defaultPpi": 256,
            "castsShadow": True,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    for i, (slug, name, tags, spec) in enumerate(PATH_SPECS):
        im = render_path({**spec, "seed": 17000 + i * 83})
        rel = f"paths/ttrpg_wave2/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_paths.append((name[:22], im))
        is_col = bool(spec.get("colorable"))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "path",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500_w2", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "dd_red" if is_col else "normal",
            "defaultPpi": 256,
            "castsShadow": False,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    for i, (slug, name, tags, spec) in enumerate(PORTAL_SPECS):
        im = render_portal({**spec, "seed": 18000 + i * 79})
        rel = f"portals/ttrpg_wave2/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_ports.append((name[:22], im))
        is_col = bool(spec.get("colorable"))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "portal",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500_w2", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "dd_red" if is_col else "normal",
            "defaultPpi": 256,
            "castsShadow": True,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    for i, (slug, name, kind, w, h, shadow, tags) in enumerate(COLORABLE_SPECS):
        im = render_dd_red_prop_w2(kind, w, h, seed=19000 + i * 73)
        rel = f"colorable/ttrpg_wave2/{slug}.png"
        im.save(MOD_DIR / rel, "PNG", optimize=True)
        qa_cols.append((name[:22], im))
        mod_entries.append({
            "path": rel,
            "displayName": name,
            "category": "object",
            "tags": list(dict.fromkeys(tags + ["ttrpg_500_w2", "cc0", "modular_cc0", "harmony"])),
            "drawMode": "dd_red",
            "defaultPpi": 180,
            "castsShadow": shadow,
            "dominantHex": dominant_hex(im),
            "widthPx": im.width,
            "heightPx": im.height,
        })

    upsert_manifest_entries(MOD_DIR / "manifest.json", mod_entries)

    world_manifest_path = WORLD_DIR / "manifest.json"
    world_data = json.loads(world_manifest_path.read_text(encoding="utf-8"))
    world_by_path = {a["path"]: i for i, a in enumerate(world_data["assets"])}
    for i, (slug, name, lrgb, drgb, style, tags) in enumerate(WORLD_TEX_SPECS):
        im = render_world_texture_w2(lrgb, drgb, style, seed=19500 + i * 67)
        rel = f"textures/{slug}.png"
        im.save(WORLD_DIR / rel, "PNG", optimize=True)
        qa_wtex.append((name[:22], im))
        entry = {
            "path": rel,
            "displayName": name,
            "category": "terrain",
            "worldGroup": "textures",
            "tags": list(dict.fromkeys(["world", "atlas", "textures"] + tags + ["world_texture", "texture", "paper", "ttrpg_500_w2", "cc0"])),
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

    save_qa_sheet(qa_terr, ARTIFACTS_SCRATCH / "qa_w2_bm_terrains.png", cols=8, cw=176, ch=176)
    save_qa_sheet(qa_walls, ARTIFACTS_SCRATCH / "qa_w2_bm_walls.png", cols=4, cw=320, ch=112)
    save_qa_sheet(qa_paths, ARTIFACTS_SCRATCH / "qa_w2_bm_paths.png", cols=4, cw=320, ch=112)
    save_qa_sheet(qa_ports, ARTIFACTS_SCRATCH / "qa_w2_bm_portals.png", cols=4, cw=240, ch=136)
    save_qa_sheet(qa_cols, ARTIFACTS_SCRATCH / "qa_w2_bm_colorables.png", cols=4, cw=200, ch=200)
    save_qa_sheet(qa_wtex, ARTIFACTS_SCRATCH / "qa_w2_world_textures.png", cols=4, cw=200, ch=200)

    print(
        f"Generated 124 Wave-2 seamless/colorable assets! "
        f"Battlemap: {len(mod_entries)} (32 terr + 24 walls + 20 paths + 16 portals + 16 dd_red) | "
        f"World Textures: {len(WORLD_TEX_SPECS)}"
    )


if __name__ == "__main__":
    main()
