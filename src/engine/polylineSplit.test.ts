import { describe, expect, it } from "vitest";
import {
  getSegmentMidpointPoint,
  insertWallVertexWithCurves,
  sampleWallPoints,
} from "@/engine/geometry";
import {
  computeArcLengthAtPoint,
  computeVertexArcLength,
  rebindPortalsAfterWallCut,
  splitPathAtArcLength,
  splitWallAtArcLength,
  splitWorldRiverAtArcLength,
  splitWorldTrailAtArcLength,
} from "@/engine/wallEngine";
import { useDocumentStore } from "@/store/documentStore";
import { DEFAULT_RECOLOR, type PortalNode, type SplinePath, type WallSegment, type WorldRiver, type WorldTrail } from "@/types/map";

describe("Unified Node Insertion & Polyline Split Engine", () => {
  it("preserves exact circular arc geometry when inserting a middle node with preserveArc=true", () => {
    // 180° semicircular arch from (0,0) to (6,0), sagitta = +3 (radius = 3, center = (3,0), apex = (3,3))
    const arcWall: WallSegment = {
      id: "w-arc-insert",
      assetId: "walls/stone.png",
      points: [
        { x: 0, y: 0 },
        { x: 6, y: 0 },
      ],
      closed: false,
      curved: false,
      segmentCurves: [3],
      thicknessCells: 0.4,
      blocksLight: true,
    };

    const mid = getSegmentMidpointPoint(arcWall, 0)!;
    expect(mid.x).toBeCloseTo(3, 2);
    expect(mid.y).toBeCloseTo(3, 2);

    const inserted = insertWallVertexWithCurves(arcWall, 0, mid, { preserveArc: true });
    expect(inserted.points).toHaveLength(3);
    expect(inserted.points[1].x).toBeCloseTo(3, 2);
    expect(inserted.points[1].y).toBeCloseTo(3, 2);
    // Both sub-edges remain curved 90° quarter-arcs (sagitta ≈ 3*(1 - cos(45°)) ≈ 0.879)
    expect(inserted.segmentCurves?.[0]).toBeCloseTo(0.879, 2);
    expect(inserted.segmentCurves?.[1]).toBeCloseTo(0.879, 2);

    // Every sampled point on the 2-section arc stays on the exact original radius-3 circle!
    const afterPts = sampleWallPoints(
      { ...arcWall, points: inserted.points, segmentCurves: inserted.segmentCurves },
      8,
    );
    for (const p of afterPts) {
      expect(Math.hypot(p.x - 3, p.y - 0)).toBeCloseTo(3, 2);
    }
  });

  it("splits straight, arched, and legacy curved SplinePaths while preserving all styling metadata", () => {
    const stringLights: SplinePath = {
      id: "path-cafe-lights",
      assetId: "modular-suite/paths/harmony/path_cafe_warm_string_lights.png",
      points: [
        { x: 0, y: 0 },
        { x: 5, y: 3 },
        { x: 10, y: 0 },
      ],
      widthCells: 0.46,
      curved: true,
      taperEnds: true,
      fadeEnds: true,
      opacity: 0.94,
      blocksScatter: false,
      flipSide: true,
      recolor: { ...DEFAULT_RECOLOR, enabled: true, tintHex: "#FFCC66", strength: 0.8 },
    };

    // Split cleanly at interior vertex #1 (5, 3) -> two 2-point curved paths (NOT exploded into 17 straight nodes!)
    const vArc = computeVertexArcLength(
      { points: stringLights.points, closed: false, curved: true },
      1,
    )!;
    expect(vArc).not.toBeNull();
    const parts = splitPathAtArcLength(stringLights, vArc.arcLength, "ps-test");
    expect(parts).toHaveLength(2);
    expect(parts[0].points).toHaveLength(2);
    expect(parts[1].points).toHaveLength(2);
    expect(parts[0].points[1].x).toBeCloseTo(5, 1);
    expect(parts[0].points[1].y).toBeCloseTo(3, 1);
    expect(parts[1].points[0].x).toBeCloseTo(5, 1);
    expect(parts[1].points[0].y).toBeCloseTo(3, 1);

    // Preserves every visual property on both split paths
    for (const part of parts) {
      expect(part.assetId).toBe(stringLights.assetId);
      expect(part.widthCells).toBe(0.46);
      expect(part.taperEnds).toBe(true);
      expect(part.fadeEnds).toBe(true);
      expect(part.flipSide).toBe(true);
      expect(part.opacity).toBe(0.94);
      expect(part.recolor?.tintHex).toBe("#FFCC66");
    }

    // Splitting at the very start tip (arcLength = 0) safely no-ops
    expect(splitPathAtArcLength(stringLights, 0.02)).toHaveLength(1);
  });

  it("opens closed wall loops cleanly even at corner vertex #0 (arcLength = 0) without degenerate segments", () => {
    const box: WallSegment = {
      id: "w-box-v0",
      assetId: "walls/stone.png",
      points: [
        { x: 0, y: 0 },
        { x: 6, y: 0 },
        { x: 6, y: 4 },
        { x: 0, y: 4 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.4,
      blocksLight: true,
    };

    const opened = splitWallAtArcLength(box, 0, "ws-v0");
    expect(opened).toHaveLength(1);
    expect(opened[0].closed).toBe(false);
    expect(opened[0].points).toHaveLength(5);
    expect(opened[0].points[0]).toEqual({ x: 0, y: 0 });
    expect(opened[0].points[4]).toEqual({ x: 0, y: 0 });
  });

  it("re-binds attached portals to the nearest surviving wall half after split and detaches portals inside a breach gap", () => {
    const origWall: WallSegment = {
      id: "w-orig",
      assetId: "walls/stone.png",
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.4,
      blocksLight: true,
    };
    const portals: PortalNode[] = [
      {
        id: "door-left",
        assetId: "portals/door.png",
        kind: "door",
        wallId: "w-orig",
        x: 2,
        y: 0,
        rotationRad: 0,
        widthCells: 1.2,
        closed: true,
        locked: false,
        blocksLightWhenClosed: true,
      },
      {
        id: "door-mid",
        assetId: "portals/door.png",
        kind: "door",
        wallId: "w-orig",
        x: 5,
        y: 0,
        rotationRad: 0,
        widthCells: 1.2,
        closed: true,
        locked: false,
        blocksLightWhenClosed: true,
      },
      {
        id: "door-right",
        assetId: "portals/door.png",
        kind: "door",
        wallId: "w-orig",
        x: 8.5,
        y: 0,
        rotationRad: 0,
        widthCells: 1.2,
        closed: true,
        locked: false,
        blocksLightWhenClosed: true,
      },
    ];

    const splitWalls = splitWallAtArcLength(origWall, 5, "ws-p");
    const rebound = rebindPortalsAfterWallCut(portals, "w-orig", splitWalls)!;
    expect(rebound.find((p) => p.id === "door-left")?.wallId).toBe(splitWalls[0].id);
    expect(rebound.find((p) => p.id === "door-right")?.wallId).toBe(splitWalls[1].id);

    // Breach from x=4..6 -> door-mid at x=5 detaches cleanly without being deleted
    const breachedWalls: WallSegment[] = [
      { ...origWall, id: "wb-a", points: [{ x: 0, y: 0 }, { x: 4, y: 0 }] },
      { ...origWall, id: "wb-b", points: [{ x: 6, y: 0 }, { x: 10, y: 0 }] },
    ];
    const reboundBreach = rebindPortalsAfterWallCut(portals, "w-orig", breachedWalls)!;
    expect(reboundBreach).toHaveLength(3);
    expect(reboundBreach.find((p) => p.id === "door-left")?.wallId).toBe("wb-a");
    expect(reboundBreach.find((p) => p.id === "door-mid")?.wallId).toBeUndefined();
    expect(reboundBreach.find((p) => p.id === "door-right")?.wallId).toBe("wb-b");
  });

  it("splits open World Rivers (interpolating width) and World Trails cleanly", () => {
    const river: WorldRiver = {
      id: "rv-1",
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      startWidthCells: 0.4,
      endWidthCells: 1.6,
      meanderRoughness: 0.2,
      meanderScale: 1,
      curved: false,
      seed: 42,
      fadeMouth: true,
      fadeSource: true,
      mouthFadeRatio: 0.2,
      clipToLand: true,
      colorHex: "#38BDF8",
      bankColorHex: "#1E3A5F",
    };
    const rParts = splitWorldRiverAtArcLength(river, 5, "rs-test");
    expect(rParts).toHaveLength(2);
    expect(rParts[0].startWidthCells).toBeCloseTo(0.4, 2);
    expect(rParts[0].endWidthCells).toBeCloseTo(1.0, 2);
    expect(rParts[1].startWidthCells).toBeCloseTo(1.0, 2);
    expect(rParts[1].endWidthCells).toBeCloseTo(1.6, 2);

    const trail: WorldTrail = {
      id: "tr-1",
      points: [
        { x: 0, y: 0 },
        { x: 8, y: 0 },
      ],
      style: "double_road",
      widthCells: 0.35,
      colorHex: "#A16207",
      outlineColorHex: "#451A03",
      dashScale: 1,
      curved: false,
      opacity: 0.9,
    };
    const tParts = splitWorldTrailAtArcLength(trail, 4, "ts-test");
    expect(tParts).toHaveLength(2);
    expect(tParts[0].points[1]).toEqual({ x: 4, y: 0 });
    expect(tParts[1].points[0]).toEqual({ x: 4, y: 0 });
  });

  it("commits insertEntityVertexAt and splitPathAt atomically in documentStore with full Undo/Redo and post-split selection", () => {
    const st = useDocumentStore.getState();
    const pathId = `p-unit-${Date.now()}`;
    st.addPath({
      id: pathId,
      assetId: "paths/berlin_curb_gutter.png",
      points: [
        { x: 2, y: 2 },
        { x: 12, y: 2 },
      ],
      widthCells: 0.8,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 1,
      blocksScatter: false,
    });
    const sel = useDocumentStore.getState().selection!;
    expect(sel.kind).toBe("path");

    // 1. Insert midpoint node via store action
    const insertedOk = useDocumentStore.getState().insertEntityVertexAt(sel, 0, undefined, true);
    expect(insertedOk).toBe(true);
    const afterInsert = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === sel.layerId)
      ?.paths?.find((p) => p.id === pathId)!;
    expect(afterInsert.points).toHaveLength(3);
    expect(afterInsert.points[1]).toEqual({ x: 7, y: 2 });

    // 2. Split at midpoint of section #1 (x = 7 -> arcLength = 5)
    const arcHit = computeArcLengthAtPoint(
      { points: afterInsert.points, closed: false, curved: false },
      { x: 7, y: 2 },
    )!;
    const splitOk = useDocumentStore.getState().splitPathAt(sel.layerId, pathId, arcHit.arcLength);
    expect(splitOk).toBe(true);

    // Selection remains active on the first newly split half (never dropped to null!)
    const nextSel = useDocumentStore.getState().selection;
    expect(nextSel?.kind).toBe("path");
    expect(nextSel?.id).not.toBe(pathId);

    const pathsAfterSplit = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === sel.layerId)
      ?.paths?.filter((p) => p.id.includes(pathId))!;
    expect(pathsAfterSplit).toHaveLength(2);

    // 3. Single Ctrl+Z undo restores the unsplit 3-point path cleanly!
    useDocumentStore.getState().undo();
    const restored = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === sel.layerId)
      ?.paths?.find((p) => p.id === pathId);
    expect(restored?.points).toHaveLength(3);
  });
});
