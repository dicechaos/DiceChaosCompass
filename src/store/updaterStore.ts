import { create } from "zustand";
import { APP_VERSION, formatReleaseTag, getDefaultUpdateChannel } from "@/engine/appVersion";
import { getUnsavedDocuments } from "@/engine/unsavedCloseGuard";
import {
  checkForUpdates,
  downloadPendingUpdate,
  getFallbackWebEnv,
  getUpdaterEnvironment,
  installPendingUpdateAndRestart,
  openReleasePage,
  type AvailableUpdateInfo,
  type UpdaterEnvInfo,
  type UpdaterErrorKind,
} from "@/engine/updaterEngine";
import { requestConfirm } from "@/store/confirmStore";
import { useDocumentStore } from "@/store/documentStore";
import type { UpdateChannel } from "@/types/map";

export type UpdaterStatus =
  | "idle"
  | "checking"
  | "up_to_date"
  | "available"
  | "downloading"
  | "ready_to_install"
  | "installing"
  | "error";

export interface UpdaterStoreState {
  env: UpdaterEnvInfo;
  envLoaded: boolean;
  status: UpdaterStatus;
  availableUpdate: AvailableUpdateInfo | null;
  downloadedBytes: number;
  totalBytes: number | null;
  lastCheckedAt: number | null;
  errorKind: UpdaterErrorKind | null;
  errorMessage: string | null;
  modalOpen: boolean;

  initEnvironment: () => Promise<UpdaterEnvInfo>;
  getEffectiveChannel: () => UpdateChannel;
  setModalOpen: (open: boolean) => void;
  checkNow: (opts?: { silent?: boolean; channelOverride?: UpdateChannel }) => Promise<void>;
  downloadUpdate: () => Promise<void>;
  requestInstallAndRestart: (deps?: {
    installFn?: () => Promise<void>;
    saveDocFn?: (docId: string) => Promise<boolean>;
  }) => Promise<void>;
  skipAvailableVersion: () => void;
  openCurrentReleaseOnGitHub: () => Promise<void>;
}

export const useUpdaterStore = create<UpdaterStoreState>((set, get) => ({
  env: getFallbackWebEnv(APP_VERSION),
  envLoaded: false,
  status: "idle",
  availableUpdate: null,
  downloadedBytes: 0,
  totalBytes: null,
  lastCheckedAt: null,
  errorKind: null,
  errorMessage: null,
  modalOpen: false,

  initEnvironment: async () => {
    const env = await getUpdaterEnvironment();
    set({ env, envLoaded: true });
    return env;
  },

  getEffectiveChannel: () => {
    const prefs = useDocumentStore.getState().preferences;
    if (prefs.updateChannel === "stable" || prefs.updateChannel === "beta") {
      return prefs.updateChannel;
    }
    const { env } = get();
    return env.defaultChannel ?? getDefaultUpdateChannel(APP_VERSION);
  },

  setModalOpen: (modalOpen) => set({ modalOpen }),

  checkNow: async (opts) => {
    const silent = Boolean(opts?.silent);
    const prev = get();
    if (prev.status === "checking" || prev.status === "downloading" || prev.status === "installing") {
      return;
    }

    let env = prev.env;
    if (!prev.envLoaded) {
      env = await get().initEnvironment();
    }

    const channel = opts?.channelOverride ?? get().getEffectiveChannel();
    set({
      status: "checking",
      errorKind: null,
      errorMessage: null,
    });

    const outcome = await checkForUpdates(channel, { currentVersion: env.currentVersion });
    const now = Date.now();

    if (outcome.status === "available") {
      const skipped = useDocumentStore.getState().preferences.skippedUpdateVersion;
      const isSkipped = Boolean(skipped && skipped === outcome.update.version);
      set({
        status: "available",
        availableUpdate: outcome.update,
        downloadedBytes: 0,
        totalBytes: null,
        lastCheckedAt: now,
        errorKind: null,
        errorMessage: null,
      });
      if (!silent || !isSkipped) {
        useDocumentStore
          .getState()
          .pushToast(
            `Update ${formatReleaseTag(outcome.update.version)} is available on GitHub`,
            "info",
          );
      }
      return;
    }

    if (outcome.status === "up_to_date") {
      set({
        status: "up_to_date",
        availableUpdate: null,
        downloadedBytes: 0,
        totalBytes: null,
        lastCheckedAt: now,
        errorKind: null,
        errorMessage: null,
      });
      if (!silent) {
        useDocumentStore
          .getState()
          .pushToast(
            `Dice Chaos Compass ${formatReleaseTag(outcome.currentVersion)} is up to date`,
            "success",
          );
      }
      return;
    }

    // Error handling: silent startup checks stay quiet when offline or before first signed manifest
    if (silent && (outcome.errorKind === "offline" || outcome.errorKind === "no_manifest")) {
      set({
        status: "idle",
        lastCheckedAt: now,
        errorKind: null,
        errorMessage: null,
      });
      return;
    }

    set({
      status: "error",
      lastCheckedAt: now,
      errorKind: outcome.errorKind,
      errorMessage: outcome.message,
    });
    if (!silent) {
      useDocumentStore.getState().pushToast(outcome.message, "warning");
    }
  },

  downloadUpdate: async () => {
    const { availableUpdate, status } = get();
    if (!availableUpdate || status === "downloading" || status === "installing") return;
    if (!availableUpdate.canSelfUpdate) {
      await openReleasePage(availableUpdate.releaseUrl);
      return;
    }

    set({
      status: "downloading",
      downloadedBytes: 0,
      totalBytes: null,
      errorKind: null,
      errorMessage: null,
    });

    try {
      await downloadPendingUpdate((progress) => {
        set({
          downloadedBytes: progress.downloadedBytes,
          totalBytes: progress.totalBytes,
        });
      });
      set({
        status: "ready_to_install",
        errorKind: null,
        errorMessage: null,
      });
      useDocumentStore
        .getState()
        .pushToast(
          `Update ${formatReleaseTag(availableUpdate.version)} verified and ready to install`,
          "success",
        );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isSig = /signature|minisign|verify/i.test(msg);
      set({
        status: "error",
        errorKind: isSig ? "signature" : "unknown",
        errorMessage: msg,
      });
      useDocumentStore.getState().pushToast(`Update download failed: ${msg}`, "warning");
    }
  },

  requestInstallAndRestart: async (deps) => {
    const { availableUpdate, status } = get();
    if (!availableUpdate || status !== "ready_to_install") return;

    const doInstall = async () => {
      set({ status: "installing", errorKind: null, errorMessage: null });
      const docStore = useDocumentStore.getState();
      try {
        await docStore.autosaveBoundFiles();
        docStore.autosaveSession(true);
      } catch {
        // Best-effort autosave snapshot prior to restart
      }
      try {
        const installFn = deps?.installFn ?? installPendingUpdateAndRestart;
        await installFn();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        set({
          status: "error",
          errorKind: "unknown",
          errorMessage: `Installation failed: ${msg}`,
        });
        useDocumentStore.getState().pushToast(`Failed to install update: ${msg}`, "warning");
      }
    };

    const docStore = useDocumentStore.getState();
    const dirtyDocs = getUnsavedDocuments(docStore.documents, docStore.dirtyDocIds);
    if (dirtyDocs.length === 0) {
      await doInstall();
      return;
    }

    const saveDoc = deps?.saveDocFn ?? ((id: string) => useDocumentStore.getState().saveDocumentToFile(id));
    const tag = formatReleaseTag(availableUpdate.version);

    requestConfirm({
      title:
        dirtyDocs.length === 1
          ? `Save "${dirtyDocs[0].meta.title}" before updating to ${tag}?`
          : `Save ${dirtyDocs.length} unsaved maps before updating to ${tag}?`,
      message:
        dirtyDocs.length === 1
          ? "Installing this update will restart Dice Chaos Compass. Save your unsaved changes before restarting?"
          : "Installing this update will restart Dice Chaos Compass. The following maps have unsaved changes:",
      items: dirtyDocs.length > 1 ? dirtyDocs.map((d) => d.meta.title) : undefined,
      hint: "Save & Update saves each map first — cancelling any Save dialog keeps your session open.",
      tone: "danger",
      secondaryAction: {
        label: dirtyDocs.length === 1 ? "Save & Update" : "Save All & Update",
        tone: "gold",
        onAction: async () => {
          for (const d of dirtyDocs) {
            const saved = await saveDoc(d.id);
            if (!saved) return false;
          }
          await doInstall();
          return true;
        },
      },
      confirmLabel: "Discard & Update",
      cancelLabel: "Cancel",
      onConfirm: async () => {
        await doInstall();
      },
    });
  },

  skipAvailableVersion: () => {
    const { availableUpdate } = get();
    if (!availableUpdate) return;
    useDocumentStore.getState().updatePreferences({
      skippedUpdateVersion: availableUpdate.version,
    });
    set({ modalOpen: false });
    useDocumentStore
      .getState()
      .pushToast(
        `Skipped update notifications for ${formatReleaseTag(availableUpdate.version)}`,
        "info",
      );
  },

  openCurrentReleaseOnGitHub: async () => {
    const { availableUpdate, env } = get();
    await openReleasePage(availableUpdate?.releaseUrl ?? env.releasesUrl);
  },
}));
