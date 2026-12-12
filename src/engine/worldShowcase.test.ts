import { describe, expect, it } from "vitest";
import worldAtlasManifest from "../../public/assets/world-atlas-cc0/manifest.json";
import {
  createTrofraderraWorldMap,
  deduplicateTrofraderraDocument,
} from "@/data/trofraderraWorldMap";
import { createWorldShowcaseMap } from "@/data/worldShowcaseMap";
import {
  countWorldEntitiesForLayer,
  countWorldLabelsForLayer,
  DEFAULT_GHOST_OPTIONS,
  getNextDefaultWorldLayerName,
  getOnionSkinReferenceLevel,
  getWorldDataForLevel,
  resolveGhostTintHex,
  resolveWorldEntityLayerId,
  resolveWorldLabelLayerId,
  resolveWorldLayerBand,
  summarizeLevel,
} from "@/engine/layerMeta";
import { describeSelection } from "@/engine/selectionInfo";
import {
  applyWorldHeightmapUtility,
  computeOverlandTravelBreakdown,
  createDetailWorldFromBounds,
  decodeMaskB64,
  getWorldLabelBoundsCells,
  hitTestWorldLabel,
} from "@/engine/worldEngine";
import {
  getWorldAtmosphereMistSig,
  getWorldBasePlateThemeSig,
  getWorldCoreSubstrateSig,
  getWorldForegroundThemeSig,
  getWorldGeoSubstrateSig,
  getWorldShoreOverlaySig,
  getWorldTopologySig,
  isTrailCorridorClippedToLand,
  resolveWorldPrintProfile,
  selectGhostBlueprintLabels,
} from "@/engine/worldRenderer";
import {
  WORLD_BIOME_PALETTE_KITS,
  WORLD_LABEL_FONT_OPTIONS,
  WORLD_LABEL_STYLE_PRESETS,
  WORLD_LAND_TEXTURES,
  WORLD_OCEAN_TEXTURES,
  WORLD_SHORELINE_PRESETS,
  WORLD_SURFACE_FINISH_PRESETS,
  WORLD_THEMES,
} from "@/engine/worldThemes";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";

describe("World Atlas Studio integration", () => {
  it("builds The Shattered Reach showcase atlas with all cartography layers populated", () => {
    const doc = createWorldShowcaseMap();
    expect(doc.mode).toBe("world");
    expect(doc.world).toBeDefined();
    expect(doc.world!.rivers.length).toBeGreaterThanOrEqual(2);
    expect(doc.world!.trails.length).toBeGreaterThanOrEqual(3);
    expect(doc.world!.regions.length).toBeGreaterThanOrEqual(2);
    expect(doc.world!.labels.length).toBeGreaterThanOrEqual(8);
    expect(doc.world!.subMapPins.length).toBeGreaterThanOrEqual(1);
    expect(doc.layers[0].objects!.length).toBeGreaterThanOrEqual(15);
    expect(doc.layers[1].objects!.length).toBeGreaterThanOrEqual(5);
  });

  it("describes all World selection kinds cleanly for the unified Identity Card", () => {
    const doc = createWorldShowcaseMap();
    const w = doc.world!;
    const emptyLookup = new Map();

    const lblDesc = describeSelection(
      doc,
      { kind: "world_label", layerId: "__world__", id: w.labels[0].id },
      emptyLookup,
    );
    expect(lblDesc?.typeLabel).toContain("Map Label");
    expect(lblDesc?.name).toBe(w.labels[0].text);

    const rivDesc = describeSelection(
      doc,
      { kind: "world_river", layerId: "__world__", id: w.rivers[0].id },
      emptyLookup,
    );
    expect(rivDesc?.typeLabel).toBe("Meandering River");

    const trlDesc = describeSelection(
      doc,
      { kind: "world_trail", layerId: "__world__", id: w.trails[0].id },
      emptyLookup,
    );
    expect(trlDesc?.typeLabel).toBe("Overland Trail");

    const regDesc = describeSelection(
      doc,
      { kind: "world_region", layerId: "__world__", id: w.regions[0].id },
      emptyLookup,
    );
    expect(regDesc?.typeLabel).toBe("Political Region");

    const pinDesc = describeSelection(
      doc,
      { kind: "world_pin", layerId: "__world__", id: w.subMapPins[0].id },
      emptyLookup,
    );
    expect(pinDesc?.typeLabel).toBe("Linked Battlemap");
  });

  it("switches to World Mode, swaps themes, sculpts with undo, and spawns a Regional Detail Atlas", () => {
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    const worldDoc = useDocumentStore.getState().getActiveDoc();
    expect(worldDoc.mode).toBe("world");
    expect(worldDoc.world?.themeId).toBe("parchment");

    // Apply Obsidian Night theme (10 built-in themes including Weathered Antique Atlas & DC Classic)
    expect(WORLD_THEMES.length).toBe(10);
    useDocumentStore.getState().applyWorldTheme("obsidian_night");
    expect(useDocumentStore.getState().getActiveDoc().world?.themeId).toBe("obsidian_night");

    // Undo restores Parchment
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().getActiveDoc().world?.themeId).toBe("parchment");

    // Spawn Regional Detail Atlas from a crop box
    const detailId = useDocumentStore
      .getState()
      .createDetailWorldMap({ x0: 10, y0: 8, x1: 22, y1: 18 }, "Northern Eldermere");
    expect(detailId).toBeTruthy();
    expect(useDocumentStore.getState().getActiveDoc().id).toBe(detailId);
    expect(useDocumentStore.getState().getActiveDoc().meta.title).toContain("Northern Eldermere");

    // Switch back to Battlemap cleanly
    useDocumentStore.getState().switchToBattlemapMode();
    expect(useDocumentStore.getState().getActiveDoc().mode).toBe("battlemap");
  });

  it("builds restored canonical 54x37 Tro'fraderra atlas with Wonderdraft ground raster, 2,600+ symbols, Round 1-3 shaders & calibrated Split-Wipe Reference Overlay", () => {
    const doc = createTrofraderraWorldMap();
    expect(doc.mode).toBe("world");
    expect(doc.id).toBe("dcmap-world-trofraderra");
    expect(doc.meta.title).toBe("Tro'fraderra");
    expect(doc.canvas.widthCells).toBe(54);
    expect(doc.canvas.heightCells).toBe(37);

    // Pre-calibrated Split-Wipe Reference Overlay so users can immediately compare live map vs original!
    expect(doc.referenceOverlay).toBeDefined();
    expect(doc.referenceOverlay!.refId).toBe(
      "/assets/world-atlas-cc0/references/trofraderra_original_reference.webp",
    );
    expect(doc.referenceOverlay!.visible).toBe(true);
    expect(doc.referenceOverlay!.displayMode).toBe("curtain");
    expect(doc.referenceOverlay!.centerXCells).toBeCloseTo(26.96, 2);
    expect(doc.referenceOverlay!.centerYCells).toBeCloseTo(18.49, 2);
    expect(doc.referenceOverlay!.widthCells).toBeCloseTo(53.71, 2);
    expect(doc.referenceOverlay!.heightCells).toBeCloseTo(36.63, 2);

    const w = doc.world!;
    expect(w.gridW).toBe(420);
    expect(w.gridH).toBe(285);
    expect(w.biomeRasterB64).toBeTruthy();
    expect(w.biomeRasterBounds).toEqual({ x0: 3, y0: 2, x1: 51, y1: 35 });
    expect(w.themeId).toBe("dc_classic");
    expect(w.theme.name).toBe("DC Classic");
    expect(w.overlays.frame.style).toBe("stepped_ivory");
    expect(w.overlays.compass.visible).toBe(true);
    expect(w.overlays.compass.showCardinals).toBe(true);
    expect(w.overlays.scaleBar.style).toBe("double_bar");
    expect(w.overlays.scaleBar.scale).toBe(1.5);
    expect(w.overlays.scaleBar.hideUnit).toBe(true);
    expect(w.overlays.scaleBar.milesPerCell).toBe(62.5);
    expect(w.overlays.scaleBar.segments).toBe(3);
    expect(w.overlays.legend?.visible).toBe(true);
    expect(w.overlays.legend?.entries.length).toBe(5);
    expect(w.overlays.legend?.entries.map((e) => e.label)).toEqual([
      "1 Week Travel By Horse",
      "5 Day Travel By Carpet",
      "4 Day Travel By Boat",
      "2 Day Travel By Airship",
      "1 Week Travel By Wagon",
    ]);

    // Canonical restored labels, bespoke DCC Original font trio & golden ocean halo glow
    const titleLbl = w.labels.find((l) => l.id === "full-lbl-title")!;
    expect(titleLbl).toBeDefined();
    expect(titleLbl.text).toBe("Tro'fraderra");
    expect(titleLbl.fontFamily).toContain("Compass Quill");
    expect(titleLbl.haloBlur).toBeGreaterThanOrEqual(2);
    expect(w.theme.fontFamilyDisplay).toContain("Compass Quill");
    expect(w.theme.fontFamilyBody).toContain("Wayfarer Nib");
    expect(w.labels.some((l) => l.text === "Torn\nStitch\nRidges")).toBe(true);
    expect(w.labels.some((l) => l.text === "Gale's Landing" && l.fontFamily.includes("Wayfarer Nib"))).toBe(true);
    expect(w.labels.some((l) => l.text === "The Breathing\nCurrents")).toBe(true);
    const majorOceanLbls = w.labels.filter(
      (l) => l.id.startsWith("full-lbl-10") || l.id.startsWith("full-lbl-11"),
    );
    expect(majorOceanLbls.length).toBe(6);
    expect(majorOceanLbls.every((l) => (l.haloBlur ?? 0) >= 4 && l.fontFamily.includes("Vellum Chancery"))).toBe(true);

    // Land washes, ocean washes, vellum mottle, watercolor clouds, cracked-earth desert fissures & fibrous vellum shaders
    expect(w.biomeStrokes.some((s) => s.target === "ocean")).toBe(true);
    expect(w.biomeStrokes.some((s) => s.target === "land")).toBe(true);
    expect(w.biomeStrokes.some((s) => s.pattern === "cracked_earth")).toBe(true);
    expect(w.biomeStrokes.some((s) => s.pattern === "watercolor_cloud")).toBe(true);
    expect(w.biomeStrokes.some((s) => s.pattern === "vellum_mottle")).toBe(true);
    expect(w.biomeStrokes.some((s) => s.blendMode === "color_tint")).toBe(true);
    expect(w.biomeStrokes.some((s) => s.blendMode === "darken")).toBe(true);
    expect(w.biomeStrokes.some((s) => s.blendMode === "lighten")).toBe(true);
    expect(w.theme.landTextureAssetId).toBe("world-atlas/textures/world_paper_aged_vellum_fiber_hq.png");
    expect(w.theme.oceanTextureAssetId).toBe("world-atlas/textures/world_ocean_slate_vellum_hq.png");
    expect(w.theme.oceanTexturePigment).toBeGreaterThan(0.25);
    expect(w.theme.paperEdgePatinaStrength).toBeGreaterThan(0.25);
    expect(w.theme.coastalInnerStainWidth).toBeGreaterThan(0.5);
    expect(w.theme.coastalShadowWidth).toBeGreaterThan(0.5);
    expect(w.theme.oceanShallowSpread).toBeGreaterThan(1);
    expect(w.theme.symbolPaperIntegration).toBeGreaterThan(0.3);
    expect(w.theme.terrainReliefStrength).toBeGreaterThan(0.12);

    // Complete editable vector river network (25 exact Wonderdraft-traced rivers + clean lake-only freshwaterB64)
    expect(w.rivers.length).toBe(25);
    const riverNames = new Set(w.rivers.map((r) => r.name));
    for (const expectedRiver of [
      "Heartwain River",
      "Angelwren River",
      "Mulderwick River",
      "Valley of the Twin River",
      "Moonshroud River",
      "Weltercreek River",
      "Oscarbon West River",
      "Sorebrook River",
      "Pewterlet River",
      "Passerrim River",
      "Decaworth River",
      "Deadcreek Channel",
      "Athira Falls",
      "Rustcreek River",
      "Loch Valor Outlet",
    ]) {
      expect(riverNames.has(expectedRiver), `missing expected river ${expectedRiver}`).toBe(true);
    }
    for (const ghostId of [
      "riv-lunahurst",
      "riv-loch-moonshroud-north",
      "riv-walden-creek",
      "riv-obregon",
      "riv-vassalwood",
      "riv-se-bridgewaters",
      "riv-se-nitredam",
    ]) {
      expect(w.rivers.some((r) => r.id === ghostId), `fabricated ghost river ${ghostId} must be absent`).toBe(false);
    }
    expect(w.rivers.every((r) => r.clipToLand === true && r.points.length >= 3 && r.meanderRoughness === 0)).toBe(true);

    // Clean lake-only freshwaterB64: preserves all authentic lakes while stripping broken 1px Wonderdraft river trenches
    const fwMask = decodeMaskB64(w.freshwaterB64, w.gridW * w.gridH);
    const sampleFw = (wx: number, wy: number) => {
      const gx = Math.floor((wx / 54) * w.gridW);
      const gy = Math.floor((wy / 37) * w.gridH);
      let mx = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const v = fwMask[(gy + dy) * w.gridW + (gx + dx)] ?? 0;
          if (v > mx) mx = v;
        }
      }
      return mx;
    };
    // Key authentic lakes preserved intact
    expect(sampleFw(35.36, 9.86)).toBeGreaterThan(127); // Loch Moonshroud
    expect(sampleFw(17.11, 16.11)).toBeGreaterThan(127); // Lost Grove Lake
    expect(sampleFw(22.66, 18.16)).toBeGreaterThan(127); // Blackcombe Lake
    expect(sampleFw(28.74, 13.92)).toBeGreaterThan(127); // East Bear Blood Lake
    expect(sampleFw(30.1, 18.43)).toBeGreaterThan(127); // Lake Immortal
    expect(sampleFw(44.03, 27.53)).toBeGreaterThan(127); // Loch Valor (SE Island)
    expect(sampleFw(44.25, 23.02)).toBeGreaterThan(127); // Haunt's Lakes (SE Island)
    // Former broken 1px river trenches cleanly removed from freshwaterB64
    expect(sampleFw(13.8, 20.3)).toBeLessThan(64); // Angelwren trench stripped
    expect(sampleFw(20.4, 20.5)).toBeLessThan(64); // Heartwain trench stripped
    expect(sampleFw(27.5, 19.5)).toBeLessThan(64); // Valley of Twin trench stripped
    expect(sampleFw(13.5, 12.6)).toBeLessThan(64); // Sabrefall trench stripped

    expect(w.trails.length).toBeGreaterThanOrEqual(75);
    const dashedHighways = w.trails.filter((t) => t.style === "dashed");
    const dottedFootpaths = w.trails.filter((t) => t.style === "dotted");
    expect(dashedHighways.length).toBeGreaterThanOrEqual(18);
    expect(dottedFootpaths.length).toBeGreaterThanOrEqual(55);
    expect(dashedHighways.every((t) => t.corridorHighlight === true && (t.corridorHighlightOpacity ?? 0) >= 0.3)).toBe(true);
    expect(w.trails.filter((t) => t.corridorHighlight === true).length).toBeGreaterThanOrEqual(75);

    // Path topology invariants: Passerrim main ring closed seamlessly, key crossroads snapped cleanly (0.00 gap)
    const w1Trail = w.trails.find((t) => t.id === "wd-trail-1")!;
    expect(w1Trail.points[0]).toEqual(w1Trail.points[w1Trail.points.length - 1]);
    const w8Trail = w.trails.find((t) => t.id === "wd-trail-8")!;
    const w11Trail = w.trails.find((t) => t.id === "wd-trail-11")!;
    const w12Trail = w.trails.find((t) => t.id === "wd-trail-12")!;
    expect(w8Trail.points[w8Trail.points.length - 1]).toEqual(w11Trail.points[w11Trail.points.length - 1]);
    expect(w8Trail.points[w8Trail.points.length - 1]).toEqual(w12Trail.points[0]);
    const w13Trail = w.trails.find((t) => t.id === "wd-trail-13")!;
    expect(w12Trail.points[w12Trail.points.length - 1]).toEqual(w13Trail.points[0]);
    const w3Trail = w.trails.find((t) => t.id === "wd-trail-3")!;
    const w17Trail = w.trails.find((t) => t.id === "wd-trail-17")!;
    expect(w3Trail.points[w3Trail.points.length - 1]).toEqual(w17Trail.points[w17Trail.points.length - 1]);

    expect(w.biomeStrokes.length).toBeGreaterThanOrEqual(75);
    expect(w.biomeStrokes.filter((s) => s.id.startsWith("ad-hl-")).length).toBeGreaterThanOrEqual(18);
    expect(w.biomeStrokes.filter((s) => s.id.startsWith("ad-bio-")).length).toBeGreaterThanOrEqual(6);

    expect(w.labels.some((l) => l.text.includes("\n"))).toBe(true);
    expect(w.labels.length).toBeGreaterThanOrEqual(350);
    const totalSymbols = doc.layers.reduce((sum, l) => sum + (l.objects?.length ?? 0), 0);
    expect(totalSymbols).toBeGreaterThanOrEqual(2500);

    // Every symbol assetId placed on Tro'fraderra must resolve cleanly in the World Atlas CC0 manifest!
    const validIds = new Set(worldAtlasManifest.assets.map((a) => `world-atlas/${a.path}`));
    const missingIds = new Set<string>();
    for (const layer of doc.layers) {
      for (const obj of layer.objects ?? []) {
        if (!validIds.has(obj.assetId)) missingIds.add(obj.assetId);
      }
    }
    expect(Array.from(missingIds)).toEqual([]);
  });

  it("restores full Tro'fraderra colors, textures, and 3-font golden ocean label setup when toggling DC Classic preset", () => {
    const st = useDocumentStore.getState();
    st.openTrofraderraWorld();
    expect(useDocumentStore.getState().getActiveDoc().world!.themeId).toBe("dc_classic");

    // Toggle away to Obsidian Night and Weathered Antique Atlas
    useDocumentStore.getState().applyWorldTheme("obsidian_night");
    expect(useDocumentStore.getState().getActiveDoc().world!.themeId).toBe("obsidian_night");
    useDocumentStore.getState().applyWorldTheme("aged_antique");
    expect(useDocumentStore.getState().getActiveDoc().world!.theme.oceanColorHex).toBe("#66644E");

    // Toggle back to DC Classic -> full Tro'fraderra palette, vellum fibers & 3-font label hierarchy restored!
    useDocumentStore.getState().applyWorldTheme("dc_classic");
    const w = useDocumentStore.getState().getActiveDoc().world!;
    expect(w.themeId).toBe("dc_classic");
    expect(w.theme.shortLabel).toBe("DC Classic");
    expect(w.theme.oceanColorHex).toBe("#5C6A68");
    expect(w.theme.oceanDeepColorHex).toBe("#3B494C");
    expect(w.theme.landBaseColorHex).toBe("#D4C9A2");
    expect(w.theme.oceanTextureAssetId).toBe("world-atlas/textures/world_ocean_slate_vellum_hq.png");
    expect(w.theme.landTextureAssetId).toBe("world-atlas/textures/world_paper_aged_vellum_fiber_hq.png");
    expect(w.theme.oceanTexturePigment).toBeCloseTo(0.42, 4);
    expect(w.theme.paperEdgePatinaStrength).toBeCloseTo(0.42, 4);
    expect(w.overlays.frame.colorHex).toBe("#ECE1C5");
    expect(w.overlays.grid.colorHex).toBe("#432A0A");

    const titleLbl = w.labels.find((l) => l.id === "full-lbl-title")!;
    expect(titleLbl.fontFamily).toContain("Compass Quill");
    expect(titleLbl.colorHex).toBe("#14100C");
    expect(titleLbl.outlineColorHex).toBe("#F1E3BE");

    const oceanLbl = w.labels.find((l) => l.id === "full-lbl-109")!;
    expect(oceanLbl.fontFamily).toContain("Vellum Chancery");
    expect(oceanLbl.colorHex).toBe("#C4A662");
    expect(oceanLbl.outlineColorHex).toBe("#15110D");
    expect(oceanLbl.haloBlur).toBe(4);

    const regionLbl = w.labels.find((l) => l.category === "region")!;
    expect(regionLbl.fontFamily).toContain("Vellum Chancery");
    expect(regionLbl.colorHex).toBe("#1B1510");
    expect(regionLbl.outlineColorHex).toBe("#ECE0BC");

    const cityLbl = w.labels.find((l) => l.category === "city")!;
    expect(cityLbl.fontFamily).toContain("Wayfarer Nib");
    expect(cityLbl.colorHex).toBe("#1B1510");
  });

  it("supports land-clipped cracked_earth biomes, coastal inner stain, ocean mottling, per-stamp blendMode, and legend barScale", () => {
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    st.updateWorldTheme({
      coastalInnerStainHex: "#6B4523",
      coastalInnerStainStrength: 0.62,
      oceanMottleStrength: 0.58,
    }, true);
    st.setBrushParams({ worldBiomePattern: "cracked_earth" });
    st.addWorldBiomeStroke({
      id: "test-cracked-1",
      points: [{ x: 10, y: 10 }, { x: 14, y: 12 }],
      radiusCells: 3.2,
      colorHex: "#3B2B1C",
      opacity: 0.78,
      softness: 0.55,
      roughness: 0.35,
      seed: 123,
      target: "land",
      pattern: "cracked_earth",
    });
    st.updateWorldOverlays({
      scaleBar: { hideUnit: true },
      legend: {
        visible: true,
        x: 8,
        y: 20,
        entries: [
          { label: "1 Week Horse", style: "dashed", colorHex: "#2A1F14", barScale: 1.0 },
          { label: "5 Day Carpet", style: "dashed", colorHex: "#2A1F14", barScale: 0.72 },
        ],
      },
    }, true);

    const active = useDocumentStore.getState().getActiveDoc();
    expect(active.world?.theme.coastalInnerStainHex).toBe("#6B4523");
    expect(active.world?.theme.coastalInnerStainStrength).toBe(0.62);
    expect(active.world?.theme.oceanMottleStrength).toBe(0.58);
    expect(active.world?.biomeStrokes.some((b) => b.pattern === "cracked_earth")).toBe(true);
    expect(active.world?.overlays.scaleBar.hideUnit).toBe(true);
    expect(active.world?.overlays.legend?.entries[1].barScale).toBe(0.72);
    expect(useDocumentStore.getState().worldBiomePattern).toBe("cracked_earth");

    const firstLayer = active.layers.find((l) => (l.objects?.length ?? 0) > 0);
    expect(firstLayer).toBeDefined();
    const firstObj = firstLayer!.objects![0];
    st.updateObjectStamp(firstLayer!.id, firstObj.id, { blendMode: "multiply" }, true);
    const updatedObj = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === firstLayer!.id)!
      .objects!.find((o) => o.id === firstObj.id)!;
    expect(updatedObj.blendMode).toBe("multiply");

    // Verify all 16 bespoke CC0 hero assets exist in manifest.json
    const validIds = new Set(worldAtlasManifest.assets.map((a) => `world-atlas/${a.path}`));
    for (const heroId of [
      "world-atlas/landmarks/hero_cracked_earth_fissures_ink.png",
      "world-atlas/cartography/hero_carto_tall_woodcut_compass.png",
      "world-atlas/cartography/hero_carto_ink_cloud_puff.png",
      "world-atlas/cartography/hero_carto_ink_cloud_billow_tall.png",
      "world-atlas/cartography/hero_carto_ink_cloud_ochre_swirl.png",
      "world-atlas/landmarks/hero_landmark_giants_peak_clouds.png",
      "world-atlas/landmarks/hero_landmark_worlds_breath_isle.png",
      "world-atlas/landmarks/hero_eng_wandering_colossus_ink.png",
      "world-atlas/maritime/hero_eng_abyssal_leviathan_ink.png",
      "world-atlas/settlements/hero_citadel_oscarbon_gold.png",
      "world-atlas/settlements/hero_citadel_stannum_spires.png",
      "world-atlas/settlements/hero_citadel_lorar_blue_spire.png",
      "world-atlas/settlements/hero_citadel_twirlmire_citadel.png",
      "world-atlas/settlements/hero_citadel_hearthfire_volcanic.png",
      "world-atlas/settlements/hero_citadel_dazai_harbor_fortress.png",
      "world-atlas/settlements/hero_citadel_passerrim_keep.png",
    ]) {
      expect(validIds.has(heroId)).toBe(true);
    }

    st.switchToBattlemapMode();
  });

  it("supports all Wave 1–4 Left-Rail UX engine & store actions cleanly", () => {
    const st = useDocumentStore.getState();
    st.switchToWorldMode();

    // Wave 1: live seaLevel, coastlineRoughness, biomeRaster visibility/opacity, dmPinScale, politicalOverlayVisible
    st.updateWorldMeta(
      {
        seaLevel: 142,
        coastlineRoughness: 0.78,
        biomeRasterVisible: false,
        biomeRasterOpacity: 0.65,
        politicalOverlayVisible: false,
        dmPinScale: 1.4,
      },
      true,
    );
    let doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.world!.seaLevel).toBe(142);
    expect(doc.world!.coastlineRoughness).toBe(0.78);
    expect(doc.world!.biomeRasterVisible).toBe(false);
    expect(doc.world!.biomeRasterOpacity).toBe(0.65);
    expect(doc.world!.politicalOverlayVisible).toBe(false);
    expect(doc.world!.dmPinScale).toBe(1.4);

    // Heightmap utilities (invert, smooth_all, clear_ocean, fill_land)
    const beforeHm = doc.world!.heightmapB64;
    const inv = applyWorldHeightmapUtility(doc.world!, "invert");
    expect(inv.heightmapB64).not.toBe(beforeHm);
    st.applyWorldLandUtility("smooth_all");
    expect(useDocumentStore.getState().getActiveDoc().world!.heightmapB64).toBeTruthy();

    // Wave 1/2: Local Biome Eraser + Undo Last Stroke
    const baseStrokeCount = useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.length;
    st.addWorldBiomeStroke({
      id: "wb-wave2-test",
      points: [
        { x: 10, y: 10 },
        { x: 11, y: 10 },
        { x: 25, y: 25 },
      ],
      radiusCells: 1.5,
      colorHex: "#5B2B8C",
      opacity: 0.7,
      softness: 0.6,
      roughness: 0.3,
      seed: 7,
      target: "land",
      pattern: "solid",
    });
    expect(useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.length).toBe(baseStrokeCount + 1);
    st.eraseWorldBiomesInRadius({ x: 10.2, y: 10 }, 2.0, "land", true);
    const remainingPts = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.biomeStrokes.find((b) => b.id === "wb-wave2-test")?.points;
    expect(remainingPts?.length).toBe(1);
    const countAfterErase = useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.length;
    st.undoLastWorldBiomeStroke();
    const strokesAfterUndo = useDocumentStore.getState().getActiveDoc().world!.biomeStrokes;
    expect(strokesAfterUndo.length).toBe(countAfterErase - 1);
    expect(strokesAfterUndo.some((b) => b.id === "wb-wave2-test")).toBe(false);

    // Wave 1: Reverse river & reverse trail + Spawn centered realm label
    doc = useDocumentStore.getState().getActiveDoc();
    if (doc.world!.rivers.length === 0) {
      st.addWorldRiver({
        id: "wriv-wave1-test",
        name: "Test Creek",
        points: [
          { x: 14, y: 12 },
          { x: 15, y: 14 },
          { x: 16, y: 16 },
        ],
        startWidthCells: 0.04,
        endWidthCells: 0.22,
        meanderRoughness: 0.35,
        meanderScale: 1.0,
        curved: true,
        seed: 42,
      });
      doc = useDocumentStore.getState().getActiveDoc();
    }
    const riv0 = doc.world!.rivers[0];
    const firstRivPt = { ...riv0.points[0] };
    const lastRivPt = { ...riv0.points[riv0.points.length - 1] };
    st.reverseWorldRiver(riv0.id);
    const revRiv = useDocumentStore.getState().getActiveDoc().world!.rivers.find((r) => r.id === riv0.id)!;
    expect(revRiv.points[0]).toEqual(lastRivPt);
    expect(revRiv.points[revRiv.points.length - 1]).toEqual(firstRivPt);

    const trl0 = doc.world!.trails[0];
    const firstTrlPt = { ...trl0.points[0] };
    const lastTrlPt = { ...trl0.points[trl0.points.length - 1] };
    st.reverseWorldTrail(trl0.id);
    const revTrl = useDocumentStore.getState().getActiveDoc().world!.trails.find((t) => t.id === trl0.id)!;
    expect(revTrl.points[0]).toEqual(lastTrlPt);
    expect(revTrl.points[revTrl.points.length - 1]).toEqual(firstTrlPt);

    st.addWorldRegion({
      id: "wreg-wave4-test",
      name: "Duchy of Solvale",
      polygon: [
        { x: 10, y: 10 },
        { x: 18, y: 10 },
        { x: 18, y: 16 },
        { x: 10, y: 16 },
      ],
      curved: true,
      fillColorHex: "#7C3AED",
      fillOpacity: 0.28,
      fillPattern: "crosshatch",
      borderColorHex: "#C4B5FD",
      borderWidth: 2.2,
      borderStyle: "dashed",
      clipToLand: true,
    });
    doc = useDocumentStore.getState().getActiveDoc();
    const reg0 = doc.world!.regions.find((r) => r.id === "wreg-wave4-test")!;
    expect(reg0.fillPattern).toBe("crosshatch");
    const lblBefore = doc.world!.labels.length;
    st.spawnRealmLabel(reg0.id);
    const lblAfter = useDocumentStore.getState().getActiveDoc().world!.labels;
    expect(lblAfter.length).toBe(lblBefore + 1);
    expect(lblAfter[lblAfter.length - 1].text).toBe(reg0.name);

    // Wave 4: Bulk category label restyling + font options
    expect(WORLD_LABEL_FONT_OPTIONS.length).toBeGreaterThanOrEqual(5);
    st.applyWorldLabelStyleToCategory("city", { colorHex: "#AA3311", outlineWidth: 3.0 });
    const cityLabels = useDocumentStore.getState().getActiveDoc().world!.labels.filter((l) => l.category === "city");
    expect(cityLabels.length).toBeGreaterThan(0);
    expect(cityLabels.every((l) => l.colorHex === "#AA3311" && l.outlineWidth === 3.0)).toBe(true);

    // Wave 2/3: Marquee Multi-Select bulk move, bulk update, sweep-erase & bulk delete
    doc = useDocumentStore.getState().getActiveDoc();
    const symLayer = doc.layers.find((l) => (l.objects?.length ?? 0) >= 2)!;
    const oA = symLayer.objects![0];
    const oB = symLayer.objects![1];
    const origAX = oA.x;
    st.setMultiSelectedObjects([
      { layerId: symLayer.id, id: oA.id },
      { layerId: symLayer.id, id: oB.id },
    ]);
    st.bulkMoveSelectedObjects(1.5, -0.5, true);
    st.bulkUpdateSelectedObjects({ blendMode: "multiply", opacity: 0.75 }, true);
    const updatedSymLayer = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === symLayer.id)!;
    const movedA = updatedSymLayer.objects!.find((o) => o.id === oA.id)!;
    expect(movedA.x).toBeCloseTo(origAX + 1.5, 4);
    expect(movedA.blendMode).toBe("multiply");
    expect(movedA.opacity).toBe(0.75);
    const countBeforeDel = updatedSymLayer.objects!.length;
    st.bulkDeleteSelectedObjects();
    const afterDelLayer = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === symLayer.id)!;
    expect(afterDelLayer.objects!.length).toBe(countBeforeDel - 2);
    expect(useDocumentStore.getState().multiSelectedObjects.length).toBe(0);

    // Symbol sweep-eraser
    const targetObj = afterDelLayer.objects![0];
    st.eraseWorldSymbolsInRadius({ x: targetObj.x, y: targetObj.y }, 0.6, "same_asset", targetObj.assetId, true);
    const afterEraseLayer = useDocumentStore.getState().getActiveDoc().layers.find((l) => l.id === symLayer.id)!;
    expect(afterEraseLayer.objects!.some((o) => o.id === targetObj.id)).toBe(false);

    // Wave 3: Overland travel calculator (7 modes + terrain modifier) & convert measurement to trail
    st.updateWorldOverlays({ travelMode: "carpet", travelCustomMilesPerDay: 50, travelTerrainMod: 0.5 }, true);
    doc = useDocumentStore.getState().getActiveDoc();
    const bd = computeOverlandTravelBreakdown(10, doc.world!.overlays);
    expect(bd.modes.map((m) => m.id)).toEqual(["walk", "horse", "carpet", "wagon", "ship", "airship", "custom"]);
    expect(bd.terrainMod).toBe(0.5);
    const footMode = bd.modes.find((m) => m.id === "walk")!;
    const carpetMode = bd.modes.find((m) => m.id === "carpet")!;
    expect(footMode.mpd).toBe(12); // 24 * 0.5 terrain mod
    expect(carpetMode.mpd).toBe(56); // flying ignores ground terrain mod!

    const trailsBefore = doc.world!.trails.length;
    st.convertMeasurePointsToWorldTrail([
      { x: 4, y: 4 },
      { x: 10, y: 8 },
      { x: 14, y: 12 },
    ]);
    expect(useDocumentStore.getState().getActiveDoc().world!.trails.length).toBe(trailsBefore + 1);

    // Wave 2: Detail crop copy options filter
    const cropped = createDetailWorldFromBounds(
      useDocumentStore.getState().getActiveDoc(),
      { x0: 4, y0: 4, x1: 24, y1: 18 },
      "Clean Terrain Detail",
      { copySymbols: false, copyLabels: false, copyBiomes: true, copyVectors: false },
    );
    expect(cropped).not.toBeNull();
    expect(cropped!.world!.labels.length).toBe(0);
    expect(cropped!.world!.rivers.length).toBe(0);
    expect(cropped!.world!.trails.length).toBe(0);
    expect(cropped!.layers.every((l) => (l.objects?.length ?? 0) === 0)).toBe(true);

    st.switchToBattlemapMode();
  });

  it("exposes Round 1 surface texture catalogs, palette kits, texture scale/strength, and organic watercolor brush params", () => {
    const validIds = new Set(worldAtlasManifest.assets.map((a) => `world-atlas/${a.path}`));
    for (const tex of [...WORLD_LAND_TEXTURES, ...WORLD_OCEAN_TEXTURES]) {
      expect(validIds.has(tex.assetId), `missing manifest entry for ${tex.assetId}`).toBe(true);
    }
    expect(WORLD_LAND_TEXTURES.some((t) => t.assetId === "world-atlas/textures/world_paper_aged_vellum_fiber_hq.png")).toBe(true);
    expect(WORLD_LAND_TEXTURES.some((t) => t.assetId === "world-atlas/textures/world_paper_coldpress_rag_hq.png")).toBe(true);
    expect(WORLD_LAND_TEXTURES.some((t) => t.assetId === "world-atlas/textures/world_paper_tea_stained_vellum_hq.png")).toBe(true);
    expect(WORLD_OCEAN_TEXTURES.some((t) => t.assetId === "world-atlas/textures/world_ocean_slate_vellum_hq.png")).toBe(true);
    expect(WORLD_OCEAN_TEXTURES.some((t) => t.assetId === "world-atlas/textures/world_ocean_antique_parchment_sea_hq.png")).toBe(true);
    expect(WORLD_OCEAN_TEXTURES.some((t) => t.assetId === "world-atlas/textures/world_ocean_stormy_vellum_hq.png")).toBe(true);

    expect(WORLD_BIOME_PALETTE_KITS.map((k) => k.id)).toEqual([
      "antique",
      "forest",
      "arid",
      "mystic",
      "frost_fog",
      "storm_fog",
      "dusk_brine",
      "oceans",
    ]);

    const aged = WORLD_THEMES.find((t) => t.id === "aged_antique")!;
    expect(aged.coastalInnerStainStrength).toBeGreaterThan(0.5);
    expect(aged.coastalInnerStainWidth).toBeGreaterThan(0.8);
    expect(aged.coastalShadowWidth).toBeGreaterThan(0.8);
    expect(aged.landTextureScale).toBe(1.0);
    expect(aged.oceanTextureScale).toBe(1.15);
    expect(aged.symbolPaperIntegration).toBe(0.68);
    expect(aged.paperToothEmboss).toBeGreaterThan(0.7);
    expect(aged.inkAbsorptionStrength).toBeGreaterThan(0.6);
    expect(aged.printOverOverlays).toBe(true);
    expect(aged.terrainReliefStrength).toBe(0.22);

    const parchment = WORLD_THEMES.find((t) => t.id === "parchment")!;
    expect(parchment.symbolPaperIntegration).toBe(0.42);
    expect(parchment.terrainReliefStrength).toBe(0.16);

    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    st.setBrushParams({
      worldBiomePattern: "vellum_mottle",
      worldBiomeBlendMode: "color_tint",
      worldBiomePatternScale: 1.35,
      worldBiomeEdgeNoise: 0.82,
    });
    const afterBrush = useDocumentStore.getState();
    expect(afterBrush.worldBiomePattern).toBe("vellum_mottle");
    expect(afterBrush.worldBiomeBlendMode).toBe("color_tint");
    expect(afterBrush.worldBiomePatternScale).toBe(1.35);
    expect(afterBrush.worldBiomeEdgeNoise).toBe(0.82);

    st.addWorldBiomeStroke({
      id: "wb-r1-test",
      points: [{ x: 12, y: 12 }, { x: 14, y: 12 }],
      radiusCells: 2.5,
      colorHex: "#4A7C3A",
      opacity: 0.68,
      softness: 0.8,
      roughness: 0.5,
      seed: 99,
      target: "land",
      pattern: "vellum_mottle",
      blendMode: "color_tint",
      patternScale: 1.2,
      edgeNoise: 0.78,
    });
    st.updateWorldTheme({
      landTextureScale: 1.4,
      oceanTextureScale: 0.85,
      landTextureStrength: 0.9,
      oceanTextureStrength: 0.95,
      oceanTexturePigment: 0.44,
      paperEdgePatinaStrength: 0.42,
      coastalInnerStainWidth: 1.6,
      coastalShadowWidth: 1.5,
      oceanShallowSpread: 1.45,
      symbolPaperIntegration: 0.55,
      terrainReliefStrength: 0.3,
      vignetteColorHex: "#1A1109",
    }, true);

    const doc = useDocumentStore.getState().getActiveDoc();
    expect(doc.world!.theme.landTextureScale).toBe(1.4);
    expect(doc.world!.theme.oceanTextureScale).toBe(0.85);
    expect(doc.world!.theme.landTextureStrength).toBe(0.9);
    expect(doc.world!.theme.oceanTextureStrength).toBe(0.95);
    expect(doc.world!.theme.oceanTexturePigment).toBe(0.44);
    expect(doc.world!.theme.paperEdgePatinaStrength).toBe(0.42);
    expect(doc.world!.theme.coastalInnerStainWidth).toBe(1.6);
    expect(doc.world!.theme.coastalShadowWidth).toBe(1.5);
    expect(doc.world!.theme.oceanShallowSpread).toBe(1.45);
    expect(doc.world!.theme.symbolPaperIntegration).toBe(0.55);
    expect(doc.world!.theme.terrainReliefStrength).toBe(0.3);
    expect(doc.world!.theme.vignetteColorHex).toBe("#1A1109");
    const addedStroke = doc.world!.biomeStrokes.find((b) => b.id === "wb-r1-test")!;
    expect(addedStroke.pattern).toBe("vellum_mottle");
    expect(addedStroke.blendMode).toBe("color_tint");
    expect(addedStroke.patternScale).toBe(1.2);
    expect(addedStroke.edgeNoise).toBe(0.78);

    // Round 3 + Tro'fraderra Vellum: 1-Click Surface Finish & Label Style Presets integration
    expect(WORLD_SURFACE_FINISH_PRESETS.length).toBe(5);
    expect(WORLD_LABEL_STYLE_PRESETS.length).toBe(8);
    const vellum = WORLD_SURFACE_FINISH_PRESETS.find((p) => p.id === "aged_vellum")!;
    const trofVellum = WORLD_SURFACE_FINISH_PRESETS.find((p) => p.id === "trofraderra_vellum")!;
    expect(trofVellum.patch.oceanTexturePigment).toBeGreaterThan(0.3);
    expect(trofVellum.patch.paperEdgePatinaStrength).toBeGreaterThan(0.3);
    expect(trofVellum.patch.symbolPaperIntegration).toBeGreaterThanOrEqual(0.7);
    expect(trofVellum.patch.paperToothEmboss).toBeGreaterThanOrEqual(0.8);
    expect(trofVellum.patch.printOverOverlays).toBe(true);

    // Physical Print Profile & 0ms Base-Plate Cache Isolation Verification
    const baseTheme = doc.world!.theme;
    const crispProfile = resolveWorldPrintProfile({ ...baseTheme, symbolPaperIntegration: 0 });
    expect(crispProfile.tooth).toBe(0);
    expect(crispProfile.inkAbsorb).toBe(0);
    expect(crispProfile.grounding).toBe(0);
    const printedThemeA = { ...baseTheme, symbolPaperIntegration: 0.2, paperToothEmboss: 0.3, printOverOverlays: false };
    const printedThemeB = {
      ...baseTheme,
      symbolPaperIntegration: 0.9,
      paperToothEmboss: 0.95,
      inkAbsorptionStrength: 0.9,
      symbolGroundingStrength: 0.85,
      trailHandInkedStrength: 0.75,
      labelPrintBlendStrength: 0.8,
      printOverOverlays: true,
    };
    expect(getWorldBasePlateThemeSig(printedThemeA)).toBe(getWorldBasePlateThemeSig(printedThemeB));

    // Geography/SDF Substrate Cache Isolation: painting or erasing biomeStrokes MUST keep geoSig 100% invariant (0ms SDF rebuild!)
    const geoSigBeforePaint = getWorldGeoSubstrateSig(doc.id, doc.world!, true);
    st.addWorldBiomeStroke({
      id: "wb-geo-invariance-test",
      points: [{ x: 12, y: 10 }, { x: 15, y: 11 }],
      radiusCells: 2.2,
      colorHex: "#4E7832",
      opacity: 0.48,
      softness: 0.72,
      roughness: 0.55,
      seed: 901,
      target: "land",
      pattern: "vellum_mottle",
      blendMode: "watercolor",
    });
    const docAfterPaint = useDocumentStore.getState().getActiveDoc();
    expect(getWorldGeoSubstrateSig(docAfterPaint.id, docAfterPaint.world!, true)).toBe(geoSigBeforePaint);
    st.eraseWorldBiomesInRadius({ x: 12, y: 10 }, 2.5, "land", false);
    const docAfterErase = useDocumentStore.getState().getActiveDoc();
    expect(getWorldGeoSubstrateSig(docAfterErase.id, docAfterErase.world!, true)).toBe(geoSigBeforePaint);

    const oceanPreset = WORLD_LABEL_STYLE_PRESETS.find((p) => p.id === "ocean")!;
    st.updateWorldTheme(vellum.patch, true);
    expect(useDocumentStore.getState().getActiveDoc().world!.theme.symbolPaperIntegration).toBe(0.66);
    st.batchStyleWorldLabelsByCategory(oceanPreset.category, {
      colorHex: oceanPreset.colorHex,
      haloBlur: oceanPreset.haloBlur,
    });
    const oceanLbls = useDocumentStore.getState().getActiveDoc().world!.labels.filter((l) => l.category === "ocean");
    if (oceanLbls.length > 0) {
      expect(oceanLbls.every((l) => l.haloBlur === 4 && l.colorHex === "#AD9454")).toBe(true);
    }

    st.switchToBattlemapMode();
  });

  it("supports WorldTrail Road Corridor Highlight defaults, mutations, measure-to-trail wiring, and undo", () => {
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();

    // Defaults
    expect(useDocumentStore.getState().worldTrailCorridorHighlight).toBe(true);
    expect(useDocumentStore.getState().worldTrailCorridorHighlightColorHex).toBe("#F3EAD0");
    expect(useDocumentStore.getState().worldTrailCorridorHighlightOpacity).toBeCloseTo(0.36, 2);
    expect(useDocumentStore.getState().worldTrailCorridorHighlightWidth).toBeCloseTo(0.44, 2);
    expect(useDocumentStore.getState().worldTrailCorridorHighlightSoftness).toBeCloseTo(0.78, 2);
    expect(useDocumentStore.getState().worldTrailCorridorHighlightClipToLand).toBe(true);

    // Brush params update + convertMeasurePointsToWorldTrail inheritance
    st.setBrushParams({
      worldTrailCorridorHighlight: true,
      worldTrailCorridorHighlightColorHex: "#EEDDB8",
      worldTrailCorridorHighlightOpacity: 0.48,
      worldTrailCorridorHighlightWidth: 0.62,
      worldTrailCorridorHighlightSoftness: 0.86,
      worldTrailCorridorHighlightClipToLand: true,
    });
    const prevCount = useDocumentStore.getState().getActiveDoc().world!.trails.length;
    st.convertMeasurePointsToWorldTrail([
      { x: 6, y: 6 },
      { x: 11, y: 9 },
      { x: 16, y: 11 },
    ]);
    const trailsAfter = useDocumentStore.getState().getActiveDoc().world!.trails;
    expect(trailsAfter.length).toBe(prevCount + 1);
    const created = trailsAfter[trailsAfter.length - 1];
    expect(created.corridorHighlight).toBe(true);
    expect(created.corridorHighlightColorHex).toBe("#EEDDB8");
    expect(created.corridorHighlightOpacity).toBeCloseTo(0.48, 2);
    expect(created.corridorHighlightWidth).toBeCloseTo(0.62, 2);
    expect(created.corridorHighlightSoftness).toBeCloseTo(0.86, 2);
    expect(created.corridorHighlightClipToLand).toBe(true);
    expect(isTrailCorridorClippedToLand(created)).toBe(true);
    expect(isTrailCorridorClippedToLand({ ...created, style: "sea_lane", corridorHighlightClipToLand: undefined })).toBe(false);
    expect(isTrailCorridorClippedToLand({ ...created, style: "dashed", corridorHighlightClipToLand: undefined })).toBe(true);

    // updateWorldTrail mutation + undo restoration
    st.updateWorldTrail(
      created.id,
      {
        corridorHighlight: false,
        corridorHighlightColorHex: "#FFF6E0",
        corridorHighlightOpacity: 0.22,
        corridorHighlightWidth: 0.35,
        corridorHighlightSoftness: 0.32,
        corridorHighlightClipToLand: false,
      },
      true,
    );
    const mutated = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.trails.find((t) => t.id === created.id)!;
    expect(mutated.corridorHighlight).toBe(false);
    expect(mutated.corridorHighlightColorHex).toBe("#FFF6E0");
    expect(mutated.corridorHighlightOpacity).toBeCloseTo(0.22, 2);
    expect(mutated.corridorHighlightWidth).toBeCloseTo(0.35, 2);
    expect(mutated.corridorHighlightSoftness).toBeCloseTo(0.32, 2);
    expect(mutated.corridorHighlightClipToLand).toBe(false);
    expect(isTrailCorridorClippedToLand(mutated)).toBe(false);

    st.undo();
    const restored = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.trails.find((t) => t.id === created.id)!;
    expect(restored.corridorHighlight).toBe(true);
    expect(restored.corridorHighlightColorHex).toBe("#EEDDB8");
    expect(restored.corridorHighlightOpacity).toBeCloseTo(0.48, 2);
    expect(restored.corridorHighlightWidth).toBeCloseTo(0.62, 2);
    expect(restored.corridorHighlightSoftness).toBeCloseTo(0.86, 2);
    expect(restored.corridorHighlightClipToLand).toBe(true);

    // Restore default brush params and return to battlemap cleanly
    st.setBrushParams({
      worldTrailCorridorHighlight: true,
      worldTrailCorridorHighlightColorHex: "#F3EAD0",
      worldTrailCorridorHighlightOpacity: 0.36,
      worldTrailCorridorHighlightWidth: 0.44,
      worldTrailCorridorHighlightSoftness: 0.78,
      worldTrailCorridorHighlightClipToLand: true,
    });
    st.switchToBattlemapMode();
  });

  it("exposes Shoreline & Beach-Line Tinting presets, theme mutations, 3-tier SDF/overlay cache invariance, and undo", () => {
    expect(WORLD_SHORELINE_PRESETS.map((p) => p.id)).toEqual([
      "antique_mist",
      "golden_sand",
      "turquoise_reef",
      "stormy_cliff",
      "clean_ink",
    ]);

    const trof = createTrofraderraWorldMap();
    expect(trof.world!.theme.coastalBeachTintStrength).toBeGreaterThan(0.4);
    expect(trof.world!.theme.coastalShoreHaloStrength).toBeGreaterThan(0.5);
    expect(trof.world!.theme.coastalBeachTintHex).toBe("#87713E");
    expect(trof.world!.theme.coastalShoreHaloHex).toBe("#8A9476");

    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    const beforeDoc = useDocumentStore.getState().getActiveDoc();
    const beforeSig = getWorldGeoSubstrateSig(beforeDoc.id, beforeDoc.world!, true);
    const beforeTopo = getWorldTopologySig(beforeDoc.id, beforeDoc.world!);
    const beforeCore = getWorldCoreSubstrateSig(beforeDoc.id, beforeDoc.world!, true);
    const beforeShore = getWorldShoreOverlaySig(beforeDoc.world!.theme);
    const beforeFg = getWorldForegroundThemeSig(beforeDoc.world!.theme);

    // 1. Scrubbing pure shoreline overlays (Beach Tint / Shore Halo / Coastline Ink / Edge Stain) MUST preserve
    //    topoSig (0ms SDF!), coreSubstrateSig (0ms ocean shade & 0ms biomes!), AND fgThemeSig (0.3ms foreground!)
    st.updateWorldTheme(
      {
        coastalBeachTintStrength: 0.92,
        coastalBeachTintWidth: 1.85,
        coastalShoreHaloStrength: 0.88,
        coastalShoreHaloWidth: 1.9,
        coastalShoreHaloHex: "#62C2B8",
        coastlineWidthPx: 2.6,
        coastalInnerStainStrength: 0.65,
      },
      false,
    );
    const afterShoreDoc = useDocumentStore.getState().getActiveDoc();
    expect(getWorldTopologySig(afterShoreDoc.id, afterShoreDoc.world!)).toBe(beforeTopo);
    expect(getWorldCoreSubstrateSig(afterShoreDoc.id, afterShoreDoc.world!, true)).toBe(beforeCore);
    expect(getWorldForegroundThemeSig(afterShoreDoc.world!.theme)).toBe(beforeFg);
    expect(getWorldShoreOverlaySig(afterShoreDoc.world!.theme)).not.toBe(beforeShore);

    // 2. Scrubbing Paper Vignette / Edge Patina MUST preserve basePlateThemeSig (0ms plate rebuild!)
    const basePlateSigBeforeVig = getWorldBasePlateThemeSig(afterShoreDoc.world!.theme);
    st.updateWorldTheme(
      {
        vignetteStrength: 0.82,
        paperEdgePatinaStrength: 0.74,
        vignetteColorHex: "#120A04",
      },
      false,
    );
    const afterVigDoc = useDocumentStore.getState().getActiveDoc();
    expect(getWorldBasePlateThemeSig(afterVigDoc.world!.theme)).toBe(basePlateSigBeforeVig);
    expect(getWorldTopologySig(afterVigDoc.id, afterVigDoc.world!)).toBe(beforeTopo);

    // 3. Switching to Turquoise Reef preset updates shoreline & coastal effects cleanly with 0ms SDF rebuild and undo!
    const reef = WORLD_SHORELINE_PRESETS.find((p) => p.id === "turquoise_reef")!;
    st.updateWorldTheme(reef.patch, true);
    const afterDoc = useDocumentStore.getState().getActiveDoc();
    expect(afterDoc.world!.theme.coastalBeachTintHex).toBe("#EAD9A8");
    expect(afterDoc.world!.theme.coastalBeachTintStrength).toBeCloseTo(0.68, 2);
    expect(afterDoc.world!.theme.coastalShoreHaloHex).toBe("#5EC4BC");
    expect(afterDoc.world!.theme.coastalShoreHaloStrength).toBeCloseTo(0.76, 2);
    expect(getWorldTopologySig(afterDoc.id, afterDoc.world!)).toBe(beforeTopo);
    expect(getWorldForegroundThemeSig(afterDoc.world!.theme)).not.toBe(beforeFg); // vignette changed in step 2
    expect(getWorldGeoSubstrateSig(afterDoc.id, afterDoc.world!, true)).not.toBe(beforeSig);

    st.undo();
    const restoredDoc = useDocumentStore.getState().getActiveDoc();
    expect(getWorldTopologySig(restoredDoc.id, restoredDoc.world!)).toBe(beforeTopo);
    expect(restoredDoc.world!.theme.coastalShoreHaloHex).not.toBe("#5EC4BC");

    st.switchToBattlemapMode();
  });

  it("supports Overhead Atmospheric Fog/Mist target (0ms base-plate rebuild), Frost & Fog palette kit, and Tro'fraderra NE frozen foggy tundra", () => {
    const frostKit = WORLD_BIOME_PALETTE_KITS.find((k) => k.id === "frost_fog");
    expect(frostKit).toBeDefined();
    expect(frostKit!.targetHint).toBe("atmosphere");
    expect(frostKit!.swatches.length).toBeGreaterThanOrEqual(6);

    const trof = createTrofraderraWorldMap();
    const tw = trof.world!;
    const atmoStrokes = tw.biomeStrokes.filter((s) => s.target === "atmosphere");
    expect(atmoStrokes.length).toBeGreaterThanOrEqual(5);

    const validManifestPaths = new Set(
      (worldAtlasManifest.assets as Array<{ path: string }>).map((a) => `world-atlas/${a.path}`),
    );
    const neSymbols = trof.layers
      .flatMap((l) => l.objects ?? [])
      .filter((o) => o.id.startsWith("ne-tundra-") || o.id.startsWith("ne-fog-"));
    expect(neSymbols.length).toBeGreaterThanOrEqual(35);
    for (const sym of neSymbols) {
      expect(validManifestPaths.has(sym.assetId)).toBe(true);
    }
    const neOverheadFog = trof.layers
      .filter((l) => l.name.includes("Overhead"))
      .flatMap((l) => l.objects ?? [])
      .filter((o) => o.id.startsWith("ne-fog-"));
    expect(neOverheadFog.length).toBeGreaterThanOrEqual(10);

    // Adding & erasing overhead "atmosphere" fog strokes MUST keep topoSig, coreSubstrateSig, AND geoSig 100% invariant (0ms SDF/base-plate rebuild!)
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    const beforeDoc = useDocumentStore.getState().getActiveDoc();
    const beforeTopo = getWorldTopologySig(beforeDoc.id, beforeDoc.world!);
    const beforeCore = getWorldCoreSubstrateSig(beforeDoc.id, beforeDoc.world!, true);
    const beforeGeo = getWorldGeoSubstrateSig(beforeDoc.id, beforeDoc.world!, true);
    const beforeAtmo = getWorldAtmosphereMistSig(beforeDoc.world!);

    st.setBrushParams({ worldBiomeTarget: "atmosphere" });
    expect(useDocumentStore.getState().worldBiomeTarget).toBe("atmosphere");

    st.addWorldBiomeStroke(
      {
        id: "test-atmo-fog-1",
        points: [
          { x: 48, y: 3 },
          { x: 51, y: 5 },
        ],
        radiusCells: 2.2,
        colorHex: "#E2EAEB",
        opacity: 0.4,
        softness: 0.94,
        roughness: 0.55,
        seed: 77,
        target: "atmosphere",
        pattern: "watercolor_cloud",
        blendMode: "watercolor",
      },
      true,
    );

    const afterAddDoc = useDocumentStore.getState().getActiveDoc();
    expect(getWorldTopologySig(afterAddDoc.id, afterAddDoc.world!)).toBe(beforeTopo);
    expect(getWorldCoreSubstrateSig(afterAddDoc.id, afterAddDoc.world!, true)).toBe(beforeCore);
    expect(getWorldGeoSubstrateSig(afterAddDoc.id, afterAddDoc.world!, true)).toBe(beforeGeo);
    expect(getWorldAtmosphereMistSig(afterAddDoc.world!)).not.toBe(beforeAtmo);

    // Erasing with target="land" MUST NOT erase overhead "atmosphere" fog strokes
    st.eraseWorldBiomesInRadius({ x: 48, y: 3 }, 3.0, "land", false);
    expect(
      useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.some((s) => s.id === "test-atmo-fog-1"),
    ).toBe(true);

    // Erasing with target="atmosphere" cleanly removes the overhead fog stroke
    st.eraseWorldBiomesInRadius({ x: 49.5, y: 4 }, 4.0, "atmosphere", false);
    expect(
      useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.some((s) => s.id === "test-atmo-fog-1"),
    ).toBe(false);

    st.undo();
    expect(getWorldAtmosphereMistSig(useDocumentStore.getState().getActiveDoc().world!)).toBe(beforeAtmo);
    st.setBrushParams({ worldBiomeTarget: "land" });
    st.switchToBattlemapMode();
  });

  it("unifies Top HUD & Inspector target selection (Storm & Fog kit), safe Fog-only clear, visibility toggle (0ms SDF), and Torn Stitch Ridges clouds & sea-mist", () => {
    const stormKit = WORLD_BIOME_PALETTE_KITS.find((k) => k.id === "storm_fog");
    expect(stormKit).toBeDefined();
    expect(stormKit!.targetHint).toBe("atmosphere");
    expect(stormKit!.swatches.length).toBe(8);

    const trof = createTrofraderraWorldMap();
    const tw = trof.world!;
    const tsrAtmo = tw.biomeStrokes.filter(
      (s) => s.target === "atmosphere" && s.id.startsWith("ad-atmo-tsr-"),
    );
    expect(tsrAtmo.length).toBe(7);

    const validManifestPaths = new Set(
      (worldAtlasManifest.assets as Array<{ path: string }>).map((a) => `world-atlas/${a.path}`),
    );
    const tsrClouds = trof.layers
      .filter((l) => l.name.includes("Overhead"))
      .flatMap((l) => l.objects ?? [])
      .filter((o) => o.id.startsWith("tsr-cloud-"));
    expect(tsrClouds.length).toBe(12);
    for (const sym of tsrClouds) {
      expect(validManifestPaths.has(sym.assetId)).toBe(true);
    }

    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    // Unified target selector syncs kit + cloud wash + feathering for BOTH Top HUD & Right Inspector
    st.selectWorldBiomeTarget("land");
    expect(useDocumentStore.getState().worldBiomeTarget).toBe("land");
    st.selectWorldBiomeTarget("atmosphere");
    const afterAtmoSelect = useDocumentStore.getState();
    expect(afterAtmoSelect.worldBiomeTarget).toBe("atmosphere");
    expect(afterAtmoSelect.worldBiomePaletteKit).toBe("storm_fog");
    expect(afterAtmoSelect.worldBiomePattern).toBe("watercolor_cloud");
    expect(afterAtmoSelect.worldBiomeSoftness).toBe(0.92);

    // Toggling atmosphereVisible changes ONLY getWorldAtmosphereMistSig (0ms topology/geo rebuild!)
    const baseDoc = useDocumentStore.getState().getActiveDoc();
    const beforeTopo = getWorldTopologySig(baseDoc.id, baseDoc.world!);
    const beforeGeo = getWorldGeoSubstrateSig(baseDoc.id, baseDoc.world!, true);
    const beforeAtmoSig = getWorldAtmosphereMistSig(baseDoc.world!);

    st.updateWorldMeta({ atmosphereVisible: false }, true);
    const hiddenDoc = useDocumentStore.getState().getActiveDoc();
    expect(getWorldTopologySig(hiddenDoc.id, hiddenDoc.world!)).toBe(beforeTopo);
    expect(getWorldGeoSubstrateSig(hiddenDoc.id, hiddenDoc.world!, true)).toBe(beforeGeo);
    expect(getWorldAtmosphereMistSig(hiddenDoc.world!)).toBe("hidden");
    st.updateWorldMeta({ atmosphereVisible: true }, true);
    expect(getWorldAtmosphereMistSig(useDocumentStore.getState().getActiveDoc().world!)).toBe(beforeAtmoSig);

    // Scoped clearWorldBiomes("atmosphere") removes ONLY overhead Fog/Mist while preserving ground washes!
    const groundBefore = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.biomeStrokes.filter((s) => s.target !== "atmosphere").length;
    st.addWorldBiomeStroke(
      {
        id: "test-tsr-atmo-clear",
        points: [{ x: 37, y: 26 }, { x: 39, y: 25 }],
        radiusCells: 1.6,
        colorHex: "#C6D0CC",
        opacity: 0.4,
        softness: 0.94,
        roughness: 0.55,
        seed: 91,
        target: "atmosphere",
        pattern: "watercolor_cloud",
        blendMode: "watercolor",
      },
      true,
    );
    expect(
      useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.some((s) => s.target === "atmosphere"),
    ).toBe(true);

    st.clearWorldBiomes("atmosphere");
    const afterClear = useDocumentStore.getState().getActiveDoc().world!.biomeStrokes;
    expect(afterClear.some((s) => s.target === "atmosphere")).toBe(false);
    expect(afterClear.filter((s) => s.target !== "atmosphere").length).toBe(groundBefore);

    st.undo();
    expect(
      useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.some((s) => s.id === "test-tsr-atmo-clear"),
    ).toBe(true);

    st.selectWorldBiomeTarget("land");
    st.switchToBattlemapMode();
  });

  it("exposes reusable Dusk & Brine coastal atmosphere kit and composes Tro'fraderra NW Mooring Rings dusk-plum patina & nautical accents", () => {
    const duskKit = WORLD_BIOME_PALETTE_KITS.find((k) => k.id === "dusk_brine");
    expect(duskKit).toBeDefined();
    expect(duskKit!.targetHint).toBe("atmosphere");
    expect(duskKit!.swatches.length).toBe(8);

    const trof = createTrofraderraWorldMap();
    const tw = trof.world!;
    const nwAtmo = tw.biomeStrokes.filter(
      (s) => s.target === "atmosphere" && s.id.startsWith("ad-atmo-nw-"),
    );
    expect(nwAtmo.length).toBe(7);
    const nwOcean = tw.biomeStrokes.filter(
      (s) => s.target === "ocean" && s.id.startsWith("ad-ocean-nw-"),
    );
    expect(nwOcean.length).toBeGreaterThanOrEqual(4);
    expect(tw.biomeStrokes.filter((s) => s.target === "atmosphere").length).toBeGreaterThanOrEqual(
      20,
    );

    const validManifestPaths = new Set(
      (worldAtlasManifest.assets as Array<{ path: string }>).map((a) => `world-atlas/${a.path}`),
    );
    const nwSymbols = trof.layers
      .flatMap((l) => l.objects ?? [])
      .filter(
        (o) =>
          o.id.startsWith("nw-mist-wisp-") ||
          o.id.startsWith("nw-naut-") ||
          o.id === "nw-mr-underlay-eye" ||
          o.id === "br-sym-132",
      );
    expect(nwSymbols.length).toBe(14);
    for (const sym of nwSymbols) {
      expect(validManifestPaths.has(sym.assetId)).toBe(true);
    }

    // Selecting Dusk & Brine then re-invoking selectWorldBiomeTarget("atmosphere") preserves Dusk & Brine seamlessly
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    st.setBrushParams({ worldBiomePaletteKit: "dusk_brine" });
    st.selectWorldBiomeTarget("atmosphere");
    st.setActiveTool("world_biome");
    expect(useDocumentStore.getState().activeTool).toBe("world_biome");
    expect(useDocumentStore.getState().worldBiomeTarget).toBe("atmosphere");
    expect(useDocumentStore.getState().worldBiomePaletteKit).toBe("dusk_brine");
    expect(useDocumentStore.getState().worldBiomeColorHex).toBe("#C6CFC5");

    // Switching back to G (Biomes & Oceans ground sub-mode) returns cleanly to land + antique kit
    st.selectWorldBiomeTarget("land");
    expect(useDocumentStore.getState().worldBiomeTarget).toBe("land");
    expect(useDocumentStore.getState().worldBiomePaletteKit).toBe("antique");
    st.switchToBattlemapMode();
  });

  it("supports Multi-Realm World Atlases with independent planes, per-realm asset bands, freeform reordering, Ghost references, quick-eye toggles & undo", () => {
    const st = useDocumentStore.getState();
    st.openShowcaseWorld();
    const initialDoc = useDocumentStore.getState().getActiveDoc();
    expect(initialDoc.mode).toBe("world");
    expect(initialDoc.levels.length).toBe(1);
    const surfaceId = initialDoc.activeLevelId;
    const surfaceHeightB64 = initialDoc.world!.heightmapB64;
    const surfaceLabelCount = initialDoc.world!.labels.length;
    const surfaceThemeId = initialDoc.world!.themeId;

    // 1. Create a freeform custom Underworld Realm below Surface with cloned coastlines
    st.addWorldRealm({
      name: "The Underdark",
      shortCode: "UND",
      accentColorHex: "#A78BFA",
      placement: "below",
      cloneCoastline: true,
    });
    const afterUnder = useDocumentStore.getState().getActiveDoc();
    expect(afterUnder.levels.length).toBe(2);
    const underId = afterUnder.activeLevelId;
    expect(underId).not.toBe(surfaceId);
    expect(afterUnder.worldRealms?.[surfaceId]).toBeDefined();
    expect(afterUnder.worldRealms?.[underId]).toBeDefined();
    expect(afterUnder.world!.heightmapB64).toBe(surfaceHeightB64);
    expect(afterUnder.world!.labels.length).toBe(0);

    // Starter layers on the new Realm carry the full unified cartography & asset band stack
    const underLayers = afterUnder.layers.filter((l) => l.levelId === underId);
    expect(underLayers.length).toBe(10);
    expect(underLayers.map((l) => resolveWorldLayerBand(l))).toEqual([
      "world_biomes",
      "world_regions",
      "world_rivers",
      "underlay",
      "world_trails",
      "main",
      "overhead",
      "world_fog",
      "world_labels",
      "dm_notes",
    ]);

    // Ghost blueprint from Underdark automatically points to primary Surface Realm!
    expect(getOnionSkinReferenceLevel(afterUnder)?.id).toBe(surfaceId);

    // 2. Edit Underdark independently (theme, label, quick-eye flags, custom overhead layer)
    st.applyWorldTheme("obsidian_night");
    st.addWorldLabel({
      id: "und-lbl-1",
      text: "Menzoberranzan",
      x: 12,
      y: 10,
      category: "city",
      fontFamily: "Georgia",
      fontSizePx: 18,
      colorHex: "#C4B5FD",
      outlineColorHex: "#0B0E17",
      outlineWidth: 2,
      opacity: 1,
      rotationDeg: 0,
      curveBend: 0,
      letterSpacing: 1,
      boxStyle: "none",
      bold: true,
      italic: false,
      uppercase: false,
      dmOnly: false,
    });
    st.updateWorldMeta({ labelsVisible: false, trailsVisible: false }, true);
    const nextOverheadName = getNextDefaultWorldLayerName(
      useDocumentStore.getState().getActiveDoc(),
      "overhead",
      underId,
    );
    st.addLayer("objects", nextOverheadName, false, underId, "overhead");

    // 3. Create a blank Sky Isles Realm above Surface
    st.selectLevel(surfaceId);
    const backOnSurface = useDocumentStore.getState().getActiveDoc();
    expect(backOnSurface.world!.themeId).toBe(surfaceThemeId);
    expect(backOnSurface.world!.labels.length).toBe(surfaceLabelCount);
    expect(backOnSurface.world!.labelsVisible).not.toBe(false);
    expect(backOnSurface.world!.trailsVisible).not.toBe(false);
    expect(getWorldDataForLevel(backOnSurface, underId)?.themeId).toBe("obsidian_night");
    expect(getWorldDataForLevel(backOnSurface, underId)?.labels.length).toBe(1);
    expect(summarizeLevel(backOnSurface, underId).worldLabels).toBe(1);

    st.addWorldRealm({
      name: "Celestial Isles",
      shortCode: "SKY",
      accentColorHex: "#38BDF8",
      placement: "above",
      cloneCoastline: false,
    });
    const afterSky = useDocumentStore.getState().getActiveDoc();
    const skyId = afterSky.activeLevelId;
    expect(afterSky.levels.length).toBe(3);
    expect(afterSky.world!.heightmapB64).not.toBe(surfaceHeightB64);
    expect(sortLevelsTopDown(afterSky.levels, "world").map((lv) => lv.shortCode)).toEqual([
      "SKY",
      afterSky.levels.find((l) => l.id === surfaceId)!.shortCode,
      "UND",
    ]);

    // 4. Freeform Realm reordering & custom meta (accentColorHex)
    st.reorderWorldRealm(underId, "up");
    const afterReorder = useDocumentStore.getState().getActiveDoc();
    expect(sortLevelsTopDown(afterReorder.levels, "world").map((lv) => lv.id)).toEqual([
      skyId,
      underId,
      surfaceId,
    ]);
    st.updateLevelMeta(skyId, { name: "Astral Heavens", shortCode: "HVN", accentColorHex: "#F472B6" });
    const updatedSky = useDocumentStore.getState().getActiveDoc().levels.find((l) => l.id === skyId)!;
    expect(updatedSky.name).toBe("Astral Heavens");
    expect(updatedSky.shortCode).toBe("HVN");
    expect(updatedSky.accentColorHex).toBe("#F472B6");

    // 5. Delete Realm cleanly & verify Undo restores it!
    st.deleteLevel(skyId);
    const afterDelete = useDocumentStore.getState().getActiveDoc();
    expect(afterDelete.levels.length).toBe(2);
    expect(afterDelete.worldRealms?.[skyId]).toBeUndefined();
    expect(afterDelete.activeLevelId).toBe(surfaceId);

    st.undo();
    const afterUndo = useDocumentStore.getState().getActiveDoc();
    expect(afterUndo.levels.length).toBe(3);
    expect(afterUndo.worldRealms?.[skyId]).toBeDefined();

    st.switchToBattlemapMode();
  });

  it("ranks and declutters Ghost Blueprint labels across the full map including SE Tro'fraderra without overlaps", () => {
    const trof = createTrofraderraWorldMap();
    const labels = trof.world!.labels;

    // 1. Overview zoom (~58% on 54x37 -> ~18 px/cell) must cover NW, Central, and SE islands with 0 overlaps!
    const overview = selectGhostBlueprintLabels(
      labels,
      { minX: 0, minY: 0, maxX: 54, maxY: 37 },
      18,
      true,
    );
    const overviewTexts = new Set(overview.map((x) => x.text));
    expect(overviewTexts.has("Gale's Landing")).toBe(true);
    expect(overviewTexts.has("Torn Stitch Ridges")).toBe(true);
    expect(overviewTexts.has("The Breathing Currents")).toBe(true);
    expect(overviewTexts.has("Tarsalden")).toBe(true);
    expect(overviewTexts.has("Mooring Rings")).toBe(true);
    expect(overviewTexts.has("Passerrim")).toBe(true);
    expect(overviewTexts.has("Twirl'mire")).toBe(true);
    // Decorative title banner excluded from Ghost geographic landmarks
    expect(overviewTexts.has("Tro'fraderra")).toBe(false);

    // Zero pairwise bounding-box collisions among all placed overview Ghost pills
    for (let i = 0; i < overview.length; i++) {
      const a = overview[i];
      for (let j = i + 1; j < overview.length; j++) {
        const b = overview[j];
        const overlaps =
          a.cx - a.bw * 0.5 < b.cx + b.bw * 0.5 &&
          a.cx + a.bw * 0.5 > b.cx - b.bw * 0.5 &&
          a.cy - a.bh * 0.5 < b.cy + b.bh * 0.5 &&
          a.cy + a.bh * 0.5 > b.cy - b.bh * 0.5;
        expect(overlaps, `Ghost pills "${a.text}" and "${b.text}" overlapped`).toBe(false);
      }
    }

    // 2. Zooming into the SE island reveals local secondary towns cleanly
    const seZoom = selectGhostBlueprintLabels(
      labels,
      { minX: 35, minY: 20, maxX: 50, maxY: 34 },
      72,
      true,
    );
    const seTexts = new Set(seZoom.map((x) => x.text));
    expect(seTexts.has("Gale's Landing")).toBe(true);
    expect(seTexts.has("Bridgewaters")).toBe(true);
    expect(seTexts.has("Oakenfer")).toBe(true);
    expect(seTexts.has("Rustcreek")).toBe(true);
    expect(seTexts.has("Mudknock")).toBe(true);

    // 3. Density presets ("major" <= "auto" <= "dense") scale label richness cleanly
    const majorOnly = selectGhostBlueprintLabels(
      labels,
      { minX: 0, minY: 0, maxX: 54, maxY: 37 },
      18,
      true,
      undefined,
      "major",
    );
    const denseView = selectGhostBlueprintLabels(
      labels,
      { minX: 0, minY: 0, maxX: 54, maxY: 37 },
      18,
      true,
      undefined,
      "dense",
    );
    expect(majorOnly.length).toBeGreaterThan(0);
    expect(majorOnly.every((x) => x.isMajor)).toBe(true);
    expect(majorOnly.length).toBeLessThanOrEqual(overview.length);
    expect(overview.length).toBeLessThanOrEqual(denseView.length);

    // 4. High-PPI static exports (vp === undefined) scale Ghost label typography proportionally
    const highPpiExportLabels = selectGhostBlueprintLabels(
      labels,
      undefined,
      140,
      true,
      undefined,
      "auto",
    );
    expect(highPpiExportLabels.length).toBeGreaterThan(0);
    const maxExportFont = Math.max(...highPpiExportLabels.map((x) => x.fontPx));
    expect(maxExportFont).toBeGreaterThan(32);
  });

  it("supports Ghost Blueprint right-click options: pinned source realm, self-ghost fallback, tint presets & defaults reset", () => {
    const st = useDocumentStore.getState();
    st.newWorldDocument({ title: "Ghost Options Test Atlas" });
    st.setShowOnionSkin(false);
    st.resetGhostOptions();

    const surfaceId = useDocumentStore.getState().getActiveDoc().activeLevelId;
    st.addWorldRealm({
      name: "The Underdark",
      shortCode: "UND",
      accentColorHex: "#A78BFA",
      placement: "below",
      cloneCoastline: true,
    });
    const underId = useDocumentStore.getState().getActiveDoc().activeLevelId;
    st.addWorldRealm({
      name: "Sky Isles",
      shortCode: "SKY",
      accentColorHex: "#38BDF8",
      placement: "above",
      cloneCoastline: false,
    });
    const skyId = useDocumentStore.getState().getActiveDoc().activeLevelId;

    // Stand on UND and pin SKY as Ghost Source -> auto-enables Ghost and resolves SKY!
    st.selectLevel(underId);
    st.setShowOnionSkin(false);
    st.setGhostOptions({ targetLevelId: skyId, tint: "realm_accent", showRivers: true, opacity: 0.75 });
    const s1 = useDocumentStore.getState();
    expect(s1.showOnionSkin).toBe(true);
    expect(s1.ghostOptions.showRivers).toBe(true);
    expect(s1.ghostOptions.opacity).toBe(0.75);
    const docOnUnd = s1.getActiveDoc();
    const refPinned = getOnionSkinReferenceLevel(docOnUnd, s1.ghostOptions.targetLevelId);
    expect(refPinned?.id).toBe(skyId);
    expect(resolveGhostTintHex("realm_accent", refPinned, true)).toBe("#38BDF8");

    // Switch onto SKY itself -> self-ghost safely falls back to Surface (MAP), never SKY!
    st.selectLevel(skyId);
    const docOnSky = useDocumentStore.getState().getActiveDoc();
    expect(getOnionSkinReferenceLevel(docOnSky, useDocumentStore.getState().ghostOptions.targetLevelId)?.id).toBe(
      surfaceId,
    );

    // Custom tint resolution & Reset Ghost Defaults
    expect(resolveGhostTintHex("gold", refPinned, true)).toBe("#FBBF24");
    st.resetGhostOptions();
    expect(useDocumentStore.getState().ghostOptions).toEqual(DEFAULT_GHOST_OPTIONS);

    st.setShowOnionSkin(false);
    st.switchToBattlemapMode();
  });

  it("exposes first-class Map Labels layers (world_labels) with live counts, multi-layer assignment, z-reorder, deletion + undo, and riversVisible toggle", () => {
    const trof = createTrofraderraWorldMap();
    const trofLabelLayer = trof.layers.find((l) => l.kind === "world_labels");
    expect(trofLabelLayer).toBeDefined();
    expect(trofLabelLayer!.name).toBe("Map Labels");
    expect(countWorldLabelsForLayer(trof, trofLabelLayer!)).toBe(trof.world!.labels.length);
    expect(trof.world!.labels.length).toBeGreaterThanOrEqual(350);

    const st = useDocumentStore.getState();
    st.newWorldDocument({ title: "World Labels Layer Test" });
    const doc0 = useDocumentStore.getState().getActiveDoc();
    const primaryLabelLayer = doc0.layers.find((l) => l.kind === "world_labels")!;
    expect(primaryLabelLayer).toBeDefined();

    // Add a second custom Labels layer ("DM Secret Labels", DM-Only)
    st.addLayer("world_labels", "DM Secret Labels", true, doc0.activeLevelId);
    const doc1 = useDocumentStore.getState().getActiveDoc();
    const secretLayer = doc1.layers.find((l) => l.name === "DM Secret Labels")!;
    expect(secretLayer.kind).toBe("world_labels");
    expect(secretLayer.dmOnly).toBe(true);
    expect(doc1.activeLayerId).toBe(secretLayer.id);

    // Adding a WorldLabel while secretLayer is active automatically binds it to secretLayer
    st.addWorldLabel({
      id: "lbl-secret-vault",
      text: "Sunken Vault",
      x: 15,
      y: 12,
      category: "city",
      fontFamily: "Georgia",
      fontSizePx: 14,
      colorHex: "#F87171",
      outlineColorHex: "#111827",
      outlineWidth: 2,
      opacity: 1,
      rotationDeg: 0,
      curveBend: 0,
      letterSpacing: 1,
      boxStyle: "none",
      bold: true,
      italic: false,
      uppercase: false,
      dmOnly: false,
    });
    const doc2 = useDocumentStore.getState().getActiveDoc();
    const placed = doc2.world!.labels.find((x) => x.id === "lbl-secret-vault")!;
    expect(placed.layerId).toBe(secretLayer.id);
    expect(resolveWorldLabelLayerId(doc2, placed, doc2.activeLevelId)).toBe(secretLayer.id);
    expect(countWorldLabelsForLayer(doc2, secretLayer)).toBe(1);
    expect(countWorldLabelsForLayer(doc2, primaryLabelLayer)).toBe(0);

    // Reorder Map Labels layer below another layer, toggle opacity/lock, and toggle riversVisible
    st.setLayerOpacity(secretLayer.id, 0.55);
    st.toggleLayerLocked(secretLayer.id);
    st.updateWorldMeta({ riversVisible: false }, true);
    const doc3 = useDocumentStore.getState().getActiveDoc();
    expect(doc3.layers.find((l) => l.id === secretLayer.id)!.opacity).toBeCloseTo(0.55, 2);
    expect(doc3.layers.find((l) => l.id === secretLayer.id)!.locked).toBe(true);
    expect(doc3.world!.riversVisible).toBe(false);

    // Deleting the custom Labels layer removes ONLY its labels, and undo restores both layer & labels
    st.deleteLayer(secretLayer.id);
    const doc4 = useDocumentStore.getState().getActiveDoc();
    expect(doc4.layers.some((l) => l.id === secretLayer.id)).toBe(false);
    expect(doc4.world!.labels.some((x) => x.id === "lbl-secret-vault")).toBe(false);

    st.undo();
    const doc5 = useDocumentStore.getState().getActiveDoc();
    expect(doc5.layers.some((l) => l.id === secretLayer.id)).toBe(true);
    expect(doc5.world!.labels.some((x) => x.id === "lbl-secret-vault")).toBe(true);

    st.switchToBattlemapMode();
  });

  it("computes accurate WorldLabel bounds & hit-testing for uppercase, curved, rotated, and cartouche labels and preserves layerId on duplicate", () => {
    const baseLabel = {
      id: "lbl-base",
      text: "Leviathan's Expanse",
      x: 20,
      y: 20,
      category: "ocean" as const,
      fontFamily: "Cinzel",
      fontSizePx: 22,
      colorHex: "#D8D2C0",
      outlineColorHex: "#10161F",
      outlineWidth: 2,
      opacity: 1,
      rotationDeg: 0,
      curveBend: 0,
      letterSpacing: 2,
      lineHeight: 1.15,
      boxStyle: "none" as const,
      bold: false,
      italic: false,
      uppercase: false,
    };

    // 1. Uppercase + bold expands horizontal bounds relative to normal mixed case
    const normalBounds = getWorldLabelBoundsCells(baseLabel, 24);
    const capsBoldBounds = getWorldLabelBoundsCells(
      { ...baseLabel, uppercase: true, bold: true },
      24,
    );
    expect(capsBoldBounds.halfWCells).toBeGreaterThan(normalBounds.halfWCells);

    // 2. Cartouche backing boxes expand both width and height bounds
    const scrollBounds = getWorldLabelBoundsCells(
      { ...baseLabel, boxStyle: "scroll" },
      24,
    );
    expect(scrollBounds.halfWCells).toBeGreaterThan(normalBounds.halfWCells);
    expect(scrollBounds.halfHCells).toBeGreaterThan(normalBounds.halfHCells);

    // 3. Curved labels shift & expand vertical bounds to cover arched baseline sagitta
    const archedUp = { ...baseLabel, id: "lbl-arch", curveBend: 0.65 };
    const archedBounds = getWorldLabelBoundsCells(archedUp, 24);
    expect(archedBounds.halfHCells).toBeGreaterThan(normalBounds.halfHCells);
    expect(Math.abs(archedBounds.centerOffsetYCells)).toBeGreaterThan(0.05);
    expect(
      hitTestWorldLabel(
        { x: archedUp.x, y: archedUp.y + archedBounds.centerOffsetYCells },
        [archedUp],
        24,
      )?.id,
    ).toBe("lbl-arch");

    // 4. Rotated 45° label hits points along its diagonal axis and misses perpendicular outside
    const rotated = { ...baseLabel, id: "lbl-rot", rotationDeg: 45 };
    const rotBounds = getWorldLabelBoundsCells(rotated, 24);
    const diagOffset = rotBounds.halfWCells * 0.72 * Math.SQRT1_2;
    expect(
      hitTestWorldLabel(
        { x: rotated.x + diagOffset, y: rotated.y + diagOffset },
        [rotated],
        24,
      )?.id,
    ).toBe("lbl-rot");
    expect(
      hitTestWorldLabel(
        { x: rotated.x + diagOffset, y: rotated.y - diagOffset },
        [rotated],
        24,
      ),
    ).toBeNull();

    // 5. Duplicating a WorldLabel preserves its real world_labels layerId in both document & selection
    const st = useDocumentStore.getState();
    st.newWorldDocument({ widthCells: 40, heightCells: 28, themeId: "antique_atlas", title: "Dup Label Test" });
    st.addLayer("world_labels", "Region Titles");
    const doc1 = useDocumentStore.getState().getActiveDoc();
    const regionLayer = doc1.layers.find((l) => l.kind === "world_labels" && l.name === "Region Titles")!;
    st.addWorldLabel({ ...baseLabel, id: "lbl-orig-1", layerId: regionLayer.id });
    st.duplicateSelection(1.0, 0.5);
    const afterDup = useDocumentStore.getState();
    const dupSel = afterDup.selection;
    expect(dupSel?.kind).toBe("world_label");
    expect(dupSel?.layerId).toBe(regionLayer.id);
    const dupLbl = afterDup.getActiveDoc().world!.labels.find((l) => l.id === dupSel?.id)!;
    expect(dupLbl.layerId).toBe(regionLayer.id);
    expect(dupLbl.x).toBeCloseTo(21.0, 2);
    expect(dupLbl.y).toBeCloseTo(20.5, 2);
    st.switchToBattlemapMode();
  });

  it("unifies Roads & Trails, Rivers, Political Regions, Atmosphere & Fog, and pinned Base Ground Biomes as first-class World layers with counts, DM-Only splits, Solo, Realm transfer, and Undo", () => {
    const trof = createTrofraderraWorldMap();
    const activeLayers = trof.layers.filter((l) => l.levelId === trof.activeLevelId);
    const kindList = activeLayers.map((l) => l.kind);
    expect(kindList).toContain("world_biomes");
    expect(kindList).toContain("world_regions");
    expect(kindList).toContain("world_rivers");
    expect(kindList).toContain("world_trails");
    expect(kindList).toContain("world_fog");
    expect(kindList).toContain("world_labels");

    // Pinned Ground Biomes sits at the very bottom of the Realm's stack
    expect(activeLayers[0].kind).toBe("world_biomes");

    // Verify exact entity counts across all first-class World cartography layers
    const biomesLyr = activeLayers.find((l) => l.kind === "world_biomes")!;
    const riversLyr = activeLayers.find((l) => l.kind === "world_rivers")!;
    const trailsLyr = activeLayers.find((l) => l.kind === "world_trails")!;
    const fogLyr = activeLayers.find((l) => l.kind === "world_fog")!;
    const labelsLyr = activeLayers.find((l) => l.kind === "world_labels")!;
    expect(countWorldEntitiesForLayer(trof, biomesLyr)).toBeGreaterThanOrEqual(50);
    expect(countWorldEntitiesForLayer(trof, riversLyr)).toBeGreaterThanOrEqual(15);
    expect(countWorldEntitiesForLayer(trof, trailsLyr)).toBeGreaterThanOrEqual(70);
    expect(countWorldEntitiesForLayer(trof, fogLyr)).toBe(
      trof.world!.biomeStrokes.filter((s) => s.target === "atmosphere").length,
    );
    expect(countWorldEntitiesForLayer(trof, labelsLyr)).toBe(trof.world!.labels.length);

    // Store lifecycle: create DM-Only Smuggler Routes layer, add trail, verify binding, delete + Ctrl+Z undo, and protect pinned Ground Biomes
    const st = useDocumentStore.getState();
    st.newWorldDocument({ widthCells: 40, heightCells: 28, themeId: "antique_atlas", title: "Unified Layers QA" });
    const d0 = useDocumentStore.getState().getActiveDoc();
    const baseBiomes = d0.layers.find((l) => l.kind === "world_biomes")!;
    const baseTrails = d0.layers.find((l) => l.kind === "world_trails")!;
    expect(baseBiomes).toBeDefined();
    expect(baseTrails).toBeDefined();

    // Pinned Base Ground Biomes cannot be deleted or reordered upward
    st.deleteLayer(baseBiomes.id);
    st.reorderLayer(baseBiomes.id, "up");
    const dGuard = useDocumentStore.getState().getActiveDoc();
    expect(dGuard.layers[0].id).toBe(baseBiomes.id);

    // Add second DM-Only Roads & Trails layer and place a smuggler route on it
    st.addLayer("world_trails", "Smuggler Routes", true);
    const d1 = useDocumentStore.getState().getActiveDoc();
    const smugglerLayer = d1.layers.find((l) => l.name === "Smuggler Routes")!;
    expect(smugglerLayer.kind).toBe("world_trails");
    expect(smugglerLayer.dmOnly).toBe(true);

    st.addWorldTrail({
      id: "trl-smuggler-1",
      name: "Night Cove Path",
      points: [
        { x: 5, y: 5 },
        { x: 14, y: 9 },
      ],
      style: "dotted",
      widthCells: 0.14,
      colorHex: "#7C2D12",
      dashScale: 1,
      curved: true,
      opacity: 0.85,
    });
    const d2 = useDocumentStore.getState().getActiveDoc();
    const placedTrail = d2.world!.trails.find((t) => t.id === "trl-smuggler-1")!;
    expect(placedTrail.layerId).toBe(smugglerLayer.id);
    expect(resolveWorldEntityLayerId(d2, "world_trails", placedTrail, d2.activeLevelId)).toBe(smugglerLayer.id);
    expect(countWorldEntitiesForLayer(d2, smugglerLayer)).toBe(1);
    expect(countWorldEntitiesForLayer(d2, baseTrails)).toBe(0);

    // Solo isolates ONLY Smuggler Routes (hiding Ground Biomes, Rivers, Labels, Fog, Symbols, etc.)
    st.soloLayer(smugglerLayer.id);
    const dSolo = useDocumentStore.getState().getActiveDoc();
    expect(dSolo.layers.filter((l) => l.levelId === dSolo.activeLevelId && l.visible).map((l) => l.id)).toEqual([
      smugglerLayer.id,
    ]);
    st.soloLayer(smugglerLayer.id); // restore

    // Deleting Smuggler Routes removes ONLY its trails and Ctrl+Z restores both layer & trail
    st.deleteLayer(smugglerLayer.id);
    expect(useDocumentStore.getState().getActiveDoc().world!.trails.some((t) => t.id === "trl-smuggler-1")).toBe(false);
    st.undo();
    expect(useDocumentStore.getState().getActiveDoc().world!.trails.some((t) => t.id === "trl-smuggler-1")).toBe(true);
    expect(useDocumentStore.getState().getActiveDoc().layers.some((l) => l.id === smugglerLayer.id)).toBe(true);

    // Moving Smuggler Routes layer to a second Realm transfers its trails cleanly to that Realm
    st.addWorldRealm({ name: "Underworld", shortCode: "UND", placement: "below" });
    const dRealm = useDocumentStore.getState().getActiveDoc();
    const undRealm = dRealm.levels.find((lv) => lv.shortCode === "UND")!;
    const surfaceRealm = dRealm.levels.find((lv) => lv.id !== undRealm.id)!;
    st.selectLevel(surfaceRealm.id);
    st.setLayerLevel(smugglerLayer.id, undRealm.id);
    const dAfterTransfer = useDocumentStore.getState().getActiveDoc();
    expect(dAfterTransfer.world!.trails.some((t) => t.id === "trl-smuggler-1")).toBe(false);
    const undWorld = getWorldDataForLevel(dAfterTransfer, undRealm.id)!;
    expect(undWorld.trails.some((t) => t.id === "trl-smuggler-1")).toBe(true);

    st.switchToBattlemapMode();
  });

  it("enforces Tro'fraderra duplicate integrity across labels, symbols, trails, rivers, and idempotent legacy session migration", () => {
    const trof = createTrofraderraWorldMap();
    const w = trof.world!;
    const allObjects = trof.layers.flatMap((l) => l.objects ?? []);

    // 1. Zero duplicate IDs across every entity collection
    const assertUniqueIds = (kind: string, items: Array<{ id: string }>) => {
      const seen = new Set<string>();
      for (const item of items) {
        expect(seen.has(item.id), `duplicate ${kind} id: ${item.id}`).toBe(false);
        seen.add(item.id);
      }
    };
    assertUniqueIds("layer", trof.layers);
    assertUniqueIds("object", allObjects);
    assertUniqueIds("label", w.labels);
    assertUniqueIds("trail", w.trails);
    assertUniqueIds("river", w.rivers);
    assertUniqueIds("biomeStroke", w.biomeStrokes);

    // 2. Slarkr Atoll has exactly 1 unified label & 1 palm tree (no stacked double halo or twin dark palms)
    const slarkrLabels = w.labels.filter(
      (l) => l.x >= 45.2 && l.x <= 47.0 && l.y >= 8.4 && l.y <= 9.8,
    );
    expect(slarkrLabels.length).toBe(1);
    expect(slarkrLabels[0].id).toBe("wd-lbl-171");
    expect(slarkrLabels[0].text).toBe("Slarkr\nAtoll");
    expect(w.labels.some((l) => l.id === "br-lbl-168" || l.id === "wd-lbl-176")).toBe(false);

    const slarkrPalms = allObjects.filter(
      (o) =>
        o.x >= 45.2 &&
        o.x <= 46.8 &&
        o.y >= 8.3 &&
        o.y <= 9.6 &&
        o.assetId.includes("trees/"),
    );
    expect(slarkrPalms.length).toBe(1);
    expect(slarkrPalms[0].id).toBe("wd-sym-821");

    // 3. Zero orphaned single-word Wonderdraft split fragments & authentic lookalikes preserved
    const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
    for (const forbiddenFrag of ["the", "atoll", "of meow", "of eza", "of revilis", "of galerough"]) {
      expect(
        w.labels.some((l) => norm(l.text) === forbiddenFrag),
        `orphaned fragment label "${forbiddenFrag}" should be merged`,
      ).toBe(false);
    }
    expect(w.labels.some((l) => l.text === "Howler's\nCove")).toBe(true);
    expect(w.labels.some((l) => l.text === "the\nCrossing\nof Meow")).toBe(true);
    expect(w.labels.some((l) => l.text === "Oda\nIsle")).toBe(true);
    // Both canonical Mystlock towns genuinely exist on the original map and must be preserved
    expect(w.labels.filter((l) => norm(l.text) === "mystlock").length).toBe(2);

    // 4. Zero cross-prefix overlapping duplicate labels (same/subset words within 0.5 cells)
    for (let i = 0; i < w.labels.length; i++) {
      for (let j = i + 1; j < w.labels.length; j++) {
        const a = w.labels[i];
        const b = w.labels[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) >= 0.5) continue;
        const na = norm(a.text);
        const nb = norm(b.text);
        const isWordDup = na === nb || (na.length >= 4 && nb.includes(na)) || (nb.length >= 4 && na.includes(nb));
        expect(isWordDup, `overlapping duplicate labels ${a.id}(${a.text}) & ${b.id}(${b.text})`).toBe(false);
      }
    }

    // 5. Confirmed stacked archipelago palms, buried SW ocean / Giant's Peak / Dazai placeholders are absent
    for (const removedId of [
      "br-sym-178",
      "br-sym-186",
      "wd-sym-2043",
      "wd-sym-2845",
      "wd-sym-1986",
      "wd-sym-1050",
    ]) {
      expect(allObjects.some((o) => o.id === removedId), `${removedId} should be removed`).toBe(false);
    }
    const keptPalm181 = allObjects.find((o) => o.id === "br-sym-181")!;
    expect(keptPalm181).toBeDefined();
    expect(keptPalm181.recolor.enabled).toBe(false);
    expect(allObjects.find((o) => o.id === "wd-sym-817")?.assetId).toBe(
      "world-atlas/trees/exp_trop_curved_palm.png",
    );

    // 6. Trails: no Griffinridge duplicate, no backtracking vertices, and wd-trail-3 trimmed cleanly
    expect(w.trails.some((t) => t.id === "trl-add-griffinridge-east")).toBe(false);
    expect(w.trails.some((t) => t.id === "wd-trail-47")).toBe(true);
    expect(w.trails.find((t) => t.id === "br-trail-2")?.points.length).toBe(9);
    expect(w.trails.find((t) => t.id === "wd-trail-3")?.points.length).toBe(3);
    for (const trail of w.trails) {
      for (let i = 0; i < trail.points.length; i++) {
        for (let j = i + 1; j < trail.points.length; j++) {
          if (i === 0 && j === trail.points.length - 1) continue; // closed loop endpoint allowed
          const d = Math.hypot(trail.points[i].x - trail.points[j].x, trail.points[i].y - trail.points[j].y);
          expect(d, `backtracking duplicate vertex on ${trail.id}[${i},${j}]`).toBeGreaterThanOrEqual(0.01);
        }
      }
    }

    // 7. Idempotency & non-destructive legacy migration on a user-modified pre-cleanup snapshot
    expect(deduplicateTrofraderraDocument(trof)).toBe(false);
    const legacySim = structuredClone(trof);
    legacySim.world!.labels.push(
      { ...legacySim.world!.labels[0], id: "wd-lbl-176", text: "Atoll", x: 46.37, y: 9.3 },
      { ...legacySim.world!.labels[0], id: "br-lbl-168", text: "Slarkr\nAtoll", x: 46.19, y: 9.19 },
      { ...legacySim.world!.labels[0], id: "user-custom-lbl-1", text: "Dragon's Roost", x: 10.5, y: 10.5 },
    );
    legacySim.world!.labels.find((l) => l.id === "wd-lbl-171")!.text = "Slarkr";
    const symLayer = legacySim.layers.find((l) => l.id === "layer-wd-symbols")!;
    symLayer.objects!.push({
      ...symLayer.objects![0],
      id: "br-sym-186",
      x: 45.65,
      y: 8.82,
    });
    expect(deduplicateTrofraderraDocument(legacySim)).toBe(true);
    expect(legacySim.world!.labels.some((l) => l.id === "br-lbl-168" || l.id === "wd-lbl-176")).toBe(false);
    expect(legacySim.world!.labels.find((l) => l.id === "wd-lbl-171")?.text).toBe("Slarkr\nAtoll");
    expect(legacySim.world!.labels.some((l) => l.id === "user-custom-lbl-1")).toBe(true);
    expect(symLayer.objects!.some((o) => o.id === "br-sym-186")).toBe(false);
    // Running again is a pure no-op
    expect(deduplicateTrofraderraDocument(legacySim)).toBe(false);
  });

  it("preserves canonical label & cartography layer ownership across multi-layer reordering and deletion on Tro'fraderra", () => {
    const st = useDocumentStore.getState();
    st.openTrofraderraWorld();

    const initialDoc = useDocumentStore.getState().getActiveDoc();
    const origLabelsLayer = initialDoc.layers.find((l) => l.kind === "world_labels")!;
    const fogLayer = initialDoc.layers.find((l) => l.kind === "world_fog")!;
    const overheadLayer = initialDoc.layers.find((l) => resolveWorldLayerBand(l) === "overhead")!;
    const trailsLayer = initialDoc.layers.find((l) => l.kind === "world_trails")!;
    const riversLayer = initialDoc.layers.find((l) => l.kind === "world_rivers")!;
    const origLabelCount = countWorldLabelsForLayer(initialDoc, origLabelsLayer);
    const origTrailCount = countWorldEntitiesForLayer(initialDoc, trailsLayer);
    const origRiverCount = countWorldEntitiesForLayer(initialDoc, riversLayer);
    expect(origLabelCount).toBeGreaterThanOrEqual(350);
    expect(origTrailCount).toBeGreaterThanOrEqual(75);
    expect(origRiverCount).toBe(25);

    // 1. Add a second Labels layer ("Map Labels 2") and stamp 1 label onto it
    const labels2Name = getNextDefaultWorldLayerName(initialDoc, "world_labels", initialDoc.activeLevelId);
    expect(labels2Name).toBe("Map Labels 2");
    useDocumentStore.getState().addLayer("world_labels", labels2Name, false, initialDoc.activeLevelId);
    const afterAddDoc = useDocumentStore.getState().getActiveDoc();
    const labels2Layer = afterAddDoc.layers.find((l) => l.name === labels2Name)!;
    expect(labels2Layer).toBeDefined();
    expect(afterAddDoc.activeLayerId).toBe(labels2Layer.id);

    useDocumentStore.getState().addWorldLabel({
      id: "lbl-under-cloud-test",
      text: "Under-Cloud Test Label",
      x: 42,
      y: 26,
      category: "region",
      fontFamily: "Compass Quill, Georgia, serif",
      fontSizePx: 26,
      colorHex: "#14100C",
      outlineColorHex: "#F1E3BE",
      outlineWidth: 2,
      letterSpacing: 1,
      italic: false,
      bold: true,
      uppercase: false,
      rotationDeg: 0,
      curveBend: 0,
      boxStyle: "none",
      opacity: 1,
      layerId: labels2Layer.id,
    });

    const assertLabelCountsPreserved = () => {
      const d = useDocumentStore.getState().getActiveDoc();
      const l1 = d.layers.find((l) => l.id === origLabelsLayer.id)!;
      const l2 = d.layers.find((l) => l.id === labels2Layer.id)!;
      expect(countWorldLabelsForLayer(d, l1)).toBe(origLabelCount);
      expect(countWorldLabelsForLayer(d, l2)).toBe(1);
    };

    assertLabelCountsPreserved();

    // 2. Drag Map Labels 2 below Map Labels -> counts MUST NOT flip/hijack!
    useDocumentStore.getState().moveLayerRelative(labels2Layer.id, origLabelsLayer.id, "below");
    {
      const d = useDocumentStore.getState().getActiveDoc();
      expect(d.layers.findIndex((l) => l.id === labels2Layer.id)).toBeLessThan(
        d.layers.findIndex((l) => l.id === origLabelsLayer.id),
      );
      assertLabelCountsPreserved();
    }

    // 3. Drag Map Labels 2 below Atmosphere & Fog and below Imported Overhead (true beneath-clouds Z-order)
    useDocumentStore.getState().moveLayerRelative(labels2Layer.id, overheadLayer.id, "below");
    {
      const d = useDocumentStore.getState().getActiveDoc();
      expect(d.layers.findIndex((l) => l.id === labels2Layer.id)).toBeLessThan(
        d.layers.findIndex((l) => l.id === overheadLayer.id),
      );
      expect(d.layers.findIndex((l) => l.id === labels2Layer.id)).toBeLessThan(
        d.layers.findIndex((l) => l.id === fogLayer.id),
      );
      assertLabelCountsPreserved();
    }

    // 4. Step Map Labels 2 down via reorderLayer below Roads & Trails, then back up
    useDocumentStore.getState().moveLayerRelative(labels2Layer.id, trailsLayer.id, "below");
    assertLabelCountsPreserved();
    useDocumentStore.getState().reorderLayer(labels2Layer.id, "up");
    assertLabelCountsPreserved();

    // 5. Deleting Map Labels 2 while positioned below Map Labels must preserve ALL original canonical labels
    useDocumentStore.getState().deleteLayer(labels2Layer.id);
    {
      const d = useDocumentStore.getState().getActiveDoc();
      expect(d.layers.some((l) => l.id === labels2Layer.id)).toBe(false);
      const l1 = d.layers.find((l) => l.id === origLabelsLayer.id)!;
      expect(countWorldLabelsForLayer(d, l1)).toBe(origLabelCount);
      expect(d.world!.labels.length).toBe(origLabelCount);
    }

    // 6. Sibling World cartography parity: adding Roads & Trails 2 and Rivers 2 and moving them below primaries never hijacks counts
    useDocumentStore.getState().addLayer("world_trails", "Roads & Trails 2", false, initialDoc.activeLevelId);
    const trails2Id = useDocumentStore.getState().getActiveDoc().activeLayerId;
    useDocumentStore.getState().moveLayerRelative(trails2Id, trailsLayer.id, "below");
    {
      const d = useDocumentStore.getState().getActiveDoc();
      expect(countWorldEntitiesForLayer(d, d.layers.find((l) => l.id === trailsLayer.id)!)).toBe(origTrailCount);
      expect(countWorldEntitiesForLayer(d, d.layers.find((l) => l.id === trails2Id)!)).toBe(0);
    }

    useDocumentStore.getState().addLayer("world_rivers", "Rivers 2", false, initialDoc.activeLevelId);
    const rivers2Id = useDocumentStore.getState().getActiveDoc().activeLayerId;
    useDocumentStore.getState().moveLayerRelative(rivers2Id, riversLayer.id, "below");
    {
      const d = useDocumentStore.getState().getActiveDoc();
      expect(countWorldEntitiesForLayer(d, d.layers.find((l) => l.id === riversLayer.id)!)).toBe(origRiverCount);
      expect(countWorldEntitiesForLayer(d, d.layers.find((l) => l.id === rivers2Id)!)).toBe(0);
    }
  });
});
