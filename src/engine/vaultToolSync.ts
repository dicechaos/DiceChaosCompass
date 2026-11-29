import type { AssetCategory, MapMode, ToolId } from "@/types/map";

export const DEFAULT_BATTLEMAP_STAMP_ASSET_ID = "objects/magipunk_funicular_interior.png";
export const DEFAULT_WORLD_SYMBOL_ASSET_ID = "world-atlas/mountains/hero_alpine_massif_peak.png";

export type VaultToolSyncTarget =
  | { kind: "none" }
  | { kind: "templates" }
  | {
      kind: "category";
      category: AssetCategory;
      facet: string | null;
      preserveWorldSubfilters?: boolean;
    };

/**
 * Pure resolver mapping a studio drawing tool + document mode to the target Asset Vault view.
 *
 * Battlemap mode:
 * - Terrain (B/K) -> Floors & Terrain (clearing any contextual roof/water/stone facet)
 * - Roof (O)      -> Floors & Terrain · Roof Textures facet
 * - Water (W)     -> Floors & Terrain · Water & Ice facet
 * - Cave (H)      -> Floors & Terrain · Stone & Dungeon facet
 * - Wall (L)      -> Walls & Fences
 * - Portal (D)    -> Doors & Windows
 * - Path (P)      -> Paths & Tracks
 * - Stamp (S)     -> Objects & Props
 * - Scatter (Z)   -> Objects & Props
 * - Template (T)  -> Templates (Prefabs)
 * - Select (V), Light (G), DM Note (N), Measure (M) -> leave Vault untouched
 *
 * World Atlas mode:
 * - Stamp (S)     -> World Symbols (preserving active World Group & Region Biome)
 * - Mode switch into World -> normalize battlemap-only views to World Symbols
 * - Other World tools -> leave current World Group / Biome / Atlas Paper view untouched
 */
export function resolveVaultToolSyncTarget(
  tool: ToolId,
  docMode: MapMode,
  opts?: { modeChanged?: boolean },
): VaultToolSyncTarget {
  if (docMode === "world") {
    if (tool === "stamp") {
      return {
        kind: "category",
        category: "symbol",
        facet: null,
        preserveWorldSubfilters: true,
      };
    }
    if (opts?.modeChanged) {
      return {
        kind: "category",
        category: "symbol",
        facet: null,
        preserveWorldSubfilters: true,
      };
    }
    return { kind: "none" };
  }

  switch (tool) {
    case "template":
      return { kind: "templates" };
    case "terrain":
      return { kind: "category", category: "terrain", facet: null };
    case "roof":
      return { kind: "category", category: "terrain", facet: "roof" };
    case "water":
      return { kind: "category", category: "terrain", facet: "water" };
    case "cave":
      return { kind: "category", category: "terrain", facet: "stone" };
    case "wall":
      return { kind: "category", category: "wall", facet: null };
    case "portal":
      return { kind: "category", category: "portal", facet: null };
    case "path":
      return { kind: "category", category: "path", facet: null };
    case "stamp":
    case "scatter":
      return { kind: "category", category: "object", facet: null };
    default:
      return { kind: "none" };
  }
}

export interface StampAssetSlice {
  activeStampAssetId: string;
  activeWorldSymbolAssetId: string;
  selectedAssetId: string | null;
}

/**
 * Resolves the active Stamp / World Symbol asset ID for the current document mode
 * without ever leaking Battlemap wall/terrain/portal picks into the Stamp tool.
 */
export function resolveActiveStampAssetId(
  vault: StampAssetSlice,
  docMode: MapMode,
): string {
  if (docMode === "world") {
    return vault.activeWorldSymbolAssetId || DEFAULT_WORLD_SYMBOL_ASSET_ID;
  }
  return vault.activeStampAssetId || DEFAULT_BATTLEMAP_STAMP_ASSET_ID;
}

export interface ToolHighlightContext {
  activeTool: ToolId;
  docMode: MapMode;
  activeVaultCategory: AssetCategory;
  wallAutoFillClosed: boolean;
  activeTerrainAssetId: string;
  activeWallAssetId: string;
  activePortalAssetId: string;
  activePathAssetId: string;
  activeRoofAssetId: string;
  caveFloorAssetId: string;
  caveWallAssetId: string;
  waterTextureAssetId: string;
  scatterAssetIds: string[];
  activeStampAssetId: string;
  activeWorldSymbolAssetId: string;
  selectedAssetId: string | null;
}

/**
 * Returns true when the contextual Wall + Auto-Floor dual tab strip should appear in the Asset Vault.
 */
export function shouldShowWallAutoFloorTabs(
  activeTool: ToolId,
  docMode: MapMode,
  wallAutoFillClosed: boolean,
): boolean {
  return docMode === "battlemap" && activeTool === "wall" && wallAutoFillClosed;
}

/**
 * Resolves which tab ("wall" | "floor" | null) is currently active in the Wall + Auto-Floor strip.
 * Returns null while browsing Quick Views (Favorites, In This Map, Templates, Collections, etc.)
 * so clicking either tab snaps immediately back to Walls or Auto-Floor Terrain.
 */
export function resolveWallAutoFloorActiveTab(vault: {
  templatesView: boolean;
  inThisMapOnly: boolean;
  favoritesOnly: boolean;
  recentOnly: boolean;
  activeKitId: string | null;
  activeCategory: AssetCategory;
}): "wall" | "floor" | null {
  if (
    vault.templatesView ||
    vault.inThisMapOnly ||
    vault.favoritesOnly ||
    vault.recentOnly ||
    vault.activeKitId
  ) {
    return null;
  }
  if (vault.activeCategory === "wall") return "wall";
  if (vault.activeCategory === "terrain") return "floor";
  return null;
}

/**
 * Computes which Vault tile ID(s) should render with the active gold highlight for the
 * currently equipped tool — keeping per-tool visual parity with the canvas and right inspector.
 */
export function resolveToolHighlightedAssetIds(ctx: ToolHighlightContext): Set<string> {
  const out = new Set<string>();
  if (ctx.docMode === "world") {
    const id = resolveActiveStampAssetId(ctx, "world");
    if (id) out.add(id);
    return out;
  }

  switch (ctx.activeTool) {
    case "terrain":
      if (ctx.activeTerrainAssetId) out.add(ctx.activeTerrainAssetId);
      break;
    case "roof":
      if (ctx.activeRoofAssetId) out.add(ctx.activeRoofAssetId);
      break;
    case "water":
      if (ctx.waterTextureAssetId) out.add(ctx.waterTextureAssetId);
      break;
    case "cave":
      if (ctx.activeVaultCategory === "wall") {
        if (ctx.caveWallAssetId) out.add(ctx.caveWallAssetId);
      } else if (ctx.activeVaultCategory === "all") {
        if (ctx.caveFloorAssetId) out.add(ctx.caveFloorAssetId);
        if (ctx.caveWallAssetId) out.add(ctx.caveWallAssetId);
      } else {
        if (ctx.caveFloorAssetId) out.add(ctx.caveFloorAssetId);
      }
      break;
    case "wall":
      if (ctx.wallAutoFillClosed && ctx.activeVaultCategory === "terrain") {
        if (ctx.activeTerrainAssetId) out.add(ctx.activeTerrainAssetId);
      } else if (ctx.wallAutoFillClosed && ctx.activeVaultCategory === "all") {
        if (ctx.activeWallAssetId) out.add(ctx.activeWallAssetId);
        if (ctx.activeTerrainAssetId) out.add(ctx.activeTerrainAssetId);
      } else if (ctx.activeWallAssetId) {
        out.add(ctx.activeWallAssetId);
      }
      break;
    case "portal":
      if (ctx.activePortalAssetId) out.add(ctx.activePortalAssetId);
      break;
    case "path":
      if (ctx.activePathAssetId) out.add(ctx.activePathAssetId);
      break;
    case "stamp": {
      const id = resolveActiveStampAssetId(ctx, "battlemap");
      if (id) out.add(id);
      break;
    }
    case "scatter":
      if (ctx.scatterAssetIds.length > 0) {
        for (const id of ctx.scatterAssetIds) out.add(id);
      } else {
        const id = resolveActiveStampAssetId(ctx, "battlemap");
        if (id) out.add(id);
      }
      break;
    default:
      if (ctx.selectedAssetId) out.add(ctx.selectedAssetId);
      break;
  }
  return out;
}
