import React, { useMemo } from "react";
import { BookmarkPlus, RotateCw, Sparkles } from "lucide-react";
import {
  CATEGORY_FACETS,
  matchesBattlemapTheme,
  matchesCategoryFacet,
  matchesMapModeScope,
  matchesWorldBiome,
  matchesWorldScale,
  type CrossCategoryHit,
  type WorldScaleFilter,
} from "@/engine/vaultTaxonomy";
import { WORLD_GROUP_SPECIES } from "@/engine/worldEngine";
import { useDocumentStore } from "@/store/documentStore";
import { useVaultStore, type WorldDrawModeFilter } from "@/store/vaultStore";
import {
  TEMPLATE_CATEGORY_PILLS,
  VaultActiveFilterChips,
} from "@/ui/vault/vaultShared";
import type { MapMode } from "@/types/map";

interface VaultRefinementBarProps {
  docMode: MapMode;
  crossCategoryHits: CrossCategoryHit[];
  isFallbackExpanded: boolean;
  totalDisplayedCount: number;
  onSaveTemplateQuick?: () => void;
}

export const VaultRefinementBar: React.FC<VaultRefinementBarProps> = React.memo(
  ({
    docMode,
    crossCategoryHits,
    isFallbackExpanded,
    totalDisplayedCount,
    onSaveTemplateQuick,
  }) => {
    const objectTemplates = useDocumentStore((s) => s.objectTemplates);
    const templateScale = useDocumentStore((s) => s.templateScale);
    const templateRotationRad = useDocumentStore((s) => s.templateRotationRad);
    const selection = useDocumentStore((s) => s.selection);
    const docStore = useDocumentStore.getState();

    const allAssets = useVaultStore((s) => s.assets);
    const sources = useVaultStore((s) => s.sources);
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
    const showCrossMode = useVaultStore((s) => s.showCrossMode);
    const inThisMapOnly = useVaultStore((s) => s.inThisMapOnly);

    const vault = useVaultStore.getState();

    const savedTemplateCount = useMemo(
      () => objectTemplates.filter((t) => !t.isBuiltIn).length,
      [objectTemplates],
    );

    const categoryFacets = !templatesView && !inThisMapOnly ? CATEGORY_FACETS[activeCategory] : undefined;

    // Live facet counts scoped to active (mode × toolType × theme)
    const battlemapFacetInfo = useMemo(() => {
      if (!categoryFacets || activeCategory === "symbol" || activeCategory === "all") {
        return { total: 0, counts: {} as Record<string, number> };
      }
      const enabled = new Set(sources.filter((s) => s.enabled).map((s) => s.id));
      const counts: Record<string, number> = {};
      let total = 0;
      for (let i = 0; i < allAssets.length; i++) {
        const a = allAssets[i];
        if (!enabled.has(a.sourceId)) continue;
        if (!matchesMapModeScope(a, docMode, showCrossMode)) continue;
        if (a.category !== activeCategory) continue;
        if (activeThemeId && !matchesBattlemapTheme(a, activeThemeId)) continue;
        total++;
        for (let f = 0; f < categoryFacets.length; f++) {
          const def = categoryFacets[f];
          if (matchesCategoryFacet(a, activeCategory, def.id)) {
            counts[def.id] = (counts[def.id] ?? 0) + 1;
          }
        }
      }
      return { total, counts };
    }, [allAssets, sources, docMode, showCrossMode, activeCategory, activeThemeId, categoryFacets]);

    // World Art Style, Scale, and Species counts scoped to (worldGroup × worldBiome)
    const worldCounts = useMemo(() => {
      if (activeCategory !== "symbol" && docMode !== "world") {
        return null;
      }
      const enabled = new Set(sources.filter((s) => s.enabled).map((s) => s.id));
      const byMode: Record<string, number> = {
        all: 0,
        normal: 0,
        sample_color: 0,
        tint: 0,
        rgb_channels: 0,
      };
      const byScale: Record<WorldScaleFilter, number> = {
        all: 0,
        hero: 0,
        cluster: 0,
        single: 0,
      };
      const bySet: Record<string, number> = {};

      for (let i = 0; i < allAssets.length; i++) {
        const a = allAssets[i];
        if (!enabled.has(a.sourceId) || a.category !== "symbol") continue;
        if (activeWorldGroup && a.worldGroup !== activeWorldGroup) continue;
        if (activeWorldBiomeId && !matchesWorldBiome(a, activeWorldBiomeId)) continue;

        byMode.all++;
        byMode[a.drawMode] = (byMode[a.drawMode] ?? 0) + 1;

        if (activeWorldDrawMode === "all" || a.drawMode === activeWorldDrawMode) {
          byScale.all++;
          if (matchesWorldScale(a, "hero")) byScale.hero++;
          else if (matchesWorldScale(a, "cluster")) byScale.cluster++;
          else byScale.single++;

          if (matchesWorldScale(a, activeWorldScale)) {
            for (let t = 0; t < a.tags.length; t++) {
              const tag = a.tags[t];
              if (tag.startsWith("set_")) {
                bySet[tag] = (bySet[tag] ?? 0) + 1;
              }
            }
          }
        }
      }
      return { byMode, byScale, bySet };
    }, [
      allAssets,
      sources,
      docMode,
      activeCategory,
      activeWorldGroup,
      activeWorldBiomeId,
      activeWorldDrawMode,
      activeWorldScale,
    ]);

    const rotDeg = Math.round((((templateRotationRad * 180) / Math.PI) % 360 + 360) % 360);
    const showWorldRibbon =
      !templatesView &&
      !inThisMapOnly &&
      (activeCategory === "symbol" || (docMode === "world" && activeCategory === "all"));

    return (
      <>
        {templatesView ? (
          <div className="dc-vault-world-bar" role="region" aria-label="Templates Filter and Actions">
            <div className="dc-vault-world-row" style={{ justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, minWidth: 0 }}>
                {TEMPLATE_CATEGORY_PILLS.map((pill) => {
                  const active = templateCategoryFilter === pill.id;
                  const cnt =
                    pill.id === "all"
                      ? objectTemplates.length
                      : pill.id === "saved"
                        ? savedTemplateCount
                        : objectTemplates.filter((t) => t.category === pill.id).length;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      aria-pressed={active}
                      className={`dc-vault-world-pill ${active ? "active" : ""}`}
                      onClick={() => vault.setTemplateCategoryFilter(pill.id)}
                    >
                      <span>{pill.label}</span>
                      <span style={{ opacity: 0.72, fontFamily: "var(--font-mono)", fontSize: 9 }}>
                        {cnt}
                      </span>
                    </button>
                  );
                })}
              </div>

              {onSaveTemplateQuick && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  <span
                    style={{
                      fontSize: 10,
                      fontFamily: "var(--font-mono)",
                      color: "var(--text-secondary)",
                    }}
                    title="Active template placement scale & rotation"
                  >
                    {Math.round(templateScale * 100)}% · {rotDeg}°
                  </span>
                  <button
                    type="button"
                    className="dc-vault-world-pill"
                    title="Rotate active template +45° (Shift+Wheel on canvas)"
                    onClick={() =>
                      docStore.setTemplateTransform({ rotationRad: templateRotationRad + Math.PI / 4 })
                    }
                  >
                    <RotateCw size={10} aria-hidden="true" />
                    <span>+45°</span>
                  </button>
                  <button
                    type="button"
                    className="dc-vault-world-pill active"
                    onClick={onSaveTemplateQuick}
                    title={
                      selection?.kind === "object"
                        ? "Save objects near your current selection as a reusable template"
                        : "Save active layer objects as a reusable template"
                    }
                  >
                    <BookmarkPlus size={10} aria-hidden="true" />
                    <span>Save Group…</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : showWorldRibbon && worldCounts ? (
          <div className="dc-vault-world-bar" role="region" aria-label="World Symbol Style and Species Filters">
            <div className="dc-vault-world-row" role="group" aria-label="Art Style and Scale Filters">
              {(
                [
                  { id: "all", label: "All Styles", count: worldCounts.byMode.all },
                  { id: "normal", label: "Full Color", count: worldCounts.byMode.normal },
                  { id: "sample_color", label: "Paintable", count: worldCounts.byMode.sample_color },
                  { id: "tint", label: "Engraved Ink", count: worldCounts.byMode.tint },
                  { id: "rgb_channels", label: "Custom RGB", count: worldCounts.byMode.rgb_channels },
                ] as Array<{ id: WorldDrawModeFilter; label: string; count: number }>
              )
                .filter((m) => m.id === "all" || m.count > 0)
                .map((mode) => {
                  const active = activeWorldDrawMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      className={`dc-vault-world-pill ${active ? "active" : ""}`}
                      onClick={() => vault.setActiveWorldDrawMode(mode.id)}
                    >
                      <span>{mode.label}</span>
                      <span style={{ opacity: 0.72, fontFamily: "var(--font-mono)", fontSize: 9 }}>
                        {mode.count}
                      </span>
                    </button>
                  );
                })}

              {(worldCounts.byScale.hero > 0 || worldCounts.byScale.cluster > 0) && (
                <>
                  <span
                    aria-hidden="true"
                    style={{ width: 1, height: 14, background: "var(--border-subtle)", flexShrink: 0, margin: "0 2px" }}
                  />
                  {(
                    [
                      { id: "hero", label: "Hero", count: worldCounts.byScale.hero },
                      { id: "cluster", label: "Cluster", count: worldCounts.byScale.cluster },
                    ] as Array<{ id: WorldScaleFilter; label: string; count: number }>
                  )
                    .filter((sc) => sc.count > 0 || activeWorldScale === sc.id)
                    .map((sc) => {
                      const active = activeWorldScale === sc.id;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          aria-pressed={active}
                          className={`dc-vault-world-pill emerald ${active ? "active" : ""}`}
                          onClick={() => vault.setActiveWorldScale(active ? "all" : sc.id)}
                        >
                          <span>{sc.label}</span>
                          <span style={{ opacity: 0.72, fontFamily: "var(--font-mono)", fontSize: 9 }}>
                            {sc.count}
                          </span>
                        </button>
                      );
                    })}
                </>
              )}
            </div>

            {activeWorldGroup && WORLD_GROUP_SPECIES[activeWorldGroup]?.length > 0 && (
              <div className="dc-vault-world-row" role="group" aria-label="Species Brush Set Filter">
                <button
                  type="button"
                  aria-pressed={activeWorldSet === null}
                  className={`dc-vault-world-pill cyan ${activeWorldSet === null ? "active" : ""}`}
                  onClick={() => vault.setActiveWorldSet(null)}
                >
                  All Sets
                </button>
                {WORLD_GROUP_SPECIES[activeWorldGroup].map((sp) => {
                  const cnt = worldCounts.bySet[sp.id] ?? 0;
                  if (cnt === 0 && activeWorldSet !== sp.id) return null;
                  const active = activeWorldSet === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      aria-pressed={active}
                      className={`dc-vault-world-pill cyan ${active ? "active" : ""}`}
                      onClick={() => vault.setActiveWorldSet(active ? null : sp.id)}
                    >
                      <span>{sp.label}</span>
                      <span style={{ opacity: 0.72, fontFamily: "var(--font-mono)", fontSize: 9 }}>
                        {cnt}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : categoryFacets && categoryFacets.length > 0 ? (
          <div className="dc-vault-world-bar" role="region" aria-label="Role and Material Sub-Filters">
            <div className="dc-vault-world-row" role="group" aria-label="Quick Facets">
              <button
                type="button"
                aria-pressed={activeCategoryFacet === null}
                className={`dc-vault-world-pill ${activeCategoryFacet === null ? "active" : ""}`}
                onClick={() => vault.setActiveCategoryFacet(null)}
              >
                <span>All</span>
                <span style={{ opacity: 0.72, fontFamily: "var(--font-mono)", fontSize: 9 }}>
                  {battlemapFacetInfo.total}
                </span>
              </button>
              {categoryFacets.map((f) => {
                const cnt = battlemapFacetInfo.counts[f.id] ?? 0;
                if (cnt === 0 && activeCategoryFacet !== f.id) return null;
                const active = activeCategoryFacet === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    className={`dc-vault-world-pill cyan ${active ? "active" : ""}`}
                    onClick={() => vault.setActiveCategoryFacet(active ? null : f.id)}
                  >
                    <span>{f.label}</span>
                    <span style={{ opacity: 0.72, fontFamily: "var(--font-mono)", fontSize: 9 }}>
                      {cnt}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Zero-Dead-End Cross-Category Search Jump Bar */}
        {!templatesView && (isFallbackExpanded || crossCategoryHits.length > 0) && (
          <div
            className={`dc-vault-jump-bar ${isFallbackExpanded ? "fallback" : ""}`}
            role="region"
            aria-label="Cross-category search matches"
          >
            <Sparkles size={11} aria-hidden="true" style={{ color: "var(--accent-gold)", flexShrink: 0 }} />
            <span className="dc-vault-jump-label">
              {isFallbackExpanded
                ? `0 in active filter — showing ${totalDisplayedCount} across ${docMode === "world" ? "World" : "Battlemap"}:`
                : "Also in:"}
            </span>
            {crossCategoryHits.map((hit) => (
              <button
                key={`${hit.category}-${hit.worldGroup ?? "all"}`}
                type="button"
                className="dc-vault-world-pill cyan"
                style={{ height: 19, fontSize: 9.5 }}
                onClick={() => {
                  vault.setActiveThemeId(null);
                  vault.setActiveCategoryFacet(null);
                  vault.setActiveWorldBiomeId(null);
                  if (hit.worldGroup) {
                    vault.setActiveWorldGroup(hit.worldGroup);
                  } else {
                    vault.setActiveCategory(hit.category);
                  }
                }}
              >
                <span>{hit.label}</span>
                <span style={{ opacity: 0.78, fontFamily: "var(--font-mono)", fontSize: 9 }}>
                  {hit.count}
                </span>
              </button>
            ))}
          </div>
        )}

        <VaultActiveFilterChips />
      </>
    );
  },
);
