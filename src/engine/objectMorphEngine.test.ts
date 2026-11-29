import { describe, expect, it } from "vitest";
import { buildTemplateFromObjects, expandTemplateAtPoint } from "@/data/objectTemplates";
import { getObjectObbCorners, getObjectWorldAabb } from "@/engine/groupTransform";
import {
  clampObjectMorphOffset,
  forwardMapObjectMorphLocal,
  getObjectMorphGuideLocal,
  getObjectMorphHandleLocal,
  getObjectMorphLocalBounds,
  hasActiveObjectMorph,
  hitTestMorphedObjectPoint,
  inverseMapObjectMorphLocal,
  normalizeObjectMorph,
  resolveObjectMorphAxis,
} from "@/engine/objectMorphEngine";
import { useDocumentStore } from "@/store/documentStore";
import { DEFAULT_RECOLOR, type ObjectStamp } from "@/types/map";

function makeStamp(overrides: Partial<ObjectStamp> = {}): ObjectStamp {
  return {
    id: "obj-morph-test",
    assetId: "props/funicular_tram.png",
    x: 10,
    y: 10,
    widthCells: 6,
    heightCells: 2,
    rotationRad: 0,
    flipX: false,
    flipY: false,
    opacity: 1,
    castsShadow: true,
    locked: false,
    recolor: { ...DEFAULT_RECOLOR },
    zOrder: 20,
    ...overrides,
  };
}

describe("Object Center-Point Morph Engine", () => {
  it("tracks the center morph handle 1:1 in both Bend (H/V) and Elastic Pull modes", () => {
    // Horizontal Bend (auto-detected axis "x" for 6x2)
    const hBend = makeStamp({
      morph: { mode: "bend", dx: 0.12, dy: -0.9 },
    });
    expect(resolveObjectMorphAxis(hBend)).toBe("x");
    const hHandle = getObjectMorphHandleLocal(hBend);
    expect(hHandle.x).toBeCloseTo(0.12 * 3, 4);
    expect(hHandle.y).toBeCloseTo(-0.9 * 1, 4);

    // Vertical Bend (auto-detected axis "y" for 2x6)
    const vBend = makeStamp({
      widthCells: 2,
      heightCells: 6,
      morph: { mode: "bend", dx: 0.85, dy: -0.1 },
    });
    expect(resolveObjectMorphAxis(vBend)).toBe("y");
    const vHandle = getObjectMorphHandleLocal(vBend);
    expect(vHandle.x).toBeCloseTo(0.85 * 1, 4);
    expect(vHandle.y).toBeCloseTo(-0.1 * 3, 4);

    // Elastic Pull
    const pull = makeStamp({
      widthCells: 4,
      heightCells: 4,
      morph: { mode: "pull", dx: 0.32, dy: -0.24 },
    });
    const pHandle = getObjectMorphHandleLocal(pull);
    expect(pHandle.x).toBeCloseTo(0.32 * 2, 4);
    expect(pHandle.y).toBeCloseTo(-0.24 * 2, 4);
  });

  it("clamps extreme Bend and Elastic Pull offsets inside mathematically fold-free bounds", () => {
    // Extreme Bend on a wide 6x2 prop and a square 4x4 prop
    for (const [w, h, axis] of [
      [6, 2, "x"],
      [4, 4, "x"],
      [2, 6, "y"],
    ] as const) {
      const clamped = clampObjectMorphOffset({ widthCells: w, heightCells: h }, "bend", axis, 5, -5);
      expect(clamped.clamped).toBe(true);
      const stamp = makeStamp({
        widthCells: w,
        heightCells: h,
        morph: { mode: "bend", axis, dx: clamped.dx, dy: clamped.dy },
      });
      // Check monotonicity along inner & outer ribbon edges (zero folding / self-reversal!)
      for (const side of [-1, 1]) {
        let prev =
          axis === "x"
            ? forwardMapObjectMorphLocal(stamp, -1, side)
            : forwardMapObjectMorphLocal(stamp, side, -1);
        for (let i = 1; i <= 16; i++) {
          const u = -1 + (2 * i) / 16;
          const cur =
            axis === "x"
              ? forwardMapObjectMorphLocal(stamp, u, side)
              : forwardMapObjectMorphLocal(stamp, side, u);
          const stepLen = Math.hypot(cur.x - prev.x, cur.y - prev.y);
          expect(stepLen).toBeGreaterThan(0.01);
          prev = cur;
        }
      }
    }

    // Extreme Elastic Pull: verify Jacobian > 0 across dense 21x21 grid
    const clampedPull = clampObjectMorphOffset({ widthCells: 4, heightCells: 4 }, "pull", "x", 3, -4);
    expect(clampedPull.clamped).toBe(true);
    expect(Math.hypot(clampedPull.dx, clampedPull.dy)).toBeLessThanOrEqual(0.561);
    const halfPi = Math.PI * 0.5;
    for (let iy = -10; iy <= 10; iy++) {
      const v = iy / 10;
      for (let ix = -10; ix <= 10; ix++) {
        const u = ix / 10;
        const cu = Math.cos(u * halfPi);
        const cv = Math.cos(v * halfPi);
        const wu = -halfPi * Math.sin(Math.PI * u) * cv * cv;
        const wv = -halfPi * cu * cu * Math.sin(Math.PI * v);
        const det = 1 + clampedPull.dx * wu + clampedPull.dy * wv;
        expect(det).toBeGreaterThan(0.08);
      }
    }
  });

  it("round-trips forward and inverse morph coordinates accurately for Bend and Elastic Pull", () => {
    const cases: ObjectStamp[] = [
      makeStamp({ morph: { mode: "bend", axis: "x", dx: 0.14, dy: -1.1 } }),
      makeStamp({
        widthCells: 2,
        heightCells: 6,
        morph: { mode: "bend", axis: "y", dx: 0.9, dy: -0.1 },
      }),
      makeStamp({
        widthCells: 4,
        heightCells: 4,
        morph: { mode: "pull", dx: -0.35, dy: 0.28 },
      }),
    ];

    const samples = [-0.85, -0.4, 0, 0.45, 0.85];
    for (const stamp of cases) {
      for (const u of samples) {
        for (const v of samples) {
          const fwd = forwardMapObjectMorphLocal(stamp, u, v);
          const inv = inverseMapObjectMorphLocal(stamp, fwd.x, fwd.y);
          expect(inv.u).toBeCloseTo(u, 2);
          expect(inv.v).toBeCloseTo(v, 2);
        }
      }
    }
  });

  it("expands bounding boxes and hit-tests the morphed silhouette (ignoring empty concave arch hollows)", () => {
    // 8x1.4 bridge bent strongly upward (-2.4 cells at center, way above flat top -0.7!)
    const bridge = makeStamp({
      x: 20,
      y: 20,
      widthCells: 8,
      heightCells: 1.4,
      morph: { mode: "bend", axis: "x", dx: 0, dy: -3.4 },
    });
    const bounds = getObjectMorphLocalBounds(bridge);
    const apex = getObjectMorphHandleLocal(bridge);
    expect(apex.y).toBeLessThan(-1.5);
    expect(bounds.minY).toBeLessThan(apex.y - 0.6);

    // Clicking the raised apex of the bent bridge MUST hit!
    expect(hitTestMorphedObjectPoint(bridge, { x: 20 + apex.x, y: 20 + apex.y })).toBe(true);
    // Clicking the empty hollow at the original flat center (20, 20) MUST miss!
    expect(hitTestMorphedObjectPoint(bridge, { x: 20, y: 20 })).toBe(false);

    // Flipped & rotated hit-test consistency
    const flippedRot = makeStamp({
      x: 20,
      y: 20,
      widthCells: 8,
      heightCells: 1.4,
      flipY: true,
      rotationRad: Math.PI / 2,
      morph: { mode: "bend", axis: "x", dx: 0, dy: -3.4 },
    });
    // flipY puts local apex at (0, +|apex.y|), then +90deg rotation puts world offset at (-|apex.y|, 0)
    const expectedWorldX = 20 - Math.abs(apex.y);
    expect(hitTestMorphedObjectPoint(flippedRot, { x: expectedWorldX, y: 20 })).toBe(true);
    expect(hitTestMorphedObjectPoint(flippedRot, { x: 20, y: 20 })).toBe(false);

    // OBB & World AABB must contain the bent apex!
    const aabb = getObjectWorldAabb(bridge);
    expect(aabb.minY).toBeLessThan(20 + apex.y);
    expect(getObjectObbCorners(bridge)).toHaveLength(4);

    // Guide helper returns curved spine samples
    const guide = getObjectMorphGuideLocal(bridge, 12);
    expect(guide.kind).toBe("bend");
    expect(guide.spine).toHaveLength(13);
    expect(normalizeObjectMorph({ mode: "bend", dx: 0.0001, dy: 0 })).toBeUndefined();
    expect(hasActiveObjectMorph(bridge)).toBe(true);
  });

  it("preserves morph across templates, duplication, and documentStore undo/redo", () => {
    const morphed = makeStamp({
      id: "obj-tpl-morph",
      morph: { mode: "bend", axis: "x", dx: 0.08, dy: -0.75 },
    });
    const tpl = buildTemplateFromObjects([morphed], "Curved Tram", "saved");
    expect(tpl.items[0].morph).toEqual(morphed.morph);
    const expanded = expandTemplateAtPoint(tpl, 30, 30, 0, 1);
    expect(expanded[0].morph).toEqual(morphed.morph);

    const st = useDocumentStore.getState();
    const objId = `obj-store-morph-${Date.now()}`;
    st.addObjectStamp(makeStamp({ id: objId, morph: undefined }));
    const sel = useDocumentStore.getState().selection;
    expect(sel?.kind).toBe("object");
    expect(sel?.id).toBe(objId);

    useDocumentStore.getState().setActiveMorphObjectId(objId);
    expect(useDocumentStore.getState().activeMorphObjectId).toBe(objId);

    useDocumentStore.getState().updateObjectStamp(
      sel!.layerId,
      objId,
      { morph: { mode: "pull", dx: 0.25, dy: -0.2 } },
      true,
    );
    const findObj = (id: string) =>
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === sel!.layerId)
        ?.objects?.find((o) => o.id === id);

    expect(findObj(objId)?.morph).toEqual({ mode: "pull", dx: 0.25, dy: -0.2 });

    // Duplicate preserves morph deeply
    useDocumentStore.getState().duplicateSelection(1, 1);
    const dupSel = useDocumentStore.getState().selection;
    expect(dupSel?.id).not.toBe(objId);
    expect(findObj(dupSel!.id)?.morph).toEqual({ mode: "pull", dx: 0.25, dy: -0.2 });
    // Selection change clears transient activeMorphObjectId
    expect(useDocumentStore.getState().activeMorphObjectId).toBeNull();

    // Undo duplicate + undo morph restores clean unmorphed stamp
    useDocumentStore.getState().undo();
    useDocumentStore.getState().undo();
    expect(findObj(objId)?.morph).toBeUndefined();
  });
});
