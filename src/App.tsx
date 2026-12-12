import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { APP_VERSION, formatReleaseTag } from "@/engine/appVersion";
import { isTauriRuntime } from "@/engine/bundledAssetBase";
import { hasWallSegmentCurves } from "@/engine/geometry";
import { getOnionSkinDirection, getOnionSkinReferenceLevel } from "@/engine/layerMeta";
import { DM_NOTE_BADGES, DM_NOTE_BADGE_META } from "@/engine/dmNoteMeta";
import { hydrateCustomFonts, registerBundledFonts } from "@/engine/fontLibraryEngine";
import { formatStatusBarCursor } from "@/engine/mapPresets";
import { describeSelection } from "@/engine/selectionInfo";
import { areScaleBarAndLegendPaired } from "@/engine/worldRenderer";
import {
  createDesktopCloseGuardHandler,
  formatStudioWindowTitle,
  getUnsavedDocuments,
} from "@/engine/unsavedCloseGuard";
import { requestConfirm, useConfirmStore } from "@/store/confirmStore";
import { useDocumentStore } from "@/store/documentStore";
import { useUpdaterStore } from "@/store/updaterStore";
import { useVaultStore } from "@/store/vaultStore";
import {
  ContextMenu,
  type ContextMenuEntry,
  type ContextMenuState,
} from "@/ui/common/ContextMenu";
import { ConfirmDialog } from "@/ui/common/ConfirmDialog";
import { StudioToastStack } from "@/ui/common/StudioToastStack";
import { AssetVaultDrawer } from "@/ui/vault/AssetVaultDrawer";
import { LeftToolRail } from "@/ui/workspace/LeftToolRail";
import { MapCanvas } from "@/ui/workspace/MapCanvas";
import { RightInspectorDock } from "@/ui/workspace/RightInspectorDock";
import { TopHeaderBar } from "@/ui/workspace/TopHeaderBar";
import { ConnectionsEntityDossierPopover } from "@/ui/workspace/ConnectionsDossierPopover";
import type { ToolId } from "@/types/map";

const LazyAssetVaultModal = lazy(() =>
  import("@/ui/vault/AssetVaultModal").then((m) => ({ default: m.AssetVaultModal })),
);
const LazyExportStudioModal = lazy(() =>
  import("@/ui/export/ExportStudioModal").then((m) => ({ default: m.ExportStudioModal })),
);
const LazyMapImportModal = lazy(() =>
  import("@/ui/modals/MapImportModal").then((m) => ({ default: m.MapImportModal })),
);
const LazyNewMapModal = lazy(() =>
  import("@/ui/modals/NewMapModal").then((m) => ({ default: m.NewMapModal })),
);
const LazyResizeMapModal = lazy(() =>
  import("@/ui/modals/ResizeMapModal").then((m) => ({ default: m.ResizeMapModal })),
);
const LazyPreferencesModal = lazy(() =>
  import("@/ui/modals/PreferencesModal").then((m) => ({ default: m.PreferencesModal })),
);
const LazyShortcutsModal = lazy(() =>
  import("@/ui/modals/ShortcutsModal").then((m) => ({ default: m.ShortcutsModal })),
);
const LazyUpdateModal = lazy(() =>
  import("@/ui/modals/UpdateModal").then((m) => ({ default: m.UpdateModal })),
);

export function isTextEditingTargetForUndo(target: HTMLElement | null): boolean {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || target.isContentEditable) return true;
  if (tag === "INPUT") {
    const inputType = ((target as HTMLInputElement).type || "text").toLowerCase();
    return !["range", "checkbox", "radio", "color", "button", "submit"].includes(inputType);
  }
  // Native <select> dropdowns have no text-editing undo buffer — allow Studio Ctrl+Z / Ctrl+Y.
  return false;
}

const TOOL_KEYS: Record<string, ToolId> = {
  v: "select",
  b: "terrain",
  h: "cave",
  w: "water",
  l: "wall",
  d: "portal",
  p: "path",
  o: "roof",
  s: "stamp",
  t: "template",
  z: "scatter",
  g: "light",
  n: "dm_note",
  m: "measure",
};

const WORLD_TOOL_KEYS: Record<string, ToolId> = {
  v: "select",
  b: "world_land",
  g: "world_biome",
  r: "world_river",
  p: "world_trail",
  k: "world_region",
  s: "stamp",
  t: "world_label",
  c: "world_crop",
  h: "world_theme",
  n: "dm_note",
  m: "measure",
};

const scheduleIdle = (fn: () => void) => {
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === "function") {
    win.requestIdleCallback(fn, { timeout: 1500 });
  } else {
    window.setTimeout(fn, 0);
  }
};

const StudioAutosaveScheduler: React.FC = React.memo(() => {
  const activeDocDirty = useDocumentStore((s) => Boolean(s.dirtyDocIds[s.activeDocId]));
  const activeDocAutosave = useDocumentStore((s) => Boolean(s.autosaveEnabledByDocId[s.activeDocId]));
  const activeDocUpdatedAt = useDocumentStore(
    (s) => (s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0]).meta.updatedAt,
  );
  const autosaveMinutes = useDocumentStore((s) => s.preferences.autosaveMinutes);

  // 1) Once a map has been saved to a chosen location, automatically flush edits to disk ~2.5s after changes settle.
  useEffect(() => {
    if (!activeDocDirty || !activeDocAutosave) return;
    const timer = window.setTimeout(() => {
      scheduleIdle(() => {
        const st = useDocumentStore.getState();
        void st.autosaveBoundFiles();
        st.autosaveSession(true);
      });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [activeDocDirty, activeDocAutosave, activeDocUpdatedAt]);

  // 2) Periodic workspace backup & file autosave honoring Preferences -> Autosave Interval
  useEffect(() => {
    if (!autosaveMinutes || autosaveMinutes <= 0) return;
    const ms = Math.max(30_000, autosaveMinutes * 60_000);
    const id = window.setInterval(() => {
      scheduleIdle(() => {
        const st = useDocumentStore.getState();
        if (Object.values(st.dirtyDocIds).some(Boolean)) {
          void st.autosaveBoundFiles();
          st.autosaveSession(true);
        }
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [autosaveMinutes]);

  return null;
});

const StudioWindowTitleSync: React.FC = React.memo(() => {
  const activeTitle = useDocumentStore(
    (s) => (s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0])?.meta.title,
  );
  const hasAnyUnsaved = useDocumentStore((s) =>
    s.documents.some((d) => Boolean(s.dirtyDocIds[d.id])),
  );

  useEffect(() => {
    const nextTitle = formatStudioWindowTitle(activeTitle, hasAnyUnsaved);
    document.title = nextTitle;
    if (!isTauriRuntime()) return;
    let cancelled = false;
    void import("@tauri-apps/api/window")
      .then(({ getCurrentWindow }) => {
        if (cancelled) return;
        const win = getCurrentWindow();
        if (win.label === "main") {
          void win.setTitle(nextTitle).catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTitle, hasAnyUnsaved]);

  return null;
});

const StudioUpdateScheduler: React.FC = React.memo(() => {
  const autoCheckUpdates = useDocumentStore((s) => s.preferences.autoCheckUpdates);

  useEffect(() => {
    void useUpdaterStore.getState().initEnvironment();
  }, []);

  useEffect(() => {
    if (autoCheckUpdates === false) return;
    const timer = window.setTimeout(() => {
      scheduleIdle(() => {
        void useUpdaterStore.getState().checkNow({ silent: true });
      });
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [autoCheckUpdates]);

  return null;
});

const StatusBarVersionBadge: React.FC = React.memo(() => {
  const status = useUpdaterStore((s) => s.status);
  const availableUpdate = useUpdaterStore((s) => s.availableUpdate);
  const skippedVersion = useDocumentStore((s) => s.preferences.skippedUpdateVersion);
  const hasVisibleUpdate = Boolean(
    availableUpdate &&
      (status === "ready_to_install" ||
        status === "downloading" ||
        skippedVersion !== availableUpdate.version),
  );

  return (
    <button
      type="button"
      onClick={() => useUpdaterStore.getState().setModalOpen(true)}
      title={
        hasVisibleUpdate && availableUpdate
          ? `Update ${formatReleaseTag(availableUpdate.version)} available — click to open Software Updates`
          : `Dice Chaos Compass ${formatReleaseTag(APP_VERSION)} — Click to check GitHub for updates`
      }
      style={{
        background: "none",
        border: "none",
        padding: 0,
        font: "inherit",
        cursor: "pointer",
        color: hasVisibleUpdate ? "var(--accent-gold)" : "var(--accent-emerald)",
      }}
    >
      {hasVisibleUpdate && availableUpdate
        ? `↑ UPDATE ${formatReleaseTag(availableUpdate.version).toUpperCase()} READY · ${formatReleaseTag(APP_VERSION)} · GPL-3.0`
        : `● ${formatReleaseTag(APP_VERSION)} · OFFLINE LOCAL-FIRST · GPL-3.0`}
    </button>
  );
});

const StudioStatusBar: React.FC = React.memo(() => {
  const assetById = useVaultStore((s) => s.assetById);
  const totalAssets = useVaultStore((s) => s.assets.length);
  const cursorGridPos = useDocumentStore((s) => s.cursorGridPos);
  const activeTool = useDocumentStore((s) => s.activeTool);
  const snapMode = useDocumentStore((s) => s.snapMode);
  const selection = useDocumentStore((s) => s.selection);
  const preferences = useDocumentStore((s) => s.preferences);
  const doc = useDocumentStore(
    (s) => s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const selectedDetails = useMemo(
    () => describeSelection(doc, selection, assetById),
    [doc, selection, assetById],
  );
  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId);

  return (
    <footer className="dc-statusbar">
      <div className="dc-status-group">
        <span>
          GRID:{" "}
          {cursorGridPos
            ? formatStatusBarCursor(cursorGridPos, doc, preferences)
            : "—"}
        </span>
        <span>TOOL: {activeTool.toUpperCase()}</span>
        <span>SNAP: {snapMode.toUpperCase()}</span>
        <span
          style={{
            maxWidth: 240,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
          title={activeLayer?.name ?? "—"}
        >
          LAYER: {activeLayer?.name ?? "—"}
        </span>
        {selectedDetails && (
          <span
            style={{
              color: selectedDetails.accentHex,
              fontWeight: 600,
              maxWidth: 260,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={`${selectedDetails.typeLabel}: ${selectedDetails.name}`}
          >
            SELECTED: {selectedDetails.typeLabel.toUpperCase()} · {selectedDetails.name}
          </span>
        )}
      </div>
      <div className="dc-status-group">
        <span>VAULT: {totalAssets} ASSETS INDEXED</span>
        <StatusBarVersionBadge />
      </div>
    </footer>
  );
});

const StudioModalsHost: React.FC<{
  onOpenContextMenu: (
    x: number,
    y: number,
    ariaLabel: string,
    entries: ContextMenuEntry[],
  ) => void;
}> = React.memo(({ onOpenContextMenu }) => {
  const vaultOpen = useDocumentStore((s) => s.vaultExpandedModal);
  const exportOpen = useDocumentStore((s) => s.exportModalOpen);
  const newMapOpen = useDocumentStore((s) => s.newMapModalOpen);
  const resizeMapOpen = useDocumentStore((s) => s.resizeMapModalOpen);
  const importOpen = useDocumentStore((s) => s.mapImportModalOpen);
  const prefsOpen = useDocumentStore((s) => s.preferencesModalOpen);
  const shortcutsOpen = useDocumentStore((s) => s.shortcutsModalOpen);
  const updateOpen = useUpdaterStore((s) => s.modalOpen);

  if (
    !vaultOpen &&
    !exportOpen &&
    !newMapOpen &&
    !resizeMapOpen &&
    !importOpen &&
    !prefsOpen &&
    !shortcutsOpen &&
    !updateOpen
  ) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      {vaultOpen && <LazyAssetVaultModal onOpenContextMenu={onOpenContextMenu} />}
      {exportOpen && <LazyExportStudioModal />}
      {newMapOpen && <LazyNewMapModal />}
      {resizeMapOpen && <LazyResizeMapModal />}
      {importOpen && <LazyMapImportModal />}
      {prefsOpen && <LazyPreferencesModal />}
      {shortcutsOpen && <LazyShortcutsModal />}
      {updateOpen && <LazyUpdateModal />}
    </Suspense>
  );
});

export const App: React.FC = () => {
  const initVault = useVaultStore((s) => s.initVault);

  const [menu, setMenu] = useState<ContextMenuState>({
    open: false,
    x: 0,
    y: 0,
    ariaLabel: "Context Menu",
    entries: [],
  });

  const openContextMenu = useCallback(
    (x: number, y: number, ariaLabel: string, entries: ContextMenuEntry[]) => {
      setMenu({ open: true, x, y, ariaLabel, entries });
    },
    [],
  );

  const closeContextMenu = useCallback(() => {
    setMenu((m) => (m.open ? { ...m, open: false } : m));
  }, []);

  useEffect(() => {
    registerBundledFonts();
    void hydrateCustomFonts();
    initVault();
    useDocumentStore.getState().restoreAutosavedSession();
  }, [initVault]);

  // Warn before closing browser tab / refreshing page when any open map has unsaved edits
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const st = useDocumentStore.getState();
      if (getUnsavedDocuments(st.documents, st.dirtyDocIds).length > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // Native Tauri v2 Desktop Close Guard: intercepts OS X / Alt+F4 / Cmd+Q and offers Save / Discard / Cancel
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;

    void import("@tauri-apps/api/window")
      .then(async ({ getCurrentWindow }) => {
        if (disposed) return;
        const win = getCurrentWindow();
        if (win.label !== "main") return;

        const guard = createDesktopCloseGuardHandler({
          getDocuments: () => useDocumentStore.getState().documents,
          getDirtyDocIds: () => useDocumentStore.getState().dirtyDocIds,
          isConfirmOpen: () => Boolean(useConfirmStore.getState().active),
          openConfirm: requestConfirm,
          saveDocument: (docId) => useDocumentStore.getState().saveDocumentToFile(docId),
          destroyWindow: () => win.destroy(),
        });

        const stop = await win.onCloseRequested((event) => {
          guard.onCloseRequested(event);
        });
        if (disposed) {
          stop();
        } else {
          unlisten = stop;
        }
      })
      .catch(() => {
        // Ignore if window API is unavailable outside Tauri desktop builds
      });

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  // Global studio keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (useConfirmStore.getState().active) return;
      const target = e.target as HTMLElement | null;
      const st = useDocumentStore.getState();
      const lower = e.key.toLowerCase();

      if (e.ctrlKey || e.metaKey) {
        const isZ = lower === "z" || e.code === "KeyZ";
        const isY = lower === "y" || e.code === "KeyY";
        if (isZ && !e.shiftKey && !e.altKey) {
          if (isTextEditingTargetForUndo(target)) return;
          e.preventDefault();
          const cancelDetail = { cancelledActiveStroke: false };
          window.dispatchEvent(
            new CustomEvent("dc-cancel-transient-drag", { detail: cancelDetail }),
          );
          if (cancelDetail.cancelledActiveStroke) {
            st.pushToast("Cancelled active stroke", "info");
            return;
          }
          st.undo({ notifyIfEmpty: true });
          return;
        }
        if ((isY && !e.altKey) || (isZ && e.shiftKey && !e.altKey)) {
          if (isTextEditingTargetForUndo(target)) return;
          e.preventDefault();
          window.dispatchEvent(new CustomEvent("dc-cancel-transient-drag"));
          st.redo();
          return;
        }
      }

      const isTextInput = Boolean(
        target && (target.tagName === "SELECT" || isTextEditingTargetForUndo(target)),
      );
      if (isTextInput) return;

      if (e.ctrlKey || e.metaKey) {
        if (lower === "c") {
          e.preventDefault();
          st.copySelection();
          return;
        }
        if (lower === "v") {
          e.preventDefault();
          const activeDoc = st.getActiveDoc();
          const pt = st.cursorGridPos ?? {
            x: activeDoc.canvas.widthCells / 2,
            y: activeDoc.canvas.heightCells / 2,
          };
          st.pasteAt(pt.x, pt.y);
          return;
        }
        if (lower === "d") {
          e.preventDefault();
          st.duplicateSelection();
          return;
        }
        if (lower === "n") {
          e.preventDefault();
          st.setNewMapModalOpen(true, st.getActiveDoc().mode);
          return;
        }
        if (lower === "r" && e.shiftKey) {
          e.preventDefault();
          st.setResizeMapModalOpen(true);
          return;
        }
        if (lower === "e") {
          e.preventDefault();
          st.setExportModalOpen(true);
          return;
        }
        if (e.key === ",") {
          e.preventDefault();
          st.setPreferencesModalOpen(true);
          return;
        }
        if (lower === "o" || e.code === "KeyO") {
          e.preventDefault();
          if (e.shiftKey) {
            void st
              .openDocumentFromPicker("all", {
                onPickedZip: async (file) => {
                  try {
                    const res = await useVaultStore.getState().importWonderdraftPack(file);
                    if (res.count > 0) {
                      st.pushToast(
                        `Mounted Wonderdraft pack "${res.name}" (${res.count} symbols)!`,
                        "success",
                      );
                    } else {
                      st.pushToast(
                        `No PNG/WebP symbols found inside "${file.name}"`,
                        "warning",
                      );
                    }
                  } catch (err) {
                    st.pushToast(
                      `Failed importing Wonderdraft zip: ${String(err)}`,
                      "warning",
                    );
                  }
                },
              })
              .then((res) => {
                if (res === "unsupported") {
                  st.openExternalMapImportEmpty();
                }
              });
          } else {
            st.openExternalMapImportEmpty();
          }
          return;
        }
        if (lower === "s") {
          e.preventDefault();
          void st.saveDocumentToFile(undefined, { saveAs: e.shiftKey });
          return;
        }
        return;
      }

      if (e.key === "Escape") {
        if (st.referenceAlignState) {
          st.cancelReferenceTwoPointAlign();
          st.pushToast("Cancelled 2-Point Landmark Alignment", "info");
          return;
        }
        if (st.canvasEdgeResizeMode) {
          st.setCanvasEdgeResizeMode(false);
          return;
        }
        if (st.selection) {
          st.setSelection(null);
          return;
        }
      }
      if (e.key === "Backspace" && st.referenceAlignState) {
        e.preventDefault();
        st.stepBackReferenceAlign();
        return;
      }

      if (e.shiftKey && lower === "s") {
        e.preventDefault();
        st.toggleSnapEnabled();
        return;
      }
      if (e.shiftKey && lower === "g") {
        e.preventDefault();
        const curDoc = st.getActiveDoc();
        const activeLv = curDoc.levels.find((lv) => lv.id === curDoc.activeLevelId);
        const refLv = getOnionSkinReferenceLevel(curDoc, st.ghostOptions.targetLevelId);
        if (curDoc.mode === "world" && !refLv) {
          st.pushToast("Add another Realm first to overlay Ghost alignment coastlines");
          return;
        }
        const next = !st.showOnionSkin;
        st.setShowOnionSkin(next);
        const dir = activeLv && refLv ? getOnionSkinDirection(activeLv, refLv) : null;
        st.pushToast(
          next
            ? refLv
              ? curDoc.mode === "world"
                ? `Ghost Realm ON (${refLv.shortCode} — ${refLv.name})`
                : `Ghost Blueprint ON (${refLv.shortCode} ${dir === "up" ? "above" : "below"})`
              : "Ghost Blueprint ON"
            : curDoc.mode === "world"
              ? "Ghost Realm OFF"
              : "Ghost Blueprint OFF",
        );
        return;
      }
      if (e.shiftKey && lower === "i") {
        e.preventDefault();
        const next = !st.isolateActiveFloor;
        st.setIsolateActiveFloor(next);
        const curDoc = st.getActiveDoc();
        const activeLv = curDoc.levels.find((lv) => lv.id === curDoc.activeLevelId);
        st.pushToast(
          next
            ? `Solo Floor ON — Isolating ${activeLv?.shortCode ?? "active floor"}`
            : `Stack View ON — Showing lower floors beneath ${activeLv?.shortCode ?? "active floor"}`,
        );
        return;
      }
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        st.stepActiveLayer(e.key === "ArrowUp" ? "up" : "down");
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && /^[1-9]$/.test(e.key)) {
        const tabIdx = Number(e.key) - 1;
        const targetDoc = st.documents[tabIdx];
        if (targetDoc) {
          e.preventDefault();
          st.switchDocument(targetDoc.id);
        }
        return;
      }
      if (
        !e.altKey &&
        !st.selection &&
        st.multiSelectedObjects.length > 0 &&
        (e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown")
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 1.0 : 0.25;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        st.bulkMoveSelectedObjects(dx, dy, true);
        return;
      }

      if (e.key === "F2") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("dc-rename-active-layer"));
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("dc-focus-vault-search"));
        return;
      }
      if (e.key === "\\" && !e.shiftKey && !e.altKey) {
        const curDoc = st.getActiveDoc();
        e.preventDefault();
        if (curDoc.referenceOverlay) {
          const nextVis = !curDoc.referenceOverlay.visible;
          st.updateReferenceOverlay({ visible: nextVis }, false);
          st.pushToast(nextVis ? "Reference Trace ON" : "Reference Trace OFF", "info");
        } else {
          st.toggleReferencePanel();
        }
        return;
      }
      if (e.key === "PageUp") {
        e.preventDefault();
        st.stepLevel("up");
        return;
      }
      if (e.key === "PageDown") {
        e.preventDefault();
        st.stepLevel("down");
        return;
      }
      if (e.key === "?") {
        st.setShortcutsModalOpen(!st.shortcutsModalOpen);
        return;
      }
      if (lower === "f") {
        window.dispatchEvent(new CustomEvent("dc-fit-screen"));
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (st.selection) {
          e.preventDefault();
          st.deleteSelection();
        } else if (st.multiSelectedObjects.length > 0) {
          e.preventDefault();
          st.bulkDeleteSelectedObjects();
        } else if (st.multiSelectedWorldEntities.length > 0) {
          e.preventDefault();
          st.bulkDeleteSelectedWorldEntities();
        }
        return;
      }
      if (lower === "q") {
        if (st.selection?.kind === "object") st.transformSelectedObject("rotCCW");
        else if (st.selection?.kind === "wall") {
          st.rotateWall(st.selection.layerId, st.selection.id, -Math.PI / 12, true);
        } else if (!st.selection && st.multiSelectedObjects.length > 0) {
          st.bulkRotateSelectedObjects(-Math.PI / 12, "group", true);
        } else if (
          st.activeTool === "wall" &&
          (st.wallDrawMode === "box" || st.wallDrawMode === "circle")
        ) {
          const nextDeg = (st.wallBoxRotationDeg + 345) % 360;
          st.setBrushParams({ wallBoxRotationDeg: nextDeg });
          st.pushToast(`Wall Angle: ${nextDeg}°`);
        } else if (st.activeTool === "roof" && st.roofDrawMode === "box") {
          st.setBrushParams({ roofRotateBoxRidge: !st.roofRotateBoxRidge });
          st.pushToast("Rotated Box Roof Ridge 90°");
        } else if (st.activeTool === "roof") {
          st.setBrushParams({ roofSunAngleDeg: (st.roofSunAngleDeg + 345) % 360 });
        } else if (st.activeTool === "template") {
          st.setTemplateTransform({ rotationRad: st.templateRotationRad - Math.PI / 12 });
        } else {
          st.setBrushParams({ stampRotationRad: st.stampRotationRad - Math.PI / 12 });
        }
        return;
      }
      if (lower === "e") {
        if (st.selection?.kind === "object") {
          st.transformSelectedObject("rotCW");
        } else if (st.selection?.kind === "wall") {
          st.rotateWall(st.selection.layerId, st.selection.id, Math.PI / 12, true);
        } else if (!st.selection && st.multiSelectedObjects.length > 0) {
          st.bulkRotateSelectedObjects(Math.PI / 12, "group", true);
        } else if (
          st.activeTool === "wall" &&
          (st.wallDrawMode === "box" || st.wallDrawMode === "circle")
        ) {
          const nextDeg = (st.wallBoxRotationDeg + 15) % 360;
          st.setBrushParams({ wallBoxRotationDeg: nextDeg });
          st.pushToast(`Wall Angle: ${nextDeg}°`);
        } else if (st.activeTool === "roof" && st.roofDrawMode === "box") {
          st.setBrushParams({ roofRotateBoxRidge: !st.roofRotateBoxRidge });
          st.pushToast("Rotated Box Roof Ridge 90°");
        } else if (st.activeTool === "roof") {
          st.setBrushParams({ roofSunAngleDeg: (st.roofSunAngleDeg + 15) % 360 });
        } else if (st.activeTool === "cave") {
          const nextMode = st.caveDrawMode === "erase" ? "cave_brush" : "erase";
          st.setBrushParams({ caveDrawMode: nextMode });
        } else if (st.activeTool === "water") {
          const nextMode = st.waterDrawMode === "erase" ? "lake_brush" : "erase";
          st.setBrushParams({ waterDrawMode: nextMode });
        } else if (st.activeTool === "terrain") {
          const nextMode = st.terrainMode === "erase" ? "flood" : "erase";
          st.setBrushParams({ terrainMode: nextMode });
        } else if (st.activeTool === "template") {
          st.setTemplateTransform({ rotationRad: st.templateRotationRad + Math.PI / 12 });
        } else {
          st.setBrushParams({ stampRotationRad: st.stampRotationRad + Math.PI / 12 });
        }
        return;
      }
      if (lower === "c") {
        const sel = st.selection;
        if (
          sel &&
          (sel.kind === "wall" ||
            sel.kind === "path" ||
            sel.kind === "roof" ||
            sel.kind === "water" ||
            sel.kind === "world_river" ||
            sel.kind === "world_trail" ||
            sel.kind === "world_region")
        ) {
          const curDoc = st.getActiveDoc();
          const layer = curDoc.layers.find((l) => l.id === sel.layerId);
          let shape: { points: { x: number; y: number }[]; closed: boolean; curved: boolean; segmentCurves?: Array<number | null> } | null = null;
          let noun = "section";
          if (sel.kind === "wall") {
            const w = layer?.walls?.find((x) => x.id === sel.id);
            if (w) { shape = w; noun = "wall section"; }
          } else if (sel.kind === "path") {
            const p = layer?.paths?.find((x) => x.id === sel.id);
            if (p) { shape = { points: p.points, closed: false, curved: p.curved !== false, segmentCurves: p.segmentCurves }; noun = "line section"; }
          } else if (sel.kind === "roof") {
            const rf = layer?.roofs?.find((x) => x.id === sel.id);
            if (rf && rf.style !== "cone") { shape = { points: rf.points, closed: false, curved: Boolean(rf.curved), segmentCurves: rf.segmentCurves }; noun = "roof ridge"; }
          } else if (sel.kind === "water") {
            const wr = layer?.waterRegions?.find((x) => x.id === sel.id);
            if (wr) { shape = { points: wr.points, closed: wr.shape !== "river", curved: wr.curved ?? wr.kind !== "chasm", segmentCurves: wr.segmentCurves }; noun = wr.shape === "river" ? "channel section" : "shore section"; }
          } else if (sel.kind === "world_river") {
            const r = curDoc.world?.rivers.find((x) => x.id === sel.id);
            if (r) { shape = { points: r.points, closed: false, curved: r.curved, segmentCurves: r.segmentCurves }; noun = "river span"; }
          } else if (sel.kind === "world_trail") {
            const t = curDoc.world?.trails.find((x) => x.id === sel.id);
            if (t) { shape = { points: t.points, closed: false, curved: t.curved, segmentCurves: t.segmentCurves }; noun = "route segment"; }
          } else if (sel.kind === "world_region") {
            const reg = curDoc.world?.regions.find((x) => x.id === sel.id);
            if (reg) { shape = { points: reg.polygon, closed: true, curved: Boolean(reg.curved), segmentCurves: reg.segmentCurves }; noun = "realm border"; }
          }
          if (shape) {
            if (st.selectedWallSegmentIndex !== null) {
              const segIdx = st.selectedWallSegmentIndex;
              const nowCurved = st.toggleEntitySegmentCurve(sel, segIdx, "90");
              st.pushToast(
                nowCurved
                  ? `Curved ${noun} #${segIdx + 1} (90° arch)`
                  : `Straightened ${noun} #${segIdx + 1}`,
              );
            } else if (shape.curved || hasWallSegmentCurves(shape)) {
              st.flattenEntityCurves(sel);
              st.pushToast(`Straightened all ${noun}s`);
            } else {
              st.bendSelectedIntoCurve();
            }
          }
          return;
        }
        if (st.activeTool === "wall") {
          const nextCurved = !st.wallCurved;
          st.setBrushParams({ wallCurved: nextCurved });
          st.pushToast(
            st.wallDrawMode === "free"
              ? nextCurved
                ? "Next Wall Section: Curved Arc (click end, then pull bow)"
                : "Next Wall Section: Straight"
              : nextCurved
                ? "Wall Tool: Curved Walls"
                : "Wall Tool: Straight Walls",
          );
          return;
        }
        if (st.activeTool === "path") {
          const nextCurved = !st.pathCurved;
          st.setBrushParams({ pathCurved: nextCurved });
          st.pushToast(
            nextCurved
              ? "Next Line Section: Curved Arc (click end, then pull bow)"
              : "Next Line Section: Straight",
          );
          return;
        }
        if (st.activeTool === "roof") {
          st.setBrushParams({ roofCurved: !st.roofCurved });
          st.pushToast(st.roofCurved ? "Roof Ridge: Straight" : "Roof Ridge: Curved");
          return;
        }
        if (st.activeTool === "water") {
          st.setBrushParams({ waterCurved: !st.waterCurved });
          st.pushToast(st.waterCurved ? "Water Edges: Straight" : "Water Edges: Smooth");
          return;
        }
        if (st.activeTool === "world_river") {
          st.setBrushParams({ worldRiverCurved: !st.worldRiverCurved });
          st.pushToast(st.worldRiverCurved ? "World River: Straight" : "World River: Curved");
          return;
        }
        if (st.activeTool === "terrain" && st.terrainMode === "polygon") {
          const nextCurved = !st.terrainPolygonCurved;
          st.setBrushParams({ terrainPolygonCurved: nextCurved });
          st.pushToast(
            nextCurved
              ? "Next Polygon Edge: Curved Arc (click end, then pull bow)"
              : "Next Polygon Edge: Straight",
          );
          return;
        }
        if (st.activeTool === "world_trail") {
          st.setBrushParams({ worldTrailCurved: !st.worldTrailCurved });
          st.pushToast(st.worldTrailCurved ? "World Route: Straight" : "World Route: Curved");
          return;
        }
      }
      if (e.key === "[" || e.key === "]") {
        const dir = e.key === "]" ? 1 : -1;
        if (st.activeTool === "world_land") {
          st.setBrushParams({
            worldLandRadiusCells: Math.max(0.5, Math.min(8.5, Math.round((st.worldLandRadiusCells + dir * 0.35) * 100) / 100)),
          });
        } else if (st.activeTool === "world_biome") {
          st.setBrushParams({
            worldBiomeRadiusCells: Math.max(0.8, Math.min(10, Math.round((st.worldBiomeRadiusCells + dir * 0.4) * 100) / 100)),
          });
        } else if (st.activeTool === "terrain") {
          st.setBrushParams({ brushRadiusCells: Math.max(0.2, Math.min(8, Math.round((st.brushRadiusCells + dir * 0.2) * 100) / 100)) });
        } else if (st.activeTool === "wall") {
          if (st.wallDrawMode === "split" && st.wallSplitSubMode === "breach") {
            st.setBrushParams({
              wallBreachWidthCells: Math.max(
                0.6,
                Math.min(6.0, Math.round((st.wallBreachWidthCells + dir * 0.25) * 100) / 100),
              ),
            });
          } else if (st.wallDrawMode === "corridor") {
            st.setBrushParams({
              wallCorridorWidthCells: Math.max(
                1.0,
                Math.min(6.0, Math.round((st.wallCorridorWidthCells + dir * 0.25) * 100) / 100),
              ),
            });
          } else {
            st.setBrushParams({
              wallThicknessCells: Math.max(
                0.16,
                Math.min(0.85, Math.round((st.wallThicknessCells + dir * 0.04) * 100) / 100),
              ),
            });
          }
        } else if (st.activeTool === "path") {
          st.setBrushParams({ pathWidthCells: Math.max(0.3, Math.min(10, Math.round((st.pathWidthCells + dir * 0.2) * 100) / 100)) });
        } else if (st.activeTool === "roof") {
          st.setBrushParams({ roofWidthCells: Math.max(1.2, Math.min(20, Math.round((st.roofWidthCells + dir * 0.5) * 10) / 10)) });
        } else if (st.selection?.kind === "roof") {
          const rf = st
            .getActiveDoc()
            .layers.find((l) => l.id === st.selection!.layerId)
            ?.roofs?.find((x) => x.id === st.selection!.id);
          if (rf && rf.style !== "cone") {
            const nextW = Math.max(1.2, Math.min(20, Math.round((rf.widthCells + dir * 0.5) * 10) / 10));
            st.updateRoof(st.selection.layerId, rf.id, { widthCells: nextW }, true);
          }
        } else if (st.activeTool === "portal") {
          st.setBrushParams({ activePortalWidthCells: Math.max(0.7, Math.min(3.5, Math.round((st.activePortalWidthCells + dir * 0.15) * 100) / 100)) });
        } else if (st.activeTool === "light") {
          st.setBrushParams({ activeLightRadiusCells: Math.max(1, Math.min(24, st.activeLightRadiusCells + dir * 0.5)) });
        } else if (st.activeTool === "cave") {
          if (st.caveDrawMode === "entrance") {
            st.setBrushParams({
              caveEntranceWidthCells: Math.max(
                1.0,
                Math.min(6.0, Math.round((st.caveEntranceWidthCells + dir * 0.25) * 100) / 100),
              ),
            });
          } else {
            st.setBrushParams({
              caveBrushRadiusCells: Math.max(
                0.75,
                Math.min(6.0, Math.round((st.caveBrushRadiusCells + dir * 0.25) * 100) / 100),
              ),
            });
          }
        } else if (st.activeTool === "water") {
          if (st.waterDrawMode === "river_path") {
            st.setBrushParams({
              waterRiverWidthCells: Math.max(
                0.75,
                Math.min(8.0, Math.round((st.waterRiverWidthCells + dir * 0.25) * 100) / 100),
              ),
            });
          } else {
            st.setBrushParams({
              waterBrushRadiusCells: Math.max(
                0.65,
                Math.min(6.0, Math.round((st.waterBrushRadiusCells + dir * 0.25) * 100) / 100),
              ),
            });
          }
        } else if (st.activeTool === "template") {
          st.setTemplateTransform({
            scale: Math.max(0.35, Math.min(3.0, Math.round((st.templateScale + dir * 0.1) * 100) / 100)),
          });
        } else if (st.activeTool === "stamp" && st.stampEraseMode) {
          st.setBrushParams({
            stampEraseRadiusCells: Math.max(0.4, Math.min(8.0, Math.round((st.stampEraseRadiusCells + dir * 0.25) * 100) / 100)),
          });
        } else if (st.activeTool === "select" && !st.selection && st.multiSelectedObjects.length > 0) {
          st.bulkScaleSelectedObjects(dir > 0 ? 1.1 : 1 / 1.1, true, undefined, true);
        } else {
          const maxScale = st.getActiveDoc().mode === "world" ? 8.0 : 4.0;
          st.setBrushParams({ stampScale: Math.max(0.25, Math.min(maxScale, Math.round((st.stampScale + dir * 0.1) * 100) / 100)) });
        }
        return;
      }
      if (st.activeTool === "dm_note" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < DM_NOTE_BADGES.length) {
          e.preventDefault();
          const badge = DM_NOTE_BADGES[idx];
          const meta = DM_NOTE_BADGE_META[badge];
          st.setDmNoteDefaults({ badge, colorHex: meta.defaultColorHex });
          st.pushToast(`DM Pin Badge: ${meta.label} (${meta.hotkey})`);
          return;
        }
      }
      if (st.activeTool === "world_land" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const landModes: Record<string, "raise" | "lower" | "smooth" | "lake_carve" | "lake_erase"> = {
          "1": "raise",
          "2": "lower",
          "3": "smooth",
          "4": "lake_carve",
          "5": "lake_erase",
        };
        if (landModes[e.key]) {
          st.setBrushParams({ worldLandMode: landModes[e.key] });
          return;
        }
      }
      if (st.activeTool === "wall" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const wallModes: Record<string, "free" | "box" | "circle" | "arc" | "split" | "corridor"> = {
          "1": "free",
          "2": "box",
          "3": "circle",
          "4": "arc",
          "5": "split",
          "6": "corridor",
        };
        if (wallModes[e.key]) {
          st.setBrushParams({ wallDrawMode: wallModes[e.key] });
          return;
        }
      }
      if (st.activeTool === "roof" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const roofModes: Record<string, "ridge_path" | "box" | "cone" | "auto_room"> = {
          "1": "ridge_path",
          "2": "box",
          "3": "cone",
          "4": "auto_room",
        };
        if (roofModes[e.key]) {
          st.setBrushParams({ roofDrawMode: roofModes[e.key] });
          return;
        }
      }
      if (st.activeTool === "water" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const waterModes: Record<string, "lake_brush" | "river_path" | "polygon" | "erase"> = {
          "1": "lake_brush",
          "2": "river_path",
          "3": "polygon",
          "4": "erase",
        };
        if (waterModes[e.key]) {
          st.setBrushParams({ waterDrawMode: waterModes[e.key] });
          return;
        }
      }
      if (st.activeTool === "terrain" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tModes: Record<string, "brush" | "flood" | "replace" | "rect" | "polygon" | "erase"> = {
          "1": "brush",
          "2": "flood",
          "3": "replace",
          "4": "rect",
          "5": "polygon",
          "6": "erase",
        };
        if (tModes[e.key]) {
          st.setBrushParams({ terrainMode: tModes[e.key] });
          return;
        }
      }
      if (st.activeTool === "cave" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const caveModes: Record<string, "cave_brush" | "dungeon_rect" | "polygon" | "erase" | "entrance"> = {
          "1": "cave_brush",
          "2": "dungeon_rect",
          "3": "polygon",
          "4": "erase",
          "5": "entrance",
        };
        if (caveModes[e.key]) {
          st.setBrushParams({ caveDrawMode: caveModes[e.key] });
          return;
        }
      }
      const activeDocMode = st.getActiveDoc().mode;
      if (activeDocMode === "world") {
        // World Mode zoom-adaptive fine nudging for labels, sub-map pins & cartographic overlays
        if (
          st.selection &&
          (st.selection.kind === "world_label" ||
            st.selection.kind === "world_pin" ||
            st.selection.kind === "world_overlay") &&
          ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
        ) {
          e.preventDefault();
          const step =
            st.zoomPercent >= 250
              ? e.shiftKey
                ? 0.25
                : 0.05
              : e.shiftKey
                ? 0.5
                : 0.12;
          const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
          const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
          const curDoc = st.getActiveDoc();
          const w = curDoc.world;
          if (st.selection.kind === "world_label") {
            const lbl = w?.labels.find((x) => x.id === st.selection!.id);
            if (lbl) st.updateWorldLabel(lbl.id, { x: lbl.x + dx, y: lbl.y + dy }, true);
          } else if (st.selection.kind === "world_pin") {
            const pin = w?.subMapPins.find((x) => x.id === st.selection!.id);
            if (pin) st.updateWorldSubMapPin(pin.id, { x: pin.x + dx, y: pin.y + dy }, true);
          } else if (w) {
            const clampX = (v: number) =>
              Math.round(Math.max(0.5, Math.min(curDoc.canvas.widthCells - 0.5, v)) * 20) / 20;
            const clampY = (v: number) =>
              Math.round(Math.max(0.5, Math.min(curDoc.canvas.heightCells - 0.5, v)) * 20) / 20;
            const ovId = st.selection.id;
            const paired =
              (ovId === "scaleBar" || ovId === "legend") &&
              st.worldOverlayLinkPair &&
              !e.altKey &&
              areScaleBarAndLegendPaired(w);
            if (ovId === "compass") {
              st.updateWorldOverlays(
                { compass: { x: clampX(w.overlays.compass.x + dx), y: clampY(w.overlays.compass.y + dy) } },
                true,
              );
            } else if (ovId === "scaleBar") {
              st.updateWorldOverlays(
                {
                  scaleBar: {
                    x: clampX(w.overlays.scaleBar.x + dx),
                    y: clampY(w.overlays.scaleBar.y + dy),
                  },
                  ...(paired && w.overlays.legend
                    ? {
                        legend: {
                          x: clampX(w.overlays.legend.x + dx),
                          y: clampY(w.overlays.legend.y + dy),
                        },
                      }
                    : {}),
                },
                true,
              );
            } else if (ovId === "legend" && w.overlays.legend) {
              st.updateWorldOverlays(
                {
                  legend: {
                    x: clampX(w.overlays.legend.x + dx),
                    y: clampY(w.overlays.legend.y + dy),
                  },
                  ...(paired
                    ? {
                        scaleBar: {
                          x: clampX(w.overlays.scaleBar.x + dx),
                          y: clampY(w.overlays.scaleBar.y + dy),
                        },
                      }
                    : {}),
                },
                true,
              );
            }
          }
          return;
        }
        if (lower === "a" && !e.ctrlKey && !e.metaKey && !e.altKey) {
          st.selectWorldBiomeTarget("atmosphere");
          st.setActiveTool("world_biome");
          return;
        }
        if (WORLD_TOOL_KEYS[lower]) {
          if (WORLD_TOOL_KEYS[lower] === "world_biome" && st.worldBiomeTarget === "atmosphere") {
            st.selectWorldBiomeTarget("land");
          }
          st.setActiveTool(WORLD_TOOL_KEYS[lower]);
          if (WORLD_TOOL_KEYS[lower] === "stamp") {
            useVaultStore.getState().setActiveCategory("symbol");
          }
          return;
        }
      }

      if (lower === "k" && activeDocMode === "battlemap") {
        st.setBrushParams({ terrainMode: e.shiftKey ? "replace" : "flood" });
        st.setActiveTool("terrain");
        return;
      }
      if (lower === "r" && st.activeTool === "terrain") {
        st.setBrushParams({ terrainMode: "rect" });
        return;
      }
      if (lower === "u" && st.activeTool === "stamp") {
        const nextOrder = st.stampPlacementOrder === "above" ? "below" : "above";
        st.setBrushParams({ stampPlacementOrder: nextOrder });
        st.pushToast(
          nextOrder === "below"
            ? "Stamp Order: Place BELOW overlapping / last asset"
            : "Stamp Order: Place ABOVE existing assets",
        );
        return;
      }
      if (lower === "x") {
        if (st.selection?.kind === "object") {
          st.transformSelectedObject("flipX");
        } else if (st.selection?.kind === "portal") {
          const p = st
            .getActiveDoc()
            .layers.find((l) => l.id === st.selection!.layerId)
            ?.portals?.find((x) => x.id === st.selection!.id);
          if (p) {
            st.updatePortal(st.selection.layerId, p.id, { swingInvert: !p.swingInvert }, true);
            st.pushToast(!p.swingInvert ? "Door Swing: Outward" : "Door Swing: Inward");
          }
        } else if (st.selection?.kind === "roof") {
          const rf = st
            .getActiveDoc()
            .layers.find((l) => l.id === st.selection!.layerId)
            ?.roofs?.find((x) => x.id === st.selection!.id);
          if (rf) {
            st.updateRoof(st.selection.layerId, rf.id, { flipSlope: !rf.flipSlope }, true);
            st.pushToast("Flipped Roof Slope Direction");
          }
        } else if (st.activeTool === "roof") {
          const next = !st.roofFlipSlope;
          st.setBrushParams({ roofFlipSlope: next });
          st.pushToast("Flipped Roof Slope Direction");
        } else if (st.activeTool === "portal") {
          const next = !st.activePortalSwingInvert;
          st.setBrushParams({ activePortalSwingInvert: next });
          st.pushToast(next ? "Door Swing Preview: Outward" : "Door Swing Preview: Inward");
        } else {
          st.setBrushParams({ stampFlipX: !st.stampFlipX });
        }
        return;
      }
      if (lower === "y") {
        if (st.selection?.kind === "object") {
          st.transformSelectedObject("flipY");
          return;
        }
        if (st.selection?.kind === "portal") {
          const p = st
            .getActiveDoc()
            .layers.find((l) => l.id === st.selection!.layerId)
            ?.portals?.find((x) => x.id === st.selection!.id);
          if (p) {
            st.updatePortal(st.selection.layerId, p.id, { hingeFlip: !p.hingeFlip }, true);
            st.pushToast(!p.hingeFlip ? "Door Hinge: Right Jamb" : "Door Hinge: Left Jamb");
          }
          return;
        }
        if (st.activeTool === "portal") {
          const next = !st.activePortalHingeFlip;
          st.setBrushParams({ activePortalHingeFlip: next });
          st.pushToast(next ? "Door Hinge Preview: Right Jamb" : "Door Hinge Preview: Left Jamb");
          return;
        }
      }

      // Arrow keys nudge selected prop or light precisely (zoom-adaptive fine step in World Mode)
      if (
        st.selection &&
        (st.selection.kind === "object" || st.selection.kind === "light") &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        const step =
          activeDocMode === "world"
            ? st.zoomPercent >= 250
              ? e.shiftKey
                ? 0.25
                : 0.05
              : e.shiftKey
                ? 0.5
                : 0.12
            : e.shiftKey
              ? 1.0
              : 0.25;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const layer = st.getActiveDoc().layers.find((l) => l.id === st.selection!.layerId);
        if (st.selection.kind === "object") {
          const o = layer?.objects?.find((x) => x.id === st.selection!.id);
          if (o) st.updateObjectStamp(st.selection.layerId, o.id, { x: o.x + dx, y: o.y + dy }, true);
        } else {
          const l = layer?.lights?.find((x) => x.id === st.selection!.id);
          if (l) st.updateLight(st.selection.layerId, l.id, { x: l.x + dx, y: l.y + dy }, true);
        }
        return;
      }

      if (st.getActiveDoc().mode === "battlemap" && TOOL_KEYS[lower]) {
        if (lower === "b") {
          st.setBrushParams({ terrainMode: "brush" });
        }
        st.setActiveTool(TOOL_KEYS[lower]);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="dc-app-shell">
      <StudioAutosaveScheduler />
      <StudioUpdateScheduler />
      <StudioWindowTitleSync />
      <TopHeaderBar onOpenContextMenu={openContextMenu} />

      <main className="dc-workspace">
        <LeftToolRail />

        <div className="dc-center-column">
          <MapCanvas onOpenContextMenu={openContextMenu} />
          <AssetVaultDrawer onOpenContextMenu={openContextMenu} />
        </div>

        <RightInspectorDock onOpenContextMenu={openContextMenu} />
      </main>

      <StudioStatusBar />

      {/* Native Popover Context Menu */}
      <ContextMenu menu={menu} onClose={closeContextMenu} />

      {/* Lazy-mounted Native <dialog> Modals (zero startup cost when closed!) */}
      <StudioModalsHost onOpenContextMenu={openContextMenu} />

      {/* Read-Only DiceChaosConnections Entity Dossier Popover (Unified Data Spine) */}
      <ConnectionsEntityDossierPopover />

      {/* Centralized Native <dialog> Confirmation Modal (always top-most in Top Layer) */}
      <ConfirmDialog />

      {/* Non-blocking Toast Notifications */}
      <StudioToastStack />
    </div>
  );
};
