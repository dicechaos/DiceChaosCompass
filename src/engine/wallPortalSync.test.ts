import { describe, expect, it } from "vitest";
import {
  cutWallSegmentsForPortals,
  distanceToWall,
  extractLightOccluders,
} from "@/engine/geometry";
import {
  findAttachedWallPortals,
  syncPortalsForWallEdit,
} from "@/engine/wallEngine";
import { useDocumentStore } from "@/store/documentStore";
import type { PortalNode, WallSegment } from "@/types/map";

function makeWall(overrides: Partial<WallSegment> = {}): WallSegment {
  return {
    id: "w-room",
    assetId: "walls/grunderzeit_brick_wall.png",
    points: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 8 },
      { x: 0, y: 8 },
    ],
    closed: true,
    curved: false,
    thicknessCells: 0.22,
    blocksLight: true,
    ...overrides,
  };
}

function makePortal(overrides: Partial<PortalNode> = {}): PortalNode {
  return {
    id: "p-door-1",
    assetId: "portals/jugendstil_brass_door.png",
    kind: "door",
    wallId: "w-room",
    x: 5,
    y: 0,
    rotationRad: 0,
    widthCells: 1.5,
    closed: true,
    locked: false,
    blocksLightWhenClosed: true,
    ...overrides,
  };
}

describe("Wall-to-Portal Sync Engine & Curved Wall Cutouts", () => {
  it("translates attached portals by exact (dx, dy) on whole-wall move and leaves other walls untouched", () => {
    const prevWall = makeWall();
    const nextWall = makeWall({
      points: prevWall.points.map((pt) => ({ x: pt.x + 3.5, y: pt.y - 2.25 })),
    });
    const doorOnRoom = makePortal({ id: "p-north", x: 5, y: 0, rotationRad: 0 });
    const otherDoor = makePortal({ id: "p-other", wallId: "w-other", x: 20, y: 20, rotationRad: Math.PI / 2 });

    const res = syncPortalsForWallEdit(prevWall, nextWall, [doorOnRoom, otherDoor]);
    expect(res.changed).toBe(true);
    expect(res.movedPortalIds).toEqual(["p-north"]);
    const moved = res.portals.find((p) => p.id === "p-north")!;
    expect(moved.x).toBeCloseTo(8.5, 4);
    expect(moved.y).toBeCloseTo(-2.25, 4);
    expect(moved.rotationRad).toBe(0);
    // Unrelated wall's portal must never move
    expect(res.portals.find((p) => p.id === "p-other")).toEqual(otherDoor);
  });

  it("curves a wall section onto an arch, rotates door tangent without flipping swing direction, and leaves untouched room walls fixed", () => {
    const prevWall = makeWall();
    // Curve only segment 0 (top wall 0,0 -> 10,0) into a 180-deg semicircle with apex at (5, -5)!
    const nextWall = makeWall({
      segmentCurves: [-5, null, null, null],
    });
    // Door 1 sits at the exact midpoint of segment 0 with reversed angle PI (testing swing-parity preservation!)
    const doorTop = makePortal({ id: "p-top", x: 5, y: 0, rotationRad: Math.PI });
    // Door 2 sits on segment 2 (bottom wall 10,8 -> 0,8) which did NOT change at all!
    const doorBottom = makePortal({ id: "p-bot", x: 5, y: 8, rotationRad: Math.PI });

    const res = syncPortalsForWallEdit(prevWall, nextWall, [doorTop, doorBottom]);
    expect(res.changed).toBe(true);
    const topMoved = res.portals.find((p) => p.id === "p-top")!;
    const botUnchanged = res.portals.find((p) => p.id === "p-bot")!;

    // Midpoint of sagitta=-5 semicircle from (0,0) to (10,0) has apex at (5, -5)
    expect(topMoved.x).toBeCloseTo(5, 2);
    expect(topMoved.y).toBeCloseTo(-5, 2);
    // Tangent at apex is 0 rad, and parity was anti-parallel (PI), so rotation must stay ~PI (no swing flip!)
    expect(Math.abs(Math.abs(topMoved.rotationRad) - Math.PI)).toBeLessThan(0.05);

    // Door on untouched bottom wall MUST remain at exact prior coordinates
    expect(botUnchanged.x).toBe(5);
    expect(botUnchanged.y).toBe(8);
    expect(botUnchanged.rotationRad).toBe(Math.PI);

    // Arc-length cutout on the strongly curved wall must carve a clean gap around (5, -5)
    const carved = cutWallSegmentsForPortals(nextWall, [topMoved]);
    for (const [a, b] of carved) {
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;
      // No carved masonry sub-segment midpoint should lie inside the door opening (radius ~0.6 sq)
      expect(Math.hypot(midX - topMoved.x, midY - topMoved.y)).toBeGreaterThan(0.55);
    }

    // Open door on curved wall must also punch a clean gap in light occluders!
    const openDoor: PortalNode = { ...topMoved, closed: false };
    const occluders = extractLightOccluders([nextWall], [openDoor]);
    for (const seg of occluders) {
      const mx = (seg.ax + seg.bx) * 0.5;
      const my = (seg.ay + seg.by) * 0.5;
      expect(Math.hypot(mx - openDoor.x, my - openDoor.y)).toBeGreaterThan(0.6);
    }
  });

  it("respects wallId so portals near T-junctions never carve adjacent unrelated walls", () => {
    const wallA = makeWall({
      id: "w-a",
      closed: false,
      points: [
        { x: 0, y: 0 },
        { x: 8, y: 0 },
      ],
    });
    const wallB = makeWall({
      id: "w-b",
      closed: false,
      points: [
        { x: 4, y: 0 },
        { x: 4, y: 8 },
      ],
    });
    const doorOnA = makePortal({ id: "p-a", wallId: "w-a", x: 4.1, y: 0, widthCells: 1.5 });

    const carvedA = cutWallSegmentsForPortals(wallA, [doorOnA]);
    const carvedB = cutWallSegmentsForPortals(wallB, [doorOnA]);
    // Wall A gets split into 2 pieces around doorOnA; Wall B stays 1 single uncut segment!
    expect(carvedA.length).toBe(2);
    expect(carvedB.length).toBe(1);
    expect(carvedB[0][0]).toEqual({ x: 4, y: 0 });
    expect(carvedB[0][1]).toEqual({ x: 4, y: 8 });
  });

  it("seats a door cleanly beside the new corner when dragging the + midpoint handle into a bend", () => {
    // Reproduces user's exact screenshot: diagonal wall with door right at midpoint (u = 0.50),
    // then midpoint vertex is inserted and pulled outward into a sharp bend!
    const prevWall = makeWall({
      id: "w-diag",
      closed: false,
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
      ],
    });
    const doorMid = makePortal({
      id: "p-mid",
      wallId: "w-diag",
      x: 5,
      y: 5,
      rotationRad: Math.PI / 4,
      widthCells: 1.5,
    });
    // Inserted corner pulled 4 squares outward to (8, 2)
    const nextWall = makeWall({
      id: "w-diag",
      closed: false,
      points: [
        { x: 0, y: 0 },
        { x: 8, y: 2 },
        { x: 10, y: 10 },
      ],
    });

    const res = syncPortalsForWallEdit(prevWall, nextWall, [doorMid], {
      insertedVertexIndex: 1,
    });
    expect(res.changed).toBe(true);
    const moved = res.portals[0];
    // Door MUST sit flush on the reshaped wall (dist < 0.02) and NOT stranded at (5, 5)!
    const hit = distanceToWall({ x: moved.x, y: moved.y }, nextWall);
    expect(hit.dist).toBeLessThan(0.02);
    expect(Math.hypot(moved.x - 5, moved.y - 5)).toBeGreaterThan(1.5);
    // And because the bend at (8, 2) is sharp, corner clearance seats it away from the corner apex!
    expect(Math.hypot(moved.x - 8, moved.y - 2)).toBeGreaterThan(0.65);
  });

  it("remaps doors on vertex removal, detaches closing-edge doors on open loop, and promotes flush unbound portals", () => {
    const prevWall = makeWall({ id: "w-poly" });
    // Unbound flush portal on right wall (10, 4) — no wallId yet!
    const flushUnbound = makePortal({ id: "p-unbound", wallId: undefined, x: 10, y: 4, rotationRad: Math.PI / 2 });
    // Closing-edge portal on left wall (0, 4)
    const closingDoor = makePortal({ id: "p-close", wallId: "w-poly", x: 0, y: 4, rotationRad: -Math.PI / 2 });

    expect(findAttachedWallPortals(prevWall, [flushUnbound, closingDoor], [prevWall])).toHaveLength(2);

    // Toggle closed -> open: closingDoor detaches cleanly, flushUnbound stays bound to w-poly
    const openedWall = makeWall({ id: "w-poly", closed: false });
    const resOpen = syncPortalsForWallEdit(prevWall, openedWall, [flushUnbound, closingDoor]);
    expect(resOpen.portals.find((p) => p.id === "p-close")?.wallId).toBeUndefined();
    expect(resOpen.portals.find((p) => p.id === "p-unbound")?.wallId).toBe("w-poly");

    // Removing corner 0 on a closed wall merges closing edge (seg 3) and top edge (seg 0)
    const removedCorner0 = makeWall({
      id: "w-poly",
      points: prevWall.points.slice(1),
    });
    const resRem = syncPortalsForWallEdit(prevWall, removedCorner0, [closingDoor]);
    const movedClose = resRem.portals[0];
    expect(distanceToWall({ x: movedClose.x, y: movedClose.y }, removedCorner0).dist).toBeLessThan(0.02);
  });

  it("syncs, duplicates, deletes, and undoes walls + attached portals atomically in documentStore", () => {
    const st = useDocumentStore.getState();
    const wId = `w-sync-store-${Date.now()}`;
    const pId = `p-sync-store-${Date.now()}`;
    st.addWall({
      id: wId,
      assetId: "walls/grunderzeit_brick_wall.png",
      points: [
        { x: 2, y: 2 },
        { x: 10, y: 2 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.22,
      blocksLight: true,
    });
    const wallLayerId = useDocumentStore.getState().selection!.layerId;
    useDocumentStore.getState().addPortal({
      id: pId,
      assetId: "portals/jugendstil_brass_door.png",
      kind: "door",
      wallId: wId,
      x: 6,
      y: 2,
      rotationRad: 0,
      widthCells: 1.5,
      closed: true,
      locked: false,
      blocksLightWhenClosed: true,
    });

    const getPortal = (id: string) =>
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === wallLayerId)
        ?.portals?.find((p) => p.id === id);

    // 1. Curve section 0 into a 90-deg arch -> door must move off y=2 cleanly!
    useDocumentStore.getState().setWallSegmentCurve(wallLayerId, wId, 0, -2.0, true);
    expect(getPortal(pId)!.y).toBeCloseTo(0, 1);

    // 2. Single-step Ctrl+Z undo restores BOTH wall and door back to y=2!
    useDocumentStore.getState().undo();
    expect(getPortal(pId)!.y).toBeCloseTo(2, 4);

    // 3. Duplicate wall -> clones attached door shifted by (1, 1) and bound to new wall!
    useDocumentStore.getState().setSelection({ kind: "wall", layerId: wallLayerId, id: wId });
    const countBeforeDup =
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === wallLayerId)?.portals
        ?.length ?? 0;
    useDocumentStore.getState().duplicateSelection(1, 1);
    const dupSel = useDocumentStore.getState().selection!;
    expect(dupSel.kind).toBe("wall");
    expect(dupSel.id).not.toBe(wId);
    const portalsAfterDup =
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === wallLayerId)?.portals ??
      [];
    expect(portalsAfterDup.length).toBe(countBeforeDup + 1);
    const clonedDoor = portalsAfterDup.find((p) => p.wallId === dupSel.id);
    expect(clonedDoor).toBeDefined();
    expect(clonedDoor!.x).toBeCloseTo(7, 3);
    expect(clonedDoor!.y).toBeCloseTo(3, 3);

    // 4. Delete duplicated wall -> removes its hosted door too, and Undo restores both!
    useDocumentStore.getState().deleteSelection();
    const portalsAfterDel =
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === wallLayerId)?.portals ??
      [];
    expect(portalsAfterDel.find((p) => p.wallId === dupSel.id)).toBeUndefined();
    useDocumentStore.getState().undo();
    const portalsAfterUndoDel =
      useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === wallLayerId)?.portals ??
      [];
    expect(portalsAfterUndoDel.find((p) => p.wallId === dupSel.id)).toBeDefined();
  });
});
