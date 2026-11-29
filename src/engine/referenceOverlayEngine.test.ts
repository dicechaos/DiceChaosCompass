import { describe, expect, it } from "vitest";
import { createBlankMap } from "@/data/funicularShowcaseMap";
import { createBlankWorldMap } from "@/data/worldShowcaseMap";
import { resizeDocumentCanvas } from "@/engine/canvasResize";
import {
  computeCanvasExpansionForOverlay,
  computeFitOverlayRect,
  hitTestCurtainDivider,
  hitTestReferenceOverlayHandles,
  migrateLegacyWorldTraceOverlay,
  solveTwoPointAlignment,
} from "@/engine/referenceOverlayEngine";
import { useDocumentStore } from "@/store/documentStore";
import type { Point2D, ReferenceImageOverlay } from "@/types/map";

function applyOverlayTransform(
  pt: Point2D,
  before: ReferenceImageOverlay,
  after: {
    centerXCells: number;
    centerYCells: number;
    widthCells: number;
    heightCells: number;
    rotationDeg: number;
  },
): Point2D {
  // Express pt in normalized local coordinates of `before`, then project through `after`
  const rad0 = -((before.rotationDeg || 0) * Math.PI) / 180;
  const dx = pt.x - before.centerXCells;
  const dy = pt.y - before.centerYCells;
  const lx = (dx * Math.cos(rad0) - dy * Math.sin(rad0)) / before.widthCells;
  const ly = (dx * Math.sin(rad0) + dy * Math.cos(rad0)) / before.heightCells;

  const rad1 = ((after.rotationDeg || 0) * Math.PI) / 180;
  const sx = lx * after.widthCells;
  const sy = ly * after.heightCells;
  return {
    x: after.centerXCells + sx * Math.cos(rad1) - sy * Math.sin(rad1),
    y: after.centerYCells + sx * Math.sin(rad1) + sy * Math.cos(rad1),
  };
}

function makeSampleOverlay(overrides?: Partial<ReferenceImageOverlay>): ReferenceImageOverlay {
  return {
    refId: "ref-test-1",
    fileName: "WorldMap-3-7-25 (2).png",
    naturalWidth: 10118,
    naturalHeight: 6900,
    visible: true,
    locked: true,
    displayMode: "overlay",
    opacity: 0.45,
    diffIntensity: 0.95,
    placement: "above",
    tintPreset: "none",
    curtainPos: 0.5,
    curtainAxis: "vertical",
    centerXCells: 24,
    centerYCells: 16.5,
    widthCells: 48,
    heightCells: 32.734,
    rotationDeg: 0,
    lockAspect: true,
    ...overrides,
  };
}

describe("referenceOverlayEngine", () => {
  it("computes aspect-preserving contain & cover rects for 10K Tro'fraderra PNG on 48x33 atlas", () => {
    const natW = 10118;
    const natH = 6900;
    const aspect = natW / natH;

    const contain = computeFitOverlayRect(natW, natH, 48, 33, "contain");
    expect(contain.centerXCells).toBeCloseTo(24, 5);
    expect(contain.centerYCells).toBeCloseTo(16.5, 5);
    expect(contain.widthCells).toBeCloseTo(48, 5);
    expect(contain.heightCells).toBeCloseTo(48 / aspect, 5);
    expect(contain.widthCells / contain.heightCells).toBeCloseTo(aspect, 6);

    const cover = computeFitOverlayRect(natW, natH, 48, 33, "cover");
    expect(cover.heightCells).toBeCloseTo(33, 5);
    expect(cover.widthCells).toBeCloseTo(33 * aspect, 5);
    expect(cover.widthCells / cover.heightCells).toBeCloseTo(aspect, 6);

    // Portrait image onto landscape canvas
    const portraitContain = computeFitOverlayRect(1000, 2000, 40, 20, "contain");
    expect(portraitContain.heightCells).toBeCloseTo(20, 5);
    expect(portraitContain.widthCells).toBeCloseTo(10, 5);
  });

  it("solves 2-point landmark auto-alignment with rotation locked by default (scale + pan)", () => {
    const initial = makeSampleOverlay({
      centerXCells: 20,
      centerYCells: 14,
      widthCells: 40,
      heightCells: 27.28,
      rotationDeg: 0,
    });
    const refA = { x: 10, y: 12 };
    const refB = { x: 30, y: 12 };
    // Map is 1.25x larger and shifted (+4, +3)
    const mapA = { x: 12, y: 15 };
    const mapB = { x: 37, y: 15 };

    const solved = solveTwoPointAlignment(refA, refB, mapA, mapB, initial, {
      allowRotation: false,
    });
    expect(solved).not.toBeNull();
    expect(solved!.scaleRatio).toBeCloseTo(1.25, 5);
    expect(solved!.rotationDeg).toBe(0);
    expect(solved!.deltaDeg).toBe(0);

    const projA = applyOverlayTransform(refA, initial, solved!);
    const projB = applyOverlayTransform(refB, initial, solved!);
    expect(projA.x).toBeCloseTo(mapA.x, 4);
    expect(projA.y).toBeCloseTo(mapA.y, 4);
    expect(projB.x).toBeCloseTo(mapB.x, 4);
    expect(projB.y).toBeCloseTo(mapB.y, 4);
  });

  it("solves full similarity 2-point alignment with rotation enabled (for crooked scans)", () => {
    const initial = makeSampleOverlay({
      centerXCells: 15,
      centerYCells: 15,
      widthCells: 20,
      heightCells: 14,
      rotationDeg: 0,
    });
    const refA = { x: 10, y: 15 };
    const refB = { x: 20, y: 15 };
    // Rotate +30 deg, scale 1.5x, shift origin
    const rad = (30 * Math.PI) / 180;
    const mapA = { x: 14, y: 12 };
    const mapB = {
      x: mapA.x + 15 * Math.cos(rad),
      y: mapA.y + 15 * Math.sin(rad),
    };

    const solved = solveTwoPointAlignment(refA, refB, mapA, mapB, initial, {
      allowRotation: true,
    });
    expect(solved).not.toBeNull();
    expect(solved!.scaleRatio).toBeCloseTo(1.5, 5);
    expect(solved!.rotationDeg).toBeCloseTo(30, 2);

    const projA = applyOverlayTransform(refA, initial, solved!);
    const projB = applyOverlayTransform(refB, initial, solved!);
    expect(projA.x).toBeCloseTo(mapA.x, 3);
    expect(projA.y).toBeCloseTo(mapA.y, 3);
    expect(projB.x).toBeCloseTo(mapB.x, 3);
    expect(projB.y).toBeCloseTo(mapB.y, 3);
  });

  it("rejects degenerate 2-point landmark pairs safely", () => {
    const initial = makeSampleOverlay();
    expect(
      solveTwoPointAlignment(
        { x: 5, y: 5 },
        { x: 5.01, y: 5.01 },
        { x: 10, y: 10 },
        { x: 20, y: 10 },
        initial,
      ),
    ).toBeNull();
  });

  it("hit-tests unlocked transform handles and split-curtain divider cleanly", () => {
    const cam = { x: 100, y: 50, cellPx: 20 };
    const ov = makeSampleOverlay({
      locked: false,
      centerXCells: 10,
      centerYCells: 8,
      widthCells: 10,
      heightCells: 6,
      rotationDeg: 0,
      displayMode: "curtain",
      curtainPos: 0.5,
      curtainAxis: "vertical",
    });
    // Center screen = (300, 210), hw = 100, hh = 60
    expect(hitTestReferenceOverlayHandles({ x: 300, y: 210 }, ov, cam)).toBe("body");
    expect(hitTestReferenceOverlayHandles({ x: 200, y: 150 }, ov, cam)).toBe("nw");
    expect(hitTestReferenceOverlayHandles({ x: 400, y: 270 }, ov, cam)).toBe("se");
    expect(hitTestReferenceOverlayHandles({ x: 300, y: 150 - 26 }, ov, cam)).toBe("rotate");
    expect(hitTestReferenceOverlayHandles({ x: 50, y: 50 }, ov, cam)).toBeNull();

    // Split curtain hit test (viewport 1000x600 -> divider at x=500)
    expect(hitTestCurtainDivider({ x: 502, y: 200 }, ov, { w: 1000, h: 600 })).toBe(true);
    expect(hitTestCurtainDivider({ x: 320, y: 200 }, ov, { w: 1000, h: 600 })).toBe(false);
  });

  it("translates referenceOverlay coordinates cleanly during canvas expansion/crop", () => {
    const doc = createBlankMap("Resize Ref Test", 24, 18);
    doc.referenceOverlay = makeSampleOverlay({
      centerXCells: 12,
      centerYCells: 9,
      widthCells: 24,
      heightCells: 16,
    });
    const res = resizeDocumentCanvas(doc, {
      deltas: { top: 4, left: 6, right: 2, bottom: 0 },
    });
    expect(res.doc.referenceOverlay?.centerXCells).toBeCloseTo(18, 5);
    expect(res.doc.referenceOverlay?.centerYCells).toBeCloseTo(13, 5);
    expect(res.doc.referenceOverlay?.widthCells).toBeCloseTo(24, 5);
    expect(res.doc.referenceOverlay?.heightCells).toBeCloseTo(16, 5);
  });

  it("migrates legacy world.overlays.traceOverlay on document load and runs store 2-point alignment", () => {
    const legacy = migrateLegacyWorldTraceOverlay(
      {
        visible: true,
        imageUrl: "https://example.invalid/old-map.png",
        opacity: 0.4,
        aboveLand: false,
        scale: 1.1,
        offsetXCells: 2,
        offsetYCells: -1.5,
      },
      48,
      33,
    );
    expect(legacy).not.toBeNull();
    expect(legacy!.placement).toBe("below");
    expect(legacy!.centerXCells).toBeCloseTo(26, 5);
    expect(legacy!.centerYCells).toBeCloseTo(15, 5);

    // Verify loadDocumentJson auto-migrates legacy world traceOverlay cleanly
    const worldDoc = createBlankWorldMap({ title: "Legacy Migration World", widthCells: 48, heightCells: 33 });
    worldDoc.world!.overlays.traceOverlay = {
      visible: true,
      imageUrl: "https://example.invalid/trofraderra-old.png",
      opacity: 0.5,
      aboveLand: true,
      scale: 1,
      offsetXCells: 0,
      offsetYCells: 0,
    };
    const st = useDocumentStore.getState();
    expect(st.loadDocumentJson(JSON.stringify(worldDoc))).toBe(true);
    const loaded = useDocumentStore.getState().getActiveDoc();
    expect(loaded.referenceOverlay?.refId).toBe("https://example.invalid/trofraderra-old.png");
    expect(loaded.referenceOverlay?.placement).toBe("above");

    // Verify 4-click store alignment flow with rotation locked
    useDocumentStore.getState().setReferenceOverlay(
      makeSampleOverlay({
        centerXCells: 20,
        centerYCells: 15,
        widthCells: 40,
        heightCells: 28,
        rotationDeg: 0,
      }),
      false,
    );
    useDocumentStore.getState().startReferenceTwoPointAlign(false);
    expect(useDocumentStore.getState().referenceAlignState?.step).toBe("refA");
    useDocumentStore.getState().recordReferenceAlignClick({ x: 10, y: 15 });
    expect(useDocumentStore.getState().referenceAlignState?.step).toBe("mapA");
    useDocumentStore.getState().recordReferenceAlignClick({ x: 12, y: 16 });
    expect(useDocumentStore.getState().referenceAlignState?.step).toBe("refB");
    useDocumentStore.getState().recordReferenceAlignClick({ x: 30, y: 15 });
    expect(useDocumentStore.getState().referenceAlignState?.step).toBe("mapB");
    useDocumentStore.getState().recordReferenceAlignClick({ x: 36, y: 16 });
    expect(useDocumentStore.getState().referenceAlignState).toBeNull();

    const aligned = useDocumentStore.getState().getActiveDoc().referenceOverlay!;
    expect(aligned.widthCells).toBeCloseTo(48, 4); // scale = 24 / 20 = 1.2 -> 40 * 1.2 = 48
    expect(aligned.rotationDeg).toBe(0);
    expect(aligned.locked).toBe(true);
  });

  it("computes exact canvas expansion deltas when aligned overlay extends past bounds and preserves world biomeRasterBounds", () => {
    const ov = makeSampleOverlay({
      centerXCells: 24.1,
      centerYCells: 16.5,
      widthCells: 54.0,
      heightCells: 36.8,
      rotationDeg: 0,
    });
    const exp = computeCanvasExpansionForOverlay(ov, 48, 33);
    expect(exp.needsExpand).toBe(true);
    expect(exp.left).toBe(3);
    expect(exp.right).toBe(4);
    expect(exp.top).toBe(2);
    expect(exp.bottom).toBe(2);
    expect(exp.newWidth).toBe(55);
    expect(exp.newHeight).toBe(37);

    // Verify pad/crop World Atlas canvas expansion preserves biomeRasterB64 & translates biomeRasterBounds + referenceOverlay!
    const worldDoc = createBlankWorldMap({ title: "Expand Biome Raster Test", widthCells: 48, heightCells: 33 });
    worldDoc.world!.biomeRasterB64 = "data:image/png;base64,iVBORw0KGgo=";
    worldDoc.referenceOverlay = ov;
    const resized = resizeDocumentCanvas(worldDoc, {
      deltas: { top: exp.top, right: exp.right, bottom: exp.bottom, left: exp.left },
      worldStrategy: "pad_crop",
      pruneOutsideItems: false,
    });
    expect(resized.doc.canvas.widthCells).toBe(55);
    expect(resized.doc.canvas.heightCells).toBe(37);
    expect(resized.doc.world!.biomeRasterB64).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(resized.doc.world!.biomeRasterBounds).toEqual({
      x0: 3,
      y0: 2,
      x1: 51,
      y1: 35,
    });
    expect(resized.doc.referenceOverlay!.centerXCells).toBeCloseTo(27.1, 5);
    expect(resized.doc.referenceOverlay!.centerYCells).toBeCloseTo(18.5, 5);
    // After expanding to fit, no further expansion is needed!
    expect(
      computeCanvasExpansionForOverlay(resized.doc.referenceOverlay!, 55, 37).needsExpand,
    ).toBe(false);

    // Verify stepBackReferenceAlign steps backward cleanly
    useDocumentStore.getState().setReferenceOverlay(ov, false);
    useDocumentStore.getState().startReferenceTwoPointAlign(false);
    useDocumentStore.getState().recordReferenceAlignClick({ x: 5, y: 5 });
    expect(useDocumentStore.getState().referenceAlignState?.step).toBe("mapA");
    useDocumentStore.getState().stepBackReferenceAlign();
    expect(useDocumentStore.getState().referenceAlignState?.step).toBe("refA");
    useDocumentStore.getState().cancelReferenceTwoPointAlign();
  });
});
