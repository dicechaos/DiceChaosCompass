import { describe, expect, it } from "vitest";
import {
  computeFacingRotationRad,
  getAssetNaturalFootprint,
  getPropWallSpanAndDepth,
  resolveAssetPlacementProfile,
} from "./assetPlacementProfile";
import type { VaultAsset } from "@/types/map";

function makeAsset(partial: Partial<VaultAsset> & { id: string; displayName: string }): VaultAsset {
  return {
    sourceId: "src-test",
    sourceName: "Test Pack",
    sourceKind: "dcpack",
    internalPath: partial.id,
    url: `/${partial.id}`,
    thumbUrl: `/${partial.id}`,
    category: "object",
    widthPx: 256,
    heightPx: 256,
    defaultPpi: 256,
    drawMode: "normal",
    dominantHex: "#8B5A2B",
    castsShadow: true,
    isFavorite: false,
    tags: [],
    ...partial,
  };
}

describe("assetPlacementProfile (Tier 1 & Tier 2 SOP)", () => {
  it("classifies rugs & decals as floor_overlay allowed in front of doors", () => {
    const rug = makeAsset({
      id: "objects/ornate_persian_carpet.png",
      displayName: "Ornate Persian Carpet",
      widthPx: 512,
      heightPx: 320,
      castsShadow: false,
      tags: ["rug", "carpet", "parlor"],
    });
    const prof = resolveAssetPlacementProfile(rug);
    expect(prof.role).toBe("floor_overlay");
    expect(prof.doorBehavior).toBe("allow");
  });

  it("classifies beds, bookshelves, and desks as wall_hug with strict door clearance & window rules", () => {
    const bed = makeAsset({
      id: "core-fantasy/colorable/inn_single_bed_colorable.png",
      displayName: "Inn Single Bed",
      widthPx: 256,
      heightPx: 448,
      tags: ["bed", "bedroom"],
    });
    const bookcase = makeAsset({
      id: "core-fantasy/hero/hero_library_bookcase.png",
      displayName: "Library Bookcase",
      widthPx: 512,
      heightPx: 220,
      tags: ["bookcase", "bookshelf", "library"],
    });
    const desk = makeAsset({
      id: "core-fantasy/hero/hero_scholar_desk.png",
      displayName: "Scholar Desk",
      widthPx: 448,
      heightPx: 256,
      tags: ["desk", "study"],
    });

    const bedP = resolveAssetPlacementProfile(bed);
    expect(bedP.role).toBe("wall_hug");
    expect(bedP.frontDir).toBe("south");
    expect(bedP.doorBehavior).toBe("strict_clear");

    const bookP = resolveAssetPlacementProfile(bookcase);
    expect(bookP.role).toBe("wall_hug");
    expect(bookP.windowBehavior).toBe("avoid");

    const deskP = resolveAssetPlacementProfile(desk);
    expect(deskP.role).toBe("wall_hug");
    expect(deskP.windowBehavior).toBe("prefer");
    expect(deskP.supportSurface).toBe(true);
  });

  it("classifies tables, chairs, corner lamps, tabletop mugs, and outdoor trees accurately", () => {
    const table = makeAsset({
      id: "core-fantasy/objects/oak_table_long.png",
      displayName: "Long Oak Table",
      widthPx: 512,
      heightPx: 256,
      tags: ["table", "tavern"],
    });
    const chair = makeAsset({
      id: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
      displayName: "Wooden Tavern Chair",
      widthPx: 140,
      heightPx: 140,
      defaultPpi: 256,
      tags: ["chair", "tavern"],
    });
    const mug = makeAsset({
      id: "modular-suite/props/tavern_clutter/tav_foamy_ale_mug.png",
      displayName: "Foamy Ale Mug",
      widthPx: 96,
      heightPx: 96,
      defaultPpi: 256,
      tags: ["mug", "ale", "tavern"],
    });
    const fern = makeAsset({
      id: "modular-suite/props/bedroom_home/home_potted_fern.png",
      displayName: "Potted Fern",
      widthPx: 180,
      heightPx: 180,
      defaultPpi: 256,
      tags: ["potted", "fern", "home"],
    });
    const oak = makeAsset({
      id: "modular-suite/props/trees_deciduous/tree_oak_broad.png",
      displayName: "Broad Green Oak Tree",
      widthPx: 307,
      heightPx: 306,
      defaultPpi: 96,
      tags: ["tree", "oak", "forest"],
    });

    expect(resolveAssetPlacementProfile(table).role).toBe("center_anchor");
    expect(resolveAssetPlacementProfile(table).supportSurface).toBe(true);
    expect(resolveAssetPlacementProfile(chair).role).toBe("satellite");
    expect(resolveAssetPlacementProfile(chair).frontDir).toBe("south");
    expect(resolveAssetPlacementProfile(mug).role).toBe("surface_clutter");
    expect(resolveAssetPlacementProfile(fern).role).toBe("corner_hug");
    expect(resolveAssetPlacementProfile(fern).windowBehavior).toBe("prefer");
    expect(resolveAssetPlacementProfile(oak).role).toBe("free_organic");
  });

  it("computes exact inward facing rotation for every frontDir across North/South/East/West/45deg walls", () => {
    // South-front prop against North wall (inward normal = +PI/2 South) -> rot = 0
    expect(computeFacingRotationRad(Math.PI / 2, "south")).toBeCloseTo(0, 5);
    // South-front prop against South wall (inward normal = -PI/2 North) -> rot = -PI (or +PI)
    expect(Math.abs(computeFacingRotationRad(-Math.PI / 2, "south"))).toBeCloseTo(Math.PI, 5);
    // South-front prop against West wall (inward normal = 0 East) -> rot = -PI/2
    expect(computeFacingRotationRad(0, "south")).toBeCloseTo(-Math.PI / 2, 5);
    // South-front prop against East wall (inward normal = PI West) -> rot = +PI/2
    expect(computeFacingRotationRad(Math.PI, "south")).toBeCloseTo(Math.PI / 2, 5);
    // East-front prop against North wall (inward normal = +PI/2 South) -> rot = +PI/2
    expect(computeFacingRotationRad(Math.PI / 2, "east")).toBeCloseTo(Math.PI / 2, 5);
    // 45-degree NE wall (inward normal = 3*PI/4 SW) with south-front -> rot = +PI/4
    expect(computeFacingRotationRad((3 * Math.PI) / 4, "south")).toBeCloseTo(Math.PI / 4, 5);
  });

  it("applies Tier-2 user overrides cleanly over inferred defaults and computes wall span/depth", () => {
    const importedBench = makeAsset({
      id: "user/sideways_bench.png",
      displayName: "Sideways Bench",
      widthPx: 128,
      heightPx: 384,
      defaultPpi: 256,
      tags: ["bench"],
    });
    const fp = getAssetNaturalFootprint(importedBench);
    expect(fp.widthCells).toBeCloseTo(0.5, 4);
    expect(fp.heightCells).toBeCloseTo(1.5, 4);

    const overridden = resolveAssetPlacementProfile(importedBench, {
      frontDir: "east",
      doorBehavior: "allow",
    });
    expect(overridden.frontDir).toBe("east");
    expect(overridden.doorBehavior).toBe("allow");
    const wallDims = getPropWallSpanAndDepth(fp, overridden.frontDir);
    expect(wallDims.spanAlongWall).toBeCloseTo(1.5, 4);
    expect(wallDims.depthFromWall).toBeCloseTo(0.5, 4);
  });

  it("assigns pairedSatellite micro-vignettes & curated Sovereign College roles accurately", () => {
    const dormBed = makeAsset({
      id: "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
      displayName: "Bare Sovereign Dorm Single Bed",
      widthPx: 194,
      heightPx: 340,
      defaultPpi: 174,
      tags: ["bed", "dorm"],
    });
    const enchanterDesk = makeAsset({
      id: "modular-suite/props/sovereign_college/slc_bare_enchanter_table.png",
      displayName: "Bare Enchanter's Runic Workbench",
      widthPx: 340,
      heightPx: 242,
      defaultPpi: 162,
      tags: ["desk", "workbench", "arcane"],
    });
    const curvedBookcase = makeAsset({
      id: "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
      displayName: "Bare Curved Wizard Tower Bookcase",
      widthPx: 340,
      heightPx: 193,
      defaultPpi: 158,
      tags: ["bookcase", "curved", "arcane"],
    });
    const wardCircle = makeAsset({
      id: "modular-suite/props/sovereign_college/slc_dueling_ward_circle.png",
      displayName: "Spell-Dueling Arena Ward Ring",
      widthPx: 420,
      heightPx: 420,
      defaultPpi: 131,
      castsShadow: false,
      tags: ["rune", "ring", "floor"],
    });

    expect(resolveAssetPlacementProfile(dormBed).pairedSatellite).toBe("nightstand_side");
    expect(resolveAssetPlacementProfile(enchanterDesk).pairedSatellite).toBe("chair_front");
    expect(resolveAssetPlacementProfile(enchanterDesk).supportSurface).toBe(true);
    expect(resolveAssetPlacementProfile(curvedBookcase).role).toBe("wall_hug");
    expect(resolveAssetPlacementProfile(curvedBookcase).windowBehavior).toBe("avoid");
    expect(resolveAssetPlacementProfile(wardCircle).role).toBe("floor_overlay");
    expect(resolveAssetPlacementProfile(wardCircle).doorBehavior).toBe("allow");
  });
});
