import { describe, expect, it } from "vitest";
import worldAtlasManifest from "../../public/assets/world-atlas-cc0/manifest.json";
import { createWorldShowcaseMap } from "@/data/worldShowcaseMap";
import {
  buildMeanderingRiverGeometry,
  buildWorldSymbolAutoWashStroke,
  createDefaultWorldData,
  createDetailWorldFromBounds,
  decodeMaskB64,
  decodeMaskB64Cached,
  encodeMaskB64,
  findWorldSymbolFamilyVariants,
  formatOverlandTravelMeasure,
  generateLandmassHeightmap,
  hitTestWorldLabel,
  hitTestWorldRegion,
  hitTestWorldRiver,
  hitTestWorldTrail,
  isPointOnLand,
  pickNextWorldVariant,
  resolveWorldSymbolAutoWashColor,
  sampleWorldBiomeColor,
  sculptWorldHeightmap,
} from "@/engine/worldEngine";
import {
  WORLD_LABEL_STYLE_PRESETS,
  WORLD_SURFACE_FINISH_PRESETS,
} from "@/engine/worldThemes";
import {
  getMaskContentSig,
  invalidateWorldRenderCache,
  renderWorldMapScene,
  resolveWorldLayerCompositeOp,
} from "@/engine/worldRenderer";
import { useDocumentStore } from "@/store/documentStore";
import type { VaultAsset, WorldLandmassPreset } from "@/types/map";

describe("worldEngine", () => {
  it("round-trips binary heightfields through base64 cleanly", () => {
    const src = new Uint8Array(64);
    for (let i = 0; i < src.length; i++) src[i] = (i * 19 + 7) & 255;
    const b64 = encodeMaskB64(src);
    const decoded = decodeMaskB64(b64, src.length);
    expect(Array.from(decoded)).toEqual(Array.from(src));
  });

  it("generates balanced, deterministic landmasses for all 7 Wizard presets", () => {
    const presets: WorldLandmassPreset[] = [
      "continents",
      "archipelago",
      "pangaea",
      "atoll",
      "inland_sea",
      "highlands",
      "equirectangular",
    ];
    for (const preset of presets) {
      const a = generateLandmassHeightmap({ preset, seed: 4207, waterLevel: 0.46, roughness: 0.6 });
      const b = generateLandmassHeightmap({ preset, seed: 4207, waterLevel: 0.46, roughness: 0.6 });
      expect(a.heightmapB64).toBe(b.heightmapB64);

      let landCount = 0;
      for (let i = 0; i < a.heightmap.length; i++) {
        if (a.heightmap[i] >= 128) landCount++;
      }
      const landRatio = landCount / a.heightmap.length;
      expect(landRatio).toBeGreaterThan(0.05);
      expect(landRatio).toBeLessThan(0.95);
    }
  });

  it("sculpts fractal coastlines (raise, lower, smooth) and inland freshwater lakes", () => {
    const world = createDefaultWorldData({ preset: "continents", seed: 101 });
    // Raise a dedicated island at map center
    const raised = sculptWorldHeightmap(world, [{ x: 24, y: 13.5 }], 48, 27, {
      mode: "raise",
      radiusCells: 3.5,
      roughness: 0.5,
      strength: 1.0,
      seed: 12,
    });
    const wRaised = { ...world, heightmapB64: raised.heightmapB64 };
    // Repeat raise twice so center is guaranteed above sea level
    const raised2 = sculptWorldHeightmap(wRaised, [{ x: 24, y: 13.5 }], 48, 27, {
      mode: "raise",
      radiusCells: 3.5,
      roughness: 0.3,
      strength: 1.0,
      seed: 13,
    });
    const wLand = { ...wRaised, heightmapB64: raised2.heightmapB64 };
    expect(isPointOnLand(wLand, { x: 24, y: 13.5 }, 48, 27)).toBe(true);

    // Carve an inland freshwater lake inside that raised island
    const laked = sculptWorldHeightmap(wLand, [{ x: 24, y: 13.5 }], 48, 27, {
      mode: "lake_carve",
      radiusCells: 1.8,
      roughness: 0.2,
      strength: 1.0,
      seed: 14,
    });
    const wLake = { ...wLand, freshwaterB64: laked.freshwaterB64 };
    // Freshwater lake is not dry land!
    expect(isPointOnLand(wLake, { x: 24, y: 13.5 }, 48, 27)).toBe(false);

    // Erase the lake back to dry land
    const filled = sculptWorldHeightmap(wLake, [{ x: 24, y: 13.5 }], 48, 27, {
      mode: "lake_erase",
      radiusCells: 2.2,
      roughness: 0.2,
      strength: 1.0,
      seed: 15,
    });
    expect(isPointOnLand({ ...wLake, freshwaterB64: filled.freshwaterB64 }, { x: 24, y: 13.5 }, 48, 27)).toBe(true);
  });

  it("samples painted biome ground colors for Wonderdraft sample_color symbols", () => {
    const world = createDefaultWorldData({ themeId: "parchment" });
    const baseHex = sampleWorldBiomeColor(world, { x: 10, y: 10 });
    expect(baseHex).toBe(world.theme.landBaseColorHex.toUpperCase());

    world.biomeStrokes.push({
      id: "wb-test",
      points: [{ x: 10, y: 10 }],
      radiusCells: 4,
      colorHex: "#206020",
      opacity: 1,
      softness: 0.5,
      roughness: 0.3,
      seed: 1,
    });
    const paintedHex = sampleWorldBiomeColor(world, { x: 10, y: 10 });
    expect(paintedHex).toBe("#206020");

    // Ocean-targeted watercolor washes and stipple dot overlays must NOT bleed into land biome sampling!
    world.biomeStrokes.push({
      id: "wb-ocean-only",
      target: "ocean",
      points: [{ x: 10, y: 10 }],
      radiusCells: 6,
      colorHex: "#0000FF",
      opacity: 1,
      softness: 0.5,
      roughness: 0.3,
      seed: 2,
    });
    world.biomeStrokes.push({
      id: "wb-stipple-only",
      target: "land",
      pattern: "stipple",
      points: [{ x: 10, y: 10 }],
      radiusCells: 6,
      colorHex: "#3A2F23",
      opacity: 0.9,
      softness: 0.5,
      roughness: 0.3,
      seed: 3,
    });
    world.biomeStrokes.push({
      id: "wb-cracked-only",
      target: "land",
      pattern: "cracked_earth",
      points: [{ x: 10, y: 10 }],
      radiusCells: 6,
      colorHex: "#1C140C",
      opacity: 0.85,
      softness: 0.5,
      roughness: 0.3,
      seed: 4,
    });
    expect(sampleWorldBiomeColor(world, { x: 10, y: 10 })).toBe("#206020");
  });

  it("builds tapered meandering rivers pinned at spring and mouth", () => {
    const geom = buildMeanderingRiverGeometry({
      id: "r1",
      points: [
        { x: 5, y: 5 },
        { x: 12, y: 10 },
        { x: 18, y: 14 },
      ],
      startWidthCells: 0.08,
      endWidthCells: 0.5,
      meanderRoughness: 0.55,
      meanderScale: 1.1,
      curved: true,
      seed: 77,
    });
    expect(geom.centerline.length).toBeGreaterThan(20);
    expect(geom.polygon.length).toBe(geom.centerline.length * 2);
    // Endpoints remain pinned cleanly
    expect(geom.centerline[0].x).toBeCloseTo(5, 3);
    expect(geom.centerline[0].y).toBeCloseTo(5, 3);
    const last = geom.centerline[geom.centerline.length - 1];
    expect(last.x).toBeCloseTo(18, 3);
    expect(last.y).toBeCloseTo(14, 3);
  });

  it("crops and upsamples a World Atlas into a Regional Detail Atlas", () => {
    const parent = createWorldShowcaseMap();
    const detail = createDetailWorldFromBounds(parent, { x0: 8, y0: 6, x1: 22, y1: 20 }, "Eldermere Region");
    expect(detail).not.toBeNull();
    expect(detail!.mode).toBe("world");
    expect(detail!.meta.title).toContain("Eldermere Region");
    expect(detail!.world!.heightmapB64.length).toBeGreaterThan(100);
    // Miles per cell should scale down proportionally to the zoomed-in crop!
    expect(detail!.world!.overlays.scaleBar.milesPerCell).toBeLessThan(
      parent.world!.overlays.scaleBar.milesPerCell,
    );

    // Rejects degenerate tiny crops
    expect(createDetailWorldFromBounds(parent, { x0: 10, y0: 10, x1: 10.2, y1: 10.2 })).toBeNull();
  });

  it("formats overland travel distances and travel-time days accurately", () => {
    const world = createDefaultWorldData();
    world.overlays.scaleBar.milesPerCell = 24;
    world.overlays.scaleBar.unit = "miles";
    world.overlays.travelMode = "walk";
    expect(formatOverlandTravelMeasure(4, world.overlays)).toContain("96 mi");
    expect(formatOverlandTravelMeasure(4, world.overlays)).toContain("4.0d by Foot");

    world.overlays.travelMode = "airship";
    expect(formatOverlandTravelMeasure(4, world.overlays)).toContain("by Airship");

    world.overlays.scaleBar.unit = "leagues";
    expect(formatOverlandTravelMeasure(3, world.overlays)).toContain("leagues");
  });

  it("hit-tests World labels, rivers, trails, and political regions", () => {
    const doc = createWorldShowcaseMap();
    const w = doc.world!;
    const firstLabel = w.labels[0];
    expect(hitTestWorldLabel({ x: firstLabel.x, y: firstLabel.y }, w.labels, 28)?.id).toBe(firstLabel.id);
    // High-zoom (400% -> 128 px/cell) precision hit test on a miniature 6.5px village label
    const microLbl = { ...firstLabel, id: "micro-1", text: "Ashcross", fontSizePx: 6.5, x: 10, y: 10 };
    expect(hitTestWorldLabel({ x: 10, y: 10 }, [microLbl], 128)?.id).toBe("micro-1");
    expect(hitTestWorldLabel({ x: 10, y: 10.65 }, [microLbl], 128)).toBeNull();

    const firstRiver = w.rivers[0];
    expect(hitTestWorldRiver(firstRiver.points[1], w.rivers)?.id).toBe(firstRiver.id);

    const firstTrail = w.trails[0];
    expect(hitTestWorldTrail(firstTrail.points[0], w.trails)?.id).toBe(firstTrail.id);

    const reg = w.regions[0];
    const cx = reg.polygon.reduce((a, p) => a + p.x, 0) / reg.polygon.length;
    const cy = reg.polygon.reduce((a, p) => a + p.y, 0) / reg.polygon.length;
    expect(hitTestWorldRegion({ x: cx, y: cy }, w.regions)?.id).toBe(reg.id);
  });

  it("isolates species families and prevents back-to-back repeats for Multi-Variant Paint-In", () => {
    const makeSym = (
      id: string,
      overrides: Partial<VaultAsset>,
    ): VaultAsset => ({
      id,
      sourceId: "src-world-atlas-cc0",
      sourceName: "DiceChaos World Atlas CC0",
      sourceKind: "dcpack",
      internalPath: id,
      url: `/${id}`,
      thumbUrl: `/${id}`,
      displayName: id,
      category: "symbol",
      worldGroup: "trees",
      widthPx: 256,
      heightPx: 256,
      defaultPpi: 256,
      drawMode: "normal",
      dominantHex: "#3F6212",
      castsShadow: true,
      isFavorite: false,
      tags: ["world", "trees"],
      ...overrides,
    });

    const pine1 = makeSym("pine1", { tags: ["world", "trees", "set_pine"] });
    const pine2 = makeSym("pine2", { tags: ["world", "trees", "set_pine"] });
    const pinePaintable = makeSym("pine_p1", {
      drawMode: "sample_color",
      tags: ["world", "trees", "set_pine", "sample_color"],
    });
    const pineCluster = makeSym("pine_c1", {
      tags: ["world", "trees", "set_pine", "cluster"],
    });
    const oak1 = makeSym("oak1", { tags: ["world", "trees", "set_oak"] });
    const wdTrop1 = makeSym("wd_t1", {
      sourceId: "src-wd-pirates",
      sourceKind: "wonderdraft",
      internalPath: "sprites/trees/pirates_trees_tropical/t1.png",
      tags: ["wonderdraft", "trees"],
    });
    const wdTrop2 = makeSym("wd_t2", {
      sourceId: "src-wd-pirates",
      sourceKind: "wonderdraft",
      internalPath: "sprites/trees/pirates_trees_tropical/t2.png",
      tags: ["wonderdraft", "trees"],
    });
    const wdMang1 = makeSym("wd_m1", {
      sourceId: "src-wd-pirates",
      sourceKind: "wonderdraft",
      internalPath: "sprites/trees/pirates_trees_mangrove/m1.png",
      tags: ["wonderdraft", "trees"],
    });

    const pool = [pine1, pine2, pinePaintable, pineCluster, oak1, wdTrop1, wdTrop2, wdMang1];

    // Strict species + drawMode + single-vs-cluster isolation
    const pineFam = findWorldSymbolFamilyVariants(pine1, pool);
    expect(pineFam.familyLabel).toBe("Alpine Pines");
    expect(pineFam.variants.map((v) => v.id)).toEqual(["pine1", "pine2"]);

    // Wonderdraft subfolder fallback isolates tropical palms from mangroves
    const wdFam = findWorldSymbolFamilyVariants(wdTrop1, pool);
    expect(wdFam.variants.map((v) => v.id)).toEqual(["wd_t1", "wd_t2"]);

    // Non-repeating picker never repeats lastAssetId when 2+ variants exist
    for (let i = 0; i < 20; i++) {
      const picked = pickNextWorldVariant([pine1, pine2], "pine1", () => (i % 10) / 10);
      expect(picked.id).toBe("pine2");
    }
  });

  it("ships 1,450+ clean-room CC0 World Atlas assets with multi-variant species sets, HQ vellum textures & colorable options", () => {
    const raw = worldAtlasManifest;
    expect(raw.assets.length).toBeGreaterThanOrEqual(1450);

    const byMode: Record<string, number> = {};
    const setCounts: Record<string, number> = {};
    for (const a of raw.assets) {
      byMode[a.drawMode] = (byMode[a.drawMode] ?? 0) + 1;
      if (a.drawMode === "normal") {
        const setTag = a.tags.find((t) => t.startsWith("set_"));
        if (setTag) setCounts[setTag] = (setCounts[setTag] ?? 0) + 1;
      }
    }
    expect(byMode.normal).toBeGreaterThanOrEqual(400);
    expect(byMode.sample_color).toBeGreaterThanOrEqual(400);
    expect(byMode.tint).toBeGreaterThanOrEqual(350);

    for (const requiredSet of [
      "set_pine",
      "set_oak",
      "set_snow_trees",
      "set_tropical",
      "set_autumn",
      "set_deadwood",
      "set_desert_flora",
      "set_fey_flora",
      "set_alpine_peaks",
      "set_rocky_peaks",
      "set_hills",
      "set_desert_dunes",
      "set_volcanic",
      "set_cliffs",
      "set_medieval_towns",
      "set_fantasy_cities",
      "set_world_cities",
      "set_dark_forts",
      "set_landmarks",
      "set_ships",
      "set_sea_hazards",
      "set_beasts",
      "set_compasses",
      "set_banners",
      "set_heraldry",
    ]) {
      expect(setCounts[requiredSet], `expected >= 9 variants in ${requiredSet}`).toBeGreaterThanOrEqual(9);
    }
  });

  it("caches decoded base64 masks for read-only lookups while isolating mutable decodes", () => {
    const src = new Uint8Array(128);
    for (let i = 0; i < src.length; i++) src[i] = (i * 13 + 5) & 255;
    const b64 = encodeMaskB64(src);

    const cachedA = decodeMaskB64Cached(b64, src.length);
    const cachedB = decodeMaskB64Cached(b64, src.length);
    expect(cachedA).toBe(cachedB);
    expect(cachedA[10]).toBe(src[10]);

    // Mutable decode returns an independent copy so sculpting never corrupts cached buffers
    const mutable = decodeMaskB64(b64, src.length);
    expect(mutable).not.toBe(cachedA);
    mutable[10] = (mutable[10] ^ 0xff) & 255;
    expect(decodeMaskB64Cached(b64, src.length)[10]).toBe(src[10]);
  });

  it("resolves smart Auto Ground Wash biome colors and builds organic ground washes under World Symbols", () => {
    expect(
      resolveWorldSymbolAutoWashColor({
        id: "world-atlas/trees/exp_pine_tall_narrow.png",
        worldGroup: "trees",
        tags: ["world", "trees", "set_pine"],
      }),
    ).toBe("#466B32");
    expect(
      resolveWorldSymbolAutoWashColor({
        id: "world-atlas/trees/exp_oak_spreading_grand.png",
        worldGroup: "trees",
        tags: ["world", "trees", "set_oak"],
      }),
    ).toBe("#5E7E38");
    expect(
      resolveWorldSymbolAutoWashColor({
        id: "world-atlas/trees/exp_snow_heavy_fir.png",
        worldGroup: "trees",
        tags: ["world", "trees", "set_snow_trees"],
      }),
    ).toBe("#DFE9EE");
    expect(
      resolveWorldSymbolAutoWashColor({
        id: "world-atlas/mountains/exp_rock_shale_crag.png",
        worldGroup: "mountains",
        tags: ["world", "mountains", "set_rocky_peaks"],
      }),
    ).toBe("#9B7E52");
    expect(
      resolveWorldSymbolAutoWashColor({
        id: "world-atlas/mountains/hero_smoking_volcano_peak.png",
        worldGroup: "mountains",
        tags: ["world", "mountains", "set_volcanic"],
      }),
    ).toBe("#5C4942");
    expect(
      resolveWorldSymbolAutoWashColor({
        id: "world-atlas/mountains/exp_dune_ridge.png",
        worldGroup: "mountains",
        tags: ["world", "mountains", "set_desert_dunes"],
      }),
    ).toBe("#CFA96E");

    const wash = buildWorldSymbolAutoWashStroke({
      id: "wash-1",
      point: { x: 14, y: 12 },
      symbolWidthCells: 1.4,
      symbolHeightCells: 1.2,
      asset: { worldGroup: "mountains", tags: ["set_rocky_peaks"] },
      opacity: 0.4,
      radiusMult: 1.8,
      seed: 42,
    });
    expect(wash.target).toBe("land");
    expect(wash.pattern).toBe("watercolor_cloud");
    expect(wash.blendMode).toBe("watercolor");
    expect(wash.colorHex).toBe("#9B7E52");
    expect(wash.opacity).toBe(0.4);
    expect(wash.radiusCells).toBeCloseTo(1.4 * 0.52 * 1.8, 3);

    // Store Round 2 parameters & single-checkpoint undo for symbol + auto-wash
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    st.setBrushParams({
      worldBiomeBlendSmudge: true,
      worldSymbolAutoWash: true,
      worldSymbolWashOpacity: 0.42,
      worldSymbolWashRadiusMult: 2.0,
    });
    expect(useDocumentStore.getState().worldBiomeBlendSmudge).toBe(true);
    expect(useDocumentStore.getState().worldSymbolAutoWash).toBe(true);
    expect(useDocumentStore.getState().worldSymbolWashOpacity).toBe(0.42);
    expect(useDocumentStore.getState().worldSymbolWashRadiusMult).toBe(2.0);

    const beforeDoc = useDocumentStore.getState().getActiveDoc();
    const strokesBefore = beforeDoc.world!.biomeStrokes.length;
    const objsBefore = beforeDoc.layers.reduce((s, l) => s + (l.objects?.length ?? 0), 0);

    useDocumentStore.getState().checkpointHistory();
    useDocumentStore.getState().addObjectStamp(
      {
        id: "sym-wash-test",
        assetId: "world-atlas/trees/exp_pine_tall_narrow.png",
        x: 10,
        y: 10,
        widthCells: 0.8,
        heightCells: 0.8,
        rotationRad: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        castsShadow: true,
        locked: false,
        recolor: {
          enabled: false,
          mode: "auto",
          tintHex: "#2E86AB",
          channelR: "#C0392B",
          channelG: "#2E8B57",
          channelB: "#D4A438",
          strength: 0.72,
          hueShift: 0,
          saturation: 1,
          brightness: 1,
          contrast: 1,
        },
        zOrder: 30,
      },
      false,
    );
    useDocumentStore.getState().addWorldBiomeStroke(wash, false);

    const afterAdd = useDocumentStore.getState().getActiveDoc();
    expect(afterAdd.world!.biomeStrokes.length).toBe(strokesBefore + 1);
    expect(afterAdd.layers.reduce((s, l) => s + (l.objects?.length ?? 0), 0)).toBe(objsBefore + 1);

    // One undo reverts BOTH symbol and auto ground wash!
    useDocumentStore.getState().undo();
    const afterUndo = useDocumentStore.getState().getActiveDoc();
    expect(afterUndo.world!.biomeStrokes.length).toBe(strokesBefore);
    expect(afterUndo.layers.reduce((s, l) => s + (l.objects?.length ?? 0), 0)).toBe(objsBefore);

    useDocumentStore.getState().switchToBattlemapMode();
  });

  it("supports Round 3 Surface Finish presets, Label Style presets, haloBlur, showCardinals & batchStyleWorldLabelsByCategory", () => {
    expect(WORLD_SURFACE_FINISH_PRESETS.map((p) => p.id)).toEqual([
      "aged_vellum",
      "clean_atlas",
      "sea_chart",
      "painted_relief",
      "trofraderra_vellum",
    ]);
    const validIds = new Set(worldAtlasManifest.assets.map((a) => `world-atlas/${a.path}`));
    for (const preset of WORLD_SURFACE_FINISH_PRESETS) {
      if (preset.patch.landTextureAssetId) {
        expect(validIds.has(preset.patch.landTextureAssetId)).toBe(true);
      }
      if (preset.patch.oceanTextureAssetId) {
        expect(validIds.has(preset.patch.oceanTextureAssetId)).toBe(true);
      }
    }

    expect(WORLD_LABEL_STYLE_PRESETS.map((p) => p.id)).toEqual([
      "title",
      "continent",
      "ocean",
      "region",
      "capital",
      "village",
      "landmark",
      "banner",
    ]);

    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    const baseLandColor = useDocumentStore.getState().getActiveDoc().world!.theme.landBaseColorHex;
    const baseFrame = useDocumentStore.getState().getActiveDoc().world!.overlays.frame.style;

    // 1-Click Surface Finish preserves user base colors & frame and supports undo
    const seaChart = WORLD_SURFACE_FINISH_PRESETS.find((p) => p.id === "sea_chart")!;
    st.updateWorldTheme(seaChart.patch, true);
    let activeWorld = useDocumentStore.getState().getActiveDoc().world!;
    expect(activeWorld.theme.landTextureAssetId).toBe(seaChart.patch.landTextureAssetId);
    expect(activeWorld.theme.oceanMottleStrength).toBe(0.82);
    expect(activeWorld.theme.symbolPaperIntegration).toBe(0.82);
    expect(activeWorld.theme.paperToothEmboss).toBe(0.92);
    expect(activeWorld.theme.printOverOverlays).toBe(true);
    expect(activeWorld.theme.landBaseColorHex).toBe(baseLandColor);
    expect(activeWorld.overlays.frame.style).toBe(baseFrame);

    st.undo();
    activeWorld = useDocumentStore.getState().getActiveDoc().world!;
    expect(activeWorld.theme.symbolPaperIntegration).not.toBe(0.56);

    // Compass Cardinals toggle & WorldLabel haloBlur + batchStyleWorldLabelsByCategory
    st.updateWorldOverlays({ compass: { showCardinals: true } }, true);
    expect(useDocumentStore.getState().getActiveDoc().world!.overlays.compass.showCardinals).toBe(true);

    st.setBrushParams({ worldLabelHaloBlur: 4.5 });
    expect(useDocumentStore.getState().worldLabelHaloBlur).toBe(4.5);

    const cityCount = activeWorld.labels.filter((l) => l.category === "city").length;
    expect(cityCount).toBeGreaterThanOrEqual(2);
    st.batchStyleWorldLabelsByCategory("city", {
      haloBlur: 3.5,
      outlineColorHex: "#EFE2C4",
      colorHex: "#1A120A",
    });
    const restyledCities = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.labels.filter((l) => l.category === "city");
    expect(restyledCities.every((l) => l.haloBlur === 3.5 && l.colorHex === "#1A120A")).toBe(true);

    // Single undo reverts all batch-styled city labels together
    st.undo();
    const revertedCities = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.labels.filter((l) => l.category === "city");
    expect(revertedCities.every((l) => l.haloBlur !== 3.5)).toBe(true);

    st.switchToBattlemapMode();
  });

  it("raises and carves landmasses on the first pass and supports interactive UI slider scrubbing", () => {
    // 1. Deep ocean (hm = 0 everywhere) should emerge as dry land on the VERY FIRST raise stroke at default 72% strength!
    const oceanWorld = createDefaultWorldData({ preset: "continents", seed: 99 });
    const zeroHm = new Uint8Array(oceanWorld.gridW * oceanWorld.gridH);
    const allOcean = { ...oceanWorld, heightmapB64: encodeMaskB64(zeroHm) };

    const raisedOnce = sculptWorldHeightmap(allOcean, [{ x: 24, y: 13.5 }], 48, 27, {
      mode: "raise",
      radiusCells: 2.4,
      roughness: 0.64,
      strength: 0.72,
      seed: 42,
    });
    const afterRaise = { ...allOcean, heightmapB64: raisedOnce.heightmapB64 };
    expect(isPointOnLand(afterRaise, { x: 24, y: 13.5 }, 48, 27)).toBe(true);

    // Interior-only sculpt preserves fixed base64 length and corner bytes (regression check for old slice(0,24) bug!)
    expect(raisedOnce.heightmapB64.length).toBe(allOcean.heightmapB64.length);
    expect(raisedOnce.heightmapB64.slice(0, 24)).toBe(allOcean.heightmapB64.slice(0, 24));
    expect(raisedOnce.heightmapB64.slice(-24)).toBe(allOcean.heightmapB64.slice(-24));
    expect(raisedOnce.heightmapB64).not.toBe(allOcean.heightmapB64);
    expect(getMaskContentSig(raisedOnce.heightmapB64)).not.toBe(
      getMaskContentSig(allOcean.heightmapB64),
    );

    // Low-strength raise (< 32%) still gently nudges deep ocean without snapping to land immediately
    const gentleRaise = sculptWorldHeightmap(allOcean, [{ x: 24, y: 13.5 }], 48, 27, {
      mode: "raise",
      radiusCells: 2.4,
      roughness: 0.4,
      strength: 0.2,
      seed: 42,
    });
    expect(isPointOnLand({ ...allOcean, heightmapB64: gentleRaise.heightmapB64 }, { x: 24, y: 13.5 }, 48, 27)).toBe(
      false,
    );

    // 2. Solid highland (hm = 255 everywhere) should carve below seaLevel on the VERY FIRST lower stroke at 72% strength!
    const fullHm = new Uint8Array(oceanWorld.gridW * oceanWorld.gridH).fill(255);
    const allLand = { ...oceanWorld, heightmapB64: encodeMaskB64(fullHm) };
    const loweredOnce = sculptWorldHeightmap(allLand, [{ x: 24, y: 13.5 }], 48, 27, {
      mode: "lower",
      radiusCells: 2.4,
      roughness: 0.64,
      strength: 0.72,
      seed: 42,
    });
    expect(isPointOnLand({ ...allLand, heightmapB64: loweredOnce.heightmapB64 }, { x: 24, y: 13.5 }, 48, 27)).toBe(
      false,
    );

    // 3. UI slider scrubbing flag toggles cleanly and Trail Width/Dash Scale scrubs coalesce into a single Undo step!
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    expect(useDocumentStore.getState().uiScrubbing).toBe(false);
    st.setUiScrubbing(true);
    expect(useDocumentStore.getState().uiScrubbing).toBe(true);
    st.setUiScrubbing(false);
    expect(useDocumentStore.getState().uiScrubbing).toBe(false);

    const trail = useDocumentStore.getState().getActiveDoc().world!.trails[0];
    const origWidth = trail.widthCells;
    const origDash = trail.dashScale ?? 1;
    st.checkpointHistory();
    st.updateWorldTrail(trail.id, { widthCells: 0.18 }, false);
    st.updateWorldTrail(trail.id, { widthCells: 0.24, dashScale: 1.8 }, false);
    const updatedTrail = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.trails.find((x) => x.id === trail.id)!;
    expect(updatedTrail.widthCells).toBe(0.24);
    expect(updatedTrail.dashScale).toBe(1.8);

    st.undo();
    const undoneTrail = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.trails.find((x) => x.id === trail.id)!;
    expect(undoneTrail.widthCells).toBe(origWidth);
    expect(undoneTrail.dashScale ?? 1).toBe(origDash);

    // 4. Font-Only category batch restyling preserves individual sizes/colors/rotations and reverts in 1 undo
    const citiesBefore = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.labels.filter((l) => l.category === "city");
    const origSizes = citiesBefore.map((l) => l.fontSizePx);
    const origColors = citiesBefore.map((l) => l.colorHex);
    st.batchStyleWorldLabelsByCategory("city", {
      fontFamily: "'Pirata One', Georgia, serif",
    });
    const citiesAfter = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.labels.filter((l) => l.category === "city");
    expect(citiesAfter.every((l) => l.fontFamily === "'Pirata One', Georgia, serif")).toBe(true);
    expect(citiesAfter.map((l) => l.fontSizePx)).toEqual(origSizes);
    expect(citiesAfter.map((l) => l.colorHex)).toEqual(origColors);

    st.undo();
    const citiesReverted = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.labels.filter((l) => l.category === "city");
    expect(citiesReverted.every((l) => l.fontFamily !== "'Pirata One', Georgia, serif")).toBe(true);

    // 5. Name Generator v2 Auto-Roll and Place-Type store state updates cleanly
    st.setBrushParams({ worldNameAutoRoll: true, worldNamePlaceType: "water" });
    expect(useDocumentStore.getState().worldNameAutoRoll).toBe(true);
    expect(useDocumentStore.getState().worldNamePlaceType).toBe("water");
    st.setBrushParams({ worldNameAutoRoll: false, worldNamePlaceType: "auto" });

    // 6. Art Director Painterly Brush Patterns & Blend Modes (vellum_mottle, color_tint, darken, lighten)
    st.setBrushParams({ worldBiomePattern: "vellum_mottle", worldBiomeBlendMode: "darken" });
    expect(useDocumentStore.getState().worldBiomePattern).toBe("vellum_mottle");
    expect(useDocumentStore.getState().worldBiomeBlendMode).toBe("darken");
    st.setBrushParams({ worldBiomeBlendMode: "lighten" });
    expect(useDocumentStore.getState().worldBiomeBlendMode).toBe("lighten");
    st.setBrushParams({ worldBiomePattern: "solid", worldBiomeBlendMode: "watercolor" });

    // 7. Physical Print & Paper Integration fine controls + undo
    st.updateWorldTheme(
      {
        symbolPaperIntegration: 0.76,
        paperToothEmboss: 0.88,
        inkAbsorptionStrength: 0.82,
        symbolGroundingStrength: 0.80,
        trailHandInkedStrength: 0.55,
        labelPrintBlendStrength: 0.68,
        printOverOverlays: false,
      },
      true,
    );
    const printedTheme = useDocumentStore.getState().getActiveDoc().world!.theme;
    expect(printedTheme.symbolPaperIntegration).toBe(0.76);
    expect(printedTheme.paperToothEmboss).toBe(0.88);
    expect(printedTheme.inkAbsorptionStrength).toBe(0.82);
    expect(printedTheme.symbolGroundingStrength).toBe(0.80);
    expect(printedTheme.trailHandInkedStrength).toBe(0.55);
    expect(printedTheme.labelPrintBlendStrength).toBe(0.68);
    expect(printedTheme.printOverOverlays).toBe(false);
    st.undo();
    expect(useDocumentStore.getState().getActiveDoc().world!.theme.printOverOverlays).not.toBe(false);

    st.switchToBattlemapMode();
  });

  it("maps 'add' blend mode to Canvas2D 'lighter' and composites cracked_earth Pass 1 bevel onto preOverlayPaintCanvas", () => {
    expect(resolveWorldLayerCompositeOp("add")).toBe("lighter");
    expect(resolveWorldLayerCompositeOp("multiply")).toBe("multiply");
    expect(resolveWorldLayerCompositeOp("screen")).toBe("screen");
    expect(resolveWorldLayerCompositeOp("overlay")).toBe("overlay");
    expect(resolveWorldLayerCompositeOp("darken")).toBe("darken");
    expect(resolveWorldLayerCompositeOp("normal")).toBe("source-over");
    expect(resolveWorldLayerCompositeOp(undefined)).toBe("source-over");

    // Track every drawImage call by target canvas identity to verify Pass 1 (alpha 0.85) & Pass 2 (multiply 0.94)
    // share preOverlayPaintCanvas instead of Pass 1 writing to plateCanvas (which Step 5e clears!).
    const prevDoc = (globalThis as { document?: unknown }).document;
    const drawEvents: Array<{ target: unknown; src: unknown; alpha: number; op: string }> = [];
    const makeCanvas = () => {
      const canvas: Record<string, unknown> = { width: 0, height: 0 };
      const ctx: Record<string, unknown> = {
        canvas,
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        quadraticCurveTo: () => {},
        arc: () => {},
        ellipse: () => {},
        rect: () => {},
        roundRect: () => {},
        clearRect: () => {},
        fillRect: () => {},
        strokeRect: () => {},
        translate: () => {},
        rotate: () => {},
        scale: () => {},
        setTransform: () => {},
        fill: () => {},
        stroke: () => {},
        clip: () => {},
        drawImage: (src: unknown) => {
          drawEvents.push({
            target: canvas,
            src,
            alpha: Number(ctx.globalAlpha),
            op: String(ctx.globalCompositeOperation),
          });
        },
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
      canvas.getContext = () => ctx;
      return canvas;
    };

    try {
      (globalThis as { document?: unknown }).document = {
        createElement: (tag: string) => (tag === "canvas" ? makeCanvas() : {}),
      };
      invalidateWorldRenderCache();

      const doc = createWorldShowcaseMap();
      const hm = new Uint8Array(doc.world!.gridW * doc.world!.gridH);
      hm.fill(200); // solid dry land so Voronoi cracked-earth fissures always emit edges
      doc.world!.heightmapB64 = encodeMaskB64(hm);
      doc.world!.biomeStrokes = [
        {
          id: "bs-cracked-bevel-test",
          colorHex: "#5C4328",
          opacity: 0.72,
          radiusCells: 4.5,
          softness: 0.2,
          target: "land",
          pattern: "cracked_earth",
          blendMode: "multiply",
          roughness: 0.4,
          seed: 42,
          points: [
            { x: 14, y: 12 },
            { x: 22, y: 14 },
          ],
        },
      ];

      const outCanvas = makeCanvas();
      const outCtx = (outCanvas.getContext as () => CanvasRenderingContext2D)();
      renderWorldMapScene(outCtx, doc, new Map(), {
        pixelsPerCell: 28,
        dmView: false,
        showGrid: false,
        showVttOverlay: false,
        showScatterOutlines: false,
      });

      const pass1Bevel = drawEvents.find(
        (e) => e.op === "source-over" && Math.abs(e.alpha - 0.85) < 0.001,
      );
      const pass2Fissure = drawEvents.find(
        (e) => e.op === "multiply" && Math.abs(e.alpha - 0.94) < 0.001,
      );
      expect(pass1Bevel).toBeDefined();
      expect(pass2Fissure).toBeDefined();
      // Both passes MUST composite from paintOverlay onto the exact same preOverlayPaintCanvas!
      expect(pass1Bevel!.src).toBe(pass2Fissure!.src);
      expect(pass1Bevel!.target).toBe(pass2Fissure!.target);
    } finally {
      invalidateWorldRenderCache();
      if (prevDoc === undefined) {
        delete (globalThis as { document?: unknown }).document;
      } else {
        (globalThis as { document?: unknown }).document = prevDoc;
      }
    }
  });
});
