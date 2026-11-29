/**
 * Canonical file classification, OS picker filter presets, and user-facing format metadata
 * shared across the Open & Import Studio Hub, Top Header Bar, Map Canvas Drag-and-Drop,
 * and native File System Access pickers.
 */

export type ImportFileKind =
  | "dcmap"
  | "wonderdraft"
  | "dungeondraft"
  | "image"
  | "asset_zip"
  | "json"
  | "unsupported";

export type OpenFileFilterPreset =
  | "all"
  | "dcmap"
  | "wonderdraft"
  | "dungeondraft"
  | "image"
  | "asset_zip";

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|bmp)$/i;

/**
 * Classifies any dropped or picked filename into a deterministic studio import route.
 */
export function classifyImportFile(fileName: string): ImportFileKind {
  const lower = fileName.trim().toLowerCase();
  if (!lower) return "unsupported";
  if (lower.endsWith(".dcmap")) return "dcmap";
  if (lower.endsWith(".wonderdraft_map")) return "wonderdraft";
  if (lower.endsWith(".dungeondraft_map")) return "dungeondraft";
  if (IMAGE_EXT_RE.test(lower)) return "image";
  if (lower.endsWith(".zip")) return "asset_zip";
  if (lower.endsWith(".json")) return "json";
  return "unsupported";
}

export const ACCEPT_BY_FILTER_PRESET: Record<OpenFileFilterPreset, string> = {
  all: ".dcmap,.wonderdraft_map,.dungeondraft_map,.json,.jpg,.jpeg,.png,.webp,.bmp,.zip,application/json,image/*,application/zip",
  dcmap: ".dcmap,.json,application/json",
  wonderdraft: ".wonderdraft_map,.json",
  dungeondraft: ".dungeondraft_map,.json",
  image: ".jpg,.jpeg,.png,.webp,.bmp,image/*",
  asset_zip: ".zip,application/zip,application/x-zip-compressed",
};

export const SUPPORTED_IMPORT_EXTENSIONS = [
  ".dcmap",
  ".wonderdraft_map",
  ".dungeondraft_map",
  ".png / .jpg / .webp",
  ".zip",
] as const;

export const SUPPORTED_FORMATS_HINT =
  ".dcmap, .wonderdraft_map, .dungeondraft_map, .png/.jpg/.webp, or .zip asset packs";

export function buildUnsupportedFileToast(fileName: string): string {
  return `Unsupported file "${fileName}" — supports ${SUPPORTED_FORMATS_HINT}.`;
}
