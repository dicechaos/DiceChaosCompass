import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpLeft,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Focus,
  GitBranch,
  Globe,
  Layers,
  Link2,
  Map as MapIcon,
  Plus,
  Search,
  Swords,
  Unlink,
  X,
} from "lucide-react";
import {
  GHOST_TINT_PRESETS,
  getOnionSkinDirection,
  getOnionSkinReferenceLevel,
  resolveGhostTintHex,
  summarizeLevel,
  type GhostLabelDensity,
} from "@/engine/layerMeta";
import {
  buildRealmHierarchyBuckets,
  getDocumentBreadcrumbChain,
  getEffectiveMapScale,
  getMapScaleMeta,
  wouldCreateHierarchyCycle,
  type HierarchyTreeNode,
} from "@/engine/mapHierarchy";
import { cleanDocumentDisplayTitle } from "@/engine/wikiLinkSpine";
import { summarizeLevelImpact } from "@/engine/destructiveImpact";
import { requestConfirm } from "@/store/confirmStore";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";
import type { ContextMenuEntry } from "@/ui/common/ContextMenu";
import type { MapLevel } from "@/types/map";

const RAIL_COLLAPSED_KEY = "dc-elevation-rail-collapsed";

const REALM_ACCENT_SWATCHES = [
  { hex: "#E5A93C", label: "Atlas Gold" },
  { hex: "#38BDF8", label: "Celestial Sky" },
  { hex: "#A78BFA", label: "Underdark Violet" },
  { hex: "#34D399", label: "Fey Emerald" },
  { hex: "#F472B6", label: "Astral Rose" },
  { hex: "#FB7185", label: "Abyssal Ember" },
];

function loadRailCollapsed(): boolean {
  try {
    return localStorage.getItem(RAIL_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (full.length !== 6) return `rgba(229, 169, 60, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return `rgba(229, 169, 60, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getLevelAccent(lv: MapLevel, isWorld: boolean) {
  if (isWorld && lv.accentColorHex) {
    return {
      fg: lv.accentColorHex,
      bg: hexToRgba(lv.accentColorHex, 0.2),
      border: hexToRgba(lv.accentColorHex, 0.78),
    };
  }
  const kind = lv.kind;
  if (kind === "sky") {
    return { fg: "#38BDF8", bg: "rgba(56, 189, 248, 0.22)", border: "rgba(56, 189, 248, 0.85)" };
  }
  if (kind === "roof") {
    return { fg: "#C4B5FD", bg: "rgba(139, 92, 246, 0.22)", border: "rgba(139, 92, 246, 0.72)" };
  }
  if (kind === "upper") {
    return { fg: "#22D3EE", bg: "rgba(34, 211, 238, 0.18)", border: "rgba(34, 211, 238, 0.72)" };
  }
  if (kind === "underground") {
    return { fg: "#818CF8", bg: "rgba(99, 102, 241, 0.22)", border: "rgba(129, 140, 248, 0.72)" };
  }
  return { fg: "#E5A93C", bg: "rgba(229, 169, 60, 0.2)", border: "rgba(229, 169, 60, 0.78)" };
}

function formatElev(ft: number): string {
  return ft > 0 ? `+${ft}ft` : `${ft}ft`;
}

function deriveRealmBadge(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "RLM";
  if (words.length >= 2) {
    return words
      .slice(0, 3)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 5);
  }
  return words[0].slice(0, 3).toUpperCase();
}

function compactRealmSublabel(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "Realm";
  const words = trimmed.split(/\s+/);
  const candidate = words.length > 1 && words[0].toLowerCase() === "world" ? words[1] : words[0];
  return candidate.length > 7 ? `${candidate.slice(0, 6)}…` : candidate;
}

interface ElevationRailProps {
  onOpenContextMenu: (
    x: number,
    y: number,
    ariaLabel: string,
    entries: ContextMenuEntry[],
  ) => void;
}

export const ElevationRail: React.FC<ElevationRailProps> = React.memo(({ onOpenContextMenu }) => {
  const documents = useDocumentStore((s) => s.documents);
  const activeDocId = useDocumentStore((s) => s.activeDocId);
  const doc = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? documents[0],
    [documents, activeDocId],
  );
  const showOnionSkin = useDocumentStore((s) => s.showOnionSkin);
  const ghostOptions = useDocumentStore((s) => s.ghostOptions);
  const isolateActiveFloor = useDocumentStore((s) => s.isolateActiveFloor);
  const lockLowerFloors = useDocumentStore((s) => s.lockLowerFloors);

  const isWorld = doc.mode === "world";

  const [collapsed, setCollapsed] = useState<boolean>(loadRailCollapsed);
  const [hierarchyOpen, setHierarchyOpen] = useState<boolean>(false);
  const [linkingRealmId, setLinkingRealmId] = useState<string | null>(null);
  const [linkSearchQuery, setLinkSearchQuery] = useState("");
  const [editingLevelId, setEditingLevelId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftCode, setDraftCode] = useState("");
  const [draftElev, setDraftElev] = useState("0");
  const [draftAccent, setDraftAccent] = useState("#E5A93C");
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [creatingRealm, setCreatingRealm] = useState(false);
  const [newRealmName, setNewRealmName] = useState("");
  const [newRealmCode, setNewRealmCode] = useState("");
  const [newRealmCodeTouched, setNewRealmCodeTouched] = useState(false);
  const [newRealmPlacement, setNewRealmPlacement] = useState<"above" | "below">("below");
  const [newRealmAccent, setNewRealmAccent] = useState("#A78BFA");
  const [newRealmCloneCoast, setNewRealmCloneCoast] = useState(false);
  const newRealmInputRef = useRef<HTMLInputElement | null>(null);

  const sortedLevels = useMemo(
    () => sortLevelsTopDown(doc.levels, doc.mode),
    [doc.levels, doc.mode],
  );
  const activeLevel = useMemo(
    () => doc.levels.find((lv) => lv.id === doc.activeLevelId) ?? sortedLevels[0],
    [doc.levels, doc.activeLevelId, sortedLevels],
  );

  const summariesByLevel = useMemo(() => {
    const map = new Map<string, ReturnType<typeof summarizeLevel>>();
    for (const lv of doc.levels) {
      map.set(lv.id, summarizeLevel(doc, lv.id));
    }
    return map;
  }, [doc]);

  const onionRef = useMemo(
    () => getOnionSkinReferenceLevel(doc, ghostOptions.targetLevelId),
    [doc, ghostOptions.targetLevelId],
  );
  const onionDir = useMemo(
    () => (activeLevel && onionRef ? getOnionSkinDirection(activeLevel, onionRef) : null),
    [activeLevel, onionRef],
  );
  const ghostTintHex = useMemo(
    () => resolveGhostTintHex(ghostOptions.tint, onionRef, isWorld),
    [ghostOptions.tint, onionRef, isWorld],
  );

  const realmBuckets = useMemo(
    () => (isWorld ? buildRealmHierarchyBuckets(documents, doc) : []),
    [isWorld, documents, doc],
  );
  const realmDescendantCountById = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of realmBuckets) {
      map.set(b.levelId, b.totalDescendants);
    }
    return map;
  }, [realmBuckets]);
  const totalWorldLinkedChildren = useMemo(
    () => realmBuckets.reduce((sum, b) => sum + b.totalDescendants, 0),
    [realmBuckets],
  );
  const breadcrumbChain = useMemo(
    () => getDocumentBreadcrumbChain(documents, doc.id),
    [documents, doc.id],
  );
  const immediateParentCrumb =
    breadcrumbChain.length > 1 ? breadcrumbChain[breadcrumbChain.length - 2] : null;

  const eligibleLinkDocs = useMemo(() => {
    if (!isWorld || !linkingRealmId) return [];
    const q = linkSearchQuery.trim().toLowerCase();
    return documents.filter((cand) => {
      if (cand.id === doc.id) return false;
      if (wouldCreateHierarchyCycle(documents, doc.id, cand.id)) return false;
      if (!q) return true;
      const t = cleanDocumentDisplayTitle(cand.meta.title).toLowerCase();
      const s = getEffectiveMapScale(cand);
      return t.includes(q) || s.includes(q);
    });
  }, [isWorld, linkingRealmId, linkSearchQuery, documents, doc.id]);

  const jumpToParentCrumb = (crumb: (typeof breadcrumbChain)[number]) => {
    const st = useDocumentStore.getState();
    st.switchDocument(crumb.docId);
    if (crumb.childHostLevelId) {
      const targetDoc = useDocumentStore.getState().getActiveDoc();
      if (targetDoc.activeLevelId !== crumb.childHostLevelId) {
        st.selectLevel(crumb.childHostLevelId);
      }
    }
    if (crumb.childHostPinId) {
      const targetDoc = useDocumentStore.getState().getActiveDoc();
      const pin = targetDoc.world?.subMapPins.find((p) => p.id === crumb.childHostPinId);
      if (pin) {
        window.requestAnimationFrame(() => {
          window.dispatchEvent(
            new CustomEvent("dc-pan-to-cell", {
              detail: { x: pin.x, y: pin.y, minZoomPct: 75 },
            }),
          );
        });
      }
    }
  };

  useEffect(() => {
    setLinkingRealmId(null);
    setLinkSearchQuery("");
  }, [doc.id]);

  useEffect(() => {
    if (!editingLevelId) return;
    if (!doc.levels.some((lv) => lv.id === editingLevelId)) {
      setEditingLevelId(null);
      return;
    }
    const raf = requestAnimationFrame(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    });
    return () => cancelAnimationFrame(raf);
  }, [editingLevelId, doc.levels]);

  useEffect(() => {
    if (!creatingRealm) return;
    const raf = requestAnimationFrame(() => {
      newRealmInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [creatingRealm]);

  useEffect(() => {
    setEditingLevelId(null);
    setCreatingRealm(false);
  }, [doc.id, doc.mode]);

  useEffect(() => {
    const onOpenCreateRealm = (ev: Event) => {
      const curDoc = useDocumentStore.getState().getActiveDoc();
      if (curDoc.mode !== "world") return;
      const custom = ev as CustomEvent<{ placement?: "above" | "below" }>;
      const placement = custom.detail?.placement === "above" ? "above" : "below";
      setCollapsed(false);
      setEditingLevelId(null);
      setNewRealmName("");
      setNewRealmCode("");
      setNewRealmCodeTouched(false);
      setNewRealmPlacement(placement);
      setNewRealmAccent(placement === "above" ? "#38BDF8" : "#A78BFA");
      setNewRealmCloneCoast(false);
      setCreatingRealm(true);
    };
    window.addEventListener("dc-open-create-realm", onOpenCreateRealm);
    return () => window.removeEventListener("dc-open-create-realm", onOpenCreateRealm);
  }, []);

  if (!activeLevel) return null;

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RAIL_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setEditingLevelId(null);
    setCreatingRealm(false);
  };

  const openLevelEdit = (lv: MapLevel) => {
    setCreatingRealm(false);
    setEditingLevelId(lv.id);
    setDraftName(lv.name);
    setDraftCode(lv.shortCode);
    setDraftElev(String(lv.elevationFt));
    setDraftAccent(lv.accentColorHex ?? getLevelAccent(lv, isWorld).fg);
  };

  const commitLevelEdit = () => {
    if (!editingLevelId) return;
    if (isWorld) {
      useDocumentStore.getState().updateLevelMeta(editingLevelId, {
        name: draftName,
        shortCode: draftCode,
        accentColorHex: draftAccent,
      });
    } else {
      const parsedElev = Number(draftElev);
      useDocumentStore.getState().updateLevelMeta(editingLevelId, {
        name: draftName,
        shortCode: draftCode,
        elevationFt: Number.isFinite(parsedElev) ? parsedElev : undefined,
      });
    }
    setEditingLevelId(null);
  };

  const openCreateRealmPopover = (placement: "above" | "below" = "below") => {
    setEditingLevelId(null);
    setNewRealmName("");
    setNewRealmCode("");
    setNewRealmCodeTouched(false);
    setNewRealmPlacement(placement);
    setNewRealmAccent(placement === "above" ? "#38BDF8" : "#A78BFA");
    setNewRealmCloneCoast(false);
    setCreatingRealm(true);
  };

  const commitCreateRealm = () => {
    const trimmedName = newRealmName.trim();
    if (!trimmedName) {
      newRealmInputRef.current?.focus();
      return;
    }
    const badge = (newRealmCode.trim() || deriveRealmBadge(trimmedName)).slice(0, 6).toUpperCase();
    useDocumentStore.getState().addWorldRealm({
      name: trimmedName,
      shortCode: badge,
      accentColorHex: newRealmAccent,
      placement: newRealmPlacement,
      cloneCoastline: newRealmCloneCoast,
    });
    setCreatingRealm(false);
  };

  const openAddFloorMenu = (clientX: number, clientY: number) => {
    const st = useDocumentStore.getState();
    const skyLevels = doc.levels.filter((lv) => lv.kind === "sky");
    let maxSkyNum = skyLevels.length;
    for (const sl of skyLevels) {
      const m = sl.shortCode.match(/(\d+)/);
      if (m) maxSkyNum = Math.max(maxSkyNum, Number(m[1]));
    }
    const nextSkyLabel = `Sky ${maxSkyNum + 1}`;
    const nextUpperNum = doc.levels.filter((lv) => lv.kind === "upper").length + 2;
    const nextSubNum = doc.levels.filter((lv) => lv.kind === "underground").length + 1;

    onOpenContextMenu(clientX, clientY, "Add New Floor or Elevation", [
      {
        type: "item",
        id: "rail-add-upper",
        label: `+ Add ${nextUpperNum}F (Building Upper Floor)`,
        onSelect: () => st.addLevelAbove("upper"),
      },
      {
        type: "item",
        id: "rail-add-sky",
        label: `+ Add ${nextSkyLabel} (Sky / Airship Deck)`,
        onSelect: () => st.addSkyLevel(),
      },
      { type: "separator" },
      {
        type: "item",
        id: "rail-add-sub",
        label: `+ Add B${nextSubNum} (Underground Level)`,
        onSelect: () => st.addLevelBelow(),
      },
    ]);
  };

  const openLevelContextMenu = (e: React.MouseEvent, lv: MapLevel) => {
    e.preventDefault();
    const st = useDocumentStore.getState();
    const sum = summariesByLevel.get(lv.id);
    const isActive = lv.id === activeLevel.id;

    if (isWorld) {
      const lvIdx = sortedLevels.findIndex((x) => x.id === lv.id);
      const canMoveUp = lvIdx > 0;
      const canMoveDown = lvIdx >= 0 && lvIdx < sortedLevels.length - 1;
      onOpenContextMenu(e.clientX, e.clientY, `Realm ${lv.shortCode}`, [
        {
          type: "item",
          id: "rlm-switch",
          label: `Switch to ${lv.shortCode} — ${lv.name}`,
          checked: isActive,
          onSelect: () => st.selectLevel(lv.id),
        },
        {
          type: "item",
          id: "rlm-edit",
          label: "Edit Realm Name, Badge & Color…",
          onSelect: () => openLevelEdit(lv),
        },
        { type: "separator" },
        {
          type: "item",
          id: "rlm-open-tree",
          label: "Open Realm Atlas Hierarchy Tree…",
          onSelect: () => {
            setCreatingRealm(false);
            setEditingLevelId(null);
            setHierarchyOpen(true);
            setLinkingRealmId(null);
          },
        },
        {
          type: "item",
          id: "rlm-link-existing",
          label: `Link Existing Battlemap / Map to ${lv.shortCode}…`,
          onSelect: () => {
            setCreatingRealm(false);
            setEditingLevelId(null);
            setHierarchyOpen(true);
            setLinkingRealmId(lv.id);
            setLinkSearchQuery("");
          },
        },
        {
          type: "item",
          id: "rlm-new-battlemap",
          label: `New Linked Battlemap in ${lv.shortCode}`,
          onSelect: () => {
            st.createLinkedBattlemapFromWorld(
              { x: doc.canvas.widthCells * 0.5, y: doc.canvas.heightCells * 0.5 },
              `${lv.name} Encounter`,
              { levelId: lv.id, switchToNew: true },
            );
          },
        },
        { type: "separator" },
        {
          type: "item",
          id: "rlm-move-up",
          label: "Move Realm Up in Stack",
          disabled: !canMoveUp,
          onSelect: () => st.reorderWorldRealm(lv.id, "up"),
        },
        {
          type: "item",
          id: "rlm-move-down",
          label: "Move Realm Down in Stack",
          disabled: !canMoveDown,
          onSelect: () => st.reorderWorldRealm(lv.id, "down"),
        },
        { type: "separator" },
        {
          type: "item",
          id: "rlm-vis-all",
          label: sum?.allVisible ? `Hide All ${lv.shortCode} Layers` : `Show All ${lv.shortCode} Layers`,
          checked: Boolean(sum?.allVisible),
          onSelect: () => st.toggleLevelLayersVisible(lv.id),
        },
        {
          type: "item",
          id: "rlm-lock-all",
          label: sum?.allLocked ? `Unlock All ${lv.shortCode} Layers` : `Lock All ${lv.shortCode} Layers`,
          checked: Boolean(sum?.allLocked),
          onSelect: () => st.toggleLevelLayersLocked(lv.id),
        },
        { type: "separator" },
        {
          type: "item",
          id: "rlm-del",
          label: `Delete ${lv.shortCode} Realm`,
          danger: true,
          disabled: doc.levels.length <= 1,
          onSelect: () => {
            const liveDoc = useDocumentStore.getState().getActiveDoc();
            const impact = summarizeLevelImpact(liveDoc, lv.id);
            if (impact.entityCount === 0) {
              st.deleteLevel(lv.id);
              return;
            }
            requestConfirm({
              title: `Delete realm "${lv.shortCode} — ${lv.name}"?`,
              message: `This will remove ${impact.summary} and this Realm's map plane from the atlas.`,
              hint: "You can undo this with Ctrl+Z.",
              confirmLabel: `Delete ${lv.shortCode}`,
              tone: "warning",
              onConfirm: () => useDocumentStore.getState().deleteLevel(lv.id),
            });
          },
        },
      ]);
      return;
    }

    onOpenContextMenu(e.clientX, e.clientY, `Level ${lv.shortCode}`, [
      {
        type: "item",
        id: "lv-switch",
        label: `Switch to ${lv.shortCode} (${formatElev(lv.elevationFt)})`,
        checked: isActive,
        onSelect: () => st.selectLevel(lv.id),
      },
      {
        type: "item",
        id: "lv-rename",
        label: "Edit Floor Name & Elevation…",
        onSelect: () => openLevelEdit(lv),
      },
      { type: "separator" },
      {
        type: "item",
        id: "lv-vis-all",
        label: sum?.allVisible ? `Hide All ${lv.shortCode} Layers` : `Show All ${lv.shortCode} Layers`,
        checked: Boolean(sum?.allVisible),
        onSelect: () => st.toggleLevelLayersVisible(lv.id),
      },
      {
        type: "item",
        id: "lv-lock-all",
        label: sum?.allLocked ? `Unlock All ${lv.shortCode} Layers` : `Lock All ${lv.shortCode} Layers`,
        checked: Boolean(sum?.allLocked),
        onSelect: () => st.toggleLevelLayersLocked(lv.id),
      },
      {
        type: "item",
        id: "lv-lock-below",
        label: "Lock Lower Floors from Clicking",
        checked: lockLowerFloors,
        onSelect: () => {
          st.setLockLowerFloors(!lockLowerFloors);
          st.pushToast(
            !lockLowerFloors
              ? "Lower floors protected from accidental clicks"
              : "Lower floors unlocked for cross-floor selection",
          );
        },
      },
      { type: "separator" },
      {
        type: "item",
        id: "lv-del",
        label: `Delete ${lv.shortCode} Level`,
        danger: true,
        disabled: lv.kind === "ground",
        onSelect: () => {
          const liveDoc = useDocumentStore.getState().getActiveDoc();
          const impact = summarizeLevelImpact(liveDoc, lv.id);
          if (impact.entityCount === 0) {
            st.deleteLevel(lv.id);
            return;
          }
          requestConfirm({
            title: `Delete floor "${lv.shortCode} — ${lv.name}"?`,
            message: `This will remove ${impact.summary} from this map.`,
            hint: "You can undo this with Ctrl+Z.",
            confirmLabel: `Delete ${lv.shortCode}`,
            tone: "warning",
            onConfirm: () => useDocumentStore.getState().deleteLevel(lv.id),
          });
        },
      },
    ]);
  };

  const openGhostContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const st = useDocumentStore.getState();
    const otherLevels = sortedLevels.filter((lv) => lv.id !== activeLevel.id);
    const hasOthers = otherLevels.length > 0;
    const g = ghostOptions;

    const tintEntries = GHOST_TINT_PRESETS.filter((p) => isWorld || !p.worldOnly).map((p) => ({
      id: `ghost-tint-${p.id}`,
      label: p.label,
      checked: g.tint === p.id,
      onSelect: () => {
        st.setGhostOptions({ tint: p.id }, hasOthers);
        st.pushToast(`Ghost tint: ${p.label}`);
      },
    }));

    const opacityPresets = [
      { id: "subtle", label: "Subtle (20%)", value: 0.2 },
      { id: "balanced", label: "Balanced (45%)", value: 0.45 },
      { id: "strong", label: "Strong (75%)", value: 0.75 },
    ];

    const densityPresets: Array<{ id: GhostLabelDensity; label: string }> = [
      { id: "major", label: "Major Landmarks Only" },
      { id: "auto", label: "Auto (Zoom-Adaptive)" },
      { id: "dense", label: "Dense (More Towns)" },
    ];

    onOpenContextMenu(e.clientX, e.clientY, "Ghost Blueprint Options", [
      {
        type: "item",
        id: "ghost-toggle",
        label: showOnionSkin ? "Hide Ghost Blueprint" : "Show Ghost Blueprint",
        shortcut: "Shift+G",
        checked: showOnionSkin,
        disabled: isWorld && !hasOthers,
        onSelect: () => {
          const next = !showOnionSkin;
          st.setShowOnionSkin(next);
          st.pushToast(
            next
              ? onionRef
                ? isWorld
                  ? `Ghost Realm ON (${onionRef.shortCode} — ${onionRef.name})`
                  : `Ghost Blueprint ON (${onionRef.shortCode} ${onionDir === "up" ? "above" : "below"})`
                : "Ghost Blueprint ON"
              : isWorld
                ? "Ghost Realm OFF"
                : "Ghost Blueprint OFF",
          );
        },
      },
      { type: "separator" },
      {
        type: "submenu",
        id: "ghost-source",
        label: isWorld ? "Ghost Source Realm" : "Ghost Source Floor",
        disabled: !hasOthers,
        items: [
          {
            id: "ghost-src-auto",
            label: isWorld ? "Auto (Surface / Adjacent)" : "Auto (Adjacent Floor)",
            checked: g.targetLevelId === null,
            onSelect: () => {
              st.setGhostOptions({ targetLevelId: null }, true);
              st.pushToast("Ghost Source: Auto");
            },
          },
          { type: "separator" },
          ...otherLevels.map((lv) => ({
            id: `ghost-src-${lv.id}`,
            label: isWorld
              ? `${lv.shortCode} · ${lv.name}`
              : `${lv.shortCode} · ${lv.name} (${formatElev(lv.elevationFt)})`,
            checked: g.targetLevelId === lv.id,
            onSelect: () => {
              st.setGhostOptions({ targetLevelId: lv.id }, true);
              st.pushToast(`Ghost Source pinned to ${lv.shortCode} (${lv.name})`, "success");
            },
          })),
        ],
      },
      {
        type: "submenu",
        id: "ghost-layers",
        label: "Show in Ghost",
        items: isWorld
          ? [
              {
                id: "ghost-vis-coast",
                label: "Coastlines & Landmass",
                checked: g.showCoastlines,
                onSelect: () =>
                  st.setGhostOptions({ showCoastlines: !g.showCoastlines }, hasOthers),
              },
              {
                id: "ghost-vis-labels",
                label: "Landmark Labels",
                checked: g.showLabels,
                onSelect: () => st.setGhostOptions({ showLabels: !g.showLabels }, hasOthers),
              },
              {
                id: "ghost-vis-trails",
                label: "Roads & Trails",
                checked: g.showTrails,
                onSelect: () => st.setGhostOptions({ showTrails: !g.showTrails }, hasOthers),
              },
              {
                id: "ghost-vis-rivers",
                label: "Rivers & Waterways",
                checked: g.showRivers,
                onSelect: () => st.setGhostOptions({ showRivers: !g.showRivers }, hasOthers),
              },
              {
                id: "ghost-vis-regions",
                label: "Political Borders",
                checked: g.showRegions,
                onSelect: () => st.setGhostOptions({ showRegions: !g.showRegions }, hasOthers),
              },
              { type: "separator" },
              {
                id: "ghost-vis-badge",
                label: "Corner Status Badge",
                checked: g.showBadge,
                onSelect: () => st.setGhostOptions({ showBadge: !g.showBadge }, hasOthers),
              },
            ]
          : [
              {
                id: "ghost-vis-walls",
                label: "Walls",
                checked: g.showWalls,
                onSelect: () => st.setGhostOptions({ showWalls: !g.showWalls }, hasOthers),
              },
              {
                id: "ghost-vis-portals",
                label: "Doors & Windows",
                checked: g.showPortals,
                onSelect: () => st.setGhostOptions({ showPortals: !g.showPortals }, hasOthers),
              },
              {
                id: "ghost-vis-stairs",
                label: "Stairs, Ladders & Hatches",
                checked: g.showStairs,
                onSelect: () => st.setGhostOptions({ showStairs: !g.showStairs }, hasOthers),
              },
            ],
      },
      {
        type: "submenu",
        id: "ghost-opacity",
        label: "Opacity",
        items: opacityPresets.map((op) => ({
          id: `ghost-op-${op.id}`,
          label: op.label,
          checked: Math.abs(g.opacity - op.value) < 0.05,
          onSelect: () => {
            st.setGhostOptions({ opacity: op.value }, hasOthers);
            st.pushToast(`Ghost opacity: ${op.label}`);
          },
        })),
      },
      {
        type: "submenu",
        id: "ghost-tint",
        label: "Tint Color",
        items: tintEntries,
      },
      ...(isWorld
        ? [
            {
              type: "submenu" as const,
              id: "ghost-density",
              label: "Label Density",
              items: densityPresets.map((dp) => ({
                id: `ghost-dens-${dp.id}`,
                label: dp.label,
                checked: g.labelDensity === dp.id,
                onSelect: () => {
                  st.setGhostOptions({ labelDensity: dp.id, showLabels: true }, hasOthers);
                  st.pushToast(`Ghost labels: ${dp.label}`);
                },
              })),
            },
          ]
        : []),
      { type: "separator" },
      {
        type: "item",
        id: "ghost-reset",
        label: "Reset Ghost Defaults",
        onSelect: () => st.resetGhostOptions(),
      },
    ]);
  };

  const activeAccent = getLevelAccent(activeLevel, isWorld);
  const activeIdx = sortedLevels.findIndex((lv) => lv.id === activeLevel.id);
  const canStepUp = activeIdx > 0;
  const canStepDown = activeIdx >= 0 && activeIdx < sortedLevels.length - 1;

  const isPinnedGhost =
    Boolean(ghostOptions.targetLevelId) && onionRef?.id === ghostOptions.targetLevelId;

  const ghostBadgeLabel =
    showOnionSkin && onionRef
      ? `${onionRef.shortCode}${onionDir === "up" ? "↑" : "↓"}`
      : "Ghost";

  const ghostTooltip = isWorld
    ? onionRef
      ? `Ghost Realm Blueprint (Shift+G) — ${
          showOnionSkin ? "Showing" : "Preview"
        } translucent coastlines & landmarks from ${onionRef.shortCode} (${onionRef.name})${
          isPinnedGhost ? " [Pinned]" : ""
        }\nRight-click for source, overlays, opacity & tint options`
      : "Ghost Realm Blueprint (Shift+G) — Add another Realm to overlay alignment coastlines & landmarks\nRight-click for Ghost options"
    : onionRef
      ? `Onion-Skin Blueprint (Shift+G) — ${
          showOnionSkin ? "Showing" : "Preview"
        } ghost wireframe of ${onionRef.shortCode} (${onionDir === "up" ? "above" : "below"})${
          isPinnedGhost ? " [Pinned]" : ""
        }\nRight-click for source, overlays, opacity & tint options`
      : "Onion-Skin Blueprint (Shift+G) — Add another floor to compare adjacent layouts\nRight-click for Ghost options";

  if (collapsed) {
    return (
      <aside
        className="dc-elevation-rail collapsed"
        aria-label={isWorld ? "Collapsed World Realms Rail" : "Collapsed Floor Elevation Control"}
      >
        <button
          type="button"
          className="dc-rail-icon-btn"
          title={isWorld ? "Expand Realms Rail" : "Expand Level Elevator Shaft"}
          aria-label={isWorld ? "Expand Realms Rail" : "Expand Elevation Rail"}
          onClick={toggleCollapsed}
        >
          <ChevronRight size={13} />
        </button>
        <button
          type="button"
          className="dc-rail-step-btn"
          disabled={!canStepUp}
          title={isWorld ? "Switch to Realm Above (PageUp)" : "Step Up One Floor (PageUp)"}
          aria-label={isWorld ? "Switch to Realm Above" : "Step Up Floor"}
          onClick={() => useDocumentStore.getState().stepLevel("up")}
        >
          <ChevronUp size={12} />
        </button>
        <button
          type="button"
          className="dc-rail-active-pill"
          style={{
            borderColor: activeAccent.border,
            background: activeAccent.bg,
            color: activeAccent.fg,
          }}
          title={
            isWorld
              ? `${activeLevel.shortCode} · ${activeLevel.name} · Click to expand Realms rail`
              : `${activeLevel.name} (${formatElev(activeLevel.elevationFt)}) · Click to expand floor shaft`
          }
          onClick={toggleCollapsed}
          onContextMenu={(e) => openLevelContextMenu(e, activeLevel)}
        >
          <span>{activeLevel.shortCode}</span>
          <span className="dc-rail-elev">
            {isWorld ? compactRealmSublabel(activeLevel.name) : formatElev(activeLevel.elevationFt)}
          </span>
          {((!isWorld && isolateActiveFloor) || showOnionSkin) && (
            <span className="dc-rail-status-dots" aria-hidden="true">
              {!isWorld && isolateActiveFloor && <i className="dot-solo" />}
              {showOnionSkin && (
                <i className="dot-ghost" style={{ background: ghostTintHex }} />
              )}
            </span>
          )}
        </button>
        <button
          type="button"
          className="dc-rail-step-btn"
          disabled={!canStepDown}
          title={isWorld ? "Switch to Realm Below (PageDown)" : "Step Down One Floor (PageDown)"}
          aria-label={isWorld ? "Switch to Realm Below" : "Step Down Floor"}
          onClick={() => useDocumentStore.getState().stepLevel("down")}
        >
          <ChevronDown size={12} />
        </button>
      </aside>
    );
  }

  return (
    <aside
      className={`dc-elevation-rail ${isWorld ? "world-realms" : ""}`}
      aria-label={isWorld ? "World Atlas Realms" : "Sky, Building & Underground Levels"}
    >
      <div className="dc-rail-head">
        <span className="dc-rail-title">{isWorld ? "RLM" : "FLR"}</span>
        <button
          type="button"
          className="dc-rail-icon-btn"
          title={
            isWorld
              ? "Collapse Realms Rail (Uncover West Map Edge)"
              : "Collapse Elevation Rail (Uncover West Map Edge)"
          }
          aria-label={isWorld ? "Collapse Realms Rail" : "Collapse Elevation Rail"}
          onClick={toggleCollapsed}
        >
          <ChevronLeft size={12} />
        </button>
      </div>

      {immediateParentCrumb && (
        <button
          type="button"
          className="dc-rail-parent-crumb"
          data-parent-breadcrumb="true"
          title={`Back to ${immediateParentCrumb.title}${
            immediateParentCrumb.childHostLevelCode ? ` (${immediateParentCrumb.childHostLevelCode})` : ""
          }\nHierarchy: ${breadcrumbChain.map((c) => c.title).join(" › ")}`}
          onClick={() => jumpToParentCrumb(immediateParentCrumb)}
        >
          <ArrowUpLeft size={10} />
          <span>{immediateParentCrumb.childHostLevelCode || "UP"}</span>
        </button>
      )}

      <div className="dc-elevator-list">
        {sortedLevels.map((lv, idx) => {
          const isActive = lv.id === activeLevel.id;
          const prevLv = idx > 0 ? sortedLevels[idx - 1] : null;
          const zoneGroup = (k: string) =>
            k === "sky" ? "sky" : k === "roof" ? "roof" : k === "underground" ? "sub" : "bldg";
          const showZoneDivider =
            !isWorld && prevLv !== null && zoneGroup(prevLv.kind) !== zoneGroup(lv.kind);
          const accent = getLevelAccent(lv, isWorld);
          const summary = summariesByLevel.get(lv.id);
          const isCompositingBelow =
            !isWorld &&
            !isolateActiveFloor &&
            !isActive &&
            lv.visible &&
            (summary?.visibleLayerCount ?? 0) > 0;
          const isEmpty = isWorld
            ? (summary?.totalEntities ?? 0) === 0 && (summary?.worldLabels ?? 0) === 0
            : (summary?.totalEntities ?? 0) === 0;
          const isGhostTarget = showOnionSkin && onionRef?.id === lv.id;

          const tooltipText = isWorld
            ? `${lv.shortCode} · ${lv.name}\n${summary?.layerCount ?? 0} layers · ${
                summary?.totalEntities ?? 0
              } symbols · ${summary?.worldLabels ?? 0} labels${
                isGhostTarget ? " · Active Ghost Blueprint" : ""
              }\nClick to switch Realm · Right-click to edit, reorder or delete`
            : `${lv.shortCode} · ${lv.name} (${formatElev(lv.elevationFt)})\n${
                summary?.layerCount ?? 0
              } layers · ${summary?.totalEntities ?? 0} items${
                isCompositingBelow ? " · Visible underneath active floor" : ""
              }${isGhostTarget ? " · Active Onion-Skin Ghost blueprint" : ""}\nClick to view · Right-click to rename or toggle`;

          return (
            <React.Fragment key={lv.id}>
              {showZoneDivider && <div className="dc-rail-divider" />}
              <button
                type="button"
                className={`dc-rail-floor-btn ${isActive ? "active" : ""} ${
                  isCompositingBelow ? "composited" : ""
                } ${isEmpty && !isActive ? "empty" : ""}`}
                onClick={() => useDocumentStore.getState().selectLevel(lv.id)}
                onContextMenu={(e) => openLevelContextMenu(e, lv)}
                title={tooltipText}
                style={
                  isActive
                    ? {
                        borderColor: accent.border,
                        background: accent.bg,
                        color: accent.fg,
                        boxShadow: `0 0 12px ${accent.bg}`,
                      }
                    : isWorld
                      ? {
                          borderLeft: `2px solid ${accent.fg}`,
                        }
                      : undefined
                }
              >
                <span className="dc-rail-code">{lv.shortCode}</span>
                <span className="dc-rail-elev">
                  {isWorld ? compactRealmSublabel(lv.name) : formatElev(lv.elevationFt)}
                </span>
                {isWorld && (realmDescendantCountById.get(lv.id) ?? 0) > 0 && (
                  <span
                    className="dc-rail-child-badge"
                    title={`${realmDescendantCountById.get(lv.id)} linked Region / City / Battlemap${
                      realmDescendantCountById.get(lv.id) === 1 ? "" : "s"
                    } under ${lv.shortCode}`}
                    aria-hidden="true"
                  >
                    {realmDescendantCountById.get(lv.id)}
                  </span>
                )}
                {isCompositingBelow && (
                  <span
                    className="dc-rail-vis-dot"
                    title="Visible beneath active floor"
                    aria-hidden="true"
                  />
                )}
                {isGhostTarget && !isActive && (
                  <span
                    className="dc-rail-ghost-dot"
                    style={{
                      background: ghostTintHex,
                      boxShadow: `0 0 5px ${ghostTintHex}`,
                    }}
                    title={isWorld ? "Ghost Realm Blueprint reference" : "Onion-Skin Ghost reference floor"}
                    aria-hidden="true"
                  />
                )}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      <div className="dc-rail-sep" />

      <div className="dc-rail-footer">
        {isWorld && (
          <button
            type="button"
            data-rlm-hierarchy-toggle="true"
            className={`dc-rail-mode-btn ${hierarchyOpen ? "active-tree" : ""}`}
            aria-expanded={hierarchyOpen}
            onClick={() => {
              setCreatingRealm(false);
              setEditingLevelId(null);
              setHierarchyOpen((v) => !v);
            }}
            title={
              totalWorldLinkedChildren > 0
                ? `Atlas Hierarchy Tree (${totalWorldLinkedChildren} linked child map${totalWorldLinkedChildren === 1 ? "" : "s"} across Realms)`
                : "Open Per-Realm Atlas Hierarchy Tree — link Battlemaps, Regions & Cities"
            }
          >
            <GitBranch size={10} />
            <span>{totalWorldLinkedChildren > 0 ? `Tree ${totalWorldLinkedChildren}` : "Tree"}</span>
          </button>
        )}

        {!isWorld && (
          <button
            type="button"
            className={`dc-rail-mode-btn ${isolateActiveFloor ? "active-solo" : ""}`}
            onClick={() => {
              const next = !isolateActiveFloor;
              useDocumentStore.getState().setIsolateActiveFloor(next);
              useDocumentStore
                .getState()
                .pushToast(
                  next
                    ? `Solo Floor ON — Isolating ${activeLevel.shortCode} only`
                    : `Stack View ON — Showing lower floors beneath ${activeLevel.shortCode}`,
                );
            }}
            title={
              isolateActiveFloor
                ? "Solo Floor Mode ON (Shift+I) — Showing active floor only. Click to return to Stacked Floors."
                : "Stacked Floors Mode (Shift+I) — Lower floors show beneath upper floors. Click to isolate active floor only."
            }
          >
            <Focus size={10} />
            <span>{isolateActiveFloor ? "Solo" : "Stack"}</span>
          </button>
        )}

        <button
          type="button"
          className={`dc-rail-mode-btn ${showOnionSkin ? "active-ghost" : ""}`}
          style={
            showOnionSkin
              ? {
                  borderColor: hexToRgba(ghostTintHex, 0.72),
                  background: hexToRgba(ghostTintHex, 0.18),
                  color: ghostTintHex,
                }
              : isWorld && !onionRef
                ? { opacity: 0.56 }
                : undefined
          }
          onContextMenu={openGhostContextMenu}
          onClick={() => {
            const st = useDocumentStore.getState();
            if (isWorld && !onionRef) {
              st.pushToast("Add another Realm first to overlay Ghost alignment coastlines");
              return;
            }
            const next = !showOnionSkin;
            st.setShowOnionSkin(next);
            st.pushToast(
              next
                ? onionRef
                  ? isWorld
                    ? `Ghost Realm ON (${onionRef.shortCode} — ${onionRef.name})`
                    : `Ghost Blueprint ON (${onionRef.shortCode} ${onionDir === "up" ? "above" : "below"})`
                  : "Ghost Blueprint ON"
                : isWorld
                  ? "Ghost Realm OFF"
                  : "Ghost Blueprint OFF",
            );
          }}
          title={ghostTooltip}
        >
          <Layers size={10} />
          <span>{ghostBadgeLabel}</span>
        </button>

        <button
          type="button"
          className="dc-rail-add-btn"
          title={
            isWorld
              ? "Add a Freeform Custom Realm (Underworld, Heavens, Feywild, etc.)"
              : "Add Building Floor, Sky Deck, or Underground Basement"
          }
          onClick={(e) => {
            if (isWorld) {
              openCreateRealmPopover("below");
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            openAddFloorMenu(rect.right + 6, rect.top);
          }}
        >
          <Plus size={10} />
          <span>{isWorld ? "Realm" : "Floor"}</span>
        </button>
      </div>

      {/* Per-Realm Atlas Hierarchy Flyout Drawer (World Mode) */}
      {isWorld && hierarchyOpen && (
        <div
          className="dc-rail-edit-popover dc-realm-hierarchy-flyout"
          role="region"
          aria-label="Per-Realm Atlas Hierarchy Tree"
          data-rlm-hierarchy-flyout="true"
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              if (linkingRealmId) {
                setLinkingRealmId(null);
              } else {
                setHierarchyOpen(false);
              }
            }
          }}
        >
          <div className="dc-rail-edit-head">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <GitBranch size={12} style={{ color: "var(--accent-gold)" }} />
              <span>Atlas Hierarchy</span>
            </span>
            <button
              type="button"
              className="dc-mini-icon-btn"
              aria-label="Close Atlas Hierarchy"
              onClick={() => setHierarchyOpen(false)}
            >
              <X size={12} />
            </button>
          </div>

          {breadcrumbChain.length > 1 && (
            <div className="dc-hierarchy-breadcrumb">
              {breadcrumbChain.map((crumb, ci) => {
                const isLast = ci === breadcrumbChain.length - 1;
                return (
                  <React.Fragment key={crumb.docId}>
                    {ci > 0 && <span className="dc-hierarchy-crumb-sep">›</span>}
                    {isLast ? (
                      <span className="dc-hierarchy-crumb-cur">{crumb.title}</span>
                    ) : (
                      <button
                        type="button"
                        className="dc-hierarchy-crumb-btn"
                        onClick={() => jumpToParentCrumb(crumb)}
                      >
                        {crumb.title}
                      </button>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}

          <div className="dc-hierarchy-scroll">
            {realmBuckets.map((bucket) => {
              const isCurRealm = bucket.levelId === activeLevel.id;
              const isLinkingHere = linkingRealmId === bucket.levelId;
              const renderTreeNodes = (nodes: readonly HierarchyTreeNode[], depth: number): React.ReactNode =>
                nodes.map((node) => {
                  const meta = getMapScaleMeta(node.scaleKind);
                  return (
                    <div key={node.docId} className="dc-hierarchy-node-group">
                      <div
                        className="dc-hierarchy-node-row"
                        style={{ paddingLeft: 8 + depth * 12 }}
                      >
                        <button
                          type="button"
                          className="dc-hierarchy-node-jump"
                          title={`Open ${meta.label}: ${node.title}`}
                          onClick={() => {
                            useDocumentStore.getState().switchDocument(node.docId);
                          }}
                        >
                          {node.scaleKind === "battlemap" ? (
                            <Swords size={11} style={{ color: meta.colorHex, flexShrink: 0 }} />
                          ) : node.scaleKind === "city" ? (
                            <Building2 size={11} style={{ color: meta.colorHex, flexShrink: 0 }} />
                          ) : node.scaleKind === "region" ? (
                            <MapIcon size={11} style={{ color: meta.colorHex, flexShrink: 0 }} />
                          ) : (
                            <Globe size={11} style={{ color: meta.colorHex, flexShrink: 0 }} />
                          )}
                          <span className="dc-hierarchy-node-title">{node.title}</span>
                          <span
                            className="dc-hierarchy-scale-pill"
                            style={{ color: meta.colorHex, background: `${meta.colorHex}20` }}
                          >
                            {meta.shortLabel}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="dc-mini-icon-btn dc-hierarchy-unlink-btn"
                          title={`Unlink "${node.title}" from hierarchy (keeps map open)`}
                          aria-label={`Unlink ${node.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            useDocumentStore.getState().unlinkDocumentFromHierarchy(node.docId);
                          }}
                        >
                          <Unlink size={10} />
                        </button>
                      </div>
                      {node.children.length > 0 && renderTreeNodes(node.children, depth + 1)}
                    </div>
                  );
                });

              return (
                <div
                  key={bucket.levelId}
                  className={`dc-hierarchy-realm-card ${isCurRealm ? "active" : ""}`}
                >
                  <div className="dc-hierarchy-realm-head">
                    <button
                      type="button"
                      className="dc-hierarchy-realm-select"
                      onClick={() => useDocumentStore.getState().selectLevel(bucket.levelId)}
                    >
                      <span
                        className="dc-hierarchy-realm-code"
                        style={{
                          color: bucket.accentColorHex || "#E5A93C",
                          borderColor: `${bucket.accentColorHex || "#E5A93C"}55`,
                          background: `${bucket.accentColorHex || "#E5A93C"}1A`,
                        }}
                      >
                        {bucket.shortCode}
                      </span>
                      <span className="dc-hierarchy-realm-name">{bucket.name}</span>
                    </button>
                    <div className="dc-hierarchy-realm-actions">
                      <button
                        type="button"
                        className="dc-mini-icon-btn"
                        data-realm-link-btn={bucket.levelId}
                        title={`Link an existing open Battlemap, Region, or City under ${bucket.shortCode}`}
                        aria-label={`Link existing map to ${bucket.name}`}
                        onClick={() => {
                          setLinkingRealmId((prev) =>
                            prev === bucket.levelId ? null : bucket.levelId,
                          );
                          setLinkSearchQuery("");
                        }}
                      >
                        <Link2 size={11} />
                      </button>
                      <button
                        type="button"
                        className="dc-mini-icon-btn"
                        data-realm-new-battlemap-btn={bucket.levelId}
                        title={`Create a new linked Battlemap under ${bucket.shortCode}`}
                        aria-label={`New Battlemap in ${bucket.name}`}
                        onClick={() => {
                          useDocumentStore
                            .getState()
                            .createLinkedBattlemapFromWorld(
                              {
                                x: doc.canvas.widthCells * 0.5,
                                y: doc.canvas.heightCells * 0.5,
                              },
                              `${bucket.name} Battlemap`,
                              { levelId: bucket.levelId, switchToNew: true },
                            );
                        }}
                      >
                        <Swords size={11} />
                      </button>
                    </div>
                  </div>

                  {isLinkingHere && (
                    <div className="dc-hierarchy-link-picker">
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
                          placeholder="Pick Battlemap, Region, or City…"
                          value={linkSearchQuery}
                          onChange={(e) => setLinkSearchQuery(e.target.value)}
                          style={{ height: 24, fontSize: 10.5, paddingLeft: 22 }}
                        />
                      </div>
                      <div className="dc-hierarchy-link-list">
                        {eligibleLinkDocs.length === 0 ? (
                          <div className="dc-hierarchy-empty">No eligible open maps.</div>
                        ) : (
                          eligibleLinkDocs.map((cand) => {
                            const scale = getEffectiveMapScale(cand);
                            const meta = getMapScaleMeta(scale);
                            return (
                              <button
                                key={cand.id}
                                type="button"
                                className="dc-hierarchy-link-option"
                                onClick={() => {
                                  const ok = useDocumentStore
                                    .getState()
                                    .linkExistingDocumentToWorld(cand.id, {
                                      levelId: bucket.levelId,
                                      createPin: true,
                                    });
                                  if (ok) {
                                    setLinkingRealmId(null);
                                    setLinkSearchQuery("");
                                  }
                                }}
                              >
                                <span className="dc-hierarchy-node-title">
                                  {cleanDocumentDisplayTitle(cand.meta.title)}
                                </span>
                                <span
                                  className="dc-hierarchy-scale-pill"
                                  style={{ color: meta.colorHex, background: `${meta.colorHex}20` }}
                                >
                                  {meta.shortLabel}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {bucket.children.length === 0 ? (
                    <div className="dc-hierarchy-empty">
                      No child Regions, Cities, or Battlemaps yet. Drag with <strong>Crop (C)</strong> or click{" "}
                      <strong>Link</strong> above.
                    </div>
                  ) : (
                    <div className="dc-hierarchy-tree-list">
                      {renderTreeNodes(bucket.children, 0)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Inline Freeform Create Realm Popover (World Mode) */}
      {isWorld && creatingRealm && (
        <form
          className="dc-rail-edit-popover dc-realm-create-popover"
          onSubmit={(e) => {
            e.preventDefault();
            commitCreateRealm();
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              e.preventDefault();
              setCreatingRealm(false);
            }
          }}
        >
          <div className="dc-rail-edit-head">
            <span>New Custom Realm</span>
            <button
              type="button"
              className="dc-mini-icon-btn"
              aria-label="Cancel creating realm"
              onClick={() => setCreatingRealm(false)}
            >
              <X size={12} />
            </button>
          </div>
          <label className="dc-rail-edit-field">
            <span>Realm Name</span>
            <input
              ref={newRealmInputRef}
              type="text"
              className="dc-input"
              maxLength={48}
              placeholder="e.g. Underworld, Sky Isles, Feywild…"
              value={newRealmName}
              onChange={(e) => {
                const val = e.target.value;
                setNewRealmName(val);
                if (!newRealmCodeTouched) {
                  setNewRealmCode(val.trim() ? deriveRealmBadge(val) : "");
                }
              }}
            />
          </label>
          <div className="dc-rail-edit-row">
            <label className="dc-rail-edit-field">
              <span>Short Badge</span>
              <input
                type="text"
                className="dc-input"
                maxLength={6}
                placeholder="UND"
                value={newRealmCode}
                onChange={(e) => {
                  setNewRealmCodeTouched(true);
                  setNewRealmCode(e.target.value.toUpperCase());
                }}
              />
            </label>
            <div className="dc-rail-edit-field">
              <span>Stack Position</span>
              <div className="dc-realm-pos-seg">
                <button
                  type="button"
                  className={newRealmPlacement === "above" ? "active" : ""}
                  onClick={() => setNewRealmPlacement("above")}
                >
                  Above
                </button>
                <button
                  type="button"
                  className={newRealmPlacement === "below" ? "active" : ""}
                  onClick={() => setNewRealmPlacement("below")}
                >
                  Below
                </button>
              </div>
            </div>
          </div>
          <div className="dc-rail-edit-field">
            <span>Accent Color</span>
            <div className="dc-realm-swatch-row">
              {REALM_ACCENT_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  className={`dc-realm-swatch ${newRealmAccent.toUpperCase() === sw.hex ? "active" : ""}`}
                  style={{ background: sw.hex }}
                  title={sw.label}
                  aria-label={`Accent color ${sw.label}`}
                  onClick={() => setNewRealmAccent(sw.hex)}
                />
              ))}
              <input
                type="color"
                className="dc-realm-color-input"
                value={newRealmAccent}
                title="Custom Realm Accent Color"
                aria-label="Custom Realm Accent Color"
                onChange={(e) => setNewRealmAccent(e.target.value)}
              />
            </div>
          </div>
          <label className="dc-realm-check-row">
            <input
              type="checkbox"
              checked={newRealmCloneCoast}
              onChange={(e) => setNewRealmCloneCoast(e.target.checked)}
            />
            <span>Clone coastlines from {activeLevel.shortCode}</span>
          </label>
          <div className="dc-rail-edit-actions">
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 24, fontSize: 11, padding: "0 8px" }}
              onClick={() => setCreatingRealm(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="dc-btn dc-btn-gold"
              style={{ height: 24, fontSize: 11, padding: "0 9px" }}
              disabled={!newRealmName.trim()}
            >
              <Check size={11} /> Create Realm
            </button>
          </div>
        </form>
      )}

      {/* Inline Edit Floor / Realm Popover */}
      {editingLevelId && (
        <form
          className="dc-rail-edit-popover"
          onSubmit={(e) => {
            e.preventDefault();
            commitLevelEdit();
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              e.preventDefault();
              setEditingLevelId(null);
            }
          }}
        >
          <div className="dc-rail-edit-head">
            <span>{isWorld ? "Edit Realm" : "Edit Floor"}</span>
            <button
              type="button"
              className="dc-mini-icon-btn"
              aria-label={isWorld ? "Cancel realm edit" : "Cancel floor edit"}
              onClick={() => setEditingLevelId(null)}
            >
              <X size={12} />
            </button>
          </div>
          <label className="dc-rail-edit-field">
            <span>Name</span>
            <input
              ref={nameInputRef}
              type="text"
              className="dc-input"
              maxLength={64}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
            />
          </label>
          {isWorld ? (
            <>
              <label className="dc-rail-edit-field">
                <span>Short Badge</span>
                <input
                  type="text"
                  className="dc-input"
                  maxLength={6}
                  value={draftCode}
                  onChange={(e) => setDraftCode(e.target.value.toUpperCase())}
                />
              </label>
              <div className="dc-rail-edit-field">
                <span>Accent Color</span>
                <div className="dc-realm-swatch-row">
                  {REALM_ACCENT_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      className={`dc-realm-swatch ${draftAccent.toUpperCase() === sw.hex ? "active" : ""}`}
                      style={{ background: sw.hex }}
                      title={sw.label}
                      aria-label={`Accent color ${sw.label}`}
                      onClick={() => setDraftAccent(sw.hex)}
                    />
                  ))}
                  <input
                    type="color"
                    className="dc-realm-color-input"
                    value={draftAccent}
                    title="Custom Realm Accent Color"
                    aria-label="Custom Realm Accent Color"
                    onChange={(e) => setDraftAccent(e.target.value)}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="dc-rail-edit-row">
              <label className="dc-rail-edit-field">
                <span>Code</span>
                <input
                  type="text"
                  className="dc-input"
                  maxLength={10}
                  value={draftCode}
                  onChange={(e) => setDraftCode(e.target.value)}
                />
              </label>
              <label className="dc-rail-edit-field">
                <span>Elev (ft)</span>
                <input
                  type="number"
                  className="dc-input"
                  step={2}
                  value={draftElev}
                  onChange={(e) => setDraftElev(e.target.value)}
                />
              </label>
            </div>
          )}
          <div className="dc-rail-edit-actions">
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 24, fontSize: 11, padding: "0 8px" }}
              onClick={() => setEditingLevelId(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="dc-btn dc-btn-gold"
              style={{ height: 24, fontSize: 11, padding: "0 9px" }}
            >
              <Check size={11} /> Save
            </button>
          </div>
        </form>
      )}
    </aside>
  );
});
