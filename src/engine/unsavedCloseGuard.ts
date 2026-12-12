import type { ConfirmRequest } from "@/store/confirmStore";
import type { DcMapDocument } from "@/types/map";

const STUDIO_APP_TITLE = "Dice Chaos Compass";

/**
 * Returns every open document that currently has unsaved changes, preserving tab order.
 */
export function getUnsavedDocuments(
  documents: ReadonlyArray<DcMapDocument>,
  dirtyDocIds: Record<string, boolean>,
): DcMapDocument[] {
  return documents.filter((d) => Boolean(dirtyDocIds[d.id]));
}

/**
 * Formats the browser tab / desktop window title with a subtle `●` unsaved dot whenever
 * any open document has unsaved edits.
 */
export function formatStudioWindowTitle(
  activeDocTitle: string | undefined,
  hasUnsavedChanges: boolean,
): string {
  const cleanTitle = (activeDocTitle ?? "").replace(/\.dcmap$/i, "").trim();
  const base = cleanTitle ? `${cleanTitle} — ${STUDIO_APP_TITLE}` : STUDIO_APP_TITLE;
  return hasUnsavedChanges ? `● ${base}` : base;
}

export interface UnsavedCloseConfirmCopy {
  title: string;
  message: string;
  items?: string[];
  secondaryLabel: string;
  confirmLabel: string;
  cancelLabel: string;
  hint: string;
}

/**
 * Generates consistent confirmation dialog copy for closing the studio with 1 or more unsaved maps.
 */
export function buildUnsavedCloseConfirmCopy(
  dirtyDocs: ReadonlyArray<Pick<DcMapDocument, "meta">>,
): UnsavedCloseConfirmCopy {
  if (dirtyDocs.length === 1) {
    return {
      title: `Unsaved changes in "${dirtyDocs[0].meta.title}"`,
      message:
        "Closing Dice Chaos Compass will discard your unsaved edits. Would you like to save before closing?",
      secondaryLabel: "Save & Close",
      confirmLabel: "Discard & Close",
      cancelLabel: "Cancel",
      hint: "Save & Close immediately saves bound .dcmap files or lets you choose a save location.",
    };
  }
  return {
    title: `Unsaved changes in ${dirtyDocs.length} maps`,
    message: `${dirtyDocs.length} maps have unsaved changes. Closing Dice Chaos Compass will discard unsaved edits:`,
    items: dirtyDocs.map((d) => d.meta.title),
    secondaryLabel: "Save All & Close",
    confirmLabel: "Discard & Close",
    cancelLabel: "Cancel",
    hint: "Save All & Close saves each map in order — cancelling any Save dialog keeps the app open.",
  };
}

export interface DesktopCloseGuardDeps {
  getDocuments: () => ReadonlyArray<DcMapDocument>;
  getDirtyDocIds: () => Record<string, boolean>;
  isConfirmOpen: () => boolean;
  openConfirm: (req: ConfirmRequest) => void;
  saveDocument: (docId: string) => Promise<boolean>;
  destroyWindow: () => Promise<void> | void;
}

export interface DesktopCloseEventLike {
  preventDefault: () => void;
}

/**
 * Pure, testable Tauri v2 `onCloseRequested` coordinator:
 * - Clean state (0 unsaved docs) -> allows instant OS close without prompting.
 * - Dirty state -> prevents immediate close and opens the themed 3-button Obsidian confirm dialog
 *   (Save [All] & Close / Discard & Close / Cancel), guarding against duplicate clicks and cancelled
 *   OS Save pickers.
 */
export function createDesktopCloseGuardHandler(deps: DesktopCloseGuardDeps): {
  onCloseRequested: (event: DesktopCloseEventLike) => void;
  isClosingConfirmed: () => boolean;
} {
  let allowClose = false;

  const onCloseRequested = (event: DesktopCloseEventLike) => {
    if (allowClose) return;
    const dirtyDocs = getUnsavedDocuments(deps.getDocuments(), deps.getDirtyDocIds());
    if (dirtyDocs.length === 0) return;

    event.preventDefault();
    if (deps.isConfirmOpen()) return;

    const copy = buildUnsavedCloseConfirmCopy(dirtyDocs);
    deps.openConfirm({
      title: copy.title,
      message: copy.message,
      items: copy.items,
      hint: copy.hint,
      tone: "danger",
      confirmLabel: copy.confirmLabel,
      cancelLabel: copy.cancelLabel,
      secondaryAction: {
        label: copy.secondaryLabel,
        tone: "gold",
        onAction: async () => {
          for (const d of dirtyDocs) {
            const saved = await deps.saveDocument(d.id);
            if (!saved) return false;
          }
          allowClose = true;
          await deps.destroyWindow();
          return true;
        },
      },
      onConfirm: async () => {
        allowClose = true;
        await deps.destroyWindow();
      },
    });
  };

  return {
    onCloseRequested,
    isClosingConfirmed: () => allowClose,
  };
}
