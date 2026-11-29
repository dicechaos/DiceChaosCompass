import type {
  DcMapDocument,
  DmNoteBadge,
  DmNotePin,
  DmPinDisplayStyle,
  MapLayer,
} from "@/types/map";

export interface DmNoteBadgeMeta {
  badge: DmNoteBadge;
  label: string;
  shortLabel: string;
  defaultColorHex: string;
  hotkey: string;
  description: string;
}

export const DM_NOTE_BADGES: readonly DmNoteBadge[] = [
  "NOTE",
  "TRAP",
  "SECRET",
  "AMBUSH",
  "HAZARD",
  "TREASURE",
  "NPC",
  "LORE",
] as const;

export const DM_NOTE_BADGE_META: Record<DmNoteBadge, DmNoteBadgeMeta> = {
  NOTE: {
    badge: "NOTE",
    label: "Note",
    shortLabel: "NOTE",
    defaultColorHex: "#F59E0B",
    hotkey: "1",
    description: "General GM encounter note, pacing cue, or room key",
  },
  TRAP: {
    badge: "TRAP",
    label: "Trap",
    shortLabel: "TRAP",
    defaultColorHex: "#EF4444",
    hotkey: "2",
    description: "Mechanical or arcane trap, trigger, DC, and damage",
  },
  SECRET: {
    badge: "SECRET",
    label: "Secret",
    shortLabel: "SECRET",
    defaultColorHex: "#A855F7",
    hotkey: "3",
    description: "Hidden door, concealed lever, or Investigation clue",
  },
  AMBUSH: {
    badge: "AMBUSH",
    label: "Ambush",
    shortLabel: "AMBUSH",
    defaultColorHex: "#F97316",
    hotkey: "4",
    description: "Monster placement, surprise trigger, or reinforcements",
  },
  HAZARD: {
    badge: "HAZARD",
    label: "Hazard",
    shortLabel: "HAZARD",
    defaultColorHex: "#10B981",
    hotkey: "5",
    description: "Environmental danger, difficult terrain, or lair effect",
  },
  TREASURE: {
    badge: "TREASURE",
    label: "Treasure",
    shortLabel: "LOOT",
    defaultColorHex: "#EAB308",
    hotkey: "6",
    description: "Loot stash, magic item, key, or quest MacGuffin",
  },
  NPC: {
    badge: "NPC",
    label: "NPC",
    shortLabel: "NPC",
    defaultColorHex: "#38BDF8",
    hotkey: "7",
    description: "Named character, dialogue hook, or faction contact",
  },
  LORE: {
    badge: "LORE",
    label: "Lore",
    shortLabel: "LORE",
    defaultColorHex: "#60A5FA",
    hotkey: "8",
    description: "World history, inscription, or plot revelation",
  },
};

const DEFAULT_BADGE_COLORS = new Set(
  Object.values(DM_NOTE_BADGE_META).map((m) => m.defaultColorHex.toUpperCase()),
);
// Include legacy amber/gold/rose defaults used across older showcase maps so switching badges syncs cleanly
DEFAULT_BADGE_COLORS.add("#E5A93C");
DEFAULT_BADGE_COLORS.add("#F43F5E");

export function getDmNoteBadgeMeta(badge: string | undefined): DmNoteBadgeMeta {
  if (badge && badge in DM_NOTE_BADGE_META) {
    return DM_NOTE_BADGE_META[badge as DmNoteBadge];
  }
  return DM_NOTE_BADGE_META.NOTE;
}

export function isDefaultBadgeColor(hex: string | undefined): boolean {
  if (!hex) return true;
  return DEFAULT_BADGE_COLORS.has(hex.trim().toUpperCase());
}

export function truncateDmNoteTitle(title: string, maxChars = 28): string {
  const clean = title.trim() || "DM Note";
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(4, maxChars - 1)).trimEnd()}…`;
}

export interface DmNoteIndexEntry {
  note: DmNotePin;
  layerId: string;
  layerName: string;
  levelId: string;
  levelCode: string;
  levelName: string;
  layerVisible: boolean;
  layerLocked: boolean;
  /** Global 1-based pin key number across the entire document */
  number: number;
  /** 1-based pin number within its floor */
  floorNumber: number;
}

/**
 * Collects all DM Notes across a document in readable order.
 * If notes specify explicit `pinNumber` values, respects them (filling gaps automatically
 * for unnumbered notes) and orders the directory by encounter number (#1 -> #N) so
 * story-ordered keys (e.g. Act 1 on 2F -> Act 2 on 1F -> Act 3 on B1) flow naturally!
 */
export function collectDocumentDmNotes(
  doc: DcMapDocument,
  opts?: { onlyVisible?: boolean; levelId?: string },
): DmNoteIndexEntry[] {
  const levelMap = new Map(doc.levels.map((lv, idx) => [lv.id, { lv, idx }]));
  const dmLayers: Array<{ layer: MapLayer; levelOrder: number; layerIdx: number }> = [];

  for (let i = 0; i < doc.layers.length; i++) {
    const layer = doc.layers[i];
    if (!layer.dmNotes?.length) continue;
    if (opts?.onlyVisible && !layer.visible) continue;
    if (opts?.levelId && layer.levelId !== opts.levelId) continue;
    const lvEntry = levelMap.get(layer.levelId);
    dmLayers.push({
      layer,
      levelOrder: lvEntry ? lvEntry.lv.elevationFt * 100 + lvEntry.idx : i,
      layerIdx: i,
    });
  }

  dmLayers.sort((a, b) => a.levelOrder - b.levelOrder || a.layerIdx - b.layerIdx);

  // Reserve all valid explicit pin numbers first so auto-assigned notes never collide
  const usedNumbers = new Set<number>();
  let hasAnyExplicitNumber = false;
  for (const { layer } of dmLayers) {
    for (const note of layer.dmNotes ?? []) {
      if (typeof note.pinNumber === "number" && Number.isInteger(note.pinNumber) && note.pinNumber > 0) {
        usedNumbers.add(note.pinNumber);
        hasAnyExplicitNumber = true;
      }
    }
  }

  let nextAuto = 1;
  const allocAutoNumber = () => {
    while (usedNumbers.has(nextAuto)) nextAuto += 1;
    usedNumbers.add(nextAuto);
    return nextAuto++;
  };

  const entries: DmNoteIndexEntry[] = [];
  const floorCounts = new Map<string, number>();

  for (const { layer } of dmLayers) {
    const lv = levelMap.get(layer.levelId)?.lv;
    const levelCode = doc.mode === "world" ? "ATLAS" : (lv?.shortCode ?? "1F");
    const levelName = doc.mode === "world" ? "World Atlas" : (lv?.name ?? "Ground Floor");
    for (const note of layer.dmNotes ?? []) {
      const explicit =
        typeof note.pinNumber === "number" && Number.isInteger(note.pinNumber) && note.pinNumber > 0
          ? note.pinNumber
          : null;
      const number = explicit ?? allocAutoNumber();
      const prevFloor = floorCounts.get(layer.levelId) ?? 0;
      const floorNumber = prevFloor + 1;
      floorCounts.set(layer.levelId, floorNumber);
      entries.push({
        note,
        layerId: layer.id,
        layerName: layer.name,
        levelId: layer.levelId,
        levelCode,
        levelName,
        layerVisible: layer.visible,
        layerLocked: layer.locked,
        number,
        floorNumber,
      });
    }
  }

  if (hasAnyExplicitNumber) {
    entries.sort((a, b) => a.number - b.number);
  }

  return entries;
}

/** Fast lookup map from `note.id` -> deterministic 1-based pin number. */
export function buildDmNoteNumberMap(doc: DcMapDocument): Map<string, number> {
  const map = new Map<string, number>();
  for (const entry of collectDocumentDmNotes(doc)) {
    map.set(entry.note.id, entry.number);
  }
  return map;
}

/**
 * Generates a clean, print/tablet-ready Markdown GM Encounter Key grouped by floor
 * with matching `#1`, `#2`, ... numbers that align 1:1 with Numbered Pin mode & exports.
 */
export function formatDmNotesMarkdownKey(
  doc: DcMapDocument,
  opts?: { levelId?: string; documents?: readonly DcMapDocument[] },
): string {
  const entries = collectDocumentDmNotes(doc, opts);
  const title = doc.meta.title.replace(/\.dcmap$/i, "") || "Untitled Map";
  const lines: string[] = [
    `# DM Encounter Key — ${title}`,
    "",
  ];

  if (entries.length === 0) {
    lines.push("_No DM-only notes pinned on this map yet._");
    return lines.join("\n");
  }

  let currentLevelKey = "";
  for (const e of entries) {
    const levelKey = doc.mode === "world" ? "__world__" : e.levelId;
    if (levelKey !== currentLevelKey) {
      currentLevelKey = levelKey;
      if (doc.mode !== "world") {
        lines.push(`## ${e.levelCode} — ${e.levelName}`, "");
      }
    }
    const meta = getDmNoteBadgeMeta(e.note.badge);
    const coords = `(${e.note.x.toFixed(1)}, ${e.note.y.toFixed(1)})`;
    lines.push(`### #${e.number} [${meta.shortLabel}] ${e.note.title.trim() || "Untitled Note"} \`${coords}\``);
    if (e.note.aliases && e.note.aliases.length > 0) {
      lines.push(`- **Aliases:** ${e.note.aliases.join(", ")}`);
    }
    if (e.note.linkedDocId && opts?.documents) {
      const linked = opts.documents.find((d) => d.id === e.note.linkedDocId);
      if (linked) {
        const cleanLinked = linked.meta.title.replace(/\.dcmap$/i, "").trim();
        if (cleanLinked) {
          lines.push(`- **Linked Map:** [[${cleanLinked}]]`);
        }
      }
    }
    if (e.note.readAloud?.trim()) {
      const quoted = e.note.readAloud
        .trim()
        .split(/\r?\n/)
        .map((ln) => `> ${ln}`)
        .join("\n");
      lines.push("", `> **Read Aloud:**`, quoted);
    }
    if (e.note.body?.trim()) {
      lines.push("", e.note.body.trim());
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}

export interface DmNotePinBounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  anchorX: number;
  anchorY: number;
}

export interface DrawDmNotePinOptions {
  x: number;
  y: number;
  /** Reference scale in pixels (screen-space ~38–48px for crisp live HUD, or ppc for export) */
  scalePx: number;
  style: DmPinDisplayStyle;
  pinNumber?: number;
  selected?: boolean;
  hovered?: boolean;
  isGhost?: boolean;
}

/**
 * Estimates/measures the exact bounding rectangle of a rendered DM Note pin
 * (covering both the exact-tile anchor dot and the elevated pill/medallion)
 * so live canvas hit-testing matches the rendered pixels 1:1.
 */
export function computeDmNotePinBounds(
  note: Pick<DmNotePin, "badge" | "title" | "body" | "readAloud">,
  opts: Pick<DrawDmNotePinOptions, "x" | "y" | "scalePx" | "style" | "pinNumber">,
  measureCtx?: CanvasRenderingContext2D | null,
): DmNotePinBounds {
  const { x, y, scalePx, style } = opts;
  const s = Math.max(24, scalePx);
  const anchorR = Math.max(4, s * 0.11);

  if (style === "icon") {
    const r = Math.max(10, s * 0.25);
    return {
      x0: x - r - 4,
      y0: y - r - 4,
      x1: x + r + 4,
      y1: y + r + 4,
      anchorX: x,
      anchorY: y,
    };
  }

  if (style === "numbered") {
    const r = Math.max(13, s * 0.34);
    const stemH = Math.max(6, s * 0.16);
    const cy = y - stemH - r;
    return {
      x0: x - r - 4,
      y0: cy - r - 4,
      x1: x + r + 4,
      y1: y + anchorR + 3,
      anchorX: x,
      anchorY: y,
    };
  }

  // "pill" style: crisp badge tag + truncated title floating above exact-tile anchor dot
  const meta = getDmNoteBadgeMeta(note.badge);
  const title = truncateDmNoteTitle(note.title, 28);
  const fontPx = Math.max(11, Math.round(s * 0.28));
  const badgeFontPx = Math.max(9, Math.round(fontPx * 0.82));
  const hasDetails = Boolean(note.body?.trim() || note.readAloud?.trim());
  const boxH = Math.max(24, Math.round(fontPx * 2.05));
  const stemH = Math.max(7, Math.round(s * 0.18));

  let badgeTextW = meta.shortLabel.length * badgeFontPx * 0.66;
  let titleTextW = title.length * fontPx * 0.58;
  if (measureCtx) {
    measureCtx.save();
    measureCtx.font = `800 ${badgeFontPx}px Inter, system-ui, sans-serif`;
    badgeTextW = measureCtx.measureText(meta.shortLabel).width;
    measureCtx.font = `600 ${fontPx}px Inter, system-ui, sans-serif`;
    titleTextW = measureCtx.measureText(title).width;
    measureCtx.restore();
  }

  const badgeChipW = badgeTextW + 10;
  const padL = 7;
  const gap = 7;
  const padR = hasDetails ? 18 : 10;
  const boxW = Math.max(74, Math.ceil(padL + badgeChipW + gap + titleTextW + padR));
  const boxTop = y - stemH - boxH;

  return {
    x0: x - boxW / 2 - 2,
    y0: boxTop - 2,
    x1: x + boxW / 2 + 2,
    y1: y + anchorR + 3,
    anchorX: x,
    anchorY: y,
  };
}

/**
 * Unified crisp Canvas2D renderer for DM-Only Secret Notes across:
 * - Live Battlemap & World Atlas screen-space HUD overlay
 * - 4K/8K DM Reference PNG exports
 */
export function drawDmNotePinCanvas(
  ctx: CanvasRenderingContext2D,
  note: Pick<DmNotePin, "badge" | "title" | "body" | "readAloud" | "colorHex">,
  opts: DrawDmNotePinOptions,
): DmNotePinBounds {
  const { x, y, scalePx, style, pinNumber, selected = false, hovered = false, isGhost = false } = opts;
  const s = Math.max(24, scalePx);
  const meta = getDmNoteBadgeMeta(note.badge);
  const accent = note.colorHex || meta.defaultColorHex;
  const anchorR = Math.max(4, s * 0.105);

  ctx.save();
  if (isGhost) {
    ctx.globalAlpha = 0.72;
  }

  // Exact-tile anchor dot (shows the exact 5-ft square / location referenced by the note)
  if (style !== "icon") {
    if (selected || hovered) {
      ctx.beginPath();
      ctx.arc(x, y, anchorR + 4.5, 0, Math.PI * 2);
      ctx.fillStyle = selected ? "rgba(253, 230, 138, 0.30)" : `${accent}36`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, anchorR, 0, Math.PI * 2);
    ctx.fillStyle = "#0F121A";
    ctx.strokeStyle = selected ? "#FDE68A" : accent;
    ctx.lineWidth = Math.max(1.8, s * 0.048);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.8, anchorR * 0.42), 0, Math.PI * 2);
    ctx.fillStyle = selected ? "#FDE68A" : accent;
    ctx.fill();
  }

  if (style === "icon") {
    const r = Math.max(10, s * 0.25);
    if (selected || hovered) {
      ctx.beginPath();
      ctx.arc(x, y, r + 4.5, 0, Math.PI * 2);
      ctx.fillStyle = selected ? "rgba(253, 230, 138, 0.26)" : `${accent}30`;
      ctx.fill();
    }
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = Math.max(6, s * 0.16);
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = selected ? "#FDE68A" : accent;
    ctx.lineWidth = selected ? 2.6 : hovered ? 2.2 : 1.8;
    ctx.stroke();

    const glyph = pinNumber ? String(pinNumber) : meta.shortLabel.slice(0, 1);
    const fontPx = Math.max(10, Math.round(r * 0.95));
    ctx.font = `800 ${fontPx}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = selected ? "#FEF08A" : accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, x, y + 0.5);

    ctx.restore();
    return {
      x0: x - r - 4,
      y0: y - r - 4,
      x1: x + r + 4,
      y1: y + r + 4,
      anchorX: x,
      anchorY: y,
    };
  }

  if (style === "numbered") {
    const r = Math.max(13, s * 0.34);
    const stemH = Math.max(6, s * 0.16);
    const cy = y - stemH - r;

    // Crisp connecting stem from exact tile dot to medallion
    ctx.strokeStyle = selected ? "#FDE68A" : accent;
    ctx.lineWidth = Math.max(1.8, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(x, y - anchorR);
    ctx.lineTo(x, cy + r);
    ctx.stroke();

    if (selected || hovered) {
      ctx.beginPath();
      ctx.arc(x, cy, r + 4.5, 0, Math.PI * 2);
      ctx.fillStyle = selected ? "rgba(253, 230, 138, 0.28)" : `${accent}30`;
      ctx.fill();
    }

    // Medallion shadow + body
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = Math.max(7, s * 0.2);
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(15, 18, 26, 0.95)";
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.strokeStyle = selected ? "#FDE68A" : accent;
    ctx.lineWidth = selected ? 2.8 : hovered ? 2.3 : 2.0;
    ctx.stroke();

    // Inner subtle tint ring
    ctx.beginPath();
    ctx.arc(x, cy, Math.max(4, r - 3), 0, Math.PI * 2);
    ctx.fillStyle = `${accent}24`;
    ctx.fill();

    // Number numeral
    const numText = String(pinNumber ?? "?");
    const fontPx = Math.max(11, Math.round(r * (numText.length >= 2 ? 0.86 : 1.0)));
    ctx.font = `800 ${fontPx}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = "#F8FAFC";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(numText, x, cy + 0.5);

    ctx.restore();
    return {
      x0: x - r - 4,
      y0: cy - r - 4,
      x1: x + r + 4,
      y1: y + anchorR + 3,
      anchorX: x,
      anchorY: y,
    };
  }

  // "pill" style (default)
  const title = truncateDmNoteTitle(note.title, 28);
  const fontPx = Math.max(11, Math.round(s * 0.28));
  const badgeFontPx = Math.max(9, Math.round(fontPx * 0.82));
  const hasDetails = Boolean(note.body?.trim() || note.readAloud?.trim());
  const boxH = Math.max(24, Math.round(fontPx * 2.05));
  const stemH = Math.max(7, Math.round(s * 0.18));

  ctx.font = `800 ${badgeFontPx}px Inter, system-ui, sans-serif`;
  const badgeTextW = ctx.measureText(meta.shortLabel).width;
  ctx.font = `600 ${fontPx}px Inter, system-ui, sans-serif`;
  const titleTextW = ctx.measureText(title).width;

  const badgeChipW = badgeTextW + 10;
  const padL = 7;
  const gap = 7;
  const padR = hasDetails ? 18 : 10;
  const boxW = Math.max(74, Math.ceil(padL + badgeChipW + gap + titleTextW + padR));
  const boxLeft = x - boxW / 2;
  const boxTop = y - stemH - boxH;

  // Stem from exact tile anchor to pill bottom center
  ctx.strokeStyle = selected ? "#FDE68A" : accent;
  ctx.lineWidth = Math.max(1.6, s * 0.042);
  ctx.beginPath();
  ctx.moveTo(x, y - anchorR);
  ctx.lineTo(x, boxTop + boxH);
  ctx.stroke();

  // Selection/hover outer glow
  if (selected || hovered) {
    ctx.strokeStyle = selected ? "rgba(253, 230, 138, 0.35)" : `${accent}44`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(boxLeft - 1, boxTop - 1, boxW + 2, boxH + 2, 7);
    ctx.stroke();
  }

  // Pill background with crisp drop shadow
  ctx.shadowColor = "rgba(0, 0, 0, 0.62)";
  ctx.shadowBlur = Math.max(8, s * 0.22);
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
  ctx.beginPath();
  ctx.roundRect(boxLeft, boxTop, boxW, boxH, 6);
  ctx.fill();
  ctx.shadowColor = "transparent";

  // Border
  ctx.strokeStyle = selected ? "#FDE68A" : hovered ? "#F8FAFC" : accent;
  ctx.lineWidth = selected ? 2.2 : hovered ? 1.8 : 1.4;
  ctx.stroke();

  // Colored badge chip inside pill left
  const chipH = Math.max(14, boxH - 8);
  const chipX = boxLeft + padL;
  const chipY = boxTop + (boxH - chipH) / 2;
  ctx.fillStyle = `${accent}2E`;
  ctx.beginPath();
  ctx.roundRect(chipX, chipY, badgeChipW, chipH, 4);
  ctx.fill();
  ctx.strokeStyle = `${accent}88`;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `800 ${badgeFontPx}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = accent;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(meta.shortLabel, chipX + badgeChipW / 2, chipY + chipH / 2 + 0.5);

  // Title text
  ctx.font = `600 ${fontPx}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = selected ? "#FEF9C3" : "#F1F5F9";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(title, chipX + badgeChipW + gap, boxTop + boxH / 2 + 0.5);

  // Subtle body-content indicator dot on right edge (signals hover-to-read notes inside)
  if (hasDetails) {
    ctx.beginPath();
    ctx.arc(boxLeft + boxW - 9, boxTop + boxH / 2, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = note.readAloud?.trim() ? "#38BDF8" : accent;
    ctx.fill();
  }

  ctx.restore();
  return {
    x0: boxLeft - 2,
    y0: boxTop - 2,
    x1: boxLeft + boxW + 2,
    y1: y + anchorR + 3,
    anchorX: x,
    anchorY: y,
  };
}

