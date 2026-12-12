import {
  APP_VERSION,
  GITHUB_RELEASES_API_URL,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_URL,
  UPDATER_MANIFEST_BETA_URL,
  UPDATER_MANIFEST_STABLE_URL,
  compareSemver,
  getDefaultUpdateChannel,
  getReleaseUrlForVersion,
  isNewerVersion,
  normalizeVersion,
} from "@/engine/appVersion";
import { isTauriRuntime } from "@/engine/bundledAssetBase";
import type { UpdateChannel } from "@/types/map";

export type InstallKind =
  | "windows_nsis"
  | "windows_portable"
  | "macos_app"
  | "linux_appimage"
  | "linux_package"
  | "web"
  | "other";

export type UpdaterErrorKind = "offline" | "no_manifest" | "signature" | "unknown";

export interface UpdaterEnvInfo {
  currentVersion: string;
  platform: string;
  installKind: InstallKind;
  supportsSelfUpdate: boolean;
  defaultChannel: UpdateChannel;
  repoUrl: string;
  releasesUrl: string;
}

export interface AvailableUpdateInfo {
  version: string;
  currentVersion: string;
  pubDate?: string | null;
  notes: string;
  releaseUrl: string;
  channel: UpdateChannel;
  canSelfUpdate: boolean;
}

export type UpdaterCheckOutcome =
  | {
      status: "up_to_date";
      currentVersion: string;
      channel: UpdateChannel;
    }
  | {
      status: "available";
      update: AvailableUpdateInfo;
    }
  | {
      status: "error";
      errorKind: UpdaterErrorKind;
      message: string;
    };

export interface UpdaterProgress {
  event: "started" | "progress" | "finished";
  downloadedBytes: number;
  totalBytes: number | null;
}

interface RawManifestJson {
  version?: string;
  notes?: string;
  pub_date?: string;
}

interface GitHubReleaseApiEntry {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  published_at?: string;
  body?: string;
  html_url?: string;
}

export function getInstallKindLabel(kind: InstallKind): string {
  switch (kind) {
    case "windows_nsis":
      return "Windows Desktop Installer (In-App Self-Update)";
    case "windows_portable":
      return "Windows Portable ZIP (Manual GitHub Download)";
    case "macos_app":
      return "macOS App Bundle (In-App Self-Update)";
    case "linux_appimage":
      return "Linux AppImage (In-App Self-Update)";
    case "linux_package":
      return "Linux System Package (Manual GitHub Download)";
    case "web":
      return "Browser / Dev Preview (GitHub Check Only)";
    default:
      return "Desktop Build";
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  const decimals = idx >= 2 ? 1 : 0;
  return `${value.toFixed(decimals)} ${units[idx]}`;
}

export function getFallbackWebEnv(currentVersion: string = APP_VERSION): UpdaterEnvInfo {
  return {
    currentVersion,
    platform: "web",
    installKind: "web",
    supportsSelfUpdate: false,
    defaultChannel: getDefaultUpdateChannel(currentVersion),
    repoUrl: GITHUB_REPO_URL,
    releasesUrl: GITHUB_RELEASES_URL,
  };
}

export async function getUpdaterEnvironment(): Promise<UpdaterEnvInfo> {
  if (!isTauriRuntime()) {
    return getFallbackWebEnv(APP_VERSION);
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<UpdaterEnvInfo>("updater_get_env");
  } catch {
    return getFallbackWebEnv(APP_VERSION);
  }
}

export async function checkForUpdatesViaWeb(
  channel: UpdateChannel,
  opts?: {
    currentVersion?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<UpdaterCheckOutcome> {
  const currentVersion = opts?.currentVersion ?? APP_VERSION;
  const doFetch = opts?.fetchImpl ?? globalThis.fetch;
  if (typeof doFetch !== "function") {
    return {
      status: "error",
      errorKind: "offline",
      message: "Network fetch is unavailable in this environment.",
    };
  }

  // 1) Prefer our CDN-cached static manifest (zero GitHub REST API rate limits)
  const manifestUrl =
    channel === "beta" ? UPDATER_MANIFEST_BETA_URL : UPDATER_MANIFEST_STABLE_URL;
  try {
    const res = await doFetch(manifestUrl, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as RawManifestJson;
      if (data.version) {
        const candidate = normalizeVersion(data.version);
        if (isNewerVersion(candidate, currentVersion)) {
          return {
            status: "available",
            update: {
              version: candidate,
              currentVersion,
              pubDate: data.pub_date ?? null,
              notes: data.notes ?? "",
              releaseUrl: getReleaseUrlForVersion(candidate),
              channel,
              canSelfUpdate: false,
            },
          };
        }
        return { status: "up_to_date", currentVersion, channel };
      }
    }
  } catch {
    // Fall through to GitHub Releases API check below
  }

  // 2) Fallback to public GitHub Releases API (works even before first updater-manifests branch push!)
  try {
    const res = await doFetch(GITHUB_RELEASES_API_URL, {
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) {
      if (res.status === 404) {
        return {
          status: "error",
          errorKind: "no_manifest",
          message: "No published GitHub releases were found for this repository yet.",
        };
      }
      return {
        status: "error",
        errorKind: "unknown",
        message: `GitHub Releases returned HTTP ${res.status}. Please try again later.`,
      };
    }

    const releases = (await res.json()) as GitHubReleaseApiEntry[];
    const eligible = releases.filter((r) => {
      if (r.draft || !r.tag_name) return false;
      if (channel === "stable" && r.prerelease) return false;
      return true;
    });

    if (eligible.length === 0) {
      return { status: "up_to_date", currentVersion, channel };
    }

    eligible.sort((a, b) => compareSemver(b.tag_name ?? "", a.tag_name ?? ""));
    const latest = eligible[0];
    const candidate = normalizeVersion(latest.tag_name ?? "");
    if (candidate && isNewerVersion(candidate, currentVersion)) {
      return {
        status: "available",
        update: {
          version: candidate,
          currentVersion,
          pubDate: latest.published_at ?? null,
          notes: latest.body ?? "",
          releaseUrl: latest.html_url || getReleaseUrlForVersion(candidate),
          channel,
          canSelfUpdate: false,
        },
      };
    }
    return { status: "up_to_date", currentVersion, channel };
  } catch {
    return {
      status: "error",
      errorKind: "offline",
      message:
        "Could not reach GitHub. Dice Chaos Compass works fully offline — try again when connected.",
    };
  }
}

export async function checkForUpdates(
  channel: UpdateChannel,
  opts?: { currentVersion?: string; fetchImpl?: typeof fetch },
): Promise<UpdaterCheckOutcome> {
  if (!isTauriRuntime()) {
    return checkForUpdatesViaWeb(channel, opts);
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    const result = await invoke<UpdaterCheckOutcome>("updater_check", { channel });
    return result;
  } catch (err) {
    return {
      status: "error",
      errorKind: "unknown",
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

interface RawRustProgressEvent {
  event: "started" | "progress" | "finished";
  downloadedBytes?: number;
  totalBytes?: number | null;
}

export async function downloadPendingUpdate(
  onProgress: (progress: UpdaterProgress) => void,
): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error("In-app downloading is only available in the desktop app.");
  }
  const { Channel, invoke } = await import("@tauri-apps/api/core");
  const channel = new Channel<RawRustProgressEvent>();
  let knownTotal: number | null = null;
  channel.onmessage = (msg) => {
    if (typeof msg.totalBytes === "number") {
      knownTotal = msg.totalBytes;
    }
    onProgress({
      event: msg.event,
      downloadedBytes: msg.downloadedBytes ?? 0,
      totalBytes: msg.totalBytes ?? knownTotal,
    });
  };
  await invoke("updater_download", { onEvent: channel });
}

export async function installPendingUpdateAndRestart(): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error("In-app installation is only available in the desktop app.");
  }
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("updater_install_and_restart");
}

export async function openReleasePage(url: string): Promise<void> {
  const safeUrl = url.startsWith(GITHUB_REPO_URL) ? url : GITHUB_RELEASES_URL;
  if (isTauriRuntime()) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(safeUrl);
      return;
    } catch {
      // Fallback to browser open if opener fails in dev
    }
  }
  window.open(safeUrl, "_blank", "noopener,noreferrer");
}

// ============================================================================
// Safe Lightweight Markdown Release-Notes Parser (Zero dangerouslySetInnerHTML)
// ============================================================================

export type ReleaseNotesInline =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "code"; text: string }
  | { type: "link"; label: string; href: string };

export type ReleaseNotesBlock =
  | { type: "heading"; level: 1 | 2 | 3; inlines: ReleaseNotesInline[] }
  | { type: "bullet"; inlines: ReleaseNotesInline[] }
  | { type: "paragraph"; inlines: ReleaseNotesInline[] }
  | { type: "hr" };

export function parseReleaseNotesInlines(line: string): ReleaseNotesInline[] {
  const tokens: ReleaseNotesInline[] = [];
  const pattern = /(\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: "text", text: line.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      tokens.push({ type: "bold", text: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ type: "code", text: match[3] });
    } else if (match[4] !== undefined && match[5] !== undefined) {
      tokens.push({ type: "link", label: match[4], href: match[5] });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < line.length) {
    tokens.push({ type: "text", text: line.slice(lastIndex) });
  }
  return tokens;
}

export function parseReleaseNotesBlocks(markdown: string): ReleaseNotesBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReleaseNotesBlock[] = [];
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      continue;
    }
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length as 1 | 2 | 3,
        inlines: parseReleaseNotesInlines(headingMatch[2]),
      });
      continue;
    }
    const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      blocks.push({
        type: "bullet",
        inlines: parseReleaseNotesInlines(bulletMatch[1]),
      });
      continue;
    }
    const cleanQuote = trimmed.startsWith("> ") ? trimmed.slice(2).trim() : trimmed;
    blocks.push({
      type: "paragraph",
      inlines: parseReleaseNotesInlines(cleanQuote),
    });
  }
  return blocks;
}
