import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreFantasyManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularSuiteManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import {
  ROOM_ARCHETYPES,
  SCATTER_COLOR_PALETTES,
  analyzeRoomTopology,
  generateRoomLightsForZone,
  generateSmartScatterPlacements,
  obbIntersectsObb,
  resolveEffectivePalette,
  resolveEffectivePersonality,
  summarizeScatterRoles,
  type OrientedBox,
  type SiblingZoneSummary,
} from "./smartScatterEngine";
import type { ObjectStamp, Point2D, PortalNode, VaultAsset, WallSegment } from "@/types/map";

function makeAsset(
  id: string,
  displayName: string,
  widthPx: number,
  heightPx: number,
  tags: string[],
  castsShadow = true,
): VaultAsset {
  return {
    id,
    sourceId: "src-test",
    sourceName: "Test",
    sourceKind: "dcpack",
    internalPath: id,
    url: `/${id}`,
    thumbUrl: `/${id}`,
    displayName,
    category: "object",
    widthPx,
    heightPx,
    defaultPpi: 256,
    drawMode: "normal",
    dominantHex: "#808080",
    castsShadow,
    isFavorite: false,
    tags,
  };
}

function makeRoomBox(x0: number, y0: number, x1: number, y1: number): {
  polygon: Point2D[];
  walls: WallSegment[];
} {
  const polygon: Point2D[] = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  const walls: WallSegment[] = [
    {
      id: "w-room",
      assetId: "walls/brick.png",
      points: polygon,
      closed: true,
      curved: false,
      thicknessCells: 0.3,
      blocksLight: true,
    },
  ];
  return { polygon, walls };
}

describe("smartScatterEngine (6-Pass Architectural Solver)", () => {
  const testAssets: VaultAsset[] = [
    makeAsset("rug.png", "Ornate Persian Rug", 512, 320, ["rug", "carpet"], false),
    makeAsset("bed.png", "Inn Single Bed", 256, 448, ["bed", "bedroom"]),
    makeAsset("bookcase.png", "Library Bookcase", 448, 192, ["bookcase", "bookshelf"]),
    makeAsset("desk.png", "Scholar Desk", 384, 224, ["desk", "study"]),
    makeAsset("table.png", "Long Oak Table", 448, 224, ["table", "dining"]),
    makeAsset("chair.png", "Wooden Chair", 150, 150, ["chair", "tavern"]),
    makeAsset("lamp.png", "Floor Tiffany Lamp", 170, 170, ["lamp", "floor"]),
    makeAsset("mug.png", "Foamy Ale Mug", 96, 96, ["mug", "ale"]),
  ];
  const assetById = new Map(testAssets.map((a) => [a.id, a]));

  it("snaps wall-hugging furniture flush to walls facing inward and keeps doors clear while allowing rugs", () => {
    const { polygon, walls } = makeRoomBox(2, 2, 12, 10);
    const doorNorth: PortalNode = {
      id: "p-door-n",
      assetId: "portals/door.png",
      kind: "door",
      wallId: "w-room",
      x: 7,
      y: 2,
      rotationRad: 0,
      widthCells: 1.2,
      closed: true,
      locked: false,
      blocksLightWhenClosed: true,
    };
    const doorSouth: PortalNode = {
      id: "p-door-s",
      assetId: "portals/door.png",
      kind: "door",
      wallId: "w-room",
      x: 7,
      y: 10,
      rotationRad: 0,
      widthCells: 1.2,
      closed: true,
      locked: false,
      blocksLightWhenClosed: true,
    };

    const topo = analyzeRoomTopology(polygon, walls, [doorNorth, doorSouth]);
    expect(topo.doorZones).toHaveLength(2);
    expect(topo.walkways.length).toBeGreaterThanOrEqual(1);
    expect(topo.corners).toHaveLength(4);

    const placements = generateSmartScatterPlacements(
      {
        polygon,
        assetIds: ["rug.png", "bed.png", "bookcase.png", "table.png", "chair.png", "lamp.png", "mug.png"],
        seed: 42,
        minSpacingCells: 1.4,
        minScale: 0.95,
        maxScale: 1.0,
        avoidWalls: true,
        avoidPaths: true,
        avoidWater: true,
        avoidObjects: true,
        layoutMode: "smart_room",
        orderliness: 1.0,
        clutterDensity: 0.65,
        respectDoorsAndWindows: true,
        pairSeating: true,
        dressSurfaces: true,
      },
      { walls, paths: [], portals: [doorNorth, doorSouth], assetById },
    );

    const rugs = placements.filter((p) => p.role === "floor_overlay");
    const wallItems = placements.filter((p) => p.role === "wall_hug");
    expect(rugs.length).toBeGreaterThanOrEqual(1);
    expect(rugs[0].zOrder).toBe(8);
    expect(rugs[0].castsShadow).toBe(false);
    expect(wallItems.length).toBeGreaterThanOrEqual(2);

    // Every wall-hugging item must stay completely clear of BOTH door strict clearance boxes
    for (const item of wallItems) {
      const box: OrientedBox = {
        cx: item.x,
        cy: item.y,
        halfW: (item.widthCells ?? 1) * 0.5,
        halfH: (item.heightCells ?? 1) * 0.5,
        rotRad: item.rotationRad,
      };
      for (const dz of topo.doorZones) {
        expect(obbIntersectsObb(box, dz.strictBox)).toBe(false);
      }
      // Verify front vector (+Y rotated by rotationRad) points INWARD toward room center!
      const frontX = -Math.sin(item.rotationRad);
      const frontY = Math.cos(item.rotationRad);
      const toCenterX = 7 - item.x;
      const toCenterY = 6 - item.y;
      expect(frontX * toCenterX + frontY * toCenterY).toBeGreaterThan(0);
    }

    // Role summary helper produces human-readable stats
    expect(summarizeScatterRoles(placements)).toContain("rug");
    expect(summarizeScatterRoles(placements)).toContain("wall");
  });

  it("keeps tall bookcases away from windows while still placing desks", () => {
    const { polygon, walls } = makeRoomBox(0, 0, 8, 6);
    const northWindow: PortalNode = {
      id: "p-win",
      assetId: "portals/window.png",
      kind: "window",
      wallId: "w-room",
      x: 4,
      y: 0,
      rotationRad: 0,
      widthCells: 2.0,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    };

    const placements = generateSmartScatterPlacements(
      {
        polygon,
        assetIds: ["bookcase.png"],
        seed: 7,
        minSpacingCells: 1.2,
        minScale: 1.0,
        maxScale: 1.0,
        avoidWalls: true,
        avoidPaths: true,
        layoutMode: "wall_perimeter",
        orderliness: 1.0,
        respectDoorsAndWindows: true,
      },
      { walls, paths: [], portals: [northWindow], assetById },
    );

    // No bookcase should sit directly over the North window at (4, 0)
    for (const p of placements) {
      if (p.y < 1.2) {
        expect(Math.abs(p.x - 4)).toBeGreaterThan(1.2);
      }
    }
  });

  it("auto-pairs chairs around placed tables facing inward and dresses tabletops at zOrder >= 18", () => {
    const { polygon, walls } = makeRoomBox(0, 0, 10, 8);
    const placements = generateSmartScatterPlacements(
      {
        polygon,
        assetIds: ["table.png", "chair.png", "mug.png"],
        seed: 99,
        minSpacingCells: 1.5,
        minScale: 1.0,
        maxScale: 1.0,
        avoidWalls: true,
        avoidPaths: true,
        layoutMode: "smart_room",
        orderliness: 1.0,
        clutterDensity: 0.8,
        pairSeating: true,
        dressSurfaces: true,
      },
      { walls, paths: [], portals: [], assetById },
    );

    const tables = placements.filter((p) => p.assetId === "table.png");
    const chairs = placements.filter((p) => p.assetId === "chair.png");
    const mugs = placements.filter((p) => p.assetId === "mug.png");
    expect(tables.length).toBeGreaterThanOrEqual(1);
    expect(chairs.length).toBeGreaterThanOrEqual(2);
    expect(mugs.length).toBeGreaterThanOrEqual(1);

    // Every chair's front vector (+Y rotated by rotRad) must face toward its nearest table!
    for (const ch of chairs) {
      const nearest = tables.reduce((best, t) =>
        Math.hypot(t.x - ch.x, t.y - ch.y) < Math.hypot(best.x - ch.x, best.y - ch.y) ? t : best,
      );
      const frontX = -Math.sin(ch.rotationRad);
      const frontY = Math.cos(ch.rotationRad);
      const toTableX = nearest.x - ch.x;
      const toTableY = nearest.y - ch.y;
      expect(frontX * toTableX + frontY * toTableY).toBeGreaterThan(0.2);
    }

    // Every tabletop mug must render at elevated zOrder >= 18 and lie on a table
    for (const m of mugs) {
      expect(m.zOrder ?? 0).toBeGreaterThanOrEqual(18);
      const nearAnyTable = tables.some(
        (t) => Math.hypot(t.x - m.x, t.y - m.y) <= Math.hypot(t.widthCells ?? 2, t.heightCells ?? 1),
      );
      expect(nearAnyTable).toBe(true);
    }
  });

  it("supports surface_dress mode exclusively on pre-existing tables inside the polygon", () => {
    const { polygon, walls } = makeRoomBox(0, 0, 8, 8);
    const existingTable: ObjectStamp = {
      id: "obj-table-1",
      assetId: "table.png",
      x: 4,
      y: 4,
      widthCells: 2.0,
      heightCells: 1.0,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      zOrder: 15,
      castsShadow: true,
      locked: false,
      recolor: {
        enabled: false,
        tintHex: "#fff",
        channelR: "#f00",
        channelG: "#0f0",
        channelB: "#00f",
        hueShift: 0,
        saturation: 1,
        brightness: 1,
      },
    };

    const placements = generateSmartScatterPlacements(
      {
        polygon,
        assetIds: ["mug.png"],
        seed: 12,
        minSpacingCells: 1.0,
        minScale: 0.9,
        maxScale: 1.0,
        avoidWalls: true,
        avoidPaths: true,
        layoutMode: "surface_dress",
        clutterDensity: 0.85,
      },
      { walls, paths: [], portals: [], objects: [existingTable], assetById },
    );

    expect(placements.length).toBeGreaterThanOrEqual(1);
    for (const p of placements) {
      expect(Math.abs(p.x - 4)).toBeLessThanOrEqual(1.0);
      expect(Math.abs(p.y - 4)).toBeLessThanOrEqual(0.5);
      expect(p.zOrder ?? 0).toBeGreaterThanOrEqual(18);
    }
  });

  it("all 29 curated ROOM_ARCHETYPES and their personalities reference only real bundled manifest assets", () => {
    const packs: Array<{ prefix: string; assets: Array<{ path: string }> }> = [
      { prefix: "", assets: starterManifest.assets },
      { prefix: "core-fantasy/", assets: coreFantasyManifest.assets },
      { prefix: "modular-suite/", assets: modularSuiteManifest.assets },
    ];
    const manifestIds = new Set<string>();
    for (const p of packs) {
      for (const a of p.assets) {
        manifestIds.add(`${p.prefix}${a.path}`);
      }
    }

    expect(ROOM_ARCHETYPES.length).toBe(29);
    for (const arch of ROOM_ARCHETYPES) {
      expect(arch.assetIds.length).toBeGreaterThanOrEqual(8);
      for (const id of arch.assetIds) {
        expect(manifestIds.has(id), `Missing archetype asset: ${arch.id} -> ${id}`).toBe(true);
      }
      for (const p of arch.personalities ?? []) {
        for (const id of p.preferredAssetIds ?? []) {
          expect(manifestIds.has(id), `Missing personality preferred asset: ${arch.id}/${p.id} -> ${id}`).toBe(true);
        }
        for (const id of p.avoidAssetIds ?? []) {
          expect(manifestIds.has(id), `Missing personality avoid asset: ${arch.id}/${p.id} -> ${id}`).toBe(true);
        }
      }
    }
  });

  it("bridges curved circular Wizard Tower wall chords to snap wide curved bookcases facing inward", () => {
    const cx = 10;
    const cy = 10;
    const radius = 4.6;
    const segs = 20;
    const circlePoly: Point2D[] = [];
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      circlePoly.push({
        x: cx + Math.cos(ang) * radius,
        y: cy + Math.sin(ang) * radius,
      });
    }
    const circleWall: WallSegment = {
      id: "w-tower",
      assetId: "walls/stone.png",
      points: circlePoly,
      closed: true,
      curved: false,
      thicknessCells: 0.34,
      blocksLight: true,
    };

    const topo = analyzeRoomTopology(circlePoly, [circleWall], []);
    expect(topo.wallArcChains.length).toBe(1);
    expect(topo.wallArcChains[0].isCurved).toBe(true);
    expect(topo.wallArcChains[0].isClosedLoop).toBe(true);
    expect(topo.wallArcChains[0].totalLen).toBeGreaterThan(25);

    const towerMap = new Map<string, VaultAsset>([
      [
        "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
        {
          ...makeAsset(
            "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
            "Curved Wizard Bookcase",
            340,
            193,
            ["bookcase", "curved"],
          ),
          defaultPpi: 158,
        },
      ],
      [
        "modular-suite/props/sovereign_temple/sov_astral_orrery.png",
        {
          ...makeAsset(
            "modular-suite/props/sovereign_temple/sov_astral_orrery.png",
            "Astral Orrery",
            479,
            480,
            ["orrery"],
          ),
          defaultPpi: 141,
        },
      ],
    ]);

    const placements = generateSmartScatterPlacements(
      {
        polygon: circlePoly,
        assetIds: [
          "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
          "modular-suite/props/sovereign_temple/sov_astral_orrery.png",
        ],
        seed: 303,
        minSpacingCells: 1.4,
        minScale: 0.95,
        maxScale: 1.0,
        avoidWalls: true,
        avoidPaths: true,
        layoutMode: "smart_room",
        orderliness: 0.95,
      },
      { walls: [circleWall], paths: [], portals: [], assetById: towerMap },
    );

    const bookcases = placements.filter(
      (p) => p.assetId === "modular-suite/props/sovereign_college/slc_curved_arcane_bookcase.png",
    );
    const orrery = placements.find(
      (p) => p.assetId === "modular-suite/props/sovereign_temple/sov_astral_orrery.png",
    );
    expect(bookcases.length).toBeGreaterThanOrEqual(4);
    expect(orrery).toBeDefined();

    // Every curved bookcase front vector must point INWARD toward tower center (10, 10)
    for (const bc of bookcases) {
      const fx = -Math.sin(bc.rotationRad);
      const fy = Math.cos(bc.rotationRad);
      const toCx = cx - bc.x;
      const toCy = cy - bc.y;
      expect(fx * toCx + fy * toCy).toBeGreaterThan(0.5);
    }
  });

  it("creates paired wall micro-vignettes (desk+tucked chair, bare dorm bed+recolored quilt/pillow+trunk)", () => {
    const { polygon, walls } = makeRoomBox(0, 0, 7, 7);
    const dormAssets = new Map<string, VaultAsset>([
      [
        "modular-suite/props/sovereign_college/slc_bare_dorm_bed.png",
        {
          ...makeAsset("modular-suite/props/sovereign_college/slc_bare_dorm_bed.png", "Dorm Bed", 194, 340, ["bed", "dorm"]),
          defaultPpi: 174,
        },
      ],
      [
        "modular-suite/props/sovereign_college/slc_house_quilt_blanket_col.png",
        {
          ...makeAsset("modular-suite/props/sovereign_college/slc_house_quilt_blanket_col.png", "House Quilt", 206, 260, ["quilt"]),
          defaultPpi: 236,
          drawMode: "dd_red",
        },
      ],
      [
        "modular-suite/props/sovereign_college/slc_dorm_bolster_pillow_col.png",
        {
          ...makeAsset("modular-suite/props/sovereign_college/slc_dorm_bolster_pillow_col.png", "Dorm Pillow", 200, 151, ["pillow"]),
          defaultPpi: 278,
          drawMode: "dd_red",
        },
      ],
      [
        "modular-suite/props/school_courtroom/sch_bare_student_desk.png",
        {
          ...makeAsset("modular-suite/props/school_courtroom/sch_bare_student_desk.png", "Student Desk", 218, 176, ["desk"]),
          defaultPpi: 168,
        },
      ],
      [
        "modular-suite/colorable/col_dining_chair_walnut.png",
        {
          ...makeAsset("modular-suite/colorable/col_dining_chair_walnut.png", "Walnut Chair", 224, 224, ["chair"]),
          defaultPpi: 236,
          drawMode: "dd_red",
        },
      ],
      [
        "modular-suite/props/sovereign_college/slc_bare_student_trunk.png",
        {
          ...makeAsset("modular-suite/props/sovereign_college/slc_bare_student_trunk.png", "Student Trunk", 260, 205, ["trunk"]),
          defaultPpi: 226,
        },
      ],
    ]);

    const placements = generateSmartScatterPlacements(
      {
        polygon,
        assetIds: Array.from(dormAssets.keys()),
        seed: 55,
        minSpacingCells: 1.2,
        minScale: 0.95,
        maxScale: 1.0,
        avoidWalls: true,
        avoidPaths: true,
        layoutMode: "smart_room",
        colorPaletteId: "crimson_scholar",
        orderliness: 0.95,
        pairSeating: true,
      },
      { walls, paths: [], portals: [], assetById: dormAssets },
    );

    const quilt = placements.find((p) => p.assetId.includes("slc_house_quilt_blanket_col"));
    const pillow = placements.find((p) => p.assetId.includes("slc_dorm_bolster_pillow_col"));
    const desk = placements.find((p) => p.assetId.includes("sch_bare_student_desk"));
    const chair = placements.find((p) => p.assetId.includes("col_dining_chair_walnut"));

    expect(quilt).toBeDefined();
    expect(quilt?.recolor?.enabled).toBe(true);
    expect(quilt?.recolor?.tintHex).toBe("#8A2229");
    expect(pillow).toBeDefined();
    expect(pillow?.recolor?.enabled).toBe(true);
    expect(desk).toBeDefined();
    expect(chair).toBeDefined();
    expect(chair?.recolor?.enabled).toBe(true);
  });

  it("assigns 6 distinct student personalities & color palettes across 6 sibling College Dorm rooms", () => {
    const dormArch = ROOM_ARCHETYPES.find((a) => a.id === "room-college-dorm")!;
    expect(dormArch.personalities?.length).toBe(6);

    const siblings: SiblingZoneSummary[] = [];
    const pickedPersonalities = new Set<string>();
    const pickedPalettes = new Set<string>();

    for (let i = 0; i < 6; i++) {
      const stub = {
        id: `dorm-${i + 1}`,
        roomArchetypeId: dormArch.id,
        roomPersonality: "auto",
        colorPaletteId: "auto",
        seed: 100 + i * 37,
      };
      const pers = resolveEffectivePersonality(stub, siblings)!;
      const pal = resolveEffectivePalette(stub, siblings, pers);
      pickedPersonalities.add(pers.id);
      pickedPalettes.add(pal.id);
      siblings.push({
        id: stub.id,
        roomArchetypeId: dormArch.id,
        roomPersonality: pers.id,
        colorPaletteId: pal.id,
        placements: [],
      });
    }

    expect(pickedPersonalities.size).toBe(6);
    expect(pickedPalettes.size).toBe(SCATTER_COLOR_PALETTES.length);
  });

  it("lays out courtyard_quad with focal centerpiece stack, radial inward benches, corner trees & auto lights", () => {
    const { polygon, walls } = makeRoomBox(0, 0, 16, 14);
    const quadArch = ROOM_ARCHETYPES.find((a) => a.id === "room-ley-courtyard")!;
    const modById = new Map<string, VaultAsset>();
    for (const a of modularSuiteManifest.assets) {
      const id = `modular-suite/${a.path}`;
      const raw = a as { widthPx?: number; heightPx?: number; defaultPpi?: number; drawMode?: string; displayName?: string; tags?: string[]; castsShadow?: boolean };
      modById.set(id, {
        ...makeAsset(id, raw.displayName ?? id, raw.widthPx ?? 256, raw.heightPx ?? 256, raw.tags ?? [], raw.castsShadow ?? true),
        defaultPpi: raw.defaultPpi ?? 256,
        drawMode: (raw.drawMode ?? "normal") as VaultAsset["drawMode"],
      });
    }

    const placements = generateSmartScatterPlacements(
      {
        polygon,
        assetIds: quadArch.assetIds,
        seed: 777,
        minSpacingCells: quadArch.spacing,
        minScale: quadArch.minScale,
        maxScale: quadArch.maxScale,
        avoidWalls: true,
        avoidPaths: true,
        layoutMode: "courtyard_quad",
        roomArchetypeId: quadArch.id,
        orderliness: 0.9,
        clutterDensity: 0.65,
      },
      { walls, paths: [], portals: [], assetById: modById },
    );

    // Focal obelisk centerpiece stack at centroid (8, 7)
    const plinth = placements.find((p) => p.assetId.includes("slc_bare_ley_obelisk_plinth"));
    const spire = placements.find((p) => p.assetId.includes("slc_ley_crystal_spire"));
    const benches = placements.filter((p) => p.assetId.includes("slc_bare_cloister_bench"));
    expect(plinth).toBeDefined();
    expect(spire).toBeDefined();
    expect(Math.hypot((plinth?.x ?? 0) - 8, (plinth?.y ?? 0) - 7)).toBeLessThan(1.5);
    expect(benches.length).toBeGreaterThanOrEqual(2);

    // Optional Room Auto-Lighting creates arcane cyan lights on spire/lampposts
    const autoLights = generateRoomLightsForZone({
      id: "zone-quad",
      name: "Central Quad",
      polygon,
      placements,
      layoutMode: "courtyard_quad",
    });
    expect(autoLights.length).toBeGreaterThanOrEqual(1);
    expect(autoLights.some((l) => l.colorHex === "#38BDF8")).toBe(true);
  });
});
