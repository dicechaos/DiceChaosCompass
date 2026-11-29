import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import worldManifest from "../../public/assets/world-atlas-cc0/manifest.json";
import { BUILTIN_OBJECT_TEMPLATES } from "@/data/objectTemplates";
import { getAssetBattlemapThemes, getAssetWorldBiomes } from "@/engine/vaultTaxonomy";
import { WORLD_GROUP_SPECIES, WORLD_SPECIES_LABELS } from "@/engine/worldEngine";
import type { VaultAsset } from "@/types/map";

interface ManifestAsset {
  path: string;
  displayName: string;
  category: VaultAsset["category"];
  worldGroup?: VaultAsset["worldGroup"];
  tags: string[];
  drawMode: VaultAsset["drawMode"];
  defaultPpi: number;
  castsShadow: boolean;
  dominantHex: string;
  widthPx: number;
  heightPx: number;
}

interface PackManifest {
  assets: ManifestAsset[];
  assetCount?: number;
}

function toVaultAsset(sourceId: string, m: ManifestAsset): VaultAsset {
  return {
    id: `${sourceId}/${m.path}`,
    sourceId: `src-${sourceId}`,
    sourceName: sourceId,
    sourceKind: "dcpack",
    internalPath: m.path,
    displayName: m.displayName,
    category: m.category,
    worldGroup: m.worldGroup,
    tags: m.tags,
    drawMode: m.drawMode,
    defaultPpi: m.defaultPpi,
    castsShadow: m.castsShadow,
    dominantHex: m.dominantHex,
    widthPx: m.widthPx,
    heightPx: m.heightPx,
    url: `/assets/${sourceId}/${m.path}`,
    thumbUrl: `/assets/${sourceId}/${m.path}`,
    isFavorite: false,
  };
}

describe("Wave 2 — 500-Asset TTRPG Vault Expansion (Battlemap & World Atlas)", () => {
  const modular = modularManifest as unknown as PackManifest;
  const world = worldManifest as unknown as PackManifest;
  const core = coreManifest as unknown as PackManifest;
  const starter = starterManifest as unknown as PackManifest;

  it("delivers all 300 unique Wave 2 Battlemap assets with exact category roster and zero taxonomy orphans", () => {
    const bmNew = modular.assets.filter((a) => a.tags.includes("ttrpg_500_w2"));
    expect(bmNew.length).toBe(300);

    const seenPaths = new Set<string>();
    const byCategory = new Map<string, number>();
    for (const a of bmNew) {
      expect(seenPaths.has(a.path), `Duplicate Wave 2 path: ${a.path}`).toBe(false);
      seenPaths.add(a.path);
      byCategory.set(a.category, (byCategory.get(a.category) ?? 0) + 1);
      expect(a.widthPx).toBeGreaterThanOrEqual(32);
      expect(a.heightPx).toBeGreaterThanOrEqual(32);
      expect(["normal", "dd_red"]).toContain(a.drawMode);
      expect(a.tags.length).toBeGreaterThan(2);

      const themes = getAssetBattlemapThemes(toVaultAsset("modular-suite", a));
      expect(themes.length, `Unclassified Wave 2 Battlemap asset: ${a.path}`).toBeGreaterThanOrEqual(1);
    }

    const ddRedObjects = bmNew.filter((a) => a.category === "object" && a.drawMode === "dd_red");
    const handInkedProps = bmNew.filter((a) => a.category === "object" && a.drawMode === "normal");
    expect(handInkedProps.length).toBe(192);
    expect(ddRedObjects.length).toBe(16);
    expect(byCategory.get("terrain")).toBe(32);
    expect(byCategory.get("wall")).toBe(24);
    expect(byCategory.get("path")).toBe(20);
    expect(byCategory.get("portal")).toBe(16);
  });

  it("delivers all 200 unique Wave 2 World Atlas artworks (568 Vault entries across normal/paintable/ink + 16 textures)", () => {
    const waNew = world.assets.filter((a) => a.tags.includes("ttrpg_500_w2"));
    expect(waNew.length).toBe(568);

    const seenPaths = new Set<string>();
    const normalSymbols = waNew.filter((a) => a.category === "symbol" && a.drawMode === "normal");
    const paintableSymbols = waNew.filter((a) => a.category === "symbol" && a.drawMode === "sample_color");
    const inkSymbols = waNew.filter((a) => a.category === "symbol" && a.drawMode === "tint");
    const worldTextures = waNew.filter((a) => a.category === "terrain" && a.worldGroup === "textures");

    expect(normalSymbols.length).toBe(184);
    expect(paintableSymbols.length).toBe(184);
    expect(inkSymbols.length).toBe(184);
    expect(worldTextures.length).toBe(16);
    expect(normalSymbols.length + worldTextures.length).toBe(200);

    for (const t of worldTextures) {
      expect(t.widthPx).toBe(512);
      expect(t.heightPx).toBe(512);
    }

    for (const a of waNew) {
      expect(seenPaths.has(a.path), `Duplicate Wave 2 World path: ${a.path}`).toBe(false);
      seenPaths.add(a.path);
      expect(a.widthPx).toBeGreaterThanOrEqual(24);
      expect(a.heightPx).toBeGreaterThanOrEqual(24);
      if (a.category === "symbol") {
        expect(
          a.tags.some((t) => t.startsWith("set_")),
          `Missing set_* species tag on ${a.path}`,
        ).toBe(true);
        const biomes = getAssetWorldBiomes(toVaultAsset("world-atlas", a));
        expect(biomes.length, `Unclassified Wave 2 World symbol: ${a.path}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("reaches >= 6,198 total indexed bundled assets across all 4 built-in packs", () => {
    const total =
      modular.assets.length +
      world.assets.length +
      core.assets.length +
      starter.assets.length;
    expect(total).toBeGreaterThanOrEqual(6198);
  });

  it("registers all 4 new Wave 2 World Atlas species families in WORLD_GROUP_SPECIES & WORLD_SPECIES_LABELS", () => {
    const expectedNewSets = [
      "set_eastern_realms",
      "set_nordic_realms",
      "set_jungle_realms",
      "set_sky_realms",
    ];
    const allRegisteredIds = new Set(
      Object.values(WORLD_GROUP_SPECIES).flatMap((list) => list.map((s) => s.id)),
    );
    for (const setId of expectedNewSets) {
      expect(WORLD_SPECIES_LABELS[setId], `Missing label for ${setId}`).toBeTruthy();
      expect(allRegisteredIds.has(setId), `Missing group entry for ${setId}`).toBe(true);
    }
  });

  it("resolves 100% of all 8 new Wave 2 Prefab Templates to real manifest assets", () => {
    const modIds = new Set(modular.assets.map((a) => `modular-suite/${a.path}`));
    const expectedTemplateIds = [
      "tpl-nordic-mead-hall-feast",
      "tpl-jungle-idol-treasure-trap",
      "tpl-zen-koi-garden-courtyard",
      "tpl-feywild-moonwell-glade",
      "tpl-tavern-taproom-quest-board",
      "tpl-pharaoh-sarcophagus-chamber",
      "tpl-clockwork-aether-laboratory",
      "tpl-arcane-battlefield-aftermath",
    ];
    for (const tplId of expectedTemplateIds) {
      const tpl = BUILTIN_OBJECT_TEMPLATES.find((t) => t.id === tplId);
      expect(tpl, `Missing Wave 2 Prefab Template: ${tplId}`).toBeDefined();
      expect(tpl!.items.length).toBeGreaterThanOrEqual(7);
      for (const it of tpl!.items) {
        expect(modIds.has(it.assetId), `Broken assetId in ${tplId}: ${it.assetId}`).toBe(true);
      }
    }
  });
});
