import { useMemo } from "react";
import { create } from "zustand";
import { loadStarterVaultData } from "@/data/starterVault";
import { isNativeColorableAsset } from "@/engine/colorShader";
import {
  BATTLEMAP_THEMES,
  CATEGORY_FACETS,
  WORLD_BIOMES,
  getAssetSearchHaystack,
  groupVaultAssets,
  isWorldModeAsset,
  matchesBattlemapTheme,
  matchesCategoryFacet,
  matchesMapModeScope,
  matchesVaultQuery,
  matchesWorldBiome,
  matchesWorldScale,
  parseVaultQuery,
  scoreVaultQueryMatch,
  type BattlemapThemeId,
  type CrossCategoryHit,
  type ParsedVaultQuery,
  type VaultAssetGroupSection,
  type VaultGroupByMode,
  type WorldBiomeId,
  type WorldScaleFilter,
} from "@/engine/vaultTaxonomy";
import {
  DEFAULT_BATTLEMAP_STAMP_ASSET_ID,
  DEFAULT_WORLD_SYMBOL_ASSET_ID,
  resolveVaultToolSyncTarget,
} from "@/engine/vaultToolSync";
import { importWonderdraftZipBytes } from "@/engine/wonderdraftImport";
import type {
  AssetCategory,
  AssetPlacementProfile,
  BiomeKit,
  MapMode,
  ObjectTemplateCategory,
  ToolId,
  VaultAsset,
  VaultSource,
  WorldAssetGroup,
} from "@/types/map";

export {
  BATTLEMAP_THEMES,
  CATEGORY_FACETS,
  WORLD_BIOMES,
  isWorldModeAsset,
  matchesBattlemapTheme,
  matchesCategoryFacet,
  matchesMapModeScope,
  matchesWorldBiome,
  matchesWorldScale,
  type BattlemapThemeId,
  type CrossCategoryHit,
  type VaultAssetGroupSection,
  type VaultGroupByMode,
  type WorldBiomeId,
  type WorldScaleFilter,
};

export type WorldDrawModeFilter =
  | "all"
  | "normal"
  | "sample_color"
  | "tint"
  | "rgb_channels";

export type VaultSortMode =
  | "curated"
  | "most_used"
  | "harmony_first"
  | "name_asc"
  | "name_desc"
  | "favorites"
  | "recent"
  | "size_desc"
  | "size_asc"
  | "color_hue";

export const VAULT_SORT_OPTIONS: Array<{ id: VaultSortMode; label: string }> = [
  { id: "curated", label: "Smart Curated" },
  { id: "most_used", label: "Most Used on Map" },
  { id: "harmony_first", label: "Studio Harmony First" },
  { id: "name_asc", label: "Name (A → Z)" },
  { id: "name_desc", label: "Name (Z → A)" },
  { id: "favorites", label: "Favorites First" },
  { id: "recent", label: "Recently Used" },
  { id: "size_desc", label: "Size (Largest First)" },
  { id: "size_asc", label: "Size (Smallest First)" },
  { id: "color_hue", label: "Color Spectrum" },
];

export const VAULT_GROUP_BY_OPTIONS: Array<{ id: VaultGroupByMode; label: string }> = [
  { id: "none", label: "Flat Grid" },
  { id: "scene", label: "Group: Scene / Set" },
  { id: "style", label: "Group: Style" },
  { id: "pack", label: "Group: Pack" },
];

export const WORLD_ASSET_GROUPS: Array<{ id: WorldAssetGroup; label: string }> = [
  { id: "mountains", label: "Mountains & Hills" },
  { id: "trees", label: "Forests & Trees" },
  { id: "settlements", label: "Cities & Castles" },
  { id: "landmarks", label: "Ruins & POIs" },
  { id: "maritime", label: "Ships & Sea Monsters" },
  { id: "cartography", label: "Compasses & Banners" },
];

export const BATTLEMAP_CATEGORY_LABELS: Record<string, string> = {
  object: "Objects & Props",
  portal: "Doors & Windows",
  wall: "Walls & Fences",
  terrain: "Floors & Terrain",
  path: "Paths & Tracks",
};

export function formatAssetCategoryLabel(asset: Pick<VaultAsset, "category" | "worldGroup" | "tags" | "id" | "internalPath">): string {
  if (asset.category === "symbol") {
    if (asset.worldGroup) {
      const grp = WORLD_ASSET_GROUPS.find((g) => g.id === asset.worldGroup);
      if (grp) return grp.label;
    }
    return "World Symbol";
  }
  if (asset.category === "terrain" && isWorldModeAsset(asset as VaultAsset)) {
    return "Atlas Paper & Ocean";
  }
  return BATTLEMAP_CATEGORY_LABELS[asset.category] ?? asset.category;
}

export function formatVaultSourceLabel(name: string): string {
  return name
    .replace("DiceChaos_Berlin_Magipunk_Starter.dcpack", "Berlin Magi-Punk")
    .replace("DiceChaos_Core_Fantasy_CC0.dcpack", "Core Fantasy (CC0)")
    .replace("DiceChaos_Modular_Suite_CC0.dcpack", "Modular World (CC0)")
    .replace("DiceChaos_World_Atlas_CC0.dcpack", "World Atlas (CC0)")
    .replace("Dungeondraft Pack ", "DD ")
    .replace("Wonderdraft Premium ", "WD ")
    .replace(/\s+1\.0$/, "");
}

// ---------------------------------------------------------------------------
// localStorage Persistence Layer for User Curation & Vault UI Preferences
// ---------------------------------------------------------------------------

export const VAULT_USER_STATE_KEY = "dc_vault_user_state_v1";

interface PersistedVaultUserState {
  favoriteOverrides: Record<string, boolean>;
  customTagsAdded: Record<string, string[]>;
  customTagsRemoved: Record<string, string[]>;
  placementOverrides?: Record<string, Partial<AssetPlacementProfile>>;
  userCollections: BiomeKit[];
  recentAssetIds?: string[];
  autoSyncTool?: boolean;
  /** True only when the user explicitly clicked the Sync toggle button (heals legacy silent kill-switches). */
  autoSyncExplicit?: boolean;
  drawerHeightPx?: number;
  drawerTileSize?: "sm" | "md" | "lg";
  groupBy?: VaultGroupByMode;
  railCollapsed?: boolean;
  sortMode?: VaultSortMode;
}

/**
 * Resolves persisted autoSyncTool preference while healing legacy saved states where
 * clicking Quick Views / Categories silently disabled autoSyncTool behind the user's back.
 */
export function resolvePersistedAutoSyncTool(
  persisted: Pick<PersistedVaultUserState, "autoSyncTool" | "autoSyncExplicit">,
): boolean {
  if (persisted.autoSyncExplicit === true) {
    return persisted.autoSyncTool ?? true;
  }
  return true;
}

const DEFAULT_RECENT_ASSET_IDS = [
  "objects/magipunk_funicular_interior.png",
  "objects/aether_core_dynamo.png",
  "objects/wood_interior_stairs.png",
  "objects/brass_spiral_staircase.png",
  "objects/ornate_persian_carpet.png",
  "objects/berlin_litfass_kiosk.png",
];

function loadPersistedVaultUserState(): PersistedVaultUserState {
  const empty: PersistedVaultUserState = {
    favoriteOverrides: {},
    customTagsAdded: {},
    customTagsRemoved: {},
    placementOverrides: {},
    userCollections: [],
  };
  try {
    if (typeof localStorage === "undefined") return empty;
    const raw = localStorage.getItem(VAULT_USER_STATE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedVaultUserState>;
    return {
      favoriteOverrides:
        parsed.favoriteOverrides && typeof parsed.favoriteOverrides === "object"
          ? parsed.favoriteOverrides
          : {},
      customTagsAdded:
        parsed.customTagsAdded && typeof parsed.customTagsAdded === "object"
          ? parsed.customTagsAdded
          : {},
      customTagsRemoved:
        parsed.customTagsRemoved && typeof parsed.customTagsRemoved === "object"
          ? parsed.customTagsRemoved
          : {},
      placementOverrides:
        parsed.placementOverrides && typeof parsed.placementOverrides === "object"
          ? parsed.placementOverrides
          : {},
      userCollections: Array.isArray(parsed.userCollections)
        ? parsed.userCollections.filter(
            (k): k is BiomeKit =>
              Boolean(k && typeof k.id === "string" && typeof k.name === "string" && Array.isArray(k.assetIds)),
          )
        : [],
      recentAssetIds: Array.isArray(parsed.recentAssetIds) ? parsed.recentAssetIds : undefined,
      autoSyncTool: typeof parsed.autoSyncTool === "boolean" ? parsed.autoSyncTool : undefined,
      autoSyncExplicit:
        typeof parsed.autoSyncExplicit === "boolean" ? parsed.autoSyncExplicit : undefined,
      drawerHeightPx: typeof parsed.drawerHeightPx === "number" ? parsed.drawerHeightPx : undefined,
      drawerTileSize:
        parsed.drawerTileSize === "sm" || parsed.drawerTileSize === "md" || parsed.drawerTileSize === "lg"
          ? parsed.drawerTileSize
          : undefined,
      groupBy:
        parsed.groupBy === "none" ||
        parsed.groupBy === "scene" ||
        parsed.groupBy === "style" ||
        parsed.groupBy === "pack"
          ? parsed.groupBy
          : undefined,
      railCollapsed: typeof parsed.railCollapsed === "boolean" ? parsed.railCollapsed : undefined,
      sortMode: typeof parsed.sortMode === "string" ? (parsed.sortMode as VaultSortMode) : undefined,
    };
  } catch {
    return empty;
  }
}

function writePersistedVaultUserState(state: PersistedVaultUserState): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(VAULT_USER_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore private-browsing / storage quota failures cleanly
  }
}

function applyPersistedOverridesToAssets(
  assets: VaultAsset[],
  persisted: PersistedVaultUserState,
): VaultAsset[] {
  const favs = persisted.favoriteOverrides;
  const added = persisted.customTagsAdded;
  const removed = persisted.customTagsRemoved;
  const placements = persisted.placementOverrides ?? {};
  if (
    Object.keys(favs).length === 0 &&
    Object.keys(added).length === 0 &&
    Object.keys(removed).length === 0 &&
    Object.keys(placements).length === 0
  ) {
    return assets;
  }
  return assets.map((a) => {
    const hasFav = Object.prototype.hasOwnProperty.call(favs, a.id);
    const addList = added[a.id];
    const remList = removed[a.id];
    const plOv = placements[a.id];
    if (!hasFav && !addList && !remList && !plOv) return a;
    let nextTags = a.tags;
    if (addList || remList) {
      const remSet = new Set(remList ?? []);
      nextTags = a.tags.filter((t) => !remSet.has(t));
      for (const t of addList ?? []) {
        if (!nextTags.includes(t)) nextTags.push(t);
      }
    }
    return {
      ...a,
      isFavorite: hasFav ? Boolean(favs[a.id]) : a.isFavorite,
      tags: nextTags,
      placement: plOv ? { ...(a.placement ?? {}), ...plOv } : a.placement,
    };
  });
}

// ---------------------------------------------------------------------------
// Sorting & Color Utilities
// ---------------------------------------------------------------------------

const hueSortKeyCache = new WeakMap<VaultAsset, number>();

function getHarmonyPriority(asset: VaultAsset): number {
  const id = asset.id.toLowerCase();
  if (id.includes("subterranean_caves/")) return 5;
  if (id.includes("harmony_lighting/")) return 5;
  if (id.includes("stairs_architectural/")) return 5;
  if (id.includes("/harmony/") || asset.tags.includes("harmony")) return 4;
  if (
    id.includes("ice_cream_train/") ||
    id.includes("messy_apartment/") ||
    id.includes("neighborhood_park/") ||
    id.includes("district_streets/") ||
    id.includes("sovereign_temple/") ||
    id.includes("sovereign_college/") ||
    id.includes("bramblebrook_farm/") ||
    id.includes("dryad_forest/") ||
    id.includes("sunspire_oasis/") ||
    id.includes("harvest_nightmare/") ||
    id.includes("municipal_sewers/") ||
    id.includes("kiez_bierhalle_locksmith/") ||
    id.includes("aged_streetcar_line/") ||
    id.includes("tram_rotunda/") ||
    id.includes("bookshop_antiquariat/") ||
    id.includes("renovation_shops/") ||
    asset.tags.includes("ttrpg_500") ||
    asset.tags.includes("ttrpg_500_w2")
  ) {
    return 4;
  }
  if (asset.sourceKind === "dcpack") return 2;
  return 1;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{3,6}$/.test(clean)) return [128, 128, 128];
  const num = parseInt(
    clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.slice(0, 6),
    16,
  );
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function getHueSortKey(asset: VaultAsset): number {
  const cached = hueSortKeyCache.get(asset);
  if (cached !== undefined) return cached;
  const [r0, g0, b0] = hexToRgb(asset.dominantHex || "#808080");
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const sat = max === 0 ? 0 : d / max;
  let key: number;
  if (sat < 0.14) {
    key = 400 + (1 - (r * 0.299 + g * 0.587 + b * 0.114)) * 100;
  } else {
    let h = 0;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
    key = h;
  }
  hueSortKeyCache.set(asset, key);
  return key;
}

function buildAssetIndex(assets: VaultAsset[]): Map<string, VaultAsset> {
  const m = new Map<string, VaultAsset>();
  for (let i = 0; i < assets.length; i++) {
    m.set(assets[i].id, assets[i]);
  }
  return m;
}

function applyVaultSort(
  list: VaultAsset[],
  sortMode: VaultSortMode,
  recentOnly: boolean,
  inThisMapOnly: boolean,
  recentAssetIds: string[],
  parsedQuery: ParsedVaultQuery,
  mapUsedCounts?: Map<string, number>,
): VaultAsset[] {
  if (recentOnly) {
    const order = new Map(recentAssetIds.map((id, i) => [id, i]));
    return [...list].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  }
  if (inThisMapOnly && sortMode === "curated" && !parsedQuery.hasQuery && mapUsedCounts) {
    return [...list].sort(
      (a, b) =>
        (mapUsedCounts.get(b.id) ?? 0) - (mapUsedCounts.get(a.id) ?? 0) ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  if (sortMode === "most_used" && mapUsedCounts) {
    return [...list].sort(
      (a, b) =>
        (mapUsedCounts.get(b.id) ?? 0) - (mapUsedCounts.get(a.id) ?? 0) ||
        Number(b.isFavorite) - Number(a.isFavorite) ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  if (sortMode === "curated") {
    if (!parsedQuery.hasQuery) return list;
    return [...list].sort(
      (a, b) =>
        scoreVaultQueryMatch(b, parsedQuery, getHarmonyPriority(b)) -
          scoreVaultQueryMatch(a, parsedQuery, getHarmonyPriority(a)) ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  if (sortMode === "harmony_first") {
    return [...list].sort(
      (a, b) =>
        getHarmonyPriority(b) - getHarmonyPriority(a) ||
        Number(b.isFavorite) - Number(a.isFavorite) ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  if (sortMode === "name_asc") {
    return [...list].sort((a, b) => a.displayName.localeCompare(b.displayName));
  }
  if (sortMode === "name_desc") {
    return [...list].sort((a, b) => b.displayName.localeCompare(a.displayName));
  }
  if (sortMode === "favorites") {
    return [...list].sort(
      (a, b) =>
        Number(b.isFavorite) - Number(a.isFavorite) ||
        getHarmonyPriority(b) - getHarmonyPriority(a) ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  if (sortMode === "recent") {
    const order = new Map(recentAssetIds.map((id, i) => [id, i]));
    return [...list].sort(
      (a, b) =>
        (order.get(a.id) ?? 9999) - (order.get(b.id) ?? 9999) ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  if (sortMode === "size_desc") {
    return [...list].sort(
      (a, b) =>
        b.widthPx * b.heightPx - a.widthPx * a.heightPx ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  if (sortMode === "size_asc") {
    return [...list].sort(
      (a, b) =>
        a.widthPx * a.heightPx - b.widthPx * b.heightPx ||
        a.displayName.localeCompare(b.displayName),
    );
  }
  if (sortMode === "color_hue") {
    return [...list].sort(
      (a, b) => getHueSortKey(a) - getHueSortKey(b) || a.displayName.localeCompare(b.displayName),
    );
  }
  return list;
}

// ---------------------------------------------------------------------------
// Store Interface & Implementation
// ---------------------------------------------------------------------------

export interface VaultFilteredViewResult {
  assets: VaultAsset[];
  groups: VaultAssetGroupSection[];
  crossCategoryHits: CrossCategoryHit[];
  isFallbackExpanded: boolean;
  modeTotalCount: number;
}

interface VaultStoreState {
  initialized: boolean;
  loading: boolean;
  sources: VaultSource[];
  assets: VaultAsset[];
  assetById: Map<string, VaultAsset>;
  /** User-owned persistent "My Collections" (named biomeKits for backward compatibility) */
  biomeKits: BiomeKit[];

  // Filters & Sorting (2-Axis Architecture)
  searchQuery: string;
  sortMode: VaultSortMode;
  groupBy: VaultGroupByMode;
  templatesView: boolean;
  templateCategoryFilter: "all" | ObjectTemplateCategory;

  // Axis 1: Tool Type / World Group
  activeCategory: AssetCategory;
  activeWorldGroup: WorldAssetGroup | null;

  // Axis 2: Cross-Cutting Scene Theme (Battlemap) / Region Biome (World)
  activeThemeId: BattlemapThemeId | null;
  activeWorldBiomeId: WorldBiomeId | null;

  // Refinement Bar Facets
  activeCategoryFacet: string | null;
  activeWorldDrawMode: WorldDrawModeFilter;
  activeWorldSet: string | null;
  activeWorldScale: WorldScaleFilter;

  // Quick Views & Scoping
  inThisMapOnly: boolean;
  showCrossMode: boolean;
  activeSourceId: string | null;
  activeKitId: string | null;
  activeTags: string[];
  favoritesOnly: boolean;
  recentOnly: boolean;
  recentAssetIds: string[];
  colorableOnly: boolean;
  colorFilterHex: string | null;
  thumbnailSizePx: number;

  // Drawer & Multi-Select UX
  autoSyncTool: boolean;
  drawerHeightPx: number;
  drawerTileSize: "sm" | "md" | "lg";
  railCollapsed: boolean;
  collapsedTreeSections: Record<string, boolean>;
  selectedAssetId: string | null;
  /** Independent Battlemap Stamp prop selection (never overwritten by Wall/Terrain/Portal picks) */
  activeStampAssetId: string;
  /** Independent World Atlas Symbol selection (never overwritten by Battlemap asset picks) */
  activeWorldSymbolAssetId: string;
  multiSelectedIds: string[];
  lastClickedAssetId: string | null;
  quickLookAssetId: string | null;

  // Actions
  initVault: () => Promise<void>;
  setSearchQuery: (q: string) => void;
  setSortMode: (mode: VaultSortMode) => void;
  setGroupBy: (mode: VaultGroupByMode) => void;
  setTemplatesView: (active: boolean) => void;
  setTemplateCategoryFilter: (cat: "all" | ObjectTemplateCategory) => void;
  setActiveCategory: (cat: AssetCategory) => void;
  setActiveCategoryFacet: (facetId: string | null) => void;
  setActiveThemeId: (themeId: BattlemapThemeId | null) => void;
  setActiveWorldGroup: (group: WorldAssetGroup | null) => void;
  setActiveWorldBiomeId: (biomeId: WorldBiomeId | null) => void;
  setActiveWorldDrawMode: (mode: WorldDrawModeFilter) => void;
  setActiveWorldSet: (setTag: string | null) => void;
  setActiveWorldScale: (scale: WorldScaleFilter) => void;
  setInThisMapOnly: (inMap: boolean) => void;
  setShowCrossMode: (show: boolean) => void;
  setActiveSourceId: (id: string | null) => void;
  setActiveKitId: (id: string | null) => void;
  toggleTagFilter: (tag: string) => void;
  setFavoritesOnly: (fav: boolean) => void;
  setRecentOnly: (rec: boolean) => void;
  setAutoSyncTool: (sync: boolean) => void;
  resetCrossModeFilters: (docMode: MapMode) => boolean;
  applyToolSync: (tool: ToolId, docMode: MapMode, opts?: { modeChanged?: boolean }) => boolean;
  setDrawerHeightPx: (px: number) => void;
  setDrawerTileSize: (sz: "sm" | "md" | "lg") => void;
  setRailCollapsed: (collapsed: boolean) => void;
  toggleTreeSection: (sectionKey: string) => void;
  setColorableOnly: (col: boolean) => void;
  setColorFilterHex: (hex: string | null) => void;
  setThumbnailSizePx: (px: number) => void;
  setSelectedAssetId: (id: string | null) => void;
  setActiveStampAssetId: (id: string) => void;
  setActiveWorldSymbolAssetId: (id: string) => void;
  recordRecentAsset: (id: string) => void;
  clearDrawerFilters: () => void;

  // Multi-select & Quick-Look
  toggleMultiSelectAsset: (assetId: string, orderedIds?: string[], shiftKey?: boolean) => void;
  clearMultiSelect: () => void;
  setQuickLookAssetId: (id: string | null) => void;

  // Curation & Persistence Actions
  placementOverrides: Record<string, Partial<AssetPlacementProfile>>;
  setAssetPlacementOverride: (assetId: string, partial: Partial<AssetPlacementProfile>) => void;
  clearAssetPlacementOverride: (assetId: string) => void;
  toggleFavoriteAsset: (assetId: string) => void;
  batchToggleFavorites: (assetIds: string[], forceValue?: boolean) => void;
  addTagToAsset: (assetId: string, tag: string) => void;
  removeTagFromAsset: (assetId: string, tag: string) => void;
  batchAddTag: (assetIds: string[], tag: string) => void;
  toggleSourceEnabled: (sourceId: string) => void;
  removeSource: (sourceId: string) => void;
  createBiomeKit: (name: string, accentHex?: string) => string | null;
  renameBiomeKit: (kitId: string, name: string) => void;
  deleteBiomeKit: (kitId: string) => void;
  addAssetToKit: (kitId: string, assetId: string) => void;
  removeAssetFromKit: (kitId: string, assetId: string) => void;
  toggleAssetInKit: (kitId: string, assetId: string) => boolean;
  batchAddAssetsToKit: (kitId: string, assetIds: string[]) => number;

  ingestLocalFiles: (files: FileList | File[]) => Promise<number>;
  importWonderdraftPack: (file: File) => Promise<{ name: string; count: number }>;

  getFilteredAssets: (opts?: { docMode?: MapMode; mapUsedCounts?: Map<string, number> }) => VaultAsset[];
  getAssetById: (id: string) => VaultAsset | undefined;
}

const initialPersisted = loadPersistedVaultUserState();

function persistSnapshot(
  updater: (prev: PersistedVaultUserState) => PersistedVaultUserState,
): void {
  const cur = loadPersistedVaultUserState();
  writePersistedVaultUserState(updater(cur));
}

export const useVaultStore = create<VaultStoreState>((set, get) => ({
  initialized: false,
  loading: false,
  sources: [],
  assets: [],
  assetById: new Map<string, VaultAsset>(),
  biomeKits: initialPersisted.userCollections,
  placementOverrides: initialPersisted.placementOverrides ?? {},

  searchQuery: "",
  sortMode: initialPersisted.sortMode ?? "curated",
  groupBy: initialPersisted.groupBy ?? "none",
  templatesView: false,
  templateCategoryFilter: "all",

  activeCategory: "object",
  activeWorldGroup: null,
  activeThemeId: null,
  activeWorldBiomeId: null,

  activeCategoryFacet: null,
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
  recentAssetIds: initialPersisted.recentAssetIds ?? DEFAULT_RECENT_ASSET_IDS,
  colorableOnly: false,
  colorFilterHex: null,
  thumbnailSizePx: 112,

  autoSyncTool: resolvePersistedAutoSyncTool(initialPersisted),
  drawerHeightPx: initialPersisted.drawerHeightPx ?? 264,
  drawerTileSize: initialPersisted.drawerTileSize ?? "md",
  railCollapsed: initialPersisted.railCollapsed ?? false,
  collapsedTreeSections: {
    packs: true,
    collections: false,
    themes: false,
    biomes: false,
  },

  selectedAssetId: DEFAULT_BATTLEMAP_STAMP_ASSET_ID,
  activeStampAssetId: DEFAULT_BATTLEMAP_STAMP_ASSET_ID,
  activeWorldSymbolAssetId: DEFAULT_WORLD_SYMBOL_ASSET_ID,
  multiSelectedIds: [],
  lastClickedAssetId: null,
  quickLookAssetId: null,

  initVault: async () => {
    if (get().initialized || get().loading) return;
    set({ loading: true });
    try {
      const data = await loadStarterVaultData();
      const persisted = loadPersistedVaultUserState();
      const hydratedAssets = applyPersistedOverridesToAssets(data.assets, persisted);
      const hasExternalPack = data.sources.some((s) => s.kind !== "dcpack");
      set((s) => ({
        sources: data.sources,
        assets: hydratedAssets,
        assetById: buildAssetIndex(hydratedAssets),
        biomeKits: persisted.userCollections.length > 0 ? persisted.userCollections : s.biomeKits,
        collapsedTreeSections: {
          ...s.collapsedTreeSections,
          packs: !hasExternalPack,
        },
        initialized: true,
        loading: false,
      }));
    } catch (err) {
      console.error("Failed initializing starter asset vault:", err);
      set({ loading: false, initialized: true });
    }
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSortMode: (sortMode) => {
    set({ sortMode });
    persistSnapshot((p) => ({ ...p, sortMode }));
  },
  setGroupBy: (groupBy) => {
    set({ groupBy });
    persistSnapshot((p) => ({ ...p, groupBy }));
  },

  setTemplatesView: (templatesView) =>
    set(
      templatesView
        ? {
            templatesView: true,
            inThisMapOnly: false,
            favoritesOnly: false,
            recentOnly: false,
            activeKitId: null,
            activeCategoryFacet: null,
            multiSelectedIds: [],
          }
        : { templatesView: false },
    ),

  setTemplateCategoryFilter: (templateCategoryFilter) =>
    set({ templateCategoryFilter, templatesView: true }),

  setActiveCategory: (activeCategory) =>
    set((s) => ({
      templatesView: false,
      inThisMapOnly: false,
      activeCategory,
      activeCategoryFacet: s.activeCategory === activeCategory ? s.activeCategoryFacet : null,
      activeWorldGroup: activeCategory === "symbol" || activeCategory === "all" ? s.activeWorldGroup : null,
      activeWorldBiomeId: activeCategory === "symbol" || activeCategory === "all" ? s.activeWorldBiomeId : null,
      activeWorldDrawMode:
        activeCategory === "symbol" || activeCategory === "all" ? s.activeWorldDrawMode : "all",
      activeWorldSet:
        activeCategory === "symbol" || activeCategory === "all" ? s.activeWorldSet : null,
      activeWorldScale:
        activeCategory === "symbol" || activeCategory === "all" ? s.activeWorldScale : "all",
      favoritesOnly: false,
      recentOnly: false,
      activeKitId: null,
      multiSelectedIds: [],
    })),

  setActiveCategoryFacet: (activeCategoryFacet) =>
    set({
      templatesView: false,
      activeCategoryFacet,
      favoritesOnly: false,
      recentOnly: false,
      activeKitId: null,
    }),

  // Axis 2 (Battlemap): Cross-cuts Walls, Doors, Floors, Paths, and Props cleanly!
  setActiveThemeId: (activeThemeId) =>
    set((s) => ({
      templatesView: false,
      activeThemeId,
      activeCategory: s.activeCategory === "symbol" ? "all" : s.activeCategory,
      activeWorldGroup: null,
      activeWorldBiomeId: null,
      activeWorldDrawMode: "all",
      activeWorldSet: null,
      activeWorldScale: "all",
      favoritesOnly: false,
      recentOnly: false,
      activeKitId: null,
      inThisMapOnly: false,
    })),

  setActiveWorldGroup: (activeWorldGroup) =>
    set({
      templatesView: false,
      inThisMapOnly: false,
      activeThemeId: null,
      colorableOnly: false,
      activeWorldGroup,
      activeWorldSet: null,
      activeCategoryFacet: null,
      activeCategory: "symbol",
      favoritesOnly: false,
      recentOnly: false,
      activeKitId: null,
      multiSelectedIds: [],
    }),

  // Axis 2 (World): Cross-cuts Mountains, Trees, Settlements, Landmarks, and Maritime!
  setActiveWorldBiomeId: (activeWorldBiomeId) =>
    set((s) => ({
      templatesView: false,
      activeThemeId: null,
      colorableOnly: false,
      activeWorldBiomeId,
      activeCategory: s.activeCategory === "symbol" || s.activeCategory === "all" ? s.activeCategory : "symbol",
      favoritesOnly: false,
      recentOnly: false,
      activeKitId: null,
      inThisMapOnly: false,
    })),

  setActiveWorldDrawMode: (activeWorldDrawMode) => set({ activeWorldDrawMode, templatesView: false }),

  setActiveWorldSet: (activeWorldSet) =>
    set({
      templatesView: false,
      activeThemeId: null,
      colorableOnly: false,
      activeWorldSet,
      activeCategory: "symbol",
      favoritesOnly: false,
      recentOnly: false,
      activeKitId: null,
    }),

  setActiveWorldScale: (activeWorldScale) => set({ activeWorldScale, templatesView: false }),

  setInThisMapOnly: (inThisMapOnly) =>
    set({
      templatesView: false,
      inThisMapOnly,
      favoritesOnly: false,
      recentOnly: false,
      activeKitId: null,
      ...(inThisMapOnly
        ? {
            activeCategory: "all" as AssetCategory,
            activeCategoryFacet: null,
            activeThemeId: null,
            activeWorldGroup: null,
            activeWorldBiomeId: null,
            activeWorldSet: null,
          }
        : {}),
    }),

  setShowCrossMode: (showCrossMode) => set({ showCrossMode }),

  setActiveSourceId: (activeSourceId) =>
    set({ activeSourceId, activeKitId: null, templatesView: false }),

  setActiveKitId: (activeKitId) =>
    set({
      templatesView: false,
      activeKitId,
      inThisMapOnly: false,
      activeSourceId: null,
      activeThemeId: null,
      activeWorldBiomeId: null,
      activeCategoryFacet: null,
      favoritesOnly: false,
      recentOnly: false,
      ...(activeKitId ? { activeCategory: "all" as AssetCategory } : {}),
    }),

  toggleTagFilter: (tag) =>
    set((s) => ({
      templatesView: false,
      activeTags: s.activeTags.includes(tag)
        ? s.activeTags.filter((t) => t !== tag)
        : [...s.activeTags, tag],
    })),

  setFavoritesOnly: (favoritesOnly) =>
    set({
      templatesView: false,
      favoritesOnly,
      recentOnly: false,
      inThisMapOnly: false,
      activeKitId: null,
      activeCategoryFacet: null,
      ...(favoritesOnly ? { activeCategory: "all" as AssetCategory, activeThemeId: null, activeWorldGroup: null, activeWorldBiomeId: null } : {}),
    }),

  setRecentOnly: (recentOnly) =>
    set({
      templatesView: false,
      recentOnly,
      favoritesOnly: false,
      inThisMapOnly: false,
      activeKitId: null,
      activeCategoryFacet: null,
      ...(recentOnly ? { activeCategory: "all" as AssetCategory, activeThemeId: null, activeWorldGroup: null, activeWorldBiomeId: null } : {}),
    }),

  setAutoSyncTool: (autoSyncTool) => {
    set({ autoSyncTool });
    persistSnapshot((p) => ({ ...p, autoSyncTool, autoSyncExplicit: true }));
  },

  resetCrossModeFilters: (docMode) => {
    const s = get();
    const patch: Partial<VaultStoreState> = {};

    // Clear pack filter if the selected pack contains zero assets for the newly active map mode
    if (
      s.activeSourceId &&
      s.assets.length > 0 &&
      !s.assets.some((a) => a.sourceId === s.activeSourceId && matchesMapModeScope(a, docMode, false))
    ) {
      patch.activeSourceId = null;
    }

    if (docMode === "battlemap") {
      if (s.activeWorldGroup !== null) patch.activeWorldGroup = null;
      if (s.activeWorldBiomeId !== null) patch.activeWorldBiomeId = null;
      if (s.activeWorldDrawMode !== "all") patch.activeWorldDrawMode = "all";
      if (s.activeWorldSet !== null) patch.activeWorldSet = null;
      if (s.activeWorldScale !== "all") patch.activeWorldScale = "all";
      if (s.showCrossMode) patch.showCrossMode = false;
      if (s.activeCategory === "symbol") {
        patch.activeCategory = "all";
        if (s.activeCategoryFacet !== null) patch.activeCategoryFacet = null;
      } else if (s.activeCategoryFacet === "world_texture") {
        patch.activeCategoryFacet = null;
      }
    } else {
      if (s.activeThemeId !== null) patch.activeThemeId = null;
      if (s.colorableOnly) patch.colorableOnly = false;
      if (s.templatesView) patch.templatesView = false;
      if (s.showCrossMode) patch.showCrossMode = false;
      const isWorldTexture = s.activeCategory === "terrain" && s.activeCategoryFacet === "world_texture";
      if (s.activeCategory !== "all" && s.activeCategory !== "symbol" && !isWorldTexture) {
        patch.activeCategory = "symbol";
        if (s.activeCategoryFacet !== null) patch.activeCategoryFacet = null;
      } else if (s.activeCategoryFacet !== null && !isWorldTexture) {
        patch.activeCategoryFacet = null;
      }
    }

    if (Object.keys(patch).length === 0) return false;
    set(patch);
    return true;
  },

  applyToolSync: (tool, docMode, opts) => {
    const cur = get();
    const wasWorldFriendly =
      Boolean(opts?.modeChanged) &&
      docMode === "world" &&
      !cur.templatesView &&
      (cur.activeCategory === "symbol" ||
        (cur.activeCategory === "terrain" && cur.activeCategoryFacet === "world_texture") ||
        cur.activeCategory === "all");

    const resetChanged = opts?.modeChanged ? cur.resetCrossModeFilters(docMode) : false;

    if (wasWorldFriendly) {
      return resetChanged;
    }

    const target = resolveVaultToolSyncTarget(tool, docMode, opts);
    if (target.kind === "none") return resetChanged;

    if (target.kind === "templates") {
      set({
        templatesView: true,
        inThisMapOnly: false,
        favoritesOnly: false,
        recentOnly: false,
        colorableOnly: false,
        activeKitId: null,
        activeCategoryFacet: null,
        multiSelectedIds: [],
      });
      return true;
    }

    const keepWorld =
      Boolean(target.preserveWorldSubfilters) ||
      target.category === "symbol" ||
      target.category === "all";

    set((s) => ({
      templatesView: false,
      inThisMapOnly: false,
      favoritesOnly: false,
      recentOnly: false,
      colorableOnly: false,
      activeKitId: null,
      activeCategory: target.category,
      activeCategoryFacet: target.facet,
      activeThemeId: docMode === "world" ? null : s.activeThemeId,
      activeWorldGroup: keepWorld ? s.activeWorldGroup : null,
      activeWorldBiomeId: keepWorld ? s.activeWorldBiomeId : null,
      activeWorldDrawMode: keepWorld ? s.activeWorldDrawMode : "all",
      activeWorldSet: keepWorld ? s.activeWorldSet : null,
      activeWorldScale: keepWorld ? s.activeWorldScale : "all",
      multiSelectedIds: [],
    }));
    return true;
  },

  setDrawerHeightPx: (px) => {
    const clamped = Math.max(176, Math.min(500, Math.round(px)));
    set({ drawerHeightPx: clamped });
    persistSnapshot((p) => ({ ...p, drawerHeightPx: clamped }));
  },

  setDrawerTileSize: (drawerTileSize) => {
    set({ drawerTileSize });
    persistSnapshot((p) => ({ ...p, drawerTileSize }));
  },

  setRailCollapsed: (railCollapsed) => {
    set({ railCollapsed });
    persistSnapshot((p) => ({ ...p, railCollapsed }));
  },

  toggleTreeSection: (sectionKey) =>
    set((s) => ({
      collapsedTreeSections: {
        ...s.collapsedTreeSections,
        [sectionKey]: !s.collapsedTreeSections[sectionKey],
      },
    })),

  setColorableOnly: (colorableOnly) => set({ colorableOnly, templatesView: false }),
  setColorFilterHex: (colorFilterHex) => set({ colorFilterHex, templatesView: false }),
  setThumbnailSizePx: (thumbnailSizePx) => set({ thumbnailSizePx }),

  setSelectedAssetId: (selectedAssetId) => {
    set((s) => {
      const nextRecent = selectedAssetId
        ? [selectedAssetId, ...s.recentAssetIds.filter((x) => x !== selectedAssetId)].slice(0, 32)
        : s.recentAssetIds;
      persistSnapshot((p) => ({ ...p, recentAssetIds: nextRecent }));
      let nextStampId = s.activeStampAssetId;
      let nextWorldSymId = s.activeWorldSymbolAssetId;
      if (selectedAssetId) {
        const found = s.assetById.get(selectedAssetId);
        if (found) {
          if (found.category === "object") nextStampId = selectedAssetId;
          else if (found.category === "symbol") nextWorldSymId = selectedAssetId;
        } else if (selectedAssetId.includes("world-atlas/")) {
          nextWorldSymId = selectedAssetId;
        } else if (
          selectedAssetId.startsWith("objects/") ||
          selectedAssetId.includes("/props/")
        ) {
          nextStampId = selectedAssetId;
        }
      }
      return {
        selectedAssetId,
        activeStampAssetId: nextStampId,
        activeWorldSymbolAssetId: nextWorldSymId,
        lastClickedAssetId: selectedAssetId ?? s.lastClickedAssetId,
        recentAssetIds: nextRecent,
      };
    });
  },

  setActiveStampAssetId: (activeStampAssetId) => {
    set((s) => {
      const nextRecent = [
        activeStampAssetId,
        ...s.recentAssetIds.filter((x) => x !== activeStampAssetId),
      ].slice(0, 32);
      persistSnapshot((p) => ({ ...p, recentAssetIds: nextRecent }));
      return {
        activeStampAssetId,
        selectedAssetId: activeStampAssetId,
        lastClickedAssetId: activeStampAssetId,
        recentAssetIds: nextRecent,
      };
    });
  },

  setActiveWorldSymbolAssetId: (activeWorldSymbolAssetId) => {
    set((s) => {
      const nextRecent = [
        activeWorldSymbolAssetId,
        ...s.recentAssetIds.filter((x) => x !== activeWorldSymbolAssetId),
      ].slice(0, 32);
      persistSnapshot((p) => ({ ...p, recentAssetIds: nextRecent }));
      return {
        activeWorldSymbolAssetId,
        selectedAssetId: activeWorldSymbolAssetId,
        lastClickedAssetId: activeWorldSymbolAssetId,
        recentAssetIds: nextRecent,
      };
    });
  },

  recordRecentAsset: (id) => {
    set((s) => {
      const nextRecent = [id, ...s.recentAssetIds.filter((x) => x !== id)].slice(0, 32);
      persistSnapshot((p) => ({ ...p, recentAssetIds: nextRecent }));
      return { recentAssetIds: nextRecent };
    });
  },

  clearDrawerFilters: () =>
    set({
      searchQuery: "",
      templatesView: false,
      templateCategoryFilter: "all",
      activeCategory: "all",
      activeCategoryFacet: null,
      activeThemeId: null,
      activeWorldGroup: null,
      activeWorldBiomeId: null,
      activeWorldDrawMode: "all",
      activeWorldSet: null,
      activeWorldScale: "all",
      inThisMapOnly: false,
      activeKitId: null,
      activeSourceId: null,
      activeTags: [],
      favoritesOnly: false,
      recentOnly: false,
      colorableOnly: false,
      colorFilterHex: null,
      multiSelectedIds: [],
    }),

  toggleMultiSelectAsset: (assetId, orderedIds, shiftKey) =>
    set((s) => {
      if (shiftKey && orderedIds && orderedIds.length > 0 && s.lastClickedAssetId) {
        const a = orderedIds.indexOf(s.lastClickedAssetId);
        const b = orderedIds.indexOf(assetId);
        if (a >= 0 && b >= 0) {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          const range = orderedIds.slice(lo, hi + 1);
          const merged = Array.from(new Set([...s.multiSelectedIds, ...range]));
          return { multiSelectedIds: merged, lastClickedAssetId: assetId };
        }
      }
      const exists = s.multiSelectedIds.includes(assetId);
      const next = exists
        ? s.multiSelectedIds.filter((id) => id !== assetId)
        : [...s.multiSelectedIds, assetId];
      return { multiSelectedIds: next, lastClickedAssetId: assetId };
    }),

  clearMultiSelect: () => set({ multiSelectedIds: [] }),
  setQuickLookAssetId: (quickLookAssetId) => set({ quickLookAssetId }),

  setAssetPlacementOverride: (assetId, partial) => {
    set((s) => {
      const prevOv = s.placementOverrides[assetId] ?? {};
      const nextOv: Partial<AssetPlacementProfile> = { ...prevOv, ...partial };
      const placementOverrides = { ...s.placementOverrides, [assetId]: nextOv };
      const assets = s.assets.map((a) =>
        a.id === assetId ? { ...a, placement: { ...(a.placement ?? {}), ...nextOv } } : a,
      );
      return { placementOverrides, assets, assetById: buildAssetIndex(assets) };
    });
    persistSnapshot((p) => ({
      ...p,
      placementOverrides: {
        ...(p.placementOverrides ?? {}),
        [assetId]: { ...(p.placementOverrides?.[assetId] ?? {}), ...partial },
      },
    }));
  },

  clearAssetPlacementOverride: (assetId) => {
    set((s) => {
      const nextOverrides = { ...s.placementOverrides };
      delete nextOverrides[assetId];
      const assets = s.assets.map((a) =>
        a.id === assetId ? { ...a, placement: undefined } : a,
      );
      return { placementOverrides: nextOverrides, assets, assetById: buildAssetIndex(assets) };
    });
    persistSnapshot((p) => {
      const nextOverrides = { ...(p.placementOverrides ?? {}) };
      delete nextOverrides[assetId];
      return { ...p, placementOverrides: nextOverrides };
    });
  },

  toggleFavoriteAsset: (assetId) => {
    let nextVal = false;
    set((s) => {
      const assets = s.assets.map((a) => {
        if (a.id !== assetId) return a;
        nextVal = !a.isFavorite;
        return { ...a, isFavorite: nextVal };
      });
      return { assets, assetById: buildAssetIndex(assets) };
    });
    persistSnapshot((p) => ({
      ...p,
      favoriteOverrides: { ...p.favoriteOverrides, [assetId]: nextVal },
    }));
  },

  batchToggleFavorites: (assetIds, forceValue) => {
    if (assetIds.length === 0) return;
    const idSet = new Set(assetIds);
    const curAssets = get().assets;
    const allAlreadyFav =
      forceValue !== undefined
        ? !forceValue
        : assetIds.every((id) => get().assetById.get(id)?.isFavorite);
    const targetVal = forceValue !== undefined ? forceValue : !allAlreadyFav;

    const assets = curAssets.map((a) =>
      idSet.has(a.id) ? { ...a, isFavorite: targetVal } : a,
    );
    set({ assets, assetById: buildAssetIndex(assets) });
    persistSnapshot((p) => {
      const nextOverrides = { ...p.favoriteOverrides };
      for (const id of assetIds) nextOverrides[id] = targetVal;
      return { ...p, favoriteOverrides: nextOverrides };
    });
  },

  addTagToAsset: (assetId, tag) => {
    const clean = tag.trim().replace(/^#/, "").toLowerCase();
    if (!clean) return;
    set((s) => {
      const assets = s.assets.map((a) =>
        a.id === assetId && !a.tags.includes(clean)
          ? { ...a, tags: [...a.tags, clean] }
          : a,
      );
      return { assets, assetById: buildAssetIndex(assets) };
    });
    persistSnapshot((p) => {
      const prevAdd = p.customTagsAdded[assetId] ?? [];
      const prevRem = p.customTagsRemoved[assetId] ?? [];
      return {
        ...p,
        customTagsAdded: {
          ...p.customTagsAdded,
          [assetId]: prevAdd.includes(clean) ? prevAdd : [...prevAdd, clean],
        },
        customTagsRemoved: {
          ...p.customTagsRemoved,
          [assetId]: prevRem.filter((t) => t !== clean),
        },
      };
    });
  },

  removeTagFromAsset: (assetId, tag) => {
    set((s) => {
      const assets = s.assets.map((a) =>
        a.id === assetId ? { ...a, tags: a.tags.filter((t) => t !== tag) } : a,
      );
      return { assets, assetById: buildAssetIndex(assets) };
    });
    persistSnapshot((p) => {
      const prevAdd = p.customTagsAdded[assetId] ?? [];
      const prevRem = p.customTagsRemoved[assetId] ?? [];
      return {
        ...p,
        customTagsAdded: {
          ...p.customTagsAdded,
          [assetId]: prevAdd.filter((t) => t !== tag),
        },
        customTagsRemoved: {
          ...p.customTagsRemoved,
          [assetId]: prevRem.includes(tag) ? prevRem : [...prevRem, tag],
        },
      };
    });
  },

  batchAddTag: (assetIds, tag) => {
    const clean = tag.trim().replace(/^#/, "").toLowerCase();
    if (!clean || assetIds.length === 0) return;
    const idSet = new Set(assetIds);
    set((s) => {
      const assets = s.assets.map((a) =>
        idSet.has(a.id) && !a.tags.includes(clean)
          ? { ...a, tags: [...a.tags, clean] }
          : a,
      );
      return { assets, assetById: buildAssetIndex(assets) };
    });
    persistSnapshot((p) => {
      const nextAdded = { ...p.customTagsAdded };
      const nextRem = { ...p.customTagsRemoved };
      for (const id of assetIds) {
        const curA = nextAdded[id] ?? [];
        if (!curA.includes(clean)) nextAdded[id] = [...curA, clean];
        if (nextRem[id]) nextRem[id] = nextRem[id].filter((t) => t !== clean);
      }
      return { ...p, customTagsAdded: nextAdded, customTagsRemoved: nextRem };
    });
  },

  toggleSourceEnabled: (sourceId) =>
    set((s) => ({
      sources: s.sources.map((src) =>
        src.id === sourceId ? { ...src, enabled: !src.enabled } : src,
      ),
    })),

  removeSource: (sourceId) =>
    set((s) => {
      const assets = s.assets.filter((a) => a.sourceId !== sourceId);
      return {
        sources: s.sources.filter((src) => src.id !== sourceId),
        assets,
        assetById: buildAssetIndex(assets),
        activeSourceId: s.activeSourceId === sourceId ? null : s.activeSourceId,
      };
    }),

  createBiomeKit: (name, accentHex = "#E5A93C") => {
    const clean = name.trim();
    if (!clean) return null;
    const palette = ["#E5A93C", "#38BDF8", "#C084FC", "#34D399", "#F472B6", "#FB923C"];
    const pickedHex =
      accentHex === "#E5A93C"
        ? palette[get().biomeKits.length % palette.length]
        : accentHex;
    const id = `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextKits = [...get().biomeKits, { id, name: clean, accentHex: pickedHex, assetIds: [] }];
    set({ biomeKits: nextKits });
    persistSnapshot((p) => ({ ...p, userCollections: nextKits }));
    return id;
  },

  renameBiomeKit: (kitId, name) => {
    const clean = name.trim();
    if (!clean) return;
    const nextKits = get().biomeKits.map((k) => (k.id === kitId ? { ...k, name: clean } : k));
    set({ biomeKits: nextKits });
    persistSnapshot((p) => ({ ...p, userCollections: nextKits }));
  },

  deleteBiomeKit: (kitId) => {
    const nextKits = get().biomeKits.filter((k) => k.id !== kitId);
    set((s) => ({
      biomeKits: nextKits,
      activeKitId: s.activeKitId === kitId ? null : s.activeKitId,
    }));
    persistSnapshot((p) => ({ ...p, userCollections: nextKits }));
  },

  addAssetToKit: (kitId, assetId) => {
    const nextKits = get().biomeKits.map((k) =>
      k.id === kitId && !k.assetIds.includes(assetId)
        ? { ...k, assetIds: [...k.assetIds, assetId] }
        : k,
    );
    set({ biomeKits: nextKits });
    persistSnapshot((p) => ({ ...p, userCollections: nextKits }));
  },

  removeAssetFromKit: (kitId, assetId) => {
    const nextKits = get().biomeKits.map((k) =>
      k.id === kitId
        ? { ...k, assetIds: k.assetIds.filter((id) => id !== assetId) }
        : k,
    );
    set({ biomeKits: nextKits });
    persistSnapshot((p) => ({ ...p, userCollections: nextKits }));
  },

  toggleAssetInKit: (kitId, assetId) => {
    const kit = get().biomeKits.find((k) => k.id === kitId);
    if (!kit) return false;
    const exists = kit.assetIds.includes(assetId);
    if (exists) {
      get().removeAssetFromKit(kitId, assetId);
      return false;
    }
    get().addAssetToKit(kitId, assetId);
    return true;
  },

  batchAddAssetsToKit: (kitId, assetIds) => {
    let addedCount = 0;
    const nextKits = get().biomeKits.map((k) => {
      if (k.id !== kitId) return k;
      const existing = new Set(k.assetIds);
      const additions = assetIds.filter((id) => !existing.has(id));
      addedCount = additions.length;
      if (addedCount === 0) return k;
      return { ...k, assetIds: [...k.assetIds, ...additions] };
    });
    if (addedCount > 0) {
      set({ biomeKits: nextKits });
      persistSnapshot((p) => ({ ...p, userCollections: nextKits }));
    }
    return addedCount;
  },

  ingestLocalFiles: async (files) => {
    const arr = Array.from(files).filter((f) =>
      /\.(png|webp|jpg|jpeg|svg)$/i.test(f.name),
    );
    if (arr.length === 0) return 0;

    const sourceId = `src-local-${Date.now()}`;
    const folderLabel =
      (arr[0] as File & { webkitRelativePath?: string }).webkitRelativePath?.split("/")[0] ||
      "Imported_Loose_Assets/";

    const newAssets: VaultAsset[] = [];
    for (const file of arr) {
      const objectUrl = URL.createObjectURL(file);
      const stem = file.name.replace(/\.[^.]+$/, "");
      const lower = file.name.toLowerCase();
      const category: VaultAsset["category"] = lower.includes("wall")
        ? "wall"
        : lower.includes("terrain") || lower.includes("floor")
          ? "terrain"
          : lower.includes("path") || lower.includes("track")
            ? "path"
            : lower.includes("door") || lower.includes("window") || lower.includes("gate")
              ? "portal"
              : "object";
      const tags = stem
        .split(/[_\-\s.]+/)
        .map((t) => t.toLowerCase())
        .filter((t) => t.length >= 2);

      newAssets.push({
        id: `${sourceId}/${file.name}`,
        sourceId,
        sourceName: folderLabel,
        sourceKind: "folder",
        internalPath: file.name,
        url: objectUrl,
        thumbUrl: objectUrl,
        displayName: stem.replace(/[_-]+/g, " "),
        category,
        widthPx: 256,
        heightPx: 256,
        defaultPpi: 256,
        drawMode: lower.includes("color") ? "rgb_channels" : "normal",
        dominantHex: "#7C8A9E",
        castsShadow: category === "object" || category === "wall",
        isFavorite: false,
        tags: [...new Set([...tags, "imported"])],
      });
    }

    const newSource: VaultSource = {
      id: sourceId,
      kind: "folder",
      name: folderLabel,
      rootPath: folderLabel,
      enabled: true,
      assetCount: newAssets.length,
      ramEstimateMb: Math.round((newAssets.length * 0.14 + 0.4) * 10) / 10,
      lastIndexedAt: Math.floor(Date.now() / 1000),
    };

    set((s) => {
      const assets = [...newAssets, ...s.assets];
      const firstObj = newAssets.find((a) => a.category === "object");
      const firstSym = newAssets.find((a) => a.category === "symbol");
      return {
        sources: [...s.sources, newSource],
        assets,
        assetById: buildAssetIndex(assets),
        selectedAssetId: newAssets[0]?.id ?? s.selectedAssetId,
        activeStampAssetId: firstObj?.id ?? s.activeStampAssetId,
        activeWorldSymbolAssetId: firstSym?.id ?? s.activeWorldSymbolAssetId,
        collapsedTreeSections: { ...s.collapsedTreeSections, packs: false },
      };
    });
    return newAssets.length;
  },

  importWonderdraftPack: async (file) => {
    const buf = new Uint8Array(await file.arrayBuffer());
    const { source, assets: imported } = await importWonderdraftZipBytes(file.name, buf);
    if (imported.length === 0) {
      return { name: source.name, count: 0 };
    }
    set((s) => {
      const assets = [...imported, ...s.assets];
      return {
        sources: [...s.sources, source],
        assets,
        assetById: buildAssetIndex(assets),
        activeCategory: "symbol",
        activeWorldGroup: null,
        activeSourceId: source.id,
        selectedAssetId: imported[0]?.id ?? s.selectedAssetId,
        activeWorldSymbolAssetId: imported[0]?.id ?? s.activeWorldSymbolAssetId,
        collapsedTreeSections: { ...s.collapsedTreeSections, packs: false },
      };
    });
    return { name: source.name, count: imported.length };
  },

  getFilteredAssets: (opts) => {
    const s = get();
    const res = computeVaultFilteredView(s, opts?.docMode ?? "battlemap", opts?.mapUsedCounts);
    return res.assets;
  },

  getAssetById: (id) => get().assetById.get(id),
}));

// ---------------------------------------------------------------------------
// Unified Filter + Cross-Category Jump + Sticky Group-By Pipeline
// ---------------------------------------------------------------------------

type FilterInputSlice = Pick<
  VaultStoreState,
  | "assets"
  | "sources"
  | "biomeKits"
  | "searchQuery"
  | "sortMode"
  | "groupBy"
  | "activeCategory"
  | "activeCategoryFacet"
  | "activeThemeId"
  | "activeWorldGroup"
  | "activeWorldBiomeId"
  | "activeWorldDrawMode"
  | "activeWorldSet"
  | "activeWorldScale"
  | "inThisMapOnly"
  | "showCrossMode"
  | "activeSourceId"
  | "activeKitId"
  | "activeTags"
  | "favoritesOnly"
  | "recentOnly"
  | "recentAssetIds"
  | "colorableOnly"
  | "colorFilterHex"
>;

export function computeVaultFilteredView(
  s: FilterInputSlice,
  docMode: MapMode,
  mapUsedCounts?: Map<string, number>,
): VaultFilteredViewResult {
  const enabledSourceIds = new Set(s.sources.filter((x) => x.enabled).map((x) => x.id));
  const activeKit = s.activeKitId ? s.biomeKits.find((k) => k.id === s.activeKitId) : null;
  const activeKitSet = activeKit ? new Set(activeKit.assetIds) : null;
  const recentSet = s.recentOnly ? new Set(s.recentAssetIds) : null;
  const parsedQuery = parseVaultQuery(s.searchQuery);

  // Mode-scoped base pool (respecting enabled sources, cross-mode toggle, and active collection/pack/color/tags)
  const modePool: VaultAsset[] = [];
  for (let i = 0; i < s.assets.length; i++) {
    const a = s.assets[i];
    if (!enabledSourceIds.has(a.sourceId)) continue;
    // If browsing a specific user Collection, allow showing every item the user explicitly saved in it
    if (!activeKitSet && !matchesMapModeScope(a, docMode, s.showCrossMode)) continue;
    modePool.push(a);
  }

  const passesSharedFilters = (a: VaultAsset): boolean => {
    if (s.inThisMapOnly && (!mapUsedCounts || !mapUsedCounts.has(a.id))) return false;
    if (recentSet && !recentSet.has(a.id)) return false;
    if (s.activeSourceId && a.sourceId !== s.activeSourceId) return false;
    if (activeKitSet && !activeKitSet.has(a.id)) return false;
    if (s.favoritesOnly && !a.isFavorite) return false;
    if (s.colorableOnly && !isNativeColorableAsset(a)) return false;
    if (s.colorFilterHex && colorDistance(a.dominantHex, s.colorFilterHex) > 105) return false;
    for (let t = 0; t < s.activeTags.length; t++) {
      const reqTag = s.activeTags[t];
      if (!a.tags.includes(reqTag) && a.category !== reqTag) return false;
    }
    if (parsedQuery.hasQuery && !matchesVaultQuery(a, parsedQuery)) return false;
    return true;
  };

  const passesScopedFilters = (a: VaultAsset): boolean => {
    if (s.activeCategory !== "all" && a.category !== s.activeCategory) return false;
    if (s.activeThemeId && !matchesBattlemapTheme(a, s.activeThemeId)) return false;
    if (s.activeCategoryFacet && !matchesCategoryFacet(a, s.activeCategory, s.activeCategoryFacet)) {
      return false;
    }
    if (s.activeWorldGroup && a.worldGroup !== s.activeWorldGroup) return false;
    if (s.activeWorldBiomeId && !matchesWorldBiome(a, s.activeWorldBiomeId)) return false;
    if (s.activeWorldDrawMode !== "all" && a.drawMode !== s.activeWorldDrawMode) return false;
    if (s.activeWorldSet && !a.tags.includes(s.activeWorldSet)) return false;
    if (s.activeWorldScale !== "all" && !matchesWorldScale(a, s.activeWorldScale)) return false;
    return true;
  };

  const sharedMatches: VaultAsset[] = [];
  const scopedMatches: VaultAsset[] = [];

  for (let i = 0; i < modePool.length; i++) {
    const a = modePool[i];
    if (!passesSharedFilters(a)) continue;
    sharedMatches.push(a);
    if (passesScopedFilters(a)) {
      scopedMatches.push(a);
    }
  }

  // Compute cross-category jump hits whenever user has an active search query and a scoped filter
  const crossCategoryHits: CrossCategoryHit[] = [];
  const hasScopeRestriction =
    s.activeCategory !== "all" ||
    Boolean(s.activeThemeId) ||
    Boolean(s.activeCategoryFacet) ||
    Boolean(s.activeWorldGroup) ||
    Boolean(s.activeWorldBiomeId) ||
    s.activeWorldDrawMode !== "all" ||
    Boolean(s.activeWorldSet) ||
    s.activeWorldScale !== "all";

  if (parsedQuery.hasQuery && hasScopeRestriction && sharedMatches.length > 0) {
    if (docMode === "world" && !s.showCrossMode) {
      const byWorldGroup = new Map<string, number>();
      for (let i = 0; i < sharedMatches.length; i++) {
        const a = sharedMatches[i];
        const key = a.category === "terrain" ? "textures" : a.worldGroup ?? "other";
        if (s.activeWorldGroup && key === s.activeWorldGroup && scopedMatches.length > 0) continue;
        byWorldGroup.set(key, (byWorldGroup.get(key) ?? 0) + 1);
      }
      for (const wg of WORLD_ASSET_GROUPS) {
        const count = byWorldGroup.get(wg.id) ?? 0;
        if (count > 0 && wg.id !== s.activeWorldGroup) {
          crossCategoryHits.push({ category: "symbol", worldGroup: wg.id, label: wg.label, count });
        }
      }
      const texCount = byWorldGroup.get("textures") ?? 0;
      if (texCount > 0 && s.activeCategory !== "terrain") {
        crossCategoryHits.push({ category: "terrain", label: "Atlas Paper & Ocean", count: texCount });
      }
    } else {
      const byCat = new Map<AssetCategory, number>();
      for (let i = 0; i < sharedMatches.length; i++) {
        const cat = sharedMatches[i].category;
        byCat.set(cat, (byCat.get(cat) ?? 0) + 1);
      }
      const catOrder: AssetCategory[] = ["object", "portal", "wall", "terrain", "path", "symbol"];
      for (const cat of catOrder) {
        const count = byCat.get(cat) ?? 0;
        if (count === 0) continue;
        if (cat === s.activeCategory && !s.activeThemeId && !s.activeCategoryFacet) continue;
        const label =
          cat === "symbol" ? "World Symbols" : BATTLEMAP_CATEGORY_LABELS[cat] ?? cat;
        crossCategoryHits.push({ category: cat, label, count });
      }
    }
  }

  // Zero-Dead-End Auto-Expand: when searching yields 0 in the active scope, show mode-wide matches!
  const isFallbackExpanded =
    parsedQuery.hasQuery && scopedMatches.length === 0 && sharedMatches.length > 0;
  const rawList = isFallbackExpanded ? sharedMatches : scopedMatches;

  const sorted = applyVaultSort(
    rawList,
    s.sortMode,
    s.recentOnly,
    s.inThisMapOnly,
    s.recentAssetIds,
    parsedQuery,
    mapUsedCounts,
  );

  const groups = groupVaultAssets(sorted, s.groupBy, {
    docMode,
    activeThemeId: isFallbackExpanded ? null : s.activeThemeId,
    formatSourceLabel: formatVaultSourceLabel,
  });

  return {
    assets: sorted,
    groups,
    crossCategoryHits,
    isFallbackExpanded,
    modeTotalCount: modePool.length,
  };
}

/**
 * Memoized React hook for the unified Vault Drawer & Expanded Modal pipeline.
 */
export function useVaultFilteredView(
  docMode: MapMode,
  mapUsedCounts?: Map<string, number>,
): VaultFilteredViewResult {
  const assets = useVaultStore((s) => s.assets);
  const sources = useVaultStore((s) => s.sources);
  const biomeKits = useVaultStore((s) => s.biomeKits);
  const searchQuery = useVaultStore((s) => s.searchQuery);
  const sortMode = useVaultStore((s) => s.sortMode);
  const groupBy = useVaultStore((s) => s.groupBy);
  const activeCategory = useVaultStore((s) => s.activeCategory);
  const activeCategoryFacet = useVaultStore((s) => s.activeCategoryFacet);
  const activeThemeId = useVaultStore((s) => s.activeThemeId);
  const activeWorldGroup = useVaultStore((s) => s.activeWorldGroup);
  const activeWorldBiomeId = useVaultStore((s) => s.activeWorldBiomeId);
  const activeWorldDrawMode = useVaultStore((s) => s.activeWorldDrawMode);
  const activeWorldSet = useVaultStore((s) => s.activeWorldSet);
  const activeWorldScale = useVaultStore((s) => s.activeWorldScale);
  const inThisMapOnly = useVaultStore((s) => s.inThisMapOnly);
  const showCrossMode = useVaultStore((s) => s.showCrossMode);
  const activeSourceId = useVaultStore((s) => s.activeSourceId);
  const activeKitId = useVaultStore((s) => s.activeKitId);
  const activeTags = useVaultStore((s) => s.activeTags);
  const favoritesOnly = useVaultStore((s) => s.favoritesOnly);
  const recentOnly = useVaultStore((s) => s.recentOnly);
  const recentAssetIds = useVaultStore((s) => s.recentAssetIds);
  const colorableOnly = useVaultStore((s) => s.colorableOnly);
  const colorFilterHex = useVaultStore((s) => s.colorFilterHex);

  return useMemo(
    () =>
      computeVaultFilteredView(
        {
          assets,
          sources,
          biomeKits,
          searchQuery,
          sortMode,
          groupBy,
          activeCategory,
          activeCategoryFacet,
          activeThemeId,
          activeWorldGroup,
          activeWorldBiomeId,
          activeWorldDrawMode,
          activeWorldSet,
          activeWorldScale,
          inThisMapOnly,
          showCrossMode,
          activeSourceId,
          activeKitId,
          activeTags,
          favoritesOnly,
          recentOnly,
          recentAssetIds,
          colorableOnly,
          colorFilterHex,
        },
        docMode,
        mapUsedCounts,
      ),
    [
      assets,
      sources,
      biomeKits,
      searchQuery,
      sortMode,
      groupBy,
      activeCategory,
      activeCategoryFacet,
      activeThemeId,
      activeWorldGroup,
      activeWorldBiomeId,
      activeWorldDrawMode,
      activeWorldSet,
      activeWorldScale,
      inThisMapOnly,
      showCrossMode,
      activeSourceId,
      activeKitId,
      activeTags,
      favoritesOnly,
      recentOnly,
      recentAssetIds,
      colorableOnly,
      colorFilterHex,
      docMode,
      mapUsedCounts,
    ],
  );
}

/** Back-compat hook wrapper */
export function useFilteredVaultAssets(docMode: MapMode = "battlemap"): VaultAsset[] {
  return useVaultFilteredView(docMode).assets;
}

export { getAssetSearchHaystack };
