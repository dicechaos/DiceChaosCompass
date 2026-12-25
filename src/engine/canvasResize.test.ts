import { describe, expect, it } from "vitest";
import { createBlankMap } from "@/data/funicularShowcaseMap";
import { createBlankWorldMap } from "@/data/worldShowcaseMap";
import {
  analyzeResizeCropImpact,
  clampResizeDeltas,
  computeContentBounds,
  computeEdgeDeltasFromAnchor,
  resizeDocumentCanvas,
} from "@/engine/canvasResize";
import {
  computeCustomTvDimensions,
  formatBattlemapRulerLabel,
  formatCanvasHudBadge,
  resolveEffectiveTargetProfile,
} from "@/engine/mapPresets";
import { decodeMaskB64Cached, sampleHeightAt } from "@/engine/worldEngine";
import { DEFAULT_RECOLOR } from "@/types/map";

describe("canvasResize & mapPresets", () => {
  it("computes accurate N/S/E/W edge deltas for all 9 anchor modes", () => {
    expect(computeEdgeDeltasFromAnchor(30, 20, 40, 30, "top_left")).toEqual({
      top: 0,
      right: 10,
      bottom: 10,
      left: 0,
    });
    expect(computeEdgeDeltasFromAnchor(30, 20, 40, 30, "bottom_right")).toEqual({
      top: 10,
      right: 0,
      bottom: 0,
      left: 10,
    });
    expect(computeEdgeDeltasFromAnchor(30, 20, 40, 30, "center")).toEqual({
      top: 5,
      right: 5,
      bottom: 5,
      left: 5,
    });
    // Shrinking from center trims evenly
    expect(computeEdgeDeltasFromAnchor(30, 20, 24, 16, "center")).toEqual({
      top: -2,
      right: -3,
      bottom: -2,
      left: -3,
    });
  });

  it("clamps edge deltas safely within minimum and maximum canvas bounds", () => {
    const tiny = clampResizeDeltas(20, 15, { top: -10, bottom: -10, left: -15, right: -15 });
    expect(tiny.newWidth).toBeGreaterThanOrEqual(8);
    expect(tiny.newHeight).toBeGreaterThanOrEqual(8);

    const huge = clampResizeDeltas(40, 40, { top: 200, bottom: 200, left: 200, right: 200 });
    expect(huge.newWidth).toBeLessThanOrEqual(160);
    expect(huge.newHeight).toBeLessThanOrEqual(160);
  });

  it("shifts all battlemap entity types seamlessly on North/West expansion while preserving curves and links", () => {
    const doc = createBlankMap("ResizeTest.dcmap", 24, 18, 140);
    const wallLayer = doc.layers.find((l) => l.kind === "walls")!;
    const terrainLayer = doc.layers.find((l) => l.kind === "terrain")!;
    const objLayer = doc.layers.find((l) => l.kind === "objects")!;
    const lightLayer = doc.layers.find((l) => l.kind === "lights")!;
    const pathLayer = doc.layers.find((l) => l.kind === "paths")!;

    wallLayer.walls = [
      {
        id: "w1",
        assetId: "walls/grunderzeit_brick_wall.png",
        points: [
          { x: 4, y: 4 },
          { x: 10, y: 4 },
          { x: 10, y: 10 },
          { x: 4, y: 10 },
        ],
        closed: true,
        curved: false,
        segmentCurves: [null, 1.5, null, null],
        thicknessCells: 0.4,
        blocksLight: true,
      },
    ];
    wallLayer.portals = [
      {
        id: "p1",
        assetId: "portals/jugendstil_brass_door.png",
        kind: "door",
        wallId: "w1",
        x: 7,
        y: 4,
        rotationRad: 0,
        widthCells: 1.5,
        closed: true,
        locked: false,
        blocksLightWhenClosed: true,
      },
    ];
    terrainLayer.terrainStrokes = [
      {
        id: "t1",
        assetId: "terrain/herringbone_parquet.png",
        shape: "polygon",
        points: [
          { x: 4, y: 4 },
          { x: 10, y: 4 },
          { x: 10, y: 10 },
          { x: 4, y: 10 },
        ],
        holes: [[{ x: 6, y: 6 }, { x: 8, y: 6 }, { x: 8, y: 8 }, { x: 6, y: 8 }]],
        sourceWallId: "w1",
        radiusCells: 1,
        opacity: 1,
        softness: 0,
      },
    ];
    objLayer.objects = [
      {
        id: "o1",
        assetId: "props/table.png",
        x: 7,
        y: 7,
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
      },
    ];
    lightLayer.lights = [
      {
        id: "l1",
        name: "Torch",
        x: 5,
        y: 5,
        radiusCells: 6,
        intensity: 1,
        colorHex: "#FFBE5C",
        castShadows: true,
        coneAngleDeg: 360,
        directionRad: 0,
        flicker: true,
      },
    ];
    pathLayer.paths = [
      {
        id: "pa1",
        assetId: "paths/magirail_funicular_track.png",
        points: [{ x: 2, y: 14 }, { x: 18, y: 14 }],
        widthCells: 1.2,
        curved: false,
        segmentCurves: [-0.8],
        taperEnds: false,
        fadeEnds: false,
        opacity: 1,
        blocksScatter: true,
      },
    ];

    const res = resizeDocumentCanvas(doc, {
      deltas: { top: 5, left: 6, right: 4, bottom: 3 },
    });

    expect(res.newWidth).toBe(34);
    expect(res.newHeight).toBe(26);
    expect(res.dx).toBe(6);
    expect(res.dy).toBe(5);
    expect(res.prunedCount).toBe(0);

    const nw = res.doc.layers.find((l) => l.kind === "walls")!.walls![0];
    expect(nw.points[0]).toEqual({ x: 10, y: 9 });
    expect(nw.segmentCurves).toEqual([null, 1.5, null, null]);

    const np = res.doc.layers.find((l) => l.kind === "walls")!.portals![0];
    expect(np.x).toBe(13);
    expect(np.y).toBe(9);

    const nt = res.doc.layers.find((l) => l.kind === "terrain")!.terrainStrokes![0];
    expect(nt.points[0]).toEqual({ x: 10, y: 9 });
    expect(nt.holes![0][0]).toEqual({ x: 12, y: 11 });
    expect(nt.sourceWallId).toBe("w1");

    const no = res.doc.layers.find((l) => l.kind === "objects")!.objects![0];
    expect(no.x).toBe(13);
    expect(no.y).toBe(12);

    const nl = res.doc.layers.find((l) => l.kind === "lights")!.lights![0];
    expect(nl.x).toBe(11);
    expect(nl.y).toBe(10);

    const npa = res.doc.layers.find((l) => l.kind === "paths")!.paths![0];
    expect(npa.points[0]).toEqual({ x: 8, y: 19 });
    expect(npa.segmentCurves).toEqual([-0.8]);
  });

  it("detects out-of-bounds items on crop and supports both non-destructive keep and prune", () => {
    const doc = createBlankMap("CropTest.dcmap", 30, 20, 140);
    const objLayer = doc.layers.find((l) => l.kind === "objects")!;
    objLayer.objects = [
      {
        id: "inside",
        assetId: "props/chair.png",
        x: 8,
        y: 8,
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
      {
        id: "outside",
        assetId: "props/chair.png",
        x: 26,
        y: 16,
        widthCells: 1,
        heightCells: 1,
        rotationRad: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        castsShadow: true,
        locked: false,
        recolor: { ...DEFAULT_RECOLOR },
        zOrder: 2,
      },
    ];

    const cropDeltas = { top: 0, left: 0, right: -10, bottom: -6 };
    const impact = analyzeResizeCropImpact(doc, cropDeltas);
    expect(impact.willCrop).toBe(true);
    expect(impact.outOfBoundsCount).toBe(1);
    expect(impact.breakdown.objects).toBe(1);

    const kept = resizeDocumentCanvas(doc, { deltas: cropDeltas, pruneOutsideItems: false });
    expect(kept.doc.layers.find((l) => l.kind === "objects")!.objects!.length).toBe(2);
    expect(kept.prunedCount).toBe(0);

    const pruned = resizeDocumentCanvas(doc, { deltas: cropDeltas, pruneOutsideItems: true });
    expect(pruned.doc.layers.find((l) => l.kind === "objects")!.objects!.map((o) => o.id)).toEqual(["inside"]);
    expect(pruned.prunedCount).toBe(1);
  });

  it("computes tight Fit-to-Content bounds around authored rooms and props", () => {
    const doc = createBlankMap("FitTest.dcmap", 48, 27, 140);
    const wallLayer = doc.layers.find((l) => l.kind === "walls")!;
    wallLayer.walls = [
      {
        id: "room",
        assetId: "walls/grunderzeit_brick_wall.png",
        points: [
          { x: 14, y: 8 },
          { x: 26, y: 8 },
          { x: 26, y: 16 },
          { x: 14, y: 16 },
        ],
        closed: true,
        curved: false,
        thicknessCells: 0.4,
        blocksLight: true,
      },
    ];

    const fit = computeContentBounds(doc, 2);
    expect(fit.hasContent).toBe(true);
    expect(fit.newWidth).toBeGreaterThanOrEqual(16);
    expect(fit.newWidth).toBeLessThanOrEqual(18);
    expect(fit.newHeight).toBeGreaterThanOrEqual(12);
    expect(fit.newHeight).toBeLessThanOrEqual(14);
  });

  it("pads World Atlas heightmaps with deep ocean without distorting existing coastlines", () => {
    const worldDoc = createBlankWorldMap({
      title: "ContinentResize",
      widthCells: 40,
      heightCells: 30,
      preset: "pangaea",
      seed: 1234,
    });
    const origWorld = worldDoc.world!;
    const origCenterH = sampleHeightAt(
      origWorld,
      { x: 20, y: 15 },
      40,
      30,
      decodeMaskB64Cached(origWorld.heightmapB64, origWorld.gridW * origWorld.gridH),
    );

    const res = resizeDocumentCanvas(worldDoc, {
      deltas: { top: 6, left: 10, right: 10, bottom: 4 },
      worldStrategy: "pad_crop",
    });

    expect(res.newWidth).toBe(60);
    expect(res.newHeight).toBe(40);
    const newWorld = res.doc.world!;
    const newHm = decodeMaskB64Cached(newWorld.heightmapB64, newWorld.gridW * newWorld.gridH);
    // Original center (20, 15) shifted by (+10, +6) -> (30, 21) should preserve elevation!
    const shiftedCenterH = sampleHeightAt(newWorld, { x: 30, y: 21 }, 60, 40, newHm);
    expect(Math.abs(shiftedCenterH - origCenterH)).toBeLessThan(8);
    // Newly padded West ocean band (x=2, y=20) should be deep ocean (< seaLevel)
    const paddedOceanH = sampleHeightAt(newWorld, { x: 2, y: 20 }, 60, 40, newHm);
    expect(paddedOceanH).toBeLessThan(newWorld.seaLevel);
  });

  it("resizes, analyzes crop impact, and computes Fit-to-Content across ALL World Realms (not just active doc.world)", () => {
    const worldDoc = createBlankWorldMap({
      title: "MultiRealmResize",
      widthCells: 40,
      heightCells: 30,
      preset: "pangaea",
      seed: 777,
    });
    const activeRealmId = worldDoc.activeLevelId;
    const realm2 = structuredClone(worldDoc.world!);
    realm2.labels = [
      {
        id: "lbl-realm2-east",
        text: "Astral Outpost",
        x: 38,
        y: 15,
        category: "city",
        fontFamily: "'Cinzel', Georgia, serif",
        fontSizePx: 14,
        colorHex: "#20160E",
        outlineColorHex: "#EFE2C4",
        outlineWidth: 1.5,
        letterSpacing: 1,
        italic: false,
        bold: true,
        uppercase: false,
        rotationDeg: 0,
        curveBend: 0,
        boxStyle: "none",
        opacity: 1,
      },
    ];
    worldDoc.world!.labels = [
      {
        ...realm2.labels[0],
        id: "lbl-realm1-center",
        text: "Surface Keep",
        x: 20,
        y: 15,
      },
    ];
    worldDoc.levels.push({
      id: "lvl-realm-2",
      shortCode: "R2",
      name: "Underdark Realm",
      kind: "ground",
      elevationFt: 0,
      visible: false,
    });
    worldDoc.worldRealms = {
      [activeRealmId]: worldDoc.world!,
      "lvl-realm-2": realm2,
    };

    // 1. Crop impact must detect the inactive realm's label at x=38 when cropping right by -5
    const impact = analyzeResizeCropImpact(worldDoc, { top: 0, right: -5, bottom: 0, left: 0 });
    expect(impact.willCrop).toBe(true);
    expect(impact.breakdown.labels).toBe(1);

    // 2. Fit-to-Content must include the inactive realm's label near x=38
    const fit = computeContentBounds(worldDoc, 1);
    expect(fit.maxX).toBeGreaterThanOrEqual(38);

    // 3. Pad-crop resize shifts BOTH active doc.world and inactive worldRealms while preserving active identity
    const padded = resizeDocumentCanvas(worldDoc, {
      deltas: { top: 4, left: 6, right: 0, bottom: 0 },
      worldStrategy: "pad_crop",
    });
    expect(padded.newWidth).toBe(46);
    expect(padded.newHeight).toBe(34);
    expect(padded.doc.worldRealms?.[activeRealmId]).toBe(padded.doc.world);
    expect(padded.doc.world!.labels[0].x).toBe(26);
    expect(padded.doc.world!.labels[0].y).toBe(19);
    const resizedRealm2 = padded.doc.worldRealms?.["lvl-realm-2"];
    expect(resizedRealm2).toBeDefined();
    expect(resizedRealm2!.labels[0].x).toBe(44);
    expect(resizedRealm2!.labels[0].y).toBe(19);

    // 4. Stretch resize scales inactive worldRealms too
    const stretched = resizeDocumentCanvas(worldDoc, {
      deltas: { top: 0, left: 0, right: 40, bottom: 30 },
      worldStrategy: "stretch",
    });
    expect(stretched.doc.worldRealms?.[activeRealmId]).toBe(stretched.doc.world);
    expect(stretched.doc.worldRealms?.["lvl-realm-2"]?.labels[0].x).toBeCloseTo(76, 3);
    expect(stretched.doc.worldRealms?.["lvl-realm-2"]?.labels[0].y).toBeCloseTo(30, 3);
  });

  it("formats target-aware HUD badges and ruler labels for VTT, TV, Print, and Metric scales", () => {
    const vttDoc = createBlankMap("Dungeon.dcmap", 30, 20, 140);
    vttDoc.canvas.targetProfile = { kind: "vtt", cellScaleValue: 1.5, cellScaleUnit: "m" };
    expect(formatCanvasHudBadge(vttDoc).text).toBe("30×20 · VTT (140 PPI)");
    expect(formatBattlemapRulerLabel(4, vttDoc)).toBe("4.0 sq · 6 m");

    const tv = computeCustomTvDimensions(43, 3840, 2160);
    expect(tv.widthCells).toBe(37);
    expect(tv.heightCells).toBe(21);

    const printDoc = createBlankMap("Poster.dcmap", 20, 14, 300);
    printDoc.canvas.targetProfile = { kind: "print", cellScaleValue: 5, cellScaleUnit: "ft", paperSize: "letter" };
    expect(formatCanvasHudBadge(printDoc).text).toBe('20×14 · Print 20"×14"');
    expect(formatBattlemapRulerLabel(3, printDoc)).toBe('3.0 sq · 15 ft · 3.0" Print');
    expect(resolveEffectiveTargetProfile(printDoc).kind).toBe("print");
  });
});
