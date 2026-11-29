import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Crop,
  Globe,
  Link2,
  Map as MapIcon,
  Search,
  Swords,
  X,
} from "lucide-react";
import {
  getEffectiveMapScale,
  getMapScaleMeta,
  suggestCropRegionTitle,
  wouldCreateHierarchyCycle,
} from "@/engine/mapHierarchy";
import { cleanDocumentDisplayTitle } from "@/engine/wikiLinkSpine";
import { useDocumentStore } from "@/store/documentStore";

type CropActionMode = "region" | "city" | "battlemap" | "link_existing" | "crop_inplace";

interface WorldCropActionPopoverProps {
  bounds: { x0: number; y0: number; x1: number; y1: number };
  anchorScreen: { x: number; y: number };
  viewportSize: { w: number; h: number };
  onClose: () => void;
}

function clampCropPopoverPos(
  anchorX: number,
  anchorY: number,
  popW: number,
  popH: number,
  viewW: number,
  viewH: number,
): { left: number; top: number } {
  const pad = 12;
  const gap = 14;
  let left = anchorX + gap;
  if (left + popW > viewW - pad) {
    left = anchorX - gap - popW;
  }
  if (left < pad) {
    left = Math.max(pad, Math.min(viewW - popW - pad, anchorX - popW / 2));
  }
  let top = anchorY - 36;
  if (top + popH > viewH - pad) {
    top = viewH - popH - pad;
  }
  if (top < 54) {
    top = Math.min(viewH - popH - pad, 54);
  }
  return { left: Math.round(left), top: Math.round(Math.max(pad, top)) };
}

export const WorldCropActionPopover: React.FC<WorldCropActionPopoverProps> = ({
  bounds,
  anchorScreen,
  viewportSize,
  onClose,
}) => {
  const documents = useDocumentStore((s) => s.documents);
  const doc = useDocumentStore(
    (s) => s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const copySymbols = useDocumentStore((s) => s.worldCropCopySymbols);
  const copyLabels = useDocumentStore((s) => s.worldCropCopyLabels);
  const copyBiomes = useDocumentStore((s) => s.worldCropCopyBiomes);
  const copyVectors = useDocumentStore((s) => s.worldCropCopyVectors);
  const defaultCropTitle = useDocumentStore((s) => s.worldCropTitle);

  const suggestedTitle = useMemo(() => {
    const manual = defaultCropTitle.trim();
    if (manual) return manual;
    return suggestCropRegionTitle(doc, bounds);
  }, [defaultCropTitle, doc, bounds]);

  const [mode, setMode] = useState<CropActionMode>("region");
  const [title, setTitle] = useState<string>(suggestedTitle);
  const [linkQuery, setLinkQuery] = useState("");
  const [selectedExistingId, setSelectedExistingId] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitle(suggestedTitle);
  }, [suggestedTitle]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      if (mode !== "link_existing" && mode !== "crop_inplace") {
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [mode]);

  const eligibleExistingDocs = useMemo(() => {
    const q = linkQuery.trim().toLowerCase();
    return documents.filter((cand) => {
      if (cand.id === doc.id) return false;
      if (wouldCreateHierarchyCycle(documents, doc.id, cand.id)) return false;
      if (!q) return true;
      const t = cleanDocumentDisplayTitle(cand.meta.title).toLowerCase();
      const s = getEffectiveMapScale(cand);
      return t.includes(q) || s.includes(q);
    });
  }, [documents, doc.id, linkQuery]);

  useEffect(() => {
    if (mode === "link_existing" && !selectedExistingId && eligibleExistingDocs.length > 0) {
      setSelectedExistingId(eligibleExistingDocs[0].id);
    }
  }, [mode, selectedExistingId, eligibleExistingDocs]);

  const spanW = Math.abs(bounds.x1 - bounds.x0);
  const spanH = Math.abs(bounds.y1 - bounds.y0);
  const scaleBar = doc.world?.overlays.scaleBar;
  const distSummary = useMemo(() => {
    if (!scaleBar) return `${spanW.toFixed(1)} × ${spanH.toFixed(1)} sq`;
    const mpc = scaleBar.milesPerCell || 10;
    const wMi = spanW * mpc;
    const hMi = spanH * mpc;
    if (scaleBar.unit === "km") {
      return `${spanW.toFixed(1)}×${spanH.toFixed(1)} sq · ~${Math.round(wMi * 1.609)}×${Math.round(hMi * 1.609)} km`;
    }
    if (scaleBar.unit === "leagues") {
      return `${spanW.toFixed(1)}×${spanH.toFixed(1)} sq · ~${(wMi / 3).toFixed(0)}×${(hMi / 3).toFixed(0)} lgs`;
    }
    return `${spanW.toFixed(1)}×${spanH.toFixed(1)} sq · ~${Math.round(wMi)}×${Math.round(hMi)} mi`;
  }, [spanW, spanH, scaleBar]);

  const popW = 354;
  const estH = mode === "link_existing" ? 410 : mode === "crop_inplace" ? 310 : 380;
  const pos = clampCropPopoverPos(
    anchorScreen.x,
    anchorScreen.y,
    popW,
    estH,
    viewportSize.w,
    viewportSize.h,
  );

  const handleConfirm = () => {
    const st = useDocumentStore.getState();
    const cleanTitle = title.trim() || suggestedTitle;

    if (mode === "region" || mode === "city") {
      const createdId = st.createDetailWorldMap(bounds, cleanTitle, {
        copySymbols,
        copyLabels,
        copyBiomes,
        copyVectors,
        scaleKind: mode,
      });
      if (createdId) {
        st.setBrushParams({ worldCropTitle: "" });
        onClose();
      }
      return;
    }

    if (mode === "battlemap") {
      const cx = (bounds.x0 + bounds.x1) * 0.5;
      const cy = (bounds.y0 + bounds.y1) * 0.5;
      st.createLinkedBattlemapFromWorld({ x: cx, y: cy }, cleanTitle, {
        bounds,
        levelId: doc.activeLevelId,
        switchToNew: true,
      });
      st.setBrushParams({ worldCropTitle: "" });
      onClose();
      return;
    }

    if (mode === "link_existing") {
      if (!selectedExistingId) return;
      const linked = st.linkExistingDocumentToWorld(selectedExistingId, {
        levelId: doc.activeLevelId,
        bounds,
        pinLabel: title.trim() || undefined,
        createPin: true,
      });
      if (linked) onClose();
      return;
    }

    if (mode === "crop_inplace") {
      const ok = st.cropActiveWorldInPlace(bounds);
      if (ok) onClose();
    }
  };

  const modeOptions: Array<{
    id: CropActionMode;
    label: string;
    hint: string;
    accent: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "region",
      label: "New Regional Atlas",
      hint: "Upsamples coastlines, ground paint, rivers & labels into a linked Region map",
      accent: "#38BDF8",
      icon: <MapIcon size={13} />,
    },
    {
      id: "city",
      label: "New City / Local Map",
      hint: "Tighter city-scale World map for capitals, harbors, or districts + linked pin",
      accent: "#34D399",
      icon: <Building2 size={13} />,
    },
    {
      id: "battlemap",
      label: "New Linked Battlemap",
      hint: "Spawns a fresh tactical Battlemap pinned to this spot under the active Realm",
      accent: "#E5A93C",
      icon: <Swords size={13} />,
    },
    {
      id: "link_existing",
      label: "Link Existing Map…",
      hint: "Attach an already-open Battlemap, Region, or City to this Realm & pin",
      accent: "#A78BFA",
      icon: <Link2 size={13} />,
    },
    {
      id: "crop_inplace",
      label: "Crop Canvas In-Place",
      hint: "Trims margins outside this box on the current map (fully undoable with Ctrl+Z)",
      accent: "#FB7185",
      icon: <Crop size={13} />,
    },
  ];

  const activeModeMeta = modeOptions.find((m) => m.id === mode)!;

  return (
    <div
      role="dialog"
      aria-label="World Crop & Child Map Actions"
      data-crop-action-popover="true"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          e.stopPropagation();
          handleConfirm();
        }
      }}
      style={{
        position: "absolute",
        left: pos.left,
        top: pos.top,
        width: popW,
        zIndex: 44,
        borderRadius: 11,
        background: "rgba(14, 17, 25, 0.98)",
        border: `1.5px solid ${activeModeMeta.accent}A6`,
        boxShadow: "0 20px 48px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255,255,255,0.05) inset",
        backdropFilter: "blur(14px)",
        padding: 11,
        display: "flex",
        flexDirection: "column",
        gap: 9,
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              color: "#F8FAFC",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Crop size={13} style={{ color: activeModeMeta.accent }} />
            <span>Create or Link from Region</span>
          </span>
          <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
            {distSummary}
          </span>
        </div>
        <button
          type="button"
          className="dc-icon-btn"
          style={{ width: 22, height: 22 }}
          title="Cancel (Esc)"
          aria-label="Cancel Crop Action"
          onClick={onClose}
        >
          <X size={13} />
        </button>
      </div>

      {/* 5 Explicit Mode Buttons */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {modeOptions.map((opt) => {
          const isAct = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-crop-mode={opt.id}
              aria-pressed={isAct}
              onClick={() => setMode(opt.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 8px",
                borderRadius: 7,
                textAlign: "left",
                cursor: "pointer",
                border: isAct ? `1px solid ${opt.accent}99` : "1px solid rgba(148,163,184,0.14)",
                background: isAct ? `${opt.accent}1C` : "rgba(255,255,255,0.025)",
                color: isAct ? "#F8FAFC" : "var(--text-secondary)",
                transition: "background 100ms ease, border-color 100ms ease",
              }}
            >
              <span
                style={{
                  color: opt.accent,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {opt.icon}
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.2 }}>{opt.label}</span>
                <span
                  style={{
                    fontSize: 9.5,
                    color: isAct ? "#CBD5E1" : "var(--text-muted)",
                    lineHeight: 1.25,
                  }}
                >
                  {opt.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Mode-Specific Controls */}
      {mode === "link_existing" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ position: "relative" }}>
            <Search
              size={11}
              style={{
                position: "absolute",
                left: 8,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
                pointerEvents: "none",
              }}
            />
            <input
              type="text"
              className="dc-input"
              placeholder="Filter open Battlemaps, Regions, or Cities…"
              value={linkQuery}
              onChange={(e) => setLinkQuery(e.target.value)}
              style={{ paddingLeft: 25, fontSize: 11 }}
            />
          </div>
          <div
            style={{
              maxHeight: 118,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 3,
              padding: 2,
              borderRadius: 6,
              border: "1px solid var(--border-subtle)",
              background: "rgba(10, 12, 18, 0.72)",
            }}
          >
            {eligibleExistingDocs.length === 0 ? (
              <div style={{ padding: "8px 6px", fontSize: 10.5, color: "var(--text-muted)", textAlign: "center" }}>
                No other open maps match. Open or create a Battlemap / Region tab first.
              </div>
            ) : (
              eligibleExistingDocs.map((cand) => {
                const scale = getEffectiveMapScale(cand);
                const meta = getMapScaleMeta(scale);
                const isPicked = selectedExistingId === cand.id;
                const cleanCand = cleanDocumentDisplayTitle(cand.meta.title);
                return (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => {
                      setSelectedExistingId(cand.id);
                      setTitle(cleanCand);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 6,
                      padding: "5px 7px",
                      borderRadius: 5,
                      border: isPicked ? "1px solid rgba(167,139,250,0.75)" : "1px solid transparent",
                      background: isPicked ? "rgba(167,139,250,0.18)" : "transparent",
                      color: "#F1F5F9",
                      fontSize: 11,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, minWidth: 0 }}>
                      {scale === "battlemap" ? (
                        <Swords size={11} style={{ color: meta.colorHex, flexShrink: 0 }} />
                      ) : scale === "city" ? (
                        <Building2 size={11} style={{ color: meta.colorHex, flexShrink: 0 }} />
                      ) : (
                        <Globe size={11} style={{ color: meta.colorHex, flexShrink: 0 }} />
                      )}
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {cleanCand}
                      </span>
                    </span>
                    <span
                      style={{
                        fontSize: 9,
                        fontWeight: 700,
                        padding: "1px 5px",
                        borderRadius: 4,
                        background: `${meta.colorHex}22`,
                        color: meta.colorHex,
                        flexShrink: 0,
                      }}
                    >
                      {meta.shortLabel}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : mode === "crop_inplace" ? (
        <div
          style={{
            padding: "7px 9px",
            borderRadius: 7,
            background: "rgba(251, 113, 133, 0.1)",
            border: "1px solid rgba(251, 113, 133, 0.35)",
            fontSize: 10.5,
            color: "#FECDD3",
            lineHeight: 1.4,
          }}
        >
          This trims <strong>{cleanDocumentDisplayTitle(doc.meta.title)}</strong> directly to the dashed box while keeping ground paint &amp; coastlines aligned. Press <strong>Ctrl+Z</strong> anytime to undo.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <label style={{ fontSize: 9.5, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.05em" }}>
              {mode === "battlemap"
                ? "NEW BATTLEMAP TITLE"
                : mode === "city"
                  ? "NEW CITY / LOCAL MAP TITLE"
                  : "NEW REGIONAL ATLAS TITLE"}
            </label>
            <input
              ref={titleInputRef}
              type="text"
              className="dc-input"
              aria-label="New Child Map Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleConfirm();
                }
              }}
              style={{ fontSize: 11.5 }}
            />
          </div>

          {(mode === "region" || mode === "city") && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={copySymbols}
                  onChange={(e) =>
                    useDocumentStore.getState().setBrushParams({ worldCropCopySymbols: e.target.checked })
                  }
                />
                Symbols
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={copyLabels}
                  onChange={(e) =>
                    useDocumentStore.getState().setBrushParams({ worldCropCopyLabels: e.target.checked })
                  }
                />
                Labels
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={copyBiomes}
                  onChange={(e) =>
                    useDocumentStore.getState().setBrushParams({ worldCropCopyBiomes: e.target.checked })
                  }
                />
                Ground Paint
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={copyVectors}
                  onChange={(e) =>
                    useDocumentStore.getState().setBrushParams({ worldCropCopyVectors: e.target.checked })
                  }
                />
                Rivers &amp; Roads
              </label>
            </div>
          )}
        </div>
      )}

      {/* Footer Action Bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, marginTop: 2 }}>
        <button type="button" className="dc-btn dc-btn-ghost" onClick={onClose} style={{ fontSize: 11 }}>
          Cancel
        </button>
        <button
          type="button"
          className="dc-btn dc-btn-primary"
          data-crop-confirm="true"
          disabled={mode === "link_existing" && !selectedExistingId}
          onClick={handleConfirm}
          style={{
            fontSize: 11,
            background: activeModeMeta.accent,
            color: "#090D16",
            borderColor: activeModeMeta.accent,
            fontWeight: 700,
          }}
        >
          {mode === "region"
            ? "Create Regional Atlas"
            : mode === "city"
              ? "Create City Map"
              : mode === "battlemap"
                ? "Create Battlemap"
                : mode === "link_existing"
                  ? "Link Selected Map"
                  : "Crop In-Place"}
        </button>
      </div>
    </div>
  );
};
