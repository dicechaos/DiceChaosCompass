import React, { useEffect, useRef, useState } from "react";
import {
  extractPrimaryFontFamily,
  findFontByStackOrFamily,
  getFontLibraryVersion,
  subscribeFontLibrary,
} from "@/engine/fontLibraryEngine";
import { drawWorldLabel } from "@/engine/worldRenderer";
import type {
  WorldLabel,
  WorldLabelBoxStyle,
  WorldLabelCategory,
  WorldMapData,
} from "@/types/map";

export interface LabelSwatchPreviewProps {
  text: string;
  category: WorldLabelCategory;
  fontFamily: string;
  fontSizePx: number;
  bold: boolean;
  italic: boolean;
  uppercase: boolean;
  letterSpacing: number;
  lineHeight: number;
  colorHex: string;
  outlineColorHex: string;
  outlineWidth: number;
  haloBlur: number;
  opacity: number;
  curveBend: number;
  rotationDeg: number;
  boxStyle: WorldLabelBoxStyle;
  shadowColorHex?: string;
  world: WorldMapData;
}

const PREVIEW_W = 248;
const PREVIEW_H = 62;

export const LabelSwatchPreview: React.FC<LabelSwatchPreviewProps> = ({
  text,
  category,
  fontFamily,
  fontSizePx,
  bold,
  italic,
  uppercase,
  letterSpacing,
  lineHeight,
  colorHex,
  outlineColorHex,
  outlineWidth,
  haloBlur,
  opacity,
  curveBend,
  rotationDeg,
  boxStyle,
  shadowColorHex,
  world,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fontVer, setFontVer] = useState(() => getFontLibraryVersion());

  useEffect(() => {
    return subscribeFontLibrary(() => setFontVer(getFontLibraryVersion()));
  }, []);

  const isOceanBg = category === "ocean";
  const resolvedFont =
    fontFamily ||
    (category === "continent" || category === "banner" || category === "ocean" || category === "region"
      ? world.theme.fontFamilyDisplay
      : world.theme.fontFamilyBody);
  const primaryName =
    findFontByStackOrFamily(resolvedFont)?.label ||
    extractPrimaryFontFamily(resolvedFont) ||
    "Serif";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(PREVIEW_W * dpr);
    canvas.height = Math.round(PREVIEW_H * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, PREVIEW_W, PREVIEW_H);

    // Subtle parchment or ocean backdrop matching the active Atlas Theme
    const grad = ctx.createLinearGradient(0, 0, PREVIEW_W, PREVIEW_H);
    if (isOceanBg) {
      grad.addColorStop(0, world.theme.oceanColorHex || "#5B6A66");
      grad.addColorStop(1, world.theme.oceanDeepColorHex || "#2F3A36");
    } else {
      grad.addColorStop(0, world.theme.landBaseColorHex || "#E5D8B8");
      grad.addColorStop(1, "#D8C6A0");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);

    // Subtle paper vignette
    const vig = ctx.createRadialGradient(
      PREVIEW_W / 2,
      PREVIEW_H / 2,
      PREVIEW_W * 0.25,
      PREVIEW_W / 2,
      PREVIEW_H / 2,
      PREVIEW_W * 0.65,
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(20, 14, 8, 0.18)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);

    // Clamp preview font display cleanly while preserving relative size feel
    const displaySize = Math.max(10, Math.min(24, fontSizePx * 0.92 + 3.5));
    const ppc = 32;
    const labelObj: WorldLabel = {
      id: "__preview__",
      text: text.trim() || "Aldervale",
      x: PREVIEW_W / 2 / ppc,
      y: PREVIEW_H / 2 / ppc,
      category,
      fontFamily: resolvedFont,
      fontSizePx: displaySize,
      colorHex:
        colorHex ||
        (category === "ocean" ? world.theme.coastalEffectColorHex : world.theme.labelColorHex),
      outlineColorHex: outlineColorHex || world.theme.labelOutlineHex,
      outlineWidth: boxStyle === "none" ? Math.min(3.5, outlineWidth) : 0,
      haloBlur: Math.min(8, haloBlur),
      letterSpacing: Math.min(7, letterSpacing * 0.72),
      lineHeight,
      italic,
      bold,
      uppercase,
      rotationDeg: Math.max(-18, Math.min(18, rotationDeg * 0.35)),
      curveBend,
      boxStyle,
      opacity,
      shadowColorHex,
    };

    drawWorldLabel(ctx, labelObj, world, ppc, false, false);
  }, [
    text,
    category,
    resolvedFont,
    fontSizePx,
    bold,
    italic,
    uppercase,
    letterSpacing,
    lineHeight,
    colorHex,
    outlineColorHex,
    outlineWidth,
    haloBlur,
    opacity,
    curveBend,
    rotationDeg,
    boxStyle,
    shadowColorHex,
    world,
    isOceanBg,
    fontVer,
  ]);

  return (
    <div
      style={{
        borderRadius: 7,
        overflow: "hidden",
        border: "1px solid rgba(229, 169, 60, 0.32)",
        background: isOceanBg ? "#2C3836" : "#DFD0AE",
        display: "flex",
        flexDirection: "column",
      }}
      title="Live Typography Preview (uses exact canvas label renderer)"
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "2px 7px",
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: "0.04em",
          background: isOceanBg ? "rgba(12, 18, 24, 0.42)" : "rgba(44, 30, 16, 0.1)",
          color: isOceanBg ? "#D8E4E0" : "#4E3A22",
        }}
      >
        <span>LIVE TYPOGRAPHY</span>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 145 }}>
          {primaryName} · {fontSizePx}px
        </span>
      </div>
      <canvas
        ref={canvasRef}
        aria-label="Live label typography preview"
        style={{
          width: "100%",
          height: PREVIEW_H,
          display: "block",
        }}
      />
    </div>
  );
};
