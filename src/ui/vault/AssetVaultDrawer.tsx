import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  FolderPlus,
  Layers,
  Link2,
  Link2Off,
  Maximize2,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from "lucide-react";
import { extractMapUsedAssetCounts } from "@/engine/vaultTaxonomy";
import { resolveToolHighlightedAssetIds } from "@/engine/vaultToolSync";
import { requestConfirm } from "@/store/confirmStore";
import { useDocumentStore } from "@/store/documentStore";
import {
  VAULT_GROUP_BY_OPTIONS,
  VAULT_SORT_OPTIONS,
  useVaultFilteredView,
  useVaultStore,
  type VaultGroupByMode,
  type VaultSortMode,
} from "@/store/vaultStore";
import type { ContextMenuEntry } from "@/ui/common/ContextMenu";
import { VaultBatchBar } from "@/ui/vault/VaultBatchBar";
import { VaultContextualToolTabs } from "@/ui/vault/VaultContextualToolTabs";
import { VaultFilterRail } from "@/ui/vault/VaultFilterRail";
import { VaultQuickLookPopover } from "@/ui/vault/VaultQuickLookPopover";
import { VaultRefinementBar } from "@/ui/vault/VaultRefinementBar";
import { VaultTileCard } from "@/ui/vault/VaultTileCard";
import {
  VAULT_PALETTE_DOTS,
  VaultTemplateCard,
  buildAssetContextMenuEntries,
  equipVaultAsset,
  filterObjectTemplates,
} from "@/ui/vault/vaultShared";
import type { VaultAsset } from "@/types/map";

interface AssetVaultDrawerProps {
  onOpenContextMenu: (
    x: number,
    y: number,
    ariaLabel: string,
    entries: ContextMenuEntry[],
  ) => void;
}

const TILE_SIZES: Record<"sm" | "md" | "lg", { w: number; h: number }> = {
  sm: { w: 84, h: 46 },
  md: { w: 104, h: 58 },
  lg: { w: 132, h: 76 },
};

export const AssetVaultDrawer: React.FC<AssetVaultDrawerProps> = React.memo(({
  onOpenContextMenu,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wdZipInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const colorPopRef = useRef<HTMLDivElement>(null);
  const sortSelectId = useId();
  const groupSelectId = useId();
  const colorPopId = useId();
  const [visibleLimit, setVisibleLimit] = useState(96);
  const [liveStatusMsg, setLiveStatusMsg] = useState("");

  const drawerOpen = useDocumentStore((s) => s.vaultDrawerOpen);
  const activeTool = useDocumentStore((s) => s.activeTool);
  const toolSyncSeq = useDocumentStore((s) => s.toolSyncSeq);
  const activeTerrainAssetId = useDocumentStore((s) => s.activeTerrainAssetId);
  const activeWallAssetId = useDocumentStore((s) => s.activeWallAssetId);
  const wallAutoFillClosed = useDocumentStore((s) => s.wallAutoFillClosed);
  const activePortalAssetId = useDocumentStore((s) => s.activePortalAssetId);
  const activePathAssetId = useDocumentStore((s) => s.activePathAssetId);
  const activeRoofAssetId = useDocumentStore((s) => s.activeRoofAssetId);
  const caveFloorAssetId = useDocumentStore((s) => s.caveFloorAssetId);
  const caveWallAssetId = useDocumentStore((s) => s.caveWallAssetId);
  const waterTextureAssetId = useDocumentStore((s) => s.waterTextureAssetId);
  const scatterAssetIds = useDocumentStore((s) => s.scatterAssetIds);
  const activeDoc = useDocumentStore(
    (s) => s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const docMode = activeDoc.mode;
  const objectTemplates = useDocumentStore((s) => s.objectTemplates);
  const activeTemplateId = useDocumentStore((s) => s.activeTemplateId);
  const selection = useDocumentStore((s) => s.selection);

  const assetById = useVaultStore((s) => s.assetById);
  const searchQuery = useVaultStore((s) => s.searchQuery);
  const sortMode = useVaultStore((s) => s.sortMode);
  const groupBy = useVaultStore((s) => s.groupBy);
  const templatesView = useVaultStore((s) => s.templatesView);
  const templateCategoryFilter = useVaultStore((s) => s.templateCategoryFilter);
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
  const activeKitId = useVaultStore((s) => s.activeKitId);
  const activeSourceId = useVaultStore((s) => s.activeSourceId);
  const favoritesOnly = useVaultStore((s) => s.favoritesOnly);
  const recentOnly = useVaultStore((s) => s.recentOnly);
  const colorableOnly = useVaultStore((s) => s.colorableOnly);
  const colorFilterHex = useVaultStore((s) => s.colorFilterHex);
  const selectedAssetId = useVaultStore((s) => s.selectedAssetId);
  const activeStampAssetId = useVaultStore((s) => s.activeStampAssetId);
  const activeWorldSymbolAssetId = useVaultStore((s) => s.activeWorldSymbolAssetId);
  const multiSelectedIds = useVaultStore((s) => s.multiSelectedIds);
  const autoSyncTool = useVaultStore((s) => s.autoSyncTool);
  const drawerHeightPx = useVaultStore((s) => s.drawerHeightPx);
  const drawerTileSize = useVaultStore((s) => s.drawerTileSize);
  const railCollapsed = useVaultStore((s) => s.railCollapsed);

  const highlightedAssetIds = useMemo(
    () =>
      resolveToolHighlightedAssetIds({
        activeTool,
        docMode,
        activeVaultCategory: activeCategory,
        wallAutoFillClosed,
        activeTerrainAssetId,
        activeWallAssetId,
        activePortalAssetId,
        activePathAssetId,
        activeRoofAssetId,
        caveFloorAssetId,
        caveWallAssetId,
        waterTextureAssetId,
        scatterAssetIds,
        activeStampAssetId,
        activeWorldSymbolAssetId,
        selectedAssetId,
      }),
    [
      activeTool,
      docMode,
      activeCategory,
      wallAutoFillClosed,
      activeTerrainAssetId,
      activeWallAssetId,
      activePortalAssetId,
      activePathAssetId,
      activeRoofAssetId,
      caveFloorAssetId,
      caveWallAssetId,
      waterTextureAssetId,
      scatterAssetIds,
      activeStampAssetId,
      activeWorldSymbolAssetId,
      selectedAssetId,
    ],
  );

  const mapUsedCounts = useMemo(() => extractMapUsedAssetCounts(activeDoc), [activeDoc]);
  const {
    assets: filteredAssets,
    groups: assetGroups,
    crossCategoryHits,
    isFallbackExpanded,
    modeTotalCount,
  } = useVaultFilteredView(docMode, mapUsedCounts);

  const orderedIds = useMemo(() => filteredAssets.map((a) => a.id), [filteredAssets]);
  const multiSet = useMemo(() => new Set(multiSelectedIds), [multiSelectedIds]);

  const filteredTemplates = useMemo(
    () => filterObjectTemplates(objectTemplates, templateCategoryFilter, searchQuery),
    [objectTemplates, templateCategoryFilter, searchQuery],
  );
  const savedTemplateCount = useMemo(
    () => objectTemplates.filter((t) => !t.isBuiltIn).length,
    [objectTemplates],
  );

  const vault = useVaultStore.getState();
  const docStore = useDocumentStore.getState();

  // Reset scroll window smoothly when active filter, sort, or group changes
  useEffect(() => {
    setVisibleLimit(96);
    if (gridRef.current) gridRef.current.scrollTop = 0;
  }, [
    docMode,
    searchQuery,
    sortMode,
    groupBy,
    templatesView,
    templateCategoryFilter,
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
    activeKitId,
    activeSourceId,
    favoritesOnly,
    recentOnly,
    colorableOnly,
    colorFilterHex,
  ]);

  // Announce sort/group changes once to screen readers via polite role="status" live region
  const didMountSortRef = useRef(false);
  useEffect(() => {
    if (!didMountSortRef.current) {
      didMountSortRef.current = true;
      return;
    }
    const label = VAULT_SORT_OPTIONS.find((o) => o.id === sortMode)?.label ?? sortMode;
    setLiveStatusMsg(`Sorted by ${label}, ${filteredAssets.length} items`);
  }, [sortMode, groupBy, filteredAssets.length]);

  // Auto-sync vault view on explicit drawing tool changes (manual Vault browsing is temporary while Sync is ON)
  useEffect(() => {
    if (toolSyncSeq === 0) return;
    const cur = useVaultStore.getState();
    if (!cur.autoSyncTool) return;
    cur.applyToolSync(useDocumentStore.getState().activeTool, docMode);
  }, [toolSyncSeq, docMode]);

  // Normalize Vault view & auto-reset cross-mode filter pills when switching between Battlemap and World Atlas tabs
  const prevDocModeRef = useRef(docMode);
  useEffect(() => {
    const didSwitchMode = prevDocModeRef.current !== docMode;
    prevDocModeRef.current = docMode;
    const cur = useVaultStore.getState();
    if (didSwitchMode) {
      cur.resetCrossModeFilters(docMode);
    }
    if (!cur.autoSyncTool) return;
    cur.applyToolSync(useDocumentStore.getState().activeTool, docMode, { modeChanged: true });
  }, [docMode]);

  // If Wall Auto-Floor is turned OFF while viewing the Auto-Floor (terrain) tab, return smoothly to Walls & Fences
  const prevWallAutoFillRef = useRef(wallAutoFillClosed);
  useEffect(() => {
    const wasOn = prevWallAutoFillRef.current;
    prevWallAutoFillRef.current = wallAutoFillClosed;
    if (wasOn && !wallAutoFillClosed) {
      const curDoc = useDocumentStore.getState();
      const curVault = useVaultStore.getState();
      if (
        docMode === "battlemap" &&
        curDoc.activeTool === "wall" &&
        curVault.autoSyncTool &&
        curVault.activeCategory === "terrain"
      ) {
        curVault.applyToolSync("wall", "battlemap");
      }
    }
  }, [wallAutoFillClosed, docMode]);

  // Listen for '/' hotkey to jump directly into search
  useEffect(() => {
    const onFocusSearch = () => {
      if (!useDocumentStore.getState().vaultDrawerOpen) {
        useDocumentStore.getState().setVaultDrawerOpen(true);
      }
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      });
    };
    window.addEventListener("dc-focus-vault-search", onFocusSearch);
    return () => window.removeEventListener("dc-focus-vault-search", onFocusSearch);
  }, []);

  const handleStartResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = useVaultStore.getState().drawerHeightPx;
    const onMove = (ev: PointerEvent) => {
      useVaultStore.getState().setDrawerHeightPx(startH + (startY - ev.clientY));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const openAssetContextMenu = (e: React.MouseEvent, asset: VaultAsset) => {
    e.preventDefault();
    vault.setSelectedAssetId(asset.id);
    onOpenContextMenu(
      e.clientX,
      e.clientY,
      `Asset: ${asset.displayName}`,
      buildAssetContextMenuEntries(asset),
    );
  };

  const openImportMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const menuWidth = 256;
    onOpenContextMenu(
      Math.max(8, r.right - menuWidth),
      Math.max(8, r.top - 86),
      "Import Assets & Packs",
      [
        {
          type: "item",
          id: "imp-local-files",
          label: "Import Local PNG / WebP / SVG Files…",
          onSelect: () => fileInputRef.current?.click(),
        },
        {
          type: "item",
          id: "imp-wd-zip",
          label: "Import Wonderdraft Asset Pack (.zip)…",
          onSelect: () => wdZipInputRef.current?.click(),
        },
      ],
    );
  };

  const handleSaveTemplateQuick = () => {
    const defaultName = `Custom Group ${savedTemplateCount + 1}`;
    const name = window.prompt("Name this premade object group:", defaultName);
    if (!name) return;
    const ok = docStore.saveCustomObjectTemplate({
      name,
      category: "saved",
      scope: selection?.kind === "object" ? "cluster" : "layer",
      radiusCells: 3.5,
    });
    if (ok) {
      vault.setTemplateCategoryFilter("all");
    }
  };

  // Progressive chunking across grouped sections so 2,000+ grouped tiles stay 60 FPS
  const visibleGroupedSections = useMemo(() => {
    if (groupBy === "none" || assetGroups.length === 0) return [];
    const out: Array<{
      id: string;
      label: string;
      accentHex?: string;
      totalCount: number;
      assets: VaultAsset[];
    }> = [];
    let remaining = visibleLimit;
    for (let i = 0; i < assetGroups.length && remaining > 0; i++) {
      const sec = assetGroups[i];
      const slice = sec.assets.slice(0, remaining);
      out.push({
        id: sec.id,
        label: sec.label,
        accentHex: sec.accentHex,
        totalCount: sec.assets.length,
        assets: slice,
      });
      remaining -= slice.length;
    }
    return out;
  }, [groupBy, assetGroups, visibleLimit]);

  const tileSpec = TILE_SIZES[drawerTileSize];
  const tileStyleVars = {
    "--dc-tile-w": `${tileSpec.w}px`,
    "--dc-thumb-h": `${tileSpec.h}px`,
  } as React.CSSProperties;

  return (
    <section
      className={`dc-vault-drawer ${drawerOpen ? "" : "collapsed"}`}
      style={drawerOpen ? { height: drawerHeightPx } : undefined}
      aria-label="Visual Asset Vault"
    >
      {/* Visually hidden polite live region for dynamic sort/filter announcements */}
      <p role="status" className="dc-visually-hidden">
        {liveStatusMsg}
      </p>

      {/* Draggable Top Resize Handle */}
      {drawerOpen && (
        <div
          className="dc-vault-resizer"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Drag to resize Asset Vault height"
          title="Drag up or down to resize Asset Vault"
          onPointerDown={handleStartResize}
        />
      )}

      {/* Clean Single-Row Studio Vault Toolbar */}
      <div className="dc-vault-drawer-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, flex: 1 }}>
          <button
            type="button"
            className="dc-mini-icon-btn"
            aria-label={drawerOpen ? "Collapse Asset Vault" : "Expand Asset Vault"}
            aria-expanded={drawerOpen}
            onClick={() => docStore.setVaultDrawerOpen(!drawerOpen)}
          >
            {drawerOpen ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronUp size={15} aria-hidden="true" />}
          </button>

          {drawerOpen && (
            <button
              type="button"
              className="dc-mini-icon-btn"
              aria-label={railCollapsed ? "Show Vault Filter Sidebar" : "Hide Vault Filter Sidebar"}
              aria-pressed={!railCollapsed}
              title={railCollapsed ? "Show Filter Rail" : "Collapse Filter Rail for wider grid"}
              onClick={() => vault.setRailCollapsed(!railCollapsed)}
            >
              {railCollapsed ? (
                <PanelLeftOpen size={13} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={13} aria-hidden="true" />
              )}
            </button>
          )}

          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--text-secondary)",
              whiteSpace: "nowrap",
            }}
          >
            Asset Vault
          </span>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              color: "var(--text-muted)",
              whiteSpace: "nowrap",
            }}
            title={
              templatesView
                ? "Filtered prefabs / total prefabs"
                : `${filteredAssets.length} matching of ${modeTotalCount} ${docMode === "world" ? "World" : "Battlemap"} assets`
            }
          >
            {templatesView
              ? `${filteredTemplates.length}/${objectTemplates.length}`
              : `${filteredAssets.length}/${modeTotalCount}`}
          </span>

          {drawerOpen && (
            <>
              <label
                className="dc-search-input"
                style={{ height: 24, minWidth: 150, maxWidth: 260, flex: "1 1 170px", padding: "0 8px" }}
              >
                <Search size={12} aria-hidden="true" style={{ color: "var(--text-muted)", flexShrink: 0 }} />
                <input
                  ref={searchInputRef}
                  type="search"
                  aria-label="Search assets, templates, synonyms, and exclusions"
                  placeholder={
                    templatesView
                      ? "Filter premade templates… (/)"
                      : "Search assets, #tags, -exclude… (/)"
                  }
                  value={searchQuery}
                  onChange={(e) => vault.setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && searchQuery) {
                      e.stopPropagation();
                      vault.setSearchQuery("");
                    }
                  }}
                  style={{ fontSize: 11 }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => vault.setSearchQuery("")}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "var(--text-muted)",
                      cursor: "pointer",
                      padding: 0,
                      display: "inline-flex",
                    }}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
              </label>

              {!templatesView && (
                <>
                  {/* Compact Dominant Color Popover Trigger */}
                  <button
                    type="button"
                    className={`dc-btn dc-btn-ghost dc-vault-color-trigger ${colorFilterHex ? "active" : ""}`}
                    popoverTarget={colorPopId}
                    aria-label="Filter by dominant color"
                    title="Filter assets by dominant color palette"
                    style={{ height: 24, padding: "0 6px", gap: 4, fontSize: 10 }}
                  >
                    {colorFilterHex ? (
                      <span
                        aria-hidden="true"
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: "50%",
                          background: colorFilterHex,
                          border: "1.5px solid #fff",
                        }}
                      />
                    ) : (
                      <Palette size={12} aria-hidden="true" />
                    )}
                  </button>
                  <div
                    id={colorPopId}
                    ref={colorPopRef}
                    popover="auto"
                    className="dc-vault-color-popover"
                    aria-label="Dominant Color Filter"
                  >
                    <div className="dc-vault-color-pop-title">Filter by Color</div>
                    <div className="dc-vault-color-pop-dots">
                      {VAULT_PALETTE_DOTS.map((dot) => (
                        <button
                          key={dot.hex}
                          type="button"
                          aria-label={`Filter color ${dot.name}`}
                          aria-pressed={colorFilterHex === dot.hex}
                          title={dot.name}
                          onClick={() => {
                            vault.setColorFilterHex(colorFilterHex === dot.hex ? null : dot.hex);
                            try {
                              colorPopRef.current?.hidePopover();
                            } catch {
                              // ignore
                            }
                          }}
                          className={`dc-vault-swatch-dot ${colorFilterHex === dot.hex ? "active" : ""}`}
                          style={{ background: dot.hex }}
                        />
                      ))}
                      {colorFilterHex && (
                        <button
                          type="button"
                          className="dc-vault-world-pill"
                          style={{ height: 20, fontSize: 9.5 }}
                          onClick={() => {
                            vault.setColorFilterHex(null);
                            try {
                              colorPopRef.current?.hidePopover();
                            } catch {
                              // ignore
                            }
                          }}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Sort Select */}
                  <div className="dc-vault-sort-wrap" title="Sort Asset Vault grid">
                    <ArrowUpDown size={11} aria-hidden="true" style={{ color: "var(--text-muted)" }} />
                    <label htmlFor={sortSelectId} className="dc-visually-hidden">
                      Sort assets
                    </label>
                    <select
                      id={sortSelectId}
                      className="dc-vault-sort-select"
                      value={sortMode}
                      onChange={(e) => vault.setSortMode(e.target.value as VaultSortMode)}
                    >
                      {VAULT_SORT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Group By Select */}
                  <div className="dc-vault-sort-wrap" title="Group tiles under sticky visual section headers">
                    <Layers size={11} aria-hidden="true" style={{ color: groupBy !== "none" ? "var(--accent-gold)" : "var(--text-muted)" }} />
                    <label htmlFor={groupSelectId} className="dc-visually-hidden">
                      Group assets
                    </label>
                    <select
                      id={groupSelectId}
                      className="dc-vault-sort-select"
                      value={groupBy}
                      onChange={(e) => vault.setGroupBy(e.target.value as VaultGroupByMode)}
                    >
                      {VAULT_GROUP_BY_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <div
          role="toolbar"
          aria-label="Asset Vault Controls"
          style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}
        >
          {drawerOpen && (
            <>
              <button
                type="button"
                className={`dc-btn dc-btn-ghost dc-vault-sync-btn ${autoSyncTool ? "active" : ""}`}
                aria-pressed={autoSyncTool}
                aria-description="Automatically follows the active drawing tool. Manual browsing stays temporary while enabled."
                onClick={() => {
                  const next = !autoSyncTool;
                  vault.setAutoSyncTool(next);
                  if (next) {
                    vault.applyToolSync(activeTool, docMode);
                  }
                  docStore.pushToast(
                    next
                      ? "Asset Vault auto-syncs to active tool"
                      : "Asset Vault pinned (manual browsing mode)",
                  );
                }}
                title={
                  autoSyncTool
                    ? "Auto-Sync ON — Vault follows active tool (click to pin manual browsing)"
                    : "Auto-Sync OFF — Vault is pinned (click to resume following active tool)"
                }
              >
                <span
                  aria-hidden="true"
                  className="dc-vault-sync-dot"
                />
                {autoSyncTool ? <Link2 size={11} aria-hidden="true" /> : <Link2Off size={11} aria-hidden="true" />}
                <span>Sync</span>
              </button>

              {!templatesView && (
                <div
                  className="dc-vault-density-group"
                  role="group"
                  aria-label="Thumbnail density"
                  title="Thumbnail card size (S = compact, M = balanced, L = detailed)"
                >
                  {(["sm", "md", "lg"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className="dc-vault-density-btn"
                      aria-label={`${sz === "sm" ? "Small" : sz === "md" ? "Medium" : "Large"} thumbnails`}
                      aria-pressed={drawerTileSize === sz}
                      onClick={() => vault.setDrawerTileSize(sz)}
                    >
                      {sz[0]}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".png,.webp,.jpg,.jpeg,.svg"
            style={{ display: "none" }}
            onChange={async (e) => {
              if (!e.target.files) return;
              const n = await vault.ingestLocalFiles(e.target.files);
              if (n > 0) docStore.pushToast(`Mounted ${n} loose local asset(s) live!`, "success");
              e.target.value = "";
            }}
          />
          <input
            ref={wdZipInputRef}
            type="file"
            accept=".zip"
            style={{ display: "none" }}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const res = await vault.importWonderdraftPack(file);
                if (res.count > 0) {
                  docStore.pushToast(`Mounted Wonderdraft pack "${res.name}" (${res.count} symbols)!`, "success");
                } else {
                  docStore.pushToast(`No PNG/WebP symbols found inside "${file.name}"`, "warning");
                }
              } catch (err) {
                docStore.pushToast(`Failed importing Wonderdraft zip: ${String(err)}`, "warning");
              }
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 24, fontSize: 11, padding: "0 7px", gap: 4 }}
            onClick={openImportMenu}
            title="Import local PNG/WebP/SVG images or a Wonderdraft .zip asset pack"
          >
            <FolderPlus size={12} aria-hidden="true" />
            <span>Import ▾</span>
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-gold-outline"
            style={{ height: 24, fontSize: 11, padding: "0 8px", gap: 4 }}
            onClick={() => docStore.setVaultExpandedModal(true)}
            title="Open Full Asset Vault, Templates & Live Recolor Studio (Tab)"
          >
            <Maximize2 size={11} aria-hidden="true" />
            <span>Expand</span>
          </button>
        </div>
      </div>

      {/* 2-Pane Split: Shared Mode-Aware 2-Axis Rail + Contextual Grid */}
      {drawerOpen && (
        <div className={`dc-vault-split ${railCollapsed ? "rail-collapsed" : ""}`}>
          {!railCollapsed && (
            <VaultFilterRail
              docMode={docMode}
              mapUsedCounts={mapUsedCounts}
              variant="drawer"
              onOpenContextMenu={onOpenContextMenu}
            />
          )}

          <div className="dc-vault-grid-pane">
            <VaultContextualToolTabs docMode={docMode} />
            <VaultRefinementBar
              docMode={docMode}
              crossCategoryHits={crossCategoryHits}
              isFallbackExpanded={isFallbackExpanded}
              totalDisplayedCount={filteredAssets.length}
              onSaveTemplateQuick={handleSaveTemplateQuick}
            />

            {templatesView ? (
              <div ref={gridRef} className="dc-vault-template-grid dc-scroll">
                {filteredTemplates.map((tpl) => (
                  <VaultTemplateCard
                    key={tpl.id}
                    template={tpl}
                    selected={activeTool === "template" && activeTemplateId === tpl.id}
                    assetById={assetById}
                    onSelect={() => {
                      docStore.selectObjectTemplate(tpl.id);
                      docStore.pushToast(
                        `Equipped Template "${tpl.name}" — click map to stamp (${tpl.items.length} objects)`,
                        "info",
                      );
                    }}
                    onRename={
                      tpl.isBuiltIn
                        ? undefined
                        : () => {
                            const next = window.prompt("Rename saved template:", tpl.name);
                            if (next) docStore.renameObjectTemplate(tpl.id, next);
                          }
                    }
                    onDelete={
                      tpl.isBuiltIn
                        ? undefined
                        : () =>
                            requestConfirm({
                              title: `Delete template "${tpl.name}"?`,
                              message: `Permanently delete this saved template (${tpl.items.length} item${tpl.items.length === 1 ? "" : "s"}) from your library?`,
                              hint: "Existing stamps already placed on maps are unaffected, but this library entry cannot be restored.",
                              confirmLabel: "Delete Template",
                              tone: "danger",
                              onConfirm: () => docStore.deleteObjectTemplate(tpl.id),
                            })
                    }
                  />
                ))}

                {filteredTemplates.length === 0 && (
                  <div className="dc-vault-empty-state">
                    <span>
                      {templateCategoryFilter === "saved"
                        ? "No saved custom templates yet — select any prop cluster and click Save Group."
                        : "No premade templates match your filter."}
                    </span>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 24, fontSize: 11 }}
                      onClick={() => {
                        vault.setSearchQuery("");
                        vault.setTemplateCategoryFilter("all");
                      }}
                    >
                      Show All Prefabs
                    </button>
                  </div>
                )}
              </div>
            ) : groupBy !== "none" && visibleGroupedSections.length > 0 ? (
              <div
                ref={gridRef}
                className="dc-vault-grouped-scroll dc-scroll"
                style={tileStyleVars}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (
                    el.scrollTop + el.clientHeight >= el.scrollHeight - 260 &&
                    visibleLimit < filteredAssets.length
                  ) {
                    setVisibleLimit((n) => Math.min(filteredAssets.length, n + 96));
                  }
                }}
              >
                {visibleGroupedSections.map((sec) => (
                  <section key={sec.id} className="dc-vault-group-section" aria-label={sec.label}>
                    <header className="dc-vault-group-header">
                      {sec.accentHex && (
                        <span
                          aria-hidden="true"
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: "50%",
                            background: sec.accentHex,
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span className="dc-vault-group-title">{sec.label}</span>
                      <span className="dc-vault-group-count">{sec.totalCount}</span>
                    </header>
                    <div className="dc-vault-group-grid">
                      {sec.assets.map((asset) => (
                        <VaultTileCard
                          key={asset.id}
                          asset={asset}
                          variant="drawer"
                          selected={highlightedAssetIds.has(asset.id)}
                          multiSelected={multiSet.has(asset.id)}
                          multiSelectActive={multiSelectedIds.length > 0}
                          orderedIds={orderedIds}
                          mapUsageCount={inThisMapOnly ? mapUsedCounts.get(asset.id) : undefined}
                          onActivate={(a) => equipVaultAsset(a)}
                          onContextMenu={openAssetContextMenu}
                        />
                      ))}
                    </div>
                  </section>
                ))}

                {visibleLimit < filteredAssets.length && (
                  <div className="dc-vault-load-more">
                    <span>
                      Showing {visibleLimit} of {filteredAssets.length} assets — scroll down for more
                    </span>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 22, fontSize: 10 }}
                      onClick={() => setVisibleLimit((n) => Math.min(filteredAssets.length, n + 144))}
                    >
                      Load More
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                ref={gridRef}
                className="dc-vault-grid dc-scroll"
                style={tileStyleVars}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (
                    el.scrollTop + el.clientHeight >= el.scrollHeight - 260 &&
                    visibleLimit < filteredAssets.length
                  ) {
                    setVisibleLimit((n) => Math.min(filteredAssets.length, n + 96));
                  }
                }}
              >
                {filteredAssets.slice(0, visibleLimit).map((asset) => (
                  <VaultTileCard
                    key={asset.id}
                    asset={asset}
                    variant="drawer"
                    selected={highlightedAssetIds.has(asset.id)}
                    multiSelected={multiSet.has(asset.id)}
                    multiSelectActive={multiSelectedIds.length > 0}
                    orderedIds={orderedIds}
                    mapUsageCount={inThisMapOnly ? mapUsedCounts.get(asset.id) : undefined}
                    onActivate={(a) => equipVaultAsset(a)}
                    onContextMenu={openAssetContextMenu}
                  />
                ))}

                {visibleLimit < filteredAssets.length && (
                  <div className="dc-vault-load-more">
                    <span>
                      Showing {visibleLimit} of {filteredAssets.length} assets — scroll down for more
                    </span>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 22, fontSize: 10 }}
                      onClick={() => setVisibleLimit((n) => Math.min(filteredAssets.length, n + 144))}
                    >
                      Load More
                    </button>
                  </div>
                )}

                {filteredAssets.length === 0 && (
                  <div className="dc-vault-empty-state">
                    <span>
                      {inThisMapOnly
                        ? "No Vault assets have been placed on this map yet."
                        : "No assets match your active filter."}
                    </span>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 24, fontSize: 11 }}
                      onClick={() => vault.clearDrawerFilters()}
                    >
                      Reset Filters
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Slim Floating Multi-Select Batch Action Bar */}
            <VaultBatchBar onOpenContextMenu={onOpenContextMenu} />
          </div>
        </div>
      )}

      {/* Lightweight Top-Layer Quick-Look Popover (Spacebar / Eye Button) */}
      <VaultQuickLookPopover />
    </section>
  );
});
