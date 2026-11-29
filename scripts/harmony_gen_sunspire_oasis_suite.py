"""
Dice Chaos Compass — 60-Asset Studio Harmony Arabian Desert Oasis Bazaar & Sunken Djinn Vault Suite

Generates 57 bespoke 2x-supersampled hand-inked painterly top-down battlemap props in
`public/assets/modular-suite-cc0/props/sunspire_oasis/` + 3 seamless desert/bazaar/vault
512x512 terrains in `public/assets/modular-suite-cc0/terrain/`, registers all 60 in
`manifest.json`, and emits dark-checkerboard QA contact sheets for Art Director inspection.
"""

from __future__ import annotations

import json
import math
import random
import numpy as np
from PIL import Image, ImageDraw
from harmony_art_engine import (
    DD_RED_BASE,
    DD_RED_DEEP,
    DD_RED_HI,
    INK,
    INK_DARK,
    INK_MID,
    INK_WARM,
    add_glow,
    apply_painterly_finish,
    blend_rgb,
    draw_beveled_rect,
    draw_foliage_cluster,
    draw_stone_block,
    draw_wood_planks_box,
    fbm_periodic,
    new_hi,
    vary_rgb,
)
from harmony_sheet_utils import (
    MANIFEST_PATH,
    MODULAR_DIR,
    SCRATCH_DIR,
    compute_dominant_hex,
    make_checker,
    save_manifest_and_rebuild_dcpack,
)

OUT_DIR = MODULAR_DIR / "props" / "sunspire_oasis"
TER_DIR = MODULAR_DIR / "terrain"

# Sunspire Oasis & Sunken Djinn Vault Palette
SAND_LT = (232, 206, 158)
SAND = (212, 178, 124)
SAND_DK = (168, 132, 84)
SANDSTONE = (214, 182, 134)
SANDSTONE_ROSE = (206, 158, 122)
SANDSTONE_DK = (146, 114, 78)
WHITEWASH = (238, 228, 206)
LAPIS = (34, 62, 136)
LAPIS_HI = (62, 102, 184)
TURQ = (38, 168, 174)
TURQ_HI = (106, 224, 226)
GOLD = (228, 184, 74)
GOLD_HI = (252, 226, 134)
GOLD_DK = (158, 118, 42)
BRASS = (204, 158, 72)
COPPER = (194, 114, 66)
CEDAR = (144, 92, 54)
WALNUT = (96, 60, 38)
IVORY = (242, 232, 208)
SAFFRON = (236, 174, 46)
SUMAC = (174, 42, 46)
EMERALD = (44, 138, 78)
PALM = (66, 132, 64)
PALM_HI = (118, 178, 84)
TERRACOTTA = (188, 102, 68)
CYAN_MAGIC = (74, 232, 250)
AMBER_FIRE = (255, 164, 52)


def so_tags(extra: list[str], *, bare: bool = False, colorable: bool = False) -> list[str]:
    tags = list(extra)
    if bare and "bare" not in tags:
        tags.append("bare")
    if colorable:
        for t in ("colorable", "dd_red"):
            if t not in tags:
                tags.append(t)
    for t in ("sunspire_oasis", "oasis", "desert", "bazaar", "arabian", "sandstone", "djinn", "cc0", "modular_cc0"):
        if t not in tags:
            tags.append(t)
    return tags


def poly_pts(cx: float, cy: float, rx: float, ry: float, sides: int, rot: float = 0.0) -> list[tuple[float, float]]:
    return [
        (cx + math.cos(rot + (i / sides) * math.tau) * rx, cy + math.sin(rot + (i / sides) * math.tau) * ry)
        for i in range(sides)
    ]


def star_pts(cx: float, cy: float, r_out: float, r_in: float, points: int = 8, rot: float = 0.0) -> list[tuple[float, float]]:
    out = []
    for i in range(points * 2):
        r = r_out if i % 2 == 0 else r_in
        a = rot + (i / (points * 2)) * math.tau
        out.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return out


def draw_disc(d: ImageDraw.ImageDraw, cx: float, cy: float, r: float, rgb: tuple[int, int, int], ink_w: int = 5) -> None:
    dk = blend_rgb(rgb, (20, 14, 12), 0.42)
    hi = blend_rgb(rgb, (255, 248, 224), 0.38)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=dk, outline=INK, width=ink_w)
    d.ellipse([cx - r * 0.86, cy - r * 0.86, cx + r * 0.86, cy + r * 0.86], fill=(*rgb, 255))
    if r >= 10:
        d.arc([cx - r * 0.72, cy - r * 0.72, cx + r * 0.72, cy + r * 0.72], 195, 315, fill=hi, width=max(3, int(r * 0.14)))


# =============================================================================
# 1. COLORABLE BAZAAR SILK TENTS, CANOPIES & CARPETS (dd_red)
# =============================================================================
def paint_striped_bazaar_tent() -> Image.Image:
    w, h = 360, 360
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    x0, y0, x1, y1 = 56, 56, w * 2 - 56, h * 2 - 56
    # Scalloped fringe outer shadow border
    d.rounded_rectangle([x0 - 8, y0 - 8, x1 + 8, y1 + 8], radius=16, fill=(*GOLD_DK, 255), outline=INK, width=7)
    # 4 triangular roof facets radiating from brass finial with crisp dd_red & ivory stripes
    facets = [
        [(x0, y0), (x1, y0), (cx, cy)],
        [(x1, y0), (x1, y1), (cx, cy)],
        [(x1, y1), (x0, y1), (cx, cy)],
        [(x0, y1), (x0, y0), (cx, cy)],
    ]
    shades = [1.06, 0.94, 0.82, 0.96]
    for f_idx, (a, b, c) in enumerate(facets):
        sh = shades[f_idx]
        n_stripes = 7
        for s in range(n_stripes):
            t0, t1 = s / n_stripes, (s + 1) / n_stripes
            p0 = (a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0)
            p1 = (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)
            base = DD_RED_BASE if s % 2 == 0 else IVORY
            col = (int(min(255, base[0] * sh)), int(min(255, base[1] * sh)), int(min(255, base[2] * sh)), 255)
            d.polygon([p0, p1, c], fill=col)
            d.line([p0, c], fill=INK_MID, width=2)
    # Corner diagonals & perimeter gold braid trim
    for pt in [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]:
        d.line([pt, (cx, cy)], fill=INK, width=6)
        draw_disc(d, pt[0], pt[1], 16, GOLD, ink_w=4)
    d.rectangle([x0, y0, x1, y1], outline=INK, width=8)
    d.rectangle([x0 + 14, y0 + 14, x1 - 14, y1 - 14], outline=(*GOLD, 255), width=5)
    draw_disc(d, cx, cy, 34, GOLD, ink_w=6)
    draw_disc(d, cx, cy, 14, GOLD_HI, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3001, grain=5.0)


def paint_market_stall_awning() -> Image.Image:
    w, h = 360, 240
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = 44, 42, w * 2 - 44, h * 2 - 42
    n_stripes = 9
    sw = (x1 - x0) / n_stripes
    for i in range(n_stripes):
        sx0 = x0 + i * sw
        sx1 = sx0 + sw
        col = DD_RED_BASE if i % 2 == 0 else IVORY
        d.rectangle([sx0, y0, sx1, y1], fill=(*col, 255))
        # Subtle scalloped canopy valance along top & bottom edges
        d.ellipse([sx0 + 2, y1 - 16, sx1 - 2, y1 + 18], fill=(*col, 255), outline=INK, width=4)
        d.ellipse([sx0 + 2, y0 - 18, sx1 - 2, y0 + 16], fill=(*col, 255), outline=INK, width=4)
        d.line([(sx0, y0), (sx0, y1)], fill=INK_MID, width=3)
    d.rectangle([x0, y0, x1, y1], outline=INK, width=7)
    # Central cedar ridge pole & 4 corner posts
    d.line([(x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2)], fill=INK, width=10)
    d.line([(x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2)], fill=(*GOLD, 255), width=4)
    for px, py in [(x0, y0), (x1, y0), (x0, y1), (x1, y1)]:
        draw_disc(d, px, py, 16, CEDAR, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3002, grain=4.8)


def paint_rooftop_shade_sail() -> Image.Image:
    w, h = 340, 300
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    pts = [(64, 72), (w * 2 - 58, 92), (w * 2 - 120, h * 2 - 60), (96, h * 2 - 86)]
    # Corner anchor ropes
    for px, py in pts:
        ox = px + (36 if px > w else -36)
        oy = py + (36 if py > h else -36)
        d.line([(px, py), (ox, oy)], fill=INK, width=10)
        d.line([(px, py), (ox, oy)], fill=(*SAND, 255), width=5)
        draw_disc(d, ox, oy, 11, BRASS, ink_w=3)
    d.polygon(pts, fill=(*DD_RED_BASE, 255), outline=INK, width=7)
    # Soft billow highlight fold lines
    cx, cy = w, h
    d.polygon([pts[0], pts[1], (cx, cy)], fill=(*DD_RED_HI, 255))
    d.polygon([pts[2], pts[3], (cx, cy)], fill=(*DD_RED_DEEP, 255))
    d.line([pts[0], pts[2]], fill=INK_MID, width=3)
    d.line([pts[1], pts[3]], fill=INK_MID, width=3)
    d.polygon(pts, outline=INK, width=7)
    draw_disc(d, cx, cy, 14, GOLD, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3003, grain=5.0)


def paint_draped_silk_banner() -> Image.Image:
    w, h = 340, 120
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    top_pts, bot_pts = [], []
    for i in range(25):
        t = i / 24
        x = 40 + t * (w * 2 - 80)
        wave = math.sin(t * math.tau * 2.0) * 20
        top_pts.append((x, h - 42 + wave))
        bot_pts.append((x, h + 42 + wave))
    d.polygon(top_pts + list(reversed(bot_pts)), fill=(*DD_RED_BASE, 255), outline=INK, width=6)
    mid_top = [(p[0], p[1] + 14) for p in top_pts]
    mid_bot = [(p[0], p[1] - 14) for p in bot_pts]
    d.line(mid_top, fill=(*GOLD, 255), width=5)
    d.line(mid_bot, fill=(*GOLD, 255), width=5)
    for i in range(1, 8):
        tx = 40 + (i / 8) * (w * 2 - 80)
        wave = math.sin((i / 8) * math.tau * 2.0) * 20
        draw_disc(d, tx, h + wave, 11, GOLD, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3004, grain=4.2)


def paint_plush_floor_cushions() -> Image.Image:
    w, h = 230, 220
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    specs = [(148, 144, 84, 72, DD_RED_BASE), (316, 152, 78, 70, DD_RED_HI), (232, 294, 88, 76, DD_RED_DEEP)]
    for cx, cy, rx, ry, col in specs:
        d.rounded_rectangle([cx - rx, cy - ry, cx + rx, cy + ry], radius=34, fill=(*col, 255), outline=INK, width=6)
        d.rounded_rectangle([cx - rx + 18, cy - ry + 18, cx + rx - 18, cy + ry - 18], radius=22, outline=(*GOLD, 255), width=4)
        draw_disc(d, cx, cy, 14, GOLD, ink_w=3)
        for ox, oy in [(-rx + 8, -ry + 8), (rx - 8, -ry + 8), (-rx + 8, ry - 8), (rx - 8, ry - 8)]:
            draw_disc(d, cx + ox, cy + oy, 9, GOLD_HI, ink_w=2)
    return apply_painterly_finish(im, w, h, seed=3005, grain=4.5)


def paint_flying_magic_carpet() -> Image.Image:
    w, h = 340, 220
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 290, 175, CYAN_MAGIC, alpha=95, blur=24)
    x0, y0, x1, y1 = 70, 56, w * 2 - 70, h * 2 - 56
    # Fluttering cream fringe tassels on left & right ends
    for i in range(11):
        ty = y0 + 16 + i * ((y1 - y0 - 32) / 10)
        d.line([(x0 - 34, ty), (x0, ty)], fill=INK, width=10)
        d.line([(x0 - 32, ty), (x0, ty)], fill=(*IVORY, 255), width=5)
        d.line([(x1, ty), (x1 + 34, ty)], fill=INK, width=10)
        d.line([(x1, ty), (x1 + 32, ty)], fill=(*IVORY, 255), width=5)
    # Main carpet field (dd_red) + glowing cyan arcane weave border + gold star medallion
    d.rounded_rectangle([x0, y0, x1, y1], radius=12, fill=(*DD_RED_BASE, 255), outline=INK, width=7)
    d.rectangle([x0 + 18, y0 + 18, x1 - 18, y1 - 18], outline=(*CYAN_MAGIC, 255), width=6)
    d.rectangle([x0 + 34, y0 + 34, x1 - 34, y1 - 34], outline=(*GOLD, 255), width=5)
    d.polygon(star_pts(cx, cy, 98, 48, 8), fill=(*GOLD, 255), outline=INK, width=5)
    d.polygon(star_pts(cx, cy, 56, 26, 8, math.pi / 8), fill=(*CYAN_MAGIC, 255), outline=INK, width=4)
    for tx in (x0 + 96, x1 - 96):
        d.polygon(star_pts(tx, cy, 42, 20, 4), fill=(*IVORY, 255), outline=INK, width=4)
    for px, py in [(x0, y0), (x1, y0), (x0, y1), (x1, y1)]:
        draw_disc(d, px, py, 16, GOLD_HI, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3006, grain=4.6)


def paint_persian_rug(w: int = 380, h: int = 270, seed: int = 3007) -> Image.Image:
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    x0, y0, x1, y1 = 54, 42, w * 2 - 54, h * 2 - 42
    n_f = max(8, int((y1 - y0) / 30))
    for i in range(n_f + 1):
        ty = y0 + 10 + i * ((y1 - y0 - 20) / n_f)
        d.line([(x0 - 24, ty), (x0, ty)], fill=INK_MID, width=6)
        d.line([(x0 - 22, ty), (x0, ty)], fill=(*IVORY, 255), width=3)
        d.line([(x1, ty), (x1 + 24, ty)], fill=INK_MID, width=6)
        d.line([(x1, ty), (x1 + 22, ty)], fill=(*IVORY, 255), width=3)
    d.rectangle([x0, y0, x1, y1], fill=(*DD_RED_BASE, 255), outline=INK, width=7)
    d.rectangle([x0 + 22, y0 + 22, x1 - 22, y1 - 22], outline=(*IVORY, 255), width=12)
    d.rectangle([x0 + 22, y0 + 22, x1 - 22, y1 - 22], outline=INK_MID, width=3)
    d.rectangle([x0 + 44, y0 + 44, x1 - 44, y1 - 44], fill=(*DD_RED_DEEP, 255), outline=(*GOLD, 255), width=5)
    # Central geometric diamond medallion
    mw, mh = (x1 - x0) * 0.28, (y1 - y0) * 0.34
    d.polygon([(cx, cy - mh), (cx + mw, cy), (cx, cy + mh), (cx - mw, cy)], fill=(*IVORY, 255), outline=INK, width=5)
    d.polygon([(cx, cy - mh * 0.62), (cx + mw * 0.62, cy), (cx, cy + mh * 0.62), (cx - mw * 0.62, cy)], fill=(*GOLD, 255), outline=INK, width=4)
    d.polygon(star_pts(cx, cy, min(mw, mh) * 0.42, min(mw, mh) * 0.2, 8), fill=(*DD_RED_BASE, 255), outline=INK, width=3)
    return apply_painterly_finish(im, w, h, seed=seed, grain=5.2)


def paint_rolled_carpet_stack() -> Image.Image:
    w, h = 280, 220
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rolls = [
        (60, 120, 490, 195, LAPIS, GOLD),
        (72, 200, 502, 275, SUMAC, IVORY),
        (56, 280, 488, 355, TURQ, GOLD),
        (110, 160, 456, 232, SAFFRON, SUMAC),
    ]
    for x0, y0, x1, y1, col, stripe in rolls:
        d.rounded_rectangle([x0, y0, x1, y1], radius=24, fill=(*col, 255), outline=INK, width=6)
        for sx in range(x0 + 45, x1 - 30, 62):
            d.line([(sx, y0 + 6), (sx, y1 - 6)], fill=(*stripe, 255), width=10)
        # Spiral rolled end cap on right
        ey = (y0 + y1) / 2
        er = (y1 - y0) / 2 - 4
        d.ellipse([x1 - er * 1.1, ey - er, x1 + er * 0.3, ey + er], fill=(*IVORY, 255), outline=INK, width=5)
        d.ellipse([x1 - er * 0.7, ey - er * 0.6, x1 + er * 0.1, ey + er * 0.6], outline=(*col, 255), width=5)
        # Twine tie bands
        for tx in (x0 + 95, x1 - 105):
            d.line([(tx, y0 - 2), (tx, y1 + 2)], fill=INK, width=9)
            d.line([(tx, y0 - 2), (tx, y1 + 2)], fill=(*SAND, 255), width=4)
    return apply_painterly_finish(im, w, h, seed=3009, grain=4.8)


def paint_magic_carpet_landing_pad() -> Image.Image:
    w, h = 420, 420
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 340, 340, CYAN_MAGIC, alpha=68, blur=24)
    d.polygon(poly_pts(cx, cy, 375, 375, 8, math.pi / 8), fill=(*SANDSTONE, 255), outline=INK, width=8)
    d.polygon(poly_pts(cx, cy, 336, 336, 8, math.pi / 8), fill=(*LAPIS, 255), outline=(*GOLD, 255), width=10)
    d.polygon(poly_pts(cx, cy, 290, 290, 8, math.pi / 8), fill=(*SANDSTONE_ROSE, 255), outline=INK, width=5)
    d.polygon(star_pts(cx, cy, 260, 130, 8), fill=(*GOLD, 255), outline=INK, width=6)
    d.polygon(star_pts(cx, cy, 180, 95, 8, math.pi / 8), fill=(*TURQ, 255), outline=INK, width=5)
    d.ellipse([cx - 88, cy - 88, cx + 88, cy + 88], fill=(*CYAN_MAGIC, 255), outline=INK, width=5)
    d.ellipse([cx - 46, cy - 46, cx + 46, cy + 46], fill=(*GOLD_HI, 255), outline=INK, width=4)
    for pt in poly_pts(cx, cy, 354, 354, 8, math.pi / 8):
        draw_disc(d, pt[0], pt[1], 18, CYAN_MAGIC, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3010, grain=5.0)


# =============================================================================
# 2. BAZAAR STALLS, SPICES, LAMPS & WARES
# =============================================================================
def paint_spice_baskets_quartet() -> Image.Image:
    w, h = 280, 280
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3011)
    baskets = [
        (170, 170, 112, SAFFRON, (254, 212, 86)),
        (390, 175, 108, SUMAC, (218, 72, 68)),
        (178, 390, 108, (232, 122, 34), (252, 168, 72)),
        (392, 388, 110, EMERALD, (112, 198, 118)),
    ]
    for bx, by, r, spice, hi in baskets:
        # Woven reed basket rim
        draw_disc(d, bx, by, r, SAND_DK, ink_w=6)
        d.ellipse([bx - r * 0.84, by - r * 0.84, bx + r * 0.84, by + r * 0.84], fill=(*spice, 255), outline=INK, width=4)
        # Conical spice mound shading & granular specks
        d.ellipse([bx - r * 0.52, by - r * 0.56, bx + r * 0.36, by + r * 0.34], fill=(*hi, 255))
        for _ in range(36):
            a = rng.uniform(0, math.tau)
            rr = rng.uniform(0, r * 0.72)
            px, py = bx + math.cos(a) * rr, by + math.sin(a) * rr
            sc = vary_rgb(spice, rng, 22)
            d.ellipse([px - 4, py - 4, px + 4, py + 4], fill=(*sc, 255))
        # Tiny wooden spice scoop
        d.line([(bx + r * 0.25, by + r * 0.15), (bx + r * 0.78, by + r * 0.58)], fill=INK, width=13)
        d.line([(bx + r * 0.25, by + r * 0.15), (bx + r * 0.78, by + r * 0.58)], fill=(*CEDAR, 255), width=7)
    return apply_painterly_finish(im, w, h, seed=3011, grain=5.0)


def paint_brass_lamp_merchant_table() -> Image.Image:
    w, h = 340, 210
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3012)
    draw_wood_planks_box(d, 40, 42, w * 2 - 40, h * 2 - 42, CEDAR, rng, horizontal=True, n_planks=4, ink_w=6)
    # Embroidered cloth runner across center
    d.rectangle([86, 46, w * 2 - 86, h * 2 - 46], fill=(*LAPIS, 255), outline=(*GOLD, 255), width=5)
    # Gleaming hammered brass platter + 4 ornate genie oil lamps & copper ewers
    draw_disc(d, 210, h, 86, BRASS, ink_w=5)
    draw_disc(d, 210, h, 62, GOLD_HI, ink_w=3)
    for lx, ly, col in [(178, h - 22, GOLD), (236, h + 18, COPPER), (370, h - 38, GOLD_HI), (446, h + 24, BRASS), (528, h - 18, COPPER)]:
        d.ellipse([lx - 32, ly - 22, lx + 32, ly + 22], fill=(*col, 255), outline=INK, width=5)
        d.polygon([(lx + 24, ly - 10), (lx + 58, ly - 2), (lx + 24, ly + 10)], fill=(*col, 255), outline=INK, width=4)
        d.ellipse([lx - 14, ly - 10, lx + 8, ly + 8], fill=(*GOLD_HI, 255))
    return apply_painterly_finish(im, w, h, seed=3012, grain=4.8)


def paint_perfume_vial_stand() -> Image.Image:
    w, h = 310, 195
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3013)
    draw_wood_planks_box(d, 38, 38, w * 2 - 38, h * 2 - 38, WALNUT, rng, horizontal=True, n_planks=3, ink_w=6)
    d.rectangle([58, 58, w * 2 - 58, h * 2 - 58], fill=(*SANDSTONE, 255), outline=(*GOLD, 255), width=4)
    vials = [
        (118, 128, 30, TURQ_HI), (192, 122, 26, (238, 92, 146)), (266, 130, 32, (168, 98, 242)),
        (348, 124, 28, SAFFRON), (424, 130, 30, EMERALD), (496, 124, 26, CYAN_MAGIC),
        (146, 250, 28, SUMAC), (232, 256, 34, LAPIS_HI), (324, 252, 28, (244, 132, 186)),
        (410, 256, 30, GOLD_HI), (488, 248, 28, TURQ),
    ]
    for vx, vy, r, col in vials:
        draw_disc(d, vx, vy, r, col, ink_w=4)
        draw_disc(d, vx, vy, r * 0.42, GOLD, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3013, grain=4.5)


def paint_terracotta_amphorae() -> Image.Image:
    w, h = 250, 240
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    pots = [(164, 164, 88, TERRACOTTA, IVORY), (336, 178, 78, TURQ, GOLD), (222, 324, 82, SANDSTONE_ROSE, LAPIS), (356, 314, 68, TERRACOTTA, GOLD)]
    for px, py, r, col, band in pots:
        draw_disc(d, px, py, r, col, ink_w=6)
        d.ellipse([px - r * 0.65, py - r * 0.65, px + r * 0.65, py + r * 0.65], outline=(*band, 255), width=7)
        draw_disc(d, px, py, r * 0.36, (44, 34, 28), ink_w=4)
        # Amphora twin clay handles
        d.rounded_rectangle([px - r - 12, py - 14, px - r + 14, py + 14], radius=6, fill=(*col, 255), outline=INK, width=4)
        d.rounded_rectangle([px + r - 14, py - 14, px + r + 12, py + 14], radius=6, fill=(*col, 255), outline=INK, width=4)
    return apply_painterly_finish(im, w, h, seed=3014, grain=5.0)


def paint_tandoor_oven() -> Image.Image:
    w, h = 290, 260
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = 220, h
    add_glow(im, cx, cy, 130, 130, AMBER_FIRE, alpha=110, blur=20)
    draw_disc(d, cx, cy, 165, TERRACOTTA, ink_w=7)
    draw_disc(d, cx, cy, 130, SANDSTONE_ROSE, ink_w=5)
    draw_disc(d, cx, cy, 88, (72, 24, 16), ink_w=5)
    d.ellipse([cx - 66, cy - 66, cx + 66, cy + 66], fill=(242, 108, 28, 255))
    d.ellipse([cx - 38, cy - 38, cx + 38, cy + 38], fill=(255, 212, 92, 255))
    # Flatbread wicker basket beside oven
    bx, by = 456, h + 18
    draw_disc(d, bx, by, 92, SAND_DK, ink_w=5)
    for ox, oy in [(-24, -18), (22, -14), (0, 22)]:
        draw_disc(d, bx + ox, by + oy, 40, (232, 192, 126), ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3015, grain=5.0)


def paint_coin_changer_desk() -> Image.Image:
    w, h = 300, 190
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3016)
    draw_wood_planks_box(d, 36, 36, w * 2 - 36, h * 2 - 36, WALNUT, rng, horizontal=True, n_planks=4, ink_w=6)
    # Ledger book
    draw_beveled_rect(d, 74, 72, 250, 294, IVORY, ink_w=4, radius=6)
    d.line([(162, 74), (162, 292)], fill=INK, width=4)
    for ly in range(98, 275, 24):
        d.line([(92, ly), (146, ly)], fill=INK_MID, width=3)
        d.line([(178, ly), (232, ly)], fill=INK_MID, width=3)
    # Brass balance scales
    d.line([(320, 150), (490, 150)], fill=INK, width=10)
    d.line([(320, 150), (490, 150)], fill=(*GOLD, 255), width=5)
    draw_disc(d, 320, 150, 38, BRASS, ink_w=4)
    draw_disc(d, 490, 150, 38, BRASS, ink_w=4)
    draw_disc(d, 405, 150, 18, GOLD_HI, ink_w=4)
    # Gold dinar coin stacks
    for gx, gy in [(340, 260), (382, 274), (424, 256), (464, 272)]:
        draw_disc(d, gx, gy, 24, GOLD, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3016, grain=4.6)


def paint_copper_spice_cauldron() -> Image.Image:
    w, h = 230, 230
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_disc(d, cx, cy, 175, COPPER, ink_w=7)
    draw_disc(d, cx, cy, 140, (224, 138, 42), ink_w=5)
    d.ellipse([cx - 102, cy - 102, cx + 82, cy + 82], fill=(246, 178, 62, 255))
    # Floating herbs & brass ladle
    for hx, hy in [(cx - 38, cy - 28), (cx + 22, cy - 42), (cx - 12, cy + 36), (cx + 46, cy + 14)]:
        d.ellipse([hx - 14, hy - 8, hx + 14, hy + 8], fill=(*EMERALD, 255), outline=INK, width=2)
    d.line([(cx + 12, cy + 12), (cx + 150, cy + 135)], fill=INK, width=18)
    d.line([(cx + 12, cy + 12), (cx + 150, cy + 135)], fill=(*GOLD, 255), width=10)
    draw_disc(d, cx + 10, cy + 10, 34, BRASS, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3017, grain=4.5)


def paint_date_fruit_tray() -> Image.Image:
    w, h = 220, 220
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_disc(d, cx, cy, 174, BRASS, ink_w=6)
    draw_disc(d, cx, cy, 146, GOLD, ink_w=4)
    # Pomegranates, figs, melons & dates
    for fx, fy, r, col in [
        (cx - 56, cy - 44, 44, SUMAC), (cx + 48, cy - 46, 48, (232, 194, 78)),
        (cx - 48, cy + 52, 42, (116, 62, 128)), (cx + 52, cy + 48, 40, EMERALD),
        (cx, cy, 36, (132, 68, 36)),
    ]:
        draw_disc(d, fx, fy, r, col, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3018, grain=4.4)


def paint_silk_bolt_rack() -> Image.Image:
    w, h = 300, 175
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3019)
    draw_wood_planks_box(d, 34, 34, w * 2 - 34, h * 2 - 34, CEDAR, rng, horizontal=True, n_planks=3, ink_w=6)
    bolts = [LAPIS, SUMAC, TURQ, SAFFRON, EMERALD, (148, 56, 178)]
    bw = (w * 2 - 120) / len(bolts)
    for i, col in enumerate(bolts):
        bx0 = 60 + i * bw + 6
        bx1 = 60 + (i + 1) * bw - 6
        draw_beveled_rect(d, bx0, 56, bx1, h * 2 - 56, col, ink_w=4, radius=14)
        d.line([(bx0 + 6, h), (bx1 - 6, h)], fill=(*GOLD, 255), width=6)
    return apply_painterly_finish(im, w, h, seed=3019, grain=4.6)


def paint_brass_tea_table() -> Image.Image:
    w, h = 280, 280
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    d.polygon(poly_pts(cx, cy, 224, 224, 8, math.pi / 8), fill=(*CEDAR, 255), outline=INK, width=7)
    d.polygon(poly_pts(cx, cy, 194, 194, 8, math.pi / 8), fill=(*BRASS, 255), outline=(*GOLD_HI, 255), width=5)
    d.polygon(star_pts(cx, cy, 160, 82, 8), fill=(*GOLD, 255), outline=INK_MID, width=3)
    # Teapot + 4 tiny mint-tea glasses + date bowl
    draw_disc(d, cx - 18, cy - 12, 48, COPPER, ink_w=5)
    d.line([(cx + 22, cy - 18), (cx + 64, cy - 34)], fill=INK, width=12)
    d.line([(cx + 22, cy - 18), (cx + 64, cy - 34)], fill=(*COPPER, 255), width=6)
    for gx, gy in [(cx - 108, cy - 72), (cx + 98, cy - 78), (cx - 104, cy + 82), (cx + 102, cy + 78)]:
        draw_disc(d, gx, gy, 24, GOLD_HI, ink_w=4)
        draw_disc(d, gx, gy, 14, (176, 212, 86), ink_w=2)
    draw_disc(d, cx + 62, cy + 56, 36, IVORY, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3020, grain=4.5)


# =============================================================================
# 3. TEA COURT, HOOKAH & CARAVANSERAI FURNISHINGS
# =============================================================================
def paint_hookah_mat() -> Image.Image:
    w, h = 210, 210
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    d.polygon(poly_pts(cx, cy, 164, 164, 8, math.pi / 8), fill=(*TURQ, 255), outline=INK, width=6)
    d.polygon(poly_pts(cx, cy, 136, 136, 8, math.pi / 8), fill=(*LAPIS, 255), outline=(*GOLD, 255), width=4)
    # Coiled red/gold hoses
    for a0 in (0.4, 2.5, 4.6):
        pts = [(cx + math.cos(a0 + t * 1.4) * (46 + t * 88), cy + math.sin(a0 + t * 1.4) * (46 + t * 88)) for t in np.linspace(0, 1, 10)]
        d.line(pts, fill=INK, width=12)
        d.line(pts, fill=(*SUMAC, 255), width=6)
    draw_disc(d, cx, cy, 56, GOLD, ink_w=5)
    draw_disc(d, cx, cy, 24, AMBER_FIRE, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3021, grain=4.2)


def paint_mashrabiya_screen() -> Image.Image:
    w, h = 320, 90
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    draw_beveled_rect(d, 30, 52, w * 2 - 30, h * 2 - 52, CEDAR, ink_w=6, radius=10)
    for x in range(72, w * 2 - 60, 56):
        d.polygon([(x, 58), (x + 24, h), (x, h * 2 - 58), (x - 24, h)], fill=(*GOLD, 255), outline=INK, width=4)
    return apply_painterly_finish(im, w, h, seed=3022, grain=4.2)


def paint_caravanserai_divan() -> Image.Image:
    w, h = 340, 180
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    draw_beveled_rect(d, 36, 36, w * 2 - 36, h * 2 - 36, CEDAR, ink_w=7, radius=16)
    draw_beveled_rect(d, 56, 56, w * 2 - 56, h * 2 - 56, DD_RED_BASE, ink_w=5, radius=14)
    # Bolster backrest + 3 seat cushions
    draw_beveled_rect(d, 64, 58, w * 2 - 64, 128, DD_RED_DEEP, ink_w=5, radius=18)
    for i in range(3):
        cx0 = 66 + i * ((w * 2 - 132) / 3)
        cx1 = cx0 + (w * 2 - 132) / 3 - 6
        draw_beveled_rect(d, cx0, 134, cx1, h * 2 - 62, DD_RED_HI, ink_w=4, radius=16)
        draw_disc(d, (cx0 + cx1) / 2, (134 + h * 2 - 62) / 2, 12, GOLD, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3023, grain=4.8)


def paint_caravanserai_bed() -> Image.Image:
    w, h = 280, 340
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    draw_beveled_rect(d, 48, 36, w * 2 - 48, h * 2 - 36, CEDAR, ink_w=7, radius=12)
    draw_beveled_rect(d, 68, 56, w * 2 - 68, h * 2 - 56, IVORY, ink_w=4, radius=8)
    # Two pillows
    draw_beveled_rect(d, 90, 78, w - 12, 176, WHITEWASH, ink_w=4, radius=18)
    draw_beveled_rect(d, w + 12, 78, w * 2 - 90, 176, WHITEWASH, ink_w=4, radius=18)
    # Embroidered dd_red silk blanket
    draw_beveled_rect(d, 70, 212, w * 2 - 70, h * 2 - 58, DD_RED_BASE, ink_w=5, radius=10)
    d.rectangle([90, 232, w * 2 - 90, h * 2 - 78], outline=(*GOLD, 255), width=6)
    d.polygon(star_pts(w, 418, 86, 42, 8), fill=(*GOLD, 255), outline=INK, width=4)
    for px, py in [(54, 42), (w * 2 - 54, 42), (54, h * 2 - 42), (w * 2 - 54, h * 2 - 42)]:
        draw_disc(d, px, py, 20, GOLD, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3024, grain=4.8)


def paint_inlaid_chest() -> Image.Image:
    w, h = 240, 165
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3025)
    draw_wood_planks_box(d, 40, 40, w * 2 - 40, h * 2 - 40, WALNUT, rng, horizontal=True, n_planks=3, ink_w=6)
    d.rectangle([62, 62, w * 2 - 62, h * 2 - 62], outline=(*IVORY, 255), width=5)
    d.polygon(star_pts(w, h, 64, 30, 8), fill=(*IVORY, 255), outline=INK, width=4)
    for bx in (110, w * 2 - 110):
        draw_beveled_rect(d, bx - 16, 36, bx + 16, h * 2 - 36, BRASS, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3025, grain=4.5)


def paint_reed_baskets() -> Image.Image:
    w, h = 230, 175
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    for bx, by, r in [(146, 176, 102), (336, 176, 86)]:
        draw_disc(d, bx, by, r, SAND, ink_w=6)
        for rr in (0.76, 0.52, 0.28):
            d.ellipse([bx - r * rr, by - r * rr, bx + r * rr, by + r * rr], outline=INK_WARM, width=4)
        draw_disc(d, bx, by, 16, CEDAR, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3026, grain=4.8)


# =============================================================================
# 4. OASIS PALMS, FOUNTAINS, WATER STEPS & DESERT FLORA
# =============================================================================
def paint_date_palm_crown() -> Image.Image:
    w, h = 420, 420
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3027)
    cx, cy = w, h
    # 14 sweeping arching radial date palm fronds
    for layer, (n_fronds, r_len, col, w_leaf) in enumerate([
        (10, 355, (42, 98, 48), 54),
        (12, 310, PALM, 46),
        (9, 230, PALM_HI, 38),
    ]):
        for i in range(n_fronds):
            ang = (i / n_fronds) * math.tau + layer * 0.28 + rng.uniform(-0.08, 0.08)
            tx = cx + math.cos(ang) * r_len
            ty = cy + math.sin(ang) * r_len
            nx, ny = -math.sin(ang), math.cos(ang)
            mx = cx + math.cos(ang) * (r_len * 0.52)
            my = cy + math.sin(ang) * (r_len * 0.52)
            pts = [
                (cx, cy),
                (mx + nx * w_leaf, my + ny * w_leaf),
                (tx, ty),
                (mx - nx * w_leaf, my - ny * w_leaf),
            ]
            c = vary_rgb(col, rng, 12)
            d.polygon(pts, fill=(*c, 255), outline=INK, width=5)
            d.line([(cx, cy), (tx, ty)], fill=(*PALM_HI, 255), width=4)
    # Hanging golden-amber date clusters around crown heart
    for i in range(5):
        a = (i / 5) * math.tau + 0.3
        dx, dy = cx + math.cos(a) * 62, cy + math.sin(a) * 62
        for _ in range(7):
            ox, oy = rng.uniform(-18, 18), rng.uniform(-18, 18)
            draw_disc(d, dx + ox, dy + oy, 11, (206, 124, 38), ink_w=2)
    draw_disc(d, cx, cy, 40, CEDAR, ink_w=5)
    return apply_painterly_finish(im, w, h, seed=3027, grain=4.8)


def paint_fan_palm_clump() -> Image.Image:
    w, h = 250, 250
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3028)
    cx, cy = w, h
    for i in range(14):
        a = (i / 14) * math.tau + rng.uniform(-0.1, 0.1)
        r = rng.uniform(140, 200)
        tx, ty = cx + math.cos(a) * r, cy + math.sin(a) * r
        nx, ny = -math.sin(a) * 26, math.cos(a) * 26
        mx, my = cx + math.cos(a) * r * 0.58, cy + math.sin(a) * r * 0.58
        col = vary_rgb(PALM if i % 2 == 0 else PALM_HI, rng, 14)
        d.polygon([(cx, cy), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)], fill=(*col, 255), outline=INK, width=4)
    draw_disc(d, cx, cy, 24, (54, 108, 52), ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3028, grain=4.5)


def paint_turquoise_fountain() -> Image.Image:
    w, h = 360, 360
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    d.polygon(poly_pts(cx, cy, 315, 315, 8, math.pi / 8), fill=(*SANDSTONE, 255), outline=INK, width=8)
    d.polygon(poly_pts(cx, cy, 276, 276, 8, math.pi / 8), fill=(*TURQ, 255), outline=(*GOLD, 255), width=6)
    d.polygon(poly_pts(cx, cy, 232, 232, 8, math.pi / 8), fill=(52, 198, 212, 255), outline=INK, width=5)
    # Sparkling turquoise water ripples & white central splash
    for rr, col in [(186, (94, 224, 234)), (134, (144, 240, 248)), (86, (212, 252, 255))]:
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=(*col, 255), width=6)
    draw_disc(d, cx, cy, 56, SANDSTONE, ink_w=5)
    draw_disc(d, cx, cy, 28, GOLD_HI, ink_w=4)
    d.ellipse([cx - 14, cy - 14, cx + 14, cy + 14], fill=(242, 254, 255, 255))
    return apply_painterly_finish(im, w, h, seed=3029, grain=4.4)


def paint_sandstone_water_steps() -> Image.Image:
    w, h = 320, 190
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3030)
    for i in range(4):
        y0 = 36 + i * 76
        col = blend_rgb(SANDSTONE, (82, 168, 178), i * 0.14)[:3]
        draw_stone_block(d, 40, y0, w * 2 - 40, y0 + 74, col, rng, ink_w=5)
    for mx in (78, w * 2 - 78):
        draw_disc(d, mx, 72, 16, GOLD, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3030, grain=4.8)


def paint_floating_rose_petals() -> Image.Image:
    w, h = 240, 240
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3031)
    for lx, ly, r in [(160, 170, 56), (310, 290, 62), (296, 156, 44)]:
        d.ellipse([lx - r, ly - r, lx + r, ly + r], fill=(*PALM, 255), outline=INK, width=4)
    for _ in range(28):
        px, py = rng.uniform(70, w * 2 - 70), rng.uniform(70, h * 2 - 70)
        pr = rng.uniform(10, 20)
        col = rng.choice([(226, 56, 84), (248, 152, 176), (252, 214, 108)])
        d.ellipse([px - pr, py - pr * 0.75, px + pr, py + pr * 0.75], fill=(*col, 255), outline=INK_MID, width=2)
    return apply_painterly_finish(im, w, h, seed=3031, grain=3.8)


def paint_sandstone_cactus_rock() -> Image.Image:
    w, h = 280, 250
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3032)
    d.polygon(poly_pts(240, 250, 185, 145, 9, 0.2), fill=(*SANDSTONE_DK, 255), outline=INK, width=7)
    d.polygon(poly_pts(224, 232, 138, 106, 8, 0.4), fill=(*SANDSTONE_ROSE, 255), outline=INK, width=5)
    d.polygon(poly_pts(210, 218, 86, 66, 7, 0.1), fill=(*SANDSTONE, 255), outline=INK_MID, width=3)
    # Prickly-pear cactus cluster on east edge
    for cx, cy, rx, ry in [(395, 224, 48, 34), (440, 268, 42, 32), (376, 286, 40, 28)]:
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(*PALM, 255), outline=INK, width=5)
        draw_disc(d, cx + rx * 0.4, cy - ry * 0.3, 10, SAFFRON, ink_w=2)
    return apply_painterly_finish(im, w, h, seed=3032, grain=5.2)


def paint_sand_drift_decal() -> Image.Image:
    w, h = 290, 180
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    pts = [(48, 220), (140, 118), (300, 74), (470, 110), (540, 210), (410, 264), (210, 276)]
    d.polygon(pts, fill=(*SAND, 230))
    d.polygon([(90, 200), (190, 126), (340, 104), (460, 148), (370, 224), (200, 234)], fill=(*SAND_LT, 240))
    return apply_painterly_finish(im, w, h, seed=3033, grain=6.0)


# =============================================================================
# 5. CARAVAN CAMELS & DESERT TRANSPORT
# =============================================================================
def paint_saddled_pack_camel() -> Image.Image:
    w, h = 240, 340
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    # Body & elongated neck/head pointing North
    d.ellipse([cx - 88, cy - 120, cx + 88, cy + 165], fill=(*SAND_DK, 255), outline=INK, width=7)
    d.rounded_rectangle([cx - 34, cy - 260, cx + 34, cy - 95], radius=24, fill=(*SAND, 255), outline=INK, width=6)
    d.ellipse([cx - 42, cy - 292, cx + 42, cy - 216], fill=(*SAND_LT, 255), outline=INK, width=6)
    # Ears & bridle
    d.ellipse([cx - 56, cy - 252, cx - 28, cy - 230], fill=(*SAND_DK, 255), outline=INK, width=4)
    d.ellipse([cx + 28, cy - 252, cx + 56, cy - 230], fill=(*SAND_DK, 255), outline=INK, width=4)
    d.line([(cx - 34, cy - 244), (cx + 34, cy - 244)], fill=(*SUMAC, 255), width=6)
    # Vibrant woven blanket & twin loaded caravan panniers
    draw_beveled_rect(d, cx - 108, cy - 72, cx + 108, cy + 92, SUMAC, ink_w=6, radius=18)
    d.rectangle([cx - 94, cy - 58, cx + 94, cy + 78], outline=(*GOLD, 255), width=5)
    draw_beveled_rect(d, cx - 126, cy - 42, cx - 64, cy + 64, CEDAR, ink_w=5, radius=12)
    draw_beveled_rect(d, cx + 64, cy - 42, cx + 126, cy + 64, LAPIS, ink_w=5, radius=12)
    draw_disc(d, cx, cy + 8, 42, GOLD, ink_w=5)
    return apply_painterly_finish(im, w, h, seed=3034, grain=4.8)


def paint_resting_camel() -> Image.Image:
    w, h = 230, 300
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h + 12
    d.ellipse([cx - 92, cy - 110, cx + 92, cy + 148], fill=(*SAND, 255), outline=INK, width=7)
    d.ellipse([cx - 58, cy - 60, cx + 58, cy + 76], fill=(*SAND_LT, 255), outline=INK_MID, width=4)
    d.rounded_rectangle([cx - 32, cy - 230, cx + 32, cy - 82], radius=22, fill=(*SAND, 255), outline=INK, width=6)
    d.ellipse([cx - 38, cy - 262, cx + 38, cy - 190], fill=(*SAND_LT, 255), outline=INK, width=6)
    # Small turquoise saddlecloth
    draw_beveled_rect(d, cx - 62, cy - 34, cx + 62, cy + 54, TURQ, ink_w=4, radius=14)
    return apply_painterly_finish(im, w, h, seed=3035, grain=4.8)


def paint_desert_caravan_wagon() -> Image.Image:
    w, h = 280, 420
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3036)
    cx, cy = w, h
    # Twin front pulling shafts
    for sx in (cx - 64, cx + 64):
        d.line([(sx, 50), (sx, 200)], fill=INK, width=16)
        d.line([(sx, 50), (sx, 200)], fill=(*CEDAR, 255), width=8)
    # 4 spoked wheels peeking out sides
    for wy in (250, 620):
        draw_beveled_rect(d, 48, wy - 44, 86, wy + 44, WALNUT, ink_w=5, radius=8)
        draw_beveled_rect(d, w * 2 - 86, wy - 44, w * 2 - 48, wy + 44, WALNUT, ink_w=5, radius=8)
    # Wagon bed & driver bench
    draw_wood_planks_box(d, 86, 178, w * 2 - 86, 760, CEDAR, rng, horizontal=True, n_planks=6, ink_w=7)
    # Striped colorable dd_red arched desert sunshade canopy over rear 2/3
    for i in range(7):
        sy0 = 280 + i * 68
        col = DD_RED_BASE if i % 2 == 0 else IVORY
        d.rectangle([92, sy0, w * 2 - 92, sy0 + 68], fill=(*col, 255))
        d.line([(92, sy0), (w * 2 - 92, sy0)], fill=INK_MID, width=3)
    d.rounded_rectangle([90, 278, w * 2 - 90, 756], radius=14, outline=INK, width=7)
    d.line([(cx, 280), (cx, 754)], fill=(*GOLD, 255), width=6)
    return apply_painterly_finish(im, w, h, seed=3036, grain=5.0)


def paint_waterskins_saddlebags() -> Image.Image:
    w, h = 230, 210
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    draw_beveled_rect(d, 48, 70, 252, 232, SUMAC, ink_w=6, radius=24)
    d.rectangle([70, 92, 230, 210], outline=(*GOLD, 255), width=4)
    draw_disc(d, 326, 160, 76, (132, 82, 48), ink_w=6)
    draw_disc(d, 256, 294, 72, (118, 74, 42), ink_w=6)
    draw_disc(d, 370, 292, 56, CEDAR, ink_w=5)
    return apply_painterly_finish(im, w, h, seed=3037, grain=4.8)


# =============================================================================
# 6. SANDSTONE ARCHITECTURE, MINARET, BRIDGES & ROOFTOPS
# =============================================================================
def paint_minaret_spiral_stair() -> Image.Image:
    w, h = 340, 340
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_disc(d, cx, cy, 300, SANDSTONE_DK, ink_w=8)
    n_steps = 16
    for i in range(n_steps):
        a0 = (i / n_steps) * math.tau
        a1 = ((i + 1) / n_steps) * math.tau
        sh = 0.72 + (i / n_steps) * 0.36
        col = (int(min(255, SANDSTONE[0] * sh)), int(min(255, SANDSTONE[1] * sh)), int(min(255, SANDSTONE[2] * sh)), 255)
        pts = [
            (cx + math.cos(a0) * 72, cy + math.sin(a0) * 72),
            (cx + math.cos(a0) * 282, cy + math.sin(a0) * 282),
            (cx + math.cos(a1) * 282, cy + math.sin(a1) * 282),
            (cx + math.cos(a1) * 72, cy + math.sin(a1) * 72),
        ]
        d.polygon(pts, fill=col, outline=INK, width=5)
    # Brass handrail ring & central carved sandstone column
    d.ellipse([cx - 270, cy - 270, cx + 270, cy + 270], outline=(*GOLD, 255), width=8)
    draw_disc(d, cx, cy, 74, SANDSTONE_ROSE, ink_w=6)
    draw_disc(d, cx, cy, 34, GOLD, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3038, grain=5.0)


def paint_sandstone_dome(base_col: tuple[int, int, int], rib_col: tuple[int, int, int], seed: int) -> Image.Image:
    w, h = 380, 380
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_disc(d, cx, cy, 336, SANDSTONE_DK, ink_w=8)
    draw_disc(d, cx, cy, 302, base_col, ink_w=6)
    # 16 radiating ribbed dome flutes with directional sunlight
    for i in range(16):
        a = (i / 16) * math.tau
        d.line([(cx, cy), (cx + math.cos(a) * 300, cy + math.sin(a) * 300)], fill=(*rib_col, 255), width=5)
    # Sunlit top-left dome crown sheen
    d.ellipse([cx - 220, cy - 220, cx + 110, cy + 110], fill=blend_rgb(base_col, (255, 252, 240), 0.32))
    draw_disc(d, cx, cy, 78, GOLD, ink_w=6)
    draw_disc(d, cx, cy, 34, GOLD_HI, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=seed, grain=4.8)


def paint_sandstone_footbridge() -> Image.Image:
    w, h = 420, 240
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3041)
    # Stepped carved sandstone bridge deck
    n_slabs = 9
    sw = (w * 2 - 80) / n_slabs
    for i in range(n_slabs):
        sx0 = 40 + i * sw
        elev = 1.0 - abs((i + 0.5) / n_slabs - 0.5) * 0.32
        c = (int(min(255, WHITEWASH[0] * elev)), int(min(255, WHITEWASH[1] * elev)), int(min(255, WHITEWASH[2] * elev)))
        draw_stone_block(d, sx0, 62, sx0 + sw, h * 2 - 62, c, rng, ink_w=4)
    # Crenellated sandstone side parapets w/ turquoise tile trim
    draw_beveled_rect(d, 36, 36, w * 2 - 36, 76, SANDSTONE, ink_w=6, radius=6)
    draw_beveled_rect(d, 36, h * 2 - 76, w * 2 - 36, h * 2 - 36, SANDSTONE, ink_w=6, radius=6)
    d.line([(48, 56), (w * 2 - 48, 56)], fill=(*TURQ, 255), width=8)
    d.line([(48, h * 2 - 56), (w * 2 - 48, h * 2 - 56)], fill=(*TURQ, 255), width=8)
    return apply_painterly_finish(im, w, h, seed=3041, grain=4.8)


def paint_rooftop_carpet_bridge() -> Image.Image:
    w, h = 400, 175
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3042)
    draw_wood_planks_box(d, 36, 44, w * 2 - 36, h * 2 - 44, CEDAR, rng, horizontal=False, n_planks=10, ink_w=6)
    # Draped patterned crimson carpet runner along center
    d.rectangle([58, 92, w * 2 - 58, h * 2 - 92], fill=(*SUMAC, 255), outline=(*GOLD, 255), width=5)
    for rx in range(96, w * 2 - 80, 90):
        d.polygon([(rx, h - 40), (rx + 36, h), (rx, h + 40), (rx - 36, h)], fill=(*GOLD, 255), outline=INK, width=3)
    return apply_painterly_finish(im, w, h, seed=3042, grain=4.8)


def paint_giant_brass_astrolabe() -> Image.Image:
    w, h = 280, 280
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 200, 200, GOLD_HI, alpha=70, blur=20)
    d.polygon(poly_pts(cx, cy, 232, 232, 8, math.pi / 8), fill=(*LAPIS, 255), outline=INK, width=7)
    for r, col, lw in [(200, GOLD, 18), (150, BRASS, 14), (96, GOLD_HI, 10)]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=INK, width=lw + 6)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(*col, 255), width=lw)
    # Brass alidade sight rule & degree ticks
    d.line([(cx - 196, cy - 86), (cx + 196, cy + 86)], fill=INK, width=18)
    d.line([(cx - 196, cy - 86), (cx + 196, cy + 86)], fill=(*GOLD_HI, 255), width=10)
    draw_disc(d, cx, cy, 38, CYAN_MAGIC, ink_w=5)
    return apply_painterly_finish(im, w, h, seed=3043, grain=4.2)


def paint_star_chart_chest() -> Image.Image:
    w, h = 240, 190
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    draw_beveled_rect(d, 38, 42, w * 2 - 38, h * 2 - 42, WALNUT, ink_w=6, radius=10)
    draw_beveled_rect(d, 64, 68, w * 2 - 64, h * 2 - 68, LAPIS, ink_w=4)
    # Rolled parchment star charts + brass compass dividers
    for sy in (104, 152, 200):
        draw_beveled_rect(d, 86, sy, 310, sy + 36, IVORY, ink_w=4, radius=12)
    d.line([(340, 110), (402, 256)], fill=INK, width=10)
    d.line([(340, 110), (402, 256)], fill=(*GOLD, 255), width=5)
    d.line([(340, 110), (308, 260)], fill=INK, width=10)
    d.line([(340, 110), (308, 260)], fill=(*GOLD, 255), width=5)
    return apply_painterly_finish(im, w, h, seed=3044, grain=4.4)


def paint_clothesline_silks() -> Image.Image:
    w, h = 340, 130
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    d.line([(30, h), (w * 2 - 30, h)], fill=INK, width=8)
    d.line([(30, h), (w * 2 - 30, h)], fill=(*SAND, 255), width=4)
    silks = [(96, 178, TURQ), (206, 302, SAFFRON), (332, 426, SUMAC), (456, 560, LAPIS_HI)]
    for sx0, sx1, col in silks:
        pts = [(sx0, h - 18), (sx1, h - 14), (sx1 + 18, h + 74), (sx0 + 12, h + 68)]
        d.polygon(pts, fill=(*col, 255), outline=INK, width=5)
        d.line([(sx0 + 14, h + 50), (sx1 + 14, h + 54)], fill=(*GOLD, 255), width=4)
    return apply_painterly_finish(im, w, h, seed=3045, grain=4.2)


# =============================================================================
# 7. B1 SUNKEN DJINN VAULT HERO RELICS, TRAPS & LIGHTING
# =============================================================================
def paint_djinn_oil_lamp_pedestal() -> Image.Image:
    w, h = 320, 320
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 275, 275, CYAN_MAGIC, alpha=145, blur=28)
    add_glow(im, cx, cy, 165, 165, GOLD_HI, alpha=125, blur=18)
    d.polygon(poly_pts(cx, cy, 236, 236, 8, math.pi / 8), fill=(*LAPIS, 255), outline=INK, width=8)
    d.polygon(poly_pts(cx, cy, 198, 198, 8, math.pi / 8), fill=(*GOLD, 255), outline=INK, width=5)
    d.polygon(star_pts(cx, cy, 172, 92, 8), fill=(*TURQ, 255), outline=INK, width=4)
    # Swirling glowing cyan Djinn vapor halo
    for a in np.linspace(0, math.tau, 24, endpoint=False):
        sx = cx + math.cos(a) * 116
        sy = cy + math.sin(a) * 116
        d.ellipse([sx - 18, sy - 18, sx + 18, sy + 18], fill=(154, 248, 255, 180))
    # Gleaming Golden Djinn Oil Lamp at dead center!
    d.ellipse([cx - 88, cy - 58, cx + 64, cy + 58], fill=(*GOLD, 255), outline=INK, width=7)
    d.polygon([(cx + 50, cy - 26), (cx + 150, cy - 6), (cx + 50, cy + 26)], fill=(*GOLD_HI, 255), outline=INK, width=6)
    d.ellipse([cx - 128, cy - 30, cx - 72, cy + 30], outline=INK, width=16)
    d.ellipse([cx - 128, cy - 30, cx - 72, cy + 30], outline=(*GOLD, 255), width=8)
    draw_disc(d, cx - 10, cy, 28, CYAN_MAGIC, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3046, grain=4.2)


def paint_lapis_gold_star_dais() -> Image.Image:
    w, h = 440, 440
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    d.polygon(poly_pts(cx, cy, 405, 405, 8, math.pi / 8), fill=(*SANDSTONE, 255), outline=INK, width=8)
    d.polygon(poly_pts(cx, cy, 365, 365, 8, math.pi / 8), fill=(*LAPIS, 255), outline=(*GOLD, 255), width=10)
    d.polygon(star_pts(cx, cy, 340, 180, 8), fill=(*GOLD, 255), outline=INK, width=6)
    d.polygon(star_pts(cx, cy, 260, 145, 8, math.pi / 8), fill=(*TURQ, 255), outline=INK, width=5)
    d.polygon(poly_pts(cx, cy, 150, 150, 8, math.pi / 8), fill=(*LAPIS, 255), outline=(*GOLD_HI, 255), width=6)
    d.polygon(star_pts(cx, cy, 128, 64, 8), fill=(*GOLD_HI, 255), outline=INK, width=4)
    return apply_painterly_finish(im, w, h, seed=3047, grain=4.8)


def paint_gilded_treasure_chest() -> Image.Image:
    w, h = 240, 195
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3048)
    draw_beveled_rect(d, 44, 48, w * 2 - 44, h * 2 - 48, WALNUT, ink_w=7, radius=10)
    draw_beveled_rect(d, 64, 68, w * 2 - 64, h * 2 - 68, GOLD_DK, ink_w=5)
    # Overflowing coins, rubies, sapphires & emeralds
    for _ in range(52):
        cx = rng.uniform(80, w * 2 - 80)
        cy = rng.uniform(84, h * 2 - 84)
        r = rng.uniform(11, 20)
        col = rng.choice([GOLD, GOLD_HI, GOLD, (226, 42, 66), (48, 134, 242), (48, 206, 126)])
        draw_disc(d, cx, cy, r, col, ink_w=2)
    # Gilded iron straps
    for sx in (114, w * 2 - 114):
        draw_beveled_rect(d, sx - 12, 46, sx + 12, 72, GOLD, ink_w=3)
        draw_beveled_rect(d, sx - 12, h * 2 - 72, sx + 12, h * 2 - 46, GOLD, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3048, grain=4.4)


def paint_sandstone_sphinx_statue() -> Image.Image:
    w, h = 260, 340
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    # Rectangular carved sandstone plinth
    draw_beveled_rect(d, 60, 44, w * 2 - 60, h * 2 - 44, SANDSTONE_DK, ink_w=7, radius=12)
    draw_beveled_rect(d, 80, 64, w * 2 - 80, h * 2 - 64, SANDSTONE, ink_w=5, radius=8)
    # Stretched lion forepaws pointing North
    draw_beveled_rect(d, cx - 102, 82, cx - 38, 250, SANDSTONE_ROSE, ink_w=6, radius=24)
    draw_beveled_rect(d, cx + 38, 82, cx + 102, 250, SANDSTONE_ROSE, ink_w=6, radius=24)
    # Crouched lion haunches
    d.ellipse([cx - 120, 290, cx + 120, 580], fill=(*SANDSTONE, 255), outline=INK, width=7)
    # Nemes striped lapis-and-gold royal headdress & head
    d.polygon([(cx - 112, 290), (cx - 86, 162), (cx, 132), (cx + 86, 162), (cx + 112, 290)], fill=(*LAPIS, 255), outline=INK, width=6)
    for hy in range(178, 282, 26):
        d.line([(cx - 96, hy), (cx + 96, hy)], fill=(*GOLD, 255), width=7)
    draw_disc(d, cx, 212, 54, SANDSTONE_ROSE, ink_w=5)
    draw_disc(d, cx, 174, 16, GOLD_HI, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3049, grain=5.0)


def paint_brass_sun_trapdoor() -> Image.Image:
    w, h = 250, 250
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_disc(d, cx, cy, 206, SANDSTONE_DK, ink_w=7)
    draw_disc(d, cx, cy, 174, BRASS, ink_w=6)
    d.polygon(star_pts(cx, cy, 148, 86, 12), fill=(*GOLD, 255), outline=INK, width=4)
    draw_disc(d, cx, cy, 74, GOLD_DK, ink_w=5)
    # Heavy pull ring
    d.ellipse([cx - 38, cy - 38, cx + 38, cy + 38], outline=INK, width=16)
    d.ellipse([cx - 38, cy - 38, cx + 38, cy + 38], outline=(*GOLD_HI, 255), width=8)
    return apply_painterly_finish(im, w, h, seed=3050, grain=4.6)


def paint_sun_rune_pressure_plate() -> Image.Image:
    w, h = 230, 230
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 140, 140, AMBER_FIRE, alpha=86, blur=18)
    draw_beveled_rect(d, 40, 40, w * 2 - 40, h * 2 - 40, SANDSTONE_DK, ink_w=7, radius=8)
    draw_beveled_rect(d, 64, 64, w * 2 - 64, h * 2 - 64, SANDSTONE_ROSE, ink_w=5, radius=6)
    d.polygon(star_pts(cx, cy, 126, 62, 8), fill=(*AMBER_FIRE, 255), outline=INK, width=4)
    draw_disc(d, cx, cy, 42, GOLD_HI, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=3051, grain=4.8)


def paint_sandstone_relief_pillar() -> Image.Image:
    w, h = 240, 240
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_beveled_rect(d, 44, 44, w * 2 - 44, h * 2 - 44, SANDSTONE_DK, ink_w=7, radius=10)
    draw_beveled_rect(d, 74, 74, w * 2 - 74, h * 2 - 74, SANDSTONE, ink_w=5, radius=6)
    d.rectangle([104, 104, w * 2 - 104, h * 2 - 104], fill=(*LAPIS, 255), outline=(*GOLD, 255), width=6)
    d.polygon(star_pts(cx, cy, 108, 52, 8), fill=(*GOLD, 255), outline=INK, width=4)
    return apply_painterly_finish(im, w, h, seed=3052, grain=5.0)


def paint_gilded_sarcophagus() -> Image.Image:
    w, h = 230, 360
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    pts = [(cx - 76, 48), (cx + 76, 48), (cx + 128, 178), (cx + 96, h * 2 - 48), (cx - 96, h * 2 - 48), (cx - 128, 178)]
    d.polygon(pts, fill=(*SANDSTONE, 255), outline=INK, width=8)
    inner = [(cx + (p[0] - cx) * 0.78, cy + (p[1] - cy) * 0.84) for p in pts]
    d.polygon(inner, fill=(*GOLD, 255), outline=INK, width=5)
    # Lapis & turquoise royal pectoral collar & winged scarab
    d.ellipse([cx - 64, 148, cx + 64, 248], fill=(*LAPIS, 255), outline=INK, width=5)
    d.ellipse([cx - 42, 320, cx + 42, 412], fill=(*TURQ_HI, 255), outline=INK, width=5)
    for hy in range(440, 610, 36):
        d.line([(cx - 68, hy), (cx + 68, hy)], fill=(*LAPIS, 255), width=8)
    return apply_painterly_finish(im, w, h, seed=3053, grain=4.8)


def paint_moroccan_lantern() -> Image.Image:
    w, h = 190, 190
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 150, 150, AMBER_FIRE, alpha=130, blur=22)
    d.polygon(star_pts(cx, cy, 118, 76, 8), fill=(*BRASS, 255), outline=INK, width=6)
    d.polygon(star_pts(cx, cy, 82, 48, 8, math.pi / 8), fill=(*AMBER_FIRE, 255), outline=INK, width=4)
    draw_disc(d, cx, cy, 34, GOLD_HI, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=3054, grain=3.8)


def paint_tripod_fire_brazier() -> Image.Image:
    w, h = 230, 230
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 185, 185, AMBER_FIRE, alpha=145, blur=24)
    for i in range(3):
        a = (i / 3) * math.tau - math.pi / 2
        d.line([(cx, cy), (cx + math.cos(a) * 184, cy + math.sin(a) * 184)], fill=INK, width=22)
        d.line([(cx, cy), (cx + math.cos(a) * 184, cy + math.sin(a) * 184)], fill=(*BRASS, 255), width=12)
    draw_disc(d, cx, cy, 134, COPPER, ink_w=7)
    draw_disc(d, cx, cy, 102, (82, 24, 16), ink_w=5)
    d.ellipse([cx - 82, cy - 82, cx + 82, cy + 82], fill=(242, 92, 24, 255))
    d.ellipse([cx - 52, cy - 52, cx + 52, cy + 52], fill=(*AMBER_FIRE, 255))
    d.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], fill=(255, 242, 168, 255))
    return apply_painterly_finish(im, w, h, seed=3055, grain=4.2)


def paint_djinn_fire_urn() -> Image.Image:
    w, h = 220, 220
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 180, 180, CYAN_MAGIC, alpha=150, blur=24)
    draw_disc(d, cx, cy, 136, LAPIS, ink_w=7)
    d.ellipse([cx - 108, cy - 108, cx + 108, cy + 108], outline=(*GOLD, 255), width=8)
    draw_disc(d, cx, cy, 82, TURQ, ink_w=5)
    d.ellipse([cx - 60, cy - 60, cx + 60, cy + 60], fill=(*CYAN_MAGIC, 255))
    d.ellipse([cx - 28, cy - 28, cx + 28, cy + 28], fill=(238, 254, 255, 255))
    return apply_painterly_finish(im, w, h, seed=3056, grain=4.0)


def paint_jeweled_ewer_goblets() -> Image.Image:
    w, h = 220, 210
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(3057)
    draw_disc(d, 174, 184, 78, GOLD, ink_w=5)
    draw_disc(d, 174, 184, 34, (218, 44, 68), ink_w=3)
    for gx, gy in [(324, 138), (336, 266), (222, 314)]:
        draw_disc(d, gx, gy, 44, GOLD_HI, ink_w=4)
        draw_disc(d, gx, gy, 24, GOLD_DK, ink_w=3)
    for _ in range(18):
        px, py = rng.uniform(74, 386), rng.uniform(78, 356)
        draw_disc(d, px, py, 10, GOLD_HI, ink_w=2)
    return apply_painterly_finish(im, w, h, seed=3057, grain=4.0)


# =============================================================================
# 8. 3 SEAMLESS 512x512 DESERT, BAZAAR & DJINN VAULT TERRAINS
# =============================================================================
def paint_desert_dunes_terrain() -> Image.Image:
    sz = 512
    yy, xx = np.mgrid[0:sz, 0:sz].astype(np.float32) / sz
    n1 = fbm_periodic(sz, sz, ((4, 4, 0.55), (10, 10, 0.3), (24, 24, 0.15)), seed=3101)
    ripple = np.sin((yy * 10.0 + xx * 2.0 + n1 * 1.45) * math.tau) * 0.5 + 0.5
    grit = fbm_periodic(sz, sz, ((32, 32, 0.6), (64, 64, 0.4)), seed=3102)
    r = np.clip(198 + ripple * 34 + (n1 - 0.5) * 24 + (grit - 0.5) * 16, 0, 255)
    g = np.clip(162 + ripple * 30 + (n1 - 0.5) * 20 + (grit - 0.5) * 14, 0, 255)
    b = np.clip(108 + ripple * 22 + (n1 - 0.5) * 16 + (grit - 0.5) * 10, 0, 255)
    return Image.fromarray(np.dstack([r, g, b, np.full((sz, sz), 255)]).astype(np.uint8), "RGBA")


def paint_sandstone_plaza_terrain() -> Image.Image:
    sz = 512
    im = Image.new("RGBA", (sz, sz), (168, 134, 92, 255))
    d = ImageDraw.Draw(im)
    rng = random.Random(3103)
    cell = 64
    for row in range(sz // cell):
        for col in range(sz // cell):
            x0, y0 = col * cell + 2, row * cell + 2
            x1, y1 = (col + 1) * cell - 2, (row + 1) * cell - 2
            base = SANDSTONE if (row + col) % 2 == 0 else SANDSTONE_ROSE
            draw_stone_block(d, x0, y0, x1, y1, base, rng, ink_w=2, cracks=0.2, radius=2)
            if (row + col) % 4 == 0:
                mx, my = (x0 + x1) / 2, (y0 + y1) / 2
                d.polygon([(mx, my - 10), (mx + 10, my), (mx, my + 10), (mx - 10, my)], fill=(*TURQ, 255), outline=INK_MID, width=1)
    return apply_painterly_finish(im, sz, sz, seed=3103, grain=4.2, periodic_xy=True, warm_bevel=False)


def paint_lapis_gold_mosaic_terrain() -> Image.Image:
    sz = 512
    im = Image.new("RGBA", (sz, sz), (24, 40, 88, 255))
    d = ImageDraw.Draw(im)
    cell = 128
    for r in range(sz // cell):
        for c in range(sz // cell):
            cx, cy = c * cell + cell / 2, r * cell + cell / 2
            d.rectangle([c * cell + 2, r * cell + 2, (c + 1) * cell - 2, (r + 1) * cell - 2], fill=(*LAPIS, 255), outline=(*GOLD_DK, 255), width=3)
            d.polygon(star_pts(cx, cy, 48, 22, 8), fill=(*GOLD, 255), outline=INK, width=2)
            d.polygon(star_pts(cx, cy, 24, 12, 8, math.pi / 8), fill=(*TURQ, 255), outline=INK, width=2)
            # Corner turquoise diamond accents (tiling across cell edges!)
            for ox, oy in [(0, 0), (cell, 0), (0, cell), (cell, cell)]:
                px, py = c * cell + ox, r * cell + oy
                d.polygon([(px, py - 18), (px + 18, py), (px, py + 18), (px - 18, py)], fill=(*SANDSTONE, 255), outline=INK, width=2)
    return apply_painterly_finish(im, sz, sz, seed=3104, grain=3.8, periodic_xy=True, warm_bevel=False)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TER_DIR.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict] = manifest.get("assets", [])
    by_path = {a["path"]: i for i, a in enumerate(assets)}

    prop_specs: list[tuple[str, str, callable, float, bool, str, list[str]]] = [
        # (filename, displayName, paintFn, target_cells, casts_shadow, draw_mode, tags)
        ("so_striped_bazaar_tent_col.png", "Striped Bazaar Tent Canopy (Colorable)", paint_striped_bazaar_tent, 3.2, True, "dd_red", so_tags(["tent", "canopy", "stall", "market", "roof"], colorable=True)),
        ("so_market_stall_awning_col.png", "Silk Market Stall Awning (Colorable)", paint_market_stall_awning, 3.0, True, "dd_red", so_tags(["awning", "stall", "market", "silk", "canopy"], colorable=True)),
        ("so_rooftop_shade_sail_col.png", "Rooftop Desert Shade Sail (Colorable)", paint_rooftop_shade_sail, 3.1, True, "dd_red", so_tags(["sail", "canopy", "roof", "shade", "silk"], colorable=True)),
        ("so_draped_silk_banner_col.png", "Draped Bazaar Silk Banner (Colorable)", paint_draped_silk_banner, 2.8, False, "dd_red", so_tags(["banner", "drape", "silk", "street", "decor"], colorable=True)),
        ("so_plush_floor_cushions_col.png", "Embroidered Floor Cushions (Colorable)", paint_plush_floor_cushions, 1.35, False, "dd_red", so_tags(["pillow", "cushion", "seating", "lounge", "tea"], colorable=True)),

        ("so_flying_magic_carpet_col.png", "Enchanted Flying Magic Carpet (Colorable)", paint_flying_magic_carpet, 2.35, True, "dd_red", so_tags(["carpet", "magic", "flying", "rug", "vehicle", "glow"], colorable=True)),
        ("so_ornate_persian_rug_col.png", "Ornate Persian Courtyard Rug (Colorable)", lambda: paint_persian_rug(380, 270, 3007), 3.1, False, "dd_red", so_tags(["rug", "carpet", "persian", "floor", "textile"], colorable=True)),
        ("so_palace_runner_carpet_col.png", "Woven Palace Fringe Runner (Colorable)", lambda: paint_persian_rug(360, 150, 3008), 2.8, False, "dd_red", so_tags(["rug", "runner", "carpet", "floor", "textile"], colorable=True)),
        ("so_rolled_carpet_stack.png", "Merchant Stack of Rolled Carpets", paint_rolled_carpet_stack, 1.6, True, "normal", so_tags(["carpet", "rug", "merchant", "stack", "market"])),
        ("so_magic_carpet_landing_pad.png", "Gilded Magic-Carpet Landing Pad", paint_magic_carpet_landing_pad, 4.4, False, "normal", so_tags(["pad", "dais", "magic", "carpet", "roof", "glow"])),

        ("so_spice_baskets_quartet.png", "Woven Bazaar Spice Baskets Quartet", paint_spice_baskets_quartet, 1.65, True, "normal", so_tags(["spice", "basket", "saffron", "market", "food"])),
        ("so_brass_lamp_merchant_table.png", "Brass Lamp-Merchant Display Table", paint_brass_lamp_merchant_table, 2.25, True, "normal", so_tags(["table", "stall", "lamp", "brass", "merchant"])),
        ("so_perfume_vial_stand.png", "Glass Perfume & Elixir Bazaar Stand", paint_perfume_vial_stand, 2.0, True, "normal", so_tags(["table", "perfume", "potion", "vials", "merchant"])),
        ("so_terracotta_amphorae_cluster.png", "Glazed & Terracotta Water Amphorae", paint_terracotta_amphorae, 1.4, True, "normal", so_tags(["amphora", "pottery", "jar", "water", "clutter"])),
        ("so_clay_tandoor_bread_oven.png", "Glowing Clay Tandoor Oven & Flatbread", paint_tandoor_oven, 1.85, True, "normal", so_tags(["oven", "tandoor", "bread", "kitchen", "fire"])),
        ("so_coin_changer_scale_desk.png", "Coin-Changer's Brass Scale Desk", paint_coin_changer_desk, 1.95, True, "normal", so_tags(["desk", "scale", "gold", "coins", "merchant"])),
        ("so_copper_spice_cauldron.png", "Hammered Copper Spiced-Stew Cauldron", paint_copper_spice_cauldron, 1.15, True, "normal", so_tags(["cauldron", "pot", "copper", "food", "kitchen"])),
        ("so_date_fig_fruit_tray.png", "Hammered Brass Date & Pomegranate Tray", paint_date_fruit_tray, 0.95, False, "normal", so_tags(["tray", "fruit", "food", "clutter", "tea"])),
        ("so_silk_bolt_display_rack.png", "Dyed Bazaar Silk Bolt Display Rack", paint_silk_bolt_rack, 1.85, True, "normal", so_tags(["silk", "fabric", "rack", "merchant", "market"])),
        ("so_brass_tea_table_set.png", "Octagonal Brass Tea Table & Mint Set", paint_brass_tea_table, 1.75, True, "normal", so_tags(["table", "tea", "brass", "lounge", "food"])),

        ("so_ornate_brass_hookah_mat.png", "Ornate Brass Hookah & Tiled Mat", paint_hookah_mat, 1.15, True, "normal", so_tags(["hookah", "lounge", "tea", "brass", "clutter"])),
        ("so_mashrabiya_lattice_screen.png", "Carved Cedar Mashrabiya Screen", paint_mashrabiya_screen, 2.1, True, "normal", so_tags(["screen", "divider", "lattice", "cedar", "interior"])),
        ("so_caravanserai_divan_col.png", "Plush Caravanserai Divan (Colorable)", paint_caravanserai_divan, 2.2, True, "dd_red", so_tags(["sofa", "divan", "seating", "lounge", "inn"], colorable=True)),
        ("so_carved_cedar_inn_bed_col.png", "Carved Cedar Oasis Inn Bed (Colorable)", paint_caravanserai_bed, 2.15, True, "dd_red", so_tags(["bed", "inn", "bedroom", "silk", "textile"], colorable=True)),
        ("so_inlaid_writing_chest.png", "Mother-of-Pearl Inlaid Merchant Chest", paint_inlaid_chest, 1.35, True, "normal", so_tags(["chest", "trunk", "storage", "inn", "merchant"])),
        ("so_woven_wicker_laundry_baskets.png", "Lidded Desert Reed Storage Baskets", paint_reed_baskets, 1.25, True, "normal", so_tags(["basket", "storage", "clutter", "market"])),

        ("so_oasis_date_palm_crown.png", "Lush Oasis Date Palm Tree Crown", paint_date_palm_crown, 4.1, True, "normal", so_tags(["palm", "tree", "canopy", "dates", "flora"])),
        ("so_desert_fan_palm_clump.png", "Desert Fan-Palm & Agave Clump", paint_fan_palm_clump, 1.6, True, "normal", so_tags(["palm", "bush", "flora", "garden"])),
        ("so_turquoise_octagonal_fountain.png", "Turquoise Tiled Octagonal Oasis Fountain", paint_turquoise_fountain, 3.1, True, "normal", so_tags(["fountain", "water", "plaza", "turquoise", "courtyard"])),
        ("so_sandstone_water_steps.png", "Carved Sandstone Oasis Water-Steps", paint_sandstone_water_steps, 2.4, False, "normal", so_tags(["stairs", "steps", "dock", "water", "landing"])),
        ("so_floating_oasis_rose_petals.png", "Floating Oasis Rose Petals & Pads", paint_floating_rose_petals, 1.55, False, "normal", so_tags(["petals", "lily", "water", "decal", "flora"])),
        ("so_sandstone_rock_cactus_cluster.png", "Sandstone Outcrop & Prickly-Pear Cactus", paint_sandstone_cactus_rock, 2.1, True, "normal", so_tags(["rock", "cactus", "outcrop", "cover", "nature"])),
        ("so_windblown_sand_drift.png", "Wind-Blown Golden Sand Drift Decal", paint_sand_drift_decal, 2.2, False, "normal", so_tags(["sand", "drift", "decal", "floor"])),

        ("so_saddled_pack_camel.png", "Loaded Caravan Pack Camel", paint_saddled_pack_camel, 2.1, True, "normal", so_tags(["camel", "animal", "caravan", "mount", "merchant"])),
        ("so_resting_dromedary_camel.png", "Resting Dromedary Desert Camel", paint_resting_camel, 1.85, True, "normal", so_tags(["camel", "animal", "caravan", "mount"])),
        ("so_desert_caravan_wagon_col.png", "Desert Caravan Wagon (Colorable)", paint_desert_caravan_wagon, 3.4, True, "dd_red", so_tags(["wagon", "cart", "caravan", "vehicle"], colorable=True)),
        ("so_leather_waterskins_saddlebags.png", "Caravan Waterskins & Saddlebags", paint_waterskins_saddlebags, 1.25, True, "normal", so_tags(["waterskin", "bags", "caravan", "clutter"])),

        ("so_minaret_spiral_staircase.png", "Carved Sandstone Minaret Spiral Stair", paint_minaret_spiral_stair, 2.8, True, "normal", so_tags(["stairs", "spiral", "minaret", "tower"])),
        ("so_whitewashed_sandstone_dome.png", "Whitewashed Sandstone Cupola Dome", lambda: paint_sandstone_dome(WHITEWASH, SANDSTONE_DK, 3039), 3.6, True, "normal", so_tags(["dome", "roof", "cupola", "minaret", "architecture"])),
        ("so_turquoise_glazed_dome.png", "Turquoise Glazed Ribbed Palace Dome", lambda: paint_sandstone_dome(TURQ, GOLD, 3040), 3.8, True, "normal", so_tags(["dome", "roof", "turquoise", "palace", "minaret"])),
        ("so_arched_sandstone_footbridge.png", "Arched Sandstone Oasis Footbridge", paint_sandstone_footbridge, 3.8, True, "normal", so_tags(["bridge", "water", "crossing", "plaza"])),
        ("so_rooftop_carpet_chase_bridge.png", "Rooftop Plank & Carpet Chase Bridge", paint_rooftop_carpet_bridge, 3.5, True, "normal", so_tags(["bridge", "roof", "plank", "carpet", "chase"])),
        ("so_giant_brass_astrolabe.png", "Giant Brass Desert Astrolabe", paint_giant_brass_astrolabe, 1.95, True, "normal", so_tags(["astrolabe", "observatory", "brass", "minaret", "magic"])),
        ("so_star_chart_scroll_chest.png", "Astrologer's Star-Chart Scroll Chest", paint_star_chart_chest, 1.4, True, "normal", so_tags(["chest", "scrolls", "observatory", "minaret"])),
        ("so_clothesline_colorful_silks.png", "Rooftop Clothesline w/ Fluttering Silks", paint_clothesline_silks, 2.7, False, "normal", so_tags(["clothesline", "silk", "roof", "decor"])),

        ("so_djinn_oil_lamp_pedestal.png", "Glowing Brass Djinn Oil-Lamp Pedestal", paint_djinn_oil_lamp_pedestal, 2.2, True, "normal", so_tags(["lamp", "pedestal", "relic", "vault", "magic", "glow"])),
        ("so_lapis_gold_star_dais.png", "Octagonal Lapis & Gold Star Sanctum Dais", paint_lapis_gold_star_dais, 4.6, False, "normal", so_tags(["dais", "mosaic", "vault", "sanctum", "floor"])),
        ("so_gilded_treasure_chest_open.png", "Overflowing Gilded Djinn Treasure Chest", paint_gilded_treasure_chest, 1.5, True, "normal", so_tags(["chest", "treasure", "loot", "gold", "vault"])),
        ("so_sandstone_sphinx_statue.png", "Carved Sandstone Sphinx Guardian Statue", paint_sandstone_sphinx_statue, 2.25, True, "normal", so_tags(["statue", "sphinx", "guardian", "vault", "plaza"])),
        ("so_brass_sun_seal_trapdoor.png", "Engraved Brass Sun-Seal Vault Trapdoor", paint_brass_sun_trapdoor, 1.65, False, "normal", so_tags(["trapdoor", "hatch", "secret", "vault", "brass"])),
        ("so_sun_rune_pressure_plate.png", "Glowing Sun-Rune Floor Trap Plate", paint_sun_rune_pressure_plate, 1.35, False, "normal", so_tags(["trap", "rune", "pressure_plate", "vault", "hazard"])),
        ("so_sandstone_relief_pillar.png", "Lapis-Inlaid Sandstone Vault Pillar", paint_sandstone_relief_pillar, 1.55, True, "normal", so_tags(["pillar", "column", "vault", "temple"])),
        ("so_gilded_sarcophagus.png", "Gilded Royal Sunken Sarcophagus", paint_gilded_sarcophagus, 2.4, True, "normal", so_tags(["sarcophagus", "tomb", "vault", "gold"])),
        ("so_pierced_moroccan_lantern.png", "Pierced Brass Moroccan Star-Lantern", paint_moroccan_lantern, 0.85, False, "normal", so_tags(["lantern", "lamp", "light", "brass", "glow"])),
        ("so_tripod_fire_brazier.png", "Bronze Tripod Fire-Bowl Brazier", paint_tripod_fire_brazier, 1.25, True, "normal", so_tags(["brazier", "fire", "light", "vault", "glow"])),
        ("so_glowing_djinn_fire_urn.png", "Luminous Cyan Djinn-Fire Temple Urn", paint_djinn_fire_urn, 1.25, True, "normal", so_tags(["urn", "fire", "light", "vault", "magic", "glow"])),
        ("so_jeweled_golden_ewer_goblets.png", "Jeweled Golden Ewer & Goblets Hoard", paint_jeweled_ewer_goblets, 1.05, False, "normal", so_tags(["treasure", "gold", "goblet", "loot", "clutter"])),
    ]

    qa_imgs: list[tuple[str, Image.Image]] = []
    for fname, dname, fn, target_cells, shadow, draw_mode, tags in prop_specs:
        im = fn()
        im.save(OUT_DIR / fname, optimize=True)
        w, h = im.size
        default_ppi = max(96, int(round(max(w, h) / target_cells)))
        rel_path = f"props/sunspire_oasis/{fname}"
        entry = {
            "path": rel_path,
            "displayName": dname,
            "category": "object",
            "tags": tags,
            "drawMode": draw_mode,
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
        qa_imgs.append((dname, im))

    # Emit 2 crisp dark-checkerboard QA sheets (30 + 27)
    for b_idx, chunk in enumerate([qa_imgs[:32], qa_imgs[32:]]):
        cols = 8
        rows = math.ceil(len(chunk) / cols)
        cw, ch = 180, 200
        qa = Image.new("RGB", (cols * cw, rows * ch), (18, 22, 30))
        dr = ImageDraw.Draw(qa)
        for i, (label, im) in enumerate(chunk):
            r, c = divmod(i, cols)
            ox, oy = c * cw + 6, r * ch + 6
            chk = make_checker(168, 168)
            prev = im.copy()
            prev.thumbnail((160, 160), Image.Resampling.LANCZOS)
            chk.paste(prev, ((168 - prev.width) // 2, (168 - prev.height) // 2), prev)
            qa.paste(chk, (ox, oy))
            dr.text((ox, oy + 172), f"{b_idx * 32 + i + 1}. {label[:22]}", fill=(238, 242, 248))
        out_qa = SCRATCH_DIR / f"oasis_qa_{b_idx + 1}.png"
        qa.save(out_qa)
        print(f"Saved Oasis QA sheet -> {out_qa} ({len(chunk)} props)")

    # 3 Seamless Terrains + 2x2 QA
    ter_specs = [
        ("desert_wind_rippled_dunes.png", "Wind-Rippled Golden Desert Dunes", paint_desert_dunes_terrain, ["sunspire_oasis", "desert", "sand", "dunes", "outdoor", "terrain"]),
        ("desert_carved_sandstone_plaza.png", "Carved Sandstone Oasis Bazaar Plaza", paint_sandstone_plaza_terrain, ["sunspire_oasis", "desert", "sandstone", "plaza", "bazaar", "tile", "terrain"]),
        ("desert_lapis_gold_mosaic_floor.png", "Lapis & Gold Djinn Vault Star Mosaic", paint_lapis_gold_mosaic_terrain, ["sunspire_oasis", "djinn", "vault", "lapis", "mosaic", "temple", "interior", "terrain"]),
    ]
    tqa = Image.new("RGB", (3 * 372, 394), (16, 20, 28))
    tdr = ImageDraw.Draw(tqa)
    for idx, (fname, dname, fn, tags) in enumerate(ter_specs):
        tile = fn()
        tile.save(TER_DIR / fname, optimize=True)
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
        sm = tile.convert("RGB").resize((180, 180), Image.Resampling.LANCZOS)
        ox = idx * 372 + 6
        tqa.paste(sm, (ox, 6))
        tqa.paste(sm, (ox + 180, 6))
        tqa.paste(sm, (ox, 186))
        tqa.paste(sm, (ox + 180, 186))
        tdr.text((ox, 370), dname[:36], fill=(238, 242, 248))
    tqa.save(SCRATCH_DIR / "oasis_terrains_2x2_qa.png")

    save_manifest_and_rebuild_dcpack(manifest, assets, rebuild_zip=False)
    print(f"Generated Sunspire Oasis Suite: {len(prop_specs)} props + {len(ter_specs)} terrains = {len(prop_specs) + len(ter_specs)} assets")


if __name__ == "__main__":
    main()
