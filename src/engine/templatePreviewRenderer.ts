import { expandTemplateAtPoint } from "@/data/objectTemplates";
import { getProcessedTexture } from "@/engine/colorShader";
import { resolveAssetUrl, texturePool } from "@/engine/sceneRenderer";
import type {
  ObjectStamp,
  ObjectTemplate,
  VaultAsset,
} from "@/types/map";

export interface TemplatePreviewTransform {
  rotationRad?: number;
  flipX?: boolean;
  flipY?: boolean;
}

export interface TemplatePreviewBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  widthCells: number;
  heightCells: number;
  cx: number;
  cy: number;
}

export interface TemplatePreviewLayout {
  bounds: TemplatePreviewBounds;
  cellPx: number;
  originX: number;
  originY: number;
  widthPx: number;
  heightPx: number;
  paddingPx: number;
}

export interface TemplatePreviewRenderOptions extends TemplatePreviewTransform {
  paddingPx?: number;
  maxCellPx?: number;
  preferThumb?: boolean;
  showGrid?: boolean;
}

export interface TemplatePreviewRenderResult {
  complete: boolean;
  missingUrls: string[];
  layout: TemplatePreviewLayout;
  fromCache: boolean;
}

interface CachedPreviewEntry {
  canvas: HTMLCanvasElement;
  layout: TemplatePreviewLayout;
}

const MAX_PREVIEW_CACHE_ENTRIES = 96;
const previewCache = new Map<string, CachedPreviewEntry>();

export function clearTemplatePreviewCache(): void {
  previewCache.clear();
}

export function getTemplatePreviewCacheSize(): number {
  return previewCache.size;
}

/**
 * Expands a template around origin (0, 0) with optional group rotation & mirror flips,
 * sorted deterministically in ascending zOrder so layered tabletop props stack accurately.
 */
export function computeTemplatePreviewItems(
  template: ObjectTemplate,
  transform?: TemplatePreviewTransform,
): ObjectStamp[] {
  if (!template.items || template.items.length === 0) return [];
  const expanded = expandTemplateAtPoint(
    template,
    0,
    0,
    transform?.rotationRad ?? 0,
    1,
    "prev",
    Boolean(transform?.flipX),
    Boolean(transform?.flipY),
  );
  return expanded
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const dz = (a.item.zOrder ?? 14) - (b.item.zOrder ?? 14);
      return dz !== 0 ? dz : a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

/**
 * Exact tight AABB over the rotated OBB footprints of every item in the prefab.
 * Uses exact closed-form rotated half-extents (|cos|*hw + |sin|*hh, |sin|*hw + |cos|*hh)
 * so rotated ships, diagonal benches, and wide spreads never clip at preview edges.
 */
export function computeTemplatePreviewBounds(
  items: ReadonlyArray<Pick<ObjectStamp, "x" | "y" | "widthCells" | "heightCells" | "rotationRad">>,
): TemplatePreviewBounds {
  if (items.length === 0) {
    return {
      minX: -0.5,
      minY: -0.5,
      maxX: 0.5,
      maxY: 0.5,
      widthCells: 1,
      heightCells: 1,
      cx: 0,
      cy: 0,
    };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const item of items) {
    const hw = Math.max(0.05, item.widthCells) * 0.5;
    const hh = Math.max(0.05, item.heightCells) * 0.5;
    const rot = item.rotationRad || 0;
    const c = Math.abs(Math.cos(rot));
    const s = Math.abs(Math.sin(rot));
    const ex = c * hw + s * hh;
    const ey = s * hw + c * hh;
    if (item.x - ex < minX) minX = item.x - ex;
    if (item.x + ex > maxX) maxX = item.x + ex;
    if (item.y - ey < minY) minY = item.y - ey;
    if (item.y + ey > maxY) maxY = item.y + ey;
  }
  const widthCells = Math.max(0.25, maxX - minX);
  const heightCells = Math.max(0.25, maxY - minY);
  return {
    minX,
    minY,
    maxX,
    maxY,
    widthCells,
    heightCells,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
  };
}

/**
 * Computes uniform cell-to-pixel scale and centered origin so the entire rotated prefab
 * fits inside (widthPx, heightPx) with crisp padding and zero aspect-ratio distortion.
 */
export function computeTemplatePreviewLayout(
  items: ReadonlyArray<Pick<ObjectStamp, "x" | "y" | "widthCells" | "heightCells" | "rotationRad">>,
  widthPx: number,
  heightPx: number,
  opts?: { paddingPx?: number; maxCellPx?: number },
): TemplatePreviewLayout {
  const safeW = Math.max(16, widthPx);
  const safeH = Math.max(16, heightPx);
  const paddingPx = Math.max(
    2,
    Math.min(opts?.paddingPx ?? Math.round(Math.min(safeW, safeH) * 0.09), Math.min(safeW, safeH) * 0.25),
  );
  const bounds = computeTemplatePreviewBounds(items);
  const availW = Math.max(8, safeW - paddingPx * 2);
  const availH = Math.max(8, safeH - paddingPx * 2);
  const fitScale = Math.min(availW / bounds.widthCells, availH / bounds.heightCells);
  const maxCellPx = opts?.maxCellPx ?? Math.max(24, Math.min(availW, availH) * 0.78);
  const cellPx = Math.max(2, Math.min(fitScale, maxCellPx));
  return {
    bounds,
    cellPx,
    originX: safeW * 0.5 - bounds.cx * cellPx,
    originY: safeH * 0.5 - bounds.cy * cellPx,
    widthPx: safeW,
    heightPx: safeH,
    paddingPx,
  };
}

/**
 * Resolves the optimal preview texture URL for a prefab item (thumbnail-first for fast
 * card rendering; full-res for larger studio previews or assets without thumbnails).
 */
export function resolveTemplatePreviewUrl(
  assetId: string,
  assetById: Map<string, VaultAsset>,
  preferThumb = true,
): string {
  const asset = assetById.get(assetId);
  if (preferThumb && asset?.thumbUrl) {
    return asset.thumbUrl;
  }
  return resolveAssetUrl(assetId, assetById);
}

/**
 * Deterministic cache signature capturing template geometry, recolors, dimensions,
 * devicePixelRatio, and live group transform so edits invalidate automatically.
 */
export function buildTemplatePreviewSignature(
  template: ObjectTemplate,
  widthPx: number,
  heightPx: number,
  opts?: {
    dpr?: number;
    preferThumb?: boolean;
    rotationRad?: number;
    flipX?: boolean;
    flipY?: boolean;
    showGrid?: boolean;
  },
): string {
  const dprKey = Math.round((opts?.dpr ?? 1) * 100);
  const rotKey = Math.round((((opts?.rotationRad ?? 0) * 180) / Math.PI) * 10);
  const flags = `${opts?.preferThumb !== false ? 1 : 0}${opts?.flipX ? 1 : 0}${opts?.flipY ? 1 : 0}${opts?.showGrid !== false ? 1 : 0}`;
  const itemsSig = template.items
    .map((it) => {
      const r = it.recolor;
      const recSig = r?.enabled
        ? `${r.mode}:${r.tintHex}:${Math.round((r.strength ?? 1) * 100)}:${r.hueShift ?? 0}:${r.saturation ?? 1}:${r.brightness ?? 1}`
        : "";
      return `${it.assetId}@${Math.round(it.dx * 100)},${Math.round(it.dy * 100)},${Math.round(it.widthCells * 100)}x${Math.round(it.heightCells * 100)},${Math.round((it.rotationRad ?? 0) * 100)},${it.flipX ? 1 : 0}${it.flipY ? 1 : 0},${Math.round((it.opacity ?? 1) * 100)},${it.castsShadow === false ? 0 : 1},${it.zOrder ?? 14},${recSig}`;
    })
    .join("|");
  return `${template.id}#${Math.round(widthPx)}x${Math.round(heightPx)}@${dprKey}#${rotKey}#${flags}#${itemsSig}`;
}

function drawCompositeToContext(
  ctx: CanvasRenderingContext2D,
  items: ObjectStamp[],
  layout: TemplatePreviewLayout,
  assetById: Map<string, VaultAsset>,
  preferThumb: boolean,
  showGrid: boolean,
): string[] {
  const { widthPx, heightPx, cellPx, originX, originY } = layout;

  ctx.clearRect(0, 0, widthPx, heightPx);

  // Subtle tactical 1-square scale grid aligned to the template origin
  if (showGrid && cellPx >= 9) {
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.09)";
    ctx.lineWidth = 1;
    const startCol = Math.floor(-originX / cellPx) - 1;
    const endCol = Math.ceil((widthPx - originX) / cellPx) + 1;
    const startRow = Math.floor(-originY / cellPx) - 1;
    const endRow = Math.ceil((heightPx - originY) / cellPx) + 1;
    ctx.beginPath();
    for (let col = startCol; col <= endCol; col++) {
      const gx = Math.round(originX + col * cellPx) + 0.5;
      if (gx < 0 || gx > widthPx) continue;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, heightPx);
    }
    for (let row = startRow; row <= endRow; row++) {
      const gy = Math.round(originY + row * cellPx) + 0.5;
      if (gy < 0 || gy > heightPx) continue;
      ctx.moveTo(0, gy);
      ctx.lineTo(widthPx, gy);
    }
    ctx.stroke();

    // Soft origin axis cross so rotation/flip pivot reads naturally in studio view
    if (originX >= 0 && originX <= widthPx && originY >= 0 && originY <= heightPx) {
      ctx.strokeStyle = "rgba(229, 169, 60, 0.16)";
      ctx.beginPath();
      ctx.moveTo(originX - 5, originY);
      ctx.lineTo(originX + 5, originY);
      ctx.moveTo(originX, originY - 5);
      ctx.lineTo(originX, originY + 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  const missingSet = new Set<string>();

  for (const item of items) {
    const px = originX + item.x * cellPx;
    const py = originY + item.y * cellPx;
    const wPx = Math.max(2, item.widthCells * cellPx);
    const hPx = Math.max(2, item.heightCells * cellPx);
    const asset = assetById.get(item.assetId);
    const url = resolveTemplatePreviewUrl(item.assetId, assetById, preferThumb);
    const rawImg = url ? texturePool.get(url) : null;
    if (!rawImg && url) {
      missingSet.add(url);
    }
    const processed = rawImg ? getProcessedTexture(rawImg, url, item.recolor, asset) : null;

    ctx.save();
    ctx.translate(px, py);
    if (item.rotationRad) ctx.rotate(item.rotationRad);
    if (item.flipX || item.flipY) {
      ctx.scale(item.flipX ? -1 : 1, item.flipY ? -1 : 1);
    }
    const alpha = Math.max(0.05, Math.min(1, item.opacity ?? 1));
    ctx.globalAlpha = alpha;

    if (processed) {
      if (item.castsShadow !== false && alpha > 0.5) {
        ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
        ctx.shadowBlur = Math.max(2, Math.min(8, cellPx * 0.18));
        ctx.shadowOffsetX = Math.max(0.8, Math.min(2.5, cellPx * 0.05));
        ctx.shadowOffsetY = Math.max(1.2, Math.min(3.5, cellPx * 0.08));
      }
      ctx.drawImage(processed, -wPx * 0.5, -hPx * 0.5, wPx, hPx);
    } else {
      // Crisp translucent silhouette placeholder while textures stream in
      ctx.fillStyle = "rgba(229, 169, 60, 0.12)";
      ctx.strokeStyle = "rgba(229, 169, 60, 0.28)";
      ctx.lineWidth = 1;
      ctx.fillRect(-wPx * 0.5, -hPx * 0.5, wPx, hPx);
      ctx.strokeRect(-wPx * 0.5, -hPx * 0.5, wPx, hPx);
    }
    ctx.restore();
  }

  return Array.from(missingSet);
}

/**
 * Composites a full assembled miniature preview of `template` onto `targetCtx`,
 * leveraging a bounded HiDPI offscreen LRU cache whenever all member textures are loaded.
 */
export function renderTemplatePreviewToCanvas(
  targetCtx: CanvasRenderingContext2D,
  template: ObjectTemplate,
  assetById: Map<string, VaultAsset>,
  widthPx: number,
  heightPx: number,
  dpr = 1,
  opts?: TemplatePreviewRenderOptions,
): TemplatePreviewRenderResult {
  const safeDpr = Math.max(1, Math.min(2, dpr));
  const preferThumb = opts?.preferThumb !== false;
  const showGrid = opts?.showGrid !== false;
  const sig = buildTemplatePreviewSignature(template, widthPx, heightPx, {
    dpr: safeDpr,
    preferThumb,
    rotationRad: opts?.rotationRad,
    flipX: opts?.flipX,
    flipY: opts?.flipY,
    showGrid,
  });

  const cached = previewCache.get(sig);
  if (cached) {
    // Refresh LRU recency
    previewCache.delete(sig);
    previewCache.set(sig, cached);
    targetCtx.save();
    targetCtx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
    targetCtx.clearRect(0, 0, widthPx, heightPx);
    targetCtx.drawImage(cached.canvas, 0, 0, widthPx, heightPx);
    targetCtx.restore();
    return {
      complete: true,
      missingUrls: [],
      layout: cached.layout,
      fromCache: true,
    };
  }

  const items = computeTemplatePreviewItems(template, opts);
  const layout = computeTemplatePreviewLayout(items, widthPx, heightPx, {
    paddingPx: opts?.paddingPx,
    maxCellPx: opts?.maxCellPx,
  });

  // Render onto an offscreen canvas so completed renders drop cleanly into the LRU cache
  if (typeof document !== "undefined") {
    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(widthPx * safeDpr));
    off.height = Math.max(1, Math.round(heightPx * safeDpr));
    const offCtx = off.getContext("2d");
    if (offCtx) {
      offCtx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
      const missingUrls = drawCompositeToContext(
        offCtx,
        items,
        layout,
        assetById,
        preferThumb,
        showGrid,
      );

      targetCtx.save();
      targetCtx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
      targetCtx.clearRect(0, 0, widthPx, heightPx);
      targetCtx.drawImage(off, 0, 0, widthPx, heightPx);
      targetCtx.restore();

      const complete = missingUrls.length === 0;
      if (complete) {
        if (previewCache.size >= MAX_PREVIEW_CACHE_ENTRIES) {
          const oldestKey = previewCache.keys().next().value;
          if (oldestKey !== undefined) previewCache.delete(oldestKey);
        }
        previewCache.set(sig, { canvas: off, layout });
      }
      return { complete, missingUrls, layout, fromCache: false };
    }
  }

  // Fallback (non-DOM test environments)
  targetCtx.save();
  targetCtx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
  const missingUrls = drawCompositeToContext(
    targetCtx,
    items,
    layout,
    assetById,
    preferThumb,
    showGrid,
  );
  targetCtx.restore();
  return {
    complete: missingUrls.length === 0,
    missingUrls,
    layout,
    fromCache: false,
  };
}
