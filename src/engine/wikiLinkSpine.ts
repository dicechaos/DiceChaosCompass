import type {
  ConnectionsCustomEntityType,
  ConnectionsDndFields,
  ConnectionsSpineEdge,
  ConnectionsSpineNode,
  ConnectionsSpineSnapshot,
  DcMapDocument,
  WorldMapData,
} from "@/types/map";

export type SpineTargetKind =
  | "map"
  | "realm"
  | "dm_note"
  | "world_pin"
  | "world_label"
  | "world_region"
  | "connections_node";

export interface SpineTarget {
  /** Unique index key (e.g. `map:doc-1`, `dm_note:doc-1:lyr-1:note-1`, `connections_node:n-1`) */
  key: string;
  kind: SpineTargetKind;
  /** Canonical name inserted by autocomplete and matched first */
  label: string;
  /** Alternate names matched case-insensitively after canonical label */
  aliases: string[];
  /** Compact category pill text shown in autocomplete & pills */
  badge: string;
  /** Accent hex color for badges & link pills */
  colorHex: string;
  /** Optional secondary subtitle (e.g. parent map name or entity archetype) */
  subtitle?: string;
  /** True when hidden from Player View (`!dmViewMode`) */
  dmOnly: boolean;
  // Navigation payload
  docId?: string;
  levelId?: string;
  layerId?: string;
  entityId?: string;
  x?: number;
  y?: number;
  connectionsNode?: ConnectionsSpineNode;
}

export interface CompassWikiIndex {
  targets: SpineTarget[];
  byExactLabel: Map<string, SpineTarget>;
  byExactAlias: Map<string, SpineTarget>;
  byKey: Map<string, SpineTarget>;
}

export interface CompassBacklinkItem {
  sourceKind: "dm_note" | "world_pin" | "connections_node" | "connections_edge";
  docId?: string;
  docTitle?: string;
  layerId?: string;
  levelId?: string;
  entityId: string;
  title: string;
  subtitle?: string;
  noteScope: "Read-Aloud" | "DM Secret" | "Pin Note" | "Connections Lore" | "Party Note" | "Connections DM Secret";
  snippet: string;
  x?: number;
  y?: number;
}

export interface ConnectionsDirectRelation {
  edgeId: string;
  relationLabel: string;
  color: string;
  directionBadge: "→" | "←" | "↔" | "—";
  neighborNodeId?: string;
  neighborLabel: string;
  isHidden: boolean;
}

export function cleanDocumentDisplayTitle(title: string): string {
  return (title || "Untitled Map").replace(/\.dcmap$/i, "").trim() || "Untitled Map";
}

/**
 * Parses `Target` or `Target|Display Text` from inside `[[...]]` tokens.
 * Mirrors `DiceChaosConnections/utils/wikiLinks.ts` 1:1.
 */
export function parseWikiToken(rawInner: string): { targetQuery: string; displayText: string } {
  const pipeIdx = rawInner.indexOf("|");
  if (pipeIdx === -1) {
    const trimmed = rawInner.trim();
    return { targetQuery: trimmed, displayText: trimmed };
  }
  const targetQuery = rawInner.slice(0, pipeIdx).trim();
  const displayText = rawInner.slice(pipeIdx + 1).trim() || targetQuery;
  return { targetQuery, displayText };
}

/** Extracts all raw inner token strings inside `[[...]]` from a text block. */
export function extractWikiTokens(text: string | undefined): Array<{ rawInner: string; targetQuery: string; displayText: string; index: number; length: number }> {
  if (!text) return [];
  const results: Array<{ rawInner: string; targetQuery: string; displayText: string; index: number; length: number }> = [];
  const regex = /\[\[([^\]]+)\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const { targetQuery, displayText } = parseWikiToken(match[1]);
    if (!targetQuery) continue;
    results.push({
      rawInner: match[1],
      targetQuery,
      displayText,
      index: match.index,
      length: match[0].length,
    });
  }
  return results;
}

const CONNECTIONS_TYPE_COLORS: Record<string, string> = {
  PC: "#38BDF8",
  NPC: "#34D399",
  Organization: "#F87171",
  Location: "#F59E0B",
  Item: "#C084FC",
  Event: "#94A3B8",
  Group: "#818CF8",
};

export function getConnectionsTypeColor(
  entityType: string,
  customTypes?: ConnectionsCustomEntityType[],
): string {
  if (CONNECTIONS_TYPE_COLORS[entityType]) return CONNECTIONS_TYPE_COLORS[entityType];
  const custom = customTypes?.find((t) => t.label.toLowerCase() === entityType.toLowerCase());
  if (custom?.color) return custom.color;
  return "#A78BFA";
}

function getAllWorldPlanesForDoc(doc: DcMapDocument): Array<{ levelId: string; world: WorldMapData }> {
  if (doc.mode !== "world") return [];
  const out: Array<{ levelId: string; world: WorldMapData }> = [];
  const seen = new Set<string>();
  if (doc.world) {
    out.push({ levelId: doc.activeLevelId, world: doc.world });
    seen.add(doc.activeLevelId);
  }
  if (doc.worldRealms) {
    for (const [lvId, w] of Object.entries(doc.worldRealms)) {
      if (seen.has(lvId) || !w) continue;
      seen.add(lvId);
      out.push({ levelId: lvId, world: w });
    }
  }
  return out;
}

function getRegionCentroid(polygon: Array<{ x: number; y: number }>): { x: number; y: number } {
  if (polygon.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const p of polygon) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / polygon.length, y: sy / polygon.length };
}

/**
 * Builds the unified workspace `[[Wiki-Link]]` index spanning all open Compass maps,
 * Realms, DM Notes, World Sub-Map Pins, World Labels, Political Regions, and any
 * attached read-only DiceChaosConnections campaign spine.
 */
export function buildCompassWikiIndex(
  documents: readonly DcMapDocument[],
  connectionsSpine: ConnectionsSpineSnapshot | null | undefined,
  opts?: { dmViewMode?: boolean; activeDocId?: string },
): CompassWikiIndex {
  const dmViewMode = opts?.dmViewMode !== false;
  const activeDocId = opts?.activeDocId;
  const targets: SpineTarget[] = [];

  // Put active document first so disambiguation favors the currently viewed map
  const orderedDocs = activeDocId
    ? [
        ...documents.filter((d) => d.id === activeDocId),
        ...documents.filter((d) => d.id !== activeDocId),
      ]
    : [...documents];

  // 1. Maps (World, Region, City, Battlemap)
  for (const doc of orderedDocs) {
    const cleanTitle = cleanDocumentDisplayTitle(doc.meta.title);
    const scale = doc.hierarchy?.scaleKind ?? (doc.mode === "world" ? "world" : "battlemap");
    const badge =
      scale === "world"
        ? "WORLD"
        : scale === "region"
          ? "REGION"
          : scale === "city"
            ? "CITY"
            : "BATTLEMAP";
    const colorHex =
      scale === "world"
        ? "#E5A93C"
        : scale === "region"
          ? "#38BDF8"
          : scale === "city"
            ? "#34D399"
            : "#F59E0B";
    const aliases: string[] = [];
    if (doc.meta.title.trim() && doc.meta.title.trim() !== cleanTitle) {
      aliases.push(doc.meta.title.trim());
    }
    targets.push({
      key: `map:${doc.id}`,
      kind: "map",
      label: cleanTitle,
      aliases,
      badge,
      colorHex,
      subtitle: `${doc.canvas.widthCells}×${doc.canvas.heightCells} ${doc.mode === "world" ? "Atlas" : "Battlemap"}`,
      dmOnly: false,
      docId: doc.id,
    });
  }

  // 2. Imported DiceChaosConnections Entities (higher priority than generic map labels for named NPCs/factions/items)
  if (connectionsSpine) {
    for (const node of connectionsSpine.nodes) {
      const cleanLabel = (node.label || "").trim();
      if (!cleanLabel) continue;
      if (!dmViewMode && node.isHidden) continue;
      targets.push({
        key: `connections_node:${node.id}`,
        kind: "connections_node",
        label: cleanLabel,
        aliases: (node.aliases ?? []).map((a) => a.trim()).filter(Boolean),
        badge: node.isGroup ? "GROUP" : (node.entityType || "ENTITY").toUpperCase(),
        colorHex: getConnectionsTypeColor(
          node.isGroup ? "Group" : node.entityType,
          connectionsSpine.customEntityTypes,
        ),
        subtitle: `Connections · ${connectionsSpine.campaignTitle || "Campaign"}`,
        dmOnly: Boolean(node.isHidden),
        entityId: node.id,
        connectionsNode: node,
      });
    }
  }

  // 3. DM Notes across all open documents
  for (const doc of orderedDocs) {
    const docTitle = cleanDocumentDisplayTitle(doc.meta.title);
    for (const lyr of doc.layers) {
      if (!lyr.dmNotes?.length) continue;
      for (const note of lyr.dmNotes) {
        const cleanTitle = (note.title || "").trim();
        if (!cleanTitle) continue;
        const isSecret = !note.revealedToPlayers;
        if (!dmViewMode && isSecret) continue;
        targets.push({
          key: `dm_note:${doc.id}:${lyr.id}:${note.id}`,
          kind: "dm_note",
          label: cleanTitle,
          aliases: (note.aliases ?? []).map((a) => a.trim()).filter(Boolean),
          badge: note.badge || "NOTE",
          colorHex: note.colorHex || "#F59E0B",
          subtitle: docTitle,
          dmOnly: isSecret,
          docId: doc.id,
          levelId: lyr.levelId,
          layerId: lyr.id,
          entityId: note.id,
          x: note.x,
          y: note.y,
        });
      }
    }
  }

  // 4. World Realms, Sub-Map Pins, Political Regions, and World Labels
  for (const doc of orderedDocs) {
    if (doc.mode !== "world") continue;
    const docTitle = cleanDocumentDisplayTitle(doc.meta.title);

    for (const lv of doc.levels) {
      const cleanName = (lv.name || "").trim();
      if (!cleanName) continue;
      const aliases = lv.shortCode && lv.shortCode.toLowerCase() !== cleanName.toLowerCase()
        ? [`${docTitle} (${lv.shortCode})`]
        : [];
      targets.push({
        key: `realm:${doc.id}:${lv.id}`,
        kind: "realm",
        label: cleanName,
        aliases,
        badge: lv.shortCode || "RLM",
        colorHex: lv.accentColorHex || "#E5A93C",
        subtitle: `Realm · ${docTitle}`,
        dmOnly: false,
        docId: doc.id,
        levelId: lv.id,
      });
    }

    for (const { levelId, world } of getAllWorldPlanesForDoc(doc)) {
      if (dmViewMode) {
        for (const pin of world.subMapPins) {
          const cleanLabel = (pin.label || "").trim();
          if (!cleanLabel) continue;
          targets.push({
            key: `world_pin:${doc.id}:${levelId}:${pin.id}`,
            kind: "world_pin",
            label: cleanLabel,
            aliases: (pin.aliases ?? []).map((a) => a.trim()).filter(Boolean),
            badge:
              pin.targetKind === "battlemap"
                ? "BATTLEMAP PIN"
                : pin.targetKind === "world_city"
                  ? "CITY PIN"
                  : "REGION PIN",
            colorHex: pin.colorHex || "#38BDF8",
            subtitle: docTitle,
            dmOnly: true,
            docId: doc.id,
            levelId: pin.levelId ?? levelId,
            entityId: pin.id,
            x: pin.x,
            y: pin.y,
          });
        }
      }

      for (const reg of world.regions) {
        const cleanName = (reg.name || "").trim();
        if (!cleanName) continue;
        const c = getRegionCentroid(reg.polygon);
        targets.push({
          key: `world_region:${doc.id}:${levelId}:${reg.id}`,
          kind: "world_region",
          label: cleanName,
          aliases: [],
          badge: "TERRITORY",
          colorHex: reg.borderColorHex || reg.fillColorHex || "#60A5FA",
          subtitle: docTitle,
          dmOnly: false,
          docId: doc.id,
          levelId,
          entityId: reg.id,
          x: c.x,
          y: c.y,
        });
      }

      for (const lbl of world.labels) {
        const cleanText = (lbl.text || "").replace(/\s+/g, " ").trim();
        if (!cleanText || cleanText.length < 2) continue;
        if (!dmViewMode && lbl.dmOnly) continue;
        targets.push({
          key: `world_label:${doc.id}:${levelId}:${lbl.id}`,
          kind: "world_label",
          label: cleanText,
          aliases: [],
          badge: "PLACE",
          colorHex: "#60A5FA",
          subtitle: docTitle,
          dmOnly: Boolean(lbl.dmOnly),
          docId: doc.id,
          levelId,
          entityId: lbl.id,
          x: lbl.x,
          y: lbl.y,
        });
      }
    }
  }

  const byExactLabel = new Map<string, SpineTarget>();
  const byExactAlias = new Map<string, SpineTarget>();
  const byKey = new Map<string, SpineTarget>();

  for (const t of targets) {
    byKey.set(t.key, t);
    const normLabel = t.label.trim().toLowerCase();
    if (normLabel && !byExactLabel.has(normLabel)) {
      byExactLabel.set(normLabel, t);
    }
    for (const alias of t.aliases) {
      const normAlias = alias.trim().toLowerCase();
      if (normAlias && !byExactAlias.has(normAlias)) {
        byExactAlias.set(normAlias, t);
      }
    }
  }

  return { targets, byExactLabel, byExactAlias, byKey };
}

/**
 * Resolves a `[[Target]]` or `[[Target|Display]]` token against the unified Compass + Connections index.
 * Strictly enforces Player View (`dmViewMode === false`): hidden targets resolve to `target: null`.
 */
export function resolveWikiTarget(
  rawInner: string,
  index: CompassWikiIndex,
  opts?: { dmViewMode?: boolean },
): { target: SpineTarget | null; displayText: string; targetQuery: string } {
  const dmViewMode = opts?.dmViewMode !== false;
  const { targetQuery, displayText } = parseWikiToken(rawInner);
  const q = targetQuery.toLowerCase();
  if (!q) return { target: null, displayText, targetQuery };

  const matched = index.byExactLabel.get(q) ?? index.byExactAlias.get(q) ?? null;
  if (!matched) {
    return { target: null, displayText, targetQuery };
  }
  if (!dmViewMode && matched.dmOnly) {
    return { target: null, displayText, targetQuery };
  }
  return { target: matched, displayText, targetQuery };
}

/** Ranked autocomplete search for `[[` triggers matching label and aliases. */
export function searchWikiCandidates(
  index: CompassWikiIndex,
  query: string,
  limit = 10,
): Array<{ target: SpineTarget; matchedAlias?: string }> {
  const q = query.trim().toLowerCase();
  const scored: Array<{ target: SpineTarget; matchedAlias?: string; score: number }> = [];
  const seenLabels = new Set<string>();

  const kindBoost: Record<SpineTargetKind, number> = {
    map: 50,
    connections_node: 44,
    dm_note: 40,
    world_pin: 36,
    realm: 32,
    world_region: 24,
    world_label: 16,
  };

  for (const target of index.targets) {
    const labelLow = target.label.toLowerCase();
    let score = 0;
    let matchedAlias: string | undefined;

    if (!q) {
      score = kindBoost[target.kind];
    } else if (labelLow === q) {
      score = 200 + kindBoost[target.kind];
    } else if (labelLow.startsWith(q)) {
      score = 140 + kindBoost[target.kind];
    } else if (labelLow.includes(q)) {
      score = 90 + kindBoost[target.kind];
    } else {
      const alias = target.aliases.find((a) => a.toLowerCase().includes(q));
      if (!alias) continue;
      matchedAlias = alias;
      score = (alias.toLowerCase().startsWith(q) ? 115 : 70) + kindBoost[target.kind];
    }

    // Deduplicate identical label+kind entries (e.g. repeated map labels)
    const dedupKey = `${target.kind}:${labelLow}:${target.docId ?? ""}`;
    if (seenLabels.has(dedupKey)) continue;
    seenLabels.add(dedupKey);

    scored.push({ target, matchedAlias, score });
  }

  scored.sort((a, b) => b.score - a.score || a.target.label.localeCompare(b.target.label));
  return scored.slice(0, limit).map(({ target, matchedAlias }) => ({ target, matchedAlias }));
}

/**
 * Rewrites `[[OldName]]` → `[[NewName]]` and `[[OldName|Custom]]` → `[[NewName|Custom]]`
 * across any note string when a linked entity is renamed.
 * Mirrors `DiceChaosConnections/utils/wikiLinks.ts` 1:1.
 */
export function rewriteWikiLinksInText(
  text: string | undefined,
  oldLabel: string,
  newLabel: string,
): string | undefined {
  if (!text) return text;
  const oldNorm = oldLabel.trim().toLowerCase();
  const nextClean = newLabel.trim();
  if (!oldNorm || !nextClean || oldNorm === nextClean.toLowerCase()) return text;

  return text.replace(/\[\[([^\]]+)\]\]/g, (full, inner: string) => {
    const pipeIdx = inner.indexOf("|");
    if (pipeIdx === -1) {
      if (inner.trim().toLowerCase() === oldNorm) {
        return `[[${nextClean}]]`;
      }
      return full;
    }
    const targetPart = inner.slice(0, pipeIdx).trim();
    const displayPart = inner.slice(pipeIdx + 1);
    if (targetPart.toLowerCase() === oldNorm) {
      return `[[${nextClean}|${displayPart}]]`;
    }
    return full;
  });
}

/**
 * Refactors `[[OldName]]` → `[[NewName]]` across all DM Notes (`body`, `readAloud`) and
 * World Sub-Map Pins (`notes`) across all open Compass documents, preserving object identity
 * on untouched documents/layers.
 */
export function refactorCompassWikiLinks(
  documents: DcMapDocument[],
  oldLabel: string,
  newLabel: string,
): { documents: DcMapDocument[]; updatedFieldCount: number } {
  const oldNorm = oldLabel.trim().toLowerCase();
  const nextClean = newLabel.trim();
  if (!oldNorm || !nextClean || oldNorm === nextClean.toLowerCase()) {
    return { documents, updatedFieldCount: 0 };
  }

  let updatedFieldCount = 0;
  let anyDocChanged = false;

  const rewritePins = (pins: WorldMapData["subMapPins"]) => {
    let pinsChanged = false;
    const nextPins = pins.map((pin) => {
      if (!pin.notes) return pin;
      const nextNotes = rewriteWikiLinksInText(pin.notes, oldLabel, nextClean);
      if (nextNotes === pin.notes) return pin;
      pinsChanged = true;
      updatedFieldCount++;
      return { ...pin, notes: nextNotes };
    });
    return pinsChanged ? nextPins : pins;
  };

  const nextDocs = documents.map((doc) => {
    let docChanged = false;

    const nextLayers = doc.layers.map((lyr) => {
      if (!lyr.dmNotes?.length) return lyr;
      let notesChanged = false;
      const nextNotes = lyr.dmNotes.map((note) => {
        const nextBody = rewriteWikiLinksInText(note.body, oldLabel, nextClean) ?? note.body;
        const nextRead = rewriteWikiLinksInText(note.readAloud, oldLabel, nextClean);
        if (nextBody === note.body && nextRead === note.readAloud) return note;
        notesChanged = true;
        if (nextBody !== note.body) updatedFieldCount++;
        if (nextRead !== note.readAloud) updatedFieldCount++;
        return {
          ...note,
          body: nextBody,
          ...(nextRead !== undefined ? { readAloud: nextRead } : {}),
        };
      });
      if (!notesChanged) return lyr;
      docChanged = true;
      return { ...lyr, dmNotes: nextNotes };
    });

    let nextWorld = doc.world;
    if (doc.world?.subMapPins.length) {
      const nextPins = rewritePins(doc.world.subMapPins);
      if (nextPins !== doc.world.subMapPins) {
        docChanged = true;
        nextWorld = { ...doc.world, subMapPins: nextPins };
      }
    }

    let nextRealms = doc.worldRealms;
    if (doc.worldRealms) {
      let realmsChanged = false;
      const updatedRealms: Record<string, WorldMapData> = {};
      for (const [lvId, w] of Object.entries(doc.worldRealms)) {
        if (lvId === doc.activeLevelId && nextWorld && nextWorld !== doc.world) {
          updatedRealms[lvId] = nextWorld;
          realmsChanged = true;
          continue;
        }
        if (w?.subMapPins.length) {
          const nextPins = rewritePins(w.subMapPins);
          if (nextPins !== w.subMapPins) {
            updatedRealms[lvId] = { ...w, subMapPins: nextPins };
            realmsChanged = true;
            continue;
          }
        }
        updatedRealms[lvId] = w;
      }
      if (realmsChanged) {
        docChanged = true;
        nextRealms = updatedRealms;
      }
    }

    if (!docChanged) return doc;
    anyDocChanged = true;
    return {
      ...doc,
      layers: nextLayers,
      ...(nextWorld !== doc.world ? { world: nextWorld } : {}),
      ...(nextRealms !== doc.worldRealms ? { worldRealms: nextRealms } : {}),
    };
  });

  return { documents: anyDocChanged ? nextDocs : documents, updatedFieldCount };
}

function buildSnippet(text: string, matchIndex: number, matchLen: number): string {
  const clean = text.replace(/\s+/g, " ");
  const start = Math.max(0, matchIndex - 36);
  const end = Math.min(clean.length, matchIndex + matchLen + 44);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

/**
 * Computes all incoming `[[Wiki-Link]]` backlinks referencing `targetNames` across every open
 * Compass map (DM Notes + World Sub-Map Pins) and imported DiceChaosConnections entities.
 * Strictly honors `dmViewMode` so zero DM secrets leak into Player View.
 */
export function computeCompassBacklinks(
  targetNames: readonly string[],
  documents: readonly DcMapDocument[],
  connectionsSpine: ConnectionsSpineSnapshot | null | undefined,
  opts?: { dmViewMode?: boolean; excludeEntityId?: string },
): CompassBacklinkItem[] {
  const dmViewMode = opts?.dmViewMode !== false;
  const matchNames = new Set(
    targetNames.map((s) => (s || "").trim().toLowerCase()).filter(Boolean),
  );
  if (matchNames.size === 0) return [];

  const backlinks: CompassBacklinkItem[] = [];

  const scanText = (
    text: string | undefined,
    noteScope: CompassBacklinkItem["noteScope"],
    meta: Omit<CompassBacklinkItem, "noteScope" | "snippet">,
  ) => {
    if (!text || !text.trim()) return;
    const tokens = extractWikiTokens(text);
    for (const tok of tokens) {
      if (matchNames.has(tok.targetQuery.toLowerCase())) {
        backlinks.push({
          ...meta,
          noteScope,
          snippet: buildSnippet(text, tok.index, tok.length),
        });
        return; // One clean backlink per field per item
      }
    }
  };

  for (const doc of documents) {
    const docTitle = cleanDocumentDisplayTitle(doc.meta.title);

    for (const lyr of doc.layers) {
      if (!lyr.dmNotes?.length) continue;
      for (const note of lyr.dmNotes) {
        if (opts?.excludeEntityId && note.id === opts.excludeEntityId) continue;
        if (!dmViewMode && !note.revealedToPlayers) continue;
        const meta = {
          sourceKind: "dm_note" as const,
          docId: doc.id,
          docTitle,
          layerId: lyr.id,
          levelId: lyr.levelId,
          entityId: note.id,
          title: note.title.trim() || "Untitled Note",
          subtitle: `${docTitle} · ${note.badge}`,
          x: note.x,
          y: note.y,
        };
        scanText(note.readAloud, "Read-Aloud", meta);
        if (dmViewMode) {
          scanText(note.body, "DM Secret", meta);
        }
      }
    }

    if (dmViewMode && doc.mode === "world") {
      for (const { levelId, world } of getAllWorldPlanesForDoc(doc)) {
        for (const pin of world.subMapPins) {
          if (opts?.excludeEntityId && pin.id === opts.excludeEntityId) continue;
          if (!pin.notes?.trim()) continue;
          scanText(pin.notes, "Pin Note", {
            sourceKind: "world_pin",
            docId: doc.id,
            docTitle,
            levelId: pin.levelId ?? levelId,
            entityId: pin.id,
            title: pin.label || "Sub-Map Pin",
            subtitle: `${docTitle} · Sub-Map Pin`,
            x: pin.x,
            y: pin.y,
          });
        }
      }
    }
  }

  if (connectionsSpine) {
    const visibleNodes = dmViewMode
      ? connectionsSpine.nodes
      : connectionsSpine.nodes.filter((n) => !n.isHidden);
    const nodeById = new Map(visibleNodes.map((n) => [n.id, n]));

    for (const n of visibleNodes) {
      if (opts?.excludeEntityId && n.id === opts.excludeEntityId) continue;
      const meta = {
        sourceKind: "connections_node" as const,
        entityId: n.id,
        title: n.label || "Unnamed Entity",
        subtitle: `Connections · ${n.isGroup ? "Group" : n.entityType}`,
      };
      scanText(n.publicNotes, "Connections Lore", meta);
      scanText(n.partyNotes, "Party Note", meta);
      if (dmViewMode) {
        scanText(n.dmNotes, "Connections DM Secret", meta);
      }
    }

    for (const e of connectionsSpine.edges) {
      if (!dmViewMode && e.isHidden) continue;
      const s = nodeById.get(e.source);
      const t = nodeById.get(e.target);
      if (!s || !t) continue;
      const meta = {
        sourceKind: "connections_edge" as const,
        entityId: e.id,
        title: e.label || e.preset || "Connection",
        subtitle: `${s.label} → ${t.label}`,
      };
      scanText(e.publicNotes, "Connections Lore", meta);
      scanText(e.partyNotes, "Party Note", meta);
      if (dmViewMode) {
        scanText(e.dmNotes, "Connections DM Secret", meta);
      }
    }
  }

  return backlinks;
}

/** Computes direct graph relationships for an imported DiceChaosConnections entity node. */
export function getConnectionsNodeRelations(
  nodeId: string,
  spine: ConnectionsSpineSnapshot,
  dmViewMode: boolean,
): ConnectionsDirectRelation[] {
  const visibleNodes = dmViewMode ? spine.nodes : spine.nodes.filter((n) => !n.isHidden);
  const nodeById = new Map(visibleNodes.map((n) => [n.id, n]));
  const out: ConnectionsDirectRelation[] = [];

  for (const edge of spine.edges) {
    if (!dmViewMode && edge.isHidden) continue;
    const isSource = edge.source === nodeId;
    const isTarget = edge.target === nodeId;
    if (!isSource && !isTarget) continue;

    const otherId = isSource ? edge.target : edge.source;
    const otherNode = nodeById.get(otherId);
    if (!otherNode) continue;

    const dir = edge.direction || "none";
    let directionBadge: "→" | "←" | "↔" | "—" = "—";
    if (dir === "bidirectional") directionBadge = "↔";
    else if (dir === "forward") directionBadge = isSource ? "→" : "←";
    else if (dir === "reverse") directionBadge = isSource ? "←" : "→";

    out.push({
      edgeId: edge.id,
      relationLabel: edge.label || edge.preset || "Connected",
      color: edge.color || "#94A3B8",
      directionBadge,
      neighborNodeId: otherNode.id,
      neighborLabel: otherNode.label || "Unnamed Entity",
      isHidden: Boolean(edge.isHidden),
    });
  }

  return out;
}

/**
 * Parses and sanitizes a DiceChaosConnections `CampaignFileV2` (or legacy v1) JSON payload
 * into a compact, read-only `ConnectionsSpineSnapshot` for Workspace-level `[[Wiki-Links]]`.
 */
export function parseConnectionsCampaignJson(
  rawText: string,
  fileName: string,
): { snapshot: ConnectionsSpineSnapshot | null; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { snapshot: null, error: "File is not valid JSON." };
  }
  if (!parsed || typeof parsed !== "object") {
    return { snapshot: null, error: "Expected a DiceChaosConnections campaign JSON object." };
  }
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.nodes)) {
    return {
      snapshot: null,
      error: "Missing `nodes` array — select a DiceChaosConnections (.dcc / .json) campaign export.",
    };
  }

  const nodes: ConnectionsSpineNode[] = [];
  for (const rawNode of obj.nodes) {
    if (!rawNode || typeof rawNode !== "object") continue;
    const rn = rawNode as Record<string, unknown>;
    const id = typeof rn.id === "string" ? rn.id.trim() : "";
    const data = (rn.data && typeof rn.data === "object" ? rn.data : rn) as Record<string, unknown>;
    const label = typeof data.label === "string" ? data.label.trim() : "";
    if (!id || !label) continue;

    const isGroup = rn.type === "groupRegion" || Boolean(data.isGroup);
    const publicNotes =
      typeof data.publicNotes === "string"
        ? data.publicNotes
        : typeof data.description === "string"
          ? data.description
          : undefined;
    const partyNotes = typeof data.partyNotes === "string" ? data.partyNotes : undefined;
    const dmNotes = typeof data.dmNotes === "string" ? data.dmNotes : undefined;
    const aliases = Array.isArray(data.aliases)
      ? data.aliases.filter((a): a is string => typeof a === "string" && a.trim().length > 0).map((a) => a.trim())
      : undefined;
    const tags = Array.isArray(data.tags)
      ? data.tags.filter((t): t is string => typeof t === "string" && t.trim().length > 0).map((t) => t.trim())
      : undefined;

    nodes.push({
      id,
      label,
      entityType: typeof data.entityType === "string" && data.entityType.trim() ? data.entityType.trim() : isGroup ? "Group" : "NPC",
      ...(isGroup ? { isGroup: true } : {}),
      ...(publicNotes ? { publicNotes } : {}),
      ...(partyNotes ? { partyNotes } : {}),
      ...(dmNotes ? { dmNotes } : {}),
      ...(aliases?.length ? { aliases } : {}),
      ...(tags?.length ? { tags } : {}),
      ...(typeof data.stats === "string" && data.stats.trim() ? { stats: data.stats } : {}),
      ...(typeof data.portrait === "string" && data.portrait.trim() ? { portrait: data.portrait } : {}),
      ...(data.isHidden ? { isHidden: true } : {}),
      ...(data.dndFields && typeof data.dndFields === "object"
        ? { dndFields: data.dndFields as ConnectionsDndFields }
        : {}),
    });
  }

  const edges: ConnectionsSpineEdge[] = [];
  if (Array.isArray(obj.edges)) {
    for (const rawEdge of obj.edges) {
      if (!rawEdge || typeof rawEdge !== "object") continue;
      const re = rawEdge as Record<string, unknown>;
      const id = typeof re.id === "string" ? re.id.trim() : "";
      const source = typeof re.source === "string" ? re.source.trim() : "";
      const target = typeof re.target === "string" ? re.target.trim() : "";
      if (!id || !source || !target) continue;
      const data = (re.data && typeof re.data === "object" ? re.data : {}) as Record<string, unknown>;
      const dir =
        data.direction === "forward" ||
        data.direction === "reverse" ||
        data.direction === "bidirectional" ||
        data.direction === "none"
          ? data.direction
          : "none";
      edges.push({
        id,
        source,
        target,
        ...(typeof data.label === "string" && data.label.trim() ? { label: data.label.trim() } : {}),
        ...(typeof data.preset === "string" && data.preset.trim() ? { preset: data.preset.trim() } : {}),
        ...(typeof data.color === "string" && data.color.trim() ? { color: data.color.trim() } : {}),
        direction: dir,
        ...(typeof data.publicNotes === "string" && data.publicNotes.trim() ? { publicNotes: data.publicNotes } : {}),
        ...(typeof data.partyNotes === "string" && data.partyNotes.trim() ? { partyNotes: data.partyNotes } : {}),
        ...(typeof data.dmNotes === "string" && data.dmNotes.trim() ? { dmNotes: data.dmNotes } : {}),
        ...(data.isHidden ? { isHidden: true } : {}),
      });
    }
  }

  const customEntityTypes: ConnectionsCustomEntityType[] = [];
  if (Array.isArray(obj.customEntityTypes)) {
    for (const ct of obj.customEntityTypes) {
      if (!ct || typeof ct !== "object") continue;
      const c = ct as Record<string, unknown>;
      if (typeof c.label !== "string" || !c.label.trim()) continue;
      customEntityTypes.push({
        label: c.label.trim(),
        color: typeof c.color === "string" && c.color.trim() ? c.color.trim() : "#A78BFA",
        ...(typeof c.icon === "string" ? { icon: c.icon } : {}),
        ...(c.archetype === "character" ||
        c.archetype === "location" ||
        c.archetype === "item" ||
        c.archetype === "organization" ||
        c.archetype === "event"
          ? { archetype: c.archetype }
          : {}),
      });
    }
  }

  const fallbackTitle = fileName.replace(/\.(dcc|json)$/i, "").trim() || "Campaign";
  const snapshot: ConnectionsSpineSnapshot = {
    version: typeof obj.version === "number" ? obj.version : 2,
    campaignTitle:
      typeof obj.campaignTitle === "string" && obj.campaignTitle.trim()
        ? obj.campaignTitle.trim()
        : fallbackTitle,
    fileName,
    importedAt: new Date().toISOString(),
    nodes,
    edges,
    customEntityTypes,
  };

  return { snapshot };
}
