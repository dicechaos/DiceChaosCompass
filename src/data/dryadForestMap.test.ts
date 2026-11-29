import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import { ROOM_ARCHETYPES } from "@/engine/smartScatterEngine";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";
import { createDryadForestMap } from "./dryadForestMap";

describe("Heartwood Glade of the Elder Dryad (48×27 · 3F) — Fey Forest Showcase", () => {
  it("contains 3 floors (1F, 2F, ROOF), Moonpool water, Canopy Treehouses, lighting presets & 12 DM notes", () => {
    const doc = createDryadForestMap();
    expect(doc.schemaVersion).toBe("1.0.0");
    expect(doc.id).toBe("map-dryad-forest-3f");
    expect(doc.canvas.widthCells).toBe(48);
    expect(doc.canvas.heightCells).toBe(27);
    expect(doc.canvas.ppi).toBe(256);

    expect(doc.levels.map((l) => l.shortCode)).toEqual(["1F", "2F", "ROOF"]);
    expect(doc.levels.map((l) => l.visible)).toEqual([true, false, false]);
    expect(sortLevelsTopDown(doc.levels).map((l) => l.shortCode)).toEqual(["ROOF", "2F", "1F"]);

    for (const l of doc.layers) {
      expect(l.visible, `Layer ${l.name} initial visibility`).toBe(l.levelId === "lv-1f");
    }

    const totalObjects = doc.layers.reduce((n, l) => n + (l.objects?.length ?? 0), 0);
    expect(totalObjects).toBeGreaterThanOrEqual(90);
    const water1F = doc.layers
      .filter((l) => l.levelId === "lv-1f")
      .flatMap((l) => l.waterRegions ?? []);
    expect(water1F.length).toBeGreaterThanOrEqual(1);
    expect(water1F[0].kind).toBe("water");

    const totalNotes = doc.layers.reduce((n, l) => n + (l.dmNotes?.length ?? 0), 0);
    expect(totalNotes).toBe(12);

    expect(Array.isArray(doc.lighting.presets)).toBe(true);
    expect(doc.lighting.presets.length).toBeGreaterThanOrEqual(4);
    expect(doc.lighting.presets.some((p) => p.id === doc.lighting.activePresetId)).toBe(true);
  });

  it("references 100% valid bundled CC0 assetIds and stays within the <= 100 new assets budget including splits", () => {
    const doc = createDryadForestMap();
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

    const dryadManifestAssets = modularManifest.assets.filter(
      (a) =>
        a.path.startsWith("props/dryad_forest/") ||
        (a.category === "terrain" && a.tags.includes("dryad_forest")),
    );
    expect(dryadManifestAssets.length).toBeGreaterThanOrEqual(70);
    expect(dryadManifestAssets.length).toBeLessThanOrEqual(100);

    const dryadSplits = dryadManifestAssets.filter((a) => a.tags.includes("modular_split_v5"));
    expect(dryadSplits.length).toBe(15);
  });

  it("opens cleanly via documentStore.openShowcaseDryadForest() and registers Dryad Smart Scatter archetypes", () => {
    expect(ROOM_ARCHETYPES.some((a) => a.id === "room-dryad-glade")).toBe(true);
    expect(ROOM_ARCHETYPES.some((a) => a.id === "room-canopy-treehouse")).toBe(true);

    useDocumentStore.getState().openShowcaseDryadForest();
    const st = useDocumentStore.getState();
    expect(st.activeDocId).toBe("map-dryad-forest-3f");
    const active = st.documents.find((d) => d.id === st.activeDocId)!;
    expect(active.meta.title).toContain("Dryad");
  });
});
