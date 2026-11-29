import React, { useEffect, useRef, useState } from "react";
import { requestConfirm } from "@/store/confirmStore";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Columns2,
  Crosshair,
  Expand,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Lock,
  Maximize2,
  PanelLeft,
  PanelRight,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from "lucide-react";
import {
  computeCanvasExpansionForOverlay,
  computeFitOverlayRect,
  ensureReferenceSurface,
  importReferenceImageFile,
  subscribeReferenceSurfaces,
} from "@/engine/referenceOverlayEngine";
import { useDocumentStore } from "@/store/documentStore";
import type { ReferenceDisplayMode, ReferenceTintPreset } from "@/types/map";

const TINT_OPTIONS: Array<{ id: ReferenceTintPreset; label: string; dot: string }> = [
  { id: "none", label: "Original", dot: "#E2E8F0" },
  { id: "cyan", label: "Cyan", dot: "#38BDF8" },
  { id: "magenta", label: "Magenta", dot: "#F472B6" },
  { id: "amber", label: "Amber", dot: "#F59E0B" },
  { id: "grayscale", label: "B&W", dot: "#94A3B8" },
];

const MODE_OPTIONS: Array<{
  id: ReferenceDisplayMode;
  label: string;
  desc: string;
}> = [
  { id: "overlay", label: "Overlay", desc: "Transparent blend + tint" },
  { id: "curtain", label: "Split Wipe", desc: "Draggable before/after divider" },
  { id: "difference", label: "Diff Glow", desc: "Highlight changed pixels" },
];

export const ReferenceOverlayPanel: React.FC = React.memo(() => {
  const doc = useDocumentStore(
    (s) => s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const open = useDocumentStore((s) => s.referencePanelOpen);
  const peekHeld = useDocumentStore((s) => s.referencePeekHeld);
  const alignState = useDocumentStore((s) => s.referenceAlignState);

  const [importing, setImporting] = useState(false);
  const [nudgeStep, setNudgeStep] = useState<0.05 | 0.1 | 0.5>(0.1);
  const [dockSide, setDockSide] = useState<"left" | "right">("left");
  const [alignAllowRotation, setAlignAllowRotation] = useState(false);
  const [showFineAdjust, setShowFineAdjust] = useState(false);
  const [, setSurfaceTick] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const relinkInputRef = useRef<HTMLInputElement | null>(null);

  const overlay = doc.referenceOverlay;

  useEffect(() => {
    const unsub = subscribeReferenceSurfaces(() => setSurfaceTick((t) => t + 1));
    return unsub;
  }, []);

  const surface = overlay ? ensureReferenceSurface(overlay.refId) : null;

  // Auto-hide panel during active 4-click 2-Point Landmark Alignment so western/eastern coastlines are 100% unobstructed!
  if (!open || alignState) return null;

  const handleLoadFile = async (file: File, relinkExisting = false) => {
    setImporting(true);
    try {
      const { overlay: nextOverlay } = await importReferenceImageFile(
        file,
        doc.canvas.widthCells,
        doc.canvas.heightCells,
        relinkExisting && overlay
          ? { existingRefId: overlay.refId, keepTransformFrom: overlay }
          : undefined,
      );
      useDocumentStore.getState().setReferenceOverlay(nextOverlay, true);
      useDocumentStore
        .getState()
        .pushToast(
          `${relinkExisting ? "Relinked" : "Loaded"} reference "${file.name}" (${nextOverlay.naturalWidth.toLocaleString()}×${nextOverlay.naturalHeight.toLocaleString()} px)`,
          "success",
        );
    } catch (err) {
      useDocumentStore
        .getState()
        .pushToast(
          err instanceof Error ? err.message : "Failed to load reference image.",
          "warning",
        );
    } finally {
      setImporting(false);
    }
  };

  const handleFit = (mode: "contain" | "cover") => {
    if (!overlay) return;
    const natW = surface?.naturalWidth || overlay.naturalWidth || doc.canvas.widthCells * 64;
    const natH = surface?.naturalHeight || overlay.naturalHeight || doc.canvas.heightCells * 64;
    const fit = computeFitOverlayRect(
      natW,
      natH,
      doc.canvas.widthCells,
      doc.canvas.heightCells,
      mode,
    );
    useDocumentStore.getState().updateReferenceOverlay(
      {
        centerXCells: fit.centerXCells,
        centerYCells: fit.centerYCells,
        widthCells: fit.widthCells,
        heightCells: fit.heightCells,
        rotationDeg: 0,
      },
      true,
    );
  };

  const baseFit = overlay
    ? computeFitOverlayRect(
        surface?.naturalWidth || overlay.naturalWidth || 1000,
        surface?.naturalHeight || overlay.naturalHeight || 1000,
        doc.canvas.widthCells,
        doc.canvas.heightCells,
        "contain",
      )
    : null;
  const currentScalePct =
    overlay && baseFit && baseFit.widthCells > 0
      ? Math.round((overlay.widthCells / baseFit.widthCells) * 1000) / 10
      : 100;
  const currentScaleYPct =
    overlay && baseFit && baseFit.heightCells > 0
      ? Math.round((overlay.heightCells / baseFit.heightCells) * 1000) / 10
      : 100;

  const expansion = overlay
    ? computeCanvasExpansionForOverlay(overlay, doc.canvas.widthCells, doc.canvas.heightCells)
    : null;

  const setScalePct = (pct: number, recordHistory = false) => {
    if (!overlay || !baseFit) return;
    const clamped = Math.max(10, Math.min(400, Math.round(pct * 10) / 10));
    const ratio = clamped / 100;
    const nextW = baseFit.widthCells * ratio;
    const nextH = overlay.lockAspect
      ? baseFit.heightCells * ratio
      : overlay.heightCells * (nextW / Math.max(0.1, overlay.widthCells));
    useDocumentStore
      .getState()
      .updateReferenceOverlay({ widthCells: nextW, heightCells: nextH }, recordHistory);
  };

  const setAxisScalePct = (axis: "x" | "y", pct: number) => {
    if (!overlay || !baseFit) return;
    const clamped = Math.max(10, Math.min(400, Math.round(pct * 10) / 10));
    const ratio = clamped / 100;
    if (axis === "x") {
      useDocumentStore
        .getState()
        .updateReferenceOverlay({ widthCells: baseFit.widthCells * ratio }, false);
    } else {
      useDocumentStore
        .getState()
        .updateReferenceOverlay({ heightCells: baseFit.heightCells * ratio }, false);
    }
  };

  const nudge = (dx: number, dy: number) => {
    if (!overlay) return;
    useDocumentStore.getState().updateReferenceOverlay(
      {
        centerXCells: Math.round((overlay.centerXCells + dx) * 1000) / 1000,
        centerYCells: Math.round((overlay.centerYCells + dy) * 1000) / 1000,
      },
      true,
    );
  };

  const handleExpandCanvasToReference = () => {
    if (!expansion || !expansion.needsExpand) return;
    const st = useDocumentStore.getState();
    const res = st.resizeActiveDocumentCanvas({
      deltas: {
        top: expansion.top,
        right: expansion.right,
        bottom: expansion.bottom,
        left: expansion.left,
      },
      pruneOutsideItems: false,
      worldStrategy: "pad_crop",
    });
    if (res) {
      window.dispatchEvent(
        new CustomEvent("dc-canvas-resized", {
          detail: { dx: res.dx, dy: res.dy, docId: doc.id },
        }),
      );
      st.pushToast(
        `Expanded canvas to ${res.newWidth}×${res.newHeight} sq to enclose aligned reference!`,
        "success",
      );
    }
  };

  const activeLevel = doc.levels.find((l) => l.id === doc.activeLevelId);
  const pillBtn = (active: boolean, accent = "#E5A93C"): React.CSSProperties => ({
    flex: 1,
    padding: "5px 7px",
    fontSize: 10.5,
    fontWeight: 700,
    borderRadius: 6,
    border: `1px solid ${active ? accent : "rgba(148, 163, 184, 0.22)"}`,
    background: active ? `${accent}24` : "rgba(15, 23, 42, 0.55)",
    color: active ? accent : "var(--text-secondary)",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    whiteSpace: "nowrap",
  });

  const overhangParts = expansion
    ? [
        expansion.left > 0 ? `W +${expansion.left}` : null,
        expansion.right > 0 ? `E +${expansion.right}` : null,
        expansion.top > 0 ? `N +${expansion.top}` : null,
        expansion.bottom > 0 ? `S +${expansion.bottom}` : null,
      ].filter(Boolean)
    : [];

  return (
    <div
      className="dc-ref-overlay-panel"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        top: 50,
        ...(dockSide === "left" ? { left: 14 } : { right: 14 }),
        width: 328,
        maxHeight: "calc(100% - 76px)",
        overflowY: "auto",
        zIndex: 48,
        background: "rgba(13, 17, 25, 0.96)",
        border: "1px solid rgba(56, 189, 248, 0.34)",
        borderRadius: 12,
        boxShadow: "0 18px 46px rgba(0, 0, 0, 0.65)",
        backdropFilter: "blur(10px)",
        padding: 12,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        color: "var(--text-primary)",
        fontSize: 11.5,
      }}
    >
      {/* Hidden File Pickers */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Upload Reference Trace Image"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadFile(f, false);
          e.target.value = "";
        }}
      />
      <input
        ref={relinkInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Relink Reference Trace Image"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadFile(f, true);
          e.target.value = "";
        }}
      />

      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          paddingBottom: 8,
          borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
          <ImageIcon size={15} color="#38BDF8" />
          <strong style={{ fontSize: 12.5, letterSpacing: 0.2 }}>Reference Trace Studio</strong>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 24, width: 24, padding: 0 }}
            onClick={() => setDockSide((s) => (s === "left" ? "right" : "left"))}
            title={
              dockSide === "left"
                ? "Dock Panel Right (clear western coast)"
                : "Dock Panel Left (clear eastern coast)"
            }
            aria-label="Toggle Panel Dock Side"
          >
            {dockSide === "left" ? <PanelRight size={13} /> : <PanelLeft size={13} />}
          </button>
          {overlay && (
            <button
              type="button"
              className={`dc-btn dc-btn-ghost ${overlay.visible ? "active" : ""}`}
              style={{ height: 24, padding: "0 6px", fontSize: 10.5 }}
              onClick={() =>
                useDocumentStore
                  .getState()
                  .updateReferenceOverlay({ visible: !overlay.visible }, false)
              }
              title="Toggle Reference Overlay Visibility (Hotkey: \)"
            >
              {overlay.visible ? <Eye size={13} /> : <EyeOff size={13} />}
            </button>
          )}
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 24, width: 24, padding: 0 }}
            onClick={() => useDocumentStore.getState().toggleReferencePanel(false)}
            title="Close Reference Studio"
            aria-label="Close Reference Studio"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Empty Upload State */}
      {!overlay ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: "1.5px dashed rgba(56, 189, 248, 0.55)",
              background: "rgba(56, 189, 248, 0.08)",
              borderRadius: 10,
              padding: "16px 12px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
              color: "#E0F2FE",
              cursor: importing ? "wait" : "pointer",
            }}
          >
            <Upload size={20} color="#38BDF8" />
            <strong style={{ fontSize: 12 }}>
              {importing ? "Decoding High-Res Pyramid..." : "Load Reference Map / Sketch"}
            </strong>
            <span style={{ fontSize: 10.5, color: "var(--text-secondary)", textAlign: "center" }}>
              PNG, JPG, or WebP — supports massive 10K+ maps at 60 FPS with local IndexedDB caching
            </span>
          </button>
          <div
            style={{
              fontSize: 10.5,
              color: "var(--text-muted)",
              lineHeight: 1.45,
              background: "rgba(15, 23, 42, 0.5)",
              borderRadius: 8,
              padding: "7px 9px",
            }}
          >
            Tip: You can also <strong>drag &amp; drop</strong> any image directly onto the map
            canvas. Use <strong>Split Wipe</strong> &amp; <strong>Diff Glow</strong> to spot
            differences and <strong>2-Point Align</strong> to lock coastlines 1:1.
          </div>
        </div>
      ) : (
        <>
          {/* File Metadata & Storage Status Card */}
          <div
            style={{
              background: "rgba(15, 23, 42, 0.65)",
              border: "1px solid rgba(148, 163, 184, 0.16)",
              borderRadius: 8,
              padding: "8px 9px",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 11.5,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                  title={overlay.fileName}
                >
                  {overlay.fileName}
                </div>
                <div style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                  {(surface?.naturalWidth || overlay.naturalWidth).toLocaleString()} ×{" "}
                  {(surface?.naturalHeight || overlay.naturalHeight).toLocaleString()} px
                </div>
              </div>
              <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 24, padding: "0 7px", fontSize: 10 }}
                  disabled={importing}
                  onClick={() => fileInputRef.current?.click()}
                  title="Load a different reference image"
                >
                  <RefreshCw size={11} />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 24, padding: "0 6px", color: "#FCA5A5" }}
                  onClick={() =>
                    requestConfirm({
                      title: "Remove reference image?",
                      message: `Remove "${overlay.fileName}" and its landmark alignment from this map?`,
                      hint: "The cached trace image is permanently deleted and cannot be restored with Ctrl+Z.",
                      confirmLabel: "Remove Reference",
                      tone: "danger",
                      onConfirm: () => useDocumentStore.getState().clearReferenceOverlay(),
                    })
                  }
                  title="Remove reference image"
                  aria-label="Remove reference image"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>

            {/* Surface readiness / relink prompt */}
            {surface?.status === "missing" || surface?.status === "error" ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 6,
                  padding: "6px 8px",
                  borderRadius: 6,
                  background: "rgba(239, 68, 68, 0.14)",
                  border: "1px solid rgba(248, 113, 113, 0.4)",
                  fontSize: 10.5,
                  color: "#FECACA",
                }}
              >
                <span>Local file missing — relink to keep alignment</span>
                <button
                  type="button"
                  className="dc-btn dc-btn-primary"
                  style={{ height: 22, padding: "0 8px", fontSize: 10 }}
                  onClick={() => relinkInputRef.current?.click()}
                >
                  Relink File
                </button>
              </div>
            ) : (
              <div style={{ fontSize: 10, color: surface?.status === "loading" ? "#FCD34D" : "#34D399" }}>
                {importing || surface?.status === "loading"
                  ? "● Decoding GPU pyramid..."
                  : surface?.detailTiles && !surface.detailTilesReady
                    ? "● Fast Overview Ready · Slicing 2048px HD zoom tiles..."
                    : surface?.detailTiles && surface.detailTilesReady
                      ? `● 60 FPS Overview + ${surface.detailTiles.length} HD Tiles · Saved in IndexedDB`
                      : "● 60 FPS Ready · Saved locally in IndexedDB"}
              </div>
            )}
          </div>

          {/* One-Click Canvas Auto-Expansion Banner whenever aligned reference extends past canvas bounds! */}
          {expansion?.needsExpand && (
            <div
              style={{
                background: "rgba(229, 169, 60, 0.12)",
                border: "1px solid rgba(229, 169, 60, 0.48)",
                borderRadius: 8,
                padding: "7px 9px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ fontSize: 10.5, color: "#FDE68A", lineHeight: 1.35 }}>
                <strong>Reference extends past canvas</strong> ({overhangParts.join(" · ")} sq)
              </div>
              <button
                type="button"
                style={pillBtn(true, "#E5A93C")}
                onClick={handleExpandCanvasToReference}
                title="Expand the live map canvas with ocean padding while keeping all mainland coastlines, paint, symbols, and aligned reference locked 1:1"
              >
                <Expand size={12} />
                <span>
                  Expand Canvas to Fit Reference ({expansion.newWidth}×{expansion.newHeight})
                </span>
              </button>
            </div>
          )}

          {/* 3 Primary Inspection Modes */}
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", letterSpacing: 0.5 }}>
              INSPECTION MODE
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              {MODE_OPTIONS.map((m) => {
                const active = overlay.displayMode === m.id;
                const accent =
                  m.id === "curtain" ? "#E5A93C" : m.id === "difference" ? "#F472B6" : "#38BDF8";
                return (
                  <button
                    key={m.id}
                    type="button"
                    style={pillBtn(active, accent)}
                    title={m.desc}
                    onClick={() =>
                      useDocumentStore
                        .getState()
                        .updateReferenceOverlay({ displayMode: m.id, visible: true }, false)
                    }
                  >
                    {m.id === "curtain" && <Columns2 size={12} />}
                    {m.id === "difference" && <Sparkles size={12} />}
                    {m.id === "overlay" && <Layers size={12} />}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode-Specific Controls */}
          {overlay.displayMode === "overlay" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="dc-slider-row">
                <label>Opacity</label>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={overlay.opacity}
                  onChange={(e) =>
                    useDocumentStore
                      .getState()
                      .updateReferenceOverlay({ opacity: Number(e.target.value) }, false)
                  }
                />
                <span>{Math.round(overlay.opacity * 100)}%</span>
              </div>

              <div style={{ display: "flex", gap: 4 }}>
                <button
                  type="button"
                  style={pillBtn(overlay.placement === "above", "#38BDF8")}
                  onClick={() =>
                    useDocumentStore.getState().updateReferenceOverlay({ placement: "above" }, false)
                  }
                  title="Overlay reference image on top of the live map"
                >
                  Above Map
                </button>
                <button
                  type="button"
                  style={pillBtn(overlay.placement === "below", "#E5A93C")}
                  onClick={() =>
                    useDocumentStore.getState().updateReferenceOverlay({ placement: "below" }, false)
                  }
                  title="Place reference underneath so your live brushes & strokes stay crisp on top"
                >
                  Under Map
                </button>
                <button
                  type="button"
                  style={pillBtn(peekHeld, "#34D399")}
                  onPointerDown={() => useDocumentStore.getState().setReferencePeekHeld(true)}
                  onPointerUp={() => useDocumentStore.getState().setReferencePeekHeld(false)}
                  onPointerLeave={() => useDocumentStore.getState().setReferencePeekHeld(false)}
                  onPointerCancel={() => useDocumentStore.getState().setReferencePeekHeld(false)}
                  title="Hold to temporarily flash the full 100% original reference image"
                >
                  Hold Peek
                </button>
              </div>
            </div>
          )}

          {overlay.displayMode === "curtain" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  type="button"
                  style={pillBtn(overlay.curtainAxis === "vertical", "#E5A93C")}
                  onClick={() =>
                    useDocumentStore
                      .getState()
                      .updateReferenceOverlay({ curtainAxis: "vertical" }, false)
                  }
                >
                  Vertical Wipe (L / R)
                </button>
                <button
                  type="button"
                  style={pillBtn(overlay.curtainAxis === "horizontal", "#E5A93C")}
                  onClick={() =>
                    useDocumentStore
                      .getState()
                      .updateReferenceOverlay({ curtainAxis: "horizontal" }, false)
                  }
                >
                  Horizontal (T / B)
                </button>
              </div>
              <div className="dc-slider-row">
                <label>Divider</label>
                <input
                  type="range"
                  min={0.05}
                  max={0.95}
                  step={0.01}
                  value={overlay.curtainPos}
                  onChange={(e) =>
                    useDocumentStore
                      .getState()
                      .updateReferenceOverlay({ curtainPos: Number(e.target.value) }, false)
                  }
                />
                <span>{Math.round(overlay.curtainPos * 100)}%</span>
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 20, padding: "0 5px", fontSize: 10 }}
                  onClick={() =>
                    useDocumentStore.getState().updateReferenceOverlay({ curtainPos: 0.5 }, false)
                  }
                >
                  50%
                </button>
              </div>
              <div style={{ fontSize: 10, color: "var(--text-muted)", lineHeight: 1.4 }}>
                Drag the gold divider right on the canvas. Your sculpting &amp; stamping tools stay
                active everywhere else.
              </div>
            </div>
          )}

          {overlay.displayMode === "difference" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <div className="dc-slider-row">
                <label>Diff Glow</label>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={overlay.diffIntensity ?? 0.95}
                  onChange={(e) =>
                    useDocumentStore
                      .getState()
                      .updateReferenceOverlay({ diffIntensity: Number(e.target.value) }, false)
                  }
                />
                <span>{Math.round((overlay.diffIntensity ?? 0.95) * 100)}%</span>
              </div>
              <div
                style={{
                  fontSize: 10.5,
                  padding: "6px 8px",
                  borderRadius: 6,
                  background: "rgba(244, 114, 182, 0.1)",
                  border: "1px solid rgba(244, 114, 182, 0.28)",
                  color: "#FBCFE8",
                  lineHeight: 1.4,
                }}
              >
                <strong>Dark = Matching · Bright = Changed / Added.</strong> Click-through stays
                locked so you can sculpt coastlines live while watching diffs vanish!
              </div>
            </div>
          )}

          {/* Trace Tint Chips (Overlay & Split Wipe) */}
          {overlay.displayMode !== "difference" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", letterSpacing: 0.5 }}>
                TRACE TINT
              </div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {TINT_OPTIONS.map((t) => {
                  const active = overlay.tintPreset === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      style={{
                        ...pillBtn(active, t.dot),
                        flex: "1 1 auto",
                        padding: "4px 6px",
                        fontSize: 10,
                      }}
                      onClick={() =>
                        useDocumentStore
                          .getState()
                          .updateReferenceOverlay({ tintPreset: t.id }, false)
                      }
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          background: t.dot,
                          display: "inline-block",
                        }}
                      />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Alignment & Direct Manipulation */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 7,
              paddingTop: 8,
              borderTop: "1px solid rgba(148, 163, 184, 0.16)",
            }}
          >
            <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", letterSpacing: 0.5 }}>
              ALIGNMENT &amp; LOCK
            </div>

            <div style={{ display: "flex", gap: 5 }}>
              <button
                type="button"
                style={pillBtn(false, "#34D399")}
                onClick={() =>
                  useDocumentStore.getState().startReferenceTwoPointAlign(alignAllowRotation)
                }
                title="Click 2 matching landmarks on the Reference and Live Map to snap them 1:1 (panel auto-hides while picking!)"
              >
                <Crosshair size={12} />
                <span>2-Point Align</span>
              </button>

              <button
                type="button"
                style={pillBtn(!overlay.locked, "#38BDF8")}
                onClick={() => {
                  const st = useDocumentStore.getState();
                  if (st.referenceAlignState) st.cancelReferenceTwoPointAlign();
                  st.updateReferenceOverlay({ locked: !overlay.locked }, false);
                }}
                title={
                  overlay.locked
                    ? "Unlock to drag, resize corners, and rotate directly on the canvas"
                    : "Lock overlay so clicks pass cleanly through to map editing tools"
                }
              >
                {overlay.locked ? <Lock size={12} /> : <Unlock size={12} />}
                <span>{overlay.locked ? "Locked (Trace)" : "Unlocked (Drag)"}</span>
              </button>
            </div>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 10.5,
                color: "var(--text-secondary)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={alignAllowRotation}
                onChange={(e) => setAlignAllowRotation(e.target.checked)}
              />
              <span>Also align rotation in 2-Point Align (tilted paper scans)</span>
            </label>

            <div style={{ display: "flex", gap: 4 }}>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ flex: 1, height: 24, fontSize: 10.5 }}
                onClick={() => handleFit("contain")}
                title="Fit full reference image cleanly inside canvas preserving exact aspect ratio"
              >
                <Maximize2 size={11} />
                <span>Fit</span>
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ flex: 1, height: 24, fontSize: 10.5 }}
                onClick={() => handleFit("cover")}
                title="Fill entire canvas preserving aspect ratio"
              >
                <span>Fill</span>
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ flex: 1, height: 24, fontSize: 10.5 }}
                onClick={() =>
                  useDocumentStore.getState().updateReferenceOverlay({ rotationDeg: 0 }, true)
                }
                title="Reset rotation to 0°"
              >
                <RotateCcw size={11} />
                <span>0° Rot</span>
              </button>
            </div>

            {/* Expandable Fine Transform Sliders & Nudge Pad */}
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 22, fontSize: 10.5, justifyContent: "space-between", padding: "0 6px" }}
              onClick={() => setShowFineAdjust((v) => !v)}
            >
              <span>Fine Position, Scale &amp; Rotation</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                {currentScalePct.toFixed(1)}% · {overlay.rotationDeg.toFixed(1)}°{" "}
                {showFineAdjust ? "▾" : "▸"}
              </span>
            </button>

            {showFineAdjust && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 7,
                  padding: "7px 8px",
                  borderRadius: 8,
                  background: "rgba(15, 23, 42, 0.55)",
                  border: "1px solid rgba(148, 163, 184, 0.14)",
                }}
              >
                <div
                  style={{
                    fontSize: 9.5,
                    fontFamily: "var(--font-mono)",
                    color: "var(--text-muted)",
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <span>
                    Center: ({overlay.centerXCells.toFixed(2)}, {overlay.centerYCells.toFixed(2)})
                  </span>
                  <span>
                    {overlay.widthCells.toFixed(2)}×{overlay.heightCells.toFixed(2)} sq
                  </span>
                </div>

                {overlay.lockAspect ? (
                  <>
                    <div className="dc-slider-row">
                      <label>Scale</label>
                      <input
                        type="range"
                        min={20}
                        max={300}
                        step={0.1}
                        value={Math.max(20, Math.min(300, currentScalePct))}
                        onChange={(e) => setScalePct(Number(e.target.value), false)}
                      />
                      <span>{currentScalePct.toFixed(1)}%</span>
                    </div>
                    <div style={{ display: "flex", gap: 3 }}>
                      <button
                        type="button"
                        className="dc-btn dc-btn-ghost"
                        style={{ flex: 1, height: 20, fontSize: 10 }}
                        onClick={() => setScalePct(currentScalePct - 1, true)}
                      >
                        -1%
                      </button>
                      <button
                        type="button"
                        className="dc-btn dc-btn-ghost"
                        style={{ flex: 1, height: 20, fontSize: 10 }}
                        onClick={() => setScalePct(currentScalePct - 0.2, true)}
                      >
                        -0.2%
                      </button>
                      <button
                        type="button"
                        className="dc-btn dc-btn-ghost"
                        style={{ flex: 1, height: 20, fontSize: 10 }}
                        onClick={() => setScalePct(currentScalePct + 0.2, true)}
                      >
                        +0.2%
                      </button>
                      <button
                        type="button"
                        className="dc-btn dc-btn-ghost"
                        style={{ flex: 1, height: 20, fontSize: 10 }}
                        onClick={() => setScalePct(currentScalePct + 1, true)}
                      >
                        +1%
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="dc-slider-row">
                      <label>Width</label>
                      <input
                        type="range"
                        min={20}
                        max={300}
                        step={0.1}
                        value={Math.max(20, Math.min(300, currentScalePct))}
                        onChange={(e) => setAxisScalePct("x", Number(e.target.value))}
                      />
                      <span>{currentScalePct.toFixed(1)}%</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Height</label>
                      <input
                        type="range"
                        min={20}
                        max={300}
                        step={0.1}
                        value={Math.max(20, Math.min(300, currentScaleYPct))}
                        onChange={(e) => setAxisScalePct("y", Number(e.target.value))}
                      />
                      <span>{currentScaleYPct.toFixed(1)}%</span>
                    </div>
                  </>
                )}

                <div className="dc-slider-row">
                  <label>Rotate</label>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={0.5}
                    value={overlay.rotationDeg}
                    onChange={(e) =>
                      useDocumentStore
                        .getState()
                        .updateReferenceOverlay({ rotationDeg: Number(e.target.value) }, false)
                    }
                  />
                  <span>{overlay.rotationDeg.toFixed(1)}°</span>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 4,
                  }}
                >
                  <div style={{ display: "flex", gap: 3 }}>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 22, width: 22, padding: 0 }}
                      onClick={() => nudge(-nudgeStep, 0)}
                      title={`Nudge Left ${nudgeStep} sq`}
                    >
                      <ArrowLeft size={12} />
                    </button>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 22, width: 22, padding: 0 }}
                      onClick={() => nudge(0, -nudgeStep)}
                      title={`Nudge Up ${nudgeStep} sq`}
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 22, width: 22, padding: 0 }}
                      onClick={() => nudge(0, nudgeStep)}
                      title={`Nudge Down ${nudgeStep} sq`}
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 22, width: 22, padding: 0 }}
                      onClick={() => nudge(nudgeStep, 0)}
                      title={`Nudge Right ${nudgeStep} sq`}
                    >
                      <ArrowRight size={12} />
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: 2 }}>
                    {([0.05, 0.1, 0.5] as const).map((step) => (
                      <button
                        key={step}
                        type="button"
                        style={{
                          ...pillBtn(nudgeStep === step, "#38BDF8"),
                          padding: "2px 5px",
                          fontSize: 9.5,
                        }}
                        onClick={() => setNudgeStep(step)}
                      >
                        {step}
                      </button>
                    ))}
                  </div>
                </div>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 10.5,
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={overlay.lockAspect}
                    onChange={(e) =>
                      useDocumentStore
                        .getState()
                        .updateReferenceOverlay({ lockAspect: e.target.checked }, false)
                    }
                  />
                  <span>Lock Aspect Ratio (uncheck for X / Y scale)</span>
                </label>
              </div>
            )}
          </div>

          {/* Direct Vectorization & Magic Trace Shortcuts (World Atlas) */}
          {doc.mode === "world" && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                padding: "8px 9px",
                borderRadius: 8,
                background: "rgba(56, 189, 248, 0.08)",
                border: "1px solid rgba(56, 189, 248, 0.25)",
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 700, color: "#7DD3FC", letterSpacing: 0.45 }}>
                MAGIC TRACE &amp; VECTORIZE FROM REFERENCE
              </div>
              <button
                type="button"
                className="dc-btn dc-btn-gold"
                style={{ width: "100%", justifyContent: "center", fontSize: 11, height: 28 }}
                onClick={() => {
                  useDocumentStore
                    .getState()
                    .openExternalMapImportFromReference(overlay.refId, overlay.fileName);
                }}
              >
                <Sparkles size={12} />
                <span>Extract Land, Lakes &amp; Rivers from Reference…</span>
              </button>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                <button
                  type="button"
                  style={pillBtn(false, "#F59E0B")}
                  onClick={() => {
                    const st = useDocumentStore.getState();
                    st.setActiveTool("world_land");
                    st.setBrushParams({ worldLandTraceMode: "livewire" });
                    st.pushToast("Magic Coastline Livewire ready — click along shoreline", "info");
                  }}
                >
                  Coastline Helper
                </button>
                <button
                  type="button"
                  style={pillBtn(false, "#22D3EE")}
                  onClick={() => {
                    const st = useDocumentStore.getState();
                    st.setActiveTool("world_river");
                    st.setBrushParams({ worldRiverTraceMode: "magic_2click" });
                    st.pushToast("Magic Trace River Wand ready — click Spring then Mouth", "info");
                  }}
                >
                  River Trace Wand
                </button>
              </div>
            </div>
          )}

          {/* Battlemap Floor Scope (only shown on multi-floor battlemaps) */}
          {doc.mode !== "world" && doc.levels.length > 1 && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 5,
                paddingTop: 6,
                borderTop: "1px solid rgba(148, 163, 184, 0.16)",
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", letterSpacing: 0.5 }}>
                BATTLEMAP FLOOR VISIBILITY
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  type="button"
                  style={pillBtn(!overlay.levelId, "#38BDF8")}
                  onClick={() =>
                    useDocumentStore.getState().updateReferenceOverlay({ levelId: undefined }, false)
                  }
                >
                  All Floors
                </button>
                <button
                  type="button"
                  style={pillBtn(overlay.levelId === doc.activeLevelId, "#E5A93C")}
                  onClick={() =>
                    useDocumentStore
                      .getState()
                      .updateReferenceOverlay({ levelId: doc.activeLevelId }, false)
                  }
                >
                  Only {activeLevel?.shortCode ?? "Active Floor"}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Safety Footer */}
      <div
        style={{
          fontSize: 9.5,
          color: "var(--text-muted)",
          borderTop: "1px solid rgba(148, 163, 184, 0.14)",
          paddingTop: 6,
          display: "flex",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <span>Editor-only · Hidden in Player View &amp; Exports</span>
        <span style={{ fontFamily: "var(--font-mono)", color: "#7DD3FC" }}>Key: \</span>
      </div>
    </div>
  );
});
