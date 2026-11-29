import React, { useMemo, useState } from "react";
import { Check, Sparkles, Trash2 } from "lucide-react";
import {
  planAutoLightsForDocument,
  type AutoLightCategory,
} from "@/engine/autoLightEngine";
import { useDocumentStore } from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import type { DcMapDocument } from "@/types/map";

interface AutoLightPropsCardProps {
  doc: DcMapDocument;
}

const CATEGORY_CHIPS: Array<{ id: AutoLightCategory; label: string; dotHex: string; title: string }> = [
  {
    id: "fire",
    label: "Fire",
    dotHex: "#FB923C",
    title: "Hearths, lit fireplaces, bread/tandoor ovens, forges, stoves, campfires, braziers & torches",
  },
  {
    id: "lamp",
    label: "Lamps",
    dotHex: "#FBBF24",
    title: "Chandeliers, candelabras, streetlamps, lanterns, oil lamps, floor lamps & lit candles",
  },
  {
    id: "magic",
    label: "Magic",
    dotHex: "#38BDF8",
    title: "Ley crystals, arcane braziers, djinn oil-lamps, fey bioluminescent mushrooms & glowing runes",
  },
];

export const AutoLightPropsCard: React.FC<AutoLightPropsCardProps> = React.memo(({ doc }) => {
  const [scope, setScope] = useState<"floor" | "all">("floor");
  const [categories, setCategories] = useState<Record<AutoLightCategory, boolean>>({
    fire: true,
    lamp: true,
    magic: true,
  });

  const vaultAssets = useVaultStore((s) => s.assets);
  const vaultLookup = useMemo(() => new Map(vaultAssets.map((a) => [a.id, a])), [vaultAssets]);

  const multiFloor = doc.levels.length > 1;
  const activeLevel =
    doc.levels.find((lv) => lv.id === doc.activeLevelId) ?? doc.levels[0];

  // Always plan across all floors once so both the active scope AND per-floor chips stay 100% live & instant
  const allFloorsPlan = useMemo(
    () =>
      planAutoLightsForDocument(doc, {
        scope: "all",
        categories,
        includeScatterZones: true,
        vaultLookup,
      }),
    [doc, categories, vaultLookup],
  );

  const activeFloorPlan = useMemo(
    () =>
      allFloorsPlan.perLevel.find((lp) => lp.levelId === doc.activeLevelId) ??
      allFloorsPlan.perLevel[0],
    [allFloorsPlan, doc.activeLevelId],
  );

  const effectiveScope: "floor" | "all" = multiFloor ? scope : "floor";
  const pendingCount =
    effectiveScope === "all"
      ? allFloorsPlan.totalNewLights
      : (activeFloorPlan?.newLights.length ?? 0);
  const totalEmitters =
    effectiveScope === "all"
      ? allFloorsPlan.totalEmitters
      : (activeFloorPlan?.totalEmitters ?? 0);
  const existingAutoCount =
    effectiveScope === "all"
      ? allFloorsPlan.totalExistingAutoLights
      : (activeFloorPlan?.existingAutoLightCount ?? 0);
  const activeCatCounts =
    effectiveScope === "all"
      ? allFloorsPlan.countsByCategory
      : (activeFloorPlan?.countsByCategory ?? { fire: 0, lamp: 0, magic: 0 });

  const toggleCategory = (cat: AutoLightCategory) => {
    setCategories((prev) => {
      const next = { ...prev, [cat]: !prev[cat] };
      // Prevent deselecting all three at once
      if (!next.fire && !next.lamp && !next.magic) return prev;
      return next;
    });
  };

  const runAutoLight = (runScope: "floor" | "all", explicitLevelId?: string) => {
    useDocumentStore.getState().autoLightPropsOnScope({
      scope: runScope,
      levelId: explicitLevelId,
      categories,
      includeScatterZones: true,
    });
  };

  const runClearAuto = () => {
    useDocumentStore.getState().clearAutoPropLightsOnScope({
      scope: effectiveScope,
      levelId: effectiveScope === "floor" ? doc.activeLevelId : undefined,
    });
  };

  const breakdownParts: string[] = [];
  if (activeCatCounts.fire > 0) breakdownParts.push(`${activeCatCounts.fire} fire`);
  if (activeCatCounts.lamp > 0) breakdownParts.push(`${activeCatCounts.lamp} lamp${activeCatCounts.lamp === 1 ? "" : "s"}`);
  if (activeCatCounts.magic > 0) breakdownParts.push(`${activeCatCounts.magic} magic`);

  return (
    <div
      style={{
        marginBottom: 10,
        padding: "8px 9px",
        borderRadius: 7,
        background: "var(--bg-panel)",
        border: "1px solid var(--border-subtle)",
        display: "flex",
        flexDirection: "column",
        gap: 7,
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "var(--accent-gold)",
          }}
        >
          <Sparkles size={11} />
          Auto-Light Props
        </span>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 9.5,
            color: pendingCount > 0 ? "#FDE68A" : totalEmitters > 0 ? "#6EE7B7" : "var(--text-muted)",
          }}
        >
          {pendingCount > 0
            ? `+${pendingCount} unlit`
            : totalEmitters > 0
              ? `All ${totalEmitters} lit ✓`
              : "0 emitters"}
        </span>
      </div>

      {/* Scope Switcher: This Floor vs All Floors (matching Layers panel pattern) */}
      {multiFloor && (
        <div
          role="group"
          aria-label="Auto-Light Scope"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 4,
          }}
        >
          <button
            type="button"
            aria-pressed={effectiveScope === "floor"}
            className={`dc-chip ${effectiveScope === "floor" ? "active" : ""}`}
            style={{ justifyContent: "center", height: 23, fontSize: 10 }}
            onClick={() => setScope("floor")}
            title={`Scan only ${activeLevel?.shortCode ?? "this floor"} for unlit lamps, hearths & glowing props`}
          >
            <span>
              {activeLevel?.shortCode ?? "Floor"} Only ({activeFloorPlan?.newLights.length ?? 0})
            </span>
          </button>
          <button
            type="button"
            aria-pressed={effectiveScope === "all"}
            className={`dc-chip ${effectiveScope === "all" ? "active" : ""}`}
            style={{ justifyContent: "center", height: 23, fontSize: 10 }}
            onClick={() => setScope("all")}
            title={`Scan all ${doc.levels.length} floors at once and place matching lights on each floor's Lights layer`}
          >
            <span>
              All Floors ({allFloorsPlan.totalNewLights})
            </span>
          </button>
        </div>
      )}

      {/* Emitter Category Filter Chips */}
      <div
        role="group"
        aria-label="Emitter Categories"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 4,
        }}
      >
        {CATEGORY_CHIPS.map((c) => {
          const on = categories[c.id];
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              title={c.title}
              onClick={() => toggleCategory(c.id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                height: 22,
                padding: "0 5px",
                borderRadius: 5,
                border: `1px solid ${on ? "rgba(229, 169, 60, 0.52)" : "var(--border-subtle)"}`,
                background: on ? "rgba(229, 169, 60, 0.12)" : "var(--bg-chrome)",
                color: on ? "var(--text-primary)" : "var(--text-muted)",
                fontSize: 9.5,
                fontWeight: on ? 600 : 500,
                cursor: "pointer",
                opacity: on ? 1 : 0.62,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: c.dotHex,
                  opacity: on ? 1 : 0.35,
                  flexShrink: 0,
                }}
              />
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>

      {/* Live Preview Description */}
      <div style={{ fontSize: 10, color: "var(--text-secondary)", lineHeight: 1.35 }}>
        {pendingCount > 0 ? (
          <>
            Adds <strong style={{ color: "#FDE68A" }}>{pendingCount}</strong> matching 2D{" "}
            {pendingCount === 1 ? "light" : "lights"} ({breakdownParts.join(" · ")}) — skips props already lit.
          </>
        ) : totalEmitters > 0 ? (
          <>
            All <strong style={{ color: "#6EE7B7" }}>{totalEmitters}</strong> detected emissive props{" "}
            {effectiveScope === "all" ? "across all floors" : `on ${activeLevel?.shortCode ?? "this floor"}`} already have nearby lights.
          </>
        ) : (
          <>
            No unlit lamps, hearths, braziers, or glowing magic props found{" "}
            {effectiveScope === "all" ? "on any floor" : `on ${activeLevel?.shortCode ?? "this floor"}`}.
          </>
        )}
      </div>

      {/* Primary Action + Safe Clear Auto-Lights Button */}
      <div style={{ display: "flex", gap: 5 }}>
        <button
          type="button"
          className="dc-btn dc-btn-gold"
          disabled={pendingCount === 0}
          onClick={() => runAutoLight(effectiveScope)}
          style={{
            flex: 1,
            height: 28,
            fontSize: 11,
            justifyContent: "center",
            gap: 5,
            opacity: pendingCount === 0 ? 0.5 : 1,
            cursor: pendingCount === 0 ? "not-allowed" : "pointer",
          }}
          title={
            pendingCount > 0
              ? `Auto-place ${pendingCount} matching lights (${effectiveScope === "all" ? "all floors" : activeLevel?.shortCode ?? "active floor"}) in one undoable step`
              : "Every detected emissive prop in this scope is already illuminated"
          }
        >
          <Sparkles size={12} />
          <span>
            {effectiveScope === "all"
              ? `Auto-Light All Floors${pendingCount > 0 ? ` (+${pendingCount})` : ""}`
              : `Auto-Light ${activeLevel?.shortCode ?? "Floor"}${pendingCount > 0 ? ` (+${pendingCount})` : ""}`}
          </span>
        </button>

        {existingAutoCount > 0 && (
          <button
            type="button"
            className="dc-btn"
            onClick={runClearAuto}
            style={{
              height: 28,
              padding: "0 8px",
              fontSize: 10,
              gap: 4,
              flexShrink: 0,
            }}
            title={`Remove ${existingAutoCount} auto-placed prop light${existingAutoCount === 1 ? "" : "s"} (${effectiveScope === "all" ? "all floors" : activeLevel?.shortCode ?? "this floor"}); manual lights are never removed`}
          >
            <Trash2 size={11} />
            <span>Clear ({existingAutoCount})</span>
          </button>
        )}
      </div>

      {/* Per-Floor Quick Action Pills (By Floor!) */}
      {multiFloor && (
        <div
          style={{
            paddingTop: 6,
            borderTop: "1px solid var(--border-subtle)",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <span
            style={{
              fontSize: 9.5,
              fontWeight: 600,
              color: "var(--text-muted)",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            By Floor (Click to Auto-Light Individual Floor)
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {allFloorsPlan.perLevel.map((lp) => {
              const unlit = lp.newLights.length;
              const isCurrent = lp.levelId === doc.activeLevelId;
              const allLit = unlit === 0 && lp.totalEmitters > 0;
              return (
                <button
                  key={lp.levelId}
                  type="button"
                  disabled={unlit === 0}
                  onClick={() => runAutoLight("floor", lp.levelId)}
                  title={
                    unlit > 0
                      ? `Auto-light ${unlit} unlit prop${unlit === 1 ? "" : "s"} on ${lp.levelName}`
                      : allLit
                        ? `All ${lp.totalEmitters} emitters on ${lp.levelName} are already lit`
                        : `No matching emissive props on ${lp.levelName}`
                  }
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    height: 21,
                    padding: "0 7px",
                    borderRadius: 5,
                    fontFamily: "var(--font-mono)",
                    fontSize: 9.5,
                    fontWeight: isCurrent || unlit > 0 ? 700 : 500,
                    border: `1px solid ${
                      unlit > 0
                        ? "rgba(229, 169, 60, 0.58)"
                        : allLit
                          ? "rgba(16, 185, 129, 0.35)"
                          : "var(--border-subtle)"
                    }`,
                    background:
                      unlit > 0
                        ? "rgba(229, 169, 60, 0.14)"
                        : allLit
                          ? "rgba(16, 185, 129, 0.08)"
                          : "var(--bg-chrome)",
                    color:
                      unlit > 0
                        ? "#FDE68A"
                        : allLit
                          ? "#6EE7B7"
                          : "var(--text-muted)",
                    cursor: unlit > 0 ? "pointer" : "default",
                  }}
                >
                  <span>{lp.shortCode}</span>
                  {unlit > 0 ? (
                    <span>+{unlit}</span>
                  ) : allLit ? (
                    <Check size={10} />
                  ) : (
                    <span style={{ opacity: 0.6 }}>· 0</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
