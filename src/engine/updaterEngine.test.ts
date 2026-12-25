/// <reference types="vite/client" />
import { beforeEach, describe, expect, it, vi } from "vitest";
import pkg from "../../package.json";
import tauriConf from "../../src-tauri/tauri.conf.json";

const cargoTomlGlobs = import.meta.glob("../../src-tauri/Cargo.toml", {
  query: "?raw",
  eager: true,
  import: "default",
}) as Record<string, string>;
import {
  APP_VERSION,
  compareSemver,
  formatReleaseTag,
  getDefaultUpdateChannel,
  getReleaseUrlForVersion,
  isNewerVersion,
  isPrereleaseVersion,
} from "@/engine/appVersion";
import {
  checkForUpdatesViaWeb,
  formatBytes,
  getFallbackWebEnv,
  parseReleaseNotesBlocks,
} from "@/engine/updaterEngine";
import { useConfirmStore } from "@/store/confirmStore";
import { useDocumentStore } from "@/store/documentStore";
import { useUpdaterStore } from "@/store/updaterStore";

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("GitHub Auto-Updater — SemVer, Manifest Resolution, Release Notes & Unsaved-Work Guard", () => {
  beforeEach(() => {
    useConfirmStore.setState({ active: null });
    useUpdaterStore.setState({
      env: getFallbackWebEnv(APP_VERSION),
      envLoaded: true,
      status: "idle",
      availableUpdate: null,
      downloadedBytes: 0,
      totalBytes: null,
      lastCheckedAt: null,
      errorKind: null,
      errorMessage: null,
      modalOpen: false,
    });
    useDocumentStore.getState().updatePreferences({
      autoCheckUpdates: true,
      updateChannel: undefined,
      skippedUpdateVersion: undefined,
    });
  });

  it("keeps package.json, tauri.conf.json, Cargo.toml, and APP_VERSION synchronized and embeds a valid Ed25519 pubkey", () => {
    const cargoToml = Object.values(cargoTomlGlobs)[0] ?? "";
    const cargoVersionMatch = cargoToml.match(/^version\s*=\s*"([^"]+)"/m);
    expect(cargoVersionMatch?.[1]).toBe(pkg.version);
    expect(APP_VERSION).toBe(pkg.version);
    expect(tauriConf.version).toBe(pkg.version);
    expect(tauriConf.bundle.createUpdaterArtifacts).toBe(true);
    expect(tauriConf.plugins?.updater?.pubkey.length).toBeGreaterThan(40);
    expect(tauriConf.plugins?.updater?.endpoints.length).toBeGreaterThanOrEqual(1);
    expect(tauriConf.plugins?.updater?.endpoints[0]).toContain("dicechaos/DiceChaosCompass");
  });

  it("compares SemVer 2.0.0 prerelease & stable versions accurately", () => {
    expect(compareSemver("1.0.0-beta.2", "1.0.0-beta.3")).toBe(-1);
    expect(compareSemver("1.0.0-beta.3", "1.0.0-beta.10")).toBe(-1);
    expect(compareSemver("1.0.0-beta.10", "1.0.0-rc.1")).toBe(-1);
    expect(compareSemver("1.0.0-rc.1", "1.0.0")).toBe(-1);
    expect(compareSemver("v1.0.0", "1.0.0")).toBe(0);
    expect(compareSemver("1.0.1", "1.0.0")).toBe(1);

    expect(isNewerVersion("v1.0.0-beta.3", "1.0.0-beta.2")).toBe(true);
    expect(isNewerVersion("1.0.0", "1.0.0-beta.2")).toBe(true);
    expect(isNewerVersion("1.0.0-beta.2", "1.0.0-beta.2")).toBe(false);
    expect(isNewerVersion("1.0.0-beta.1", "1.0.0-beta.2")).toBe(false);

    expect(isPrereleaseVersion("1.0.0-beta.2")).toBe(true);
    expect(isPrereleaseVersion("1.0.0")).toBe(false);
    expect(getDefaultUpdateChannel("1.0.0-beta.2")).toBe("beta");
    expect(getDefaultUpdateChannel("1.0.0")).toBe("stable");
    expect(formatReleaseTag("1.0.0-beta.3")).toBe("v1.0.0-beta.3");
    expect(getReleaseUrlForVersion("1.0.0-beta.3")).toBe(
      "https://github.com/dicechaos/DiceChaosCompass/releases/tag/v1.0.0-beta.3",
    );
  });

  it("resolves updates from static updater-manifests and falls back cleanly to GitHub Releases API by channel", async () => {
    // 1. Direct manifest hit on beta channel
    const manifestFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("latest-beta.json")) {
        return makeJsonResponse({
          version: "1.0.0-beta.3",
          notes: "## What's New\n- Signed GitHub self-updater",
          pub_date: "2026-12-12T20:00:00Z",
        });
      }
      return makeJsonResponse({}, 404);
    });

    const betaRes = await checkForUpdatesViaWeb("beta", {
      currentVersion: "1.0.0-beta.2",
      fetchImpl: manifestFetch as unknown as typeof fetch,
    });
    expect(betaRes.status).toBe("available");
    if (betaRes.status === "available") {
      expect(betaRes.update.version).toBe("1.0.0-beta.3");
      expect(betaRes.update.channel).toBe("beta");
    }

    // 2. Fallback to GitHub Releases API when orphan branch manifest is 404
    const apiFallbackFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("raw.githubusercontent.com")) {
        return makeJsonResponse({}, 404);
      }
      return makeJsonResponse([
        {
          tag_name: "v1.0.0-beta.4",
          draft: false,
          prerelease: true,
          body: "- Beta 4 fixes",
          html_url: "https://github.com/dicechaos/DiceChaosCompass/releases/tag/v1.0.0-beta.4",
        },
        {
          tag_name: "v1.0.0-beta.5",
          draft: true,
          prerelease: true,
          body: "- Unreleased draft",
        },
      ]);
    });

    // Stable channel ignores prereleases -> reports up to date
    const stableFallback = await checkForUpdatesViaWeb("stable", {
      currentVersion: "1.0.0-beta.2",
      fetchImpl: apiFallbackFetch as unknown as typeof fetch,
    });
    expect(stableFallback.status).toBe("up_to_date");

    // Beta channel picks non-draft beta.4 (ignoring draft beta.5)
    const betaFallback = await checkForUpdatesViaWeb("beta", {
      currentVersion: "1.0.0-beta.2",
      fetchImpl: apiFallbackFetch as unknown as typeof fetch,
    });
    expect(betaFallback.status).toBe("available");
    if (betaFallback.status === "available") {
      expect(betaFallback.update.version).toBe("1.0.0-beta.4");
    }

    // 3. Offline error classification
    const offlineFetch = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const offlineRes = await checkForUpdatesViaWeb("beta", {
      currentVersion: "1.0.0-beta.2",
      fetchImpl: offlineFetch as unknown as typeof fetch,
    });
    expect(offlineRes.status).toBe("error");
    if (offlineRes.status === "error") {
      expect(offlineRes.errorKind).toBe("offline");
    }
  });

  it("parses markdown release notes into structured safe blocks and formats byte sizes cleanly", () => {
    const blocks = parseReleaseNotesBlocks(
      "## Release v1.0.0-beta.3\n- Added **GitHub Auto-Updater** with `Ed25519` signing\n- See [Release Notes](https://github.com/dicechaos/DiceChaosCompass)\n---\nEnjoy!",
    );
    expect(blocks.map((b) => b.type)).toEqual(["heading", "bullet", "bullet", "hr", "paragraph"]);
    const firstBullet = blocks[1];
    expect(firstBullet.type).toBe("bullet");
    if (firstBullet.type === "bullet") {
      expect(firstBullet.inlines.some((t) => t.type === "bold" && t.text === "GitHub Auto-Updater")).toBe(true);
      expect(firstBullet.inlines.some((t) => t.type === "code" && t.text === "Ed25519")).toBe(true);
    }
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("2 KB");
    expect(formatBytes(44_669_337)).toBe("42.6 MB");
  });

  it("guards Install & Restart when maps have unsaved changes and supports Save & Update / Cancel / Skip Version", async () => {
    const docStore = useDocumentStore.getState();
    const activeDoc = docStore.getActiveDoc();
    useDocumentStore.setState({ dirtyDocIds: { [activeDoc.id]: true } });

    useUpdaterStore.setState({
      status: "ready_to_install",
      availableUpdate: {
        version: "1.0.0-beta.3",
        currentVersion: "1.0.0-beta.2",
        notes: "## Notes",
        releaseUrl: "https://github.com/dicechaos/DiceChaosCompass/releases/tag/v1.0.0-beta.3",
        channel: "beta",
        canSelfUpdate: true,
      },
      modalOpen: true,
    });

    const installSpy = vi.fn(async () => {});
    const cancelledSave = vi.fn(async () => false);

    // 1. Dirty doc blocks immediate restart & opens ConfirmDialog
    await useUpdaterStore.getState().requestInstallAndRestart({
      installFn: installSpy,
      saveDocFn: cancelledSave,
    });
    expect(installSpy).not.toHaveBeenCalled();
    const confirmReq = useConfirmStore.getState().active;
    expect(confirmReq).not.toBeNull();
    expect(confirmReq?.secondaryAction?.label).toBe("Save & Update");

    // 2. Cancelling Save dialog aborts restart cleanly
    const keepOpen = await confirmReq!.secondaryAction!.onAction();
    expect(keepOpen).toBe(false);
    expect(cancelledSave).toHaveBeenCalledWith(activeDoc.id);
    expect(installSpy).not.toHaveBeenCalled();

    // 3. Successful save triggers installFn cleanly
    useConfirmStore.setState({ active: null });
    const okSave = vi.fn(async () => true);
    await useUpdaterStore.getState().requestInstallAndRestart({
      installFn: installSpy,
      saveDocFn: okSave,
    });
    const confirmReq2 = useConfirmStore.getState().active;
    const proceeded = await confirmReq2!.secondaryAction!.onAction();
    expect(proceeded).toBe(true);
    expect(okSave).toHaveBeenCalledWith(activeDoc.id);
    expect(installSpy).toHaveBeenCalledTimes(1);

    // 4. Skip version persists into Studio Preferences and closes modal
    useUpdaterStore.setState({ status: "available", modalOpen: true });
    useUpdaterStore.getState().skipAvailableVersion();
    expect(useDocumentStore.getState().preferences.skippedUpdateVersion).toBe("1.0.0-beta.3");
    expect(useUpdaterStore.getState().modalOpen).toBe(false);

    // Clean up dirty state
    useDocumentStore.setState({ dirtyDocIds: {} });
  });
});
