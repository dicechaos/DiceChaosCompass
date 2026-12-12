import { beforeEach, describe, expect, it } from "vitest";
import { createTrofraderraWorldMap } from "@/data/trofraderraWorldMap";
import {
  describeLayerContents,
  getPrimaryWorldLabelsLayerId,
  listWorldOverlaysForLayer,
  materializeWorldEntityLayerIds,
  resolveWorldOverlayLayerId,
} from "@/engine/layerMeta";
import { describeSelection } from "@/engine/selectionInfo";
import {
  areScaleBarAndLegendPaired,
  computeScaleBarTotalUnits,
  getWorldCompassBoundsCells,
  getWorldLegendBoundsCells,
  getWorldScaleBarBoundsCells,
  hitTestWorldOverlay,
  solveMilesPerCellForTargetTotal,
} from "@/engine/worldRenderer";
import { useDocumentStore } from "@/store/documentStore";

describe("World Cartographic Overlays — Direct Selection, Pairing & Calibration", () => {
  it("computes Tro'fraderra default scale bar total distance as 450 mi and round-trips direct calibration", () => {
    const doc = createTrofraderraWorldMap();
    const scaleBar = doc.world!.overlays.scaleBar;

    const initial = computeScaleBarTotalUnits(scaleBar);
    expect(initial.totalUnits).toBe(450);
    expect(initial.unitLabel).toBe("mi");

    // Direct calibration: typing 500 into Bar Max Distance back-solves milesPerCell cleanly
    const mpc500 = solveMilesPerCellForTargetTotal(scaleBar, 500);
    expect(computeScaleBarTotalUnits({ ...scaleBar, milesPerCell: mpc500 }).totalUnits).toBe(500);

    // Direct calibration in km and leagues
    const kmBar = { ...scaleBar, unit: "km" as const, segments: 4, scale: 1.25 };
    const mpcKm = solveMilesPerCellForTargetTotal(kmBar, 600);
    expect(computeScaleBarTotalUnits({ ...kmBar, milesPerCell: mpcKm }).totalUnits).toBe(600);

    const leagueBar = { ...scaleBar, unit: "leagues" as const, segments: 2, scale: 0.75 };
    const mpcLeagues = solveMilesPerCellForTargetTotal(leagueBar, 120);
    expect(computeScaleBarTotalUnits({ ...leagueBar, milesPerCell: mpcLeagues }).totalUnits).toBe(
      120,
    );
  });

  it("computes accurate cell-space bounds for Scale Bar, Travel Legend, and Compass Rose and honors scale", () => {
    const doc = createTrofraderraWorldMap();
    const world = {
      ...doc.world!,
      overlays: {
        ...doc.world!.overlays,
        scaleBar: { ...doc.world!.overlays.scaleBar, scale: 1 },
        legend: { ...doc.world!.overlays.legend!, scale: 1 },
        compass: { ...doc.world!.overlays.compass, visible: true, scale: 1 },
      },
    };

    const sb1 = getWorldScaleBarBoundsCells(world);
    const lg1 = getWorldLegendBoundsCells(world);
    const cp1 = getWorldCompassBoundsCells(world);

    expect(sb1).not.toBeNull();
    expect(lg1).not.toBeNull();
    expect(cp1).not.toBeNull();
    expect(sb1!.w).toBeGreaterThan(4);
    expect(sb1!.h).toBeGreaterThan(0.5);
    expect(lg1!.w).toBeGreaterThan(5);
    expect(lg1!.h).toBeGreaterThan(1.5);
    expect(cp1!.w).toBeGreaterThan(2);

    // Scaling by 1.5x enlarges bounds proportionally
    const scaledWorld = {
      ...world,
      overlays: {
        ...world.overlays,
        scaleBar: { ...world.overlays.scaleBar, scale: 1.5 },
        legend: { ...world.overlays.legend!, scale: 1.5 },
        compass: { ...world.overlays.compass, scale: world.overlays.compass.scale * 1.5 },
      },
    };
    const sb15 = getWorldScaleBarBoundsCells(scaledWorld)!;
    const lg15 = getWorldLegendBoundsCells(scaledWorld)!;
    const cp15 = getWorldCompassBoundsCells(scaledWorld)!;

    expect(sb15.w).toBeCloseTo(sb1!.w * 1.5, 4);
    expect(lg15.w).toBeCloseTo(lg1!.w * 1.5, 4);
    expect(lg15.h).toBeCloseTo(lg1!.h * 1.5, 4);
    expect(cp15.w).toBeCloseTo(cp1!.w * 1.5, 4);

    // Hidden overlays return null bounds
    const hiddenWorld = {
      ...world,
      overlays: {
        ...world.overlays,
        scaleBar: { ...world.overlays.scaleBar, visible: false },
        legend: { ...world.overlays.legend!, visible: false },
        compass: { ...world.overlays.compass, visible: false },
      },
    };
    expect(getWorldScaleBarBoundsCells(hiddenWorld)).toBeNull();
    expect(getWorldLegendBoundsCells(hiddenWorld)).toBeNull();
    expect(getWorldCompassBoundsCells(hiddenWorld)).toBeNull();
  });

  it("detects paired Scale Bar + Travel Legend cartouche proximity accurately", () => {
    const doc = createTrofraderraWorldMap();
    const world = doc.world!;

    // Tro'fraderra stacks Scale Bar directly above Travel Legend in SW corner
    expect(areScaleBarAndLegendPaired(world)).toBe(true);

    // Dragging the legend far away unpairs them automatically
    const separated = {
      ...world,
      overlays: {
        ...world.overlays,
        legend: { ...world.overlays.legend!, x: world.overlays.scaleBar.x + 12 },
      },
    };
    expect(areScaleBarAndLegendPaired(separated)).toBe(false);

    // Hiding either breaks pairing
    const hiddenLegend = {
      ...world,
      overlays: {
        ...world.overlays,
        legend: { ...world.overlays.legend!, visible: false },
      },
    };
    expect(areScaleBarAndLegendPaired(hiddenLegend)).toBe(false);
  });

  it("hit-tests Legend, Scale Bar, and Compass Rose accurately and respects priority order & allowedKinds", () => {
    const doc = createTrofraderraWorldMap();
    const world = {
      ...doc.world!,
      overlays: {
        ...doc.world!.overlays,
        compass: { ...doc.world!.overlays.compass, visible: true, x: 40, y: 6 },
      },
    };
    const sb = getWorldScaleBarBoundsCells(world)!;
    const lg = getWorldLegendBoundsCells(world)!;
    const cp = getWorldCompassBoundsCells(world)!;

    expect(hitTestWorldOverlay({ x: lg.cx, y: lg.cy }, world)).toBe("legend");
    expect(hitTestWorldOverlay({ x: sb.cx, y: sb.cy }, world)).toBe("scaleBar");
    expect(hitTestWorldOverlay({ x: cp.cx, y: cp.cy }, world)).toBe("compass");
    expect(hitTestWorldOverlay({ x: 25, y: 15 }, world)).toBeNull();

    // Respects allowedKinds (for layer-aware filtering when a layer is locked/hidden)
    expect(
      hitTestWorldOverlay({ x: lg.cx, y: lg.cy }, world, null, new Set(["scaleBar"])),
    ).toBeNull();
    expect(
      hitTestWorldOverlay({ x: sb.cx, y: sb.cy }, world, null, new Set(["scaleBar"])),
    ).toBe("scaleBar");

    // When overlapping at exact same point, priority order is legend > scaleBar > compass
    const stacked = {
      ...world,
      overlays: {
        ...world.overlays,
        compass: { ...world.overlays.compass, visible: true, x: 20, y: 15 },
        scaleBar: { ...world.overlays.scaleBar, x: 20, y: 15 },
        legend: { ...world.overlays.legend!, x: 20, y: 15 },
      },
    };
    expect(hitTestWorldOverlay({ x: 20, y: 15 }, stacked)).toBe("legend");
    expect(
      hitTestWorldOverlay(
        { x: 20, y: 15 },
        {
          ...stacked,
          overlays: { ...stacked.overlays, legend: { ...stacked.overlays.legend!, visible: false } },
        },
      ),
    ).toBe("scaleBar");
    expect(
      hitTestWorldOverlay(
        { x: 20, y: 15 },
        {
          ...stacked,
          overlays: {
            ...stacked.overlays,
            legend: { ...stacked.overlays.legend!, visible: false },
            scaleBar: { ...stacked.overlays.scaleBar, visible: false },
          },
        },
      ),
    ).toBe("compass");
  });

  it("binds overlays onto Map Labels (world_labels) by default and reports real layerName in Selection Pill & layer tooltip", () => {
    const base = createTrofraderraWorldMap();
    const doc = {
      ...base,
      world: {
        ...base.world!,
        overlays: {
          ...base.world!.overlays,
          compass: { ...base.world!.overlays.compass, visible: true },
        },
      },
    };
    const labelsLayerId = getPrimaryWorldLabelsLayerId(doc, doc.activeLevelId)!;
    const labelsLayer = doc.layers.find((l) => l.id === labelsLayerId)!;

    expect(resolveWorldOverlayLayerId(doc, doc.world.overlays.scaleBar)).toBe(labelsLayerId);
    expect(resolveWorldOverlayLayerId(doc, doc.world.overlays.legend)).toBe(labelsLayerId);
    expect(resolveWorldOverlayLayerId(doc, doc.world.overlays.compass)).toBe(labelsLayerId);
    // Invalid/deleted layerId falls back cleanly to primary Map Labels layer
    expect(resolveWorldOverlayLayerId(doc, { layerId: "non-existent-layer" })).toBe(labelsLayerId);

    const listed = listWorldOverlaysForLayer(doc, labelsLayer, false);
    expect(listed).toEqual(["scaleBar", "legend", "compass"]);

    const contents = describeLayerContents(labelsLayer, doc);
    expect(contents.summary).toContain("Scale Bar");
    expect(contents.summary).toContain("Travel Legend");
    expect(contents.summary).toContain("Compass Rose");

    // Selection Info resolves real owning layer name ("Map Labels"), not phantom "Atlas Ornaments"
    const sbInfo = describeSelection(
      doc,
      { kind: "world_overlay", layerId: labelsLayerId, id: "scaleBar" },
      new Map(),
    );
    expect(sbInfo?.typeLabel).toBe("Scale Bar");
    expect(sbInfo?.name).toContain("450");
    expect(sbInfo?.layerName).toBe(labelsLayer.name);

    const lgInfo = describeSelection(
      doc,
      { kind: "world_overlay", layerId: labelsLayerId, id: "legend" },
      new Map(),
    );
    expect(lgInfo?.typeLabel).toBe("Travel Legend");
    expect(lgInfo?.name).toBe("Travel Legend Box");
    expect(lgInfo?.subtitle).toContain("5 travel rows");
    expect(lgInfo?.layerName).toBe(labelsLayer.name);

    const cpInfo = describeSelection(
      doc,
      { kind: "world_overlay", layerId: labelsLayerId, id: "compass" },
      new Map(),
    );
    expect(cpInfo?.typeLabel).toBe("Compass Rose");
    expect(cpInfo?.layerName).toBe(labelsLayer.name);
  });

  it("materializes explicit overlay layerIds before sibling layer creation", () => {
    const doc = createTrofraderraWorldMap();
    const primaryId = getPrimaryWorldLabelsLayerId(doc, doc.activeLevelId)!;
    // Strip explicit layerIds to simulate legacy file
    doc.world!.overlays.scaleBar.layerId = undefined;
    doc.world!.overlays.legend!.layerId = undefined;
    doc.world!.overlays.compass.layerId = undefined;

    const changed = materializeWorldEntityLayerIds(doc, "world_labels", doc.activeLevelId);
    expect(changed).toBe(true);
    expect(doc.world!.overlays.scaleBar.layerId).toBe(primaryId);
    expect(doc.world!.overlays.legend!.layerId).toBe(primaryId);
    expect(doc.world!.overlays.compass.layerId).toBe(primaryId);
  });

  describe("Store integration — Layer Moves, Lock/Hide Selection Clear, Safe Delete & Undo", () => {
    beforeEach(() => {
      const base = createTrofraderraWorldMap();
      const trof = {
        ...base,
        world: {
          ...base.world!,
          overlays: {
            ...base.world!.overlays,
            compass: { ...base.world!.overlays.compass, visible: true },
          },
        },
      };
      useDocumentStore.setState((s) => ({
        ...s,
        documents: [trof],
        activeDocId: trof.id,
        selection: null,
        worldOverlayLinkPair: true,
        historyByDocId: { [trof.id]: { undo: [], redo: [] } },
        undoStack: [],
        redoStack: [],
      }));
    });

    it("hides selected Travel Legend on Delete and restores it via Undo", () => {
      const st = useDocumentStore.getState();
      const labelsId = getPrimaryWorldLabelsLayerId(st.getActiveDoc())!;
      expect(st.worldOverlayLinkPair).toBe(true);
      st.setWorldOverlayLinkPair(false);
      expect(useDocumentStore.getState().worldOverlayLinkPair).toBe(false);
      st.setWorldOverlayLinkPair(true);

      st.setSelection({ kind: "world_overlay", layerId: labelsId, id: "legend" });
      useDocumentStore.getState().deleteSelection();

      const afterDelete = useDocumentStore.getState();
      expect(afterDelete.selection).toBeNull();
      expect(afterDelete.getActiveDoc().world?.overlays.legend?.visible).toBe(false);

      afterDelete.undo();
      expect(useDocumentStore.getState().getActiveDoc().world?.overlays.legend?.visible).toBe(true);
    });

    it("hides selected Scale Bar and Compass Rose on Delete and restores via Undo", () => {
      const st = useDocumentStore.getState();
      const labelsId = getPrimaryWorldLabelsLayerId(st.getActiveDoc())!;
      st.setSelection({ kind: "world_overlay", layerId: labelsId, id: "scaleBar" });
      useDocumentStore.getState().deleteSelection();
      expect(useDocumentStore.getState().getActiveDoc().world?.overlays.scaleBar.visible).toBe(
        false,
      );
      useDocumentStore.getState().undo();
      expect(useDocumentStore.getState().getActiveDoc().world?.overlays.scaleBar.visible).toBe(
        true,
      );

      useDocumentStore
        .getState()
        .setSelection({ kind: "world_overlay", layerId: labelsId, id: "compass" });
      useDocumentStore.getState().deleteSelection();
      expect(useDocumentStore.getState().getActiveDoc().world?.overlays.compass.visible).toBe(
        false,
      );
      useDocumentStore.getState().undo();
      expect(useDocumentStore.getState().getActiveDoc().world?.overlays.compass.visible).toBe(true);
    });

    it("clears selected overlay when its owning Map Labels layer is locked or hidden, and unhides layer when overlay is turned on", () => {
      const st = useDocumentStore.getState();
      const labelsId = getPrimaryWorldLabelsLayerId(st.getActiveDoc())!;

      // Locking Map Labels clears active overlay selection
      st.setSelection({ kind: "world_overlay", layerId: labelsId, id: "scaleBar" });
      useDocumentStore.getState().toggleLayerLocked(labelsId);
      expect(useDocumentStore.getState().selection).toBeNull();
      useDocumentStore.getState().toggleLayerLocked(labelsId);

      // Hiding Map Labels clears active overlay selection
      useDocumentStore.getState().setSelection({ kind: "world_overlay", layerId: labelsId, id: "legend" });
      useDocumentStore.getState().toggleLayerVisible(labelsId);
      expect(useDocumentStore.getState().selection).toBeNull();
      expect(
        useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === labelsId)?.visible,
      ).toBe(false);

      // Turning an ornament visible automatically unhides its owning Map Labels layer
      useDocumentStore.getState().updateWorldOverlays({ scaleBar: { visible: true } }, true);
      expect(
        useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === labelsId)?.visible,
      ).toBe(true);
    });

    it("moves overlay to a new sibling Labels layer and safely re-homes it if that layer is deleted", () => {
      const st = useDocumentStore.getState();
      const origLabelsId = getPrimaryWorldLabelsLayerId(st.getActiveDoc())!;
      st.setSelection({ kind: "world_overlay", layerId: origLabelsId, id: "scaleBar" });

      // Move Scale Bar to a fresh Cartography & Legend layer
      const newLayerId = useDocumentStore.getState().moveWorldOverlayToLayer("scaleBar", "__new__");
      expect(newLayerId).not.toBeNull();
      expect(newLayerId).not.toBe(origLabelsId);

      const afterMove = useDocumentStore.getState();
      const dAfterMove = afterMove.getActiveDoc();
      const newLayer = dAfterMove.layers.find((l) => l.id === newLayerId)!;
      expect(newLayer.name).toBe("Cartography & Legend");
      expect(dAfterMove.world!.overlays.scaleBar.layerId).toBe(newLayerId);
      expect(afterMove.selection?.layerId).toBe(newLayerId);

      // Selection Pill now shows "Cartography & Legend"
      const info = describeSelection(dAfterMove, afterMove.selection, new Map());
      expect(info?.layerName).toBe("Cartography & Legend");

      // Deleting "Cartography & Legend" safely re-homes Scale Bar back to original Map Labels (doesn't lose it!)
      afterMove.deleteLayer(newLayerId!);
      const dAfterDel = useDocumentStore.getState().getActiveDoc();
      expect(dAfterDel.world!.overlays.scaleBar.visible).toBe(true);
      expect(dAfterDel.world!.overlays.scaleBar.layerId).toBe(origLabelsId);

      // Deleting the LAST remaining Map Labels layer hides ornaments cleanly and Ctrl+Z restores them
      useDocumentStore.getState().deleteLayer(origLabelsId);
      const dNoLabels = useDocumentStore.getState().getActiveDoc();
      expect(dNoLabels.world!.overlays.scaleBar.visible).toBe(false);
      expect(dNoLabels.world!.overlays.legend?.visible).toBe(false);
      expect(dNoLabels.world!.overlays.compass.visible).toBe(false);

      useDocumentStore.getState().undo();
      const dRestored = useDocumentStore.getState().getActiveDoc();
      expect(dRestored.world!.overlays.scaleBar.visible).toBe(true);
      expect(dRestored.world!.overlays.legend?.visible).toBe(true);
    });
  });
});
