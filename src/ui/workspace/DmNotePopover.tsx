import React, { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Copy, Layers, Link2, Trash2, X } from "lucide-react";
import {
  DM_NOTE_BADGES,
  DM_NOTE_BADGE_META,
  getDmNoteBadgeMeta,
  isDefaultBadgeColor,
} from "@/engine/dmNoteMeta";
import { useDocumentStore } from "@/store/documentStore";
import { CompassRichLoreView, CompassWikiTextarea } from "@/ui/common/WikiLinkWidgets";
import type { DmNoteBadge, DmNotePin, MapLevel } from "@/types/map";

function clampPopoverPos(
  anchorX: number,
  anchorY: number,
  popW: number,
  popH: number,
  viewW: number,
  viewH: number,
): { left: number; top: number } {
  const pad = 12;
  const gap = 18;
  // Prefer placing to the right of the pin; flip left if tight
  let left = anchorX + gap;
  if (left + popW > viewW - pad) {
    left = anchorX - gap - popW;
  }
  if (left < pad) {
    left = Math.max(pad, Math.min(viewW - popW - pad, anchorX - popW / 2));
  }

  // Prefer vertically aligned slightly above anchor; clamp cleanly within viewport
  let top = anchorY - 46;
  if (top + popH > viewH - pad) {
    top = viewH - popH - pad;
  }
  if (top < 54) {
    top = Math.min(viewH - popH - pad, 54);
  }
  return { left: Math.round(left), top: Math.round(Math.max(pad, top)) };
}

interface DmNoteQuickEditorPopoverProps {
  note: DmNotePin;
  layerId: string;
  pinNumber?: number;
  levels?: MapLevel[];
  currentLevelId?: string;
  isWorld?: boolean;
  anchorScreen: { x: number; y: number };
  viewportSize: { w: number; h: number };
  onClose: () => void;
}

export const DmNoteQuickEditorPopover: React.FC<DmNoteQuickEditorPopoverProps> = ({
  note,
  layerId,
  pinNumber,
  levels,
  currentLevelId,
  isWorld = false,
  anchorScreen,
  viewportSize,
  onClose,
}) => {
  const titleInputRef = useRef<HTMLInputElement>(null);
  const bodyInputRef = useRef<HTMLTextAreaElement>(null);
  const hasCheckpointedTextRef = useRef(false);
  const titleBeforeEditRef = useRef(note.title);
  const [showReadAloud, setShowReadAloud] = useState(Boolean(note.readAloud?.trim()));
  const [previewLinks, setPreviewLinks] = useState(false);

  // Auto-focus & select title when opening a newly placed or double-clicked note!
  useEffect(() => {
    setShowReadAloud(Boolean(note.readAloud?.trim()));
    setPreviewLinks(false);
    hasCheckpointedTextRef.current = false;
    titleBeforeEditRef.current = note.title;
    const raf = window.requestAnimationFrame(() => {
      const el = titleInputRef.current;
      if (el) {
        el.focus();
        el.select();
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [note.id]);

  const meta = getDmNoteBadgeMeta(note.badge);
  const accent = note.colorHex || meta.defaultColorHex;
  const popW = 336;
  const estH = showReadAloud ? 415 : 330;
  const pos = clampPopoverPos(
    anchorScreen.x,
    anchorScreen.y,
    popW,
    estH,
    viewportSize.w,
    viewportSize.h,
  );

  const commitTextField = (partial: Partial<DmNotePin>) => {
    const st = useDocumentStore.getState();
    const recordNow = !hasCheckpointedTextRef.current;
    hasCheckpointedTextRef.current = true;
    st.updateDmNote(layerId, note.id, partial, recordNow);
  };

  const handleBadgeSelect = (nextBadge: DmNoteBadge) => {
    const st = useDocumentStore.getState();
    const nextMeta = DM_NOTE_BADGE_META[nextBadge];
    const shouldSyncColor = isDefaultBadgeColor(note.colorHex);
    st.updateDmNote(
      layerId,
      note.id,
      {
        badge: nextBadge,
        ...(shouldSyncColor ? { colorHex: nextMeta.defaultColorHex } : {}),
      },
      true,
    );
    st.setDmNoteDefaults({
      badge: nextBadge,
      ...(shouldSyncColor ? { colorHex: nextMeta.defaultColorHex } : {}),
    });
  };

  const handleCopySnippet = () => {
    const st = useDocumentStore.getState();
    const parts: string[] = [
      `${pinNumber ? `#${pinNumber} ` : ""}[${meta.shortLabel}] ${note.title.trim() || "DM Note"} (${note.x.toFixed(1)}, ${note.y.toFixed(1)})`,
    ];
    if (note.readAloud?.trim()) {
      parts.push(`\n> Read Aloud: ${note.readAloud.trim()}`);
    }
    if (note.body?.trim()) {
      parts.push(`\n${note.body.trim()}`);
    }
    navigator.clipboard?.writeText(parts.join("")).then(
      () => st.pushToast("Copied DM note to clipboard", "success"),
      () => st.pushToast("Clipboard unavailable", "warning"),
    );
  };

  return (
    <div
      role="dialog"
      aria-label="Quick Edit DM Secret Note"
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
          onClose();
        }
      }}
      style={{
        position: "absolute",
        left: pos.left,
        top: pos.top,
        width: popW,
        zIndex: 42,
        borderRadius: 11,
        background: "rgba(15, 18, 26, 0.97)",
        border: `1.5px solid ${accent}B8`,
        boxShadow: "0 18px 44px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255,255,255,0.05) inset",
        backdropFilter: "blur(14px)",
        padding: 11,
        display: "flex",
        flexDirection: "column",
        gap: 9,
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          {pinNumber !== undefined && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: "1px 6px",
                borderRadius: 999,
                background: `${accent}26`,
                border: `1px solid ${accent}88`,
                color: accent,
                fontFamily: "var(--font-mono)",
              }}
            >
              #{pinNumber}
            </span>
          )}
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              color: "#F8FAFC",
              letterSpacing: "0.01em",
            }}
          >
            DM Secret Note
          </span>
          <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
            ({note.x.toFixed(1)}, {note.y.toFixed(1)})
          </span>
        </div>
        <button
          type="button"
          className="dc-icon-btn"
          style={{ width: 22, height: 22 }}
          title="Close Editor (Esc)"
          aria-label="Close DM Note Editor"
          onClick={onClose}
        >
          <X size={13} />
        </button>
      </div>

      {/* Badge Quick-Select Chips */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 4 }}>
        {DM_NOTE_BADGES.map((b) => {
          const bm = DM_NOTE_BADGE_META[b];
          const active = note.badge === b;
          return (
            <button
              key={b}
              type="button"
              onClick={() => handleBadgeSelect(b)}
              title={`${bm.label} — ${bm.description}`}
              style={{
                height: 24,
                borderRadius: 6,
                border: active ? `1.5px solid ${bm.defaultColorHex}` : "1px solid var(--border-subtle)",
                background: active ? `${bm.defaultColorHex}2A` : "rgba(255,255,255,0.03)",
                color: active ? bm.defaultColorHex : "var(--text-secondary)",
                fontSize: 9.5,
                fontWeight: 800,
                letterSpacing: "0.04em",
                cursor: "pointer",
                padding: "0 4px",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {bm.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Title + Key # + Color Swatch */}
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <input
          type="number"
          min={1}
          max={999}
          className="dc-input"
          aria-label="Pin Key Number"
          title="Custom encounter key number (clear for Auto)"
          placeholder={pinNumber ? `#${pinNumber}` : "#"}
          value={note.pinNumber ?? ""}
          onFocus={() => {
            hasCheckpointedTextRef.current = false;
          }}
          onChange={(e) => {
            const raw = e.target.value.trim();
            const parsed = raw ? Math.max(1, Math.min(999, Math.round(Number(raw)))) : undefined;
            commitTextField({ pinNumber: Number.isFinite(parsed) ? parsed : undefined });
          }}
          style={{
            width: 48,
            fontSize: 11.5,
            fontWeight: 700,
            fontFamily: "var(--font-mono)",
            textAlign: "center",
            padding: "0 4px",
            flexShrink: 0,
          }}
        />
        <input
          ref={titleInputRef}
          type="text"
          className="dc-input"
          placeholder="Encounter, trap, or secret title…"
          aria-label="DM Note Title"
          style={{ flex: 1, fontSize: 12, fontWeight: 600 }}
          value={note.title}
          onFocus={() => {
            hasCheckpointedTextRef.current = false;
            titleBeforeEditRef.current = note.title;
          }}
          onChange={(e) => commitTextField({ title: e.target.value })}
          onBlur={() => {
            const prev = titleBeforeEditRef.current.trim();
            const next = note.title.trim();
            if (prev && next && prev.toLowerCase() !== next.toLowerCase()) {
              useDocumentStore.getState().refactorWikiLinksForRename(prev, next);
            }
            titleBeforeEditRef.current = note.title;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
              e.preventDefault();
              bodyInputRef.current?.focus();
            }
          }}
        />
        <input
          type="color"
          aria-label="Pin Accent Color"
          title="Custom pin accent color"
          value={accent}
          onFocus={() => {
            hasCheckpointedTextRef.current = false;
          }}
          onChange={(e) => {
            commitTextField({ colorHex: e.target.value });
            useDocumentStore.getState().setDmNoteDefaults({ colorHex: e.target.value });
          }}
          style={{
            width: 28,
            height: 28,
            padding: 1,
            borderRadius: 6,
            border: "1px solid var(--border-subtle)",
            background: "transparent",
            cursor: "pointer",
            flexShrink: 0,
          }}
        />
      </div>

      {/* Secret Body */}
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 4,
          }}
        >
          <span className="dc-field-label" style={{ fontSize: 10 }}>
            DM Secret Details (DCs, [[Links]])
          </span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            <button
              type="button"
              onClick={() => setPreviewLinks((v) => !v)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
                fontSize: 10,
                fontWeight: 700,
                color: previewLinks ? "#FDE68A" : "#A5B4FC",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: 0,
              }}
            >
              <Link2 size={10} />
              <span>{previewLinks ? "Edit" : "Preview"}</span>
            </button>
            {!showReadAloud && (
              <button
                type="button"
                onClick={() => setShowReadAloud(true)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 10,
                  fontWeight: 600,
                  color: "#7DD3FC",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <BookOpen size={11} />
                <span>+ Read-Aloud</span>
              </button>
            )}
          </div>
        </div>
        {previewLinks ? (
          <div
            style={{
              padding: "6px 8px",
              borderRadius: 6,
              background: "rgba(15, 19, 28, 0.9)",
              border: "1px solid var(--border-subtle)",
              minHeight: 68,
            }}
          >
            <CompassRichLoreView text={note.body} compact />
          </div>
        ) : (
          <CompassWikiTextarea
            textareaRef={bodyInputRef}
            rows={4}
            placeholder="DC 14 Perception… Type [[ to link Maps, Notes, Labels, or Connections NPCs"
            ariaLabel="DM Secret Body"
            style={{ fontSize: 11.5 }}
            value={note.body}
            onFocus={() => {
              hasCheckpointedTextRef.current = false;
            }}
            onChange={(next) => commitTextField({ body: next })}
          />
        )}
      </div>

      {/* Optional Boxed Player Read-Aloud Text */}
      {showReadAloud && (
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 4,
            }}
          >
            <span
              className="dc-field-label"
              style={{ fontSize: 10, color: "#7DD3FC", display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <BookOpen size={11} />
              <span>Read-Aloud (Player Boxed Text)</span>
            </span>
            {!note.readAloud?.trim() && (
              <button
                type="button"
                onClick={() => setShowReadAloud(false)}
                style={{
                  fontSize: 10,
                  color: "var(--text-muted)",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                Hide
              </button>
            )}
          </div>
          {previewLinks ? (
            <div
              style={{
                padding: "6px 8px",
                borderRadius: 6,
                border: "1px solid rgba(56, 189, 248, 0.45)",
                background: "rgba(14, 116, 144, 0.10)",
                fontStyle: "italic",
              }}
            >
              <CompassRichLoreView text={note.readAloud} compact />
            </div>
          ) : (
            <CompassWikiTextarea
              rows={2}
              placeholder="“A chill draft carries the scent of burnt cinnamon and ozone…”"
              ariaLabel="Player Read-Aloud Text"
              style={{
                fontSize: 11.5,
                fontStyle: "italic",
                borderColor: "rgba(56, 189, 248, 0.45)",
                background: "rgba(14, 116, 144, 0.10)",
              }}
              value={note.readAloud ?? ""}
              onFocus={() => {
                hasCheckpointedTextRef.current = false;
              }}
              onChange={(next) => commitTextField({ readAloud: next })}
            />
          )}
        </div>
      )}

      {/* Multi-floor move selector (battlemap only) */}
      {!isWorld && levels && levels.length > 1 && currentLevelId && (
        <div className="dc-field-row" style={{ marginBottom: 0 }}>
          <span className="dc-field-label" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10 }}>
            <Layers size={11} />
            <span>Floor</span>
          </span>
          <select
            className="dc-select"
            style={{ height: 24, fontSize: 11 }}
            value={currentLevelId}
            onChange={(e) =>
              useDocumentStore.getState().moveDmNoteToLevel(layerId, note.id, e.target.value)
            }
          >
            {levels.map((lv) => (
              <option key={lv.id} value={lv.id}>
                {lv.shortCode} — {lv.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Action Footer */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          paddingTop: 4,
          borderTop: "1px solid var(--border-subtle)",
        }}
      >
        <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 26, padding: "0 7px", fontSize: 10.5 }}
            title="Copy note text to clipboard"
            onClick={handleCopySnippet}
          >
            <Copy size={11} />
            <span>Copy</span>
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 26, padding: "0 7px", fontSize: 10.5 }}
            title="Duplicate DM note (Ctrl+D)"
            onClick={() => useDocumentStore.getState().duplicateSelection(1.0, 1.0)}
          >
            <span>Dup</span>
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 26, padding: "0 7px", fontSize: 10.5, color: "#fca5a5" }}
            title="Delete DM Note (Del)"
            onClick={() => {
              useDocumentStore.getState().deleteSelection();
              onClose();
            }}
          >
            <Trash2 size={11} />
          </button>
        </div>
        <button
          type="button"
          className="dc-btn dc-btn-primary"
          style={{ height: 26, padding: "0 10px", fontSize: 11 }}
          title="Save & close (Ctrl+Enter or Esc)"
          onClick={onClose}
        >
          <Check size={12} />
          <span>Done</span>
        </button>
      </div>
    </div>
  );
};

interface DmNoteHoverCardProps {
  note: DmNotePin;
  pinNumber?: number;
  levelCode?: string;
  anchorScreen: { x: number; y: number };
  viewportSize: { w: number; h: number };
}

export const DmNoteHoverCard: React.FC<DmNoteHoverCardProps> = ({
  note,
  pinNumber,
  levelCode,
  anchorScreen,
  viewportSize,
}) => {
  const meta = getDmNoteBadgeMeta(note.badge);
  const accent = note.colorHex || meta.defaultColorHex;
  const cardW = 310;
  const estH = note.readAloud?.trim() ? 220 : 155;
  const pos = clampPopoverPos(
    anchorScreen.x,
    anchorScreen.y,
    cardW,
    estH,
    viewportSize.w,
    viewportSize.h,
  );

  return (
    <div
      role="tooltip"
      style={{
        position: "absolute",
        left: pos.left,
        top: pos.top,
        width: cardW,
        maxWidth: "calc(100% - 24px)",
        zIndex: 36,
        pointerEvents: "none",
        borderRadius: 10,
        background: "rgba(13, 16, 24, 0.95)",
        border: `1.2px solid ${accent}AA`,
        boxShadow: "0 14px 34px rgba(0, 0, 0, 0.6)",
        backdropFilter: "blur(10px)",
        padding: "9px 11px",
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        {pinNumber !== undefined && (
          <span
            style={{
              fontSize: 9.5,
              fontWeight: 800,
              padding: "1px 5px",
              borderRadius: 999,
              background: `${accent}26`,
              border: `1px solid ${accent}80`,
              color: accent,
              fontFamily: "var(--font-mono)",
            }}
          >
            #{pinNumber}
          </span>
        )}
        <span
          style={{
            fontSize: 9.5,
            fontWeight: 800,
            letterSpacing: "0.05em",
            padding: "1px 6px",
            borderRadius: 4,
            background: `${accent}24`,
            color: accent,
          }}
        >
          {meta.shortLabel}
        </span>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#F8FAFC", flex: 1, minWidth: 0 }}>
          {note.title.trim() || "Untitled DM Note"}
        </span>
        {levelCode && (
          <span style={{ fontSize: 9.5, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
            {levelCode}
          </span>
        )}
      </div>

      {note.readAloud?.trim() && (
        <div
          style={{
            fontStyle: "italic",
            padding: "5px 8px",
            borderLeft: "2.5px solid #38BDF8",
            background: "rgba(56, 189, 248, 0.08)",
            borderRadius: "0 5px 5px 0",
          }}
        >
          <CompassRichLoreView text={note.readAloud.trim()} interactive={false} compact />
        </div>
      )}

      {note.body?.trim() ? (
        <div style={{ maxHeight: 170, overflow: "hidden" }}>
          <CompassRichLoreView text={note.body.trim()} interactive={false} compact />
        </div>
      ) : (
        <div style={{ fontSize: 11, color: "var(--text-muted)", fontStyle: "italic" }}>
          No secret details yet.
        </div>
      )}

      <div
        style={{
          fontSize: 9.5,
          color: "var(--text-muted)",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          paddingTop: 4,
        }}
      >
        Double-click to edit · Drag to move · Right-click for options
      </div>
    </div>
  );
};
