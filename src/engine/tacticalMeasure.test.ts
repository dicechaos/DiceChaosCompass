import { beforeEach, describe, expect, it } from "vitest";
import { expandTemplateAtPoint } from "@/data/objectTemplates";
import { generateScatterPlacements } from "@/engine/geometry";
import {
  TACTICAL_LIGHT_PRESETS,
  computeTacticalAoEMetrics,
  computeTacticalPathMetrics,
  computeTacticalSegmentCells,
} from "@/engine/tacticalMeasure";
import {
  deleteCustomWaterPreset,
  getWaterPreset,
  loadCustomWaterPresets,
  saveCustomWaterPreset,
} from "@/engine/waterEngine";
import { useDocumentStore } from "@/store/documentStore";
import {
  DEFAULT_RECOLOR,
  type ObjectStamp,
  type ObjectTemplate,
  type ScatterZone,
  type WaterRegion,
} from "@/types/map";

// Provide minimal localStorage polyfill if Vitest runs in node environment
if (typeof globalThis.localStorage === "undefined") {
  const mem = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => mem.set(k, String(v)),
      removeItem: (k: string) => mem.delete(k),
      clear: () => mem.clear(),
    },
    configurable: true,
  });
}

describe("Tactical Ruler & AoE Spell Templates (Wave 3)", () => {
  it("computes diagonal distances across Exact, 5e (1-1-1), and PF2e (5-10-5) rules", () => {
    const a = { x: 0, y: 0 };
    const b = { x: 4, y: 4 };
    expect(computeTacticalSegmentCells(a, b, "exact")).toBeCloseTo(Math.hypot(4, 4), 4);
    expect(computeTacticalSegmentCells(a, b, "5e")).toBe(4);
    // 4 diagonals under PF2e 5-10-5: 4 + floor(4/2) = 6 squares (30 ft)
    expect(computeTacticalSegmentCells(a, b, "pf2e")).toBe(6);
  });

  it("computes multi-waypoint path movement budgets and TV/print physical dimensions", () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
    ];
    const m = computeTacticalPathMetrics(pts, "5e", 5, "ft", 30);
    expect(m.totalCells).toBe(6);
    expect(m.totalUnits).toBe(30);
    expect(m.legCount).toBe(2);
    expect(m.moveBudgetLabel).toBe("1 Move (100%)");
    expect(m.physicalInches).toBe(6);
    expect(m.physicalCm).toBeCloseTo(15.24, 2);

    const dash = computeTacticalPathMetrics(
      [
        { x: 0, y: 0 },
        { x: 9, y: 0 },
      ],
      "5e",
      5,
      "ft",
      30,
    );
    expect(dash.moveBudgetLabel).toContain("Dash");
  });

  it("computes affected grid squares accurately for Sphere, Cone, and Cube spell AoEs", () => {
    // 20 ft Fireball Sphere = 4 squares radius centered at grid intersection (10, 10)
    const sphere = computeTacticalAoEMetrics({ x: 10, y: 10 }, { x: 14, y: 10 }, "sphere", 5, 40, 40);
    expect(sphere.radiusOrSizeCells).toBeCloseTo(4, 4);
    expect(sphere.radiusOrSizeUnits).toBeCloseTo(20, 4);
    expect(sphere.affectedSquares).toBeGreaterThanOrEqual(48);
    expect(sphere.affectedSquares).toBeLessThanOrEqual(56);

    // 15 ft Cone (3 sq) pointing East
    const cone = computeTacticalAoEMetrics({ x: 10, y: 10 }, { x: 13, y: 10 }, "cone", 5, 40, 40);
    expect(cone.affectedSquares).toBeGreaterThan(0);
    expect(cone.affectedCenters.every((c) => c.x > 10)).toBe(true);

    // 15 ft Cube (3 sq) extending East
    const cube = computeTacticalAoEMetrics({ x: 10, y: 10 }, { x: 13, y: 10 }, "cube", 5, 40, 40);
    expect(cube.affectedSquares).toBeGreaterThanOrEqual(9);
  });

  it("ships 7 curated TTRPG tactical light presets", () => {
    expect(TACTICAL_LIGHT_PRESETS.length).toBe(7);
    const bullseye = TACTICAL_LIGHT_PRESETS.find((p) => p.id === "bullseye");
    expect(bullseye?.coneAngleDeg).toBe(60);
    const torch = TACTICAL_LIGHT_PRESETS.find((p) => p.id === "torch");
    expect(torch?.flicker).toBe(true);
  });
});

describe("Battlemap Engine Upgrades (Scatter Water Avoidance, Template Flip, Custom Water Presets)", () => {
  it("avoids water polygons and existing objects when generating scatter placements", () => {
    const zone: ScatterZone = {
      id: "z-test",
      name: "Test Forest",
      polygon: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      assetIds: ["modular-suite/props/trees_deciduous/tree_oak_broad.png"],
      seed: 42,
      minSpacingCells: 1.5,
      minScale: 0.9,
      maxScale: 1.0,
      avoidWalls: false,
      avoidPaths: false,
      avoidWater: true,
      avoidObjects: true,
      placements: [],
    };
    const water: WaterRegion[] = [
      {
        id: "w-1",
        kind: "water",
        shape: "polygon",
        points: [
          { x: 0, y: 0 },
          { x: 5, y: 0 },
          { x: 5, y: 10 },
          { x: 0, y: 10 },
        ],
        deepColorHex: "#0B3D5E",
        rimColorHex: "#E6FAFF",
        opacity: 0.9,
      },
    ];
    const placements = generateScatterPlacements(zone, [], [], [], [], water);
    expect(placements.length).toBeGreaterThan(0);
    // All placements should stay out of the left-half water basin (x <= 5)
    expect(placements.every((p) => p.x > 4.9)).toBe(true);

    // Turning avoidWater off lets placements populate the left half too
    const unrestricted = generateScatterPlacements(
      { ...zone, avoidWater: false },
      [],
      [],
      [],
      [],
      water,
    );
    expect(unrestricted.some((p) => p.x < 4.5)).toBe(true);
  });

  it("mirrors object template offsets, rotation parity, and flip flags with flipX / flipY", () => {
    const tpl: ObjectTemplate = {
      id: "tpl-mirror",
      name: "Test Mirror",
      category: "saved",
      description: "",
      accentHex: "#E5A93C",
      createdAt: "2026-01-01T00:00:00Z",
      items: [
        {
          assetId: "objects/chair.png",
          dx: 2,
          dy: -1,
          widthCells: 1,
          heightCells: 1,
          rotationRad: Math.PI / 6,
          flipX: false,
          flipY: false,
          zOrder: 10,
        },
      ],
    };
    const flippedH = expandTemplateAtPoint(tpl, 10, 10, 0, 1, "test", true, false);
    expect(flippedH[0].x).toBeCloseTo(8, 4);
    expect(flippedH[0].y).toBeCloseTo(9, 4);
    expect(flippedH[0].flipX).toBe(true);
    expect(flippedH[0].rotationRad).toBeCloseTo(-Math.PI / 6, 4);

    const flippedBoth = expandTemplateAtPoint(tpl, 10, 10, 0, 1, "test2", true, true);
    expect(flippedBoth[0].x).toBeCloseTo(8, 4);
    expect(flippedBoth[0].y).toBeCloseTo(11, 4);
    expect(flippedBoth[0].flipX).toBe(true);
    expect(flippedBoth[0].flipY).toBe(true);
  });

  it("saves, resolves, and deletes custom water presets", () => {
    const saved = saveCustomWaterPreset({
      id: "custom-water-acid",
      name: "Acid Vat",
      shortLabel: "Acid Vat",
      kind: "swamp",
      textureAssetId: "modular-suite/terrain/water_murky_swamp_bayou.png",
      deepColorHex: "#14532D",
      shallowColorHex: "#4ADE80",
      rimColorHex: "#BBF7D0",
      opacity: 0.95,
      rippleIntensity: 0.6,
      causticsIntensity: 0.5,
      depthFeather: 0.5,
      shoreBankIntensity: 0.4,
      organicRoughness: 0.2,
    });
    expect(saved.some((p) => p.id === "custom-water-acid")).toBe(true);
    expect(getWaterPreset("custom-water-acid").name).toBe("Acid Vat");
    const afterDel = deleteCustomWaterPreset("custom-water-acid");
    expect(afterDel.some((p) => p.id === "custom-water-acid")).toBe(false);
    expect(loadCustomWaterPresets().some((p) => p.id === "custom-water-acid")).toBe(false);
  });
});

describe("Battlemap DocumentStore Actions (Waves 1-4)", () => {
  beforeEach(() => {
    useDocumentStore.getState().newDocument("QA Battlemap", 30, 20);
  });

  it("aligns, distributes, bulk-rotates, and saves multi-selected props as a reusable template", () => {
    const st = useDocumentStore.getState();
    const makeObj = (id: string, x: number, y: number): ObjectStamp => ({
      id,
      assetId: "modular-suite/modular/crate_oak_sm.png",
      x,
      y,
      widthCells: 1,
      heightCells: 1,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      zOrder: 10,
      castsShadow: true,
      locked: false,
      recolor: { ...DEFAULT_RECOLOR },
    });
    st.addObjectStamp(makeObj("p1", 2, 4));
    st.addObjectStamp(makeObj("p2", 5, 8));
    st.addObjectStamp(makeObj("p3", 10, 6));

    const objLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "objects")!;
    useDocumentStore.getState().setMultiSelectedObjects([
      { layerId: objLayer.id, id: "p1" },
      { layerId: objLayer.id, id: "p2" },
      { layerId: objLayer.id, id: "p3" },
    ]);

    useDocumentStore.getState().distributeSelectedObjects("horizontal");
    let objs = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === objLayer.id)!.objects!;
    expect(objs.find((o) => o.id === "p2")!.x).toBeCloseTo(6, 4);

    useDocumentStore.getState().alignSelectedObjects("top");
    objs = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === objLayer.id)!.objects!;
    expect(objs.every((o) => o.y === 4)).toBe(true);

    useDocumentStore.getState().bulkRotateSelectedObjects(Math.PI / 4);
    objs = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === objLayer.id)!.objects!;
    expect(objs.every((o) => Math.abs(o.rotationRad - Math.PI / 4) < 1e-4)).toBe(true);

    const savedOk = useDocumentStore.getState().saveCustomObjectTemplate({
      name: "Crate Row",
      category: "saved",
      scope: "selection",
    });
    expect(savedOk).toBe(true);
    const tpl = useDocumentStore
      .getState()
      .objectTemplates.find((t) => t.name === "Crate Row");
    expect(tpl?.items.length).toBe(3);
  });

  it("bakes a Scatter Zone into editable ObjectStamps and supports duplicating portal, water & scatter", () => {
    const st = useDocumentStore.getState();
    st.addScatterZone({
      id: "sc-bake",
      name: "Grove",
      polygon: [
        { x: 2, y: 2 },
        { x: 8, y: 2 },
        { x: 8, y: 8 },
        { x: 2, y: 8 },
      ],
      assetIds: ["modular-suite/props/trees_deciduous/tree_oak_broad.png"],
      seed: 101,
      minSpacingCells: 2.0,
      minScale: 0.9,
      maxScale: 1.0,
      avoidWalls: false,
      avoidPaths: false,
      avoidWater: false,
      avoidObjects: false,
      placements: [],
    });

    const scLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "scatter_zone")!;
    const expectedCount = scLayer.scatterZones![0].placements.length;
    expect(expectedCount).toBeGreaterThan(0);

    // Duplicate scatter zone first
    useDocumentStore.getState().duplicateSelection(2, 2);
    const afterDup = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === scLayer.id)!;
    expect(afterDup.scatterZones!.length).toBe(2);

    // Bake original scatter zone to editable props
    const baked = useDocumentStore.getState().bakeScatterZoneToObjects(scLayer.id, "sc-bake");
    expect(baked).toBe(expectedCount);
    const objLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "objects")!;
    expect(objLayer.objects!.length).toBe(expectedCount);
  });

  it("reverses paths & rivers, bulk-reskins walls, bulk-toggles lights, and auto-numbers DM notes", () => {
    const st = useDocumentStore.getState();
    st.addPath({
      id: "path-rev",
      assetId: "paths/magirail_funicular_track.png",
      points: [
        { x: 1, y: 1 },
        { x: 5, y: 2 },
        { x: 9, y: 3 },
      ],
      widthCells: 1.2,
      curved: false,
      flipSide: false,
      taperEnds: false,
      fadeEnds: true,
      opacity: 0.85,
      blocksScatter: true,
    });
    const pathLayerId = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "paths")!.id;
    useDocumentStore.getState().reversePath(pathLayerId, "path-rev");
    const reversedPts = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === pathLayerId)!
      .paths!.find((p) => p.id === "path-rev")!.points;
    expect(reversedPts[0]).toEqual({ x: 9, y: 3 });

    // Bulk wall reskin
    st.addWall({
      id: "w-1",
      assetId: "walls/grunderzeit_brick_wall.png",
      points: [{ x: 1, y: 1 }, { x: 5, y: 1 }],
      closed: false,
      curved: false,
      thicknessCells: 0.5,
      blocksLight: false,
    });
    st.addWall({
      id: "w-2",
      assetId: "walls/grunderzeit_brick_wall.png",
      points: [{ x: 1, y: 4 }, { x: 5, y: 4 }],
      closed: false,
      curved: false,
      thicknessCells: 0.3,
      blocksLight: true,
    });
    const wallLayerId = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "walls")!.id;
    const updatedWalls = useDocumentStore
      .getState()
      .applyWallStyleToMatchingOnFloor(wallLayerId, "w-1", false);
    expect(updatedWalls).toBe(1);
    const w2 = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === wallLayerId)!
      .walls!.find((w) => w.id === "w-2")!;
    expect(w2.thicknessCells).toBe(0.5);
    expect(w2.blocksLight).toBe(false);

    // Bulk floor lights
    st.addLight({
      id: "l-1",
      name: "Torch 1",
      x: 4,
      y: 4,
      radiusCells: 6,
      intensity: 1,
      colorHex: "#FF9F43",
      castShadows: true,
      coneAngleDeg: 360,
      directionRad: 0,
      flicker: false,
    });
    const lightsUpdated = useDocumentStore.getState().updateFloorLightsBulk({ flicker: true });
    expect(lightsUpdated).toBe(1);

    // Auto-number DM Notes top-to-bottom / left-to-right
    st.addDmNote({ id: "dm-b", x: 10, y: 10, title: "Lower Right", body: "", badge: "NOTE", colorHex: "#F59E0B" });
    st.addDmNote({ id: "dm-a", x: 2, y: 2, title: "Upper Left", body: "", badge: "TRAP", colorHex: "#EF4444" });
    const numbered = useDocumentStore.getState().autoNumberFloorDmNotes();
    expect(numbered).toBe(2);
    const dmLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "dm_notes")!;
    expect(dmLayer.dmNotes!.find((n) => n.id === "dm-a")!.pinNumber).toBe(1);
    expect(dmLayer.dmNotes!.find((n) => n.id === "dm-b")!.pinNumber).toBe(2);
  });
});
