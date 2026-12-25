import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import { createLevelSnapshotDoc, isTransparentFloorLevel } from "@/engine/exportEngine";
import { analyzeRoomTopology, obbIntersectsObb, type OrientedBox } from "@/engine/smartScatterEngine";
import { getAssetBattlemapThemes } from "@/engine/vaultTaxonomy";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";
import type { VaultAsset } from "@/types/map";
import { createSovereignCityCollegeMap } from "./sovereignCityCollegeMap";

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

describe("Sovereign's Ley College — City Quarter (48×54 · 4F) & 200 Bespoke Studio Harmony Assets", () => {
  it("builds a double-tall 55-inch 4K TV (48×54) 4-floor document with ROOF objects above roof planes", () => {
    const doc = createSovereignCityCollegeMap();
    expect(doc.id).toBe("map-sovereign-city-ley-college-4f");
    expect(doc.canvas.widthCells).toBe(48);
    expect(doc.canvas.heightCells).toBe(54);
    expect(doc.canvas.ppi).toBe(256);
    expect(doc.canvas.targetProfile?.kind).toBe("tv");
    expect(doc.canvas.targetProfile?.tvDiagonalInches).toBe(55);

    expect(doc.levels.map((l) => l.shortCode)).toEqual(["B1", "1F", "2F", "ROOF"]);
    expect(doc.levels.map((l) => l.kind)).toEqual(["underground", "ground", "upper", "roof"]);
    expect(doc.levels.map((l) => l.visible)).toEqual([false, true, false, false]);
    expect(sortLevelsTopDown(doc.levels).map((l) => l.shortCode)).toEqual(["ROOF", "2F", "1F", "B1"]);

    // Verify B1 underground level exports as opaque & solo-isolates cleanly (schema-valid kind)
    const b1Level = doc.levels.find((l) => l.id === "lv-b1")!;
    expect(isTransparentFloorLevel(b1Level, "battlemap")).toBe(false);
    const b1Snap = createLevelSnapshotDoc(doc, "lv-b1");
    expect(b1Snap.levels.find((l) => l.id === "lv-b1")?.visible).toBe(true);
    expect(b1Snap.levels.find((l) => l.id === "lv-1f")?.visible).toBe(false);

    // Verify 1F layers start visible while B1, 2F & ROOF layers start hidden
    for (const l of doc.layers) {
      expect(l.visible, `Layer ${l.name} initial visibility`).toBe(l.levelId === "lv-1f");
    }

    // Regression guard for Pass 1 ROOF layer-order bug: roof planes MUST precede rooftop objects!
    const roofLayerIdx = doc.layers.findIndex((l) => l.levelId === "lv-roof" && l.kind === "roofs");
    const roofObjIdx = doc.layers.findIndex((l) => l.levelId === "lv-roof" && l.kind === "objects");
    expect(roofLayerIdx).toBeGreaterThanOrEqual(0);
    expect(roofObjIdx).toBeGreaterThan(roofLayerIdx);

    const roofs = doc.layers[roofLayerIdx].roofs ?? [];
    const roofObjs = doc.layers[roofObjIdx].objects ?? [];
    expect(roofs.length).toBe(9);
    expect(roofObjs.length).toBeGreaterThanOrEqual(35);

    // Portals, lights, DM secret notes & standalone .dcmap export check
    const allPortals = doc.layers.filter((l) => l.kind === "walls").flatMap((l) => l.portals ?? []);
    expect(allPortals.length).toBeGreaterThanOrEqual(90);

    const totalLights = doc.layers.reduce((n, l) => n + (l.lights?.length ?? 0), 0);
    expect(totalLights).toBeGreaterThanOrEqual(95);

    const notesByLevel = new Map<string, number>();
    for (const l of doc.layers) {
      if (l.kind === "dm_notes" && l.levelId) {
        notesByLevel.set(l.levelId, (notesByLevel.get(l.levelId) ?? 0) + (l.dmNotes?.length ?? 0));
      }
    }
    expect(notesByLevel.get("lv-b1")).toBe(4);
    expect(notesByLevel.get("lv-1f")).toBe(12);
    expect(notesByLevel.get("lv-2f")).toBe(4);
    expect(notesByLevel.get("lv-roof")).toBe(2);
  });

  it("ships all 200 bespoke City Ley College Studio Harmony assets in manifest, uses all 200 live, and keeps 100% valid assetIds & unstretched ratios", () => {
    const doc = createSovereignCityCollegeMap();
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

    // 1. Validate all 200 new City Ley College Harmony assets in manifest & on disk
    const clcEntries = (modularManifest.assets as unknown as ManifestAsset[]).filter((a) =>
      a.path.startsWith("props/city_ley_college/clc_"),
    );
    expect(clcEntries).toHaveLength(200);

    const seenPaths = new Set<string>();
    for (const a of clcEntries) {
      expect(seenPaths.has(a.path), `Duplicate clc path: ${a.path}`).toBe(false);
      seenPaths.add(a.path);
      expect(a.tags ?? []).toContain("city_ley_college");
      expect(a.tags ?? []).toContain("harmony_200");
      expect(a.widthPx ?? 0).toBeGreaterThanOrEqual(48);
      expect(a.heightPx ?? 0).toBeGreaterThanOrEqual(48);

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

    // 2. Validate 100% of referenced assetIds on the map + verify ALL 200 clc_* assets are used live!
    const usedIds = new Set<string>([doc.canvas.baseTerrainAssetId]);
    for (const l of doc.layers) {
      for (const s of l.terrainStrokes ?? []) usedIds.add(s.assetId);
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

    const clcUsed = [...usedIds].filter((id) =>
      id.startsWith("modular-suite/props/city_ley_college/clc_"),
    );
    expect(clcUsed).toHaveLength(200);

    // 3. Verify every placed clc_* prop & every placed stair is unstretched (<= 1.05x natural aspect ratio)
    const checkedObjs = doc.layers.flatMap((l) =>
      (l.objects ?? []).filter(
        (o) =>
          o.assetId.startsWith("modular-suite/props/city_ley_college/clc_") ||
          /(stair|step|stoop)/i.test(o.assetId),
      ),
    );
    expect(checkedObjs.length).toBeGreaterThanOrEqual(240);
    for (const o of checkedObjs) {
      const dim = dimsById.get(o.assetId);
      expect(dim, `Missing dim for ${o.assetId}`).toBeDefined();
      const natRatio = dim!.w / dim!.h;
      const placedRatio = o.widthCells / o.heightCells;
      const stretch = Math.max(natRatio / placedRatio, placedRatio / natRatio);
      expect(stretch, `Stretched object ${o.id} (${o.assetId}): ${stretch.toFixed(3)}x`).toBeLessThanOrEqual(1.05);
    }
  });

  it("populates all 14 live Smart Scatter v2 rooms with doorway clearance, 3 unique 2F dorms & curved tower shelves", () => {
    const doc = createSovereignCityCollegeMap();
    const allZones = doc.layers.flatMap((l) => l.scatterZones ?? []);
    expect(allZones).toHaveLength(14);
    for (const z of allZones) {
      expect(z.placements.length, `Zone ${z.name} populated`).toBeGreaterThanOrEqual(4);
    }

    const dormZones = allZones.filter((z) => z.roomArchetypeId === "room-college-dorm");
    expect(dormZones).toHaveLength(3);
    expect(new Set(dormZones.map((z) => z.roomPersonality)).size).toBe(3);
    expect(new Set(dormZones.map((z) => z.colorPaletteId)).size).toBe(3);

    for (const lv of doc.levels) {
      if (lv.shortCode === "ROOF") continue;
      const lvLayers = doc.layers.filter((l) => l.levelId === lv.id);
      const walls = lvLayers.flatMap((l) => l.walls ?? []);
      const portals = lvLayers.flatMap((l) => l.portals ?? []);
      const zones = lvLayers.flatMap((l) => l.scatterZones ?? []);

      for (const z of zones) {
        const topo = analyzeRoomTopology(z.polygon, walls, portals);
        for (const pl of z.placements) {
          if (pl.role !== "wall_hug") continue;
          const box: OrientedBox = {
            cx: pl.x,
            cy: pl.y,
            halfW: (pl.widthCells ?? 1) * 0.5,
            halfH: (pl.heightCells ?? 1) * 0.5,
            rotRad: pl.rotationRad,
          };
          for (const dz of topo.doorZones) {
            expect(
              obbIntersectsObb(box, dz.strictBox),
              `${z.name}: ${pl.assetId} blocked door ${dz.portal.id}`,
            ).toBe(false);
          }
        }
      }
    }

    const tower1F = allZones.find((z) => z.id === "scc-zone-1f-tower-sanctum")!;
    const tower2F = allZones.find((z) => z.id === "scc-zone-2f-observatory")!;
    expect(
      tower1F.placements.filter((p) => p.assetId.includes("slc_curved_arcane_bookcase")).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      tower2F.placements.filter((p) => p.assetId.includes("slc_curved_arcane_bookcase")).length,
    ).toBeGreaterThanOrEqual(2);
    expect(tower2F.placements.some((p) => p.assetId.includes("sov_astral_orrery"))).toBe(true);
  });

  it("aligns every vertical staircase, sewer manhole & trapdoor cleanly across B1 ↔ 1F ↔ 2F", () => {
    const doc = createSovereignCityCollegeMap();
    const objsAt = (levelId: string) =>
      doc.layers.filter((l) => l.levelId === levelId).flatMap((l) => l.objects ?? []);

    const hasNear = (levelId: string, x: number, y: number, pattern: RegExp) =>
      objsAt(levelId).some(
        (o) => pattern.test(o.assetId) && Math.hypot(o.x - x, o.y - y) <= 0.15,
      );

    // 1. West Academic Hall Switchback Stair (B1 <-> 1F <-> 2F)
    expect(hasNear("lv-b1", 11.85, 3.8, /stair_cellar_stone_descent/)).toBe(true);
    expect(hasNear("lv-1f", 11.85, 3.8, /stair_parlor_oak_runner/)).toBe(true);
    expect(hasNear("lv-2f", 11.85, 3.8, /stair_parlor_oak_runner/)).toBe(true);

    // 2. East Wizard Tower Brass Spiral (B1 <-> 1F <-> 2F)
    expect(hasNear("lv-b1", 43.3, 16.3, /brass_spiral_staircase/)).toBe(true);
    expect(hasNear("lv-1f", 43.3, 16.3, /brass_spiral_staircase/)).toBe(true);
    expect(hasNear("lv-2f", 43.3, 16.3, /brass_spiral_staircase/)).toBe(true);

    // 3. Caretaker Lodge <-> 2F Owlery Stair (1F <-> 2F)
    expect(hasNear("lv-1f", 32.1, 23.8, /wood_interior_stairs/)).toBe(true);
    expect(hasNear("lv-2f", 32.1, 23.8, /wood_interior_stairs/)).toBe(true);

    // 4. Copper Alembic / Boardinghouse Switchback Stair (B1 <-> 1F <-> 2F)
    expect(hasNear("lv-b1", 3.2, 50.1, /stair_tenement_switchback_wood/)).toBe(true);
    expect(hasNear("lv-1f", 3.2, 50.1, /stair_tenement_switchback_wood/)).toBe(true);
    expect(hasNear("lv-2f", 3.2, 50.1, /stair_tenement_switchback_wood/)).toBe(true);

    // 5. Apothecary <-> 2F Inventor's Loft Stair (1F <-> 2F)
    expect(hasNear("lv-1f", 24.1, 46.8, /stair_parlor_oak_runner/)).toBe(true);
    expect(hasNear("lv-2f", 24.1, 46.8, /stair_parlor_oak_runner/)).toBe(true);

    // 6. Watch Substation Iron Catwalk Stair (B1 <-> 1F <-> 2F)
    expect(hasNear("lv-b1", 45.2, 50.8, /stair_magipunk_iron_catwalk/)).toBe(true);
    expect(hasNear("lv-1f", 45.2, 50.8, /stair_magipunk_iron_catwalk/)).toBe(true);
    expect(hasNear("lv-2f", 45.2, 50.8, /stair_magipunk_iron_catwalk/)).toBe(true);

    // 7. Akademie-Allee Sewer Manholes & Cellar Trapdoors (B1 <-> 1F)
    for (const [mx, my] of [
      [10.5, 31.6],
      [38.5, 31.6],
    ]) {
      expect(hasNear("lv-1f", mx, my, /st_street_manhole_granite_collar/)).toBe(true);
      expect(hasNear("lv-b1", mx, my, /sew_manhole_shaft_ring_ladder/)).toBe(true);
    }
    expect(hasNear("lv-1f", 12.2, 50.8, /tv_iron_hinged_cellar_trapdoor/)).toBe(true);
    expect(hasNear("lv-b1", 12.2, 50.8, /sew_manhole_shaft_ring_ladder/)).toBe(true);
    expect(hasNear("lv-1f", 17.2, 47.0, /tv_iron_hinged_cellar_trapdoor/)).toBe(true);
    expect(hasNear("lv-b1", 17.2, 47.0, /sew_manhole_shaft_ring_ladder/)).toBe(true);
  });

  it("opens cleanly via documentStore.openShowcaseSovereignCityCollege(), deduplicates tabs, and switches floors & lighting presets", () => {
    const store = useDocumentStore.getState();
    store.openShowcaseSovereignCityCollege();
    const afterFirst = useDocumentStore.getState();
    expect(afterFirst.getActiveDoc().id).toBe("map-sovereign-city-ley-college-4f");
    const tabCountFirst = afterFirst.documents.length;

    // Re-opening focuses the existing tab instead of duplicating it
    afterFirst.openShowcaseSovereignCityCollege();
    expect(useDocumentStore.getState().documents.length).toBe(tabCountFirst);

    // Lighting presets & floor transitions work cleanly
    for (const presetId of ["campus_morning", "golden_cloister", "midnight_curfew", "ley_twilight"]) {
      useDocumentStore.getState().applyLightingPreset(presetId);
      expect(useDocumentStore.getState().getActiveDoc().lighting.activePresetId).toBe(presetId);
    }

    useDocumentStore.getState().selectLevel("lv-roof");
    expect(useDocumentStore.getState().getActiveDoc().activeLevelId).toBe("lv-roof");
    useDocumentStore.getState().selectLevel("lv-b1");
    expect(useDocumentStore.getState().getActiveDoc().activeLevelId).toBe("lv-b1");
  });
});
