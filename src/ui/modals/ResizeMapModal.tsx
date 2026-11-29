import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Crop,
  Maximize2,
  Move,
  RotateCcw,
  Sliders,
} from "lucide-react";
import {
  analyzeResizeCropImpact,
  clampResizeDeltas,
  computeContentBounds,
  computeEdgeDeltasFromAnchor,
} from "@/engine/canvasResize";
import {
  MAX_MAP_CELLS,
  MAX_WORLD_CELLS,
  MIN_MAP_CELLS,
  computeCustomTvDimensions,
  estimateCanvasOutputStats,
  resolveEffectiveTargetProfile,
} from "@/engine/mapPresets";
import { decodeMaskB64Cached } from "@/engine/worldEngine";
import { useDocumentStore } from "@/store/documentStore";
import { ModalDialog } from "@/ui/common/ModalDialog";
import type {
  CanvasEdgeDeltas,
  CanvasResizeAnchor,
  GridType,
  MapCellScaleUnit,
  MapTargetKind,
  MapTargetProfile,
  WorldResizeStrategy,
} from "@/types/map";

const ANCHOR_GRID: Array<{ id: CanvasResizeAnchor; glyph: string; title: string }> = [
  { id: "top_left", glyph: "↖", title: "Pin Top-Left (expand/crop South & East)" },
  { id: "top", glyph: "↑", title: "Pin Top Center" },
  { id: "top_right", glyph: "↗", title: "Pin Top-Right (expand/crop South & West)" },
  { id: "left", glyph: "←", title: "Pin Left Center" },
  { id: "center", glyph: "•", title: "Pin Center (expand/crop evenly on all sides)" },
  { id: "right", glyph: "→", title: "Pin Right Center" },
  { id: "bottom_left", glyph: "↙", title: "Pin Bottom-Left (expand/crop North & East)" },
  { id: "bottom", glyph: "↓", title: "Pin Bottom Center" },
  { id: "bottom_right", glyph: "↘", title: "Pin Bottom-Right (expand/crop North & West)" },
];

export const ResizeMapModal: React.FC = () => {
  const open = useDocumentStore((s) => s.resizeMapModalOpen);
  const doc = useDocumentStore(
    (s) => s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const prefs = useDocumentStore((s) => s.preferences);

  const [deltas, setDeltas] = useState<CanvasEdgeDeltas>({ top: 0, right: 0, bottom: 0, left: 0 });
  const [anchor, setAnchor] = useState<CanvasResizeAnchor>("center");
  const [pruneOutside, setPruneOutside] = useState(false);
  const [worldStrategy, setWorldStrategy] = useState<WorldResizeStrategy>("pad_crop");
  const [fitMargin, setFitMargin] = useState<number>(2);

  // Simultaneous Map Target & Scale Settings
  const [targetKind, setTargetKind] = useState<MapTargetKind>("vtt");
  const [ppi, setPpi] = useState<number>(doc.canvas.ppi);
  const [gridType, setGridType] = useState<GridType>(doc.canvas.grid.type);
  const [cellScaleValue, setCellScaleValue] = useState<number>(5);
  const [cellScaleUnit, setCellScaleUnit] = useState<MapCellScaleUnit>("ft");
  const [tvDiagonal, setTvDiagonal] = useState<number>(prefs.defaultTvDiagonal);
  const [tvResW, setTvResW] = useState<number>(prefs.defaultTvWidth);
  const [tvResH, setTvResH] = useState<number>(prefs.defaultTvHeight);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open) return;
    const eff = resolveEffectiveTargetProfile(doc, prefs);
    setDeltas({ top: 0, right: 0, bottom: 0, left: 0 });
    setAnchor("center");
    setPruneOutside(false);
    setWorldStrategy("pad_crop");
    setTargetKind(eff.kind);
    setPpi(doc.canvas.ppi);
    setGridType(doc.canvas.grid.type);
    setCellScaleValue(eff.cellScaleValue ?? 5);
    setCellScaleUnit(eff.cellScaleUnit ?? "ft");
    setTvDiagonal(eff.tvDiagonalInches ?? prefs.defaultTvDiagonal);
    setTvResW(eff.tvResWidth ?? prefs.defaultTvWidth);
    setTvResH(eff.tvResHeight ?? prefs.defaultTvHeight);
  }, [open, doc.id]);

  const maxSide = doc.mode === "world" ? MAX_WORLD_CELLS : MAX_MAP_CELLS;

  const geom = useMemo(
    () => clampResizeDeltas(doc.canvas.widthCells, doc.canvas.heightCells, deltas, doc.mode),
    [doc.canvas.widthCells, doc.canvas.heightCells, deltas, doc.mode],
  );

  const cropImpact = useMemo(
    () => analyzeResizeCropImpact(doc, geom),
    [doc, geom],
  );

  const stats = useMemo(
    () => estimateCanvasOutputStats(geom.newWidth, geom.newHeight, ppi),
    [geom.newWidth, geom.newHeight, ppi],
  );

  const tvCalc = useMemo(
    () => computeCustomTvDimensions(tvDiagonal, tvResW, tvResH),
    [tvDiagonal, tvResW, tvResH],
  );

  const nudgeEdge = (edge: keyof CanvasEdgeDeltas, delta: number) => {
    setDeltas((prev) => {
      const next = { ...prev, [edge]: prev[edge] + delta };
      const c = clampResizeDeltas(doc.canvas.widthCells, doc.canvas.heightCells, next, doc.mode);
      return { top: c.top, right: c.right, bottom: c.bottom, left: c.left };
    });
  };

  const setEdgeValue = (edge: keyof CanvasEdgeDeltas, val: number) => {
    setDeltas((prev) => {
      const next = { ...prev, [edge]: Math.round(val || 0) };
      const c = clampResizeDeltas(doc.canvas.widthCells, doc.canvas.heightCells, next, doc.mode);
      return { top: c.top, right: c.right, bottom: c.bottom, left: c.left };
    });
  };

  const setTargetDims = (nextW: number, nextH: number, useAnchor: CanvasResizeAnchor = anchor) => {
    const cw = Math.max(MIN_MAP_CELLS, Math.min(maxSide, Math.round(nextW || doc.canvas.widthCells)));
    const ch = Math.max(MIN_MAP_CELLS, Math.min(maxSide, Math.round(nextH || doc.canvas.heightCells)));
    const d = computeEdgeDeltasFromAnchor(
      doc.canvas.widthCells,
      doc.canvas.heightCells,
      cw,
      ch,
      useAnchor,
    );
    setDeltas(d);
  };

  const handleFitToContent = () => {
    const fit = computeContentBounds(doc, fitMargin);
    if (!fit.hasContent) {
      useDocumentStore.getState().pushToast("Canvas has no placed walls, props, or terrain yet", "info");
      return;
    }
    setDeltas(fit.deltas);
  };

  // Draw live Mini-Map Blueprint showing actual walls/objects/coastlines vs old & new bounds!
  useEffect(() => {
    if (!open) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = "#0A0D15";
    ctx.fillRect(0, 0, cw, ch);

    const oldW = doc.canvas.widthCells;
    const oldH = doc.canvas.heightCells;
    const newX0 = -geom.left;
    const newY0 = -geom.top;
    const newX1 = oldW + geom.right;
    const newY1 = oldH + geom.bottom;

    const unionMinX = Math.min(0, newX0);
    const unionMinY = Math.min(0, newY0);
    const unionMaxX = Math.max(oldW, newX1);
    const unionMaxY = Math.max(oldH, newY1);
    const spanX = Math.max(1, unionMaxX - unionMinX);
    const spanY = Math.max(1, unionMaxY - unionMinY);

    const pad = 16;
    const scale = Math.min((cw - pad * 2) / spanX, (ch - pad * 2) / spanY);
    const offX = (cw - spanX * scale) / 2 - unionMinX * scale;
    const offY = (ch - spanY * scale) / 2 - unionMinY * scale;

    const tx = (gx: number) => offX + gx * scale;
    const ty = (gy: number) => offY + gy * scale;

    // 1. New canvas fill (green-tinted expansion backdrop)
    ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
    ctx.fillRect(tx(newX0), ty(newY0), (newX1 - newX0) * scale, (newY1 - newY0) * scale);

    // 2. Old canvas base
    ctx.fillStyle = "#161D2E";
    ctx.fillRect(tx(0), ty(0), oldW * scale, oldH * scale);

    // 3. Draw actual map blueprint geometry
    if (doc.mode === "world" && doc.world) {
      const hm = decodeMaskB64Cached(doc.world.heightmapB64, doc.world.gridW * doc.world.gridH);
      ctx.fillStyle = "rgba(216, 195, 152, 0.55)";
      const stepX = Math.max(1, Math.floor(doc.world.gridW / 90));
      const stepY = Math.max(1, Math.floor(doc.world.gridH / 65));
      for (let gy = 0; gy < doc.world.gridH; gy += stepY) {
        for (let gx = 0; gx < doc.world.gridW; gx += stepX) {
          if (hm[gy * doc.world.gridW + gx] >= doc.world.seaLevel) {
            const wx = (gx / Math.max(1, doc.world.gridW - 1)) * oldW;
            const wy = (gy / Math.max(1, doc.world.gridH - 1)) * oldH;
            ctx.fillRect(tx(wx), ty(wy), Math.max(1.5, (stepX / doc.world.gridW) * oldW * scale + 0.5), Math.max(1.5, (stepY / doc.world.gridH) * oldH * scale + 0.5));
          }
        }
      }
    } else {
      for (const layer of doc.layers) {
        if (!layer.visible) continue;
        // Water
        ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
        for (const wr of layer.waterRegions ?? []) {
          if (wr.points.length < 2) continue;
          ctx.beginPath();
          wr.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(tx(p.x), ty(p.y)) : ctx.lineTo(tx(p.x), ty(p.y))));
          if (wr.shape !== "river") ctx.closePath();
          ctx.fill();
        }
        // Objects
        ctx.fillStyle = "rgba(167, 139, 250, 0.65)";
        for (const o of layer.objects ?? []) {
          const rw = Math.max(2, o.widthCells * scale);
          const rh = Math.max(2, o.heightCells * scale);
          ctx.fillRect(tx(o.x) - rw / 2, ty(o.y) - rh / 2, rw, rh);
        }
        // Walls
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 1.6;
        for (const w of layer.walls ?? []) {
          if (w.points.length < 2) continue;
          ctx.beginPath();
          w.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(tx(p.x), ty(p.y)) : ctx.lineTo(tx(p.x), ty(p.y))));
          if (w.closed) ctx.closePath();
          ctx.stroke();
        }
      }
    }

    // 4. Shade cropped zones (parts of old canvas outside new bounds) in translucent crimson
    ctx.fillStyle = "rgba(239, 68, 68, 0.32)";
    if (geom.top < 0) {
      ctx.fillRect(tx(0), ty(0), oldW * scale, -geom.top * scale);
    }
    if (geom.bottom < 0) {
      ctx.fillRect(tx(0), ty(oldH + geom.bottom), oldW * scale, -geom.bottom * scale);
    }
    if (geom.left < 0) {
      ctx.fillRect(tx(0), ty(Math.max(0, newY0)), -geom.left * scale, (Math.min(oldH, newY1) - Math.max(0, newY0)) * scale);
    }
    if (geom.right < 0) {
      ctx.fillRect(tx(oldW + geom.right), ty(Math.max(0, newY0)), -geom.right * scale, (Math.min(oldH, newY1) - Math.max(0, newY0)) * scale);
    }

    // 5. Dashed old canvas outline
    ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(tx(0), ty(0), oldW * scale, oldH * scale);
    ctx.setLineDash([]);

    // 6. Crisp bright gold new canvas border
    ctx.strokeStyle = cropImpact.willCrop ? "#FB923C" : "#34D399";
    ctx.lineWidth = 2;
    ctx.strokeRect(tx(newX0), ty(newY0), (newX1 - newX0) * scale, (newY1 - newY0) * scale);
  }, [open, doc, geom, cropImpact.willCrop]);

  const handleApply = () => {
    const st = useDocumentStore.getState();
    const targetProfile: MapTargetProfile =
      doc.mode === "world"
        ? { kind: "custom", label: "World Atlas" }
        : targetKind === "tv"
          ? {
              kind: "tv",
              label: tvCalc.label,
              cellScaleValue,
              cellScaleUnit,
              tvDiagonalInches: tvDiagonal,
              tvResWidth: tvResW,
              tvResHeight: tvResH,
            }
          : targetKind === "print"
            ? {
                kind: "print",
                label: `Print ${geom.newWidth}"×${geom.newHeight}"`,
                cellScaleValue,
                cellScaleUnit,
                paperSize: doc.canvas.targetProfile?.paperSize ?? "letter",
                paperOrientation: geom.newWidth >= geom.newHeight ? "landscape" : "portrait",
              }
            : {
                kind: targetKind,
                label: targetKind === "vtt" ? "VTT" : "Custom",
                cellScaleValue,
                cellScaleUnit,
              };

    const res = st.resizeActiveDocumentCanvas({
      deltas: { top: geom.top, right: geom.right, bottom: geom.bottom, left: geom.left },
      pruneOutsideItems: pruneOutside,
      worldStrategy,
      ppi,
      gridType: doc.mode === "world" ? undefined : gridType,
      targetProfile,
    });
    if (res) {
      window.dispatchEvent(
        new CustomEvent("dc-canvas-resized", {
          detail: { dx: res.dx, dy: res.dy, docId: doc.id },
        }),
      );
    }
    st.setResizeMapModalOpen(false);
  };

  const renderEdgeStepper = (
    edge: keyof CanvasEdgeDeltas,
    label: string,
    compact = false,
  ) => {
    const val = geom[edge];
    const color = val > 0 ? "#6EE7B7" : val < 0 ? "#FCA5A5" : "var(--text-secondary)";
    return (
      <div
        style={{
          display: "inline-flex",
          flexDirection: compact ? "column" : "row",
          alignItems: "center",
          gap: 4,
          padding: compact ? "5px 6px" : "4px 7px",
          borderRadius: 7,
          background: "var(--bg-chrome)",
          border: `1px solid ${
            val > 0
              ? "rgba(52, 211, 153, 0.55)"
              : val < 0
                ? "rgba(248, 113, 113, 0.55)"
                : "var(--border-subtle)"
          }`,
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.04em" }}>
          {label}
        </span>
        {compact ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 3, width: 84 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <button
                type="button"
                className="dc-mini-icon-btn"
                style={{ width: 20, height: 22, fontSize: 11, flexShrink: 0 }}
                title={`Trim 1 square from ${label}`}
                onClick={() => nudgeEdge(edge, -1)}
              >
                −
              </button>
              <input
                type="number"
                value={val}
                onChange={(e) => setEdgeValue(edge, Number(e.target.value))}
                aria-label={`${label} delta in squares`}
                style={{
                  width: 38,
                  height: 22,
                  textAlign: "center",
                  borderRadius: 4,
                  background: "var(--bg-panel)",
                  border: "1px solid var(--border-strong)",
                  color,
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              />
              <button
                type="button"
                className="dc-mini-icon-btn"
                style={{ width: 20, height: 22, fontSize: 11, flexShrink: 0 }}
                title={`Expand 1 square on ${label}`}
                onClick={() => nudgeEdge(edge, 1)}
              >
                +
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
              <button
                type="button"
                className="dc-mini-icon-btn"
                style={{ width: "100%", height: 20, fontSize: 10, fontFamily: "var(--font-mono)" }}
                title={`Trim 4 squares from ${label}`}
                onClick={() => nudgeEdge(edge, -4)}
              >
                -4
              </button>
              <button
                type="button"
                className="dc-mini-icon-btn"
                style={{ width: "100%", height: 20, fontSize: 10, fontFamily: "var(--font-mono)" }}
                title={`Expand 4 squares on ${label}`}
                onClick={() => nudgeEdge(edge, 4)}
              >
                +4
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
            <button
              type="button"
              className="dc-mini-icon-btn"
              style={{ width: 22, height: 22, fontSize: 10, fontFamily: "var(--font-mono)" }}
              title={`Trim 4 squares from ${label}`}
              onClick={() => nudgeEdge(edge, -4)}
            >
              -4
            </button>
            <button
              type="button"
              className="dc-mini-icon-btn"
              style={{ width: 20, height: 22, fontSize: 11 }}
              title={`Trim 1 square from ${label}`}
              onClick={() => nudgeEdge(edge, -1)}
            >
              −
            </button>
            <input
              type="number"
              value={val}
              onChange={(e) => setEdgeValue(edge, Number(e.target.value))}
              aria-label={`${label} delta in squares`}
              style={{
                width: 44,
                height: 22,
                textAlign: "center",
                borderRadius: 4,
                background: "var(--bg-panel)",
                border: "1px solid var(--border-strong)",
                color,
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fontWeight: 700,
              }}
            />
            <button
              type="button"
              className="dc-mini-icon-btn"
              style={{ width: 20, height: 22, fontSize: 11 }}
              title={`Expand 1 square on ${label}`}
              onClick={() => nudgeEdge(edge, 1)}
            >
              +
            </button>
            <button
              type="button"
              className="dc-mini-icon-btn"
              style={{ width: 22, height: 22, fontSize: 10, fontFamily: "var(--font-mono)" }}
              title={`Expand 4 squares on ${label}`}
              onClick={() => nudgeEdge(edge, 4)}
            >
              +4
            </button>
          </div>
        )}
      </div>
    );
  };

  const st = useDocumentStore.getState();

  return (
    <ModalDialog
      open={open}
      onClose={() => st.setResizeMapModalOpen(false)}
      title={`Resize Canvas & Map Settings — ${doc.meta.title}`}
      icon={<Maximize2 size={17} style={{ color: "var(--accent-gold)" }} />}
      maxWidthPx={1000}
      footer={
        <>
          <button
            type="button"
            className="dc-btn"
            style={{ marginRight: "auto", gap: 6 }}
            title="Close this dialog and drag the 4 gold perimeter handles directly on the map canvas"
            onClick={() => {
              st.setResizeMapModalOpen(false);
              st.setCanvasEdgeResizeMode(true);
              st.pushToast("Drag any gold canvas edge handle to expand or crop directly (Esc or Done to exit)", "info");
            }}
          >
            <Move size={13} style={{ color: "var(--accent-gold)" }} />
            <span>Drag Edges on Canvas</span>
          </button>
          <button
            type="button"
            className="dc-btn"
            onClick={() => st.setResizeMapModalOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-gold"
            onClick={handleApply}
          >
            Apply Resize ({geom.newWidth}×{geom.newHeight})
          </button>
        </>
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.22fr) minmax(0, 0.98fr)", gap: 16 }}>
        {/* LEFT COLUMN: Directional N/S/E/W Blueprint Preview */}
        <div
          style={{
            minWidth: 0,
            padding: 12,
            borderRadius: 10,
            background: "var(--bg-panel)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 10.5,
            }}
          >
            <span style={{ fontWeight: 700, color: "var(--accent-gold)", letterSpacing: "0.04em" }}>
              DIRECTIONAL EXPAND &amp; CROP PREVIEW
            </span>
            <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-secondary)" }}>
              {doc.canvas.widthCells}×{doc.canvas.heightCells} →{" "}
              <strong style={{ color: "#FDE68A" }}>
                {geom.newWidth}×{geom.newHeight}
              </strong>
            </span>
          </div>

          {/* North Stepper */}
          {renderEdgeStepper("top", "NORTH")}

          {/* West + Mini-Map + East */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", justifyContent: "center" }}>
            {renderEdgeStepper("left", "WEST", true)}
            <canvas
              ref={previewCanvasRef}
              width={260}
              height={176}
              style={{
                borderRadius: 8,
                border: "1px solid var(--border-strong)",
                background: "#0A0D15",
                flexShrink: 0,
              }}
            />
            {renderEdgeStepper("right", "EAST", true)}
          </div>

          {/* South Stepper */}
          {renderEdgeStepper("bottom", "SOUTH")}

          {/* Quick Fit-to-Content + Reset Toolbar */}
          <div
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              paddingTop: 6,
              borderTop: "1px solid var(--border-subtle)",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                className="dc-btn"
                style={{ height: 28, fontSize: 11, gap: 5 }}
                onClick={handleFitToContent}
                title="Automatically shrink or expand canvas tightly around your placed rooms, walls, and props"
              >
                <Crop size={12} style={{ color: "var(--accent-gold)" }} />
                <span>Fit Canvas to Content</span>
              </button>
              <select
                className="dc-select"
                value={fitMargin}
                onChange={(e) => setFitMargin(Number(e.target.value))}
                title="Padding margin around content"
              >
                <option value={1}>+1 sq pad</option>
                <option value={2}>+2 sq pad</option>
                <option value={4}>+4 sq pad</option>
              </select>
            </div>
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 28, fontSize: 11, gap: 4 }}
              onClick={() => setDeltas({ top: 0, right: 0, bottom: 0, left: 0 })}
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Exact Dimensions + 9-Point Anchor + Target Profile + Crop Safety */}
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 11 }}>
          {/* Exact Size + 9-Point Anchor */}
          <div
            style={{
              padding: 12,
              borderRadius: 8,
              background: "var(--bg-panel)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              gap: 14,
              alignItems: "center",
            }}
          >
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--accent-gold)" }}>
                EXACT TARGET SIZE
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1, fontSize: 10.5 }}>
                  <span style={{ color: "var(--text-secondary)" }}>Width (sq)</span>
                  <input
                    type="number"
                    min={MIN_MAP_CELLS}
                    max={maxSide}
                    value={geom.newWidth}
                    onChange={(e) => setTargetDims(Number(e.target.value), geom.newHeight)}
                    style={{
                      height: 28,
                      padding: "0 8px",
                      borderRadius: 6,
                      background: "var(--bg-chrome)",
                      border: "1px solid var(--border-strong)",
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-mono)",
                      fontSize: 12,
                    }}
                  />
                </label>
                <span style={{ marginTop: 14, color: "var(--text-muted)" }}>×</span>
                <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1, fontSize: 10.5 }}>
                  <span style={{ color: "var(--text-secondary)" }}>Height (sq)</span>
                  <input
                    type="number"
                    min={MIN_MAP_CELLS}
                    max={maxSide}
                    value={geom.newHeight}
                    onChange={(e) => setTargetDims(geom.newWidth, Number(e.target.value))}
                    style={{
                      height: 28,
                      padding: "0 8px",
                      borderRadius: 6,
                      background: "var(--bg-chrome)",
                      border: "1px solid var(--border-strong)",
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-mono)",
                      fontSize: 12,
                    }}
                  />
                </label>
              </div>
              <div style={{ fontSize: 10.5, fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                {stats.pixelW.toLocaleString()} × {stats.pixelH.toLocaleString()} px ·{" "}
                {stats.megapixels.toFixed(1)} MP
              </div>
            </div>

            {/* 9-Point Anchor Picker */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <span style={{ fontSize: 9.5, fontWeight: 700, color: "var(--text-muted)" }}>ANCHOR</span>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 24px)", gap: 3 }}>
                {ANCHOR_GRID.map((a) => {
                  const act = anchor === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      title={a.title}
                      onClick={() => {
                        setAnchor(a.id);
                        setTargetDims(geom.newWidth, geom.newHeight, a.id);
                      }}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 5,
                        border: `1px solid ${act ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                        background: act ? "rgba(229, 169, 60, 0.22)" : "var(--bg-chrome)",
                        color: act ? "#FDE68A" : "var(--text-secondary)",
                        fontSize: 11,
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      {a.glyph}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Crop Safety Guardrail */}
          {cropImpact.willCrop && (
            <div
              style={{
                padding: 10,
                borderRadius: 8,
                background:
                  cropImpact.outOfBoundsCount > 0
                    ? "rgba(245, 158, 11, 0.12)"
                    : "rgba(56, 189, 248, 0.08)",
                border: `1px solid ${
                  cropImpact.outOfBoundsCount > 0
                    ? "rgba(245, 158, 11, 0.52)"
                    : "rgba(56, 189, 248, 0.35)"
                }`,
                display: "flex",
                flexDirection: "column",
                gap: 7,
                fontSize: 11,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#FDE68A", fontWeight: 600 }}>
                <AlertTriangle size={14} />
                <span>
                  {cropImpact.outOfBoundsCount > 0
                    ? `${cropImpact.outOfBoundsCount} item${cropImpact.outOfBoundsCount === 1 ? "" : "s"} extend beyond the cropped border`
                    : "Cropping empty margin — no placed items affected"}
                </span>
              </div>
              {cropImpact.outOfBoundsCount > 0 && (
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={pruneOutside}
                    onChange={(e) => setPruneOutside(e.target.checked)}
                  />
                  <span>
                    Delete items wholly outside cropped area{" "}
                    <em style={{ color: "var(--text-muted)" }}>(unchecked keeps them non-destructively; Ctrl+Z always undoes)</em>
                  </span>
                </label>
              )}
            </div>
          )}

          {/* World Atlas Heightfield Strategy */}
          {doc.mode === "world" && (
            <div
              style={{
                padding: 10,
                borderRadius: 8,
                background: "var(--bg-panel)",
                border: "1px solid var(--border-subtle)",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--accent-violet)" }}>
                WORLD COASTLINE BEHAVIOR
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {(
                  [
                    {
                      id: "pad_crop" as WorldResizeStrategy,
                      label: "Pad Ocean / Crop Edges",
                      sub: "Preserves coastline scale (Recommended)",
                    },
                    {
                      id: "stretch" as WorldResizeStrategy,
                      label: "Resample / Stretch",
                      sub: "Fits whole landmass to new aspect",
                    },
                  ]
                ).map((opt) => {
                  const act = worldStrategy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setWorldStrategy(opt.id)}
                      style={{
                        textAlign: "left",
                        padding: "7px 8px",
                        borderRadius: 6,
                        border: `1px solid ${act ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                        background: act ? "rgba(229, 169, 60, 0.14)" : "var(--bg-chrome)",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, color: act ? "#FDE68A" : "var(--text-primary)" }}>
                        {opt.label}
                      </div>
                      <div style={{ fontSize: 9.5, color: "var(--text-muted)" }}>{opt.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Map Target Profile, PPI & Scale Settings */}
          {doc.mode === "battlemap" && (
            <div
              style={{
                padding: 12,
                borderRadius: 8,
                background: "var(--bg-panel)",
                border: "1px solid var(--border-subtle)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10.5, fontWeight: 700, color: "var(--accent-gold)" }}>
                <Sliders size={12} />
                <span>MAP PURPOSE, PPI &amp; SCALE</span>
              </div>

              <div className="dc-field-row" style={{ marginBottom: 0, gap: 8 }}>
                <span className="dc-field-label" style={{ flexShrink: 0 }}>Target Platform</span>
                <select
                  className="dc-select"
                  style={{ minWidth: 0, maxWidth: 245 }}
                  value={targetKind}
                  onChange={(e) => setTargetKind(e.target.value as MapTargetKind)}
                >
                  <option value="vtt">Online VTT (Foundry / Roll20)</option>
                  <option value="tv">Tabletop TV (1&quot; Physical Scale)</option>
                  <option value="print">Physical Print (1.00&quot; Grid)</option>
                  <option value="custom">Custom / Freeform</option>
                </select>
              </div>

              {targetKind === "tv" && (
                <div className="dc-field-row" style={{ marginBottom: 0 }}>
                  <span className="dc-field-label">TV Screen ({tvCalc.cal.exactPpi} PPI)</span>
                  <div style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                    <input
                      type="number"
                      min={15}
                      max={120}
                      value={tvDiagonal}
                      onChange={(e) => setTvDiagonal(Math.max(15, Math.min(120, Number(e.target.value) || 55)))}
                      style={{
                        width: 48,
                        height: 24,
                        padding: "0 5px",
                        borderRadius: 5,
                        background: "var(--bg-chrome)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 11,
                      }}
                    />
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>&quot;</span>
                    <button
                      type="button"
                      className="dc-btn"
                      style={{ height: 24, fontSize: 10, padding: "0 7px" }}
                      onClick={() => setTargetDims(tvCalc.widthCells, tvCalc.heightCells)}
                    >
                      Match {tvCalc.widthCells}×{tvCalc.heightCells}
                    </button>
                  </div>
                </div>
              )}

              <div className="dc-field-row" style={{ marginBottom: 0 }}>
                <span className="dc-field-label">Authoring PPI</span>
                <select
                  className="dc-select"
                  value={ppi}
                  onChange={(e) => setPpi(Number(e.target.value))}
                >
                  <option value={70}>70 PPI</option>
                  <option value={100}>100 PPI</option>
                  <option value={140}>140 PPI (VTT HD)</option>
                  <option value={200}>200 PPI</option>
                  <option value={256}>256 PPI (Studio HD)</option>
                  <option value={300}>300 PPI (Print)</option>
                </select>
              </div>

              <div className="dc-field-row" style={{ marginBottom: 0 }}>
                <span className="dc-field-label">Grid &amp; Cell Scale</span>
                <div style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                  <select
                    className="dc-select"
                    value={gridType}
                    onChange={(e) => setGridType(e.target.value as GridType)}
                  >
                    <option value="square">Square</option>
                    <option value="hex_flat">Hex Flat</option>
                    <option value="hex_pointy">Hex Pointy</option>
                    <option value="none">None</option>
                  </select>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={100}
                    value={cellScaleValue}
                    onChange={(e) => setCellScaleValue(Math.max(0.5, Number(e.target.value) || 5))}
                    style={{
                      width: 44,
                      height: 24,
                      padding: "0 5px",
                      borderRadius: 5,
                      background: "var(--bg-chrome)",
                      border: "1px solid var(--border-strong)",
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-mono)",
                      fontSize: 11,
                    }}
                  />
                  <select
                    className="dc-select"
                    value={cellScaleUnit}
                    onChange={(e) => setCellScaleUnit(e.target.value as MapCellScaleUnit)}
                  >
                    <option value="ft">ft</option>
                    <option value="m">m</option>
                    <option value="yd">yd</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {stats.advice && doc.mode === "battlemap" && (
            <div
              style={{
                padding: "8px 10px",
                borderRadius: 7,
                background: "rgba(245, 158, 11, 0.12)",
                border: "1px solid rgba(245, 158, 11, 0.45)",
                fontSize: 10.5,
                color: "#FDE68A",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{stats.advice}</span>
              </div>
              {stats.recommendedPpi !== ppi && (
                <button
                  type="button"
                  className="dc-btn"
                  style={{ height: 24, fontSize: 10, alignSelf: "flex-start" }}
                  onClick={() => setPpi(stats.recommendedPpi)}
                >
                  Use {stats.recommendedPpi} PPI
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};
