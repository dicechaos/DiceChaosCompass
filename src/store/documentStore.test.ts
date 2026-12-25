import { beforeEach, describe, expect, it } from "vitest";
import { useDocumentStore } from "./documentStore";
import { DEFAULT_RECOLOR } from "@/types/map";

describe("documentStore — Per-Tab Undo/Redo, Selection Delete, Checkpoint & Load", () => {
  beforeEach(() => {
    const st = useDocumentStore.getState();
    // Start fresh with a single blank document
    st.newDocument("Tab_A.dcmap", 20, 15);
    const keepId = useDocumentStore.getState().activeDocId;
    const docs = useDocumentStore.getState().documents;
    for (const d of docs) {
      if (d.id !== keepId) {
        useDocumentStore.getState().closeDocument(d.id);
      }
    }
  });

  it("preserves independent undo/redo history across tab switches", () => {
    const st = useDocumentStore.getState();
    const tabAId = st.activeDocId;

    // Add a prop on Tab A
    st.addObjectStamp({
      id: "obj-a1",
      assetId: "objects/ale_barrel.png",
      x: 5,
      y: 5,
      widthCells: 1,
      heightCells: 1,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      castsShadow: true,
      locked: false,
      recolor: { ...DEFAULT_RECOLOR },
      zOrder: 10,
    });
    expect(useDocumentStore.getState().undoStack.length).toBe(1);

    // Create Tab B and add a different prop there
    st.newDocument("Tab_B.dcmap", 20, 15);
    const tabBId = useDocumentStore.getState().activeDocId;
    expect(useDocumentStore.getState().undoStack.length).toBe(0);

    st.addObjectStamp({
      id: "obj-b1",
      assetId: "objects/ale_barrel.png",
      x: 10,
      y: 10,
      widthCells: 2,
      heightCells: 2,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      castsShadow: true,
      locked: false,
      recolor: { ...DEFAULT_RECOLOR },
      zOrder: 10,
    });
    expect(useDocumentStore.getState().undoStack.length).toBe(1);

    // Switch back to Tab A — Tab A's undo stack MUST still have 1 item!
    st.switchDocument(tabAId);
    expect(useDocumentStore.getState().undoStack.length).toBe(1);

    // Undo on Tab A removes obj-a1 without disturbing Tab B!
    st.undo();
    const docA = useDocumentStore.getState().getActiveDoc();
    expect(docA.layers.flatMap((l) => l.objects ?? [])).toHaveLength(0);
    expect(useDocumentStore.getState().redoStack.length).toBe(1);

    // Redo restores obj-a1
    st.redo();
    expect(useDocumentStore.getState().getActiveDoc().layers.flatMap((l) => l.objects ?? [])).toHaveLength(1);

    // Switch back to Tab B — obj-b1 is completely untouched!
    st.switchDocument(tabBId);
    expect(useDocumentStore.getState().getActiveDoc().layers.flatMap((l) => l.objects ?? [])).toHaveLength(1);
    expect(useDocumentStore.getState().undoStack.length).toBe(1);
  });

  it("supports single-step checkpointHistory for live drags/rotations and deleteSelection with Undo", () => {
    const st = useDocumentStore.getState();
    st.addObjectStamp({
      id: "obj-rot",
      assetId: "objects/ale_barrel.png",
      x: 6,
      y: 6,
      widthCells: 2,
      heightCells: 2,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      castsShadow: true,
      locked: false,
      recolor: { ...DEFAULT_RECOLOR },
      zOrder: 10,
    });
    const sel = useDocumentStore.getState().selection!;
    expect(sel.kind).toBe("object");

    // Simulate dragging rotation knob: 1 checkpoint + multiple live updates
    st.checkpointHistory();
    st.updateObjectStamp(sel.layerId, sel.id, { rotationRad: 0.5 }, false);
    st.updateObjectStamp(sel.layerId, sel.id, { rotationRad: 1.57 }, false);

    // Single Undo restores rotation back to 0!
    st.undo();
    const afterUndoRot = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === sel.layerId)
      ?.objects?.find((o) => o.id === sel.id);
    expect(afterUndoRot?.rotationRad).toBeCloseTo(0, 4);

    // Delete selected object -> cleanly removed -> Undo brings it back!
    st.setSelection(sel);
    st.deleteSelection();
    expect(useDocumentStore.getState().selection).toBeNull();
    expect(useDocumentStore.getState().getActiveDoc().layers.flatMap((l) => l.objects ?? [])).toHaveLength(0);

    st.undo();
    expect(useDocumentStore.getState().getActiveDoc().layers.flatMap((l) => l.objects ?? [])).toHaveLength(1);
  });

  it("normalizes older .dcmap JSON files missing levels or recolor fields on load", () => {
    const legacy = JSON.stringify({
      schemaVersion: "1.0.0",
      id: "old-map",
      mode: "battlemap",
      meta: { title: "Legacy.dcmap", author: "Test", createdAt: "2025-01-01", updatedAt: "2025-01-01" },
      canvas: {
        widthCells: 24,
        heightCells: 18,
        ppi: 256,
        baseTerrainAssetId: "terrain/berlin_wet_cobble.png",
        grid: { type: "square", visible: true, colorHex: "#CBD5E1", opacity: 0.14 },
      },
      layers: [
        {
          id: "layer-objects",
          name: "Props",
          kind: "objects",
          visible: true,
          locked: false,
          dmOnly: false,
          opacity: 1,
          blendMode: "normal",
          objects: [{ id: "o1", assetId: "a.png", x: 3, y: 3, widthCells: 1, heightCells: 1, rotationRad: 0, flipX: false, flipY: false, opacity: 1, castsShadow: true, locked: false, zOrder: 1 }],
        },
      ],
      lighting: { enabled: false, activePresetId: "day", ambientColorHex: "#FFFFFF", ambientIntensity: 1, shadowSoftness: 0.5, presets: [] },
    });
    const ok = useDocumentStore.getState().loadDocumentJson(legacy);
    expect(ok).toBe(true);
    const loaded = useDocumentStore.getState().getActiveDoc();
    expect(loaded.levels.length).toBeGreaterThanOrEqual(2);
    expect(loaded.activeLevelId).toBe("lvl-ground");
    expect(loaded.layers[0].objects?.[0].recolor.tintHex).toBeTruthy();
  });

  it("stacks newly stamped assets strictly Above or Below existing overlapping props on the same layer", () => {
    const st = useDocumentStore.getState();
    st.setBrushParams({ stampPlacementOrder: "above" });

    // Place Desk at (8, 8)
    st.addObjectStamp({
      id: "desk",
      assetId: "a.png",
      x: 8,
      y: 8,
      widthCells: 2,
      heightCells: 2,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      castsShadow: true,
      locked: false,
      recolor: { ...DEFAULT_RECOLOR },
      zOrder: 30,
    });

    // Place Lamp ABOVE Desk
    st.addObjectStamp({
      id: "lamp",
      assetId: "b.png",
      x: 8.2,
      y: 8.1,
      widthCells: 0.8,
      heightCells: 0.8,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      castsShadow: true,
      locked: false,
      recolor: { ...DEFAULT_RECOLOR },
      zOrder: 30,
    });

    // Switch to BELOW and slip a Rug underneath BOTH Desk & Lamp!
    st.setBrushParams({ stampPlacementOrder: "below" });
    st.addObjectStamp({
      id: "rug",
      assetId: "c.png",
      x: 8,
      y: 8,
      widthCells: 3,
      heightCells: 3,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      castsShadow: false,
      locked: false,
      recolor: { ...DEFAULT_RECOLOR },
      zOrder: 30,
    });

    const objs = useDocumentStore.getState().getActiveDoc().layers.flatMap((l) => l.objects ?? []);
    const desk = objs.find((o) => o.id === "desk")!;
    const lamp = objs.find((o) => o.id === "lamp")!;
    const rug = objs.find((o) => o.id === "rug")!;
    expect(lamp.zOrder).toBeGreaterThan(desk.zOrder);
    expect(rug.zOrder).toBeLessThan(desk.zOrder);
    expect(rug.zOrder).toBeLessThan(lamp.zOrder);
  });

  it("persists directional slope rotation/shading on terrain strokes and reversible flipSide on embankment paths", () => {
    const st = useDocumentStore.getState();
    st.setBrushParams({ terrainRotationDeg: 135, terrainSlopeShade: 0.65, pathFlipSide: true });
    expect(useDocumentStore.getState().terrainRotationDeg).toBe(135);
    expect(useDocumentStore.getState().terrainSlopeShade).toBeCloseTo(0.65, 3);
    expect(useDocumentStore.getState().pathFlipSide).toBe(true);

    st.addTerrainStroke({
      id: "slope-1",
      assetId: "modular-suite/terrain/slope_urban_terraced_embankment.png",
      shape: "polygon",
      points: [
        { x: 2, y: 2 },
        { x: 8, y: 2 },
        { x: 8, y: 8 },
        { x: 2, y: 8 },
      ],
      radiusCells: 0,
      opacity: 0.95,
      softness: 0,
      rotationDeg: 135,
      slopeShade: 0.65,
    });
    const stroke = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.flatMap((l) => l.terrainStrokes ?? [])
      .find((t) => t.id === "slope-1");
    expect(stroke?.rotationDeg).toBe(135);
    expect(stroke?.slopeShade).toBeCloseTo(0.65, 3);

    st.addPath({
      id: "embank-1",
      assetId: "modular-suite/paths/embankment_urban_masonry.png",
      points: [
        { x: 4, y: 1 },
        { x: 4, y: 12 },
      ],
      widthCells: 4.5,
      curved: true,
      flipSide: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 1,
      blocksScatter: true,
    });
    const pathLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.paths?.some((p) => p.id === "embank-1"))!;
    st.updatePath(pathLayer.id, "embank-1", { flipSide: true }, true);
    const flipped = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === pathLayer.id)
      ?.paths?.find((p) => p.id === "embank-1");
    expect(flipped?.flipSide).toBe(true);

    st.undo();
    const reverted = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === pathLayer.id)
      ?.paths?.find((p) => p.id === "embank-1");
    expect(reverted?.flipSide).toBe(false);
  });

  it("reorders layers via drag-and-drop moveLayerRelative with no-op guard and Undo support", () => {
    const st = useDocumentStore.getState();
    const initialIds = st.getActiveDoc().layers.map((l) => l.id);
    expect(initialIds.length).toBeGreaterThanOrEqual(4);

    const bottomId = initialIds[0];
    const topId = initialIds[initialIds.length - 1];
    const secondId = initialIds[1];

    // No-op: dragging bottom layer right below the 2nd layer (already there!) must not push undo history
    st.moveLayerRelative(bottomId, secondId, "below");
    expect(useDocumentStore.getState().undoStack.length).toBe(0);

    // Drag bottom layer ABOVE top layer -> moves to the very top of render order (end of array)
    st.moveLayerRelative(bottomId, topId, "above");
    const afterAbove = useDocumentStore.getState().getActiveDoc().layers.map((l) => l.id);
    expect(afterAbove[afterAbove.length - 1]).toBe(bottomId);
    expect(useDocumentStore.getState().undoStack.length).toBe(1);

    // Drag top layer BELOW second layer
    st.moveLayerRelative(bottomId, secondId, "below");
    const afterBelow = useDocumentStore.getState().getActiveDoc().layers.map((l) => l.id);
    expect(afterBelow.indexOf(bottomId)).toBe(afterBelow.indexOf(secondId) - 1);

    // Undo restores previous order cleanly
    st.undo();
    expect(useDocumentStore.getState().getActiveDoc().layers.map((l) => l.id)).toEqual(afterAbove);
    st.undo();
    expect(useDocumentStore.getState().getActiveDoc().layers.map((l) => l.id)).toEqual(initialIds);
  });

  it("supports context-aware +Up adding building floors on F levels and unlimited Sky 1, Sky 2, Sky 3, Sky 4 on ROOF/Sky", () => {
    const st = useDocumentStore.getState();
    // Blank map starts on 1F -> addLevelAbove() creates 2F
    st.addLevelAbove();
    let doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.levels.some((l) => l.shortCode === "2F" && l.kind === "upper")).toBe(true);

    // Switch to ROOF -> addLevelAbove() creates Sky 1!
    st.selectLevel("lvl-roofs");
    st.addLevelAbove();
    doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.levels.find((l) => l.id === doc.activeLevelId)?.shortCode).toBe("Sky 1");

    // Still on Sky 1 -> addLevelAbove() creates Sky 2, Sky 3, Sky 4 with no cap!
    st.addLevelAbove();
    st.addLevelAbove();
    st.addLevelAbove();
    doc = useDocumentStore.getState().getActiveDoc();
    const skyCodes = doc.levels
      .filter((l) => l.kind === "sky")
      .sort((a, b) => a.elevationFt - b.elevationFt)
      .map((l) => l.shortCode);
    expect(skyCodes).toEqual(["Sky 1", "Sky 2", "Sky 3", "Sky 4"]);
  });

  it("prompts for a save location on first save, binds file handle, enables auto-save, and writes in-place thereafter", async () => {
    const st = useDocumentStore.getState();
    const docId = st.activeDocId;
    const writes: string[] = [];
    let pickerCalls = 0;
    let shouldCancel = true;

    const fakeHandle = {
      name: "Skyship_Raid.dcmap",
      createWritable: async () => ({
        write: async (data: string | Blob) => {
          writes.push(typeof data === "string" ? data : "");
        },
        close: async () => {},
      }),
    };

    const g = globalThis as unknown as {
      window?: { showSaveFilePicker?: () => Promise<typeof fakeHandle> };
    };
    const prevWindow = g.window;
    g.window = {
      ...(prevWindow ?? {}),
      showSaveFilePicker: async () => {
        pickerCalls++;
        if (shouldCancel) {
          const err = new Error("User cancelled");
          err.name = "AbortError";
          throw err;
        }
        return fakeHandle;
      },
    };

    try {
      // 1. User cancels the save location picker -> nothing saved, autosave stays OFF
      const cancelled = await st.saveDocumentToFile(docId);
      expect(cancelled).toBe(false);
      expect(pickerCalls).toBe(1);
      expect(useDocumentStore.getState().autosaveEnabledByDocId[docId]).toBeFalsy();
      expect(writes.length).toBe(0);

      // 2. User picks Skyship_Raid.dcmap -> writes to file, updates title, enables Auto-Save!
      shouldCancel = false;
      const saved = await st.saveDocumentToFile(docId);
      expect(saved).toBe(true);
      expect(pickerCalls).toBe(2);
      expect(writes.length).toBe(1);
      expect(useDocumentStore.getState().savedFileNameByDocId[docId]).toBe("Skyship_Raid.dcmap");
      expect(useDocumentStore.getState().autosaveEnabledByDocId[docId]).toBe(true);
      expect(useDocumentStore.getState().getActiveDoc().meta.title).toBe("Skyship_Raid.dcmap");

      // 3. Make an edit -> autosaveBoundFiles writes straight to the bound handle WITHOUT re-prompting!
      st.addLevelAbove("sky");
      expect(useDocumentStore.getState().dirtyDocIds[docId]).toBe(true);
      const flushed = await useDocumentStore.getState().autosaveBoundFiles();
      expect(flushed).toBe(1);
      expect(pickerCalls).toBe(2); // No extra picker popup!
      expect(writes.length).toBe(2);
      expect(useDocumentStore.getState().dirtyDocIds[docId]).toBe(false);

      // 4. Explicit Save As re-opens the picker
      await st.saveDocumentToFile(docId, { saveAs: true });
      expect(pickerCalls).toBe(3);
      expect(writes.length).toBe(3);
    } finally {
      g.window = prevWindow;
    }
  });

  it("auto-focuses matching floor layer on setActiveTool without dirtying history, and sculpts water cleanly with paintWaterBrush / eraseWaterBrush", () => {
    const st = useDocumentStore.getState();
    const doc = st.getActiveDoc();
    const lightsLayer = doc.layers.find((l) => l.kind === "lights" && l.levelId === "lvl-ground")!;
    const waterLayer = doc.layers.find((l) => l.kind === "water" && l.levelId === "lvl-ground")!;

    // Newly created map starts on layer-objects cleanly (`dirty === false`)
    expect(useDocumentStore.getState().getActiveDoc().activeLayerId).toBe("layer-objects");
    expect(useDocumentStore.getState().dirty).toBe(false);
    expect(useDocumentStore.getState().undoStack.length).toBe(0);

    // Switching to Water tool focuses the Water layer without marking dirty or pushing undo!
    st.setActiveTool("water");
    expect(useDocumentStore.getState().getActiveDoc().activeLayerId).toBe(waterLayer.id);
    expect(useDocumentStore.getState().dirty).toBe(false);
    expect(useDocumentStore.getState().undoStack.length).toBe(0);

    // Switching from an explicit Lights layer focus -> Water tool also syncs back to Water layer
    st.setActiveLayer(lightsLayer.id);
    expect(useDocumentStore.getState().getActiveDoc().activeLayerId).toBe(lightsLayer.id);
    st.setActiveTool("water");
    expect(useDocumentStore.getState().getActiveDoc().activeLayerId).toBe(waterLayer.id);
    expect(useDocumentStore.getState().undoStack.length).toBe(0);

    // Paint first pond with Lake Brush -> creates 1 clean water body, keeps selection null
    st.setBrushParams({ waterBrushRadiusCells: 2.0, waterOrganicRoughness: 0.1 });
    st.paintWaterBrush([
      { x: 6, y: 8 },
      { x: 9, y: 8 },
    ]);
    expect(useDocumentStore.getState().selection).toBeNull();
    expect(useDocumentStore.getState().undoStack.length).toBe(1);
    let regions = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === waterLayer.id)?.waterRegions ?? [];
    expect(regions.length).toBe(1);

    // Paint overlapping second stroke -> merges cleanly into 1 continuous water body (not 2!)
    st.paintWaterBrush([
      { x: 9, y: 8 },
      { x: 13, y: 8 },
    ]);
    expect(useDocumentStore.getState().selection).toBeNull();
    expect(useDocumentStore.getState().undoStack.length).toBe(2);
    regions = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === waterLayer.id)?.waterRegions ?? [];
    expect(regions.length).toBe(1);

    // Erasing only on dry land returns false and pushes NO empty undo step
    const missedErase = st.eraseWaterBrush([{ x: 2, y: 2 }]);
    expect(missedErase).toBe(false);
    expect(useDocumentStore.getState().undoStack.length).toBe(2);

    // Carve island inside the merged lake -> carves cutout and pushes 1 undo step
    st.setBrushParams({ waterBrushRadiusCells: 0.9 });
    const carved = st.eraseWaterBrush([{ x: 9, y: 8 }]);
    expect(carved).toBe(true);
    expect(useDocumentStore.getState().selection).toBeNull();
    expect(useDocumentStore.getState().undoStack.length).toBe(3);
    regions = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === waterLayer.id)?.waterRegions ?? [];
    expect(regions.length).toBe(1);
    expect(regions[0].cutouts?.length).toBe(1);

    // Single Undo removes the carved island cleanly
    st.undo();
    regions = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === waterLayer.id)?.waterRegions ?? [];
    expect(regions[0].cutouts?.length ?? 0).toBe(0);

    // Layer water mesh & transition settings clamp cleanly and persist
    st.updateLayerWaterSettings(waterLayer.id, { waterMeshEnabled: false, waterBlendRadiusCells: 5.5 }, true);
    let updatedLayer = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === waterLayer.id)!;
    expect(updatedLayer.waterMeshEnabled).toBe(false);
    expect(updatedLayer.waterBlendRadiusCells).toBe(3);

    st.updateLayerWaterSettings(waterLayer.id, { waterMeshEnabled: true, waterBlendRadiusCells: 1.8 }, false);
    updatedLayer = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === waterLayer.id)!;
    expect(updatedLayer.waterMeshEnabled).toBe(true);
    expect(updatedLayer.waterBlendRadiusCells).toBeCloseTo(1.8, 3);
  });

  it("trims layer renames, ignores no-op/empty renames cleanly, and supports Undo", () => {
    const st = useDocumentStore.getState();
    const target = st.getActiveDoc().layers[0];
    const originalName = target.name;

    // Empty or unchanged rename pushes zero undo steps
    st.renameLayer(target.id, "   ");
    expect(useDocumentStore.getState().undoStack.length).toBe(0);
    st.renameLayer(target.id, `  ${originalName}  `);
    expect(useDocumentStore.getState().undoStack.length).toBe(0);

    // Real rename trims whitespace and records 1 undo step
    st.renameLayer(target.id, "  Cove Shoreline  ");
    expect(useDocumentStore.getState().getActiveDoc().layers[0].name).toBe("Cove Shoreline");
    expect(useDocumentStore.getState().undoStack.length).toBe(1);

    // Undo restores the previous name cleanly
    st.undo();
    expect(useDocumentStore.getState().getActiveDoc().layers[0].name).toBe(originalName);
  });

  it("adds, updates, presets, reorders, duplicates, bends, syncs sunlight, and undoes Roof structures cleanly", () => {
    const st = useDocumentStore.getState();

    // Apply Verdigris Copper preset before drawing
    st.applyRoofPreset("verdigris_copper");
    expect(useDocumentStore.getState().activeRoofAssetId).toContain("roof_oxidized_verdigris_copper.png");
    expect(useDocumentStore.getState().roofRidgeCapStyle).toBe("copper");

    // Add two overlapping roofs on the active floor
    st.addRoof({
      id: "rf-main",
      style: "gable",
      assetId: useDocumentStore.getState().activeRoofAssetId,
      points: [
        { x: 6, y: 10 },
        { x: 16, y: 10 },
      ],
      widthCells: 6,
      curved: false,
      flipSlope: false,
      sunAngleDeg: 225,
      slopeShade: 0.55,
      ridgeCapStyle: "copper",
      ridgeCapWidthCells: 0.28,
      eaveTrim: true,
      dropShadow: 0.6,
      shadowDistanceCells: 0.45,
      textureScale: 1,
      weathering: 0.25,
      opacity: 1,
    });
    st.addRoof({
      id: "rf-wing",
      style: "hip",
      assetId: "modular-suite/terrain/roof_terracotta_barrel_tiles.png",
      points: [
        { x: 11, y: 6 },
        { x: 11, y: 14 },
      ],
      widthCells: 4.5,
      curved: false,
      flipSlope: false,
      sunAngleDeg: 135,
      slopeShade: 0.55,
      ridgeCapStyle: "matching",
      ridgeCapWidthCells: 0.28,
      eaveTrim: true,
      dropShadow: 0.6,
      shadowDistanceCells: 0.45,
      textureScale: 1,
      weathering: 0.25,
      opacity: 1,
    });

    const roofLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "roofs")!;
    expect(roofLayer).toBeDefined();
    expect(roofLayer.roofs?.map((r) => r.id)).toEqual(["rf-main", "rf-wing"]);

    // Bring main roof to front so it overlaps wing
    st.reorderRoofInLayer(roofLayer.id, "rf-main", "front");
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === roofLayer.id)
        ?.roofs?.map((r) => r.id),
    ).toEqual(["rf-wing", "rf-main"]);

    // Sync Sun Angle across all roofs
    st.syncSunAngleToAllRoofs(315);
    const synced = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === roofLayer.id)
      ?.roofs!;
    expect(synced.every((r) => r.sunAngleDeg === 315)).toBe(true);

    // Bend selected roof into curve (inserts midpoint & sets curved = true)
    st.setSelection({ kind: "roof", layerId: roofLayer.id, id: "rf-main" });
    st.bendSelectedIntoCurve();
    const curvedRoof = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === roofLayer.id)
      ?.roofs?.find((r) => r.id === "rf-main")!;
    expect(curvedRoof.curved).toBe(true);
    expect(curvedRoof.points.length).toBe(3);

    // Duplicate & delete selected roof + Undo
    st.duplicateSelection();
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === roofLayer.id)?.roofs?.length,
    ).toBe(3);

    st.deleteSelection();
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === roofLayer.id)?.roofs?.length,
    ).toBe(2);

    st.undo();
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === roofLayer.id)?.roofs?.length,
    ).toBe(3);
  });

  it("uses zero-copy structural sharing for hot World/Object updates while keeping Undo/Redo isolated", () => {
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    const beforeDoc = useDocumentStore.getState().getActiveDoc();
    expect(beforeDoc.mode).toBe("world");
    expect(beforeDoc.world).toBeTruthy();

    const firstLabel = beforeDoc.world!.labels[0];
    const origX = firstLabel.x;
    const origLayersRef = beforeDoc.layers;

    // Nudging a world label shares doc.layers reference (zero symbol re-sort/clone!)
    st.updateWorldLabel(firstLabel.id, { x: origX + 0.12 }, true);
    const afterLabelDoc = useDocumentStore.getState().getActiveDoc();
    expect(afterLabelDoc.layers).toBe(origLayersRef);
    expect(afterLabelDoc.world!.labels[0].x).toBeCloseTo(origX + 0.12, 4);
    expect(beforeDoc.world!.labels[0].x).toBeCloseTo(origX, 4);

    // Dragging an object shares doc.world reference (zero heightmap/river/label clone!)
    const objLayer = afterLabelDoc.layers.find((l) => (l.objects?.length ?? 0) > 0)!;
    const firstObj = objLayer.objects![0];
    const origObjX = firstObj.x;
    const worldRefBeforeObj = afterLabelDoc.world;
    st.updateObjectStamp(objLayer.id, firstObj.id, { x: origObjX + 0.25 }, true);
    const afterObjDoc = useDocumentStore.getState().getActiveDoc();
    expect(afterObjDoc.world).toBe(worldRefBeforeObj);
    expect(afterObjDoc.layers.find((l) => l.id === objLayer.id)!.objects![0].x).toBeCloseTo(
      origObjX + 0.25,
      4,
    );

    // Undo cleanly restores both steps without corrupting history snapshots
    st.undo();
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === objLayer.id)!.objects![0].x,
    ).toBeCloseTo(origObjX, 4);
    st.undo();
    expect(useDocumentStore.getState().getActiveDoc().world!.labels[0].x).toBeCloseTo(origX, 4);
    st.redo();
    expect(useDocumentStore.getState().getActiveDoc().world!.labels[0].x).toBeCloseTo(origX + 0.12, 4);
  });

  it("enforces floor-band layer ordering, cross-floor moveLayerRelative, soloLayer, bulk floor toggles, and level metadata updates", () => {
    const st = useDocumentStore.getState();
    // Safe UX defaults
    expect(st.filterLayersByFloor).toBe(true);
    expect(st.lockLowerFloors).toBe(true);
    expect(st.isolateActiveFloor).toBe(false);

    // Add 2F so we have 1F, 2F, and ROOF
    st.addLevelAbove("upper");
    let doc = useDocumentStore.getState().getActiveDoc();
    const level2f = doc.levels.find((lv) => lv.shortCode === "2F")!;
    expect(level2f).toBeDefined();

    // Switch back to 1F and add a new Props layer -> must insert INSIDE 1F band, NOT above 2F/ROOF!
    st.selectLevel("lvl-ground");
    st.addLayer("objects", "Extra Ground Props", false, "lvl-ground");
    doc = useDocumentStore.getState().getActiveDoc();
    const extraIdx = doc.layers.findIndex((l) => l.name === "Extra Ground Props");
    const first2fIdx = doc.layers.findIndex((l) => l.levelId === level2f.id);
    const roofIdx = doc.layers.findIndex((l) => l.levelId === "lvl-roofs");
    expect(extraIdx).toBeGreaterThanOrEqual(0);
    expect(extraIdx).toBeLessThan(first2fIdx);
    expect(extraIdx).toBeLessThan(roofIdx);

    // Floor-scoped reorderLayer: top layer of 1F must NOT cross into 2F on "up"
    const groundLayers = doc.layers.filter((l) => l.levelId === "lvl-ground");
    const topGroundId = groundLayers[groundLayers.length - 1].id;
    const undoBeforeNoOp = useDocumentStore.getState().undoStack.length;
    st.reorderLayer(topGroundId, "up");
    expect(useDocumentStore.getState().undoStack.length).toBe(undoBeforeNoOp);
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === topGroundId)?.levelId,
    ).toBe("lvl-ground");

    // Cross-floor moveLayerRelative updates levelId and restores cleanly on Undo
    const first2fLayerId = doc.layers.find((l) => l.levelId === level2f.id)!.id;
    const extraLayerId = doc.layers[extraIdx].id;
    st.moveLayerRelative(extraLayerId, first2fLayerId, "above");
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === extraLayerId)?.levelId,
    ).toBe(level2f.id);
    st.undo();
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === extraLayerId)?.levelId,
    ).toBe("lvl-ground");

    // Solo Layer isolates single layer on its floor and restores original visibilities on 2nd call
    doc = useDocumentStore.getState().getActiveDoc();
    const gTerrain = doc.layers.find((l) => l.levelId === "lvl-ground" && l.kind === "terrain")!;
    const gWalls = doc.layers.find((l) => l.levelId === "lvl-ground" && l.kind === "walls")!;
    st.toggleLayerVisible(gWalls.id); // hide walls intentionally before solo
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === gWalls.id)?.visible,
    ).toBe(false);

    st.soloLayer(gTerrain.id);
    expect(useDocumentStore.getState().soloLayerId).toBe(gTerrain.id);
    const soloedGround = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.filter((l) => l.levelId === "lvl-ground");
    expect(soloedGround.filter((l) => l.visible).map((l) => l.id)).toEqual([gTerrain.id]);

    // Second soloLayer restores exact pre-solo visibilities (including gWalls staying hidden!)
    st.soloLayer(gTerrain.id);
    expect(useDocumentStore.getState().soloLayerId).toBeNull();
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === gWalls.id)?.visible,
    ).toBe(false);
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === gTerrain.id)?.visible,
    ).toBe(true);

    // Bulk floor visibility & lock toggles
    st.toggleLevelLayersVisible("lvl-ground"); // some hidden -> shows ALL
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.filter((l) => l.levelId === "lvl-ground")
        .every((l) => l.visible),
    ).toBe(true);
    st.toggleLevelLayersVisible("lvl-ground"); // all visible -> hides ALL
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.filter((l) => l.levelId === "lvl-ground")
        .every((l) => !l.visible),
    ).toBe(true);

    st.toggleLevelLayersLocked("lvl-ground");
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.filter((l) => l.levelId === "lvl-ground")
        .every((l) => l.locked),
    ).toBe(true);
    st.toggleLevelLayersLocked("lvl-ground");
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.filter((l) => l.levelId === "lvl-ground")
        .every((l) => !l.locked),
    ).toBe(true);

    // updateLevelMeta & stepActiveLayer
    st.updateLevelMeta(level2f.id, { name: "Mezzanine Balcony", shortCode: "2M", elevationFt: 16 });
    const updated2f = useDocumentStore.getState().getActiveDoc().levels.find((lv) => lv.id === level2f.id)!;
    expect(updated2f.name).toBe("Mezzanine Balcony");
    expect(updated2f.shortCode).toBe("2M");
    expect(updated2f.elevationFt).toBe(16);

    const gList = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.filter((l) => l.levelId === "lvl-ground");
    st.setActiveLayer(gList[0].id);
    st.stepActiveLayer("up");
    expect(useDocumentStore.getState().getActiveDoc().activeLayerId).toBe(gList[1].id);
    st.stepActiveLayer("down");
    expect(useDocumentStore.getState().getActiveDoc().activeLayerId).toBe(gList[0].id);
  });

  it("supports Wall Tool batch corridors, splitWallAt, breachWallAt, and copyWallsFromLevelBelow with Undo", () => {
    const st = useDocumentStore.getState();
    st.setBrushParams({ wallAutoFillClosed: true });

    // Add a closed Box Room on 1F
    st.addWall({
      id: "w-room-1f",
      assetId: "walls/grunderzeit_brick_wall.png",
      points: [
        { x: 4, y: 4 },
        { x: 10, y: 4 },
        { x: 10, y: 8 },
        { x: 4, y: 8 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.38,
      blocksLight: true,
    });
    const wallLayer1f = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.levelId === "lvl-ground" && l.kind === "walls")!;
    expect(wallLayer1f.walls?.length).toBe(1);

    // Carve a 2.0 sq open breach on the north wall (arcLength = 3)
    const breached = st.breachWallAt(wallLayer1f.id, "w-room-1f", 3, 2.0);
    expect(breached).toBe(true);
    let curWall = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === wallLayer1f.id)
      ?.walls?.[0]!;
    expect(curWall.closed).toBe(false);
    expect(curWall.points[0]).toEqual({ x: 8, y: 4 });

    // Split the open wall cleanly into 2 segments
    const splitOk = st.splitWallAt(wallLayer1f.id, curWall.id, 6);
    expect(splitOk).toBe(true);
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === wallLayer1f.id)?.walls?.length,
    ).toBe(2);

    // Undo restores the breached single wall; second Undo restores the closed room!
    st.undo();
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === wallLayer1f.id)?.walls?.length,
    ).toBe(1);
    st.undo();
    curWall = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === wallLayer1f.id)
      ?.walls?.[0]!;
    expect(curWall.closed).toBe(true);

    // Add 2F and copy wall footprints from 1F in 1 click (idempotent on 2nd call!)
    st.addLevelAbove("upper");
    const copiedCount = st.copyWallsFromLevelBelow();
    expect(copiedCount).toBe(1);
    const copiedAgain = st.copyWallsFromLevelBelow();
    expect(copiedAgain).toBe(0);

    // Corridor atomic batch adds both side walls + auto floor fill in 1 Undo step
    const undoBefore = useDocumentStore.getState().undoStack.length;
    st.addWallsBatch(
      [
        {
          id: "w-c1",
          assetId: "walls/grunderzeit_brick_wall.png",
          points: [
            { x: 12, y: 4 },
            { x: 18, y: 4 },
          ],
          closed: false,
          curved: false,
          thicknessCells: 0.38,
          blocksLight: true,
        },
        {
          id: "w-c2",
          assetId: "walls/grunderzeit_brick_wall.png",
          points: [
            { x: 12, y: 6.5 },
            { x: 18, y: 6.5 },
          ],
          closed: false,
          curved: false,
          thicknessCells: 0.38,
          blocksLight: true,
        },
      ],
      [
        { x: 12, y: 4 },
        { x: 18, y: 4 },
        { x: 18, y: 6.5 },
        { x: 12, y: 6.5 },
      ],
    );
    expect(useDocumentStore.getState().undoStack.length).toBe(undoBefore + 1);
  });

  it("auto-furnishes a walled room via autoFurnishWallRoom and bakes preserving true aspect ratio, flipX, shadows, and layered zOrder", () => {
    const st = useDocumentStore.getState();
    st.addWall({
      id: "w-furnish-room",
      assetId: "walls/grunderzeit_brick_wall.png",
      points: [
        { x: 4, y: 4 },
        { x: 14, y: 4 },
        { x: 14, y: 12 },
        { x: 4, y: 12 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.32,
      blocksLight: true,
    });

    const wallLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "walls")!;
    const ok = st.autoFurnishWallRoom(wallLayer.id, "w-furnish-room", "room-tavern-common");
    expect(ok).toBe(true);

    const sel = useDocumentStore.getState().selection;
    expect(sel?.kind).toBe("scatter");
    const scLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === sel!.layerId)!;
    const zone = scLayer.scatterZones?.find((z) => z.id === sel!.id)!;
    expect(zone.layoutMode).toBe("smart_room");
    expect(zone.sourceWallId).toBe("w-furnish-room");
    expect(zone.placements.length).toBeGreaterThanOrEqual(3);

    // Replace with custom exact-aspect placements to verify bake preserves widthCells/heightCells/zOrder/castsShadow
    st.updateScatterZone(
      sel!.layerId,
      sel!.id,
      {
        name: "Baked Aspect Check",
      },
      false,
      false,
    );
    useDocumentStore.getState().commitDocMutation((d) => {
      const z = d.layers
        .find((l) => l.id === sel!.layerId)
        ?.scatterZones?.find((item) => item.id === sel!.id);
      if (!z) return;
      z.placements = [
        {
          assetId: "objects/ornate_persian_carpet.png",
          x: 9,
          y: 8,
          scale: 1,
          rotationRad: 0,
          flipX: false,
          widthCells: 3.2,
          heightCells: 2.0,
          zOrder: 8,
          castsShadow: false,
          role: "floor_overlay",
        },
        {
          assetId: "modular-suite/props/tavern_clutter/tav_foamy_ale_mug.png",
          x: 9.1,
          y: 8.1,
          scale: 0.8,
          rotationRad: 0.4,
          flipX: true,
          widthCells: 0.42,
          heightCells: 0.42,
          zOrder: 18,
          castsShadow: true,
          role: "surface_clutter",
        },
      ];
    }, false);

    const bakedCount = st.bakeScatterZoneToObjects(sel!.layerId, sel!.id);
    expect(bakedCount).toBe(2);

    const objLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.kind === "objects")!;
    const bakedRug = objLayer.objects!.find((o) => o.assetId === "objects/ornate_persian_carpet.png")!;
    const bakedMug = objLayer.objects!.find(
      (o) => o.assetId === "modular-suite/props/tavern_clutter/tav_foamy_ale_mug.png",
    )!;
    expect(bakedRug.widthCells).toBeCloseTo(3.2, 2);
    expect(bakedRug.heightCells).toBeCloseTo(2.0, 2);
    expect(bakedRug.castsShadow).toBe(false);
    expect(bakedMug.widthCells).toBeCloseTo(0.42, 2);
    expect(bakedMug.flipX).toBe(true);
    expect(bakedRug.zOrder).toBeLessThan(bakedMug.zOrder);
  });

  it("aborts commitDocMutation cleanly when mutator returns false without dirtying or altering undo/redo stacks", () => {
    const st = useDocumentStore.getState();
    const initialDoc = st.getActiveDoc();
    expect(st.dirty).toBe(false);
    expect(st.undoStack.length).toBe(0);

    // Returning false aborts commit: returns false, doc reference unchanged, dirty stays false, undo stays empty
    const aborted = st.commitDocMutation((d) => {
      d.meta.title = "Should Not Commit";
      return false;
    });
    expect(aborted).toBe(false);
    expect(useDocumentStore.getState().getActiveDoc()).toBe(initialDoc);
    expect(useDocumentStore.getState().dirty).toBe(false);
    expect(useDocumentStore.getState().undoStack.length).toBe(0);

    // Real commit followed by undo populates redoStack; subsequent aborted commit & 0-op clears must preserve redoStack!
    const committed = st.commitDocMutation((d) => {
      d.meta.title = "Committed Edit";
    });
    expect(committed).toBe(true);
    expect(useDocumentStore.getState().undoStack.length).toBe(1);
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().undoStack.length).toBe(0);
    expect(useDocumentStore.getState().redoStack.length).toBe(1);

    // Aborted commit, 0-op clearTerrainLayer, 0-op clearTerrainFloor, 0-op clearCaveLayer, and 0-op reseedAllRoomsOnFloor
    expect(useDocumentStore.getState().commitDocMutation(() => false)).toBe(false);
    expect(useDocumentStore.getState().clearTerrainLayer()).toBe(0);
    expect(useDocumentStore.getState().clearTerrainFloor()).toBe(0);
    useDocumentStore.getState().clearCaveLayer();
    expect(useDocumentStore.getState().reseedAllRoomsOnFloor()).toBe(0);
    expect(useDocumentStore.getState().autoNumberFloorDmNotes()).toBe(0);

    // Undo and Redo stacks are completely untouched!
    expect(useDocumentStore.getState().undoStack.length).toBe(0);
    expect(useDocumentStore.getState().redoStack.length).toBe(1);
  });

  it("preserves live edits and undoStack if restoreAutosavedSession runs again (HMR remount) and notifies on empty interactive Undo", () => {
    const storeMap = new Map<string, string>();
    const prevStorage = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => storeMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storeMap.set(k, v);
        },
        removeItem: (k: string) => {
          storeMap.delete(k);
        },
        clear: () => storeMap.clear(),
      },
    });

    try {
      const st = useDocumentStore.getState();

      // Empty interactive undo pushes an informative toast instead of silent inaction
      st.undo({ notifyIfEmpty: true });
      expect(
        useDocumentStore.getState().toasts.some((t) => t.message === "Nothing to undo"),
      ).toBe(true);

      // Perform a Rect fill terrain stroke and autosave the session
      st.addTerrainStroke({
        id: "trect-hmr-guard",
        assetId: "terrain/berlin_wet_cobble.png",
        points: [
          { x: 1, y: 1 },
          { x: 5, y: 1 },
          { x: 5, y: 5 },
          { x: 1, y: 5 },
        ],
        radiusCells: 0,
        opacity: 1,
        softness: 0,
        shape: "polygon",
      });
      expect(useDocumentStore.getState().undoStack.length).toBe(1);
      expect(st.autosaveSession(true)).toBe(true);

      // Simulate an <App /> remount under Vite HMR calling restoreAutosavedSession()
      expect(st.restoreAutosavedSession()).toBe(false);

      // Undo history MUST still be intact and undo the Rect fill cleanly!
      expect(useDocumentStore.getState().undoStack.length).toBe(1);
      st.undo();
      const terrainStrokes = useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.flatMap((l) => l.terrainStrokes ?? []);
      expect(terrainStrokes.some((s) => s.id === "trect-hmr-guard")).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: prevStorage,
      });
    }
  });

  it("moves Lines / Paths between paths layers, to a new paths layer, across floors, and reorders stack order with full Undo/Redo safety", () => {
    const st = useDocumentStore.getState();

    // Add two paths on the default 1F paths layer
    st.addPath({
      id: "path-alpha",
      assetId: "paths/steel_haul_cable.png",
      points: [
        { x: 2, y: 2 },
        { x: 8, y: 2 },
      ],
      widthCells: 0.6,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 1,
      blocksScatter: false,
    });
    st.addPath({
      id: "path-beta",
      assetId: "paths/steel_haul_cable.png",
      points: [
        { x: 2, y: 5 },
        { x: 8, y: 5 },
      ],
      widthCells: 0.6,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 1,
      blocksScatter: false,
    });

    let doc = useDocumentStore.getState().getActiveDoc();
    const srcLayer = doc.layers.find((l) => l.kind === "paths" && l.levelId === "lvl-ground")!;
    expect(srcLayer.paths?.map((p) => p.id)).toEqual(["path-alpha", "path-beta"]);

    // 1. Reorder within layer: path-beta is currently selected at top (index 1) -> Send to Back -> Undo -> Redo
    expect(useDocumentStore.getState().selection).toEqual({
      kind: "path",
      layerId: srcLayer.id,
      id: "path-beta",
    });
    st.reorderSelectedPath("back");
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === srcLayer.id)?.paths?.map((p) => p.id),
    ).toEqual(["path-beta", "path-alpha"]);

    // Step forward brings path-beta back to top; duplicate "front" is a no-op with zero spurious undo entries
    st.reorderSelectedPath("stepFwd");
    expect(
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === srcLayer.id)?.paths?.map((p) => p.id),
    ).toEqual(["path-alpha", "path-beta"]);
    const undoBeforeNoOp = useDocumentStore.getState().undoStack.length;
    st.reorderSelectedPath("front");
    expect(useDocumentStore.getState().undoStack.length).toBe(undoBeforeNoOp);

    // 2. Add a second paths layer on 1F and move path-beta onto it via moveSelectionToLayer
    st.addLayer("paths", "Overhead Cables", false, "lvl-ground");
    doc = useDocumentStore.getState().getActiveDoc();
    const dstLayer = doc.layers.find((l) => l.name === "Overhead Cables")!;
    const objLayer = doc.layers.find((l) => l.kind === "objects" && l.levelId === "lvl-ground")!;

    // Guard: non-paths target layer must no-op without mutating selection or pushing undo history
    const undoBeforeGuard = useDocumentStore.getState().undoStack.length;
    st.moveSelectionToLayer(objLayer.id);
    expect(useDocumentStore.getState().selection?.layerId).toBe(srcLayer.id);
    expect(useDocumentStore.getState().undoStack.length).toBe(undoBeforeGuard);

    // Guard: locked destination layer must no-op
    st.toggleLayerLocked(dstLayer.id);
    const undoBeforeLocked = useDocumentStore.getState().undoStack.length;
    st.moveSelectionToLayer(dstLayer.id);
    expect(useDocumentStore.getState().selection?.layerId).toBe(srcLayer.id);
    expect(useDocumentStore.getState().undoStack.length).toBe(undoBeforeLocked);
    st.toggleLayerLocked(dstLayer.id);

    // Actual move to unlocked paths layer succeeds, updates selection.layerId, and undoes/redoes cleanly
    st.moveSelectionToLayer(dstLayer.id);
    doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.layers.find((l) => l.id === srcLayer.id)?.paths?.map((p) => p.id)).toEqual(["path-alpha"]);
    expect(doc.layers.find((l) => l.id === dstLayer.id)?.paths?.map((p) => p.id)).toEqual(["path-beta"]);
    expect(useDocumentStore.getState().selection).toEqual({
      kind: "path",
      layerId: dstLayer.id,
      id: "path-beta",
    });

    st.undo();
    doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.layers.find((l) => l.id === srcLayer.id)?.paths?.map((p) => p.id)).toEqual([
      "path-alpha",
      "path-beta",
    ]);
    expect(doc.layers.find((l) => l.id === dstLayer.id)?.paths ?? []).toEqual([]);

    st.redo();
    doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.layers.find((l) => l.id === dstLayer.id)?.paths?.map((p) => p.id)).toEqual(["path-beta"]);

    // 3. Atomic "+ Move to New Lines Layer": creates new paths layer, moves path, and 1 Undo removes both
    st.setSelection({ kind: "path", layerId: dstLayer.id, id: "path-beta" });
    const layerCountBeforeNew = useDocumentStore.getState().getActiveDoc().layers.length;
    st.moveSelectedPathToNewLayer();
    doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.layers.length).toBe(layerCountBeforeNew + 1);
    const createdLayerId = useDocumentStore.getState().selection!.layerId;
    expect(createdLayerId).not.toBe(dstLayer.id);
    const createdLayer = doc.layers.find((l) => l.id === createdLayerId)!;
    expect(createdLayer.kind).toBe("paths");
    expect(createdLayer.levelId).toBe("lvl-ground");
    expect(createdLayer.paths?.map((p) => p.id)).toEqual(["path-beta"]);
    expect(doc.layers.find((l) => l.id === dstLayer.id)?.paths ?? []).toEqual([]);

    st.undo();
    doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.layers.length).toBe(layerCountBeforeNew);
    expect(doc.layers.some((l) => l.id === createdLayerId)).toBe(false);
    expect(doc.layers.find((l) => l.id === dstLayer.id)?.paths?.map((p) => p.id)).toEqual(["path-beta"]);

    // 4. Cross-floor movePathToLevel auto-creates a paths layer on 2F if needed and updates selection
    st.addLevelAbove("upper");
    doc = useDocumentStore.getState().getActiveDoc();
    const level2f = doc.levels.find((lv) => lv.shortCode === "2F")!;
    st.setSelection({ kind: "path", layerId: dstLayer.id, id: "path-beta" });
    st.movePathToLevel(dstLayer.id, "path-beta", level2f.id);
    doc = useDocumentStore.getState().getActiveDoc();
    const selAfterFloor = useDocumentStore.getState().selection!;
    const layerOn2f = doc.layers.find((l) => l.id === selAfterFloor.layerId)!;
    expect(layerOn2f.kind).toBe("paths");
    expect(layerOn2f.levelId).toBe(level2f.id);
    expect(layerOn2f.paths?.map((p) => p.id)).toEqual(["path-beta"]);
    expect(doc.layers.find((l) => l.id === dstLayer.id)?.paths ?? []).toEqual([]);

    // 5. Deleting a layer pushes a clear Ctrl+Z undo-reminder toast and restores cleanly on Undo
    st.deleteLayer(dstLayer.id);
    expect(useDocumentStore.getState().getActiveDoc().layers.some((l) => l.id === dstLayer.id)).toBe(false);
    expect(
      useDocumentStore.getState().toasts.some((t) => t.message === `Deleted layer "Overhead Cables" · Ctrl+Z to undo`),
    ).toBe(true);
    st.undo();
    expect(useDocumentStore.getState().getActiveDoc().layers.some((l) => l.id === dstLayer.id)).toBe(true);
  });

  it("marks document dirty on undo and redo after saving so unsaved-changes close guards trigger reliably", () => {
    const st = useDocumentStore.getState();
    st.newDocument("Dirty_Undo_Check.dcmap", 24, 16);
    const docId = useDocumentStore.getState().activeDocId;

    // Make one recorded edit
    st.addWall({
      id: "w-dirty-check",
      assetId: "walls/grunderzeit_brick_wall.png",
      points: [
        { x: 2, y: 2 },
        { x: 8, y: 2 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.25,
      blocksLight: true,
    });
    expect(useDocumentStore.getState().dirtyDocIds[docId]).toBe(true);

    // Simulate clean saved state
    useDocumentStore.setState((s) => ({
      dirtyDocIds: { ...s.dirtyDocIds, [docId]: false },
      dirty: false,
    }));
    expect(useDocumentStore.getState().dirtyDocIds[docId]).toBe(false);

    // Undo diverges from saved disk state -> MUST become dirty again!
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().dirtyDocIds[docId]).toBe(true);
    expect(useDocumentStore.getState().dirty).toBe(true);

    // Simulate saved again, then Redo -> MUST become dirty again!
    useDocumentStore.setState((s) => ({
      dirtyDocIds: { ...s.dirtyDocIds, [docId]: false },
      dirty: false,
    }));
    useDocumentStore.getState().redo();
    expect(useDocumentStore.getState().dirtyDocIds[docId]).toBe(true);
    expect(useDocumentStore.getState().dirty).toBe(true);
  });

  it("coerces legacy level kind 'basement' to schema-valid 'underground' on document load", () => {
    const st = useDocumentStore.getState();
    st.newDocument("LegacyBasement.dcmap", 20, 16);
    const base = structuredClone(useDocumentStore.getState().getActiveDoc());
    const legacyRaw = {
      ...base,
      id: "doc-legacy-basement-test",
      levels: [
        {
          id: "lv-b1",
          shortCode: "B1",
          name: "Old Cellar",
          kind: "basement",
          elevationFt: -12,
          visible: false,
        },
        ...base.levels,
      ],
    };
    const ok = useDocumentStore.getState().loadDocumentJson(JSON.stringify(legacyRaw));
    expect(ok).toBe(true);
    const loaded = useDocumentStore.getState().getActiveDoc();
    expect(loaded.levels.find((l) => l.id === "lv-b1")?.kind).toBe("underground");
  });
});
