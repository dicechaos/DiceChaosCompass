"""
Process all 36 Coralbreak Atoll — Smuggler's Cove & Sunlit Beach Studio Harmony assets:
  - 4 AI-illustrated seamless 512x512 tropical beach/tidal/jungle/basalt terrains
  - 32 AI-illustrated top-down props extracted from 2x2 sheets C1–C8
Saves crisp zero-halo transparent RGBA PNGs under:
  public/assets/modular-suite-cc0/props/coralbreak_island/
  public/assets/modular-suite-cc0/terrain/
Upserts public/assets/modular-suite-cc0/manifest.json, rebuilds DiceChaos_Modular_Suite_CC0.dcpack,
and emits dark-checkerboard + 2x2 terrain repeat QA contact sheets for Art Director visual review.
"""

from __future__ import annotations

import json
import pathlib
import numpy as np
from PIL import Image
from harmony_sheet_utils import (
    MANIFEST_PATH,
    MODULAR_DIR,
    compute_dominant_hex,
    find_latest_artifact,
    process_prop_batches,
    process_terrain_batch,
    save_manifest_and_rebuild_dcpack,
)

SOURCE_DIR = pathlib.Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\a37939fb-1935-44a5-aa66-80e2dfe00004"
)
QA_DIR = SOURCE_DIR / "scratch" / "coralbreak_qa"


def cb_tags(extra: list[str], *, colorable: bool = False) -> list[str]:
    tags = list(extra)
    if colorable:
        for t in ("colorable", "dd_red"):
            if t not in tags:
                tags.append(t)
    for t in ("coralbreak_island", "island", "beach", "tropical", "coastal", "water", "cc0", "modular_cc0"):
        if t not in tags:
            tags.append(t)
    return tags


TERRAINS: list[dict] = [
    {
        "prefix": "cb_ter_coral_white_sand",
        "filename": "cb_coral_white_sand.png",
        "displayName": "Sunlit Coral Beach White-Gold Sand",
        "tags": cb_tags(["sand", "beach", "coral", "sunlit", "dune", "terrain", "wilderness"]),
    },
    {
        "prefix": "cb_ter_wet_tidal_sand",
        "filename": "cb_wet_tidal_sand.png",
        "displayName": "Glistening Wet Tidal Shoreline Sand",
        "tags": cb_tags(["sand", "wet", "shore", "tide", "beach", "terrain", "water"]),
    },
    {
        "prefix": "cb_ter_tropical_jungle_floor",
        "filename": "cb_tropical_jungle_floor.png",
        "displayName": "Lush Tropical Island Jungle Moss & Loam",
        "tags": cb_tags(["jungle", "moss", "fern", "foliage", "forest", "terrain", "wilderness"]),
    },
    {
        "prefix": "cb_ter_volcanic_cliff_basalt",
        "filename": "cb_volcanic_cliff_basalt.png",
        "displayName": "Coastal Volcanic Basalt & Reef Limestone",
        "tags": cb_tags(["basalt", "cliff", "rock", "stone", "reef", "terrain", "cave"]),
    },
]

BATCH_A: list[dict] = [
    # Sheet C1 — Palms & Coastal Flora
    {
        "sheet_prefix": "cb_sheet_c1",
        "quad": (0, 0),
        "filename": "cb_leaning_coconut_palm_a.png",
        "displayName": "Leaning Coastal Coconut Palm Tree",
        "max_dim": 440,
        "target_cells_max": 3.8,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["palm", "coconut", "tree", "canopy", "wilderness", "flora"]),
    },
    {
        "sheet_prefix": "cb_sheet_c1",
        "quad": (1, 0),
        "filename": "cb_leaning_coconut_palm_b.png",
        "displayName": "Breeze-Swept Twin-Tier Coconut Palm",
        "max_dim": 440,
        "target_cells_max": 3.9,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["palm", "coconut", "tree", "canopy", "wilderness", "flora"]),
    },
    {
        "sheet_prefix": "cb_sheet_c1",
        "quad": (0, 1),
        "filename": "cb_hibiscus_bird_of_paradise.png",
        "displayName": "Tropical Monstera & Hibiscus Bloom Clump",
        "max_dim": 290,
        "target_cells_max": 1.85,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["hibiscus", "monstera", "bush", "flower", "jungle", "wilderness", "flora"]),
    },
    {
        "sheet_prefix": "cb_sheet_c1",
        "quad": (1, 1),
        "filename": "cb_sea_grape_dune_grass.png",
        "displayName": "Coastal Sea-Oats & Sea-Grape Dune Bush",
        "max_dim": 270,
        "target_cells_max": 1.65,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["dune", "grass", "bush", "shrub", "coastal", "wilderness", "flora"]),
    },
    # Sheet C2 — Coral Reef & Marine Life
    {
        "sheet_prefix": "cb_sheet_c2",
        "quad": (0, 0),
        "filename": "cb_brain_staghorn_coral_reef.png",
        "displayName": "Vivid Brain & Staghorn Coral Reef Head",
        "max_dim": 340,
        "target_cells_max": 2.35,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["coral", "reef", "underwater", "anemone", "ocean", "water"]),
    },
    {
        "sheet_prefix": "cb_sheet_c2",
        "quad": (1, 0),
        "filename": "cb_giant_sea_turtle_swimming.png",
        "displayName": "Swimming Emerald-Shell Sea Turtle",
        "max_dim": 260,
        "target_cells_max": 1.45,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["turtle", "creature", "wildlife", "underwater", "ocean", "water"]),
    },
    {
        "sheet_prefix": "cb_sheet_c2",
        "quad": (0, 1),
        "filename": "cb_manta_ray_reef_shadow.png",
        "displayName": "Gliding Spotted Oceanic Manta Ray",
        "max_dim": 320,
        "target_cells_max": 2.25,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["manta", "ray", "creature", "wildlife", "underwater", "ocean", "water"]),
    },
    {
        "sheet_prefix": "cb_sheet_c2",
        "quad": (1, 1),
        "filename": "cb_starfish_conch_shell_scatter.png",
        "displayName": "Starfish, Queen Conch & Sand-Dollar Scatter",
        "max_dim": 250,
        "target_cells_max": 1.45,
        "casts_shadow": False,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["starfish", "shell", "conch", "decal", "shore", "beach", "water"]),
    },
    # Sheet C3 — Beach Camp & Island Leisure
    {
        "sheet_prefix": "cb_sheet_c3",
        "quad": (0, 0),
        "filename": "cb_woven_palm_hammock_col.png",
        "displayName": "Driftwood-Post Beach Hammock (Colorable)",
        "max_dim": 320,
        "target_cells_max": 2.15,
        "casts_shadow": True,
        "draw_mode": "dd_red",
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["hammock", "camp", "bed", "seating", "beach", "wilderness"], colorable=True),
    },
    {
        "sheet_prefix": "cb_sheet_c3",
        "quad": (1, 0),
        "filename": "cb_beach_bonfire_roast_pit.png",
        "displayName": "Blazing Driftwood Bonfire & Roast Fish Pit",
        "max_dim": 330,
        "target_cells_max": 2.2,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["bonfire", "campfire", "fire", "light", "camp", "beach", "wilderness"]),
    },
    {
        "sheet_prefix": "cb_sheet_c3",
        "quad": (0, 1),
        "filename": "cb_painted_outrigger_canoe.png",
        "displayName": "Painted Tropical Outrigger Canoe & Float",
        "max_dim": 420,
        "target_cells_max": 3.2,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["canoe", "outrigger", "boat", "ship", "dock", "water"]),
    },
    {
        "sheet_prefix": "cb_sheet_c3",
        "quad": (1, 1),
        "filename": "cb_palm_thatch_sun_umbrella.png",
        "displayName": "Woven Palm-Thatch Beach Sun Umbrella",
        "max_dim": 330,
        "target_cells_max": 2.35,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["umbrella", "thatch", "canopy", "shade", "roof", "beach", "tavern"]),
    },
    # Sheet C4 — Smuggler Pier Cantina
    {
        "sheet_prefix": "cb_sheet_c4",
        "quad": (0, 0),
        "filename": "cb_bamboo_tiki_bar_counter.png",
        "displayName": "Curved Bamboo Tiki Cantina Bar Counter",
        "max_dim": 400,
        "target_cells_max": 3.1,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["bar", "counter", "tiki", "bamboo", "tavern", "cantina", "dock"]),
    },
    {
        "sheet_prefix": "cb_sheet_c4",
        "quad": (1, 0),
        "filename": "cb_glass_float_lantern_arch.png",
        "displayName": "Driftwood Pier Arch w/ Glass-Float Lanterns",
        "max_dim": 380,
        "target_cells_max": 2.9,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["arch", "pier", "dock", "lantern", "light", "driftwood", "water"]),
    },
    {
        "sheet_prefix": "cb_sheet_c4",
        "quad": (0, 1),
        "filename": "cb_hanging_shipwheel_chandelier.png",
        "displayName": "Ship's-Wheel Overhead Candle Chandelier",
        "max_dim": 310,
        "target_cells_max": 1.95,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["chandelier", "ship", "wheel", "lantern", "light", "tavern"]),
    },
    {
        "sheet_prefix": "cb_sheet_c4",
        "quad": (1, 1),
        "filename": "cb_tropical_feast_table.png",
        "displayName": "Driftwood Reef-Snapper Feast Table",
        "max_dim": 340,
        "target_cells_max": 2.35,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["table", "feast", "food", "tavern", "cantina", "beach"]),
    },
]

BATCH_B: list[dict] = [
    # Sheet C5 — Shipwreck & Reef Drama
    {
        "sheet_prefix": "cb_sheet_c5",
        "quad": (0, 0),
        "filename": "cb_broken_galleon_bow_ribs.png",
        "displayName": "Shattered Beached Galleon Bow & Hull Ribs",
        "max_dim": 460,
        "target_cells_max": 4.2,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["shipwreck", "galleon", "hull", "ship", "pirate", "reef", "water"]),
    },
    {
        "sheet_prefix": "cb_sheet_c5",
        "quad": (1, 0),
        "filename": "cb_tattered_boom_sail_canopy.png",
        "displayName": "Castaway Tattered Boom-Sail Beach Shelter",
        "max_dim": 400,
        "target_cells_max": 3.3,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["sail", "canopy", "tent", "shelter", "ship", "camp", "pirate"]),
    },
    {
        "sheet_prefix": "cb_sheet_c5",
        "quad": (0, 1),
        "filename": "cb_beached_brass_cannon_sand.png",
        "displayName": "Verdigris Brass Naval Cannon & Shot Stack",
        "max_dim": 310,
        "target_cells_max": 2.0,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["cannon", "weapon", "ship", "pirate", "brass", "beach"]),
    },
    {
        "sheet_prefix": "cb_sheet_c5",
        "quad": (1, 1),
        "filename": "cb_castaway_message_bottles_crate.png",
        "displayName": "Castaway Sea-Chest, Chart & Message Bottles",
        "max_dim": 310,
        "target_cells_max": 1.95,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["chest", "bottles", "map", "chart", "pirate", "ship", "camp"]),
    },
    # Sheet C6 — Lighthouse & Cliffside Bridges
    {
        "sheet_prefix": "cb_sheet_c6",
        "quad": (0, 0),
        "filename": "cb_lighthouse_fresnel_beacon.png",
        "displayName": "Octagonal Copper Lighthouse Fresnel Beacon",
        "max_dim": 420,
        "target_cells_max": 3.4,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["lighthouse", "beacon", "lantern", "roof", "architecture", "tower", "light"]),
    },
    {
        "sheet_prefix": "cb_sheet_c6",
        "quad": (1, 0),
        "filename": "cb_stone_beacon_spiral_stair.png",
        "displayName": "Coastal Limestone Tower Spiral Staircase",
        "max_dim": 340,
        "target_cells_max": 2.35,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["stairs", "spiral", "tower", "lighthouse", "stone", "architecture"]),
    },
    {
        "sheet_prefix": "cb_sheet_c6",
        "quad": (0, 1),
        "filename": "cb_driftwood_cliff_steps.png",
        "displayName": "Notched Driftwood & Basalt Cliffside Stairs",
        "max_dim": 360,
        "target_cells_max": 2.75,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["stairs", "steps", "cliff", "driftwood", "wilderness", "architecture"]),
    },
    {
        "sheet_prefix": "cb_sheet_c6",
        "quad": (1, 1),
        "filename": "cb_bamboo_arched_footbridge.png",
        "displayName": "Arched Lashed-Bamboo Stream Footbridge",
        "max_dim": 420,
        "target_cells_max": 3.5,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["bridge", "bamboo", "footbridge", "crossing", "water", "wilderness"]),
    },
    # Sheet C7 — Ancient Sun-Tide Ruins & Waterfall
    {
        "sheet_prefix": "cb_sheet_c7",
        "quad": (0, 0),
        "filename": "cb_tidal_sun_dial_mosaic.png",
        "displayName": "Ancient Coral-Stone Tidal Sun-Dial Mosaic",
        "max_dim": 420,
        "target_cells_max": 3.4,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["mosaic", "ruin", "shrine", "compass", "temple", "stone", "decal"]),
    },
    {
        "sheet_prefix": "cb_sheet_c7",
        "quad": (1, 0),
        "filename": "cb_carved_kraken_idol_obelisk.png",
        "displayName": "Moss-Draped Rune Kraken Idol Obelisk",
        "max_dim": 310,
        "target_cells_max": 1.85,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["obelisk", "idol", "statue", "kraken", "ruin", "temple", "magic"]),
    },
    {
        "sheet_prefix": "cb_sheet_c7",
        "quad": (0, 1),
        "filename": "cb_tropical_waterfall_splash_pool.png",
        "displayName": "Frothy Turquoise Waterfall Plunge Splash",
        "max_dim": 360,
        "target_cells_max": 2.75,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 12,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["waterfall", "splash", "foam", "water", "lagoon", "decal"]),
    },
    {
        "sheet_prefix": "cb_sheet_c7",
        "quad": (1, 1),
        "filename": "cb_coastal_sea_arch_rock.png",
        "displayName": "Wave-Carved Volcanic Basalt Sea-Arch Rocks",
        "max_dim": 420,
        "target_cells_max": 3.4,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["rock", "boulder", "arch", "cliff", "basalt", "reef", "wilderness"]),
    },
    # Sheet C8 — Sea-Cave Grotto & Smuggler Vault (B1)
    {
        "sheet_prefix": "cb_sheet_c8",
        "quad": (0, 0),
        "filename": "cb_biolum_coral_crystal_cluster.png",
        "displayName": "Bioluminescent Sea-Cave Coral Crystal Cluster",
        "max_dim": 300,
        "target_cells_max": 1.85,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["crystal", "coral", "bioluminescent", "glow", "cave", "magic", "water"]),
    },
    {
        "sheet_prefix": "cb_sheet_c8",
        "quad": (1, 0),
        "filename": "cb_siren_pearl_pedestal.png",
        "displayName": "Mother-of-Pearl Giant Siren Pearl Shrine",
        "max_dim": 340,
        "target_cells_max": 2.25,
        "casts_shadow": True,
        "cut_interior_white": False,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["shrine", "altar", "pearl", "siren", "treasure", "temple", "cave"]),
    },
    {
        "sheet_prefix": "cb_sheet_c8",
        "quad": (0, 1),
        "filename": "cb_smuggler_contraband_hoard.png",
        "displayName": "Smuggler Rum, Silk & Gold Doubloon Hoard",
        "max_dim": 380,
        "target_cells_max": 2.75,
        "casts_shadow": True,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["treasure", "hoard", "gold", "crate", "barrel", "pirate", "cave"]),
    },
    {
        "sheet_prefix": "cb_sheet_c8",
        "quad": (1, 1),
        "filename": "cb_cave_tide_flood_grate.png",
        "displayName": "Barnacle-Crusted Iron Sea-Sluice Tide Grate",
        "max_dim": 320,
        "target_cells_max": 2.1,
        "casts_shadow": False,
        "cut_interior_white": True,
        "min_hole_px": 14,
        "crop_inset": (8, 8, 8, 8),
        "tags": cb_tags(["grate", "trap", "hazard", "sluice", "tide", "cave", "dungeon"]),
    },
]


def reextract_bright_foam_splash(assets: list[dict], by_path: dict[str, int]) -> None:
    """Re-extract waterfall plunge splash with bright-preserving alpha (zero dark halo specks!)."""
    src = find_latest_artifact("cb_sheet_c7", search_dir=SOURCE_DIR)
    full = Image.open(src).convert("RGB")
    fw, fh = full.size
    hw, hh = fw // 2, fh // 2
    crop = full.crop((8, hh + 8, hw - 8, fh - 8))
    arr = np.asarray(crop, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    # Distance from pure white background (255, 255, 255)
    dist = np.sqrt((255.0 - r) ** 2 + (255.0 - g) ** 2 + (255.0 - b) ** 2)
    # Soft radial vignette so outer border corners always fade smoothly to 0
    h, w = dist.shape
    yy, xx = np.mgrid[0:h, 0:w]
    rad = np.sqrt(((xx - w * 0.5) / (w * 0.47)) ** 2 + ((yy - h * 0.5) / (h * 0.47)) ** 2)
    rad_mask = np.clip(1.0 - np.clip((rad - 0.78) / 0.24, 0.0, 1.0), 0.0, 1.0)
    # Keep bright turquoise/foam pixels opaque while smoothly fading pure flat white paper to 0
    alpha = np.clip((dist - 10.0) / 48.0, 0.0, 1.0)
    # Boost inner core opacity where swirling turquoise/whitewater foam lives
    core = np.clip(1.0 - np.clip((rad - 0.45) / 0.35, 0.0, 1.0), 0.0, 1.0)
    alpha = np.clip(np.maximum(alpha, core * np.clip((dist - 4.0) / 22.0, 0.0, 0.92)), 0.0, 1.0)
    alpha = (alpha * rad_mask * 255.0).astype(np.uint8)
    # Brighten semi-transparent foam edges to pure crisp seafoam white instead of dark charcoal!
    rgb_out = arr.copy()
    semi = (alpha > 0) & (alpha < 180)
    rgb_out[semi, 0] = np.clip(rgb_out[semi, 0] * 0.5 + 120.0, 0, 255)
    rgb_out[semi, 1] = np.clip(rgb_out[semi, 1] * 0.5 + 128.0, 0, 255)
    rgb_out[semi, 2] = np.clip(rgb_out[semi, 2] * 0.5 + 128.0, 0, 255)
    im = Image.fromarray(np.dstack([rgb_out.astype(np.uint8), alpha]), "RGBA")
    bbox = im.split()[3].point(lambda a: 255 if a > 12 else 0).getbbox()
    if bbox:
        im = im.crop((max(0, bbox[0] - 4), max(0, bbox[1] - 4), min(w, bbox[2] + 4), min(h, bbox[3] + 4)))
    im.thumbnail((360, 360), Image.Resampling.LANCZOS)
    out_path = MODULAR_DIR / "props" / "coralbreak_island" / "cb_tropical_waterfall_splash_pool.png"
    im.save(out_path, optimize=True)
    rel_path = "props/coralbreak_island/cb_tropical_waterfall_splash_pool.png"
    if rel_path in by_path:
        e = assets[by_path[rel_path]]
        e["widthPx"], e["heightPx"] = im.size
        e["defaultPpi"] = max(96, int(round(max(im.size) / 2.75)))
        e["dominantHex"] = compute_dominant_hex(im, "#67e8f9")
    print(f"Re-extracted crisp foam splash: {out_path} ({im.size[0]}x{im.size[1]})")


def main() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict] = manifest["assets"]
    by_path: dict[str, int] = {a["path"]: i for i, a in enumerate(assets)}

    t_count = process_terrain_batch(
        TERRAINS,
        QA_DIR / "qa_coralbreak_terrains.png",
        assets,
        by_path,
        search_dir=SOURCE_DIR,
    )
    p_count = process_prop_batches(
        "coralbreak_island",
        [
            ("A", BATCH_A, QA_DIR / "qa_coralbreak_props_a.png"),
            ("B", BATCH_B, QA_DIR / "qa_coralbreak_props_b.png"),
        ],
        assets,
        by_path,
        search_dir=SOURCE_DIR,
    )
    reextract_bright_foam_splash(assets, by_path)
    save_manifest_and_rebuild_dcpack(manifest, assets, rebuild_zip=True)
    print(f"Done! Processed {t_count} terrains + {p_count} props = {t_count + p_count} Coralbreak Island assets.")


if __name__ == "__main__":
    main()
