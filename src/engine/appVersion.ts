import pkg from "../../package.json";
import type { UpdateChannel } from "@/types/map";

export const APP_VERSION: string =
  typeof __APP_VERSION__ === "string" && __APP_VERSION__.length > 0
    ? __APP_VERSION__
    : pkg.version;

export const GITHUB_REPO_OWNER = "dicechaos";
export const GITHUB_REPO_NAME = "DiceChaosCompass";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`;
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;
export const GITHUB_RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases?per_page=10`;
export const UPDATER_MANIFEST_STABLE_URL = `https://raw.githubusercontent.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/updater-manifests/latest.json`;
export const UPDATER_MANIFEST_BETA_URL = `https://raw.githubusercontent.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/updater-manifests/latest-beta.json`;

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, "");
}

export function isPrereleaseVersion(version: string): boolean {
  return normalizeVersion(version).includes("-");
}

export function getDefaultUpdateChannel(version: string = APP_VERSION): UpdateChannel {
  return isPrereleaseVersion(version) ? "beta" : "stable";
}

export function formatReleaseTag(version: string): string {
  const clean = normalizeVersion(version);
  return clean ? `v${clean}` : "";
}

export function getReleaseUrlForVersion(version: string): string {
  const clean = normalizeVersion(version);
  return clean ? `${GITHUB_REPO_URL}/releases/tag/v${clean}` : GITHUB_RELEASES_URL;
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: Array<number | string>;
}

export function parseSemver(raw: string): ParsedSemver | null {
  const clean = normalizeVersion(raw).split("+")[0];
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(clean);
  if (!match) return null;
  const prerelease = match[4]
    ? match[4].split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part.toLowerCase()))
    : [];
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease,
  };
}

/**
 * Standard SemVer 2.0.0 comparator:
 * Returns -1 if a < b, 0 if a === b, +1 if a > b.
 * Correctly orders: 1.0.0-beta.2 < 1.0.0-beta.10 < 1.0.0-rc.1 < 1.0.0 < 1.0.1.
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) {
    return normalizeVersion(a).localeCompare(normalizeVersion(b));
  }
  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;

  const aPre = pa.prerelease;
  const bPre = pb.prerelease;
  if (aPre.length === 0 && bPre.length === 0) return 0;
  // A normal release has higher precedence than a pre-release of the same major.minor.patch
  if (aPre.length === 0) return 1;
  if (bPre.length === 0) return -1;

  const len = Math.max(aPre.length, bPre.length);
  for (let i = 0; i < len; i++) {
    if (i >= aPre.length) return -1;
    if (i >= bPre.length) return 1;
    const x = aPre[i];
    const y = bPre[i];
    if (x === y) continue;
    const xNum = typeof x === "number";
    const yNum = typeof y === "number";
    if (xNum && yNum) return x < y ? -1 : 1;
    if (xNum !== yNum) return xNum ? -1 : 1;
    return String(x) < String(y) ? -1 : 1;
  }
  return 0;
}

export function isNewerVersion(candidate: string, current: string = APP_VERSION): boolean {
  return compareSemver(candidate, current) > 0;
}
