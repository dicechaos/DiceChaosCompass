import { describe, expect, it } from "vitest";
import {
  BUILTIN_OBJECT_TEMPLATES,
  buildTemplateFromObjects,
} from "@/data/objectTemplates";
import {
  buildTemplatePreviewSignature,
  clearTemplatePreviewCache,
  computeTemplatePreviewBounds,
  computeTemplatePreviewItems,
  computeTemplatePreviewLayout,
  resolveTemplatePreviewUrl,
} from "@/engine/templatePreviewRenderer";
import { DEFAULT_RECOLOR, type ObjectStamp, type ObjectTemplate, type VaultAsset } from "@/types/map";

describe("templatePreviewRenderer — Prefab Composite Geometry, Framing & Cache Keys", () => {
  it("computes exact tight rotated-OBB bounds without clipping on 45-degree rotated items", () => {
    const rot45 = Math.PI / 4;
    const bounds = computeTemplatePreviewBounds([
      { x: 0, y: 0, widthCells: 4, heightCells: 2, rotationRad: rot45 },
    ]);
    // Exact rotated half-extents: (|cos45|*2 + |sin45|*1) = 3 * sqrt(2)/2 ≈ 2.12132
    const expectedHalf = 3 * Math.SQRT1_2;
    expect(bounds.widthCells).toBeCloseTo(expectedHalf * 2, 5);
    expect(bounds.heightCells).toBeCloseTo(expectedHalf * 2, 5);
    expect(bounds.cx).toBeCloseTo(0, 5);
    expect(bounds.cy).toBeCloseTo(0, 5);

    const layout = computeTemplatePreviewLayout(
      [{ x: 0, y: 0, widthCells: 4, heightCells: 2, rotationRad: rot45 }],
      200,
      100,
      { paddingPx: 10 },
    );
    // Every projected corner must sit cleanly inside [paddingPx, width/height - paddingPx]
    const corners = [
      [-2, -1],
      [2, -1],
      [2, 1],
      [-2, 1],
    ];
    for (const [lx, ly] of corners) {
      const rx = lx * Math.cos(rot45) - ly * Math.sin(rot45);
      const ry = lx * Math.sin(rot45) + ly * Math.cos(rot45);
      const sx = layout.originX + rx * layout.cellPx;
      const sy = layout.originY + ry * layout.cellPx;
      expect(sx).toBeGreaterThanOrEqual(layout.paddingPx - 1e-4);
      expect(sx).toBeLessThanOrEqual(layout.widthPx - layout.paddingPx + 1e-4);
      expect(sy).toBeGreaterThanOrEqual(layout.paddingPx - 1e-4);
      expect(sy).toBeLessThanOrEqual(layout.heightPx - layout.paddingPx + 1e-4);
    }
  });

  it("frames all 38 built-in prefabs with valid finite bounds, zOrder sorting, and zero corner clipping", () => {
    expect(BUILTIN_OBJECT_TEMPLATES.length).toBeGreaterThanOrEqual(30);
    for (const tpl of BUILTIN_OBJECT_TEMPLATES) {
      const items = computeTemplatePreviewItems(tpl);
      expect(items.length).toBe(tpl.items.length);
      // Verify monotonic ascending zOrder
      for (let i = 1; i < items.length; i++) {
        expect(items[i].zOrder ?? 14).toBeGreaterThanOrEqual(items[i - 1].zOrder ?? 14);
      }

      const layout = computeTemplatePreviewLayout(items, 196, 96, { paddingPx: 8 });
      expect(Number.isFinite(layout.cellPx)).toBe(true);
      expect(layout.cellPx).toBeGreaterThan(1);
      expect(layout.bounds.widthCells).toBeGreaterThan(0.2);
      expect(layout.bounds.heightCells).toBeGreaterThan(0.2);

      // Verify every single rotated corner of every member prop stays inside [pad, size - pad]
      for (const it of items) {
        const hw = it.widthCells * 0.5;
        const hh = it.heightCells * 0.5;
        const c = Math.cos(it.rotationRad || 0);
        const s = Math.sin(it.rotationRad || 0);
        for (const [lx, ly] of [
          [-hw, -hh],
          [hw, -hh],
          [hw, hh],
          [-hw, hh],
        ]) {
          const sx = layout.originX + (it.x + lx * c - ly * s) * layout.cellPx;
          const sy = layout.originY + (it.y + lx * s + ly * c) * layout.cellPx;
          expect(sx, `${tpl.id}:${it.assetId} X out of bounds`).toBeGreaterThanOrEqual(
            layout.paddingPx - 1e-3,
          );
          expect(sx, `${tpl.id}:${it.assetId} X out of bounds`).toBeLessThanOrEqual(
            layout.widthPx - layout.paddingPx + 1e-3,
          );
          expect(sy, `${tpl.id}:${it.assetId} Y out of bounds`).toBeGreaterThanOrEqual(
            layout.paddingPx - 1e-3,
          );
          expect(sy, `${tpl.id}:${it.assetId} Y out of bounds`).toBeLessThanOrEqual(
            layout.heightPx - layout.paddingPx + 1e-3,
          );
        }
      }
    }
  });

  it("handles group rotation/flips, empty templates, custom saved groups, and invalidates signatures on edits", () => {
    clearTemplatePreviewCache();
    const emptyTpl: ObjectTemplate = {
      id: "tpl-empty",
      name: "Empty",
      category: "saved",
      description: "",
      accentHex: "#E5A93C",
      isBuiltIn: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      items: [],
    };
    const emptyLayout = computeTemplatePreviewLayout(computeTemplatePreviewItems(emptyTpl), 180, 90);
    expect(emptyLayout.bounds.widthCells).toBe(1);
    expect(emptyLayout.bounds.heightCells).toBe(1);

    const mkStamp = (id: string, x: number, y: number, tintHex?: string): ObjectStamp => ({
      id,
      assetId: "props/crate.png",
      x,
      y,
      widthCells: 1.5,
      heightCells: 1.0,
      rotationRad: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      zOrder: 14,
      castsShadow: true,
      locked: false,
      recolor: tintHex
        ? { ...DEFAULT_RECOLOR, enabled: true, tintHex }
        : { ...DEFAULT_RECOLOR },
    });

    const custom = buildTemplateFromObjects(
      [mkStamp("a", 4, 4), mkStamp("b", 7, 4, "#38BDF8")],
      "Custom Crate Pair",
    );
    const items0 = computeTemplatePreviewItems(custom);
    const items90 = computeTemplatePreviewItems(custom, { rotationRad: Math.PI / 2 });
    const b0 = computeTemplatePreviewBounds(items0);
    const b90 = computeTemplatePreviewBounds(items90);
    // 90° rotation swaps horizontal spread (4.5×1.0) into vertical spread (1.0×4.5)
    expect(b0.widthCells).toBeCloseTo(4.5, 4);
    expect(b0.heightCells).toBeCloseTo(1.0, 4);
    expect(b90.widthCells).toBeCloseTo(1.0, 4);
    expect(b90.heightCells).toBeCloseTo(4.5, 4);

    // Cache signatures must differ on transform, size, flip, or recolor change
    const sigBase = buildTemplatePreviewSignature(custom, 196, 96, { dpr: 2 });
    const sigRot = buildTemplatePreviewSignature(custom, 196, 96, {
      dpr: 2,
      rotationRad: Math.PI / 4,
    });
    const sigFlip = buildTemplatePreviewSignature(custom, 196, 96, { dpr: 2, flipX: true });
    const customRecolored: ObjectTemplate = {
      ...custom,
      items: custom.items.map((it, idx) =>
        idx === 1
          ? {
              ...it,
              recolor: {
                ...DEFAULT_RECOLOR,
                ...(it.recolor ?? {}),
                enabled: true,
                tintHex: "#EF4444",
              },
            }
          : it,
      ),
    };
    const sigRecolor = buildTemplatePreviewSignature(customRecolored, 196, 96, { dpr: 2 });
    expect(sigBase).not.toBe(sigRot);
    expect(sigBase).not.toBe(sigFlip);
    expect(sigBase).not.toBe(sigRecolor);

    // URL resolver prefers thumbUrl for cards and full url when preferThumb=false
    const fakeLookup = new Map<string, VaultAsset>([
      [
        "props/crate.png",
        {
          id: "props/crate.png",
          sourceId: "test",
          sourceName: "Test",
          sourceKind: "dcpack",
          internalPath: "props/crate.png",
          displayName: "Crate",
          category: "object",
          url: "/assets/full/crate.png",
          thumbUrl: "/assets/thumbs/crate.webp",
          widthPx: 256,
          heightPx: 256,
          defaultPpi: 128,
          drawMode: "normal",
          dominantHex: "#8B5A2B",
          castsShadow: true,
          isFavorite: false,
          tags: [],
        },
      ],
    ]);
    expect(resolveTemplatePreviewUrl("props/crate.png", fakeLookup, true)).toBe(
      "/assets/thumbs/crate.webp",
    );
    expect(resolveTemplatePreviewUrl("props/crate.png", fakeLookup, false)).toBe(
      "/assets/full/crate.png",
    );
  });
});
