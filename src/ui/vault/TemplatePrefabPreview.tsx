import React, { useEffect, useMemo, useRef, useState } from "react";
import { texturePool } from "@/engine/sceneRenderer";
import {
  computeTemplatePreviewBounds,
  computeTemplatePreviewItems,
  renderTemplatePreviewToCanvas,
} from "@/engine/templatePreviewRenderer";
import type { ObjectTemplate, VaultAsset } from "@/types/map";

export type TemplatePrefabPreviewVariant = "card" | "compact" | "studio";

interface TemplatePrefabPreviewProps {
  template: ObjectTemplate;
  assetById: Map<string, VaultAsset>;
  variant?: TemplatePrefabPreviewVariant;
  rotationRad?: number;
  flipX?: boolean;
  flipY?: boolean;
  showFootprintBadge?: boolean;
}

const VARIANT_DEFAULTS: Record<
  TemplatePrefabPreviewVariant,
  { heightPx: number; fallbackWidthPx: number; paddingPx: number; preferThumb: boolean }
> = {
  card: { heightPx: 96, fallbackWidthPx: 196, paddingPx: 8, preferThumb: true },
  compact: { heightPx: 76, fallbackWidthPx: 210, paddingPx: 7, preferThumb: true },
  studio: { heightPx: 176, fallbackWidthPx: 290, paddingPx: 14, preferThumb: false },
};

export const TemplatePrefabPreview: React.FC<TemplatePrefabPreviewProps> = React.memo(
  ({
    template,
    assetById,
    variant = "card",
    rotationRad = 0,
    flipX = false,
    flipY = false,
    showFootprintBadge = true,
  }) => {
    const cfg = VARIANT_DEFAULTS[variant];
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [stageWidth, setStageWidth] = useState<number>(cfg.fallbackWidthPx);
    // Studio hero preview renders eagerly; grid/list cards lazy-load as they approach viewport
    const [isNearViewport, setIsNearViewport] = useState<boolean>(variant === "studio");
    const [textureEpoch, setTextureEpoch] = useState<number>(0);

    const footprintLabel = useMemo(() => {
      if (template.items.length === 0) return "Empty";
      const items = computeTemplatePreviewItems(template, { rotationRad, flipX, flipY });
      const bounds = computeTemplatePreviewBounds(items);
      return `${bounds.widthCells.toFixed(1)}×${bounds.heightCells.toFixed(1)} sq`;
    }, [template, rotationRad, flipX, flipY]);

    // Observe container width for crisp aspect-accurate sizing on resize
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const syncWidth = () => {
        const w = Math.round(el.clientWidth);
        if (w >= 24) {
          setStageWidth((prev) => (Math.abs(prev - w) >= 2 ? w : prev));
        }
      };
      syncWidth();
      if (typeof ResizeObserver === "undefined") return;
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Lazy-trigger texture loading only once the card approaches the viewport
    useEffect(() => {
      if (isNearViewport) return;
      const el = containerRef.current;
      if (!el || typeof IntersectionObserver === "undefined") {
        setIsNearViewport(true);
        return;
      }
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setIsNearViewport(true);
            io.disconnect();
          }
        },
        { rootMargin: "160px" },
      );
      io.observe(el);
      return () => io.disconnect();
    }, [isNearViewport]);

    // Composite the miniature assembled prefab onto the HiDPI canvas
    useEffect(() => {
      if (!isNearViewport) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      const targetW = Math.max(24, stageWidth);
      const targetH = cfg.heightPx;
      const backingW = Math.round(targetW * dpr);
      const backingH = Math.round(targetH * dpr);
      if (canvas.width !== backingW || canvas.height !== backingH) {
        canvas.width = backingW;
        canvas.height = backingH;
      }

      const res = renderTemplatePreviewToCanvas(
        ctx,
        template,
        assetById,
        targetW,
        targetH,
        dpr,
        {
          rotationRad,
          flipX,
          flipY,
          paddingPx: cfg.paddingPx,
          preferThumb: cfg.preferThumb,
          showGrid: true,
        },
      );

      if (res.missingUrls.length === 0) return;
      let cancelled = false;
      void texturePool.ensureLoaded(res.missingUrls).then((anyLoaded) => {
        if (!cancelled && anyLoaded) {
          setTextureEpoch((n) => n + 1);
        }
      });
      return () => {
        cancelled = true;
      };
    }, [
      isNearViewport,
      stageWidth,
      cfg.heightPx,
      cfg.paddingPx,
      cfg.preferThumb,
      template,
      assetById,
      rotationRad,
      flipX,
      flipY,
      textureEpoch,
    ]);

    return (
      <div
        ref={containerRef}
        className={`dc-vault-template-stage dc-vault-template-stage-${variant}`}
        style={{ height: cfg.heightPx }}
        aria-hidden="true"
      >
        <canvas
          ref={canvasRef}
          className="dc-vault-template-canvas"
          style={{ width: "100%", height: cfg.heightPx }}
        />
        {showFootprintBadge && template.items.length > 0 && (
          <span className="dc-vault-template-footprint">{footprintLabel}</span>
        )}
      </div>
    );
  },
);
