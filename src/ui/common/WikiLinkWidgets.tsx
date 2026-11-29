import React, { Fragment, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  Globe,
  Link2,
  Lock,
  MessageSquareText,
  Plus,
} from "lucide-react";
import {
  buildCompassWikiIndex,
  computeCompassBacklinks,
  resolveWikiTarget,
  searchWikiCandidates,
  type CompassBacklinkItem,
  type CompassWikiIndex,
  type SpineTarget,
} from "@/engine/wikiLinkSpine";
import { useCampaignSpineStore } from "@/store/campaignSpineStore";
import { useDocumentStore } from "@/store/documentStore";

/** Hook returning the live unified Compass + DiceChaosConnections `[[Wiki-Link]]` index. */
export function useCompassWikiIndex(): CompassWikiIndex {
  const documents = useDocumentStore((s) => s.documents);
  const activeDocId = useDocumentStore((s) => s.activeDocId);
  const dmViewMode = useDocumentStore((s) => s.dmViewMode);
  const connectionsSpine = useCampaignSpineStore((s) => s.connectionsSpine);

  return useMemo(
    () =>
      buildCompassWikiIndex(documents, connectionsSpine, {
        dmViewMode,
        activeDocId,
      }),
    [documents, connectionsSpine, dmViewMode, activeDocId],
  );
}

/** Jumps cleanly to any resolved Compass Map, Realm, DM Note, World Pin, Label, Region, or Connections Dossier. */
export function navigateToSpineTarget(target: SpineTarget): void {
  if (target.kind === "connections_node" && target.entityId) {
    useCampaignSpineStore.getState().openConnectionsDossier(target.entityId);
    return;
  }

  const st = useDocumentStore.getState();
  // Close Connections dossier when navigating to a live map entity
  useCampaignSpineStore.getState().openConnectionsDossier(null);

  if (target.docId && st.activeDocId !== target.docId) {
    if (st.documents.some((d) => d.id === target.docId)) {
      st.switchDocument(target.docId);
    }
  }

  const afterSwitch = useDocumentStore.getState();
  const activeDoc = afterSwitch.getActiveDoc();

  if (target.levelId && activeDoc.activeLevelId !== target.levelId) {
    if (activeDoc.levels.some((lv) => lv.id === target.levelId)) {
      afterSwitch.selectLevel(target.levelId);
    }
  }

  if (target.kind === "map" || target.kind === "realm") {
    return;
  }

  if (target.kind === "dm_note" && target.layerId && target.entityId) {
    const fresh = useDocumentStore.getState();
    const lyr = fresh.getActiveDoc().layers.find((l) => l.id === target.layerId);
    if (lyr && !lyr.visible) {
      fresh.toggleLayerVisible(lyr.id);
    }
    fresh.setSelection({ kind: "dm_note", layerId: target.layerId, id: target.entityId });
  } else if (target.kind === "world_pin" && target.entityId) {
    useDocumentStore
      .getState()
      .setSelection({ kind: "world_pin", layerId: "__world__", id: target.entityId });
  } else if (target.kind === "world_label" && target.entityId) {
    useDocumentStore
      .getState()
      .setSelection({ kind: "world_label", layerId: "__world__", id: target.entityId });
  } else if (target.kind === "world_region" && target.entityId) {
    useDocumentStore
      .getState()
      .setSelection({ kind: "world_region", layerId: "__world__", id: target.entityId });
  }

  if (target.x !== undefined && target.y !== undefined) {
    window.requestAnimationFrame(() => {
      window.dispatchEvent(
        new CustomEvent("dc-pan-to-cell", {
          detail: { x: target.x, y: target.y, minZoomPct: 90 },
        }),
      );
    });
  }
}

export function navigateToBacklinkSource(bl: CompassBacklinkItem): void {
  if (bl.sourceKind === "connections_node") {
    useCampaignSpineStore.getState().openConnectionsDossier(bl.entityId);
    return;
  }
  if (bl.sourceKind === "connections_edge") {
    const spine = useCampaignSpineStore.getState().connectionsSpine;
    const edge = spine?.edges.find((e) => e.id === bl.entityId);
    if (edge) {
      useCampaignSpineStore.getState().openConnectionsDossier(edge.source);
    }
    return;
  }
  if (bl.sourceKind === "dm_note") {
    navigateToSpineTarget({
      key: `dm_note:${bl.docId}:${bl.layerId}:${bl.entityId}`,
      kind: "dm_note",
      label: bl.title,
      aliases: [],
      badge: "NOTE",
      colorHex: "#F59E0B",
      dmOnly: bl.noteScope === "DM Secret",
      docId: bl.docId,
      levelId: bl.levelId,
      layerId: bl.layerId,
      entityId: bl.entityId,
      x: bl.x,
      y: bl.y,
    });
    return;
  }
  if (bl.sourceKind === "world_pin") {
    navigateToSpineTarget({
      key: `world_pin:${bl.docId}:${bl.levelId}:${bl.entityId}`,
      kind: "world_pin",
      label: bl.title,
      aliases: [],
      badge: "PIN",
      colorHex: "#38BDF8",
      dmOnly: true,
      docId: bl.docId,
      levelId: bl.levelId,
      entityId: bl.entityId,
      x: bl.x,
      y: bl.y,
    });
  }
}

function createDmNoteFromUnresolvedLink(title: string): void {
  const st = useDocumentStore.getState();
  if (!st.dmViewMode) return;
  const doc = st.getActiveDoc();
  const cleanTitle = title.trim() || "New Note";
  const added = st.addDmNote(
    {
      id: `note-wiki-${Date.now()}`,
      x: doc.canvas.widthCells * 0.5,
      y: doc.canvas.heightCells * 0.5,
      badge: "LORE",
      title: cleanTitle,
      body: "",
      colorHex: "#60A5FA",
    },
    { openEditor: true },
  );
  if (added) {
    st.pushToast(`Created DM Note "${cleanTitle}" from [[Wiki-Link]]`, "success");
  }
}

interface CompassRichLoreViewProps {
  text?: string;
  emptyText?: string;
  /** Disable interactive clicks (e.g. inside pointer-events-none hover cards) */
  interactive?: boolean;
  /** Compact typography for tight hover cards or popovers */
  compact?: boolean;
}

function renderInlineTokens(
  line: string,
  wikiIndex: CompassWikiIndex,
  dmViewMode: boolean,
  interactive: boolean,
): React.ReactNode[] {
  const tokenRegex = /(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = line.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith("[[") && part.endsWith("]]")) {
      const rawInner = part.slice(2, -2);
      const { target, displayText, targetQuery } = resolveWikiTarget(rawInner, wikiIndex, {
        dmViewMode,
      });

      if (target) {
        if (!interactive) {
          return (
            <span
              key={idx}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
                padding: "0 5px",
                margin: "0 1px",
                borderRadius: 4,
                background: `${target.colorHex}24`,
                border: `1px solid ${target.colorHex}66`,
                color: target.colorHex,
                fontSize: "0.92em",
                fontWeight: 700,
              }}
            >
              {displayText}
            </span>
          );
        }
        return (
          <button
            key={idx}
            type="button"
            data-wikilink-pill={target.label}
            data-wikilink-kind={target.kind}
            onClick={(e) => {
              e.stopPropagation();
              navigateToSpineTarget(target);
            }}
            title={`Jump to ${target.badge}: ${target.label}${target.subtitle ? ` (${target.subtitle})` : ""}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              padding: "1px 6px",
              margin: "0 1px",
              borderRadius: 5,
              background: `${target.colorHex}20`,
              border: `1px solid ${target.colorHex}66`,
              color: target.colorHex,
              fontSize: "0.92em",
              fontWeight: 700,
              cursor: "pointer",
              verticalAlign: "baseline",
              lineHeight: 1.35,
            }}
          >
            <Link2 size={10} aria-hidden="true" />
            <span>{displayText}</span>
          </button>
        );
      }

      // Unresolved or redacted in Player View
      if (!dmViewMode || !interactive) {
        return (
          <span
            key={idx}
            style={{
              padding: "0 4px",
              borderRadius: 4,
              background: "rgba(148, 163, 184, 0.14)",
              color: "#CBD5E1",
              fontSize: "0.92em",
              fontWeight: 500,
            }}
          >
            {displayText}
          </span>
        );
      }

      return (
        <button
          key={idx}
          type="button"
          data-wikilink-unresolved={targetQuery}
          onClick={(e) => {
            e.stopPropagation();
            createDmNoteFromUnresolvedLink(targetQuery);
          }}
          title={`Unresolved [[${targetQuery}]] — Click to create a new DM Note with this title`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            padding: "1px 5px",
            margin: "0 1px",
            borderRadius: 5,
            background: "rgba(148, 163, 184, 0.12)",
            border: "1px dashed rgba(148, 163, 184, 0.45)",
            color: "#94A3B8",
            fontSize: "0.92em",
            fontWeight: 600,
            cursor: "pointer",
            verticalAlign: "baseline",
            lineHeight: 1.35,
          }}
        >
          <Plus size={9} aria-hidden="true" />
          <span>{displayText}</span>
        </button>
      );
    }

    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} style={{ fontWeight: 700, color: "#F8FAFC" }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={idx} style={{ fontStyle: "italic" }}>
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          style={{
            padding: "0 4px",
            borderRadius: 4,
            background: "rgba(15, 23, 42, 0.85)",
            color: "#FCD34D",
            fontFamily: "var(--font-mono)",
            fontSize: "0.92em",
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export const CompassRichLoreView: React.FC<CompassRichLoreViewProps> = ({
  text,
  emptyText = "No notes recorded.",
  interactive = true,
  compact = false,
}) => {
  const wikiIndex = useCompassWikiIndex();
  const dmViewMode = useDocumentStore((s) => s.dmViewMode);

  if (!text || !text.trim()) {
    return (
      <div style={{ fontSize: compact ? 10.5 : 11, color: "var(--text-muted)", fontStyle: "italic" }}>
        {emptyText}
      </div>
    );
  }

  const lines = text.split(/\r?\n/);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: compact ? 3 : 4,
        fontSize: compact ? 11 : 11.5,
        lineHeight: 1.48,
        color: "#CBD5E1",
      }}
    >
      {lines.map((rawLine, i) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return <div key={i} style={{ height: 4 }} />;
        if (trimmed.startsWith("### ")) {
          return (
            <div
              key={i}
              style={{
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "var(--accent-gold)",
                marginTop: 2,
              }}
            >
              {renderInlineTokens(trimmed.slice(4), wikiIndex, dmViewMode, interactive)}
            </div>
          );
        }
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 6, paddingLeft: 2 }}>
              <span style={{ color: "var(--text-muted)", userSelect: "none" }}>•</span>
              <span style={{ flex: 1 }}>
                {renderInlineTokens(trimmed.slice(2), wikiIndex, dmViewMode, interactive)}
              </span>
            </div>
          );
        }
        return (
          <div key={i} style={{ whiteSpace: "pre-wrap" }}>
            {renderInlineTokens(rawLine, wikiIndex, dmViewMode, interactive)}
          </div>
        );
      })}
    </div>
  );
};

interface CompassWikiTextareaProps {
  value: string;
  onChange: (next: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  rows?: number;
  ariaLabel?: string;
  style?: React.CSSProperties;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export const CompassWikiTextarea: React.FC<CompassWikiTextareaProps> = ({
  value,
  onChange,
  onFocus,
  onBlur,
  placeholder,
  rows = 4,
  ariaLabel,
  style,
  textareaRef: externalRef,
}) => {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const elRef = externalRef ?? internalRef;
  const wikiIndex = useCompassWikiIndex();

  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const candidates = useMemo(() => {
    if (mentionQuery === null) return [];
    return searchWikiCandidates(wikiIndex, mentionQuery, 8);
  }, [wikiIndex, mentionQuery]);

  const detectTrigger = (text: string, caret: number) => {
    const uptoCaret = text.slice(0, caret);
    const openIdx = uptoCaret.lastIndexOf("[[");
    if (openIdx === -1) {
      setMentionQuery(null);
      return;
    }
    const between = uptoCaret.slice(openIdx + 2);
    if (between.includes("]]") || between.includes("\n")) {
      setMentionQuery(null);
      return;
    }
    setMentionStartIndex(openIdx);
    setMentionQuery(between);
    setActiveIndex(0);
  };

  const insertCandidate = (label: string) => {
    const el = elRef.current;
    const caret = el?.selectionStart ?? value.length;
    const before = value.slice(0, mentionStartIndex);
    const after = value.slice(caret);
    const inserted = `${before}[[${label}]]${after}`;
    onChange(inserted);
    setMentionQuery(null);
    window.requestAnimationFrame(() => {
      const nextCaret = before.length + label.length + 4;
      el?.focus();
      el?.setSelectionRange(nextCaret, nextCaret);
    });
  };

  return (
    <div style={{ position: "relative", width: "100%" }}>
      <textarea
        ref={elRef}
        className="dc-input"
        rows={rows}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        style={{
          width: "100%",
          height: "auto",
          padding: "6px 8px",
          resize: "vertical",
          lineHeight: 1.45,
          ...style,
        }}
        onFocus={onFocus}
        onBlur={() => {
          onBlur?.();
          window.setTimeout(() => setMentionQuery(null), 150);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          detectTrigger(e.target.value, e.target.selectionStart ?? e.target.value.length);
        }}
        onKeyDown={(e) => {
          if (mentionQuery !== null && candidates.length > 0) {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((prev) => (prev + 1) % candidates.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((prev) => (prev - 1 + candidates.length) % candidates.length);
            } else if (e.key === "Enter" || e.key === "Tab") {
              e.preventDefault();
              e.stopPropagation();
              const chosen = candidates[Math.min(activeIndex, candidates.length - 1)];
              if (chosen) insertCandidate(chosen.target.label);
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setMentionQuery(null);
            }
          }
        }}
      />

      {mentionQuery !== null && candidates.length > 0 && (
        <div
          role="listbox"
          aria-label="Wiki-Link Autocomplete Suggestions"
          data-wikilink-autocomplete="true"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: "100%",
            marginBottom: 4,
            zIndex: 60,
            borderRadius: 8,
            border: "1px solid rgba(229, 169, 60, 0.55)",
            background: "rgba(13, 16, 24, 0.98)",
            boxShadow: "0 14px 36px rgba(0, 0, 0, 0.72)",
            padding: "4px 0",
            maxHeight: 205,
            overflowY: "auto",
          }}
        >
          <div
            style={{
              padding: "3px 9px 4px",
              fontSize: 9,
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--text-muted)",
              borderBottom: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            Link Entity · [[Name]] or [[Name|Display]]
          </div>
          {candidates.map(({ target, matchedAlias }, idx) => {
            const isAct = idx === activeIndex;
            return (
              <button
                key={target.key}
                type="button"
                role="option"
                aria-selected={isAct}
                data-wikilink-option={target.label}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertCandidate(target.label);
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "5px 9px",
                  border: "none",
                  background: isAct ? "rgba(229, 169, 60, 0.18)" : "transparent",
                  color: isAct ? "#FDE68A" : "#E2E8F0",
                  fontSize: 11,
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <span
                  style={{
                    minWidth: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    fontWeight: isAct ? 700 : 500,
                  }}
                >
                  {target.label}
                  {matchedAlias && (
                    <span style={{ fontSize: 9.5, color: "var(--text-muted)", marginLeft: 5 }}>
                      (aka {matchedAlias})
                    </span>
                  )}
                </span>
                <span
                  style={{
                    fontSize: 8.5,
                    fontWeight: 800,
                    padding: "1px 5px",
                    borderRadius: 4,
                    background: `${target.colorHex}22`,
                    color: target.colorHex,
                    flexShrink: 0,
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {target.badge}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface CompassBacklinksPanelProps {
  targetNames: readonly string[];
  excludeEntityId?: string;
  defaultOpenEmpty?: boolean;
}

export const CompassBacklinksPanel: React.FC<CompassBacklinksPanelProps> = ({
  targetNames,
  excludeEntityId,
  defaultOpenEmpty = false,
}) => {
  const documents = useDocumentStore((s) => s.documents);
  const dmViewMode = useDocumentStore((s) => s.dmViewMode);
  const connectionsSpine = useCampaignSpineStore((s) => s.connectionsSpine);

  const backlinks = useMemo(
    () =>
      computeCompassBacklinks(targetNames, documents, connectionsSpine, {
        dmViewMode,
        excludeEntityId,
      }),
    [targetNames, documents, connectionsSpine, dmViewMode, excludeEntityId],
  );

  return (
    <details
      open={defaultOpenEmpty || backlinks.length > 0}
      data-wikilink-backlinks="true"
      style={{
        borderRadius: 7,
        border: "1px solid var(--border-subtle)",
        background: "rgba(16, 20, 30, 0.72)",
        overflow: "clip",
      }}
    >
      <summary
        style={{
          listStyle: "none",
          padding: "6px 8px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          cursor: "pointer",
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: "0.05em",
          textTransform: "uppercase",
          color: "var(--text-secondary)",
          userSelect: "none",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <ChevronRight size={12} aria-hidden="true" />
          <Link2 size={11} style={{ color: "#818CF8" }} aria-hidden="true" />
          <span>Referenced In (Backlinks)</span>
        </span>
        <span
          style={{
            padding: "1px 6px",
            borderRadius: 999,
            background: backlinks.length > 0 ? "rgba(129, 140, 248, 0.22)" : "rgba(255,255,255,0.06)",
            color: backlinks.length > 0 ? "#C7D2FE" : "var(--text-muted)",
            fontSize: 9.5,
            fontFamily: "var(--font-mono)",
          }}
        >
          {backlinks.length}
        </span>
      </summary>

      <div
        style={{
          padding: "6px 7px 7px",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          display: "flex",
          flexDirection: "column",
          gap: 5,
        }}
      >
        {backlinks.length === 0 ? (
          <div style={{ fontSize: 10, color: "var(--text-muted)", fontStyle: "italic", padding: "2px 3px" }}>
            No incoming [[Wiki-Links]] reference this yet.
          </div>
        ) : (
          backlinks.map((bl, idx) => (
            <button
              key={`${bl.sourceKind}-${bl.entityId}-${bl.noteScope}-${idx}`}
              type="button"
              onClick={() => navigateToBacklinkSource(bl)}
              style={{
                padding: "6px 7px",
                borderRadius: 6,
                border: "1px solid rgba(148,163,184,0.16)",
                background: "rgba(24, 29, 42, 0.85)",
                textAlign: "left",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                gap: 3,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#7DD3FC",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {bl.title}
                </span>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                    padding: "1px 5px",
                    borderRadius: 4,
                    fontSize: 8.5,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    background:
                      bl.noteScope === "DM Secret" || bl.noteScope === "Connections DM Secret"
                        ? "rgba(245, 158, 11, 0.18)"
                        : bl.noteScope === "Party Note"
                          ? "rgba(129, 140, 248, 0.18)"
                          : "rgba(56, 189, 248, 0.16)",
                    color:
                      bl.noteScope === "DM Secret" || bl.noteScope === "Connections DM Secret"
                        ? "#FCD34D"
                        : bl.noteScope === "Party Note"
                          ? "#C7D2FE"
                          : "#7DD3FC",
                    flexShrink: 0,
                  }}
                >
                  {bl.noteScope === "DM Secret" || bl.noteScope === "Connections DM Secret" ? (
                    <Lock size={8} aria-hidden="true" />
                  ) : bl.noteScope === "Party Note" ? (
                    <MessageSquareText size={8} aria-hidden="true" />
                  ) : (
                    <Globe size={8} aria-hidden="true" />
                  )}
                  {bl.noteScope}
                </span>
              </div>
              {bl.subtitle && (
                <span style={{ fontSize: 9.5, color: "var(--text-muted)" }}>{bl.subtitle}</span>
              )}
              <span style={{ fontSize: 10.5, color: "#CBD5E1", lineHeight: 1.35 }}>{bl.snippet}</span>
            </button>
          ))
        )}
      </div>
    </details>
  );
};
