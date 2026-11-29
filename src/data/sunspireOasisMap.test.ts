import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import { ROOM_ARCHETYPES } from "@/engine/smartScatterEngine";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";
import { createSunspireOasisMap } from "./sunspireOasisMap";

describe("Sunspire Oasis Bazaar & Sunken Djinn Vault (48×27 · B1/1F/2F) — Arabian Showcase", () => {
  it("contains B1, 1F (default visible), and 2F sorted top-down, oasis lagoon w/ island cutout, cisterns, lighting presets & 12 DM notes", () => {
    const doc = createSunspireOasisMap();
    expect(doc.schemaVersion).toBe("1.0.0");
    expect(doc.id).toBe("map-sunspire-oasis-3f");
    expect(doc.canvas.widthCells).toBe(48);
    expect(doc.canvas.heightCells).toBe(27);
    expect(doc.canvas.ppi).toBe(256);

    expect(doc.levels.map((l) => l.shortCode)).toEqual(["B1", "1F", "2F"]);
    expect(doc.levels.map((l) => l.kind)).toEqual(["underground", "ground", "upper"]);
    expect(doc.levels.map((l) => l.visible)).toEqual([false, true, false]);
    expect(sortLevelsTopDown(doc.levels).map((l) => l.shortCode)).toEqual(["2F", "1F", "B1"]);

    for (const l of doc.layers) {
      expect(l.visible, `Layer ${l.name} initial visibility`).toBe(l.levelId === "lv-1f");
    }

    const totalObjects = doc.layers.reduce((n, l) => n + (l.objects?.length ?? 0), 0);
    expect(totalObjects).toBeGreaterThanOrEqual(150);

    const water1F = doc.layers
      .filter((l) => l.levelId === "lv-1f")
      .flatMap((l) => l.waterRegions ?? []);
    expect(water1F.length).toBe(1);
    expect(water1F[0].cutouts?.length).toBe(1);

    const waterB1 = doc.layers
      .filter((l) => l.levelId === "lv-b1")
      .flatMap((l) => l.waterRegions ?? []);
    expect(waterB1.length).toBe(2);

    const totalNotes = doc.layers.reduce((n, l) => n + (l.dmNotes?.length ?? 0), 0);
    expect(totalNotes).toBe(12);

    expect(Array.isArray(doc.lighting.presets)).toBe(true);
    expect(doc.lighting.presets.length).toBe(4);
    expect(doc.lighting.presets.some((p) => p.id === doc.lighting.activePresetId)).toBe(true);
  });

  it("references 100% valid bundled CC0 assetIds and stays within the <= 100 new assets budget including splits", () => {
    const doc = createSunspireOasisMap();
    const validIds = new Set<string>();
    const addPack = (pack: { assets: Array<{ id?: string; path: string }> }, prefix: string) => {
      for (const a of pack.assets) {
        validIds.add(a.id ? `${prefix}${a.id}` : `${prefix}${a.path}`);
        validIds.add(`${prefix}${a.path}`);
      }
    };
    addPack(starterManifest, "");
    addPack(coreManifest, "core-fantasy/");
    addPack(modularManifest, "modular-suite/");

    const usedIds = new Set<string>([doc.canvas.baseTerrainAssetId]);
    for (const l of doc.layers) {
      for (const s of l.terrainStrokes ?? []) usedIds.add(s.assetId);
      for (const w of l.waterRegions ?? []) if (w.textureAssetId) usedIds.add(w.textureAssetId);
      for (const p of l.paths ?? []) usedIds.add(p.assetId);
      for (const w of l.walls ?? []) usedIds.add(w.assetId);
      for (const po of l.portals ?? []) usedIds.add(po.assetId);
      for (const o of l.objects ?? []) usedIds.add(o.assetId);
      for (const z of l.scatterZones ?? []) {
        for (const aid of z.assetIds) usedIds.add(aid);
        for (const pl of z.placements) usedIds.add(pl.assetId);
      }
    }

    const missing = [...usedIds].filter((id) => !validIds.has(id));
    expect(missing).toEqual([]);

    const oasisManifestAssets = modularManifest.assets.filter(
      (a) =>
        a.path.startsWith("props/sunspire_oasis/") ||
        (a.category === "terrain" && a.tags.includes("sunspire_oasis")),
    );
    expect(oasisManifestAssets.length).toBeGreaterThanOrEqual(75);
    expect(oasisManifestAssets.length).toBeLessThanOrEqual(100);

    const oasisSplits = oasisManifestAssets.filter((a) => a.tags.includes("modular_split_v5"));
    expect(oasisSplits.length).toBe(18);

    // Total modular_split_v5 across all 3 maps = 20 + 15 + 18 = 53
    const allV5Splits = modularManifest.assets.filter((a) => a.tags.includes("modular_split_v5"));
    expect(allV5Splits.length).toBe(53);
  });

  it("opens cleanly via documentStore.openShowcaseSunspireOasis() and registers Oasis & Djinn Smart Scatter archetypes", () => {
    expect(ROOM_ARCHETYPES.some((a) => a.id === "room-oasis-bazaar")).toBe(true);
    expect(ROOM_ARCHETYPES.some((a) => a.id === "room-djinn-vault")).toBe(true);

    useDocumentStore.getState().openShowcaseSunspireOasis();
    const st = useDocumentStore.getState();
    expect(st.activeDocId).toBe("map-sunspire-oasis-3f");
    const active = st.documents.find((d) => d.id === st.activeDocId)!;
    expect(active.meta.title).toContain("Sunspire Oasis");

    // Regression guard: switching to B1 (underground) must solo B1 and hide 1F & 2F cleanly!
    useDocumentStore.getState().selectLevel("lv-b1");
    const afterB1 = useDocumentStore.getState().getActiveDoc();
    expect(afterB1.activeLevelId).toBe("lv-b1");
    expect(afterB1.levels.find((l) => l.id === "lv-b1")?.visible).toBe(true);
    expect(afterB1.levels.find((l) => l.id === "lv-1f")?.visible).toBe(false);
    expect(afterB1.levels.find((l) => l.id === "lv-2f")?.visible).toBe(false);
    for (const l of afterB1.layers) {
      expect(l.visible, `Layer ${l.name} visibility on B1`).toBe(l.levelId === "lv-b1");
    }
  });
});
