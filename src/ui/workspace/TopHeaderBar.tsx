import React, { useEffect, useId, useRef, useState } from "react";
import {
  ArrowUpCircle,
  Check,
  ChevronDown,
  Download,
  FolderOpen,
  Globe,
  HelpCircle,
  Map as MapIcon,
  Plus,
  Redo2,
  Save,
  Search,
  Settings,
  Undo2,
  X,
} from "lucide-react";
import { formatReleaseTag } from "@/engine/appVersion";
import {
  ACCEPT_BY_FILTER_PRESET,
  buildUnsupportedFileToast,
  classifyImportFile,
} from "@/engine/importRouting";
import { loadLastNewMapSettings } from "@/engine/mapPresets";
import { requestConfirm } from "@/store/confirmStore";
import { getLocalAutosaveSummary, useDocumentStore } from "@/store/documentStore";
import { useUpdaterStore } from "@/store/updaterStore";
import { useVaultStore } from "@/store/vaultStore";
import { DiceLogo } from "@/ui/common/DiceLogo";
import type { ContextMenuEntry } from "@/ui/common/ContextMenu";

interface TopHeaderBarProps {
  onOpenContextMenu: (
    x: number,
    y: number,
    ariaLabel: string,
    entries: ContextMenuEntry[],
  ) => void;
}

const HeaderUpdatePill: React.FC = React.memo(() => {
  const status = useUpdaterStore((s) => s.status);
  const availableUpdate = useUpdaterStore((s) => s.availableUpdate);
  const downloadedBytes = useUpdaterStore((s) => s.downloadedBytes);
  const totalBytes = useUpdaterStore((s) => s.totalBytes);
  const skippedVersion = useDocumentStore((s) => s.preferences.skippedUpdateVersion);

  if (!availableUpdate) return null;
  if (
    status !== "downloading" &&
    status !== "ready_to_install" &&
    status !== "installing" &&
    skippedVersion === availableUpdate.version
  ) {
    return null;
  }

  const pct =
    status === "downloading" && totalBytes && totalBytes > 0
      ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
      : null;

  const isReady = status === "ready_to_install";
  const label = isReady
    ? "Restart to Update"
    : status === "downloading"
      ? pct !== null
        ? `Updating ${pct}%`
        : "Downloading…"
      : `Update ${formatReleaseTag(availableUpdate.version)}`;

  return (
    <button
      type="button"
      className="dc-btn"
      title={`Dice Chaos Compass ${formatReleaseTag(availableUpdate.version)} available on GitHub — click to view details`}
      aria-label={label}
      onClick={() => useUpdaterStore.getState().setModalOpen(true)}
      style={{
        height: 28,
        padding: "0 9px",
        fontSize: 11,
        fontWeight: 700,
        gap: 5,
        borderColor: isReady
          ? "rgba(16, 185, 129, 0.55)"
          : "rgba(229, 169, 60, 0.55)",
        background: isReady
          ? "rgba(16, 185, 129, 0.16)"
          : "rgba(229, 169, 60, 0.14)",
        color: isReady ? "#6EE7B7" : "var(--accent-gold)",
      }}
    >
      <ArrowUpCircle size={13} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
});

export const TopHeaderBar: React.FC<TopHeaderBarProps> = React.memo(({ onOpenContextMenu }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tablistRef = useRef<HTMLDivElement>(null);
  const startSentinelRef = useRef<HTMLSpanElement>(null);
  const endSentinelRef = useRef<HTMLSpanElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const mapsTriggerRef = useRef<HTMLButtonElement>(null);
  const mapsPopoverRef = useRef<HTMLDivElement>(null);
  const mapsPopoverId = useId();

  // Inline double-click rename state
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Drag-to-reorder tab state
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [dropTargetTabId, setDropTargetTabId] = useState<string | null>(null);

  // Open Maps Quick-Switcher popover state
  const [mapsPopoverOpen, setMapsPopoverOpen] = useState(false);
  const [mapsQuery, setMapsQuery] = useState("");

  // Subscribe to compact metadata signatures so dragging objects/walls/lights NEVER re-renders TopHeaderBar!
  const tabMetaSig = useDocumentStore((s) =>
    s.documents
      .map(
        (d) =>
          `${d.id}\u0001${d.mode}\u0001${d.meta.title}\u0001${d.canvas.widthCells}x${d.canvas.heightCells}\u0001${s.dirtyDocIds[d.id] ? "1" : "0"}`,
      )
      .join("\u0002"),
  );
  const activeDocId = useDocumentStore((s) => s.activeDocId);
  const activeDocMeta = useDocumentStore((s) => {
    const d = s.documents.find((x) => x.id === s.activeDocId) ?? s.documents[0];
    return `${d.id}\u0001${d.mode}`;
  });
  const activeSavedName = useDocumentStore((s) => s.savedFileNameByDocId[s.activeDocId]);
  const activeAutosaveOn = useDocumentStore((s) => Boolean(s.autosaveEnabledByDocId[s.activeDocId]));
  const activeLastSavedAt = useDocumentStore((s) => s.lastSavedAtByDocId[s.activeDocId]);
  const activeDirty = useDocumentStore((s) => Boolean(s.dirtyDocIds[s.activeDocId]));
  const undoCount = useDocumentStore((s) => s.undoStack.length);
  const redoCount = useDocumentStore((s) => s.redoStack.length);

  // Read stable document references only when header metadata signatures actually change
  void tabMetaSig;
  void activeDocMeta;
  const stSnapshot = useDocumentStore.getState();
  const documents = stSnapshot.documents;
  const dirtyDocIds = stSnapshot.dirtyDocIds;
  const activeDoc = documents.find((d) => d.id === activeDocId) ?? documents[0];

  // Keep active tab scrolled neatly into view whenever activeDocId or tab list changes
  useEffect(() => {
    const list = tablistRef.current;
    if (!list) return;
    const activeEl = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    }
  }, [activeDocId, documents.length]);

  // IntersectionObserver fallback for horizontal edge fade hints when CSS scroll-driven animations are absent
  useEffect(() => {
    const list = tablistRef.current;
    const startSent = startSentinelRef.current;
    const endSent = endSentinelRef.current;
    if (!list || !startSent || !endSent) return;
    if (typeof CSS !== "undefined" && CSS.supports("animation-timeline", "scroll()")) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === startSent) {
            list.classList.toggle("more-start", !entry.isIntersecting);
          } else if (entry.target === endSent) {
            list.classList.toggle("more-end", !entry.isIntersecting);
          }
        }
      },
      { root: list, threshold: 0.99 },
    );
    observer.observe(startSent);
    observer.observe(endSent);
    return () => observer.disconnect();
  }, [documents.length]);

  // Focus inline rename input cleanly
  useEffect(() => {
    if (renamingDocId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingDocId]);

  // Native popover toggle sync + JS viewport-tethered positioning fallback when CSS position-area is unsupported
  useEffect(() => {
    const pop = mapsPopoverRef.current;
    if (!pop) return;
    const onToggle = (ev: Event) => {
      const open = (ev as ToggleEvent).newState === "open";
      setMapsPopoverOpen(open);
      if (!open) {
        setMapsQuery("");
        return;
      }
      if (typeof CSS === "undefined" || !CSS.supports("position-area", "block-end")) {
        const trigger = mapsTriggerRef.current;
        if (!trigger) return;
        const tr = trigger.getBoundingClientRect();
        const pr = pop.getBoundingClientRect();
        const below = tr.bottom + 6 + pr.height <= window.innerHeight - 8;
        pop.style.top = `${below ? tr.bottom + 6 : Math.max(8, tr.top - pr.height - 6)}px`;
        pop.style.left = `${Math.max(8, Math.min(tr.right - pr.width, window.innerWidth - pr.width - 8))}px`;
      }
    };
    pop.addEventListener("toggle", onToggle);
    return () => pop.removeEventListener("toggle", onToggle);
  }, []);

  // Capture Escape while Open Maps popover is open so Esc closes only the popover without clearing canvas selection
  useEffect(() => {
    if (!mapsPopoverOpen) return;
    const onEscCapture = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const pop = mapsPopoverRef.current;
      if (pop?.matches(":popover-open")) {
        try {
          pop.hidePopover();
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("keydown", onEscCapture, true);
    return () => window.removeEventListener("keydown", onEscCapture, true);
  }, [mapsPopoverOpen]);

  // Roving tabindex keyboard fallback for the right-hand studio toolbar when native focusgroup is unsupported
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar || "focusGroup" in HTMLElement.prototype) return;

    const getButtons = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>("button:not([hidden])"));

    const syncInitial = () => {
      const btns = getButtons();
      if (btns.length === 0) return;
      const alreadyZero = btns.some((b) => b.tabIndex === 0);
      if (!alreadyZero) {
        btns.forEach((b, i) => {
          b.tabIndex = i === 0 ? 0 : -1;
        });
      }
    };
    syncInitial();

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLButtonElement | null;
      const btns = getButtons();
      if (!target || !btns.includes(target)) return;
      btns.forEach((b) => {
        b.tabIndex = b === target ? 0 : -1;
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      const btns = getButtons();
      if (btns.length === 0) return;
      const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
      if (idx < 0) return;
      e.preventDefault();
      const rtl = getComputedStyle(bar).direction === "rtl";
      let nextIdx = idx;
      if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = btns.length - 1;
      else if (e.key === "ArrowRight") nextIdx = (idx + (rtl ? -1 : 1) + btns.length) % btns.length;
      else if (e.key === "ArrowLeft") nextIdx = (idx + (rtl ? 1 : -1) + btns.length) % btns.length;
      btns.forEach((b, i) => {
        b.tabIndex = i === nextIdx ? 0 : -1;
      });
      btns[nextIdx].focus();
    };

    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("keydown", onKeyDown);
    return () => {
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("keydown", onKeyDown);
    };
  }, [activeDoc.mode]);

  const closeMapsPopover = () => {
    const pop = mapsPopoverRef.current;
    if (pop?.matches(":popover-open")) {
      try {
        pop.hidePopover();
      } catch {
        // ignore
      }
    }
  };

  const startInlineRename = (docId: string, currentTitle: string) => {
    setRenamingDocId(docId);
    setRenameDraft(currentTitle.replace(/\.dcmap$/i, ""));
  };

  const commitInlineRename = () => {
    if (!renamingDocId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      useDocumentStore.getState().renameDocument(renamingDocId, trimmed);
    }
    setRenamingDocId(null);
  };

  const handleSaveDcMap = (targetDocId?: string, saveAs = false) => {
    void useDocumentStore.getState().saveDocumentToFile(targetDocId, { saveAs });
  };

  const requestCloseDoc = (docId: string) => {
    const st = useDocumentStore.getState();
    if (st.documents.length <= 1) {
      st.closeDocument(docId);
      return;
    }
    const targetDoc = st.documents.find((d) => d.id === docId);
    if (!targetDoc) return;
    if (!st.dirtyDocIds[docId]) {
      st.closeDocument(docId);
      return;
    }
    closeMapsPopover();
    requestConfirm({
      title: `Unsaved changes in "${targetDoc.meta.title}"`,
      message:
        "Closing this map tab will discard its unsaved edits and Undo history. Would you like to save before closing?",
      hint: "Discarded edits cannot be restored with Ctrl+Z.",
      tone: "danger",
      confirmLabel: "Discard & Close",
      cancelLabel: "Cancel",
      secondaryAction: {
        label: "Save & Close",
        tone: "gold",
        onAction: async () => {
          const saved = await useDocumentStore.getState().saveDocumentToFile(docId);
          if (saved) {
            useDocumentStore.getState().closeDocument(docId);
            return true;
          }
          return false;
        },
      },
      onConfirm: () => {
        useDocumentStore.getState().closeDocument(docId);
      },
    });
  };

  const requestCloseMany = (mode: "others" | "right", anchorDocId: string) => {
    const st = useDocumentStore.getState();
    const anchorIdx = st.documents.findIndex((d) => d.id === anchorDocId);
    if (anchorIdx < 0) return;
    const closingDocs =
      mode === "others"
        ? st.documents.filter((d) => d.id !== anchorDocId)
        : st.documents.slice(anchorIdx + 1);
    if (closingDocs.length === 0) return;

    const dirtyClosing = closingDocs.filter((d) => Boolean(st.dirtyDocIds[d.id]));
    const runClose = () => {
      if (mode === "others") useDocumentStore.getState().closeOtherDocuments(anchorDocId);
      else useDocumentStore.getState().closeDocumentsToRight(anchorDocId);
    };

    if (dirtyClosing.length === 0) {
      closeMapsPopover();
      runClose();
      return;
    }

    closeMapsPopover();
    const countLabel =
      dirtyClosing.length === 1
        ? "1 map has unsaved changes"
        : `${dirtyClosing.length} maps have unsaved changes`;
    requestConfirm({
      title: `Close ${closingDocs.length} tab${closingDocs.length === 1 ? "" : "s"}?`,
      message: `${countLabel}. Closing them will discard unsaved edits and Undo history:`,
      items: dirtyClosing.map((d) => d.meta.title),
      hint: "Discarded edits cannot be restored with Ctrl+Z.",
      tone: "danger",
      confirmLabel: "Discard & Close",
      cancelLabel: "Cancel",
      secondaryAction: {
        label: dirtyClosing.length === 1 ? "Save & Close" : "Save All & Close",
        tone: "gold",
        onAction: async () => {
          for (const d of dirtyClosing) {
            const saved = await useDocumentStore.getState().saveDocumentToFile(d.id);
            if (!saved) return false;
          }
          runClose();
          return true;
        },
      },
      onConfirm: runClose,
    });
  };

  const mountQuickZipPack = async (file: File) => {
    const st = useDocumentStore.getState();
    try {
      const res = await useVaultStore.getState().importWonderdraftPack(file);
      if (res.count > 0) {
        st.pushToast(
          `Mounted Wonderdraft pack "${res.name}" (${res.count} symbols)!`,
          "success",
        );
      } else {
        st.pushToast(`No PNG/WebP symbols found inside "${file.name}"`, "warning");
      }
    } catch (err) {
      st.pushToast(`Failed importing Wonderdraft zip: ${String(err)}`, "warning");
    }
  };

  const handleOpenHubClick = () => {
    useDocumentStore.getState().openExternalMapImportEmpty();
  };

  const handleQuickOpenPicker = async () => {
    const res = await useDocumentStore.getState().openDocumentFromPicker("all", {
      onPickedZip: mountQuickZipPack,
    });
    if (res === "unsupported") {
      fileInputRef.current?.click();
    }
  };

  const handleOpenFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const kind = classifyImportFile(file.name);
      if (kind === "unsupported") {
        useDocumentStore
          .getState()
          .pushToast(buildUnsupportedFileToast(file.name), "warning");
        return;
      }
      if (kind === "asset_zip") {
        await mountQuickZipPack(file);
        return;
      }
      const buf = new Uint8Array(await file.arrayBuffer());
      if (kind === "wonderdraft" || kind === "dungeondraft" || kind === "image") {
        useDocumentStore.getState().openExternalMapImport(file.name, buf);
      } else {
        const text = new TextDecoder("utf-8").decode(buf);
        const ok = useDocumentStore.getState().loadDocumentJson(text);
        if (!ok) {
          useDocumentStore.getState().openExternalMapImport(file.name, buf);
        } else {
          useDocumentStore
            .getState()
            .pushToast(
              `Opened ${file.name} · Press Ctrl+S to bind disk Auto-Save`,
              "success",
            );
        }
      }
    } finally {
      e.target.value = "";
    }
  };

  const handleTabListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (renamingDocId) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const list = tablistRef.current;
    if (!list) return;
    const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    if (tabs.length === 0) return;
    const idx = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (idx < 0) return;
    e.preventDefault();
    let nextIdx = idx;
    if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;
    else if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
    const targetDoc = documents[nextIdx];
    if (targetDoc) {
      useDocumentStore.getState().switchDocument(targetDoc.id);
      tabs[nextIdx].focus();
    }
  };

  const handleTabListWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const list = tablistRef.current;
    if (!list || list.scrollWidth <= list.clientWidth + 1) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      list.scrollLeft += e.deltaY;
    }
  };

  const openTabContextMenu = (e: React.MouseEvent, docId: string) => {
    e.preventDefault();
    const st = useDocumentStore.getState();
    const targetIdx = st.documents.findIndex((d) => d.id === docId);
    const targetDoc = st.documents[targetIdx];
    const hasTabsToRight = targetIdx >= 0 && targetIdx < st.documents.length - 1;
    onOpenContextMenu(e.clientX, e.clientY, "Map Tab Options", [
      {
        type: "item",
        id: "tab-save",
        label: "Save .dcmap Project",
        shortcut: "Ctrl+S",
        onSelect: () => {
          st.switchDocument(docId);
          handleSaveDcMap(docId, false);
        },
      },
      {
        type: "item",
        id: "tab-save-as",
        label: "Save As… (Choose Location)",
        shortcut: "Ctrl+Shift+S",
        onSelect: () => {
          st.switchDocument(docId);
          handleSaveDcMap(docId, true);
        },
      },
      {
        type: "item",
        id: "tab-rename",
        label: "Rename Map…",
        onSelect: () => {
          if (targetDoc) startInlineRename(docId, targetDoc.meta.title);
        },
      },
      {
        type: "item",
        id: "tab-dup",
        label: "Duplicate Map Tab",
        onSelect: () => st.duplicateDocument(docId),
      },
      {
        type: "item",
        id: "tab-resize",
        label: "Resize Canvas & Map Settings…",
        shortcut: "Ctrl+Shift+R",
        onSelect: () => {
          st.switchDocument(docId);
          st.setResizeMapModalOpen(true);
        },
      },
      {
        type: "item",
        id: "tab-export",
        label: "Open Export Studio…",
        shortcut: "Ctrl+E",
        onSelect: () => {
          st.switchDocument(docId);
          st.setExportModalOpen(true);
        },
      },
      { type: "separator" },
      {
        type: "item",
        id: "tab-close-others",
        label: "Close Other Tabs",
        disabled: documents.length <= 1,
        onSelect: () => requestCloseMany("others", docId),
      },
      {
        type: "item",
        id: "tab-close-right",
        label: "Close Tabs to the Right",
        disabled: !hasTabsToRight,
        onSelect: () => requestCloseMany("right", docId),
      },
      {
        type: "item",
        id: "tab-close",
        label: "Close Tab",
        danger: true,
        disabled: documents.length <= 1,
        onSelect: () => requestCloseDoc(docId),
      },
    ]);
  };

  const openNewMapContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const st = useDocumentStore.getState();
    const last = loadLastNewMapSettings(st.preferences);
    onOpenContextMenu(e.clientX, e.clientY, "New Map & Showcases", [
      {
        type: "item",
        id: "new-map-studio",
        label: "New Battlemap… (Choose Size & Preset)",
        shortcut: "Ctrl+N",
        onSelect: () => st.setNewMapModalOpen(true, "battlemap"),
      },
      {
        type: "item",
        id: "new-quick-blank",
        label: `Quick Blank Battlemap (${last.widthCells}×${last.heightCells} · ${last.ppi} PPI)`,
        onSelect: () =>
          st.newDocument({
            widthCells: last.widthCells,
            heightCells: last.heightCells,
            ppi: last.ppi,
            gridType: last.gridType,
            baseTerrainAssetId: last.baseTerrainAssetId,
            baseTerrainTransparent: last.baseTerrainTransparent,
            starterLevels: last.starterLevels,
            targetProfile: {
              kind: last.battlemapCategory,
              cellScaleValue: last.cellScaleValue,
              cellScaleUnit: last.cellScaleUnit,
              tvDiagonalInches: last.tvDiagonalInches,
              tvResWidth: last.tvResWidth,
              tvResHeight: last.tvResHeight,
              paperSize: last.paperSize,
              paperOrientation: last.paperOrientation,
            },
          }),
      },
      {
        type: "item",
        id: "new-world-atlas",
        label: "New World Atlas… (Size & Landmass Wizard)",
        onSelect: () => st.setNewMapModalOpen(true, "world"),
      },
      {
        type: "item",
        id: "import-external-map",
        label: "Import Image (JPG/PNG), Wonderdraft, or Dungeondraft Map…",
        onSelect: () => {
          st.openExternalMapImportEmpty();
        },
      },
      { type: "separator" },
      {
        type: "submenu",
        id: "open-showcase-maps",
        label: "Open Showcase Map",
        items: [
          { type: "label", id: "sc-lbl-new", label: "New 3-Floor Showcase Maps" },
          {
            id: "new-bramblebrook-farm",
            label: "Bramblebrook Mill & Homestead (48×27 · 3F)",
            onSelect: () => st.openShowcaseBramblebrookFarm(),
          },
          {
            id: "new-dryad-forest",
            label: "Heartwood Glade of the Elder Dryad (48×27 · 3F)",
            onSelect: () => st.openShowcaseDryadForest(),
          },
          {
            id: "new-sunspire-oasis",
            label: "Sunspire Oasis Bazaar & Djinn Vault (48×27 · 3F)",
            onSelect: () => st.openShowcaseSunspireOasis(),
          },
          { type: "separator" },
          { type: "label", id: "sc-lbl-bm", label: "Battlemap Showcases" },
          {
            id: "new-sovereign-city-college",
            label: "Sovereign's Ley College — City Quarter (48×54 · 4F)",
            onSelect: () => st.openShowcaseSovereignCityCollege(),
          },
          {
            id: "new-sovereign-college",
            label: "Sovereign's Ley College Courtyard (48×27 · 3F)",
            onSelect: () => st.openShowcaseSovereignCollege(),
          },
          {
            id: "new-sovereign-temple",
            label: "Cathedral of the Sovereign (48×54 · B3–5F)",
            onSelect: () => st.openShowcaseSovereignTemple(),
          },
          {
            id: "new-berlin-funicular",
            label: "Berlin Magi-Punk Funicular (48×27)",
            onSelect: () => st.openShowcaseFunicular(),
          },
          {
            id: "new-harvest-hollow",
            label: "Harvest-Hollow Manor (48×27 · 4F)",
            onSelect: () => st.openShowcaseHarvestHollow(),
          },
          {
            id: "new-hidden-sloop",
            label: "Hidden Cove & Stolen Sloop (48×27)",
            onSelect: () => st.openShowcaseHiddenSloop(),
          },
          {
            id: "new-lake-yacht",
            label: "Lake Shore & Sky-Yacht (48×27)",
            onSelect: () => st.openShowcaseLakeYacht(),
          },
          { type: "separator" },
          { type: "label", id: "sc-lbl-world", label: "World Atlas Showcases" },
          {
            id: "new-world-trofraderra",
            label: "Tro'fraderra (54×37 Restored + Reference Wipe)",
            onSelect: () => {
              st.openTrofraderraWorld();
              useVaultStore.getState().setActiveCategory("symbol");
            },
          },
          {
            id: "new-world-showcase",
            label: "The Shattered Reach",
            onSelect: () => {
              st.openShowcaseWorld();
              useVaultStore.getState().setActiveCategory("symbol");
            },
          },
        ],
      },
    ]);
  };

  const filteredPopoverDocs = mapsQuery.trim()
    ? documents.filter((d) =>
        d.meta.title.toLowerCase().includes(mapsQuery.trim().toLowerCase()),
      )
    : documents;

  return (
    <header className="dc-header">
      {/* 1. Adaptive Studio Brand */}
      <div className="dc-brand" title="Dice Chaos Compass — Local-First TTRPG Cartography Studio">
        <DiceLogo size={24} />
        <span className="dc-brand-full">DICE CHAOS COMPASS</span>
        <span className="dc-brand-short" aria-hidden="true">
          DICE CHAOS
        </span>
      </div>

      {/* 2. Fluid Scrollable Map Tab Strip + Pinned Strip Actions (outside role="tablist") */}
      <div className="dc-tabs-rail">
        <div
          ref={tablistRef}
          className="dc-tabs"
          role="tablist"
          aria-label="Open Maps"
          {...({ focusgroup: "tablist nomemory" } as Record<string, string>)}
          onKeyDown={handleTabListKeyDown}
          onWheel={handleTabListWheel}
        >
          <span ref={startSentinelRef} className="dc-tab-sentinel" aria-hidden="true" />
          {documents.map((doc, idx) => {
            const isActive = doc.id === activeDoc.id;
            const isDirty = Boolean(dirtyDocIds[doc.id]);
            const isRenaming = renamingDocId === doc.id;
            const isDropTarget = dropTargetTabId === doc.id && draggingTabId !== doc.id;
            const shortcutHint = idx < 9 ? ` · Alt+${idx + 1}` : "";
            return (
              <div
                key={doc.id}
                role="presentation"
                className={`dc-tab-slot ${isActive ? "active" : ""} ${isDropTarget ? "drop-target" : ""} ${draggingTabId === doc.id ? "dragging" : ""}`}
                draggable={!isRenaming}
                onDragStart={(e) => {
                  setDraggingTabId(doc.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", doc.id);
                }}
                onDragOver={(e) => {
                  if (!draggingTabId || draggingTabId === doc.id) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dropTargetTabId !== doc.id) setDropTargetTabId(doc.id);
                }}
                onDragLeave={() => {
                  if (dropTargetTabId === doc.id) setDropTargetTabId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const fromId = draggingTabId || e.dataTransfer.getData("text/plain");
                  if (fromId && fromId !== doc.id) {
                    useDocumentStore.getState().reorderDocument(fromId, doc.id);
                  }
                  setDraggingTabId(null);
                  setDropTargetTabId(null);
                }}
                onDragEnd={() => {
                  setDraggingTabId(null);
                  setDropTargetTabId(null);
                }}
                onAuxClick={(e) => {
                  if (e.button === 1 && documents.length > 1) {
                    e.preventDefault();
                    requestCloseDoc(doc.id);
                  }
                }}
                onContextMenu={(e) => openTabContextMenu(e, doc.id)}
              >
                {isRenaming ? (
                  <div className="dc-tab-rename-wrap">
                    {doc.mode === "world" ? (
                      <Globe size={12} className="dc-tab-mode-icon world" aria-hidden="true" />
                    ) : (
                      <MapIcon size={12} className="dc-tab-mode-icon battlemap" aria-hidden="true" />
                    )}
                    <input
                      ref={renameInputRef}
                      type="text"
                      className="dc-tab-rename-input"
                      aria-label="Rename map"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={commitInlineRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitInlineRename();
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          e.stopPropagation();
                          setRenamingDocId(null);
                        }
                      }}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    tabIndex={isActive ? 0 : -1}
                    {...(isActive ? ({ focusgroupstart: "" } as Record<string, string>) : {})}
                    className="dc-tab"
                    title={`${doc.meta.title} (${doc.canvas.widthCells}×${doc.canvas.heightCells})${isDirty ? " · Unsaved edits" : ""}${shortcutHint} · Double-click to rename · Middle-click to close`}
                    onClick={() => useDocumentStore.getState().switchDocument(doc.id)}
                    onDoubleClick={() => startInlineRename(doc.id, doc.meta.title)}
                  >
                    {isDirty && <span className="dc-tab-dirty" aria-label="Unsaved changes" />}
                    {doc.mode === "world" ? (
                      <Globe size={12} className="dc-tab-mode-icon world" aria-hidden="true" />
                    ) : (
                      <MapIcon size={12} className="dc-tab-mode-icon battlemap" aria-hidden="true" />
                    )}
                    <span className="dc-tab-title">{doc.meta.title}</span>
                  </button>
                )}

                {documents.length > 1 && !isRenaming && (
                  <button
                    type="button"
                    className="dc-tab-close"
                    tabIndex={-1}
                    aria-label={`Close ${doc.meta.title}`}
                    title={`Close ${doc.meta.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      requestCloseDoc(doc.id);
                    }}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
          <span ref={endSentinelRef} className="dc-tab-sentinel" aria-hidden="true" />
        </div>

        {/* Pinned Strip Controls (outside role="tablist" so tablist contains only tabs) */}
        <div className="dc-tabs-actions">
          <button
            type="button"
            className="dc-mini-icon-btn dc-tabs-new-btn"
            title="New Map Studio — Choose Size, VTT / TV / Print Preset, or World Atlas (Ctrl+N · Right-click for Quick Blank & Showcases)"
            aria-label="New Map"
            onClick={() => {
              useDocumentStore.getState().setNewMapModalOpen(true, activeDoc.mode);
            }}
            onContextMenu={openNewMapContextMenu}
          >
            <Plus size={14} aria-hidden="true" />
          </button>

          {documents.length >= 2 && (
            <>
              <button
                ref={mapsTriggerRef}
                type="button"
                className="dc-maps-switcher-btn"
                popoverTarget={mapsPopoverId}
                aria-expanded={mapsPopoverOpen}
                aria-label={`All Open Maps (${documents.length})`}
                title={`All Open Maps (${documents.length}) — Switch, filter, or manage open tabs`}
              >
                <span className="dc-maps-count">{documents.length}</span>
                <ChevronDown size={12} aria-hidden="true" />
              </button>

              <div
                ref={mapsPopoverRef}
                id={mapsPopoverId}
                popover="auto"
                className="dc-maps-popover"
                aria-label="Open Maps"
              >
                <div className="dc-maps-popover-head">
                  <span className="dc-maps-popover-title">Open Maps ({documents.length})</span>
                  {documents.length > 1 && (
                    <button
                      type="button"
                      className="dc-maps-popover-link"
                      onClick={() => requestCloseMany("others", activeDoc.id)}
                    >
                      Close Others
                    </button>
                  )}
                </div>

                {documents.length >= 5 && (
                  <div className="dc-maps-popover-search">
                    <Search size={12} aria-hidden="true" />
                    <input
                      type="text"
                      placeholder="Filter open maps…"
                      aria-label="Filter open maps"
                      value={mapsQuery}
                      onChange={(e) => setMapsQuery(e.target.value)}
                    />
                  </div>
                )}

                <div className="dc-maps-popover-list dc-scroll">
                  {filteredPopoverDocs.length === 0 ? (
                    <div className="dc-maps-popover-empty">No matching maps</div>
                  ) : (
                    filteredPopoverDocs.map((doc) => {
                      const isActive = doc.id === activeDoc.id;
                      const isDirty = Boolean(dirtyDocIds[doc.id]);
                      const globalIdx = documents.findIndex((x) => x.id === doc.id);
                      return (
                        <div
                          key={doc.id}
                          className={`dc-maps-popover-row ${isActive ? "active" : ""}`}
                        >
                          <button
                            type="button"
                            className="dc-maps-popover-pick"
                            onClick={() => {
                              useDocumentStore.getState().switchDocument(doc.id);
                              closeMapsPopover();
                            }}
                          >
                            {doc.mode === "world" ? (
                              <Globe size={13} className="dc-tab-mode-icon world" aria-hidden="true" />
                            ) : (
                              <MapIcon size={13} className="dc-tab-mode-icon battlemap" aria-hidden="true" />
                            )}
                            <span className="dc-maps-popover-name">
                              {isDirty && (
                                <span
                                  className="dc-tab-dirty"
                                  style={{ display: "inline-block", marginRight: 6 }}
                                  aria-label="Unsaved"
                                />
                              )}
                              {doc.meta.title}
                            </span>
                            <span className="dc-maps-popover-meta">
                              {doc.canvas.widthCells}×{doc.canvas.heightCells}
                            </span>
                            {globalIdx >= 0 && globalIdx < 9 && (
                              <span className="dc-maps-popover-kbd">Alt+{globalIdx + 1}</span>
                            )}
                            {isActive && (
                              <Check size={12} style={{ color: "var(--accent-gold)", flexShrink: 0 }} aria-hidden="true" />
                            )}
                          </button>
                          {documents.length > 1 && (
                            <button
                              type="button"
                              className="dc-maps-popover-close"
                              aria-label={`Close ${doc.meta.title}`}
                              title={`Close ${doc.meta.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                requestCloseDoc(doc.id);
                              }}
                            >
                              <X size={11} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="dc-maps-popover-foot">
                  <button
                    type="button"
                    className="dc-maps-popover-foot-btn"
                    onClick={() => {
                      closeMapsPopover();
                      useDocumentStore.getState().setNewMapModalOpen(true, "battlemap");
                    }}
                  >
                    <Plus size={12} aria-hidden="true" />
                    <span>New Battlemap</span>
                  </button>
                  <button
                    type="button"
                    className="dc-maps-popover-foot-btn"
                    onClick={() => {
                      closeMapsPopover();
                      useDocumentStore.getState().setNewMapModalOpen(true, "world");
                    }}
                  >
                    <Globe size={12} aria-hidden="true" />
                    <span>New World Atlas</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 3. Cleanly Grouped Studio Action Toolbar */}
      <div
        ref={toolbarRef}
        className="dc-header-toolbar"
        role="toolbar"
        aria-label="Studio Actions"
        {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}
      >
        {/* Mode Switcher Group */}
        <div className="dc-toolbar-group" role="group" aria-label="Studio Mode">
          <div className="dc-mode-switch">
            <button
              type="button"
              className="dc-mode-pill"
              aria-pressed={activeDoc.mode === "battlemap"}
              aria-label="Battlemap Studio"
              title="Switch to Battlemap Studio"
              onClick={() => {
                useDocumentStore.getState().switchToBattlemapMode();
                const vs = useVaultStore.getState();
                if (vs.activeCategory === "symbol") {
                  vs.setActiveCategory("object");
                }
              }}
            >
              <MapIcon size={12} className="dc-mode-icon" aria-hidden="true" />
              <span className="dc-mode-label">Battlemap</span>
            </button>
            <button
              type="button"
              className="dc-mode-pill"
              aria-pressed={activeDoc.mode === "world"}
              aria-label="World Atlas Studio"
              title="Switch to World Atlas Studio (coastlines, themes, rivers, labels & symbols)"
              onClick={() => {
                useDocumentStore.getState().switchToWorldMode();
                useVaultStore.getState().setActiveCategory("symbol");
              }}
            >
              <Globe size={12} className="dc-mode-icon" aria-hidden="true" />
              <span className="dc-mode-label">World</span>
            </button>
          </div>
        </div>

        <span className="dc-toolbar-sep" role="separator" aria-orientation="vertical" />

        {/* History Group */}
        <div className="dc-toolbar-group" role="group" aria-label="History">
          <button
            type="button"
            className="dc-btn dc-btn-ghost dc-btn-icon"
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            aria-disabled={undoCount === 0 || undefined}
            onClick={() => {
              window.dispatchEvent(new CustomEvent("dc-cancel-transient-drag"));
              if (undoCount === 0) return;
              useDocumentStore.getState().undo();
            }}
          >
            <Undo2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost dc-btn-icon"
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            aria-disabled={redoCount === 0 || undefined}
            onClick={() => {
              window.dispatchEvent(new CustomEvent("dc-cancel-transient-drag"));
              if (redoCount === 0) return;
              useDocumentStore.getState().redo();
            }}
          >
            <Redo2 size={15} aria-hidden="true" />
          </button>
        </div>

        <span className="dc-toolbar-sep" role="separator" aria-orientation="vertical" />

        {/* Project File Group */}
        <div className="dc-toolbar-group" role="group" aria-label="Project Files">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT_BY_FILTER_PRESET.all}
            style={{ display: "none" }}
            onChange={(e) => void handleOpenFile(e)}
          />
          <button
            type="button"
            className="dc-btn dc-btn-ghost dc-btn-icon"
            title="Open Project or Import Map (Ctrl+O) · Drag & drop .dcmap, Wonderdraft, Dungeondraft, Images & Asset Packs · Right-click for quick OS picker"
            aria-label="Open or Import Map"
            onClick={handleOpenHubClick}
            onContextMenu={(e) => {
              e.preventDefault();
              const st = useDocumentStore.getState();
              const saved = getLocalAutosaveSummary();
              const entries: ContextMenuEntry[] = [
                {
                  type: "item",
                  id: "open-import-hub",
                  label: "Open & Import Studio…",
                  shortcut: "Ctrl+O",
                  onSelect: () => st.openExternalMapImportEmpty(),
                },
                {
                  type: "item",
                  id: "open-os-picker",
                  label: "Quick OS File Picker…",
                  shortcut: "Ctrl+Shift+O",
                  onSelect: () => void handleQuickOpenPicker(),
                },
              ];
              if (saved) {
                entries.push(
                  { type: "separator" },
                  {
                    type: "item",
                    id: "open-restore-autosave",
                    label: `Restore Local Autosave (${saved.docCount} map${saved.docCount === 1 ? "" : "s"})`,
                    onSelect: () => {
                      if (st.restoreAutosavedSession({ force: true })) {
                        st.pushToast("Restored last local workspace autosave", "success");
                      }
                    },
                  },
                );
              }
              onOpenContextMenu(e.clientX, e.clientY, "Open & Import Options", entries);
            }}
          >
            <FolderOpen size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost dc-btn-icon"
            style={{
              position: "relative",
              borderColor: activeAutosaveOn
                ? "rgba(16, 185, 129, 0.45)"
                : activeDirty
                  ? "rgba(229, 169, 60, 0.45)"
                  : undefined,
            }}
            title={
              activeSavedName
                ? `${activeAutosaveOn ? "Auto-Save ON" : "Auto-Save Paused"} → ${activeSavedName}${
                    activeLastSavedAt
                      ? ` · Last saved ${new Date(activeLastSavedAt).toLocaleTimeString()}`
                      : ""
                  } · Click to Save (Ctrl+S) · Right-click for Save As…`
                : "Save .dcmap Project — Choose save location & enable Auto-Save (Ctrl+S · Right-click for options)"
            }
            aria-label={activeAutosaveOn ? "Save .dcmap (Auto-Save On)" : "Save .dcmap"}
            onClick={() => handleSaveDcMap(undefined, false)}
            onContextMenu={(e) => {
              e.preventDefault();
              const st = useDocumentStore.getState();
              onOpenContextMenu(e.clientX, e.clientY, "Save & Auto-Save Options", [
                {
                  type: "item",
                  id: "save-now",
                  label: activeSavedName ? `Save Now (${activeSavedName})` : "Save & Choose Location…",
                  shortcut: "Ctrl+S",
                  onSelect: () => handleSaveDcMap(activeDoc.id, false),
                },
                {
                  type: "item",
                  id: "save-as",
                  label: "Save As… (Choose New Location)",
                  shortcut: "Ctrl+Shift+S",
                  onSelect: () => handleSaveDcMap(activeDoc.id, true),
                },
                { type: "separator" },
                {
                  type: "item",
                  id: "toggle-autosave",
                  label: activeSavedName
                    ? "Auto-Save to Chosen File"
                    : "Auto-Save (Save once to pick file)",
                  checked: activeAutosaveOn,
                  disabled: !activeSavedName,
                  onSelect: () => st.setDocAutosaveEnabled(activeDoc.id, !activeAutosaveOn),
                },
              ]);
            }}
          >
            <Save
              size={15}
              aria-hidden="true"
              style={{
                color: activeAutosaveOn ? "#34D399" : undefined,
              }}
            />
            {(activeAutosaveOn || activeDirty) && (
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: 4,
                  right: 4,
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: activeDirty ? "var(--accent-gold)" : "#10B981",
                  boxShadow: activeDirty
                    ? "0 0 6px rgba(229, 169, 60, 0.9)"
                    : "0 0 6px rgba(16, 185, 129, 0.9)",
                }}
              />
            )}
          </button>
        </div>

        <span className="dc-toolbar-sep" role="separator" aria-orientation="vertical" />

        {/* Studio Utilities & Primary Export CTA */}
        <div className="dc-toolbar-group" role="group" aria-label="Studio Utilities">
          <HeaderUpdatePill />
          <button
            type="button"
            className="dc-btn dc-btn-ghost dc-btn-icon"
            title="Studio Options & Preferences (Ctrl+,)"
            aria-label="Studio Preferences"
            onClick={() => useDocumentStore.getState().setPreferencesModalOpen(true)}
          >
            <Settings size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost dc-btn-icon"
            title="Keyboard Shortcuts (?)"
            aria-label="Keyboard Shortcuts"
            onClick={() => useDocumentStore.getState().setShortcutsModalOpen(true)}
          >
            <HelpCircle size={15} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="dc-btn dc-btn-gold dc-export-btn"
            title="Open Export Studio (Ctrl+E)"
            onClick={() => useDocumentStore.getState().setExportModalOpen(true)}
          >
            <Download size={14} aria-hidden="true" />
            <span>Export</span>
          </button>
        </div>
      </div>
    </header>
  );
});
