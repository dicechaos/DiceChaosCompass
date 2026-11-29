import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import { createHarvestHollowMap } from "./harvestHollowMap";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";

describe("Harvest-Hollow Manor & Feast Grounds — Multi-Floor Oneshot Integrity", () => {
  it("contains all 4 levels (B1, 1F, 2F, ROOF) configured for 55in 4K LCD 1-inch scale", () => {
    const doc = createHarvestHollowMap();
    expect(doc.id).toBe("map-harvest-hollow-manor-55in-4k");
    expect(doc.canvas.widthCells).toBe(48);
    expect(doc.canvas.heightCells).toBe(27);
    expect(doc.canvas.ppi).toBe(256);
    expect(doc.canvas.targetProfile?.kind).toBe("tv");
    expect(doc.canvas.targetProfile?.tvDiagonalInches).toBe(55);

    expect(doc.levels.map((l) => l.shortCode)).toEqual(["B1", "1F", "2F", "ROOF"]);
    expect(sortLevelsTopDown(doc.levels).map((l) => l.shortCode)).toEqual([
      "ROOF",
      "2F",
      "1F",
      "B1",
    ]);

    for (const code of ["B1", "1F", "2F"]) {
      const lv = doc.levels.find((l) => l.shortCode === code)!;
      const lvLayers = doc.layers.filter((l) => l.levelId === lv.id);
      const objCount = lvLayers.reduce((n, l) => n + (l.objects?.length ?? 0), 0);
      const lightCount = lvLayers.reduce((n, l) => n + (l.lights?.length ?? 0), 0);
      const dmCount = lvLayers.reduce((n, l) => n + (l.dmNotes?.length ?? 0), 0);

      expect(objCount, `${code} props`).toBeGreaterThanOrEqual(40);
      expect(lightCount, `${code} lights`).toBeGreaterThanOrEqual(8);
      expect(dmCount, `${code} DM notes`).toBeGreaterThanOrEqual(4);
      for (const lgt of lvLayers.flatMap((l) => l.lights ?? [])) {
        expect(Number.isFinite(lgt.coneAngleDeg)).toBe(true);
        expect(Number.isFinite(lgt.directionRad)).toBe(true);
      }
    }

    const roofLv = doc.levels.find((l) => l.shortCode === "ROOF")!;
    const roofs = doc.layers
      .filter((l) => l.levelId === roofLv.id)
      .flatMap((l) => l.roofs ?? []);
    expect(roofs.length).toBeGreaterThanOrEqual(6);
    for (const r of roofs.filter((x) => x.style === "cone")) {
      expect(r.points.length).toBe(2);
    }
  });

  it("references 100% valid bundled CC0 assetIds and showcases all 16 Wave 1 Harvest-Nightmare props", () => {
    const doc = createHarvestHollowMap();
    const validIds = new Set<string>();
    const addPack = (pack: { assets: Array<{ id?: string; path: string }> }, prefix: string) => {
      for (const a of pack.assets) {
        validIds.add(a.id ?? `${prefix}${a.path}`);
      }
    };
    addPack(starterManifest, "");
    addPack(coreManifest, "core-fantasy/");
    addPack(modularManifest, "modular-suite/");

    const usedIds = new Set<string>([doc.canvas.baseTerrainAssetId]);
    for (const l of doc.layers) {
      for (const s of l.terrainStrokes ?? []) usedIds.add(s.assetId);
      if (l.caveSystem) {
        usedIds.add(l.caveSystem.floorAssetId);
        usedIds.add(l.caveSystem.wallAssetId);
      }
      for (const w of l.waterRegions ?? []) if (w.textureAssetId) usedIds.add(w.textureAssetId);
      for (const p of l.paths ?? []) usedIds.add(p.assetId);
      for (const w of l.walls ?? []) usedIds.add(w.assetId);
      for (const po of l.portals ?? []) usedIds.add(po.assetId);
      for (const o of l.objects ?? []) usedIds.add(o.assetId);
      for (const r of l.roofs ?? []) usedIds.add(r.assetId);
    }

    const missing = [...usedIds].filter((id) => !validIds.has(id));
    expect(missing).toEqual([]);

    const customHarvest = [...usedIds].filter((id) =>
      id.startsWith("modular-suite/props/harvest_nightmare/"),
    );
    expect(customHarvest.length).toBeGreaterThanOrEqual(28);
  });

  it("registers all 52 modular split assets (15 bare + 37 loose parts) with valid modular tags & dimensions", () => {
    const modularV3 = modularManifest.assets.filter(
      (a) => Array.isArray(a.tags) && a.tags.includes("modular_split_v3"),
    );
    expect(modularV3.length).toBe(52);

    const bareEntries = modularV3.filter((a) => a.path.includes("_bare_"));
    const partEntries = modularV3.filter((a) => a.path.includes("_part_"));
    expect(bareEntries.length).toBe(15);
    expect(partEntries.length).toBe(37);

    const kitchenSplits = modularV3.filter((a) => a.path.startsWith("props/kitchen/"));
    expect(kitchenSplits.map((a) => a.path).sort()).toEqual([
      "props/kitchen/kit_bare_chopping_board.png",
      "props/kitchen/kit_part_butcher_cleaver.png",
      "props/kitchen/kit_part_chef_carving_knife.png",
    ]);

    for (const a of modularV3) {
      expect(a.tags.includes("modular"), `${a.path} missing modular tag`).toBe(true);
      if (a.path.includes("_bare_")) {
        expect(a.tags.includes("bare"), `${a.path} missing bare tag`).toBe(true);
      }
      expect(a.widthPx).toBeGreaterThan(32);
      expect(a.heightPx).toBeGreaterThan(32);
    }

    // Verify original composite hero props remain 100% intact for backward compatibility
    const paths = new Set(modularManifest.assets.map((a) => a.path));
    for (const legacy of [
      "props/kitchen/kit_chopping_board_knives.png",
      "props/harvest_nightmare/hn_rooftop_gargoyle_crow_perch.png",
      "props/harvest_nightmare/hn_gourd_squash_basket.png",
      "props/harvest_nightmare/hn_harvest_cider_cart.png",
      "props/harvest_nightmare/hn_jackolantern_cluster_lit.png",
    ]) {
      expect(paths.has(legacy), `Legacy composite missing: ${legacy}`).toBe(true);
    }
  });

  it("opens cleanly via documentStore.openShowcaseHarvestHollow and switches across all 4 floors", () => {
    const st = useDocumentStore.getState();
    st.openShowcaseHarvestHollow();
    const active = useDocumentStore.getState().getActiveDoc();
    expect(active.id).toBe("map-harvest-hollow-manor-55in-4k");

    for (const lvId of ["lvl-b1", "lvl-1f", "lvl-2f", "lvl-roof"]) {
      useDocumentStore.getState().selectLevel(lvId);
      expect(useDocumentStore.getState().getActiveDoc().activeLevelId).toBe(lvId);
    }
  });
});
