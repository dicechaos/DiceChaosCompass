"""
Extract harmonized "Nightmare Before Thanksgiving" (Harvest-Hollow Manor) top-down
props from 2x2 sheets into crisp, zero-halo transparent RGBA PNGs, register them in
public/assets/modular-suite-cc0/manifest.json, rebuild DiceChaos_Modular_Suite_CC0.dcpack,
and emit a dark-checkerboard QA contact sheet for visual Art Director sign-off!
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
OUT_DIR = MODULAR_DIR / "props" / "harvest_nightmare"
MANIFEST_PATH = MODULAR_DIR / "manifest.json"
DCPACK_PATH = pathlib.Path("public/assets/DiceChaos_Modular_Suite_CC0.dcpack")
QA_SHEET = ARTIFACTS_DIR / "scratch" / "harvest_nightmare_wave1_qa.png"
QA_SHEET_W2 = ARTIFACTS_DIR / "scratch" / "harvest_nightmare_wave2_qa.png"

SHEET1 = "harvest_nightmare_sheet1_feast_1795669272568.jpg"
SHEET2 = "harvest_nightmare_sheet2_pumpkins_1795669284400.jpg"
SHEET3 = "harvest_nightmare_sheet3_nightmare_1795669378491.jpg"
SHEET4 = "harvest_nightmare_sheet4_manor_v2_1795669287519.jpg"
SHEET5 = "harvest_nightmare_sheet5_courtyard_v3_1795670375066.jpg"
SHEET6 = "harvest_nightmare_sheet6_feast_chaos_1795670368697.jpg"
SHEET7 = "harvest_nightmare_sheet7_gothic_1795670384768.jpg"

# quad = (col, row) in 2x2 grid: (0,0)=TL, (1,0)=TR, (0,1)=BL, (1,1)=BR
WAVE1_PROPS: list[dict] = [
    # --- Sheet 1: Grand Cursed Feast Centerpieces ---
    {
        "sheet": SHEET1,
        "quad": (0, 0),
        "filename": "hn_cursed_roast_turkey_centerpiece.png",
        "displayName": "Cursed Roast Turkey Centerpiece",
        "max_dim": 440,
        "target_cells_max": 2.2,
        "cut_interior_white": False,
        "keep_smoke": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "turkey", "feast", "banquet", "roast", "cursed", "nightmare", "food", "hero", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET1,
        "quad": (1, 0),
        "filename": "hn_pumpkin_pie_feast_platter.png",
        "displayName": "Spiced Pumpkin Pie Feast Platter",
        "max_dim": 300,
        "target_cells_max": 1.15,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "pie", "pumpkin", "feast", "bakery", "food", "dessert", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET1,
        "quad": (0, 1),
        "filename": "hn_mashed_potato_gravy_volcano.png",
        "displayName": "Mashed Potato Gravy Volcano Tureen",
        "max_dim": 300,
        "target_cells_max": 1.15,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "gravy", "potato", "feast", "banquet", "food", "tureen", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET1,
        "quad": (1, 1),
        "filename": "hn_stuffing_casserole_dish.png",
        "displayName": "Herb Stuffing & Glazed Yams Roasting Pan",
        "max_dim": 320,
        "target_cells_max": 1.25,
        "cut_interior_white": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "stuffing", "yams", "feast", "banquet", "kitchen", "food", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    # --- Sheet 2: Burtonesque Pumpkins & Harvest Decor ---
    {
        "sheet": SHEET2,
        "quad": (0, 0),
        "filename": "hn_jackolantern_cluster_lit.png",
        "displayName": "Glowing Jack-o'-Lantern Pumpkin Cluster",
        "max_dim": 380,
        "target_cells_max": 1.65,
        "cut_interior_white": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "halloween", "pumpkin", "jackolantern", "nightmare", "autumn", "light", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET2,
        "quad": (1, 0),
        "filename": "hn_jackolantern_single_grim.png",
        "displayName": "Crooked Carved Jack-o'-Lantern",
        "max_dim": 280,
        "target_cells_max": 0.95,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "halloween", "pumpkin", "jackolantern", "nightmare", "autumn", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET2,
        "quad": (0, 1),
        "filename": "hn_twisted_cornucopia_spill.png",
        "displayName": "Twisted Harvest Cornucopia Spill",
        "max_dim": 380,
        "target_cells_max": 1.85,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "cornucopia", "harvest", "autumn", "feast", "gourd", "nightmare", "hero", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET2,
        "quad": (1, 1),
        "filename": "hn_gourd_squash_basket.png",
        "displayName": "Heirloom Gourd & Squash Wicker Basket",
        "max_dim": 320,
        "target_cells_max": 1.35,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "gourd", "squash", "pumpkin", "basket", "harvest", "autumn", "kitchen", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    # --- Sheet 3: Nightmare Crypt & Ritual Showstoppers ---
    {
        "sheet": SHEET3,
        "quad": (0, 0),
        "filename": "hn_bubbling_gravy_cauldron.png",
        "displayName": "Bubbling Emerald Gravy Cauldron",
        "max_dim": 440,
        "target_cells_max": 2.4,
        "cut_interior_white": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "cauldron", "gravy", "nightmare", "ritual", "crypt", "kitchen", "emerald", "hero", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET3,
        "quad": (1, 0),
        "filename": "hn_cranberry_ritual_fountain.png",
        "displayName": "Cranberry Ritual Stone Fountain",
        "max_dim": 460,
        "target_cells_max": 2.8,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "fountain", "cranberry", "ritual", "garden", "courtyard", "nightmare", "hero", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET3,
        "quad": (0, 1),
        "filename": "hn_holiday_tree_portal_door.png",
        "displayName": "Carved Holiday-Tree Portal Threshold",
        "max_dim": 500,
        "target_cells_max": 3.4,
        "cut_interior_white": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "halloween", "portal", "holiday", "tree", "turkey", "pumpkin", "crypt", "ritual", "nightmare", "hero", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET3,
        "quad": (1, 1),
        "filename": "hn_crooked_scarecrow_post.png",
        "displayName": "Crooked Pumpkin-Headed Scarecrow",
        "max_dim": 380,
        "target_cells_max": 1.9,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "halloween", "scarecrow", "pumpkin", "crow", "autumn", "courtyard", "nightmare", "hero", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    # --- Sheet 4: Manor Thresholds, Sheaves & Storytelling Props ---
    {
        "sheet": SHEET4,
        "quad": (0, 0),
        "filename": "hn_autumn_wreath_arch.png",
        "displayName": "Twisted Autumn Harvest Archway Garland",
        "max_dim": 400,
        "target_cells_max": 2.4,
        "cut_interior_white": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "autumn", "wreath", "garland", "arch", "leaves", "manor", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET4,
        "quad": (1, 0),
        "filename": "hn_harvest_sheaf_cornstalks.png",
        "displayName": "Bound Harvest Cornstalk & Wheat Sheaf",
        "max_dim": 340,
        "target_cells_max": 1.45,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "harvest", "cornstalk", "wheat", "sheaf", "autumn", "farm", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET4,
        "quad": (0, 1),
        "filename": "hn_burnt_feather_scatter.png",
        "displayName": "Scattered Iridescent Turkey Feathers",
        "max_dim": 320,
        "target_cells_max": 1.5,
        "cut_interior_white": False,
        "casts_shadow": False,
        "tags": ["thanksgiving", "turkey", "feathers", "scatter", "clue", "trail", "nightmare", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET4,
        "quad": (1, 1),
        "filename": "hn_spiral_nightmare_rug.png",
        "displayName": "Burtonesque Spiral Nightmare Parlor Rug",
        "max_dim": 440,
        "target_cells_max": 3.4,
        "cut_interior_white": False,
        "casts_shadow": False,
        "tags": ["thanksgiving", "nightmare", "rug", "carpet", "spiral", "gothic", "manor", "parlor", "harvest_nightmare", "cc0", "modular_cc0"],
    },
]

WAVE2_PROPS: list[dict] = [
    # --- Sheet 5: Burtonesque Autumn Courtyard & Pumpkin Patch (explicit gutter boxes so TL vines never bleed!) ---
    {
        "sheet": SHEET5,
        "quad": (0, 0),
        "crop_box": (0.0, 0.0, 0.528, 0.548),
        "filename": "hn_lush_pumpkin_patch_bed.png",
        "displayName": "Lush Heirloom Pumpkin Patch Vine Bed",
        "max_dim": 440,
        "target_cells_max": 2.6,
        "cut_interior_white": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "pumpkin", "patch", "vine", "gourd", "autumn", "garden", "courtyard", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET5,
        "quad": (1, 0),
        "crop_box": (0.545, 0.0, 1.0, 0.50),
        "filename": "hn_crooked_iron_lantern_post.png",
        "displayName": "Crooked Iron Pumpkin Lantern Post",
        "max_dim": 340,
        "target_cells_max": 1.4,
        "cut_interior_white": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "halloween", "lantern", "lamp", "pumpkin", "iron", "nightmare", "light", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET5,
        "quad": (0, 1),
        "crop_box": (0.0, 0.555, 0.50, 1.0),
        "filename": "hn_harvest_cider_cart.png",
        "displayName": "Overflowing Harvest Cider & Pumpkin Cart",
        "max_dim": 420,
        "target_cells_max": 2.4,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "cart", "wagon", "pumpkin", "cider", "apples", "harvest", "courtyard", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET5,
        "quad": (1, 1),
        "crop_box": (0.525, 0.515, 1.0, 1.0),
        "filename": "hn_autumn_leaf_whirl_decal.png",
        "displayName": "Swirling Autumn Maple Leaf Drift",
        "max_dim": 380,
        "target_cells_max": 2.4,
        "cut_interior_white": True,
        "casts_shadow": False,
        "tags": ["thanksgiving", "autumn", "leaves", "maple", "drift", "decal", "weathering", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    # --- Sheet 6: Cursed Feast, Bakehouse & Manor Storytelling (trim bottom printed caption strip cleanly!) ---
    {
        "sheet": SHEET6,
        "quad": (0, 0),
        "bottom_trim_frac": 0.145,
        "filename": "hn_spilled_banquet_chaos.png",
        "displayName": "Spilled Banquet Plate & Cranberry Chaos",
        "max_dim": 340,
        "target_cells_max": 1.45,
        "cut_interior_white": False,
        "casts_shadow": False,
        "tags": ["thanksgiving", "banquet", "spilled", "cranberry", "plate", "chaos", "clutter", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET6,
        "quad": (1, 0),
        "bottom_trim_frac": 0.145,
        "filename": "hn_pie_cooling_rack_loaded.png",
        "displayName": "Loaded Baker's Autumn Pie Cooling Rack",
        "max_dim": 380,
        "target_cells_max": 1.9,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "pie", "bakery", "rack", "dessert", "pumpkin", "kitchen", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET6,
        "quad": (0, 1),
        "bottom_trim_frac": 0.145,
        "filename": "hn_carving_station_cart.png",
        "displayName": "Victorian Brass Carving & Gravy Trolley",
        "max_dim": 380,
        "target_cells_max": 1.95,
        "cut_interior_white": True,
        "casts_shadow": True,
        "tags": ["thanksgiving", "banquet", "trolley", "cart", "carving", "gravy", "cranberry", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET6,
        "quad": (1, 1),
        "bottom_trim_frac": 0.145,
        "filename": "hn_gourdlord_wax_invitations.png",
        "displayName": "Gourdlord Wax-Sealed Feast Invitations",
        "max_dim": 300,
        "target_cells_max": 1.05,
        "cut_interior_white": False,
        "casts_shadow": False,
        "tags": ["thanksgiving", "invitation", "letter", "clue", "quill", "wax", "nightmare", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    # --- Sheet 7: Burtonesque Gothic Manor, Crypt & Rooftop ---
    {
        "sheet": SHEET7,
        "quad": (0, 0),
        "filename": "hn_gothic_skull_candelabra_table.png",
        "displayName": "Gothic Skull & Pumpkin Console Table",
        "max_dim": 380,
        "target_cells_max": 1.85,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "halloween", "console", "table", "skull", "candelabra", "pumpkin", "gothic", "manor", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET7,
        "quad": (1, 0),
        "filename": "hn_pilgrim_hat_coat_rack.png",
        "displayName": "Pilgrim Cloak & Hat Entryway Coat Stand",
        "max_dim": 340,
        "target_cells_max": 1.45,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "pilgrim", "coat", "hat", "foyer", "manor", "furniture", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET7,
        "quad": (0, 1),
        "filename": "hn_gravy_slime_puddle_glow.png",
        "displayName": "Luminous Enchanted Emerald Gravy Puddle",
        "max_dim": 400,
        "target_cells_max": 2.3,
        "cut_interior_white": False,
        "casts_shadow": False,
        "tags": ["thanksgiving", "gravy", "slime", "puddle", "emerald", "nightmare", "crypt", "hazard", "decal", "harvest_nightmare", "cc0", "modular_cc0"],
    },
    {
        "sheet": SHEET7,
        "quad": (1, 1),
        "filename": "hn_rooftop_gargoyle_crow_perch.png",
        "displayName": "Gothic Gargoyle & Crows Lantern Perch",
        "max_dim": 360,
        "target_cells_max": 1.5,
        "cut_interior_white": False,
        "casts_shadow": True,
        "tags": ["thanksgiving", "halloween", "gargoyle", "crow", "roof", "statue", "pumpkin", "gothic", "harvest_nightmare", "cc0", "modular_cc0"],
    },
]


def extract_clean_transparent(
    crop_im: Image.Image,
    max_dim: int,
    cut_interior_white: bool = False,
    keep_smoke: bool = False,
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

    # Background candidate: bright & near-neutral white
    bg_cand = (lum >= 234) & (sat <= 18) if not keep_smoke else (lum >= 244) & (sat <= 10)

    # Flood-fill strictly from outer border pixels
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
        pure_white_hole = (lum >= 244) & (sat <= 10) & (visited == 0)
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
            if len(comp) >= 24:
                for cy, cx in comp:
                    visited[cy, cx] = 1

    # Soft anti-aliased fringe cleanup: 2px ring adjacent to background gets smooth alpha & white-defringe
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

    # Darken pale neutral rim pixels on ring1 so zero bright white halo shows on dark stone/wood floors
    halo = ring1 & (alpha > 0) & (lum >= 155) & (sat <= 35)
    rgb_out[halo] = np.clip(rgb_out[halo] * 0.68, 0, 255)

    # For keep_smoke (soft emerald/violet mist wisps), convert near-white mist matte cleanly to true translucent alpha!
    if keep_smoke:
        # Anything outside the solid inked core (high luminance, pale/pastel wisp) gets alpha proportional to its chroma/darkness
        dist_from_white = np.maximum(255.0 - np.minimum(np.minimum(r, g), b), sat.astype(np.float32))
        pastel_wisp = (visited == 0) & (lum >= 205) & (dist_from_white < 95.0)
        # Un-premultiply color slightly away from white so emerald/violet mist stays rich on dark floors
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

    # Tight-crop to non-transparent bounding box with 6px clean margin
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
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    QA_SHEET.parent.mkdir(parents=True, exist_ok=True)

    sheet_cache: dict[str, Image.Image] = {}
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict] = manifest.get("assets", [])
    by_path = {a["path"]: i for i, a in enumerate(assets)}

    def run_wave(specs: list[dict], qa_path: pathlib.Path, cols: int, rows: int) -> None:
        cell_w, cell_h = 260, 286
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
            if "crop_box" in spec:
                fx0, fy0, fx1, fy1 = spec["crop_box"]
                crop = full.crop((int(round(fx0 * fw)), int(round(fy0 * fh)), int(round(fx1 * fw)), int(round(fy1 * fh))))
            else:
                qc, qr = spec["quad"]
                hw, hh = fw // 2, fh // 2
                y1_trim = int(round(hh * (1.0 - spec.get("bottom_trim_frac", 0.0))))
                crop = full.crop((qc * hw, qr * hh, (qc + 1) * hw, qr * hh + y1_trim))

            im = extract_clean_transparent(
                crop,
                spec["max_dim"],
                cut_interior_white=spec.get("cut_interior_white", False),
                keep_smoke=spec.get("keep_smoke", False),
            )
            out_path = OUT_DIR / spec["filename"]
            im.save(out_path, optimize=True)
            w, h = im.size
            default_ppi = max(96, int(round(max(w, h) / spec["target_cells_max"])))

            arr = np.asarray(im)
            opaque = arr[arr[:, :, 3] > 180][:, :3]
            if len(opaque) > 0:
                mr, mg, mb = opaque.mean(axis=0).astype(int)
                dom_hex = f"#{mr:02x}{mg:02x}{mb:02x}"
            else:
                dom_hex = "#8b5a2b"

            rel_path = f"props/harvest_nightmare/{spec['filename']}"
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
            draw.text((ox, oy + 244), f"{idx + 1}. {spec['displayName'][:32]}", fill=(238, 242, 248))
            draw.text((ox, oy + 258), f"{w}x{h} (ppi {default_ppi})", fill=(148, 163, 184))
            print(f"Extracted {rel_path} ({w}x{h}, ppi={default_ppi}, hex={dom_hex})")

        qa.save(qa_path)
        print(f"Saved QA sheet: {qa_path}")

    run_wave(WAVE1_PROPS, QA_SHEET, 4, 4)
    run_wave(WAVE2_PROPS, QA_SHEET_W2, 4, 3)

    manifest["assets"] = assets
    manifest["assetCount"] = len(assets)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {MANIFEST_PATH} -> {len(assets)} total assets")

    # Rebuild modular dcpack
    with zipfile.ZipFile(DCPACK_PATH, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for f in sorted(MODULAR_DIR.rglob("*")):
            if f.is_file():
                zf.write(f, f.relative_to(MODULAR_DIR).as_posix())
    print(f"Rebuilt {DCPACK_PATH} ({DCPACK_PATH.stat().st_size / (1024 * 1024):.2f} MB)")


if __name__ == "__main__":
    main()
