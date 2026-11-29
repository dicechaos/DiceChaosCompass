import { resolveBundledAssetUrl } from "@/engine/bundledAssetBase";
import type {
  Point2D,
  ReferenceImageOverlay,
  ReferenceTintPreset,
  WorldTraceOverlay,
} from "@/types/map";

const IDB_NAME = "dice-chaos-reference-overlays-v1";
const IDB_STORE = "blobs";
const OVERVIEW_MAX_SIDE = 2560;
const DETAIL_TILE_THRESHOLD = 2800;
const DETAIL_TILE_SIZE = 2048;

export interface ReferenceDetailTile {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  canvas: HTMLCanvasElement;
}

export interface ReferenceSurface {
  refId: string;
  naturalWidth: number;
  naturalHeight: number;
  status: "loading" | "ready" | "missing" | "error";
  errorMessage?: string;
  /** Fast <= 2560px overview plate for locked 60 FPS pan/zoom/sculpt/curtain */
  overviewCanvas: HTMLCanvasElement | null;
  /** Lazily carved 2048px GPU-safe native detail tiles for razor-sharp >150% zoom */
  detailTiles: ReferenceDetailTile[] | null;
  detailTilesReady: boolean;
  detailTileSize: number;
  /** Cached tinted overview plates keyed by ReferenceTintPreset */
  tintedOverview: Partial<Record<ReferenceTintPreset, HTMLCanvasElement>>;
  /** Cached tinted detail tiles keyed by `${tint}:${tileIndex}` */
  tintedDetailTiles: Map<string, HTMLCanvasElement>;
}

export interface ReferenceAlignResult {
  centerXCells: number;
  centerYCells: number;
  widthCells: number;
  heightCells: number;
  rotationDeg: number;
  scaleRatio: number;
  deltaDeg: number;
}

export type ReferenceHandleHit =
  | "body"
  | "nw"
  | "ne"
  | "se"
  | "sw"
  | "rotate"
  | null;

interface StoredBlobRecord {
  refId: string;
  blob: Blob;
  fileName: string;
  savedAt: number;
}

const memoryBlobCache = new Map<string, Blob>();
const surfaceCache = new Map<string, ReferenceSurface>();
const pendingSurfaceLoads = new Set<string>();
const surfaceListeners = new Set<() => void>();

let idbPromise: Promise<IDBDatabase | null> | null = null;

function notifySurfaceListeners() {
  surfaceListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore listener errors
    }
  });
}

export function subscribeReferenceSurfaces(cb: () => void): () => void {
  surfaceListeners.add(cb);
  return () => {
    surfaceListeners.delete(cb);
  };
}

function openReferenceDb(): Promise<IDBDatabase | null> {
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
            db.createObjectStore(IDB_STORE, { keyPath: "refId" });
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

export async function saveReferenceBlob(
  refId: string,
  blob: Blob,
  fileName: string,
): Promise<boolean> {
  memoryBlobCache.set(refId, blob);
  const db = await openReferenceDb();
  if (!db) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      const rec: StoredBlobRecord = {
        refId,
        blob,
        fileName,
        savedAt: Date.now(),
      };
      store.put(rec);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadReferenceBlob(refId: string): Promise<Blob | null> {
  const mem = memoryBlobCache.get(refId);
  if (mem) return mem;
  const db = await openReferenceDb();
  if (!db) return null;
  return new Promise<Blob | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(refId);
      req.onsuccess = () => {
        const rec = req.result as StoredBlobRecord | undefined;
        if (rec?.blob) {
          memoryBlobCache.set(refId, rec.blob);
          resolve(rec.blob);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteReferenceBlob(refId: string): Promise<void> {
  memoryBlobCache.delete(refId);
  surfaceCache.delete(refId);
  pendingSurfaceLoads.delete(refId);
  const db = await openReferenceDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(refId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function isUrlBackedRefId(refId: string): boolean {
  return (
    refId.startsWith("http://") ||
    refId.startsWith("https://") ||
    refId.startsWith("blob:") ||
    refId.startsWith("data:") ||
    refId.startsWith("/")
  );
}

async function decodeImageSource(
  source: Blob | string,
): Promise<{
  image: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  close: () => void;
}> {
  if (typeof source !== "string" && typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(source);
      return {
        image: bmp,
        width: bmp.width,
        height: bmp.height,
        close: () => {
          try {
            bmp.close();
          } catch {
            // Ignore double-close
          }
        },
      };
    } catch {
      // Fallback to HTMLImageElement
    }
  }

  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  const revokeOnDone = typeof source !== "string";
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      resolve({
        image: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        close: () => {
          if (revokeOnDone) {
            try {
              URL.revokeObjectURL(url);
            } catch {
              // Ignore
            }
          }
        },
      });
    };
    img.onerror = () => {
      if (revokeOnDone) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore
        }
      }
      reject(new Error("Failed to decode reference image."));
    };
    img.src = url;
  });
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

const TINT_HEX: Record<Exclude<ReferenceTintPreset, "none" | "grayscale">, string> = {
  cyan: "#38BDF8",
  magenta: "#F472B6",
  amber: "#F59E0B",
};

function buildTintedCanvas(
  src: HTMLCanvasElement,
  tint: ReferenceTintPreset,
): HTMLCanvasElement {
  if (tint === "none") return src;
  const out = makeCanvas(src.width, src.height);
  const ctx = out.getContext("2d");
  if (!ctx) return src;
  ctx.save();
  try {
    ctx.filter =
      tint === "grayscale"
        ? "grayscale(100%) contrast(112%)"
        : "grayscale(100%) contrast(118%) brightness(106%)";
  } catch {
    // Some headless canvases do not support ctx.filter
  }
  ctx.drawImage(src, 0, 0);
  ctx.filter = "none";
  if (tint !== "grayscale") {
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = TINT_HEX[tint];
    ctx.fillRect(0, 0, out.width, out.height);
    // Restore original alpha mask so transparent PNGs stay clean
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(src, 0, 0);
  }
  ctx.restore();
  return out;
}

function getOverviewForTint(
  surface: ReferenceSurface,
  tint: ReferenceTintPreset,
): HTMLCanvasElement | null {
  if (!surface.overviewCanvas) return null;
  if (tint === "none") return surface.overviewCanvas;
  const existing = surface.tintedOverview[tint];
  if (existing) return existing;
  const built = buildTintedCanvas(surface.overviewCanvas, tint);
  surface.tintedOverview[tint] = built;
  return built;
}

function getDetailTileForTint(
  surface: ReferenceSurface,
  tileIdx: number,
  tile: ReferenceDetailTile,
  tint: ReferenceTintPreset,
): HTMLCanvasElement {
  if (tint === "none") return tile.canvas;
  const key = `${tint}:${tileIdx}`;
  const hit = surface.tintedDetailTiles.get(key);
  if (hit) return hit;
  const built = buildTintedCanvas(tile.canvas, tint);
  surface.tintedDetailTiles.set(key, built);
  return built;
}

/**
 * Decodes a Blob or URL into a 2-tier GPU pyramid:
 *   Tier 1: Fast <=2560px Overview Plate (renders immediately at 60 FPS)
 *   Tier 2: Async chunked 2048px Native Detail Tiles for >2800px maps (1:1 crisp zoom without 8192px GPU caps)
 */
async function buildSurfaceFromSource(
  refId: string,
  source: Blob | string,
): Promise<ReferenceSurface> {
  const placeholder: ReferenceSurface = {
    refId,
    naturalWidth: 0,
    naturalHeight: 0,
    status: "loading",
    overviewCanvas: null,
    detailTiles: null,
    detailTilesReady: false,
    detailTileSize: DETAIL_TILE_SIZE,
    tintedOverview: {},
    tintedDetailTiles: new Map(),
  };
  surfaceCache.set(refId, placeholder);
  notifySurfaceListeners();

  try {
    const decoded = await decodeImageSource(source);
    const natW = decoded.width;
    const natH = decoded.height;
    const ovScale = Math.min(1, OVERVIEW_MAX_SIDE / Math.max(natW, natH));
    const ovW = Math.max(1, Math.round(natW * ovScale));
    const ovH = Math.max(1, Math.round(natH * ovScale));
    const ovCanvas = makeCanvas(ovW, ovH);
    const octx = ovCanvas.getContext("2d");
    if (octx) {
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "high";
      octx.drawImage(decoded.image, 0, 0, natW, natH, 0, 0, ovW, ovH);
    }

    const needsDetailTiles = Math.max(natW, natH) > DETAIL_TILE_THRESHOLD;
    const readySurface: ReferenceSurface = {
      refId,
      naturalWidth: natW,
      naturalHeight: natH,
      status: "ready",
      overviewCanvas: ovCanvas,
      detailTiles: needsDetailTiles ? [] : null,
      detailTilesReady: !needsDetailTiles,
      detailTileSize: DETAIL_TILE_SIZE,
      tintedOverview: {},
      tintedDetailTiles: new Map(),
    };
    surfaceCache.set(refId, readySurface);
    notifySurfaceListeners();

    if (!needsDetailTiles) {
      decoded.close();
      return readySurface;
    }

    // Carve 2048px GPU-safe tiles asynchronously in small slices so the UI never freezes on 10K PNGs
    void (async () => {
      try {
        const tiles: ReferenceDetailTile[] = [];
        const cols = Math.ceil(natW / DETAIL_TILE_SIZE);
        const rows = Math.ceil(natH / DETAIL_TILE_SIZE);
        let carved = 0;
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            // Abort gracefully if user replaced/deleted this refId mid-carve
            if (surfaceCache.get(refId) !== readySurface) {
              decoded.close();
              return;
            }
            const sx = col * DETAIL_TILE_SIZE;
            const sy = row * DETAIL_TILE_SIZE;
            const sw = Math.min(DETAIL_TILE_SIZE, natW - sx);
            const sh = Math.min(DETAIL_TILE_SIZE, natH - sy);
            const tc = makeCanvas(sw, sh);
            const tctx = tc.getContext("2d");
            if (tctx) {
              tctx.drawImage(decoded.image, sx, sy, sw, sh, 0, 0, sw, sh);
            }
            tiles.push({ sx, sy, sw, sh, canvas: tc });
            carved++;
            if (carved % 4 === 0) {
              await new Promise<void>((r) => window.setTimeout(r, 0));
            }
          }
        }
        if (surfaceCache.get(refId) === readySurface) {
          readySurface.detailTiles = tiles;
          readySurface.detailTilesReady = true;
          notifySurfaceListeners();
        }
      } catch {
        // Overview plate still works cleanly even if detail carving fails on constrained GPUs
        if (surfaceCache.get(refId) === readySurface) {
          readySurface.detailTiles = null;
          readySurface.detailTilesReady = false;
        }
      } finally {
        decoded.close();
      }
    })();

    return readySurface;
  } catch (err) {
    const failed: ReferenceSurface = {
      refId,
      naturalWidth: 0,
      naturalHeight: 0,
      status: "error",
      errorMessage: err instanceof Error ? err.message : "Unable to load image",
      overviewCanvas: null,
      detailTiles: null,
      detailTilesReady: false,
      detailTileSize: DETAIL_TILE_SIZE,
      tintedOverview: {},
      tintedDetailTiles: new Map(),
    };
    surfaceCache.set(refId, failed);
    notifySurfaceListeners();
    return failed;
  }
}

export function getReferenceSurface(refId: string): ReferenceSurface | null {
  return surfaceCache.get(refId) ?? null;
}

/**
 * Ensures the surface for `refId` is loaded (from memory, IndexedDB, or URL).
 * Returns the current cached surface synchronously if already present, otherwise kicks off async loading.
 */
export function ensureReferenceSurface(refId: string): ReferenceSurface | null {
  const cached = surfaceCache.get(refId);
  if (cached) return cached;
  if (pendingSurfaceLoads.has(refId)) return null;

  pendingSurfaceLoads.add(refId);
  const loadingPlaceholder: ReferenceSurface = {
    refId,
    naturalWidth: 0,
    naturalHeight: 0,
    status: "loading",
    overviewCanvas: null,
    detailTiles: null,
    detailTilesReady: false,
    detailTileSize: DETAIL_TILE_SIZE,
    tintedOverview: {},
    tintedDetailTiles: new Map(),
  };
  surfaceCache.set(refId, loadingPlaceholder);

  void (async () => {
    try {
      const blob = await loadReferenceBlob(refId);
      if (blob) {
        await buildSurfaceFromSource(refId, blob);
      } else if (isUrlBackedRefId(refId)) {
        const resolvedUrl = refId.startsWith("/assets/")
          ? resolveBundledAssetUrl(refId.slice("/assets/".length))
          : refId;
        await buildSurfaceFromSource(refId, resolvedUrl);
      } else {
        surfaceCache.set(refId, {
          ...loadingPlaceholder,
          status: "missing",
          errorMessage: "Local reference file not found in this browser — click Relink File.",
        });
        notifySurfaceListeners();
      }
    } finally {
      pendingSurfaceLoads.delete(refId);
    }
  })();

  return loadingPlaceholder;
}

/**
 * Imports a user-chosen File (PNG/JPG/WebP) into IndexedDB + 2-tier GPU pyramid and returns
 * a ready-to-store `ReferenceImageOverlay` auto-fitted to the active map preserving exact aspect ratio.
 */
export async function importReferenceImageFile(
  file: File,
  canvasWCells: number,
  canvasHCells: number,
  opts?: { existingRefId?: string; keepTransformFrom?: ReferenceImageOverlay },
): Promise<{ overlay: ReferenceImageOverlay; surface: ReferenceSurface }> {
  const refId =
    opts?.existingRefId && !isUrlBackedRefId(opts.existingRefId)
      ? opts.existingRefId
      : `ref-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Clear stale cached surface if relinking the same refId
  surfaceCache.delete(refId);
  await saveReferenceBlob(refId, file, file.name);
  const surface = await buildSurfaceFromSource(refId, file);
  const natW = surface.naturalWidth || 1024;
  const natH = surface.naturalHeight || 1024;

  const fit = computeFitOverlayRect(natW, natH, canvasWCells, canvasHCells, "contain");
  const prev = opts?.keepTransformFrom;

  const overlay: ReferenceImageOverlay = prev
    ? {
        ...prev,
        refId,
        fileName: file.name,
        naturalWidth: natW,
        naturalHeight: natH,
        visible: true,
      }
    : {
        refId,
        fileName: file.name,
        naturalWidth: natW,
        naturalHeight: natH,
        visible: true,
        locked: true,
        displayMode: "overlay",
        opacity: 0.45,
        diffIntensity: 0.95,
        placement: "above",
        tintPreset: "none",
        curtainPos: 0.5,
        curtainAxis: "vertical",
        centerXCells: fit.centerXCells,
        centerYCells: fit.centerYCells,
        widthCells: fit.widthCells,
        heightCells: fit.heightCells,
        rotationDeg: 0,
        lockAspect: true,
      };

  return { overlay, surface };
}

/**
 * Computes aspect-ratio-preserving initial fit rectangle in world grid cells.
 */
export function computeFitOverlayRect(
  naturalWidth: number,
  naturalHeight: number,
  canvasWCells: number,
  canvasHCells: number,
  mode: "contain" | "cover" = "contain",
): {
  centerXCells: number;
  centerYCells: number;
  widthCells: number;
  heightCells: number;
} {
  const natW = Math.max(1, naturalWidth);
  const natH = Math.max(1, naturalHeight);
  const cw = Math.max(1, canvasWCells);
  const ch = Math.max(1, canvasHCells);
  const imgAspect = natW / natH;
  const canvasAspect = cw / ch;

  let widthCells: number;
  let heightCells: number;
  if (mode === "contain") {
    if (imgAspect >= canvasAspect) {
      widthCells = cw;
      heightCells = cw / imgAspect;
    } else {
      heightCells = ch;
      widthCells = ch * imgAspect;
    }
  } else {
    if (imgAspect >= canvasAspect) {
      heightCells = ch;
      widthCells = ch * imgAspect;
    } else {
      widthCells = cw;
      heightCells = cw / imgAspect;
    }
  }

  return {
    centerXCells: cw * 0.5,
    centerYCells: ch * 0.5,
    widthCells,
    heightCells,
  };
}

function normalizeDegrees(deg: number): number {
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return Math.round(d * 100) / 100;
}

/**
 * Solves exact 2-Point Landmark Auto-Alignment from 4 world-space clicks:
 *   refA -> mapA  and  refB -> mapB
 * By default (`allowRotation: false`), rotation stays locked (pure scale + pan — ideal for matching
 * two clean exports of the same map without accidental sub-degree tilt). With `allowRotation: true`,
 * solves the full similarity transform (scale + rotation + pan) for crooked scanned paper maps.
 */
export function solveTwoPointAlignment(
  refA: Point2D,
  refB: Point2D,
  mapA: Point2D,
  mapB: Point2D,
  currentOverlay: Pick<
    ReferenceImageOverlay,
    "centerXCells" | "centerYCells" | "widthCells" | "heightCells" | "rotationDeg"
  >,
  opts?: { allowRotation?: boolean },
): ReferenceAlignResult | null {
  const vxRef = refB.x - refA.x;
  const vyRef = refB.y - refA.y;
  const dRef = Math.hypot(vxRef, vyRef);

  const vxMap = mapB.x - mapA.x;
  const vyMap = mapB.y - mapA.y;
  const dMap = Math.hypot(vxMap, vyMap);

  if (!Number.isFinite(dRef) || !Number.isFinite(dMap) || dRef < 0.05 || dMap < 0.05) {
    return null;
  }

  const scaleRatio = Math.max(0.05, Math.min(20, dMap / dRef));
  let deltaRad = 0;
  if (opts?.allowRotation) {
    deltaRad = Math.atan2(vyMap, vxMap) - Math.atan2(vyRef, vxRef);
    while (deltaRad > Math.PI) deltaRad -= Math.PI * 2;
    while (deltaRad <= -Math.PI) deltaRad += Math.PI * 2;
  }

  const cosA = Math.cos(deltaRad);
  const sinA = Math.sin(deltaRad);

  const refMidX = (refA.x + refB.x) * 0.5;
  const refMidY = (refA.y + refB.y) * 0.5;
  const mapMidX = (mapA.x + mapB.x) * 0.5;
  const mapMidY = (mapA.y + mapB.y) * 0.5;

  const relCx = currentOverlay.centerXCells - refMidX;
  const relCy = currentOverlay.centerYCells - refMidY;

  const rotCx = relCx * cosA - relCy * sinA;
  const rotCy = relCx * sinA + relCy * cosA;

  const nextCenterX = mapMidX + rotCx * scaleRatio;
  const nextCenterY = mapMidY + rotCy * scaleRatio;
  const nextWidth = Math.max(0.5, currentOverlay.widthCells * scaleRatio);
  const nextHeight = Math.max(0.5, currentOverlay.heightCells * scaleRatio);
  const deltaDeg = (deltaRad * 180) / Math.PI;
  const nextRotDeg = opts?.allowRotation
    ? normalizeDegrees((currentOverlay.rotationDeg || 0) + deltaDeg)
    : currentOverlay.rotationDeg || 0;

  return {
    centerXCells: nextCenterX,
    centerYCells: nextCenterY,
    widthCells: nextWidth,
    heightCells: nextHeight,
    rotationDeg: nextRotDeg,
    scaleRatio,
    deltaDeg: opts?.allowRotation ? Math.round(deltaDeg * 100) / 100 : 0,
  };
}

/**
 * Migrates a legacy `world.overlays.traceOverlay` record into the unified document-level
 * `ReferenceImageOverlay` format cleanly.
 */
export function migrateLegacyWorldTraceOverlay(
  legacy: WorldTraceOverlay,
  canvasWCells: number,
  canvasHCells: number,
): ReferenceImageOverlay | null {
  if (!legacy.imageUrl) return null;
  const scale = Math.max(0.1, Math.min(5, legacy.scale || 1));
  return {
    refId: legacy.imageUrl,
    fileName: "Legacy Trace Image",
    naturalWidth: Math.round(canvasWCells * 64),
    naturalHeight: Math.round(canvasHCells * 64),
    visible: Boolean(legacy.visible),
    locked: true,
    displayMode: "overlay",
    opacity: Math.max(0.05, Math.min(1, legacy.opacity ?? 0.35)),
    diffIntensity: 0.95,
    placement: legacy.aboveLand === false ? "below" : "above",
    tintPreset: "none",
    curtainPos: 0.5,
    curtainAxis: "vertical",
    centerXCells: canvasWCells * 0.5 + (legacy.offsetXCells || 0),
    centerYCells: canvasHCells * 0.5 + (legacy.offsetYCells || 0),
    widthCells: canvasWCells * scale,
    heightCells: canvasHCells * scale,
    rotationDeg: 0,
    lockAspect: true,
  };
}

export interface OverlayCornerPoints {
  nw: Point2D;
  ne: Point2D;
  se: Point2D;
  sw: Point2D;
  rotateHandle: Point2D;
  topMid: Point2D;
  center: Point2D;
}

export function getOverlayScreenGeometry(
  overlay: ReferenceImageOverlay,
  cam: { x: number; y: number; cellPx: number },
): OverlayCornerPoints {
  const cx = cam.x + overlay.centerXCells * cam.cellPx;
  const cy = cam.y + overlay.centerYCells * cam.cellPx;
  const hw = overlay.widthCells * cam.cellPx * 0.5;
  const hh = overlay.heightCells * cam.cellPx * 0.5;
  const rad = ((overlay.rotationDeg || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rot = (lx: number, ly: number): Point2D => ({
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  });

  return {
    nw: rot(-hw, -hh),
    ne: rot(hw, -hh),
    se: rot(hw, hh),
    sw: rot(-hw, hh),
    topMid: rot(0, -hh),
    rotateHandle: rot(0, -hh - 26),
    center: { x: cx, y: cy },
  };
}

export function hitTestReferenceOverlayHandles(
  screenPt: Point2D,
  overlay: ReferenceImageOverlay,
  cam: { x: number; y: number; cellPx: number },
): ReferenceHandleHit {
  const geom = getOverlayScreenGeometry(overlay, cam);
  const handleRadius = 11;

  if (Math.hypot(screenPt.x - geom.rotateHandle.x, screenPt.y - geom.rotateHandle.y) <= handleRadius + 2) {
    return "rotate";
  }
  if (Math.hypot(screenPt.x - geom.nw.x, screenPt.y - geom.nw.y) <= handleRadius) return "nw";
  if (Math.hypot(screenPt.x - geom.ne.x, screenPt.y - geom.ne.y) <= handleRadius) return "ne";
  if (Math.hypot(screenPt.x - geom.se.x, screenPt.y - geom.se.y) <= handleRadius) return "se";
  if (Math.hypot(screenPt.x - geom.sw.x, screenPt.y - geom.sw.y) <= handleRadius) return "sw";

  // Inverse rotate into local box to test interior hit
  const dx = screenPt.x - geom.center.x;
  const dy = screenPt.y - geom.center.y;
  const rad = -((overlay.rotationDeg || 0) * Math.PI) / 180;
  const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
  const hw = overlay.widthCells * cam.cellPx * 0.5;
  const hh = overlay.heightCells * cam.cellPx * 0.5;
  if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
    return "body";
  }
  return null;
}

export function hitTestCurtainDivider(
  screenPt: Point2D,
  overlay: ReferenceImageOverlay,
  viewportPx: { w: number; h: number },
): boolean {
  if (!overlay.visible || overlay.displayMode !== "curtain") return false;
  const pos = Math.max(0.05, Math.min(0.95, overlay.curtainPos));
  if (overlay.curtainAxis === "horizontal") {
    const splitY = viewportPx.h * pos;
    return Math.abs(screenPt.y - splitY) <= 14;
  }
  const splitX = viewportPx.w * pos;
  return Math.abs(screenPt.x - splitX) <= 14;
}

/**
 * Draws the reference image itself (using Overview Plate when zoomed out / interacting,
 * and frustum-culled Native 2048px Detail Tiles when zoomed in for razor-sharp 1:1 reading).
 */
function drawPyramidImageInLocalRect(
  ctx: CanvasRenderingContext2D,
  surface: ReferenceSurface,
  tint: ReferenceTintPreset,
  drawW: number,
  drawH: number,
  interactive: boolean,
  dpr: number,
) {
  const ov = getOverviewForTint(surface, tint);
  if (!ov) return;

  const pixelRatio = Math.max(1, dpr || 1);
  const renderedMaxSidePx = Math.max(drawW, drawH) * pixelRatio;
  const overviewMaxSidePx = Math.max(ov.width, ov.height);

  // Switch seamlessly to frustum-culled native detail tiles when zoomed in past overview resolution!
  const useDetailTiles =
    !interactive &&
    surface.detailTilesReady &&
    surface.detailTiles &&
    surface.detailTiles.length > 0 &&
    renderedMaxSidePx > overviewMaxSidePx * 1.12;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = interactive ? "medium" : "high";

  if (!useDetailTiles || !surface.detailTiles) {
    ctx.drawImage(ov, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    return;
  }

  const natW = Math.max(1, surface.naturalWidth);
  const natH = Math.max(1, surface.naturalHeight);
  const scaleX = drawW / natW;
  const scaleY = drawH / natH;

  // Compute inverse transform to frustum-cull detail tiles against the actual canvas clip bounds!
  const mat = typeof ctx.getTransform === "function" ? ctx.getTransform() : null;
  let minLocalX = -drawW * 0.5;
  let maxLocalX = drawW * 0.5;
  let minLocalY = -drawH * 0.5;
  let maxLocalY = drawH * 0.5;

  if (mat && typeof mat.invertSelf === "function" && ctx.canvas) {
    try {
      const inv = mat.invertSelf();
      const cw = ctx.canvas.width;
      const ch = ctx.canvas.height;
      const corners = [
        { x: 0, y: 0 },
        { x: cw, y: 0 },
        { x: cw, y: ch },
        { x: 0, y: ch },
      ];
      let lx0 = Infinity;
      let ly0 = Infinity;
      let lx1 = -Infinity;
      let ly1 = -Infinity;
      for (const c of corners) {
        const tx = inv.a * c.x + inv.c * c.y + inv.e;
        const ty = inv.b * c.x + inv.d * c.y + inv.f;
        if (tx < lx0) lx0 = tx;
        if (ty < ly0) ly0 = ty;
        if (tx > lx1) lx1 = tx;
        if (ty > ly1) ly1 = ty;
      }
      minLocalX = Math.max(minLocalX, lx0 - 8);
      maxLocalX = Math.min(maxLocalX, lx1 + 8);
      minLocalY = Math.max(minLocalY, ly0 - 8);
      maxLocalY = Math.min(maxLocalY, ly1 + 8);
    } catch {
      // Fallback to full bounds
    }
  }

  for (let i = 0; i < surface.detailTiles.length; i++) {
    const tile = surface.detailTiles[i];
    const dx = -drawW * 0.5 + tile.sx * scaleX;
    const dy = -drawH * 0.5 + tile.sy * scaleY;
    const dw = tile.sw * scaleX;
    const dh = tile.sh * scaleY;
    if (
      dx + dw < minLocalX ||
      dx > maxLocalX ||
      dy + dh < minLocalY ||
      dy > maxLocalY
    ) {
      continue;
    }
    const tileCanvas = getDetailTileForTint(surface, i, tile, tint);
    // Tiny 0.5px bleed avoids hairline seams between adjacent tiles on fractional DPR zooms
    ctx.drawImage(tileCanvas, dx, dy, dw + 0.5, dh + 0.5);
  }
}

export function computeCanvasExpansionForOverlay(
  overlay: Pick<
    ReferenceImageOverlay,
    "centerXCells" | "centerYCells" | "widthCells" | "heightCells" | "rotationDeg"
  >,
  canvasWCells: number,
  canvasHCells: number,
): {
  top: number;
  right: number;
  bottom: number;
  left: number;
  needsExpand: boolean;
  newWidth: number;
  newHeight: number;
} {
  const hw = overlay.widthCells * 0.5;
  const hh = overlay.heightCells * 0.5;
  const rad = ((overlay.rotationDeg || 0) * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  const rx = hw * c + hh * s;
  const ry = hw * s + hh * c;

  const minX = overlay.centerXCells - rx;
  const maxX = overlay.centerXCells + rx;
  const minY = overlay.centerYCells - ry;
  const maxY = overlay.centerYCells + ry;

  // Tolerance 0.35 cells so trivial sub-cell overhang doesn't spam expand prompts
  const left = minX < -0.35 ? Math.ceil(-minX) : 0;
  const top = minY < -0.35 ? Math.ceil(-minY) : 0;
  const right = maxX > canvasWCells + 0.35 ? Math.ceil(maxX - canvasWCells) : 0;
  const bottom = maxY > canvasHCells + 0.35 ? Math.ceil(maxY - canvasHCells) : 0;

  return {
    top,
    right,
    bottom,
    left,
    needsExpand: top > 0 || right > 0 || bottom > 0 || left > 0,
    newWidth: canvasWCells + left + right,
    newHeight: canvasHCells + top + bottom,
  };
}

export interface DrawReferenceOverlayOptions {
  cam: { x: number; y: number; cellPx: number };
  viewportPx: { w: number; h: number };
  dpr: number;
  interactive: boolean;
  peekHeld: boolean;
  /** Optional temporary opacity override (used by 2-Point Align target spotlight!) */
  opacityOverride?: number;
  /** Optional temporary force-overlay mode during 2-Point Align so landmarks are always clear */
  forceOverlayMode?: boolean;
  /** Which render pass is running: "under" (behind live map) vs "over" (above live map) */
  pass: "under" | "over";
  curtainHovered?: boolean;
  curtainDragging?: boolean;
}

/**
 * Renders the Reference Image Overlay in screen space with zero scene-cache thrash.
 * Supports Overlay (above/below + tint + peek), Split-Curtain Wipe (with draggable divider UI),
 * and Difference Glow (`globalCompositeOperation = "difference"`).
 */
export function drawReferenceOverlayCanvas(
  ctx: CanvasRenderingContext2D,
  surface: ReferenceSurface | null,
  overlay: ReferenceImageOverlay,
  opts: DrawReferenceOverlayOptions,
) {
  if (!overlay.visible || !surface || surface.status !== "ready" || !surface.overviewCanvas) {
    return;
  }

  const mode = opts.peekHeld || opts.forceOverlayMode ? "overlay" : overlay.displayMode;
  const effectivePass =
    mode === "overlay" && !opts.peekHeld && !opts.forceOverlayMode && overlay.placement === "below"
      ? "under"
      : "over";
  if (opts.pass !== effectivePass) return;

  const { cam, viewportPx, dpr, interactive, peekHeld } = opts;
  const cx = cam.x + overlay.centerXCells * cam.cellPx;
  const cy = cam.y + overlay.centerYCells * cam.cellPx;
  const drawW = overlay.widthCells * cam.cellPx;
  const drawH = overlay.heightCells * cam.cellPx;
  const rotRad = ((overlay.rotationDeg || 0) * Math.PI) / 180;
  const tint: ReferenceTintPreset =
    mode === "difference" || peekHeld ? "none" : overlay.tintPreset || "none";

  ctx.save();

  if (mode === "curtain") {
    const pos = Math.max(0.05, Math.min(0.95, overlay.curtainPos));
    const isHoriz = overlay.curtainAxis === "horizontal";
    const splitCoord = isHoriz ? viewportPx.h * pos : viewportPx.w * pos;

    // Clip to the Reference half (right half for vertical wipe, bottom half for horizontal wipe)
    ctx.save();
    ctx.beginPath();
    if (isHoriz) {
      ctx.rect(0, splitCoord, viewportPx.w, viewportPx.h - splitCoord);
    } else {
      ctx.rect(splitCoord, 0, viewportPx.w - splitCoord, viewportPx.h);
    }
    ctx.clip();

    ctx.translate(cx, cy);
    if (rotRad !== 0) ctx.rotate(rotRad);
    // Crisp dark matte strictly inside the reference rect so the wipe cleanly replaces the map underneath
    ctx.fillStyle = "#0b0e14";
    ctx.fillRect(-drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.globalAlpha = 1;
    drawPyramidImageInLocalRect(ctx, surface, tint, drawW, drawH, interactive, dpr);
    ctx.restore();

    // Draw crisp gold divider bar, pill grabber, and LIVE MAP / REFERENCE labels
    const active = Boolean(opts.curtainHovered || opts.curtainDragging);
    ctx.save();
    ctx.strokeStyle = active ? "#FDE68A" : "#E5A93C";
    ctx.lineWidth = active ? 2.5 : 1.75;
    ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
    ctx.shadowBlur = 6;
    ctx.beginPath();
    if (isHoriz) {
      ctx.moveTo(0, splitCoord);
      ctx.lineTo(viewportPx.w, splitCoord);
    } else {
      ctx.moveTo(splitCoord, 0);
      ctx.lineTo(splitCoord, viewportPx.h);
    }
    ctx.stroke();

    // Grab handle pill in the middle of the curtain line
    const handleX = isHoriz ? viewportPx.w * 0.5 : splitCoord;
    const handleY = isHoriz ? splitCoord : viewportPx.h * 0.5;
    const pillW = isHoriz ? 44 : 22;
    const pillH = isHoriz ? 22 : 44;
    ctx.fillStyle = active ? "#F59E0B" : "rgba(18, 22, 31, 0.94)";
    ctx.strokeStyle = active ? "#FEF3C7" : "#E5A93C";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(handleX - pillW * 0.5, handleY - pillH * 0.5, pillW, pillH, 11);
    ctx.fill();
    ctx.stroke();

    // Grip chevrons inside grab pill
    ctx.shadowBlur = 0;
    ctx.strokeStyle = active ? "#0D1018" : "#FDE68A";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (isHoriz) {
      // Up / down chevrons
      ctx.beginPath();
      ctx.moveTo(handleX - 4, handleY - 2.5);
      ctx.lineTo(handleX, handleY - 6);
      ctx.lineTo(handleX + 4, handleY - 2.5);
      ctx.moveTo(handleX - 4, handleY + 2.5);
      ctx.lineTo(handleX, handleY + 6);
      ctx.lineTo(handleX + 4, handleY + 2.5);
      ctx.stroke();
    } else {
      // Left / right chevrons
      ctx.beginPath();
      ctx.moveTo(handleX - 2.5, handleY - 4);
      ctx.lineTo(handleX - 6, handleY);
      ctx.lineTo(handleX - 2.5, handleY + 4);
      ctx.moveTo(handleX + 2.5, handleY - 4);
      ctx.lineTo(handleX + 6, handleY);
      ctx.lineTo(handleX + 2.5, handleY + 4);
      ctx.stroke();
    }

    // Subtle LIVE MAP / REFERENCE badges anchored near top of divider
    ctx.font = "700 10px Inter, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    const drawTag = (label: string, tx: number, ty: number, accent: string) => {
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = "rgba(11, 14, 20, 0.86)";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tx - tw * 0.5, ty - 10, tw, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.textAlign = "center";
      ctx.fillText(label, tx, ty + 0.5);
    };

    if (isHoriz) {
      drawTag("LIVE MAP", viewportPx.w * 0.5, Math.max(58, splitCoord - 22), "#E5A93C");
      drawTag("REFERENCE", viewportPx.w * 0.5, Math.min(viewportPx.h - 24, splitCoord + 22), "#38BDF8");
    } else {
      drawTag("LIVE MAP", Math.max(54, splitCoord - 44), 66, "#E5A93C");
      drawTag("REFERENCE", Math.min(viewportPx.w - 58, splitCoord + 48), 66, "#38BDF8");
    }
    ctx.restore();
  } else if (mode === "difference") {
    ctx.translate(cx, cy);
    if (rotRad !== 0) ctx.rotate(rotRad);
    ctx.globalCompositeOperation = "difference";
    ctx.globalAlpha = Math.max(0.15, Math.min(1, overlay.diffIntensity ?? 0.95));
    drawPyramidImageInLocalRect(ctx, surface, "none", drawW, drawH, interactive, dpr);
  } else {
    // Standard Overlay (above or under) + optional Peek at 100% + 2-Point Align Spotlight override
    ctx.translate(cx, cy);
    if (rotRad !== 0) ctx.rotate(rotRad);
    ctx.globalAlpha = peekHeld
      ? 1
      : opts.opacityOverride !== undefined
        ? Math.max(0.05, Math.min(1, opts.opacityOverride))
        : opts.pass === "under"
          ? 1
          : Math.max(0.05, Math.min(1, overlay.opacity));
    drawPyramidImageInLocalRect(ctx, surface, tint, drawW, drawH, interactive, dpr);
  }

  ctx.restore();
}

/**
 * Draws the unlocked transform handles (cyan dashed frame, 4 corner scale grips, top rotation knob)
 * when `overlay.locked === false`.
 */
export function drawReferenceTransformHandles(
  ctx: CanvasRenderingContext2D,
  overlay: ReferenceImageOverlay,
  cam: { x: number; y: number; cellPx: number },
  hoveredHandle: ReferenceHandleHit,
) {
  if (!overlay.visible || overlay.locked) return;
  const g = getOverlayScreenGeometry(overlay, cam);

  ctx.save();
  ctx.strokeStyle = "#38BDF8";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(g.nw.x, g.nw.y);
  ctx.lineTo(g.ne.x, g.ne.y);
  ctx.lineTo(g.se.x, g.se.y);
  ctx.lineTo(g.sw.x, g.sw.y);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Rotation stem
  ctx.beginPath();
  ctx.moveTo(g.topMid.x, g.topMid.y);
  ctx.lineTo(g.rotateHandle.x, g.rotateHandle.y);
  ctx.stroke();

  // Rotation knob
  ctx.fillStyle = hoveredHandle === "rotate" ? "#FDE68A" : "#0F172A";
  ctx.strokeStyle = hoveredHandle === "rotate" ? "#F59E0B" : "#38BDF8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(g.rotateHandle.x, g.rotateHandle.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4 corner handles
  const corners: Array<{ id: ReferenceHandleHit; pt: Point2D }> = [
    { id: "nw", pt: g.nw },
    { id: "ne", pt: g.ne },
    { id: "se", pt: g.se },
    { id: "sw", pt: g.sw },
  ];
  for (const c of corners) {
    const hot = hoveredHandle === c.id;
    ctx.fillStyle = hot ? "#FDE68A" : "#0F172A";
    ctx.strokeStyle = hot ? "#F59E0B" : "#38BDF8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(c.pt.x - 5.5, c.pt.y - 5.5, 11, 11);
    ctx.fill();
    ctx.stroke();
  }

  // Unlocked banner tag on top-left corner
  ctx.font = "700 10px Inter, system-ui, sans-serif";
  const label = `REFERENCE UNLOCKED · Drag to Move · Corners to Scale (${overlay.rotationDeg.toFixed(1)}°)`;
  const tw = ctx.measureText(label).width + 14;
  ctx.fillStyle = "rgba(11, 14, 20, 0.9)";
  ctx.strokeStyle = "#38BDF8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(g.nw.x, g.nw.y - 26, tw, 20, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#BAE6FD";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, g.nw.x + 7, g.nw.y - 16);

  ctx.restore();
}
