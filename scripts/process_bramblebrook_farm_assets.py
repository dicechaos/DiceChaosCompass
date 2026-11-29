"""
Process all 59 Bramblebrook Mill & Homestead Studio Harmony assets (56 props from F1-F14
+ 3 seamless farm terrains) into crisp zero-halo transparent RGBA PNGs under
public/assets/modular-suite-cc0/props/bramblebrook_farm/ & terrain/, upsert manifest.json,
and emit dark-checkerboard QA contact sheets for visual inspection.
"""

from __future__ import annotations

import json
from harmony_sheet_utils import (
    MANIFEST_PATH,
    SCRATCH_DIR,
    process_prop_batches,
    process_terrain_batch,
    save_manifest_and_rebuild_dcpack,
)


def farm_tags(extra: list[str], *, bare: bool = False, colorable: bool = False) -> list[str]:
    tags = list(extra)
    if bare and "bare" not in tags:
        tags.append("bare")
    if colorable:
        for t in ("colorable", "dd_red"):
            if t not in tags:
                tags.append(t)
    for t in ("bramblebrook_farm", "farm", "homestead", "pastoral", "rural", "cc0", "modular_cc0"):
        if t not in tags:
            tags.append(t)
    return tags


BATCH_A: list[dict] = [
    # F1: Farm Animals A
    {"sheet_prefix": "farm_sheet_f1", "quad": (0, 0), "filename": "bf_dairy_cow_spotted.png", "displayName": "Spotted Pasture Dairy Cow", "max_dim": 300, "target_cells_max": 1.65, "casts_shadow": True, "tags": farm_tags(["cow", "animal", "livestock", "paddock"])},
    {"sheet_prefix": "farm_sheet_f1", "quad": (1, 0), "filename": "bf_wool_sheep.png", "displayName": "Fluffy Meadow Wool Sheep", "max_dim": 230, "target_cells_max": 1.05, "casts_shadow": True, "tags": farm_tags(["sheep", "animal", "livestock", "paddock"])},
    {"sheet_prefix": "farm_sheet_f1", "quad": (0, 1), "filename": "bf_spotted_farm_pig.png", "displayName": "Spotted Farmhouse Pig", "max_dim": 230, "target_cells_max": 1.05, "casts_shadow": True, "tags": farm_tags(["pig", "animal", "livestock", "paddock"])},
    {"sheet_prefix": "farm_sheet_f1", "quad": (1, 1), "filename": "bf_rooster_hen_flock.png", "displayName": "Rooster & Pecking Hens Cluster", "max_dim": 240, "target_cells_max": 1.05, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["chicken", "rooster", "hen", "animal", "poultry"])},

    # F2: Farm Animals B & Horses
    {"sheet_prefix": "farm_sheet_f2", "quad": (0, 0), "filename": "bf_chestnut_draft_horse.png", "displayName": "Chestnut Draft Plow Horse", "max_dim": 330, "target_cells_max": 1.9, "casts_shadow": True, "tags": farm_tags(["horse", "draft", "animal", "stable", "barn"])},
    {"sheet_prefix": "farm_sheet_f2", "quad": (1, 0), "filename": "bf_sleeping_barn_cat.png", "displayName": "Sleeping Tabby Barn Cat on Mat", "max_dim": 190, "target_cells_max": 0.68, "casts_shadow": False, "tags": farm_tags(["cat", "animal", "pet", "barn", "cottage"])},
    {"sheet_prefix": "farm_sheet_f2", "quad": (0, 1), "filename": "bf_farm_sheepdog.png", "displayName": "Alert Farm Sheepdog", "max_dim": 210, "target_cells_max": 0.85, "casts_shadow": True, "tags": farm_tags(["dog", "sheepdog", "animal", "pet"])},
    {"sheet_prefix": "farm_sheet_f2", "quad": (1, 1), "filename": "bf_creek_mallard_ducks.png", "displayName": "Swimming Creek Mallard Ducks", "max_dim": 240, "target_cells_max": 1.15, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["duck", "animal", "creek", "water", "pond"])},

    # F3: Gristmill & Waterwheel
    {"sheet_prefix": "farm_sheet_f3", "quad": (0, 0), "filename": "bf_timber_waterwheel.png", "displayName": "Overshot Timber Gristmill Waterwheel", "max_dim": 360, "target_cells_max": 2.45, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 20, "tags": farm_tags(["waterwheel", "mill", "gristmill", "creek", "timber"])},
    {"sheet_prefix": "farm_sheet_f3", "quad": (1, 0), "filename": "bf_granite_millstone_hopper.png", "displayName": "Granite Millstone & Grain Hopper", "max_dim": 330, "target_cells_max": 1.95, "casts_shadow": True, "tags": farm_tags(["millstone", "hopper", "mill", "gristmill", "flour"])},
    {"sheet_prefix": "farm_sheet_f3", "quad": (0, 1), "filename": "bf_flour_chute_sacks.png", "displayName": "Wooden Flour Chute & Burlap Sacks", "max_dim": 280, "target_cells_max": 1.45, "casts_shadow": True, "tags": farm_tags(["flour", "chute", "sack", "mill", "gristmill"])},
    {"sheet_prefix": "farm_sheet_f3", "quad": (1, 1), "filename": "bf_mill_oak_gearworks.png", "displayName": "Oak Cogwheel & Mill Drive Shaft", "max_dim": 320, "target_cells_max": 1.85, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 16, "tags": farm_tags(["gear", "cogwheel", "mill", "gristmill", "machinery"])},

    # F4: Barn & Hayloft
    {"sheet_prefix": "farm_sheet_f4", "quad": (0, 0), "filename": "bf_loaded_hay_cart.png", "displayName": "Two-Wheeled Loaded Hay Cart", "max_dim": 360, "target_cells_max": 2.4, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 18, "tags": farm_tags(["cart", "wagon", "hay", "barn", "vehicle"])},
    {"sheet_prefix": "farm_sheet_f4", "quad": (1, 0), "filename": "bf_barn_pulley_hoist_beam.png", "displayName": "Barn Ceiling Pulley Hoist & Rope", "max_dim": 320, "target_cells_max": 2.0, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 16, "tags": farm_tags(["pulley", "hoist", "beam", "hayloft", "barn"])},
    {"sheet_prefix": "farm_sheet_f4", "quad": (0, 1), "filename": "bf_stacked_hay_bale_mound.png", "displayName": "Stacked Golden Hay-Bale Mound", "max_dim": 300, "target_cells_max": 1.75, "casts_shadow": True, "crop_inset": (0, 56, 0, 0), "tags": farm_tags(["hay", "bale", "straw", "barn", "hayloft"])},
    {"sheet_prefix": "farm_sheet_f4", "quad": (1, 1), "filename": "bf_hayloft_wooden_ladder.png", "displayName": "Weathered Barn Hayloft Ladder", "max_dim": 280, "target_cells_max": 1.6, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["ladder", "stairs", "barn", "hayloft"])},
]

BATCH_B: list[dict] = [
    # F5: Farm Crops & Scarecrow
    {"sheet_prefix": "farm_sheet_f5", "quad": (0, 0), "filename": "bf_field_scarecrow.png", "displayName": "Straw-Hat Field Scarecrow", "max_dim": 260, "target_cells_max": 1.35, "casts_shadow": True, "tags": farm_tags(["scarecrow", "field", "crop", "pumpkin"])},
    {"sheet_prefix": "farm_sheet_f5", "quad": (1, 0), "filename": "bf_wheat_sheaf_bundle.png", "displayName": "Tied Golden Wheat Sheaf", "max_dim": 220, "target_cells_max": 0.95, "casts_shadow": True, "tags": farm_tags(["wheat", "sheaf", "grain", "crop", "harvest"])},
    {"sheet_prefix": "farm_sheet_f5", "quad": (0, 1), "filename": "bf_cornstalk_row_cluster.png", "displayName": "Leafy Cornstalk Crop Row", "max_dim": 280, "target_cells_max": 1.65, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["corn", "maize", "crop", "field", "plant"])},
    {"sheet_prefix": "farm_sheet_f5", "quad": (1, 1), "filename": "bf_pumpkin_vine_patch.png", "displayName": "Leafy Pumpkin & Gourd Vine Patch", "max_dim": 300, "target_cells_max": 1.8, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["pumpkin", "gourd", "vine", "crop", "garden"])},

    # F6: Orchard & Apiary
    {"sheet_prefix": "farm_sheet_f6", "quad": (0, 0), "filename": "bf_apple_cider_press.png", "displayName": "Oak Screw-Frame Apple Cider Press", "max_dim": 290, "target_cells_max": 1.55, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 16, "tags": farm_tags(["cider", "press", "orchard", "apple", "craft"])},
    {"sheet_prefix": "farm_sheet_f6", "quad": (1, 0), "filename": "bf_skep_beehive_stand.png", "displayName": "Straw Skep Beehive on Stand", "max_dim": 240, "target_cells_max": 1.0, "casts_shadow": True, "tags": farm_tags(["beehive", "apiary", "honey", "bees", "orchard"])},
    {"sheet_prefix": "farm_sheet_f6", "quad": (0, 1), "filename": "bf_apple_basket_stepstool.png", "displayName": "Apple Harvest Basket & Step-Stool", "max_dim": 240, "target_cells_max": 1.05, "casts_shadow": True, "tags": farm_tags(["apple", "basket", "stool", "orchard", "harvest"])},
    {"sheet_prefix": "farm_sheet_f6", "quad": (1, 1), "filename": "bf_fallen_apples_cluster.png", "displayName": "Fallen Orchard Apples & Leaves", "max_dim": 220, "target_cells_max": 0.95, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 10, "tags": farm_tags(["apple", "leaves", "decal", "orchard"])},

    # F7: Farmstead Structures & Yards
    {"sheet_prefix": "farm_sheet_f7", "quad": (0, 0), "filename": "bf_fieldstone_farm_well.png", "displayName": "Fieldstone Farm Well w/ Windlass", "max_dim": 310, "target_cells_max": 1.7, "casts_shadow": True, "tags": farm_tags(["well", "stone", "water", "courtyard", "yard"])},
    {"sheet_prefix": "farm_sheet_f7", "quad": (1, 0), "filename": "bf_wooden_chicken_coop.png", "displayName": "Cedar-Roofed Chicken Coop & Ramp", "max_dim": 340, "target_cells_max": 2.25, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 6, "tags": farm_tags(["coop", "chicken", "paddock", "outbuilding"])},
    {"sheet_prefix": "farm_sheet_f7", "quad": (0, 1), "filename": "bf_timber_outhouse_privy.png", "displayName": "Timber Farm Outhouse Privy", "max_dim": 280, "target_cells_max": 1.45, "casts_shadow": True, "tags": farm_tags(["outhouse", "privy", "shed", "outbuilding"])},
    {"sheet_prefix": "farm_sheet_f7", "quad": (1, 1), "filename": "bf_split_rail_farm_gate.png", "displayName": "Split-Rail Timber Farm Gate", "max_dim": 320, "target_cells_max": 2.15, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 16, "tags": farm_tags(["gate", "fence", "paddock", "timber"])},

    # F8: Livestock & Tools
    {"sheet_prefix": "farm_sheet_f8", "quad": (0, 0), "filename": "bf_wooden_feed_trough.png", "displayName": "Filled Timber Livestock Feed Trough", "max_dim": 300, "target_cells_max": 1.75, "casts_shadow": True, "tags": farm_tags(["trough", "feed", "hay", "paddock", "barn"])},
    {"sheet_prefix": "farm_sheet_f8", "quad": (1, 0), "filename": "bf_iron_hand_plow.png", "displayName": "Forged Iron & Oak Walking Plow", "max_dim": 280, "target_cells_max": 1.5, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["plow", "tool", "iron", "field", "barn"])},
    {"sheet_prefix": "farm_sheet_f8", "quad": (0, 1), "filename": "bf_firewood_sawhorse_stack.png", "displayName": "Split Firewood Pile & Sawhorse", "max_dim": 300, "target_cells_max": 1.7, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["woodpile", "firewood", "sawhorse", "logs", "yard"])},
    {"sheet_prefix": "farm_sheet_f8", "quad": (1, 1), "filename": "bf_muddy_pig_wallow.png", "displayName": "Muddy Pig Wallow Puddle", "max_dim": 340, "target_cells_max": 2.35, "casts_shadow": False, "tags": farm_tags(["mud", "wallow", "puddle", "pig", "paddock", "decal"])},
]

BATCH_C: list[dict] = [
    # F9: Farmhouse Kitchen & Hearth
    {"sheet_prefix": "farm_sheet_f9", "quad": (0, 0), "filename": "bf_cast_iron_hearth_stove.png", "displayName": "Cast-Iron Farmhouse Hearth Stove", "max_dim": 290, "target_cells_max": 1.5, "casts_shadow": True, "tags": farm_tags(["stove", "hearth", "kitchen", "fire", "iron"])},
    {"sheet_prefix": "farm_sheet_f9", "quad": (1, 0), "filename": "bf_butcher_block_pie_table.png", "displayName": "Oak Butcher-Block Table w/ Apple Pie", "max_dim": 300, "target_cells_max": 1.75, "casts_shadow": True, "tags": farm_tags(["table", "butcher_block", "pie", "kitchen", "baking"])},
    {"sheet_prefix": "farm_sheet_f9", "quad": (0, 1), "filename": "bf_copper_pot_herb_rack.png", "displayName": "Wrought-Iron Copper Pot & Herb Rack", "max_dim": 280, "target_cells_max": 1.45, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["pots", "copper", "herbs", "rack", "kitchen"])},
    {"sheet_prefix": "farm_sheet_f9", "quad": (1, 1), "filename": "bf_brick_bake_oven_hearth.png", "displayName": "Country Red-Brick Bake Oven Hearth", "max_dim": 330, "target_cells_max": 2.05, "casts_shadow": True, "tags": farm_tags(["oven", "hearth", "brick", "fireplace", "kitchen"])},

    # F10: Farmhouse Dining & Living
    {"sheet_prefix": "farm_sheet_f10", "quad": (0, 0), "filename": "bf_pine_dining_feast_table.png", "displayName": "Pine Farmhouse Dining Table w/ Feast", "max_dim": 360, "target_cells_max": 2.45, "casts_shadow": True, "tags": farm_tags(["table", "dining", "feast", "food", "kitchen"])},
    {"sheet_prefix": "farm_sheet_f10", "quad": (1, 0), "filename": "bf_patchwork_quilt_col.png", "displayName": "Farmhouse Patchwork Quilt (Colorable)", "max_dim": 270, "target_cells_max": 1.35, "casts_shadow": False, "draw_mode": "dd_red", "tags": farm_tags(["quilt", "blanket", "bed", "textile", "bedroom"], colorable=True)},
    {"sheet_prefix": "farm_sheet_f10", "quad": (0, 1), "filename": "bf_braided_oval_rug_col.png", "displayName": "Braided Oval Farmhouse Rug (Colorable)", "max_dim": 360, "target_cells_max": 2.6, "casts_shadow": False, "draw_mode": "dd_red", "tags": farm_tags(["rug", "carpet", "floor", "textile", "cottage"], colorable=True)},
    {"sheet_prefix": "farm_sheet_f10", "quad": (1, 1), "filename": "bf_honey_oak_rocking_chair.png", "displayName": "Carved Oak Porch Rocking Chair", "max_dim": 230, "target_cells_max": 0.98, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 10, "tags": farm_tags(["chair", "rocking_chair", "porch", "seating", "cottage"])},

    # F11: Farmhouse Bedrooms & Cozy Details
    {"sheet_prefix": "farm_sheet_f11", "quad": (0, 0), "filename": "bf_bare_pine_double_bed.png", "displayName": "Bare Rustic Pine Double Bed", "max_dim": 340, "target_cells_max": 2.15, "casts_shadow": True, "tags": farm_tags(["bed", "bedroom", "cottage", "wood"], bare=True)},
    {"sheet_prefix": "farm_sheet_f11", "quad": (1, 0), "filename": "bf_cottage_washstand_basin.png", "displayName": "Timber Washstand w/ Ceramic Basin", "max_dim": 250, "target_cells_max": 1.15, "casts_shadow": True, "tags": farm_tags(["washstand", "basin", "cabinet", "bedroom"])},
    {"sheet_prefix": "farm_sheet_f11", "quad": (0, 1), "filename": "bf_spinning_wheel_wool.png", "displayName": "Spinning Wheel & Raw Wool Basket", "max_dim": 260, "target_cells_max": 1.25, "casts_shadow": True, "crop_inset": (0, 28, 0, 0), "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["spinning_wheel", "wool", "craft", "cottage"])},
    {"sheet_prefix": "farm_sheet_f11", "quad": (1, 1), "filename": "bf_pantry_preserves_shelf.png", "displayName": "Farmhouse Pantry Shelf w/ Preserves", "max_dim": 280, "target_cells_max": 1.55, "casts_shadow": True, "tags": farm_tags(["pantry", "shelf", "jars", "honey", "kitchen"])},

    # F12: Farmyard Carts & Roof Cupola
    {"sheet_prefix": "farm_sheet_f12", "quad": (0, 0), "filename": "bf_covered_farm_wagon_col.png", "displayName": "Covered Farm Wagon (Colorable Canopy)", "max_dim": 420, "target_cells_max": 3.4, "casts_shadow": True, "draw_mode": "dd_red", "cut_interior_white": True, "min_hole_px": 18, "tags": farm_tags(["wagon", "cart", "canopy", "vehicle", "yard"], colorable=True)},
    {"sheet_prefix": "farm_sheet_f12", "quad": (1, 0), "filename": "bf_open_apple_cider_barrel.png", "displayName": "Open Barrel of Orchard Cider Apples", "max_dim": 220, "target_cells_max": 0.9, "casts_shadow": True, "tags": farm_tags(["barrel", "apple", "cider", "orchard", "barn"])},
    {"sheet_prefix": "farm_sheet_f12", "quad": (0, 1), "filename": "bf_rainwater_cistern_barrel.png", "displayName": "Cedar Rainwater Cistern Barrel", "max_dim": 220, "target_cells_max": 0.92, "casts_shadow": True, "tags": farm_tags(["barrel", "water", "rain", "cistern", "yard"])},
    {"sheet_prefix": "farm_sheet_f12", "quad": (1, 1), "filename": "bf_red_barn_cupola_vane.png", "displayName": "Red Barn Roof Cupola & Rooster Vane", "max_dim": 300, "target_cells_max": 1.8, "casts_shadow": True, "tags": farm_tags(["cupola", "weathervane", "roof", "barn", "rooster"])},
]

BATCH_D: list[dict] = [
    # F13: Creek & Meadow Accents
    {"sheet_prefix": "farm_sheet_f13", "quad": (0, 0), "filename": "bf_oak_creek_footbridge.png", "displayName": "Weathered Oak Creek Cart Bridge", "max_dim": 420, "target_cells_max": 3.6, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 18, "tags": farm_tags(["bridge", "creek", "wood", "crossing", "water"])},
    {"sheet_prefix": "farm_sheet_f13", "quad": (1, 0), "filename": "bf_mossy_stepping_stones.png", "displayName": "Curved Mossy Creek Stepping Stones", "max_dim": 320, "target_cells_max": 2.4, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 12, "tags": farm_tags(["stepping_stones", "stones", "creek", "bridge", "water"])},
    {"sheet_prefix": "farm_sheet_f13", "quad": (0, 1), "filename": "bf_sunflower_garden_hedge.png", "displayName": "Golden Sunflower & Garden Hedge Row", "max_dim": 320, "target_cells_max": 2.2, "casts_shadow": True, "cut_interior_white": True, "min_hole_px": 14, "tags": farm_tags(["sunflower", "flowers", "hedge", "garden", "flora"])},
    {"sheet_prefix": "farm_sheet_f13", "quad": (1, 1), "filename": "bf_wooden_crossroads_signpost.png", "displayName": "Carved Wooden Crossroads Signpost", "max_dim": 240, "target_cells_max": 1.05, "casts_shadow": True, "tags": farm_tags(["signpost", "sign", "road", "yard"])},

    # F14: Milk, Dairy & Cellar
    {"sheet_prefix": "farm_sheet_f14", "quad": (0, 0), "filename": "bf_dairy_cheese_aging_rack.png", "displayName": "Pine Dairy Cheese-Aging Rack", "max_dim": 280, "target_cells_max": 1.5, "casts_shadow": True, "tags": farm_tags(["cheese", "dairy", "rack", "pantry", "food"])},
    {"sheet_prefix": "farm_sheet_f14", "quad": (1, 0), "filename": "bf_tin_milk_cans_trio.png", "displayName": "Galvanized Tin Milk Cans Trio", "max_dim": 220, "target_cells_max": 0.85, "casts_shadow": True, "tags": farm_tags(["milk", "dairy", "cans", "barn", "clutter"])},
    {"sheet_prefix": "farm_sheet_f14", "quad": (0, 1), "filename": "bf_root_cellar_storm_doors.png", "displayName": "Stone-Framed Root Cellar Storm Doors", "max_dim": 310, "target_cells_max": 1.85, "casts_shadow": True, "tags": farm_tags(["cellar", "hatch", "doors", "trapdoor", "yard"])},
    {"sheet_prefix": "farm_sheet_f14", "quad": (1, 1), "filename": "bf_dried_corn_garlic_braids.png", "displayName": "Braided Dried Corn & Garlic Cluster", "max_dim": 210, "target_cells_max": 0.78, "casts_shadow": False, "cut_interior_white": True, "min_hole_px": 10, "tags": farm_tags(["corn", "garlic", "harvest", "kitchen", "clutter"])},
]

FARM_TERRAINS: list[dict] = [
    {
        "prefix": "farm_terrain_tilled_furrows",
        "filename": "farm_tilled_crop_furrows.png",
        "displayName": "Plowed Farm Crop Furrows",
        "tags": ["farm", "tilled", "soil", "dirt", "crop", "furrows", "field", "outdoor", "terrain", "bramblebrook_farm"],
    },
    {
        "prefix": "farm_terrain_golden_wheat",
        "filename": "farm_golden_wheat_field.png",
        "displayName": "Sunlit Golden Wheat Field",
        "tags": ["farm", "wheat", "grain", "golden", "crop", "field", "harvest", "outdoor", "terrain", "bramblebrook_farm"],
    },
    {
        "prefix": "farm_terrain_sunlit_yard",
        "filename": "farm_sunlit_dirt_yard.png",
        "displayName": "Sunlit Country Farmyard Earth",
        "tags": ["farm", "dirt", "yard", "straw", "loam", "path", "rural", "outdoor", "terrain", "bramblebrook_farm"],
    },
]


def main() -> None:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets: list[dict] = manifest.get("assets", [])
    by_path = {a["path"]: i for i, a in enumerate(assets)}

    prop_count = process_prop_batches(
        "bramblebrook_farm",
        [
            ("FA", BATCH_A, SCRATCH_DIR / "farm_qa_a.png"),
            ("FB", BATCH_B, SCRATCH_DIR / "farm_qa_b.png"),
            ("FC", BATCH_C, SCRATCH_DIR / "farm_qa_c.png"),
            ("FD", BATCH_D, SCRATCH_DIR / "farm_qa_d.png"),
        ],
        assets,
        by_path,
    )
    ter_count = process_terrain_batch(
        FARM_TERRAINS,
        SCRATCH_DIR / "farm_terrains_2x2_qa.png",
        assets,
        by_path,
    )
    save_manifest_and_rebuild_dcpack(manifest, assets, rebuild_zip=False)
    print(f"Processed Bramblebrook Farm: {prop_count} props + {ter_count} terrains = {prop_count + ter_count} assets")


if __name__ == "__main__":
    main()
