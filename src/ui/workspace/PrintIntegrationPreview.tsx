import React, { useEffect, useRef } from "react";

export interface PrintIntegrationPreviewProps {
  masterPrint: number;
  paperToothEmboss: number;
  inkAbsorption: number;
  symbolGrounding: number;
  trailHandInked: number;
  labelPrintBlend: number;
  printOverOverlays: boolean;
  landBaseColorHex: string;
  oceanColorHex: string;
  coastlineInkHex: string;
  labelColorHex: string;
  labelOutlineHex: string;
  fontFamilyDisplay: string;
}

/**
 * Compact Hi-DPI live preview inside World Theme Studio (H) demonstrating how
 * symbols, trails, clouds, and labels absorb into the paper tooth & matte ink curve
 * as the user adjusts Physical Print & Paper Integration controls.
 */
export const PrintIntegrationPreview: React.FC<PrintIntegrationPreviewProps> = ({
  masterPrint,
  paperToothEmboss,
  inkAbsorption,
  symbolGrounding,
  trailHandInked,
  labelPrintBlend,
  printOverOverlays,
  landBaseColorHex,
  oceanColorHex,
  coastlineInkHex,
  labelColorHex,
  labelOutlineHex,
  fontFamilyDisplay,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 252;
    const h = 64;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const effTooth = Math.max(0, Math.min(1, masterPrint * paperToothEmboss));
    const effInk = Math.max(0, Math.min(1, masterPrint * inkAbsorption));
    const effGround = Math.max(0, Math.min(1, masterPrint * symbolGrounding));
    const effTrail = Math.max(0, Math.min(1, masterPrint * trailHandInked));
    const effLabel = Math.max(0, Math.min(1, masterPrint * labelPrintBlend));

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. Textured miniature land + coastal sea substrate
    ctx.fillStyle = landBaseColorHex || "#D4C9A2";
    ctx.fillRect(0, 0, w, h);

    // Curved coastal bay on right edge so users see dark-sea & pale-land print behavior together
    ctx.save();
    ctx.fillStyle = oceanColorHex || "#5C6A68";
    ctx.beginPath();
    ctx.moveTo(w * 0.72, 0);
    ctx.quadraticCurveTo(w * 0.64, h * 0.52, w * 0.76, h);
    ctx.lineTo(w, h);
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = coastlineInkHex || "#362410";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Base rag-paper grain across substrate
    let seed = 9137;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 16; i++) {
      const gx = rand() * w;
      const gy = rand() * h;
      const gr = 12 + rand() * 24;
      const cg = ctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
      cg.addColorStop(0, i % 2 === 0 ? "rgba(74, 52, 24, 0.08)" : "rgba(255, 248, 228, 0.09)");
      cg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Dashed trade trail (demonstrating hand-inked nib wobble + multiply ink absorption)
    ctx.save();
    if (effInk > 0.05) {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 1 - effInk * 0.14;
    }
    ctx.strokeStyle = coastlineInkHex || "#24190E";
    ctx.lineWidth = 1.45;
    ctx.lineCap = "round";
    ctx.setLineDash([4.5, 3.2]);
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const px = 12 + t * 144;
      const basePy = 44 - Math.sin(t * Math.PI * 1.15) * 14;
      const wobble =
        effTrail > 0.02
          ? (Math.sin(i * 2.1) * 0.9 + Math.cos(i * 3.7) * 0.6) * effTrail * 1.25
          : 0;
      if (i === 0) ctx.moveTo(px, basePy + wobble);
      else ctx.lineTo(px, basePy + wobble);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 3. Miniature drawn mountain peak + pine grove (showing Grounded Contact Wash vs Floating Shadow)
    const drawMiniMountain = (mx: number, my: number, mw: number, mh: number) => {
      ctx.save();
      if (effGround > 0.02) {
        // Rooted multiply ground-contact wash anchored tight along the mountain foot
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        const g = ctx.createRadialGradient(mx, my + 2, 2, mx, my + 2, mw * 0.68);
        g.addColorStop(0, `rgba(62, 42, 20, ${(0.34 * effGround).toFixed(3)})`);
        g.addColorStop(1, "rgba(62, 42, 20, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(mx, my + 2, mw * 0.68, mh * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Digital floating drop shadow when grounding is 0%
        ctx.shadowColor = "rgba(18, 12, 6, 0.34)";
        ctx.shadowBlur = 4;
        ctx.shadowOffsetX = 2.5;
        ctx.shadowOffsetY = 3.5;
      }

      // Shaded sunlit/shadow mountain ridge
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.5, my);
      ctx.lineTo(mx - mw * 0.06, my - mh);
      ctx.lineTo(mx + mw * 0.5, my);
      ctx.closePath();
      ctx.fillStyle = "#B9A582";
      ctx.fill();

      // Right-hand shadow facet
      ctx.shadowColor = "transparent";
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.06, my - mh);
      ctx.lineTo(mx + mw * 0.06, my - mh * 0.32);
      ctx.lineTo(mx + mw * 0.5, my);
      ctx.closePath();
      ctx.fillStyle = "#6F5B42";
      ctx.fill();

      // Crisp white snow cap (shows how Ink & White Seating warms pure #FFFFFF!)
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.06, my - mh);
      ctx.lineTo(mx - mw * 0.20, my - mh * 0.62);
      ctx.lineTo(mx - mw * 0.04, my - mh * 0.55);
      ctx.lineTo(mx + mw * 0.14, my - mh * 0.62);
      ctx.closePath();
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();

      ctx.strokeStyle = "#1E160F";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.5, my);
      ctx.lineTo(mx - mw * 0.06, my - mh);
      ctx.lineTo(mx + mw * 0.5, my);
      ctx.stroke();
      ctx.restore();
    };
    drawMiniMountain(34, 41, 34, 24);
    drawMiniMountain(56, 44, 26, 18);

    // Bright cloud puff over sea (demonstrates warm white-point seating into parchment!)
    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#2E251C";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(204, 24, 9, 0, Math.PI * 2);
    ctx.arc(215, 22, 11, 0, Math.PI * 2);
    ctx.arc(226, 25, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const applyMasterPaperPass = () => {
      if (masterPrint <= 0.01) return;
      ctx.save();
      // Matte black-point lift toward warm charcoal-sepia
      if (effInk > 0.02) {
        ctx.globalCompositeOperation = "lighten";
        ctx.globalAlpha = effInk * 0.08;
        ctx.fillStyle = "#251E15";
        ctx.fillRect(0, 0, w, h);

        // Warm vellum highlight seating + organic fiber multiply veil
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = effInk * 0.34;
        ctx.fillStyle = "#DFD3B5";
        ctx.fillRect(0, 0, w, h);
      }

      // Tactile high-pass paper tooth & cellulose fibers across the strip
      if (effTooth > 0.02) {
        ctx.globalCompositeOperation = "overlay";
        for (let i = 0; i < 190; i++) {
          const fx = rand() * w;
          const fy = rand() * h;
          const flen = 2 + rand() * 7;
          const fang = rand() * Math.PI * 2;
          const dark = i % 2 === 0;
          ctx.strokeStyle = dark
            ? `rgba(42, 30, 16, ${(effTooth * 0.24).toFixed(3)})`
            : `rgba(255, 248, 232, ${(effTooth * 0.22).toFixed(3)})`;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + Math.cos(fang) * flen, fy + Math.sin(fang) * flen);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    if (!printOverOverlays) {
      applyMasterPaperPass();
    }

    // 4. Cartographic Label ("Aldervale") demonstrating halo feathering & multiply ink blend
    ctx.save();
    ctx.font = `700 13px ${fontFamilyDisplay || "'Cinzel', Georgia, serif"}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";

    // Softened translucent halo vs hard opaque digital sticker stroke
    ctx.save();
    ctx.strokeStyle = labelOutlineHex || "#EFE2C4";
    ctx.lineWidth = 2.8;
    ctx.globalAlpha = Math.max(0.45, 1 - effLabel * 0.34);
    if (effLabel > 0.1) {
      ctx.shadowColor = labelOutlineHex || "#EFE2C4";
      ctx.shadowBlur = effLabel * 3.5;
    }
    ctx.strokeText("Aldervale", 122, 24);
    ctx.restore();

    // Ink-absorbed letterforms
    ctx.save();
    if (effLabel > 0.05) {
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 1 - effLabel * 0.12;
    }
    ctx.fillStyle = labelColorHex || "#1E140B";
    ctx.fillText("Aldervale", 122, 24);
    ctx.restore();
    ctx.restore();

    // Miniature stepped corner border accent on bottom-right
    ctx.save();
    ctx.strokeStyle = "#EFE4CC";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(w - 30, h - 5);
    ctx.lineTo(w - 5, h - 5);
    ctx.lineTo(w - 5, h - 22);
    ctx.stroke();
    ctx.restore();

    if (printOverOverlays) {
      applyMasterPaperPass();
    }

    ctx.restore();
  }, [
    masterPrint,
    paperToothEmboss,
    inkAbsorption,
    symbolGrounding,
    trailHandInked,
    labelPrintBlend,
    printOverOverlays,
    landBaseColorHex,
    oceanColorHex,
    coastlineInkHex,
    labelColorHex,
    labelOutlineHex,
    fontFamilyDisplay,
  ]);

  const pct = Math.round(masterPrint * 100);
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
        <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>
          Physical Print Preview
        </span>
        <span style={{ fontFamily: "monospace", color: "var(--text-secondary)" }}>
          {pct === 0 ? "Crisp Digital" : `${pct}% · ${printOverOverlays ? "Full Sheet" : "Art Only"}`}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        aria-label="Live physical print and paper integration preview"
        style={{
          width: "100%",
          height: 64,
          display: "block",
          borderRadius: 5,
          border: "1px solid rgba(0,0,0,0.45)",
        }}
      />
    </div>
  );
};
