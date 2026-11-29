import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_BATTLEMAP_STAMP_ASSET_ID,
  DEFAULT_WORLD_SYMBOL_ASSET_ID,
  resolveActiveStampAssetId,
  resolveToolHighlightedAssetIds,
  resolveVaultToolSyncTarget,
  resolveWallAutoFloorActiveTab,
  shouldShowWallAutoFloorTabs,
} from "@/engine/vaultToolSync";
import { useDocumentStore } from "@/store/documentStore";
import { resolvePersistedAutoSyncTool, useVaultStore } from "@/store/vaultStore";
import { equipVaultAsset } from "@/ui/vault/vaultShared";
import type { VaultAsset } from "@/types/map";

function makeAsset(
  id: string,
  category: VaultAsset["category"],
  overrides: Partial<VaultAsset> = {},
): VaultAsset {
  return {
    id,
    displayName: id.split("/").pop()?.replace(".png", "") ?? id,
    category,
    sourceId: "src-test",
    sourceName: "Test Pack",
    sourceKind: "dcpack",
    internalPath: id,
    url: `/assets/${id}`,
    thumbUrl: `/assets/${id}`,
    widthPx: 256,
    heightPx: 256,
    defaultPpi: 256,
    tags: [],
    dominantHex: "#808080",
    drawMode: "normal",
    castsShadow: true,
    isFavorite: false,
    ...overrides,
  };
}

describe("vaultToolSync — Tool to Asset Vault Auto-Sync Engine", () => {
  beforeEach(() => {
    const assets: VaultAsset[] = [
      makeAsset("objects/tavern_barrel.png", "object"),
      makeAsset("objects/ornate_table.png", "object"),
      makeAsset("terrain/berlin_wet_cobble.png", "terrain"),
      makeAsset("modular-suite/terrain/roof_slate_shingles.png", "terrain", { tags: ["roof", "slate"] }),
      makeAsset("modular-suite/terrain/water_deep_lagoon.png", "terrain", { tags: ["water"] }),
      makeAsset("core-fantasy/terrain/cavern_basalt.png", "terrain", { tags: ["cave", "stone"] }),
      makeAsset("walls/grunderzeit_brick_wall.png", "wall"),
      makeAsset("modular-suite/walls/cave_obsidian_wall.png", "wall", { tags: ["cave"] }),
      makeAsset("portals/iron_gate.png", "portal"),
      makeAsset("paths/cobble_road.png", "path"),
      makeAsset("world-atlas/mountains/snow_peak.png", "symbol", { worldGroup: "mountains" }),
    ];

    useVaultStore.setState({
      assets,
      assetById: new Map(assets.map((a) => [a.id, a])),
      initialized: true,
      loading: false,
      autoSyncTool: true,
      templatesView: false,
      inThisMapOnly: false,
      favoritesOnly: false,
      recentOnly: false,
      colorableOnly: false,
      activeKitId: null,
      activeCategory: "object",
      activeCategoryFacet: null,
      activeThemeId: null,
      activeWorldGroup: null,
      activeWorldBiomeId: null,
      selectedAssetId: DEFAULT_BATTLEMAP_STAMP_ASSET_ID,
      activeStampAssetId: DEFAULT_BATTLEMAP_STAMP_ASSET_ID,
      activeWorldSymbolAssetId: DEFAULT_WORLD_SYMBOL_ASSET_ID,
    });

    useDocumentStore.setState({
      activeTool: "select",
      toolSyncSeq: 0,
      wallAutoFillClosed: false,
      activeTerrainAssetId: "terrain/berlin_wet_cobble.png",
      activeWallAssetId: "walls/grunderzeit_brick_wall.png",
      activePortalAssetId: "portals/iron_gate.png",
      activePathAssetId: "paths/cobble_road.png",
      activeRoofAssetId: "modular-suite/terrain/roof_slate_shingles.png",
      caveFloorAssetId: "core-fantasy/terrain/cavern_basalt.png",
      caveWallAssetId: "modular-suite/walls/cave_obsidian_wall.png",
      waterTextureAssetId: "modular-suite/terrain/water_deep_lagoon.png",
      scatterAssetIds: ["objects/tavern_barrel.png", "objects/ornate_table.png"],
    });
  });

  it("maps every Battlemap tool to its exact Vault category, facet, or templates view", () => {
    expect(resolveVaultToolSyncTarget("terrain", "battlemap")).toEqual({
      kind: "category",
      category: "terrain",
      facet: null,
    });
    expect(resolveVaultToolSyncTarget("roof", "battlemap")).toEqual({
      kind: "category",
      category: "terrain",
      facet: "roof",
    });
    expect(resolveVaultToolSyncTarget("water", "battlemap")).toEqual({
      kind: "category",
      category: "terrain",
      facet: "water",
    });
    expect(resolveVaultToolSyncTarget("cave", "battlemap")).toEqual({
      kind: "category",
      category: "terrain",
      facet: "stone",
    });
    expect(resolveVaultToolSyncTarget("wall", "battlemap")).toEqual({
      kind: "category",
      category: "wall",
      facet: null,
    });
    expect(resolveVaultToolSyncTarget("portal", "battlemap")).toEqual({
      kind: "category",
      category: "portal",
      facet: null,
    });
    expect(resolveVaultToolSyncTarget("path", "battlemap")).toEqual({
      kind: "category",
      category: "path",
      facet: null,
    });
    expect(resolveVaultToolSyncTarget("stamp", "battlemap")).toEqual({
      kind: "category",
      category: "object",
      facet: null,
    });
    expect(resolveVaultToolSyncTarget("scatter", "battlemap")).toEqual({
      kind: "category",
      category: "object",
      facet: null,
    });
    expect(resolveVaultToolSyncTarget("template", "battlemap")).toEqual({ kind: "templates" });

    // Non-asset utility tools leave Vault view untouched
    expect(resolveVaultToolSyncTarget("select", "battlemap")).toEqual({ kind: "none" });
    expect(resolveVaultToolSyncTarget("light", "battlemap")).toEqual({ kind: "none" });
    expect(resolveVaultToolSyncTarget("dm_note", "battlemap")).toEqual({ kind: "none" });
    expect(resolveVaultToolSyncTarget("measure", "battlemap")).toEqual({ kind: "none" });
  });

  it("exits Templates, In This Map, Favorites, Colorable, and clears stale Roof/Water/Cave facets on applyToolSync", () => {
    const vault = useVaultStore.getState();

    // Start stuck in Templates (Prefabs) — exact user screenshot scenario
    vault.setTemplatesView(true);
    expect(useVaultStore.getState().templatesView).toBe(true);

    // Switch to Terrain -> exits Templates to Floors & Terrain
    expect(vault.applyToolSync("terrain", "battlemap")).toBe(true);
    expect(useVaultStore.getState().templatesView).toBe(false);
    expect(useVaultStore.getState().activeCategory).toBe("terrain");
    expect(useVaultStore.getState().activeCategoryFacet).toBeNull();

    // Switch to Wall -> Walls & Fences
    expect(vault.applyToolSync("wall", "battlemap")).toBe(true);
    expect(useVaultStore.getState().activeCategory).toBe("wall");

    // Switch to Roof -> Floors & Terrain + roof facet
    expect(vault.applyToolSync("roof", "battlemap")).toBe(true);
    expect(useVaultStore.getState().activeCategory).toBe("terrain");
    expect(useVaultStore.getState().activeCategoryFacet).toBe("roof");

    // Regression: switching Roof -> Terrain MUST clear the stale "roof" facet!
    expect(vault.applyToolSync("terrain", "battlemap")).toBe(true);
    expect(useVaultStore.getState().activeCategory).toBe("terrain");
    expect(useVaultStore.getState().activeCategoryFacet).toBeNull();

    // Water -> water facet, Cave -> stone facet, Scatter -> object
    expect(vault.applyToolSync("water", "battlemap")).toBe(true);
    expect(useVaultStore.getState().activeCategoryFacet).toBe("water");
    expect(vault.applyToolSync("cave", "battlemap")).toBe(true);
    expect(useVaultStore.getState().activeCategoryFacet).toBe("stone");
    expect(vault.applyToolSync("scatter", "battlemap")).toBe(true);
    expect(useVaultStore.getState().activeCategory).toBe("object");
    expect(useVaultStore.getState().activeCategoryFacet).toBeNull();

    // Preserves orthogonal Axis 2 Scene Theme while clearing conflicting Quick Views
    vault.setActiveThemeId("tavern_shops");
    vault.setInThisMapOnly(true);
    vault.setColorableOnly(true);
    expect(vault.applyToolSync("portal", "battlemap")).toBe(true);
    expect(useVaultStore.getState().activeCategory).toBe("portal");
    expect(useVaultStore.getState().inThisMapOnly).toBe(false);
    expect(useVaultStore.getState().colorableOnly).toBe(false);
    expect(useVaultStore.getState().autoSyncTool).toBe(true);
  });

  it("handles World Atlas mode transitions cleanly without wiping World groups on non-stamp tools", () => {
    const vault = useVaultStore.getState();

    // Switching from Battlemap Templates into World Atlas normalizes to World Symbols
    vault.setTemplatesView(true);
    expect(vault.applyToolSync("select", "world", { modeChanged: true })).toBe(true);
    expect(useVaultStore.getState().templatesView).toBe(false);
    expect(useVaultStore.getState().activeCategory).toBe("symbol");

    // Choosing a World Group and switching to River / Biome preserves the World Group
    vault.setActiveWorldGroup("mountains");
    expect(vault.applyToolSync("world_river", "world")).toBe(false);
    expect(useVaultStore.getState().activeWorldGroup).toBe("mountains");

    // Switching to World Stamp exits Quick Views back to symbol while preserving World Group
    vault.setFavoritesOnly(true);
    useVaultStore.setState({ activeWorldGroup: "mountains" });
    expect(vault.applyToolSync("stamp", "world")).toBe(true);
    expect(useVaultStore.getState().favoritesOnly).toBe(false);
    expect(useVaultStore.getState().activeCategory).toBe("symbol");
    expect(useVaultStore.getState().activeWorldGroup).toBe("mountains");

    // Switching tabs while already on Atlas Paper & Ocean keeps that World texture view
    useVaultStore.setState({ activeCategory: "terrain", activeCategoryFacet: "world_texture" });
    expect(vault.applyToolSync("world_theme", "world", { modeChanged: true })).toBe(false);
    expect(useVaultStore.getState().activeCategoryFacet).toBe("world_texture");
  });

  it("self-heals legacy localStorage autoSyncTool=false unless explicitly toggled by the user", () => {
    expect(resolvePersistedAutoSyncTool({})).toBe(true);
    expect(resolvePersistedAutoSyncTool({ autoSyncTool: false })).toBe(true);
    expect(resolvePersistedAutoSyncTool({ autoSyncTool: false, autoSyncExplicit: false })).toBe(true);
    expect(resolvePersistedAutoSyncTool({ autoSyncTool: false, autoSyncExplicit: true })).toBe(false);
    expect(resolvePersistedAutoSyncTool({ autoSyncTool: true, autoSyncExplicit: true })).toBe(true);
  });

  it("increments toolSyncSeq on explicit setActiveTool (even re-click) and skips on skipVaultSync", () => {
    const doc = useDocumentStore.getState();
    expect(useDocumentStore.getState().toolSyncSeq).toBe(0);

    doc.setActiveTool("terrain");
    expect(useDocumentStore.getState().toolSyncSeq).toBe(1);

    // Re-activating the same tool still bumps toolSyncSeq so user can snap back from Favorites
    doc.setActiveTool("terrain");
    expect(useDocumentStore.getState().toolSyncSeq).toBe(2);

    // Vault-originated equip skips bumping toolSyncSeq so Favorites/Collections stay put
    doc.setActiveTool("wall", { skipVaultSync: true });
    expect(useDocumentStore.getState().activeTool).toBe("wall");
    expect(useDocumentStore.getState().toolSyncSeq).toBe(2);
  });

  it("equips contextual textures on Roof, Water, and Cave without hijacking tools or overwriting Stamp prop", () => {
    const barrel = useVaultStore.getState().getAssetById("objects/tavern_barrel.png")!;
    const roofTex = useVaultStore.getState().getAssetById("modular-suite/terrain/roof_slate_shingles.png")!;
    const waterTex = useVaultStore.getState().getAssetById("modular-suite/terrain/water_deep_lagoon.png")!;
    const caveFloor = useVaultStore.getState().getAssetById("core-fantasy/terrain/cavern_basalt.png")!;
    const caveWall = useVaultStore.getState().getAssetById("modular-suite/walls/cave_obsidian_wall.png")!;
    const brickWall = useVaultStore.getState().getAssetById("walls/grunderzeit_brick_wall.png")!;

    // 1. Equip Battlemap Stamp prop first
    equipVaultAsset(barrel);
    expect(useDocumentStore.getState().activeTool).toBe("stamp");
    expect(useVaultStore.getState().activeStampAssetId).toBe(barrel.id);

    // 2. Switch to Roof, click a roof texture -> updates activeRoofAssetId & stays on Roof!
    useDocumentStore.getState().setActiveTool("roof");
    const seqAfterRoof = useDocumentStore.getState().toolSyncSeq;
    equipVaultAsset(roofTex);
    expect(useDocumentStore.getState().activeTool).toBe("roof");
    expect(useDocumentStore.getState().activeRoofAssetId).toBe(roofTex.id);
    expect(useDocumentStore.getState().toolSyncSeq).toBe(seqAfterRoof);

    // 3. Switch to Water, click a water texture -> updates waterTextureAssetId & stays on Water!
    useDocumentStore.getState().setActiveTool("water");
    equipVaultAsset(waterTex);
    expect(useDocumentStore.getState().activeTool).toBe("water");
    expect(useDocumentStore.getState().waterTextureAssetId).toBe(waterTex.id);

    // 4. Switch to Cave, click terrain & wall -> updates caveFloorAssetId & caveWallAssetId, stays on Cave!
    useDocumentStore.getState().setActiveTool("cave");
    equipVaultAsset(caveFloor);
    expect(useDocumentStore.getState().activeTool).toBe("cave");
    expect(useDocumentStore.getState().caveFloorAssetId).toBe(caveFloor.id);
    equipVaultAsset(caveWall);
    expect(useDocumentStore.getState().activeTool).toBe("cave");
    expect(useDocumentStore.getState().caveWallAssetId).toBe(caveWall.id);

    // 5. Switch to Select, click a wall -> equips Wall with skipVaultSync=true, NEVER clobbers Stamp prop!
    useDocumentStore.getState().setActiveTool("select");
    const seqBeforeWallEquip = useDocumentStore.getState().toolSyncSeq;
    equipVaultAsset(brickWall);
    expect(useDocumentStore.getState().activeTool).toBe("wall");
    expect(useDocumentStore.getState().activeWallAssetId).toBe(brickWall.id);
    expect(useDocumentStore.getState().toolSyncSeq).toBe(seqBeforeWallEquip);
    expect(resolveActiveStampAssetId(useVaultStore.getState(), "battlemap")).toBe(barrel.id);
    expect(resolveActiveStampAssetId(useVaultStore.getState(), "world")).toBe(
      DEFAULT_WORLD_SYMBOL_ASSET_ID,
    );
  });

  it("highlights the currently equipped asset(s) per tool independently", () => {
    const baseCtx = {
      docMode: "battlemap" as const,
      activeVaultCategory: "terrain" as const,
      wallAutoFillClosed: false,
      activeTerrainAssetId: "terrain/berlin_wet_cobble.png",
      activeWallAssetId: "walls/grunderzeit_brick_wall.png",
      activePortalAssetId: "portals/iron_gate.png",
      activePathAssetId: "paths/cobble_road.png",
      activeRoofAssetId: "modular-suite/terrain/roof_slate_shingles.png",
      caveFloorAssetId: "core-fantasy/terrain/cavern_basalt.png",
      caveWallAssetId: "modular-suite/walls/cave_obsidian_wall.png",
      waterTextureAssetId: "modular-suite/terrain/water_deep_lagoon.png",
      scatterAssetIds: ["objects/tavern_barrel.png", "objects/ornate_table.png"],
      activeStampAssetId: "objects/tavern_barrel.png",
      activeWorldSymbolAssetId: "world-atlas/mountains/snow_peak.png",
      selectedAssetId: "walls/grunderzeit_brick_wall.png",
    };

    expect([...resolveToolHighlightedAssetIds({ ...baseCtx, activeTool: "terrain" })]).toEqual([
      "terrain/berlin_wet_cobble.png",
    ]);
    expect([...resolveToolHighlightedAssetIds({ ...baseCtx, activeTool: "wall" })]).toEqual([
      "walls/grunderzeit_brick_wall.png",
    ]);
    expect([...resolveToolHighlightedAssetIds({ ...baseCtx, activeTool: "roof" })]).toEqual([
      "modular-suite/terrain/roof_slate_shingles.png",
    ]);
    expect([...resolveToolHighlightedAssetIds({ ...baseCtx, activeTool: "water" })]).toEqual([
      "modular-suite/terrain/water_deep_lagoon.png",
    ]);
    expect([...resolveToolHighlightedAssetIds({ ...baseCtx, activeTool: "cave" })]).toEqual([
      "core-fantasy/terrain/cavern_basalt.png",
    ]);
    expect([
      ...resolveToolHighlightedAssetIds({
        ...baseCtx,
        activeTool: "cave",
        activeVaultCategory: "wall",
      }),
    ]).toEqual(["modular-suite/walls/cave_obsidian_wall.png"]);
    expect([...resolveToolHighlightedAssetIds({ ...baseCtx, activeTool: "stamp" })]).toEqual([
      "objects/tavern_barrel.png",
    ]);
    expect([...resolveToolHighlightedAssetIds({ ...baseCtx, activeTool: "scatter" })]).toEqual([
      "objects/tavern_barrel.png",
      "objects/ornate_table.png",
    ]);
    expect([
      ...resolveToolHighlightedAssetIds({ ...baseCtx, docMode: "world", activeTool: "stamp" }),
    ]).toEqual(["world-atlas/mountains/snow_peak.png"]);
  });

  it("shows Wall + Auto-Floor contextual tabs only when Wall tool + Auto-Floor is ON in Battlemap mode", () => {
    expect(shouldShowWallAutoFloorTabs("wall", "battlemap", true)).toBe(true);
    expect(shouldShowWallAutoFloorTabs("wall", "battlemap", false)).toBe(false);
    expect(shouldShowWallAutoFloorTabs("terrain", "battlemap", true)).toBe(false);
    expect(shouldShowWallAutoFloorTabs("wall", "world", true)).toBe(false);

    const baseVault = {
      templatesView: false,
      inThisMapOnly: false,
      favoritesOnly: false,
      recentOnly: false,
      activeKitId: null as string | null,
      activeCategory: "wall" as const,
    };
    expect(resolveWallAutoFloorActiveTab(baseVault)).toBe("wall");
    expect(resolveWallAutoFloorActiveTab({ ...baseVault, activeCategory: "terrain" })).toBe("floor");
    expect(resolveWallAutoFloorActiveTab({ ...baseVault, activeCategory: "object" })).toBeNull();
    expect(resolveWallAutoFloorActiveTab({ ...baseVault, favoritesOnly: true })).toBeNull();
    expect(resolveWallAutoFloorActiveTab({ ...baseVault, templatesView: true })).toBeNull();
    expect(resolveWallAutoFloorActiveTab({ ...baseVault, inThisMapOnly: true })).toBeNull();
  });

  it("highlights activeTerrainAssetId on the Auto-Floor tab and equips floors without leaving Wall tool when Auto-Floor is ON", () => {
    const barrel = useVaultStore.getState().getAssetById("objects/tavern_barrel.png")!;
    const floorTex = useVaultStore.getState().getAssetById("core-fantasy/terrain/cavern_basalt.png")!;
    const cobbleTex = useVaultStore.getState().getAssetById("terrain/berlin_wet_cobble.png")!;

    equipVaultAsset(barrel);
    useDocumentStore.getState().setActiveTool("wall");
    useDocumentStore.getState().setBrushParams({ wallAutoFillClosed: true });

    // Dual-slot highlights for Wall + Auto-Floor ON
    const wallAutoCtx = {
      activeTool: "wall" as const,
      docMode: "battlemap" as const,
      wallAutoFillClosed: true,
      activeTerrainAssetId: "terrain/berlin_wet_cobble.png",
      activeWallAssetId: "walls/grunderzeit_brick_wall.png",
      activePortalAssetId: "portals/iron_gate.png",
      activePathAssetId: "paths/cobble_road.png",
      activeRoofAssetId: "modular-suite/terrain/roof_slate_shingles.png",
      caveFloorAssetId: "core-fantasy/terrain/cavern_basalt.png",
      caveWallAssetId: "modular-suite/walls/cave_obsidian_wall.png",
      waterTextureAssetId: "modular-suite/terrain/water_deep_lagoon.png",
      scatterAssetIds: [],
      activeStampAssetId: barrel.id,
      activeWorldSymbolAssetId: DEFAULT_WORLD_SYMBOL_ASSET_ID,
      selectedAssetId: null,
    };
    expect([
      ...resolveToolHighlightedAssetIds({ ...wallAutoCtx, activeVaultCategory: "wall" }),
    ]).toEqual(["walls/grunderzeit_brick_wall.png"]);
    expect([
      ...resolveToolHighlightedAssetIds({ ...wallAutoCtx, activeVaultCategory: "terrain" }),
    ]).toEqual(["terrain/berlin_wet_cobble.png"]);
    expect([
      ...resolveToolHighlightedAssetIds({ ...wallAutoCtx, activeVaultCategory: "all" }),
    ]).toEqual(["walls/grunderzeit_brick_wall.png", "terrain/berlin_wet_cobble.png"]);

    // Clicking a terrain tile while on Wall + Auto-Floor ON updates activeTerrainAssetId & stays on Wall!
    const seqBefore = useDocumentStore.getState().toolSyncSeq;
    equipVaultAsset(floorTex);
    expect(useDocumentStore.getState().activeTool).toBe("wall");
    expect(useDocumentStore.getState().activeTerrainAssetId).toBe(floorTex.id);
    expect(useDocumentStore.getState().recentTerrainAssetIds[0]).toBe(floorTex.id);
    expect(useDocumentStore.getState().toolSyncSeq).toBe(seqBefore);
    expect(resolveActiveStampAssetId(useVaultStore.getState(), "battlemap")).toBe(barrel.id);

    // When Auto-Floor is OFF, clicking a terrain tile still switches to Terrain tool as before
    useDocumentStore.getState().setBrushParams({ wallAutoFillClosed: false });
    equipVaultAsset(cobbleTex);
    expect(useDocumentStore.getState().activeTool).toBe("terrain");
    expect(useDocumentStore.getState().activeTerrainAssetId).toBe(cobbleTex.id);
  });

  it("auto-resets stale cross-mode Vault filter pills when switching between World and Battlemap tabs", () => {
    const vault = useVaultStore.getState();

    // Seed an isolated World-only pack alongside Battlemap packs
    const worldOnly = makeAsset("world-atlas/landmarks/ruin_keep.png", "symbol", {
      sourceId: "src-world-only",
      worldGroup: "landmarks",
      tags: ["world", "set_landmarks"],
    });
    const bmOnly = makeAsset("objects/tavern_stool.png", "object", {
      sourceId: "src-bm-only",
      tags: ["tavern"],
    });
    useVaultStore.setState({
      assets: [worldOnly, bmOnly],
      assetById: new Map([
        [worldOnly.id, worldOnly],
        [bmOnly.id, bmOnly],
      ]),
    });

    // 1. World -> Battlemap with Select tool active (previously left stale World pills stuck!)
    useVaultStore.setState({
      activeCategory: "symbol",
      activeCategoryFacet: "world_texture",
      activeWorldGroup: "landmarks",
      activeWorldBiomeId: "volcanic_dark",
      activeWorldDrawMode: "tint",
      activeWorldSet: "set_landmarks",
      activeWorldScale: "hero",
      activeSourceId: "src-world-only",
      showCrossMode: true,
    });

    expect(vault.applyToolSync("select", "battlemap", { modeChanged: true })).toBe(true);
    let st = useVaultStore.getState();
    expect(st.activeCategory).toBe("all");
    expect(st.activeCategoryFacet).toBeNull();
    expect(st.activeWorldGroup).toBeNull();
    expect(st.activeWorldBiomeId).toBeNull();
    expect(st.activeWorldDrawMode).toBe("all");
    expect(st.activeWorldSet).toBeNull();
    expect(st.activeWorldScale).toBe("all");
    expect(st.activeSourceId).toBeNull();
    expect(st.showCrossMode).toBe(false);

    // Calling resetCrossModeFilters again when already clean is a no-op (returns false)
    expect(vault.resetCrossModeFilters("battlemap")).toBe(false);

    // 2. Battlemap -> World with Battlemap Theme, Colorable, Facet, and Battlemap-only Pack active
    useVaultStore.setState({
      activeCategory: "wall",
      activeCategoryFacet: "stone",
      activeThemeId: "dungeon_fortress",
      colorableOnly: true,
      templatesView: true,
      activeSourceId: "src-bm-only",
      showCrossMode: true,
    });

    expect(vault.resetCrossModeFilters("world")).toBe(true);
    st = useVaultStore.getState();
    expect(st.activeCategory).toBe("symbol");
    expect(st.activeCategoryFacet).toBeNull();
    expect(st.activeThemeId).toBeNull();
    expect(st.colorableOnly).toBe(false);
    expect(st.templatesView).toBe(false);
    expect(st.activeSourceId).toBeNull();
    expect(st.showCrossMode).toBe(false);

    // 3. Switching into World while already on Atlas Paper & Ocean preserves world_texture while stripping stale Theme
    useVaultStore.setState({
      activeCategory: "terrain",
      activeCategoryFacet: "world_texture",
      activeThemeId: "tavern_shops",
    });
    expect(vault.applyToolSync("select", "world", { modeChanged: true })).toBe(true);
    st = useVaultStore.getState();
    expect(st.activeCategory).toBe("terrain");
    expect(st.activeCategoryFacet).toBe("world_texture");
    expect(st.activeThemeId).toBeNull();
  });
});
