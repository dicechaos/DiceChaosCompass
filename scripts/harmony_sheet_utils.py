"""
Shared Studio Harmony asset processing utilities for Dice Chaos Compass:
  - Crisp zero-halo transparent RGBA extraction (with optional enclosed-white cutout)
  - 100% seamless periodic-diamond terrain tile synthesis
  - Dark-checkerboard QA contact sheet & 2x2 terrain repeat QA emitters
  - Manifest upsert + DiceChaos_Modular_Suite_CC0.dcpack rebuild
"""

from __future__ import annotations

import collections
import json
import math
import pathlib
import zipfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ARTIFACTS_DIR = pathlib.Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\0480803f-3e03-4bb2-804a-59d906e78757"
)
MODULAR_DIR = pathlib.Path("public/assets/modular-suite-cc0")
MANIFEST_PATH = MODULAR_DIR / "manifest.json"
DCPACK_PATH = pathlib.Path("public/assets/DiceChaos_Modular_Suite_CC0.dcpack")
SCRATCH_DIR = ARTIFACTS_DIR / "scratch"


def find_latest_artifact(prefix: str, *, search_dir: pathlib.Path = ARTIFACTS_DIR) -> pathlib.Path:
    """Find the most recently modified jpg/png matching `<prefix>*.jpg` or `<prefix>*.png`."""
    candidates = [
        p
        for p in search_dir.iterdir()
        if p.is_file()
        and p.suffix.lower() in (".jpg", ".jpeg", ".png")
        and (p.stem == prefix or p.stem.startswith(prefix + "_"))
    ]
    if not candidates:
        raise FileNotFoundError(f"No artifact found matching prefix '{prefix}' in {search_dir}")
    candidates.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return candidates[0]


def extract_clean_transparent(
    crop: Image.Image,
    max_dim: int,
    *,
    cut_interior_white: bool = False,
    min_hole_px: int = 24,
    pad_white: bool = False,
) -> Image.Image:
    """Flood-fill exterior pure/near-white background to alpha=0 with 2-ring anti-halo feathering."""
    rgb_im = crop.convert("RGB")
    if pad_white:
        # Pad 4px pure white border so props touching one edge still allow flood-fill around the whole perimeter
        pw, ph = rgb_im.size
        padded = Image.new("RGB", (pw + 8, ph + 8), (255, 255, 255))
        padded.paste(rgb_im, (4, 4))
        rgb_im = padded
    arr = np.asarray(rgb_im, dtype=np.uint8)
    h, w, _ = arr.shape
    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = mx - mn
    lum = (r * 299 + g * 587 + b * 114) // 1000

    bg_cand = (lum >= 224) & (sat <= 24)
    visited = np.zeros((h, w), dtype=np.uint8)
    q: collections.deque[tuple[int, int]] = collections.deque()

    for x in range(w):
        if bg_cand[0, x] and not visited[0, x]:
            visited[0, x] = 1
            q.append((0, x))
        if bg_cand[h - 1, x] and not visited[h - 1, x]:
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
        pure_white_hole = (lum >= 240) & (sat <= 14) & (visited == 0)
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


def make_seamless_tile(src_path: pathlib.Path, size: int = 512) -> Image.Image:
    """Convert a top-down texture into a 100% seamlessly tileable, evenly lit 512x512 RGBA PNG."""
    im = Image.open(src_path).convert("RGB")
    w, h = im.size
    side = int(min(w, h) * 0.96)
    x0 = (w - side) // 2
    y0 = (h - side) // 2
    im = im.crop((x0, y0, x0 + side, y0 + side)).resize((size, size), Image.Resampling.LANCZOS)

    arr = np.asarray(im, dtype=np.float32)
    blur_im = im.filter(ImageFilter.GaussianBlur(radius=size // 6))
    blur_arr = np.asarray(blur_im, dtype=np.float32)
    mean_rgb = arr.mean(axis=(0, 1), keepdims=True)
    leveled = np.clip(arr - (blur_arr - mean_rgb) * 0.65, 0, 255)

    shifted = np.roll(np.roll(leveled, size // 2, axis=0), size // 2, axis=1)
    y_idx = np.linspace(0.0, 1.0, size, endpoint=False)[:, None]
    x_idx = np.linspace(0.0, 1.0, size, endpoint=False)[None, :]

    wx = np.sin(math.pi * x_idx) ** 2
    wy = np.sin(math.pi * y_idx) ** 2
    raw_w = wx * wy
    ripple = (
        0.04 * np.sin(2 * math.pi * (x_idx * 3.0 + y_idx * 2.0))
        + 0.03 * np.cos(2 * math.pi * (x_idx * 2.0 - y_idx * 4.0))
    )
    mask = np.clip((raw_w - 0.12 + ripple * (4 * raw_w * (1 - raw_w))) / 0.56, 0.0, 1.0)
    mask = mask * mask * (3.0 - 2.0 * mask)
    mask3 = mask[:, :, None]

    blended = leveled * mask3 + shifted * (1.0 - mask3)
    overlap = 4.0 * mask * (1.0 - mask)
    local_mean = np.asarray(
        Image.fromarray(np.clip(blended, 0, 255).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(radius=6)
        ),
        dtype=np.float32,
    )
    sharpened = np.clip(blended + (blended - local_mean) * (0.28 * overlap[:, :, None]), 0, 255)
    out_rgba = np.dstack([sharpened.astype(np.uint8), np.full((size, size), 255, dtype=np.uint8)])
    return Image.fromarray(out_rgba, "RGBA")


def make_checker(w: int, h: int, sq: int = 16) -> Image.Image:
    y, x = np.indices((h, w))
    c = ((x // sq) + (y // sq)) % 2
    img = np.where(c[:, :, None] == 0, np.array([28, 32, 44], np.uint8), np.array([44, 50, 66], np.uint8))
    return Image.fromarray(img, "RGB")


def compute_dominant_hex(im: Image.Image, fallback: str = "#8b5a2b") -> str:
    arr = np.asarray(im.convert("RGBA"))
    opaque = arr[arr[:, :, 3] > 120][:, :3]
    if len(opaque) == 0:
        return fallback
    mr, mg, mb = opaque.mean(axis=0).astype(int)
    return f"#{mr:02x}{mg:02x}{mb:02x}"


def process_prop_batches(
    prop_subdir: str,
    batches: list[tuple[str, list[dict], pathlib.Path]],
    manifest_assets: list[dict],
    by_path: dict[str, int],
    *,
    search_dir: pathlib.Path = ARTIFACTS_DIR,
) -> int:
    """Extract 2x2 prop sheets into transparent RGBA PNGs, emit QA contact sheets, and upsert manifest entries."""
    sheet_cache: dict[str, Image.Image] = {}
    out_dir = MODULAR_DIR / "props" / prop_subdir
    out_dir.mkdir(parents=True, exist_ok=True)
    count = 0

    for label, specs, qa_path in batches:
        cols = 4
        rows = max(1, math.ceil(len(specs) / cols))
        cell_w, cell_h = 260, 290
        qa = Image.new("RGB", (cols * cell_w, rows * cell_h), (18, 22, 30))
        draw = ImageDraw.Draw(qa)

        for idx, spec in enumerate(specs):
            prefix = spec["sheet_prefix"]
            if prefix not in sheet_cache:
                src = find_latest_artifact(prefix, search_dir=search_dir)
                sheet_cache[prefix] = Image.open(src).convert("RGB")
            full = sheet_cache[prefix]
            fw, fh = full.size
            qc, qr = spec["quad"]
            hw, hh = fw // 2, fh // 2
            il, it, ir, ib = spec.get("crop_inset", (0, 0, 0, 0))
            crop = full.crop((qc * hw + il, qr * hh + it, (qc + 1) * hw - ir, (qr + 1) * hh - ib))

            im = extract_clean_transparent(
                crop,
                spec["max_dim"],
                cut_interior_white=spec.get("cut_interior_white", False),
                min_hole_px=spec.get("min_hole_px", 24),
                pad_white=spec.get("pad_white", True),
            )

            out_path = out_dir / spec["filename"]
            im.save(out_path, optimize=True)
            w, h = im.size
            default_ppi = max(96, int(round(max(w, h) / spec["target_cells_max"])))
            dom_hex = compute_dominant_hex(im)

            rel_path = f"props/{prop_subdir}/{spec['filename']}"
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
                manifest_assets[by_path[rel_path]] = entry
            else:
                by_path[rel_path] = len(manifest_assets)
                manifest_assets.append(entry)
            count += 1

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

        qa_path.parent.mkdir(parents=True, exist_ok=True)
        qa.save(qa_path)
        print(f"Saved QA sheet: {qa_path} ({len(specs)} props)")

    return count


def process_terrain_batch(
    terrain_specs: list[dict],
    qa_path: pathlib.Path,
    manifest_assets: list[dict],
    by_path: dict[str, int],
    *,
    search_dir: pathlib.Path = ARTIFACTS_DIR,
) -> int:
    """Convert raw terrain artworks into seamless 512x512 RGBA PNGs + 2x2 repeat QA sheet."""
    ter_dir = MODULAR_DIR / "terrain"
    ter_dir.mkdir(parents=True, exist_ok=True)
    cols = len(terrain_specs)
    tile_preview = 180
    cell_w = tile_preview * 2 + 12
    cell_h = tile_preview * 2 + 34
    qa = Image.new("RGB", (cols * cell_w, cell_h), (16, 20, 28))
    draw = ImageDraw.Draw(qa)

    for idx, spec in enumerate(terrain_specs):
        src = find_latest_artifact(spec["prefix"], search_dir=search_dir)
        tile = make_seamless_tile(src, 512)
        out_path = ter_dir / spec["filename"]
        tile.save(out_path, optimize=True)
        dom_hex = compute_dominant_hex(tile)
        rel_path = f"terrain/{spec['filename']}"
        entry = {
            "path": rel_path,
            "displayName": spec["displayName"],
            "category": "terrain",
            "tags": spec["tags"],
            "drawMode": "normal",
            "defaultPpi": 256,
            "castsShadow": False,
            "dominantHex": dom_hex,
            "widthPx": 512,
            "heightPx": 512,
        }
        if rel_path in by_path:
            manifest_assets[by_path[rel_path]] = entry
        else:
            by_path[rel_path] = len(manifest_assets)
            manifest_assets.append(entry)

        small = tile.convert("RGB").resize((tile_preview, tile_preview), Image.Resampling.LANCZOS)
        ox = idx * cell_w + 6
        oy = 6
        qa.paste(small, (ox, oy))
        qa.paste(small, (ox + tile_preview, oy))
        qa.paste(small, (ox, oy + tile_preview))
        qa.paste(small, (ox + tile_preview, oy + tile_preview))
        draw.text((ox, oy + tile_preview * 2 + 6), f"{spec['displayName'][:36]} ({dom_hex})", fill=(238, 242, 248))

    qa_path.parent.mkdir(parents=True, exist_ok=True)
    qa.save(qa_path)
    print(f"Saved Terrain 2x2 QA: {qa_path} ({len(terrain_specs)} terrains)")
    return len(terrain_specs)


def save_manifest_and_rebuild_dcpack(manifest: dict, assets: list[dict], *, rebuild_zip: bool = True) -> None:
    manifest["assets"] = assets
    manifest["assetCount"] = len(assets)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {MANIFEST_PATH} -> {len(assets)} total assets")
    if rebuild_zip:
        with zipfile.ZipFile(DCPACK_PATH, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
            for f in sorted(MODULAR_DIR.rglob("*")):
                if f.is_file():
                    zf.write(f, f.relative_to(MODULAR_DIR).as_posix())
        print(f"Rebuilt {DCPACK_PATH} ({DCPACK_PATH.stat().st_size / (1024 * 1024):.2f} MB)")
