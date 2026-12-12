#!/usr/bin/env node
/**
 * Builds a schema-valid Tauri v2 updater manifest (`latest.json`) from per-platform
 * signature metadata files produced during the GitHub Actions release matrix.
 *
 * Usage:
 *   node scripts/generate-updater-manifest.mjs \
 *     --version 1.0.0-beta.3 \
 *     --tag v1.0.0-beta.3 \
 *     --repo dicechaos/DiceChaosCompass \
 *     --meta-dir updater-meta \
 *     --notes RELEASE_NOTES.md \
 *     --out release/latest.json
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const EXPECTED_TARGETS = [
  "windows-x86_64",
  "darwin-aarch64",
  "darwin-x86_64",
  "linux-x86_64",
];

/**
 * Pure, unit-testable builder for Tauri v2 `latest.json`.
 */
export function buildUpdaterManifest({
  version,
  tag,
  repo,
  notes = "",
  pubDate = new Date().toISOString(),
  entries,
  requireAllTargets = false,
}) {
  const cleanVersion = String(version ?? "").trim().replace(/^v/i, "");
  const cleanTag = String(tag ?? "").trim() || `v${cleanVersion}`;
  const cleanRepo = String(repo ?? "").trim();

  if (!cleanVersion) {
    throw new Error("Updater manifest requires a non-empty version.");
  }
  if (!cleanRepo || !cleanRepo.includes("/")) {
    throw new Error(`Invalid GitHub repo identifier: "${cleanRepo}"`);
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error("Updater manifest requires at least one signed platform entry.");
  }

  const platforms = {};
  for (const entry of entries) {
    const target = String(entry?.target ?? "").trim();
    const filename = String(entry?.filename ?? "").trim();
    const signature = String(entry?.signature ?? "").trim();
    if (!target) throw new Error("Platform entry is missing target.");
    if (!filename) throw new Error(`Platform "${target}" is missing filename.`);
    if (!signature) throw new Error(`Platform "${target}" is missing Ed25519 signature.`);

    platforms[target] = {
      signature,
      url: `https://github.com/${cleanRepo}/releases/download/${cleanTag}/${encodeURIComponent(filename)}`,
    };
  }

  if (requireAllTargets) {
    const missing = EXPECTED_TARGETS.filter((t) => !platforms[t]);
    if (missing.length > 0) {
      throw new Error(`Missing signed updater metadata for platforms: ${missing.join(", ")}`);
    }
  }

  return {
    version: cleanVersion,
    notes: String(notes ?? "").trim(),
    pub_date: pubDate,
    platforms,
  };
}

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key.startsWith("--")) {
      const name = key.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        args[name] = true;
      } else {
        args[name] = next;
        i += 1;
      }
    }
  }
  return args;
}

function collectMetaJsonFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectMetaJsonFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      out.push(full);
    }
  }
  return out;
}

function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const version = String(args.version ?? "");
  const tag = String(args.tag ?? (version ? `v${version.replace(/^v/i, "")}` : ""));
  const repo = String(args.repo ?? "dicechaos/DiceChaosCompass");
  const metaDir = path.resolve(String(args["meta-dir"] ?? "updater-meta"));
  const notesPath = args.notes ? path.resolve(String(args.notes)) : null;
  const outPath = path.resolve(String(args.out ?? "release/latest.json"));
  const requireAllTargets = Boolean(args["require-all"]);

  const metaFiles = collectMetaJsonFiles(metaDir).sort();
  if (metaFiles.length === 0) {
    throw new Error(`No updater metadata JSON files found under ${metaDir}`);
  }

  const entries = metaFiles.map((file) =>
    JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")),
  );
  const notes = notesPath && fs.existsSync(notesPath) ? fs.readFileSync(notesPath, "utf8") : "";

  const manifest = buildUpdaterManifest({
    version,
    tag,
    repo,
    notes,
    entries,
    requireAllTargets,
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(
    `Generated Tauri v2 updater manifest for v${manifest.version} (${Object.keys(manifest.platforms).join(", ")}) -> ${outPath}`,
  );
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  main();
}
