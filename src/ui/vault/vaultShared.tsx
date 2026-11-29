import React from "react";
import { Pencil, Trash2, X } from "lucide-react";
import { isNativeColorableAsset } from "@/engine/colorShader";
import { useDocumentStore } from "@/store/documentStore";
import {
  BATTLEMAP_THEMES,
  CATEGORY_FACETS,
  WORLD_ASSET_GROUPS,
  WORLD_BIOMES,
  formatVaultSourceLabel,
  useVaultStore,
} from "@/store/vaultStore";
import type { ContextMenuEntry } from "@/ui/common/ContextMenu";
import { TemplatePrefabPreview } from "@/ui/vault/TemplatePrefabPreview";
import type {
  AssetCategory,
  ObjectTemplate,
  ObjectTemplateCategory,
  ToolId,
  VaultAsset,
} from "@/types/map";

export const SOURCE_BADGE: Record<VaultAsset["sourceKind"], string> = {
  dcpack: "DC",
  dungeondraft_pack: "DD",
  wonderdraft: "WD",
  folder: "PNG",
  zip: "ZIP",
};

export const VAULT_PALETTE_DOTS: Array<{ hex: string; name: string }> = [
  { hex: "#E5A93C", name: "Gold / Warm Ochre" },
  { hex: "#8E1D2D", name: "Crimson / Brick" },
  { hex: "#4E6E52", name: "Forest / Moss" },
  { hex: "#5B7696", name: "Slate / Water Blue" },
  { hex: "#8B5A2B", name: "Timber / Earth" },
  { hex: "#CBD5E1", name: "Stone / Snow" },
];

export const BATTLEMAP_CATEGORIES: Array<{ id: AssetCategory; label: string }> = [
  { id: "object", label: "Objects & Props" },
  { id: "portal", label: "Doors & Windows" },
  { id: "wall", label: "Walls & Fences" },
  { id: "terrain", label: "Floors & Terrain" },
  { id: "path", label: "Paths & Tracks" },
];

export const TOOL_TO_CATEGORY: Partial<Record<ToolId, AssetCategory>> = {
  stamp: "object",
  terrain: "terrain",
  wall: "wall",
  path: "path",
  portal: "portal",
  roof: "terrain",
};

export const TEMPLATE_CATEGORY_PILLS: Array<{
  id: "all" | ObjectTemplateCategory;
  label: string;
}> = [
  { id: "all", label: "All Prefabs" },
  { id: "saved", label: "Saved Custom" },
  { id: "interiors", label: "Interiors" },
  { id: "magipunk", label: "Magi-Punk" },
  { id: "camp_wilds", label: "Camp & Caves" },
  { id: "water_ships", label: "Water & Ships" },
];

export function filterObjectTemplates(
  templates: ObjectTemplate[],
  category: "all" | ObjectTemplateCategory,
  searchQuery: string,
): ObjectTemplate[] {
  const q = searchQuery.trim().toLowerCase().replace(/^#/, "");
  return templates.filter((t) => {
    if (category === "saved") {
      if (t.isBuiltIn) return false;
    } else if (category !== "all" && t.category !== category) {
      return false;
    }
    if (q) {
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

/**
 * Equip a VaultAsset with the appropriate studio tool and smart Dungeondraft/Wonderdraft
 * color-capability state. Respects contextual tools (Roof / Water / Cave) so clicking a
 * texture updates that tool's material slot instead of hijacking back to Terrain/Wall,
 * and passes `skipVaultSync: true` so browsing Favorites / Collections isn't yanked away.
 */
export function equipVaultAsset(
  asset: VaultAsset,
  opts?: { closeModal?: boolean; toast?: boolean },
): void {
  const vault = useVaultStore.getState();
  const docStore = useDocumentStore.getState();
  const curTool = docStore.activeTool;

  let contextualToast: string | null = null;

  if (asset.category === "terrain") {
    vault.setSelectedAssetId(asset.id);
    if (curTool === "wall" && docStore.wallAutoFillClosed) {
      docStore.setBrushParams({ activeTerrainAssetId: asset.id });
      contextualToast = `Auto-Floor → ${asset.displayName}`;
    } else if (curTool === "roof") {
      docStore.setBrushParams({ activeRoofAssetId: asset.id });
      contextualToast = `Roof Material → ${asset.displayName}`;
    } else if (curTool === "water") {
      docStore.setBrushParams({ waterTextureAssetId: asset.id });
      contextualToast = `Water Texture → ${asset.displayName}`;
    } else if (curTool === "cave") {
      docStore.setBrushParams({ caveFloorAssetId: asset.id });
      contextualToast = `Cave Floor → ${asset.displayName}`;
    } else {
      docStore.setBrushParams({ activeTerrainAssetId: asset.id });
      docStore.setActiveTool("terrain", { skipVaultSync: true });
    }
  } else if (asset.category === "wall") {
    vault.setSelectedAssetId(asset.id);
    if (curTool === "cave") {
      docStore.setBrushParams({ caveWallAssetId: asset.id });
      contextualToast = `Cave Wall → ${asset.displayName}`;
    } else {
      docStore.setBrushParams({ activeWallAssetId: asset.id });
      docStore.setActiveTool("wall", { skipVaultSync: true });
    }
  } else if (asset.category === "path") {
    vault.setSelectedAssetId(asset.id);
    docStore.setBrushParams({ activePathAssetId: asset.id });
    docStore.setActiveTool("path", { skipVaultSync: true });
  } else if (asset.category === "portal") {
    vault.setSelectedAssetId(asset.id);
    docStore.setBrushParams({ activePortalAssetId: asset.id });
    docStore.setActiveTool("portal", { skipVaultSync: true });
  } else {
    if (asset.category === "symbol") {
      vault.setActiveWorldSymbolAssetId(asset.id);
    } else {
      vault.setActiveStampAssetId(asset.id);
    }
    docStore.setActiveTool("stamp", { skipVaultSync: true });
    const curRec = useDocumentStore.getState().activeRecolor;
    const needsAutoSwatch =
      asset.drawMode === "dd_red" ||
      asset.drawMode === "rgb_channels" ||
      (asset.category !== "symbol" && isNativeColorableAsset(asset));
    if (needsAutoSwatch) {
      const safeHex =
        !curRec.tintHex || curRec.tintHex.toUpperCase() === "#FFFFFF"
          ? "#2563EB"
          : curRec.tintHex;
      docStore.setActiveRecolor({
        enabled: true,
        mode: "auto",
        tintHex: safeHex,
        strength: 1.0,
      });
    } else if (curRec.enabled && curRec.mode === "auto") {
      docStore.setActiveRecolor({ enabled: false });
    }
  }

  if (opts?.closeModal) {
    docStore.setVaultExpandedModal(false);
  }
  if (opts?.toast) {
    docStore.pushToast(contextualToast ?? `Equipped "${asset.displayName}"`, "success");
  } else if (contextualToast) {
    docStore.pushToast(contextualToast, "info");
  }
}

/**
 * Context-aware studio actions exposing all modern ways an asset can be used
 * (Stamp, Smart Scatter Pool, Cave Floor/Wall, Water Surface, Roof Material, Quick-Look, Recolor, Collections).
 */
export function buildAssetContextMenuEntries(asset: VaultAsset): ContextMenuEntry[] {
  const vault = useVaultStore.getState();
  const docStore = useDocumentStore.getState();
  const collections = vault.biomeKits;

  const entries: ContextMenuEntry[] = [
    {
      type: "item",
      id: "act-equip",
      label: `Equip with ${
        asset.category === "object"
          ? "Stamp"
          : asset.category === "symbol"
            ? "World Symbol"
            : asset.category.charAt(0).toUpperCase() + asset.category.slice(1)
      } Tool`,
      onSelect: () => equipVaultAsset(asset, { toast: true }),
    },
    {
      type: "item",
      id: "act-quicklook",
      label: "Quick-Look Preview (Space)",
      onSelect: () => {
        vault.setSelectedAssetId(asset.id);
        vault.setQuickLookAssetId(asset.id);
      },
    },
  ];

  // Cross-tool studio superpowers
  if (asset.category === "object") {
    const inScatter = docStore.scatterAssetIds.includes(asset.id);
    entries.push({
      type: "item",
      id: "act-scatter",
      label: inScatter ? "Remove from Smart Scatter Pool (Z)" : "Add to Smart Scatter Pool (Z)",
      checked: inScatter,
      onSelect: () => {
        const cur = useDocumentStore.getState().scatterAssetIds;
        const next = cur.includes(asset.id)
          ? cur.filter((id) => id !== asset.id)
          : [...cur, asset.id];
        docStore.setBrushParams({ scatterAssetIds: next });
        docStore.pushToast(
          inScatter
            ? `Removed "${asset.displayName}" from Scatter Pool`
            : `Added "${asset.displayName}" to Smart Scatter Pool (${next.length} assets)`,
          "success",
        );
      },
    });
  } else if (asset.category === "terrain") {
    entries.push(
      {
        type: "item",
        id: "act-cave-floor",
        label: "Use as Cave Floor Texture (H)",
        onSelect: () => {
          docStore.setBrushParams({ caveFloorAssetId: asset.id });
          docStore.setActiveTool("cave");
          docStore.pushToast(`Set Cave Floor → ${asset.displayName}`, "success");
        },
      },
      {
        type: "item",
        id: "act-water-tex",
        label: "Use as Water Surface Texture (W)",
        onSelect: () => {
          docStore.setBrushParams({ waterTextureAssetId: asset.id });
          docStore.setActiveTool("water");
          docStore.pushToast(`Set Water Texture → ${asset.displayName}`, "success");
        },
      },
      {
        type: "item",
        id: "act-roof-tex",
        label: "Use as Roof Shingle Material (O)",
        onSelect: () => {
          docStore.setBrushParams({ activeRoofAssetId: asset.id });
          docStore.setActiveTool("roof");
          docStore.pushToast(`Set Roof Material → ${asset.displayName}`, "success");
        },
      },
    );
  } else if (asset.category === "wall") {
    entries.push({
      type: "item",
      id: "act-cave-wall",
      label: "Use as Cave Rock Wall (H)",
      onSelect: () => {
        docStore.setBrushParams({ caveWallAssetId: asset.id });
        docStore.setActiveTool("cave");
        docStore.pushToast(`Set Cave Wall → ${asset.displayName}`, "success");
      },
    });
  }

  const collectionSubItems = [
    ...collections.map((k) => ({
      id: `col-${k.id}`,
      label: k.name,
      checked: k.assetIds.includes(asset.id),
      onSelect: () => {
        const added = useVaultStore.getState().toggleAssetInKit(k.id, asset.id);
        docStore.pushToast(
          added ? `Added to "${k.name}"` : `Removed from "${k.name}"`,
          added ? "success" : "info",
        );
      },
    })),
    {
      id: "col-create-new",
      label: "+ New Collection…",
      onSelect: () => {
        const name = window.prompt("New Collection name:");
        if (!name) return;
        const newId = useVaultStore.getState().createBiomeKit(name);
        if (newId) {
          useVaultStore.getState().addAssetToKit(newId, asset.id);
          docStore.pushToast(`Created "${name.trim()}" and added "${asset.displayName}"`, "success");
        }
      },
    },
  ];

  entries.push(
    {
      type: "item",
      id: "act-inspect",
      label: "Inspect & Live RGB Recolor…",
      onSelect: () => {
        vault.setSelectedAssetId(asset.id);
        docStore.setVaultExpandedModal(true);
      },
    },
    {
      type: "item",
      id: "act-fav",
      label: asset.isFavorite ? "Remove from Favorites" : "Add to Favorites",
      checked: asset.isFavorite,
      onSelect: () => vault.toggleFavoriteAsset(asset.id),
    },
    { type: "separator" },
    {
      type: "submenu",
      id: "act-kit",
      label: "My Collections",
      items: collectionSubItems,
    },
    {
      type: "item",
      id: "act-tag",
      label: "Add Custom Tag…",
      onSelect: () => {
        const tag = window.prompt(`Add tag to "${asset.displayName}":`);
        if (tag) {
          vault.addTagToAsset(asset.id, tag);
          docStore.pushToast(`Tagged #${tag.trim().replace(/^#/, "").toLowerCase()}`, "success");
        }
      },
    },
  );

  return entries;
}

interface VaultTemplateCardProps {
  template: ObjectTemplate;
  selected: boolean;
  assetById: Map<string, VaultAsset>;
  onSelect: () => void;
  onDoubleClick?: () => void;
  onRename?: () => void;
  onDelete?: () => void;
}

export const VaultTemplateCard: React.FC<VaultTemplateCardProps> = React.memo(
  ({ template, selected, assetById, onSelect, onDoubleClick, onRename, onDelete }) => {
    return (
      <div
        role="button"
        tabIndex={0}
        draggable
        className={`dc-vault-template-card ${selected ? "selected" : ""}`}
        title={`${template.name} (${template.items.length} objects) — Click to equip Template Tool (T) or drag directly onto the map`}
        onDragStart={(e) => {
          e.dataTransfer.setData("application/x-dicechaos-template", template.id);
          e.dataTransfer.effectAllowed = "copy";
        }}
        onClick={onSelect}
        onDoubleClick={onDoubleClick}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onSelect();
          } else if (e.key === " ") {
            e.preventDefault();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " ") {
            onSelect();
          }
        }}
      >
        <TemplatePrefabPreview template={template} assetById={assetById} variant="card" />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
            <span
              aria-hidden="true"
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: template.accentHex,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: selected ? "var(--accent-gold)" : "var(--text-primary)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {template.name}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
            <span
              style={{
                fontSize: 9.5,
                fontFamily: "var(--font-mono)",
                padding: "1px 5px",
                borderRadius: 4,
                background: "rgba(255,255,255,0.06)",
                color: "var(--text-secondary)",
              }}
            >
              {template.items.length}×
            </span>
            {!template.isBuiltIn && onRename && (
              <button
                type="button"
                className="dc-mini-icon-btn"
                aria-label={`Rename ${template.name}`}
                title="Rename Saved Template"
                style={{ width: 20, height: 20 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onRename();
                }}
              >
                <Pencil size={10} />
              </button>
            )}
            {!template.isBuiltIn && onDelete && (
              <button
                type="button"
                className="dc-mini-icon-btn"
                aria-label={`Delete ${template.name}`}
                title="Delete Saved Template"
                style={{ width: 20, height: 20 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
              >
                <Trash2 size={10} />
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            fontSize: 10,
            color: "var(--text-secondary)",
            lineHeight: 1.3,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {template.description}
        </div>
      </div>
    );
  },
);

export const VaultActiveFilterChips: React.FC = () => {
  const searchQuery = useVaultStore((s) => s.searchQuery);
  const templatesView = useVaultStore((s) => s.templatesView);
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
  const colorableOnly = useVaultStore((s) => s.colorableOnly);
  const colorFilterHex = useVaultStore((s) => s.colorFilterHex);
  const sources = useVaultStore((s) => s.sources);
  const biomeKits = useVaultStore((s) => s.biomeKits);

  const vault = useVaultStore.getState();

  const chips: Array<{ id: string; label: string; onClear: () => void }> = [];

  if (searchQuery.trim()) {
    chips.push({
      id: "search",
      label: `Search: "${searchQuery.trim()}"`,
      onClear: () => vault.setSearchQuery(""),
    });
  }
  if (!templatesView) {
    if (inThisMapOnly) {
      chips.push({
        id: "in-map",
        label: "In This Map",
        onClear: () => vault.setInThisMapOnly(false),
      });
    }
    if (activeThemeId) {
      const def = BATTLEMAP_THEMES.find((t) => t.id === activeThemeId);
      chips.push({
        id: "theme",
        label: `Theme: ${def?.shortLabel ?? activeThemeId}`,
        onClear: () => vault.setActiveThemeId(null),
      });
    }
    if (activeWorldBiomeId) {
      const def = WORLD_BIOMES.find((b) => b.id === activeWorldBiomeId);
      chips.push({
        id: "wbiome",
        label: `Biome: ${def?.shortLabel ?? activeWorldBiomeId}`,
        onClear: () => vault.setActiveWorldBiomeId(null),
      });
    }
    if (activeCategoryFacet) {
      const def = CATEGORY_FACETS[activeCategory]?.find((f) => f.id === activeCategoryFacet);
      chips.push({
        id: "facet",
        label: `Filter: ${def?.label ?? activeCategoryFacet}`,
        onClear: () => vault.setActiveCategoryFacet(null),
      });
    }
    if (activeWorldGroup) {
      const def = WORLD_ASSET_GROUPS.find((g) => g.id === activeWorldGroup);
      chips.push({
        id: "worldgroup",
        label: `World: ${def?.label ?? activeWorldGroup}`,
        onClear: () => vault.setActiveWorldGroup(null),
      });
    }
    if (activeWorldDrawMode !== "all") {
      const worldStyleLabels: Record<string, string> = {
        normal: "Full Color",
        sample_color: "Paintable (Biome)",
        tint: "Engraved Ink",
        rgb_channels: "Custom RGB",
      };
      chips.push({
        id: "worldmode",
        label: `Style: ${worldStyleLabels[activeWorldDrawMode] ?? activeWorldDrawMode.replace("_", " ")}`,
        onClear: () => vault.setActiveWorldDrawMode("all"),
      });
    }
    if (activeWorldScale !== "all") {
      chips.push({
        id: "worldscale",
        label: `Scale: ${activeWorldScale}`,
        onClear: () => vault.setActiveWorldScale("all"),
      });
    }
    if (activeWorldSet) {
      chips.push({
        id: "worldset",
        label: `Set: ${activeWorldSet.replace(/^set_/, "").replace(/_/g, " ")}`,
        onClear: () => vault.setActiveWorldSet(null),
      });
    }
    if (activeSourceId) {
      const src = sources.find((s) => s.id === activeSourceId);
      chips.push({
        id: "source",
        label: `Pack: ${src ? formatVaultSourceLabel(src.name) : activeSourceId}`,
        onClear: () => vault.setActiveSourceId(null),
      });
    }
    if (activeKitId) {
      const kit = biomeKits.find((k) => k.id === activeKitId);
      chips.push({
        id: "kit",
        label: `Collection: ${kit?.name ?? activeKitId}`,
        onClear: () => vault.setActiveKitId(null),
      });
    }
    if (favoritesOnly) {
      chips.push({
        id: "favs",
        label: "Favorites",
        onClear: () => vault.setFavoritesOnly(false),
      });
    }
    if (recentOnly) {
      chips.push({
        id: "recent",
        label: "Recently Used",
        onClear: () => vault.setRecentOnly(false),
      });
    }
    if (colorableOnly) {
      chips.push({
        id: "colorable",
        label: "Colorable Only",
        onClear: () => vault.setColorableOnly(false),
      });
    }
    if (colorFilterHex) {
      chips.push({
        id: "colorhex",
        label: `Color: ${colorFilterHex}`,
        onClear: () => vault.setColorFilterHex(null),
      });
    }
    if (showCrossMode) {
      chips.push({
        id: "crossmode",
        label: "Cross-Mode Assets Included",
        onClear: () => vault.setShowCrossMode(false),
      });
    }
    for (const tag of activeTags) {
      chips.push({
        id: `tag-${tag}`,
        label: `#${tag}`,
        onClear: () => vault.toggleTagFilter(tag),
      });
    }
  }

  if (chips.length === 0) return null;

  return (
    <div className="dc-vault-active-chips" role="region" aria-label="Active Filters">
      <span
        style={{
          fontSize: 9.5,
          fontWeight: 700,
          color: "var(--text-muted)",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          flexShrink: 0,
        }}
      >
        Active:
      </span>
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="dc-vault-active-chip"
          onClick={c.onClear}
          title={`Remove filter: ${c.label}`}
        >
          <span>{c.label}</span>
          <X size={10} aria-hidden="true" />
        </button>
      ))}
      {chips.length > 1 && (
        <button
          type="button"
          className="dc-vault-world-pill"
          style={{ height: 20, fontSize: 9.5 }}
          onClick={() => vault.clearDrawerFilters()}
        >
          Clear All
        </button>
      )}
    </div>
  );
};
