import React, { useMemo, useRef } from "react";
import { BrickWall, PaintBucket } from "lucide-react";
import { matchesBattlemapTheme, matchesMapModeScope } from "@/engine/vaultTaxonomy";
import {
  resolveWallAutoFloorActiveTab,
  shouldShowWallAutoFloorTabs,
} from "@/engine/vaultToolSync";
import { useDocumentStore } from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import type { MapMode } from "@/types/map";

interface VaultContextualToolTabsProps {
  docMode: MapMode;
}

/**
 * Contextual WAI-ARIA tab strip shown above the Asset Vault grid when using Smart Vector Wall
 * with Auto-Floor enabled — letting users toggle directly between Walls & Fences and
 * Auto-Floor (Floors & Terrain) without leaving Wall mode or disabling Auto-Sync.
 */
export const VaultContextualToolTabs: React.FC<VaultContextualToolTabsProps> = React.memo(
  ({ docMode }) => {
    const wallTabRef = useRef<HTMLButtonElement>(null);
    const floorTabRef = useRef<HTMLButtonElement>(null);

    const activeTool = useDocumentStore((s) => s.activeTool);
    const wallAutoFillClosed = useDocumentStore((s) => s.wallAutoFillClosed);
    const activeWallAssetId = useDocumentStore((s) => s.activeWallAssetId);
    const activeTerrainAssetId = useDocumentStore((s) => s.activeTerrainAssetId);

    const allAssets = useVaultStore((s) => s.assets);
    const assetById = useVaultStore((s) => s.assetById);
    const sources = useVaultStore((s) => s.sources);
    const showCrossMode = useVaultStore((s) => s.showCrossMode);
    const activeThemeId = useVaultStore((s) => s.activeThemeId);
    const templatesView = useVaultStore((s) => s.templatesView);
    const inThisMapOnly = useVaultStore((s) => s.inThisMapOnly);
    const favoritesOnly = useVaultStore((s) => s.favoritesOnly);
    const recentOnly = useVaultStore((s) => s.recentOnly);
    const activeKitId = useVaultStore((s) => s.activeKitId);
    const activeCategory = useVaultStore((s) => s.activeCategory);

    const visible = shouldShowWallAutoFloorTabs(activeTool, docMode, wallAutoFillClosed);

    const { wallCount, terrainCount } = useMemo(() => {
      if (!visible) return { wallCount: 0, terrainCount: 0 };
      const enabledSources = new Set(sources.filter((s) => s.enabled).map((s) => s.id));
      let walls = 0;
      let terrains = 0;
      for (let i = 0; i < allAssets.length; i++) {
        const a = allAssets[i];
        if (!enabledSources.has(a.sourceId)) continue;
        if (!matchesMapModeScope(a, docMode, showCrossMode)) continue;
        if (activeThemeId && !matchesBattlemapTheme(a, activeThemeId)) continue;
        if (a.category === "wall") walls++;
        else if (a.category === "terrain") terrains++;
      }
      return { wallCount: walls, terrainCount: terrains };
    }, [visible, allAssets, sources, docMode, showCrossMode, activeThemeId]);

    if (!visible) return null;

    const activeTab = resolveWallAutoFloorActiveTab({
      templatesView,
      inThisMapOnly,
      favoritesOnly,
      recentOnly,
      activeKitId,
      activeCategory,
    });

    const wallAsset = assetById.get(activeWallAssetId);
    const floorAsset = assetById.get(activeTerrainAssetId);
    const wallName =
      wallAsset?.displayName ??
      activeWallAssetId.split("/").pop()?.replace(/\.[^.]+$/, "").replace(/_/g, " ") ??
      "Wall";
    const floorName =
      floorAsset?.displayName ??
      activeTerrainAssetId.split("/").pop()?.replace(/\.[^.]+$/, "").replace(/_/g, " ") ??
      "Floor";

    const selectWallTab = () => {
      const vault = useVaultStore.getState();
      vault.setActiveCategory("wall");
      vault.setActiveCategoryFacet(null);
    };

    const selectFloorTab = () => {
      const vault = useVaultStore.getState();
      vault.setActiveCategory("terrain");
      vault.setActiveCategoryFacet(null);
    };

    const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, current: "wall" | "floor") => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
        e.preventDefault();
        const next: "wall" | "floor" =
          e.key === "Home"
            ? "wall"
            : e.key === "End"
              ? "floor"
              : current === "wall"
                ? "floor"
                : "wall";
        if (next === "wall") {
          selectWallTab();
          wallTabRef.current?.focus();
        } else {
          selectFloorTab();
          floorTabRef.current?.focus();
        }
      }
    };

    return (
      <div className="dc-vault-tool-tabs-bar">
        <div
          className="dc-vault-tool-tabs"
          role="tablist"
          aria-label="Wall and Auto-Floor Material Tabs"
        >
          <button
            ref={wallTabRef}
            type="button"
            role="tab"
            className="dc-vault-tool-tab"
            aria-selected={activeTab === "wall"}
            tabIndex={activeTab === "floor" ? -1 : 0}
            title={`Walls & Fences — Active: ${wallName}`}
            onClick={selectWallTab}
            onKeyDown={(e) => handleTabKeyDown(e, "wall")}
          >
            {wallAsset?.thumbUrl ? (
              <img
                src={wallAsset.thumbUrl}
                alt=""
                className="dc-vault-tool-tab-thumb"
              />
            ) : (
              <BrickWall size={12} aria-hidden="true" style={{ flexShrink: 0 }} />
            )}
            <span className="dc-vault-tool-tab-title">Walls</span>
            <span className="dc-vault-tool-tab-name">{wallName}</span>
            <span className="dc-vault-tool-tab-count">{wallCount}</span>
          </button>

          <button
            ref={floorTabRef}
            type="button"
            role="tab"
            className="dc-vault-tool-tab emerald"
            aria-selected={activeTab === "floor"}
            tabIndex={activeTab === "floor" ? 0 : -1}
            title={`Auto-Floor (Floors & Terrain) — Active: ${floorName}. Clicking any floor updates Auto-Floor while keeping you on the Wall tool.`}
            onClick={selectFloorTab}
            onKeyDown={(e) => handleTabKeyDown(e, "floor")}
          >
            {floorAsset?.thumbUrl ? (
              <img
                src={floorAsset.thumbUrl}
                alt=""
                className="dc-vault-tool-tab-thumb"
              />
            ) : (
              <PaintBucket size={12} aria-hidden="true" style={{ flexShrink: 0 }} />
            )}
            <span className="dc-vault-tool-tab-title">Auto-Floor</span>
            <span className="dc-vault-tool-tab-name">{floorName}</span>
            <span className="dc-vault-tool-tab-count">{terrainCount}</span>
          </button>
        </div>

        <span className="dc-vault-tool-tabs-hint">
          {activeTab === "floor"
            ? "Pick any floor — stays on Wall tool"
            : "Auto-Floor active"}
        </span>
      </div>
    );
  },
);
