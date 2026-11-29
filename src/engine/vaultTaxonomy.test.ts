import { describe, expect, it } from "vitest";
import starterManifest from "../../public/assets/starter-cc0/manifest.json";
import coreManifest from "../../public/assets/core-fantasy-cc0/manifest.json";
import modularManifest from "../../public/assets/modular-suite-cc0/manifest.json";
import worldManifest from "../../public/assets/world-atlas-cc0/manifest.json";
import {
  BATTLEMAP_THEMES,
  CATEGORY_FACETS,
  PROP_FOLDER_TO_THEMES,
  WORLD_BIOMES,
  extractMapUsedAssetCounts,
  formatAssetFootprint,
  getAssetBattlemapThemes,
  groupVaultAssets,
  isWorldModeAsset,
  matchesBattlemapTheme,
  matchesCategoryFacet,
  matchesVaultQuery,
  matchesWorldBiome,
  matchesWorldScale,
  parseVaultQuery,
} from "@/engine/vaultTaxonomy";
import { WORLD_GROUP_SPECIES } from "@/engine/worldEngine";
import { computeVaultFilteredView, formatAssetCategoryLabel, formatVaultSourceLabel } from "@/store/vaultStore";
import type { DcMapDocument, VaultAsset, VaultSource } from "@/types/map";

function makeAsset(id: string, overrides: Partial<VaultAsset> = {}): VaultAsset {
  return {
    id,
    sourceId: overrides.sourceId ?? "src-test",
    sourceName: overrides.sourceName ?? "DiceChaos_Modular_Suite_CC0.dcpack",
    sourceKind: overrides.sourceKind ?? "dcpack",
    internalPath: overrides.internalPath ?? id,
    url: `/${id}`,
    thumbUrl: `/${id}`,
    displayName: overrides.displayName ?? id,
    category: overrides.category ?? "object",
    worldGroup: overrides.worldGroup,
    widthPx: overrides.widthPx ?? 256,
    heightPx: overrides.heightPx ?? 256,
    defaultPpi: overrides.defaultPpi ?? 256,
    drawMode: overrides.drawMode ?? "normal",
    dominantHex: overrides.dominantHex ?? "#808080",
    castsShadow: true,
    isFavorite: overrides.isFavorite ?? false,
    tags: overrides.tags ?? [],
  };
}

function loadAllRealManifestAssets(): VaultAsset[] {
  const specs: Array<[string, { assets: RawManifestItem[] }, string]> = [
    ["starter", starterManifest as unknown as { assets: RawManifestItem[] }, "DiceChaos_Berlin_Magipunk_Starter.dcpack"],
    ["core-fantasy", coreManifest as unknown as { assets: RawManifestItem[] }, "DiceChaos_Core_Fantasy_CC0.dcpack"],
    ["modular-suite", modularManifest as unknown as { assets: RawManifestItem[] }, "DiceChaos_Modular_Suite_CC0.dcpack"],
    ["world-atlas", worldManifest as unknown as { assets: RawManifestItem[] }, "DiceChaos_World_Atlas_CC0.dcpack"],
  ];
  const out: VaultAsset[] = [];
  for (const [prefix, json, sourceName] of specs) {
    for (const item of json.assets) {
      out.push({
        id: prefix === "starter" ? item.path : `${prefix}/${item.path}`,
        sourceId: `src-${prefix}`,
        sourceName,
        sourceKind: "dcpack",
        internalPath: item.path,
        url: `/${item.path}`,
        thumbUrl: `/${item.path}`,
        displayName: item.displayName,
        category: item.category,
        worldGroup: item.worldGroup,
        widthPx: item.widthPx,
        heightPx: item.heightPx,
        defaultPpi: item.defaultPpi,
        drawMode: item.drawMode,
        dominantHex: item.dominantHex,
        castsShadow: item.castsShadow,
        isFavorite: false,
        tags: item.tags ?? [],
      });
    }
  }
  return out;
}

interface RawManifestItem {
  path: string;
  displayName: string;
  category: VaultAsset["category"];
  tags: string[];
  drawMode: VaultAsset["drawMode"];
  defaultPpi: number;
  castsShadow: boolean;
  dominantHex: string;
  widthPx: number;
  heightPx: number;
  worldGroup?: VaultAsset["worldGroup"];
}

describe("vaultTaxonomy — real-manifest integrity, word-boundary themes, search & grouping", () => {
  it("partitions all bundled assets cleanly between Battlemap and World with 0 orphaned objects and low theme overlap", () => {
    const all = loadAllRealManifestAssets();
    expect(all.length).toBeGreaterThanOrEqual(5600);

    const worldAssets = all.filter((a) => isWorldModeAsset(a));
    const battlemapAssets = all.filter((a) => !isWorldModeAsset(a));
    expect(worldAssets.length + battlemapAssets.length).toBe(all.length);
    expect(worldAssets.length).toBeGreaterThan(1450);
    expect(battlemapAssets.length).toBeGreaterThan(2600);

    const battlemapObjects = battlemapAssets.filter((a) => a.category === "object");
    let orphans = 0;
    let totalThemeHits = 0;
    for (const obj of battlemapObjects) {
      const themes = getAssetBattlemapThemes(obj);
      if (themes.length === 0) orphans++;
      totalThemeHits += themes.length;
    }

    // Zero orphaned props, and average themes/object dramatically tighter than the legacy 2.80!
    expect(orphans).toBe(0);
    expect(totalThemeHits / battlemapObjects.length).toBeLessThan(1.55);

    // Every single Battlemap theme and World biome has real items
    for (const theme of BATTLEMAP_THEMES) {
      expect(battlemapAssets.some((a) => matchesBattlemapTheme(a, theme.id))).toBe(true);
    }
    for (const biome of WORLD_BIOMES) {
      expect(worldAssets.some((a) => matchesWorldBiome(a, biome.id))).toBe(true);
    }
  });

  it("eliminates legacy substring-collision bugs (furnace != funeral, streetlamp != nature, stationmaster != ships)", () => {
    const furnace = makeAsset("objects/steam_boiler_furnace.png", {
      displayName: "Steam Boiler Furnace",
      internalPath: "objects/steam_boiler_furnace.png",
      tags: ["magipunk", "boiler", "furnace", "steam"],
    });
    const streetlamp = makeAsset("objects/lower_town_aether_streetlamp.png", {
      displayName: "Lower-Town Aether Streetlamp",
      internalPath: "objects/lower_town_aether_streetlamp.png",
      tags: ["streetlamp", "aether", "berlin", "lighting"],
    });
    const telegraphDesk = makeAsset("objects/stationmaster_telegraph_desk.png", {
      displayName: "Stationmaster Telegraph Desk",
      internalPath: "objects/stationmaster_telegraph_desk.png",
      tags: ["station", "telegraph", "desk", "berlin"],
    });

    // "urn" in furnace & "tea" in steam must NOT pollute Temple/Crypt or Home/Parlor
    expect(matchesBattlemapTheme(furnace, "temple_crypt")).toBe(false);
    expect(matchesBattlemapTheme(furnace, "home_parlor")).toBe(false);
    expect(matchesBattlemapTheme(furnace, "magipunk_workshop")).toBe(true);

    // "tree" in streetlamp must NOT pollute Wilderness & Farm
    expect(matchesBattlemapTheme(streetlamp, "wilderness_farm")).toBe(false);
    expect(matchesBattlemapTheme(streetlamp, "streets_city")).toBe(true);

    // "mast" in stationmaster must NOT pollute Ships & Airships
    expect(matchesBattlemapTheme(telegraphDesk, "ships_airships")).toBe(false);
    expect(matchesBattlemapTheme(telegraphDesk, "temple_crypt")).toBe(false);
    expect(matchesBattlemapTheme(telegraphDesk, "study_arcane")).toBe(true);

    // Facets are word-boundary safe too ("office" must not match "ice"!)
    const officeDesk = makeAsset("terrain/office_parquet.png", {
      category: "terrain",
      displayName: "Office Oak Parquet",
      tags: ["office", "parquet", "wood"],
    });
    expect(matchesCategoryFacet(officeDesk, "terrain", "water")).toBe(false);
    expect(matchesCategoryFacet(officeDesk, "terrain", "wood")).toBe(true);
  });

  it("supports TTRPG synonym search, -exclude negation, and cross-category zero-dead-end fallback", () => {
    const sofa = makeAsset("props/bedroom_home/velvet_sofa.png", {
      displayName: "Velvet Parlor Sofa",
      category: "object",
      tags: ["sofa", "parlor"],
    });
    const pineNormal = makeAsset("world-atlas/trees/pine_green.png", {
      displayName: "Green Pine Tree",
      category: "symbol",
      worldGroup: "trees",
      tags: ["tree", "pine", "set_pine"],
    });
    const pineSnow = makeAsset("world-atlas/trees/pine_snow.png", {
      displayName: "Snowy Alpine Pine Tree",
      category: "symbol",
      worldGroup: "trees",
      tags: ["tree", "pine", "snow", "set_snow_trees"],
    });
    const brickWall = makeAsset("walls/brick_wall.png", {
      displayName: "Red Brick Wall",
      category: "wall",
      tags: ["wall", "brick"],
    });

    // Synonym match: "couch" finds "Velvet Parlor Sofa"
    expect(matchesVaultQuery(sofa, parseVaultQuery("couch"))).toBe(true);
    // Exclusion: "tree -snow" matches green pine, excludes snowy pine
    const qTreeNoSnow = parseVaultQuery("tree -snow");
    expect(matchesVaultQuery(pineNormal, qTreeNoSnow)).toBe(true);
    expect(matchesVaultQuery(pineSnow, qTreeNoSnow)).toBe(false);

    // Cross-category zero-dead-end fallback: searching "couch" while scoped to Walls auto-expands to show Sofa!
    const src: VaultSource = {
      id: "src-test",
      kind: "dcpack",
      name: "Test",
      rootPath: "/",
      enabled: true,
      assetCount: 4,
      ramEstimateMb: 1,
      lastIndexedAt: 1,
    };
    const res = computeVaultFilteredView(
      {
        assets: [sofa, brickWall, pineNormal, pineSnow],
        sources: [src],
        biomeKits: [],
        searchQuery: "couch",
        sortMode: "curated",
        groupBy: "none",
        activeCategory: "wall",
        activeCategoryFacet: null,
        activeThemeId: null,
        activeWorldGroup: null,
        activeWorldBiomeId: null,
        activeWorldDrawMode: "all",
        activeWorldSet: null,
        activeWorldScale: "all",
        inThisMapOnly: false,
        showCrossMode: false,
        activeSourceId: null,
        activeKitId: null,
        activeTags: [],
        favoritesOnly: false,
        recentOnly: false,
        recentAssetIds: [],
        colorableOnly: false,
        colorFilterHex: null,
      },
      "battlemap",
    );

    expect(res.isFallbackExpanded).toBe(true);
    expect(res.assets.map((a) => a.id)).toEqual([sofa.id]);
    expect(res.crossCategoryHits).toEqual([
      { category: "object", label: "Objects & Props", count: 1 },
    ]);
    // Strict mode scope: modeTotalCount excludes the 2 World symbols!
    expect(res.modeTotalCount).toBe(2);
  });

  it("groups assets cleanly by scene/set, style, and pack, and extracts live In This Map counts", () => {
    const heroMountain = makeAsset("world-atlas/mountains/hero_alpine_peak.png", {
      displayName: "Alpine Peak",
      category: "symbol",
      worldGroup: "mountains",
      drawMode: "normal",
      tags: ["world", "hero", "snow", "set_alpine_peaks"],
    });
    const inkMountain = makeAsset("world-atlas/mountains/alpine_peak_ink.png", {
      displayName: "Alpine Peak (Ink)",
      category: "symbol",
      worldGroup: "mountains",
      drawMode: "tint",
      tags: ["world", "snow", "set_alpine_peaks"],
    });

    expect(matchesWorldScale(heroMountain, "hero")).toBe(true);
    expect(matchesWorldScale(inkMountain, "hero")).toBe(false);
    expect(formatAssetFootprint(makeAsset("obj/table.png", { widthPx: 512, heightPx: 256, defaultPpi: 256 }))).toBe("2×1");

    const bySet = groupVaultAssets([heroMountain, inkMountain], "scene", {
      docMode: "world",
      activeThemeId: null,
      formatSourceLabel: formatVaultSourceLabel,
    });
    expect(bySet).toHaveLength(1);
    expect(bySet[0].label).toBe("Alpine Snow");

    const byStyle = groupVaultAssets([heroMountain, inkMountain], "style", {
      docMode: "world",
      activeThemeId: null,
      formatSourceLabel: formatVaultSourceLabel,
    });
    expect(byStyle.map((s) => s.label)).toEqual(["Full Color", "Engraved Ink"]);

    // Live "In This Map" extraction for Battlemap
    const mockBattlemap = {
      mode: "battlemap",
      canvas: { baseTerrainAssetId: "terrain/cobble.png" },
      layers: [
        {
          objects: [{ assetId: "obj/crate.png" }, { assetId: "obj/crate.png" }],
          walls: [{ assetId: "walls/stone.png" }],
          portals: [{ assetId: "portals/door.png" }],
          paths: [{ assetId: "paths/track.png" }],
          terrainStrokes: [
            { assetId: "terrain/wood.png", erase: false },
            { assetId: "terrain/ignored.png", erase: true },
          ],
          roofs: [{ assetId: "terrain/shingle.png" }],
          waterRegions: [{ textureAssetId: "terrain/water.png" }],
          caveSystem: { operations: [{}], floorAssetId: "terrain/cave.png", wallAssetId: "walls/cave.png" },
        },
      ],
    } as unknown as DcMapDocument;

    const counts = extractMapUsedAssetCounts(mockBattlemap);
    expect(counts.get("obj/crate.png")).toBe(2);
    expect(counts.get("terrain/cobble.png")).toBe(1);
    expect(counts.get("walls/stone.png")).toBe(1);
    expect(counts.get("terrain/cave.png")).toBe(1);
    expect(counts.has("terrain/ignored.png")).toBe(false);
  });

  it("enforces complete manifest metadata, valid drawModes, and clean unique display names across all bundled packs", () => {
    const validDrawModes = new Set<VaultAsset["drawMode"]>([
      "normal",
      "dd_red",
      "rgb_channels",
      "sample_color",
      "tint",
    ]);
    const hexColorRe = /^#[0-9a-fA-F]{6}$/;

    const manifests: Array<[string, RawManifestItem[]]> = [
      ["starter-cc0", (starterManifest as unknown as { assets: RawManifestItem[] }).assets],
      ["core-fantasy-cc0", (coreManifest as unknown as { assets: RawManifestItem[] }).assets],
      ["modular-suite-cc0", (modularManifest as unknown as { assets: RawManifestItem[] }).assets],
      ["world-atlas-cc0", (worldManifest as unknown as { assets: RawManifestItem[] }).assets],
    ];

    const metadataErrors: string[] = [];
    const nameErrors: string[] = [];
    const duplicateErrors: string[] = [];

    for (const [packName, items] of manifests) {
      const seenPaths = new Set<string>();
      const seenNames = new Set<string>();

      for (const item of items) {
        if (seenPaths.has(item.path)) {
          duplicateErrors.push(`${packName}: duplicate path ${item.path}`);
        }
        seenPaths.add(item.path);

        const normName = item.displayName.trim().toLowerCase();
        if (seenNames.has(normName)) {
          duplicateErrors.push(`${packName}: duplicate displayName "${item.displayName}" (${item.path})`);
        }
        seenNames.add(normName);

        if (!validDrawModes.has(item.drawMode)) {
          metadataErrors.push(`${packName}/${item.path}: invalid drawMode=${String(item.drawMode)}`);
        }
        if (!(Number.isFinite(item.widthPx) && item.widthPx > 0)) {
          metadataErrors.push(`${packName}/${item.path}: invalid widthPx=${String(item.widthPx)}`);
        }
        if (!(Number.isFinite(item.heightPx) && item.heightPx > 0)) {
          metadataErrors.push(`${packName}/${item.path}: invalid heightPx=${String(item.heightPx)}`);
        }
        if (!(Number.isFinite(item.defaultPpi) && item.defaultPpi > 0)) {
          metadataErrors.push(`${packName}/${item.path}: invalid defaultPpi=${String(item.defaultPpi)}`);
        }
        if (typeof item.castsShadow !== "boolean") {
          metadataErrors.push(`${packName}/${item.path}: non-boolean castsShadow=${String(item.castsShadow)}`);
        }
        if (typeof item.dominantHex !== "string" || !hexColorRe.test(item.dominantHex)) {
          metadataErrors.push(`${packName}/${item.path}: invalid dominantHex=${String(item.dominantHex)}`);
        }
        if (!Array.isArray(item.tags) || item.tags.length === 0) {
          metadataErrors.push(`${packName}/${item.path}: missing tags`);
        }

        // Clean displayName conventions (no raw filenames, no legacy "(dd_red)" / "(DD Red)" / "Colorable ..." prefixes)
        if (!item.displayName || item.displayName !== item.displayName.trim()) {
          nameErrors.push(`${packName}/${item.path}: untrimmed or empty displayName`);
        }
        if (
          item.displayName.includes("_") ||
          /\.png\b/i.test(item.displayName) ||
          /\(\s*dd[\s_-]*red\s*\)/i.test(item.displayName) ||
          /^colorable\s+/i.test(item.displayName)
        ) {
          nameErrors.push(`${packName}/${item.path}: unnormalized displayName "${item.displayName}"`);
        }
      }
    }

    expect(metadataErrors).toEqual([]);
    expect(nameErrors).toEqual([]);
    expect(duplicateErrors).toEqual([]);

    // Berlin starter full-color hero props must never be mislabeled as rgb_channels recolor masks
    const starterItems = (starterManifest as unknown as { assets: RawManifestItem[] }).assets;
    const mislabeledStarter = starterItems.filter(
      (item) => item.category === "object" && item.drawMode === "rgb_channels",
    );
    expect(mislabeledStarter).toEqual([]);
  });

  it("maps 100% of bundled prop folders, World Atlas ink/paintable modes, species sets, and category facets with 0 orphans", () => {
    const all = loadAllRealManifestAssets();
    const battlemapAssets = all.filter((a) => !isWorldModeAsset(a));
    const worldSymbols = all.filter((a) => isWorldModeAsset(a) && a.category === "symbol");

    // 1. Every props/<folder>/* asset is explicitly mapped in PROP_FOLDER_TO_THEMES
    const unmappedPropFolders = new Set<string>();
    for (const asset of battlemapAssets) {
      const parts = asset.internalPath.toLowerCase().split("/");
      if (parts.length >= 3 && parts[0] === "props") {
        const folderKey = `${parts[0]}/${parts[1]}`;
        if (!PROP_FOLDER_TO_THEMES[folderKey]) {
          unmappedPropFolders.add(folderKey);
        }
      }
    }
    expect(Array.from(unmappedPropFolders)).toEqual([]);

    // 2. Every Battlemap wall, portal, terrain, and path matches at least one facet in CATEGORY_FACETS
    const facetOrphans: string[] = [];
    for (const cat of ["wall", "portal", "terrain", "path"] as const) {
      const facets = CATEGORY_FACETS[cat] ?? [];
      expect(facets.length).toBeGreaterThan(0);
      for (const asset of battlemapAssets) {
        if (asset.category !== cat) continue;
        const matched = facets.some((f) => matchesCategoryFacet(asset, cat, f.id));
        if (!matched) {
          facetOrphans.push(`${cat}: ${asset.internalPath} ("${asset.displayName}")`);
        }
      }
    }
    expect(facetOrphans).toEqual([]);

    // 3. Every World Atlas symbol has a registered worldGroup + matching set_* species tag, and accurate ink/paintable metadata
    const worldErrors: string[] = [];
    const allowedSpeciesByGroup = new Map<string, Set<string>>(
      Object.entries(WORLD_GROUP_SPECIES).map(([grp, list]) => [grp, new Set(list.map((s) => s.id))]),
    );

    for (const sym of worldSymbols) {
      const allowed = sym.worldGroup ? allowedSpeciesByGroup.get(sym.worldGroup) : undefined;
      if (!sym.worldGroup || !allowed) {
        worldErrors.push(`${sym.internalPath}: invalid worldGroup=${String(sym.worldGroup)}`);
      } else {
        const hasRegisteredSet = sym.tags.some((t) => allowed.has(t));
        if (!hasRegisteredSet) {
          worldErrors.push(
            `${sym.internalPath}: group="${sym.worldGroup}" has no registered set_* tag (tags=${sym.tags.filter((t) => t.startsWith("set_")).join(",")})`,
          );
        }
      }

      if (sym.internalPath.endsWith("_ink.png")) {
        if (sym.drawMode !== "tint") {
          worldErrors.push(`${sym.internalPath}: _ink symbol must use drawMode="tint" (got ${sym.drawMode})`);
        }
        if (!sym.displayName.endsWith("(Engraved Ink)")) {
          worldErrors.push(`${sym.internalPath}: _ink symbol must end with "(Engraved Ink)" (got "${sym.displayName}")`);
        }
        if (!sym.tags.includes("monochrome") || !sym.tags.includes("tintable")) {
          worldErrors.push(`${sym.internalPath}: _ink symbol missing monochrome/tintable tags`);
        }
      }

      if (sym.internalPath.endsWith("_paintable.png")) {
        if (sym.drawMode !== "sample_color") {
          worldErrors.push(`${sym.internalPath}: _paintable symbol must use drawMode="sample_color" (got ${sym.drawMode})`);
        }
        if (!sym.displayName.endsWith("(Paintable)")) {
          worldErrors.push(`${sym.internalPath}: _paintable symbol must end with "(Paintable)" (got "${sym.displayName}")`);
        }
      }

      // Guard against re-introducing erroneous set_volcanic tags on glacial/desert/hilltop POIs
      if (
        /poi_(glacial_ice_citadel|sunken_desert_colossus|hilltop_teleport_circle)/.test(sym.internalPath) &&
        sym.tags.includes("set_volcanic")
      ) {
        worldErrors.push(`${sym.internalPath}: must not carry erroneous set_volcanic tag`);
      }
    }
    expect(worldErrors).toEqual([]);
  });

  it("formats human-friendly category labels and curated Battlemap scene headers cleanly", () => {
    expect(formatAssetCategoryLabel(makeAsset("props/foo.png", { category: "object" }))).toBe("Objects & Props");
    expect(formatAssetCategoryLabel(makeAsset("portals/door.png", { category: "portal" }))).toBe("Doors & Windows");
    expect(formatAssetCategoryLabel(makeAsset("walls/stone.png", { category: "wall" }))).toBe("Walls & Fences");
    expect(formatAssetCategoryLabel(makeAsset("terrain/grass.png", { category: "terrain" }))).toBe("Floors & Terrain");
    expect(formatAssetCategoryLabel(makeAsset("paths/road.png", { category: "path" }))).toBe("Paths & Tracks");
    expect(
      formatAssetCategoryLabel(
        makeAsset("world-atlas/textures/parchment.png", {
          category: "terrain",
          internalPath: "textures/parchment.png",
          tags: ["world", "atlas"],
        }),
      ),
    ).toBe("Atlas Paper & Ocean");
    expect(
      formatAssetCategoryLabel(
        makeAsset("world-atlas/maritime/ship.png", {
          category: "symbol",
          worldGroup: "maritime",
          tags: ["world"],
        }),
      ),
    ).toBe("Ships & Sea Monsters");
    expect(
      formatAssetCategoryLabel(
        makeAsset("world-atlas/misc/symbol.png", {
          category: "symbol",
          tags: ["world"],
        }),
      ),
    ).toBe("World Symbol");

    // Curated scene group headers (acronyms & ampersands)
    const fxAsset = makeAsset("modular-suite/props/tactical_fx/fx_fire.png", {
      internalPath: "props/tactical_fx/fx_fire.png",
      displayName: "Blazing Fire Overlay",
      tags: ["tactical", "fx"],
    });
    const bierAsset = makeAsset("modular-suite/props/kiez_bierhalle_locksmith/keg.png", {
      internalPath: "props/kiez_bierhalle_locksmith/keg.png",
      displayName: "Bierhalle Oak Keg",
      tags: ["bierhalle"],
    });
    const groupedDungeon = groupVaultAssets([fxAsset], "scene", {
      docMode: "battlemap",
      activeThemeId: "dungeon_fortress",
      formatSourceLabel: formatVaultSourceLabel,
    });
    expect(groupedDungeon.map((g) => g.label)).toEqual(["Tactical FX"]);

    const groupedTavern = groupVaultAssets([bierAsset], "scene", {
      docMode: "battlemap",
      activeThemeId: "tavern_shops",
      formatSourceLabel: formatVaultSourceLabel,
    });
    expect(groupedTavern.map((g) => g.label)).toEqual(["Bierhalle & Locksmith"]);

    // Terrain/wall/path footprint badge is omitted (null), while object/portal/symbol return W×H
    expect(formatAssetFootprint(makeAsset("terrain/grass.png", { category: "terrain", widthPx: 512, heightPx: 512 }))).toBeNull();
    expect(formatAssetFootprint(makeAsset("walls/brick.png", { category: "wall", widthPx: 512, heightPx: 128 }))).toBeNull();
    expect(formatAssetFootprint(makeAsset("paths/road.png", { category: "path", widthPx: 512, heightPx: 128 }))).toBeNull();
  });
});
