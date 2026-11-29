import React, { useEffect, useRef } from "react";
import type {
  WorldBiomeBlendMode,
  WorldBiomeBrushPattern,
  WorldBiomePaintTarget,
} from "@/types/map";

export interface BiomeBrushSwatchPreviewProps {
  colorHex: string;
  opacity: number;
  softness: number;
  roughness: number;
  edgeNoise: number;
  pattern: WorldBiomeBrushPattern;
  patternScale: number;
  blendMode: WorldBiomeBlendMode;
  target: WorldBiomePaintTarget;
  landBaseColorHex: string;
  oceanBaseColorHex: string;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || "#6E8547").replace("#", "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 110,
      parseInt(clean[1] + clean[1], 16) || 133,
      parseInt(clean[2] + clean[2], 16) || 71,
    ];
  }
  const n = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(n)) return [110, 133, 71];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PATTERN_LABELS: Record<WorldBiomeBrushPattern, string> = {
  solid: "Watercolor",
  watercolor_cloud: "Cloud Wash",
  vellum_mottle: "Vellum Mottle",
  dry_brush: "Dry Brush",
  stipple: "Ink Stipple",
  cracked_earth: "Cracked Earth",
};

const BLEND_LABELS: Record<WorldBiomeBlendMode, string> = {
  watercolor: "Pigment",
  multiply: "Multiply",
  soft_light: "Soft Glaze",
  opaque: "Opaque Lift",
  color_tint: "Color Tint",
  darken: "Darken / Burn",
  lighten: "Lighten / Lift",
};

/**
 * Live Hi-DPI miniature painterly dab preview inside the Biome Brush Studio so users see
 * exact pigment color, brush pattern breakup, and blend interaction over land/ocean paper
 * before touching the canvas.
 */
export const BiomeBrushSwatchPreview: React.FC<BiomeBrushSwatchPreviewProps> = ({
  colorHex,
  opacity,
  softness,
  roughness,
  edgeNoise,
  pattern,
  patternScale,
  blendMode,
  target,
  landBaseColorHex,
  oceanBaseColorHex,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 248;
    const h = 38;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. Backdrop representing target substrate (land parchment, ocean vellum, split both, or misty peaks for atmosphere)
    if (target === "both" || target === "atmosphere") {
      ctx.fillStyle = landBaseColorHex || "#D4C9A8";
      ctx.fillRect(0, 0, w * 0.52, h);
      ctx.fillStyle = oceanBaseColorHex || "#42565E";
      ctx.fillRect(w * 0.52, 0, w * 0.48, h);
      ctx.strokeStyle = "rgba(24,18,12,0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w * 0.52, 0);
      ctx.lineTo(w * 0.52, h);
      ctx.stroke();
      if (target === "atmosphere") {
        // Miniature mountain peaks behind the dab so users see how overhead Fog / Mist veils terrain & peaks!
        ctx.fillStyle = "rgba(52, 46, 38, 0.55)";
        ctx.beginPath();
        ctx.moveTo(w * 0.16, h);
        ctx.lineTo(w * 0.28, h * 0.22);
        ctx.lineTo(w * 0.40, h);
        ctx.moveTo(w * 0.34, h);
        ctx.lineTo(w * 0.45, h * 0.34);
        ctx.lineTo(w * 0.56, h);
        ctx.fill();
      }
    } else {
      ctx.fillStyle =
        target === "ocean"
          ? oceanBaseColorHex || "#42565E"
          : landBaseColorHex || "#D4C9A8";
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle organic tonal paper/ocean clouds + grain so Color Tint / Glaze / Darken / Lighten
    // blend modes visibly reveal how pigment interacts with underlying value & texture!
    let seed = 4817;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 12; i++) {
      const gx = rand() * w;
      const gy = rand() * h;
      const gr = 14 + rand() * 24;
      const shade = i % 2 === 0 ? "rgba(35, 28, 16, 0.12)" : "rgba(250, 242, 220, 0.12)";
      const cg = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      cg.addColorStop(0, shade);
      cg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.fillStyle = "rgba(40, 30, 18, 0.08)";
    for (let i = 0; i < 120; i++) {
      ctx.fillRect(rand() * w, rand() * h, 1.5, 1.5);
    }

    // 2. Render brush stroke sample into a miniature offscreen layer so canvas blend modes match worldRenderer!
    const layer = document.createElement("canvas");
    layer.width = cv.width;
    layer.height = cv.height;
    const lctx = layer.getContext("2d");
    if (lctx) {
      lctx.scale(dpr, dpr);
      const [r, g, b] = parseHexRgb(colorHex);
      const innerStop = Math.max(0.06, Math.min(0.84, 1 - softness * 0.85));
      const strokePoints = [
        { x: 42, y: 24 },
        { x: 84, y: 18 },
        { x: 132, y: 25 },
        { x: 178, y: 19 },
        { x: 208, y: 23 },
      ];

      if (pattern === "stipple") {
        lctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.92, Math.max(0.35, opacity * 0.92)).toFixed(3)})`;
        const dotCount = Math.round(145 / Math.max(0.6, Math.sqrt(patternScale)));
        for (let i = 0; i < dotCount; i++) {
          const p = strokePoints[Math.floor(rand() * strokePoints.length)];
          const ang = rand() * Math.PI * 2;
          const dist = Math.sqrt(rand()) * 20;
          const sz = (0.95 + rand() * 1.45) * Math.min(1.5, patternScale);
          lctx.beginPath();
          lctx.arc(p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist * 0.65, sz * 0.55, 0, Math.PI * 2);
          lctx.fill();
        }
      } else if (pattern === "cracked_earth") {
        lctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.95, Math.max(0.45, opacity * 0.92)).toFixed(3)})`;
        lctx.lineWidth = Math.max(0.85, 1.2 * Math.min(1.4, patternScale));
        lctx.lineCap = "round";
        for (let i = 0; i < 16; i++) {
          const cx = 34 + i * 11.5 + (rand() - 0.5) * 6;
          const cy = 22 + (rand() - 0.5) * 14;
          const len = 7 + rand() * 8 * patternScale;
          const a = rand() * Math.PI * 2;
          lctx.beginPath();
          lctx.moveTo(cx, cy);
          lctx.lineTo(cx + Math.cos(a) * len * 0.55, cy + Math.sin(a) * len * 0.55);
          lctx.lineTo(cx + Math.cos(a + 0.5) * len, cy + Math.sin(a + 0.5) * len);
          lctx.stroke();
        }
      } else {
        const isCloud = pattern === "watercolor_cloud";
        const isMottle = pattern === "vellum_mottle";
        const isDry = pattern === "dry_brush";
        const organic = Math.max(edgeNoise, roughness, isMottle ? 0.65 : isCloud ? 0.52 : 0.12);
        const lobes = isMottle ? 7 : isCloud ? 6 : 4;
        const baseA = Math.min(0.90, Math.max(0.18, opacity * (isMottle ? 0.36 : isCloud ? 0.38 : isDry ? 0.44 : 0.42)));

        for (const pt of strokePoints) {
          for (let lb = 0; lb < lobes; lb++) {
            const ang = rand() * Math.PI * 2;
            const spread = (isMottle ? 0.38 : 0.24) + organic * 0.42;
            const off = (lb === 0 ? 1.5 : 3 + rand() * 14 * spread);
            const lx = pt.x + Math.cos(ang) * off * 1.25;
            const ly = pt.y + Math.sin(ang) * off * 0.68;
            const lr = (lb === 0 ? 18 : 10 + rand() * 11) * (isMottle ? 1.08 : 0.96);
            const la = baseA * (lb === 0 ? 1 : 0.58 + rand() * 0.35);
            const grad = lctx.createRadialGradient(lx, ly, lr * innerStop * 0.16, lx, ly, lr);
            grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${la.toFixed(3)})`);
            grad.addColorStop(innerStop, `rgba(${r}, ${g}, ${b}, ${(la * 0.56).toFixed(3)})`);
            grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
            lctx.fillStyle = grad;
            lctx.beginPath();
            lctx.arc(lx, ly, lr, 0, Math.PI * 2);
            lctx.fill();
          }
        }

        if (isDry || isMottle || edgeNoise > 0.3) {
          lctx.save();
          lctx.globalCompositeOperation = "destination-out";
          const holes = isDry ? 180 : isMottle ? 120 : 65;
          lctx.fillStyle = `rgba(0,0,0,${(isDry ? 0.55 : isMottle ? 0.34 : 0.22).toFixed(2)})`;
          for (let i = 0; i < holes; i++) {
            const hx = 22 + rand() * (w - 44);
            const hy = 5 + rand() * (h - 10);
            const hr = isDry ? 0.9 + rand() * 1.6 : 1.1 + rand() * 2.2;
            lctx.beginPath();
            lctx.arc(hx, hy, hr, 0, Math.PI * 2);
            lctx.fill();
          }
          lctx.restore();
        }
      }

      // 3. Composite preview layer using exact same blend semantics as worldRenderer
      ctx.save();
      if (blendMode === "multiply") {
        ctx.globalAlpha = 0.94;
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(layer, 0, 0, w, h);
      } else if (blendMode === "soft_light") {
        ctx.globalAlpha = 0.88;
        ctx.globalCompositeOperation = "soft-light";
        ctx.drawImage(layer, 0, 0, w, h);
        ctx.globalAlpha = 0.16;
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(layer, 0, 0, w, h);
      } else if (blendMode === "opaque") {
        ctx.globalAlpha = 0.98;
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(layer, 0, 0, w, h);
      } else if (blendMode === "color_tint") {
        ctx.globalAlpha = 0.82;
        ctx.globalCompositeOperation = "color";
        ctx.drawImage(layer, 0, 0, w, h);
        ctx.globalAlpha = 0.24;
        ctx.globalCompositeOperation = "soft-light";
        ctx.drawImage(layer, 0, 0, w, h);
      } else if (blendMode === "darken") {
        ctx.globalAlpha = 0.74;
        ctx.globalCompositeOperation = "darken";
        ctx.drawImage(layer, 0, 0, w, h);
        ctx.globalAlpha = 0.34;
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(layer, 0, 0, w, h);
      } else if (blendMode === "lighten") {
        ctx.globalAlpha = 0.62;
        ctx.globalCompositeOperation = "screen";
        ctx.drawImage(layer, 0, 0, w, h);
        ctx.globalAlpha = 0.36;
        ctx.globalCompositeOperation = "soft-light";
        ctx.drawImage(layer, 0, 0, w, h);
      } else {
        ctx.globalAlpha = 0.78;
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(layer, 0, 0, w, h);
        ctx.globalAlpha = 0.22;
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(layer, 0, 0, w, h);
      }
      ctx.restore();
    }

    ctx.restore();
  }, [
    colorHex,
    opacity,
    softness,
    roughness,
    edgeNoise,
    pattern,
    patternScale,
    blendMode,
    target,
    landBaseColorHex,
    oceanBaseColorHex,
  ]);

  return (
    <div
      style={{
        borderRadius: 7,
        border: "1px solid var(--border-subtle)",
        background: "rgba(14, 18, 28, 0.85)",
        padding: 5,
        display: "flex",
        flexDirection: "column",
        gap: 4,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 9.5,
          color: "var(--text-muted)",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              background: colorHex,
              border: "1px solid rgba(255,255,255,0.28)",
            }}
          />
          <strong style={{ color: "var(--text-primary)", fontWeight: 600 }}>
            {target === "atmosphere" && pattern === "solid" ? "Soft Veil" : PATTERN_LABELS[pattern]}
          </strong>
          <span>· {BLEND_LABELS[blendMode]}</span>
        </span>
        <span style={{ fontFamily: "monospace", color: "var(--text-secondary)" }}>
          {colorHex.toUpperCase()} · {Math.round(opacity * 100)}%
        </span>
      </div>
      <canvas
        ref={canvasRef}
        aria-label="Live biome brush dab preview"
        style={{
          width: "100%",
          height: 38,
          display: "block",
          borderRadius: 5,
          border: "1px solid rgba(0,0,0,0.45)",
        }}
      />
    </div>
  );
};
