import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  BookmarkPlus,
  FolderPlus,
  Layers,
  LayoutGrid,
  PackagePlus,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Stamp,
  X,
} from "lucide-react";
import { extractMapUsedAssetCounts, formatAssetFootprint } from "@/engine/vaultTaxonomy";
import { requestConfirm } from "@/store/confirmStore";
import { useDocumentStore } from "@/store/documentStore";
import {
  VAULT_GROUP_BY_OPTIONS,
  VAULT_SORT_OPTIONS,
  formatAssetCategoryLabel,
  formatVaultSourceLabel,
  useVaultFilteredView,
  useVaultStore,
  type VaultGroupByMode,
  type VaultSortMode,
} from "@/store/vaultStore";
import { DiceLogo } from "@/ui/common/DiceLogo";
import { ModalDialog } from "@/ui/common/ModalDialog";
import { ColorStudioPanel } from "@/ui/workspace/ColorStudioPanel";
import { VaultBatchBar } from "@/ui/vault/VaultBatchBar";
import { VaultContextualToolTabs } from "@/ui/vault/VaultContextualToolTabs";
import { VaultFilterRail } from "@/ui/vault/VaultFilterRail";
import { VaultRefinementBar } from "@/ui/vault/VaultRefinementBar";
import { VaultTileCard } from "@/ui/vault/VaultTileCard";
import { TemplatePrefabPreview } from "@/ui/vault/TemplatePrefabPreview";
import {
  VAULT_PALETTE_DOTS,
  VaultTemplateCard,
  buildAssetContextMenuEntries,
  equipVaultAsset,
  filterObjectTemplates,
} from "@/ui/vault/vaultShared";
import type { ContextMenuEntry } from "@/ui/common/ContextMenu";
import type { VaultAsset } from "@/types/map";

interface AssetVaultModalProps {
  onOpenContextMenu: (
    x: number,
    y: number,
    ariaLabel: string,
    entries: ContextMenuEntry[],
  ) => void;
}

export const AssetVaultModal: React.FC<AssetVaultModalProps> = ({
  onOpenContextMenu,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wdZipInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const sortSelectId = useId();
  const groupSelectId = useId();
  const [newTagInput, setNewTagInput] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(120);

  const open = useDocumentStore((s) => s.vaultExpandedModal);
  const activeRecolor = useDocumentStore((s) => s.activeRecolor);
  const activeDoc = useDocumentStore(
    (s) => s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const docMode = activeDoc.mode;
  const objectTemplates = useDocumentStore((s) => s.objectTemplates);
  const activeTemplateId = useDocumentStore((s) => s.activeTemplateId);
  const templateScale = useDocumentStore((s) => s.templateScale);
  const templateRotationRad = useDocumentStore((s) => s.templateRotationRad);
  const templateFlipX = useDocumentStore((s) => s.templateFlipX);
  const templateFlipY = useDocumentStore((s) => s.templateFlipY);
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
  const activeSourceId = useVaultStore((s) => s.activeSourceId);
  const activeKitId = useVaultStore((s) => s.activeKitId);
  const favoritesOnly = useVaultStore((s) => s.favoritesOnly);
  const recentOnly = useVaultStore((s) => s.recentOnly);
  const colorableOnly = useVaultStore((s) => s.colorableOnly);
  const colorFilterHex = useVaultStore((s) => s.colorFilterHex);
  const thumbnailSizePx = useVaultStore((s) => s.thumbnailSizePx);
  const selectedAssetId = useVaultStore((s) => s.selectedAssetId);
  const multiSelectedIds = useVaultStore((s) => s.multiSelectedIds);

  const mapUsedCounts = useMemo(() => extractMapUsedAssetCounts(activeDoc), [activeDoc]);
  const {
    assets: filteredAssets,
    groups: assetGroups,
    crossCategoryHits,
    isFallbackExpanded,
  } = useVaultFilteredView(docMode, mapUsedCounts);

  const orderedIds = useMemo(() => filteredAssets.map((a) => a.id), [filteredAssets]);
  const multiSet = useMemo(() => new Set(multiSelectedIds), [multiSelectedIds]);

  const filteredTemplates = useMemo(
    () => filterObjectTemplates(objectTemplates, templateCategoryFilter, searchQuery),
    [objectTemplates, templateCategoryFilter, searchQuery],
  );
  const selectedAsset = useVaultStore((s) =>
    s.selectedAssetId ? s.getAssetById(s.selectedAssetId) : undefined,
  );
  const selectedTemplate = useMemo(
    () => objectTemplates.find((t) => t.id === activeTemplateId) ?? filteredTemplates[0] ?? null,
    [objectTemplates, activeTemplateId, filteredTemplates],
  );

  const vault = useVaultStore.getState();
  const docStore = useDocumentStore.getState();

  useEffect(() => {
    setVisibleLimit(120);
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
    activeSourceId,
    activeKitId,
    favoritesOnly,
    recentOnly,
    colorableOnly,
    colorFilterHex,
  ]);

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

  const equipAssetAndClose = (asset: VaultAsset) => {
    equipVaultAsset(asset, { closeModal: true, toast: true });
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

  const rotDeg = Math.round((((templateRotationRad * 180) / Math.PI) % 360 + 360) % 360);

  return (
    <ModalDialog
      open={open}
      onClose={() => docStore.setVaultExpandedModal(false)}
      title="Asset Vault — Library, Premade Templates & Live Recolor Studio"
      icon={<DiceLogo size={20} />}
      maxWidthPx={1360}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "236px minmax(0, 1fr) 300px",
          gap: 14,
          height: "76vh",
          minHeight: 540,
        }}
      >
        {/* Left: Unified Mode-Aware 2-Axis Rail + Quick Import Triggers */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            minHeight: 0,
            borderRight: "1px solid var(--border-subtle)",
            paddingRight: 8,
            gap: 8,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, padding: "0 4px" }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.07em",
                color: "var(--text-muted)",
              }}
            >
              {docMode === "world" ? "WORLD ATLAS LIBRARY" : "BATTLEMAP LIBRARY"}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".png,.webp,.jpg,.jpeg,.svg"
              style={{ display: "none" }}
              onChange={async (e) => {
                if (!e.target.files) return;
                const n = await vault.ingestLocalFiles(e.target.files);
                if (n > 0) docStore.pushToast(`Mounted ${n} local asset(s)`, "success");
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
                    docStore.pushToast(`No symbols found inside "${file.name}"`, "warning");
                  }
                } catch (err) {
                  docStore.pushToast(`Failed importing Wonderdraft zip: ${String(err)}`, "warning");
                }
                e.target.value = "";
              }}
            />
            <div style={{ display: "flex", gap: 4 }}>
              <button
                type="button"
                className="dc-mini-icon-btn"
                aria-label="Import Wonderdraft Asset Pack"
                title="Import Wonderdraft Asset Pack (.zip)"
                onClick={() => wdZipInputRef.current?.click()}
              >
                <PackagePlus size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="dc-mini-icon-btn"
                aria-label="Add Local Folder or Images"
                title="Add Local Folder / PNGs"
                onClick={() => fileInputRef.current?.click()}
              >
                <FolderPlus size={13} aria-hidden="true" />
              </button>
            </div>
          </div>

          <VaultFilterRail
            docMode={docMode}
            mapUsedCounts={mapUsedCounts}
            variant="modal"
            onOpenContextMenu={onOpenContextMenu}
          />
        </div>

        {/* Center: Smart Search + Sort + Group By + Shared Refinement Bar + Responsive Grid */}
        <div
          className="dc-vault-grid-pane"
          style={{ gap: 8, position: "relative" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
            <label className="dc-search-input" style={{ flex: 1, minWidth: 190 }}>
              <Search size={14} aria-hidden="true" style={{ color: "var(--text-muted)" }} />
              <input
                type="search"
                aria-label="Search assets, templates, synonyms, and exclusions"
                placeholder={
                  templatesView
                    ? "Search premade templates (camp, speakeasy, crypt, cave…)"
                    : "Search assets, synonyms, #tags, -exclude…"
                }
                value={searchQuery}
                onChange={(e) => vault.setSearchQuery(e.target.value)}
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
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </label>

            {!templatesView && (
              <>
                <div className="dc-vault-sort-wrap" style={{ height: 30 }}>
                  <ArrowUpDown size={12} aria-hidden="true" style={{ color: "var(--text-muted)" }} />
                  <label htmlFor={sortSelectId} className="dc-visually-hidden">
                    Sort assets
                  </label>
                  <select
                    id={sortSelectId}
                    className="dc-vault-sort-select"
                    style={{ fontSize: 11.5 }}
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

                <div className="dc-vault-sort-wrap" style={{ height: 30 }}>
                  <Layers
                    size={12}
                    aria-hidden="true"
                    style={{ color: groupBy !== "none" ? "var(--accent-gold)" : "var(--text-muted)" }}
                  />
                  <label htmlFor={groupSelectId} className="dc-visually-hidden">
                    Group assets
                  </label>
                  <select
                    id={groupSelectId}
                    className="dc-vault-sort-select"
                    style={{ fontSize: 11.5 }}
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

                <div style={{ display: "flex", alignItems: "center", gap: 4 }} title="Filter by dominant color">
                  {VAULT_PALETTE_DOTS.map((dot) => (
                    <button
                      key={dot.hex}
                      type="button"
                      aria-label={`Filter color ${dot.name}`}
                      aria-pressed={colorFilterHex === dot.hex}
                      title={dot.name}
                      onClick={() =>
                        vault.setColorFilterHex(colorFilterHex === dot.hex ? null : dot.hex)
                      }
                      className={`dc-vault-swatch-dot ${colorFilterHex === dot.hex ? "active" : ""}`}
                      style={{ background: dot.hex }}
                    />
                  ))}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span className="dc-field-label">Size</span>
                  <input
                    type="range"
                    aria-label="Thumbnail size"
                    className="dc-range"
                    style={{ width: 64 }}
                    min={92}
                    max={172}
                    value={thumbnailSizePx}
                    onChange={(e) => vault.setThumbnailSizePx(Number(e.target.value))}
                  />
                </div>
              </>
            )}
          </div>

          <VaultContextualToolTabs docMode={docMode} />
          <VaultRefinementBar
            docMode={docMode}
            crossCategoryHits={crossCategoryHits}
            isFallbackExpanded={isFallbackExpanded}
            totalDisplayedCount={filteredAssets.length}
          />

          {templatesView ? (
            <div ref={gridRef} className="dc-vault-template-grid dc-scroll" style={{ padding: "4px 4px 12px" }}>
              {filteredTemplates.map((tpl) => (
                <VaultTemplateCard
                  key={tpl.id}
                  template={tpl}
                  selected={selectedTemplate?.id === tpl.id}
                  assetById={assetById}
                  onSelect={() => docStore.selectObjectTemplate(tpl.id)}
                  onDoubleClick={() => {
                    docStore.selectObjectTemplate(tpl.id);
                    docStore.setVaultExpandedModal(false);
                    docStore.pushToast(`Equipped Template "${tpl.name}"`, "success");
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
            </div>
          ) : groupBy !== "none" && visibleGroupedSections.length > 0 ? (
            <div
              ref={gridRef}
              className="dc-vault-grouped-scroll dc-scroll"
              style={{ "--dc-tile-w": `${thumbnailSizePx}px`, padding: "0 4px 14px" } as React.CSSProperties}
              onScroll={(e) => {
                const el = e.currentTarget;
                if (
                  el.scrollTop + el.clientHeight >= el.scrollHeight - 280 &&
                  visibleLimit < filteredAssets.length
                ) {
                  setVisibleLimit((n) => Math.min(filteredAssets.length, n + 120));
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
                  <div className="dc-vault-group-grid" style={{ gap: 10 }}>
                    {sec.assets.map((asset) => (
                      <VaultTileCard
                        key={asset.id}
                        asset={asset}
                        variant="modal"
                        selected={asset.id === selectedAssetId}
                        multiSelected={multiSet.has(asset.id)}
                        multiSelectActive={multiSelectedIds.length > 0}
                        orderedIds={orderedIds}
                        mapUsageCount={inThisMapOnly ? mapUsedCounts.get(asset.id) : undefined}
                        modalThumbPx={thumbnailSizePx}
                        onActivate={(a) => vault.setSelectedAssetId(a.id)}
                        onDoubleActivate={equipAssetAndClose}
                        onContextMenu={openAssetContextMenu}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div
              ref={gridRef}
              className="dc-scroll"
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                display: "grid",
                gridTemplateColumns: `repeat(auto-fill, minmax(${thumbnailSizePx}px, 1fr))`,
                gap: 10,
                alignContent: "start",
                paddingRight: 4,
              }}
              onScroll={(e) => {
                const el = e.currentTarget;
                if (
                  el.scrollTop + el.clientHeight >= el.scrollHeight - 280 &&
                  visibleLimit < filteredAssets.length
                ) {
                  setVisibleLimit((n) => Math.min(filteredAssets.length, n + 120));
                }
              }}
            >
              {filteredAssets.slice(0, visibleLimit).map((asset) => (
                <VaultTileCard
                  key={asset.id}
                  asset={asset}
                  variant="modal"
                  selected={asset.id === selectedAssetId}
                  multiSelected={multiSet.has(asset.id)}
                  multiSelectActive={multiSelectedIds.length > 0}
                  orderedIds={orderedIds}
                  mapUsageCount={inThisMapOnly ? mapUsedCounts.get(asset.id) : undefined}
                  modalThumbPx={thumbnailSizePx}
                  onActivate={(a) => vault.setSelectedAssetId(a.id)}
                  onDoubleActivate={equipAssetAndClose}
                  onContextMenu={openAssetContextMenu}
                />
              ))}

              {filteredAssets.length === 0 && (
                <div className="dc-vault-empty-state">
                  <span>No assets match your active filter.</span>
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

          <VaultBatchBar onOpenContextMenu={onOpenContextMenu} />
        </div>

        {/* Right: Context-Aware Inspector (Template Prefab Studio OR Asset Live Recolor Studio) */}
        <aside
          className="dc-scroll"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            paddingLeft: 12,
            borderLeft: "1px solid var(--border-subtle)",
            overflowY: "auto",
          }}
        >
          {templatesView ? (
            selectedTemplate ? (
              <>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
                    {selectedTemplate.name}
                  </h3>
                  <span className="dc-badge">{selectedTemplate.items.length} objects</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                  {selectedTemplate.description}
                </div>

                {/* Live Assembled Prefab Hero Preview */}
                <TemplatePrefabPreview
                  template={selectedTemplate}
                  assetById={assetById}
                  variant="studio"
                  rotationRad={templateRotationRad}
                  flipX={templateFlipX}
                  flipY={templateFlipY}
                />

                {/* Transform controls */}
                <div
                  style={{
                    background: "var(--bg-panel)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: 8,
                    padding: 10,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Placement Scale</span>
                    <span style={{ fontFamily: "var(--font-mono)" }}>{Math.round(templateScale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="dc-range"
                    min={0.4}
                    max={2.2}
                    step={0.05}
                    value={templateScale}
                    onChange={(e) => docStore.setTemplateTransform({ scale: parseFloat(e.target.value) })}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Placement Rotation</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <span style={{ fontFamily: "var(--font-mono)" }}>{rotDeg}°</span>
                      <button
                        type="button"
                        className="dc-mini-icon-btn"
                        aria-label="Rotate 45 degrees"
                        onClick={() =>
                          docStore.setTemplateTransform({ rotationRad: templateRotationRad + Math.PI / 4 })
                        }
                      >
                        <RotateCw size={11} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="dc-mini-icon-btn"
                        aria-label="Reset template transform"
                        onClick={() =>
                          docStore.setTemplateTransform({
                            rotationRad: 0,
                            scale: 1,
                            flipX: false,
                            flipY: false,
                          })
                        }
                      >
                        <RotateCcw size={11} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Included Props Breakdown */}
                <div>
                  <div className="dc-field-label" style={{ marginBottom: 6 }}>
                    Included Props ({selectedTemplate.items.length})
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {selectedTemplate.items.map((it, idx) => {
                      const a = assetById.get(it.assetId);
                      return (
                        <div
                          key={`${selectedTemplate.id}-${idx}`}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "4px 6px",
                            borderRadius: 6,
                            background: "var(--bg-panel)",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          <div
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 4,
                              background: "#10131a",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            {a && (
                              <img
                                src={a.thumbUrl}
                                alt=""
                                style={{ maxWidth: "88%", maxHeight: "88%", objectFit: "contain" }}
                              />
                            )}
                          </div>
                          <span
                            style={{
                              fontSize: 11,
                              color: "var(--text-primary)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {a?.displayName ?? it.assetId.split("/").pop()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: "auto" }}>
                  <button
                    type="button"
                    className="dc-btn dc-btn-ghost"
                    style={{ width: "100%", justifyContent: "center" }}
                    onClick={() => {
                      const name = window.prompt("Save current map selection/layer as new template:");
                      if (!name) return;
                      docStore.saveCustomObjectTemplate({
                        name,
                        category: "saved",
                        scope: selection?.kind === "object" ? "cluster" : "layer",
                        radiusCells: 3.5,
                      });
                    }}
                  >
                    <BookmarkPlus size={14} aria-hidden="true" />
                    <span>Save Selection as New Template</span>
                  </button>
                  <button
                    type="button"
                    className="dc-btn dc-btn-gold"
                    style={{ width: "100%", height: 36 }}
                    onClick={() => {
                      docStore.selectObjectTemplate(selectedTemplate.id);
                      docStore.setVaultExpandedModal(false);
                      docStore.pushToast(`Equipped Template "${selectedTemplate.name}"`, "success");
                    }}
                  >
                    <LayoutGrid size={15} aria-hidden="true" />
                    <span>Equip &amp; Stamp Template</span>
                  </button>
                </div>
              </>
            ) : (
              <div style={{ color: "var(--text-muted)", paddingTop: 40, textAlign: "center" }}>
                <LayoutGrid size={28} style={{ opacity: 0.4, marginBottom: 8 }} />
                <div>Select a premade object group to inspect its props and placement controls.</div>
              </div>
            )
          ) : selectedAsset ? (
            <>
              <ColorStudioPanel
                recolor={activeRecolor}
                asset={selectedAsset}
                title="Live Shader Recolor"
                showPreviewCanvas
                onChange={(next) => docStore.setActiveRecolor(next)}
              />

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
                    {selectedAsset.displayName}
                  </h3>
                  <span className="dc-badge" style={{ height: 22, padding: "0 6px" }}>
                    {formatAssetCategoryLabel(selectedAsset)}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                  {formatVaultSourceLabel(selectedAsset.sourceName)}
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {formatAssetFootprint(selectedAsset) && (
                  <span className="dc-badge">
                    {formatAssetFootprint(selectedAsset)} Grid
                  </span>
                )}
                <span className="dc-badge">
                  {selectedAsset.widthPx}×{selectedAsset.heightPx}px · {selectedAsset.defaultPpi} PPI
                </span>
                <span className="dc-badge">
                  Shadow: {selectedAsset.castsShadow ? "ON" : "OFF"}
                </span>
              </div>

              <div>
                <div className="dc-field-label" style={{ marginBottom: 6 }}>
                  Editable Tags (Saved Automatically)
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 8 }}>
                  {selectedAsset.tags.map((tag) => (
                    <span key={tag} className="dc-chip">
                      #{tag}
                      <button
                        type="button"
                        aria-label={`Remove tag ${tag}`}
                        style={{
                          border: "none",
                          background: "transparent",
                          color: "inherit",
                          cursor: "pointer",
                          padding: 0,
                          marginLeft: 2,
                        }}
                        onClick={() => vault.removeTagFromAsset(selectedAsset.id, tag)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <form
                  style={{ display: "flex", gap: 6 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newTagInput.trim()) return;
                    vault.addTagToAsset(selectedAsset.id, newTagInput);
                    setNewTagInput("");
                  }}
                >
                  <input
                    className="dc-input"
                    style={{ flex: 1 }}
                    placeholder="Add tag (e.g. speakeasy)…"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                  />
                  <button type="submit" className="dc-btn" aria-label="Add tag">
                    <Plus size={13} aria-hidden="true" />
                  </button>
                </form>
              </div>

              <button
                type="button"
                className="dc-btn dc-btn-gold"
                style={{ width: "100%", height: 36, marginTop: "auto" }}
                onClick={() => equipAssetAndClose(selectedAsset)}
              >
                <Stamp size={15} aria-hidden="true" />
                <span>Equip &amp; Stamp on Map</span>
              </button>
            </>
          ) : (
            <div style={{ color: "var(--text-muted)", paddingTop: 40, textAlign: "center" }}>
              <Layers size={28} style={{ opacity: 0.4, marginBottom: 8 }} />
              <div>Select an asset to inspect metadata and live RGB shader tinting.</div>
            </div>
          )}
        </aside>
      </div>
    </ModalDialog>
  );
};
