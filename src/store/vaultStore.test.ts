import { beforeEach, describe, expect, it } from "vitest";
import {
  BATTLEMAP_THEMES,
  CATEGORY_FACETS,
  VAULT_USER_STATE_KEY,
  WORLD_BIOMES,
  matchesBattlemapTheme,
  matchesCategoryFacet,
  matchesWorldBiome,
  useVaultStore,
} from "@/store/vaultStore";
import type { VaultAsset, VaultSource } from "@/types/map";

function makeAsset(
  id: string,
  overrides: Partial<VaultAsset> = {},
): VaultAsset {
  return {
    id,
    sourceId: overrides.sourceId ?? "src-test",
    sourceName: overrides.sourceName ?? "Test Pack",
    sourceKind: overrides.sourceKind ?? "dcpack",
    internalPath: overrides.internalPath ?? id,
    url: `/${id}`,
    thumbUrl: `/${id}`,
    displayName: overrides.displayName ?? `Test ${id}`,
    category: overrides.category ?? "object",
    worldGroup: overrides.worldGroup,
    widthPx: overrides.widthPx ?? 256,
    heightPx: overrides.heightPx ?? 256,
    defaultPpi: 256,
    drawMode: overrides.drawMode ?? "normal",
    dominantHex: overrides.dominantHex ?? "#8899AA",
    castsShadow: true,
    isFavorite: overrides.isFavorite ?? false,
    tags: overrides.tags ?? ["stone", "test"],
  };
}

function makeSource(id: string, name = "Pack"): VaultSource {
  return {
    id,
    kind: "dcpack",
    name,
    rootPath: `/${id}`,
    enabled: true,
    assetCount: 1,
    ramEstimateMb: 0.5,
    lastIndexedAt: 1,
  };
}

describe("vaultStore indexing, sorting, 2-axis taxonomy, persistence, and batch curation", () => {
  beforeEach(() => {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(VAULT_USER_STATE_KEY);
      }
    } catch {
      // ignore
    }
    useVaultStore.setState({ biomeKits: [], multiSelectedIds: [], lastClickedAssetId: null });
    useVaultStore.getState().clearDrawerFilters();
  });

  it("keeps O(1) assetById map synchronized across favorites, tags, and source removal", () => {
    const a1 = makeAsset("obj/crate.png", { sourceId: "src-a" });
    const a2 = makeAsset("obj/barrel.png", { sourceId: "src-b" });

    useVaultStore.setState({
      sources: [makeSource("src-a", "Pack A"), makeSource("src-b", "Pack B")],
      assets: [a1, a2],
      assetById: new Map([
        [a1.id, a1],
        [a2.id, a2],
      ]),
      initialized: true,
      loading: false,
    });
    useVaultStore.getState().clearDrawerFilters();

    expect(useVaultStore.getState().getAssetById(a1.id)?.displayName).toBe("Test obj/crate.png");

    useVaultStore.getState().toggleFavoriteAsset(a1.id);
    expect(useVaultStore.getState().getAssetById(a1.id)?.isFavorite).toBe(true);
    expect(useVaultStore.getState().assetById.get(a1.id)?.isFavorite).toBe(true);

    useVaultStore.getState().addTagToAsset(a1.id, "tavern");
    expect(useVaultStore.getState().getAssetById(a1.id)?.tags).toContain("tavern");

    useVaultStore.getState().removeTagFromAsset(a1.id, "tavern");
    expect(useVaultStore.getState().getAssetById(a1.id)?.tags).not.toContain("tavern");

    useVaultStore.getState().removeSource("src-a");
    expect(useVaultStore.getState().getAssetById(a1.id)).toBeUndefined();
    expect(useVaultStore.getState().getAssetById(a2.id)?.id).toBe(a2.id);
  });

  it("supports all VaultSortMode orders and relevance-ranked search", () => {
    const lamp = makeAsset("modular-suite/props/harmony_lighting/lgt_lamp.png", {
      displayName: "Brass Desk Lamp",
      widthPx: 140,
      heightPx: 140,
      dominantHex: "#E5A93C",
      isFavorite: false,
      tags: ["lighting", "lamp", "harmony"],
    });
    const zebra = makeAsset("obj/zebra_statue.png", {
      displayName: "Zebra Marble Statue",
      widthPx: 512,
      heightPx: 512,
      dominantHex: "#3B82F6",
      isFavorite: true,
      tags: ["lamp_holder", "statue"],
    });
    const altar = makeAsset("modular-suite/props/subterranean_caves/sub_altar.png", {
      displayName: "Ancient Stone Altar",
      widthPx: 256,
      heightPx: 208,
      dominantHex: "#EF4444",
      isFavorite: false,
      tags: ["subterranean", "altar", "harmony"],
    });

    const assets = [zebra, altar, lamp];
    useVaultStore.setState({
      sources: [makeSource("src-test")],
      assets,
      assetById: new Map(assets.map((a) => [a.id, a])),
      initialized: true,
      loading: false,
    });

    const st = useVaultStore.getState();
    st.clearDrawerFilters();
    st.setActiveCategory("object");

    // Name A -> Z & Z -> A
    st.setSortMode("name_asc");
    expect(useVaultStore.getState().getFilteredAssets().map((a) => a.displayName)).toEqual([
      "Ancient Stone Altar",
      "Brass Desk Lamp",
      "Zebra Marble Statue",
    ]);
    st.setSortMode("name_desc");
    expect(useVaultStore.getState().getFilteredAssets().map((a) => a.displayName)).toEqual([
      "Zebra Marble Statue",
      "Brass Desk Lamp",
      "Ancient Stone Altar",
    ]);

    // Size Largest / Smallest First
    st.setSortMode("size_desc");
    expect(useVaultStore.getState().getFilteredAssets()[0].id).toBe(zebra.id);
    st.setSortMode("size_asc");
    expect(useVaultStore.getState().getFilteredAssets()[0].id).toBe(lamp.id);

    // Favorites First
    st.setSortMode("favorites");
    expect(useVaultStore.getState().getFilteredAssets()[0].id).toBe(zebra.id);

    // Studio Harmony First puts subterranean/lighting before plain objects
    st.setSortMode("harmony_first");
    expect(useVaultStore.getState().getFilteredAssets()[2].id).toBe(zebra.id);

    // Color Spectrum orders red (0°) -> gold (~39°) -> blue (~217°)
    st.setSortMode("color_hue");
    expect(useVaultStore.getState().getFilteredAssets().map((a) => a.id)).toEqual([
      altar.id,
      lamp.id,
      zebra.id,
    ]);

    // Curated relevance search: searching "lamp" ranks "Brass Desk Lamp" above tag-only "lamp_holder"
    st.setSortMode("curated");
    st.setSearchQuery("lamp");
    expect(useVaultStore.getState().getFilteredAssets().map((a) => a.id)).toEqual([
      lamp.id,
      zebra.id,
    ]);
  });

  it("matches 2-axis Battlemap Themes, World Biomes, Category Facets, and templatesView transitions", () => {
    expect(BATTLEMAP_THEMES.some((t) => t.id === "caves_sewers")).toBe(true);
    expect(BATTLEMAP_THEMES.some((t) => t.id === "tavern_shops")).toBe(true);
    expect(WORLD_BIOMES.some((b) => b.id === "snow_alpine")).toBe(true);
    expect(CATEGORY_FACETS.object?.some((f) => f.id === "lighting")).toBe(true);
    expect(CATEGORY_FACETS.portal?.some((f) => f.id === "secret")).toBe(true);
    expect(CATEGORY_FACETS.terrain?.some((f) => f.id === "world_texture")).toBe(true);

    const sconce = makeAsset("modular-suite/props/harmony_lighting/lgt_sconce_iron.png", {
      internalPath: "props/harmony_lighting/lgt_sconce_iron.png",
      displayName: "Iron Wall Sconce",
      tags: ["lighting", "sconce", "harmony"],
    });
    const cavePool = makeAsset("modular-suite/props/subterranean_caves/sub_cave_tidepool.png", {
      internalPath: "props/subterranean_caves/sub_cave_tidepool.png",
      displayName: "Bioluminescent Tidepool",
      tags: ["subterranean", "cave", "harmony"],
    });
    const secretDoor = makeAsset("modular-suite/portals/harmony/door_secret_stone_pivot.png", {
      internalPath: "portals/harmony/door_secret_stone_pivot.png",
      displayName: "Secret Pivoting Stone Door",
      category: "portal",
      tags: ["portal", "secret", "door", "harmony"],
    });
    const snowPeak = makeAsset("world-atlas/mountains/alpine_peak.png", {
      internalPath: "mountains/alpine_peak.png",
      displayName: "Alpine Snow Peak",
      category: "symbol",
      worldGroup: "mountains",
      tags: ["world", "snow", "set_alpine_peaks"],
    });

    expect(matchesCategoryFacet(sconce, "object", "lighting")).toBe(true);
    expect(matchesBattlemapTheme(cavePool, "caves_sewers")).toBe(true);
    expect(matchesCategoryFacet(secretDoor, "portal", "secret")).toBe(true);
    expect(matchesCategoryFacet(secretDoor, "portal", "windows")).toBe(false);
    expect(matchesWorldBiome(snowPeak, "snow_alpine")).toBe(true);

    const st = useVaultStore.getState();
    st.setTemplatesView(true);
    expect(useVaultStore.getState().templatesView).toBe(true);
    st.setTemplateCategoryFilter("interiors");
    expect(useVaultStore.getState().templateCategoryFilter).toBe("interiors");
    st.setActiveCategory("wall");
    expect(useVaultStore.getState().templatesView).toBe(false);
    expect(useVaultStore.getState().activeCategory).toBe("wall");
    // Axis 2 theme cross-filters active Tool Type without wiping activeCategory!
    st.setActiveThemeId("dungeon_fortress");
    expect(useVaultStore.getState().activeCategory).toBe("wall");
    expect(useVaultStore.getState().activeThemeId).toBe("dungeon_fortress");
    st.clearDrawerFilters();
    expect(useVaultStore.getState().activeCategory).toBe("all");
    expect(useVaultStore.getState().activeThemeId).toBeNull();
  });

  it("supports multi-select range selection, batch curation, and My Collections toggle/remove", () => {
    const a1 = makeAsset("obj/a1.png");
    const a2 = makeAsset("obj/a2.png");
    const a3 = makeAsset("obj/a3.png");
    const assets = [a1, a2, a3];
    const order = assets.map((a) => a.id);

    useVaultStore.setState({
      sources: [makeSource("src-test")],
      assets,
      assetById: new Map(assets.map((a) => [a.id, a])),
      initialized: true,
      loading: false,
    });

    const st = useVaultStore.getState();
    // Ctrl-select first, then Shift-select third -> range selects all 3
    st.toggleMultiSelectAsset(a1.id, order, false);
    st.toggleMultiSelectAsset(a3.id, order, true);
    expect(useVaultStore.getState().multiSelectedIds).toEqual([a1.id, a2.id, a3.id]);

    // Batch favorite & batch tag
    st.batchToggleFavorites(useVaultStore.getState().multiSelectedIds, true);
    expect(useVaultStore.getState().assetById.get(a2.id)?.isFavorite).toBe(true);
    st.batchAddTag(useVaultStore.getState().multiSelectedIds, "Strahd");
    expect(useVaultStore.getState().assetById.get(a3.id)?.tags).toContain("strahd");

    // Create collection, batch add, and toggle remove
    const colId = st.createBiomeKit("Curse of Strahd");
    expect(colId).toBeTruthy();
    const added = st.batchAddAssetsToKit(colId!, [a1.id, a2.id]);
    expect(added).toBe(2);
    expect(useVaultStore.getState().biomeKits[0].assetIds).toEqual([a1.id, a2.id]);

    const afterToggle = st.toggleAssetInKit(colId!, a1.id);
    expect(afterToggle).toBe(false);
    expect(useVaultStore.getState().biomeKits[0].assetIds).toEqual([a2.id]);
  });
});
