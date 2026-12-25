/**
 * Offline-First Cartography Font Library & Portable Custom Font Engine.
 *
 * - Registers 21 bundled SIL OFL .woff2 cartography font families from public/fonts/,
 *   led by 3 bespoke Dice Chaos Compass Originals (Compass Quill, Vellum Chancery, Wayfarer Nib).
 * - Imports user .ttf / .otf / .woff / .woff2 files into IndexedDB + browser FontFace API.
 * - Supports opt-in OS local fonts via window.queryLocalFonts() where available.
 * - Embeds referenced user-imported fonts into .dcmap files and re-hydrates them on open.
 */

import type { DcMapDocument, EmbeddedCustomFont } from "@/types/map";

/**
 * Resolves a bundled SIL OFL .woff2 URL from `public/fonts/` -> `/fonts/<fileName>`.
 * Uses Vite's BASE_URL so both web/dev builds and Tauri (`font-src 'self'`) load cleanly.
 */
export function resolveBundledFontUrl(fileName: string): string {
  const base = (import.meta.env?.BASE_URL || "/").replace(/\/+$/, "");
  return `${base}/fonts/${fileName.replace(/^\/+/, "")}`;
}

export type CartographyFontCategory =
  | "display"
  | "atlas"
  | "gothic"
  | "script"
  | "mythic"
  | "nautical";

export type FontSourceKind = "bundled" | "imported" | "system";

export interface BundledFontFaceSpec {
  fileName: string;
  weight: number;
  italic?: boolean;
}

export interface FontCatalogEntry {
  id: string;
  family: string;
  label: string;
  category: CartographyFontCategory;
  source: FontSourceKind;
  /** True for bespoke in-house Dice Chaos Compass Original cartography typefaces */
  isOriginal?: boolean;
  stack: string;
  weights: number[];
  hasItalic: boolean;
  tagline?: string;
  files?: BundledFontFaceSpec[];
  fileName?: string;
  format?: EmbeddedCustomFont["format"];
  sizeBytes?: number;
}

interface StoredCustomFontRecord {
  id: string;
  family: string;
  label: string;
  fileName: string;
  format: EmbeddedCustomFont["format"];
  sizeBytes: number;
  blob: Blob;
  importedAt: number;
}

export const FONT_CATEGORY_META: Array<{ id: CartographyFontCategory; label: string }> = [
  { id: "display", label: "Display" },
  { id: "atlas", label: "Atlas Serif" },
  { id: "gothic", label: "Gothic" },
  { id: "script", label: "Hand / Script" },
  { id: "mythic", label: "Mythic" },
  { id: "nautical", label: "Nautical" },
];

export const BUNDLED_CARTOGRAPHY_FONTS: FontCatalogEntry[] = [
  // Dice Chaos Compass Originals — Bespoke Hand-Inked Cartography Trio
  {
    id: "compass_quill",
    family: "Compass Quill",
    label: "Compass Quill",
    category: "display",
    source: "bundled",
    isOriginal: true,
    stack: "'Compass Quill', 'Cinzel', Georgia, serif",
    weights: [400, 700],
    hasItalic: false,
    tagline: "Broad-nib title & continent hand",
    files: [
      { fileName: "compass-quill-400.woff2", weight: 400 },
      { fileName: "compass-quill-700.woff2", weight: 700 },
    ],
  },
  {
    id: "vellum_chancery",
    family: "Vellum Chancery",
    label: "Vellum Chancery",
    category: "script",
    source: "bundled",
    isOriginal: true,
    stack: "'Vellum Chancery', 'IM Fell English', Georgia, serif",
    weights: [400, 700],
    hasItalic: true,
    tagline: "Flowing chancery italic for seas & regions",
    files: [
      { fileName: "vellum-chancery-400.woff2", weight: 400, italic: false },
      { fileName: "vellum-chancery-400.woff2", weight: 400, italic: true },
      { fileName: "vellum-chancery-700.woff2", weight: 700, italic: false },
      { fileName: "vellum-chancery-700.woff2", weight: 700, italic: true },
    ],
  },
  {
    id: "wayfarer_nib",
    family: "Wayfarer Nib",
    label: "Wayfarer Nib",
    category: "atlas",
    source: "bundled",
    isOriginal: true,
    stack: "'Wayfarer Nib', 'EB Garamond', Georgia, serif",
    weights: [400, 700],
    hasItalic: false,
    tagline: "Clean surveyor's hand for towns & legends",
    files: [
      { fileName: "wayfarer-nib-400.woff2", weight: 400 },
      { fileName: "wayfarer-nib-700.woff2", weight: 700 },
    ],
  },
  // Display Serif
  {
    id: "cinzel",
    family: "Cinzel",
    label: "Cinzel",
    category: "display",
    source: "bundled",
    stack: "'Cinzel', Georgia, serif",
    weights: [500, 700],
    hasItalic: false,
    tagline: "Imperial engraved capitals",
    files: [
      { fileName: "cinzel-500.woff2", weight: 500 },
      { fileName: "cinzel-700.woff2", weight: 700 },
    ],
  },
  {
    id: "cinzel_decorative",
    family: "Cinzel Decorative",
    label: "Cinzel Decorative",
    category: "display",
    source: "bundled",
    stack: "'Cinzel Decorative', 'Cinzel', Georgia, serif",
    weights: [400, 700],
    hasItalic: false,
    tagline: "Ornate swash title banners",
    files: [
      { fileName: "cinzel-decorative-400.woff2", weight: 400 },
      { fileName: "cinzel-decorative-700.woff2", weight: 700 },
    ],
  },
  {
    id: "uncial_antiqua",
    family: "Uncial Antiqua",
    label: "Uncial Antiqua",
    category: "display",
    source: "bundled",
    stack: "'Uncial Antiqua', Georgia, serif",
    weights: [400],
    hasItalic: false,
    tagline: "Tolkien & Celtic uncial",
    files: [{ fileName: "uncial-antiqua-400.woff2", weight: 400 }],
  },
  // Classic Atlas Serif
  {
    id: "im_fell_english",
    family: "IM Fell English",
    label: "IM Fell English",
    category: "atlas",
    source: "bundled",
    stack: "'IM Fell English', Georgia, serif",
    weights: [400],
    hasItalic: true,
    tagline: "17th-century antique press",
    files: [
      { fileName: "im-fell-english-400.woff2", weight: 400 },
      { fileName: "im-fell-english-400i.woff2", weight: 400, italic: true },
    ],
  },
  {
    id: "im_fell_pica_sc",
    family: "IM Fell DW Pica SC",
    label: "IM Fell Small Caps",
    category: "atlas",
    source: "bundled",
    stack: "'IM Fell DW Pica SC', Georgia, serif",
    weights: [400],
    hasItalic: false,
    tagline: "Vintage seas & regions",
    files: [{ fileName: "im-fell-dw-pica-sc-400.woff2", weight: 400 }],
  },
  {
    id: "eb_garamond",
    family: "EB Garamond",
    label: "EB Garamond",
    category: "atlas",
    source: "bundled",
    stack: "'EB Garamond', Georgia, 'Palatino Linotype', serif",
    weights: [500, 700],
    hasItalic: true,
    tagline: "Renaissance city & village",
    files: [
      { fileName: "eb-garamond-500.woff2", weight: 500 },
      { fileName: "eb-garamond-700.woff2", weight: 700 },
      { fileName: "eb-garamond-500i.woff2", weight: 500, italic: true },
    ],
  },
  {
    id: "cormorant_garamond",
    family: "Cormorant Garamond",
    label: "Cormorant Garamond",
    category: "atlas",
    source: "bundled",
    stack: "'Cormorant Garamond', Georgia, serif",
    weights: [600, 700],
    hasItalic: true,
    tagline: "Refined high-contrast atlas",
    files: [
      { fileName: "cormorant-garamond-600.woff2", weight: 600 },
      { fileName: "cormorant-garamond-700.woff2", weight: 700 },
      { fileName: "cormorant-garamond-600i.woff2", weight: 600, italic: true },
    ],
  },
  // Blackletter / Gothic
  {
    id: "unifrakturmaguntia",
    family: "UnifrakturMaguntia",
    label: "Old Charter Fraktur",
    category: "gothic",
    source: "bundled",
    stack: "'UnifrakturMaguntia', 'Palatino Linotype', serif",
    weights: [400],
    hasItalic: false,
    tagline: "Medieval blackletter charter",
    files: [{ fileName: "unifrakturmaguntia-400.woff2", weight: 400 }],
  },
  {
    id: "pirata_one",
    family: "Pirata One",
    label: "Pirata One",
    category: "gothic",
    source: "bundled",
    stack: "'Pirata One', Georgia, serif",
    weights: [400],
    hasItalic: false,
    tagline: "Pirate sea-chart & grimdark",
    files: [{ fileName: "pirata-one-400.woff2", weight: 400 }],
  },
  {
    id: "grenze_gotisch",
    family: "Grenze Gotisch",
    label: "Grenze Gotisch",
    category: "gothic",
    source: "bundled",
    stack: "'Grenze Gotisch', Georgia, serif",
    weights: [500, 700],
    hasItalic: false,
    tagline: "Crisp legible fantasy gothic",
    files: [
      { fileName: "grenze-gotisch-500.woff2", weight: 500 },
      { fileName: "grenze-gotisch-700.woff2", weight: 700 },
    ],
  },
  // Hand / Script
  {
    id: "almendra",
    family: "Almendra",
    label: "Almendra",
    category: "script",
    source: "bundled",
    stack: "'Almendra', Georgia, serif",
    weights: [400, 700],
    hasItalic: true,
    tagline: "Hand-inked Renaissance ink",
    files: [
      { fileName: "almendra-400.woff2", weight: 400 },
      { fileName: "almendra-700.woff2", weight: 700 },
      { fileName: "almendra-400i.woff2", weight: 400, italic: true },
    ],
  },
  {
    id: "tangerine",
    family: "Tangerine",
    label: "Tangerine Quill",
    category: "script",
    source: "bundled",
    stack: "'Tangerine', cursive",
    weights: [700],
    hasItalic: false,
    tagline: "Elven quill calligraphy",
    files: [{ fileName: "tangerine-700.woff2", weight: 700 }],
  },
  {
    id: "caveat",
    family: "Caveat",
    label: "Explorer's Hand",
    category: "script",
    source: "bundled",
    stack: "'Caveat', cursive",
    weights: [500, 700],
    hasItalic: false,
    tagline: "Field-journal notes",
    files: [
      { fileName: "caveat-500.woff2", weight: 500 },
      { fileName: "caveat-700.woff2", weight: 700 },
    ],
  },
  {
    id: "satisfy",
    family: "Satisfy",
    label: "Satisfy Script",
    category: "script",
    source: "bundled",
    stack: "'Satisfy', cursive",
    weights: [400],
    hasItalic: false,
    tagline: "Flowing coastal brush",
    files: [{ fileName: "satisfy-400.woff2", weight: 400 }],
  },
  // Mythic / Runic
  {
    id: "medievalsharp",
    family: "MedievalSharp",
    label: "MedievalSharp",
    category: "mythic",
    source: "bundled",
    stack: "'MedievalSharp', Georgia, serif",
    weights: [400],
    hasItalic: false,
    tagline: "Chiseled dwarven / runic",
    files: [{ fileName: "medievalsharp-400.woff2", weight: 400 }],
  },
  {
    id: "macondo_swash_caps",
    family: "Macondo Swash Caps",
    label: "Macondo Swash",
    category: "mythic",
    source: "bundled",
    stack: "'Macondo Swash Caps', Georgia, serif",
    weights: [400],
    hasItalic: false,
    tagline: "Feywild & storybook flair",
    files: [{ fileName: "macondo-swash-caps-400.woff2", weight: 400 }],
  },
  // Nautical / Mono
  {
    id: "spectral_sc",
    family: "Spectral SC",
    label: "Spectral Small Caps",
    category: "nautical",
    source: "bundled",
    stack: "'Spectral SC', Georgia, serif",
    weights: [500, 700],
    hasItalic: false,
    tagline: "Engraved modern atlas",
    files: [
      { fileName: "spectral-sc-500.woff2", weight: 500 },
      { fileName: "spectral-sc-700.woff2", weight: 700 },
    ],
  },
  {
    id: "jetbrains_mono",
    family: "JetBrains Mono",
    label: "JetBrains Mono",
    category: "nautical",
    source: "bundled",
    stack: "'JetBrains Mono', monospace",
    weights: [500, 700],
    hasItalic: false,
    tagline: "Blueprint & hex coords",
    files: [
      { fileName: "jetbrains-mono-500.woff2", weight: 500 },
      { fileName: "jetbrains-mono-700.woff2", weight: 700 },
    ],
  },
];

const IDB_NAME = "dice-chaos-custom-fonts-v1";
const IDB_STORE = "fonts";
const FAVORITE_FONTS_STORAGE_KEY = "dice-chaos-compass-favorite-fonts-v1";

let bundledRegistered = false;
let fontLibraryVersion = 0;
let idbPromise: Promise<IDBDatabase | null> | null = null;

const importedFontsMap = new Map<string, FontCatalogEntry>();
const importedBlobsMap = new Map<string, Blob>();
const systemFontsList: FontCatalogEntry[] = [];
const listeners = new Set<() => void>();

function notifyFontListeners() {
  fontLibraryVersion++;
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeFontLibrary(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getFontLibraryVersion(): number {
  return fontLibraryVersion;
}

function openFontDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  if (!idbPromise) {
    idbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: "id" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return idbPromise;
}

export function detectFontFormat(
  bytes: Uint8Array,
  fileName: string,
): EmbeddedCustomFont["format"] | null {
  if (bytes.length < 12) return null;
  const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (tag === "wOF2") return "woff2";
  if (tag === "wOFF") return "woff";
  if (tag === "OTTO") return "opentype";
  if (
    (bytes[0] === 0x00 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00) ||
    tag === "true" ||
    tag === "typ1"
  ) {
    return "truetype";
  }
  // Fallback only if extension is valid and file looks binary (not plain text/HTML)
  const lower = fileName.toLowerCase();
  if (tag.startsWith("<!DO") || tag.startsWith("<htm") || tag.startsWith("{")) {
    return null;
  }
  if (lower.endsWith(".woff2")) return "woff2";
  if (lower.endsWith(".woff")) return "woff";
  if (lower.endsWith(".otf")) return "opentype";
  if (lower.endsWith(".ttf")) return "truetype";
  return null;
}

export function sanitizeFontDisplayName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "");
  const cleaned = base
    .replace(/[_-]+/g, " ")
    .replace(/\b(regular|bold|italic|medium|semibold|light|webfont|latin)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || base.slice(0, 32) || "Custom Font";
}

function makeUniqueCustomFamily(label: string): string {
  const slug = label
    .replace(/[^a-zA-Z0-9]+/g, "")
    .slice(0, 26) || "Font";
  const base = `DCCustom_${slug}`;
  const existing = new Set(Array.from(importedFontsMap.values()).map((f) => f.family));
  if (!existing.has(base)) return base;
  let n = 2;
  while (existing.has(`${base}${n}`)) n++;
  return `${base}${n}`;
}

async function registerFontFaceFromBuffer(
  family: string,
  buffer: ArrayBuffer,
): Promise<boolean> {
  if (typeof FontFace === "undefined" || typeof document === "undefined") {
    return true; // Headless/test environment
  }
  try {
    const face = new FontFace(family, buffer, {
      style: "normal",
      weight: "100 900",
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
    return true;
  } catch {
    return false;
  }
}

/**
 * Registers all 21 bundled SIL OFL .woff2 cartography font families via @font-face
 * using Vite/Tauri-safe relative URL resolution, and hooks document.fonts loadingdone
 * so canvases repaint immediately as fonts finish decoding.
 */
export function registerBundledFonts(): void {
  if (bundledRegistered || typeof document === "undefined") return;
  bundledRegistered = true;

  const rules: string[] = [];
  for (const font of BUNDLED_CARTOGRAPHY_FONTS) {
    if (!font.files?.length) continue;
    for (const spec of font.files) {
      const url = resolveBundledFontUrl(spec.fileName);
      rules.push(
        `@font-face {\n` +
          `  font-family: '${font.family}';\n` +
          `  font-style: ${spec.italic ? "italic" : "normal"};\n` +
          `  font-weight: ${spec.weight};\n` +
          `  font-display: swap;\n` +
          `  src: url('${url}') format('woff2');\n` +
          `}`,
      );
    }
  }

  let styleEl = document.getElementById("dc-bundled-fonts") as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "dc-bundled-fonts";
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = rules.join("\n");

  if (document.fonts && typeof document.fonts.addEventListener === "function") {
    document.fonts.addEventListener("loadingdone", () => {
      notifyFontListeners();
    });
  }

  // Eagerly warm the DCC Original bespoke trio + core classic atlas faces so initial Tro'fraderra load is crisp immediately
  if (document.fonts && typeof document.fonts.load === "function") {
    const warmSpecs = [
      "400 16px 'Compass Quill'",
      "700 16px 'Compass Quill'",
      "400 16px 'Vellum Chancery'",
      "700 16px 'Vellum Chancery'",
      "italic 700 16px 'Vellum Chancery'",
      "400 16px 'Wayfarer Nib'",
      "700 16px 'Wayfarer Nib'",
      "700 16px 'Cinzel'",
      "700 16px 'EB Garamond'",
      "400 16px 'IM Fell English'",
      "700 16px 'Almendra'",
    ];
    Promise.allSettled(warmSpecs.map((spec) => document.fonts.load(spec))).then(() => {
      notifyFontListeners();
    });
  }
}

export async function hydrateCustomFonts(): Promise<FontCatalogEntry[]> {
  const db = await openFontDb();
  if (!db) return Array.from(importedFontsMap.values());

  const records = await new Promise<StoredCustomFontRecord[]>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  let changed = false;
  for (const rec of records) {
    if (!rec?.id || !rec.family || !rec.blob) continue;
    importedBlobsMap.set(rec.id, rec.blob);
    const entry: FontCatalogEntry = {
      id: rec.id,
      family: rec.family,
      label: rec.label,
      category: "display",
      source: "imported",
      stack: `'${rec.family}', Georgia, serif`,
      weights: [400, 700],
      hasItalic: false,
      tagline: `Imported (${rec.format.toUpperCase()})`,
      fileName: rec.fileName,
      format: rec.format,
      sizeBytes: rec.sizeBytes,
    };
    importedFontsMap.set(rec.id, entry);
    try {
      const buf = await rec.blob.arrayBuffer();
      await registerFontFaceFromBuffer(rec.family, buf);
    } catch {
      // Ignore individual decode failures
    }
    changed = true;
  }

  if (changed) notifyFontListeners();
  return Array.from(importedFontsMap.values());
}

export interface FontImportResult {
  imported: FontCatalogEntry[];
  failed: Array<{ fileName: string; reason: string }>;
}

export async function importCustomFontFiles(
  files: FileList | File[],
): Promise<FontImportResult> {
  const list = Array.from(files);
  const imported: FontCatalogEntry[] = [];
  const failed: Array<{ fileName: string; reason: string }> = [];
  const db = await openFontDb();

  for (const file of list) {
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const format = detectFontFormat(bytes, file.name);
      if (!format) {
        failed.push({
          fileName: file.name,
          reason: "Unsupported or invalid font binary (use .ttf, .otf, .woff, or .woff2)",
        });
        continue;
      }
      if (buf.byteLength > 15 * 1024 * 1024) {
        failed.push({ fileName: file.name, reason: "Font file exceeds 15 MB limit" });
        continue;
      }

      const label = sanitizeFontDisplayName(file.name);
      const family = makeUniqueCustomFamily(label);
      const ok = await registerFontFaceFromBuffer(family, buf);
      if (!ok) {
        failed.push({ fileName: file.name, reason: "Browser could not parse font tables" });
        continue;
      }

      const id = `font-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const blob = new Blob([buf], { type: `font/${format}` });
      const rec: StoredCustomFontRecord = {
        id,
        family,
        label,
        fileName: file.name,
        format,
        sizeBytes: buf.byteLength,
        blob,
        importedAt: Date.now(),
      };

      importedBlobsMap.set(id, blob);
      const entry: FontCatalogEntry = {
        id,
        family,
        label,
        category: "display",
        source: "imported",
        stack: `'${family}', Georgia, serif`,
        weights: [400, 700],
        hasItalic: false,
        tagline: `Imported (${format.toUpperCase()})`,
        fileName: file.name,
        format,
        sizeBytes: buf.byteLength,
      };
      importedFontsMap.set(id, entry);

      if (db) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(IDB_STORE, "readwrite");
            tx.objectStore(IDB_STORE).put(rec);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }

      imported.push(entry);
    } catch (err) {
      failed.push({
        fileName: file.name,
        reason: (err as Error).message || "Unexpected import error",
      });
    }
  }

  if (imported.length > 0) notifyFontListeners();
  return { imported, failed };
}

export async function deleteCustomFont(id: string): Promise<boolean> {
  const entry = importedFontsMap.get(id);
  if (!entry) return false;
  importedFontsMap.delete(id);
  importedBlobsMap.delete(id);

  if (typeof document !== "undefined" && document.fonts) {
    for (const face of Array.from(document.fonts)) {
      if (face.family.replace(/^['"]|['"]$/g, "") === entry.family) {
        document.fonts.delete(face);
      }
    }
  }

  const db = await openFontDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  notifyFontListeners();
  return true;
}

export function getCustomFonts(): FontCatalogEntry[] {
  return Array.from(importedFontsMap.values());
}

export function getSystemFonts(): FontCatalogEntry[] {
  return systemFontsList;
}

export function getAllFonts(): FontCatalogEntry[] {
  return [...BUNDLED_CARTOGRAPHY_FONTS, ...getCustomFonts(), ...systemFontsList];
}

export function supportsSystemFontPicker(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as Window & { queryLocalFonts?: unknown }).queryLocalFonts === "function"
  );
}

export async function loadSystemLocalFonts(): Promise<FontCatalogEntry[]> {
  if (!supportsSystemFontPicker()) return [];
  try {
    const win = window as Window & {
      queryLocalFonts?: () => Promise<Array<{ family: string; fullName?: string }>>;
    };
    const raw = await win.queryLocalFonts!();
    const seen = new Set<string>(
      [...BUNDLED_CARTOGRAPHY_FONTS, ...getCustomFonts()].map((f) => f.family.toLowerCase()),
    );
    const next: FontCatalogEntry[] = [];
    for (const item of raw) {
      const fam = (item.family || "").trim();
      if (!fam) continue;
      const key = fam.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      next.push({
        id: `sys-${key.replace(/[^a-z0-9]+/g, "-")}`,
        family: fam,
        label: fam,
        category: "atlas",
        source: "system",
        stack: `'${fam.replace(/'/g, "\\'")}', Georgia, serif`,
        weights: [400, 700],
        hasItalic: true,
        tagline: "Installed on OS",
      });
    }
    next.sort((a, b) => a.label.localeCompare(b.label));
    systemFontsList.length = 0;
    systemFontsList.push(...next);
    notifyFontListeners();
    return systemFontsList;
  } catch {
    return [];
  }
}

export function extractPrimaryFontFamily(stack: string | undefined): string {
  if (!stack) return "";
  const first = stack.split(",")[0]?.trim() ?? "";
  return first.replace(/^['"]|['"]$/g, "");
}

export function findFontByStackOrFamily(stackOrFamily: string | undefined): FontCatalogEntry | undefined {
  if (!stackOrFamily) return undefined;
  const all = getAllFonts();
  const exact = all.find((f) => f.stack === stackOrFamily);
  if (exact) return exact;
  const primary = extractPrimaryFontFamily(stackOrFamily).toLowerCase();
  if (!primary) return undefined;
  return all.find((f) => f.family.toLowerCase() === primary);
}

// ---------------------------------------------------------------------------
// Favorite Fonts Persistence
// ---------------------------------------------------------------------------

let memoryFavoriteFontIds: string[] | null = null;

export function loadFavoriteFontIds(): string[] {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(FAVORITE_FONTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryFavoriteFontIds = parsed.filter((x): x is string => typeof x === "string");
          return [...memoryFavoriteFontIds];
        }
      }
    }
  } catch {
    // Fall back to in-memory mirror
  }
  return memoryFavoriteFontIds
    ? [...memoryFavoriteFontIds]
    : ["cinzel", "im_fell_english", "eb_garamond"];
}

export function toggleFavoriteFontId(fontId: string): string[] {
  const cur = loadFavoriteFontIds();
  const next = cur.includes(fontId) ? cur.filter((id) => id !== fontId) : [fontId, ...cur];
  memoryFavoriteFontIds = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(FAVORITE_FONTS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  notifyFontListeners();
  return next;
}

// ---------------------------------------------------------------------------
// Portable .dcmap Custom Font Embedding & Hydration
// ---------------------------------------------------------------------------

function uint8ToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function collectDocumentFontStacks(doc: DcMapDocument): string[] {
  const stacks: string[] = [];
  const seenRealms = new Set<NonNullable<DcMapDocument["world"]>>();
  const visitWorld = (world: DcMapDocument["world"]) => {
    if (!world || seenRealms.has(world)) return;
    seenRealms.add(world);
    if (world.theme.fontFamilyDisplay) stacks.push(world.theme.fontFamilyDisplay);
    if (world.theme.fontFamilyBody) stacks.push(world.theme.fontFamilyBody);
    if (world.theme.fontFamilyRegion) stacks.push(world.theme.fontFamilyRegion);
    if (world.theme.fontFamilyOcean) stacks.push(world.theme.fontFamilyOcean);
    for (const lbl of world.labels) {
      if (lbl.fontFamily) stacks.push(lbl.fontFamily);
    }
  };
  visitWorld(doc.world);
  if (doc.worldRealms) {
    for (const realmWorld of Object.values(doc.worldRealms)) {
      visitWorld(realmWorld);
    }
  }
  return stacks;
}

/**
 * Collects base64 payloads ONLY for user-imported custom fonts actually referenced
 * by the map's world labels or world theme defaults (across all Realms) so .dcmap files stay compact yet 100% portable.
 */
export async function collectEmbeddedFontsForDocument(
  doc: DcMapDocument,
): Promise<EmbeddedCustomFont[]> {
  if (importedFontsMap.size === 0 || (!doc.world && !doc.worldRealms)) return [];
  const referencedFamilies = new Set<string>();
  for (const stack of collectDocumentFontStacks(doc)) {
    const fam = extractPrimaryFontFamily(stack);
    if (fam) referencedFamilies.add(fam.toLowerCase());
  }

  const embedded: EmbeddedCustomFont[] = [];
  for (const entry of importedFontsMap.values()) {
    if (!referencedFamilies.has(entry.family.toLowerCase())) continue;
    const blob = importedBlobsMap.get(entry.id);
    if (!blob) continue;
    const buf = await blob.arrayBuffer();
    embedded.push({
      id: entry.id,
      family: entry.family,
      label: entry.label,
      format: entry.format ?? "woff2",
      dataB64: uint8ToBase64(new Uint8Array(buf)),
    });
  }
  return embedded;
}

/**
 * Re-registers any embedded custom fonts carried inside an opened .dcmap file
 * so shared maps render identically even if the recipient never imported those fonts.
 */
export async function hydrateEmbeddedDocumentFonts(doc: DcMapDocument): Promise<number> {
  const list = doc.customFonts;
  if (!Array.isArray(list) || list.length === 0) return 0;

  let loadedCount = 0;
  for (const cf of list) {
    if (!cf?.family || !cf.dataB64) continue;
    const alreadyLoaded = Array.from(importedFontsMap.values()).some(
      (f) => f.family === cf.family,
    );
    if (alreadyLoaded) continue;
    try {
      const bytes = base64ToUint8(cf.dataB64);
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const ok = await registerFontFaceFromBuffer(cf.family, buf);
      if (!ok) continue;
      const blob = new Blob([buf], { type: `font/${cf.format || "woff2"}` });
      const id = cf.id || `font-doc-${cf.family}`;
      importedBlobsMap.set(id, blob);
      importedFontsMap.set(id, {
        id,
        family: cf.family,
        label: cf.label || cf.family,
        category: "display",
        source: "imported",
        stack: `'${cf.family}', Georgia, serif`,
        weights: [400, 700],
        hasItalic: false,
        tagline: `Embedded (${(cf.format || "woff2").toUpperCase()})`,
        format: cf.format || "woff2",
        sizeBytes: bytes.byteLength,
      });
      loadedCount++;
    } catch {
      // Ignore corrupt embedded font entry
    }
  }
  if (loadedCount > 0) notifyFontListeners();
  return loadedCount;
}

/**
 * Ensures all bundled & custom fonts used by a document are decoded and ready
 * before high-res canvas export (PNG/WebP/JPEG/PDF).
 */
export async function ensureDocumentFontsReady(doc: DcMapDocument): Promise<void> {
  if (doc.customFonts?.length) {
    await hydrateEmbeddedDocumentFonts(doc);
  }
  if (typeof document === "undefined" || !document.fonts) return;
  const families = new Set<string>();
  for (const stack of collectDocumentFontStacks(doc)) {
    const fam = extractPrimaryFontFamily(stack);
    if (fam) families.add(fam);
  }
  const loads: Promise<unknown>[] = [];
  for (const fam of families) {
    loads.push(document.fonts.load(`500 16px '${fam}'`).catch(() => {}));
    loads.push(document.fonts.load(`700 16px '${fam}'`).catch(() => {}));
  }
  await Promise.allSettled(loads);
  try {
    await document.fonts.ready;
  } catch {
    // Ignore in environments without full FontFaceSet.ready
  }
}

/** Test-only helper to reset in-memory imported/system caches between unit tests. */
export function _resetFontLibraryForTests(): void {
  importedFontsMap.clear();
  importedBlobsMap.clear();
  systemFontsList.length = 0;
}
