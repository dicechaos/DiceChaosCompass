import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import { analyzeRoomTopology, obbIntersectsObb, type OrientedBox } from "@/engine/smartScatterEngine";
import { createSovereignCollegeMap } from "./sovereignCollegeMap";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";

describe("Sovereign's Ley College Courtyard (48×27 · 3F) — Smart Scatter v2 Showcase Integrity", () => {
  it("contains all 3 levels (1F, 2F, ROOF) with 15 live non-destructive Smart Scatter v2 Zones", () => {
    const doc = createSovereignCollegeMap();
    expect(doc.id).toBe("map-sovereign-ley-college-3f");
    expect(doc.canvas.widthCells).toBe(48);
    expect(doc.canvas.heightCells).toBe(27);
    expect(doc.canvas.ppi).toBe(256);

    expect(doc.levels.map((l) => l.shortCode)).toEqual(["1F", "2F", "ROOF"]);
    expect(doc.levels.map((l) => l.kind)).toEqual(["ground", "upper", "roof"]);
    expect(doc.levels.map((l) => l.visible)).toEqual([true, false, false]);
    expect(sortLevelsTopDown(doc.levels).map((l) => l.shortCode)).toEqual(["ROOF", "2F", "1F"]);

    // Verify 1F layers start visible, 2F & ROOF layers start hidden (clean multi-floor switching!)
    for (const l of doc.layers) {
      expect(l.visible, `Layer ${l.name} initial visibility`).toBe(l.levelId === "lv-1f");
    }

    // Verify portals live on kind:"walls" layers so sceneRenderer cuts wall openings & draws every door/window
    const wallLayers1F = doc.layers.filter((l) => l.levelId === "lv-1f" && l.kind === "walls");
    expect(wallLayers1F.flatMap((l) => l.portals ?? []).length).toBeGreaterThanOrEqual(20);

    const allZones = doc.layers.flatMap((l) => l.scatterZones ?? []);
    expect(allZones.length).toBe(15);
    for (const z of allZones) {
      expect(z.placements.length, `Zone ${z.name} should be populated`).toBeGreaterThanOrEqual(4);
    }

    const totalNotes = doc.layers.reduce((n, l) => n + (l.dmNotes?.length ?? 0), 0);
    expect(totalNotes).toBe(12);

    const roofLv = doc.levels.find((l) => l.shortCode === "ROOF")!;
    const roofLayers = doc.layers.filter((l) => l.levelId === roofLv.id && l.kind === "roofs");
    expect(roofLayers.length).toBe(1);
    const roofs = roofLayers.flatMap((l) => l.roofs ?? []);
    expect(roofs.length).toBe(5);
  });

  it("references 100% valid bundled CC0 assetIds across terrain, paths, walls, portals, objects, roofs & scatter placements", () => {
    const doc = createSovereignCollegeMap();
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

    // Verify showcase exercises our new Studio Harmony Sovereign College assets broadly
    const slcAssets = [...usedIds].filter((id) =>
      id.startsWith("modular-suite/props/sovereign_college/"),
    );
    expect(slcAssets.length).toBeGreaterThanOrEqual(45);
  });

  it("differentiates all 6 College Dorms with 6 unique student personalities & 6 distinct House color palettes", () => {
    const doc = createSovereignCollegeMap();
    const dormZones = doc.layers
      .flatMap((l) => l.scatterZones ?? [])
      .filter((z) => z.roomArchetypeId === "room-college-dorm");

    expect(dormZones.length).toBe(6);
    const personalities = new Set(dormZones.map((z) => z.roomPersonality));
    const palettes = new Set(dormZones.map((z) => z.colorPaletteId));
    expect(personalities.size).toBe(6);
    expect(palettes.size).toBe(6);

    // Every dorm should contain at least one auto-recolored colorable textile/chair
    for (const dorm of dormZones) {
      const tinted = dorm.placements.filter((p) => p.recolor?.enabled);
      expect(tinted.length, `${dorm.name} should have House-tinted props`).toBeGreaterThanOrEqual(1);
    }
  });

  it("keeps doorways clear of solid wall furniture across every auto-furnished room and hugs curved Wizard Tower walls", () => {
    const doc = createSovereignCollegeMap();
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

    // Both circular Wizard Tower floors must place curved bookcases along their curved walls
    const tower1F = doc.layers
      .flatMap((l) => l.scatterZones ?? [])
      .find((z) => z.id === "zone-1f-tower-sanctum")!;
    const tower2F = doc.layers
      .flatMap((l) => l.scatterZones ?? [])
      .find((z) => z.id === "zone-2f-observatory")!;

    expect(
      tower1F.placements.filter((p) => p.assetId.includes("slc_curved_arcane_bookcase")).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      tower2F.placements.filter((p) => p.assetId.includes("slc_curved_arcane_bookcase")).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      tower2F.placements.some((p) => p.assetId.includes("sov_astral_orrery")),
    ).toBe(true);
  });

  it("opens cleanly via documentStore.openShowcaseSovereignCollege() with valid lighting presets & editable curved courtyard paths", () => {
    const doc = createSovereignCollegeMap();
    expect(doc.schemaVersion).toBe("1.0.0");
    expect(Array.isArray(doc.lighting.presets)).toBe(true);
    expect(doc.lighting.presets.length).toBeGreaterThanOrEqual(3);
    expect(doc.lighting.presets.some((p) => p.id === doc.lighting.activePresetId)).toBe(true);
    expect(Number.isFinite(doc.lighting.shadowSoftness)).toBe(true);

    useDocumentStore.getState().openShowcaseSovereignCollege();
    const active = useDocumentStore.getState().getActiveDoc();
    expect(active.id).toBe("map-sovereign-ley-college-3f");
    expect(active.levels.length).toBe(3);
    expect(active.lighting.presets.length).toBeGreaterThanOrEqual(3);

    // Switching lighting presets works without throwing
    useDocumentStore.getState().applyLightingPreset("midnight_curfew");
    expect(useDocumentStore.getState().getActiveDoc().lighting.activePresetId).toBe("midnight_curfew");

    // Moving a curved brick branch path inside the Courtyard Scatter Zone updates points cleanly
    const pathLayer = active.layers.find((l) => l.id === "ly-lv-1f-paths")!;
    const curvedBranch = pathLayer.paths!.find((p) => p.curved && p.points.length === 3)!;
    expect(curvedBranch).toBeDefined();
    const movedPts = curvedBranch.points.map((pt) => ({ x: pt.x + 1.5, y: pt.y - 1.0 }));
    useDocumentStore.getState().updatePath(pathLayer.id, curvedBranch.id, { points: movedPts }, true);
    const updatedBranch = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === pathLayer.id)!
      .paths!.find((p) => p.id === curvedBranch.id)!;
    expect(updatedBranch.points[0].x).toBeCloseTo(curvedBranch.points[0].x + 1.5, 4);
    expect(updatedBranch.curved).toBe(true);

    // Loading a legacy/corrupted .dcmap JSON with schemaVersion "1.4.0" & missing lighting.presets recovers cleanly
    const malformed = structuredClone(doc) as unknown as Record<string, unknown>;
    malformed.schemaVersion = "1.4.0";
    malformed.lighting = { enabled: true, ambientColorHex: "#1E2942", ambientIntensity: 0.56 };
    const loadedOk = useDocumentStore.getState().loadDocumentJson(JSON.stringify(malformed));
    expect(loadedOk).toBe(true);
    const recovered = useDocumentStore.getState().getActiveDoc();
    expect(recovered.schemaVersion).toBe("1.0.0");
    expect(Array.isArray(recovered.lighting.presets)).toBe(true);
    expect(recovered.lighting.presets.length).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(recovered.lighting.shadowSoftness)).toBe(true);
  });
});
