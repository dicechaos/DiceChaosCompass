"""
Decompose Coralbreak Island Studio Harmony assets into 32 standalone modular props (`cb_split_*.png`):
  - Part A: 8 direct full-resolution pixel extractions from raw 1024x1024 sheets C2, C5, and C8
  - Part B: 24 AI-illustrated standalone props & bare furniture/pedestal bases from sheets CS1–CS6

Preserves 100% of the 32 original Coralbreak hero props untouched so users get both
1-click vignette composites and flexible standalone/bare modular pieces.
Upserts public/assets/modular-suite-cc0/manifest.json (3,502 -> 3,534 assets),
rebuilds public/assets/DiceChaos_Modular_Suite_CC0.dcpack, and emits 2 dark-checkerboard
QA contact sheets for visual Art Director review.
"""

from __future__ import annotations

import collections
import json
import math
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from harmony_sheet_utils import (
    MANIFEST_PATH,
    MODULAR_DIR,
    compute_dominant_hex,
    extract_clean_transparent,
    find_latest_artifact,
    make_checker,
    process_prop_batches,
    save_manifest_and_rebuild_dcpack,
)

SOURCE_DIR = pathlib.Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\a37939fb-1935-44a5-aa66-80e2dfe00004"
)
OUT_DIR = MODULAR_DIR / "props" / "coralbreak_island"
QA_DIR = SOURCE_DIR / "scratch" / "coralbreak_qa"


def cb_split_tags(extra: list[str], *, bare: bool = False) -> list[str]:
    tags = list(extra)
    if bare and "bare" not in tags:
        tags.append("bare")
    for t in (
        "coralbreak_island",
        "island",
        "beach",
        "tropical",
        "coastal",
        "water",
        "modular",
        "modular_split_v6",
        "cc0",
        "modular_cc0",
    ):
        if t not in tags:
            tags.append(t)
    return tags


def trim_and_pad(im: Image.Image, pad: int = 6) -> Image.Image:
    rgba = im.convert("RGBA")
    arr = np.asarray(rgba)
    ys, xs = np.nonzero(arr[:, :, 3] > 18)
    if len(xs) == 0:
        return rgba
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(rgba.width, int(xs.max()) + 1 + pad)
    y1 = min(rgba.height, int(ys.max()) + 1 + pad)
    return rgba.crop((x0, y0, x1, y1))


def connected_components(
    im: Image.Image, alpha_thresh: int = 28, min_px: int = 150
) -> list[tuple[int, np.ndarray, tuple[int, int, int, int]]]:
    """Return (pixel_count, bool_mask, (x0, y0, x1, y1)) sorted largest-first."""
    arr = np.asarray(im.convert("RGBA"))
    solid = arr[:, :, 3] > alpha_thresh
    h, w = solid.shape
    visited = np.zeros_like(solid, dtype=bool)
    comps: list[tuple[int, np.ndarray, tuple[int, int, int, int]]] = []
    for sy in range(h):
        for sx in range(w):
            if not solid[sy, sx] or visited[sy, sx]:
                continue
            q = collections.deque([(sy, sx)])
            visited[sy, sx] = True
            pts: list[tuple[int, int]] = []
            x0 = x1 = sx
            y0 = y1 = sy
            while q:
                cy, cx = q.popleft()
                pts.append((cy, cx))
                if cx < x0:
                    x0 = cx
                if cx > x1:
                    x1 = cx
                if cy < y0:
                    y0 = cy
                if cy > y1:
                    y1 = cy
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and solid[ny, nx] and not visited[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            if len(pts) >= min_px:
                mask = np.zeros_like(solid, dtype=bool)
                ys, xs = zip(*pts)
                mask[ys, xs] = True
                comps.append((len(pts), mask, (x0, y0, x1 + 1, y1 + 1)))
    comps.sort(key=lambda c: c[0], reverse=True)
    return comps


def isolate_mask(im: Image.Image, mask: np.ndarray, pad: int = 6) -> Image.Image:
    arr = np.asarray(im.convert("RGBA")).copy()
    arr[~mask, 3] = 0
    return trim_and_pad(Image.fromarray(arr, "RGBA"), pad=pad)


def load_raw_quad(
    sheet_prefix: str,
    quad: tuple[int, int],
    *,
    max_dim: int = 512,
    cut_interior_white: bool = False,
    min_hole_px: int = 24,
    crop_inset: tuple[int, int, int, int] = (8, 8, 8, 8),
) -> Image.Image:
    src = find_latest_artifact(sheet_prefix, search_dir=SOURCE_DIR)
    full = Image.open(src).convert("RGB")
    fw, fh = full.size
    hw, hh = fw // 2, fh // 2
    qc, qr = quad
    il, it, ir, ib = crop_inset
    crop = full.crop((qc * hw + il, qr * hh + it, (qc + 1) * hw - ir, (qr + 1) * hh - ib))
    return extract_clean_transparent(
        crop,
        max_dim=max_dim,
        cut_interior_white=cut_interior_white,
        min_hole_px=min_hole_px,
        pad_white=True,
    )


def pack_sea_glass_pebbles(
    src_im: Image.Image,
    pebble_comps: list[tuple[int, np.ndarray, tuple[int, int, int, int]]],
    *,
    pad: int = 6,
) -> Image.Image:
    """Pack detached turquoise sea-glass pebble islands into a tight natural scatter cluster."""
    pieces: list[Image.Image] = []
    for _, mask, _ in pebble_comps:
        pieces.append(isolate_mask(src_im, mask, pad=1))
    # Sort tallest first for balanced organic cluster layout (up to 3 rows)
    canvas_w, canvas_h = 164, 138
    canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    # Explicit scattered slot centers for up to 10 pebbles so none overlap
    slots = [
        (36, 36),
        (88, 30),
        (134, 42),
        (28, 84),
        (78, 74),
        (126, 90),
        (56, 114),
        (104, 112),
        (58, 56),
        (110, 60),
    ]
    for idx, piece in enumerate(pieces[: len(slots)]):
        cx, cy = slots[idx]
        px = int(round(cx - piece.width / 2))
        py = int(round(cy - piece.height / 2))
        px = max(2, min(canvas_w - piece.width - 2, px))
        py = max(2, min(canvas_h - piece.height - 2, py))
        canvas.alpha_composite(piece, (px, py))
    return trim_and_pad(canvas, pad=pad)


def register_entry(
    manifest_assets: list[dict],
    by_path: dict[str, int],
    filename: str,
    display_name: str,
    im: Image.Image,
    target_cells_max: float,
    casts_shadow: bool,
    tags: list[str],
) -> dict:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / filename
    im.save(out_path, optimize=True)
    w, h = im.size
    default_ppi = max(96, int(round(max(w, h) / target_cells_max)))
    rel_path = f"props/coralbreak_island/{filename}"
    entry = {
        "path": rel_path,
        "displayName": display_name,
        "category": "object",
        "tags": tags,
        "drawMode": "normal",
        "defaultPpi": default_ppi,
        "castsShadow": casts_shadow,
        "dominantHex": compute_dominant_hex(im),
        "widthPx": w,
        "heightPx": h,
    }
    if rel_path in by_path:
        manifest_assets[by_path[rel_path]] = entry
    else:
        by_path[rel_path] = len(manifest_assets)
        manifest_assets.append(entry)
    return entry


def emit_qa_sheet(
    items: list[tuple[str, str, Image.Image, int]], out_path: pathlib.Path, cols: int = 4
) -> None:
    rows = max(1, math.ceil(len(items) / cols))
    cell_w, cell_h = 260, 290
    qa = Image.new("RGB", (cols * cell_w, rows * cell_h), (18, 22, 30))
    draw = ImageDraw.Draw(qa)
    for idx, (label, filename, im, ppi) in enumerate(items):
        r_idx, c_idx = divmod(idx, cols)
        ox, oy = c_idx * cell_w + 10, r_idx * cell_h + 10
        chk = make_checker(240, 240)
        preview = im.copy()
        preview.thumbnail((232, 232), Image.Resampling.LANCZOS)
        px = (240 - preview.width) // 2
        py = (240 - preview.height) // 2
        chk.paste(preview, (px, py), preview)
        qa.paste(chk, (ox, oy))
        draw.text((ox, oy + 244), f"{idx + 1}. {label[:31]}", fill=(238, 242, 248))
        draw.text(
            (ox, oy + 260),
            f"{im.width}x{im.height} (ppi {ppi}) | {filename[:24]}",
            fill=(148, 163, 184),
        )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    qa.save(out_path)
    print(f"Saved Split QA -> {out_path} ({len(items)} sprites)")


# ============================================================================
# PART B — 24 AI-ILLUSTRATED STANDALONE & BARE PROPS (SHEETS CS1–CS6)
# ============================================================================
AI_SPECS: list[dict] = [
    # CS1 — Tiki Bar & Beach Feast Bare Bases + Food
    {
        "sheet_prefix": "cb_split_sheet_cs1",
        "quad": (0, 0),
        "filename": "cb_split_bare_tiki_bar_counter.png",
        "displayName": "Bare Curved Bamboo Tiki Bar Counter",
        "max_dim": 380,
        "target_cells_max": 2.85,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["bar", "counter", "bamboo", "tavern", "cantina", "furniture"], bare=True),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs1",
        "quad": (1, 0),
        "filename": "cb_split_bare_driftwood_table.png",
        "displayName": "Bare Driftwood Beach Plank Table",
        "max_dim": 320,
        "target_cells_max": 2.15,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["table", "driftwood", "dining", "tavern", "furniture"], bare=True),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs1",
        "quad": (0, 1),
        "filename": "cb_split_roasted_snapper_platter.png",
        "displayName": "Banana-Leaf Roasted Reef Snapper Platter",
        "max_dim": 210,
        "target_cells_max": 0.72,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["fish", "food", "platter", "feast", "tavern", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs1",
        "quad": (1, 1),
        "filename": "cb_split_tropical_fruit_platter.png",
        "displayName": "Tropical Papaya & Mango Fruit Platter",
        "max_dim": 210,
        "target_cells_max": 0.70,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["fruit", "food", "platter", "feast", "tavern", "clutter"]),
    },
    # CS2 — Tiki Drinks, Firepit Base & Roasted Fish
    {
        "sheet_prefix": "cb_split_sheet_cs2",
        "quad": (0, 0),
        "filename": "cb_split_coconut_pineapple_drinks.png",
        "displayName": "Fresh Pineapple & Coconut Island Drinks",
        "max_dim": 190,
        "target_cells_max": 0.56,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["drink", "coconut", "pineapple", "tavern", "cantina", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs2",
        "quad": (1, 0),
        "filename": "cb_split_spiced_rum_bottles.png",
        "displayName": "Spiced Island Rum Bottles & Lime Tray",
        "max_dim": 195,
        "target_cells_max": 0.58,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 30,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["rum", "bottle", "drink", "tavern", "cantina", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs2",
        "quad": (0, 1),
        "filename": "cb_split_bare_stone_firepit.png",
        "displayName": "Bare Unlit Coastal Stone Beach Firepit",
        "max_dim": 310,
        "target_cells_max": 2.05,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["firepit", "bonfire", "camp", "stone", "wilderness"], bare=True),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs2",
        "quad": (1, 1),
        "filename": "cb_split_skewered_reef_fish.png",
        "displayName": "Skewered Flame-Roasted Reef Snapper Pair",
        "max_dim": 195,
        "target_cells_max": 0.68,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["fish", "food", "camp", "bonfire", "clutter"]),
    },
    # CS3 — Castaway Desk Base & Nautical Clutter
    {
        "sheet_prefix": "cb_split_sheet_cs3",
        "quad": (0, 0),
        "filename": "cb_split_bare_castaway_desk.png",
        "displayName": "Bare Castaway Driftwood Plank Desk",
        "max_dim": 280,
        "target_cells_max": 1.55,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["desk", "table", "driftwood", "castaway", "furniture"], bare=True),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs3",
        "quad": (1, 0),
        "filename": "cb_split_message_bottles.png",
        "displayName": "Corked Glass Castaway Message Bottles",
        "max_dim": 180,
        "target_cells_max": 0.52,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["bottle", "glass", "letter", "castaway", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs3",
        "quad": (0, 1),
        "filename": "cb_split_brass_sextant_spyglass.png",
        "displayName": "Brass Navigator Sextant & Spyglass",
        "max_dim": 200,
        "target_cells_max": 0.60,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 24,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["sextant", "spyglass", "brass", "ship", "navigation", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs3",
        "quad": (1, 1),
        "filename": "cb_split_treasure_map_scroll.png",
        "displayName": "Weathered Island Treasure Map & Compass",
        "max_dim": 205,
        "target_cells_max": 0.62,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["map", "scroll", "compass", "treasure", "pirate", "clutter"]),
    },
    # CS4 — Smuggler Contraband Individual Pieces
    {
        "sheet_prefix": "cb_split_sheet_cs4",
        "quad": (0, 0),
        "filename": "cb_split_open_doubloon_chest.png",
        "displayName": "Open Overflowing Gold Doubloon Chest",
        "max_dim": 250,
        "target_cells_max": 1.05,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["chest", "gold", "treasure", "loot", "pirate", "smuggler"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs4",
        "quad": (1, 0),
        "filename": "cb_split_smuggler_silk_bolts.png",
        "displayName": "Rolled Crimson & Gold Smuggler Silk Bolts",
        "max_dim": 230,
        "target_cells_max": 0.92,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["silk", "cloth", "cargo", "trade", "smuggler", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs4",
        "quad": (0, 1),
        "filename": "cb_split_netted_cargo_crate.png",
        "displayName": "Rope-Netted Smuggler Cargo Crate",
        "max_dim": 235,
        "target_cells_max": 1.00,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["crate", "cargo", "net", "dock", "smuggler", "storage"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs4",
        "quad": (1, 1),
        "filename": "cb_split_spiced_rum_cask.png",
        "displayName": "Banded Island Spiced Rum Cask",
        "max_dim": 220,
        "target_cells_max": 0.88,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["barrel", "cask", "rum", "tavern", "smuggler", "storage"]),
    },
    # CS5 — Bare Siren Pedestal & Coastal Singles
    {
        "sheet_prefix": "cb_split_sheet_cs5",
        "quad": (0, 0),
        "filename": "cb_split_bare_siren_pedestal.png",
        "displayName": "Bare Empty Mother-of-Pearl Coral Pedestal",
        "max_dim": 320,
        "target_cells_max": 2.15,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["pedestal", "altar", "shrine", "shell", "cave", "stone"], bare=True),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs5",
        "quad": (1, 0),
        "filename": "cb_split_glass_fishing_floats.png",
        "displayName": "Net-Wrapped Glowing Glass Fishing Floats",
        "max_dim": 200,
        "target_cells_max": 0.68,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["lantern", "float", "glass", "dock", "pier", "light", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs5",
        "quad": (0, 1),
        "filename": "cb_split_outrigger_paddles.png",
        "displayName": "Carved Painted Outrigger Canoe Paddles",
        "max_dim": 240,
        "target_cells_max": 1.05,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["paddle", "oar", "canoe", "boat", "beach", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs5",
        "quad": (1, 1),
        "filename": "cb_split_single_biolum_crystal.png",
        "displayName": "Single Glowing Cyan Sea-Cave Crystal",
        "max_dim": 210,
        "target_cells_max": 0.72,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["crystal", "bioluminescent", "cave", "glow", "magic", "clutter"]),
    },
    # CS6 — Individual Reef Shells & Coral Heads
    {
        "sheet_prefix": "cb_split_sheet_cs6",
        "quad": (0, 0),
        "filename": "cb_split_queen_conch_shell.png",
        "displayName": "Pink Ribbed Queen Conch Shell",
        "max_dim": 190,
        "target_cells_max": 0.55,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["shell", "conch", "beach", "decal", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs6",
        "quad": (1, 0),
        "filename": "cb_split_sand_dollar.png",
        "displayName": "Sun-Bleached Coastal Sand Dollar",
        "max_dim": 180,
        "target_cells_max": 0.48,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["shell", "sand_dollar", "beach", "decal", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs6",
        "quad": (0, 1),
        "filename": "cb_split_staghorn_coral_head.png",
        "displayName": "Single Pink Staghorn Coral Branch",
        "max_dim": 220,
        "target_cells_max": 0.92,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["coral", "reef", "underwater", "flora", "clutter"]),
    },
    {
        "sheet_prefix": "cb_split_sheet_cs6",
        "quad": (1, 1),
        "filename": "cb_split_brain_coral_mound.png",
        "displayName": "Single Golden Brain Coral Mound",
        "max_dim": 220,
        "target_cells_max": 0.90,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_split_tags(["coral", "reef", "underwater", "flora", "clutter"]),
    },
]


def main() -> None:
    QA_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict] = manifest.get("assets", [])
    by_path = {a["path"]: i for i, a in enumerate(assets)}

    # ========================================================================
    # PART A: 8 DIRECT FULL-RES PIXEL EXTRACTIONS (C2, C5, C8)
    # ========================================================================
    direct_items: list[tuple[str, str, Image.Image, int]] = []

    # 1–3. C2 (1,1) Starfish, Conch & Sand-Dollar Scatter -> Orange Starfish, Crimson Starfish, Sea-Glass Pebbles
    c2_scatter = load_raw_quad("cb_sheet_c2", (1, 1), max_dim=512, cut_interior_white=False)
    c2_comps = connected_components(c2_scatter, alpha_thresh=28, min_px=150)
    if len(c2_comps) < 4:
        raise RuntimeError(f"Expected >=4 components in C2 (1,1), got {len(c2_comps)}")
    im_orange_star = isolate_mask(c2_scatter, c2_comps[1][1], pad=6)
    im_crimson_star = isolate_mask(c2_scatter, c2_comps[2][1], pad=6)
    im_sea_glass = pack_sea_glass_pebbles(c2_scatter, c2_comps[3:], pad=6)

    for fname, dname, im, tcells, shadow, tags in [
        (
            "cb_split_orange_starfish.png",
            "Orange Coastal Reef Starfish",
            im_orange_star,
            0.52,
            False,
            cb_split_tags(["starfish", "shell", "beach", "decal", "clutter"]),
        ),
        (
            "cb_split_crimson_starfish.png",
            "Crimson Tropical Sea Starfish",
            im_crimson_star,
            0.50,
            False,
            cb_split_tags(["starfish", "shell", "beach", "decal", "clutter"]),
        ),
        (
            "cb_split_sea_glass_pebbles.png",
            "Turquoise Sea-Glass Pebble Cluster",
            im_sea_glass,
            0.58,
            False,
            cb_split_tags(["seaglass", "pebbles", "shell", "beach", "decal", "clutter"]),
        ),
    ]:
        e = register_entry(assets, by_path, fname, dname, im, tcells, shadow, tags)
        direct_items.append((dname, fname, im, e["defaultPpi"]))

    # 4–5. C5 (0,1) Beached Brass Naval Cannon + Cannonballs -> Standalone Cannon & Cannonball Pyramid
    c5_cannon = load_raw_quad(
        "cb_sheet_c5", (0, 1), max_dim=512, cut_interior_white=True, min_hole_px=12
    )
    c5_cannon_comps = connected_components(c5_cannon, alpha_thresh=28, min_px=150)
    if len(c5_cannon_comps) < 2:
        raise RuntimeError(f"Expected >=2 components in C5 (0,1), got {len(c5_cannon_comps)}")
    # comps[1] is the detached cannonball pyramid; keep all other components for the cannon!
    cannon_arr = np.asarray(c5_cannon.convert("RGBA")).copy()
    cannon_arr[c5_cannon_comps[1][1], 3] = 0
    im_cannon_only = trim_and_pad(Image.fromarray(cannon_arr, "RGBA"), pad=6)
    im_cannonballs = isolate_mask(c5_cannon, c5_cannon_comps[1][1], pad=6)

    for fname, dname, im, tcells, shadow, tags in [
        (
            "cb_split_brass_naval_cannon.png",
            "Standalone Verdigris Brass Naval Cannon",
            im_cannon_only,
            1.95,
            True,
            cb_split_tags(["cannon", "weapon", "shipwreck", "pirate", "brass"]),
        ),
        (
            "cb_split_cannonball_pyramid.png",
            "Stacked Iron Naval Cannonball Pyramid",
            im_cannonballs,
            0.62,
            True,
            cb_split_tags(["cannonball", "ammo", "weapon", "shipwreck", "pirate", "clutter"]),
        ),
    ]:
        e = register_entry(assets, by_path, fname, dname, im, tcells, shadow, tags)
        direct_items.append((dname, fname, im, e["defaultPpi"]))

    # 6–7. C5 (1,1) Castaway Chart Table & Rum Keg -> Chart Desk & Sideways Rum Keg
    c5_desk = load_raw_quad("cb_sheet_c5", (1, 1), max_dim=512, cut_interior_white=False)
    c5_desk_comps = connected_components(c5_desk, alpha_thresh=28, min_px=150)
    if len(c5_desk_comps) < 2:
        raise RuntimeError(f"Expected >=2 components in C5 (1,1), got {len(c5_desk_comps)}")
    im_castaway_desk = isolate_mask(c5_desk, c5_desk_comps[0][1], pad=6)
    im_rum_keg = isolate_mask(c5_desk, c5_desk_comps[1][1], pad=6)

    for fname, dname, im, tcells, shadow, tags in [
        (
            "cb_split_castaway_chart_desk.png",
            "Castaway Chart & Message Bottle Desk",
            im_castaway_desk,
            1.55,
            True,
            cb_split_tags(["desk", "table", "castaway", "map", "bottles", "furniture"]),
        ),
        (
            "cb_split_castaway_rum_keg.png",
            "Sideways Castaway Bound Rum Keg",
            im_rum_keg,
            0.82,
            True,
            cb_split_tags(["barrel", "keg", "rum", "pirate", "storage", "clutter"]),
        ),
    ]:
        e = register_entry(assets, by_path, fname, dname, im, tcells, shadow, tags)
        direct_items.append((dname, fname, im, e["defaultPpi"]))

    # 8. C8 (1,0) Mother-of-Pearl Giant Siren Pearl Pedestal -> Centered Giant Opalescent Siren Pearl
    c8_shrine = load_raw_quad("cb_sheet_c8", (1, 0), max_dim=512, cut_interior_white=False)
    sw, sh = c8_shrine.size
    cx, cy = sw / 2.0, sh / 2.0
    r_cut = 88.0
    mask = Image.new("L", (sw, sh), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse([cx - r_cut, cy - r_cut, cx + r_cut, cy + r_cut], fill=255)
    soft_mask = mask.filter(ImageFilter.GaussianBlur(1.2))
    p_arr = np.asarray(c8_shrine.convert("RGBA")).copy()
    p_arr[:, :, 3] = np.clip(
        p_arr[:, :, 3].astype(np.float32) * (np.asarray(soft_mask, dtype=np.float32) / 255.0),
        0,
        255,
    ).astype(np.uint8)
    pearl_im = Image.fromarray(p_arr, "RGBA")
    od = ImageDraw.Draw(pearl_im)
    od.ellipse(
        [cx - r_cut + 1.0, cy - r_cut + 1.0, cx + r_cut - 1.0, cy + r_cut - 1.0],
        outline=(36, 26, 22, 235),
        width=3,
    )
    pearl_im = trim_and_pad(pearl_im, pad=6)
    e_pearl = register_entry(
        assets,
        by_path,
        "cb_split_giant_siren_pearl.png",
        "Giant Opalescent Siren Pearl Relic",
        pearl_im,
        0.72,
        True,
        cb_split_tags(["pearl", "treasure", "relic", "shrine", "cave", "glow", "clutter"]),
    )
    direct_items.append(("Giant Opalescent Siren Pearl Relic", "cb_split_giant_siren_pearl.png", pearl_im, e_pearl["defaultPpi"]))

    # ========================================================================
    # PART B: 24 AI-ILLUSTRATED PROPS FROM SHEETS CS1–CS6
    # ========================================================================
    tmp_qa_dir = QA_DIR / "_tmp_ai_splits"
    tmp_qa_dir.mkdir(parents=True, exist_ok=True)
    ai_count = process_prop_batches(
        "coralbreak_island",
        [("CS", AI_SPECS, tmp_qa_dir / "ai_all.png")],
        assets,
        by_path,
        search_dir=SOURCE_DIR,
    )

    ai_items: list[tuple[str, str, Image.Image, int]] = []
    for spec in AI_SPECS:
        rel_path = f"props/coralbreak_island/{spec['filename']}"
        entry = assets[by_path[rel_path]]
        im = Image.open(OUT_DIR / spec["filename"]).convert("RGBA")
        ai_items.append((spec["displayName"], spec["filename"], im, entry["defaultPpi"]))

    # Combined dark-checkerboard QA sheets (16 + 16 = 32 sprites!)
    emit_qa_sheet(direct_items + ai_items[:8], QA_DIR / "qa_coralbreak_splits_a.png", cols=4)
    emit_qa_sheet(ai_items[8:], QA_DIR / "qa_coralbreak_splits_b.png", cols=4)

    # Save updated manifest & rebuild DiceChaos_Modular_Suite_CC0.dcpack
    save_manifest_and_rebuild_dcpack(manifest, assets, rebuild_zip=True)
    print(
        f"Coralbreak Modular Splits COMPLETE: {len(direct_items)} direct + {ai_count} AI = {len(direct_items) + ai_count} new assets!"
    )


if __name__ == "__main__":
    main()
