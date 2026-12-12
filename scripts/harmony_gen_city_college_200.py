"""
Dice Chaos Compass — 200-Asset "Sovereign's Ley College: City Quarter" Studio Harmony Expansion

Generates 200 bespoke 2x-supersampled hand-inked painterly Studio Harmony CC0 assets
under `public/assets/modular-suite-cc0/props/city_ley_college/` across 10 focused sets (20 each):
  1. Collegiate Academic & Cloister Life        (`clc_acad_01`..`20`)
  2. Magipunk Boulevard & Tramway Street Life   (`clc_blvd_01`..`20`)
  3. Copper Alembic Bierhalle & Kitchen         (`clc_tav_01`..`20`)
  4. Silberblatt Bookshop & 2F Bookbindery      (`clc_book_01`..`20`)
  5. Vane's Clockwork Apothecary & Loft         (`clc_apoth_01`..`20`)
  6. Messy Student Boardinghouse & Dorms        (`clc_dorm_01`..`20`)
  7. Scholars' Pocket Park & Café Square        (`clc_park_01`..`20`)
  8. Gilded Scone Bakery, Printshop & Watch     (`clc_civic_01`..`20`)
  9. B1 Ley-Tap Vault, Sewers & Cellars         (`clc_sewer_01`..`20`)
 10. Playable ROOF Skyline & Chase Props        (`clc_roof_01`..`20`)

Upserts all 200 entries into `public/assets/modular-suite-cc0/manifest.json` and writes
dark-checkerboard QA contact sheets for direct visual verification.

Usage: python scripts/harmony_gen_city_college_200.py
"""

from __future__ import annotations

import math
import random
import sys
from pathlib import Path
from typing import Callable
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from harmony_art_engine import (
    MOD_DIR,
    INK,
    INK_MID,
    INK_WARM,
    INK_IRON,
    DD_RED_BASE,
    DD_RED_DEEP,
    DD_RED_HI,
    new_hi,
    apply_painterly_finish,
    draw_beveled_rect,
    draw_wood_planks_box as _engine_wood_planks_box,
    draw_foliage_cluster,
    draw_wrought_scroll,
    blend_rgb,
    shade_rgb,
    vary_rgb,
    save_qa_sheet,
    upsert_manifest_entries,
    dominant_hex,
)

OUT_DIR = MOD_DIR / "props" / "city_ley_college"
OUT_DIR.mkdir(parents=True, exist_ok=True)
QA_DIR = Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\a37939fb-1935-44a5-aa66-80e2dfe00004\scratch\city_college_qa"
)
QA_DIR.mkdir(parents=True, exist_ok=True)

# Unified Studio Harmony Palette (matching Berlin Magipunk + Sovereign College!)
MAHOGANY = (114, 50, 40)
MAHOGANY_DK = (74, 30, 26)
WALNUT = (96, 64, 42)
OAK = (154, 112, 68)
OAK_LT = (188, 148, 98)
PINE = (198, 162, 112)
SLATE = (74, 86, 102)
SLATE_DK = (46, 54, 68)
STONE = (156, 152, 144)
STONE_LT = (194, 190, 180)
MARBLE = (224, 220, 210)
BRICK = (156, 74, 58)
TERRACOTTA = (186, 94, 64)
BRASS = (206, 164, 74)
BRASS_HI = (242, 210, 122)
COPPER = (190, 108, 66)
VERDIGRIS = (72, 146, 134)
IRON = (62, 68, 76)
IRON_DK = (36, 40, 48)
STEEL = (148, 158, 168)
CYAN_AETHER = (64, 206, 236)
CYAN_GLOW = (154, 240, 255)
VIOLET_ARC = (146, 86, 212)
EMERALD = (44, 128, 84)
EMERALD_LT = (78, 172, 116)
SAGE = (98, 138, 104)
MOSS = (76, 112, 64)
MOSS_DK = (48, 78, 44)
CRIMSON = (164, 44, 50)
BURGUNDY = (118, 34, 44)
NAVY = (44, 72, 108)
OCHRE = (204, 152, 62)
AMBER = (232, 166, 56)
CREAM = (242, 234, 214)
PAPER = (232, 220, 192)
GLASS = (166, 212, 224)
GLASS_DK = (92, 136, 152)
WATER = (56, 108, 118)
SEWER_SLIME = (74, 106, 62)
LEATHER = (132, 78, 46)
PLUM = (106, 58, 98)
ROSE = (198, 104, 116)
TEAL = (54, 126, 128)


def draw_wood_planks_box(
    d: ImageDraw.ImageDraw,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    base_rgb: tuple[int, int, int],
    horizontal: bool = True,
    planks: int = 4,
    seed: int = 1,
    ink_w: int = 4,
) -> None:
    _engine_wood_planks_box(
        d,
        x0,
        y0,
        x1,
        y1,
        base_rgb,
        random.Random(seed),
        horizontal=horizontal,
        n_planks=planks,
        ink_w=ink_w,
    )


def disc(
    d: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    r: float,
    rgb: tuple[int, ...],
    ink_w: int = 4,
) -> None:
    rgb3 = (rgb[0], rgb[1], rgb[2])
    dk = blend_rgb(rgb3, (16, 14, 14), 0.38)
    hi = blend_rgb(rgb3, (254, 248, 234), 0.36)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=dk, outline=INK, width=ink_w)
    d.ellipse([cx - r * 0.84, cy - r * 0.84, cx + r * 0.84, cy + r * 0.84], fill=(*rgb3, 255))
    if r >= 8:
        d.arc(
            [cx - r * 0.66, cy - r * 0.66, cx + r * 0.66, cy + r * 0.66],
            195,
            310,
            fill=hi,
            width=max(2, int(r * 0.14)),
        )


def glow_orb(
    d: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    r: float,
    core_rgb: tuple[int, int, int],
    halo_rgb: tuple[int, int, int] | None = None,
) -> None:
    h_rgb = halo_rgb or core_rgb
    for k, a in ((1.9, 36), (1.45, 72), (1.15, 130)):
        rr = r * k
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(*h_rgb, a))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(*core_rgb, 255), outline=INK, width=3)
    d.ellipse(
        [cx - r * 0.52, cy - r * 0.52, cx + r * 0.15, cy + r * 0.15],
        fill=(248, 252, 255, 220),
    )


def finish_prop(
    im: Image.Image,
    w: int,
    h: int,
    seed: int,
    grain: float = 4.8,
    casts_shadow: bool = True,
) -> Image.Image:
    if casts_shadow:
        alpha_ch = im.split()[3]
        sh_alpha = alpha_ch.point(lambda a: int(a * 0.34))
        sh = Image.new("RGBA", im.size, (14, 12, 14, 0))
        sh.putalpha(sh_alpha)
        sh = sh.filter(ImageFilter.GaussianBlur(7.0))
        canvas = Image.new("RGBA", im.size, (0, 0, 0, 0))
        canvas.alpha_composite(sh, (5, 7))
        canvas.alpha_composite(im)
        return apply_painterly_finish(canvas, w, h, seed=seed, grain=grain, warm_bevel=True)
    return apply_painterly_finish(im, w, h, seed=seed, grain=grain, warm_bevel=False)


def draw_book_row(
    d: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    rng: random.Random,
    cols: list[tuple[int, int, int]] | None = None,
) -> None:
    palette = cols or [BURGUNDY, NAVY, EMERALD, OCHRE, LEATHER, PLUM, CRIMSON, WALNUT, VERDIGRIS]
    x = x0
    while x < x1 - 14:
        bw = min(rng.randint(14, 24), x1 - x)
        if bw < 10:
            break
        col = vary_rgb(rng.choice(palette), rng, 10)
        dy0 = rng.randint(0, 6)
        dy1 = rng.randint(0, 6)
        draw_beveled_rect(d, x, y0 + dy0, x + bw, y1 - dy1, col, radius=3, ink_w=3)
        d.line([(x + 3, y0 + dy0 + 4), (x + bw - 3, y0 + dy0 + 4)], fill=CREAM, width=2)
        d.line([(x + 3, y1 - dy1 - 6), (x + bw - 3, y1 - dy1 - 6)], fill=BRASS_HI, width=2)
        x += bw + 2


def draw_striped_canopy(
    d: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    col_a: tuple[int, int, int],
    col_b: tuple[int, int, int],
    stripes: int = 7,
) -> None:
    draw_beveled_rect(d, x0, y0, x1, y1, col_a, radius=10, ink_w=6)
    sw = (x1 - x0 - 16) / stripes
    for i in range(stripes):
        sx0 = int(x0 + 8 + i * sw)
        sx1 = int(x0 + 8 + (i + 1) * sw)
        col = col_a if i % 2 == 0 else col_b
        d.rectangle([sx0, y0 + 8, sx1, y1 - 12], fill=(*col, 255), outline=INK_MID, width=2)
    # Scalloped bottom valance
    for i in range(stripes):
        sx0 = int(x0 + 8 + i * sw)
        sx1 = int(x0 + 8 + (i + 1) * sw)
        col = col_a if i % 2 == 0 else col_b
        d.chord([sx0, y1 - 24, sx1, y1 + 4], 0, 180, fill=(*col, 255), outline=INK, width=4)


def draw_papers_scatter(
    d: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    spread: float,
    count: int,
    rng: random.Random,
    cyan_diagrams: bool = False,
) -> None:
    for _ in range(count):
        px = cx + rng.uniform(-spread, spread)
        py = cy + rng.uniform(-spread * 0.8, spread * 0.8)
        pw = rng.uniform(22, 38)
        ph = rng.uniform(16, 28)
        ang = rng.uniform(-0.7, 0.7)
        ca, sa = math.cos(ang), math.sin(ang)
        corners = []
        for dx, dy in [(-pw / 2, -ph / 2), (pw / 2, -ph / 2), (pw / 2, ph / 2), (-pw / 2, ph / 2)]:
            corners.append((px + dx * ca - dy * sa, py + dx * sa + dy * ca))
        col = vary_rgb(PAPER, rng, 10)
        d.polygon(corners, fill=(*col, 255), outline=INK, width=3)
        ink_col = CYAN_AETHER if cyan_diagrams and rng.random() < 0.55 else INK_MID
        for k in (-0.22, 0.0, 0.22):
            p1 = (px - pw * 0.3 * ca - ph * k * sa, py - pw * 0.3 * sa + ph * k * ca)
            p2 = (px + pw * 0.3 * ca - ph * k * sa, py + pw * 0.3 * sa + ph * k * ca)
            d.line([p1, p2], fill=ink_col, width=2)


def draw_vial(
    d: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    r: float,
    liquid: tuple[int, int, int],
) -> None:
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(*GLASS_DK, 235), outline=INK, width=3)
    d.ellipse([cx - r * 0.72, cy - r * 0.72, cx + r * 0.72, cy + r * 0.72], fill=(*liquid, 255))
    d.ellipse([cx - r * 0.38, cy - r * 0.38, cx + r * 0.38, cy + r * 0.38], fill=(*OAK, 255), outline=INK, width=2)


def draw_gear(
    d: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    r_out: float,
    r_in: float,
    teeth: int,
    rgb: tuple[int, int, int],
) -> None:
    pts = []
    for i in range(teeth * 2):
        a = (i / (teeth * 2)) * math.tau
        r = r_out if i % 2 == 0 else r_out * 0.8
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    d.polygon(pts, fill=(*rgb, 255), outline=INK, width=3)
    d.ellipse([cx - r_in, cy - r_in, cx + r_in, cy + r_in], fill=(*IRON_DK, 255), outline=INK, width=3)


# Spec record: (slug, displayName, w, h, tags, drawMode, castsShadow, generator_fn)
AssetSpec = tuple[str, str, int, int, list[str], str, bool, Callable[[int], Image.Image]]


def build_category_1_academic() -> list[AssetSpec]:
    """20 Collegiate Academic & Cloister Life Props."""

    def g01(seed: int) -> Image.Image:  # Cloister Carved Stone Window Bench
        w, h = 192, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 22, W - 16, H - 22, STONE, radius=10, ink_w=6)
        draw_beveled_rect(d, 28, 34, W - 28, H - 34, STONE_LT, radius=6, ink_w=4)
        draw_beveled_rect(d, 64, 40, W - 64, H - 40, CRIMSON, radius=10, ink_w=4)
        for bx in (42, W - 42):
            disc(d, bx, H / 2, 16, BRASS, 3)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Colorable House Crest Wall Banner
        w, h = 112, 176
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 22, W - 20, 44, BRASS, radius=8, ink_w=5)
        disc(d, 24, 33, 14, BRASS_HI, 4)
        disc(d, W - 24, 33, 14, BRASS_HI, 4)
        pts = [(36, 44), (W - 36, 44), (W - 36, H - 72), (W // 2, H - 22), (36, H - 72)]
        d.polygon(pts, fill=(*DD_RED_BASE, 255), outline=INK, width=6)
        inner = [(52, 60), (W - 52, 60), (W - 52, H - 82), (W // 2, H - 42), (52, H - 82)]
        d.polygon(inner, fill=(*DD_RED_DEEP, 255), outline=(*BRASS_HI, 255), width=4)
        # Gold compass/star emblem
        cx, cy = W // 2, H // 2 - 10
        star = []
        for i in range(16):
            a = i * math.tau / 16
            r = 46 if i % 2 == 0 else 18
            star.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
        d.polygon(star, fill=(*BRASS_HI, 255), outline=INK, width=4)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Marble Founder Bust on Pedestal
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 24, 24, W - 24, H - 24, STONE, radius=10, ink_w=6)
        draw_beveled_rect(d, 40, 40, W - 40, H - 40, MARBLE, radius=8, ink_w=4)
        disc(d, W / 2, H / 2 + 12, 46, STONE_LT, 5)
        disc(d, W / 2, H / 2 - 4, 30, MARBLE, 5)
        d.arc([W / 2 - 28, H / 2 - 32, W / 2 + 28, H / 2 + 24], 200, 340, fill=BRASS, width=6)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Collegiate Umbrella & Cane Stand
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 68, BRASS, 6)
        disc(d, W / 2, H / 2, 54, IRON_DK, 4)
        for dx, dy, col in [(-18, -14, CRIMSON), (18, -10, NAVY), (-6, 18, EMERALD), (22, 14, WALNUT)]:
            disc(d, W / 2 + dx, H / 2 + dy, 16, col, 4)
            disc(d, W / 2 + dx - 3, H / 2 + dy - 3, 6, BRASS_HI, 2)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Tiered Arcane Lecture Desk Row (3-seat)
        w, h = 256, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 18, 20, W - 18, H - 84, OAK, horizontal=True, planks=3, seed=seed)
        draw_wood_planks_box(d, 26, H - 64, W - 26, H - 20, WALNUT, horizontal=True, planks=2, seed=seed + 1)
        for sx in (96, W // 2, W - 96):
            draw_papers_scatter(d, sx, 68, 16, 2, rng, cyan_diagrams=True)
            disc(d, sx + 38, 48, 8, IRON_DK, 3)
            d.line([(sx + 38, 48), (sx + 56, 30)], fill=CREAM, width=4)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Glowing Chalk Ley-Diagram Lectern
        w, h = 144, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 24, 24, W - 24, H - 24, MAHOGANY, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, 48, 38, W - 48, H - 38, SLATE_DK, radius=6, ink_w=4)
        glow_orb(d, W / 2, H / 2, 22, CYAN_GLOW, CYAN_AETHER)
        d.ellipse([W / 2 - 46, H / 2 - 34, W / 2 + 46, H / 2 + 34], outline=(*CYAN_AETHER, 230), width=4)
        for a in (0, 60, 120):
            rad = math.radians(a)
            d.line(
                [
                    (W / 2 - math.cos(rad) * 44, H / 2 - math.sin(rad) * 32),
                    (W / 2 + math.cos(rad) * 44, H / 2 + math.sin(rad) * 32),
                ],
                fill=(*BRASS_HI, 220),
                width=3,
            )
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Glass Bell-Jar Specimen Cabinet
        w, h = 192, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, WALNUT, horizontal=True, planks=3, seed=seed)
        for cx, col in [(88, CYAN_AETHER), (W / 2, EMERALD_LT), (W - 88, VIOLET_ARC)]:
            disc(d, cx, H / 2, 46, GLASS, 5)
            glow_orb(d, cx, H / 2, 18, col)
            disc(d, cx, H / 2, 8, BRASS_HI, 2)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Arcane Resonance Tuning-Fork Stand
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 74, WALNUT, 6)
        disc(d, W / 2, H / 2, 56, BRASS, 4)
        glow_orb(d, W / 2, H / 2, 24, CYAN_GLOW, CYAN_AETHER)
        for dx in (-26, 26):
            draw_beveled_rect(d, W / 2 + dx - 8, 36, W / 2 + dx + 8, H - 36, STEEL, radius=5, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Rolled Diplomas & Crimson Wax-Seal Tray
        w, h = 112, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 18, W - 18, H - 18, MAHOGANY, radius=10, ink_w=5)
        draw_beveled_rect(d, 30, 30, W - 30, H - 30, EMERALD, radius=6, ink_w=3)
        for ry in (54, 80, 106):
            draw_beveled_rect(d, 44, ry - 9, W - 44, ry + 9, CREAM, radius=6, ink_w=3)
            disc(d, W / 2 + (ry - 80) * 0.4, ry, 10, CRIMSON, 3)
        return finish_prop(im, w, h, seed)

    def g10(seed: int) -> Image.Image:  # Collegiate Notice Kiosk w/ Duel Flyers
        w, h = 160, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_beveled_rect(d, 18, 22, W - 18, H - 22, IRON, radius=8, ink_w=6)
        draw_wood_planks_box(d, 32, 34, W - 32, H - 34, OAK, horizontal=True, planks=3, seed=seed)
        draw_papers_scatter(d, W / 2, H / 2, 80, 7, rng, cyan_diagrams=True)
        for px in (36, W - 36):
            disc(d, px, H / 2, 14, BRASS, 4)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Academic Trophy & Silver Cup Vitrine
        w, h = 176, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, MAHOGANY, radius=8, ink_w=6)
        draw_beveled_rect(d, 30, 30, W - 30, H - 30, NAVY, radius=5, ink_w=4)
        for cx, r, col in [(88, 26, BRASS_HI), (W / 2, 34, BRASS), (W - 88, 24, STEEL)]:
            disc(d, cx, H / 2, r, col, 4)
            disc(d, cx, H / 2, r * 0.45, CREAM, 2)
        d.line([(36, 40), (W - 60, 40)], fill=(235, 248, 255, 110), width=8)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Stacked Spell-Exam Booklets & Red Ink
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_papers_scatter(d, W / 2 - 10, H / 2, 26, 6, rng, cyan_diagrams=True)
        disc(d, W - 46, 52, 18, CRIMSON, 4)
        d.line([(W - 46, 52), (W - 18, 22)], fill=CREAM, width=5)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Bronze Campus Sundial Plaza Marker
        w, h = 144, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 114, STONE, 6)
        disc(d, W / 2, H / 2, 92, STONE_LT, 4)
        disc(d, W / 2, H / 2, 66, BRASS, 5)
        for i in range(12):
            a = i * math.tau / 12
            d.line(
                [
                    (W / 2 + math.cos(a) * 40, H / 2 + math.sin(a) * 40),
                    (W / 2 + math.cos(a) * 62, H / 2 + math.sin(a) * 62),
                ],
                fill=INK,
                width=4,
            )
        d.polygon([(W / 2, H / 2 - 48), (W / 2 + 16, H / 2 + 12), (W / 2 - 16, H / 2 + 12)], fill=(*VERDIGRIS, 255), outline=INK, width=4)
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Glowing Ley-Fountain Rune Inlay Tile (Ground Overlay)
        w, h = 160, 160
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        cx, cy = W / 2, H / 2
        d.ellipse([30, 30, W - 30, H - 30], outline=(*BRASS, 220), width=10)
        d.ellipse([46, 46, W - 46, H - 46], outline=(*CYAN_AETHER, 240), width=8)
        d.ellipse([80, 80, W - 80, H - 80], outline=(*CYAN_GLOW, 210), width=5)
        for i in range(8):
            a = i * math.tau / 8
            d.line(
                [(cx + math.cos(a) * 76, cy + math.sin(a) * 76), (cx + math.cos(a) * 124, cy + math.sin(a) * 124)],
                fill=(*CYAN_AETHER, 220),
                width=6,
            )
            glow_orb(d, cx + math.cos(a) * 102, cy + math.sin(a) * 102, 10, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g15(seed: int) -> Image.Image:  # Student Book-Satchel & Cloak Bench
        w, h = 176, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, OAK, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, 44, 34, 128, H - 34, LEATHER, radius=10, ink_w=4)
        draw_beveled_rect(d, 74, 48, 98, H - 48, BRASS, radius=4, ink_w=2)
        draw_beveled_rect(d, W - 150, 30, W - 42, H - 30, NAVY, radius=16, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Brass Astrolabe Floor Stand
        w, h = 128, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 92, WALNUT, 6)
        disc(d, W / 2, H / 2, 74, BRASS, 5)
        d.ellipse([W / 2 - 58, H / 2 - 28, W / 2 + 58, H / 2 + 28], outline=(*BRASS_HI, 255), width=6)
        d.ellipse([W / 2 - 28, H / 2 - 58, W / 2 + 28, H / 2 + 58], outline=(*BRASS_HI, 255), width=6)
        glow_orb(d, W / 2, H / 2, 20, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Faculty Rolling Tea-Cart w/ Porcelain
        w, h = 144, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 22, 22, W - 34, H - 22, MAHOGANY, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, W - 34, 32, W - 18, H - 32, BRASS, radius=6, ink_w=4)
        disc(d, 96, H / 2, 34, CREAM, 4)
        disc(d, 96, H / 2, 16, BRASS_HI, 3)
        for cy in (58, H - 58):
            disc(d, 174, cy, 20, CREAM, 3)
            disc(d, 174, cy, 11, AMBER, 2)
        return finish_prop(im, w, h, seed)

    def g18(seed: int) -> Image.Image:  # Illuminated Campus Atlas Map Easel
        w, h = 160, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 22, W - 22, H - 22, OAK, radius=8, ink_w=6)
        draw_beveled_rect(d, 38, 34, W - 38, H - 34, PAPER, radius=4, ink_w=4)
        d.rectangle([62, 54, 128, H - 54], fill=(*BRICK, 255), outline=INK, width=3)
        disc(d, W / 2 + 8, H / 2, 26, CYAN_AETHER, 3)
        disc(d, W - 78, H / 2, 30, VERDIGRIS, 3)
        return finish_prop(im, w, h, seed)

    def g19(seed: int) -> Image.Image:  # Wand & Focus Calibration Rack
        w, h = 160, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 22, W - 18, H - 22, WALNUT, horizontal=True, planks=2, seed=seed)
        for i, col in enumerate([OAK_LT, MAHOGANY, STONE_LT, VIOLET_ARC, CYAN_AETHER]):
            x = 46 + i * 56
            draw_beveled_rect(d, x, 34, x + 16, H - 34, col, radius=5, ink_w=3)
            glow_orb(d, x + 8, 42, 7, CYAN_GLOW if i % 2 == 0 else AMBER)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Arcane Sparring Target Dummy & Rune Rings
        w, h = 128, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 92, OAK, 6)
        d.ellipse([W / 2 - 74, H / 2 - 74, W / 2 + 74, H / 2 + 74], outline=(*CRIMSON, 255), width=10)
        draw_beveled_rect(d, 44, H / 2 - 18, W - 44, H / 2 + 18, OAK_LT, radius=8, ink_w=5)
        disc(d, W / 2, H / 2, 38, PAPER, 5)
        disc(d, W / 2, H / 2, 18, CRIMSON, 4)
        return finish_prop(im, w, h, seed)

    t = ["prop", "object", "city_ley_college", "academic", "college", "harmony_200", "cc0"]
    return [
        ("clc_acad_01_cloister_window_bench.png", "Cloister Stone Window Bench", 192, 80, t, "normal", True, g01),
        ("clc_acad_02_house_crest_banner_col.png", "Collegiate House Crest Banner (Colorable)", 112, 176, t + ["colorable"], "dd_red", True, g02),
        ("clc_acad_03_founder_marble_bust.png", "Marble Founder Bust on Pedestal", 112, 112, t, "normal", True, g03),
        ("clc_acad_04_umbrella_cane_stand.png", "Brass Umbrella & Cane Stand", 96, 96, t, "normal", True, g04),
        ("clc_acad_05_lecture_desk_row.png", "Tiered Arcane Lecture Desk Row", 256, 112, t, "normal", True, g05),
        ("clc_acad_06_ley_diagram_lectern.png", "Glowing Ley-Diagram Lectern", 144, 112, t, "normal", True, g06),
        ("clc_acad_07_belljar_specimen_cabinet.png", "Bell-Jar Specimen Cabinet", 192, 96, t, "normal", True, g07),
        ("clc_acad_08_ley_tuning_fork_stand.png", "Arcane Resonance Tuning-Fork Stand", 112, 112, t, "normal", True, g08),
        ("clc_acad_09_diploma_wax_seal_tray.png", "Diplomas & Crimson Wax-Seal Tray", 112, 80, t, "normal", True, g09),
        ("clc_acad_10_duel_notice_kiosk.png", "Collegiate Notice Kiosk w/ Duel Flyers", 160, 96, t, "normal", True, g10),
        ("clc_acad_11_trophy_vitrine.png", "Academic Trophy & Silver Cup Vitrine", 176, 96, t, "normal", True, g11),
        ("clc_acad_12_exam_booklets_ink.png", "Spell-Exam Booklets & Red Inkwell", 96, 96, t, "normal", True, g12),
        ("clc_acad_13_campus_sundial_plaza.png", "Bronze Campus Sundial Pedestal", 144, 144, t, "normal", True, g13),
        ("clc_acad_14_ley_fountain_rune_inlay.png", "Ley-Fountain Rune Inlay Overlay", 160, 160, t + ["decal"], "normal", False, g14),
        ("clc_acad_15_satchel_cloak_bench.png", "Student Book-Satchel & Cloak Bench", 176, 80, t, "normal", True, g15),
        ("clc_acad_16_astrolabe_floor_stand.png", "Brass Astrolabe Floor Stand", 128, 128, t, "normal", True, g16),
        ("clc_acad_17_faculty_tea_cart.png", "Faculty Porcelain Tea Cart", 144, 96, t, "normal", True, g17),
        ("clc_acad_18_campus_atlas_easel.png", "Illuminated Campus Atlas Map Easel", 160, 112, t, "normal", True, g18),
        ("clc_acad_19_wand_calibration_rack.png", "Wand & Focus Calibration Rack", 160, 80, t, "normal", True, g19),
        ("clc_acad_20_arcane_sparring_target.png", "Arcane Sparring Target Dummy", 128, 128, t, "normal", True, g20),
    ]


def build_category_2_boulevard() -> list[AssetSpec]:
    """20 Magipunk Boulevard & Tramway Street Life Props."""

    def g01(seed: int) -> Image.Image:  # Zeitungsstand Newspaper & Tram-Ticket Kiosk
        w, h = 224, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_beveled_rect(d, 22, 24, W - 22, H - 24, VERDIGRIS, radius=16, ink_w=6)
        draw_beveled_rect(d, 40, 40, W - 40, H - 40, EMERALD, radius=10, ink_w=4)
        draw_beveled_rect(d, 64, 56, W - 64, H - 56, BRASS, radius=8, ink_w=4)
        draw_papers_scatter(d, W / 2, H - 30, 110, 5, rng)
        disc(d, W / 2, H / 2, 34, VERDIGRIS, 5)
        disc(d, W / 2, H / 2, 14, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Roasted Chestnut & Pretzel Brass Street Cart
        w, h = 192, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 30, 26, W - 44, H - 26, MAHOGANY, horizontal=True, planks=4, seed=seed)
        draw_striped_canopy(d, 38, 30, W - 52, H - 34, CRIMSON, CREAM, stripes=6)
        disc(d, 96, H / 2, 30, COPPER, 5)
        glow_orb(d, 96, H / 2, 12, AMBER)
        draw_beveled_rect(d, W - 44, 48, W - 16, 62, IRON, radius=4, ink_w=3)
        draw_beveled_rect(d, W - 44, H - 62, W - 16, H - 48, IRON, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Ornate Brass 4-Face Boulevard Street Clock
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 68, IRON, 6)
        disc(d, W / 2, H / 2, 50, BRASS, 5)
        disc(d, W / 2, H / 2, 34, CREAM, 4)
        d.line([(W / 2, H / 2), (W / 2, H / 2 - 22)], fill=INK, width=5)
        d.line([(W / 2, H / 2), (W / 2 + 18, H / 2 + 8)], fill=INK, width=4)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Magipunk Aether-Battery Delivery Carriage
        w, h = 256, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for wx, wy in [(116, 26), (W - 104, 26), (116, H - 26), (W - 104, H - 26)]:
            draw_beveled_rect(d, wx - 30, wy - 10, wx + 30, wy + 10, IRON_DK, radius=4, ink_w=4)
        draw_beveled_rect(d, 34, 34, W - 94, H - 34, NAVY, radius=12, ink_w=6)
        draw_wood_planks_box(d, 50, 48, W - 110, H - 48, OAK, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, W - 94, 44, W - 30, H - 44, COPPER, radius=10, ink_w=5)
        glow_orb(d, W - 56, H / 2, 18, CYAN_GLOW, CYAN_AETHER)
        for hy in (58, H - 58):
            disc(d, W - 26, hy, 10, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Hand-Truck Stacked w/ Book Crates
        w, h = 128, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 34, W - 44, H - 34, IRON, radius=5, ink_w=4)
        draw_wood_planks_box(d, 36, 24, W - 54, H - 24, PINE, horizontal=True, planks=4, seed=seed)
        draw_wood_planks_box(d, 52, 38, W - 70, H - 38, OAK, horizontal=False, planks=3, seed=seed + 2)
        for hy in (46, H - 46):
            draw_beveled_rect(d, W - 54, hy - 7, W - 16, hy + 7, IRON, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Chalk A-Frame Café Menu Board
        w, h = 80, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 18, W - 22, H - 18, WALNUT, radius=6, ink_w=5)
        draw_beveled_rect(d, 34, 30, W - 34, H - 30, SLATE_DK, radius=3, ink_w=3)
        for ly in (50, 74, 98, 122, 144):
            d.line([(44, ly), (W - 44, ly)], fill=CREAM if ly % 4 == 2 else AMBER, width=4)
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Boulevard Tram Waiting Bench (Cast-Iron & Oak)
        w, h = 192, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 22, 22, W - 22, H - 22, OAK, horizontal=True, planks=4, seed=seed)
        for ix in (38, W // 2, W - 38):
            draw_beveled_rect(d, ix - 8, 16, ix + 8, H - 16, IRON, radius=4, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Cast-Iron Bollard Trio w/ Brass Finials
        w, h = 208, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wrought_scroll(d, 40, H / 2, W - 40, 14, IRON, BRASS)
        for bx in (42, W / 2, W - 42):
            disc(d, bx, H / 2, 26, IRON, 5)
            disc(d, bx, H / 2, 13, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Sidewalk Potted Laurel Bay Tree
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        disc(d, W / 2, H / 2, 74, TERRACOTTA, 6)
        disc(d, W / 2, H / 2, 58, WALNUT, 3)
        draw_foliage_cluster(d, W / 2, H / 2, 56, 56, EMERALD, rng, n_leaves=18, blossom_rgb=CREAM)
        return finish_prop(im, w, h, seed)

    def g10(seed: int) -> Image.Image:  # Morning Milk-Cans & Bread Delivery Crates
        w, h = 128, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 20, 22, 146, H - 22, PINE, horizontal=True, planks=4, seed=seed)
        for lx in (44, 82, 120):
            draw_beveled_rect(d, lx - 14, 38, lx + 14, H - 38, OCHRE, radius=10, ink_w=3)
        for mx, my in [(186, 62), (218, 96), (182, 130)]:
            disc(d, mx, my, 24, STEEL, 4)
            disc(d, mx, my, 10, BRASS, 2)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Boulevard Steam Grate w/ Rising Vapor Decal
        w, h = 128, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 26, 26, W - 26, H - 26, IRON, radius=6, ink_w=5)
        for gx in range(44, W - 40, 18):
            d.line([(gx, 34), (gx, H - 34)], fill=IRON_DK, width=7)
        for cx, cy, r in [(100, 90, 44), (146, 80, 38), (124, 112, 34)]:
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(226, 238, 246, 72))
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g12(seed: int) -> Image.Image:  # Tram Conductor Signal Box & Bell Post
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 34, 30, W - 34, H - 30, VERDIGRIS, radius=10, ink_w=6)
        disc(d, W / 2, H / 2 - 14, 18, AMBER, 4)
        disc(d, W / 2, H / 2 + 24, 16, EMERALD_LT, 4)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Student Bicycle Leaning Against Iron Rail
        w, h = 160, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 22, W - 20, 40, IRON, radius=6, ink_w=4)
        # Wheels & frame
        draw_beveled_rect(d, 36, 56, 118, 76, IRON_DK, radius=8, ink_w=4)
        draw_beveled_rect(d, W - 118, 56, W - 36, 76, IRON_DK, radius=8, ink_w=4)
        d.line([(76, 66), (W - 76, 66)], fill=CRIMSON, width=10)
        draw_beveled_rect(d, W - 110, 44, W - 96, 94, STEEL, radius=4, ink_w=3)
        draw_beveled_rect(d, 100, 50, 140, 84, LEATHER, radius=8, ink_w=3)
        draw_beveled_rect(d, W - 78, 46, W - 36, 86, OAK_LT, radius=6, ink_w=3)  # front book basket
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Crimson Royal Post Pillar-Box w/ Parcels
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 62, CRIMSON, 6)
        disc(d, W / 2, H / 2, 42, BURGUNDY, 4)
        disc(d, W / 2, H / 2, 18, BRASS_HI, 3)
        draw_beveled_rect(d, W - 54, H - 56, W - 14, H - 20, OAK_LT, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Cobble Curb Flower-Trough (Marigold & Ivy)
        w, h = 192, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, STONE, radius=8, ink_w=6)
        draw_beveled_rect(d, 30, 30, W - 30, H - 30, WALNUT, radius=4, ink_w=3)
        for cx in range(64, W - 48, 56):
            draw_foliage_cluster(d, cx, H / 2, 34, 24, MOSS, rng, n_leaves=10, blossom_rgb=AMBER)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Iron Streetlamp w/ Collegiate Pennant
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 54, IRON, 6)
        glow_orb(d, W / 2, H / 2, 26, AMBER, BRASS_HI)
        d.polygon([(W / 2 + 12, H / 2 - 14), (W - 16, H / 2 - 22), (W - 28, H / 2 + 8), (W / 2 + 12, H / 2 + 14)], fill=(*NAVY, 255), outline=INK, width=4)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Student Luggage Trunk Cluster at Tram Stop
        w, h = 160, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 26, 174, H - 34, LEATHER, radius=10, ink_w=5)
        for bx in (56, 138):
            draw_beveled_rect(d, bx - 7, 26, bx + 7, H - 34, BRASS, radius=2, ink_w=3)
        draw_beveled_rect(d, 152, 54, W - 22, H - 22, NAVY, radius=8, ink_w=5)
        draw_beveled_rect(d, 204, 54, 224, H - 22, BRASS, radius=2, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g18(seed: int) -> Image.Image:  # Wet Granite Puddle Reflection Decal
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for cx, cy, rx, ry, col in [
            (150, 110, 120, 62, (36, 54, 72)),
            (220, 124, 90, 50, (44, 68, 88)),
            (175, 104, 80, 36, (94, 152, 186)),
        ]:
            d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(*col, 108))
        d.arc([94, 72, 236, 132], 190, 320, fill=(210, 238, 252, 120), width=5)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g19(seed: int) -> Image.Image:  # Tram Rail Aether Electrical Junction Box
        w, h = 112, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 24, 22, W - 24, H - 22, IRON, radius=8, ink_w=6)
        draw_beveled_rect(d, 40, 36, W - 40, H - 36, SLATE, radius=4, ink_w=3)
        glow_orb(d, W / 2 - 22, H / 2, 14, CYAN_GLOW, CYAN_AETHER)
        disc(d, W / 2 + 26, H / 2, 16, COPPER, 4)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Street Vendor Parasol Canopy (Colorable)
        w, h = 160, 160
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        cx, cy = W / 2, H / 2
        for i in range(8):
            a0 = i * math.tau / 8
            a1 = (i + 1) * math.tau / 8
            col = DD_RED_BASE if i % 2 == 0 else DD_RED_HI
            pts = [(cx, cy), (cx + math.cos(a0) * 124, cy + math.sin(a0) * 124), (cx + math.cos(a1) * 124, cy + math.sin(a1) * 124)]
            d.polygon(pts, fill=(*col, 255), outline=INK, width=5)
        disc(d, cx, cy, 18, BRASS_HI, 4)
        return finish_prop(im, w, h, seed)

    t = ["prop", "object", "city_ley_college", "boulevard", "street", "tram", "harmony_200", "cc0"]
    return [
        ("clc_blvd_01_zeitungsstand_kiosk.png", "Boulevard Newspaper & Ticket Kiosk", 224, 144, t, "normal", True, g01),
        ("clc_blvd_02_chestnut_pretzel_cart.png", "Chestnut & Pretzel Brass Street Cart", 192, 112, t, "normal", True, g02),
        ("clc_blvd_03_brass_street_clock.png", "Ornate Brass 4-Face Street Clock", 96, 96, t, "normal", True, g03),
        ("clc_blvd_04_aether_delivery_carriage.png", "Magipunk Aether Delivery Carriage", 256, 128, t, "normal", True, g04),
        ("clc_blvd_05_book_crate_handtruck.png", "Hand-Truck w/ Book Crates", 128, 96, t, "normal", True, g05),
        ("clc_blvd_06_chalk_menu_aframe.png", "Chalk A-Frame Menu Board", 80, 96, t, "normal", True, g06),
        ("clc_blvd_07_tram_waiting_bench.png", "Cast-Iron & Oak Tram Waiting Bench", 192, 80, t, "normal", True, g07),
        ("clc_blvd_08_bollard_trio_brass.png", "Cast-Iron Bollard Trio w/ Brass Finials", 208, 64, t, "normal", True, g08),
        ("clc_blvd_09_potted_laurel_bay_tree.png", "Sidewalk Potted Laurel Bay Tree", 112, 112, t, "normal", True, g09),
        ("clc_blvd_10_milk_bread_delivery.png", "Milk Cans & Bread Delivery Crate", 128, 96, t, "normal", True, g10),
        ("clc_blvd_11_steam_grate_vapor.png", "Boulevard Steam Grate w/ Vapor", 128, 96, t + ["decal"], "normal", False, g11),
        ("clc_blvd_12_tram_signal_bell_box.png", "Tram Conductor Signal Box", 96, 96, t, "normal", True, g12),
        ("clc_blvd_13_bicycle_iron_rail.png", "Student Bicycle on Iron Rail", 160, 80, t, "normal", True, g13),
        ("clc_blvd_14_royal_pillar_postbox.png", "Crimson Royal Post Pillar-Box", 96, 96, t, "normal", True, g14),
        ("clc_blvd_15_curb_marigold_trough.png", "Stone Curb Marigold Planter Trough", 192, 80, t, "normal", True, g15),
        ("clc_blvd_16_streetlamp_pennant.png", "Boulevard Lamp w/ College Pennant", 112, 112, t, "normal", True, g16),
        ("clc_blvd_17_student_luggage_trunks.png", "Student Luggage Trunks at Tram Stop", 160, 112, t, "normal", True, g17),
        ("clc_blvd_18_wet_cobble_puddle_decal.png", "Wet Cobble Puddle Reflection Decal", 176, 112, t + ["decal"], "normal", False, g18),
        ("clc_blvd_19_tram_aether_junction.png", "Tram Rail Aether Junction Box", 112, 96, t, "normal", True, g19),
        ("clc_blvd_20_vendor_parasol_col.png", "Street Vendor Parasol Canopy (Colorable)", 160, 160, t + ["colorable"], "dd_red", True, g20),
    ]


def build_category_3_tavern() -> list[AssetSpec]:
    """20 'The Copper Alembic' Student Bierhalle & Kitchen Props."""

    def g01(seed: int) -> Image.Image:  # High-Res Oak Student Pub Table w/ Steins
        w, h = 224, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 20, 26, W - 20, H - 26, OAK, horizontal=True, planks=4, seed=seed)
        for mx, my in [(82, 86), (176, 146), (296, 92), (356, 152)]:
            disc(d, mx, my, 18, BRASS, 4)
            disc(d, mx, my, 12, CREAM, 2)
        draw_beveled_rect(d, 204, 90, 264, 154, PAPER, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Round Brass-Rim Tavern Table
        w, h = 144, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 110, BRASS, 6)
        disc(d, W / 2, H / 2, 98, WALNUT, 4)
        for bx, by in [(W / 2 - 36, H / 2 - 22), (W / 2 + 34, H / 2 + 24)]:
            disc(d, bx, by, 18, AMBER, 4)
            disc(d, bx, by, 11, CREAM, 2)
        disc(d, W / 2, H / 2, 14, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Padded Tavern Barstool (Colorable)
        w, h = 72, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 50, WALNUT, 5)
        disc(d, W / 2, H / 2, 38, DD_RED_BASE, 4)
        disc(d, W / 2 - 8, H / 2 - 8, 12, DD_RED_HI, 2)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Curved Oak Pub Settle Bench
        w, h = 192, 88
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, WALNUT, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, 32, 42, W - 32, H - 28, CRIMSON, radius=10, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Polished Brass 4-Spout Beer Tap Tower
        w, h = 144, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 22, W - 20, H - 22, IRON, radius=8, ink_w=5)
        draw_beveled_rect(d, 34, 34, W - 34, H - 34, BRASS, radius=6, ink_w=4)
        for tx in (64, 116, 168, 220):
            disc(d, tx, H / 2, 16, BRASS_HI, 3)
            disc(d, tx, H / 2 + 22, 8, CRIMSON if tx % 32 == 0 else EMERALD, 2)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Copper Mash-Tun Brewing Vat w/ Gauges
        w, h = 160, 160
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 120, COPPER, 6)
        disc(d, W / 2, H / 2, 92, blend_rgb(COPPER, AMBER, 0.35), 4)
        disc(d, W / 2, H / 2, 44, BRASS, 4)
        disc(d, W / 2 + 64, H / 2 - 44, 22, CREAM, 4)
        d.line([(W / 2 + 64, H / 2 - 44), (W / 2 + 76, H / 2 - 54)], fill=CRIMSON, width=4)
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Wooden Stein-Flight Paddle w/ Glowing Ley-Ales
        w, h = 144, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 22, W - 44, H - 22, OAK, horizontal=True, planks=2, seed=seed)
        draw_beveled_rect(d, W - 44, 44, W - 14, H - 44, OAK, radius=8, ink_w=4)
        for i, col in enumerate([AMBER, CYAN_AETHER, CRIMSON, EMERALD_LT]):
            disc(d, 52 + i * 52, H / 2, 18, col, 3)
            disc(d, 52 + i * 52, H / 2, 9, CREAM, 2)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Tavern Daily Specials Chalkboard Frame
        w, h = 144, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 16, W - 16, H - 16, WALNUT, radius=6, ink_w=5)
        draw_beveled_rect(d, 28, 28, W - 28, H - 28, SLATE_DK, radius=3, ink_w=3)
        for ly in (46, 66, 86):
            d.line([(42, ly), (W - 42, ly)], fill=AMBER if ly == 46 else CREAM, width=4)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Brass-and-Amber Pub Lantern Cluster
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 76, IRON, 6)
        for i in range(6):
            a = i * math.tau / 6
            glow_orb(d, W / 2 + math.cos(a) * 52, H / 2 + math.sin(a) * 52, 16, AMBER, BRASS_HI)
        disc(d, W / 2, H / 2, 24, BRASS, 4)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g10(seed: int) -> Image.Image:  # Pub Dartboard Cabinet w/ Brass Darts
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, WALNUT, radius=8, ink_w=5)
        disc(d, W / 2, H / 2, 54, IRON_DK, 4)
        disc(d, W / 2, H / 2, 40, CREAM, 3)
        disc(d, W / 2, H / 2, 24, EMERALD, 3)
        disc(d, W / 2, H / 2, 11, CRIMSON, 3)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Student Debate Podium & Brass Gavel Stand
        w, h = 112, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 24, 20, W - 24, H - 20, MAHOGANY, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, 44, 34, W - 44, H - 34, BURGUNDY, radius=6, ink_w=3)
        draw_beveled_rect(d, W / 2 - 22, H / 2 - 8, W / 2 + 22, H / 2 + 8, OAK_LT, radius=4, ink_w=3)
        disc(d, W / 2, H / 2, 12, BRASS_HI, 2)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Oak Keg-Tapping Floor Cradle
        w, h = 128, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 24, 22, W - 24, H - 22, OAK, horizontal=True, planks=5, seed=seed)
        for bx in (54, W - 54):
            draw_beveled_rect(d, bx - 7, 22, bx + 7, H - 22, IRON, radius=2, ink_w=3)
        disc(d, W - 24, H / 2, 14, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Kitchen Spice & Copper-Pan Prep Rack
        w, h = 176, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, PINE, horizontal=True, planks=3, seed=seed)
        for cx, r in [(74, 30), (148, 26), (218, 30)]:
            disc(d, cx, H / 2, r, COPPER, 4)
            disc(d, cx, H / 2, r * 0.55, AMBER, 2)
        for vy in (52, 96, 140):
            draw_vial(d, W - 52, vy, 12, EMERALD if vy == 96 else CRIMSON)
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Hearth Firewood & Iron Cauldron Rack
        w, h = 144, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for ly in range(36, H - 30, 22):
            draw_beveled_rect(d, 24, ly - 9, 144, ly + 9, WALNUT, radius=7, ink_w=4)
        disc(d, W - 74, H / 2, 48, IRON_DK, 5)
        disc(d, W - 74, H / 2, 34, OCHRE, 3)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Serving Tray w/ Pewter Tankards & Pretzels
        w, h = 112, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 18, W - 18, H - 18, WALNUT, radius=14, ink_w=5)
        for cx, cy in [(64, 58), (112, 54), (160, 60)]:
            disc(d, cx, cy, 18, STEEL, 3)
            disc(d, cx, cy, 10, CREAM, 2)
        for px in (74, 142):
            disc(d, px, 112, 20, OCHRE, 4)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Tavern Oak Coat & Cloak Stand
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 62, WALNUT, 5)
        for a, col in [(0, NAVY), (120, CRIMSON), (240, EMERALD)]:
            rad = math.radians(a)
            disc(d, W / 2 + math.cos(rad) * 32, H / 2 + math.sin(rad) * 32, 26, col, 4)
        disc(d, W / 2, H / 2, 16, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Liquor Bottle Back-Bar Shelving
        w, h = 224, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 16, 16, W - 16, H - 16, MAHOGANY, horizontal=True, planks=2, seed=seed)
        cols = [AMBER, EMERALD, CRIMSON, CYAN_AETHER, OCHRE, PLUM]
        for bx in range(44, W - 36, 32):
            draw_vial(d, bx, H / 2, 14, rng.choice(cols))
        return finish_prop(im, w, h, seed)

    def g18(seed: int) -> Image.Image:  # Spilled Ale & Wet Bar-Rag Floor Decal
        w, h = 112, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        d.ellipse([36, 40, W - 34, H - 30], fill=(*AMBER, 130))
        d.ellipse([60, 62, W - 56, H - 46], fill=(*CREAM, 140))
        draw_beveled_rect(d, 54, 62, 118, 118, PAPER, radius=14, ink_w=3)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g19(seed: int) -> Image.Image:  # Kitchen Dumbwaiter & Pulley Hatch
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, IRON, radius=6, ink_w=5)
        draw_wood_planks_box(d, 34, 34, W - 34, H - 34, OAK, horizontal=True, planks=3, seed=seed)
        disc(d, W / 2, H / 2, 18, BRASS, 4)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # House-Crest Wooden Pub Wall Shield
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        pts = [(36, 28), (W - 36, 28), (W - 36, 126), (W / 2, H - 24), (36, 126)]
        d.polygon(pts, fill=(*NAVY, 255), outline=(*BRASS, 255), width=8)
        d.polygon(pts, outline=INK, width=4)
        disc(d, W / 2, 96, 30, BRASS_HI, 4)
        return finish_prop(im, w, h, seed)

    t = ["prop", "object", "city_ley_college", "tavern", "bierhalle", "kitchen", "harmony_200", "cc0"]
    return [
        ("clc_tav_01_student_pub_table.png", "Oak Student Pub Table w/ Steins", 224, 128, t, "normal", True, g01),
        ("clc_tav_02_brass_rim_round_table.png", "Round Brass-Rim Tavern Table", 144, 144, t, "normal", True, g02),
        ("clc_tav_03_padded_barstool_col.png", "Padded Tavern Barstool (Colorable)", 72, 72, t + ["colorable"], "dd_red", True, g03),
        ("clc_tav_04_pub_settle_bench.png", "Curved Oak Pub Settle Bench", 192, 88, t, "normal", True, g04),
        ("clc_tav_05_brass_beer_tap_tower.png", "Polished Brass 4-Spout Tap Tower", 144, 80, t, "normal", True, g05),
        ("clc_tav_06_copper_mash_tun_vat.png", "Copper Mash-Tun Brewing Vat", 160, 160, t, "normal", True, g06),
        ("clc_tav_07_ley_ale_flight_paddle.png", "Ley-Ale Stein Flight Paddle", 144, 64, t, "normal", True, g07),
        ("clc_tav_08_daily_specials_board.png", "Tavern Daily Specials Chalkboard", 144, 64, t, "normal", True, g08),
        ("clc_tav_09_brass_pub_lantern_cluster.png", "Brass-and-Amber Pub Chandelier", 112, 112, t, "normal", False, g09),
        ("clc_tav_10_dartboard_cabinet.png", "Pub Dartboard Cabinet", 96, 96, t, "normal", True, g10),
        ("clc_tav_11_debate_podium_stand.png", "Student Debate Podium Stand", 112, 96, t, "normal", True, g11),
        ("clc_tav_12_oak_keg_cradle.png", "Oak Keg-Tapping Floor Cradle", 128, 96, t, "normal", True, g12),
        ("clc_tav_13_copper_pan_prep_rack.png", "Kitchen Spice & Copper-Pan Rack", 176, 96, t, "normal", True, g13),
        ("clc_tav_14_hearth_firewood_cauldron.png", "Hearth Firewood & Cauldron Rack", 144, 96, t, "normal", True, g14),
        ("clc_tav_15_tankard_pretzel_tray.png", "Pewter Tankards & Pretzels Tray", 112, 80, t, "normal", True, g15),
        ("clc_tav_16_tavern_cloak_stand.png", "Tavern Oak Coat & Cloak Stand", 96, 96, t, "normal", True, g16),
        ("clc_tav_17_liquor_backbar_shelf.png", "Liquor Bottle Back-Bar Shelving", 224, 72, t, "normal", True, g17),
        ("clc_tav_18_spilled_ale_rag_decal.png", "Spilled Ale & Bar-Rag Decal", 112, 96, t + ["decal"], "normal", False, g18),
        ("clc_tav_19_kitchen_dumbwaiter_hatch.png", "Kitchen Dumbwaiter Pulley Hatch", 96, 96, t, "normal", True, g19),
        ("clc_tav_20_house_crest_pub_shield.png", "House-Crest Pub Wall Shield", 112, 112, t, "normal", True, g20),
    ]


def build_category_4_bookshop() -> list[AssetSpec]:
    """20 Silberblatt Arcane Antiquariat & 2F Bookbindery Props."""

    def g01(seed: int) -> Image.Image:  # Tall Mahogany Shelf w/ Brass Rolling Ladder
        w, h = 240, 88
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_beveled_rect(d, 16, 16, W - 16, H - 28, MAHOGANY, radius=8, ink_w=5)
        draw_book_row(d, 28, 28, W - 28, H - 40, rng)
        draw_beveled_rect(d, 22, H - 26, W - 22, H - 14, BRASS, radius=4, ink_w=3)
        draw_beveled_rect(d, W // 2 - 22, H - 46, W // 2 + 22, H - 10, OAK_LT, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Corner L-Shaped Rare Folio Bookcase
        w, h = 176, 176
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_beveled_rect(d, 18, 18, W - 18, 110, MAHOGANY, radius=8, ink_w=5)
        draw_beveled_rect(d, 18, 18, 110, H - 18, MAHOGANY, radius=8, ink_w=5)
        draw_book_row(d, 30, 30, W - 30, 96, rng)
        for by in range(114, H - 38, 24):
            draw_beveled_rect(d, 30, by, 96, by + 18, vary_rgb(rng.choice([BURGUNDY, NAVY, EMERALD, OCHRE]), rng, 8), radius=3, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Precarious Floor Stack of Leather Tomes
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for ox, oy, bw, bh, col in [(0, 0, 112, 86, BURGUNDY), (8, -6, 96, 74, NAVY), (-6, 8, 82, 62, EMERALD), (4, 2, 64, 50, OCHRE)]:
            draw_beveled_rect(d, W / 2 - bw / 2 + ox, H / 2 - bh / 2 + oy, W / 2 + bw / 2 + ox, H / 2 + bh / 2 + oy, col, radius=4, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Rolling Wooden Library Book-Cart
        w, h = 160, 88
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 20, 20, W - 20, H - 20, OAK, horizontal=True, planks=3, seed=seed)
        draw_book_row(d, 38, 32, W - 38, H - 32, rng)
        for hx in (24, W - 24):
            draw_beveled_rect(d, hx - 6, 30, hx + 6, H - 30, BRASS, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Magnifying Folio Inspection Table
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 20, W - 18, H - 20, WALNUT, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, 64, 42, 232, H - 42, CREAM, radius=6, ink_w=4)
        d.line([(148, 44), (148, H - 44)], fill=INK, width=4)
        disc(d, 268, H / 2, 28, GLASS, 5)
        d.line([(286, H / 2 + 18), (318, H / 2 + 50)], fill=BRASS, width=10)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Open Illuminated Grimoire on Velvet Cushion
        w, h = 112, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 22, W - 22, H - 22, PLUM, radius=16, ink_w=5)
        draw_beveled_rect(d, 44, 38, W - 44, H - 38, CREAM, radius=6, ink_w=4)
        d.line([(W / 2, 40), (W / 2, H - 40)], fill=INK, width=4)
        glow_orb(d, W / 2 - 24, H / 2, 12, VIOLET_ARC)
        glow_orb(d, W / 2 + 24, H / 2, 12, BRASS_HI)
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Scroll Cubby Rack w/ Colored Ribbons
        w, h = 160, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, WALNUT, radius=8, ink_w=5)
        for i, col in enumerate([CRIMSON, NAVY, EMERALD, VIOLET_ARC, AMBER]):
            cx = 52 + i * 54
            disc(d, cx, H / 2, 22, CREAM, 4)
            disc(d, cx, H / 2, 9, col, 2)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Antique Brass Cash-Register Counter
        w, h = 176, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, MAHOGANY, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, 56, 38, 166, H - 38, BRASS, radius=8, ink_w=4)
        draw_beveled_rect(d, 72, 52, 150, 84, CREAM, radius=3, ink_w=2)
        disc(d, 250, H / 2, 26, EMERALD, 4)  # banker's lamp
        glow_orb(d, 250, H / 2, 12, EMERALD_LT)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Cozy Bookshop Reading Rug (Colorable)
        w, h = 176, 176
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 152, DD_RED_DEEP, 6)
        disc(d, W / 2, H / 2, 134, DD_RED_BASE, 4)
        d.ellipse([W / 2 - 110, H / 2 - 110, W / 2 + 110, H / 2 + 110], outline=(*BRASS_HI, 255), width=6)
        disc(d, W / 2, H / 2, 58, DD_RED_HI, 4)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g10(seed: int) -> Image.Image:  # Parchment Reams & Twine Spool Table
        w, h = 160, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 20, W - 18, H - 20, OAK, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, 38, 36, 136, H - 36, CREAM, radius=4, ink_w=4)
        draw_beveled_rect(d, 150, 42, 232, H - 42, PAPER, radius=4, ink_w=4)
        disc(d, W - 46, H / 2, 22, OAK_LT, 4)
        disc(d, W - 46, H / 2, 8, WALNUT, 2)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Cast-Iron Bookbinder's Paper-Cutter Guillotine
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 22, W - 20, H - 22, IRON, radius=8, ink_w=6)
        draw_wood_planks_box(d, 36, 36, W - 74, H - 36, OAK, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, 56, 52, 194, H - 52, CREAM, radius=3, ink_w=3)
        draw_beveled_rect(d, 198, 28, 224, H - 28, STEEL, radius=3, ink_w=4)
        disc(d, W - 46, H / 2, 26, BRASS, 4)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Gold-Leaf Embossing Press & Foil Trays
        w, h = 160, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 20, W - 18, H - 20, WALNUT, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, 40, 40, 140, H - 40, IRON_DK, radius=8, ink_w=5)
        disc(d, 90, H / 2, 28, BRASS_HI, 4)
        for ty in (54, 108, 162):
            draw_beveled_rect(d, 174, ty - 18, W - 36, ty + 18, BRASS_HI if ty == 108 else BURGUNDY, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Stitched Book-Signatures Drying Rack
        w, h = 192, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 22, W - 16, H - 22, OAK, radius=6, ink_w=5)
        for sx in range(36, W - 36, 28):
            draw_beveled_rect(d, sx, 30, sx + 18, H - 30, CREAM, radius=3, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Overflowing Penny-Novel Wooden Crate
        w, h = 128, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 18, 18, W - 18, H - 18, PINE, horizontal=True, planks=4, seed=seed)
        draw_book_row(d, 32, 34, W - 32, H - 34, rng)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Glass-Domed First-Edition Display Plinth
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 22, W - 22, H - 22, MAHOGANY, radius=10, ink_w=5)
        disc(d, W / 2, H / 2, 68, GLASS, 5)
        draw_beveled_rect(d, W / 2 - 34, H / 2 - 26, W / 2 + 34, H / 2 + 26, BURGUNDY, radius=4, ink_w=4)
        d.line([(W / 2, H / 2 - 22), (W / 2, H / 2 + 22)], fill=BRASS_HI, width=4)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Twin Terrestrial & Celestial Globes Stand
        w, h = 160, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 22, W - 18, H - 22, MAHOGANY, horizontal=True, planks=3, seed=seed)
        disc(d, 96, H / 2, 48, (96, 152, 162), 5)
        disc(d, 96, H / 2, 26, SAGE, 2)
        disc(d, W - 96, H / 2, 48, NAVY, 5)
        glow_orb(d, W - 96, H / 2, 12, BRASS_HI)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Emerald Banker's Lamp Reading Desk
        w, h = 160, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 18, 20, W - 18, H - 20, WALNUT, horizontal=True, planks=3, seed=seed)
        draw_papers_scatter(d, W / 2 - 16, H / 2, 30, 3, rng)
        draw_beveled_rect(d, W - 98, 46, W - 40, 100, EMERALD_LT, radius=10, ink_w=4)
        disc(d, W - 69, 126, 16, BRASS, 3)
        return finish_prop(im, w, h, seed)

    def g18(seed: int) -> Image.Image:  # Leather-Hide Bookbinding Trimming Bench
        w, h = 192, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, OAK, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, 44, 34, 184, H - 34, BURGUNDY, radius=18, ink_w=4)
        draw_beveled_rect(d, 208, 38, 308, H - 38, LEATHER, radius=14, ink_w=4)
        d.line([(240, 56), (332, H - 54)], fill=STEEL, width=7)
        return finish_prop(im, w, h, seed)

    def g19(seed: int) -> Image.Image:  # Mahogany Map-Drawer Flat-File Cabinet
        w, h = 192, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, MAHOGANY, radius=8, ink_w=6)
        draw_beveled_rect(d, 34, 34, W - 34, H - 34, WALNUT, radius=5, ink_w=4)
        draw_beveled_rect(d, 64, 48, W - 64, H - 48, PAPER, radius=4, ink_w=3)
        for hx in (110, W - 110):
            draw_beveled_rect(d, hx - 18, H - 30, hx + 18, H - 16, BRASS_HI, radius=3, ink_w=2)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Bookshop Tabby Cat Basket w/ Spectacles
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 66, OAK, 6)
        disc(d, W / 2, H / 2, 52, CRIMSON, 4)
        disc(d, W / 2 - 4, H / 2 + 4, 32, OCHRE, 4)
        disc(d, W / 2 + 22, H / 2 - 14, 16, OCHRE, 3)
        disc(d, W / 2 - 28, H / 2 - 34, 12, BRASS_HI, 2)
        return finish_prop(im, w, h, seed)

    t = ["prop", "object", "city_ley_college", "bookshop", "library", "bindery", "harmony_200", "cc0"]
    return [
        ("clc_book_01_shelf_brass_ladder.png", "Mahogany Shelf w/ Rolling Ladder", 240, 88, t, "normal", True, g01),
        ("clc_book_02_corner_folio_case.png", "Corner L-Shaped Folio Bookcase", 176, 176, t, "normal", True, g02),
        ("clc_book_03_floor_tome_stack.png", "Floor Stack of Leather Tomes", 96, 96, t, "normal", True, g03),
        ("clc_book_04_rolling_book_cart.png", "Rolling Library Book-Cart", 160, 88, t, "normal", True, g04),
        ("clc_book_05_magnifying_folio_table.png", "Magnifying Folio Inspection Table", 176, 112, t, "normal", True, g05),
        ("clc_book_06_grimoire_velvet_cushion.png", "Illuminated Grimoire on Cushion", 112, 96, t, "normal", True, g06),
        ("clc_book_07_scroll_cubby_rack.png", "Scroll Cubby Rack w/ Ribbons", 160, 80, t, "normal", True, g07),
        ("clc_book_08_brass_register_counter.png", "Brass Cash-Register Counter", 176, 96, t, "normal", True, g08),
        ("clc_book_09_reading_rug_col.png", "Round Reading-Nook Rug (Colorable)", 176, 176, t + ["colorable"], "dd_red", False, g09),
        ("clc_book_10_parchment_twine_table.png", "Parchment Reams & Twine Table", 160, 96, t, "normal", True, g10),
        ("clc_book_11_paper_cutter_guillotine.png", "Bookbinder Paper Guillotine", 176, 112, t, "normal", True, g11),
        ("clc_book_12_gold_leaf_emboss_press.png", "Gold-Leaf Embossing Press", 160, 112, t, "normal", True, g12),
        ("clc_book_13_signature_drying_rack.png", "Stitched Book-Signatures Rack", 192, 80, t, "normal", True, g13),
        ("clc_book_14_penny_novel_crate.png", "Overflowing Penny-Novel Crate", 128, 112, t, "normal", True, g14),
        ("clc_book_15_glass_domed_folio_plinth.png", "Glass-Domed First-Edition Plinth", 112, 112, t, "normal", True, g15),
        ("clc_book_16_twin_globes_stand.png", "Twin Terrestrial & Celestial Globes", 160, 96, t, "normal", True, g16),
        ("clc_book_17_bankers_lamp_desk.png", "Emerald Banker's Lamp Desk", 160, 96, t, "normal", True, g17),
        ("clc_book_18_leather_trim_bench.png", "Leather-Hide Trimming Bench", 192, 96, t, "normal", True, g18),
        ("clc_book_19_flatfile_map_cabinet.png", "Mahogany Flat-File Map Cabinet", 192, 112, t, "normal", True, g19),
        ("clc_book_20_tabby_cat_basket.png", "Bookshop Tabby Cat Basket", 96, 96, t, "normal", True, g20),
    ]


def build_category_5_apothecary() -> list[AssetSpec]:
    """20 Vane's Clockwork Apothecary & 2F Inventor's Loft Props."""

    def g01(seed: int) -> Image.Image:  # Multi-Drawer Apothecary Herb Cabinet
        w, h = 224, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, MAHOGANY, radius=8, ink_w=6)
        for i in range(6):
            x0 = 28 + i * 64
            draw_beveled_rect(d, x0, 30, x0 + 56, H - 30, WALNUT, radius=4, ink_w=3)
            disc(d, x0 + 28, H / 2, 8, BRASS_HI, 2)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Curved Brass & Emerald Glass Dispensing Counter
        w, h = 224, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 20, W - 16, H - 20, WALNUT, radius=14, ink_w=6)
        draw_beveled_rect(d, 32, 34, W - 32, H - 34, EMERALD, radius=8, ink_w=4)
        for vx, col in [(88, CYAN_AETHER), (156, EMERALD_LT), (224, AMBER), (292, VIOLET_ARC), (360, CRIMSON)]:
            draw_vial(d, vx, H / 2, 16, col)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Bubbling Triple-Coil Alchemy Distillation Stand
        w, h = 192, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 22, W - 18, H - 22, SLATE, radius=8, ink_w=6)
        for cx, col in [(92, CYAN_AETHER), (W / 2, EMERALD_LT), (W - 92, VIOLET_ARC)]:
            disc(d, cx, H / 2, 36, COPPER, 4)
            glow_orb(d, cx, H / 2, 18, col)
        d.line([(92, H / 2), (W - 92, H / 2)], fill=BRASS_HI, width=6)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Glowing Color-Coded Mana Phial Shelf
        w, h = 192, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 16, W - 16, H - 16, WALNUT, radius=6, ink_w=5)
        for i, col in enumerate([CYAN_AETHER, CYAN_GLOW, EMERALD_LT, AMBER, CRIMSON, VIOLET_ARC, BRASS_HI]):
            draw_vial(d, 48 + i * 48, H / 2, 14, col)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Brass Precision Balance Scale w/ Weights
        w, h = 128, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 22, W - 20, H - 22, WALNUT, radius=8, ink_w=5)
        d.line([(62, H / 2), (W - 62, H / 2)], fill=BRASS, width=8)
        disc(d, 64, H / 2, 26, BRASS_HI, 4)
        disc(d, W - 64, H / 2, 26, BRASS_HI, 4)
        disc(d, W / 2, H / 2, 16, BRASS, 4)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Horologist's Magnifying Jeweler's Bench
        w, h = 192, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, OAK, horizontal=True, planks=4, seed=seed)
        draw_gear(d, 110, H / 2, 34, 12, 10, BRASS_HI)
        draw_gear(d, 174, H / 2 + 12, 26, 9, 8, COPPER)
        disc(d, 276, H / 2, 32, GLASS, 5)
        draw_beveled_rect(d, 314, 42, 348, H - 42, IRON, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Open Brass Pocket-Watch & Gear Tray
        w, h = 112, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 18, W - 18, H - 18, EMERALD, radius=10, ink_w=5)
        disc(d, 74, H / 2, 26, BRASS_HI, 4)
        disc(d, 74, H / 2, 17, CREAM, 2)
        draw_gear(d, 148, H / 2 - 12, 18, 6, 8, BRASS)
        draw_gear(d, 164, H / 2 + 20, 14, 5, 7, COPPER)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Tall Pendulum Regulator Wall Clock
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 26, 20, W - 26, H - 20, MAHOGANY, radius=10, ink_w=6)
        disc(d, W / 2, H / 2, 46, BRASS, 4)
        disc(d, W / 2, H / 2, 32, CREAM, 3)
        d.line([(W / 2, H / 2), (W / 2, H / 2 - 22)], fill=INK, width=4)
        d.line([(W / 2, H / 2), (W / 2 + 18, H / 2)], fill=INK, width=4)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Glass Bell-Jar Clockwork Songbird Display
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 66, WALNUT, 6)
        disc(d, W / 2, H / 2, 54, GLASS, 4)
        disc(d, W / 2, H / 2, 26, BRASS_HI, 4)
        glow_orb(d, W / 2 + 12, H / 2 - 8, 9, CYAN_GLOW)
        return finish_prop(im, w, h, seed)

    def g10(seed: int) -> Image.Image:  # Mortar & Pestle Herb Grinding Station
        w, h = 144, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 18, 20, W - 18, H - 20, OAK, horizontal=True, planks=3, seed=seed)
        disc(d, 96, H / 2, 34, STONE_LT, 5)
        disc(d, 96, H / 2, 20, EMERALD_LT, 3)
        draw_foliage_cluster(d, 204, H / 2, 38, 28, SAGE, rng, n_leaves=10, blossom_rgb=VIOLET_ARC)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Hanging Dried-Botanical Bundles Rack
        w, h = 176, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_beveled_rect(d, 18, 28, W - 18, H - 28, OAK, radius=6, ink_w=4)
        for bx, col in [(64, SAGE), (128, VIOLET_ARC), (192, MOSS), (256, AMBER), (308, EMERALD)]:
            draw_foliage_cluster(d, bx, H / 2, 24, 34, col, rng, n_leaves=8)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Brass Metal-Turning Lathe Workbench
        w, h = 224, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, WALNUT, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, 38, 46, W - 38, H - 46, IRON, radius=6, ink_w=5)
        draw_beveled_rect(d, 56, 62, 132, H - 62, COPPER, radius=6, ink_w=4)
        draw_beveled_rect(d, 132, 82, W - 96, H - 82, BRASS_HI, radius=4, ink_w=3)
        draw_gear(d, W - 70, H / 2, 28, 10, 10, STEEL)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Compartmentalized Brass Gear & Spring Bin
        w, h = 144, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 18, W - 18, H - 18, OAK, radius=6, ink_w=5)
        for gx, gy, col in [(82, 68, BRASS_HI), (168, 68, COPPER), (82, 126, STEEL), (168, 126, BRASS)]:
            draw_beveled_rect(d, gx - 34, gy - 22, gx + 34, gy + 22, IRON_DK, radius=3, ink_w=3)
            draw_gear(d, gx, gy, 18, 6, 8, col)
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Glowing Cyan Aether-Capacitor Battery Bank
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 22, W - 18, H - 22, IRON, radius=10, ink_w=6)
        for cx in (84, W / 2, W - 84):
            disc(d, cx, H / 2, 42, COPPER, 5)
            glow_orb(d, cx, H / 2, 22, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Pinned Mechanical Blueprint Drafting Board
        w, h = 192, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, PINE, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, 38, 34, W - 38, H - 34, NAVY, radius=4, ink_w=4)
        d.ellipse([96, 62, 206, 172], outline=(*CYAN_GLOW, 230), width=4)
        d.rectangle([226, 66, W - 64, H - 66], outline=(*CREAM, 230), width=4)
        d.line([(62, H - 56), (W - 62, H - 56)], fill=BRASS_HI, width=5)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Soldered Copper-Coil Prototyping Table
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, OAK, horizontal=True, planks=4, seed=seed)
        disc(d, 96, H / 2, 36, COPPER, 4)
        disc(d, 96, H / 2, 20, COPPER, 3)
        glow_orb(d, 210, H / 2, 20, AMBER)
        d.line([(132, H / 2), (190, H / 2)], fill=CYAN_AETHER, width=6)
        draw_beveled_rect(d, 260, 52, W - 38, H - 52, IRON, radius=5, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Oil-Can & Caliper Mechanic Tool Chest
        w, h = 128, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 20, W - 18, H - 20, CRIMSON, radius=8, ink_w=5)
        draw_beveled_rect(d, 32, 34, W - 32, H - 34, IRON_DK, radius=4, ink_w=3)
        disc(d, 74, H / 2, 20, BRASS_HI, 3)
        d.line([(116, 48), (W - 46, H - 48)], fill=STEEL, width=7)
        return finish_prop(im, w, h, seed)

    def g18(seed: int) -> Image.Image:  # Clockwork Familiar Chassis in Wooden Cradle
        w, h = 128, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 22, W - 20, H - 22, OAK, radius=10, ink_w=5)
        disc(d, W / 2, H / 2, 42, BRASS, 5)
        glow_orb(d, W / 2, H / 2, 16, CYAN_GLOW, CYAN_AETHER)
        for a in (30, 150, 210, 330):
            rad = math.radians(a)
            d.line(
                [(W / 2 + math.cos(rad) * 34, H / 2 + math.sin(rad) * 34), (W / 2 + math.cos(rad) * 76, H / 2 + math.sin(rad) * 76)],
                fill=COPPER,
                width=10,
            )
        return finish_prop(im, w, h, seed)

    def g19(seed: int) -> Image.Image:  # Leaded-Glass Curio Showcase Cabinet
        w, h = 192, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, WALNUT, radius=8, ink_w=6)
        draw_beveled_rect(d, 30, 30, W - 30, H - 30, GLASS_DK, radius=4, ink_w=4)
        for cx, col in [(88, BRASS_HI), (W / 2, VIOLET_ARC), (W - 88, EMERALD_LT)]:
            disc(d, cx, H / 2, 24, col, 3)
        d.line([(W / 2, 30), (W / 2, H - 30)], fill=IRON, width=4)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Spilled Luminous Alchemical Reagent Decal
        w, h = 128, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for cx, cy, r, col in [(116, 110, 66, EMERALD_LT), (156, 120, 48, CYAN_AETHER), (104, 96, 30, CYAN_GLOW)]:
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(*col, 130))
        disc(d, 86, 86, 14, GLASS, 3)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    t = ["prop", "object", "city_ley_college", "apothecary", "clockwork", "alchemy", "harmony_200", "cc0"]
    return [
        ("clc_apoth_01_herb_drawer_cabinet.png", "Apothecary Multi-Drawer Herb Cabinet", 224, 80, t, "normal", True, g01),
        ("clc_apoth_02_emerald_dispense_counter.png", "Emerald Glass Dispensing Counter", 224, 96, t, "normal", True, g02),
        ("clc_apoth_03_triple_coil_distiller.png", "Triple-Coil Alchemy Distillation Stand", 192, 112, t, "normal", True, g03),
        ("clc_apoth_04_mana_phial_shelf.png", "Glowing Mana Phial Wall Shelf", 192, 64, t, "normal", True, g04),
        ("clc_apoth_05_brass_balance_scale.png", "Brass Precision Balance Scale", 128, 80, t, "normal", True, g05),
        ("clc_apoth_06_horology_jeweler_bench.png", "Horologist Magnifying Bench", 192, 112, t, "normal", True, g06),
        ("clc_apoth_07_pocketwatch_gear_tray.png", "Pocket-Watch & Brass Gear Tray", 112, 80, t, "normal", True, g07),
        ("clc_apoth_08_regulator_wall_clock.png", "Pendulum Regulator Wall Clock", 96, 96, t, "normal", True, g08),
        ("clc_apoth_09_clockwork_songbird_jar.png", "Clockwork Songbird Bell-Jar", 96, 96, t, "normal", True, g09),
        ("clc_apoth_10_mortar_herb_station.png", "Mortar & Pestle Herb Station", 144, 96, t, "normal", True, g10),
        ("clc_apoth_11_dried_botanical_rack.png", "Hanging Dried-Botanical Rack", 176, 72, t, "normal", True, g11),
        ("clc_apoth_12_brass_turning_lathe.png", "Brass Metal-Turning Lathe Bench", 224, 112, t, "normal", True, g12),
        ("clc_apoth_13_brass_gear_spring_bin.png", "Brass Gear & Spring Parts Bin", 144, 96, t, "normal", True, g13),
        ("clc_apoth_14_aether_capacitor_bank.png", "Cyan Aether-Capacitor Battery Bank", 176, 112, t, "normal", True, g14),
        ("clc_apoth_15_blueprint_drafting_board.png", "Mechanical Blueprint Drafting Board", 192, 128, t, "normal", True, g15),
        ("clc_apoth_16_copper_coil_bench.png", "Copper-Coil Prototyping Table", 176, 112, t, "normal", True, g16),
        ("clc_apoth_17_mechanic_tool_chest.png", "Oil-Can & Caliper Tool Chest", 128, 80, t, "normal", True, g17),
        ("clc_apoth_18_clockwork_familiar_cradle.png", "Clockwork Familiar Chassis Cradle", 128, 112, t, "normal", True, g18),
        ("clc_apoth_19_leaded_glass_curio_case.png", "Leaded-Glass Curio Showcase", 192, 96, t, "normal", True, g19),
        ("clc_apoth_20_luminous_reagent_spill.png", "Luminous Alchemical Reagent Spill", 128, 112, t + ["decal"], "normal", False, g20),
    ]


def build_category_6_dorm() -> list[AssetSpec]:
    """20 Messy Student Boardinghouse & Dorm Micro-Clutter Props."""

    def g01(seed: int) -> Image.Image:  # Cramming Desk Piled w/ Books & Candle Stubs
        w, h = 176, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, OAK, horizontal=True, planks=3, seed=seed)
        draw_papers_scatter(d, W / 2, H / 2, 56, 6, rng, cyan_diagrams=True)
        draw_beveled_rect(d, 38, 34, 92, 94, BURGUNDY, radius=4, ink_w=3)
        glow_orb(d, W - 56, 56, 12, AMBER)
        disc(d, W - 92, H - 46, 12, CREAM, 3)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Rumpled Student Bunk Bed (Colorable)
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, PINE, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, 30, 30, W - 30, H - 30, CREAM, radius=8, ink_w=4)
        draw_beveled_rect(d, 36, 40, 102, H - 40, PAPER, radius=12, ink_w=3)  # pillow
        d.polygon([(112, 32), (W - 32, 32), (W - 32, H - 32), (96, H - 32), (124, H / 2)], fill=(*DD_RED_BASE, 255), outline=INK, width=5)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Late-Night Study Floor-Cushions & Low Table
        w, h = 160, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        for cx, cy, col in [(62, H / 2, PLUM), (W - 62, H / 2, NAVY), (W / 2, 54, EMERALD)]:
            disc(d, cx, cy, 38, col, 4)
        draw_wood_planks_box(d, 96, 86, W - 96, H - 46, OAK, horizontal=True, planks=3, seed=seed)
        draw_papers_scatter(d, W / 2, H / 2 + 16, 28, 3, rng)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Overflowing Wicker Laundry Hamper
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 66, OAK_LT, 6)
        for dx, dy, col in [(-18, -10, CREAM), (16, -16, NAVY), (6, 18, CRIMSON), (-14, 14, SAGE)]:
            disc(d, W / 2 + dx, H / 2 + dy, 24, col, 3)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Mismatched Boots & Muddy Doormat
        w, h = 128, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, OAK, radius=6, ink_w=5)
        for bx, by, col in [(62, 62, LEATHER), (96, 70, LEATHER), (164, 58, IRON_DK), (194, 72, IRON_DK)]:
            draw_beveled_rect(d, bx - 12, by - 22, bx + 12, by + 22, col, radius=10, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Mismatched Patchwork Student Rug (Colorable)
        w, h = 192, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, DD_RED_DEEP, radius=8, ink_w=5)
        draw_beveled_rect(d, 32, 32, W - 32, H - 32, DD_RED_BASE, radius=4, ink_w=3)
        for rx in range(56, W - 56, 48):
            d.line([(rx, 34), (rx, H - 34)], fill=(*DD_RED_HI, 255), width=8)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g07(seed: int) -> Image.Image:  # Brass Tea-Kettle & Enamel Mugs Hotplate
        w, h = 128, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, PINE, horizontal=True, planks=3, seed=seed)
        disc(d, 86, H / 2, 32, COPPER, 5)
        disc(d, 86, H / 2, 12, BRASS_HI, 2)
        disc(d, 174, 58, 16, NAVY, 3)
        disc(d, 198, 102, 16, CRIMSON, 3)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Open Leather Suitcase w/ Spilled Robes
        w, h = 144, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 22, W - 22, H - 22, LEATHER, radius=10, ink_w=6)
        draw_beveled_rect(d, 36, 36, W - 36, H - 36, PAPER, radius=6, ink_w=3)
        d.polygon([(48, 48), (186, 42), (240, 120), (140, 180), (48, 150)], fill=(*NAVY, 255), outline=INK, width=4)
        draw_beveled_rect(d, 154, 114, 224, 168, BURGUNDY, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Stacked Takeaway Supper Boxes & Bottles
        w, h = 112, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 24, 28, 134, 138, PAPER, radius=4, ink_w=4)
        draw_beveled_rect(d, 40, 44, 146, 152, CREAM, radius=4, ink_w=4)
        disc(d, 92, 98, 28, AMBER, 3)
        for by in (56, 106, 148):
            draw_vial(d, 180, by, 14, EMERALD if by == 106 else AMBER)
        return finish_prop(im, w, h, seed)

    def g10(seed: int) -> Image.Image:  # Student Acoustic Lute on Wooden Stand
        w, h = 80, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, W / 2 - 10, 22, W / 2 + 10, 112, WALNUT, radius=4, ink_w=4)
        disc(d, W / 2, 168, 52, OAK, 6)
        disc(d, W / 2, 162, 18, IRON_DK, 3)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Hallway Coat-Peg & Shoe Bench
        w, h = 192, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, OAK, horizontal=True, planks=2, seed=seed)
        for sx in (54, 118, 210, 294):
            draw_beveled_rect(d, sx - 16, 36, sx + 16, H - 36, LEATHER if sx < 150 else NAVY, radius=8, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Porcelain Washbasin & Mirror Stand
        w, h = 128, 88
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 18, W - 18, H - 18, PINE, horizontal=True, planks=3, seed=seed)
        disc(d, W / 2, H / 2 + 6, 42, CREAM, 5)
        disc(d, W / 2, H / 2 + 6, 28, WATER, 3)
        draw_beveled_rect(d, 56, 22, W - 56, 40, GLASS, radius=4, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Makeshift Crate-and-Plank Bookshelf
        w, h = 192, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, PINE, horizontal=True, planks=2, seed=seed)
        draw_book_row(d, 32, 26, W - 32, H - 26, rng)
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Contraband Dorm Potion-Brewing Kit
        w, h = 128, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 20, W - 18, H - 20, OAK, horizontal=True, planks=3, seed=seed)
        glow_orb(d, 88, H / 2, 28, VIOLET_ARC)
        draw_vial(d, 168, 64, 16, CYAN_AETHER)
        draw_vial(d, 198, 118, 16, EMERALD_LT)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Art Student Easel & Paint Palette Stool
        w, h = 128, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 26, 22, 164, 152, OAK, radius=6, ink_w=5)
        draw_beveled_rect(d, 40, 34, 150, 140, CREAM, radius=4, ink_w=3)
        d.ellipse([54, 48, 134, 126], fill=(*CYAN_AETHER, 200))
        disc(d, 202, 140, 36, PINE, 4)
        for dx, dy, col in [(-14, -10, CRIMSON), (12, -12, AMBER), (14, 12, NAVY), (-10, 14, EMERALD)]:
            disc(d, 202 + dx, 140 + dy, 8, col, 2)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Dorm Hallway Mail Cubbies & Key Rack
        w, h = 176, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 16, W - 16, H - 16, WALNUT, radius=6, ink_w=5)
        for i in range(5):
            x0 = 28 + i * 60
            draw_beveled_rect(d, x0, 26, x0 + 50, H - 26, OAK, radius=3, ink_w=3)
            if i % 2 == 0:
                draw_beveled_rect(d, x0 + 10, 36, x0 + 40, H - 36, CREAM, radius=2, ink_w=2)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Potted Windowsill Herbs & Cactus Trio
        w, h = 144, 56
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        for cx, col in [(60, EMERALD), (W / 2, SAGE), (W - 60, MOSS)]:
            disc(d, cx, H / 2, 34, TERRACOTTA, 4)
            draw_foliage_cluster(d, cx, H / 2, 24, 24, col, rng, n_leaves=8)
        return finish_prop(im, w, h, seed)

    def g18(seed: int) -> Image.Image:  # Folded Spare Camp Cot & Bedroll
        w, h = 144, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 20, W - 18, H - 20, SAGE, radius=14, ink_w=5)
        for sx in (74, W - 74):
            draw_beveled_rect(d, sx - 8, 18, sx + 8, H - 18, LEATHER, radius=3, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g19(seed: int) -> Image.Image:  # Bedside Glowing Study-Crystal Nightstand
        w, h = 88, 88
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 20, 20, W - 20, H - 20, OAK, horizontal=True, planks=3, seed=seed)
        glow_orb(d, W / 2, H / 2, 22, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Scattered Lecture Notes & Ink-Blot Decal
        w, h = 144, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_papers_scatter(d, W / 2, H / 2, 68, 8, rng, cyan_diagrams=True)
        d.ellipse([W / 2 - 18, H / 2 - 12, W / 2 + 12, H / 2 + 18], fill=(*NAVY, 190))
        return finish_prop(im, w, h, seed, casts_shadow=False)

    t = ["prop", "object", "city_ley_college", "dorm", "apartment", "student", "harmony_200", "cc0"]
    return [
        ("clc_dorm_01_cramming_desk_clutter.png", "Student Cramming Desk w/ Candles", 176, 96, t, "normal", True, g01),
        ("clc_dorm_02_rumpled_bunk_col.png", "Rumpled Student Bunk (Colorable)", 176, 112, t + ["colorable"], "dd_red", True, g02),
        ("clc_dorm_03_floor_cushion_study.png", "Late-Night Cushion & Low Table", 160, 144, t, "normal", True, g03),
        ("clc_dorm_04_wicker_laundry_hamper.png", "Overflowing Wicker Laundry Hamper", 96, 96, t, "normal", True, g04),
        ("clc_dorm_05_muddy_boots_doormat.png", "Mismatched Boots & Doormat", 128, 80, t, "normal", True, g05),
        ("clc_dorm_06_patchwork_student_rug_col.png", "Patchwork Student Rug (Colorable)", 192, 128, t + ["colorable"], "dd_red", False, g06),
        ("clc_dorm_07_tea_kettle_hotplate.png", "Brass Tea-Kettle & Mugs Table", 128, 80, t, "normal", True, g07),
        ("clc_dorm_08_open_suitcase_robes.png", "Open Suitcase w/ Spilled Robes", 144, 112, t, "normal", True, g08),
        ("clc_dorm_09_supper_boxes_bottles.png", "Takeaway Supper Boxes & Bottles", 112, 96, t, "normal", True, g09),
        ("clc_dorm_10_acoustic_lute_stand.png", "Student Acoustic Lute on Stand", 80, 128, t, "normal", True, g10),
        ("clc_dorm_11_hallway_shoe_bench.png", "Hallway Coat & Shoe Bench", 192, 72, t, "normal", True, g11),
        ("clc_dorm_12_porcelain_washstand.png", "Porcelain Washbasin & Mirror", 128, 88, t, "normal", True, g12),
        ("clc_dorm_13_crate_plank_shelf.png", "Crate-and-Plank Student Bookshelf", 192, 72, t, "normal", True, g13),
        ("clc_dorm_14_contraband_potion_kit.png", "Contraband Dorm Potion Kit", 128, 96, t, "normal", True, g14),
        ("clc_dorm_15_art_easel_palette.png", "Art Student Easel & Palette", 128, 112, t, "normal", True, g15),
        ("clc_dorm_16_hallway_mail_cubbies.png", "Dorm Hallway Mail Cubbies", 176, 64, t, "normal", True, g16),
        ("clc_dorm_17_windowsill_herb_trio.png", "Windowsill Herb & Cactus Trio", 144, 56, t, "normal", True, g17),
        ("clc_dorm_18_folded_camp_bedroll.png", "Folded Camp Cot & Bedroll", 144, 80, t, "normal", True, g18),
        ("clc_dorm_19_crystal_nightstand.png", "Study-Crystal Bedside Nightstand", 88, 88, t, "normal", True, g19),
        ("clc_dorm_20_lecture_notes_scatter.png", "Scattered Lecture Notes Decal", 144, 112, t + ["decal"], "normal", False, g20),
    ]


def build_category_7_park() -> list[AssetSpec]:
    """20 Scholars' Pocket Park & Outdoor Café Square Props."""

    def g01(seed: int) -> Image.Image:  # Octagonal Copper & Iron Garden Gazebo Roof/Canopy
        w, h = 240, 240
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        cx, cy = W / 2, H / 2
        for i in range(8):
            a0 = i * math.tau / 8 + math.pi / 8
            a1 = (i + 1) * math.tau / 8 + math.pi / 8
            col = shade_rgb(VERDIGRIS, 0.85 + 0.25 * math.cos(a0 - 2.3))
            pts = [(cx, cy), (cx + math.cos(a0) * 204, cy + math.sin(a0) * 204), (cx + math.cos(a1) * 204, cy + math.sin(a1) * 204)]
            d.polygon(pts, fill=col, outline=INK, width=6)
        disc(d, cx, cy, 34, BRASS_HI, 5)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Carved Marble Scholar's Monument on Stepped Plinth
        w, h = 144, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, STONE, radius=10, ink_w=6)
        draw_beveled_rect(d, 48, 48, W - 48, H - 48, STONE_LT, radius=8, ink_w=4)
        disc(d, W / 2, H / 2, 54, MARBLE, 5)
        disc(d, W / 2, H / 2 - 12, 26, STONE_LT, 4)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Curved Wrought-Iron & Oak Park Bench
        w, h = 176, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 22, W - 18, H - 22, OAK_LT, horizontal=True, planks=4, seed=seed)
        for ix in (36, W - 36):
            draw_beveled_rect(d, ix - 9, 16, ix + 9, H - 16, IRON, radius=5, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Circular Stone-Bordered Rose & Lavender Flowerbed
        w, h = 160, 160
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        disc(d, W / 2, H / 2, 126, STONE, 6)
        disc(d, W / 2, H / 2, 108, WALNUT, 3)
        draw_foliage_cluster(d, W / 2, H / 2, 98, 98, MOSS, rng, n_leaves=28, blossom_rgb=ROSE)
        draw_foliage_cluster(d, W / 2, H / 2, 54, 54, SAGE, rng, n_leaves=14, blossom_rgb=VIOLET_ARC)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Concrete Park Chess Table w/ Carved Pieces & Stools
        w, h = 144, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for sx, sy in [(W / 2, 34), (W / 2, H - 34), (34, H / 2), (W - 34, H / 2)]:
            disc(d, sx, sy, 22, STONE, 4)
        draw_beveled_rect(d, 70, 70, W - 70, H - 70, STONE_LT, radius=8, ink_w=5)
        sq = (W - 176) / 6
        for r in range(6):
            for c in range(6):
                col = CREAM if (r + c) % 2 == 0 else IRON_DK
                d.rectangle([88 + c * sq, 88 + r * sq, 88 + (c + 1) * sq, 88 + (r + 1) * sq], fill=(*col, 255))
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Outdoor Wrought-Iron Bistro Table w/ Coffee & Pastries
        w, h = 128, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for cx, cy in [(40, H / 2), (W - 40, H / 2)]:
            disc(d, cx, cy, 26, IRON, 4)
            disc(d, cx, cy, 18, CRIMSON, 2)
        disc(d, W / 2, H / 2, 54, MARBLE, 5)
        disc(d, W / 2 - 18, H / 2 - 10, 12, CREAM, 3)
        disc(d, W / 2 + 18, H / 2 + 12, 14, OCHRE, 3)
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Café Striped Market Umbrella (Colorable)
        w, h = 176, 176
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        cx, cy = W / 2, H / 2
        for i in range(10):
            a0 = i * math.tau / 10
            a1 = (i + 1) * math.tau / 10
            col = DD_RED_BASE if i % 2 == 0 else CREAM
            pts = [(cx, cy), (cx + math.cos(a0) * 144, cy + math.sin(a0) * 144), (cx + math.cos(a1) * 144, cy + math.sin(a1) * 144)]
            d.polygon(pts, fill=(*col, 255), outline=INK, width=5)
        disc(d, cx, cy, 18, BRASS_HI, 4)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Cast-Iron Park Drinking Fountain Basin
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 74, VERDIGRIS, 6)
        disc(d, W / 2, H / 2, 54, WATER, 4)
        glow_orb(d, W / 2, H / 2, 16, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Outdoor Sketchbook Easel & Folding Stool
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 26, 26, 152, 138, OAK_LT, radius=6, ink_w=5)
        draw_beveled_rect(d, 40, 38, 138, 126, PAPER, radius=3, ink_w=3)
        disc(d, 166, 170, 26, LEATHER, 4)
        return finish_prop(im, w, h, seed)

    def g10(seed: int) -> Image.Image:  # Wooden Garden Trellis Arch w/ Climbing Ivy
        w, h = 176, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 16, 28, W - 16, H - 28, OAK, horizontal=True, planks=3, seed=seed)
        for ix in (52, 136, 220, 300):
            draw_foliage_cluster(d, ix, H / 2, 34, 38, EMERALD, rng, n_leaves=10, blossom_rgb=ROSE)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Park Bench w/ Abandoned Broadsheet Gazette
        w, h = 176, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 18, 22, W - 18, H - 22, WALNUT, horizontal=True, planks=4, seed=seed)
        draw_papers_scatter(d, W / 2 + 24, H / 2, 22, 3, rng)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Wrought-Iron Park Perimeter Railing Span
        w, h = 224, 48
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wrought_scroll(d, 20, H / 2, W - 20, 14, IRON, BRASS)
        for px in (24, W / 2, W - 24):
            disc(d, px, H / 2, 16, IRON_DK, 4)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Mossy Park Stepping-Stone Cluster Decal
        w, h = 160, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for cx, cy, rx, ry in [(74, 88, 46, 36), (168, 124, 52, 38), (248, 86, 44, 34)]:
            d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(*STONE, 255), outline=INK, width=5)
            d.ellipse([cx - rx * 0.78, cy - ry * 0.78, cx + rx * 0.78, cy + ry * 0.78], fill=(*STONE_LT, 255))
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g14(seed: int) -> Image.Image:  # Terracotta Potted Citrus Tree (Café Terrace)
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        disc(d, W / 2, H / 2, 72, TERRACOTTA, 6)
        draw_foliage_cluster(d, W / 2, H / 2, 58, 58, EMERALD, rng, n_leaves=18, blossom_rgb=AMBER)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Outdoor Espresso & Pastry Pushcart
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 22, 22, W - 40, H - 22, WALNUT, horizontal=True, planks=4, seed=seed)
        draw_striped_canopy(d, 30, 26, W - 48, H - 30, TEAL, CREAM, stripes=6)
        disc(d, 86, H / 2, 24, BRASS_HI, 4)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Carved Stone Park Birdbath Basin
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 66, STONE, 6)
        disc(d, W / 2, H / 2, 48, WATER, 4)
        disc(d, W / 2 + 12, H / 2 - 10, 14, CYAN_GLOW, 2)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Circular Wrought-Iron Tree-Guard Bench
        w, h = 176, 176
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 146, OAK, 6)
        disc(d, W / 2, H / 2, 92, WALNUT, 5)
        d.ellipse([W / 2 - 78, H / 2 - 78, W / 2 + 78, H / 2 + 78], fill=(0, 0, 0, 0), outline=INK, width=5)
        return finish_prop(im, w, h, seed)

    def g18(seed: int) -> Image.Image:  # Scholar's Picnic Quilt w/ Thermos & Books
        w, h = 176, 160
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, CRIMSON, radius=10, ink_w=5)
        for gx in range(52, W - 44, 48):
            d.line([(gx, 24), (gx, H - 24)], fill=CREAM, width=8)
        for gy in range(52, H - 44, 48):
            d.line([(24, gy), (W - 24, gy)], fill=NAVY, width=6)
        draw_beveled_rect(d, 74, 68, 152, 134, OAK_LT, radius=8, ink_w=4)
        draw_beveled_rect(d, 194, 156, 266, 212, PAPER, radius=4, ink_w=3)
        disc(d, 232, 94, 18, BRASS, 3)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g19(seed: int) -> Image.Image:  # Cast-Iron Park Litter Bin & Dog Bowl
        w, h = 96, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, 74, H / 2, 42, IRON, 5)
        disc(d, 74, H / 2, 26, IRON_DK, 3)
        disc(d, 146, H / 2 + 10, 22, STEEL, 4)
        disc(d, 146, H / 2 + 10, 14, WATER, 2)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Golden Autumn Leaf & Petal Drift Decal
        w, h = 176, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        cols = [AMBER, OCHRE, TERRACOTTA, CRIMSON, ROSE]
        for _ in range(38):
            lx = rng.uniform(36, W - 36)
            ly = rng.uniform(36, H - 36)
            r = rng.uniform(7, 15)
            col = vary_rgb(rng.choice(cols), rng, 14)
            d.ellipse([lx - r, ly - r * 0.7, lx + r, ly + r * 0.7], fill=(*col, 235), outline=INK_MID, width=2)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    t = ["prop", "object", "city_ley_college", "park", "garden", "cafe", "harmony_200", "cc0"]
    return [
        ("clc_park_01_verdigris_gazebo.png", "Octagonal Copper Park Gazebo", 240, 240, t, "normal", True, g01),
        ("clc_park_02_scholar_monument.png", "Marble Scholar's Bust Monument", 144, 144, t, "normal", True, g02),
        ("clc_park_03_curved_park_bench.png", "Wrought-Iron & Oak Park Bench", 176, 80, t, "normal", True, g03),
        ("clc_park_04_rose_lavender_bed.png", "Circular Rose & Lavender Flowerbed", 160, 160, t, "normal", True, g04),
        ("clc_park_05_concrete_chess_table.png", "Concrete Park Chess Table & Stools", 144, 144, t, "normal", True, g05),
        ("clc_park_06_bistro_coffee_table.png", "Wrought-Iron Café Bistro Table", 128, 128, t, "normal", True, g06),
        ("clc_park_07_cafe_umbrella_col.png", "Striped Café Umbrella (Colorable)", 176, 176, t + ["colorable"], "dd_red", True, g07),
        ("clc_park_08_iron_drinking_fountain.png", "Verdigris Park Drinking Fountain", 112, 112, t, "normal", True, g08),
        ("clc_park_09_outdoor_sketch_easel.png", "Outdoor Sketchbook Easel & Stool", 112, 112, t, "normal", True, g09),
        ("clc_park_10_ivy_trellis_arch.png", "Wooden Garden Trellis Arch w/ Ivy", 176, 96, t, "normal", True, g10),
        ("clc_park_11_bench_broadsheet.png", "Park Bench w/ Broadsheet Gazette", 176, 80, t, "normal", True, g11),
        ("clc_park_12_iron_park_railing.png", "Wrought-Iron Park Railing Span", 224, 48, t, "normal", True, g12),
        ("clc_park_13_stepping_stones_decal.png", "Park Stepping-Stones Cluster", 160, 112, t + ["decal"], "normal", False, g13),
        ("clc_park_14_potted_citrus_tree.png", "Terracotta Potted Citrus Tree", 112, 112, t, "normal", True, g14),
        ("clc_park_15_espresso_pastry_cart.png", "Outdoor Espresso & Pastry Cart", 176, 112, t, "normal", True, g15),
        ("clc_park_16_stone_birdbath.png", "Carved Stone Park Birdbath", 96, 96, t, "normal", True, g16),
        ("clc_park_17_circular_tree_bench.png", "Circular Tree-Guard Bench", 176, 176, t, "normal", True, g17),
        ("clc_park_18_scholar_picnic_quilt.png", "Scholar's Picnic Quilt & Thermos", 176, 160, t, "normal", False, g18),
        ("clc_park_19_park_bin_dog_bowl.png", "Park Litter Bin & Water Bowl", 96, 80, t, "normal", True, g19),
        ("clc_park_20_autumn_leaf_drift.png", "Golden Autumn Leaf & Petal Drift", 176, 128, t + ["decal"], "normal", False, g20),
    ]


def build_category_8_civic() -> list[AssetSpec]:
    """20 Gilded Scone Bakery, 2F Student Broadsheet Printshop & Watch Substation Props."""

    def g01(seed: int) -> Image.Image:  # Curved Marble Pastry & Cake Display Vitrine
        w, h = 224, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 20, W - 16, H - 20, MARBLE, radius=14, ink_w=6)
        draw_beveled_rect(d, 30, 34, W - 30, H - 34, GLASS, radius=8, ink_w=4)
        for cx, col in [(88, ROSE), (156, OCHRE), (224, CREAM), (292, AMBER), (360, CRIMSON)]:
            disc(d, cx, H / 2, 24, col, 3)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Gleaming Brass Steam-Espresso & Tea Urn Counter
        w, h = 192, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, WALNUT, horizontal=True, planks=3, seed=seed)
        draw_beveled_rect(d, 44, 38, 198, H - 38, BRASS, radius=8, ink_w=5)
        for cx in (88, 154):
            disc(d, cx, H / 2, 24, BRASS_HI, 4)
        disc(d, 272, H / 2, 34, COPPER, 5)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Tiered Brass Pastry Stand w/ Scones & Tarts
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 62, BRASS, 5)
        for a, col in [(0, OCHRE), (72, ROSE), (144, CREAM), (216, AMBER), (288, OCHRE)]:
            rad = math.radians(a)
            disc(d, W / 2 + math.cos(rad) * 32, H / 2 + math.sin(rad) * 32, 16, col, 3)
        disc(d, W / 2, H / 2, 14, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Baker's Cooling Rack w/ Braided Loaves
        w, h = 176, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, IRON, radius=6, ink_w=5)
        for bx in (72, 152, 232, 296):
            draw_beveled_rect(d, bx - 24, 34, bx + 24, H - 34, OCHRE, radius=16, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Cryo-Aether Gelato & Sorbet Freezer Bar
        w, h = 192, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 20, W - 16, H - 20, MARBLE, radius=10, ink_w=6)
        for i, col in enumerate([ROSE, CREAM, EMERALD_LT, VIOLET_ARC, AMBER]):
            x0 = 36 + i * 62
            draw_beveled_rect(d, x0, 38, x0 + 52, H - 38, col, radius=8, ink_w=3)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Cast-Iron Cylinder Broadsheet Printing Press
        w, h = 240, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 22, W - 20, H - 22, IRON_DK, radius=10, ink_w=6)
        draw_beveled_rect(d, 48, 44, 186, H - 44, CREAM, radius=4, ink_w=4)
        draw_beveled_rect(d, 198, 36, 286, H - 36, STEEL, radius=8, ink_w=5)  # cylinder drum
        draw_beveled_rect(d, 300, 46, W - 46, H - 46, PAPER, radius=4, ink_w=4)
        draw_gear(d, 242, 34, 24, 8, 10, BRASS)
        draw_gear(d, 242, H - 34, 24, 8, 10, BRASS)
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Compositor's Movable-Type Letterpress Case
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, OAK, horizontal=True, planks=4, seed=seed)
        for r in range(3):
            for c in range(5):
                x0 = 34 + c * 58
                y0 = 34 + r * 54
                draw_beveled_rect(d, x0, y0, x0 + 48, y0 + 42, SLATE, radius=3, ink_w=2)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Overhead Drying Line of Fresh Broadsheets
        w, h = 224, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        d.line([(16, H / 2), (W - 16, H / 2)], fill=INK, width=6)
        for sx in range(40, W - 48, 64):
            draw_beveled_rect(d, sx, 22, sx + 48, H - 22, PAPER, radius=3, ink_w=4)
            d.line([(sx + 8, 42), (sx + 40, 42)], fill=INK_MID, width=3)
            d.line([(sx + 8, 64), (sx + 40, 64)], fill=INK_MID, width=3)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Twine-Bundled Stacks of Sovereign Broadsheet
        w, h = 128, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for bx, by in [(32, 30), (132, 34), (72, 118)]:
            draw_beveled_rect(d, bx, by, bx + 92, by + 76, PAPER, radius=4, ink_w=4)
            d.line([(bx + 46, by), (bx + 46, by + 76)], fill=OAK, width=5)
            d.line([(bx, by + 38), (bx + 92, by + 38)], fill=OAK, width=5)
        return finish_prop(im, w, h, seed)

    def g10(seed: int) -> Image.Image:  # Printer's Ink-Barrel & Brayer Roller Cart
        w, h = 144, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 20, W - 18, H - 20, WALNUT, horizontal=True, planks=3, seed=seed)
        disc(d, 86, H / 2, 38, IRON_DK, 5)
        draw_beveled_rect(d, 168, 48, W - 36, H - 48, IRON, radius=6, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Editor's Desk w/ Key-Caster & Galley Proofs
        w, h = 176, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, OAK, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, 48, 48, 152, H - 48, IRON_DK, radius=10, ink_w=5)
        draw_beveled_rect(d, 64, 60, 136, 98, CREAM, radius=3, ink_w=2)
        draw_papers_scatter(d, 242, H / 2, 36, 4, rng)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Watch Substation Iron Evidence Locker Bank
        w, h = 208, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, SLATE_DK, radius=6, ink_w=6)
        for i in range(4):
            x0 = 28 + i * 90
            draw_beveled_rect(d, x0, 28, x0 + 82, H - 28, SLATE, radius=4, ink_w=4)
            disc(d, x0 + 64, H / 2, 9, BRASS_HI, 2)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Bolted Steel Confiscated-Contraband Cage
        w, h = 144, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, IRON_DK, radius=6, ink_w=6)
        draw_beveled_rect(d, 44, 44, 138, 132, OAK, radius=4, ink_w=3)
        glow_orb(d, 196, 152, 22, VIOLET_ARC)
        for gx in range(36, W - 24, 28):
            d.line([(gx, 24), (gx, H - 24)], fill=STEEL, width=5)
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Watch Duty Roster & Curfew Bulletin Table
        w, h = 160, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, WALNUT, horizontal=True, planks=3, seed=seed)
        draw_papers_scatter(d, W / 2, H / 2, 54, 5, rng)
        disc(d, 54, 54, 16, CRIMSON, 3)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Brass Speaking-Tube & Telegraph Patchboard
        w, h = 160, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 20, W - 18, H - 20, WALNUT, radius=8, ink_w=5)
        for cx in (66, 122, 178):
            disc(d, cx, H / 2, 18, BRASS_HI, 4)
        glow_orb(d, W - 66, H / 2, 16, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Heavy Oak Watch Briefing & Interrogation Table
        w, h = 192, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 18, 20, W - 18, H - 20, WALNUT, horizontal=True, planks=4, seed=seed)
        draw_beveled_rect(d, 64, 46, 184, H - 46, PAPER, radius=4, ink_w=3)
        disc(d, 266, H / 2, 22, IRON, 4)
        glow_orb(d, 266, H / 2, 12, AMBER)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Watch Helmet, Baton & Lantern Gear Rack
        w, h = 176, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, WALNUT, horizontal=True, planks=2, seed=seed)
        for cx in (68, 140, 212):
            disc(d, cx, H / 2, 24, NAVY, 4)
            disc(d, cx, H / 2, 10, BRASS_HI, 2)
        glow_orb(d, W - 64, H / 2, 16, AMBER)
        return finish_prop(im, w, h, seed)

    def g18(seed: int) -> Image.Image:  # Postal Parcel-Weighing Scale & Wax-Stamp Desk
        w, h = 176, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 20, W - 16, H - 20, OAK, horizontal=True, planks=3, seed=seed)
        disc(d, 86, H / 2, 34, BRASS, 4)
        draw_beveled_rect(d, 154, 44, 248, H - 44, OAK_LT, radius=5, ink_w=4)
        disc(d, W - 56, H / 2, 14, CRIMSON, 3)
        return finish_prop(im, w, h, seed)

    def g19(seed: int) -> Image.Image:  # Wooden Mail-Pigeonhole Sorting Cabinet
        w, h = 208, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, OAK, radius=6, ink_w=5)
        for i in range(6):
            x0 = 28 + i * 60
            draw_beveled_rect(d, x0, 28, x0 + 50, H - 28, WALNUT, radius=3, ink_w=3)
            draw_beveled_rect(d, x0 + 8, 38, x0 + 42, H - 38, CREAM if i % 2 == 0 else PAPER, radius=2, ink_w=2)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Brass-Bound Watch Strongbox & Ledger Safe
        w, h = 112, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, IRON_DK, radius=10, ink_w=6)
        draw_beveled_rect(d, 34, 34, W - 34, H - 34, SLATE, radius=6, ink_w=4)
        disc(d, W / 2, H / 2, 24, BRASS_HI, 4)
        return finish_prop(im, w, h, seed)

    t = ["prop", "object", "city_ley_college", "bakery", "printshop", "watch", "post", "harmony_200", "cc0"]
    return [
        ("clc_civic_01_marble_pastry_vitrine.png", "Marble Pastry & Cake Vitrine", 224, 96, t, "normal", True, g01),
        ("clc_civic_02_brass_espresso_counter.png", "Brass Espresso & Tea Urn Counter", 192, 96, t, "normal", True, g02),
        ("clc_civic_03_tiered_scone_stand.png", "Tiered Brass Scone & Tart Stand", 96, 96, t, "normal", True, g03),
        ("clc_civic_04_baker_cooling_rack.png", "Baker's Cooling Rack w/ Loaves", 176, 96, t, "normal", True, g04),
        ("clc_civic_05_cryo_gelato_bar.png", "Cryo-Aether Gelato Freezer Bar", 192, 96, t, "normal", True, g05),
        ("clc_civic_06_cylinder_printing_press.png", "Cylinder Broadsheet Printing Press", 240, 144, t, "normal", True, g06),
        ("clc_civic_07_letterpress_type_case.png", "Movable-Type Letterpress Case", 176, 112, t, "normal", True, g07),
        ("clc_civic_08_broadsheet_drying_line.png", "Drying Line of Fresh Broadsheets", 224, 72, t, "normal", True, g08),
        ("clc_civic_09_bundled_newspapers.png", "Twine-Bundled Broadsheet Stacks", 128, 112, t, "normal", True, g09),
        ("clc_civic_10_ink_brayer_cart.png", "Printer's Ink & Brayer Cart", 144, 96, t, "normal", True, g10),
        ("clc_civic_11_editor_keycaster_desk.png", "Editor's Desk w/ Key-Caster", 176, 112, t, "normal", True, g11),
        ("clc_civic_12_evidence_locker_bank.png", "Watch Iron Evidence Locker Bank", 208, 80, t, "normal", True, g12),
        ("clc_civic_13_contraband_steel_cage.png", "Confiscated-Contraband Cage", 144, 128, t, "normal", True, g13),
        ("clc_civic_14_watch_roster_table.png", "Watch Duty Roster Table", 160, 96, t, "normal", True, g14),
        ("clc_civic_15_telegraph_patchboard.png", "Speaking-Tube & Telegraph Board", 160, 80, t, "normal", True, g15),
        ("clc_civic_16_watch_briefing_table.png", "Watch Oak Briefing Table", 192, 112, t, "normal", True, g16),
        ("clc_civic_17_watch_helmet_rack.png", "Watch Helmet & Lantern Rack", 176, 72, t, "normal", True, g17),
        ("clc_civic_18_parcel_weighing_desk.png", "Postal Parcel-Weighing Desk", 176, 96, t, "normal", True, g18),
        ("clc_civic_19_mail_pigeonhole_cabinet.png", "Mail-Pigeonhole Sorting Cabinet", 208, 80, t, "normal", True, g19),
        ("clc_civic_20_watch_ledger_safe.png", "Brass-Bound Watch Strongbox", 112, 96, t, "normal", True, g20),
    ]


def build_category_9_sewer() -> list[AssetSpec]:
    """20 Subterranean B1 Ley-Tap Vault, Municipal Sewers & Cellars Props."""

    def g01(seed: int) -> Image.Image:  # Glowing Cyan Copper Ley-Siphon Pipe Elbow & Valve
        w, h = 144, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, H / 2 - 22, W / 2 + 22, H / 2 + 22, COPPER, radius=8, ink_w=5)
        draw_beveled_rect(d, W / 2 - 22, H / 2 - 22, W / 2 + 22, H - 20, COPPER, radius=8, ink_w=5)
        glow_orb(d, W / 2, H / 2, 22, CYAN_GLOW, CYAN_AETHER)
        draw_gear(d, W / 2, H / 2, 34, 14, 8, BRASS_HI)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Massive Bronze Subterranean Ley-Capacitor Pylon
        w, h = 144, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 108, IRON_DK, 6)
        disc(d, W / 2, H / 2, 86, BRASS, 5)
        glow_orb(d, W / 2, H / 2, 42, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Riveted Iron Sewer Sluice-Gate Bulkhead
        w, h = 208, 80
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 20, W - 16, H - 20, IRON, radius=6, ink_w=6)
        for gx in range(44, W - 36, 36):
            d.line([(gx, 24), (gx, H - 24)], fill=IRON_DK, width=7)
        draw_gear(d, W / 2, H / 2, 32, 10, 10, BRASS)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Mossy Brick Sewer Arch-Rib Shadow Overlay
        w, h = 224, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, BRICK, radius=6, ink_w=5)
        for bx in range(48, W - 36, 48):
            d.line([(bx, 20), (bx, H - 20)], fill=INK_MID, width=4)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g05(seed: int) -> Image.Image:  # Wet Wooden Sewer Catwalk Bridge w/ Iron Rails
        w, h = 224, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 24, W - 16, H - 24, WALNUT, horizontal=False, planks=9, seed=seed)
        draw_beveled_rect(d, 16, 18, W - 16, 30, IRON, radius=4, ink_w=4)
        draw_beveled_rect(d, 16, H - 30, W - 16, H - 18, IRON, radius=4, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Wall-Mounted Copper Pipe & Gauge Manifold
        w, h = 192, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for py in (42, 86):
            draw_beveled_rect(d, 16, py - 12, W - 16, py + 12, COPPER, radius=6, ink_w=4)
        for gx in (96, 192, 288):
            disc(d, gx, H / 2, 18, BRASS_HI, 3)
            disc(d, gx, H / 2, 10, CREAM, 2)
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Glowing Arcane-Runoff Sump Grate
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, IRON, radius=8, ink_w=6)
        glow_orb(d, W / 2, H / 2, 46, CYAN_AETHER, WATER)
        for gx in range(38, W - 28, 24):
            d.line([(gx, 26), (gx, H - 26)], fill=IRON_DK, width=6)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g08(seed: int) -> Image.Image:  # Smuggler's Tethered Wooden Sewer Skiff
        w, h = 224, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        pts = [(22, H / 2), (76, 28), (W - 76, 28), (W - 22, H / 2), (W - 76, H - 28), (76, H - 28)]
        d.polygon(pts, fill=(*WALNUT, 255), outline=INK, width=6)
        inner = [(48, H / 2), (88, 44), (W - 88, 44), (W - 48, H / 2), (W - 88, H - 44), (88, H - 44)]
        d.polygon(inner, fill=(*OAK, 255), outline=INK, width=4)
        draw_beveled_rect(d, 136, 46, 168, H - 46, PINE, radius=4, ink_w=3)
        draw_beveled_rect(d, 256, 46, 288, H - 46, PINE, radius=4, ink_w=3)
        glow_orb(d, 64, H / 2, 14, AMBER)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Tarped Contraband Aether-Cell Crates
        w, h = 160, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 20, 22, W - 20, H - 22, OAK, horizontal=True, planks=4, seed=seed)
        d.polygon([(24, 24), (210, 24), (260, 142), (170, H - 24), (24, H - 24)], fill=(*SAGE, 255), outline=INK, width=5)
        glow_orb(d, W - 58, 74, 18, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g10(seed: int) -> Image.Image:  # Chalk Thieves'-Cant Tunnel Marker Decal
        w, h = 96, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        d.ellipse([34, 34, W - 34, H - 34], outline=(*CREAM, 210), width=6)
        d.line([(36, H / 2), (W - 36, H / 2)], fill=(*CYAN_GLOW, 210), width=5)
        d.polygon([(W - 56, H / 2 - 22), (W - 22, H / 2), (W - 56, H / 2 + 22)], fill=(*CREAM, 210))
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g11(seed: int) -> Image.Image:  # Stocked Cellar Wine-Bottle Rack
        w, h = 192, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 16, W - 16, H - 16, WALNUT, radius=6, ink_w=5)
        for bx in range(42, W - 32, 30):
            disc(d, bx, H / 2, 13, EMERALD if bx % 60 == 42 else BURGUNDY, 3)
            disc(d, bx, H / 2, 5, CRIMSON, 2)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Oak Ale-Keg Pyramid w/ Brass Spigot
        w, h = 160, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        for cx, cy in [(86, 152), (160, 152), (234, 152), (122, 92), (198, 92)]:
            disc(d, cx, cy, 40, OAK, 5)
            disc(d, cx, cy, 26, WALNUT, 3)
            disc(d, cx, cy, 9, BRASS_HI, 2)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Hidden Stone Pivot-Door Gear Mechanism
        w, h = 128, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, STONE, radius=8, ink_w=6)
        draw_gear(d, W / 2 - 24, H / 2 - 14, 42, 14, 10, IRON)
        draw_gear(d, W / 2 + 34, H / 2 + 24, 30, 10, 8, BRASS)
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Subterranean Coal Boiler Furnace w/ Glowing Grate
        w, h = 192, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 20, W - 18, H - 20, IRON_DK, radius=12, ink_w=6)
        draw_beveled_rect(d, 38, 38, W - 38, H - 38, COPPER, radius=8, ink_w=4)
        glow_orb(d, W / 2, H - 56, 32, AMBER, CRIMSON)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Chained Obsidian Reliquary Chest on Rune Plinth
        w, h = 144, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, SLATE_DK, radius=10, ink_w=6)
        draw_beveled_rect(d, 44, 40, W - 44, H - 40, IRON_DK, radius=8, ink_w=5)
        d.line([(44, 40), (W - 44, H - 40)], fill=STEEL, width=7)
        d.line([(W - 44, 40), (44, H - 40)], fill=STEEL, width=7)
        glow_orb(d, W / 2, H / 2, 18, VIOLET_ARC)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Warded Violet Floor-Sigil Containment Ring
        w, h = 176, 176
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        cx, cy = W / 2, H / 2
        d.ellipse([28, 28, W - 28, H - 28], outline=(*VIOLET_ARC, 240), width=10)
        d.ellipse([54, 54, W - 54, H - 54], outline=(*BRASS_HI, 220), width=6)
        for i in range(6):
            a = i * math.tau / 6
            glow_orb(d, cx + math.cos(a) * 124, cy + math.sin(a) * 124, 12, VIOLET_ARC)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g17(seed: int) -> Image.Image:  # Sewer Wall-Sconce Torch Bracket
        w, h = 72, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 40, IRON, 5)
        glow_orb(d, W / 2, H / 2, 22, AMBER, CRIMSON)
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g18(seed: int) -> Image.Image:  # Sewer Seepage Puddle & Algae Decal
        w, h = 160, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        d.ellipse([28, 36, W - 28, H - 30], fill=(*WATER, 130))
        d.ellipse([64, 54, W - 56, H - 46], fill=(*SEWER_SLIME, 150))
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g19(seed: int) -> Image.Image:  # Cellar Holding-Cage Cot & Iron Bucket
        w, h = 160, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 22, 214, H - 22, IRON, radius=8, ink_w=5)
        draw_beveled_rect(d, 30, 34, 200, H - 34, STONE_LT, radius=6, ink_w=3)
        disc(d, W - 52, H / 2, 26, STEEL, 4)
        disc(d, W - 52, H / 2, 16, WATER, 2)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Collapsed Brick Alcove w/ Hidden Stash Sack
        w, h = 144, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        for _ in range(14):
            bx = rng.uniform(30, W - 46)
            by = rng.uniform(30, H - 46)
            draw_beveled_rect(d, bx, by, bx + 34, by + 22, vary_rgb(BRICK, rng, 14), radius=3, ink_w=3)
        disc(d, W / 2 + 12, H / 2, 34, OAK_LT, 5)
        disc(d, W / 2 + 12, H / 2, 14, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    t = ["prop", "object", "city_ley_college", "sewer", "cellar", "subterranean", "harmony_200", "cc0"]
    return [
        ("clc_sewer_01_ley_siphon_elbow.png", "Cyan Copper Ley-Siphon Valve", 144, 144, t, "normal", True, g01),
        ("clc_sewer_02_ley_capacitor_pylon.png", "Bronze Ley-Capacitor Pylon", 144, 144, t, "normal", True, g02),
        ("clc_sewer_03_sluice_gate_bulkhead.png", "Iron Sewer Sluice-Gate Bulkhead", 208, 80, t, "normal", True, g03),
        ("clc_sewer_04_brick_arch_rib.png", "Mossy Sewer Brick Arch Rib", 224, 64, t + ["decal"], "normal", False, g04),
        ("clc_sewer_05_railed_catwalk_bridge.png", "Wooden Sewer Catwalk w/ Rails", 224, 96, t, "normal", True, g05),
        ("clc_sewer_06_copper_pipe_manifold.png", "Copper Pipe & Gauge Manifold", 192, 64, t, "normal", True, g06),
        ("clc_sewer_07_arcane_runoff_grate.png", "Glowing Arcane-Runoff Sump Grate", 112, 112, t, "normal", False, g07),
        ("clc_sewer_08_smuggler_sewer_skiff.png", "Smuggler's Wooden Sewer Skiff", 224, 112, t, "normal", True, g08),
        ("clc_sewer_09_tarped_aether_crates.png", "Tarped Contraband Aether Crates", 160, 112, t, "normal", True, g09),
        ("clc_sewer_10_thieves_cant_chalk.png", "Chalk Thieves'-Cant Marker Decal", 96, 96, t + ["decal"], "normal", False, g10),
        ("clc_sewer_11_stocked_wine_rack.png", "Stocked Cellar Wine-Bottle Rack", 192, 72, t, "normal", True, g11),
        ("clc_sewer_12_ale_keg_pyramid.png", "Oak Ale-Keg Pyramid w/ Spigot", 160, 128, t, "normal", True, g12),
        ("clc_sewer_13_pivot_door_gears.png", "Hidden Pivot-Door Gear Box", 128, 128, t, "normal", True, g13),
        ("clc_sewer_14_coal_boiler_furnace.png", "Subterranean Coal Boiler Furnace", 192, 128, t, "normal", True, g14),
        ("clc_sewer_15_chained_reliquary_chest.png", "Chained Obsidian Reliquary Chest", 144, 112, t, "normal", True, g15),
        ("clc_sewer_16_violet_containment_ring.png", "Warded Violet Containment Ring", 176, 176, t + ["decal"], "normal", False, g16),
        ("clc_sewer_17_sewer_sconce_torch.png", "Sewer Wall-Sconce Torch Bracket", 72, 72, t, "normal", False, g17),
        ("clc_sewer_18_seepage_algae_puddle.png", "Sewer Seepage & Algae Puddle", 160, 112, t + ["decal"], "normal", False, g18),
        ("clc_sewer_19_holding_cell_cot.png", "Holding-Cell Cot & Iron Bucket", 160, 96, t, "normal", True, g19),
        ("clc_sewer_20_collapsed_stash_alcove.png", "Collapsed Brick Stash Alcove", 144, 112, t, "normal", True, g20),
    ]


def build_category_10_roof() -> list[AssetSpec]:
    """20 Playable ROOF Skyline Architecture & Rooftop Chase Props."""

    def g01(seed: int) -> Image.Image:  # Triple-Flue Gründerzeit Brick Chimney Stack
        w, h = 160, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 18, 22, W - 18, H - 22, BRICK, radius=8, ink_w=6)
        draw_beveled_rect(d, 30, 32, W - 30, H - 32, STONE, radius=5, ink_w=4)
        for cx in (84, W / 2, W - 84):
            disc(d, cx, H / 2, 24, TERRACOTTA, 4)
            disc(d, cx, H / 2, 13, IRON_DK, 2)
        return finish_prop(im, w, h, seed)

    def g02(seed: int) -> Image.Image:  # Gothic Carved-Limestone Collegiate Chimney
        w, h = 144, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 22, W - 22, H - 22, STONE, radius=8, ink_w=6)
        for cx in (96, W - 96):
            disc(d, cx, H / 2, 32, STONE_LT, 5)
            disc(d, cx, H / 2, 16, IRON_DK, 3)
        return finish_prop(im, w, h, seed)

    def g03(seed: int) -> Image.Image:  # Glowing Warm-Lit Mansard Dormer Window
        w, h = 144, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 20, W - 22, H - 20, SLATE, radius=8, ink_w=6)
        draw_beveled_rect(d, 42, H - 56, W - 42, H - 20, BRASS, radius=4, ink_w=4)
        glow_orb(d, W / 2, H - 38, 20, AMBER, BRASS_HI)
        return finish_prop(im, w, h, seed)

    def g04(seed: int) -> Image.Image:  # Verdigris Copper Round Oculus Roof Window
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 76, VERDIGRIS, 6)
        disc(d, W / 2, H / 2, 54, GLASS, 4)
        glow_orb(d, W / 2, H / 2, 24, AMBER)
        d.line([(W / 2 - 50, H / 2), (W / 2 + 50, H / 2)], fill=IRON, width=4)
        d.line([(W / 2, H / 2 - 50), (W / 2, H / 2 + 50)], fill=IRON, width=4)
        return finish_prop(im, w, h, seed)

    def g05(seed: int) -> Image.Image:  # Openable Iron-and-Glass Attic Skylight Hatch
        w, h = 160, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 20, W - 20, H - 20, IRON, radius=8, ink_w=6)
        draw_beveled_rect(d, 34, 34, W - 34, H - 34, GLASS, radius=4, ink_w=4)
        for gx in (110, 210):
            d.line([(gx, 34), (gx, H - 34)], fill=IRON, width=5)
        d.line([(34, H / 2), (W - 34, H / 2)], fill=IRON, width=5)
        return finish_prop(im, w, h, seed)

    def g06(seed: int) -> Image.Image:  # Riveted Iron Rooftop Catwalk Bridge w/ Rails
        w, h = 256, 88
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 14, 22, W - 14, H - 22, SLATE_DK, radius=4, ink_w=5)
        for gx in range(36, W - 24, 24):
            d.line([(gx, 28), (gx, H - 28)], fill=STEEL, width=4)
        draw_beveled_rect(d, 14, 16, W - 14, 28, IRON, radius=3, ink_w=4)
        draw_beveled_rect(d, 14, H - 28, W - 14, H - 16, IRON, radius=3, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g07(seed: int) -> Image.Image:  # Wooden Rooftop Maintenance Duckboard Walkway
        w, h = 224, 72
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 16, 18, W - 16, H - 18, OAK, horizontal=False, planks=10, seed=seed)
        return finish_prop(im, w, h, seed)

    def g08(seed: int) -> Image.Image:  # Student Secret Rooftop Lookout Blanket & Spyglass
        w, h = 160, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 22, 22, W - 22, H - 22, NAVY, radius=14, ink_w=5)
        draw_beveled_rect(d, 44, 44, W - 44, H - 44, CRIMSON, radius=10, ink_w=3)
        draw_beveled_rect(d, 90, 96, 226, 126, BRASS_HI, radius=6, ink_w=4)  # spyglass
        glow_orb(d, 210, 184, 16, AMBER)
        return finish_prop(im, w, h, seed)

    def g09(seed: int) -> Image.Image:  # Wooden Rooftop Pigeon-Coop / Owl Dovecote
        w, h = 144, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_wood_planks_box(d, 22, 22, W - 22, H - 22, OAK, horizontal=True, planks=5, seed=seed)
        draw_beveled_rect(d, 40, 40, W - 40, H - 40, SLATE, radius=6, ink_w=4)
        disc(d, W / 2 - 22, H / 2, 16, CREAM, 3)
        disc(d, W / 2 + 24, H / 2 + 12, 14, STONE_LT, 3)
        return finish_prop(im, w, h, seed)

    def g10(seed: int) -> Image.Image:  # Brass Aether-Telegraph Antenna Mast
        w, h = 144, 144
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        d.line([(28, H / 2), (W - 28, H / 2)], fill=COPPER, width=10)
        d.line([(W / 2, 28), (W / 2, H - 28)], fill=COPPER, width=10)
        disc(d, W / 2, H / 2, 34, IRON, 5)
        for ix, iy in [(42, H / 2), (W - 42, H / 2), (W / 2, 42), (W / 2, H - 42)]:
            glow_orb(d, ix, iy, 12, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g11(seed: int) -> Image.Image:  # Ornate Copper Rooftop Lightning Rod & Vane
        w, h = 112, 112
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        d.line([(28, H / 2), (W - 28, H / 2)], fill=BRASS_HI, width=9)
        d.polygon([(W - 48, H / 2 - 20), (W - 18, H / 2), (W - 48, H / 2 + 20)], fill=(*BRASS_HI, 255), outline=INK, width=4)
        disc(d, W / 2, H / 2, 28, VERDIGRIS, 5)
        glow_orb(d, W / 2, H / 2, 12, CYAN_GLOW)
        return finish_prop(im, w, h, seed)

    def g12(seed: int) -> Image.Image:  # Rooftop Copper Rain-Cistern Tank
        w, h = 128, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 92, COPPER, 6)
        disc(d, W / 2, H / 2, 74, VERDIGRIS, 4)
        disc(d, W / 2, H / 2, 46, WATER, 3)
        return finish_prop(im, w, h, seed)

    def g13(seed: int) -> Image.Image:  # Rooftop Clothesline Strung Between Dormers
        w, h = 240, 88
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        d.line([(20, H / 2), (W - 20, H / 2)], fill=INK, width=6)
        for sx, col in [(64, CREAM), (144, NAVY), (224, CRIMSON), (304, PAPER), (384, SAGE)]:
            draw_beveled_rect(d, sx - 24, 24, sx + 24, H - 24, col, radius=6, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g14(seed: int) -> Image.Image:  # Clay Terracotta Chimney-Pot Trio
        w, h = 128, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, BRICK, radius=6, ink_w=5)
        for cx in (64, W / 2, W - 64):
            disc(d, cx, H / 2, 22, TERRACOTTA, 4)
            disc(d, cx, H / 2, 11, IRON_DK, 2)
        return finish_prop(im, w, h, seed)

    def g15(seed: int) -> Image.Image:  # Copper-Banded Rooftop Timber Water Tower
        w, h = 160, 160
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 122, OAK, 6)
        d.ellipse([W / 2 - 106, H / 2 - 106, W / 2 + 106, H / 2 + 106], outline=(*COPPER, 255), width=8)
        disc(d, W / 2, H / 2, 42, VERDIGRIS, 5)
        disc(d, W / 2, H / 2, 16, BRASS_HI, 3)
        return finish_prop(im, w, h, seed)

    def g16(seed: int) -> Image.Image:  # Watch Armored Aether-Searchlight Platform
        w, h = 160, 160
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 120, SLATE_DK, 6)
        disc(d, W / 2, H / 2, 92, IRON, 5)
        draw_beveled_rect(d, W / 2 - 34, 24, W / 2 + 34, H / 2 + 26, BRASS, radius=10, ink_w=5)
        glow_orb(d, W / 2, 54, 26, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    def g17(seed: int) -> Image.Image:  # Rooftop Moss & Soot Ridge Weathering Decal
        w, h = 192, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        for _ in range(18):
            mx = rng.uniform(36, W - 36)
            my = rng.uniform(32, H - 32)
            r = rng.uniform(14, 30)
            col = MOSS if rng.random() < 0.65 else IRON_DK
            d.ellipse([mx - r, my - r * 0.65, mx + r, my + r * 0.65], fill=(*col, 118))
        return finish_prop(im, w, h, seed, casts_shadow=False)

    def g18(seed: int) -> Image.Image:  # Rooftop Slate Repair Stack & Timber Ladder
        w, h = 192, 96
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        draw_beveled_rect(d, 20, 26, W - 20, 40, OAK, radius=4, ink_w=4)
        draw_beveled_rect(d, 20, H - 40, W - 20, H - 26, OAK, radius=4, ink_w=4)
        for rx in range(44, W - 32, 36):
            draw_beveled_rect(d, rx - 5, 36, rx + 5, H - 36, OAK_LT, radius=2, ink_w=3)
        draw_beveled_rect(d, 220, 52, 316, H - 52, SLATE, radius=4, ink_w=4)
        return finish_prop(im, w, h, seed)

    def g19(seed: int) -> Image.Image:  # Parapet Potted Herb & Flower Boxes
        w, h = 192, 64
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        rng = random.Random(seed)
        draw_beveled_rect(d, 16, 18, W - 16, H - 18, TERRACOTTA, radius=6, ink_w=5)
        for cx in (64, 148, 232, 312):
            draw_foliage_cluster(d, cx, H / 2, 28, 22, EMERALD, rng, n_leaves=9, blossom_rgb=CRIMSON)
        return finish_prop(im, w, h, seed)

    def g20(seed: int) -> Image.Image:  # Glowing Arcane Spire Beacon Finial
        w, h = 128, 128
        im = new_hi(w, h)
        d = ImageDraw.Draw(im, "RGBA")
        W, H = im.size
        disc(d, W / 2, H / 2, 86, VERDIGRIS, 6)
        disc(d, W / 2, H / 2, 60, BRASS, 5)
        glow_orb(d, W / 2, H / 2, 34, CYAN_GLOW, CYAN_AETHER)
        return finish_prop(im, w, h, seed)

    t = ["prop", "object", "city_ley_college", "roof", "skyline", "chimney", "harmony_200", "cc0"]
    return [
        ("clc_roof_01_brick_chimney_triple.png", "Triple-Flue Brick Chimney Stack", 160, 96, t, "normal", True, g01),
        ("clc_roof_02_gothic_stone_chimney.png", "Gothic Limestone Collegiate Chimney", 144, 112, t, "normal", True, g02),
        ("clc_roof_03_lit_mansard_dormer.png", "Warm-Lit Mansard Dormer Window", 144, 112, t, "normal", True, g03),
        ("clc_roof_04_verdigris_oculus.png", "Verdigris Copper Oculus Window", 112, 112, t, "normal", True, g04),
        ("clc_roof_05_iron_skylight_hatch.png", "Openable Iron-Glass Skylight Hatch", 160, 128, t, "normal", True, g05),
        ("clc_roof_06_iron_catwalk_bridge.png", "Riveted Iron Rooftop Catwalk", 256, 88, t, "normal", True, g06),
        ("clc_roof_07_duckboard_walkway.png", "Wooden Rooftop Maintenance Walkway", 224, 72, t, "normal", True, g07),
        ("clc_roof_08_student_lookout_nest.png", "Student Rooftop Blanket & Spyglass", 160, 144, t, "normal", True, g08),
        ("clc_roof_09_owl_dovecote_coop.png", "Rooftop Owl Dovecote & Pigeon Coop", 144, 128, t, "normal", True, g09),
        ("clc_roof_10_aether_telegraph_mast.png", "Aether-Telegraph Antenna Mast", 144, 144, t, "normal", True, g10),
        ("clc_roof_11_copper_lightning_vane.png", "Copper Lightning Rod & Weathervane", 112, 112, t, "normal", True, g11),
        ("clc_roof_12_copper_rain_cistern.png", "Rooftop Copper Rain-Cistern Tank", 128, 128, t, "normal", True, g12),
        ("clc_roof_13_dormer_clothesline.png", "Rooftop Clothesline Between Dormers", 240, 88, t, "normal", True, g13),
        ("clc_roof_14_terracotta_chimney_pots.png", "Terracotta Chimney-Pot Trio", 128, 64, t, "normal", True, g14),
        ("clc_roof_15_copper_water_tower.png", "Copper-Banded Rooftop Water Tower", 160, 160, t, "normal", True, g15),
        ("clc_roof_16_armored_searchlight.png", "Armored Aether-Searchlight Platform", 160, 160, t, "normal", True, g16),
        ("clc_roof_17_moss_soot_ridge_decal.png", "Rooftop Moss & Soot Ridge Decal", 192, 96, t + ["decal"], "normal", False, g17),
        ("clc_roof_18_slate_repair_ladder.png", "Rooftop Slate Stack & Timber Ladder", 192, 96, t, "normal", True, g18),
        ("clc_roof_19_parapet_herb_boxes.png", "Parapet Potted Herb & Flower Boxes", 192, 64, t, "normal", True, g19),
        ("clc_roof_20_arcane_spire_beacon.png", "Glowing Arcane Spire Beacon Finial", 128, 128, t, "normal", True, g20),
    ]


def main() -> None:
    categories: list[tuple[str, list[AssetSpec]]] = [
        ("01_academic", build_category_1_academic()),
        ("02_boulevard", build_category_2_boulevard()),
        ("03_tavern", build_category_3_tavern()),
        ("04_bookshop", build_category_4_bookshop()),
        ("05_apothecary", build_category_5_apothecary()),
        ("06_dorm", build_category_6_dorm()),
        ("07_park", build_category_7_park()),
        ("08_civic", build_category_8_civic()),
        ("09_sewer", build_category_9_sewer()),
        ("10_roof", build_category_10_roof()),
    ]

    all_entries: list[dict] = []
    seed_counter = 94000
    for cat_key, specs in categories:
        assert len(specs) == 20, f"Expected 20 assets in {cat_key}, got {len(specs)}"
        qa_items: list[tuple[str, Image.Image]] = []
        for fname, display_name, w, h, tags, draw_mode, casts_shadow, gen_fn in specs:
            seed_counter += 1
            im = gen_fn(seed_counter)
            out_path = OUT_DIR / fname
            im.save(out_path, "PNG", optimize=True)
            qa_items.append((fname.replace("clc_", "").replace(".png", ""), im))
            all_entries.append(
                {
                    "path": f"props/city_ley_college/{fname}",
                    "displayName": display_name,
                    "category": "object",
                    "tags": tags,
                    "drawMode": draw_mode,
                    "defaultPpi": 128,
                    "castsShadow": casts_shadow,
                    "dominantHex": dominant_hex(im),
                    "widthPx": im.width,
                    "heightPx": im.height,
                }
            )
        save_qa_sheet(qa_items, QA_DIR / f"qa_{cat_key}.png", cols=5, cw=210, ch=136)

    assert len(all_entries) == 200, f"Expected 200 total assets, got {len(all_entries)}"
    total_mod = upsert_manifest_entries(MOD_DIR / "manifest.json", all_entries)
    print(f"Generated {len(all_entries)} Studio Harmony assets -> {OUT_DIR}")
    print(f"Updated modular-suite-cc0/manifest.json (total modular assets: {total_mod})")


if __name__ == "__main__":
    main()
