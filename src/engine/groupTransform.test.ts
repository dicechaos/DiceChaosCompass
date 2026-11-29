import { describe, expect, it } from "vitest";
import {
  applyGroupFlipToObject,
  applyGroupTransformToObject,
  collectMarqueeObjects,
  collectMarqueeWorldEntities,
  computeSafeGroupScale,
  describeMultiWorldEntities,
  doesObjectMatchMarquee,
  getGroupBounds,
  getObjectObbCorners,
  getWorldEntitiesBounds,
} from "./groupTransform";
import { createBlankMap } from "@/data/funicularShowcaseMap";
import { createBlankWorldMap } from "@/data/worldShowcaseMap";
import { useDocumentStore } from "@/store/documentStore";
import { DEFAULT_RECOLOR, type ObjectStamp } from "@/types/map";

function makeStamp(partial: Partial<ObjectStamp> & { id: string }): ObjectStamp {
  return {
    assetId: "props/crate.png",
    x: 10,
    y: 10,
    widthCells: 2,
    heightCells: 2,
    rotationRad: 0,
    flipX: false,
    flipY: false,
    opacity: 1,
    zOrder: 10,
    castsShadow: true,
    locked: false,
    recolor: { ...DEFAULT_RECOLOR },
    ...partial,
  };
}

describe("groupTransform geometry engine", () => {
  it("matches rotated prop footprints with SAT touch vs Alt strict-contain marquee", () => {
    const goblet = makeStamp({ id: "goblet", x: 10.9, y: 10.0, widthCells: 0.5, heightCells: 0.5 });
    const table = makeStamp({ id: "table", x: 10.0, y: 10.0, widthCells: 2.2, heightCells: 2.2 });
    const diagRack = makeStamp({
      id: "rack",
      x: 14.0,
      y: 10.0,
      widthCells: 3.0,
      heightCells: 0.8,
      rotationRad: Math.PI / 4,
    });

    // Marquee stops at x=10.75: misses goblet center (10.9) by 0.15 sq, but crosses goblet edge (10.66)!
    const edgeBox = { x0: 8.5, y0: 8.5, x1: 10.75, y1: 11.5 };
    expect(doesObjectMatchMarquee(goblet, edgeBox, "touch")).toBe(true);
    expect(doesObjectMatchMarquee(goblet, edgeBox, "contain")).toBe(false);

    // Tight box over goblet only: touches table underneath, but strict-contain catches ONLY goblet!
    const gobletBox = { x0: 10.55, y0: 9.65, x1: 11.25, y1: 10.35 };
    expect(doesObjectMatchMarquee(goblet, gobletBox, "contain")).toBe(true);
    expect(doesObjectMatchMarquee(table, gobletBox, "touch")).toBe(true);
    expect(doesObjectMatchMarquee(table, gobletBox, "contain")).toBe(false);

    // Diagonal rack corner check: box near empty AABB corner of 45° rotated rack must NOT false-hit!
    const emptyCornerBox = { x0: 12.7, y0: 10.8, x1: 13.1, y1: 11.2 };
    expect(doesObjectMatchMarquee(diagRack, emptyCornerBox, "touch")).toBe(false);
    // Box crossing center of diagonal rack DOES hit
    const diagCrossBox = { x0: 13.8, y0: 9.8, x1: 14.2, y1: 10.2 };
    expect(doesObjectMatchMarquee(diagRack, diagCrossBox, "touch")).toBe(true);
  });

  it("collectMarqueeObjects respects dmOnly, locked, active floor, and Shift additive selection", () => {
    const doc = createBlankMap();
    const objLayer = doc.layers.find((l) => l.kind === "objects")!;
    objLayer.objects = [
      makeStamp({ id: "a", x: 5, y: 5 }),
      makeStamp({ id: "b", x: 7, y: 5, locked: true }),
      makeStamp({ id: "c", x: 15, y: 15 }),
    ];
    // Add a dmOnly object layer on the same level
    doc.layers.push({
      id: "layer-dm-objs",
      name: "DM Props",
      kind: "objects",
      levelId: doc.activeLevelId,
      visible: true,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      objects: [makeStamp({ id: "secret", x: 5.5, y: 5.5 })],
    });

    const rect = { x0: 3, y0: 3, x1: 9, y1: 9 };
    const playerFound = collectMarqueeObjects(doc, rect, {
      dmViewMode: false,
      restrictFloor: true,
      mode: "touch",
    });
    expect(playerFound.map((r) => r.id)).toEqual(["a"]);

    const dmAdditive = collectMarqueeObjects(doc, rect, {
      dmViewMode: true,
      restrictFloor: true,
      mode: "touch",
      baseSelection: [{ layerId: objLayer.id, id: "c" }],
      additive: true,
    });
    expect(dmAdditive.map((r) => r.id)).toEqual(["c", "a", "secret"]);
  });

  it("computes tight rotated group bounds and rigid 90-degree orbit rotation", () => {
    const leftChair = makeStamp({ id: "chairL", x: 8, y: 10, widthCells: 1, heightCells: 1, rotationRad: 0 });
    const rightChair = makeStamp({ id: "chairR", x: 12, y: 10, widthCells: 1, heightCells: 1, rotationRad: Math.PI });
    const bounds = getGroupBounds([leftChair, rightChair])!;
    expect(bounds.minX).toBeCloseTo(7.5, 5);
    expect(bounds.maxX).toBeCloseTo(12.5, 5);
    expect(bounds.cx).toBeCloseTo(10, 5);
    expect(bounds.cy).toBeCloseTo(10, 5);

    const rot90 = {
      dx: 0,
      dy: 0,
      pivotX: bounds.cx,
      pivotY: bounds.cy,
      deltaRad: Math.PI / 2,
      scale: 1,
      scaleProps: false,
      rotateMode: "group" as const,
    };
    const nextL = applyGroupTransformToObject(leftChair, rot90);
    const nextR = applyGroupTransformToObject(rightChair, rot90);
    expect(nextL.x).toBeCloseTo(10, 5);
    expect(nextL.y).toBeCloseTo(8, 5);
    expect(nextL.rotationRad).toBeCloseTo(Math.PI / 2, 5);
    expect(nextR.x).toBeCloseTo(10, 5);
    expect(nextR.y).toBeCloseTo(12, 5);
    expect(nextR.rotationRad).toBeCloseTo((3 * Math.PI) / 2, 5);

    // Distance between chairs stays invariant under rigid rotation
    const origDist = Math.hypot(rightChair.x - leftChair.x, rightChair.y - leftChair.y);
    const nextDist = Math.hypot(nextR.x - nextL.x, nextR.y - nextL.y);
    expect(nextDist).toBeCloseTo(origDist, 6);
  });

  it("clamps group scale uniformly across all members, shrinks groups containing tiny clutter props, and supports spacing-only scale", () => {
    const goblet = makeStamp({ id: "goblet", x: 9.5, y: 10, widthCells: 0.25, heightCells: 0.25 });
    const table = makeStamp({ id: "table", x: 10, y: 10, widthCells: 1.5, heightCells: 1.5 });
    const big = makeStamp({ id: "b", x: 12, y: 10, widthCells: 4.0, heightCells: 4.0 });

    // Even when a group contains a tiny 0.25 sq goblet, shrinking to 0.5x works smoothly instead of locking at 1.0!
    const shrunkHalf = computeSafeGroupScale([goblet, table, big], 0.5, 0.12, 24, true);
    expect(shrunkHalf).toBeCloseTo(0.5, 5);

    // Extreme shrink clamps safely at 0.25x (goblet hits 0.0625 sq) without breaking relative proportions
    const clampedDown = computeSafeGroupScale([goblet, table, big], 0.05, 0.12, 24, true);
    expect(clampedDown).toBeCloseTo(0.25, 5);

    // Spacing-only scale keeps widthCells/heightCells intact while doubling spread around pivot (10, 10)
    const spaced = applyGroupTransformToObject(goblet, {
      dx: 0,
      dy: 0,
      pivotX: 10,
      pivotY: 10,
      deltaRad: 0,
      scale: 2.0,
      scaleProps: false,
      rotateMode: "group",
    });
    expect(spaced.x).toBeCloseTo(9, 5);
    expect(spaced.widthCells).toBeCloseTo(0.25, 5);
    expect(spaced.heightCells).toBeCloseTo(0.25, 5);
  });

  it("mirrors positions, flip flags, and angles symmetrically and is its own inverse", () => {
    const p = makeStamp({
      id: "p",
      x: 8,
      y: 9,
      rotationRad: 0.6,
      flipX: false,
      flipY: true,
    });
    const flippedH = applyGroupFlipToObject(p, "horizontal", 10, 10);
    expect(flippedH.x).toBeCloseTo(12, 5);
    expect(flippedH.y).toBeCloseTo(9, 5);
    expect(flippedH.rotationRad).toBeCloseTo(-0.6, 5);
    expect(flippedH.flipX).toBe(true);
    expect(flippedH.flipY).toBe(true);

    // Double flip returns exact original state
    const restoredH = applyGroupFlipToObject(flippedH, "horizontal", 10, 10);
    expect(restoredH.x).toBeCloseTo(p.x, 6);
    expect(restoredH.y).toBeCloseTo(p.y, 6);
    expect(restoredH.rotationRad).toBeCloseTo(p.rotationRad, 6);
    expect(restoredH.flipX).toBe(p.flipX);
    expect(restoredH.flipY).toBe(p.flipY);

    const obb = getObjectObbCorners(p, 1);
    expect(obb).toHaveLength(4);
  });
});

describe("documentStore atomic group transforms & clipboard", () => {
  it("supports atomic group rotate, scale, flip, duplicate, copy/paste, and 1-step undo", () => {
    const st = useDocumentStore.getState();
    const doc = createBlankMap();
    const objLayer = doc.layers.find((l) => l.kind === "objects")!;
    objLayer.objects = [
      makeStamp({ id: "g1", x: 10, y: 10, widthCells: 2, heightCells: 2, zOrder: 10 }),
      makeStamp({ id: "g2", x: 14, y: 10, widthCells: 1, heightCells: 1, zOrder: 20 }),
    ];
    st.loadDocumentJson(JSON.stringify(doc));
    const loadedDoc = useDocumentStore.getState().getActiveDoc();
    const layerId = loadedDoc.layers.find((l) => l.kind === "objects")!.id;

    useDocumentStore.getState().setMultiSelectedObjects([
      { layerId, id: "g1" },
      { layerId, id: "g2" },
    ]);

    // Rigid 90° orbit rotate around group center (11.75, 10)
    useDocumentStore.getState().bulkRotateSelectedObjects(Math.PI / 2, "group", true);
    let objs = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === layerId)!.objects!;
    expect(objs[0].rotationRad).toBeCloseTo(Math.PI / 2, 5);
    expect(objs[1].rotationRad).toBeCloseTo(Math.PI / 2, 5);
    expect(Math.hypot(objs[1].x - objs[0].x, objs[1].y - objs[0].y)).toBeCloseTo(4, 5);

    // 1-step Undo restores exact pre-rotation state
    useDocumentStore.getState().undo();
    objs = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === layerId)!.objects!;
    expect(objs[0].x).toBeCloseTo(10, 5);
    expect(objs[1].x).toBeCloseTo(14, 5);

    // Group proportional scale 1.5x
    useDocumentStore.getState().bulkScaleSelectedObjects(1.5, true, undefined, true);
    objs = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === layerId)!.objects!;
    expect(objs[0].widthCells).toBeCloseTo(3, 5);
    expect(objs[1].widthCells).toBeCloseTo(1.5, 5);
    expect(Math.hypot(objs[1].x - objs[0].x, objs[1].y - objs[0].y)).toBeCloseTo(6, 5);

    // Group Flip Horizontal
    useDocumentStore.getState().bulkFlipSelectedObjects("horizontal", true);
    objs = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === layerId)!.objects!;
    expect(objs[0].flipX).toBe(true);
    expect(objs[1].flipX).toBe(true);
    expect(objs[0].x).toBeGreaterThan(objs[1].x);

    // Group Duplicate (Ctrl+D)
    useDocumentStore.getState().duplicateSelection(1, 1);
    objs = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === layerId)!.objects!;
    expect(objs.length).toBe(4);
    expect(useDocumentStore.getState().multiSelectedObjects.length).toBe(2);

    // Group Copy & Paste (Ctrl+C / Ctrl+V) centered at (25, 25)
    useDocumentStore.getState().copySelection();
    useDocumentStore.getState().pasteAt(25, 25);
    objs = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === layerId)!.objects!;
    expect(objs.length).toBe(6);
    const pastedRefs = useDocumentStore.getState().multiSelectedObjects;
    expect(pastedRefs.length).toBe(2);
    const pastedObjs = pastedRefs.map((r) => objs.find((o) => o.id === r.id)!);
    const pastedBounds = getGroupBounds(pastedObjs)!;
    expect(pastedBounds.cx).toBeCloseTo(25, 4);
    expect(pastedBounds.cy).toBeCloseTo(25, 4);

    // Undoing Paste must prune stale pasted IDs from multiSelectedObjects (no ghost card!)
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().multiSelectedObjects.length).toBe(0);
  });
});

describe("world atlas multi-select marquee & bulk actions (rivers, labels, trails, regions, pins)", () => {
  it("collectMarqueeWorldEntities catches crossing rivers/trails, labels, regions, and pins with filter & Shift-add support", () => {
    const doc = createBlankWorldMap();
    const w = doc.world!;
    w.rivers = [
      {
        id: "riv-long",
        name: "Long Crossing River",
        // Endpoints at y=2 and y=18 are OUTSIDE marquee (y=8..12), but middle segment crosses x=10!
        points: [
          { x: 10, y: 2 },
          { x: 10, y: 18 },
        ],
        startWidthCells: 0.06,
        endWidthCells: 0.35,
        meanderRoughness: 0.5,
        meanderScale: 1,
        curved: true,
        seed: 101,
      },
      {
        id: "riv-inside",
        name: "Short Inside Creek",
        points: [
          { x: 9, y: 9 },
          { x: 11, y: 11 },
        ],
        startWidthCells: 0.05,
        endWidthCells: 0.22,
        meanderRoughness: 0.4,
        meanderScale: 1,
        curved: true,
        seed: 202,
      },
      {
        id: "riv-far",
        name: "Distant River",
        points: [
          { x: 30, y: 30 },
          { x: 35, y: 35 },
        ],
        startWidthCells: 0.05,
        endWidthCells: 0.2,
        meanderRoughness: 0.4,
        meanderScale: 1,
        curved: true,
        seed: 303,
      },
    ];
    w.trails = [
      {
        id: "tr-1",
        name: "King's Road",
        points: [
          { x: 5, y: 10 },
          { x: 15, y: 10 },
        ],
        style: "double_road",
        widthCells: 0.14,
        dashScale: 1,
        opacity: 0.9,
        colorHex: "#5C4028",
        curved: true,
      },
    ];
    w.labels = [
      {
        id: "lbl-1",
        text: "Rivermouth",
        x: 10,
        y: 10,
        category: "city",
        fontFamily: "serif",
        fontSizePx: 14,
        bold: false,
        italic: false,
        uppercase: false,
        colorHex: "#1E160E",
        outlineColorHex: "#F5ECD7",
        outlineWidth: 2,
        opacity: 1,
        letterSpacing: 0.5,
        rotationDeg: 0,
        curveBend: 0,
        boxStyle: "none",
      },
      {
        id: "lbl-dm",
        text: "Secret Lair",
        x: 10.5,
        y: 10.5,
        category: "city",
        fontFamily: "serif",
        fontSizePx: 12,
        bold: false,
        italic: false,
        uppercase: false,
        colorHex: "#1E160E",
        outlineColorHex: "#F5ECD7",
        outlineWidth: 2,
        opacity: 1,
        letterSpacing: 0.5,
        rotationDeg: 0,
        curveBend: 0,
        boxStyle: "none",
        dmOnly: true,
      },
    ];
    w.regions = [
      {
        id: "reg-1",
        name: "Vale",
        polygon: [
          { x: 7, y: 7 },
          { x: 13, y: 7 },
          { x: 13, y: 13 },
          { x: 7, y: 13 },
        ],
        fillColorHex: "#3B82F6",
        fillOpacity: 0.22,
        borderColorHex: "#1D4ED8",
        borderWidth: 2,
        borderStyle: "dashed",
        clipToLand: true,
        curved: false,
      },
    ];
    w.subMapPins = [
      {
        id: "pin-1",
        x: 10,
        y: 10,
        label: "Bridge",
        colorHex: "#E5A93C",
        targetKind: "battlemap",
      },
    ];

    const box = { x0: 8, y0: 8, x1: 12, y1: 12 };

    // Touch mode with world_river filter catches BOTH crossing & inside rivers (never distant)
    const touchRivers = collectMarqueeWorldEntities(doc, box, {
      filter: "world_river",
      dmViewMode: true,
      mode: "touch",
    });
    expect(touchRivers.map((r) => r.id)).toEqual(["riv-long", "riv-inside"]);

    // Alt strict-contain mode catches ONLY riv-inside whose endpoints are all inside the marquee
    const containRivers = collectMarqueeWorldEntities(doc, box, {
      filter: "world_river",
      dmViewMode: true,
      mode: "contain",
    });
    expect(containRivers.map((r) => r.id)).toEqual(["riv-inside"]);

    // Labels filter respects dmViewMode
    const playerLabels = collectMarqueeWorldEntities(doc, box, {
      filter: "world_label",
      dmViewMode: false,
      mode: "touch",
    });
    expect(playerLabels.map((l) => l.id)).toEqual(["lbl-1"]);

    const dmLabels = collectMarqueeWorldEntities(doc, box, {
      filter: "world_label",
      dmViewMode: true,
      mode: "touch",
    });
    expect(dmLabels.map((l) => l.id)).toEqual(["lbl-1", "lbl-dm"]);

    // Trails, Regions, Pins filters each catch their exact entities
    expect(
      collectMarqueeWorldEntities(doc, box, { filter: "world_trail", dmViewMode: true, mode: "touch" }).map(
        (t) => t.id,
      ),
    ).toEqual(["tr-1"]);
    expect(
      collectMarqueeWorldEntities(doc, box, { filter: "world_region", dmViewMode: true, mode: "touch" }).map(
        (r) => r.id,
      ),
    ).toEqual(["reg-1"]);
    expect(
      collectMarqueeWorldEntities(doc, box, { filter: "world_pin", dmViewMode: true, mode: "touch" }).map(
        (p) => p.id,
      ),
    ).toEqual(["pin-1"]);

    // Shift additive preserves existing selection without duplicates
    const additiveRivers = collectMarqueeWorldEntities(doc, box, {
      filter: "world_river",
      dmViewMode: true,
      mode: "touch",
      baseSelection: [{ kind: "world_river", layerId: touchRivers[0].layerId, id: "riv-far" }],
      additive: true,
    });
    expect(additiveRivers.map((r) => r.id)).toEqual(["riv-far", "riv-long", "riv-inside"]);

    // Bounds & description helpers
    const bounds = getWorldEntitiesBounds(doc, touchRivers)!;
    expect(bounds.minY).toBeLessThanOrEqual(2);
    expect(bounds.maxY).toBeGreaterThanOrEqual(18);
    expect(describeMultiWorldEntities(touchRivers)).toMatchObject({
      count: 2,
      uniformKind: "world_river",
      label: "2 Rivers",
    });
    const mixed = [...touchRivers, ...playerLabels];
    expect(describeMultiWorldEntities(mixed)).toMatchObject({
      count: 3,
      uniformKind: null,
      label: "3 World Items",
    });
  });

  it("supports atomic bulk style, reverse, move, duplicate, delete, and Undo/Redo on world rivers, labels, trails & regions", () => {
    const doc = createBlankWorldMap();
    const w = doc.world!;
    w.rivers = [
      {
        id: "r1",
        name: "North River",
        points: [
          { x: 4, y: 4 },
          { x: 6, y: 8 },
        ],
        startWidthCells: 0.05,
        endWidthCells: 0.25,
        meanderRoughness: 0.4,
        meanderScale: 1,
        curved: true,
        seed: 1,
      },
      {
        id: "r2",
        name: "South River",
        points: [
          { x: 8, y: 4 },
          { x: 10, y: 8 },
        ],
        startWidthCells: 0.06,
        endWidthCells: 0.3,
        meanderRoughness: 0.5,
        meanderScale: 1,
        curved: true,
        seed: 2,
      },
    ];
    w.trails = [
      {
        id: "t1",
        name: "West Road",
        points: [
          { x: 2, y: 12 },
          { x: 8, y: 12 },
        ],
        style: "dashed",
        widthCells: 0.1,
        dashScale: 1,
        opacity: 0.9,
        colorHex: "#443322",
        curved: true,
      },
      {
        id: "t2",
        name: "East Road",
        points: [
          { x: 12, y: 12 },
          { x: 18, y: 12 },
        ],
        style: "dotted",
        widthCells: 0.12,
        dashScale: 1,
        opacity: 0.9,
        colorHex: "#443322",
        curved: true,
      },
    ];
    w.labels = [
      {
        id: "l1",
        text: "Alpha",
        x: 5,
        y: 5,
        category: "city",
        fontFamily: "serif",
        fontSizePx: 12,
        bold: false,
        italic: false,
        uppercase: false,
        colorHex: "#1E160E",
        outlineColorHex: "#F5ECD7",
        outlineWidth: 2,
        opacity: 1,
        letterSpacing: 0.5,
        rotationDeg: 0,
        curveBend: 0,
        boxStyle: "none",
      },
      {
        id: "l2",
        text: "Beta",
        x: 9,
        y: 5,
        category: "city",
        fontFamily: "serif",
        fontSizePx: 12,
        bold: false,
        italic: false,
        uppercase: false,
        colorHex: "#1E160E",
        outlineColorHex: "#F5ECD7",
        outlineWidth: 2,
        opacity: 1,
        letterSpacing: 0.5,
        rotationDeg: 0,
        curveBend: 0,
        boxStyle: "none",
      },
    ];

    useDocumentStore.getState().loadDocumentJson(JSON.stringify(doc));
    const rivLayerId =
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.kind === "world_rivers")?.id ??
      "__world__";

    // 1. Bulk River Update + Reverse + Move + Undo
    useDocumentStore.getState().setMultiSelectedWorldEntities([
      { kind: "world_river", layerId: rivLayerId, id: "r1" },
      { kind: "world_river", layerId: rivLayerId, id: "r2" },
    ]);
    useDocumentStore.getState().bulkUpdateSelectedWorldRivers({ endWidthCells: 0.6, colorHex: "#1155AA" }, true);
    let curRivers = useDocumentStore.getState().getActiveDoc().world!.rivers;
    expect(curRivers.every((r) => r.endWidthCells === 0.6 && r.colorHex === "#1155AA")).toBe(true);

    useDocumentStore.getState().bulkReverseSelectedWorldRivers();
    curRivers = useDocumentStore.getState().getActiveDoc().world!.rivers;
    expect(curRivers[0].points[0]).toEqual({ x: 6, y: 8 });
    expect(curRivers[1].points[0]).toEqual({ x: 10, y: 8 });

    useDocumentStore.getState().bulkMoveSelectedWorldEntities(2, -1, true);
    curRivers = useDocumentStore.getState().getActiveDoc().world!.rivers;
    expect(curRivers[0].points[0]).toEqual({ x: 8, y: 7 });

    // Undo move restores pre-move position
    useDocumentStore.getState().undo();
    curRivers = useDocumentStore.getState().getActiveDoc().world!.rivers;
    expect(curRivers[0].points[0]).toEqual({ x: 6, y: 8 });

    // 2. Bulk Duplicate (Ctrl+D) & Undo prunes cloned IDs from multiSelectedWorldEntities
    useDocumentStore.getState().duplicateSelection(1, 1);
    expect(useDocumentStore.getState().getActiveDoc().world!.rivers.length).toBe(4);
    expect(useDocumentStore.getState().multiSelectedWorldEntities.length).toBe(2);
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().getActiveDoc().world!.rivers.length).toBe(2);
    expect(useDocumentStore.getState().multiSelectedWorldEntities.length).toBe(0);

    // 3. Bulk Trails update
    useDocumentStore.getState().setMultiSelectedWorldEntities([
      { kind: "world_trail", layerId: "__world__", id: "t1" },
      { kind: "world_trail", layerId: "__world__", id: "t2" },
    ]);
    useDocumentStore.getState().bulkUpdateSelectedWorldTrails({ style: "double_road", widthCells: 0.22 }, true);
    const curTrails = useDocumentStore.getState().getActiveDoc().world!.trails;
    expect(curTrails.every((t) => t.style === "double_road" && t.widthCells === 0.22)).toBe(true);

    // 4. Bulk Labels update + Bulk Delete + 1-Step Undo restore
    useDocumentStore.getState().setMultiSelectedWorldEntities([
      { kind: "world_label", layerId: "__world__", id: "l1" },
      { kind: "world_label", layerId: "__world__", id: "l2" },
    ]);
    useDocumentStore.getState().bulkUpdateSelectedWorldLabels({ fontSizePx: 20, bold: true }, true);
    let curLabels = useDocumentStore.getState().getActiveDoc().world!.labels;
    expect(curLabels.every((l) => l.fontSizePx === 20 && l.bold)).toBe(true);

    useDocumentStore.getState().bulkDeleteSelectedWorldEntities();
    expect(useDocumentStore.getState().getActiveDoc().world!.labels.length).toBe(0);
    expect(useDocumentStore.getState().multiSelectedWorldEntities.length).toBe(0);

    useDocumentStore.getState().undo();
    curLabels = useDocumentStore.getState().getActiveDoc().world!.labels;
    expect(curLabels.length).toBe(2);
  });
});
