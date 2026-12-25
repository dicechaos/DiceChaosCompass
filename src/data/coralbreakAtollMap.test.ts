import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import { getAssetBattlemapThemes } from "@/engine/vaultTaxonomy";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";
import type { VaultAsset } from "@/types/map";
import { createCoralbreakAtollMap } from "./coralbreakAtollMap";

interface ManifestAsset {
  id?: string;
  path: string;
  displayName: string;
  category: VaultAsset["category"];
  tags?: string[];
  drawMode?: VaultAsset["drawMode"];
  defaultPpi?: number;
  castsShadow?: boolean;
  dominantHex?: string;
  widthPx?: number;
  heightPx?: number;
}

describe("Coralbreak Atoll — Smuggler's Cove & Sunlit Beach (48×32 · 4F) & 68 Bespoke Island Harmony Assets", () => {
  it("builds a 55-inch 4K TV (48×32 · 256 PPI) 4-floor island document with proper layer ordering & rich encounters", () => {
    const doc = createCoralbreakAtollMap();
    expect(doc.schemaVersion).toBe("1.0.0");
    expect(doc.id).toBe("map-coralbreak-atoll-4f");
    expect(doc.canvas.widthCells).toBe(48);
    expect(doc.canvas.heightCells).toBe(32);
    expect(doc.canvas.ppi).toBe(256);
    expect(doc.canvas.targetProfile?.kind).toBe("tv");
    expect(doc.canvas.targetProfile?.tvDiagonalInches).toBe(55);

    expect(doc.levels.map((l) => l.shortCode)).toEqual(["B1", "1F", "2F", "ROOF"]);
    expect(doc.levels.map((l) => l.kind)).toEqual(["underground", "ground", "upper", "roof"]);
    expect(doc.levels.map((l) => l.visible)).toEqual([false, true, false, false]);
    expect(sortLevelsTopDown(doc.levels).map((l) => l.shortCode)).toEqual(["ROOF", "2F", "1F", "B1"]);

    // Verify 1F layers start visible while B1, 2F & ROOF layers start hidden
    for (const l of doc.layers) {
      expect(l.visible, `Layer ${l.name} initial visibility`).toBe(l.levelId === "lv-1f");
    }

    // Rule #1: Elevated decks/piers MUST draw AFTER the 3-depth ocean water layer so piers sit cleanly over surf
    const oceanIdx = doc.layers.findIndex((l) => l.id === "ly-lv-1f-ocean");
    const decksIdx = doc.layers.findIndex((l) => l.id === "ly-lv-1f-decks");
    const freshIdx = doc.layers.findIndex((l) => l.id === "ly-lv-1f-freshwater");
    expect(oceanIdx).toBeGreaterThanOrEqual(0);
    expect(decksIdx).toBeGreaterThan(oceanIdx);
    expect(freshIdx).toBeGreaterThan(oceanIdx);
    expect(doc.layers[oceanIdx].waterRegions?.length).toBe(3);
    expect(doc.layers[freshIdx].waterRegions?.length).toBe(3);

    // Rule #2: ROOF roof planes MUST precede ROOF objects (so Fresnel beacon, sails & palm crowns sit ON TOP of roofs!)
    const roofLayerIdx = doc.layers.findIndex((l) => l.levelId === "lv-roof" && l.kind === "roofs");
    const roofObjIdx = doc.layers.findIndex((l) => l.levelId === "lv-roof" && l.kind === "objects");
    expect(roofLayerIdx).toBeGreaterThanOrEqual(0);
    expect(roofObjIdx).toBeGreaterThan(roofLayerIdx);

    const roofs = doc.layers[roofLayerIdx].roofs ?? [];
    const roofObjs = doc.layers[roofObjIdx].objects ?? [];
    expect(roofs.length).toBe(3);
    expect(roofObjs.length).toBeGreaterThanOrEqual(8);

    // Rich objects, dynamic lights & 18 DM notes with read-aloud boxes across all 4 floors
    const totalObjs = doc.layers.reduce((n, l) => n + (l.objects?.length ?? 0), 0);
    expect(totalObjs).toBeGreaterThanOrEqual(230);

    const totalLights = doc.layers.reduce((n, l) => n + (l.lights?.length ?? 0), 0);
    expect(totalLights).toBeGreaterThanOrEqual(26);

    const allNotes = doc.layers.filter((l) => l.kind === "dm_notes").flatMap((l) => l.dmNotes ?? []);
    expect(allNotes).toHaveLength(18);
    for (const note of allNotes) {
      expect(note.title.trim().length, `Note ${note.id} title`).toBeGreaterThan(0);
      expect(note.body.trim().length, `Note ${note.id} body`).toBeGreaterThan(10);
      expect((note.readAloud ?? "").trim().length, `Note ${note.id} readAloud`).toBeGreaterThan(10);
    }

    // B1 cave entrance marker must clear left FLR rail and respect DM-only visibility
    const b1CaveLayer = doc.layers.find((l) => l.id === "ly-lv-b1-caves");
    const seaArchEnt = b1CaveLayer?.caveSystem?.entrances?.[0];
    expect(seaArchEnt).toBeDefined();
    expect(seaArchEnt!.x).toBeGreaterThanOrEqual(7.0);
    expect(seaArchEnt!.markerDmOnly).toBe(true);
  });

  it("ships all 68 bespoke Coralbreak Island Harmony assets (4 terrains + 32 hero props + 32 modular splits), classifies them, uses all 36 core live, and preserves <=1.05x aspect ratio on 100% of placed objects", () => {
    const doc = createCoralbreakAtollMap();
    const validIds = new Set<string>();
    const dimsById = new Map<string, { w: number; h: number }>();

    const registerPack = (pack: { assets: ManifestAsset[] }, prefix: string) => {
      for (const a of pack.assets) {
        const key = a.id ? `${prefix}${a.id}` : `${prefix}${a.path}`;
        validIds.add(key);
        validIds.add(`${prefix}${a.path}`);
        if (typeof a.widthPx === "number" && typeof a.heightPx === "number") {
          dimsById.set(key, { w: a.widthPx, h: a.heightPx });
          dimsById.set(`${prefix}${a.path}`, { w: a.widthPx, h: a.heightPx });
        }
      }
    };

    registerPack(starterManifest as unknown as { assets: ManifestAsset[] }, "");
    registerPack(coreManifest as unknown as { assets: ManifestAsset[] }, "core-fantasy/");
    registerPack(modularManifest as unknown as { assets: ManifestAsset[] }, "modular-suite/");

    // 1. Validate all 4 tropical terrains + 32 core transparent props + 32 standalone modular splits in modular-suite-cc0/manifest.json
    const cbTerrains = (modularManifest.assets as unknown as ManifestAsset[]).filter((a) =>
      a.path.startsWith("terrain/cb_"),
    );
    const cbCoreProps = (modularManifest.assets as unknown as ManifestAsset[]).filter(
      (a) =>
        a.path.startsWith("props/coralbreak_island/cb_") &&
        !a.path.startsWith("props/coralbreak_island/cb_split_"),
    );
    const cbSplitProps = (modularManifest.assets as unknown as ManifestAsset[]).filter((a) =>
      a.path.startsWith("props/coralbreak_island/cb_split_"),
    );
    expect(cbTerrains).toHaveLength(4);
    expect(cbCoreProps).toHaveLength(32);
    expect(cbSplitProps).toHaveLength(32);

    const seenPaths = new Set<string>();
    for (const a of [...cbTerrains, ...cbCoreProps, ...cbSplitProps]) {
      expect(seenPaths.has(a.path), `Duplicate cb path: ${a.path}`).toBe(false);
      seenPaths.add(a.path);
      expect(a.tags ?? []).toContain("coralbreak_island");
      expect(a.widthPx ?? 0).toBeGreaterThanOrEqual(48);
      expect(a.heightPx ?? 0).toBeGreaterThanOrEqual(48);
      if (a.category === "terrain") {
        expect(a.widthPx).toBe(512);
        expect(a.heightPx).toBe(512);
      }

      const vaultAsset: VaultAsset = {
        id: `modular-suite/${a.path}`,
        sourceId: "src-modular",
        sourceName: "Modular Suite CC0",
        sourceKind: "dcpack",
        internalPath: a.path,
        displayName: a.displayName,
        category: a.category,
        tags: a.tags ?? [],
        drawMode: a.drawMode ?? "normal",
        defaultPpi: a.defaultPpi ?? 128,
        castsShadow: a.castsShadow !== false,
        dominantHex: a.dominantHex ?? "#64748B",
        widthPx: a.widthPx ?? 128,
        heightPx: a.heightPx ?? 128,
        url: `/assets/modular-suite-cc0/${a.path}`,
        thumbUrl: `/assets/modular-suite-cc0/${a.path}`,
        isFavorite: false,
      };
      expect(
        getAssetBattlemapThemes(vaultAsset).length,
        `Unclassified Battlemap theme for ${a.path}`,
      ).toBeGreaterThanOrEqual(1);
    }

    // Validate modular split metadata, unique display names & bare base count
    let bareCount = 0;
    const seenSplitNames = new Set<string>();
    for (const a of cbSplitProps) {
      expect(a.tags ?? []).toContain("modular_split_v6");
      expect(a.tags ?? []).toContain("modular");
      const normName = a.displayName.trim().toLowerCase();
      expect(seenSplitNames.has(normName), `Duplicate split displayName: ${a.displayName}`).toBe(false);
      seenSplitNames.add(normName);
      if ((a.tags ?? []).includes("bare")) bareCount++;
    }
    expect(bareCount).toBeGreaterThanOrEqual(5);

    // 2. Validate 100% of referenced assetIds on the map + verify ALL 36 core cb_* assets are used live!
    const usedIds = new Set<string>([doc.canvas.baseTerrainAssetId]);
    for (const l of doc.layers) {
      if (l.caveSystem) {
        usedIds.add(l.caveSystem.floorAssetId);
        usedIds.add(l.caveSystem.wallAssetId);
      }
      for (const s of l.terrainStrokes ?? []) usedIds.add(s.assetId);
      for (const w of l.waterRegions ?? []) {
        if (w.textureAssetId) usedIds.add(w.textureAssetId);
      }
      for (const p of l.paths ?? []) usedIds.add(p.assetId);
      for (const w of l.walls ?? []) usedIds.add(w.assetId);
      for (const po of l.portals ?? []) usedIds.add(po.assetId);
      for (const o of l.objects ?? []) usedIds.add(o.assetId);
      for (const r of l.roofs ?? []) usedIds.add(r.assetId);
      for (const z of l.scatterZones ?? []) {
        for (const aid of z.assetIds) usedIds.add(aid);
        for (const pl of z.placements) usedIds.add(pl.assetId);
      }
    }

    const missing = [...usedIds].filter((id) => !validIds.has(id));
    expect(missing).toEqual([]);

    const cbTerrainsUsed = [...usedIds].filter((id) => id.startsWith("modular-suite/terrain/cb_"));
    const cbCorePropsUsed = [...usedIds].filter(
      (id) =>
        id.startsWith("modular-suite/props/coralbreak_island/cb_") &&
        !id.startsWith("modular-suite/props/coralbreak_island/cb_split_"),
    );
    expect(cbTerrainsUsed).toHaveLength(4);
    expect(cbCorePropsUsed).toHaveLength(32);

    // 3. Verify 100% of placed objects across all 4 floors preserve natural pixel aspect ratio (<= 1.05x)
    const allObjs = doc.layers.flatMap((l) => l.objects ?? []);
    expect(allObjs.length).toBeGreaterThanOrEqual(230);
    for (const o of allObjs) {
      const dim = dimsById.get(o.assetId);
      expect(dim, `Missing dimensions in manifest for ${o.assetId}`).toBeDefined();
      const natRatio = dim!.w / dim!.h;
      const placedRatio = o.widthCells / o.heightCells;
      const stretch = Math.max(natRatio / placedRatio, placedRatio / natRatio);
      expect(
        stretch,
        `Stretched object ${o.id} (${o.assetId}): ${stretch.toFixed(3)}x`,
      ).toBeLessThanOrEqual(1.05);
    }
  });

  it("aligns every vertical staircase, cellar trapdoor & waterfall sinkhole within <= 0.15 sq across B1 ↔ 1F ↔ 2F", () => {
    const doc = createCoralbreakAtollMap();
    const objsAt = (levelId: string) =>
      doc.layers.filter((l) => l.levelId === levelId).flatMap((l) => l.objects ?? []);

    const hasNear = (levelId: string, x: number, y: number, pattern: RegExp) =>
      objsAt(levelId).some(
        (o) => pattern.test(o.assetId) && Math.hypot(o.x - x, o.y - y) <= 0.15,
      );

    // 1. Coralbreak Lighthouse Spiral Staircase (B1 <-> 1F <-> 2F at 38.5, 6.2)
    expect(hasNear("lv-b1", 38.5, 6.2, /cb_stone_beacon_spiral_stair/)).toBe(true);
    expect(hasNear("lv-1f", 38.5, 6.2, /cb_stone_beacon_spiral_stair/)).toBe(true);
    expect(hasNear("lv-2f", 38.5, 6.2, /cb_stone_beacon_spiral_stair/)).toBe(true);

    // 2. The Salty Sextant Cantina Secret Pantry Trapdoor <-> B1 Ladder Shaft (34.2, 13.6)
    expect(hasNear("lv-1f", 34.2, 13.6, /trapdoor/i)).toBe(true);
    expect(hasNear("lv-b1", 34.2, 13.6, /shaft_ladder/i)).toBe(true);

    // 3. Hidden Waterfall Root Sinkhole <-> B1 Knotted Rope Descent (19.2, 6.2)
    expect(hasNear("lv-1f", 19.2, 6.2, /sinkhole/i)).toBe(true);
    expect(hasNear("lv-b1", 19.2, 6.2, /rope_sinkhole_descent/i)).toBe(true);

    // 4. Cantina Exterior Staircase (1F <-> 2F at 39.6, 14.0)
    expect(hasNear("lv-1f", 39.6, 14.0, /wood_stair_landing/i)).toBe(true);
    expect(hasNear("lv-2f", 39.6, 14.0, /wood_stair_landing/i)).toBe(true);
  });

  it("opens cleanly via documentStore.openShowcaseCoralbreakAtoll(), deduplicates tabs, and switches lighting & floors", () => {
    const store = useDocumentStore.getState();
    store.openShowcaseCoralbreakAtoll();
    const afterFirst = useDocumentStore.getState();
    expect(afterFirst.getActiveDoc().id).toBe("map-coralbreak-atoll-4f");
    const tabCountFirst = afterFirst.documents.length;

    // Re-opening focuses the existing tab instead of duplicating it
    afterFirst.openShowcaseCoralbreakAtoll();
    expect(useDocumentStore.getState().documents.length).toBe(tabCountFirst);

    // All 4 bespoke tropical lighting presets apply cleanly
    for (const presetId of [
      "tropical_sunlit_noon",
      "golden_hour_sunset",
      "biolum_starlight",
      "monsoon_squall",
    ]) {
      useDocumentStore.getState().applyLightingPreset(presetId);
      expect(useDocumentStore.getState().getActiveDoc().lighting.activePresetId).toBe(presetId);
    }

    // Floor switching: ROOF shows stacked levels, B1 solo-isolates underground cave
    useDocumentStore.getState().selectLevel("lv-roof");
    expect(useDocumentStore.getState().getActiveDoc().activeLevelId).toBe("lv-roof");
    expect(useDocumentStore.getState().getActiveDoc().levels.find((l) => l.id === "lv-roof")?.visible).toBe(true);

    useDocumentStore.getState().selectLevel("lv-b1");
    const b1Doc = useDocumentStore.getState().getActiveDoc();
    expect(b1Doc.activeLevelId).toBe("lv-b1");
    expect(b1Doc.levels.find((l) => l.id === "lv-b1")?.visible).toBe(true);
    expect(b1Doc.levels.find((l) => l.id === "lv-1f")?.visible).toBe(false);
  });
});
