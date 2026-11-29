import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ClipboardCopy,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileUp,
  Hash,
  Layers,
  Link2,
  MapPin,
  Network,
  Search,
  Swords,
  Trash2,
  X,
} from "lucide-react";
import {
  buildDmNoteNumberMap,
  collectDocumentDmNotes,
  DM_NOTE_BADGES,
  DM_NOTE_BADGE_META,
  formatDmNotesMarkdownKey,
  getDmNoteBadgeMeta,
  isDefaultBadgeColor,
  type DmNoteIndexEntry,
} from "@/engine/dmNoteMeta";
import { getEffectiveMapScale, getMapScaleMeta } from "@/engine/mapHierarchy";
import { cleanDocumentDisplayTitle, getConnectionsTypeColor } from "@/engine/wikiLinkSpine";
import { useCampaignSpineStore } from "@/store/campaignSpineStore";
import { useDocumentStore } from "@/store/documentStore";
import {
  CompassBacklinksPanel,
  CompassRichLoreView,
  CompassWikiTextarea,
} from "@/ui/common/WikiLinkWidgets";
import type { DmNoteBadge, DmNotePin, DmPinDisplayStyle } from "@/types/map";

const PIN_STYLE_OPTIONS: Array<{ id: DmPinDisplayStyle; label: string; title: string }> = [
  { id: "pill", label: "Title Pills", title: "Show badge tag + truncated title floating above exact-tile anchor" },
  { id: "numbered", label: "#Keys", title: "Compact numbered medallions (#1, #2…) matching Markdown DM Key" },
  { id: "icon", label: "Dots", title: "Ultra-compact color-coded micro pins for dense maps" },
];

export const DmNoteSelectedInspector: React.FC<{
  layerId: string;
  note: DmNotePin;
}> = ({ layerId, note }) => {
  const documents = useDocumentStore((s) => s.documents);
  const activeDocId = useDocumentStore((s) => s.activeDocId);
  const doc = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? documents[0],
    [documents, activeDocId],
  );
  const dmPinDisplayStyle = useDocumentStore((s) => s.dmPinDisplayStyle);
  const hasCheckpointedRef = useRef(false);
  const titleBeforeEditRef = useRef(note.title);
  const [showReadAloud, setShowReadAloud] = useState(Boolean(note.readAloud?.trim()));
  const [previewLinks, setPreviewLinks] = useState(false);

  useEffect(() => {
    setShowReadAloud(Boolean(note.readAloud?.trim()));
    hasCheckpointedRef.current = false;
    titleBeforeEditRef.current = note.title;
  }, [note.id]);

  const meta = getDmNoteBadgeMeta(note.badge);
  const accent = note.colorHex || meta.defaultColorHex;
  const pinNumber = useMemo(() => buildDmNoteNumberMap(doc).get(note.id), [doc, note.id]);
  const srcLayer = doc.layers.find((l) => l.id === layerId);

  const commitText = (partial: Partial<DmNotePin>) => {
    const st = useDocumentStore.getState();
    const recordNow = !hasCheckpointedRef.current;
    hasCheckpointedRef.current = true;
    st.updateDmNote(layerId, note.id, partial, recordNow);
  };

  const handleBadgeClick = (nextBadge: DmNoteBadge) => {
    const st = useDocumentStore.getState();
    const nextMeta = DM_NOTE_BADGE_META[nextBadge];
    const syncColor = isDefaultBadgeColor(note.colorHex);
    st.updateDmNote(
      layerId,
      note.id,
      {
        badge: nextBadge,
        ...(syncColor ? { colorHex: nextMeta.defaultColorHex } : {}),
      },
      true,
    );
    st.setDmNoteDefaults({
      badge: nextBadge,
      ...(syncColor ? { colorHex: nextMeta.defaultColorHex } : {}),
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      {/* Top Key Badge + Floating Editor Launch */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          padding: "5px 8px",
          borderRadius: 7,
          background: "var(--bg-panel)",
          border: `1px solid ${accent}66`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          {pinNumber !== undefined && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: "1px 6px",
                borderRadius: 999,
                background: `${accent}24`,
                color: accent,
                fontFamily: "var(--font-mono)",
              }}
            >
              #{pinNumber}
            </span>
          )}
          <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
            ({note.x.toFixed(1)}, {note.y.toFixed(1)})
          </span>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 22, padding: "0 6px", fontSize: 10 }}
            onClick={() => {
              const st = useDocumentStore.getState();
              st.setSelection(null);
              st.setActiveTool("dm_note");
            }}
            title="View full Encounter Key directory for all map notes"
          >
            <Hash size={10} />
            <span>Key</span>
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 22, padding: "0 7px", fontSize: 10 }}
            onClick={() => useDocumentStore.getState().openDmNoteEditor({ layerId, id: note.id })}
            title="Open floating on-canvas quick editor (same as double-clicking pin)"
          >
            <Edit3 size={11} />
            <span>Pop-out</span>
          </button>
        </div>
      </div>

      {/* 8 Semantic Badge Preset Buttons */}
      <div>
        <div className="dc-field-label" style={{ marginBottom: 4 }}>
          Category Badge
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 4 }}>
          {DM_NOTE_BADGES.map((b) => {
            const bm = DM_NOTE_BADGE_META[b];
            const active = note.badge === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => handleBadgeClick(b)}
                title={`${bm.label} — ${bm.description}`}
                style={{
                  height: 24,
                  borderRadius: 6,
                  border: active
                    ? `1.5px solid ${bm.defaultColorHex}`
                    : "1px solid var(--border-subtle)",
                  background: active ? `${bm.defaultColorHex}28` : "rgba(255,255,255,0.03)",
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
      </div>

      {/* Title + Key # + Custom Color */}
      <div>
        <div className="dc-field-label" style={{ marginBottom: 4 }}>
          Key #, Title &amp; Pin Color
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input
            type="number"
            min={1}
            max={999}
            className="dc-input"
            aria-label="Pin Key Number"
            title="Custom encounter key number (leave blank for Auto)"
            placeholder={pinNumber ? `#${pinNumber}` : "#"}
            value={note.pinNumber ?? ""}
            onFocus={() => {
              hasCheckpointedRef.current = false;
            }}
            onChange={(e) => {
              const raw = e.target.value.trim();
              const parsed = raw ? Math.max(1, Math.min(999, Math.round(Number(raw)))) : undefined;
              commitText({ pinNumber: Number.isFinite(parsed) ? parsed : undefined });
            }}
            style={{
              width: 46,
              fontFamily: "var(--font-mono)",
              fontWeight: 700,
              textAlign: "center",
              padding: "0 4px",
              flexShrink: 0,
            }}
          />
          <input
            type="text"
            className="dc-input"
            style={{ flex: 1 }}
            placeholder="Encounter or room note title…"
            value={note.title}
            onFocus={() => {
              hasCheckpointedRef.current = false;
              titleBeforeEditRef.current = note.title;
            }}
            onChange={(e) => commitText({ title: e.target.value })}
            onBlur={() => {
              const prev = titleBeforeEditRef.current.trim();
              const next = note.title.trim();
              if (prev && next && prev.toLowerCase() !== next.toLowerCase()) {
                useDocumentStore.getState().refactorWikiLinksForRename(prev, next);
              }
              titleBeforeEditRef.current = note.title;
            }}
          />
          <input
            type="color"
            title="Custom pin accent color"
            aria-label="Pin Accent Color"
            value={accent}
            onFocus={() => {
              hasCheckpointedRef.current = false;
            }}
            onChange={(e) => commitText({ colorHex: e.target.value })}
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
        <input
          type="text"
          className="dc-input"
          aria-label="DM Note Aliases"
          placeholder="Aliases for [[Wiki-Links]] (comma-separated)…"
          value={(note.aliases ?? []).join(", ")}
          onFocus={() => {
            hasCheckpointedRef.current = false;
          }}
          onChange={(e) => {
            const aliases = e.target.value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            commitText({ aliases: aliases.length > 0 ? aliases : undefined });
          }}
          style={{ marginTop: 5, fontSize: 10.5, height: 24 }}
        />
      </div>

      {/* Secret Details Body (with [[Wiki-Links]] autocomplete & preview) */}
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            marginBottom: 4,
          }}
        >
          <span className="dc-field-label">DM Secret Body</span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            <button
              type="button"
              data-wikilink-preview-toggle="true"
              onClick={() => setPreviewLinks((v) => !v)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
                fontSize: 10,
                fontWeight: 700,
                color: previewLinks ? "#FDE68A" : "#A5B4FC",
                background: previewLinks ? "rgba(229,169,60,0.16)" : "transparent",
                border: previewLinks ? "1px solid rgba(229,169,60,0.45)" : "none",
                borderRadius: 4,
                cursor: "pointer",
                padding: previewLinks ? "1px 5px" : 0,
              }}
              title="Toggle between editing raw text and clickable [[Wiki-Link]] pills"
            >
              <Link2 size={10} />
              <span>{previewLinks ? "Edit" : "Preview [[Links]]"}</span>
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
              padding: "7px 8px",
              borderRadius: 6,
              background: "rgba(15, 19, 28, 0.85)",
              border: "1px solid var(--border-subtle)",
              minHeight: 74,
            }}
          >
            <CompassRichLoreView
              text={note.body}
              emptyText="No secret details yet. Type [[ to link Maps, Notes, Labels, or Connections entities."
            />
          </div>
        ) : (
          <CompassWikiTextarea
            rows={5}
            ariaLabel="DM Secret Body"
            placeholder="Traps, DCs, enemy tactics… Type [[ to link Maps, Notes, Labels, or Connections NPCs"
            value={note.body}
            onFocus={() => {
              hasCheckpointedRef.current = false;
            }}
            onChange={(next) => commitText({ body: next })}
          />
        )}
      </div>

      {/* Optional Boxed Read-Aloud Text */}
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
              style={{ color: "#7DD3FC", display: "inline-flex", alignItems: "center", gap: 4 }}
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
                padding: "7px 8px",
                borderRadius: 6,
                border: "1px solid rgba(56, 189, 248, 0.45)",
                background: "rgba(14, 116, 144, 0.09)",
                fontStyle: "italic",
              }}
            >
              <CompassRichLoreView text={note.readAloud} emptyText="No read-aloud text." />
            </div>
          ) : (
            <CompassWikiTextarea
              rows={3}
              ariaLabel="Read-Aloud Text"
              placeholder="“As the heavy oak door creaks open…” (type [[ to link visible places)"
              style={{
                fontStyle: "italic",
                borderColor: "rgba(56, 189, 248, 0.45)",
                background: "rgba(14, 116, 144, 0.09)",
              }}
              value={note.readAloud ?? ""}
              onFocus={() => {
                hasCheckpointedRef.current = false;
              }}
              onChange={(next) => commitText({ readAloud: next })}
            />
          )}
        </div>
      )}

      {/* Multi-Floor Transfer */}
      {doc.mode !== "world" && doc.levels.length > 1 && srcLayer && (
        <div className="dc-field-row" style={{ marginBottom: 0 }}>
          <span className="dc-field-label" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Layers size={11} />
            <span>Floor</span>
          </span>
          <select
            className="dc-select"
            value={srcLayer.levelId}
            onChange={(e) =>
              useDocumentStore.getState().moveDmNoteToLevel(layerId, note.id, e.target.value)
            }
          >
            {doc.levels.map((lv) => (
              <option key={lv.id} value={lv.id}>
                {lv.shortCode} — {lv.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Progressive Player Reveal Toggle (Wave 4) */}
      <div className="dc-field-row" style={{ marginBottom: 0 }}>
        <span
          className="dc-field-label"
          style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
          title="When revealed, this pin becomes visible in Player View / VTT export for discovered campaign locations"
        >
          {note.revealedToPlayers ? (
            <Eye size={12} style={{ color: "#34D399" }} />
          ) : (
            <EyeOff size={12} style={{ color: "#F59E0B" }} />
          )}
          <span>{note.revealedToPlayers ? "Revealed to Players" : "DM-Only Secret"}</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(note.revealedToPlayers)}
          className="dc-switch"
          onClick={() =>
            useDocumentStore
              .getState()
              .updateDmNote(layerId, note.id, { revealedToPlayers: !note.revealedToPlayers }, true)
          }
        />
      </div>

      {/* Universal Linked Map Selector (Battlemaps, Regions, Cities & Worlds) */}
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <div className="dc-field-label" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <Link2 size={11} />
          <span>Linked Map (Battlemap / Region / City)</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <select
            className="dc-select"
            aria-label="Linked Map Document"
            style={{ flex: 1, minWidth: 0, fontSize: 11 }}
            value={note.linkedDocId ?? ""}
            onChange={(e) => {
              const targetId = e.target.value || undefined;
              useDocumentStore
                .getState()
                .updateDmNote(layerId, note.id, { linkedDocId: targetId }, true);
            }}
          >
            <option value="">— No linked map —</option>
            {documents
              .filter((d) => d.id !== doc.id)
              .map((d) => {
                const scaleMeta = getMapScaleMeta(getEffectiveMapScale(d));
                return (
                  <option key={d.id} value={d.id}>
                    [{scaleMeta.shortLabel}] {cleanDocumentDisplayTitle(d.meta.title)}
                  </option>
                );
              })}
          </select>
          {note.linkedDocId && documents.some((d) => d.id === note.linkedDocId) && (
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 28, padding: "0 8px", fontSize: 10.5, color: "var(--accent-gold)", flexShrink: 0 }}
              onClick={() => useDocumentStore.getState().switchDocument(note.linkedDocId!)}
            >
              Open →
            </button>
          )}
        </div>
        {doc.mode === "world" && !(note.linkedDocId && documents.some((d) => d.id === note.linkedDocId)) && (
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{
              width: "100%",
              justifyContent: "center",
              fontSize: 11,
              borderColor: "rgba(229, 169, 60, 0.42)",
              color: "var(--accent-gold)",
            }}
            onClick={() => {
              const st = useDocumentStore.getState();
              const parentDocId = doc.id;
              const createdId = st.createLinkedBattlemapFromWorld(
                { x: note.x, y: note.y },
                note.title?.trim() || "Encounter Battlemap",
                { levelId: doc.activeLevelId, switchToNew: true },
              );
              useDocumentStore.setState((s) => ({
                documents: s.documents.map((d) =>
                  d.id === parentDocId
                    ? {
                        ...d,
                        layers: d.layers.map((l) =>
                          l.id === layerId
                            ? {
                                ...l,
                                dmNotes: (l.dmNotes ?? []).map((n) =>
                                  n.id === note.id ? { ...n, linkedDocId: createdId } : n,
                                ),
                              }
                            : l,
                        ),
                      }
                    : d,
                ),
              }));
            }}
          >
            <Swords size={12} />
            <span>Spawn New Linked Battlemap</span>
          </button>
        )}
      </div>

      {/* Incoming [[Wiki-Link]] Backlinks */}
      <CompassBacklinksPanel
        targetNames={[note.title, ...(note.aliases ?? [])]}
        excludeEntityId={note.id}
      />

      {/* Pin Display Style Quick Switcher */}
      <div className="dc-field-row" style={{ marginBottom: 0 }}>
        <span className="dc-field-label">Map Pins</span>
        <div className="dc-seg" style={{ width: "auto" }}>
          {PIN_STYLE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`dc-seg-btn ${dmPinDisplayStyle === opt.id ? "active" : ""}`}
              style={{ padding: "0 7px", fontSize: 10 }}
              title={opt.title}
              onClick={() => useDocumentStore.getState().setDmPinDisplayStyle(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Duplicate + Delete */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button
          type="button"
          className="dc-btn"
          onClick={() => useDocumentStore.getState().duplicateSelection(1.0, 1.0)}
        >
          <Copy size={12} />
          <span>Duplicate</span>
        </button>
        <button
          type="button"
          className="dc-btn"
          style={{ color: "#fca5a5", borderColor: "rgba(239, 68, 68, 0.45)" }}
          onClick={() => useDocumentStore.getState().deleteSelection()}
        >
          <Trash2 size={12} />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
};

export const DmNotesStudioPanel: React.FC = () => {
  const doc = useDocumentStore(
    (s) => s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const dmPinDisplayStyle = useDocumentStore((s) => s.dmPinDisplayStyle);
  const dmNoteDefaultBadge = useDocumentStore((s) => s.dmNoteDefaultBadge);
  const dmNoteDefaultColorHex = useDocumentStore((s) => s.dmNoteDefaultColorHex);
  const dmNoteAutoOpenEditor = useDocumentStore((s) => s.dmNoteAutoOpenEditor);
  const selection = useDocumentStore((s) => s.selection);

  const [searchQuery, setSearchQuery] = useState("");
  const [badgeFilter, setBadgeFilter] = useState<DmNoteBadge | "ALL">("ALL");
  const [floorScope, setFloorScope] = useState<"all" | "active">("all");
  const [spineQuery, setSpineQuery] = useState("");
  const spineFileInputRef = useRef<HTMLInputElement>(null);
  const connectionsSpine = useCampaignSpineStore((s) => s.connectionsSpine);
  const dmViewMode = useDocumentStore((s) => s.dmViewMode);

  const filteredSpineNodes = useMemo(() => {
    if (!connectionsSpine) return [];
    const q = spineQuery.trim().toLowerCase();
    return connectionsSpine.nodes
      .filter((n) => {
        if (!dmViewMode && n.isHidden) return false;
        if (!q) return true;
        if (n.label.toLowerCase().includes(q)) return true;
        if (n.entityType.toLowerCase().includes(q)) return true;
        return (n.aliases ?? []).some((a) => a.toLowerCase().includes(q));
      })
      .slice(0, 12);
  }, [connectionsSpine, spineQuery, dmViewMode]);

  const handleConnectionsFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    file.text().then((raw) => {
      const res = useCampaignSpineStore.getState().importConnectionsJson(raw, file.name);
      const docSt = useDocumentStore.getState();
      if (res.ok) {
        docSt.pushToast(
          `Connected "${res.campaignTitle}" (${res.nodeCount} entities ready for [[Wiki-Links]])`,
          "success",
        );
      } else {
        docSt.pushToast(res.error ?? "Failed to import Connections campaign JSON", "warning");
      }
    });
  };

  const allEntries = useMemo(() => collectDocumentDmNotes(doc), [doc]);
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (floorScope === "active" && doc.mode !== "world" && e.levelId !== doc.activeLevelId) {
        return false;
      }
      if (badgeFilter !== "ALL" && e.note.badge !== badgeFilter) {
        return false;
      }
      if (q) {
        const hay = `${e.note.title} ${e.note.body} ${e.note.readAloud ?? ""} ${e.note.badge} ${e.levelCode} #${e.number}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, floorScope, doc.mode, doc.activeLevelId, badgeFilter, searchQuery]);

  const jumpToNote = (entry: DmNoteIndexEntry, openEditor: boolean) => {
    const st = useDocumentStore.getState();
    if (!st.dmViewMode) st.setDmViewMode(true);
    if (doc.mode !== "world" && entry.levelId !== doc.activeLevelId) {
      st.selectLevel(entry.levelId);
    }
    // Re-read layer visibility AFTER selectLevel so we never accidentally toggle a newly activated floor's DM layer OFF!
    const freshLayer = useDocumentStore
      .getState()
      .getActiveDoc()
      .layers.find((l) => l.id === entry.layerId);
    if (freshLayer && !freshLayer.visible) {
      st.toggleLayerVisible(entry.layerId);
    }
    st.setSelection({ kind: "dm_note", layerId: entry.layerId, id: entry.note.id });
    if (openEditor) {
      st.openDmNoteEditor({ layerId: entry.layerId, id: entry.note.id });
    }
    window.dispatchEvent(
      new CustomEvent("dc-pan-to-cell", {
        detail: { x: entry.note.x, y: entry.note.y, minZoomPct: 90 },
      }),
    );
  };

  const handleCopyMarkdownKey = () => {
    const st = useDocumentStore.getState();
    const md = formatDmNotesMarkdownKey(doc, {
      ...(floorScope === "active" && doc.mode !== "world" ? { levelId: doc.activeLevelId } : {}),
      documents: st.documents,
    });
    navigator.clipboard?.writeText(md).then(
      () =>
        st.pushToast(
          `Copied Markdown DM Key (${filteredEntries.length || allEntries.length} notes)`,
          "success",
        ),
      () => st.pushToast("Clipboard unavailable", "warning"),
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Section 1: New Pin Presets */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 7,
          padding: 8,
          borderRadius: 8,
          background: "var(--bg-panel)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
          }}
        >
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--accent-gold)",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <MapPin size={11} />
            <span>New Pin Preset (1–8)</span>
          </span>
          <input
            type="color"
            aria-label="New Pin Default Color"
            title="Custom color for new pins"
            value={dmNoteDefaultColorHex}
            onChange={(e) =>
              useDocumentStore.getState().setDmNoteDefaults({ colorHex: e.target.value })
            }
            style={{
              width: 22,
              height: 22,
              padding: 0,
              borderRadius: 5,
              border: "1px solid var(--border-subtle)",
              background: "transparent",
              cursor: "pointer",
            }}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 4 }}>
          {DM_NOTE_BADGES.map((b) => {
            const bm = DM_NOTE_BADGE_META[b];
            const active = dmNoteDefaultBadge === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() =>
                  useDocumentStore.getState().setDmNoteDefaults({
                    badge: b,
                    colorHex: bm.defaultColorHex,
                  })
                }
                title={`${bm.label} (${bm.hotkey}) — ${bm.description}`}
                style={{
                  height: 24,
                  borderRadius: 6,
                  border: active
                    ? `1.5px solid ${bm.defaultColorHex}`
                    : "1px solid var(--border-subtle)",
                  background: active ? `${bm.defaultColorHex}2A` : "rgba(255,255,255,0.03)",
                  color: active ? bm.defaultColorHex : "var(--text-secondary)",
                  fontSize: 9.5,
                  fontWeight: 800,
                  letterSpacing: "0.04em",
                  cursor: "pointer",
                  padding: "0 3px",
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

        <div className="dc-field-row" style={{ marginBottom: 0 }}>
          <span className="dc-field-label" style={{ fontSize: 10.5 }}>
            Pin Display
          </span>
          <div className="dc-seg" style={{ width: "auto" }}>
            {PIN_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`dc-seg-btn ${dmPinDisplayStyle === opt.id ? "active" : ""}`}
                style={{ padding: "0 7px", fontSize: 10 }}
                title={opt.title}
                onClick={() => useDocumentStore.getState().setDmPinDisplayStyle(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="dc-field-row" style={{ marginBottom: 0 }}>
          <span
            className="dc-field-label"
            style={{ fontSize: 10.5 }}
            title="Immediately pop open the Quick-Edit card when dropping a pin (hold Shift+Click to quick-drop)"
          >
            Auto-Open Editor on Pin
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={dmNoteAutoOpenEditor}
            className="dc-switch"
            onClick={() =>
              useDocumentStore
                .getState()
                .setDmNoteDefaults({ autoOpenEditor: !dmNoteAutoOpenEditor })
            }
          />
        </div>

        {doc.mode === "world" && doc.world ? (
          <div className="dc-field-row" style={{ marginBottom: 0 }}>
            <span className="dc-field-label" style={{ fontSize: 10.5 }}>
              World Pin Scale ({Math.round((doc.world.dmPinScale ?? 1) * 100)}%)
            </span>
            <input
              type="range"
              className="dc-range"
              style={{ width: 112 }}
              min={0.6}
              max={2}
              step={0.1}
              value={doc.world.dmPinScale ?? 1}
              onChange={(e) =>
                useDocumentStore.getState().updateWorldMeta({ dmPinScale: Number(e.target.value) }, false)
              }
            />
          </div>
        ) : (
          <div className="dc-field-row" style={{ marginBottom: 0 }}>
            <span className="dc-field-label" style={{ fontSize: 10.5 }}>
              Pin Scale ({Math.round((doc.canvas.dmPinScale ?? 1) * 100)}%)
            </span>
            <input
              type="range"
              className="dc-range"
              style={{ width: 112 }}
              min={0.6}
              max={1.6}
              step={0.05}
              value={doc.canvas.dmPinScale ?? 1}
              onChange={(e) =>
                useDocumentStore.getState().setCanvasDmPinScale(Number(e.target.value))
              }
            />
          </div>
        )}
      </div>

      {/* Section 1B: DiceChaosConnections Read-Only Data Spine Bridge */}
      <div
        data-connections-spine-card="true"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 6,
          padding: 8,
          borderRadius: 8,
          background: "rgba(18, 22, 34, 0.88)",
          border: connectionsSpine
            ? "1px solid rgba(129, 140, 248, 0.45)"
            : "1px solid var(--border-subtle)",
        }}
      >
        <input
          ref={spineFileInputRef}
          type="file"
          accept=".dcc,.json,application/json"
          style={{ display: "none" }}
          onChange={handleConnectionsFilePicked}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#A5B4FC",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Network size={11} />
            <span>Campaign Data Spine</span>
          </span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              data-import-connections-btn="true"
              style={{ height: 22, padding: "0 7px", fontSize: 9.5, color: "#C7D2FE" }}
              onClick={() => spineFileInputRef.current?.click()}
              title="Import a read-only DiceChaosConnections (.dcc / .json) campaign file for [[Wiki-Links]]"
            >
              <FileUp size={10} />
              <span>{connectionsSpine ? "Replace" : "Import .dcc"}</span>
            </button>
            {connectionsSpine && (
              <button
                type="button"
                className="dc-mini-icon-btn"
                title="Detach Connections campaign spine"
                aria-label="Detach Connections spine"
                onClick={() => {
                  useCampaignSpineStore.getState().clearConnectionsSpine();
                  useDocumentStore.getState().pushToast("Detached Connections campaign spine", "info");
                }}
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>

        {!connectionsSpine ? (
          <div style={{ fontSize: 10, color: "var(--text-muted)", lineHeight: 1.38 }}>
            Attach a read-only <strong>DiceChaosConnections</strong> campaign file so{" "}
            <code>[[NPC]]</code>, <code>[[Faction]]</code>, and <code>[[Item]]</code> links resolve across every map.
          </div>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#E2E8F0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {connectionsSpine.campaignTitle}
              </span>
              <span style={{ fontSize: 9.5, color: "var(--text-muted)", fontFamily: "var(--font-mono)", flexShrink: 0 }}>
                {connectionsSpine.nodes.length} entities · {connectionsSpine.edges.length} links
              </span>
            </div>
            <div style={{ position: "relative" }}>
              <Search
                size={10}
                style={{
                  position: "absolute",
                  left: 7,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                  pointerEvents: "none",
                }}
              />
              <input
                type="text"
                className="dc-input"
                placeholder="Search Connections NPCs, factions, items…"
                value={spineQuery}
                onChange={(e) => setSpineQuery(e.target.value)}
                style={{ height: 24, fontSize: 10.5, paddingLeft: 22 }}
              />
            </div>
            {filteredSpineNodes.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, maxHeight: 82, overflowY: "auto" }}>
                {filteredSpineNodes.map((node) => {
                  const col = getConnectionsTypeColor(
                    node.isGroup ? "Group" : node.entityType,
                    connectionsSpine.customEntityTypes,
                  );
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => useCampaignSpineStore.getState().openConnectionsDossier(node.id)}
                      title={`Inspect ${node.entityType}: ${node.label}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "2px 6px",
                        borderRadius: 5,
                        border: `1px solid ${col}55`,
                        background: `${col}18`,
                        color: col,
                        fontSize: 10,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <span>{node.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Section 2: Searchable Floor-Grouped Encounter Directory */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
          }}
        >
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--text-secondary)",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Hash size={11} />
            <span>Encounter Key ({allEntries.length})</span>
          </span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 22, padding: "0 6px", fontSize: 9.5 }}
              disabled={allEntries.length === 0}
              onClick={() => useDocumentStore.getState().autoNumberFloorDmNotes()}
              title="Assign sequential #1..N key numbers in reading order across this floor"
            >
              <Hash size={10} />
              <span>Auto #1–N</span>
            </button>
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 22, padding: "0 7px", fontSize: 10 }}
              disabled={allEntries.length === 0}
              onClick={handleCopyMarkdownKey}
              title="Copy numbered Markdown GM Encounter Key to clipboard"
            >
              <ClipboardCopy size={11} />
              <span>Copy .MD</span>
            </button>
          </div>
        </div>

        {/* Search + Floor Scope */}
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ position: "relative", flex: 1 }}>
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
              placeholder="Filter notes, traps, DCs…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: "100%", height: 26, paddingLeft: 24, fontSize: 11 }}
            />
          </div>
          {doc.mode !== "world" && doc.levels.length > 1 && (
            <button
              type="button"
              className={`dc-btn dc-btn-ghost ${floorScope === "active" ? "active" : ""}`}
              style={{ height: 26, padding: "0 7px", fontSize: 10, whiteSpace: "nowrap" }}
              onClick={() => setFloorScope((f) => (f === "all" ? "active" : "all"))}
              title="Toggle between All Floors and Active Floor only"
            >
              {floorScope === "active" ? "Floor" : "All"}
            </button>
          )}
        </div>

        {/* Badge Filter Chips */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
          <button
            type="button"
            onClick={() => setBadgeFilter("ALL")}
            style={{
              height: 20,
              padding: "0 6px",
              borderRadius: 5,
              border:
                badgeFilter === "ALL"
                  ? "1px solid var(--accent-gold)"
                  : "1px solid var(--border-subtle)",
              background: badgeFilter === "ALL" ? "rgba(229,169,60,0.18)" : "transparent",
              color: badgeFilter === "ALL" ? "#FDE68A" : "var(--text-muted)",
              fontSize: 9,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            ALL
          </button>
          {DM_NOTE_BADGES.map((b) => {
            const bm = DM_NOTE_BADGE_META[b];
            const count = allEntries.filter((e) => e.note.badge === b).length;
            if (count === 0 && badgeFilter !== b) return null;
            const active = badgeFilter === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setBadgeFilter(active ? "ALL" : b)}
                style={{
                  height: 20,
                  padding: "0 6px",
                  borderRadius: 5,
                  border: active
                    ? `1px solid ${bm.defaultColorHex}`
                    : "1px solid var(--border-subtle)",
                  background: active ? `${bm.defaultColorHex}26` : "transparent",
                  color: active ? bm.defaultColorHex : "var(--text-secondary)",
                  fontSize: 9,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {bm.shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* Scrollable Directory List */}
        {filteredEntries.length === 0 ? (
          <div
            style={{
              fontSize: 11,
              color: "var(--text-muted)",
              textAlign: "center",
              padding: "14px 10px",
              borderRadius: 7,
              background: "rgba(255,255,255,0.02)",
              border: "1px dashed var(--border-subtle)",
              lineHeight: 1.45,
            }}
          >
            {allEntries.length === 0
              ? "Click anywhere on the map to pin your first DM secret note. Notes are auto-stripped from Player TV & VTT exports."
              : "No DM notes match the current filter."}
          </div>
        ) : (
          <div
            className="dc-scroll"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
              maxHeight: 280,
              overflowY: "auto",
              paddingRight: 2,
            }}
          >
            {filteredEntries.map((entry) => {
              const bm = getDmNoteBadgeMeta(entry.note.badge);
              const accent = entry.note.colorHex || bm.defaultColorHex;
              const isSelected =
                selection?.kind === "dm_note" &&
                selection.layerId === entry.layerId &&
                selection.id === entry.note.id;
              return (
                <div
                  key={`${entry.layerId}-${entry.note.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => jumpToNote(entry, false)}
                  onDoubleClick={() => jumpToNote(entry, true)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      jumpToNote(entry, false);
                    }
                  }}
                  title="Click to jump & select · Double-click to open quick editor"
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 6,
                    padding: "6px 7px",
                    borderRadius: 7,
                    background: isSelected ? "rgba(229, 169, 60, 0.14)" : "var(--bg-panel)",
                    border: `1px solid ${isSelected ? "rgba(229, 169, 60, 0.72)" : "var(--border-subtle)"}`,
                    cursor: "pointer",
                  }}
                >
                  <span
                    style={{
                      fontSize: 9.5,
                      fontWeight: 800,
                      minWidth: 22,
                      textAlign: "center",
                      padding: "1px 4px",
                      borderRadius: 999,
                      background: `${accent}24`,
                      border: `1px solid ${accent}77`,
                      color: accent,
                      fontFamily: "var(--font-mono)",
                      flexShrink: 0,
                      marginTop: 1,
                    }}
                  >
                    #{entry.number}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        minWidth: 0,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 8.5,
                          fontWeight: 800,
                          color: accent,
                          letterSpacing: "0.04em",
                          flexShrink: 0,
                        }}
                      >
                        {bm.shortLabel}
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: "#F1F5F9",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          flex: 1,
                        }}
                      >
                        {entry.note.title.trim() || "Untitled Note"}
                      </span>
                      {doc.mode !== "world" && (
                        <span
                          style={{
                            fontSize: 9,
                            color: "var(--text-muted)",
                            fontFamily: "var(--font-mono)",
                            flexShrink: 0,
                          }}
                        >
                          {entry.levelCode}
                        </span>
                      )}
                    </div>
                    {(entry.note.body?.trim() || entry.note.readAloud?.trim()) && (
                      <div
                        style={{
                          fontSize: 10,
                          color: "var(--text-muted)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          marginTop: 2,
                        }}
                      >
                        {entry.note.body?.trim() || entry.note.readAloud?.trim()}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="dc-icon-btn"
                    style={{ width: 20, height: 20, flexShrink: 0 }}
                    title="Jump & Open Floating Quick Editor"
                    aria-label={`Edit ${entry.note.title || "DM Note"}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      jumpToNote(entry, true);
                    }}
                  >
                    <Edit3 size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
