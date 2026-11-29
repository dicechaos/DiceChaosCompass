"""
Dice Chaos Compass — Post-3-Map Modular Asset Split Audit (`modular_split_v5`)

Systematically audits the newly created assets across all 3 showcase maps:
  1. Bramblebrook Mill & Homestead (`bramblebrook_farm`): +20 splits -> 79/100 total
  2. Heartwood Glade of the Elder Dryad (`dryad_forest`): +15 splits -> 74/100 total
  3. Sunspire Oasis Bazaar & Sunken Djinn Vault (`sunspire_oasis`): +18 splits -> 78/100 total

Also performs targeted cutout cleanup on `bf_dairy_cheese_aging_rack.png` and
`df_dried_fey_herb_rack.png`, upserts all 53 splits into `manifest.json` tagged
`modular_split_v5`, rebuilds `public/assets/DiceChaos_Modular_Suite_CC0.dcpack`,
and emits 3 dark-checkerboard QA contact sheets for Art Director verification.
"""

from __future__ import annotations

import json
import math
import random
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from harmony_art_engine import (
    DD_RED_BASE,
    INK,
    INK_MID,
    INK_WARM,
    add_glow,
    apply_painterly_finish,
    blend_rgb,
    draw_beveled_rect,
    draw_stone_block,
    draw_wood_planks_box,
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


def trim_and_pad(im: Image.Image, pad: int = 6) -> Image.Image:
    rgba = im.convert("RGBA")
    bbox = rgba.getbbox()
    if not bbox:
        return rgba
    cropped = rgba.crop(bbox)
    out = Image.new("RGBA", (cropped.width + pad * 2, cropped.height + pad * 2), (0, 0, 0, 0))
    out.paste(cropped, (pad, pad), cropped)
    return out

FARM_DIR = MODULAR_DIR / "props" / "bramblebrook_farm"
DRYAD_DIR = MODULAR_DIR / "props" / "dryad_forest"
OASIS_DIR = MODULAR_DIR / "props" / "sunspire_oasis"

# Shared palettes
OAK_WARM = (168, 114, 64)
PINE_WARM = (194, 146, 92)
WALNUT = (96, 60, 38)
CEDAR = (144, 92, 54)
SAND_DK = (168, 132, 84)
SANDSTONE = (214, 182, 134)
LAPIS = (34, 62, 136)
TURQ = (38, 168, 174)
TURQ_HI = (106, 224, 226)
GOLD = (228, 184, 74)
GOLD_HI = (252, 226, 134)
GOLD_DK = (158, 118, 42)
BRASS = (204, 158, 72)
COPPER = (194, 114, 66)
IVORY = (242, 232, 208)
SAFFRON = (236, 174, 46)
SUMAC = (174, 42, 46)
EMERALD = (44, 138, 78)
MOSS = (92, 132, 66)
MOSS_DK = (58, 86, 44)
STONE_MOSSY = (128, 136, 122)
CYAN_MAGIC = (74, 232, 250)
AMBER_FIRE = (255, 164, 52)
BARK_LIVING = (118, 82, 52)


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


# -----------------------------------------------------------------------------
# PIXEL-EXACT CONNECTED COMPONENT & MASKED EXTRACTION HELPERS
# -----------------------------------------------------------------------------
def connected_components(im: Image.Image, alpha_thresh: int = 24) -> list[tuple[int, np.ndarray, tuple[int, int, int, int]]]:
    """Returns list of (pixel_count, mask_bool, bbox(x0,y0,x1,y1)) sorted largest first."""
    arr = np.array(im.convert("RGBA"))
    solid = arr[:, :, 3] > alpha_thresh
    h, w = solid.shape
    visited = np.zeros_like(solid, dtype=bool)
    comps = []
    for y in range(h):
        for x in range(w):
            if not solid[y, x] or visited[y, x]:
                continue
            q = deque([(y, x)])
            visited[y, x] = True
            pts = []
            x0 = x1 = x
            y0 = y1 = y
            while q:
                cy, cx = q.popleft()
                pts.append((cy, cx))
                if cx < x0: x0 = cx
                if cx > x1: x1 = cx
                if cy < y0: y0 = cy
                if cy > y1: y1 = cy
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and solid[ny, nx] and not visited[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            if len(pts) >= 80:
                mask = np.zeros_like(solid, dtype=bool)
                ys, xs = zip(*pts)
                mask[ys, xs] = True
                comps.append((len(pts), mask, (x0, y0, x1 + 1, y1 + 1)))
    comps.sort(key=lambda c: c[0], reverse=True)
    return comps


def extract_by_split_x(im: Image.Image, split_ratio: float, side: str) -> Image.Image:
    """Finds the quietest vertical valley near split_ratio and cleanly extracts left or right island."""
    arr = np.array(im.convert("RGBA"))
    h, w = arr.shape[:2]
    col_alpha = (arr[:, :, 3] > 28).sum(axis=0)
    center = int(w * split_ratio)
    lo, hi = max(10, center - int(w * 0.14)), min(w - 10, center + int(w * 0.14))
    best_x = lo + int(np.argmin(col_alpha[lo:hi]))
    out = arr.copy()
    if side == "left":
        out[:, best_x:, 3] = 0
    else:
        out[:, :best_x, 3] = 0
    return trim_and_pad(Image.fromarray(out, "RGBA"), pad=6)


def extract_by_split_y(im: Image.Image, split_ratio: float, side: str) -> Image.Image:
    arr = np.array(im.convert("RGBA"))
    h, w = arr.shape[:2]
    row_alpha = (arr[:, :, 3] > 28).sum(axis=1)
    center = int(h * split_ratio)
    lo, hi = max(10, center - int(h * 0.14)), min(h - 10, center + int(h * 0.14))
    best_y = lo + int(np.argmin(row_alpha[lo:hi]))
    out = arr.copy()
    if side == "top":
        out[best_y:, :, 3] = 0
    else:
        out[:best_y, :, 3] = 0
    return trim_and_pad(Image.fromarray(out, "RGBA"), pad=6)


def extract_ellipse_subprop(
    im: Image.Image,
    cx_frac: float,
    cy_frac: float,
    rx_frac: float,
    ry_frac: float,
    ring_ink: bool = True,
) -> Image.Image:
    """Clean circular/elliptical extraction from an AI composite tabletop prop with crisp dark ink contour."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    cx, cy = w * cx_frac, h * cy_frac
    rx, ry = w * rx_frac, h * ry_frac
    mask = Image.new("L", (w, h), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(rgba, (0, 0), mask)
    if ring_ink:
        od = ImageDraw.Draw(out)
        od.ellipse([cx - rx + 1, cy - ry + 1, cx + rx - 1, cy + ry - 1], outline=INK, width=3)
    return trim_and_pad(out, pad=6)


def cleanup_interior_white_pockets(path: Path, luma_thresh: int = 236, sat_thresh: int = 22) -> None:
    """Removes tiny enclosed near-white paper pockets (like shelf gaps) without hurting warm highlights."""
    im = Image.open(path).convert("RGBA")
    arr = np.array(im)
    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    a = arr[:, :, 3]
    luma = (r * 299 + g * 587 + b * 114) // 1000
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    pocket = (a > 20) & (luma >= luma_thresh) & (sat <= sat_thresh)
    arr[pocket, 3] = 0
    Image.fromarray(arr, "RGBA").save(path, optimize=True)


# -----------------------------------------------------------------------------
# PAINTERLY BARE FURNITURE BASES & MODULAR SUB-PROPS
# -----------------------------------------------------------------------------
def paint_bare_butcher_block() -> Image.Image:
    w, h = 290, 230
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(5101)
    draw_beveled_rect(d, 28, 28, w * 2 - 28, h * 2 - 28, (118, 76, 44), ink_w=8, radius=14)
    draw_wood_planks_box(d, 46, 46, w * 2 - 46, h * 2 - 46, OAK_WARM, rng, horizontal=True, n_planks=5, ink_w=6)
    # Subtle chopping knife score marks across butcher block center
    for _ in range(18):
        x0 = rng.uniform(110, w * 2 - 150)
        y0 = rng.uniform(100, h * 2 - 100)
        d.line([(x0, y0), (x0 + rng.uniform(22, 65), y0 + rng.uniform(-12, 12))], fill=(*INK_WARM[:3], 95), width=2)
    return apply_painterly_finish(im, w, h, seed=5101, grain=5.0)


def paint_bare_pine_dining_table() -> Image.Image:
    w, h = 350, 235
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(5102)
    # Extending pine bench rails peeking top & bottom
    draw_beveled_rect(d, 74, 24, w * 2 - 74, 62, (148, 102, 58), ink_w=6, radius=8)
    draw_beveled_rect(d, 74, h * 2 - 62, w * 2 - 74, h * 2 - 24, (148, 102, 58), ink_w=6, radius=8)
    draw_wood_planks_box(d, 42, 56, w * 2 - 42, h * 2 - 56, PINE_WARM, rng, horizontal=True, n_planks=4, ink_w=7)
    # Hand-pegged corner dowels
    for px, py in [(72, 82), (w * 2 - 72, 82), (72, h * 2 - 82), (w * 2 - 72, h * 2 - 82)]:
        draw_disc(d, px, py, 9, WALNUT, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=5102, grain=5.0)


def paint_bare_timber_washstand() -> Image.Image:
    w, h = 250, 180
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(5103)
    draw_wood_planks_box(d, 36, 36, w * 2 - 36, h * 2 - 36, PINE_WARM, rng, horizontal=True, n_planks=3, ink_w=7)
    draw_beveled_rect(d, 36, 36, w * 2 - 36, 68, OAK_WARM, ink_w=6, radius=6)
    return apply_painterly_finish(im, w, h, seed=5103, grain=4.8)


def paint_bare_cheese_aging_rack() -> Image.Image:
    w, h = 280, 225
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(5104)
    # Open slatted pine cheese aging shelves with transparent slots!
    for y0 in (56, 156, 256, 344):
        draw_wood_planks_box(d, 34, y0, w * 2 - 34, y0 + 54, PINE_WARM, rng, horizontal=True, n_planks=1, ink_w=6)
    for x0 in (40, w * 2 - 84):
        draw_beveled_rect(d, x0, 36, x0 + 44, h * 2 - 36, OAK_WARM, ink_w=6, radius=6)
    return apply_painterly_finish(im, w, h, seed=5104, grain=4.8)


# Dryad Forest Bare Bases & Modular Fey Sub-Props
def paint_bare_elven_mossy_altar() -> Image.Image:
    w, h = 330, 210
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(5201)
    draw_stone_block(d, 34, 34, w * 2 - 34, h * 2 - 34, STONE_MOSSY, rng, ink_w=8, radius=16)
    draw_stone_block(d, 64, 62, w * 2 - 64, h * 2 - 62, (150, 158, 144), rng, ink_w=5, radius=10)
    # Carved elven vine relief oval & moss tufts hugging the stone rim
    d.rounded_rectangle([96, 88, w * 2 - 96, h * 2 - 88], radius=32, outline=(74, 114, 64, 210), width=5)
    for mx, my, mr in [(72, 68, 36), (w * 2 - 78, 76, 32), (82, h * 2 - 74, 38), (w * 2 - 74, h * 2 - 68, 34), (w, 58, 28)]:
        d.ellipse([mx - mr, my - mr * 0.7, mx + mr, my + mr * 0.7], fill=(*MOSS, 240), outline=INK, width=4)
    return apply_painterly_finish(im, w, h, seed=5201, grain=5.2)


def paint_silver_leaf_chalice() -> Image.Image:
    w, h = 140, 160
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 85, 85, (186, 230, 253), alpha=75, blur=14)
    draw_disc(d, cx, cy - 22, 68, (188, 200, 212), ink_w=6)
    draw_disc(d, cx, cy - 22, 46, (108, 198, 208), ink_w=4)
    d.rounded_rectangle([cx - 18, cy + 36, cx + 18, cy + 98], radius=8, fill=(176, 188, 202, 255), outline=INK, width=5)
    draw_disc(d, cx, cy + 102, 42, (194, 206, 218), ink_w=5)
    return apply_painterly_finish(im, w, h, seed=5202, grain=3.6)


def paint_aqua_quartz_cluster() -> Image.Image:
    w, h = 165, 165
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 130, 130, CYAN_MAGIC, alpha=130, blur=20)
    # Cohesive mossy stone root base joining all crystal prisms
    draw_disc(d, cx, cy + 6, 62, (72, 92, 82), ink_w=6)
    shards = [
        (cx - 8, cy + 4, 118, -2.25, TURQ_HI),
        (cx + 8, cy + 4, 114, -0.85, CYAN_MAGIC),
        (cx - 10, cy + 12, 98, 2.35, (112, 232, 242)),
        (cx + 12, cy + 10, 102, 0.72, TURQ),
        (cx, cy, 126, -1.55, (196, 252, 255)),
    ]
    for sx, sy, ln, ang, col in shards:
        tx, ty = sx + math.cos(ang) * ln, sy + math.sin(ang) * ln
        nx, ny = -math.sin(ang) * 24, math.cos(ang) * 24
        pts = [(sx - nx * 0.65, sy - ny * 0.65), (sx + nx * 0.65, sy + ny * 0.65), (tx, ty)]
        d.polygon(pts, fill=(*col, 255), outline=INK, width=5)
    draw_disc(d, cx, cy + 2, 28, (214, 254, 255), ink_w=4)
    return apply_painterly_finish(im, w, h, seed=5203, grain=3.6)


def paint_bare_living_wood_desk() -> Image.Image:
    w, h = 320, 260
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h - 30
    # Crescent curved living-oak dryad desk surface
    outer = [(cx + math.cos(a) * 276, cy + math.sin(a) * 224) for a in np.linspace(0.05, math.pi - 0.05, 22)]
    inner = [(cx + math.cos(a) * 140, cy + math.sin(a) * 116) for a in np.linspace(math.pi - 0.05, 0.05, 16)]
    d.polygon(outer + inner, fill=(*BARK_LIVING, 255), outline=INK, width=8)
    outer2 = [(cx + math.cos(a) * 246, cy + math.sin(a) * 196) for a in np.linspace(0.12, math.pi - 0.12, 20)]
    inner2 = [(cx + math.cos(a) * 162, cy + math.sin(a) * 134) for a in np.linspace(math.pi - 0.12, 0.12, 16)]
    d.polygon(outer2 + inner2, fill=(*OAK_WARM, 255), outline=INK_WARM, width=4)
    # Living leaf sprouts on horns
    for lx, ly in [(cx - 252, cy + 28), (cx + 252, cy + 28)]:
        d.ellipse([lx - 26, ly - 16, lx + 26, ly + 16], fill=(*MOSS, 255), outline=INK, width=4)
    return apply_painterly_finish(im, w, h, seed=5204, grain=4.8)


def paint_fey_herbal_mortar() -> Image.Image:
    w, h = 150, 150
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_disc(d, cx, cy, 108, STONE_MOSSY, ink_w=6)
    draw_disc(d, cx, cy, 76, (76, 198, 128), ink_w=4)
    d.line([(cx - 8, cy - 8), (cx + 76, cy - 68)], fill=INK, width=28)
    d.line([(cx - 8, cy - 8), (cx + 76, cy - 68)], fill=(182, 186, 174, 255), width=16)
    return apply_painterly_finish(im, w, h, seed=5205, grain=4.2)


def paint_leaf_parchment_scroll() -> Image.Image:
    w, h = 190, 145
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    draw_beveled_rect(d, 58, 52, w * 2 - 58, h * 2 - 52, (236, 226, 192), ink_w=6, radius=10)
    draw_beveled_rect(d, 36, 40, 74, h * 2 - 40, OAK_WARM, ink_w=5, radius=14)
    draw_beveled_rect(d, w * 2 - 74, 40, w * 2 - 36, h * 2 - 40, OAK_WARM, ink_w=5, radius=14)
    for ly in range(86, h * 2 - 74, 28):
        d.line([(96, ly), (w * 2 - 96, ly)], fill=(96, 126, 74, 210), width=5)
    return apply_painterly_finish(im, w, h, seed=5206, grain=4.2)


def paint_glowing_elixir_vials() -> Image.Image:
    w, h = 175, 155
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    add_glow(im, w, h, 120, 110, (74, 232, 154), alpha=95, blur=18)
    for vx, vy, r, col in [(112, 122, 46, (66, 224, 126)), (228, 126, 42, CYAN_MAGIC), (168, 212, 40, (196, 242, 86))]:
        draw_disc(d, vx, vy, r, col, ink_w=5)
        draw_disc(d, vx, vy, r * 0.4, OAK_WARM, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=5207, grain=3.8)


def paint_bare_hollowed_stump_basin() -> Image.Image:
    w, h = 240, 240
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    d.polygon(poly_pts(cx, cy, 206, 198, 12, 0.2), fill=(*BARK_LIVING, 255), outline=INK, width=8)
    d.ellipse([cx - 156, cy - 150, cx + 156, cy + 150], fill=(*PINE_WARM, 255), outline=INK, width=6)
    d.ellipse([cx - 108, cy - 104, cx + 108, cy + 104], fill=(116, 86, 56, 255), outline=INK, width=5)
    for i in range(6):
        a = (i / 6) * math.tau + 0.4
        mx, my = cx + math.cos(a) * 168, cy + math.sin(a) * 162
        d.ellipse([mx - 36, my - 26, mx + 36, my + 26], fill=(*MOSS, 255), outline=INK, width=4)
    return apply_painterly_finish(im, w, h, seed=5208, grain=5.0)


def paint_bare_herb_drying_frame() -> Image.Image:
    w, h = 260, 240
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    # Open lattice twig frame with transparent negative space
    for y in (72, 190, 310, 412):
        draw_beveled_rect(d, 38, y - 14, w * 2 - 38, y + 14, OAK_WARM, ink_w=5, radius=8)
    for x in (68, w * 2 - 68):
        draw_beveled_rect(d, x - 16, 36, x + 16, h * 2 - 36, BARK_LIVING, ink_w=6, radius=8)
    return apply_painterly_finish(im, w, h, seed=5209, grain=4.8)


def paint_glowing_fey_herb_bundle() -> Image.Image:
    w, h = 155, 200
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy + 30, 100, 120, CYAN_MAGIC, alpha=90, blur=18)
    for ang, col in [(-0.35, MOSS), (-0.15, TURQ_HI), (0.0, CYAN_MAGIC), (0.18, EMERALD), (0.36, (154, 114, 214))]:
        tx, ty = cx + math.sin(ang) * 110, cy + 120
        d.line([(cx, cy - 115), (tx, ty)], fill=INK, width=22)
        d.line([(cx, cy - 115), (tx, ty)], fill=(*col, 255), width=12)
        d.ellipse([tx - 26, ty - 34, tx + 26, ty + 24], fill=(*col, 255), outline=INK, width=4)
    draw_beveled_rect(d, cx - 34, cy - 52, cx + 34, cy - 22, SAND_DK, ink_w=5, radius=6)
    return apply_painterly_finish(im, w, h, seed=5210, grain=4.2)


def paint_birch_bark_scrolls() -> Image.Image:
    w, h = 175, 175
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    for y0, col in [(62, (206, 214, 176)), (142, (226, 232, 198)), (222, (194, 206, 164))]:
        draw_beveled_rect(d, 56, y0, w * 2 - 56, y0 + 62, col, ink_w=6, radius=24)
        # Birch bark horizontal flecks & spiral rolled end caps
        for fx in (112, 168, 224):
            d.line([(fx, y0 + 22), (fx + 22, y0 + 22)], fill=(124, 114, 92, 220), width=4)
        d.ellipse([w * 2 - 74, y0 + 6, w * 2 - 44, y0 + 56], fill=(*IVORY, 255), outline=INK, width=4)
        d.ellipse([w * 2 - 66, y0 + 16, w * 2 - 52, y0 + 46], outline=INK_WARM, width=3)
    # Green vine twine binding the 3 rolled scrolls cleanly across center
    for tx in (128, 218):
        d.line([(tx, 54), (tx, 292)], fill=INK, width=14)
        d.line([(tx, 54), (tx, 292)], fill=(*MOSS, 255), width=7)
    return apply_painterly_finish(im, w, h, seed=5211, grain=4.4)


def paint_acorn_seed_pods() -> Image.Image:
    w, h = 165, 165
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    for ax, ay, col in [(112, 118, OAK_WARM), (218, 126, (214, 168, 62)), (164, 224, (132, 186, 72))]:
        draw_disc(d, ax, ay + 14, 42, col, ink_w=5)
        d.pieslice([ax - 48, ay - 40, ax + 48, ay + 40], 180, 360, fill=(*WALNUT, 255), outline=INK, width=5)
    return apply_painterly_finish(im, w, h, seed=5212, grain=4.2)


# -----------------------------------------------------------------------------
# SUNSPIRE OASIS 18 MODULAR SPLITS (2x-supersampled native Studio Harmony)
# -----------------------------------------------------------------------------
def paint_so_bare_cedar_table() -> Image.Image:
    w, h = 330, 205
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(5301)
    draw_wood_planks_box(d, 38, 40, w * 2 - 38, h * 2 - 40, CEDAR, rng, horizontal=True, n_planks=4, ink_w=6)
    d.rectangle([58, 58, w * 2 - 58, h * 2 - 58], outline=(*GOLD, 255), width=4)
    return apply_painterly_finish(im, w, h, seed=5301, grain=4.8)


def paint_so_genie_oil_lamp() -> Image.Image:
    w, h = 165, 130
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 100, 76, GOLD_HI, alpha=85, blur=16)
    d.ellipse([cx - 102, cy - 34, cx - 54, cy + 34], outline=INK, width=16)
    d.ellipse([cx - 102, cy - 34, cx - 54, cy + 34], outline=(*GOLD, 255), width=8)
    d.ellipse([cx - 66, cy - 52, cx + 52, cy + 52], fill=(*GOLD, 255), outline=INK, width=6)
    d.polygon([(cx + 40, cy - 24), (cx + 128, cy - 4), (cx + 40, cy + 24)], fill=(*GOLD_HI, 255), outline=INK, width=5)
    draw_disc(d, cx - 8, cy, 24, GOLD_HI, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=5302, grain=3.8)


def paint_so_brass_platter() -> Image.Image:
    w, h = 180, 180
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_disc(d, cx, cy, 146, BRASS, ink_w=6)
    draw_disc(d, cx, cy, 118, GOLD, ink_w=4)
    d.polygon(star_pts(cx, cy, 94, 48, 8), outline=INK_WARM, width=3)
    return apply_painterly_finish(im, w, h, seed=5303, grain=4.2)


def paint_so_bare_walnut_counter() -> Image.Image:
    w, h = 300, 190
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(5304)
    draw_wood_planks_box(d, 36, 36, w * 2 - 36, h * 2 - 36, WALNUT, rng, horizontal=True, n_planks=3, ink_w=6)
    d.rectangle([56, 56, w * 2 - 56, h * 2 - 56], fill=(*SANDSTONE, 255), outline=(*GOLD, 255), width=4)
    return apply_painterly_finish(im, w, h, seed=5304, grain=4.6)


def paint_so_jewel_perfume_vials() -> Image.Image:
    w, h = 175, 165
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    for vx, vy, r, col in [(106, 112, 40, TURQ_HI), (218, 108, 38, (238, 92, 146)), (164, 212, 42, (168, 98, 242)), (258, 206, 36, SAFFRON)]:
        draw_disc(d, vx, vy, r, col, ink_w=5)
        draw_disc(d, vx, vy, r * 0.42, GOLD, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=5305, grain=3.8)


def paint_so_bare_octagonal_tea_table() -> Image.Image:
    w, h = 270, 270
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    d.polygon(poly_pts(cx, cy, 224, 224, 8, math.pi / 8), fill=(*CEDAR, 255), outline=INK, width=7)
    d.polygon(poly_pts(cx, cy, 194, 194, 8, math.pi / 8), fill=(*BRASS, 255), outline=(*GOLD_HI, 255), width=5)
    d.polygon(star_pts(cx, cy, 160, 82, 8), fill=(*GOLD, 255), outline=INK_MID, width=3)
    return apply_painterly_finish(im, w, h, seed=5306, grain=4.6)


def paint_so_copper_teapot() -> Image.Image:
    w, h = 160, 150
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    d.line([(cx + 30, cy - 10), (cx + 108, cy - 36)], fill=INK, width=18)
    d.line([(cx + 30, cy - 10), (cx + 108, cy - 36)], fill=(*COPPER, 255), width=10)
    d.ellipse([cx - 102, cy - 28, cx - 54, cy + 28], outline=INK, width=14)
    d.ellipse([cx - 102, cy - 28, cx - 54, cy + 28], outline=(*COPPER, 255), width=7)
    draw_disc(d, cx, cy, 74, COPPER, ink_w=6)
    draw_disc(d, cx, cy, 34, GOLD_HI, ink_w=4)
    return apply_painterly_finish(im, w, h, seed=5307, grain=4.0)


def paint_so_mint_tea_glasses() -> Image.Image:
    w, h = 165, 165
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    for gx, gy in [(116, 118), (222, 128), (164, 224)]:
        draw_disc(d, gx, gy, 44, GOLD_HI, ink_w=5)
        draw_disc(d, gx, gy, 28, (176, 212, 86), ink_w=3)
    return apply_painterly_finish(im, w, h, seed=5308, grain=3.8)


def paint_so_single_spice_basket(spice: tuple[int, int, int], hi: tuple[int, int, int], seed: int) -> Image.Image:
    w, h = 165, 165
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(seed)
    cx, cy = w, h
    draw_disc(d, cx, cy, 134, SAND_DK, ink_w=6)
    d.ellipse([cx - 112, cy - 112, cx + 112, cy + 112], fill=(*spice, 255), outline=INK, width=5)
    d.ellipse([cx - 68, cy - 72, cx + 48, cy + 44], fill=(*hi, 255))
    for _ in range(42):
        a = rng.uniform(0, math.tau)
        rr = rng.uniform(0, 96)
        px, py = cx + math.cos(a) * rr, cy + math.sin(a) * rr
        d.ellipse([px - 5, py - 5, px + 5, py + 5], fill=(*vary_rgb(spice, rng, 20), 255))
    d.line([(cx + 28, cy + 16), (cx + 104, cy + 78)], fill=INK, width=16)
    d.line([(cx + 28, cy + 16), (cx + 104, cy + 78)], fill=(*CEDAR, 255), width=9)
    return apply_painterly_finish(im, w, h, seed=seed, grain=4.8)


def paint_so_bare_ledger_desk() -> Image.Image:
    w, h = 290, 185
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    rng = random.Random(5312)
    draw_wood_planks_box(d, 36, 36, w * 2 - 36, h * 2 - 36, WALNUT, rng, horizontal=True, n_planks=4, ink_w=6)
    return apply_painterly_finish(im, w, h, seed=5312, grain=4.6)


def paint_so_brass_balance_scales() -> Image.Image:
    w, h = 200, 125
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    d.line([(72, cy), (w * 2 - 72, cy)], fill=INK, width=16)
    d.line([(72, cy), (w * 2 - 72, cy)], fill=(*GOLD, 255), width=8)
    draw_disc(d, 72, cy, 52, BRASS, ink_w=5)
    draw_disc(d, w * 2 - 72, cy, 52, BRASS, ink_w=5)
    draw_disc(d, cx, cy, 24, GOLD_HI, ink_w=5)
    return apply_painterly_finish(im, w, h, seed=5313, grain=4.0)


def paint_so_open_merchant_ledger() -> Image.Image:
    w, h = 170, 195
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    draw_beveled_rect(d, 36, 36, w * 2 - 36, h * 2 - 36, WALNUT, ink_w=6, radius=8)
    draw_beveled_rect(d, 50, 50, w * 2 - 50, h * 2 - 50, IVORY, ink_w=4, radius=6)
    d.line([(w, 50), (w, h * 2 - 50)], fill=INK, width=5)
    for ly in range(82, h * 2 - 72, 26):
        d.line([(72, ly), (w - 18, ly)], fill=INK_MID, width=4)
        d.line([(w + 18, ly), (w * 2 - 72, ly)], fill=INK_MID, width=4)
    return apply_painterly_finish(im, w, h, seed=5314, grain=4.2)


def paint_so_gold_dinar_piles() -> Image.Image:
    w, h = 165, 145
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    for gx, gy, r in [(96, 114, 34), (162, 134, 38), (228, 112, 34), (130, 196, 36), (206, 198, 32)]:
        draw_disc(d, gx, gy, r, GOLD, ink_w=4)
        draw_disc(d, gx - 4, gy - 4, r * 0.52, GOLD_HI, ink_w=2)
    return apply_painterly_finish(im, w, h, seed=5315, grain=3.8)


def paint_so_bare_tandoor_oven() -> Image.Image:
    w, h = 230, 230
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    add_glow(im, cx, cy, 145, 145, AMBER_FIRE, alpha=115, blur=20)
    draw_disc(d, cx, cy, 175, (188, 102, 68), ink_w=7)
    draw_disc(d, cx, cy, 138, (206, 158, 122), ink_w=5)
    draw_disc(d, cx, cy, 94, (72, 24, 16), ink_w=5)
    d.ellipse([cx - 68, cy - 68, cx + 68, cy + 68], fill=(242, 108, 28, 255))
    d.ellipse([cx - 38, cy - 38, cx + 38, cy + 38], fill=(255, 212, 92, 255))
    return apply_painterly_finish(im, w, h, seed=5316, grain=5.0)


def paint_so_flatbread_basket() -> Image.Image:
    w, h = 165, 165
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    draw_disc(d, cx, cy, 128, SAND_DK, ink_w=6)
    for ox, oy in [(-34, -26), (32, -20), (0, 32)]:
        draw_disc(d, cx + ox, cy + oy, 54, (232, 192, 126), ink_w=4)
    return apply_painterly_finish(im, w, h, seed=5317, grain=4.6)


def paint_so_single_floor_cushion() -> Image.Image:
    w, h = 165, 155
    im = new_hi(w, h)
    d = ImageDraw.Draw(im)
    cx, cy = w, h
    rx, ry = 114, 102
    d.rounded_rectangle([cx - rx, cy - ry, cx + rx, cy + ry], radius=40, fill=(*DD_RED_BASE, 255), outline=INK, width=7)
    d.rounded_rectangle([cx - rx + 22, cy - ry + 22, cx + rx - 22, cy + ry - 22], radius=24, outline=(*GOLD, 255), width=5)
    draw_disc(d, cx, cy, 18, GOLD, ink_w=4)
    for ox, oy in [(-rx + 10, -ry + 10), (rx - 10, -ry + 10), (-rx + 10, ry - 10), (rx - 10, ry - 10)]:
        draw_disc(d, cx + ox, cy + oy, 11, GOLD_HI, ink_w=3)
    return apply_painterly_finish(im, w, h, seed=5318, grain=4.4)


def emit_qa_sheet(items: list[tuple[str, Image.Image]], out_path: Path, cols: int = 5) -> None:
    rows = math.ceil(len(items) / cols)
    cw, ch = 186, 206
    qa = Image.new("RGB", (cols * cw, rows * ch), (18, 22, 30))
    dr = ImageDraw.Draw(qa)
    for i, (label, im) in enumerate(items):
        r, c = divmod(i, cols)
        ox, oy = c * cw + 6, r * ch + 6
        chk = make_checker(174, 174)
        prev = im.copy()
        prev.thumbnail((164, 164), Image.Resampling.LANCZOS)
        chk.paste(prev, ((174 - prev.width) // 2, (174 - prev.height) // 2), prev)
        qa.paste(chk, (ox, oy))
        dr.text((ox, oy + 178), f"{i + 1}. {label[:24]}", fill=(238, 242, 248))
    qa.save(out_path)
    print(f"Saved Split QA -> {out_path} ({len(items)} splits)")


def main() -> None:
    # Step 0: Clean tiny enclosed white pockets spotted in visual QA on FD5 & DC6
    cleanup_interior_white_pockets(FARM_DIR / "bf_dairy_cheese_aging_rack.png", luma_thresh=236, sat_thresh=20)
    cleanup_interior_white_pockets(DRYAD_DIR / "df_dried_fey_herb_rack.png", luma_thresh=238, sat_thresh=18)

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict] = manifest.get("assets", [])
    by_path = {a["path"]: i for i, a in enumerate(assets)}

    def register(
        folder: Path,
        rel_dir: str,
        fname: str,
        dname: str,
        im: Image.Image,
        target_cells: float,
        casts_shadow: bool,
        draw_mode: str,
        tags: list[str],
    ) -> tuple[str, Image.Image]:
        im.save(folder / fname, optimize=True)
        w, h = im.size
        default_ppi = max(96, int(round(max(w, h) / target_cells)))
        rel_path = f"{rel_dir}/{fname}"
        full_tags = list(dict.fromkeys([*tags, "modular_split_v5", "cc0", "modular_cc0"]))
        entry = {
            "path": rel_path,
            "displayName": dname,
            "category": "object",
            "tags": full_tags,
            "drawMode": draw_mode,
            "defaultPpi": default_ppi,
            "castsShadow": casts_shadow,
            "dominantHex": compute_dominant_hex(im),
            "widthPx": w,
            "heightPx": h,
        }
        if rel_path in by_path:
            assets[by_path[rel_path]] = entry
        else:
            by_path[rel_path] = len(assets)
            assets.append(entry)
        return (dname, im)

    # =========================================================================
    # 1. MAP 1 — BRAMBLEBROOK FARMSTEAD (20 Modular Splits -> 79/100 total)
    # =========================================================================
    farm_qa: list[tuple[str, Image.Image]] = []
    ft = lambda extra: ["bramblebrook_farm", "farm", "farmstead", "homestead", *extra]

    im_apple_stool = Image.open(FARM_DIR / "bf_apple_basket_stepstool.png")
    apple_comps = connected_components(im_apple_stool)
    if len(apple_comps) >= 2:
        arr_a = np.array(im_apple_stool.convert("RGBA"))
        a1 = arr_a.copy(); a1[~apple_comps[0][1], 3] = 0
        a2 = arr_a.copy(); a2[~apple_comps[1][1], 3] = 0
        im_apple_bask = trim_and_pad(Image.fromarray(a1, "RGBA"), pad=6)
        im_step_stool = trim_and_pad(Image.fromarray(a2, "RGBA"), pad=6)
    else:
        im_apple_bask = extract_by_split_x(im_apple_stool, 0.70, "left")
        im_step_stool = extract_by_split_x(im_apple_stool, 0.70, "right")
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_apple_harvest_basket.png", "Woven Orchard Apple Harvest Basket", im_apple_bask, 0.85, True, "normal", ft(["apples", "basket", "orchard", "food", "clutter"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_orchard_stepstool.png", "Wooden Orchard Picking Step-Stool", im_step_stool, 0.72, True, "normal", ft(["stool", "wood", "orchard", "furniture"])))

    im_firewood = Image.open(FARM_DIR / "bf_firewood_sawhorse_stack.png")
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_split_firewood_pile.png", "Stacked Split Firewood Logs", extract_by_split_x(im_firewood, 0.50, "left"), 1.35, True, "normal", ft(["firewood", "logs", "wood", "yard"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_timber_sawhorse.png", "Hewn Timber Woodcutter Sawhorse", extract_by_split_x(im_firewood, 0.50, "right"), 1.35, True, "normal", ft(["sawhorse", "wood", "craft", "yard"])))

    im_spin = Image.open(FARM_DIR / "bf_spinning_wheel_wool.png")
    spin_comps = connected_components(im_spin)
    if len(spin_comps) >= 2:
        arr_s = np.array(im_spin.convert("RGBA"))
        # Largest is spinning wheel, 2nd largest is wool basket
        a1 = arr_s.copy(); a1[~spin_comps[0][1], 3] = 0
        a2 = arr_s.copy(); a2[~spin_comps[1][1], 3] = 0
        im_wheel = trim_and_pad(Image.fromarray(a1, "RGBA"), pad=6)
        im_wool = trim_and_pad(Image.fromarray(a2, "RGBA"), pad=6)
    else:
        im_wheel = extract_by_split_y(im_spin, 0.58, "top")
        im_wool = extract_by_split_y(im_spin, 0.58, "bottom")
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_wooden_spinning_wheel.png", "Oak Homestead Spinning Wheel", im_wheel, 1.3, True, "normal", ft(["spinning_wheel", "craft", "cottage", "furniture"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_raw_wool_basket.png", "Wicker Basket of Raw Fleece Wool", im_wool, 0.72, True, "normal", ft(["wool", "basket", "craft", "clutter"])))

    im_flour = Image.open(FARM_DIR / "bf_flour_chute_sacks.png")
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_wooden_flour_chute.png", "Wooden Gristmill Flour Chute", extract_by_split_y(im_flour, 0.45, "top"), 1.1, True, "normal", ft(["mill", "chute", "flour", "wood"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_open_flour_sacks.png", "Open Burlap Flour Sacks Pair", extract_by_split_y(im_flour, 0.45, "bottom"), 1.25, True, "normal", ft(["flour", "sack", "mill", "kitchen", "storage"])))

    im_butcher = Image.open(FARM_DIR / "bf_butcher_block_pie_table.png")
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_bare_butcher_block.png", "Bare Oak Butcher-Block Prep Table", paint_bare_butcher_block(), 1.8, True, "normal", ft(["table", "butcher_block", "kitchen", "bare"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_lattice_apple_pie.png", "Golden Lattice-Crust Apple Pie", extract_ellipse_subprop(im_butcher, 0.35, 0.56, 0.195, 0.24), 0.55, False, "normal", ft(["pie", "food", "bakery", "kitchen", "clutter"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_mixing_bowl.png", "Speckled Ceramic Mixing Bowl", extract_ellipse_subprop(im_butcher, 0.695, 0.325, 0.145, 0.18), 0.48, False, "normal", ft(["bowl", "kitchen", "ceramic", "clutter"])))

    im_dining = Image.open(FARM_DIR / "bf_pine_dining_feast_table.png")
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_bare_pine_dining_table.png", "Bare Pine Farmhouse Dining Table", paint_bare_pine_dining_table(), 2.4, True, "normal", ft(["table", "dining", "pine", "furniture", "bare"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_sourdough_bread_board.png", "Crusty Sourdough Boule on Board", extract_ellipse_subprop(im_dining, 0.25, 0.49, 0.105, 0.155), 0.52, False, "normal", ft(["bread", "sourdough", "food", "kitchen", "clutter"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_stew_pot_steaming.png", "Cast-Iron Farmhouse Stew Pot", extract_ellipse_subprop(im_dining, 0.515, 0.52, 0.095, 0.135), 0.55, False, "normal", ft(["pot", "stew", "food", "kitchen", "clutter"])))

    im_wash = Image.open(FARM_DIR / "bf_cottage_washstand_basin.png")
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_bare_timber_washstand.png", "Bare Pine Cottage Washstand", paint_bare_timber_washstand(), 1.35, True, "normal", ft(["washstand", "table", "bedroom", "furniture", "bare"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_ceramic_wash_basin.png", "Cream Ceramic Wash Basin", extract_ellipse_subprop(im_wash, 0.355, 0.515, 0.225, 0.305), 0.58, False, "normal", ft(["basin", "ceramic", "bedroom", "clutter"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_ceramic_water_pitcher.png", "Ceramic Washstand Water Pitcher", extract_ellipse_subprop(im_wash, 0.735, 0.315, 0.125, 0.165), 0.45, False, "normal", ft(["pitcher", "ceramic", "bedroom", "clutter"])))

    im_cheese = Image.open(FARM_DIR / "bf_dairy_cheese_aging_rack.png")
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_bare_cheese_aging_rack.png", "Bare Pine Dairy Aging Rack", paint_bare_cheese_aging_rack(), 1.55, True, "normal", ft(["rack", "shelf", "dairy", "furniture", "bare"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_waxed_cheddar_wheel.png", "Golden Farmhouse Cheddar Cheese Wheel", extract_ellipse_subprop(im_cheese, 0.31, 0.30, 0.138, 0.165), 0.48, False, "normal", ft(["cheese", "dairy", "food", "clutter"])))
    farm_qa.append(register(FARM_DIR, "props/bramblebrook_farm", "bf_split_red_wax_gouda_wheel.png", "Red-Waxed Gouda Cheese Wheel", extract_ellipse_subprop(im_cheese, 0.695, 0.295, 0.14, 0.165), 0.48, False, "normal", ft(["cheese", "dairy", "food", "clutter"])))

    emit_qa_sheet(farm_qa, SCRATCH_DIR / "splits_qa_1_farm.png", cols=5)

    # =========================================================================
    # 2. MAP 2 — HEARTWOOD DRYAD FOREST (15 Modular Splits -> 74/100 total)
    # =========================================================================
    dryad_qa: list[tuple[str, Image.Image]] = []
    dt = lambda extra: ["dryad_forest", "dryad", "fey", "forest", "sylvan", *extra]

    im_harp = Image.open(DRYAD_DIR / "df_antler_sylvan_harp_stool.png")
    harp_comps = connected_components(im_harp)
    if len(harp_comps) >= 2:
        arr_h = np.array(im_harp.convert("RGBA"))
        a1 = arr_h.copy(); a1[~harp_comps[0][1], 3] = 0
        a2 = arr_h.copy(); a2[~harp_comps[1][1], 3] = 0
        im_only_harp = trim_and_pad(Image.fromarray(a1, "RGBA"), pad=6)
        im_only_stool = trim_and_pad(Image.fromarray(a2, "RGBA"), pad=6)
    else:
        im_only_harp = extract_by_split_x(im_harp, 0.66, "left")
        im_only_stool = extract_by_split_x(im_harp, 0.66, "right")
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_silver_antler_harp.png", "Carved Silver-Antler Sylvan Harp", im_only_harp, 1.25, True, "normal", dt(["harp", "music", "instrument", "decor"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_toadstool_musician_stool.png", "Red-Cap Toadstool Musician's Stool", im_only_stool, 0.72, True, "normal", dt(["stool", "mushroom", "seating", "furniture"])))

    im_lotus = Image.open(DRYAD_DIR / "df_moonpool_silver_lotus_pads.png")
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_silver_moonpool_lotus.png", "Blooming Silver Moonpool Lotus Flower", extract_ellipse_subprop(im_lotus, 0.68, 0.37, 0.16, 0.17), 0.55, False, "normal", dt(["lotus", "flower", "water", "flora", "clutter"])))

    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_bare_elven_mossy_altar.png", "Bare Mossy Carved Elven Stone Altar", paint_bare_elven_mossy_altar(), 2.1, True, "normal", dt(["altar", "stone", "ruins", "shrine", "bare"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_silver_leaf_chalice.png", "Tarnished Silver Elven Leaf Chalice", paint_silver_leaf_chalice(), 0.48, False, "normal", dt(["chalice", "goblet", "relic", "clutter"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_aqua_quartz_cluster.png", "Glowing Aqua Fey Quartz Crystal Cluster", paint_aqua_quartz_cluster(), 0.65, False, "normal", dt(["crystal", "quartz", "magic", "glow", "clutter"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_bare_living_wood_desk.png", "Bare Curved Living-Wood Dryad Desk", paint_bare_living_wood_desk(), 1.95, True, "normal", dt(["desk", "table", "wood", "furniture", "bare"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_fey_herbal_mortar.png", "Stone Fey Herbalist Mortar & Pestle", paint_fey_herbal_mortar(), 0.48, False, "normal", dt(["mortar", "alchemy", "herbalist", "clutter"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_leaf_parchment_scroll.png", "Unrolled Sylvan Leaf-Parchment Scroll", paint_leaf_parchment_scroll(), 0.58, False, "normal", dt(["scroll", "parchment", "lore", "clutter"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_glowing_elixir_vials.png", "Glowing Emerald Fey Elixir Vials", paint_glowing_elixir_vials(), 0.52, False, "normal", dt(["potion", "vial", "elixir", "magic", "clutter"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_bare_hollowed_stump_basin.png", "Bare Hollowed Mossy Oak Stump Basin", paint_bare_hollowed_stump_basin(), 1.25, True, "normal", dt(["stump", "basin", "wood", "nature", "bare"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_bare_herb_drying_frame.png", "Bare Living-Twig Herb Drying Frame", paint_bare_herb_drying_frame(), 1.4, True, "normal", dt(["rack", "frame", "herbalist", "wood", "bare"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_glowing_fey_herb_bundle.png", "Tied Glowing Fey-Sage Herb Bundle", paint_glowing_fey_herb_bundle(), 0.58, False, "normal", dt(["herbs", "alchemy", "flora", "clutter"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_birch_bark_scrolls.png", "Tied Birch-Bark Sylvan Scrolls", paint_birch_bark_scrolls(), 0.58, False, "normal", dt(["scroll", "birch", "lore", "clutter"])))
    dryad_qa.append(register(DRYAD_DIR, "props/dryad_forest", "df_split_acorn_seed_pods.png", "Luminous Sylvan Acorn & Seed Pods", paint_acorn_seed_pods(), 0.52, False, "normal", dt(["acorn", "seeds", "flora", "clutter"])))

    emit_qa_sheet(dryad_qa, SCRATCH_DIR / "splits_qa_2_dryad.png", cols=5)

    # =========================================================================
    # 3. MAP 3 — SUNSPIRE OASIS & DJINN VAULT (18 Modular Splits -> 78/100 total)
    # =========================================================================
    oasis_qa: list[tuple[str, Image.Image]] = []
    ot = lambda extra: ["sunspire_oasis", "oasis", "desert", "bazaar", "arabian", *extra]

    oasis_specs = [
        ("so_split_bare_cedar_bazaar_table.png", "Bare Carved Cedar Bazaar Table", paint_so_bare_cedar_table, 2.15, True, "normal", ot(["table", "stall", "cedar", "furniture", "bare"])),
        ("so_split_brass_genie_oil_lamp.png", "Polished Brass Genie Oil Lamp", paint_so_genie_oil_lamp, 0.55, False, "normal", ot(["lamp", "djinn", "brass", "relic", "clutter"])),
        ("so_split_hammered_brass_platter.png", "Hammered Brass Merchant Platter", paint_so_brass_platter, 0.65, False, "normal", ot(["platter", "tray", "brass", "bare", "clutter"])),
        ("so_split_bare_walnut_counter.png", "Bare Walnut & Sandstone Display Counter", paint_so_bare_walnut_counter, 1.95, True, "normal", ot(["counter", "table", "merchant", "furniture", "bare"])),
        ("so_split_jewel_perfume_vials.png", "Assorted Jewel-Glass Perfume Vials", paint_so_jewel_perfume_vials, 0.55, False, "normal", ot(["perfume", "vials", "potion", "glass", "clutter"])),
        ("so_split_bare_octagonal_tea_table.png", "Bare Octagonal Brass-Inlaid Tea Table", paint_so_bare_octagonal_tea_table, 1.7, True, "normal", ot(["table", "tea", "brass", "furniture", "bare"])),
        ("so_split_moroccan_copper_teapot.png", "Moroccan Copper Mint-Tea Pot", paint_so_copper_teapot, 0.52, False, "normal", ot(["teapot", "tea", "copper", "clutter"])),
        ("so_split_mint_tea_glasses_set.png", "Gilded Mint-Tea Glasses Trio", paint_so_mint_tea_glasses, 0.48, False, "normal", ot(["tea", "glasses", "drink", "clutter"])),
        ("so_split_saffron_spice_basket.png", "Open Woven Saffron Spice Basket", lambda: paint_so_single_spice_basket(SAFFRON, (254, 212, 86), 5309), 0.78, True, "normal", ot(["spice", "saffron", "basket", "market", "food"])),
        ("so_split_sumac_spice_basket.png", "Open Woven Crimson Sumac Basket", lambda: paint_so_single_spice_basket(SUMAC, (218, 72, 68), 5310), 0.78, True, "normal", ot(["spice", "sumac", "basket", "market", "food"])),
        ("so_split_cardamom_spice_basket.png", "Open Woven Emerald Cardamom Basket", lambda: paint_so_single_spice_basket(EMERALD, (112, 198, 118), 5311), 0.78, True, "normal", ot(["spice", "cardamom", "basket", "market", "food"])),
        ("so_split_bare_merchant_ledger_desk.png", "Bare Walnut Merchant Ledger Desk", paint_so_bare_ledger_desk, 1.9, True, "normal", ot(["desk", "merchant", "walnut", "furniture", "bare"])),
        ("so_split_brass_balance_scales.png", "Brass Merchant Coin Balance Scales", paint_so_brass_balance_scales, 0.62, False, "normal", ot(["scales", "brass", "merchant", "clutter"])),
        ("so_split_open_merchant_ledger.png", "Open Illuminated Merchant Ledger Book", paint_so_open_merchant_ledger, 0.55, False, "normal", ot(["ledger", "book", "merchant", "clutter"])),
        ("so_split_gold_dinar_coin_piles.png", "Stacked Gold Dinar Coin Piles", paint_so_gold_dinar_piles, 0.52, False, "normal", ot(["coins", "gold", "treasure", "loot", "clutter"])),
        ("so_split_bare_clay_tandoor_oven.png", "Standalone Glowing Clay Tandoor Oven", paint_so_bare_tandoor_oven, 1.35, True, "normal", ot(["oven", "tandoor", "fire", "kitchen", "bare"])),
        ("so_split_flatbread_wicker_basket.png", "Warm Flatbread Wicker Serving Basket", paint_so_flatbread_basket, 0.68, True, "normal", ot(["bread", "flatbread", "basket", "food", "clutter"])),
        ("so_split_single_floor_cushion_col.png", "Single Embroidered Floor Cushion (Colorable)", paint_so_single_floor_cushion, 0.72, False, "dd_red", ot(["cushion", "pillow", "seating", "lounge", "colorable", "dd_red"])),
    ]
    for fname, dname, fn, tc, shadow, dm, tags in oasis_specs:
        oasis_qa.append(register(OASIS_DIR, "props/sunspire_oasis", fname, dname, fn(), tc, shadow, dm, tags))

    emit_qa_sheet(oasis_qa, SCRATCH_DIR / "splits_qa_3_oasis.png", cols=6)

    # Upsert manifest AND rebuild public/assets/DiceChaos_Modular_Suite_CC0.dcpack!
    save_manifest_and_rebuild_dcpack(manifest, assets, rebuild_zip=True)
    print(f"Post-3-Map Modular Split Audit COMPLETE:")
    print(f"  Map 1 (Bramblebrook Farm): +{len(farm_qa)} splits (59 + {len(farm_qa)} = {59 + len(farm_qa)} / 100)")
    print(f"  Map 2 (Dryad Forest):      +{len(dryad_qa)} splits (59 + {len(dryad_qa)} = {59 + len(dryad_qa)} / 100)")
    print(f"  Map 3 (Sunspire Oasis):    +{len(oasis_qa)} splits (60 + {len(oasis_qa)} = {60 + len(oasis_qa)} / 100)")
    print(f"  Total new modular_split_v5 assets: {len(farm_qa) + len(dryad_qa) + len(oasis_qa)}")


if __name__ == "__main__":
    main()
