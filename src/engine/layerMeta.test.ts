import { describe, expect, it } from "vitest";
import { createBlankMap, createFunicularShowcaseMap } from "@/data/funicularShowcaseMap";
import { createHiddenSloopMap } from "@/data/hiddenSloopMap";
import { createLakeYachtMap } from "@/data/lakeYachtMap";
import { createWorldShowcaseMap } from "@/data/worldShowcaseMap";
import { computeVisualLayerDropTarget, type VisualLayerRowMetric } from "@/engine/layerDragMath";
import { DEFAULT_RECOLOR, type MapLayer } from "@/types/map";
import {
  describeLayerContents,
  findPreferredLayerForKind,
  getLayerKindMeta,
  getMoveTargetLayers,
  getNextDefaultLayerName,
  getOnionSkinDirection,
  getOnionSkinReferenceLevel,
  materializeWorldEntityLayerIds,
  suggestLayerNameFromContents,
  summarizeLevel,
  toolToLayerKind,
  upgradeLegacyLayerName,
} from "./layerMeta";

describe("Layer Metadata Engine", () => {
  it("maps every editor tool to its target layer kind cleanly", () => {
    expect(toolToLayerKind("terrain")).toBe("terrain");
    expect(toolToLayerKind("cave")).toBe("caves");
    expect(toolToLayerKind("water")).toBe("water");
    expect(toolToLayerKind("wall")).toBe("walls");
    expect(toolToLayerKind("portal")).toBe("walls");
    expect(toolToLayerKind("path")).toBe("paths");
    expect(toolToLayerKind("stamp")).toBe("objects");
    expect(toolToLayerKind("template")).toBe("objects");
    expect(toolToLayerKind("scatter")).toBe("scatter_zone");
    expect(toolToLayerKind("light")).toBe("lights");
    expect(toolToLayerKind("dm_note")).toBe("dm_notes");
    expect(toolToLayerKind("select")).toBeNull();
    expect(toolToLayerKind("measure")).toBeNull();
  });

  it("switches to the active floor's matching layer when mismatched, and preserves active layer when multiple layers share a kind", () => {
    const doc = createBlankMap("Layer_Test.dcmap");
    doc.activeLevelId = "lvl-ground";

    const extraTerrain: MapLayer = {
      id: "layer-terrain-2",
      name: "1F Courtyard Paving",
      kind: "terrain",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-ground",
      terrainStrokes: [],
    };
    doc.layers.splice(1, 0, extraTerrain);

    // When active layer is lights on 1F and user selects water tool -> focus switches to water layer
    const lightsLayer = doc.layers.find((l) => l.kind === "lights" && l.levelId === "lvl-ground")!;
    const waterLayer = doc.layers.find((l) => l.kind === "water" && l.levelId === "lvl-ground")!;
    doc.activeLayerId = lightsLayer.id;
    expect(findPreferredLayerForKind(doc, "water")?.id).toBe(waterLayer.id);

    // When user explicitly selected the second 1F Terrain layer -> switching to Terrain preserves it!
    doc.activeLayerId = extraTerrain.id;
    expect(findPreferredLayerForKind(doc, "terrain")?.id).toBe(extraTerrain.id);

    // Locked or hidden layers are skipped
    extraTerrain.locked = true;
    const firstTerrain = doc.layers.find((l) => l.kind === "terrain" && !l.locked)!;
    expect(findPreferredLayerForKind(doc, "terrain")?.id).toBe(firstTerrain.id);
  });

  it("describes layer contents accurately with rich tooltips and metadata", () => {
    const waterMeta = getLayerKindMeta("water");
    expect(waterMeta.label).toBe("Water & Biomes");
    expect(waterMeta.color).toBe("#38BDF8");

    const waterLayer: MapLayer = {
      id: "w1",
      name: "1F Moonshadow Tarn",
      kind: "water",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-ground",
      waterRegions: [
        {
          id: "wr-1",
          kind: "water",
          points: [
            { x: 0, y: 0 },
            { x: 5, y: 0 },
            { x: 5, y: 5 },
          ],
          cutouts: [
            [
              { x: 1, y: 1 },
              { x: 2, y: 1 },
              { x: 2, y: 2 },
            ],
            [
              { x: 3, y: 3 },
              { x: 4, y: 3 },
              { x: 4, y: 4 },
            ],
          ],
          deepColorHex: "#0B3D5E",
          rimColorHex: "#E6FAFF",
          opacity: 0.95,
        },
        {
          id: "wr-2",
          kind: "water",
          shape: "river",
          points: [
            { x: 6, y: 0 },
            { x: 8, y: 5 },
          ],
          deepColorHex: "#0B3D5E",
          rimColorHex: "#E6FAFF",
          opacity: 0.95,
        },
      ],
    };

    const waterInfo = describeLayerContents(waterLayer);
    expect(waterInfo.totalCount).toBe(2);
    expect(waterInfo.summary).toBe("2 water bodies (2 islands)");
    expect(waterInfo.tooltip).toContain("1F Moonshadow Tarn");
    expect(waterInfo.tooltip).toContain("Water & Biomes · 2 water bodies (2 islands)");

    const wallLayer: MapLayer = {
      id: "wl1",
      name: "1F Hull Walls",
      kind: "walls",
      visible: true,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-ground",
      walls: [
        {
          id: "w-1",
          assetId: "a.png",
          points: [
            { x: 0, y: 0 },
            { x: 4, y: 0 },
          ],
          closed: false,
          curved: false,
          thicknessCells: 0.5,
          blocksLight: true,
        },
      ],
      portals: [
        {
          id: "p-1",
          assetId: "d.png",
          kind: "door",
          x: 2,
          y: 0,
          rotationRad: 0,
          widthCells: 1,
          closed: true,
          locked: false,
          blocksLightWhenClosed: true,
        },
        {
          id: "p-2",
          assetId: "w.png",
          kind: "window",
          x: 3,
          y: 0,
          rotationRad: 0,
          widthCells: 1,
          closed: true,
          locked: false,
          blocksLightWhenClosed: false,
        },
      ],
      objects: [
        {
          id: "o-1",
          assetId: "x.png",
          x: 1,
          y: 1,
          widthCells: 1,
          heightCells: 1,
          rotationRad: 0,
          flipX: false,
          flipY: false,
          opacity: 1,
          castsShadow: true,
          locked: false,
          recolor: { ...DEFAULT_RECOLOR },
          zOrder: 1,
        },
      ],
    };
    const wallInfo = describeLayerContents(wallLayer);
    expect(wallInfo.summary).toBe("1 wall, 2 doors/windows, 1 prop");
    expect(wallInfo.tooltip).toContain("(DM-Only)");

    const emptyLayer: MapLayer = {
      id: "empty-1",
      name: "Empty Props",
      kind: "objects",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-ground",
      objects: [],
    };
    expect(describeLayerContents(emptyLayer).summary).toBe("Empty");
  });

  it("generates concise per-floor default names without redundant floor prefixes", () => {
    const doc = createBlankMap("Naming_Test.dcmap");
    // Blank map already has 1 water layer on lvl-ground -> next is "Water 2"
    expect(getNextDefaultLayerName(doc, "water", "lvl-ground")).toBe("Water 2");
    // Blank map has 0 cave layers on lvl-ground -> first is "Caves"
    expect(getNextDefaultLayerName(doc, "caves", "lvl-ground")).toBe("Caves");
    // Blank map has 0 water layers on lvl-roofs -> first is "Water"
    expect(getNextDefaultLayerName(doc, "water", "lvl-roofs")).toBe("Water");
  });

  it("infers accurate short layer names from actual layer contents", () => {
    const swampLayer: MapLayer = {
      id: "w-swamp",
      name: "Water 2",
      kind: "water",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-ground",
      waterRegions: [
        {
          id: "r1",
          kind: "swamp",
          presetId: "murky_swamp",
          points: [
            { x: 0, y: 0 },
            { x: 4, y: 0 },
            { x: 4, y: 4 },
          ],
          deepColorHex: "#1E331A",
          rimColorHex: "#7A9E52",
          opacity: 0.94,
        },
      ],
    };
    expect(suggestLayerNameFromContents(swampLayer)).toBe("Swamp");

    const singleLightLayer: MapLayer = {
      id: "lt-1",
      name: "Lights 2",
      kind: "lights",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      levelId: "lvl-ground",
      lights: [
        {
          id: "l1",
          name: "Campfire Glow",
          x: 5,
          y: 5,
          radiusCells: 4,
          colorHex: "#FFB84D",
          intensity: 0.85,
          castShadows: true,
          coneAngleDeg: 360,
          directionRad: 0,
          flicker: false,
        },
      ],
    };
    expect(suggestLayerNameFromContents(singleLightLayer)).toBe("Campfire Glow");
  });

  it("upgrades legacy verbose built-in layer names without overwriting custom user names", () => {
    expect(
      upgradeLegacyLayerName(
        "hs-layer-lake-water",
        "1F Moonshadow Tarn & Forest Waterfall (Water Studio)",
      ),
    ).toBe("Moonshadow Tarn");
    expect(
      upgradeLegacyLayerName(
        "hs-layer-lake-water",
        "Moonshadow Tarn & Forest Waterfall (Water Studio)",
      ),
    ).toBe("Moonshadow Tarn");
    expect(upgradeLegacyLayerName("hs-layer-lake-water", "My Custom Cove Lake")).toBe(
      "My Custom Cove Lake",
    );
    expect(upgradeLegacyLayerName("layer-terrain", "Terrain Splat")).toBe("Ground Terrain");
    expect(upgradeLegacyLayerName("layer-terrain", "District Streets & Floors")).toBe(
      "Streets & Floors",
    );
  });

  it("keeps every built-in map layer name concise and free of redundant floor prefixes", () => {
    const docs = [
      createBlankMap("Blank.dcmap"),
      createHiddenSloopMap(),
      createLakeYachtMap(),
      createFunicularShowcaseMap(),
    ];
    for (const doc of docs) {
      for (const layer of doc.layers) {
        expect(layer.name.length).toBeLessThanOrEqual(24);
        expect(layer.name).not.toMatch(/^(B\d+|1F|2F|3F|ROOF|Sky \d+\s*·)\s+/);
      }
    }
  });

  it("resolves Onion-Skin reference levels across underground, ground, upper, roof, and sky elevations", () => {
    const doc = createBlankMap("Onion_Test.dcmap");
    doc.levels = [
      { id: "lvl-b1", shortCode: "B1", name: "Cellar", kind: "underground", elevationFt: -14, visible: false },
      { id: "lvl-ground", shortCode: "1F", name: "Ground", kind: "ground", elevationFt: 0, visible: true },
      { id: "lvl-2f", shortCode: "2F", name: "Second", kind: "upper", elevationFt: 14, visible: false },
      { id: "lvl-3f", shortCode: "3F", name: "Third", kind: "upper", elevationFt: 28, visible: false },
      { id: "lvl-roofs", shortCode: "ROOF", name: "Roofs", kind: "roof", elevationFt: 42, visible: false },
      { id: "lvl-sky1", shortCode: "Sky 1", name: "Lower Deck", kind: "sky", elevationFt: 56, visible: false },
      { id: "lvl-sky2", shortCode: "Sky 2", name: "Upper Deck", kind: "sky", elevationFt: 68, visible: false },
    ];

    // B1 looks UP at 1F
    doc.activeLevelId = "lvl-b1";
    let ref = getOnionSkinReferenceLevel(doc)!;
    expect(ref.id).toBe("lvl-ground");
    expect(getOnionSkinDirection(doc.levels[0], ref)).toBe("up");

    // 1F peeks DOWN at B1 when basement exists
    doc.activeLevelId = "lvl-ground";
    ref = getOnionSkinReferenceLevel(doc)!;
    expect(ref.id).toBe("lvl-b1");
    expect(getOnionSkinDirection(doc.levels[1], ref)).toBe("down");

    // 3F looks DOWN at 2F
    doc.activeLevelId = "lvl-3f";
    ref = getOnionSkinReferenceLevel(doc)!;
    expect(ref.id).toBe("lvl-2f");
    expect(getOnionSkinDirection(doc.levels[3], ref)).toBe("down");

    // ROOF looks DOWN at 3F (highest building floor below roof!)
    doc.activeLevelId = "lvl-roofs";
    ref = getOnionSkinReferenceLevel(doc)!;
    expect(ref.id).toBe("lvl-3f");
    expect(getOnionSkinDirection(doc.levels[4], ref)).toBe("down");

    // Sky 1 peeks DOWN at ROOF, Sky 2 looks DOWN at Sky 1
    doc.activeLevelId = "lvl-sky1";
    expect(getOnionSkinReferenceLevel(doc)?.id).toBe("lvl-roofs");
    doc.activeLevelId = "lvl-sky2";
    expect(getOnionSkinReferenceLevel(doc)?.id).toBe("lvl-sky1");

    // Without B1, 1F peeks UP at 2F
    doc.levels = doc.levels.filter((lv) => lv.id !== "lvl-b1");
    doc.activeLevelId = "lvl-ground";
    ref = getOnionSkinReferenceLevel(doc)!;
    expect(ref.id).toBe("lvl-2f");
    expect(getOnionSkinDirection(doc.levels[0], ref)).toBe("up");
  });

  it("summarizes per-floor layer visibility, lock state, and total entities accurately", () => {
    const doc = createBlankMap("Summary_Test.dcmap");
    const objsLayer = doc.layers.find((l) => l.kind === "objects" && l.levelId === "lvl-ground")!;
    objsLayer.objects = [
      {
        id: "p1",
        assetId: "a.png",
        x: 2,
        y: 2,
        widthCells: 1,
        heightCells: 1,
        rotationRad: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        castsShadow: true,
        locked: false,
        recolor: { ...DEFAULT_RECOLOR },
        zOrder: 1,
      },
    ];
    objsLayer.locked = true;
    const sum = summarizeLevel(doc, "lvl-ground");
    expect(sum.layerCount).toBeGreaterThanOrEqual(4);
    expect(sum.totalEntities).toBe(1);
    expect(sum.lockedLayerCount).toBe(1);
    expect(sum.allLocked).toBe(false);
    expect(sum.allVisible).toBe(true);
  });

  it("materializes explicit layerId ownership on legacy World cartography entities while preserving existing valid assignments", () => {
    const doc = createWorldShowcaseMap();
    const w = doc.world!;
    const primaryLabels = doc.layers.find((l) => l.kind === "world_labels")!;
    const primaryTrails = doc.layers.find((l) => l.kind === "world_trails")!;
    const primaryRivers = doc.layers.find((l) => l.kind === "world_rivers")!;
    const primaryRegions = doc.layers.find((l) => l.kind === "world_regions")!;

    // Add a second labels layer and simulate legacy unowned items alongside an explicitly owned item
    const secondLabelsId = "lyr-world-labels-2";
    doc.layers.push({
      id: secondLabelsId,
      name: "Map Labels 2",
      kind: "world_labels",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: doc.activeLevelId,
    });
    for (const lbl of w.labels) delete lbl.layerId;
    w.labels[0].layerId = secondLabelsId;
    w.labels[1].layerId = "stale-deleted-layer";
    for (const tr of w.trails) delete tr.layerId;
    for (const rv of w.rivers) delete rv.layerId;
    for (const rg of w.regions) delete rg.layerId;

    expect(materializeWorldEntityLayerIds(doc)).toBe(true);
    expect(w.labels[0].layerId).toBe(secondLabelsId);
    expect(w.labels[1].layerId).toBe(primaryLabels.id);
    expect(w.labels.slice(2).every((l) => l.layerId === primaryLabels.id)).toBe(true);
    expect(w.trails.every((t) => t.layerId === primaryTrails.id)).toBe(true);
    expect(w.rivers.every((r) => r.layerId === primaryRivers.id)).toBe(true);
    expect(w.regions.every((rg) => rg.layerId === primaryRegions.id)).toBe(true);
    // Second run is idempotent
    expect(materializeWorldEntityLayerIds(doc)).toBe(false);
  });

  it("computes visual layer drag drop targets with zero own-slot no-op markers and pinned biome clamping", () => {
    // Visual top-to-bottom order (highest Z at index 0, pinned world_biomes at bottom)
    const rows: VisualLayerRowMetric[] = [
      { id: "dm", kind: "dm_notes", levelId: "lvl-world", top: 100, bottom: 130 },
      { id: "labels-2", kind: "world_labels", levelId: "lvl-world", top: 134, bottom: 164 },
      { id: "labels-1", kind: "world_labels", levelId: "lvl-world", top: 168, bottom: 198 },
      { id: "fog", kind: "world_fog", levelId: "lvl-world", top: 202, bottom: 232 },
      { id: "overhead", kind: "objects", levelId: "lvl-world", top: 236, bottom: 266 },
      { id: "biomes", kind: "world_biomes", levelId: "lvl-world", top: 270, bottom: 300 },
    ];

    // Dragging labels-2 inside its own gap (bottom of dm, over itself, or top half of labels-1) => null (no fake gold line!)
    expect(computeVisualLayerDropTarget(rows, "labels-2", 120)).toBeNull();
    expect(computeVisualLayerDropTarget(rows, "labels-2", 149)).toBeNull();
    expect(computeVisualLayerDropTarget(rows, "labels-2", 174)).toBeNull();

    // Dragging labels-2 upward past dm midpoint => drop above dm
    expect(computeVisualLayerDropTarget(rows, "labels-2", 110)).toEqual({
      targetLayerId: "dm",
      placement: "above",
    });

    // Dragging labels-2 downward past labels-1 midpoint (183) => drop below labels-1 (or above fog)
    expect(computeVisualLayerDropTarget(rows, "labels-2", 190)).toEqual({
      targetLayerId: "labels-1",
      placement: "below",
    });
    expect(computeVisualLayerDropTarget(rows, "labels-2", 206)).toEqual({
      targetLayerId: "fog",
      placement: "above",
    });

    // Dragging labels-2 past fog midpoint => below fog / above overhead
    expect(computeVisualLayerDropTarget(rows, "labels-2", 224)).toEqual({
      targetLayerId: "fog",
      placement: "below",
    });

    // Dragging labels-2 below pinned Ground Biomes clamps cleanly to "above" biomes
    expect(computeVisualLayerDropTarget(rows, "labels-2", 315)).toEqual({
      targetLayerId: "biomes",
      placement: "above",
    });

    // Dragging overhead (already directly above biomes) below biomes clamps to its own slot => null!
    expect(computeVisualLayerDropTarget(rows, "overhead", 315)).toBeNull();

    // Dragging overhead upward past fog midpoint => above fog (no dead zone!)
    expect(computeVisualLayerDropTarget(rows, "overhead", 210)).toEqual({
      targetLayerId: "fog",
      placement: "above",
    });

    // Cross-floor drop on a multi-floor list is never suppressed as an own-slot no-op
    const multiFloorRows: VisualLayerRowMetric[] = [
      { id: "f2-a", kind: "objects", levelId: "lvl-2f", top: 100, bottom: 130 },
      { id: "f1-a", kind: "objects", levelId: "lvl-1f", top: 170, bottom: 200 },
      { id: "f1-b", kind: "walls", levelId: "lvl-1f", top: 204, bottom: 234 },
    ];
    expect(computeVisualLayerDropTarget(multiFloorRows, "f1-a", 125)).toEqual({
      targetLayerId: "f2-a",
      placement: "below",
    });
  });

  it("orders Move to Layer targets top-to-bottom matching the Layers panel and updates dynamically when layers move", () => {
    const doc = createFunicularShowcaseMap();
    const initialPathLayers = getMoveTargetLayers(doc, "paths", {
      levelId: "lvl-ground",
      currentLayerId: "layer-paths",
    });
    // Top-to-bottom stack order on Berlin Funicular 1F: Haulage Cables (top) -> Tracks & Conduits -> Retaining Walls (bottom)
    expect(initialPathLayers.map((l) => l.name)).toEqual([
      "Haulage Cables",
      "Tracks & Conduits",
      "Retaining Walls",
    ]);

    // Moving Retaining Walls to the very top of doc.layers immediately moves it to index 0 (top) in the menu!
    const rwIdx = doc.layers.findIndex((l) => l.id === "layer-embankment-cliffs");
    const [rw] = doc.layers.splice(rwIdx, 1);
    doc.layers.push(rw);
    const reorderedPathLayers = getMoveTargetLayers(doc, "paths", {
      levelId: "lvl-ground",
      currentLayerId: "layer-paths",
    });
    expect(reorderedPathLayers.map((l) => l.name)).toEqual([
      "Retaining Walls",
      "Haulage Cables",
      "Tracks & Conduits",
    ]);

    // Locked non-current layers are excluded, while a locked current layer stays included so its checkmark renders
    const hc = doc.layers.find((l) => l.id === "layer-funicular-cables")!;
    hc.locked = true;
    const filteredLocked = getMoveTargetLayers(doc, "paths", {
      levelId: "lvl-ground",
      currentLayerId: "layer-paths",
    });
    expect(filteredLocked.map((l) => l.name)).toEqual(["Retaining Walls", "Tracks & Conduits"]);
  });
});
