import React, { useEffect, useRef, useState } from "react";
import {
  AlignCenterVertical,
  ArrowDown,
  ArrowUp,
  Compass,
  Copy,
  EyeOff,
  Layers,
  Link2,
  List,
  Palette,
  Plus,
  Ruler,
  Trash2,
  Unlink2,
} from "lucide-react";
import { resolveWorldOverlayLayerId } from "@/engine/layerMeta";
import {
  areScaleBarAndLegendPaired,
  computeScaleBarTotalUnits,
  getWorldLegendBoundsCells,
  getWorldScaleBarBoundsCells,
  solveMilesPerCellForTargetTotal,
  type WorldOverlayKind,
} from "@/engine/worldRenderer";
import { useDocumentStore } from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import type {
  DcMapDocument,
  WorldLegendEntry,
  WorldMapData,
  WorldTrailStyle,
} from "@/types/map";

const SCALE_BAR_STYLES: Array<{
  id: WorldMapData["overlays"]["scaleBar"]["style"];
  label: string;
}> = [
  { id: "classic", label: "Classic" },
  { id: "double_bar", label: "Double Bar" },
  { id: "minimal", label: "Minimal" },
];

export const WORLD_TRAVEL_LEGEND_PRESETS: Array<{ chip: string; entry: WorldLegendEntry }> = [
  {
    chip: "Foot",
    entry: {
      label: "1 Week Travel On Foot",
      style: "dotted",
      colorHex: "#2A1F14",
      dashScale: 0.9,
      barScale: 0.65,
    },
  },
  {
    chip: "Horse",
    entry: {
      label: "1 Week Travel By Horse",
      style: "dashed",
      colorHex: "#2A1F14",
      dashScale: 1.0,
      barScale: 1.0,
    },
  },
  {
    chip: "Wagon",
    entry: {
      label: "1 Week Travel By Wagon",
      style: "solid",
      colorHex: "#4B3522",
      dashScale: 1.0,
      barScale: 0.78,
    },
  },
  {
    chip: "Ship",
    entry: {
      label: "4 Day Travel By Boat",
      style: "dotted",
      colorHex: "#2A1F14",
      dashScale: 0.9,
      barScale: 0.92,
    },
  },
  {
    chip: "Carpet",
    entry: {
      label: "5 Day Travel By Carpet",
      style: "dashed",
      colorHex: "#2A1F14",
      dashScale: 0.72,
      barScale: 0.72,
    },
  },
  {
    chip: "Airship",
    entry: {
      label: "2 Day Travel By Airship",
      style: "border",
      colorHex: "#2A3E52",
      dashScale: 0.85,
      barScale: 0.96,
    },
  },
];

const TRAVEL_PRESETS = WORLD_TRAVEL_LEGEND_PRESETS;

function pillBtnStyle(active: boolean, accent = "#E5A93C"): React.CSSProperties {
  return {
    height: 24,
    padding: "0 8px",
    borderRadius: 6,
    border: active ? `1px solid ${accent}` : "1px solid var(--border-subtle)",
    background: active ? `${accent}22` : "rgba(25, 30, 42, 0.72)",
    color: active ? "#F8FAFC" : "var(--text-secondary)",
    fontSize: 10.5,
    fontWeight: active ? 700 : 500,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    whiteSpace: "nowrap",
  };
}

interface OverlayEditorProps {
  doc: DcMapDocument;
  world: WorldMapData;
  /** True when shown inside the contextual click-to-select Inspector; false when embedded inside H -> Ornaments */
  standalone?: boolean;
}

export const ScaleBarOverlayEditor: React.FC<OverlayEditorProps> = ({
  doc,
  world,
  standalone = false,
}) => {
  const st = useDocumentStore();
  const sb = world.overlays.scaleBar;
  const legend = world.overlays.legend;
  const { totalUnits, unitLabel } = computeScaleBarTotalUnits(sb);
  const [draftMaxSpan, setDraftMaxSpan] = useState(String(totalUnits));
  const maxSpanRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftMaxSpan(String(totalUnits));
  }, [totalUnits]);

  useEffect(() => {
    const onFocusReq = (ev: Event) => {
      const detail = (ev as CustomEvent<WorldOverlayKind>).detail;
      if (detail === "scaleBar") {
        maxSpanRef.current?.focus();
        maxSpanRef.current?.select();
      }
    };
    window.addEventListener("dcc:focus-overlay-editor", onFocusReq);
    return () => window.removeEventListener("dcc:focus-overlay-editor", onFocusReq);
  }, []);

  const commitMaxSpan = (raw: string) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setDraftMaxSpan(String(totalUnits));
      return;
    }
    const nextMpc = solveMilesPerCellForTargetTotal(sb, parsed);
    st.updateWorldOverlays({ scaleBar: { milesPerCell: nextMpc } }, true);
  };

  const alignAboveLegend = () => {
    if (!legend?.visible) return;
    const legRect = getWorldLegendBoundsCells(world);
    const sbScale = Math.max(0.5, Math.min(2.0, sb.scale ?? 1));
    const nextY = legRect
      ? Math.max(1.2, Math.round((legRect.y0 - 0.34 * sbScale) * 1000) / 1000)
      : Math.max(1.2, legend.y - 1.45);
    st.updateWorldOverlays({ scaleBar: { x: legend.x, y: nextY } }, true);
    st.pushToast("Aligned Scale Bar directly above Travel Legend", "info");
  };

  const canPair = Boolean(legend?.visible && legend.entries.length > 0);
  const currentlyPaired = areScaleBarAndLegendPaired(world);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 7,
        padding: standalone ? 0 : "7px",
        borderRadius: 7,
        background: standalone ? "transparent" : "rgba(18,22,32,0.65)",
        border: standalone ? "none" : "1px solid var(--border-subtle)",
      }}
    >
      {/* Direct Max Distance Calibration + Unit (unified — no jump to Travel Ruler needed!) */}
      <div
        style={{
          padding: "7px 8px",
          borderRadius: 7,
          background: "rgba(52, 211, 153, 0.08)",
          border: "1px solid rgba(52, 211, 153, 0.28)",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <label
            htmlFor="dcc-scalebar-max-span"
            style={{ fontSize: 10.5, fontWeight: 700, color: "#A7F3D0" }}
          >
            Bar Max Distance
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <input
              id="dcc-scalebar-max-span"
              ref={maxSpanRef}
              type="number"
              className="dc-input"
              aria-label="Scale Bar Max Distance"
              min={1}
              max={100000}
              step={10}
              value={draftMaxSpan}
              onChange={(e) => setDraftMaxSpan(e.target.value)}
              onBlur={() => commitMaxSpan(draftMaxSpan)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  commitMaxSpan(draftMaxSpan);
                  (e.currentTarget as HTMLInputElement).blur();
                }
              }}
              style={{ width: 74, height: 24, fontSize: 11, textAlign: "right", fontFamily: "var(--font-mono)" }}
            />
            <span style={{ fontSize: 10.5, color: "var(--text-secondary)", minWidth: 26 }}>
              {sb.hideUnit ? "(raw)" : unitLabel}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {(["miles", "km", "leagues"] as const).map((u) => (
            <button
              key={u}
              type="button"
              style={{ ...pillBtnStyle(sb.unit === u, "#34D399"), flex: 1 }}
              onClick={() => st.updateWorldOverlays({ scaleBar: { unit: u } }, true)}
            >
              {u}
            </button>
          ))}
          <button
            type="button"
            style={pillBtnStyle(Boolean(sb.hideUnit), "#E5A93C")}
            title="Show numeric tick only (e.g. 0 — 300) without unit suffix"
            onClick={() =>
              st.updateWorldOverlays({ scaleBar: { hideUnit: !sb.hideUnit } }, true)
            }
          >
            Hide Unit
          </button>
        </div>

        <div className="dc-slider-row">
          <label>Miles / Cell</label>
          <input
            type="range"
            min={1}
            max={250}
            step={0.5}
            value={Math.min(250, Math.max(1, sb.milesPerCell))}
            onPointerDown={() => st.checkpointHistory()}
            onChange={(e) =>
              st.updateWorldOverlays({ scaleBar: { milesPerCell: Number(e.target.value) } }, false)
            }
          />
          <span>{Number(sb.milesPerCell.toFixed(1))}</span>
        </div>
      </div>

      {/* Style, Segments & Size */}
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
        {SCALE_BAR_STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            style={{ ...pillBtnStyle(sb.style === s.id, "#34D399"), flex: 1 }}
            onClick={() => st.updateWorldOverlays({ scaleBar: { style: s.id } }, true)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="dc-slider-row">
        <label>Segments</label>
        <input
          type="range"
          min={2}
          max={8}
          step={1}
          value={sb.segments}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ scaleBar: { segments: Number(e.target.value) } }, false)
          }
        />
        <span>{sb.segments}</span>
      </div>

      <div className="dc-slider-row">
        <label>Bar Size</label>
        <input
          type="range"
          min={0.5}
          max={2.0}
          step={0.05}
          value={sb.scale ?? 1}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ scaleBar: { scale: Number(e.target.value) } }, false)
          }
        />
        <span>{(sb.scale ?? 1).toFixed(2)}×</span>
      </div>

      {/* Pairing & Placement */}
      {canPair && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <button
            type="button"
            style={{ ...pillBtnStyle(st.worldOverlayLinkPair, "#38BDF8"), flex: 1 }}
            title="When linked, dragging either the Scale Bar or Travel Legend moves both together (hold Alt while dragging to move solo)"
            onClick={() => st.setWorldOverlayLinkPair(!st.worldOverlayLinkPair)}
          >
            {st.worldOverlayLinkPair ? <Link2 size={11} /> : <Unlink2 size={11} />}
            {st.worldOverlayLinkPair ? "Linked with Legend" : "Move Independently"}
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 24, padding: "0 7px", fontSize: 10 }}
            title="Center Scale Bar directly above the Travel Legend Box"
            onClick={alignAboveLegend}
          >
            <AlignCenterVertical size={11} /> Align
          </button>
        </div>
      )}

      <div className="dc-slider-row">
        <label>Pos X / Y</label>
        <input
          type="range"
          min={2}
          max={doc.canvas.widthCells - 2}
          step={0.25}
          value={sb.x}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ scaleBar: { x: Number(e.target.value) } }, false)
          }
        />
        <input
          type="range"
          min={1}
          max={doc.canvas.heightCells - 1}
          step={0.25}
          value={sb.y}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ scaleBar: { y: Number(e.target.value) } }, false)
          }
        />
      </div>

      <div style={{ fontSize: 10, color: "var(--text-muted)", lineHeight: 1.35 }}>
        Tip: Drag directly on the canvas to reposition{currentlyPaired && st.worldOverlayLinkPair ? " (hold Alt to detach from Legend)" : ""}, or drag the corner handle to resize.
      </div>

      {standalone && (
        <div style={{ display: "flex", gap: 4 }}>
          {legend?.visible && (
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ flex: 1, justifyContent: "center", fontSize: 10.5, color: "#DDD6FE" }}
              onClick={() =>
                st.setSelection({ kind: "world_overlay", layerId: "__world__", id: "legend" })
              }
            >
              <List size={11} /> Edit Legend
            </button>
          )}
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ flex: 1, justifyContent: "center", fontSize: 10.5, color: "#7DD3FC" }}
            onClick={() => st.setActiveTool("measure")}
          >
            <Ruler size={11} /> Travel Ruler (M)
          </button>
        </div>
      )}
    </div>
  );
};

export const TravelLegendOverlayEditor: React.FC<OverlayEditorProps> = ({
  doc,
  world,
  standalone = false,
}) => {
  const st = useDocumentStore();
  const legend = world.overlays.legend;
  const sb = world.overlays.scaleBar;
  const firstRowRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onFocusReq = (ev: Event) => {
      const detail = (ev as CustomEvent<WorldOverlayKind>).detail;
      if (detail === "legend") {
        firstRowRef.current?.focus();
        firstRowRef.current?.select();
      }
    };
    window.addEventListener("dcc:focus-overlay-editor", onFocusReq);
    return () => window.removeEventListener("dcc:focus-overlay-editor", onFocusReq);
  }, []);

  if (!legend) return null;
  const entries = legend.entries ?? [];

  const updateEntries = (next: WorldLegendEntry[], record = true) => {
    st.updateWorldOverlays({ legend: { entries: next } }, record);
  };

  const alignBelowScaleBar = () => {
    if (!sb.visible) return;
    const sbRect = getWorldScaleBarBoundsCells(world);
    const legRect = getWorldLegendBoundsCells(world);
    const halfH = legRect ? legRect.h * 0.5 : 0.9;
    const nextY = sbRect
      ? Math.min(doc.canvas.heightCells - 1.5, Math.round((sbRect.y0 + sbRect.h + halfH + 0.14) * 1000) / 1000)
      : Math.min(doc.canvas.heightCells - 1.5, sb.y + 1.45);
    st.updateWorldOverlays({ legend: { x: sb.x, y: nextY } }, true);
    st.pushToast("Aligned Travel Legend directly below Scale Bar", "info");
  };

  const currentlyPaired = areScaleBarAndLegendPaired(world);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 7,
        padding: standalone ? 0 : "7px",
        borderRadius: 7,
        background: standalone ? "transparent" : "rgba(167, 139, 250, 0.08)",
        border: standalone ? "none" : "1px solid rgba(167, 139, 250, 0.3)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 10.5, fontWeight: 700, color: "#DDD6FE" }}>
          TRAVEL LEGEND ROWS ({entries.length})
        </span>
        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ height: 22, padding: "0 7px", fontSize: 10 }}
          onClick={() =>
            updateEntries(
              [
                ...entries,
                {
                  label: "1 Day Travel By Foot",
                  style: "dashed",
                  colorHex: "#2A1F14",
                  dashScale: 1.0,
                  barScale: 0.72,
                },
              ],
              true,
            )
          }
        >
          <Plus size={11} /> Add Row
        </button>
      </div>

      {/* 1-Click RPG Travel Presets */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
        {TRAVEL_PRESETS.map((p) => (
          <button
            key={p.chip}
            type="button"
            title={`Add "${p.entry.label}" row`}
            style={{
              height: 20,
              padding: "0 6px",
              borderRadius: 5,
              border: "1px solid rgba(167, 139, 250, 0.28)",
              background: "rgba(30, 34, 48, 0.75)",
              color: "#DDD6FE",
              fontSize: 9.5,
              cursor: "pointer",
            }}
            onClick={() => updateEntries([...entries, { ...p.entry }], true)}
          >
            + {p.chip}
          </button>
        ))}
      </div>

      {/* Optional Legend Title */}
      <input
        type="text"
        className="dc-input"
        aria-label="Legend Title"
        placeholder="Optional Legend Title (leave blank for clean box)"
        value={legend.title ?? ""}
        onFocus={() => st.checkpointHistory()}
        onChange={(e) =>
          st.updateWorldOverlays({ legend: { title: e.target.value } }, false)
        }
        style={{ height: 25, fontSize: 11 }}
      />

      {/* Editable Row Cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        {entries.map((ent, idx) => (
          <div
            key={idx}
            style={{
              padding: 6,
              borderRadius: 6,
              background: "rgba(18, 22, 32, 0.78)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <input
                ref={idx === 0 ? firstRowRef : undefined}
                type="text"
                className="dc-input"
                aria-label={`Travel Legend Row ${idx + 1} Label`}
                value={ent.label}
                onFocus={() => st.checkpointHistory()}
                onChange={(e) => {
                  const next = entries.map((item, j) =>
                    j === idx ? { ...item, label: e.target.value } : item,
                  );
                  updateEntries(next, false);
                }}
                style={{ flex: 1, height: 24, fontSize: 10.5 }}
              />
              <button
                type="button"
                className="dc-mini-icon-btn"
                disabled={idx === 0}
                title="Move Up"
                onClick={() => {
                  if (idx === 0) return;
                  const next = [...entries];
                  [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                  updateEntries(next, true);
                }}
              >
                <ArrowUp size={10} />
              </button>
              <button
                type="button"
                className="dc-mini-icon-btn"
                disabled={idx >= entries.length - 1}
                title="Move Down"
                onClick={() => {
                  if (idx >= entries.length - 1) return;
                  const next = [...entries];
                  [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                  updateEntries(next, true);
                }}
              >
                <ArrowDown size={10} />
              </button>
              <button
                type="button"
                className="dc-mini-icon-btn"
                title="Duplicate Row"
                onClick={() => {
                  const next = [...entries];
                  next.splice(idx + 1, 0, { ...ent });
                  updateEntries(next, true);
                }}
              >
                <Copy size={10} />
              </button>
              <button
                type="button"
                className="dc-mini-icon-btn"
                title="Remove Row"
                onClick={() =>
                  updateEntries(
                    entries.filter((_, j) => j !== idx),
                    true,
                  )
                }
              >
                <Trash2 size={10} />
              </button>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <select
                className="dc-input"
                aria-label={`Travel Legend Row ${idx + 1} Line Style`}
                value={ent.style}
                onChange={(e) => {
                  const next = entries.map((item, j) =>
                    j === idx
                      ? { ...item, style: e.target.value as WorldTrailStyle }
                      : item,
                  );
                  updateEntries(next, true);
                }}
                style={{ width: 80, height: 22, fontSize: 10 }}
              >
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="solid">Solid</option>
                <option value="sea_lane">Sea Lane</option>
                <option value="border">Dash-Dot</option>
              </select>
              <input
                type="color"
                aria-label={`Travel Legend Row ${idx + 1} Color`}
                value={ent.colorHex}
                onPointerDown={() => st.checkpointHistory()}
                onChange={(e) => {
                  const next = entries.map((item, j) =>
                    j === idx ? { ...item, colorHex: e.target.value } : item,
                  );
                  updateEntries(next, false);
                }}
              />
              <span style={{ fontSize: 9.5, color: "var(--text-muted)" }}>Bar</span>
              <input
                type="range"
                aria-label={`Travel Legend Row ${idx + 1} Bar Length`}
                min={0.3}
                max={1}
                step={0.05}
                value={ent.barScale ?? 1}
                style={{ flex: 1 }}
                onPointerDown={() => st.checkpointHistory()}
                onChange={(e) => {
                  const next = entries.map((item, j) =>
                    j === idx ? { ...item, barScale: Number(e.target.value) } : item,
                  );
                  updateEntries(next, false);
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Size & Pairing */}
      <div className="dc-slider-row">
        <label>Box Size</label>
        <input
          type="range"
          min={0.5}
          max={2.0}
          step={0.05}
          value={legend.scale ?? 1}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ legend: { scale: Number(e.target.value) } }, false)
          }
        />
        <span>{(legend.scale ?? 1).toFixed(2)}×</span>
      </div>

      {sb.visible && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <button
            type="button"
            style={{ ...pillBtnStyle(st.worldOverlayLinkPair, "#38BDF8"), flex: 1 }}
            title="When linked, dragging either the Scale Bar or Travel Legend moves both together (hold Alt while dragging to move solo)"
            onClick={() => st.setWorldOverlayLinkPair(!st.worldOverlayLinkPair)}
          >
            {st.worldOverlayLinkPair ? <Link2 size={11} /> : <Unlink2 size={11} />}
            {st.worldOverlayLinkPair ? "Linked with Scale Bar" : "Move Independently"}
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 24, padding: "0 7px", fontSize: 10 }}
            title="Center Travel Legend Box directly below the Scale Bar"
            onClick={alignBelowScaleBar}
          >
            <AlignCenterVertical size={11} /> Align
          </button>
        </div>
      )}

      <div className="dc-slider-row">
        <label>Pos X / Y</label>
        <input
          type="range"
          min={3}
          max={doc.canvas.widthCells - 3}
          step={0.25}
          value={legend.x}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ legend: { x: Number(e.target.value) } }, false)
          }
        />
        <input
          type="range"
          min={2}
          max={doc.canvas.heightCells - 2}
          step={0.25}
          value={legend.y}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ legend: { y: Number(e.target.value) } }, false)
          }
        />
      </div>

      <div style={{ fontSize: 10, color: "var(--text-muted)", lineHeight: 1.35 }}>
        Tip: Drag directly on the canvas to reposition{currentlyPaired && st.worldOverlayLinkPair ? " (hold Alt to detach from Scale Bar)" : ""}, or drag the corner handle to resize.
      </div>

      {standalone && sb.visible && (
        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ width: "100%", justifyContent: "center", fontSize: 10.5, color: "#A7F3D0" }}
          onClick={() =>
            st.setSelection({ kind: "world_overlay", layerId: "__world__", id: "scaleBar" })
          }
        >
          <Ruler size={11} /> Edit Scale Bar (0 – {computeScaleBarTotalUnits(sb).totalUnits})
        </button>
      )}
    </div>
  );
};

export const CompassOverlayEditor: React.FC<OverlayEditorProps> = ({
  doc,
  world,
  standalone = false,
}) => {
  const st = useDocumentStore();
  const vaultAssets = useVaultStore((v) => v.assets);
  const compassAssets = vaultAssets.filter(
    (a) =>
      (a.id.startsWith("world-atlas/") || a.category === "symbol") &&
      (/compass|windrose/i.test(a.id) || /compass|windrose/i.test(a.displayName)),
  );
  const cmp = world.overlays.compass;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: standalone ? 0 : "6px 7px",
        borderRadius: 7,
        background: standalone ? "transparent" : "rgba(18,22,32,0.65)",
        border: standalone ? "none" : "1px solid var(--border-subtle)",
      }}
    >
      {standalone && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <button
            type="button"
            style={{ ...pillBtnStyle(cmp.showRhumbLines, "#38BDF8"), flex: 1 }}
            onClick={() =>
              st.updateWorldOverlays({ compass: { showRhumbLines: !cmp.showRhumbLines } }, true)
            }
          >
            Rhumb Lines
          </button>
          <button
            type="button"
            style={{ ...pillBtnStyle(Boolean(cmp.showCardinals), "#F59E0B"), flex: 1 }}
            onClick={() =>
              st.updateWorldOverlays({ compass: { showCardinals: !cmp.showCardinals } }, true)
            }
          >
            Cardinals (N/E/S/W)
          </button>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <label style={{ fontSize: 10.5, color: "var(--text-secondary)" }}>Compass Art</label>
        <select
          aria-label="Compass Rose Graphic"
          className="dc-input"
          value={cmp.assetId ?? ""}
          onChange={(e) =>
            st.updateWorldOverlays({ compass: { assetId: e.target.value || undefined } }, true)
          }
          style={{ flex: 1, height: 24, fontSize: 10.5 }}
        >
          <option value="">Vector Classic Star</option>
          {compassAssets.map((ca) => (
            <option key={ca.id} value={ca.id}>
              {ca.displayName}
            </option>
          ))}
        </select>
      </div>

      <div className="dc-slider-row">
        <label>Size</label>
        <input
          type="range"
          min={0.4}
          max={2.4}
          step={0.05}
          value={cmp.scale}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ compass: { scale: Number(e.target.value) } }, false)
          }
        />
        <span>{cmp.scale.toFixed(2)}×</span>
      </div>

      <div className="dc-slider-row">
        <label>Rotation</label>
        <input
          type="range"
          min={-180}
          max={180}
          step={1}
          value={cmp.rotationDeg}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ compass: { rotationDeg: Number(e.target.value) } }, false)
          }
        />
        <span>{cmp.rotationDeg}°</span>
      </div>

      <div className="dc-slider-row">
        <label>Pos X / Y</label>
        <input
          type="range"
          min={1}
          max={doc.canvas.widthCells - 1}
          step={0.25}
          value={cmp.x}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ compass: { x: Number(e.target.value) } }, false)
          }
        />
        <input
          type="range"
          min={1}
          max={doc.canvas.heightCells - 1}
          step={0.25}
          value={cmp.y}
          onPointerDown={() => st.checkpointHistory()}
          onChange={(e) =>
            st.updateWorldOverlays({ compass: { y: Number(e.target.value) } }, false)
          }
        />
      </div>

      {cmp.showRhumbLines && (
        <div className="dc-slider-row">
          <label>Rhumb Opacity</label>
          <input
            type="range"
            min={0.05}
            max={0.8}
            step={0.05}
            value={cmp.rhumbOpacity}
            onPointerDown={() => st.checkpointHistory()}
            onChange={(e) =>
              st.updateWorldOverlays({ compass: { rhumbOpacity: Number(e.target.value) } }, false)
            }
          />
          <span>{Math.round(cmp.rhumbOpacity * 100)}%</span>
        </div>
      )}
    </div>
  );
};

export const SelectedWorldOverlayInspector: React.FC<{
  doc: DcMapDocument;
  world: WorldMapData;
  overlayKind: WorldOverlayKind;
}> = ({ doc, world, overlayKind }) => {
  const st = useDocumentStore();
  const title =
    overlayKind === "scaleBar"
      ? "SELECTED SCALE BAR"
      : overlayKind === "legend"
        ? "SELECTED TRAVEL LEGEND"
        : "SELECTED COMPASS ROSE";
  const Icon =
    overlayKind === "scaleBar" ? Ruler : overlayKind === "legend" ? List : Compass;
  const ovObj =
    overlayKind === "scaleBar"
      ? world.overlays.scaleBar
      : overlayKind === "legend"
        ? world.overlays.legend
        : world.overlays.compass;
  const ownerLayerId = resolveWorldOverlayLayerId(doc, ovObj, doc.activeLevelId);
  const realmLabelLayers = doc.layers.filter(
    (l) => l.levelId === doc.activeLevelId && l.kind === "world_labels" && !l.locked,
  );
  const ownerLayerName =
    (ownerLayerId && doc.layers.find((l) => l.id === ownerLayerId)?.name) || "Map Labels";

  return (
    <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <span className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Icon size={13} /> {title}
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className="dc-mini-icon-btn"
            title="Hide ornament (Del)"
            onClick={() => st.deleteSelection()}
          >
            <EyeOff size={11} />
          </button>
          <button
            type="button"
            className="dc-mini-icon-btn"
            title="Open Atlas Ornaments Studio (H)"
            onClick={() => {
              st.setWorldThemeTab("ornaments");
              st.setSelection(null);
              st.setActiveTool("world_theme");
            }}
          >
            <Palette size={11} />
          </button>
        </div>
      </div>

      {/* Owning Map Labels Layer Assignment */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          padding: "4px 7px",
          borderRadius: 6,
          background: "rgba(96, 165, 250, 0.08)",
          border: "1px solid rgba(96, 165, 250, 0.24)",
        }}
      >
        <span
          style={{
            fontSize: 10,
            fontWeight: 600,
            color: "#93C5FD",
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            flexShrink: 0,
          }}
        >
          <Layers size={11} /> Layer
        </span>
        {realmLabelLayers.length > 0 ? (
          <select
            className="dc-input"
            aria-label="Ornament Owning Layer"
            value={ownerLayerId ?? realmLabelLayers[0].id}
            onChange={(e) => {
              const val = e.target.value;
              st.moveWorldOverlayToLayer(overlayKind, val);
            }}
            style={{ flex: 1, height: 22, fontSize: 10.5 }}
          >
            {realmLabelLayers.map((lyr) => (
              <option key={lyr.id} value={lyr.id}>
                {lyr.name}
              </option>
            ))}
            <option value="__new__">+ New Labels Layer…</option>
          </select>
        ) : (
          <span style={{ fontSize: 10.5, color: "var(--text-secondary)" }}>{ownerLayerName}</span>
        )}
      </div>

      {overlayKind === "scaleBar" && (
        <ScaleBarOverlayEditor doc={doc} world={world} standalone />
      )}
      {overlayKind === "legend" && (
        <TravelLegendOverlayEditor doc={doc} world={world} standalone />
      )}
      {overlayKind === "compass" && (
        <CompassOverlayEditor doc={doc} world={world} standalone />
      )}
    </div>
  );
};
