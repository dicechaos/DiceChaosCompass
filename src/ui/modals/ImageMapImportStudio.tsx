import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Droplets,
  Eraser,
  Eye,
  Layers,
  Loader2,
  Mountain,
  Paintbrush,
  Pipette,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Waves,
} from "lucide-react";
import {
  ensureReferenceSurface,
  saveReferenceBlob,
  subscribeReferenceSurfaces,
} from "@/engine/referenceOverlayEngine";
import {
  autoDetectInitialSeeds,
  buildWorldAtlasDocumentFromImage,
  extractAtlasMasksFromRaster,
  rgbToHex,
  sampleMedianRgbPatch,
  type AtlasExtractResult,
  type VectorizeSeed,
  type VectorizeSeedKind,
} from "@/engine/worldVectorizeEngine";
import type { ExternalImportSummary } from "@/engine/wonderdraftMapImport";
import type { DcMapDocument, ReferenceImageOverlay } from "@/types/map";

type PreviewTool =
  | "seed_ocean"
  | "seed_land"
  | "seed_freshwater"
  | "seed_exclude"
  | "paint_land"
  | "paint_ocean"
  | "paint_water"
  | "erase_water";

type PreviewViewMode = "overlay" | "split" | "original";

export interface ImageMapImportStudioProps {
  fileName: string;
  /** Raw image file bytes (when uploaded via file picker) */
  bytes?: Uint8Array;
  /** Existing Reference Overlay refId (when launched from ReferenceOverlayPanel) */
  refId?: string;
  onBuildReady: (builder: (() => Promise<{ doc: DcMapDocument; summary: ExternalImportSummary }>) | null) => void;
  onStatusChange?: (busy: boolean, error: string | null) => void;
}

const SEED_META: Record<VectorizeSeedKind, { label: string; color: string; short: string }> = {
  ocean: { label: "Pick Ocean", color: "#38BDF8", short: "Ocean" },
  land: { label: "Pick Land", color: "#F59E0B", short: "Land" },
  freshwater: { label: "Pick River / Lake", color: "#22D3EE", short: "Water" },
  exclude: { label: "Exclude Color", color: "#F472B6", short: "Exclude" },
};

function guessMimeType(fileName: string): string {
  const low = fileName.toLowerCase();
  if (low.endsWith(".png")) return "image/png";
  if (low.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

/**
 * Generates a land-clipped compact WebP/PNG data URL (`biomeRasterB64`) from the source image
 * when the user enables "Keep Source Artwork as Painted Ground Layer".
 */
function buildLandClippedGroundPaint(
  sourceCanvas: HTMLCanvasElement,
  extracted: AtlasExtractResult,
): string | undefined {
  const maxSide = 1440;
  const scale = Math.min(1, maxSide / Math.max(sourceCanvas.width, sourceCanvas.height));
  const dw = Math.max(64, Math.round(sourceCanvas.width * scale));
  const dh = Math.max(64, Math.round(sourceCanvas.height * scale));
  const out = document.createElement("canvas");
  out.width = dw;
  out.height = dh;
  const ctx = out.getContext("2d");
  if (!ctx) return undefined;
  ctx.drawImage(sourceCanvas, 0, 0, dw, dh);
  const imgData = ctx.getImageData(0, 0, dw, dh);
  const data = imgData.data;
  const { workW, workH, landBinaryWork } = extracted;
  for (let y = 0; y < dh; y++) {
    const wy = Math.min(workH - 1, Math.floor((y / dh) * workH));
    const wRow = wy * workW;
    const dRow = y * dw;
    for (let x = 0; x < dw; x++) {
      const wx = Math.min(workW - 1, Math.floor((x / dw) * workW));
      if (!landBinaryWork[wRow + wx]) {
        data[(dRow + x) * 4 + 3] = 0;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  try {
    const webp = out.toDataURL("image/webp", 0.86);
    if (webp.startsWith("data:image/webp")) return webp;
  } catch {
    // Fallback below
  }
  return out.toDataURL("image/png");
}

export const ImageMapImportStudio: React.FC<ImageMapImportStudioProps> = ({
  fileName,
  bytes,
  refId,
  onBuildReady,
  onStatusChange,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceInfo, setSourceInfo] = useState<{
    naturalW: number;
    naturalH: number;
    previewW: number;
    previewH: number;
    rgba: Uint8ClampedArray;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Interactive seed & slider controls
  const [seeds, setSeeds] = useState<VectorizeSeed[]>([]);
  const [tool, setTool] = useState<PreviewTool>("seed_ocean");
  const [viewMode, setViewMode] = useState<PreviewViewMode>("overlay");
  const [splitPos, setSplitPos] = useState(0.5);

  const [oceanTolerance, setOceanTolerance] = useState(21);
  const [coastlineSmoothing, setCoastlineSmoothing] = useState(1);
  const [minIslandAreaPx, setMinIslandAreaPx] = useState(28);
  const [freshwaterTolerance, setFreshwaterTolerance] = useState(17);
  const [lakeCoreRadius, setLakeCoreRadius] = useState(0); // 0 = Auto
  const [bridgeGapPx, setBridgeGapPx] = useState(1);
  const [extractLakes, setExtractLakes] = useState(true);
  const [extractRivers, setExtractRivers] = useState(false);
  const [brushRadiusPx, setBrushRadiusPx] = useState(14);
  const [attachReference, setAttachReference] = useState(true);
  const [keepGroundPaint, setKeepGroundPaint] = useState(false);

  // Optional user brush overrides at preview resolution
  const overrideMaskRef = useRef<Uint8Array | null>(null);
  const [overrideRev, setOverrideRev] = useState(0);
  const paintingRef = useRef(false);

  // Decode image bytes OR pull active ReferenceSurface canvas
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    onStatusChange?.(true, null);

    const hydrateFromCanvas = (srcCanvas: HTMLCanvasElement, natW: number, natH: number) => {
      if (cancelled) return;
      sourceCanvasRef.current = srcCanvas;
      const maxPrev = 760;
      const sc = Math.min(1, maxPrev / Math.max(srcCanvas.width, srcCanvas.height));
      const pw = Math.max(64, Math.round(srcCanvas.width * sc));
      const ph = Math.max(64, Math.round(srcCanvas.height * sc));
      const pCanvas = document.createElement("canvas");
      pCanvas.width = pw;
      pCanvas.height = ph;
      const pctx = pCanvas.getContext("2d");
      if (!pctx) {
        setLoadError("Unable to initialize 2D image context.");
        setLoading(false);
        onStatusChange?.(false, "Unable to initialize 2D image context.");
        return;
      }
      pctx.imageSmoothingEnabled = true;
      pctx.imageSmoothingQuality = "high";
      pctx.drawImage(srcCanvas, 0, 0, pw, ph);
      const rgba = pctx.getImageData(0, 0, pw, ph).data;
      overrideMaskRef.current = new Uint8Array(pw * ph);
      setOverrideRev(0);
      const initialSeeds = autoDetectInitialSeeds(rgba, pw, ph);
      setSeeds(initialSeeds);
      setSourceInfo({ naturalW: natW, naturalH: natH, previewW: pw, previewH: ph, rgba });
      setLoading(false);
      onStatusChange?.(false, null);
    };

    if (refId) {
      const tryLoadSurface = () => {
        const surf = ensureReferenceSurface(refId);
        if (surf?.status === "ready" && surf.overviewCanvas) {
          hydrateFromCanvas(
            surf.overviewCanvas,
            surf.naturalWidth || surf.overviewCanvas.width,
            surf.naturalHeight || surf.overviewCanvas.height,
          );
          return true;
        }
        if (surf?.status === "error" || surf?.status === "missing") {
          const msg = surf.errorMessage || "Reference image surface unavailable.";
          setLoadError(msg);
          setLoading(false);
          onStatusChange?.(false, msg);
          return true;
        }
        return false;
      };
      if (!tryLoadSurface()) {
        const unsub = subscribeReferenceSurfaces(() => {
          if (tryLoadSurface()) unsub();
        });
        return () => {
          cancelled = true;
          unsub();
        };
      }
      return () => {
        cancelled = true;
      };
    }

    if (!bytes) {
      setLoading(false);
      onStatusChange?.(false, "No image data provided.");
      return;
    }

    const blob = new Blob([bytes as BlobPart], { type: guessMimeType(fileName) });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const maxWork = 1800;
        const sc = Math.min(1, maxWork / Math.max(natW, natH));
        const sw = Math.max(64, Math.round(natW * sc));
        const sh = Math.max(64, Math.round(natH * sc));
        const c = document.createElement("canvas");
        c.width = sw;
        c.height = sh;
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("Unable to allocate decoding canvas.");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, sw, sh);
        hydrateFromCanvas(c, natW, natH);
      } catch (err) {
        if (!cancelled) {
          const msg = (err as Error).message || "Failed to decode image.";
          setLoadError(msg);
          setLoading(false);
          onStatusChange?.(false, msg);
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (!cancelled) {
        const msg = "Could not decode image file. Ensure it is a valid JPG, PNG, or WebP.";
        setLoadError(msg);
        setLoading(false);
        onStatusChange?.(false, msg);
      }
    };
    img.src = url;

    return () => {
      cancelled = true;
    };
  }, [bytes, fileName, refId, onStatusChange]);

  // Live fast preview extraction (<120ms on 760px preview plate)
  const previewResult = useMemo<AtlasExtractResult | null>(() => {
    if (!sourceInfo) return null;
    const aspect = sourceInfo.naturalW / Math.max(1, sourceInfo.naturalH);
    const canvasWCells = 54;
    const canvasHCells = Math.max(20, Math.round(canvasWCells / aspect));
    return extractAtlasMasksFromRaster(sourceInfo.rgba, sourceInfo.previewW, sourceInfo.previewH, seeds, {
      canvasWCells,
      canvasHCells,
      maxWorkWidth: sourceInfo.previewW,
      oceanTolerance,
      freshwaterTolerance,
      coastlineSmoothing,
      minIslandAreaPx,
      bridgeGapPx,
      lakeCoreRadiusPx: lakeCoreRadius,
      manualOverrideMask: overrideRev > 0 ? overrideMaskRef.current ?? undefined : undefined,
      manualOverrideW: sourceInfo.previewW,
      manualOverrideH: sourceInfo.previewH,
      previewOnly: true,
    });
  }, [
    sourceInfo,
    seeds,
    oceanTolerance,
    freshwaterTolerance,
    coastlineSmoothing,
    minIslandAreaPx,
    bridgeGapPx,
    lakeCoreRadius,
    overrideRev,
  ]);

  // Paint live composite preview onto <canvas> (Original + Ocean Tint + Gold Coastline Contour + Cyan Lakes + Magenta Rivers)
  useEffect(() => {
    const cv = previewCanvasRef.current;
    if (!cv || !sourceInfo || !previewResult) return;
    const { previewW: W, previewH: H, rgba } = sourceInfo;
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const imgData = ctx.createImageData(W, H);
    const out = imgData.data;
    const splitX = Math.round(W * splitPos);
    const { landBinaryWork, coastlineContourWork, lakeBinaryWork, riverBinaryWork } = previewResult;

    for (let y = 0; y < H; y++) {
      const row = y * W;
      for (let x = 0; x < W; x++) {
        const idx = row + x;
        const p = idx * 4;
        const r = rgba[p];
        const g = rgba[p + 1];
        const b = rgba[p + 2];

        const showMask = viewMode === "overlay" || (viewMode === "split" && x >= splitX);
        if (!showMask) {
          out[p] = r;
          out[p + 1] = g;
          out[p + 2] = b;
          out[p + 3] = 255;
          continue;
        }

        let nr = r;
        let ng = g;
        let nb = b;

        if (!landBinaryWork[idx]) {
          // Translucent deep azure wash over detected Ocean
          nr = Math.round(r * 0.48 + 14 * 0.52);
          ng = Math.round(g * 0.48 + 78 * 0.52);
          nb = Math.round(b * 0.48 + 138 * 0.52);
        } else if (extractLakes && lakeBinaryWork[idx]) {
          // Crisp cyan highlight over detected Pure Lakes
          nr = Math.round(r * 0.25 + 34 * 0.75);
          ng = Math.round(g * 0.25 + 211 * 0.75);
          nb = Math.round(b * 0.25 + 238 * 0.75);
        } else if (extractRivers && riverBinaryWork[idx]) {
          // Vivid magenta-cyan highlight over detected River Channels
          nr = Math.round(r * 0.22 + 232 * 0.78);
          ng = Math.round(g * 0.22 + 121 * 0.78);
          nb = Math.round(b * 0.22 + 249 * 0.78);
        }

        if (coastlineContourWork[idx]) {
          // Glowing gold shoreline contour so coastline accuracy is unmistakable!
          nr = 251;
          ng = 191;
          nb = 36;
        }

        out[p] = nr;
        out[p + 1] = ng;
        out[p + 2] = nb;
        out[p + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Draw vectorized smooth river centerlines over mask preview when Auto-Vectorize Rivers is enabled
    if (extractRivers && viewMode !== "original" && previewResult.rivers.length > 0) {
      ctx.save();
      if (viewMode === "split") {
        ctx.beginPath();
        ctx.rect(splitX, 0, W - splitX, H);
        ctx.clip();
      }
      ctx.strokeStyle = "#F472B6";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const riv of previewResult.rivers) {
        if (riv.points.length < 2) continue;
        ctx.beginPath();
        riv.points.forEach((pt, idx) => {
          const sx = (pt.x / previewResult.canvasWCells) * W;
          const sy = (pt.y / previewResult.canvasHCells) * H;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw Split Wipe divider line
    if (viewMode === "split") {
      ctx.save();
      ctx.strokeStyle = "#F5C35A";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, H);
      ctx.stroke();
      ctx.restore();
    }

    // Draw sampled seed pins
    for (const seed of seeds) {
      const sx = seed.xNorm * W;
      const sy = seed.yNorm * H;
      const col = SEED_META[seed.kind].color;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = rgbToHex(seed.r, seed.g, seed.b);
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.restore();
    }
  }, [sourceInfo, previewResult, viewMode, splitPos, seeds, extractLakes, extractRivers]);

  // Provide full-resolution final document builder to parent MapImportModal
  const buildFinalImport = useCallback(async (): Promise<{
    doc: DcMapDocument;
    summary: ExternalImportSummary;
  }> => {
    const srcCanvas = sourceCanvasRef.current;
    if (!srcCanvas || !sourceInfo) {
      throw new Error("Image is not loaded yet.");
    }
    const sctx = srcCanvas.getContext("2d");
    if (!sctx) throw new Error("Unable to read full-resolution image data.");
    const fullRgba = sctx.getImageData(0, 0, srcCanvas.width, srcCanvas.height).data;

    const aspect = sourceInfo.naturalW / Math.max(1, sourceInfo.naturalH);
    const canvasWCells = 54;
    const canvasHCells = Math.max(20, Math.round(canvasWCells / aspect));

    // Scale user preview lakeCoreRadius cleanly to full working width
    const scaledLakeR =
      lakeCoreRadius > 0
        ? Math.max(4, Math.round(lakeCoreRadius * (srcCanvas.width / sourceInfo.previewW)))
        : 0;

    const extracted = extractAtlasMasksFromRaster(fullRgba, srcCanvas.width, srcCanvas.height, seeds, {
      canvasWCells,
      canvasHCells,
      maxWorkWidth: Math.min(1600, srcCanvas.width),
      oceanTolerance,
      freshwaterTolerance,
      coastlineSmoothing,
      minIslandAreaPx,
      bridgeGapPx,
      lakeCoreRadiusPx: scaledLakeR,
      manualOverrideMask: overrideRev > 0 ? overrideMaskRef.current ?? undefined : undefined,
      manualOverrideW: sourceInfo.previewW,
      manualOverrideH: sourceInfo.previewH,
      previewOnly: false,
    });

    const biomeRasterB64 = keepGroundPaint
      ? buildLandClippedGroundPaint(srcCanvas, extracted)
      : undefined;

    let referenceOverlay: ReferenceImageOverlay | undefined;
    if (attachReference) {
      let targetRefId = refId;
      if (!targetRefId && bytes) {
        targetRefId = `ref-img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const blob = new Blob([bytes as BlobPart], { type: guessMimeType(fileName) });
        await saveReferenceBlob(targetRefId, blob, fileName);
      }
      if (targetRefId) {
        referenceOverlay = {
          refId: targetRefId,
          fileName,
          naturalWidth: sourceInfo.naturalW,
          naturalHeight: sourceInfo.naturalH,
          visible: true,
          locked: true,
          displayMode: "overlay",
          opacity: 0.35,
          diffIntensity: 0.95,
          placement: "above",
          tintPreset: "none",
          curtainPos: 0.5,
          curtainAxis: "vertical",
          centerXCells: canvasWCells * 0.5,
          centerYCells: canvasHCells * 0.5,
          widthCells: canvasWCells,
          heightCells: canvasHCells,
          rotationDeg: 0,
          lockAspect: true,
        };
      }
    }

    const finalExtracted: AtlasExtractResult = {
      ...extracted,
      freshwaterB64: extractLakes ? extracted.freshwaterB64 : undefined,
      lakeCount: extractLakes ? extracted.lakeCount : 0,
      rivers: extractRivers ? extracted.rivers : [],
    };

    const doc = buildWorldAtlasDocumentFromImage({
      fileName,
      originalWidthPx: sourceInfo.naturalW,
      originalHeightPx: sourceInfo.naturalH,
      extracted: finalExtracted,
      biomeRasterB64,
      referenceOverlay,
    });

    const summary: ExternalImportSummary = {
      sourceFormat: "image_atlas",
      sourceFileName: fileName,
      originalWidthPx: sourceInfo.naturalW,
      originalHeightPx: sourceInfo.naturalH,
      targetWidthCells: canvasWCells,
      targetHeightCells: canvasHCells,
      levelCount: 1,
      counts: {
        symbolsOrObjects: 0,
        labels: 0,
        trailsOrPaths: 0,
        rivers: finalExtracted.rivers.length,
        lakes: finalExtracted.lakeCount,
        islands: finalExtracted.islandCount,
        walls: 0,
        portals: 0,
        lights: 0,
        waterRegions: finalExtracted.lakeCount,
        roofs: 0,
        hasHeightmap: true,
        hasGroundPaint: Boolean(biomeRasterB64),
      },
      swapEntries: [],
      matchedExactCount: 0,
      matchedCc0Count: 0,
      fallbackCount: 0,
    };

    return { doc, summary };
  }, [
    sourceInfo,
    seeds,
    oceanTolerance,
    freshwaterTolerance,
    coastlineSmoothing,
    minIslandAreaPx,
    bridgeGapPx,
    lakeCoreRadius,
    overrideRev,
    keepGroundPaint,
    attachReference,
    extractLakes,
    extractRivers,
    refId,
    bytes,
    fileName,
  ]);

  useEffect(() => {
    if (!loading && !loadError && sourceInfo) {
      onBuildReady(buildFinalImport);
    } else {
      onBuildReady(null);
    }
  }, [loading, loadError, sourceInfo, buildFinalImport, onBuildReady]);

  const stampBrushAt = (px: number, py: number, code: number) => {
    const mask = overrideMaskRef.current;
    if (!mask || !sourceInfo) return;
    const { previewW: W, previewH: H } = sourceInfo;
    const r = brushRadiusPx;
    const rSq = r * r;
    const x0 = Math.max(0, Math.floor(px - r));
    const x1 = Math.min(W - 1, Math.ceil(px + r));
    const y0 = Math.max(0, Math.floor(py - r));
    const y1 = Math.min(H - 1, Math.ceil(py + r));
    for (let y = y0; y <= y1; y++) {
      const dy = y - py;
      const row = y * W;
      for (let x = x0; x <= x1; x++) {
        const dx = x - px;
        if (dx * dx + dy * dy <= rSq) mask[row + x] = code;
      }
    }
    setOverrideRev((v) => v + 1);
  };

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = previewCanvasRef.current;
    if (!cv || !sourceInfo) return null;
    const rect = cv.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * sourceInfo.previewW;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * sourceInfo.previewH;
    return { x, y };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!sourceInfo) return;
    const pt = getCanvasCoords(e);
    if (!pt) return;

    if (tool.startsWith("seed_")) {
      const kind = tool.replace("seed_", "") as VectorizeSeedKind;
      const rgb = sampleMedianRgbPatch(
        sourceInfo.rgba,
        sourceInfo.previewW,
        sourceInfo.previewH,
        pt.x,
        pt.y,
        3,
      );
      setSeeds((prev) => [
        ...prev,
        {
          id: `seed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind,
          xNorm: Math.max(0, Math.min(1, pt.x / sourceInfo.previewW)),
          yNorm: Math.max(0, Math.min(1, pt.y / sourceInfo.previewH)),
          ...rgb,
        },
      ]);
      return;
    }

    const code =
      tool === "paint_land" ? 1 : tool === "paint_ocean" ? 2 : tool === "paint_water" ? 3 : 4;
    paintingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    stampBrushAt(pt.x, pt.y, code);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!paintingRef.current) return;
    const pt = getCanvasCoords(e);
    if (!pt) return;
    const code =
      tool === "paint_land" ? 1 : tool === "paint_ocean" ? 2 : tool === "paint_water" ? 3 : 4;
    stampBrushAt(pt.x, pt.y, code);
  };

  const handleCanvasPointerUp = () => {
    paintingRef.current = false;
  };

  if (loading) {
    return (
      <div style={{ padding: "48px 24px", textAlign: "center" }}>
        <Loader2
          size={30}
          style={{ color: "var(--accent-gold)", animation: "spin 1s linear infinite" }}
        />
        <div style={{ fontSize: 14, fontWeight: 600, marginTop: 12 }}>
          Analyzing {fileName} Coastlines &amp; Water Palette…
        </div>
        <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
          Sampling Ocean &amp; Land colors in perceptual CIELAB space locally in your browser.
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        style={{
          padding: 16,
          borderRadius: 10,
          border: "1px solid rgba(239, 68, 68, 0.45)",
          background: "rgba(239, 68, 68, 0.1)",
          color: "#FCA5A5",
          fontSize: 12.5,
        }}
      >
        <strong>Could not open {fileName}:</strong> {loadError}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Top Status & Detected Counts Banner */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          padding: "9px 12px",
          borderRadius: 10,
          background: "rgba(56, 189, 248, 0.08)",
          border: "1px solid rgba(56, 189, 248, 0.25)",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              className="dc-badge"
              style={{
                background: "rgba(56, 189, 248, 0.2)",
                color: "#7DD3FC",
                fontWeight: 700,
              }}
            >
              IMAGE → WORLD ATLAS VECTORIZER
            </span>
            <strong style={{ fontSize: 13 }}>{fileName}</strong>
          </div>
          {sourceInfo && previewResult && (
            <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
              Source {sourceInfo.naturalW.toLocaleString()}×{sourceInfo.naturalH.toLocaleString()} px
              → {previewResult.canvasWCells}×{previewResult.canvasHCells} cells · Preview solved in{" "}
              {previewResult.elapsedMs} ms
            </div>
          )}
        </div>

        {previewResult && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <span className="dc-badge" style={{ color: "#FBBF24" }}>
              {previewResult.islandCount} Landmass{previewResult.islandCount === 1 ? "" : "es"}
            </span>
            <span className="dc-badge" style={{ color: "#22D3EE" }}>
              {extractLakes ? previewResult.lakeCount : 0} Lake
              {(extractLakes ? previewResult.lakeCount : 0) === 1 ? "" : "s"}
            </span>
            <span className="dc-badge" style={{ color: "#F472B6" }}>
              {extractRivers ? previewResult.rivers.length : 0} River
              {(extractRivers ? previewResult.rivers.length : 0) === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </div>

      {/* Main Split Workspace: Interactive Preview Canvas (Left) + Plain-English Controls (Right) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.55fr) minmax(265px, 1fr)",
          gap: 12,
          alignItems: "start",
        }}
      >
        {/* Left: Eyedropper Toolbar + Live Composite Preview Canvas */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {/* Seed & Brush Strip */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 4,
              padding: "6px 8px",
              borderRadius: 8,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid var(--border-subtle)",
              alignItems: "center",
            }}
          >
            {(
              [
                { id: "seed_ocean" as PreviewTool, label: "Ocean", icon: Waves, color: "#38BDF8" },
                { id: "seed_land" as PreviewTool, label: "Land", icon: Mountain, color: "#F59E0B" },
                {
                  id: "seed_freshwater" as PreviewTool,
                  label: "River/Lake",
                  icon: Droplets,
                  color: "#22D3EE",
                },
                {
                  id: "seed_exclude" as PreviewTool,
                  label: "Exclude",
                  icon: ShieldAlert,
                  color: "#F472B6",
                },
                {
                  id: "paint_land" as PreviewTool,
                  label: "+Land",
                  icon: Paintbrush,
                  color: "#FBBF24",
                },
                {
                  id: "paint_ocean" as PreviewTool,
                  label: "+Ocean",
                  icon: Paintbrush,
                  color: "#60A5FA",
                },
                {
                  id: "erase_water" as PreviewTool,
                  label: "Erase Water",
                  icon: Eraser,
                  color: "#94A3B8",
                },
              ]
            ).map((btn) => {
              const Icon = btn.icon;
              const active = tool === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  data-testid={`img-import-tool-${btn.id}`}
                  aria-pressed={active}
                  className="dc-chip"
                  style={{
                    borderColor: active ? btn.color : undefined,
                    background: active ? `${btn.color}24` : undefined,
                    color: active ? btn.color : undefined,
                    fontSize: 10.5,
                    padding: "4px 7px",
                  }}
                  onClick={() => setTool(btn.id)}
                >
                  <Icon size={11} />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>

          {/* Interactive Canvas Plate */}
          <div
            style={{
              position: "relative",
              borderRadius: 10,
              overflow: "hidden",
              border: "1px solid var(--border-subtle)",
              background: "#0B1118",
              lineHeight: 0,
            }}
          >
            <canvas
              ref={previewCanvasRef}
              data-testid="img-import-preview-canvas"
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              style={{
                width: "100%",
                height: "auto",
                maxHeight: 390,
                objectFit: "contain",
                display: "block",
                cursor: tool.startsWith("seed_") ? "crosshair" : "cell",
              }}
            />
          </div>

          {/* View Mode Switch + Legend */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              fontSize: 10.5,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Eye size={12} style={{ color: "var(--text-muted)" }} />
              {(
                [
                  { id: "overlay" as PreviewViewMode, label: "Smart Overlay" },
                  { id: "split" as PreviewViewMode, label: "Split Wipe" },
                  { id: "original" as PreviewViewMode, label: "Original" },
                ]
              ).map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  className={`dc-chip ${viewMode === vm.id ? "active" : ""}`}
                  style={{ fontSize: 10, padding: "3px 7px" }}
                  onClick={() => setViewMode(vm.id)}
                >
                  {vm.label}
                </button>
              ))}
              {viewMode === "split" && (
                <input
                  type="range"
                  min={0.05}
                  max={0.95}
                  step={0.01}
                  value={splitPos}
                  onChange={(e) => setSplitPos(Number(e.target.value))}
                  style={{ width: 80 }}
                />
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-muted)" }}>
              <span>
                <strong style={{ color: "#FBBF24" }}>●</strong> Coastline
              </span>
              <span>
                <strong style={{ color: "#22D3EE" }}>●</strong> Lakes
              </span>
              <span>
                <strong style={{ color: "#F472B6" }}>●</strong> Rivers
              </span>
            </div>
          </div>

          {/* Active Sampled Seeds Pill Strip */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
            <Pipette size={11} style={{ color: "var(--text-muted)" }} />
            <span style={{ fontSize: 10, color: "var(--text-muted)" }}>Seeds ({seeds.length}):</span>
            {seeds.map((s) => (
              <span
                key={s.id}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "2px 6px",
                  borderRadius: 99,
                  fontSize: 10,
                  background: "rgba(255,255,255,0.05)",
                  border: `1px solid ${SEED_META[s.kind].color}66`,
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: rgbToHex(s.r, s.g, s.b),
                    border: "1px solid rgba(255,255,255,0.45)",
                  }}
                />
                <span>{SEED_META[s.kind].short}</span>
                <button
                  type="button"
                  title="Remove seed"
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    padding: 0,
                    lineHeight: 1,
                  }}
                  onClick={() => setSeeds((prev) => prev.filter((x) => x.id !== s.id))}
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              className="dc-chip"
              style={{ fontSize: 10, padding: "2px 6px" }}
              onClick={() => {
                if (!sourceInfo) return;
                setSeeds(
                  autoDetectInitialSeeds(sourceInfo.rgba, sourceInfo.previewW, sourceInfo.previewH),
                );
                if (overrideMaskRef.current) {
                  overrideMaskRef.current.fill(0);
                  setOverrideRev(0);
                }
              }}
            >
              <RotateCcw size={10} /> Auto-Detect
            </button>
            {overrideRev > 0 && (
              <button
                type="button"
                className="dc-chip"
                style={{ fontSize: 10, padding: "2px 6px", color: "#FCA5A5" }}
                onClick={() => {
                  overrideMaskRef.current?.fill(0);
                  setOverrideRev(0);
                }}
              >
                <Trash2 size={10} /> Clear Brush
              </button>
            )}
          </div>
        </div>

        {/* Right: Plain-Language Controls Panel */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            padding: 10,
            borderRadius: 10,
            background: "rgba(255,255,255,0.025)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 700, color: "#FBBF24", letterSpacing: "0.04em" }}>
            1. COASTLINES &amp; ISLANDS
          </div>
          <div className="dc-slider-row">
            <label title="How broadly colors around your Ocean clicks count as sea">Ocean Tolerance</label>
            <input
              type="range"
              min={6}
              max={44}
              step={1}
              value={oceanTolerance}
              onChange={(e) => setOceanTolerance(Number(e.target.value))}
            />
            <span>{oceanTolerance}</span>
          </div>
          <div className="dc-slider-row">
            <label title="Softens jagged pixel staircases along painted shorelines">Coast Smooth</label>
            <input
              type="range"
              min={0}
              max={3}
              step={1}
              value={coastlineSmoothing}
              onChange={(e) => setCoastlineSmoothing(Number(e.target.value))}
            />
            <span>{coastlineSmoothing}px</span>
          </div>
          <div className="dc-slider-row">
            <label title="Minimum pixel area to preserve offshore archipelago islands">Min Island Size</label>
            <input
              type="range"
              min={8}
              max={120}
              step={4}
              value={minIslandAreaPx}
              onChange={(e) => setMinIslandAreaPx(Number(e.target.value))}
            />
            <span>{minIslandAreaPx}px</span>
          </div>

          <div
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              color: "#22D3EE",
              letterSpacing: "0.04em",
              paddingTop: 6,
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            2. LAKES &amp; VECTOR RIVERS
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 11 }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={extractLakes}
                onChange={(e) => setExtractLakes(e.target.checked)}
              />
              <span>Extract Lakes</span>
            </label>
            <label
              title="Enable for clean color-coded maps; for textured parchment maps leave off and use the Magic Trace River Wand on canvas!"
              style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}
            >
              <input
                type="checkbox"
                checked={extractRivers}
                onChange={(e) => setExtractRivers(e.target.checked)}
              />
              <span>Auto-Extract Rivers</span>
            </label>
          </div>
          <div className="dc-slider-row">
            <label title="Click a River or Lake on the preview to sample inland water colors">
              Water Tolerance
            </label>
            <input
              type="range"
              min={6}
              max={40}
              step={1}
              value={freshwaterTolerance}
              onChange={(e) => setFreshwaterTolerance(Number(e.target.value))}
            />
            <span>{freshwaterTolerance}</span>
          </div>
          <div className="dc-slider-row">
            <label title="Controls Distance-Transform separation between wide Lakes and narrow Rivers">
              Lake Threshold
            </label>
            <input
              type="range"
              min={0}
              max={14}
              step={1}
              value={lakeCoreRadius}
              onChange={(e) => setLakeCoreRadius(Number(e.target.value))}
            />
            <span>{lakeCoreRadius === 0 ? "Auto" : `${lakeCoreRadius}px`}</span>
          </div>
          <div className="dc-slider-row">
            <label title="Reconnects thin rivers broken by road crossings or map text">Bridge Gaps</label>
            <input
              type="range"
              min={0}
              max={4}
              step={1}
              value={bridgeGapPx}
              onChange={(e) => setBridgeGapPx(Number(e.target.value))}
            />
            <span>{bridgeGapPx}px</span>
          </div>
          {!tool.startsWith("seed_") && (
            <div className="dc-slider-row">
              <label>Touch-Up Brush</label>
              <input
                type="range"
                min={4}
                max={40}
                step={2}
                value={brushRadiusPx}
                onChange={(e) => setBrushRadiusPx(Number(e.target.value))}
              />
              <span>{brushRadiusPx}px</span>
            </div>
          )}

          <div
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              color: "var(--accent-gold)",
              letterSpacing: "0.04em",
              paddingTop: 6,
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Layers size={11} /> 3. OUTPUT ATLAS OPTIONS
          </div>
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 6,
              fontSize: 11,
              cursor: "pointer",
              lineHeight: 1.35,
            }}
          >
            <input
              type="checkbox"
              checked={attachReference}
              onChange={(e) => setAttachReference(e.target.checked)}
              style={{ marginTop: 2 }}
            />
            <span>
              <strong>Attach as 1:1 Reference Overlay</strong>{" "}
              <span style={{ color: "var(--text-muted)" }}>
                (unlocks on-canvas Magic Coastline &amp; Magic River tracing)
              </span>
            </span>
          </label>
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 6,
              fontSize: 11,
              cursor: "pointer",
              lineHeight: 1.35,
            }}
          >
            <input
              type="checkbox"
              checked={keepGroundPaint}
              onChange={(e) => setKeepGroundPaint(e.target.checked)}
              style={{ marginTop: 2 }}
            />
            <span>
              <strong>Keep Source Artwork as Ground Paint</strong>{" "}
              <span style={{ color: "var(--text-muted)" }}>
                (uncheck for clean editable parchment theme)
              </span>
            </span>
          </label>

          <div
            style={{
              padding: "7px 9px",
              borderRadius: 7,
              background: "rgba(229, 169, 60, 0.08)",
              border: "1px solid rgba(229, 169, 60, 0.22)",
              fontSize: 10.5,
              color: "var(--text-secondary)",
              lineHeight: 1.4,
            }}
          >
            <Sparkles size={11} style={{ color: "var(--accent-gold)", marginRight: 4 }} />
            <strong>Pro Tip:</strong> On textured parchment maps, click <em>River/Lake</em> on a
            lake &amp; <em>Exclude</em> on a forest patch — then use the on-canvas{" "}
            <strong>Magic Coastline Helper</strong> &amp; <strong>Magic Trace River Wand</strong>{" "}
            after importing to perfect any occluded river or island!
          </div>
        </div>
      </div>
    </div>
  );
};
