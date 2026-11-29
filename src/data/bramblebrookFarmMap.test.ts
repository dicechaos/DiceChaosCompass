import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import { ROOM_ARCHETYPES } from "@/engine/smartScatterEngine";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";
import { createBramblebrookFarmMap } from "./bramblebrookFarmMap";

describe("Bramblebrook Mill & Homestead (48×27 · 3F) — Pastoral Farmstead Showcase", () => {
  it("contains 3 floors (1F, 2F, ROOF), initial 1F visibility, live Smart Scatter zones, lighting presets & 12 DM notes", () => {
    const doc = createBramblebrookFarmMap();
    expect(doc.schemaVersion).toBe("1.0.0");
    expect(doc.id).toBe("map-bramblebrook-farm-3f");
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
    expect(totalObjects).toBeGreaterThanOrEqual(80);
    const totalZones = doc.layers.reduce((n, l) => n + (l.scatterZones?.length ?? 0), 0);
    expect(totalZones).toBeGreaterThanOrEqual(4);
    const totalNotes = doc.layers.reduce((n, l) => n + (l.dmNotes?.length ?? 0), 0);
    expect(totalNotes).toBe(12);

    expect(Array.isArray(doc.lighting.presets)).toBe(true);
    expect(doc.lighting.presets.length).toBeGreaterThanOrEqual(4);
    expect(doc.lighting.presets.some((p) => p.id === doc.lighting.activePresetId)).toBe(true);
    expect(Number.isFinite(doc.lighting.shadowSoftness)).toBe(true);
  });

  it("references 100% valid bundled CC0 assetIds and stays within the <= 100 new assets budget including splits", () => {
    const doc = createBramblebrookFarmMap();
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
      for (const r of l.roofs ?? []) usedIds.add(r.assetId);
      for (const z of l.scatterZones ?? []) {
        for (const aid of z.assetIds) usedIds.add(aid);
        for (const pl of z.placements) usedIds.add(pl.assetId);
      }
    }

    const missing = [...usedIds].filter((id) => !validIds.has(id));
    expect(missing).toEqual([]);

    const farmManifestAssets = modularManifest.assets.filter(
      (a) =>
        a.path.startsWith("props/bramblebrook_farm/") ||
        (a.category === "terrain" && a.tags.includes("bramblebrook_farm")),
    );
    expect(farmManifestAssets.length).toBeGreaterThanOrEqual(75);
    expect(farmManifestAssets.length).toBeLessThanOrEqual(100);

    const farmSplits = farmManifestAssets.filter((a) => a.tags.includes("modular_split_v5"));
    expect(farmSplits.length).toBe(20);
  });

  it("opens cleanly via documentStore.openShowcaseBramblebrookFarm() and registers Farmstead Smart Scatter archetypes", () => {
    expect(ROOM_ARCHETYPES.some((a) => a.id === "room-pastoral-farmhouse")).toBe(true);
    expect(ROOM_ARCHETYPES.some((a) => a.id === "room-timber-barn")).toBe(true);

    useDocumentStore.getState().openShowcaseBramblebrookFarm();
    const st = useDocumentStore.getState();
    expect(st.activeDocId).toBe("map-bramblebrook-farm-3f");
    const active = st.documents.find((d) => d.id === st.activeDocId)!;
    expect(active.meta.title).toContain("Bramblebrook");
  });
});
