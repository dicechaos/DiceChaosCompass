import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreFantasyManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularSuiteManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import { createFunicularShowcaseMap } from "@/data/funicularShowcaseMap";

interface ManifestLike {
  assets?: Array<{ path: string }>;
  items?: Array<{ path: string }>;
}

function loadValidAssetIds(): Set<string> {
  const valid = new Set<string>();

  const loadManifest = (raw: ManifestLike, prefix: string) => {
    const list = raw.assets ?? raw.items ?? [];
    for (const item of list) {
      valid.add(`${prefix}${item.path}`);
    }
  };

  loadManifest(starterManifest as ManifestLike, "");
  loadManifest(coreFantasyManifest as ManifestLike, "core-fantasy/");
  loadManifest(modularSuiteManifest as ManifestLike, "modular-suite/");
  return valid;
}

describe("createFunicularShowcaseMap — Art Direction & Asset Integrity", () => {
  const doc = createFunicularShowcaseMap();
  const validAssetIds = loadValidAssetIds();

  it("preserves exact canonical metadata, dimensions, daylight preset, and 7-level stack", () => {
    expect(doc.id).toBe("map-berlin-magipunk-funicular-55in-4k");
    expect(doc.meta.title).toBe("Berlin_Magipunk_Funicular_4K_55in.dcmap");
    expect(doc.canvas.widthCells).toBe(48);
    expect(doc.canvas.heightCells).toBe(27);
    expect(doc.canvas.ppi).toBe(256);
    expect(doc.levels.map((l) => l.shortCode)).toEqual([
      "B1",
      "1F",
      "2F",
      "ROOF",
      "Sky 1",
      "Sky 2",
      "Sky 3",
    ]);
    expect(doc.lighting.presets.some((p) => p.id === "overcast")).toBe(true);
  });

  it("references zero missing or broken assetIds across every floor and layer type", () => {
    const missing: string[] = [];
    const check = (context: string, assetId: string | undefined) => {
      if (!assetId) return;
      if (!validAssetIds.has(assetId)) {
        missing.push(`${context}: ${assetId}`);
      }
    };

    check("canvas.baseTerrainAssetId", doc.canvas.baseTerrainAssetId);

    for (const layer of doc.layers) {
      for (const s of layer.terrainStrokes ?? []) check(`${layer.id}/${s.id}`, s.assetId);
      for (const w of layer.waterRegions ?? []) check(`${layer.id}/${w.id}`, w.textureAssetId);
      for (const p of layer.paths ?? []) check(`${layer.id}/${p.id}`, p.assetId);
      for (const w of layer.walls ?? []) check(`${layer.id}/${w.id}`, w.assetId);
      for (const pt of layer.portals ?? []) check(`${layer.id}/${pt.id}`, pt.assetId);
      for (const o of layer.objects ?? []) check(`${layer.id}/${o.id}`, o.assetId);
      for (const sz of layer.scatterZones ?? []) {
        for (const aid of sz.assetIds) check(`${layer.id}/${sz.id}`, aid);
      }
    }

    expect(missing).toEqual([]);
  });

  it("keeps every layer name concise (<= 24 chars) without redundant floor prefixes", () => {
    const floorPrefix = /^(B\d+|1F|2F|3F|ROOF|Sky \d+\s*·)\s+/;
    for (const layer of doc.layers) {
      expect(layer.name.length, `Layer ${layer.id} ("${layer.name}") exceeds 24 chars`).toBeLessThanOrEqual(24);
      expect(floorPrefix.test(layer.name), `Layer ${layer.id} ("${layer.name}") has redundant floor prefix`).toBe(false);
    }
  });

  it("enforces valid object dimensions, unique IDs, and castsShadow=false on weathering/decals", () => {
    const seenObjectIds = new Set<string>();
    const seenLayerIds = new Set<string>();

    for (const layer of doc.layers) {
      expect(seenLayerIds.has(layer.id), `Duplicate layer id: ${layer.id}`).toBe(false);
      seenLayerIds.add(layer.id);

      for (const obj of layer.objects ?? []) {
        expect(seenObjectIds.has(obj.id), `Duplicate object id: ${obj.id}`).toBe(false);
        seenObjectIds.add(obj.id);
        expect(Number.isFinite(obj.x) && Number.isFinite(obj.y)).toBe(true);
        expect(obj.widthCells).toBeGreaterThan(0.1);
        expect(obj.heightCells).toBeGreaterThan(0.1);

        if (
          obj.assetId.includes("weathering_overlays/") ||
          obj.assetId.includes("tactical_fx/") ||
          obj.assetId.includes("water_ripples_foam/")
        ) {
          expect(obj.castsShadow, `Decal/FX/water overlay ${obj.id} must not cast shadow`).toBe(false);
        }
      }
    }
  });

  it("integrates newly added thematic Modular Suite packs within map bounds and clear of doorways", () => {
    const allObjects = doc.layers.flatMap((l) =>
      (l.objects ?? []).map((obj) => ({ levelId: l.levelId, layerId: l.id, obj })),
    );
    const enhanced = allObjects.filter(({ obj }) => obj.id.includes("-enh-") || obj.id.includes("-fx-"));
    expect(enhanced.length).toBeGreaterThanOrEqual(80);

    for (const { obj } of enhanced) {
      expect(obj.x, `${obj.id} x out of bounds`).toBeGreaterThanOrEqual(0.5);
      expect(obj.x, `${obj.id} x out of bounds`).toBeLessThanOrEqual(doc.canvas.widthCells - 0.5);
      expect(obj.y, `${obj.id} y out of bounds`).toBeGreaterThanOrEqual(0.5);
      expect(obj.y, `${obj.id} y out of bounds`).toBeLessThanOrEqual(doc.canvas.heightCells - 0.5);
    }

    const expectedPacks = [
      "props/clockwork_alchemy/",
      "props/district_streets/",
      "props/aged_streetcar_line/",
      "props/tavern_guild/",
      "props/astral_planar/",
      "props/sovereign_college/",
      "props/water_ripples_foam/",
      "props/tactical_fx/",
      "props/kiez_bierhalle_locksmith/",
      "props/bookshop_antiquariat/",
      "props/neighborhood_park/",
      "props/renovation_shops/",
    ];
    for (const pack of expectedPacks) {
      expect(
        allObjects.some(({ obj }) => obj.assetId.includes(pack)),
        `Expected canonical Funicular map to use newly added pack ${pack}`,
      ).toBe(true);
    }

    // Ensure no solid enhanced prop blocks a door/gate/hatch threshold on its same floor
    const doorPortalsByLevel = new Map<string, Array<{ id: string; x: number; y: number }>>();
    for (const layer of doc.layers) {
      for (const pt of layer.portals ?? []) {
        if (pt.kind === "window") continue;
        const list = doorPortalsByLevel.get(layer.levelId) ?? [];
        list.push({ id: pt.id, x: pt.x, y: pt.y });
        doorPortalsByLevel.set(layer.levelId, list);
      }
    }
    for (const { levelId, obj } of enhanced) {
      if (!obj.castsShadow) continue;
      for (const door of doorPortalsByLevel.get(levelId) ?? []) {
        const dist = Math.hypot(obj.x - door.x, obj.y - door.y);
        expect(
          dist,
          `Enhanced prop ${obj.id} (${obj.x},${obj.y}) is too close to portal ${door.id} (${door.x},${door.y})`,
        ).toBeGreaterThanOrEqual(0.85);
      }
    }
  });

  it("achieves Sovereign-grade density across B1, 1F, 2F, ROOF, and Sky 1-3", () => {
    const countObjects = (levelId: string) =>
      doc.layers
        .filter((l) => l.levelId === levelId)
        .reduce((acc, l) => acc + (l.objects?.length ?? 0), 0);
    const countLights = (levelId: string) =>
      doc.layers
        .filter((l) => l.levelId === levelId)
        .reduce((acc, l) => acc + (l.lights?.length ?? 0), 0);
    const countNotes = (levelId: string) =>
      doc.layers
        .filter((l) => l.levelId === levelId)
        .reduce((acc, l) => acc + (l.dmNotes?.length ?? 0), 0);

    expect(countObjects("lvl-b1")).toBeGreaterThanOrEqual(95);
    expect(countObjects("lvl-ground")).toBeGreaterThanOrEqual(285);
    expect(countObjects("lvl-floor2")).toBeGreaterThanOrEqual(80);
    expect(countObjects("lvl-roofs")).toBeGreaterThanOrEqual(48);
    expect(countObjects("lvl-sky-hold")).toBeGreaterThanOrEqual(55);
    expect(countObjects("lvl-sky")).toBeGreaterThanOrEqual(90);
    expect(countObjects("lvl-sky-upper")).toBeGreaterThanOrEqual(28);

    expect(countLights("lvl-b1")).toBeGreaterThanOrEqual(14);
    expect(countLights("lvl-ground")).toBeGreaterThanOrEqual(30);
    expect(countLights("lvl-floor2")).toBeGreaterThanOrEqual(10);
    expect(countLights("lvl-roofs")).toBeGreaterThanOrEqual(8);

    expect(countNotes("lvl-b1")).toBeGreaterThanOrEqual(5);
    expect(countNotes("lvl-ground")).toBeGreaterThanOrEqual(8);
    expect(countNotes("lvl-floor2")).toBeGreaterThanOrEqual(4);
    expect(countNotes("lvl-roofs")).toBeGreaterThanOrEqual(3);
  });
});
