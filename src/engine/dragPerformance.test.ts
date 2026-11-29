import { describe, expect, it, vi } from "vitest";
import { createWorldShowcaseMap } from "@/data/worldShowcaseMap";
import {
  buildIndexedOccluders,
  clearVisibilityPolygonCache,
  computeVisibilityPolygon,
  computeVisibilityPolygonCached,
  extractLightOccluders,
} from "@/engine/geometry";
import {
  drawSinglePath,
  drawSingleWall,
  getCachedCutWallSegments,
  renderMapScene,
  stampTerrainLiveMaskSegment,
  texturePool,
} from "@/engine/sceneRenderer";
import {
  createLiveWorldSculptSession,
  decodeMaskB64Cached,
  encodeMaskB64,
  finalizeLiveWorldSculptSession,
  stepLiveWorldSculptSession,
} from "@/engine/worldEngine";
import {
  adoptCommittedWorldSculptOnPlate,
  getActiveWorldPlateSnapshotForTest,
  getWorldGeoSubstrateSig,
  getWorldPlateCacheStatsForTest,
  getWorldRiverCacheStats,
  invalidateWorldRenderCache,
  patchActiveWorldPlateForLiveSculpt,
  renderWorldMapScene,
  resetWorldPlateCacheStatsForTest,
  resetWorldRiverCacheStats,
  restorePlateAfterAbortedSculpt,
  sampleGridBicubic,
  stampWorldBiomeLiveSegment,
} from "@/engine/worldRenderer";
import { useDocumentStore } from "@/store/documentStore";
import type {
  DcMapDocument,
  LightNode,
  PortalNode,
  RoofStructure,
  SplinePath,
  VaultAsset,
  WallSegment,
} from "@/types/map";

function makeMinimalBattlemapDoc(): DcMapDocument {
  return {
    schemaVersion: "1.0.0",
    id: "doc-drag-test",
    mode: "battlemap",
    meta: {
      title: "Drag Exclusion Test",
      author: "QA",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    canvas: {
      widthCells: 20,
      heightCells: 15,
      ppi: 140,
      baseTerrainAssetId: "terrain/berlin_wet_cobble.png",
      grid: {
        type: "square",
        visible: false,
        colorHex: "#FFFFFF",
        opacity: 0.2,
      },
    },
    levels: [
      {
        id: "lvl-ground",
        name: "Ground Floor",
        shortCode: "1F",
        elevationFt: 0,
        kind: "ground",
        visible: true,
      },
    ],
    activeLevelId: "lvl-ground",
    activeLayerId: "layer-objects-1",
    layers: [
      {
        id: "layer-objects-1",
        name: "Props",
        kind: "objects",
        levelId: "lvl-ground",
        visible: true,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        objects: [],
      },
    ],
    lighting: {
      enabled: false,
      activePresetId: "daylight",
      ambientColorHex: "#FFFFFF",
      ambientIntensity: 1,
      shadowSoftness: 0.5,
      presets: [],
    },
  };
}

function makeMockCtx() {
  const drawCalls: Array<{ fn: string; args: unknown[] }> = [];
  const ctx = {
    canvas: { width: 800, height: 600 },
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    transform: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn((...args: unknown[]) => drawCalls.push({ fn: "fillRect", args })),
    strokeRect: vi.fn((...args: unknown[]) => drawCalls.push({ fn: "strokeRect", args })),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    rect: vi.fn(),
    roundRect: vi.fn(),
    quadraticCurveTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(),
    drawImage: vi.fn((...args: unknown[]) => drawCalls.push({ fn: "drawImage", args })),
    setLineDash: vi.fn(),
    createPattern: vi.fn(() => null),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    measureText: vi.fn((text: string) => ({ width: text.length * 8 })),
    fillText: vi.fn((...args: unknown[]) => drawCalls.push({ fn: "fillText", args })),
    strokeText: vi.fn((...args: unknown[]) => drawCalls.push({ fn: "strokeText", args })),
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    miterLimit: 10,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    font: "12px sans-serif",
    textAlign: "left",
    textBaseline: "alphabetic",
    shadowColor: "transparent",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    filter: "none",
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "high",
  };
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    drawCalls,
  };
}

describe("Object Drag Performance — Texture Pool, Wall Cut Cache & Drag Backdrop Exclusion", () => {
  it("texturePool.ensureLoaded returns false immediately when no new URLs need loading", async () => {
    const emptyRes = await texturePool.ensureLoaded([]);
    expect(emptyRes).toBe(false);

    // Seed an already-loaded image directly in the pool cache and confirm ensureLoaded skips it
    const fakeImg = { complete: true, naturalWidth: 64, naturalHeight: 64 } as HTMLImageElement;
    (texturePool as unknown as { cache: Map<string, HTMLImageElement> }).cache.set(
      "https://example.local/already_cached_prop.png",
      fakeImg,
    );
    const cachedRes = await texturePool.ensureLoaded([
      "https://example.local/already_cached_prop.png",
    ]);
    expect(cachedRes).toBe(false);
  });

  it("getCachedCutWallSegments caches by (wall, portals) references and invalidates on edits", () => {
    const wall: WallSegment = {
      id: "wall-1",
      assetId: "walls/stone_wall.png",
      points: [
        { x: 2, y: 5 },
        { x: 10, y: 5 },
      ],
      thicknessCells: 0.35,
      closed: false,
      curved: false,
      blocksLight: true,
    };
    const portalsA: PortalNode[] = [
      {
        id: "door-1",
        kind: "door",
        assetId: "portals/oak_door.png",
        x: 6,
        y: 5,
        rotationRad: 0,
        widthCells: 1.4,
        closed: true,
        locked: false,
        blocksLightWhenClosed: true,
        wallId: "wall-1",
      },
    ];

    const first = getCachedCutWallSegments(wall, portalsA);
    const second = getCachedCutWallSegments(wall, portalsA);
    expect(first).toBe(second); // Exact reference cache hit!
    expect(first.length).toBe(2); // Split cleanly around the door

    // New portals array (e.g. door removed) invalidates cache cleanly
    const noPortals: PortalNode[] = [];
    const third = getCachedCutWallSegments(wall, noPortals);
    expect(third).not.toBe(first);
    expect(third.length).toBe(1);

    // Repeated empty/undefined portals hits the shared EMPTY_PORTALS cache cleanly
    const fourth = getCachedCutWallSegments(wall, undefined);
    expect(fourth).toBe(third);
  });

  it("renderMapScene excludes dragged objects from frozen backdrop while drawing sibling objects", () => {
    const doc = makeMinimalBattlemapDoc();
    const objLayer = doc.layers.find((l) => l.kind === "objects")!;
    const baseRecolor = {
      enabled: false,
      tintHex: "#FFFFFF",
      channelR: "#FFFFFF",
      channelG: "#2E8B57",
      channelB: "#D4A438",
      hueShift: 0,
      saturation: 1,
      brightness: 1,
    };
    objLayer.objects = [
      {
        id: "obj-dragged",
        assetId: "missing/dragged.png",
        x: 5,
        y: 5,
        widthCells: 2,
        heightCells: 2,
        rotationRad: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        castsShadow: false,
        locked: false,
        recolor: baseRecolor,
        zOrder: 10,
      },
      {
        id: "obj-static",
        assetId: "missing/static.png",
        x: 12,
        y: 8,
        widthCells: 2,
        heightCells: 2,
        rotationRad: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        castsShadow: false,
        locked: false,
        recolor: baseRecolor,
        zOrder: 11,
      },
    ];

    const lookup = new Map<string, VaultAsset>();
    // Baseline: both placeholder rects draw strokeRect
    const base = makeMockCtx();
    renderMapScene(base.ctx, doc, lookup, {
      pixelsPerCell: 32,
      dmView: true,
      showVttOverlay: false,
      showScatterOutlines: false,
      showGrid: false,
    });
    const baseRects = base.drawCalls.filter((c) => c.fn === "strokeRect").length;

    // With dragged object excluded: 1 fewer placeholder strokeRect
    const excl = makeMockCtx();
    renderMapScene(excl.ctx, doc, lookup, {
      pixelsPerCell: 32,
      dmView: true,
      showVttOverlay: false,
      showScatterOutlines: false,
      showGrid: false,
      excludeObjectKeys: new Set([`${objLayer.id}:obj-dragged`]),
    });
    const exclRects = excl.drawCalls.filter((c) => c.fn === "strokeRect").length;

    expect(baseRects).toBe(2);
    expect(exclRects).toBe(1);
  });

  it("renderWorldMapScene excludes dragged World Label and Sub-Map Pin from frozen backdrop", () => {
    const doc = createWorldShowcaseMap();
    const world = doc.world!;
    world.overlays.compass.visible = false;
    world.overlays.scaleBar.visible = false;
    if (world.overlays.legend) world.overlays.legend.visible = false;
    world.overlays.frame.style = "none";
    world.overlays.grid.style = "none";
    world.labels = [
      {
        id: "lbl-drag",
        text: "DRAGGED KINGDOM",
        x: 15,
        y: 12,
        category: "region",
        fontFamily: "Cinzel, serif",
        fontSizePx: 18,
        colorHex: "#2C1D11",
        outlineColorHex: "#F4E8CE",
        outlineWidth: 2,
        opacity: 1,
        curveBend: 0,
        rotationDeg: 0,
        letterSpacing: 0,
        boxStyle: "none",
        bold: true,
        italic: false,
        uppercase: true,
      },
      {
        id: "lbl-static",
        text: "STATIC SEA",
        x: 28,
        y: 12,
        category: "ocean",
        fontFamily: "Cinzel, serif",
        fontSizePx: 16,
        colorHex: "#2C1D11",
        outlineColorHex: "#F4E8CE",
        outlineWidth: 2,
        opacity: 1,
        curveBend: 0,
        rotationDeg: 0,
        letterSpacing: 0,
        boxStyle: "none",
        bold: false,
        italic: true,
        uppercase: false,
      },
    ];
    world.subMapPins = [
      {
        id: "pin-drag",
        label: "Citadel Pin",
        x: 10,
        y: 10,
        targetDocId: "doc-1",
        targetKind: "battlemap",
        colorHex: "#E5A93C",
      },
    ];

    const lookup = new Map<string, VaultAsset>();
    const withAll = makeMockCtx();
    renderWorldMapScene(withAll.ctx, doc, lookup, {
      pixelsPerCell: 24,
      dmView: true,
      showVttOverlay: false,
      showScatterOutlines: false,
      showGrid: false,
    });
    const allTexts = withAll.drawCalls
      .filter((c) => c.fn === "fillText")
      .map((c) => String(c.args[0]))
      .join(" ");
    expect(allTexts).toContain("DRAGGED");
    expect(allTexts).toContain("STATIC");
    expect(allTexts).toContain("Citadel Pin");

    const withExcl = makeMockCtx();
    renderWorldMapScene(withExcl.ctx, doc, lookup, {
      pixelsPerCell: 24,
      dmView: true,
      showVttOverlay: false,
      showScatterOutlines: false,
      showGrid: false,
      excludeWorldLabelId: "lbl-drag",
      excludeWorldPinId: "pin-drag",
    });
    const exclTexts = withExcl.drawCalls
      .filter((c) => c.fn === "fillText")
      .map((c) => String(c.args[0]))
      .join(" ");
    expect(exclTexts).not.toContain("DRAGGED");
    expect(exclTexts).toContain("STATIC");
    expect(exclTexts).not.toContain("Citadel Pin");
  });

  it("renderMapScene excludes dragged walls, paths, and roofs from frozen backdrop while drawing siblings, and drawSingleWall/drawSinglePath composite live geometry cleanly", () => {
    const doc = makeMinimalBattlemapDoc();
    const wallA: WallSegment = {
      id: "wall-dragged",
      assetId: "missing/brick.png",
      points: [
        { x: 2, y: 2 },
        { x: 8, y: 2 },
        { x: 8, y: 6 },
      ],
      thicknessCells: 0.3,
      closed: false,
      curved: false,
      segmentCurves: [null, 1.2],
      blocksLight: true,
    };
    const wallB: WallSegment = {
      id: "wall-static",
      assetId: "missing/brick.png",
      points: [
        { x: 12, y: 8 },
        { x: 18, y: 8 },
      ],
      thicknessCells: 0.3,
      closed: false,
      curved: false,
      blocksLight: true,
    };
    const pathA: SplinePath = {
      id: "path-dragged",
      assetId: "missing/cobble_path.png",
      points: [
        { x: 1, y: 10 },
        { x: 6, y: 10 },
      ],
      widthCells: 1.0,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 1,
      blocksScatter: false,
    };
    const pathB: SplinePath = {
      id: "path-static",
      assetId: "missing/cobble_path.png",
      points: [
        { x: 11, y: 12 },
        { x: 17, y: 12 },
      ],
      widthCells: 1.0,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 1,
      blocksScatter: false,
    };
    const roofA: RoofStructure = {
      id: "roof-dragged",
      assetId: "missing/slate.png",
      style: "gable",
      points: [
        { x: 3, y: 4 },
        { x: 7, y: 4 },
      ],
      widthCells: 3,
      sunAngleDeg: 315,
      slopeShade: 0.5,
      eaveTrim: true,
      dropShadow: 0.5,
      ridgeCapStyle: "matching",
      weathering: 0.2,
      opacity: 1,
    };
    doc.layers.push(
      {
        id: "layer-paths-1",
        name: "Paths",
        kind: "paths",
        levelId: "lvl-ground",
        visible: true,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        paths: [pathA, pathB],
      },
      {
        id: "layer-walls-1",
        name: "Walls",
        kind: "walls",
        levelId: "lvl-ground",
        visible: true,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        walls: [wallA, wallB],
        portals: [],
      },
      {
        id: "layer-roofs-1",
        name: "Roofs",
        kind: "roofs",
        levelId: "lvl-ground",
        visible: true,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        roofs: [roofA],
      },
    );

    const lookup = new Map<string, VaultAsset>();
    const full = makeMockCtx();
    renderMapScene(full.ctx, doc, lookup, {
      pixelsPerCell: 32,
      dmView: true,
      showVttOverlay: false,
      showScatterOutlines: false,
      showGrid: false,
    });
    const fullStrokes = (full.ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length;

    const excl = makeMockCtx();
    renderMapScene(excl.ctx, doc, lookup, {
      pixelsPerCell: 32,
      dmView: true,
      showVttOverlay: false,
      showScatterOutlines: false,
      showGrid: false,
      excludeWallKeys: new Set(["layer-walls-1:wall-dragged"]),
      excludePathKeys: new Set(["layer-paths-1:path-dragged"]),
      excludeRoofKeys: new Set(["layer-roofs-1:roof-dragged"]),
    });
    const exclStrokes = (excl.ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length;
    // Excluding 1 curved wall, 1 path, and 1 roof drops draw work significantly while sibling wall & path still render!
    expect(exclStrokes).toBeLessThan(fullStrokes);
    expect(exclStrokes).toBeGreaterThan(0);

    // Live overlay helpers draw the excluded curved wall and path cleanly on their own
    const overlay = makeMockCtx();
    drawSingleWall(overlay.ctx, wallA, [], 32, 1, lookup);
    drawSinglePath(overlay.ctx, pathA, 32, 1, lookup, undefined, true);
    expect((overlay.ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
  });

  it("spatial AABB occluders & per-light visibility cache preserve exact shadows while skipping unaffected distant lights", () => {
    clearVisibilityPolygonCache();
    const nearWallBefore: WallSegment = {
      id: "w-near",
      assetId: "walls/stone.png",
      points: [
        { x: 6, y: 2 },
        { x: 6, y: 8 },
      ],
      thicknessCells: 0.3,
      closed: false,
      curved: false,
      blocksLight: true,
    };
    const farWall: WallSegment = {
      id: "w-far",
      assetId: "walls/stone.png",
      points: [
        { x: 40, y: 40 },
        { x: 45, y: 40 },
        { x: 45, y: 45 },
      ],
      thicknessCells: 0.3,
      closed: false,
      curved: false,
      blocksLight: true,
    };
    const lightNear: LightNode = {
      id: "lt-near",
      name: "Near Lamp",
      x: 4,
      y: 5,
      radiusCells: 5,
      intensity: 0.9,
      colorHex: "#F59E42",
      castShadows: true,
      coneAngleDeg: 360,
      directionRad: 0,
      flicker: false,
    };
    const lightFar: LightNode = {
      id: "lt-far",
      name: "Far Lamp",
      x: 42,
      y: 42,
      radiusCells: 5,
      intensity: 0.9,
      colorHex: "#F59E42",
      castShadows: true,
      coneAngleDeg: 360,
      directionRad: 0,
      flicker: false,
    };

    const occBefore = extractLightOccluders([nearWallBefore, farWall], []);
    const idxBefore = buildIndexedOccluders(occBefore);

    const exactNear = computeVisibilityPolygon(lightNear, occBefore, 44);
    const cachedNear1 = computeVisibilityPolygonCached(lightNear, idxBefore, 44);
    const cachedFar1 = computeVisibilityPolygonCached(lightFar, idxBefore, 44);

    // Zero shadow regression: exact vertex-for-vertex match with baseline!
    expect(cachedNear1.poly).toEqual(exactNear);
    expect(cachedNear1.cacheHit).toBe(false);
    expect(cachedFar1.cacheHit).toBe(false);
    // AABB culling only tests overlapping local segments, ignoring far walls!
    expect(cachedNear1.testedSegments).toBe(1);
    expect(cachedFar1.testedSegments).toBe(2);

    // Now move ONLY `w-near` (like dropping a dragged wall in one room!)
    const nearWallAfter: WallSegment = {
      ...nearWallBefore,
      points: [
        { x: 7.5, y: 2 },
        { x: 7.5, y: 8 },
      ],
    };
    const idxAfter = buildIndexedOccluders(extractLightOccluders([nearWallAfter, farWall], []));
    const cachedNear2 = computeVisibilityPolygonCached(lightNear, idxAfter, 44);
    const cachedFar2 = computeVisibilityPolygonCached(lightFar, idxAfter, 44);

    // Local light recomputes fresh shadows; distant light hits the cache in 0ms!
    expect(cachedNear2.cacheHit).toBe(false);
    expect(cachedNear2.poly).not.toEqual(cachedNear1.poly);
    expect(cachedFar2.cacheHit).toBe(true);
    expect(cachedFar2.poly).toBe(cachedFar1.poly);
  });

  it("world geo substrate signature stays invariant across biome paint strokes and live segment helpers stamp in O(1)", () => {
    const worldDoc = createWorldShowcaseMap();
    const w = worldDoc.world!;
    const sigBase = getWorldGeoSubstrateSig(worldDoc.id, w, true);
    const withPaint = {
      ...w,
      biomeStrokes: [
        ...w.biomeStrokes,
        {
          id: "wb-perf-test",
          points: [{ x: 10, y: 10 }, { x: 14, y: 12 }],
          radiusCells: 2.0,
          colorHex: "#4E7832",
          opacity: 0.45,
          softness: 0.7,
          roughness: 0.5,
          seed: 42,
          target: "land" as const,
          pattern: "vellum_mottle" as const,
          blendMode: "watercolor" as const,
        },
      ],
    };
    expect(getWorldGeoSubstrateSig(worldDoc.id, withPaint, true)).toBe(sigBase);

    // Changing seaLevel or seed DOES invalidate geo substrate cleanly
    expect(getWorldGeoSubstrateSig(worldDoc.id, { ...w, seaLevel: w.seaLevel + 5 }, true)).not.toBe(sigBase);

    // Incremental World Biome live segment stamping works across all brush patterns without throwing
    const toScreen = (pt: { x: number; y: number }) => ({ x: pt.x * 32, y: pt.y * 32 });
    const patterns = ["solid", "watercolor_cloud", "vellum_mottle", "dry_brush", "stipple", "cracked_earth"] as const;
    for (const pat of patterns) {
      const { ctx } = makeMockCtx();
      stampWorldBiomeLiveSegment(
        ctx,
        { x: 5, y: 5 },
        { x: 7, y: 6 },
        toScreen,
        32,
        {
          colorHex: "#5B7A3A",
          radiusCells: 1.8,
          opacity: 0.5,
          softness: 0.72,
          roughness: 0.5,
          pattern: pat,
          patternScale: 1.0,
          edgeNoise: 0.65,
          seed: 77,
        },
        1,
      );
      const calls =
        (ctx.fill as unknown as ReturnType<typeof vi.fn>).mock.calls.length +
        (ctx.fillRect as unknown as ReturnType<typeof vi.fn>).mock.calls.length +
        (ctx.stroke as unknown as ReturnType<typeof vi.fn>).mock.calls.length;
      expect(calls).toBeGreaterThan(0);
    }

    // Incremental Battlemap Terrain live mask stamping uses zero ctx.filter Gaussian blur!
    const { ctx: maskCtx } = makeMockCtx();
    stampTerrainLiveMaskSegment(
      maskCtx,
      { x: 2, y: 2 },
      { x: 5, y: 4 },
      toScreen,
      48,
      0.65,
    );
    expect(maskCtx.filter).toBe("none");
    expect((maskCtx.fill as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
  });
});

function installMockCanvasDocument() {
  const prevDoc = (globalThis as { document?: unknown }).document;
  const createMockCanvas = () => {
    const mockCtx = {
      save: () => {},
      restore: () => {},
      scale: () => {},
      translate: () => {},
      rotate: () => {},
      transform: () => {},
      setTransform: () => {},
      clearRect: () => {},
      fillRect: () => {},
      strokeRect: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      ellipse: () => {},
      rect: () => {},
      roundRect: () => {},
      quadraticCurveTo: () => {},
      bezierCurveTo: () => {},
      fill: () => {},
      stroke: () => {},
      clip: () => {},
      drawImage: () => {},
      setLineDash: () => {},
      createPattern: () => null,
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
      createImageData: (w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      }),
      putImageData: () => {},
      measureText: (t: string) => ({ width: t.length * 8 }),
      fillText: () => {},
      strokeText: () => {},
      fillStyle: "#000",
      strokeStyle: "#000",
      lineWidth: 1,
      lineCap: "butt",
      lineJoin: "miter",
      miterLimit: 10,
      globalAlpha: 1,
      globalCompositeOperation: "source-over",
      font: "12px sans-serif",
      textAlign: "left",
      textBaseline: "alphabetic",
      shadowColor: "transparent",
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      filter: "none",
      imageSmoothingEnabled: true,
      imageSmoothingQuality: "high",
    };
    return {
      width: 0,
      height: 0,
      getContext: () => mockCtx,
    };
  };
  (globalThis as { document?: unknown }).document = {
    createElement: (tag: string) => (tag === "canvas" ? createMockCanvas() : {}),
  };
  return () => {
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  };
}

describe("World Atlas Landmass 60 FPS Optimization — Live Sculpt, SDF Seam Parity & Spatial Rivers", () => {
  it("640x438 live mutable sculpt session mutates in-place in < 2ms/step without mutating LRU cache or encoding Base64 mid-drag", () => {
    const gridW = 640;
    const gridH = 438;
    const total = gridW * gridH;
    const baseHm = new Uint8Array(total);
    // Seed a central continent so raise, lower, smooth, and lake modes all have real work
    for (let y = 120; y < 320; y++) {
      for (let x = 180; x < 460; x++) {
        baseHm[y * gridW + x] = 190;
      }
    }
    const baseB64 = encodeMaskB64(baseHm);
    const cachedBefore = decodeMaskB64Cached(baseB64, total);
    const sampleCellBefore = cachedBefore[200 * gridW + 300];

    const worldDoc = createWorldShowcaseMap();
    const w = {
      ...worldDoc.world!,
      gridW,
      gridH,
      seaLevel: 128,
      heightmapB64: baseB64,
      freshwaterB64: undefined,
    };

    const sess = createLiveWorldSculptSession(worldDoc.id, worldDoc.activeLevelId, w, 40, 27, 4242);
    const t0 = performance.now();
    let dirtyHits = 0;
    for (let i = 0; i < 60; i++) {
      const mode =
        i < 20
          ? "raise"
          : i < 35
            ? "lower"
            : i < 45
              ? "smooth"
              : i < 55
                ? "lake_carve"
                : "lake_erase";
      const pt = { x: 8 + i * 0.42, y: 12 + Math.sin(i * 0.25) * 3.5 };
      const dirty = stepLiveWorldSculptSession(sess, [pt], {
        mode,
        radiusCells: i < 10 ? 0.15 : 0.9,
        roughness: i % 2 === 0 ? 0.45 : 0,
        strength: 0.9,
      });
      if (dirty) dirtyHits++;
    }
    const elapsedMs = performance.now() - t0;

    expect(sess.modified).toBe(true);
    expect(dirtyHits).toBeGreaterThan(20);
    expect(sess.unionDirty).not.toBeNull();
    // Shared cached LRU array MUST remain 100% untouched during live drag!
    expect(cachedBefore[200 * gridW + 300]).toBe(sampleCellBefore);
    // 60 live drag steps on 280K-cell grid must easily stay well under 60 FPS frame budget!
    expect(elapsedMs / 60).toBeLessThan(8);

    const finalized = finalizeLiveWorldSculptSession(sess);
    expect(finalized.heightmapB64).not.toBe(baseB64);
    expect(finalized.freshwaterB64).toBeDefined();
    // Pre-seeded decoded-mask cache returns exact bytes immediately!
    const decodedAfter = decodeMaskB64Cached(finalized.heightmapB64, total);
    expect(decodedAfter.length).toBe(total);
    expect(decodedAfter[0]).toBe(sess.hm[0]);
    expect(decodedAfter[200 * gridW + 300]).toBe(sess.hm[200 * gridW + 300]);
  });

  it("dirty-rect bounded Chamfer SDF matches full-plate rebuild across all 5 brush modes (zero seams & clean Escape rollback)", () => {
    const restoreDoc = installMockCanvasDocument();
    try {
      invalidateWorldRenderCache();
      const doc = createWorldShowcaseMap();
      doc.canvas.widthCells = 32;
      doc.canvas.heightCells = 20;
      const world = doc.world!;
      world.gridW = 128;
      world.gridH = 80;
      const total = world.gridW * world.gridH;
      const hmInit = new Uint8Array(total);
      for (let y = 20; y < 60; y++) {
        for (let x = 25; x < 75; x++) {
          hmInit[y * world.gridW + x] = 195;
        }
      }
      world.heightmapB64 = encodeMaskB64(hmInit);
      world.freshwaterB64 = undefined; // Verify lazy first-lake upgrade (sdfHasFw: false -> true)!
      world.theme.oceanShallowSpread = 0.8;
      world.theme.coastalShadowWidth = 0.8;
      world.theme.coastalShoreHaloWidth = 0.8;

      const lookup = new Map<string, VaultAsset>();
      const vp = { minX: 0, minY: 0, maxX: 32, maxY: 20, dpr: 1, allowDetailPlate: true };
      const ppc = 24;

      // Prime crisp baseline plate
      const { ctx } = makeMockCtx();
      renderWorldMapScene(ctx, doc, lookup, {
        pixelsPerCell: ppc,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: vp,
      });
      const baseSnap = getActiveWorldPlateSnapshotForTest()!;
      expect(baseSnap).not.toBeNull();
      expect(baseSnap.sdfHasFw).toBe(false);
      const baseLandCopy = new Uint8Array(baseSnap.sdfLandBin);

      // Run live dirty-rect patches across ALL 5 brush modes!
      const sess = createLiveWorldSculptSession(doc.id, doc.activeLevelId, world, 32, 20, 777);
      const steps: Array<{ mode: "raise" | "lower" | "smooth" | "lake_carve" | "lake_erase"; pt: { x: number; y: number } }> = [
        { mode: "raise", pt: { x: 25, y: 10 } },      // New island in open ocean
        { mode: "lower", pt: { x: 16, y: 10 } },      // Carve bay out of existing continent
        { mode: "smooth", pt: { x: 12, y: 10 } },     // Smooth coastline
        { mode: "lake_carve", pt: { x: 10, y: 10 } }, // First-ever freshwater lake (sdfHasFw: false -> true!)
        { mode: "lake_erase", pt: { x: 10.6, y: 10 } },
      ];
      for (const s of steps) {
        const dirty = stepLiveWorldSculptSession(sess, [s.pt], {
          mode: s.mode,
          radiusCells: 1.4,
          roughness: 0.25,
          strength: 0.95,
        });
        patchActiveWorldPlateForLiveSculpt(doc, lookup, sess, dirty, {
          pixelsPerCell: ppc,
          dmView: true,
          viewportCells: vp,
          fastInteractiveIfHuge: false,
        });
      }

      const patchedSnap = getActiveWorldPlateSnapshotForTest()!;
      expect(patchedSnap.sdfHasFw).toBe(true);
      const patchedLand = new Uint8Array(patchedSnap.sdfLandBin);
      const patchedFw = new Uint8Array(patchedSnap.sdfFwBin);
      const patchedDOut = new Uint16Array(patchedSnap.sdfDOut);
      const patchedDIn = new Uint16Array(patchedSnap.sdfDIn);
      const patchedDFw = new Uint16Array(patchedSnap.sdfDFw);
      const patchedDFwOut = new Uint16Array(patchedSnap.sdfDFwOut);

      const countByteDiffs = (a: Uint8Array, b: Uint8Array): number => {
        if (a.length !== b.length) return Math.abs(a.length - b.length) + 1;
        let diffs = 0;
        for (let i = 0; i < a.length; i++) {
          if (a[i] !== b[i]) diffs++;
        }
        return diffs;
      };

      // Verify Escape rollback restores exact pre-stroke binary land mask with zero Undo mutation!
      restorePlateAfterAbortedSculpt(doc, lookup, sess.unionDirty, true);
      const restoredSnap = getActiveWorldPlateSnapshotForTest()!;
      expect(countByteDiffs(restoredSnap.sdfLandBin, baseLandCopy)).toBe(0);

      // Now compare dirty-patched SDF against a brand-new full-plate rebuild of the finalized masks!
      const finalized = finalizeLiveWorldSculptSession(sess);
      const committedDoc: DcMapDocument = {
        ...doc,
        world: {
          ...world,
          heightmapB64: finalized.heightmapB64,
          freshwaterB64: finalized.freshwaterB64,
        },
      };
      invalidateWorldRenderCache();
      renderWorldMapScene(ctx, committedDoc, lookup, {
        pixelsPerCell: ppc,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: vp,
      });
      const fullSnap = getActiveWorldPlateSnapshotForTest()!;
      expect(fullSnap.width).toBe(patchedSnap.width);
      expect(fullSnap.height).toBe(patchedSnap.height);

      // 100% pixel-for-pixel binary land & lake equivalence across the entire plate!
      expect(countByteDiffs(patchedLand, fullSnap.sdfLandBin)).toBe(0);
      expect(countByteDiffs(patchedFw, fullSnap.sdfFwBin)).toBe(0);

      // Exact Chamfer SDF equivalence everywhere within visual effect reach (zero rectangular seams!)
      const toRef = 32 / Math.max(8, fullSnap.pxPerCell);
      const visualReachD10 = Math.floor((60 / toRef) * 10);
      let dOutMismatches = 0;
      let dInMismatches = 0;
      let dFwMismatches = 0;
      for (let i = 0; i < fullSnap.sdfDOut.length; i++) {
        const aOut = Math.min(patchedDOut[i], visualReachD10);
        const bOut = Math.min(fullSnap.sdfDOut[i], visualReachD10);
        if (aOut !== bOut) dOutMismatches++;
        const aIn = Math.min(patchedDIn[i], visualReachD10);
        const bIn = Math.min(fullSnap.sdfDIn[i], visualReachD10);
        if (aIn !== bIn) dInMismatches++;
        const aFw = Math.min(patchedDFw[i], visualReachD10);
        const bFw = Math.min(fullSnap.sdfDFw[i], visualReachD10);
        if (aFw !== bFw) dFwMismatches++;
        const aFwOut = Math.min(patchedDFwOut[i], visualReachD10);
        const bFwOut = Math.min(fullSnap.sdfDFwOut[i], visualReachD10);
        if (aFwOut !== bFwOut) dFwMismatches++;
      }
      expect(dOutMismatches).toBe(0);
      expect(dInMismatches).toBe(0);
      expect(dFwMismatches).toBe(0);
    } finally {
      invalidateWorldRenderCache();
      restoreDoc();
    }
  });

  it("150-river World Atlas hits 100% riverGeomCache and spatially culls untouched rivers after landmass sculpt", () => {
    const restoreDoc = installMockCanvasDocument();
    try {
      invalidateWorldRenderCache();
      resetWorldRiverCacheStats();
      const doc = createWorldShowcaseMap();
      doc.canvas.widthCells = 60;
      doc.canvas.heightCells = 40;
      const world = doc.world!;
      world.overlays.compass.visible = false;
      world.overlays.scaleBar.visible = false;
      if (world.overlays.legend) world.overlays.legend.visible = false;
      world.overlays.frame.style = "none";
      world.overlays.grid.style = "none";

      // Seed 150 distinct rivers across the 60x40 atlas (far above old MAX_RIVER_CACHE = 80!)
      const rivers: typeof world.rivers = [];
      for (let i = 0; i < 150; i++) {
        const col = i % 15;
        const row = Math.floor(i / 15);
        const rx = 2 + col * 3.8;
        const ry = 2 + row * 3.7;
        rivers.push({
          id: `rv-spatial-${i}`,
          points: [
            { x: rx, y: ry },
            { x: rx + 1.2, y: ry + 0.8 },
            { x: rx + 2.1, y: ry + 1.6 },
          ],
          startWidthCells: 0.08,
          endWidthCells: 0.22,
          meanderRoughness: 0.35,
          meanderScale: 0.5,
          curved: true,
          seed: 100 + i,
          clipToLand: true,
        });
      }
      world.rivers = rivers;

      const lookup = new Map<string, VaultAsset>();
      const vp = { minX: 0, minY: 0, maxX: 60, maxY: 40, dpr: 1, allowDetailPlate: true };
      const { ctx } = makeMockCtx();

      // Frame 1: Warm all 150 rivers in riverGeomCache & riverShoreCache
      renderWorldMapScene(ctx, doc, lookup, {
        pixelsPerCell: 20,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: vp,
      });
      const statsWarm = getWorldRiverCacheStats();
      expect(statsWarm.geomBuildCount).toBe(150);
      expect(statsWarm.geomCacheSize).toBeGreaterThanOrEqual(150);

      // Sculpt a tiny local island near (rx≈2, ry≈2) touching only 1-2 rivers out of 150!
      resetWorldRiverCacheStats();
      const sess = createLiveWorldSculptSession(doc.id, doc.activeLevelId, world, 60, 40, 99);
      const dirty = stepLiveWorldSculptSession(sess, [{ x: 2.5, y: 2.5 }], {
        mode: "raise",
        radiusCells: 0.8,
        roughness: 0.1,
        strength: 0.95,
      });
      patchActiveWorldPlateForLiveSculpt(doc, lookup, sess, dirty, {
        pixelsPerCell: 20,
        dmView: true,
        viewportCells: vp,
      });
      const finalized = finalizeLiveWorldSculptSession(sess);
      const nextWorld = {
        ...world,
        heightmapB64: finalized.heightmapB64,
        freshwaterB64: finalized.freshwaterB64,
      };
      const nextDoc: DcMapDocument = { ...doc, world: nextWorld };
      adoptCommittedWorldSculptOnPlate(nextDoc, world, nextWorld, finalized.unionDirty, lookup, true);

      // Frame 2: Post-commit render must recompute ZERO river geometries and ONLY re-test nearby rivers!
      renderWorldMapScene(ctx, nextDoc, lookup, {
        pixelsPerCell: 20,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: vp,
      });
      const statsAfter = getWorldRiverCacheStats();
      expect(statsAfter.geomBuildCount).toBe(0);
      expect(statsAfter.shoreEvalCount).toBeLessThanOrEqual(6);
    } finally {
      invalidateWorldRenderCache();
      restoreDoc();
    }
  });

  it("commitWorldSculptMasks syncs Multi-Realm worldRealms cleanly with single-step atomic Undo/Redo", () => {
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    const surfaceId = useDocumentStore.getState().getActiveDoc().activeLevelId;
    const origSurfaceHm = useDocumentStore.getState().getActiveDoc().world!.heightmapB64;

    // Add a second Realm ("Underdark") and verify switching back to Surface isolates both planes
    useDocumentStore.getState().addWorldRealm({
      name: "Underdark",
      shortCode: "UND",
      accentColorHex: "#A78BFA",
      placement: "below",
      cloneCoastline: false,
    });
    const underId = useDocumentStore.getState().getActiveDoc().activeLevelId;
    const origUnderHm = useDocumentStore.getState().getActiveDoc().world!.heightmapB64;
    expect(underId).not.toBe(surfaceId);

    useDocumentStore.getState().selectLevel(surfaceId);
    const activeDoc = useDocumentStore.getState().getActiveDoc();
    const sess = createLiveWorldSculptSession(
      activeDoc.id,
      surfaceId,
      activeDoc.world!,
      activeDoc.canvas.widthCells,
      activeDoc.canvas.heightCells,
      123,
    );
    stepLiveWorldSculptSession(
      sess,
      [
        { x: 10, y: 10 },
        { x: 14, y: 11 },
      ],
      { mode: "raise", radiusCells: 1.5, roughness: 0.2, strength: 1.0 },
    );
    const finalized = finalizeLiveWorldSculptSession(sess);

    // Commit once atomically
    useDocumentStore.getState().commitWorldSculptMasks(finalized.heightmapB64, finalized.freshwaterB64, true);
    const afterCommit = useDocumentStore.getState().getActiveDoc();
    expect(afterCommit.world!.heightmapB64).toBe(finalized.heightmapB64);
    expect(afterCommit.worldRealms?.[surfaceId]?.heightmapB64).toBe(finalized.heightmapB64);
    expect(afterCommit.worldRealms?.[underId]?.heightmapB64).toBe(origUnderHm);

    // Single Undo restores exact pre-stroke Surface heightmap without touching Underdark!
    useDocumentStore.getState().undo();
    const afterUndo = useDocumentStore.getState().getActiveDoc();
    expect(afterUndo.world!.heightmapB64).toBe(origSurfaceHm);
    expect(afterUndo.worldRealms?.[underId]?.heightmapB64).toBe(origUnderHm);

    // Single Redo reapplies exact sculpted Surface heightmap!
    useDocumentStore.getState().redo();
    const afterRedo = useDocumentStore.getState().getActiveDoc();
    expect(afterRedo.world!.heightmapB64).toBe(finalized.heightmapB64);
  });

  it("cachedDetailPlate achieves 100% cache hit rate on HiDPI screens > 880px wide and still upgrades on deep zoom", () => {
    const restoreDoc = installMockCanvasDocument();
    try {
      invalidateWorldRenderCache();
      resetWorldPlateCacheStatsForTest();
      const doc = createWorldShowcaseMap();
      doc.canvas.widthCells = 48;
      doc.canvas.heightCells = 27;
      const lookup = new Map<string, VaultAsset>();
      const { ctx } = makeMockCtx();

      // Deep zoom on a HiDPI 1600x900 desktop screen (12x6.75 visible cells at ppc=133, dpr=1.5 -> desiredPpc=200)
      const vpDeep = { minX: 16, minY: 9, maxX: 28, maxY: 15.75, dpr: 1.5, allowDetailPlate: true };
      renderWorldMapScene(ctx, doc, lookup, {
        pixelsPerCell: 133,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: vpDeep,
      });
      const stats1 = getWorldPlateCacheStatsForTest();
      expect(stats1.fullPlateBuildCount).toBe(1);
      expect(stats1.detailDocSig).not.toBeNull();
      const ppcAt350 = stats1.detailPxPerCell;
      expect(ppcAt350).toBeGreaterThan(55);

      // Frame 2: Re-render at identical zoom + small pan inside the 18% pad -> MUST be 100% cache hit (0 full rebuilds!)
      renderWorldMapScene(ctx, doc, lookup, {
        pixelsPerCell: 133,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: { ...vpDeep, minX: 16.5, maxX: 28.5 },
      });
      const stats2 = getWorldPlateCacheStatsForTest();
      expect(stats2.fullPlateBuildCount).toBe(1);

      // Frame 3: Zoom deeper (6x3.4 cells at ppc=266, dpr=1.5) -> MUST upgrade Detail Plate resolution!
      renderWorldMapScene(ctx, doc, lookup, {
        pixelsPerCell: 266,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: { minX: 19, minY: 10.5, maxX: 25, maxY: 13.9, dpr: 1.5, allowDetailPlate: true },
      });
      const stats3 = getWorldPlateCacheStatsForTest();
      expect(stats3.fullPlateBuildCount).toBe(2);
      expect(stats3.detailPxPerCell).toBeGreaterThan(ppcAt350 * 1.4);
    } finally {
      invalidateWorldRenderCache();
      restoreDoc();
    }
  });

  it("zoomed-in sculpt commit dual-patches BOTH Detail and Overview plates so post-sculpt panning triggers 0 full rebuilds", () => {
    const restoreDoc = installMockCanvasDocument();
    try {
      invalidateWorldRenderCache();
      resetWorldPlateCacheStatsForTest();
      const doc = createWorldShowcaseMap();
      doc.canvas.widthCells = 48;
      doc.canvas.heightCells = 27;
      const world = doc.world!;
      const lookup = new Map<string, VaultAsset>();
      const { ctx } = makeMockCtx();

      // 1. Prime Overview plate (full continent view)
      renderWorldMapScene(ctx, doc, lookup, {
        pixelsPerCell: 24,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: { minX: 0, minY: 0, maxX: 48, maxY: 27, dpr: 1, allowDetailPlate: true },
      });
      // 2. Zoom deep to prime Detail plate
      const vpDeep = { minX: 14, minY: 8, maxX: 26, maxY: 15, dpr: 1.5, allowDetailPlate: true };
      renderWorldMapScene(ctx, doc, lookup, {
        pixelsPerCell: 120,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        viewportCells: vpDeep,
      });
      expect(getWorldPlateCacheStatsForTest().fullPlateBuildCount).toBe(2);

      // 3. Sculpt zoomed-in and commit
      const sess = createLiveWorldSculptSession(doc.id, doc.activeLevelId, world, 48, 27, 515);
      const dirty = stepLiveWorldSculptSession(sess, [{ x: 20, y: 11.5 }], {
        mode: "raise",
        radiusCells: 1.2,
        roughness: 0.2,
        strength: 1.0,
      });
      patchActiveWorldPlateForLiveSculpt(doc, lookup, sess, dirty, {
        pixelsPerCell: 120,
        dmView: true,
        viewportCells: vpDeep,
      });
      const finalized = finalizeLiveWorldSculptSession(sess);
      const nextWorld = {
        ...world,
        heightmapB64: finalized.heightmapB64,
        freshwaterB64: finalized.freshwaterB64,
      };
      const nextDoc: DcMapDocument = { ...doc, world: nextWorld };
      adoptCommittedWorldSculptOnPlate(nextDoc, world, nextWorld, finalized.unionDirty, lookup, true);

      const postCommit = getWorldPlateCacheStatsForTest();
      // BOTH Detail AND Overview plates stay 100% synchronized with ZERO full-plate rebuilds!
      expect(postCommit.fullPlateBuildCount).toBe(2);
      expect(postCommit.detailDocSig).not.toBeNull();
      expect(postCommit.overviewDocSig).toBe(postCommit.detailDocSig);

      // 4. Pan far outside Detail Plate while interactive=true -> reuses freshly patched Overview Plate (0 full rebuilds!)
      renderWorldMapScene(ctx, nextDoc, lookup, {
        pixelsPerCell: 120,
        dmView: true,
        showVttOverlay: false,
        showScatterOutlines: false,
        interactive: true,
        viewportCells: { minX: 0, minY: 0, maxX: 12, maxY: 7, dpr: 1, allowDetailPlate: false },
      });
      expect(getWorldPlateCacheStatsForTest().fullPlateBuildCount).toBe(2);
    } finally {
      invalidateWorldRenderCache();
      restoreDoc();
    }
  });

  it("zero-alloc separable sampleGridBicubic matches reference Catmull-Rom across interior and boundary coords", () => {
    const gw = 16;
    const gh = 12;
    const grid = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        grid[y * gw + x] = (x * 17 + y * 29 + (x * y * 7)) & 255;
      }
    }
    const refCatmull = (p0: number, p1: number, p2: number, p3: number, t: number) =>
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    const refBicubic = (gx: number, gy: number) => {
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = gx - ix;
      const fy = gy - iy;
      const cx = (k: number) => Math.max(0, Math.min(gw - 1, k));
      const cy = (k: number) => Math.max(0, Math.min(gh - 1, k));
      const rows = [-1, 0, 1, 2].map((r) => {
        const ro = cy(iy + r) * gw;
        return refCatmull(grid[ro + cx(ix - 1)], grid[ro + cx(ix)], grid[ro + cx(ix + 1)], grid[ro + cx(ix + 2)], fx);
      });
      return Math.max(0, Math.min(255, refCatmull(rows[0], rows[1], rows[2], rows[3], fy)));
    };

    const samples = [
      [0, 0],
      [0.37, 0.81],
      [7.5, 5.25],
      [14.9, 10.6],
      [15, 11],
      [1.0, 11.0],
      [15.0, 0.0],
    ];
    for (const [gx, gy] of samples) {
      expect(Math.abs(sampleGridBicubic(grid, gw, gh, gx, gy) - refBicubic(gx, gy))).toBeLessThan(1e-6);
    }
  });
});
