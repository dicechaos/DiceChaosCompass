import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  FolderHeart,
  Globe,
  Layers,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Plus,
  Star,
} from "lucide-react";
import { isNativeColorableAsset } from "@/engine/colorShader";
import {
  BATTLEMAP_THEMES,
  WORLD_BIOMES,
  isWorldModeAsset,
  matchesBattlemapTheme,
  matchesMapModeScope,
  matchesWorldBiome,
} from "@/engine/vaultTaxonomy";
import { requestConfirm } from "@/store/confirmStore";
import { useDocumentStore } from "@/store/documentStore";
import {
  WORLD_ASSET_GROUPS,
  formatVaultSourceLabel,
  useVaultStore,
} from "@/store/vaultStore";
import {
  BATTLEMAP_CATEGORIES,
  SOURCE_BADGE,
} from "@/ui/vault/vaultShared";
import type { ContextMenuEntry } from "@/ui/common/ContextMenu";
import type { MapMode } from "@/types/map";

interface VaultFilterRailProps {
  docMode: MapMode;
  mapUsedCounts: Map<string, number>;
  variant: "drawer" | "modal";
  onOpenContextMenu: (
    x: number,
    y: number,
    ariaLabel: string,
    entries: ContextMenuEntry[],
  ) => void;
}

export const VaultFilterRail: React.FC<VaultFilterRailProps> = React.memo(
  ({ docMode, mapUsedCounts, variant, onOpenContextMenu }) => {
    const [dropKitId, setDropKitId] = useState<string | null>(null);

    const objectTemplates = useDocumentStore((s) => s.objectTemplates);
    const docStore = useDocumentStore.getState();

    const allAssets = useVaultStore((s) => s.assets);
    const assetById = useVaultStore((s) => s.assetById);
    const sources = useVaultStore((s) => s.sources);
    const biomeKits = useVaultStore((s) => s.biomeKits);
    const templatesView = useVaultStore((s) => s.templatesView);
    const activeCategory = useVaultStore((s) => s.activeCategory);
    const activeCategoryFacet = useVaultStore((s) => s.activeCategoryFacet);
    const activeThemeId = useVaultStore((s) => s.activeThemeId);
    const activeWorldGroup = useVaultStore((s) => s.activeWorldGroup);
    const activeWorldBiomeId = useVaultStore((s) => s.activeWorldBiomeId);
    const inThisMapOnly = useVaultStore((s) => s.inThisMapOnly);
    const showCrossMode = useVaultStore((s) => s.showCrossMode);
    const activeSourceId = useVaultStore((s) => s.activeSourceId);
    const activeKitId = useVaultStore((s) => s.activeKitId);
    const favoritesOnly = useVaultStore((s) => s.favoritesOnly);
    const recentOnly = useVaultStore((s) => s.recentOnly);
    const recentAssetIds = useVaultStore((s) => s.recentAssetIds);
    const colorableOnly = useVaultStore((s) => s.colorableOnly);
    const collapsedTreeSections = useVaultStore((s) => s.collapsedTreeSections);

    const vault = useVaultStore.getState();

    // Compute mode-scoped + cross-axis live counts in a single O(N) pass
    const counts = useMemo(() => {
      const enabledSources = new Set(sources.filter((s) => s.enabled).map((s) => s.id));
      let modeTotal = 0;
      let favs = 0;
      let colorable = 0;
      let worldSymbols = 0;
      let worldTextures = 0;
      const byCat: Record<string, number> = {};
      const byTheme: Record<string, number> = {};
      const byThemeTotal: Record<string, number> = {};
      const byWorldGroup: Record<string, number> = {};
      const byWorldBiome: Record<string, number> = {};
      const byWorldBiomeTotal: Record<string, number> = {};

      const isWorld = docMode === "world";
      const scopeByCatForThemes =
        !isWorld && activeCategory !== "all" && activeCategory !== "symbol";

      for (let i = 0; i < allAssets.length; i++) {
        const a = allAssets[i];
        if (!enabledSources.has(a.sourceId)) continue;
        if (!matchesMapModeScope(a, docMode, showCrossMode)) continue;

        modeTotal++;
        if (a.isFavorite) favs++;
        if (isNativeColorableAsset(a)) colorable++;

        if (isWorldModeAsset(a)) {
          if (a.category === "terrain") {
            worldTextures++;
          } else {
            worldSymbols++;
            const passesBiome = !activeWorldBiomeId || matchesWorldBiome(a, activeWorldBiomeId);
            if (passesBiome && a.worldGroup) {
              byWorldGroup[a.worldGroup] = (byWorldGroup[a.worldGroup] ?? 0) + 1;
            }
            for (let b = 0; b < WORLD_BIOMES.length; b++) {
              const bId = WORLD_BIOMES[b].id;
              if (matchesWorldBiome(a, bId)) {
                byWorldBiomeTotal[bId] = (byWorldBiomeTotal[bId] ?? 0) + 1;
                if (!activeWorldGroup || a.worldGroup === activeWorldGroup) {
                  byWorldBiome[bId] = (byWorldBiome[bId] ?? 0) + 1;
                }
              }
            }
          }
        } else {
          const passesTheme = !activeThemeId || matchesBattlemapTheme(a, activeThemeId);
          if (passesTheme) {
            byCat[a.category] = (byCat[a.category] ?? 0) + 1;
          }
          for (let t = 0; t < BATTLEMAP_THEMES.length; t++) {
            const tId = BATTLEMAP_THEMES[t].id;
            if (matchesBattlemapTheme(a, tId)) {
              byThemeTotal[tId] = (byThemeTotal[tId] ?? 0) + 1;
              if (!scopeByCatForThemes || a.category === activeCategory) {
                byTheme[tId] = (byTheme[tId] ?? 0) + 1;
              }
            }
          }
        }
      }

      let inThisMapCount = 0;
      for (const id of mapUsedCounts.keys()) {
        if (assetById.has(id)) inThisMapCount++;
      }

      let recentCount = 0;
      for (let i = 0; i < recentAssetIds.length; i++) {
        const a = assetById.get(recentAssetIds[i]);
        if (a && enabledSources.has(a.sourceId) && matchesMapModeScope(a, docMode, showCrossMode)) {
          recentCount++;
        }
      }

      return {
        modeTotal,
        favs,
        colorable,
        worldSymbols,
        worldTextures,
        inThisMapCount,
        recentCount,
        byCat,
        byTheme,
        byThemeTotal,
        byWorldGroup,
        byWorldBiome,
        byWorldBiomeTotal,
      };
    }, [
      allAssets,
      assetById,
      sources,
      docMode,
      showCrossMode,
      activeCategory,
      activeThemeId,
      activeWorldGroup,
      activeWorldBiomeId,
      mapUsedCounts,
      recentAssetIds,
    ]);

    const handleCreateCollection = () => {
      const name = window.prompt("New Collection name (e.g. Strahd Campaign, Tavern Clutter):");
      if (!name) return;
      const newId = vault.createBiomeKit(name);
      if (newId) {
        docStore.pushToast(`Created collection "${name.trim()}"`, "success");
      }
    };

    const handleDropOnCollection = (e: React.DragEvent, kitId: string, kitName: string) => {
      e.preventDefault();
      setDropKitId(null);
      const batchRaw = e.dataTransfer.getData("application/x-dicechaos-asset-batch");
      if (batchRaw) {
        try {
          const ids = JSON.parse(batchRaw) as string[];
          if (Array.isArray(ids) && ids.length > 0) {
            const added = vault.batchAddAssetsToKit(kitId, ids);
            docStore.pushToast(
              added > 0
                ? `Added ${added} asset${added === 1 ? "" : "s"} to "${kitName}"`
                : `Already in "${kitName}"`,
              added > 0 ? "success" : "info",
            );
            return;
          }
        } catch {
          // fallback to single
        }
      }
      const singleId = e.dataTransfer.getData("application/x-dicechaos-asset");
      if (singleId) {
        const added = vault.batchAddAssetsToKit(kitId, [singleId]);
        docStore.pushToast(
          added > 0 ? `Added asset to "${kitName}"` : `Already in "${kitName}"`,
          added > 0 ? "success" : "info",
        );
      }
    };

    const renderSectionToggle = (
      key: string,
      label: string,
      count?: number,
      rightSlot?: React.ReactNode,
    ) => {
      const isCollapsed = Boolean(collapsedTreeSections[key]);
      return (
        <div className="dc-vault-tree-section-row">
          <button
            type="button"
            className="dc-vault-tree-section-btn"
            aria-expanded={!isCollapsed}
            onClick={() => vault.toggleTreeSection(key)}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              {isCollapsed ? (
                <ChevronRight size={11} aria-hidden="true" />
              ) : (
                <ChevronDown size={11} aria-hidden="true" />
              )}
              <span>{label}</span>
            </span>
            {count !== undefined && (
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 9.5, opacity: 0.72 }}>
                {count}
              </span>
            )}
          </button>
          {rightSlot}
        </div>
      );
    };

    const isAllModeActive =
      !templatesView &&
      !inThisMapOnly &&
      !favoritesOnly &&
      !recentOnly &&
      !colorableOnly &&
      !activeKitId &&
      !activeThemeId &&
      !activeWorldGroup &&
      !activeWorldBiomeId &&
      activeCategory === "all";

    return (
      <nav
        className={`dc-vault-tree dc-scroll ${variant === "modal" ? "modal-variant" : ""}`}
        aria-label="Asset Vault Navigation"
      >
        {/* 1. QUICK VIEWS */}
        <div className="dc-vault-tree-heading">Quick Views</div>

        <button
          type="button"
          className={`dc-vault-tree-btn emerald ${inThisMapOnly ? "active" : ""}`}
          title="Assets already placed on the active map (sorted by usage)"
          onClick={() => {
            vault.setInThisMapOnly(!inThisMapOnly);
          }}
        >
          <MapPin size={11} aria-hidden="true" style={{ color: "#34D399" }} />
          <span className="dc-vault-tree-label">In This Map</span>
          <span className="dc-vault-tree-count">{counts.inThisMapCount}</span>
        </button>

        {docMode !== "world" && (
          <button
            type="button"
            className={`dc-vault-tree-btn ${templatesView ? "active" : ""}`}
            onClick={() => {
              vault.setTemplatesView(true);
              if (variant === "drawer") docStore.setActiveTool("template", { skipVaultSync: true });
            }}
            title="Premade multi-object templates & saved custom groups (T)"
          >
            <LayoutGrid size={11} aria-hidden="true" style={{ color: "var(--accent-gold)" }} />
            <span className="dc-vault-tree-label">Templates (Prefabs)</span>
            <span className="dc-vault-tree-count">{objectTemplates.length}</span>
          </button>
        )}

        <button
          type="button"
          className={`dc-vault-tree-btn ${isAllModeActive ? "active" : ""}`}
          onClick={() => {
            vault.clearDrawerFilters();
          }}
        >
          <Layers size={11} aria-hidden="true" />
          <span className="dc-vault-tree-label">
            {showCrossMode
              ? "All Studio Assets"
              : docMode === "world"
                ? "All World Assets"
                : "All Battlemap"}
          </span>
          <span className="dc-vault-tree-count">{counts.modeTotal}</span>
        </button>

        <button
          type="button"
          className={`dc-vault-tree-btn ${favoritesOnly ? "active" : ""}`}
          onClick={() => {
            vault.setFavoritesOnly(!favoritesOnly);
          }}
        >
          <Star size={11} aria-hidden="true" fill={favoritesOnly ? "currentColor" : "none"} />
          <span className="dc-vault-tree-label">Favorites</span>
          <span className="dc-vault-tree-count">{counts.favs}</span>
        </button>

        <button
          type="button"
          className={`dc-vault-tree-btn cyan ${recentOnly ? "active" : ""}`}
          onClick={() => {
            vault.setRecentOnly(!recentOnly);
          }}
        >
          <Clock size={11} aria-hidden="true" />
          <span className="dc-vault-tree-label">Recently Used</span>
          <span className="dc-vault-tree-count">{counts.recentCount}</span>
        </button>

        <button
          type="button"
          className={`dc-vault-tree-btn violet ${colorableOnly ? "active" : ""}`}
          title="Native colorable, paintable, or RGB-tintable assets"
          onClick={() => {
            vault.setColorableOnly(!colorableOnly);
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              flexShrink: 0,
              background: "conic-gradient(#EF4444, #F59E0B, #10B981, #3B82F6, #A855F7, #EF4444)",
            }}
          />
          <span className="dc-vault-tree-label">Colorable</span>
          <span className="dc-vault-tree-count">{counts.colorable}</span>
        </button>

        {/* 2. AXIS 1 — TOOL TYPES / WORLD CATEGORIES */}
        {docMode === "world" ? (
          <>
            <div className="dc-vault-tree-heading">World Categories</div>
            <button
              type="button"
              className={`dc-vault-tree-btn ${
                !templatesView &&
                !inThisMapOnly &&
                activeCategory === "symbol" &&
                !activeWorldGroup &&
                !activeKitId &&
                !favoritesOnly &&
                !recentOnly
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                vault.setActiveWorldGroup(null);
                vault.setActiveCategory("symbol");
              }}
            >
              <Globe size={11} aria-hidden="true" />
              <span className="dc-vault-tree-label">All World Symbols</span>
              <span className="dc-vault-tree-count">{counts.worldSymbols}</span>
            </button>
            <button
              type="button"
              className={`dc-vault-tree-btn cyan ${
                !templatesView &&
                activeCategory === "terrain" &&
                activeCategoryFacet === "world_texture"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                vault.setActiveWorldBiomeId(null);
                vault.setActiveWorldGroup(null);
                vault.setActiveCategory("terrain");
                vault.setActiveCategoryFacet("world_texture");
              }}
            >
              <MapIcon size={11} aria-hidden="true" />
              <span className="dc-vault-tree-label">Atlas Paper &amp; Ocean</span>
              <span className="dc-vault-tree-count">{counts.worldTextures}</span>
            </button>
            {WORLD_ASSET_GROUPS.map((wg) => {
              const isAct = !templatesView && activeWorldGroup === wg.id;
              const cnt = counts.byWorldGroup[wg.id] ?? 0;
              return (
                <button
                  key={wg.id}
                  type="button"
                  className={`dc-vault-tree-btn cyan ${isAct ? "active" : ""}`}
                  style={cnt === 0 && !isAct ? { opacity: 0.48 } : undefined}
                  onClick={() => vault.setActiveWorldGroup(isAct ? null : wg.id)}
                >
                  <span className="dc-vault-tree-label">{wg.label}</span>
                  <span className="dc-vault-tree-count">{cnt}</span>
                </button>
              );
            })}

            {/* AXIS 2 — WORLD REGION BIOMES */}
            {renderSectionToggle("biomes", "Region Biomes", WORLD_BIOMES.length)}
            {!collapsedTreeSections["biomes"] &&
              WORLD_BIOMES.map((biome) => {
                const isAct = !templatesView && activeWorldBiomeId === biome.id;
                const scopedCnt = counts.byWorldBiome[biome.id] ?? 0;
                const totalCnt = counts.byWorldBiomeTotal[biome.id] ?? 0;
                return (
                  <button
                    key={biome.id}
                    type="button"
                    className={`dc-vault-tree-btn cyan ${isAct ? "active" : ""}`}
                    style={scopedCnt === 0 && !isAct ? { opacity: 0.48 } : undefined}
                    title={`${biome.label} (${scopedCnt} in current view · ${totalCnt} total World symbols)`}
                    onClick={() => {
                      if (scopedCnt === 0 && totalCnt > 0 && activeWorldGroup) {
                        vault.setActiveWorldGroup(null);
                      }
                      vault.setActiveWorldBiomeId(isAct ? null : biome.id);
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: biome.accentHex,
                        flexShrink: 0,
                      }}
                    />
                    <span className="dc-vault-tree-label">{biome.label}</span>
                    <span className="dc-vault-tree-count">{scopedCnt}</span>
                  </button>
                );
              })}
          </>
        ) : (
          <>
            <div className="dc-vault-tree-heading">Tool Types</div>
            {BATTLEMAP_CATEGORIES.map((cat) => {
              const isAct =
                !templatesView &&
                !inThisMapOnly &&
                activeCategory === cat.id &&
                !activeKitId &&
                !favoritesOnly &&
                !recentOnly;
              const cnt = counts.byCat[cat.id] ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`dc-vault-tree-btn ${isAct ? "active" : ""}`}
                  style={cnt === 0 && !isAct ? { opacity: 0.48 } : undefined}
                  onClick={() => {
                    vault.setActiveCategory(isAct && activeThemeId ? "all" : cat.id);
                  }}
                >
                  <span className="dc-vault-tree-label">{cat.label}</span>
                  <span className="dc-vault-tree-count">{cnt}</span>
                </button>
              );
            })}

            {/* AXIS 2 — CROSS-CUTTING SCENE THEMES */}
            {renderSectionToggle("themes", "Scene Themes", BATTLEMAP_THEMES.length)}
            {!collapsedTreeSections["themes"] &&
              BATTLEMAP_THEMES.map((theme) => {
                const isAct = !templatesView && activeThemeId === theme.id;
                const scopedCnt = counts.byTheme[theme.id] ?? 0;
                const totalCnt = counts.byThemeTotal[theme.id] ?? 0;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className={`dc-vault-tree-btn cyan ${isAct ? "active" : ""}`}
                    style={scopedCnt === 0 && !isAct ? { opacity: 0.48 } : undefined}
                    title={`${theme.label} — filters Props, Walls, Doors, Floors & Paths (${scopedCnt} in active tool · ${totalCnt} total)`}
                    onClick={() => {
                      if (scopedCnt === 0 && totalCnt > 0 && activeCategory !== "all") {
                        vault.setActiveCategory("all");
                      }
                      vault.setActiveThemeId(isAct ? null : theme.id);
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: theme.accentHex,
                        flexShrink: 0,
                      }}
                    />
                    <span className="dc-vault-tree-label">{theme.label}</span>
                    <span className="dc-vault-tree-count">{scopedCnt}</span>
                  </button>
                );
              })}
          </>
        )}

        {/* 3. USER-OWNED PERSISTENT COLLECTIONS (Drag & Drop Target!) */}
        {renderSectionToggle(
          "collections",
          "My Collections",
          biomeKits.length,
          <button
            type="button"
            className="dc-mini-icon-btn"
            style={{ width: 18, height: 18, marginTop: 4 }}
            aria-label="Create New Collection"
            title="Create New Collection"
            onClick={handleCreateCollection}
          >
            <Plus size={11} aria-hidden="true" />
          </button>,
        )}
        {!collapsedTreeSections["collections"] && (
          <>
            {biomeKits.length === 0 ? (
              <div className="dc-vault-tree-empty">
                <FolderHeart size={11} aria-hidden="true" style={{ opacity: 0.65, flexShrink: 0 }} />
                <span>Click + to save custom asset packs</span>
              </div>
            ) : (
              biomeKits.map((kit) => (
                <button
                  key={kit.id}
                  type="button"
                  className={`dc-vault-tree-btn violet ${
                    !templatesView && activeKitId === kit.id ? "active" : ""
                  } ${dropKitId === kit.id ? "drop-target" : ""}`}
                  title={`Collection "${kit.name}" (${kit.assetIds.length} items) — Drop assets here or right-click to manage`}
                  onClick={() => {
                    vault.setActiveKitId(activeKitId === kit.id ? null : kit.id);
                  }}
                  onDragOver={(e) => {
                    if (
                      e.dataTransfer.types.includes("application/x-dicechaos-asset") ||
                      e.dataTransfer.types.includes("application/x-dicechaos-asset-batch")
                    ) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "copy";
                      if (dropKitId !== kit.id) setDropKitId(kit.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (dropKitId === kit.id) setDropKitId(null);
                  }}
                  onDrop={(e) => handleDropOnCollection(e, kit.id, kit.name)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onOpenContextMenu(e.clientX, e.clientY, `Collection: ${kit.name}`, [
                      {
                        type: "item",
                        id: "kit-ren",
                        label: "Rename Collection…",
                        onSelect: () => {
                          const next = window.prompt("Rename Collection:", kit.name);
                          if (next) vault.renameBiomeKit(kit.id, next);
                        },
                      },
                      {
                        type: "item",
                        id: "kit-del",
                        label: "Delete Collection",
                        danger: true,
                        onSelect: () =>
                          requestConfirm({
                            title: `Delete collection "${kit.name}"?`,
                            message: `Permanently remove "${kit.name}" (${kit.assetIds.length} saved link${kit.assetIds.length === 1 ? "" : "s"}) from My Collections?`,
                            hint: "Assets stay in the vault, but this collection grouping cannot be undone.",
                            confirmLabel: "Delete Collection",
                            tone: "danger",
                            onConfirm: () => vault.deleteBiomeKit(kit.id),
                          }),
                      },
                    ]);
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: kit.accentHex,
                      flexShrink: 0,
                    }}
                  />
                  <span className="dc-vault-tree-label">{kit.name}</span>
                  <span className="dc-vault-tree-count">{kit.assetIds.length}</span>
                </button>
              ))
            )}
          </>
        )}

        {/* 4. PACKS & SOURCES (Collapsible) */}
        {renderSectionToggle("packs", "Packs & Sources", sources.length)}
        {!collapsedTreeSections["packs"] &&
          sources.map((src) => (
            <button
              key={src.id}
              type="button"
              className={`dc-vault-tree-btn ${
                !templatesView && activeSourceId === src.id ? "active" : ""
              }`}
              style={!src.enabled ? { opacity: 0.45 } : undefined}
              onClick={() => vault.setActiveSourceId(activeSourceId === src.id ? null : src.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                onOpenContextMenu(e.clientX, e.clientY, `Source: ${src.name}`, [
                  {
                    type: "item",
                    id: "src-toggle",
                    label: src.enabled ? "Disable Source" : "Enable Source",
                    checked: src.enabled,
                    onSelect: () => vault.toggleSourceEnabled(src.id),
                  },
                  {
                    type: "item",
                    id: "src-rm",
                    label: "Unmount Source",
                    danger: true,
                    disabled: sources.length <= 1,
                    onSelect: () =>
                      requestConfirm({
                        title: `Unmount "${formatVaultSourceLabel(src.name)}"?`,
                        message: `Remove this asset source (${src.assetCount} indexed assets) from the vault?`,
                        hint: "Maps using assets from this pack may show missing sprites until the pack is re-mounted.",
                        confirmLabel: "Unmount Source",
                        tone: "danger",
                        onConfirm: () => vault.removeSource(src.id),
                      }),
                  },
                ]);
              }}
              title={`${src.name} (${src.assetCount} assets · ${src.ramEstimateMb} MB) — Click to filter, right-click to disable/unmount`}
            >
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 8,
                  padding: "1px 3px",
                  borderRadius: 3,
                  background: "rgba(255,255,255,0.06)",
                  color: src.kind === "dcpack" ? "var(--text-muted)" : "#7DD3FC",
                  flexShrink: 0,
                }}
              >
                {SOURCE_BADGE[src.kind]}
              </span>
              <span className="dc-vault-tree-label">{formatVaultSourceLabel(src.name)}</span>
              <span className="dc-vault-tree-count">{src.assetCount}</span>
            </button>
          ))}

        {/* 5. CROSS-MODE ESCAPE HATCH */}
        <div className="dc-vault-crossmode-foot">
          <button
            type="button"
            className={`dc-vault-world-pill ${showCrossMode ? "cyan active" : ""}`}
            aria-pressed={showCrossMode}
            style={{ width: "100%", justifyContent: "center" }}
            title="Temporarily show assets from the other map mode alongside the current catalog"
            onClick={() => vault.setShowCrossMode(!showCrossMode)}
          >
            <Globe size={10} aria-hidden="true" />
            <span>
              {showCrossMode
                ? "Showing All Modes"
                : docMode === "world"
                  ? "+ Show Battlemap Assets"
                  : "+ Show World Symbols"}
            </span>
          </button>
        </div>
      </nav>
    );
  },
);
