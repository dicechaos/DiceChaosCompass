import React, { useEffect, useMemo } from "react";
import { EyeOff, GitBranch, Globe, Lock, MessageSquareText, Tag, X } from "lucide-react";
import {
  getConnectionsNodeRelations,
  getConnectionsTypeColor,
} from "@/engine/wikiLinkSpine";
import { useCampaignSpineStore } from "@/store/campaignSpineStore";
import { useDocumentStore } from "@/store/documentStore";
import { CompassBacklinksPanel, CompassRichLoreView } from "@/ui/common/WikiLinkWidgets";

/**
 * Compact read-only Entity Dossier Popover opened when clicking any imported
 * `DiceChaosConnections` `[[Entity]]` wiki-link pill inside Compass.
 */
export const ConnectionsEntityDossierPopover: React.FC = () => {
  const spine = useCampaignSpineStore((s) => s.connectionsSpine);
  const activeNodeId = useCampaignSpineStore((s) => s.activeDossierNodeId);
  const openDossier = useCampaignSpineStore((s) => s.openConnectionsDossier);
  const dmViewMode = useDocumentStore((s) => s.dmViewMode);

  const node = useMemo(() => {
    if (!spine || !activeNodeId) return null;
    const found = spine.nodes.find((n) => n.id === activeNodeId) ?? null;
    if (!found) return null;
    if (!dmViewMode && found.isHidden) return null;
    return found;
  }, [spine, activeNodeId, dmViewMode]);

  useEffect(() => {
    if (!node) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        openDossier(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [node, openDossier]);

  const relations = useMemo(() => {
    if (!spine || !node) return [];
    return getConnectionsNodeRelations(node.id, spine, dmViewMode);
  }, [spine, node, dmViewMode]);

  if (!spine || !node) return null;

  const accent = getConnectionsTypeColor(
    node.isGroup ? "Group" : node.entityType,
    spine.customEntityTypes,
  );
  const dnd = node.dndFields ?? {};
  const fieldPairs: Array<{ label: string; value: string }> = [
    dnd.ancestry ? { label: "Ancestry", value: dnd.ancestry } : null,
    dnd.classOrRole ? { label: "Role", value: dnd.classOrRole } : null,
    dnd.disposition ? { label: "Disposition", value: dnd.disposition } : null,
    dnd.faction ? { label: "Faction", value: dnd.faction } : null,
    dnd.alignment ? { label: "Alignment", value: dnd.alignment } : null,
    dnd.ac || dnd.hp
      ? { label: "Combat", value: [dnd.ac ? `AC ${dnd.ac}` : "", dnd.hp ? `HP ${dnd.hp}` : ""].filter(Boolean).join(" · ") }
      : null,
    dnd.region ? { label: "Region", value: dnd.region } : null,
    dnd.locationType ? { label: "Type", value: dnd.locationType } : null,
    dnd.dangerTier ? { label: "Danger", value: dnd.dangerTier } : null,
    dnd.rarity ? { label: "Rarity", value: dnd.rarity } : null,
    dnd.holder ? { label: "Holder", value: dnd.holder } : null,
    dnd.influence ? { label: "Influence", value: dnd.influence } : null,
    dnd.headquarters ? { label: "HQ", value: dnd.headquarters } : null,
    dnd.questStatus ? { label: "Status", value: dnd.questStatus } : null,
  ].filter((x): x is { label: string; value: string } => Boolean(x));

  const targetNames = [node.label, ...(node.aliases ?? [])];

  return (
    <div
      role="dialog"
      aria-label={`Connections Entity Dossier: ${node.label}`}
      data-connections-dossier="true"
      style={{
        position: "fixed",
        right: 336,
        top: 64,
        width: 372,
        maxWidth: "calc(100vw - 32px)",
        maxHeight: "calc(100vh - 96px)",
        zIndex: 85,
        borderRadius: 12,
        background: "rgba(13, 16, 24, 0.98)",
        border: `1.5px solid ${accent}AA`,
        boxShadow: "0 22px 54px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255,255,255,0.05) inset",
        backdropFilter: "blur(14px)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "11px 12px",
          borderBottom: "1px solid var(--border-subtle)",
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: `linear-gradient(135deg, ${accent}22, rgba(13, 16, 24, 0.4))`,
        }}
      >
        {node.portrait && (
          <img
            src={node.portrait}
            alt={node.label}
            style={{
              width: 42,
              height: 42,
              borderRadius: 9,
              objectFit: "cover",
              border: `1.5px solid ${accent}88`,
              flexShrink: 0,
            }}
          />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: 9,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                padding: "1px 6px",
                borderRadius: 4,
                background: `${accent}26`,
                color: accent,
                fontFamily: "var(--font-mono)",
              }}
            >
              {node.isGroup ? "Group" : node.entityType}
            </span>
            {node.isHidden && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                  fontSize: 9,
                  fontWeight: 700,
                  color: "#FBBF24",
                }}
              >
                <EyeOff size={10} /> DM Hidden
              </span>
            )}
            <span style={{ fontSize: 9.5, color: "var(--text-muted)" }}>
              Read-Only · {spine.campaignTitle}
            </span>
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: "#F8FAFC",
              marginTop: 2,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {node.label}
          </div>
          {node.aliases && node.aliases.length > 0 && (
            <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 1 }}>
              aka {node.aliases.join(", ")}
            </div>
          )}
        </div>
        <button
          type="button"
          className="dc-icon-btn"
          style={{ width: 24, height: 24, flexShrink: 0 }}
          title="Close Dossier (Esc)"
          aria-label="Close Connections Entity Dossier"
          onClick={() => openDossier(null)}
        >
          <X size={14} />
        </button>
      </div>

      {/* Scrollable Body */}
      <div
        className="dc-scroll"
        style={{
          padding: 12,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {/* Structured D&D Sheet Chips */}
        {fieldPairs.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
            {fieldPairs.map((fp) => (
              <div
                key={fp.label}
                style={{
                  padding: "4px 7px",
                  borderRadius: 6,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ fontSize: 9, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                  {fp.label}
                </div>
                <div style={{ fontSize: 11, color: "#E2E8F0", fontWeight: 600 }}>{fp.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* Tags */}
        {node.tags && node.tags.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {node.tags.map((t) => (
              <span
                key={t}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                  padding: "1px 6px",
                  borderRadius: 999,
                  background: "rgba(148,163,184,0.12)",
                  color: "#CBD5E1",
                  fontSize: 9.5,
                }}
              >
                <Tag size={9} /> {t}
              </span>
            ))}
          </div>
        )}

        {/* Public Lore */}
        {node.publicNotes?.trim() && (
          <div
            style={{
              padding: "8px 9px",
              borderRadius: 7,
              background: "rgba(20, 24, 34, 0.85)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 9.5,
                fontWeight: 800,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                color: "#7DD3FC",
              }}
            >
              <Globe size={10} /> Public Lore
            </span>
            <CompassRichLoreView text={node.publicNotes} />
          </div>
        )}

        {/* Party Notes */}
        {node.partyNotes?.trim() && (
          <div
            style={{
              padding: "8px 9px",
              borderRadius: 7,
              background: "rgba(79, 70, 229, 0.1)",
              border: "1px solid rgba(129, 140, 248, 0.35)",
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 9.5,
                fontWeight: 800,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                color: "#C7D2FE",
              }}
            >
              <MessageSquareText size={10} /> Party Notes
            </span>
            <CompassRichLoreView text={node.partyNotes} />
          </div>
        )}

        {/* DM Secrets (strictly gated by dmViewMode) */}
        {dmViewMode && node.dmNotes?.trim() && (
          <div
            style={{
              padding: "8px 9px",
              borderRadius: 7,
              background: "rgba(245, 158, 11, 0.08)",
              border: "1px solid rgba(245, 158, 11, 0.36)",
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 9.5,
                fontWeight: 800,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                color: "#FCD34D",
              }}
            >
              <Lock size={10} /> DM Secrets
            </span>
            <CompassRichLoreView text={node.dmNotes} />
          </div>
        )}

        {/* Direct Connections Graph Edges */}
        {relations.length > 0 && (
          <div
            style={{
              padding: "7px 8px",
              borderRadius: 7,
              background: "rgba(16, 20, 30, 0.72)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                color: "var(--text-secondary)",
              }}
            >
              <GitBranch size={11} style={{ color: "#38BDF8" }} /> Direct Connections ({relations.length})
            </span>
            {relations.map((rel) => (
              <div
                key={rel.edgeId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 6px",
                  borderRadius: 5,
                  background: "rgba(255,255,255,0.03)",
                  fontSize: 11,
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: rel.color,
                    flexShrink: 0,
                  }}
                />
                <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>
                  {rel.relationLabel}
                </span>
                <span style={{ color: "var(--text-muted)", fontWeight: 700 }}>
                  {rel.directionBadge}
                </span>
                {rel.neighborNodeId ? (
                  <button
                    type="button"
                    onClick={() => openDossier(rel.neighborNodeId!)}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      color: "#7DD3FC",
                      fontWeight: 700,
                      fontSize: 11,
                      cursor: "pointer",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {rel.neighborLabel}
                  </button>
                ) : (
                  <span style={{ color: "#E2E8F0", fontWeight: 600 }}>{rel.neighborLabel}</span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Incoming Backlinks across ALL Compass Maps & Connections */}
        <CompassBacklinksPanel
          targetNames={targetNames}
          excludeEntityId={node.id}
          defaultOpenEmpty
        />
      </div>
    </div>
  );
};
