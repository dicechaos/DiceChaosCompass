import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CloudFog,
  Compass,
  Copy,
  Crop,
  Dices,
  Eraser,
  Eye,
  EyeOff,
  Flag,
  FlipHorizontal2,
  FlipVertical2,
  Frame,
  Grid3x3,
  Link2,
  List,
  MapPin,
  Maximize2,
  Mountain,
  MousePointer2,
  Paintbrush,
  Palette,
  Pipette,
  Plus,
  RotateCcw,
  RotateCw,
  Route,
  Ruler,
  Save,
  Search,
  Sparkles,
  Stamp,
  Star,
  Trash2,
  Type,
  Undo2,
  Waves,
  X,
} from "lucide-react";
import {
  resolveWorldEntityLayerId,
  resolveWorldLabelLayerId,
} from "@/engine/layerMeta";
import { getEffectiveMapScale, getMapScaleMeta } from "@/engine/mapHierarchy";
import { cleanDocumentDisplayTitle } from "@/engine/wikiLinkSpine";
import { describeMultiWorldEntities } from "@/engine/groupTransform";
import {
  computeOverlandTravelBreakdown,
} from "@/engine/worldEngine";
import {
  clearPinnedWorldNames,
  deleteCustomNameList,
  generateWorldName,
  generateWorldNameBatch,
  loadCustomNameLists,
  loadPinnedWorldNames,
  resolveAutoPlaceType,
  saveCustomNameList,
  togglePinnedWorldName,
  WORLD_NAME_CULTURES,
  WORLD_NAME_PLACE_TYPES,
  type CustomNameList,
  type WorldNameCultureId,
  type WorldNamePlaceType,
} from "@/engine/worldNameGen";
import {
  deleteCustomBiomeSwatch,
  deleteCustomLabelPreset,
  deleteCustomWorldTheme,
  loadCustomBiomeSwatches,
  loadCustomLabelPresets,
  loadCustomWorldThemes,
  saveCustomBiomeSwatch,
  saveCustomLabelPreset,
  saveCustomWorldTheme,
  WORLD_BIOME_PALETTE_KITS,
  WORLD_LABEL_STYLE_PRESETS,
  WORLD_LAND_TEXTURES,
  WORLD_OCEAN_TEXTURES,
  WORLD_SHORELINE_PRESETS,
  WORLD_SURFACE_FINISH_PRESETS,
  WORLD_THEMES,
  type WorldBiomeSwatch,
  type WorldLabelStylePreset,
} from "@/engine/worldThemes";
import { requestConfirm } from "@/store/confirmStore";
import { useDocumentStore } from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import { BiomeBrushSwatchPreview } from "@/ui/workspace/BiomeBrushSwatchPreview";
import { LabelSwatchPreview } from "@/ui/workspace/LabelSwatchPreview";
import { PrintIntegrationPreview } from "@/ui/workspace/PrintIntegrationPreview";
import { SectionCurveEditorCard } from "@/ui/workspace/SectionCurveEditorCard";
import {
  CompassBacklinksPanel,
  CompassRichLoreView,
  CompassWikiTextarea,
} from "@/ui/common/WikiLinkWidgets";
import { VisualFontPicker } from "@/ui/workspace/VisualFontPicker";
import type {
  WorldBiomeBlendMode,
  WorldBiomeBrushPattern,
  WorldBiomePaintTarget,
  WorldCoastalEffect,
  WorldFrameStyle,
  WorldGridStyle,
  WorldLabelBoxStyle,
  WorldLabelCategory,
  WorldLandBrushMode,
  WorldLandmassPreset,
  WorldLegendEntry,
  WorldRegionFillPattern,
  WorldSelectionFilter,
  WorldThemeConfig,
  WorldTrailStyle,
} from "@/types/map";

const LANDMASS_PRESETS: Array<{ id: WorldLandmassPreset; label: string }> = [
  { id: "continents", label: "Continents" },
  { id: "archipelago", label: "Archipelago" },
  { id: "pangaea", label: "Pangaea" },
  { id: "atoll", label: "Ring Atoll" },
  { id: "inland_sea", label: "Inland Sea" },
  { id: "highlands", label: "Coast & Isles" },
  { id: "equirectangular", label: "World Globe" },
];

const TRAIL_STYLES: Array<{ id: WorldTrailStyle; label: string }> = [
  { id: "dotted", label: "Dotted" },
  { id: "dashed", label: "Dashed" },
  { id: "solid", label: "Solid" },
  { id: "double_road", label: "Imperial Road" },
  { id: "railroad", label: "Railroad" },
  { id: "sea_lane", label: "Sea Lane" },
  { id: "border", label: "Frontier" },
];

const LABEL_CATEGORIES: Array<{
  id: WorldLabelCategory;
  label: string;
  size: number;
  upper: boolean;
  italic: boolean;
  spacing: number;
  box: WorldLabelBoxStyle;
}> = [
  { id: "continent", label: "Continent", size: 20, upper: true, italic: false, spacing: 5.0, box: "none" },
  { id: "ocean", label: "Ocean", size: 15, upper: true, italic: true, spacing: 4.2, box: "none" },
  { id: "region", label: "Region", size: 15, upper: true, italic: false, spacing: 2.6, box: "none" },
  { id: "city", label: "City", size: 11, upper: false, italic: false, spacing: 0.6, box: "none" },
  { id: "river", label: "Town / Village", size: 7, upper: false, italic: false, spacing: 0.3, box: "none" },
  { id: "mountain", label: "Mountain", size: 11, upper: true, italic: false, spacing: 1.8, box: "none" },
  { id: "banner", label: "Title Banner", size: 22, upper: true, italic: false, spacing: 3.4, box: "scroll" },
];

const BOX_STYLES: Array<{ id: WorldLabelBoxStyle; label: string }> = [
  { id: "none", label: "None" },
  { id: "scroll", label: "Scroll" },
  { id: "banner", label: "Banner" },
  { id: "ribbon", label: "Ribbon" },
  { id: "plaque", label: "Plaque" },
];

const COAST_EFFECTS: Array<{ id: WorldCoastalEffect; label: string }> = [
  { id: "ripples", label: "Ripples" },
  { id: "wave_lines", label: "Wave Lines" },
  { id: "stipple", label: "Stipple" },
  { id: "glow", label: "Lagoon Glow" },
  { id: "soft_shadow", label: "Soft Shadow" },
  { id: "hatch", label: "Feudal Hatch" },
  { id: "none", label: "None" },
];

const FRAME_STYLES: Array<{ id: WorldFrameStyle; label: string }> = [
  { id: "stepped_ivory", label: "Stepped Ivory" },
  { id: "classic_double", label: "Classic Double" },
  { id: "ornate_gold", label: "Ornate Gold" },
  { id: "nautical_degree", label: "Nautical Degree" },
  { id: "feudal_ink", label: "Feudal Ink" },
  { id: "torn_parchment", label: "Torn Parchment" },
  { id: "none", label: "None" },
];

const GRID_STYLES: Array<{ id: WorldGridStyle; label: string }> = [
  { id: "none", label: "None" },
  { id: "hex_flat", label: "Hex (Flat)" },
  { id: "hex_pointy", label: "Hex (Pointy)" },
  { id: "square", label: "Square" },
  { id: "lat_lon", label: "Lat / Lon" },
];

const TERRAIN_PACE_MODS: Array<{ value: number; label: string }> = [
  { value: 1.25, label: "Road 1.25×" },
  { value: 1.0, label: "Open 1.0×" },
  { value: 0.75, label: "Woods 0.75×" },
  { value: 0.5, label: "Mts / Swamp 0.5×" },
];

const SELECTION_FILTERS: Array<{ id: WorldSelectionFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "object", label: "Symbols" },
  { id: "world_label", label: "Labels" },
  { id: "world_river", label: "Rivers" },
  { id: "world_trail", label: "Trails" },
  { id: "world_region", label: "Regions" },
  { id: "world_pin", label: "Pins" },
];

const REGION_FILL_PATTERNS: Array<{ id: WorldRegionFillPattern; label: string }> = [
  { id: "solid", label: "Solid" },
  { id: "hatch", label: "Hatch" },
  { id: "crosshatch", label: "Crosshatch" },
  { id: "hollow", label: "Border Only" },
];

const SCALE_BAR_STYLES: Array<{ id: "classic" | "double_bar" | "minimal"; label: string }> = [
  { id: "classic", label: "Classic" },
  { id: "double_bar", label: "Double Bar" },
  { id: "minimal", label: "Minimal" },
];

const pillBtnStyle = (active: boolean, accent = "#E5A93C"): React.CSSProperties => ({
  height: 25,
  padding: "0 8px",
  borderRadius: 6,
  border: `1px solid ${active ? `${accent}CC` : "var(--border-subtle)"}`,
  background: active ? `${accent}24` : "rgba(22, 26, 36, 0.72)",
  color: active ? "#F8FAFC" : "var(--text-secondary)",
  fontSize: 11,
  fontWeight: active ? 700 : 500,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 4,
});

function toHex6(color: string | undefined, fallback = "#1E160E"): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(trimmed);
  if (m) {
    const hex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0");
    return `#${hex(m[1])}${hex(m[2])}${hex(m[3])}`;
  }
  return fallback;
}

function jumpToWorldCell(x: number, y: number, minZoomPct = 155): void {
  window.dispatchEvent(
    new CustomEvent("dc-pan-to-cell", {
      detail: { x, y, minZoomPct },
    }),
  );
}

const RouteSwatchPreview: React.FC<{
  style: WorldTrailStyle;
  widthCells: number;
  dashScale: number;
  opacity: number;
  colorHex: string;
  outlineColorHex?: string;
  curved?: boolean;
  parchmentHex?: string;
  corridorHighlight?: boolean;
  corridorHighlightColorHex?: string;
  corridorHighlightOpacity?: number;
  corridorHighlightWidth?: number;
  corridorHighlightSoftness?: number;
}> = ({
  style,
  widthCells,
  dashScale,
  opacity,
  colorHex,
  outlineColorHex,
  curved = true,
  parchmentHex = "#EFE4CA",
  corridorHighlight = false,
  corridorHighlightColorHex = "#F3EAD0",
  corridorHighlightOpacity = 0.38,
  corridorHighlightWidth = 0.44,
  corridorHighlightSoftness = 0.78,
}) => {
  const blurFilterId = React.useId();
  const wPx = Math.max(1.2, Math.min(12, widthCells * 34));
  const hlPx = Math.max(wPx * 2.2, Math.min(24, corridorHighlightWidth * 32));
  const hlAlpha = Math.max(0.05, Math.min(0.95, corridorHighlightOpacity));
  const hlSoft = Math.max(0, Math.min(1, corridorHighlightSoftness ?? 0.78));
  const blurStdDev = Math.max(0.4, hlPx * (0.06 + hlSoft * 0.32));
  const dScale = Math.max(0.5, Math.min(2.5, dashScale || 1));
  const alpha = Math.max(0.15, Math.min(1, opacity ?? 0.9));
  const pathD = curved
    ? "M 14 25 C 62 7, 114 35, 166 17 C 194 8, 212 22, 232 18"
    : "M 14 23 L 76 13 L 154 27 L 232 17";
  const dashAttr =
    style === "dotted"
      ? `0.1 ${Math.max(3.2, wPx * 2.15 * dScale).toFixed(1)}`
      : style === "dashed"
        ? `${Math.max(2.6, wPx * 2.8 * dScale).toFixed(1)} ${Math.max(2, wPx * 1.85 * dScale).toFixed(1)}`
        : style === "sea_lane"
          ? `${Math.max(3.4, wPx * 3.4 * dScale).toFixed(1)} ${Math.max(2.2, wPx * 2.1 * dScale).toFixed(1)}`
          : style === "border"
            ? `${(wPx * 3.0 * dScale).toFixed(1)} ${(wPx * 1.4 * dScale).toFixed(1)} ${(wPx * 0.6 * dScale).toFixed(1)} ${(wPx * 1.4 * dScale).toFixed(1)}`
            : undefined;
  const tieCount =
    style === "railroad"
      ? Math.max(4, Math.min(34, Math.round(205 / Math.max(4.5, wPx * 2.2 * dScale))))
      : 0;
  const chevCount =
    style === "sea_lane"
      ? Math.max(2, Math.min(8, Math.round(200 / Math.max(20, wPx * 11 * dScale))))
      : 0;
  const samplePreviewPt = (t: number): { x: number; y: number; nx: number; ny: number; ux: number; uy: number } => {
    const x = 14 + t * 218;
    const y = curved ? 20 - Math.sin(t * Math.PI * 2.15) * 6.8 : 20 + Math.sin(t * Math.PI * 2) * 3.5;
    const dy = curved ? -Math.cos(t * Math.PI * 2.15) * 6.8 * Math.PI * 2.15 : 0;
    const dx = 218;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    return { x, y, ux, uy, nx: -uy, ny: ux };
  };

  return (
    <div
      style={{
        borderRadius: 6,
        overflow: "hidden",
        border: "1px solid rgba(229, 169, 60, 0.28)",
        background:
          style === "sea_lane"
            ? "linear-gradient(135deg, #BFD2DA 0%, #A9C2CE 100%)"
            : `linear-gradient(135deg, ${parchmentHex} 0%, #C7B992 100%)`,
        padding: "2px 6px",
        display: "flex",
        flexDirection: "column",
        gap: 1,
      }}
      title="Live Route Preview"
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: "0.04em",
          color: style === "sea_lane" ? "#26465C" : "#5D452B",
          opacity: 0.85,
          paddingTop: 1,
        }}
      >
        <span>LIVE PREVIEW</span>
        <span>
          {widthCells.toFixed(2)} sq · {dScale.toFixed(1)}×{corridorHighlight ? " · Glow" : ""}
        </span>
      </div>
      <svg
        viewBox="0 0 246 36"
        width="100%"
        height="34"
        style={{ display: "block" }}
        aria-label="Live trail style preview"
      >
        {corridorHighlight && (
          <>
            <defs>
              <filter id={blurFilterId} x="-25%" y="-80%" width="150%" height="260%">
                <feGaussianBlur stdDeviation={blurStdDev.toFixed(2)} />
              </filter>
            </defs>
            <g strokeLinecap="round" strokeLinejoin="round" fill="none" filter={hlSoft > 0.02 ? `url(#${blurFilterId})` : undefined}>
              <path
                d={pathD}
                stroke={corridorHighlightColorHex}
                strokeOpacity={Math.min(0.92, hlAlpha * 0.95)}
                strokeWidth={Math.max(2, hlPx * (1.0 - hlSoft * 0.36))}
              />
            </g>
          </>
        )}
        <g opacity={alpha} strokeLinecap="round" strokeLinejoin="round" fill="none">
          {style === "double_road" ? (
            <>
              <path d={pathD} stroke={colorHex} strokeWidth={wPx * 1.45} />
              <path d={pathD} stroke={outlineColorHex || "#EFE4CA"} strokeWidth={wPx * 0.72} />
            </>
          ) : style === "border" ? (
            <>
              <path d={pathD} stroke={colorHex} strokeOpacity={0.28} strokeWidth={wPx * 3.0} />
              <path d={pathD} stroke={colorHex} strokeWidth={Math.max(1, wPx * 0.9)} strokeDasharray={dashAttr} />
            </>
          ) : style === "railroad" ? (
            <>
              <path d={pathD} stroke={colorHex} strokeWidth={Math.max(1, wPx * 0.72)} />
              {Array.from({ length: tieCount }, (_, i) => {
                const pt = samplePreviewPt((i + 0.5) / tieCount);
                const ht = Math.max(2.2, wPx * 1.1);
                return (
                  <line
                    key={i}
                    x1={pt.x - pt.nx * ht}
                    y1={pt.y - pt.ny * ht}
                    x2={pt.x + pt.nx * ht}
                    y2={pt.y + pt.ny * ht}
                    stroke={colorHex}
                    strokeWidth={Math.max(0.85, wPx * 0.48)}
                  />
                );
              })}
            </>
          ) : style === "sea_lane" ? (
            <>
              <path
                d={pathD}
                stroke={colorHex}
                strokeWidth={Math.max(1, wPx * 0.75)}
                strokeDasharray={dashAttr}
              />
              {Array.from({ length: chevCount }, (_, i) => {
                const pt = samplePreviewPt((i + 0.5) / chevCount);
                const s = Math.max(3, wPx * 1.35);
                const ax = pt.x - pt.ux * s + pt.nx * s * 0.75;
                const ay = pt.y - pt.uy * s + pt.ny * s * 0.75;
                const bx = pt.x + pt.ux * s * 0.45;
                const by = pt.y + pt.uy * s * 0.45;
                const cx = pt.x - pt.ux * s - pt.nx * s * 0.75;
                const cy = pt.y - pt.uy * s - pt.ny * s * 0.75;
                return (
                  <polyline
                    key={i}
                    points={`${ax},${ay} ${bx},${by} ${cx},${cy}`}
                    stroke={colorHex}
                    strokeWidth={Math.max(1, wPx * 0.72)}
                  />
                );
              })}
            </>
          ) : (
            <>
              {outlineColorHex && (
                <path d={pathD} stroke={outlineColorHex} strokeWidth={wPx + Math.max(1.2, wPx * 0.65)} />
              )}
              <path d={pathD} stroke={colorHex} strokeWidth={wPx} strokeDasharray={dashAttr} />
            </>
          )}
        </g>
      </svg>
    </div>
  );
};

export const WorldStudioPanel: React.FC = () => {
  const doc = useDocumentStore(
    (s) => s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const activeTool = useDocumentStore((s) => s.activeTool);
  const selection = useDocumentStore((s) => s.selection);

  // Select & multi-select state
  const worldSelectFilter = useDocumentStore((s) => s.worldSelectFilter);
  const multiSelectedObjects = useDocumentStore((s) => s.multiSelectedObjects);
  const multiSelectedWorldEntities = useDocumentStore((s) => s.multiSelectedWorldEntities);
  const groupRotateMode = useDocumentStore((s) => s.groupRotateMode);
  const [labelSearchQuery, setLabelSearchQuery] = useState("");
  const [bulkOpacity, setBulkOpacity] = useState(1);

  // Landmass Sculpt + Wizard state
  const worldLandMode = useDocumentStore((s) => s.worldLandMode);
  const worldLandRadiusCells = useDocumentStore((s) => s.worldLandRadiusCells);
  const worldLandRoughness = useDocumentStore((s) => s.worldLandRoughness);
  const worldLandStrength = useDocumentStore((s) => s.worldLandStrength);
  const worldLandTraceMode = useDocumentStore((s) => s.worldLandTraceMode);
  const worldLandMagicAction = useDocumentStore((s) => s.worldLandMagicAction);
  const worldLandMagicTolerance = useDocumentStore((s) => s.worldLandMagicTolerance);
  const worldLandMagicFeather = useDocumentStore((s) => s.worldLandMagicFeather);
  const [wizardPreset, setWizardPreset] = useState<WorldLandmassPreset>("continents");
  const [wizardSeed, setWizardSeed] = useState<number>(doc.world?.seed ?? 4207);
  const [wizardWater, setWizardWater] = useState<number>(0.47);
  const [wizardRoughness, setWizardRoughness] = useState<number>(0.64);
  const [wizardDetail, setWizardDetail] = useState<number>(5);
  const [wizardClearFeatures, setWizardClearFeatures] = useState<boolean>(false);

  // Biome & Atmosphere Paint state
  const worldBiomeTarget = useDocumentStore((s) => s.worldBiomeTarget);
  const worldBiomePaletteKit = useDocumentStore((s) => s.worldBiomePaletteKit);
  const worldBiomePattern = useDocumentStore((s) => s.worldBiomePattern);
  const worldBiomeBlendMode = useDocumentStore((s) => s.worldBiomeBlendMode);
  const worldBiomeColorHex = useDocumentStore((s) => s.worldBiomeColorHex);
  const worldBiomeRadiusCells = useDocumentStore((s) => s.worldBiomeRadiusCells);
  const worldBiomeOpacity = useDocumentStore((s) => s.worldBiomeOpacity);
  const worldBiomeSoftness = useDocumentStore((s) => s.worldBiomeSoftness);
  const worldBiomeRoughness = useDocumentStore((s) => s.worldBiomeRoughness);
  const worldBiomePatternScale = useDocumentStore((s) => s.worldBiomePatternScale);
  const worldBiomeEdgeNoise = useDocumentStore((s) => s.worldBiomeEdgeNoise);
  const worldBiomeEraseMode = useDocumentStore((s) => s.worldBiomeEraseMode);
  const worldBiomeEyedropper = useDocumentStore((s) => s.worldBiomeEyedropper);
  const worldBiomeBlendSmudge = useDocumentStore((s) => s.worldBiomeBlendSmudge);
  const [customSwatches, setCustomSwatches] = useState<WorldBiomeSwatch[]>(() =>
    loadCustomBiomeSwatches(),
  );
  const [nameGenExpanded, setNameGenExpanded] = useState(false);
  const [themeTab, setThemeTab] = useState<"theme" | "coast" | "ornaments">("theme");
  const [pinPreviewLinks, setPinPreviewLinks] = useState(false);
  const pinLabelBeforeEditRef = useRef("");

  // River state
  const worldRiverStartWidth = useDocumentStore((s) => s.worldRiverStartWidth);
  const worldRiverEndWidth = useDocumentStore((s) => s.worldRiverEndWidth);
  const worldRiverMeander = useDocumentStore((s) => s.worldRiverMeander);
  const worldRiverMeanderScale = useDocumentStore((s) => s.worldRiverMeanderScale);
  const worldRiverCurved = useDocumentStore((s) => s.worldRiverCurved);
  const worldRiverFadeSource = useDocumentStore((s) => s.worldRiverFadeSource);
  const worldRiverFadeMouth = useDocumentStore((s) => s.worldRiverFadeMouth);
  const worldRiverMouthFadeRatio = useDocumentStore((s) => s.worldRiverMouthFadeRatio);
  const worldRiverClipToLand = useDocumentStore((s) => s.worldRiverClipToLand);
  const worldRiverColorHex = useDocumentStore((s) => s.worldRiverColorHex);
  const worldRiverBankColorHex = useDocumentStore((s) => s.worldRiverBankColorHex);
  const worldRiverTraceMode = useDocumentStore((s) => s.worldRiverTraceMode);
  const worldRiverMagicTolerance = useDocumentStore((s) => s.worldRiverMagicTolerance);

  // Trail state
  const worldTrailStyle = useDocumentStore((s) => s.worldTrailStyle);
  const worldTrailWidth = useDocumentStore((s) => s.worldTrailWidth);
  const worldTrailColorHex = useDocumentStore((s) => s.worldTrailColorHex);
  const worldTrailOutlineColorHex = useDocumentStore((s) => s.worldTrailOutlineColorHex);
  const worldTrailDashScale = useDocumentStore((s) => s.worldTrailDashScale);
  const worldTrailCurved = useDocumentStore((s) => s.worldTrailCurved);
  const worldTrailOpacity = useDocumentStore((s) => s.worldTrailOpacity);
  const worldTrailCorridorHighlight = useDocumentStore((s) => s.worldTrailCorridorHighlight);
  const worldTrailCorridorHighlightColorHex = useDocumentStore((s) => s.worldTrailCorridorHighlightColorHex);
  const worldTrailCorridorHighlightOpacity = useDocumentStore((s) => s.worldTrailCorridorHighlightOpacity);
  const worldTrailCorridorHighlightWidth = useDocumentStore((s) => s.worldTrailCorridorHighlightWidth);
  const worldTrailCorridorHighlightSoftness = useDocumentStore((s) => s.worldTrailCorridorHighlightSoftness);
  const worldTrailCorridorHighlightClipToLand = useDocumentStore((s) => s.worldTrailCorridorHighlightClipToLand);

  // Region state
  const worldRegionName = useDocumentStore((s) => s.worldRegionName);
  const worldRegionFillHex = useDocumentStore((s) => s.worldRegionFillHex);
  const worldRegionFillOpacity = useDocumentStore((s) => s.worldRegionFillOpacity);
  const worldRegionFillPattern = useDocumentStore((s) => s.worldRegionFillPattern);
  const worldRegionBorderHex = useDocumentStore((s) => s.worldRegionBorderHex);
  const worldRegionBorderWidth = useDocumentStore((s) => s.worldRegionBorderWidth);
  const worldRegionBorderStyle = useDocumentStore((s) => s.worldRegionBorderStyle);
  const worldRegionCurved = useDocumentStore((s) => s.worldRegionCurved);
  const worldRegionClipToLand = useDocumentStore((s) => s.worldRegionClipToLand);

  // Label & Name Generator state
  const worldLabelText = useDocumentStore((s) => s.worldLabelText);
  const worldLabelCategory = useDocumentStore((s) => s.worldLabelCategory);
  const worldLabelFontSize = useDocumentStore((s) => s.worldLabelFontSize);
  const worldLabelFontFamily = useDocumentStore((s) => s.worldLabelFontFamily);
  const worldLabelColorHex = useDocumentStore((s) => s.worldLabelColorHex);
  const worldLabelOutlineColorHex = useDocumentStore((s) => s.worldLabelOutlineColorHex);
  const worldLabelOutlineWidth = useDocumentStore((s) => s.worldLabelOutlineWidth);
  const worldLabelHaloBlur = useDocumentStore((s) => s.worldLabelHaloBlur);
  const worldLabelOpacity = useDocumentStore((s) => s.worldLabelOpacity);
  const worldLabelLineHeight = useDocumentStore((s) => s.worldLabelLineHeight);
  const worldLabelShadowEnabled = useDocumentStore((s) => s.worldLabelShadowEnabled);
  const worldLabelShadowColorHex = useDocumentStore((s) => s.worldLabelShadowColorHex);
  const worldLabelCurveBend = useDocumentStore((s) => s.worldLabelCurveBend);
  const worldLabelRotationDeg = useDocumentStore((s) => s.worldLabelRotationDeg);
  const worldLabelLetterSpacing = useDocumentStore((s) => s.worldLabelLetterSpacing);
  const worldLabelBoxStyle = useDocumentStore((s) => s.worldLabelBoxStyle);
  const worldLabelBold = useDocumentStore((s) => s.worldLabelBold);
  const worldLabelItalic = useDocumentStore((s) => s.worldLabelItalic);
  const worldLabelUppercase = useDocumentStore((s) => s.worldLabelUppercase);
  const worldLabelDmOnly = useDocumentStore((s) => s.worldLabelDmOnly);
  const worldNameCulture = useDocumentStore((s) => s.worldNameCulture);
  const worldNamePlaceType = useDocumentStore((s) => s.worldNamePlaceType);
  const worldNameAutoRoll = useDocumentStore((s) => s.worldNameAutoRoll);
  const worldNameCustomListId = useDocumentStore((s) => s.worldNameCustomListId);
  const [nameBatchSeed, setNameBatchSeed] = useState(101);
  const [pinnedNames, setPinnedNames] = useState<string[]>(() => loadPinnedWorldNames());
  const [customNameLists, setCustomNameLists] = useState<CustomNameList[]>(() =>
    loadCustomNameLists(),
  );
  const [customListEditorOpen, setCustomListEditorOpen] = useState(false);
  const [editingCustomListId, setEditingCustomListId] = useState<string | null>(null);
  const [draftListLabel, setDraftListLabel] = useState("");
  const [draftListPrefixes, setDraftListPrefixes] = useState("");
  const [draftListMiddles, setDraftListMiddles] = useState("");
  const [draftListSuffixes, setDraftListSuffixes] = useState("");
  const [draftListTitles, setDraftListTitles] = useState("");
  const [customLabelPresets, setCustomLabelPresets] = useState<WorldLabelStylePreset[]>(() =>
    loadCustomLabelPresets(),
  );

  // Crop & Measure state
  const worldCropTitle = useDocumentStore((s) => s.worldCropTitle);
  const worldCropCopySymbols = useDocumentStore((s) => s.worldCropCopySymbols);
  const worldCropCopyLabels = useDocumentStore((s) => s.worldCropCopyLabels);
  const worldCropCopyBiomes = useDocumentStore((s) => s.worldCropCopyBiomes);
  const worldCropCopyVectors = useDocumentStore((s) => s.worldCropCopyVectors);
  const worldPinPlaceMode = useDocumentStore((s) => s.worldPinPlaceMode);
  const worldMeasureWaypoints = useDocumentStore((s) => s.worldMeasureWaypoints);

  // Vault compass assets
  const vaultAssets = useVaultStore((s) => s.assets);
  const compassAssets = useMemo(
    () =>
      vaultAssets.filter(
        (a) =>
          (a.id.startsWith("world-atlas/") || a.category === "symbol") &&
          (/compass|windrose/i.test(a.id) || /compass|windrose/i.test(a.displayName)),
      ),
    [vaultAssets],
  );

  // Custom saved themes
  const [customThemes, setCustomThemes] = useState<WorldThemeConfig[]>(() =>
    loadCustomWorldThemes(),
  );

  const world = doc.world;
  const st = useDocumentStore.getState();

  const activeCustomNameList = useMemo(
    () =>
      worldNameCustomListId
        ? customNameLists.find((l) => l.id === worldNameCustomListId) ?? null
        : null,
    [worldNameCustomListId, customNameLists],
  );

  const existingLabelNames = useMemo(
    () => (world ? world.labels.map((l) => l.text) : []),
    [world],
  );

  const generatedNames = useMemo(
    () =>
      generateWorldNameBatch(worldNameCulture, 6, nameBatchSeed, {
        placeType: worldNamePlaceType,
        labelCategory: worldLabelCategory,
        excludeNames: existingLabelNames,
        customList: activeCustomNameList,
      }),
    [
      worldNameCulture,
      nameBatchSeed,
      worldNamePlaceType,
      worldLabelCategory,
      existingLabelNames,
      activeCustomNameList,
    ],
  );

  const allLabelPresets = useMemo(
    () => [...WORLD_LABEL_STYLE_PRESETS, ...customLabelPresets],
    [customLabelPresets],
  );

  const filteredLabels = useMemo(() => {
    if (!world) return [];
    const q = labelSearchQuery.trim().toLowerCase();
    if (!q) return world.labels.slice(0, 14);
    return world.labels
      .filter(
        (l) =>
          l.text.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q),
      )
      .slice(0, 32);
  }, [world, labelSearchQuery]);

  if (!world) return null;

  const resolveLabelPresetPatch = (preset: WorldLabelStylePreset) => ({
    category: preset.category,
    fontFamily:
      preset.fontFamily !== undefined
        ? preset.fontFamily
        : preset.fontRole === "display"
          ? world.theme.fontFamilyDisplay
          : world.theme.fontFamilyBody,
    fontSizePx: preset.fontSizePx,
    bold: preset.bold,
    italic: preset.italic,
    uppercase: preset.uppercase,
    colorHex: preset.colorHex,
    outlineColorHex: preset.outlineColorHex,
    outlineWidth: preset.outlineWidth,
    haloBlur: preset.haloBlur,
    letterSpacing: preset.letterSpacing,
    ...(preset.lineHeight !== undefined ? { lineHeight: preset.lineHeight } : {}),
    ...(preset.opacity !== undefined ? { opacity: preset.opacity } : {}),
    boxStyle: preset.boxStyle,
    shadowColorHex: preset.shadowColorHex,
  });

  const appendTrailToLegend = (
    label: string,
    style: WorldTrailStyle,
    colorHex: string,
    dashScale: number,
  ) => {
    const legStyle: "dashed" | "dotted" | "solid" =
      style === "dotted" ? "dotted" : style === "solid" ? "solid" : "dashed";
    const curEntries = world.overlays.legend?.entries ?? [];
    const nextEntries: WorldLegendEntry[] = [
      ...curEntries,
      {
        label: label.trim() || "Overland Route",
        style: legStyle,
        colorHex,
        dashScale,
        barScale: 0.72,
      },
    ];
    st.updateWorldOverlays({ legend: { visible: true, entries: nextEntries } }, true);
    st.pushToast(`Added "${label.trim() || "Overland Route"}" to Travel Legend`, "success");
  };

  // Interactive UI slider scrubbing helper:
  // 1) Checkpoints undo history ONCE at pointer-down so an entire slider drag is a single Ctrl+Z step.
  // 2) Activates fast interactive canvas mode (skips overscan + shadowBlur) while dragging, then
  //    guaranteed-clears on window pointerup/pointercancel so crisp Hi-DPI settles immediately on release!
  const scrubSliderProps = (withHistory = true) => ({
    onPointerDown: () => {
      if (withHistory) st.checkpointHistory();
      st.setUiScrubbing(true);
      const endScrub = () => {
        useDocumentStore.getState().setUiScrubbing(false);
        window.removeEventListener("pointerup", endScrub);
        window.removeEventListener("pointercancel", endScrub);
      };
      window.addEventListener("pointerup", endScrub, { once: true });
      window.addEventListener("pointercancel", endScrub, { once: true });
    },
    onBlur: () => {
      if (useDocumentStore.getState().uiScrubbing) {
        st.setUiScrubbing(false);
      }
    },
  });

  // =========================================================================
  // 1. Selected World Entity Inspectors (Label / River / Trail / Region / Pin)
  // =========================================================================
  if (selection?.kind === "world_label") {
    const lbl = world.labels.find((x) => x.id === selection.id);
    if (lbl) {
      const sameCategoryCount = world.labels.filter((x) => x.category === lbl.category).length;
      const realmLabelLayers = doc.layers.filter(
        (l) => l.levelId === doc.activeLevelId && l.kind === "world_labels",
      );
      const currentLabelLayerId =
        resolveWorldLabelLayerId(doc, lbl, doc.activeLevelId) ?? realmLabelLayers[0]?.id ?? "";
      const resolvedThemeFont =
        lbl.category === "continent" || lbl.category === "banner" || lbl.category === "ocean" || lbl.category === "region"
          ? world.theme.fontFamilyDisplay
          : world.theme.fontFamilyBody;
      return (
        <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <Type size={13} /> SELECTED MAP LABEL
            </span>
            <div style={{ display: "flex", gap: 4 }}>
              <button
                type="button"
                className="dc-mini-icon-btn"
                title="Sample this label's style into the Labels placement tool"
                aria-label="Copy label style to tool"
                onClick={() => {
                  st.setBrushParams({
                    worldLabelCategory: lbl.category,
                    worldLabelFontFamily: lbl.fontFamily,
                    worldLabelFontSize: lbl.fontSizePx,
                    worldLabelBold: lbl.bold,
                    worldLabelItalic: lbl.italic,
                    worldLabelUppercase: lbl.uppercase,
                    worldLabelColorHex: lbl.colorHex,
                    worldLabelOutlineColorHex: lbl.outlineColorHex,
                    worldLabelOutlineWidth: lbl.outlineWidth,
                    worldLabelHaloBlur: lbl.haloBlur ?? 0,
                    worldLabelOpacity: lbl.opacity ?? 1,
                    worldLabelLineHeight: lbl.lineHeight ?? 1.15,
                    worldLabelLetterSpacing: lbl.letterSpacing,
                    worldLabelCurveBend: lbl.curveBend,
                    worldLabelRotationDeg: lbl.rotationDeg,
                    worldLabelBoxStyle: lbl.boxStyle,
                    worldLabelShadowEnabled: Boolean(lbl.shadowColorHex),
                    worldLabelShadowColorHex: lbl.shadowColorHex ?? "rgba(0,0,0,0.45)",
                  });
                  st.pushToast("Copied label typography into Labels tool", "success");
                }}
              >
                <Pipette size={12} />
              </button>
              <button
                type="button"
                className="dc-mini-icon-btn"
                title="Duplicate Label (Ctrl+D)"
                onClick={() => st.duplicateSelection()}
              >
                <Copy size={12} />
              </button>
              <button
                type="button"
                className="dc-mini-icon-btn"
                title="Delete Label (Del)"
                onClick={() => st.deleteSelection()}
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>

          {realmLabelLayers.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <label style={{ fontSize: 10.5, color: "var(--text-secondary)", minWidth: 44 }}>
                Layer
              </label>
              <select
                className="dc-select"
                style={{ flex: 1, height: 24, fontSize: 11 }}
                aria-label="Label Layer"
                value={currentLabelLayerId}
                onChange={(e) => {
                  const nextLayerId = e.target.value;
                  st.updateWorldLabel(lbl.id, { layerId: nextLayerId }, true);
                  st.setSelection({ kind: "world_label", layerId: nextLayerId, id: lbl.id });
                }}
              >
                {realmLabelLayers.map((rl) => (
                  <option key={rl.id} value={rl.id}>
                    {rl.name}
                    {rl.dmOnly ? " (DM)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <LabelSwatchPreview
            text={lbl.text}
            category={lbl.category}
            fontFamily={lbl.fontFamily}
            fontSizePx={lbl.fontSizePx}
            bold={lbl.bold}
            italic={lbl.italic}
            uppercase={lbl.uppercase}
            letterSpacing={lbl.letterSpacing}
            lineHeight={lbl.lineHeight ?? 1.15}
            colorHex={lbl.colorHex}
            outlineColorHex={lbl.outlineColorHex}
            outlineWidth={lbl.outlineWidth}
            haloBlur={lbl.haloBlur ?? 0}
            opacity={lbl.opacity ?? 1}
            curveBend={lbl.curveBend}
            rotationDeg={lbl.rotationDeg}
            boxStyle={lbl.boxStyle}
            shadowColorHex={lbl.shadowColorHex}
            world={world}
          />

          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ fontSize: 10, color: "var(--text-muted)" }}>STYLE PRESETS</span>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 20, padding: "0 6px", fontSize: 9.5, gap: 3 }}
                title="Save this label's typography as a reusable preset"
                onClick={() => {
                  const name = window.prompt("Save label style preset as:", `${lbl.category} Custom`);
                  if (!name?.trim()) return;
                  const next = saveCustomLabelPreset({
                    id: `lbl-preset-${Date.now()}`,
                    label: name.trim(),
                    category: lbl.category,
                    fontRole: "display",
                    fontFamily: lbl.fontFamily,
                    fontSizePx: lbl.fontSizePx,
                    bold: lbl.bold,
                    italic: lbl.italic,
                    uppercase: lbl.uppercase,
                    colorHex: lbl.colorHex,
                    outlineColorHex: lbl.outlineColorHex,
                    outlineWidth: lbl.outlineWidth,
                    haloBlur: lbl.haloBlur ?? 0,
                    letterSpacing: lbl.letterSpacing,
                    lineHeight: lbl.lineHeight ?? 1.15,
                    opacity: lbl.opacity ?? 1,
                    boxStyle: lbl.boxStyle,
                    shadowColorHex: lbl.shadowColorHex,
                    isCustom: true,
                  });
                  setCustomLabelPresets(next);
                  st.pushToast(`Saved custom label preset "${name.trim()}"`, "success");
                }}
              >
                <Save size={10} /> Save
              </button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {allLabelPresets.map((preset) => (
                <div key={preset.id} style={{ display: "inline-flex", alignItems: "center" }}>
                  <button
                    type="button"
                    style={pillBtnStyle(
                      lbl.category === preset.category &&
                        Math.abs(lbl.fontSizePx - preset.fontSizePx) < 0.6 &&
                        lbl.boxStyle === preset.boxStyle,
                      preset.isCustom ? "#34D399" : "#E5A93C",
                    )}
                    onClick={() => {
                      st.updateWorldLabel(lbl.id, resolveLabelPresetPatch(preset), true);
                      st.pushToast(`Applied "${preset.label}" typography style`, "success");
                    }}
                  >
                    {preset.label}
                  </button>
                  {preset.isCustom && (
                    <button
                      type="button"
                      aria-label={`Delete preset ${preset.label}`}
                      title={`Delete preset "${preset.label}"`}
                      onClick={() => {
                        setCustomLabelPresets(deleteCustomLabelPreset(preset.id));
                        st.pushToast(`Removed custom preset "${preset.label}"`, "info");
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        padding: "0 2px",
                        display: "inline-flex",
                      }}
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
            <textarea
              rows={2}
              className="dc-input"
              aria-label="Label Text"
              placeholder="Press Enter for multi-line labels · Double-click label on canvas to edit inline"
              value={lbl.text}
              onChange={(e) => st.updateWorldLabel(lbl.id, { text: e.target.value }, false)}
              style={{ flex: 1, minHeight: 42, padding: "5px 7px", resize: "vertical", fontFamily: "inherit" }}
            />
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              title="Roll Fantasy Name (matches label category)"
              style={{ padding: "0 8px", height: 28 }}
              onClick={() => {
                const rolled = generateWorldName(
                  worldNameCulture,
                  Math.floor(Math.random() * 100000),
                  {
                    placeType: worldNamePlaceType,
                    labelCategory: lbl.category,
                    excludeNames: existingLabelNames,
                    customList: activeCustomNameList,
                  },
                );
                st.updateWorldLabel(lbl.id, { text: rolled }, true);
              }}
            >
              <Dices size={13} />
            </button>
          </div>

          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", whiteSpace: "nowrap" }}>Font</label>
            <VisualFontPicker
              ariaLabel="Selected Label Font Family"
              value={lbl.fontFamily || ""}
              allowThemeDefault={true}
              themeDefaultStack={resolvedThemeFont}
              sampleText={lbl.text}
              onChange={(nextStack) =>
                st.updateWorldLabel(
                  lbl.id,
                  { fontFamily: nextStack || resolvedThemeFont },
                  true,
                )
              }
            />
          </div>

          <div className="dc-slider-row">
            <label>Font Size</label>
            <input
              type="range"
              min={4}
              max={72}
              step={0.5}
              value={lbl.fontSizePx}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldLabel(lbl.id, { fontSizePx: Number(e.target.value) }, false)}
            />
            <span>{lbl.fontSizePx}px</span>
          </div>

          <div className="dc-slider-row">
            <label>Arc Curve Bend</label>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.04}
              value={lbl.curveBend}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldLabel(lbl.id, { curveBend: Number(e.target.value) }, false)}
            />
            <span>{Math.round(lbl.curveBend * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Rotation</label>
            <input
              type="range"
              min={-90}
              max={90}
              step={1}
              value={lbl.rotationDeg}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldLabel(lbl.id, { rotationDeg: Number(e.target.value) }, false)}
            />
            <span>{lbl.rotationDeg}°</span>
          </div>

          <div className="dc-slider-row">
            <label>Letter Spacing</label>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={lbl.letterSpacing}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldLabel(lbl.id, { letterSpacing: Number(e.target.value) }, false)}
            />
            <span>{lbl.letterSpacing.toFixed(1)}</span>
          </div>

          <div className="dc-slider-row">
            <label>Halo Outline</label>
            <input
              type="range"
              min={0}
              max={6}
              step={0.2}
              value={lbl.outlineWidth}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldLabel(lbl.id, { outlineWidth: Number(e.target.value) }, false)}
            />
            <span>{lbl.outlineWidth.toFixed(1)}px</span>
          </div>

          <div className="dc-slider-row">
            <label>Halo Glow</label>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={lbl.haloBlur ?? 0}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldLabel(lbl.id, { haloBlur: Number(e.target.value) }, false)}
            />
            <span>{(lbl.haloBlur ?? 0).toFixed(1)}px</span>
          </div>

          <div className="dc-slider-row">
            <label>Opacity</label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={lbl.opacity ?? 1}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldLabel(lbl.id, { opacity: Number(e.target.value) }, false)}
            />
            <span>{Math.round((lbl.opacity ?? 1) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Line Height</label>
            <input
              type="range"
              min={0.85}
              max={1.8}
              step={0.05}
              value={lbl.lineHeight ?? 1.15}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldLabel(lbl.id, { lineHeight: Number(e.target.value) }, false)}
            />
            <span>{(lbl.lineHeight ?? 1.15).toFixed(2)}</span>
          </div>

          <div>
            <div style={{ fontSize: 10.5, color: "var(--text-muted)", marginBottom: 4 }}>SCROLL / BANNER BOX</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {BOX_STYLES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  style={pillBtnStyle(lbl.boxStyle === b.id)}
                  onClick={() =>
                    st.updateWorldLabel(
                      lbl.id,
                      { boxStyle: b.id, outlineWidth: b.id === "none" ? 2.2 : 0 },
                      true,
                    )
                  }
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            <button
              type="button"
              style={pillBtnStyle(lbl.bold)}
              onClick={() => st.updateWorldLabel(lbl.id, { bold: !lbl.bold }, true)}
            >
              Bold
            </button>
            <button
              type="button"
              style={pillBtnStyle(lbl.italic)}
              onClick={() => st.updateWorldLabel(lbl.id, { italic: !lbl.italic }, true)}
            >
              Italic
            </button>
            <button
              type="button"
              style={pillBtnStyle(lbl.uppercase)}
              onClick={() => st.updateWorldLabel(lbl.id, { uppercase: !lbl.uppercase }, true)}
            >
              UPPER
            </button>
            <button
              type="button"
              style={pillBtnStyle(Boolean(lbl.shadowColorHex), "#A78BFA")}
              onClick={() =>
                st.updateWorldLabel(
                  lbl.id,
                  {
                    shadowColorHex: lbl.shadowColorHex ? undefined : "#000000",
                  },
                  true,
                )
              }
            >
              Shadow
            </button>
            <button
              type="button"
              style={pillBtnStyle(Boolean(lbl.dmOnly), "#F43F5E")}
              onClick={() => st.updateWorldLabel(lbl.id, { dmOnly: !lbl.dmOnly }, true)}
            >
              DM-Only
            </button>
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Ink
              <input
                type="color"
                value={toHex6(lbl.colorHex, "#1E160E")}
                onChange={(e) => st.updateWorldLabel(lbl.id, { colorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Halo
              <input
                type="color"
                value={toHex6(lbl.outlineColorHex, "#EFE2C4")}
                onChange={(e) => st.updateWorldLabel(lbl.id, { outlineColorHex: e.target.value }, false)}
              />
            </label>
            {lbl.shadowColorHex && (
              <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                Shadow
                <input
                  type="color"
                  value={toHex6(lbl.shadowColorHex, "#000000")}
                  onChange={(e) => st.updateWorldLabel(lbl.id, { shadowColorHex: e.target.value }, false)}
                />
              </label>
            )}
          </div>

          {/* Category Tag (for batch font/style grouping without overwriting current appearance) */}
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", whiteSpace: "nowrap" }}>Group</label>
            <select
              aria-label="Selected Label Category Group"
              className="dc-input"
              value={lbl.category}
              onChange={(e) =>
                st.updateWorldLabel(lbl.id, { category: e.target.value as WorldLabelCategory }, true)
              }
              style={{ flex: 1, height: 24, fontSize: 10.5 }}
            >
              {LABEL_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Bulk Category Typography & Style Controls */}
          {sameCategoryCount > 1 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  fontSize: 10.5,
                  borderColor: "rgba(56, 189, 248, 0.35)",
                  color: "#7DD3FC",
                }}
                title="Update ONLY the font family across every label in this group (keeps individual sizes, colors & angles)"
                onClick={() =>
                  st.batchStyleWorldLabelsByCategory(lbl.category, {
                    fontFamily: lbl.fontFamily,
                  })
                }
              >
                <Type size={12} />
                Apply Font Only to All {sameCategoryCount} “{lbl.category}”
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  fontSize: 10.5,
                  borderColor: "rgba(229, 169, 60, 0.35)",
                  color: "var(--accent-gold)",
                }}
                title="Copy font, size, ink, halo, glow, opacity, spacing, box & shadow to all labels in this category"
                onClick={() =>
                  st.batchStyleWorldLabelsByCategory(lbl.category, {
                    fontFamily: lbl.fontFamily,
                    fontSizePx: lbl.fontSizePx,
                    bold: lbl.bold,
                    italic: lbl.italic,
                    uppercase: lbl.uppercase,
                    letterSpacing: lbl.letterSpacing,
                    lineHeight: lbl.lineHeight,
                    colorHex: lbl.colorHex,
                    outlineColorHex: lbl.outlineColorHex,
                    outlineWidth: lbl.outlineWidth,
                    haloBlur: lbl.haloBlur,
                    opacity: lbl.opacity,
                    boxStyle: lbl.boxStyle,
                    shadowColorHex: lbl.shadowColorHex,
                  })
                }
              >
                <Sparkles size={12} />
                Apply Full Style to All {sameCategoryCount} “{lbl.category}”
              </button>
            </div>
          )}

          <CompassBacklinksPanel
            targetNames={[lbl.text.replace(/\s+/g, " ").trim()]}
            excludeEntityId={lbl.id}
          />
        </div>
      );
    }
  }

  if (selection?.kind === "world_river") {
    const r = world.rivers.find((x) => x.id === selection.id);
    if (r) {
      const realmRiverLayers = doc.layers.filter(
        (l) => l.levelId === doc.activeLevelId && l.kind === "world_rivers",
      );
      const currentRiverLayerId =
        resolveWorldEntityLayerId(doc, "world_rivers", r, doc.activeLevelId) ??
        realmRiverLayers[0]?.id ??
        "";
      return (
        <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <Waves size={13} /> SELECTED RIVER
            </span>
            <button
              type="button"
              className="dc-mini-icon-btn"
              title="Delete River (Del)"
              onClick={() => st.deleteSelection()}
            >
              <Trash2 size={12} />
            </button>
          </div>
          <input
            type="text"
            className="dc-input"
            aria-label="River Name"
            value={r.name ?? ""}
            placeholder="River Name"
            onChange={(e) => st.updateWorldRiver(r.id, { name: e.target.value }, false)}
          />
          {realmRiverLayers.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Layer</span>
              <select
                className="dc-select"
                aria-label="River Layer"
                style={{ flex: 1, height: 26, fontSize: 11 }}
                value={currentRiverLayerId}
                onChange={(e) => {
                  st.updateWorldRiver(r.id, { layerId: e.target.value }, true);
                  st.setSelection({ kind: "world_river", layerId: e.target.value, id: r.id });
                }}
              >
                {realmRiverLayers.map((lyr) => (
                  <option key={lyr.id} value={lyr.id}>
                    {lyr.name}
                    {lyr.dmOnly ? " (DM)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
          <SectionCurveEditorCard
            selection={selection}
            points={r.points}
            closed={false}
            curved={r.curved}
            segmentCurves={r.segmentCurves}
            sectionNoun="Span"
            wholeNoun="Whole River"
          />
          <div className="dc-slider-row">
            <label>Spring Width</label>
            <input
              type="range"
              min={0.02}
              max={0.45}
              step={0.01}
              value={r.startWidthCells}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldRiver(r.id, { startWidthCells: Number(e.target.value) }, false)}
            />
            <span>{r.startWidthCells.toFixed(2)}</span>
          </div>
          <div className="dc-slider-row">
            <label>Mouth Width</label>
            <input
              type="range"
              min={0.08}
              max={1.4}
              step={0.02}
              value={r.endWidthCells}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldRiver(r.id, { endWidthCells: Number(e.target.value) }, false)}
            />
            <span>{r.endWidthCells.toFixed(2)}</span>
          </div>
          <div className="dc-slider-row">
            <label>Meander</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={r.meanderRoughness}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldRiver(r.id, { meanderRoughness: Number(e.target.value) }, false)}
            />
            <span>{Math.round(r.meanderRoughness * 100)}%</span>
          </div>
          <div className="dc-slider-row">
            <label>Wiggle Scale</label>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={r.meanderScale ?? 1}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldRiver(r.id, { meanderScale: Number(e.target.value) }, false)}
            />
            <span>{(r.meanderScale ?? 1).toFixed(1)}×</span>
          </div>
          {r.fadeMouth !== false && (
            <div className="dc-slider-row">
              <label>Mouth Fade</label>
              <input
                type="range"
                min={0.05}
                max={0.5}
                step={0.02}
                value={r.mouthFadeRatio ?? 0.22}
                {...scrubSliderProps(true)}
                onChange={(e) => st.updateWorldRiver(r.id, { mouthFadeRatio: Number(e.target.value) }, false)}
              />
              <span>{Math.round((r.mouthFadeRatio ?? 0.22) * 100)}%</span>
            </div>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Water
              <input
                type="color"
                value={r.colorHex || world.theme.freshwaterColorHex}
                onChange={(e) => st.updateWorldRiver(r.id, { colorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Bank Ink
              <input
                type="color"
                value={r.bankColorHex || world.theme.freshwaterRimHex}
                onChange={(e) => st.updateWorldRiver(r.id, { bankColorHex: e.target.value }, false)}
              />
            </label>
            {(r.colorHex || r.bankColorHex) && (
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: "0 7px", fontSize: 10 }}
                onClick={() => st.updateWorldRiver(r.id, { colorHex: undefined, bankColorHex: undefined }, true)}
              >
                Reset Theme
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              style={pillBtnStyle(Boolean(r.fadeSource), "#34D399")}
              onClick={() => st.updateWorldRiver(r.id, { fadeSource: !r.fadeSource }, true)}
            >
              Fade Source
            </button>
            <button
              type="button"
              style={pillBtnStyle(r.fadeMouth !== false, "#34D399")}
              onClick={() => st.updateWorldRiver(r.id, { fadeMouth: r.fadeMouth === false }, true)}
            >
              Fade Mouth
            </button>
            <button
              type="button"
              style={pillBtnStyle(r.clipToLand !== false, "#38BDF8")}
              onClick={() => st.updateWorldRiver(r.id, { clipToLand: r.clipToLand === false }, true)}
            >
              Clip Coast
            </button>
            <button
              type="button"
              style={pillBtnStyle(false, "#E5A93C")}
              title="Swap spring and mouth direction"
              onClick={() => st.reverseWorldRiver(r.id)}
            >
              <ArrowLeftRight size={12} /> Reverse Flow
            </button>
            <button
              type="button"
              style={pillBtnStyle(false)}
              onClick={() => st.updateWorldRiver(r.id, { seed: Math.floor(Math.random() * 99999) }, true)}
            >
              <Dices size={12} /> Reseed
            </button>
          </div>
        </div>
      );
    }
  }

  if (selection?.kind === "world_trail") {
    const t = world.trails.find((x) => x.id === selection.id);
    if (t) {
      const realmTrailLayers = doc.layers.filter(
        (l) => l.levelId === doc.activeLevelId && l.kind === "world_trails",
      );
      const currentTrailLayerId =
        resolveWorldEntityLayerId(doc, "world_trails", t, doc.activeLevelId) ??
        realmTrailLayers[0]?.id ??
        "";
      return (
        <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <Route size={13} /> SELECTED TRAIL / ROUTE
            </span>
            <button
              type="button"
              className="dc-mini-icon-btn"
              title="Delete Trail (Del)"
              onClick={() => st.deleteSelection()}
            >
              <Trash2 size={12} />
            </button>
          </div>
          <input
            type="text"
            className="dc-input"
            aria-label="Trail Name"
            value={t.name ?? ""}
            placeholder="Route Name"
            onChange={(e) => st.updateWorldTrail(t.id, { name: e.target.value }, false)}
          />
          {realmTrailLayers.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Layer</span>
              <select
                className="dc-select"
                aria-label="Trail Layer"
                style={{ flex: 1, height: 26, fontSize: 11 }}
                value={currentTrailLayerId}
                onChange={(e) => {
                  st.updateWorldTrail(t.id, { layerId: e.target.value }, true);
                  st.setSelection({ kind: "world_trail", layerId: e.target.value, id: t.id });
                }}
              >
                {realmTrailLayers.map((lyr) => (
                  <option key={lyr.id} value={lyr.id}>
                    {lyr.name}
                    {lyr.dmOnly ? " (DM)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
          <SectionCurveEditorCard
            selection={selection}
            points={t.points}
            closed={false}
            curved={t.curved}
            segmentCurves={t.segmentCurves}
            sectionNoun="Segment"
            wholeNoun="Whole Route"
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {TRAIL_STYLES.map((ts) => (
              <button
                key={ts.id}
                type="button"
                style={pillBtnStyle(t.style === ts.id)}
                onClick={() => st.updateWorldTrail(t.id, { style: ts.id }, true)}
              >
                {ts.label}
              </button>
            ))}
          </div>
          <RouteSwatchPreview
            style={t.style}
            widthCells={t.widthCells}
            dashScale={t.dashScale ?? 1}
            opacity={t.opacity ?? 0.9}
            colorHex={t.colorHex}
            outlineColorHex={t.outlineColorHex}
            curved={t.curved}
            parchmentHex={world.theme.landBaseColorHex || "#EFE4CA"}
            corridorHighlight={Boolean(t.corridorHighlight)}
            corridorHighlightColorHex={t.corridorHighlightColorHex || "#F3EAD0"}
            corridorHighlightOpacity={t.corridorHighlightOpacity ?? 0.36}
            corridorHighlightWidth={t.corridorHighlightWidth ?? 0.44}
            corridorHighlightSoftness={t.corridorHighlightSoftness ?? 0.78}
          />
          <div className="dc-slider-row">
            <label>Width</label>
            <input
              type="range"
              min={0.03}
              max={0.4}
              step={0.01}
              value={t.widthCells}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTrail(t.id, { widthCells: Number(e.target.value) }, false)}
            />
            <span>{t.widthCells.toFixed(2)}</span>
          </div>
          <div className="dc-slider-row">
            <label>Dash Scale</label>
            <input
              type="range"
              min={0.5}
              max={2.2}
              step={0.1}
              value={t.dashScale ?? 1}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTrail(t.id, { dashScale: Number(e.target.value) }, false)}
            />
            <span>{(t.dashScale ?? 1).toFixed(1)}×</span>
          </div>
          <div className="dc-slider-row">
            <label>Opacity</label>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={t.opacity ?? 0.9}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTrail(t.id, { opacity: Number(e.target.value) }, false)}
            />
            <span>{Math.round((t.opacity ?? 0.9) * 100)}%</span>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Ink
              <input
                type="color"
                value={t.colorHex}
                onChange={(e) => st.updateWorldTrail(t.id, { colorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Road Casing
              <input
                type="color"
                value={t.outlineColorHex || "#E8DAB8"}
                onChange={(e) => st.updateWorldTrail(t.id, { outlineColorHex: e.target.value }, false)}
              />
            </label>
          </div>
          {/* Road Corridor Highlight controls */}
          <div
            style={{
              borderRadius: 6,
              padding: "6px 7px",
              background: "rgba(229, 169, 60, 0.06)",
              border: "1px solid rgba(229, 169, 60, 0.22)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <button
                type="button"
                aria-pressed={Boolean(t.corridorHighlight)}
                style={pillBtnStyle(Boolean(t.corridorHighlight), "#F59E0B")}
                onClick={() =>
                  st.updateWorldTrail(
                    t.id,
                    {
                      corridorHighlight: !t.corridorHighlight,
                      corridorHighlightColorHex: t.corridorHighlightColorHex || "#F3EAD0",
                      corridorHighlightOpacity: t.corridorHighlightOpacity ?? 0.36,
                      corridorHighlightWidth: t.corridorHighlightWidth ?? 0.44,
                      corridorHighlightSoftness: t.corridorHighlightSoftness ?? 0.78,
                      corridorHighlightClipToLand: t.corridorHighlightClipToLand ?? (t.style !== "sea_lane"),
                    },
                    true,
                  )
                }
              >
                ✦ Corridor Glow: {t.corridorHighlight ? "ON" : "OFF"}
              </button>
              {t.corridorHighlight && (
                <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 4 }}>
                  Tint
                  <input
                    type="color"
                    value={t.corridorHighlightColorHex || "#F3EAD0"}
                    onChange={(e) => st.updateWorldTrail(t.id, { corridorHighlightColorHex: e.target.value }, false)}
                  />
                </label>
              )}
            </div>
            {t.corridorHighlight && (
              <>
                <div className="dc-slider-row">
                  <label>Glow Strength</label>
                  <input
                    type="range"
                    min={0.1}
                    max={0.85}
                    step={0.02}
                    value={t.corridorHighlightOpacity ?? 0.36}
                    {...scrubSliderProps(true)}
                    onChange={(e) =>
                      st.updateWorldTrail(t.id, { corridorHighlightOpacity: Number(e.target.value) }, false)
                    }
                  />
                  <span>{Math.round((t.corridorHighlightOpacity ?? 0.36) * 100)}%</span>
                </div>
                <div className="dc-slider-row">
                  <label>Corridor Width</label>
                  <input
                    type="range"
                    min={0.18}
                    max={1.2}
                    step={0.02}
                    value={t.corridorHighlightWidth ?? 0.44}
                    {...scrubSliderProps(true)}
                    onChange={(e) =>
                      st.updateWorldTrail(t.id, { corridorHighlightWidth: Number(e.target.value) }, false)
                    }
                  />
                  <span>{(t.corridorHighlightWidth ?? 0.44).toFixed(2)}</span>
                </div>
                <div className="dc-slider-row">
                  <label>Softness</label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={t.corridorHighlightSoftness ?? 0.78}
                    {...scrubSliderProps(true)}
                    onChange={(e) =>
                      st.updateWorldTrail(t.id, { corridorHighlightSoftness: Number(e.target.value) }, false)
                    }
                  />
                  <span>{Math.round((t.corridorHighlightSoftness ?? 0.78) * 100)}%</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                  <button
                    type="button"
                    aria-pressed={t.corridorHighlightClipToLand ?? (t.style !== "sea_lane")}
                    style={pillBtnStyle(t.corridorHighlightClipToLand ?? (t.style !== "sea_lane"), "#38BDF8")}
                    onClick={() =>
                      st.updateWorldTrail(
                        t.id,
                        { corridorHighlightClipToLand: !(t.corridorHighlightClipToLand ?? (t.style !== "sea_lane")) },
                        true,
                      )
                    }
                    title="Mask corridor highlight strictly to landmasses so coastal roads never bleed into ocean water"
                  >
                    Clip to Land: {(t.corridorHighlightClipToLand ?? (t.style !== "sea_lane")) ? "ON" : "OFF"}
                  </button>
                </div>
              </>
            )}
          </div>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            <button
              type="button"
              style={pillBtnStyle(false, "#38BDF8")}
              onClick={() => st.reverseWorldTrail(t.id)}
            >
              <ArrowLeftRight size={12} /> Reverse
            </button>
            <button
              type="button"
              style={pillBtnStyle(false, "#A78BFA")}
              onClick={() =>
                appendTrailToLegend(
                  t.name || "Travel Route",
                  t.style,
                  t.colorHex,
                  t.dashScale ?? 1,
                )
              }
            >
              <List size={12} /> Add to Travel Legend
            </button>
          </div>
        </div>
      );
    }
  }

  if (selection?.kind === "world_region") {
    const reg = world.regions.find((x) => x.id === selection.id);
    if (reg) {
      const realmRegionLayers = doc.layers.filter(
        (l) => l.levelId === doc.activeLevelId && l.kind === "world_regions",
      );
      const currentRegionLayerId =
        resolveWorldEntityLayerId(doc, "world_regions", reg, doc.activeLevelId) ??
        realmRegionLayers[0]?.id ??
        "";
      return (
        <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <Flag size={13} /> SELECTED POLITICAL REALM
            </span>
            <button
              type="button"
              className="dc-mini-icon-btn"
              title="Delete Region (Del)"
              onClick={() => st.deleteSelection()}
            >
              <Trash2 size={12} />
            </button>
          </div>
          <input
            type="text"
            className="dc-input"
            aria-label="Realm Name"
            value={reg.name}
            onChange={(e) => st.updateWorldRegion(reg.id, { name: e.target.value }, false)}
          />
          {realmRegionLayers.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Layer</span>
              <select
                className="dc-select"
                aria-label="Political Region Layer"
                style={{ flex: 1, height: 26, fontSize: 11 }}
                value={currentRegionLayerId}
                onChange={(e) => {
                  st.updateWorldRegion(reg.id, { layerId: e.target.value }, true);
                  st.setSelection({ kind: "world_region", layerId: e.target.value, id: reg.id });
                }}
              >
                {realmRegionLayers.map((lyr) => (
                  <option key={lyr.id} value={lyr.id}>
                    {lyr.name}
                    {lyr.dmOnly ? " (DM)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
          <SectionCurveEditorCard
            selection={selection}
            points={reg.polygon}
            closed={true}
            curved={Boolean(reg.curved)}
            segmentCurves={reg.segmentCurves}
            sectionNoun="Border"
            wholeNoun="Whole Border"
          />
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Fill
              <input
                type="color"
                value={reg.fillColorHex}
                onChange={(e) => st.updateWorldRegion(reg.id, { fillColorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Border
              <input
                type="color"
                value={reg.borderColorHex}
                onChange={(e) => st.updateWorldRegion(reg.id, { borderColorHex: e.target.value }, false)}
              />
            </label>
          </div>
          <div>
            <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>FILL PATTERN</div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {REGION_FILL_PATTERNS.map((fp) => (
                <button
                  key={fp.id}
                  type="button"
                  style={pillBtnStyle((reg.fillPattern ?? "solid") === fp.id, "#A78BFA")}
                  onClick={() => st.updateWorldRegion(reg.id, { fillPattern: fp.id }, true)}
                >
                  {fp.label}
                </button>
              ))}
            </div>
          </div>
          <div className="dc-slider-row">
            <label>Fill Opacity</label>
            <input
              type="range"
              min={0.05}
              max={0.65}
              step={0.02}
              value={reg.fillOpacity}
              onChange={(e) => st.updateWorldRegion(reg.id, { fillOpacity: Number(e.target.value) }, false)}
            />
            <span>{Math.round(reg.fillOpacity * 100)}%</span>
          </div>
          <div className="dc-slider-row">
            <label>Border Width</label>
            <input
              type="range"
              min={0.8}
              max={5}
              step={0.2}
              value={reg.borderWidth}
              onChange={(e) => st.updateWorldRegion(reg.id, { borderWidth: Number(e.target.value) }, false)}
            />
            <span>{reg.borderWidth.toFixed(1)}px</span>
          </div>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {(["solid", "dashed", "dotted"] as const).map((bs) => (
              <button
                key={bs}
                type="button"
                style={pillBtnStyle(reg.borderStyle === bs)}
                onClick={() => st.updateWorldRegion(reg.id, { borderStyle: bs }, true)}
              >
                {bs}
              </button>
            ))}
            <button
              type="button"
              style={pillBtnStyle(reg.clipToLand, "#34D399")}
              onClick={() => st.updateWorldRegion(reg.id, { clipToLand: !reg.clipToLand }, true)}
            >
              Clip to Coastline
            </button>
          </div>
          <button
            type="button"
            className="dc-btn dc-btn-primary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => st.spawnRealmLabel(reg.id)}
          >
            <Type size={12} /> Spawn Centered Realm Label
          </button>

          <CompassBacklinksPanel targetNames={[reg.name]} excludeEntityId={reg.id} />
        </div>
      );
    }
  }

  if (selection?.kind === "world_pin") {
    const pin = world.subMapPins.find((x) => x.id === selection.id);
    if (pin) {
      const linkedDoc = pin.targetDocId
        ? st.documents.find((d) => d.id === pin.targetDocId)
        : undefined;
      const pinScaleLabel =
        pin.targetKind === "battlemap"
          ? "Battlemap"
          : pin.targetKind === "world_city"
            ? "City / Local Map"
            : "Regional Atlas";
      return (
        <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <MapPin size={13} /> LINKED SUB-MAP PIN
            </span>
            <button
              type="button"
              className="dc-mini-icon-btn"
              title="Delete Pin (Del)"
              onClick={() => st.deleteSelection()}
            >
              <Trash2 size={12} />
            </button>
          </div>
          <input
            type="text"
            className="dc-input"
            aria-label="Pin Label"
            value={pin.label}
            onFocus={() => {
              pinLabelBeforeEditRef.current = pin.label;
            }}
            onChange={(e) => st.updateWorldSubMapPin(pin.id, { label: e.target.value }, false)}
            onBlur={() => {
              const prev = pinLabelBeforeEditRef.current.trim();
              const next = pin.label.trim();
              if (prev && next && prev.toLowerCase() !== next.toLowerCase()) {
                st.refactorWikiLinksForRename(prev, next);
              }
              pinLabelBeforeEditRef.current = pin.label;
            }}
          />
          <input
            type="text"
            className="dc-input"
            aria-label="Pin Aliases"
            placeholder="Aliases for [[Wiki-Links]] (comma-separated)…"
            value={(pin.aliases ?? []).join(", ")}
            onChange={(e) => {
              const aliases = e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
              st.updateWorldSubMapPin(pin.id, { aliases: aliases.length > 0 ? aliases : undefined }, false);
            }}
            style={{ fontSize: 10.5, height: 24 }}
          />

          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label style={{ fontSize: 10, color: "var(--text-muted)" }}>
              TARGET MAP ({pinScaleLabel.toUpperCase()})
            </label>
            <select
              className="dc-select"
              aria-label="Pin Linked Target Map"
              value={pin.targetDocId ?? ""}
              onChange={(e) => {
                const nextDocId = e.target.value || undefined;
                const chosen = nextDocId ? st.documents.find((d) => d.id === nextDocId) : undefined;
                const nextScale = chosen ? getEffectiveMapScale(chosen) : undefined;
                const nextTargetKind =
                  nextScale === "battlemap"
                    ? "battlemap"
                    : nextScale === "city"
                      ? "world_city"
                      : nextScale
                        ? "world_region"
                        : pin.targetKind;
                st.updateWorldSubMapPin(
                  pin.id,
                  {
                    targetDocId: nextDocId,
                    linkedDocTitle: chosen ? cleanDocumentDisplayTitle(chosen.meta.title) : undefined,
                    targetKind: nextTargetKind,
                  },
                  true,
                );
                if (chosen) {
                  st.linkExistingDocumentToWorld(chosen.id, {
                    levelId: pin.levelId ?? doc.activeLevelId,
                    createPin: false,
                  });
                }
              }}
            >
              <option value="">— Unlinked pin —</option>
              {st.documents
                .filter((d) => d.id !== doc.id)
                .map((d) => {
                  const sm = getMapScaleMeta(getEffectiveMapScale(d));
                  return (
                    <option key={d.id} value={d.id}>
                      [{sm.shortLabel}] {cleanDocumentDisplayTitle(d.meta.title)}
                    </option>
                  );
                })}
            </select>
          </div>

          <button
            type="button"
            className="dc-btn dc-btn-primary"
            onClick={() => {
              if (linkedDoc) {
                st.switchDocument(linkedDoc.id);
              } else if (pin.targetKind === "battlemap") {
                st.switchToBattlemapMode();
              }
            }}
          >
            Open Linked {pinScaleLabel}
          </button>

          {/* Pin Campaign Notes with [[Wiki-Links]] */}
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 700 }}>
                PIN NOTES ([[WIKI-LINKS]])
              </span>
              <button
                type="button"
                onClick={() => setPinPreviewLinks((v) => !v)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                  fontSize: 10,
                  fontWeight: 700,
                  color: pinPreviewLinks ? "#FDE68A" : "#A5B4FC",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <Link2 size={10} />
                <span>{pinPreviewLinks ? "Edit" : "Preview"}</span>
              </button>
            </div>
            {pinPreviewLinks ? (
              <div
                style={{
                  padding: "6px 8px",
                  borderRadius: 6,
                  background: "rgba(15, 19, 28, 0.85)",
                  border: "1px solid var(--border-subtle)",
                  minHeight: 54,
                }}
              >
                <CompassRichLoreView text={pin.notes} emptyText="No pin notes yet." />
              </div>
            ) : (
              <CompassWikiTextarea
                rows={3}
                ariaLabel="Sub-Map Pin Notes"
                placeholder="Type [[ to link Maps, DM Notes, Labels, or Connections entities…"
                value={pin.notes ?? ""}
                onChange={(next) => st.updateWorldSubMapPin(pin.id, { notes: next }, false)}
              />
            )}
          </div>

          <CompassBacklinksPanel
            targetNames={[pin.label, ...(pin.aliases ?? [])]}
            excludeEntityId={pin.id}
          />
        </div>
      );
    }
  }

  // =========================================================================
  // 2. Active World Tool Studios
  // =========================================================================

  // 2A. Dedicated World Select, Filter, Multi-Select Bulk & Label Search (V)
  if (activeTool === "select") {
    const totalSymbols = doc.layers
      .filter((l) => l.levelId === doc.activeLevelId)
      .reduce((sum, l) => sum + (l.objects?.length ?? 0), 0);
    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <MousePointer2 size={13} /> WORLD SELECT &amp; NAVIGATOR
        </div>

        <div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
            CLICK HIT-TEST FILTER
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {SELECTION_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={worldSelectFilter === f.id}
                style={pillBtnStyle(worldSelectFilter === f.id, "#38BDF8")}
                onClick={() => st.setBrushParams({ worldSelectFilter: f.id })}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 5, lineHeight: 1.35 }}>
            Drag empty space to <strong>Marquee Multi-Select</strong> symbols, rivers, labels, trails, regions, or pins · <strong>Shift+Click</strong> to add/remove.
          </div>
        </div>

        {/* Multi-Selected World Entities Bulk Inspector (Rivers / Labels / Trails / Regions / Pins) */}
        {multiSelectedWorldEntities.length >= 2 && (() => {
          const desc = describeMultiWorldEntities(multiSelectedWorldEntities);
          const riverRefs = multiSelectedWorldEntities.filter((m) => m.kind === "world_river");
          const trailRefs = multiSelectedWorldEntities.filter((m) => m.kind === "world_trail");
          const labelRefs = multiSelectedWorldEntities.filter((m) => m.kind === "world_label");
          const regionRefs = multiSelectedWorldEntities.filter((m) => m.kind === "world_region");
          const pinRefs = multiSelectedWorldEntities.filter((m) => m.kind === "world_pin");
          const selRivers = riverRefs
            .map((ref) => world.rivers.find((r) => r.id === ref.id))
            .filter((r): r is NonNullable<typeof r> => Boolean(r));
          const selTrails = trailRefs
            .map((ref) => world.trails.find((t) => t.id === ref.id))
            .filter((t): t is NonNullable<typeof t> => Boolean(t));
          const selLabels = labelRefs
            .map((ref) => world.labels.find((l) => l.id === ref.id))
            .filter((l): l is NonNullable<typeof l> => Boolean(l));
          const selRegions = regionRefs
            .map((ref) => world.regions.find((reg) => reg.id === ref.id))
            .filter((reg): reg is NonNullable<typeof reg> => Boolean(reg));

          const avg = (vals: number[], fallback: number) =>
            vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : fallback;

          return (
            <div
              data-testid="world-entity-bulk-inspector"
              style={{
                padding: 9,
                borderRadius: 8,
                background: "rgba(229, 169, 60, 0.1)",
                border: "1px solid rgba(229, 169, 60, 0.45)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--accent-gold)" }}>
                  {desc.label} Selected
                </span>
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    className="dc-mini-icon-btn"
                    title={`Duplicate ${desc.label} (Ctrl+D)`}
                    aria-label={`Duplicate ${desc.label}`}
                    onClick={() => st.bulkDuplicateSelectedWorldEntities()}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    className="dc-mini-icon-btn"
                    title={`Delete ${desc.label} (Del)`}
                    aria-label={`Delete ${desc.label}`}
                    onClick={() => st.bulkDeleteSelectedWorldEntities()}
                  >
                    <Trash2 size={12} />
                  </button>
                  <button
                    type="button"
                    className="dc-btn dc-btn-ghost"
                    style={{ height: 20, padding: "0 6px", fontSize: 10 }}
                    onClick={() => st.setMultiSelectedWorldEntities([])}
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Bulk Rivers Controls */}
              {desc.uniformKind === "world_river" && selRivers.length > 0 && (() => {
                const r0 = selRivers[0];
                const avgStart = avg(selRivers.map((r) => r.startWidthCells), r0.startWidthCells);
                const avgEnd = avg(selRivers.map((r) => r.endWidthCells), r0.endWidthCells);
                const avgMeander = avg(selRivers.map((r) => r.meanderRoughness), r0.meanderRoughness);
                const avgScale = avg(selRivers.map((r) => r.meanderScale ?? 1), 1);
                const avgFade = avg(selRivers.map((r) => r.mouthFadeRatio ?? 0.22), 0.22);
                const allFadeSource = selRivers.every((r) => Boolean(r.fadeSource));
                const allFadeMouth = selRivers.every((r) => r.fadeMouth !== false);
                const allClip = selRivers.every((r) => r.clipToLand !== false);
                const realmRiverLayers = doc.layers.filter(
                  (l) => l.levelId === doc.activeLevelId && l.kind === "world_rivers",
                );
                return (
                  <>
                    {realmRiverLayers.length > 1 && (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Layer</span>
                        <select
                          className="dc-select"
                          aria-label="Bulk River Layer"
                          style={{ flex: 1, height: 26, fontSize: 11 }}
                          value={
                            resolveWorldEntityLayerId(doc, "world_rivers", r0, doc.activeLevelId) ??
                            realmRiverLayers[0]?.id ??
                            ""
                          }
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldRivers({ layerId: e.target.value }, true)
                          }
                        >
                          {realmRiverLayers.map((lyr) => (
                            <option key={lyr.id} value={lyr.id}>
                              {lyr.name}
                              {lyr.dmOnly ? " (DM)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="dc-slider-row">
                      <label>Spring Width</label>
                      <input
                        type="range"
                        aria-label="Bulk River Spring Width"
                        min={0.02}
                        max={0.45}
                        step={0.01}
                        value={avgStart}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldRivers({ startWidthCells: Number(e.target.value) }, false)
                        }
                      />
                      <span>{avgStart.toFixed(2)}</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Mouth Width</label>
                      <input
                        type="range"
                        aria-label="Bulk River Mouth Width"
                        min={0.08}
                        max={1.4}
                        step={0.02}
                        value={avgEnd}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldRivers({ endWidthCells: Number(e.target.value) }, false)
                        }
                      />
                      <span>{avgEnd.toFixed(2)}</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Meander</label>
                      <input
                        type="range"
                        aria-label="Bulk River Meander"
                        min={0}
                        max={1}
                        step={0.05}
                        value={avgMeander}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldRivers({ meanderRoughness: Number(e.target.value) }, false)
                        }
                      />
                      <span>{Math.round(avgMeander * 100)}%</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Wiggle Scale</label>
                      <input
                        type="range"
                        aria-label="Bulk River Wiggle Scale"
                        min={0.4}
                        max={2.2}
                        step={0.1}
                        value={avgScale}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldRivers({ meanderScale: Number(e.target.value) }, false)
                        }
                      />
                      <span>{avgScale.toFixed(1)}×</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Mouth Fade</label>
                      <input
                        type="range"
                        aria-label="Bulk River Mouth Fade"
                        min={0.05}
                        max={0.5}
                        step={0.02}
                        value={avgFade}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldRivers({ mouthFadeRatio: Number(e.target.value) }, false)
                        }
                      />
                      <span>{Math.round(avgFade * 100)}%</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                        Water
                        <input
                          type="color"
                          aria-label="Bulk River Water Color"
                          value={r0.colorHex || world.theme.freshwaterColorHex}
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldRivers({ colorHex: e.target.value }, true)
                          }
                        />
                      </label>
                      <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                        Bank Ink
                        <input
                          type="color"
                          aria-label="Bulk River Bank Color"
                          value={r0.bankColorHex || world.theme.freshwaterRimHex}
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldRivers({ bankColorHex: e.target.value }, true)
                          }
                        />
                      </label>
                      {selRivers.some((r) => r.colorHex || r.bankColorHex) && (
                        <button
                          type="button"
                          className="dc-btn dc-btn-ghost"
                          style={{ height: 22, padding: "0 7px", fontSize: 10 }}
                          onClick={() =>
                            st.bulkUpdateSelectedWorldRivers(
                              { colorHex: undefined, bankColorHex: undefined },
                              true,
                            )
                          }
                        >
                          Reset Theme
                        </button>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                      <button
                        type="button"
                        style={pillBtnStyle(allFadeSource, "#34D399")}
                        onClick={() =>
                          st.bulkUpdateSelectedWorldRivers({ fadeSource: !allFadeSource }, true)
                        }
                      >
                        Fade Source
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(allFadeMouth, "#34D399")}
                        onClick={() =>
                          st.bulkUpdateSelectedWorldRivers({ fadeMouth: !allFadeMouth }, true)
                        }
                      >
                        Fade Mouth
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(allClip, "#38BDF8")}
                        onClick={() =>
                          st.bulkUpdateSelectedWorldRivers({ clipToLand: !allClip }, true)
                        }
                      >
                        Clip Coast
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(selRivers.every((r) => r.curved !== false), "#38BDF8")}
                        onClick={() => st.bulkUpdateSelectedWorldRivers({ curved: true }, true)}
                      >
                        Smooth
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(selRivers.every((r) => r.curved === false), "#38BDF8")}
                        onClick={() => st.bulkUpdateSelectedWorldRivers({ curved: false }, true)}
                      >
                        Straight
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(false, "#E5A93C")}
                        onClick={() => st.bulkReverseSelectedWorldRivers()}
                      >
                        <ArrowLeftRight size={12} /> Reverse Flow
                      </button>
                    </div>
                  </>
                );
              })()}

              {/* Bulk Trails Controls */}
              {desc.uniformKind === "world_trail" && selTrails.length > 0 && (() => {
                const t0 = selTrails[0];
                const avgWidth = avg(selTrails.map((t) => t.widthCells), t0.widthCells);
                const avgDash = avg(selTrails.map((t) => t.dashScale ?? 1), 1);
                const avgOpacity = avg(selTrails.map((t) => t.opacity ?? 0.9), 0.9);
                const allGlow = selTrails.every((t) => Boolean(t.corridorHighlight));
                const realmTrailLayers = doc.layers.filter(
                  (l) => l.levelId === doc.activeLevelId && l.kind === "world_trails",
                );
                return (
                  <>
                    {realmTrailLayers.length > 1 && (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Layer</span>
                        <select
                          className="dc-select"
                          aria-label="Bulk Trail Layer"
                          style={{ flex: 1, height: 26, fontSize: 11 }}
                          value={
                            resolveWorldEntityLayerId(doc, "world_trails", t0, doc.activeLevelId) ??
                            realmTrailLayers[0]?.id ??
                            ""
                          }
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldTrails({ layerId: e.target.value }, true)
                          }
                        >
                          {realmTrailLayers.map((lyr) => (
                            <option key={lyr.id} value={lyr.id}>
                              {lyr.name}
                              {lyr.dmOnly ? " (DM)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {TRAIL_STYLES.map((ts) => (
                        <button
                          key={ts.id}
                          type="button"
                          style={pillBtnStyle(selTrails.every((t) => t.style === ts.id))}
                          onClick={() => st.bulkUpdateSelectedWorldTrails({ style: ts.id }, true)}
                        >
                          {ts.label}
                        </button>
                      ))}
                    </div>
                    <div className="dc-slider-row">
                      <label>Width</label>
                      <input
                        type="range"
                        aria-label="Bulk Trail Width"
                        min={0.03}
                        max={0.4}
                        step={0.01}
                        value={avgWidth}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldTrails({ widthCells: Number(e.target.value) }, false)
                        }
                      />
                      <span>{avgWidth.toFixed(2)}</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Dash Scale</label>
                      <input
                        type="range"
                        aria-label="Bulk Trail Dash Scale"
                        min={0.5}
                        max={2.2}
                        step={0.1}
                        value={avgDash}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldTrails({ dashScale: Number(e.target.value) }, false)
                        }
                      />
                      <span>{avgDash.toFixed(1)}×</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Opacity</label>
                      <input
                        type="range"
                        aria-label="Bulk Trail Opacity"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={avgOpacity}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldTrails({ opacity: Number(e.target.value) }, false)
                        }
                      />
                      <span>{Math.round(avgOpacity * 100)}%</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                        Ink
                        <input
                          type="color"
                          aria-label="Bulk Trail Ink Color"
                          value={t0.colorHex}
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldTrails({ colorHex: e.target.value }, true)
                          }
                        />
                      </label>
                      <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                        Road Casing
                        <input
                          type="color"
                          aria-label="Bulk Trail Casing Color"
                          value={t0.outlineColorHex || "#E8DAB8"}
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldTrails({ outlineColorHex: e.target.value }, true)
                          }
                        />
                      </label>
                    </div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        style={pillBtnStyle(selTrails.every((t) => t.curved !== false), "#38BDF8")}
                        onClick={() => st.bulkUpdateSelectedWorldTrails({ curved: true }, true)}
                      >
                        Curved
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(selTrails.every((t) => t.curved === false), "#38BDF8")}
                        onClick={() => st.bulkUpdateSelectedWorldTrails({ curved: false }, true)}
                      >
                        Straight
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(allGlow, "#F59E0B")}
                        onClick={() =>
                          st.bulkUpdateSelectedWorldTrails(
                            {
                              corridorHighlight: !allGlow,
                              corridorHighlightColorHex: t0.corridorHighlightColorHex || "#F3EAD0",
                              corridorHighlightOpacity: t0.corridorHighlightOpacity ?? 0.36,
                              corridorHighlightWidth: t0.corridorHighlightWidth ?? 0.44,
                              corridorHighlightSoftness: t0.corridorHighlightSoftness ?? 0.78,
                            },
                            true,
                          )
                        }
                      >
                        ✦ Corridor Glow: {allGlow ? "ON" : "OFF"}
                      </button>
                    </div>
                  </>
                );
              })()}

              {/* Bulk Labels Controls */}
              {desc.uniformKind === "world_label" && selLabels.length > 0 && (() => {
                const l0 = selLabels[0];
                const avgSize = Math.round(avg(selLabels.map((l) => l.fontSizePx), l0.fontSizePx));
                const avgOutline = avg(selLabels.map((l) => l.outlineWidth), l0.outlineWidth);
                const avgOpacity = avg(selLabels.map((l) => l.opacity ?? 1), 1);
                const allBold = selLabels.every((l) => l.bold);
                const allItalic = selLabels.every((l) => l.italic);
                const allUpper = selLabels.every((l) => l.uppercase);
                const realmLabelLayers = doc.layers.filter(
                  (l) => l.levelId === doc.activeLevelId && l.kind === "world_labels",
                );
                return (
                  <>
                    {realmLabelLayers.length > 1 && (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Layer</span>
                        <select
                          className="dc-select"
                          aria-label="Bulk Label Layer"
                          style={{ flex: 1, height: 26, fontSize: 11 }}
                          value={
                            resolveWorldLabelLayerId(doc, l0, doc.activeLevelId) ??
                            realmLabelLayers[0]?.id ??
                            ""
                          }
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldLabels({ layerId: e.target.value }, true)
                          }
                        >
                          {realmLabelLayers.map((lyr) => (
                            <option key={lyr.id} value={lyr.id}>
                              {lyr.name}
                              {lyr.dmOnly ? " (DM)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Category</span>
                      <select
                        className="dc-select"
                        aria-label="Bulk Label Category"
                        style={{ flex: 1, height: 26, fontSize: 11 }}
                        value={l0.category}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldLabels(
                            { category: e.target.value as WorldLabelCategory },
                            true,
                          )
                        }
                      >
                        {LABEL_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="dc-slider-row">
                      <label>Font Size</label>
                      <input
                        type="range"
                        aria-label="Bulk Label Font Size"
                        min={6}
                        max={48}
                        step={1}
                        value={avgSize}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldLabels({ fontSizePx: Number(e.target.value) }, false)
                        }
                      />
                      <span>{avgSize}px</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Outline</label>
                      <input
                        type="range"
                        aria-label="Bulk Label Outline Width"
                        min={0}
                        max={6}
                        step={0.2}
                        value={avgOutline}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldLabels({ outlineWidth: Number(e.target.value) }, false)
                        }
                      />
                      <span>{avgOutline.toFixed(1)}px</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Opacity</label>
                      <input
                        type="range"
                        aria-label="Bulk Label Opacity"
                        min={0.15}
                        max={1}
                        step={0.05}
                        value={avgOpacity}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldLabels({ opacity: Number(e.target.value) }, false)
                        }
                      />
                      <span>{Math.round(avgOpacity * 100)}%</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                        Ink
                        <input
                          type="color"
                          aria-label="Bulk Label Ink Color"
                          value={toHex6(l0.colorHex, "#1E160E")}
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldLabels({ colorHex: e.target.value }, true)
                          }
                        />
                      </label>
                      <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                        Halo
                        <input
                          type="color"
                          aria-label="Bulk Label Halo Color"
                          value={toHex6(l0.outlineColorHex, "#F5ECD7")}
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldLabels({ outlineColorHex: e.target.value }, true)
                          }
                        />
                      </label>
                    </div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        style={pillBtnStyle(allBold)}
                        onClick={() => st.bulkUpdateSelectedWorldLabels({ bold: !allBold }, true)}
                      >
                        Bold
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(allItalic)}
                        onClick={() => st.bulkUpdateSelectedWorldLabels({ italic: !allItalic }, true)}
                      >
                        Italic
                      </button>
                      <button
                        type="button"
                        style={pillBtnStyle(allUpper)}
                        onClick={() => st.bulkUpdateSelectedWorldLabels({ uppercase: !allUpper }, true)}
                      >
                        UPPER
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {BOX_STYLES.map((bs) => (
                        <button
                          key={bs.id}
                          type="button"
                          style={pillBtnStyle(selLabels.every((l) => l.boxStyle === bs.id), "#A78BFA")}
                          onClick={() => st.bulkUpdateSelectedWorldLabels({ boxStyle: bs.id }, true)}
                        >
                          {bs.label}
                        </button>
                      ))}
                    </div>
                  </>
                );
              })()}

              {/* Bulk Regions Controls */}
              {desc.uniformKind === "world_region" && selRegions.length > 0 && (() => {
                const reg0 = selRegions[0];
                const avgFillOp = avg(selRegions.map((r) => r.fillOpacity), reg0.fillOpacity);
                const avgBorderW = avg(selRegions.map((r) => r.borderWidth), reg0.borderWidth);
                const allClip = selRegions.every((r) => r.clipToLand);
                const realmRegionLayers = doc.layers.filter(
                  (l) => l.levelId === doc.activeLevelId && l.kind === "world_regions",
                );
                return (
                  <>
                    {realmRegionLayers.length > 1 && (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Layer</span>
                        <select
                          className="dc-select"
                          aria-label="Bulk Region Layer"
                          style={{ flex: 1, height: 26, fontSize: 11 }}
                          value={
                            resolveWorldEntityLayerId(doc, "world_regions", reg0, doc.activeLevelId) ??
                            realmRegionLayers[0]?.id ??
                            ""
                          }
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldRegions({ layerId: e.target.value }, true)
                          }
                        >
                          {realmRegionLayers.map((lyr) => (
                            <option key={lyr.id} value={lyr.id}>
                              {lyr.name}
                              {lyr.dmOnly ? " (DM)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                        Fill
                        <input
                          type="color"
                          aria-label="Bulk Region Fill Color"
                          value={reg0.fillColorHex}
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldRegions({ fillColorHex: e.target.value }, true)
                          }
                        />
                      </label>
                      <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                        Border
                        <input
                          type="color"
                          aria-label="Bulk Region Border Color"
                          value={reg0.borderColorHex}
                          onChange={(e) =>
                            st.bulkUpdateSelectedWorldRegions({ borderColorHex: e.target.value }, true)
                          }
                        />
                      </label>
                    </div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {REGION_FILL_PATTERNS.map((fp) => (
                        <button
                          key={fp.id}
                          type="button"
                          style={pillBtnStyle(
                            selRegions.every((r) => (r.fillPattern ?? "solid") === fp.id),
                            "#A78BFA",
                          )}
                          onClick={() => st.bulkUpdateSelectedWorldRegions({ fillPattern: fp.id }, true)}
                        >
                          {fp.label}
                        </button>
                      ))}
                    </div>
                    <div className="dc-slider-row">
                      <label>Fill Opacity</label>
                      <input
                        type="range"
                        aria-label="Bulk Region Fill Opacity"
                        min={0.05}
                        max={0.65}
                        step={0.02}
                        value={avgFillOp}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldRegions({ fillOpacity: Number(e.target.value) }, false)
                        }
                      />
                      <span>{Math.round(avgFillOp * 100)}%</span>
                    </div>
                    <div className="dc-slider-row">
                      <label>Border Width</label>
                      <input
                        type="range"
                        aria-label="Bulk Region Border Width"
                        min={0.8}
                        max={5}
                        step={0.2}
                        value={avgBorderW}
                        {...scrubSliderProps(true)}
                        onChange={(e) =>
                          st.bulkUpdateSelectedWorldRegions({ borderWidth: Number(e.target.value) }, false)
                        }
                      />
                      <span>{avgBorderW.toFixed(1)}px</span>
                    </div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {(["solid", "dashed", "dotted"] as const).map((bs) => (
                        <button
                          key={bs}
                          type="button"
                          style={pillBtnStyle(selRegions.every((r) => r.borderStyle === bs))}
                          onClick={() => st.bulkUpdateSelectedWorldRegions({ borderStyle: bs }, true)}
                        >
                          {bs}
                        </button>
                      ))}
                      <button
                        type="button"
                        style={pillBtnStyle(allClip, "#34D399")}
                        onClick={() => st.bulkUpdateSelectedWorldRegions({ clipToLand: !allClip }, true)}
                      >
                        Clip to Coastline
                      </button>
                    </div>
                  </>
                );
              })()}

              {/* Pins or Mixed Entities Breakdown */}
              {(desc.uniformKind === "world_pin" || desc.uniformKind === null) && (
                <div style={{ fontSize: 10.5, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                  {[
                    riverRefs.length > 0 ? `${riverRefs.length} River${riverRefs.length === 1 ? "" : "s"}` : null,
                    labelRefs.length > 0 ? `${labelRefs.length} Label${labelRefs.length === 1 ? "" : "s"}` : null,
                    trailRefs.length > 0 ? `${trailRefs.length} Trail${trailRefs.length === 1 ? "" : "s"}` : null,
                    regionRefs.length > 0 ? `${regionRefs.length} Region${regionRefs.length === 1 ? "" : "s"}` : null,
                    pinRefs.length > 0 ? `${pinRefs.length} Pin${pinRefs.length === 1 ? "" : "s"}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 3 }}>
                    Drag on canvas to move together · Ctrl+D to duplicate · Del to remove.
                    {desc.uniformKind === null && " Pick a Filter above to bulk-style one entity type at once."}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Marquee Multi-Selection Bulk Controls */}
        {multiSelectedObjects.length > 0 && (
          <div
            style={{
              padding: 8,
              borderRadius: 8,
              background: "rgba(229, 169, 60, 0.1)",
              border: "1px solid rgba(229, 169, 60, 0.42)",
              display: "flex",
              flexDirection: "column",
              gap: 7,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "var(--accent-gold)" }}>
                {multiSelectedObjects.length} Symbols Selected
              </span>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 20, padding: "0 6px", fontSize: 10 }}
                onClick={() => st.setMultiSelectedObjects([])}
              >
                Clear
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              <span style={{ fontSize: 9.5, color: "var(--text-muted)" }}>Rotate &amp; Scale</span>
              <div style={{ display: "inline-flex", gap: 2 }}>
                <button
                  type="button"
                  style={pillBtnStyle(groupRotateMode === "group", "#E5A93C")}
                  onClick={() => st.setGroupRotateMode("group")}
                >
                  Orbit
                </button>
                <button
                  type="button"
                  style={pillBtnStyle(groupRotateMode === "in_place", "#E5A93C")}
                  onClick={() => st.setGroupRotateMode("in_place")}
                >
                  In-Place
                </button>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 3 }}>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: 0, fontSize: 10, justifyContent: "center", gap: 2 }}
                title="Rotate group -15° (Q)"
                onClick={() => st.bulkRotateSelectedObjects(-Math.PI / 12, groupRotateMode, true)}
              >
                <RotateCcw size={10} /> -15°
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: 0, fontSize: 10, justifyContent: "center", gap: 2 }}
                title="Rotate group +15° (E)"
                onClick={() => st.bulkRotateSelectedObjects(Math.PI / 12, groupRotateMode, true)}
              >
                <RotateCw size={10} /> +15°
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: 0, fontSize: 10, justifyContent: "center" }}
                title="Scale group -10% ([)"
                onClick={() => st.bulkScaleSelectedObjects(0.9, true, undefined, true)}
              >
                −10%
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: 0, fontSize: 10, justifyContent: "center" }}
                title="Scale group +10% (])"
                onClick={() => st.bulkScaleSelectedObjects(1.1, true, undefined, true)}
              >
                +10%
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 3 }}>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: 0, fontSize: 10, justifyContent: "center", gap: 3 }}
                onClick={() => st.bulkFlipSelectedObjects("horizontal", true)}
              >
                <FlipHorizontal2 size={10} /> Flip H
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: 0, fontSize: 10, justifyContent: "center", gap: 3 }}
                onClick={() => st.bulkFlipSelectedObjects("vertical", true)}
              >
                <FlipVertical2 size={10} /> Flip V
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: 0, fontSize: 10, justifyContent: "center", gap: 3 }}
                title="Duplicate group (Ctrl+D)"
                onClick={() => st.duplicateSelection()}
              >
                <Copy size={10} /> Dup
              </button>
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {(
                [
                  { id: "normal" as const, label: "Normal" },
                  { id: "multiply" as const, label: "Multiply Ink" },
                  { id: "overlay" as const, label: "Overlay" },
                ]
              ).map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  style={pillBtnStyle(false, "#E5A93C")}
                  onClick={() => st.bulkUpdateSelectedObjects({ blendMode: bm.id }, true)}
                >
                  {bm.label}
                </button>
              ))}
            </div>
            <div className="dc-slider-row">
              <label>Opacity</label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={bulkOpacity}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setBulkOpacity(v);
                  st.bulkUpdateSelectedObjects({ opacity: v }, false);
                }}
              />
              <span>{Math.round(bulkOpacity * 100)}%</span>
            </div>
            <div style={{ display: "flex", gap: 4, alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", gap: 3 }}>
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 22, padding: "0 7px", fontSize: 10 }}
                  title="Nudge Left"
                  onClick={() => st.bulkMoveSelectedObjects(-0.25, 0, true)}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 22, padding: "0 7px", fontSize: 10 }}
                  title="Nudge Up"
                  onClick={() => st.bulkMoveSelectedObjects(0, -0.25, true)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 22, padding: "0 7px", fontSize: 10 }}
                  title="Nudge Down"
                  onClick={() => st.bulkMoveSelectedObjects(0, 0.25, true)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 22, padding: "0 7px", fontSize: 10 }}
                  title="Nudge Right"
                  onClick={() => st.bulkMoveSelectedObjects(0.25, 0, true)}
                >
                  →
                </button>
              </div>
              <button
                type="button"
                className="dc-btn"
                style={{
                  height: 23,
                  padding: "0 8px",
                  fontSize: 10.5,
                  color: "#FCA5A5",
                  borderColor: "rgba(239, 68, 68, 0.45)",
                }}
                onClick={() => st.bulkDeleteSelectedObjects()}
              >
                <Trash2 size={11} /> Delete All
              </button>
            </div>
          </div>
        )}

        {/* Quick Label Search & Jump Navigator */}
        <div
          style={{
            padding: 8,
            borderRadius: 8,
            background: "rgba(18, 22, 32, 0.78)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: "var(--text-secondary)", letterSpacing: "0.05em" }}>
              QUICK LABEL JUMP ({world.labels.length})
            </span>
            {labelSearchQuery && (
              <button
                type="button"
                style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 10 }}
                onClick={() => setLabelSearchQuery("")}
              >
                Clear
              </button>
            )}
          </div>
          <div style={{ position: "relative" }}>
            <Search
              size={11}
              style={{
                position: "absolute",
                left: 8,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
                pointerEvents: "none",
              }}
            />
            <input
              type="text"
              className="dc-input"
              aria-label="Search Map Labels"
              placeholder="Find city, ocean, region, landmark…"
              value={labelSearchQuery}
              onChange={(e) => setLabelSearchQuery(e.target.value)}
              style={{ width: "100%", paddingLeft: 24, height: 26, fontSize: 11 }}
            />
          </div>
          <div
            style={{
              maxHeight: 190,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            {filteredLabels.length === 0 ? (
              <div style={{ fontSize: 10.5, color: "var(--text-muted)", padding: "4px 2px" }}>
                No labels match “{labelSearchQuery}”.
              </div>
            ) : (
              filteredLabels.map((lb) => (
                <button
                  key={lb.id}
                  type="button"
                  onClick={() => {
                    st.setSelection({ kind: "world_label", layerId: "__world__", id: lb.id });
                    jumpToWorldCell(lb.x, lb.y, 165);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 6,
                    padding: "4px 7px",
                    borderRadius: 5,
                    border: "1px solid var(--border-subtle)",
                    background: "rgba(25, 30, 42, 0.7)",
                    color: "var(--text-primary)",
                    fontSize: 11,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {lb.text.replace(/\n/g, " ")}
                  </span>
                  <span
                    style={{
                      fontSize: 9.5,
                      color: "var(--text-muted)",
                      textTransform: "uppercase",
                      flexShrink: 0,
                    }}
                  >
                    {lb.category}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Compact Atlas Summary + Themes Shortcut */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 4,
            fontSize: 10,
            color: "var(--text-muted)",
            textAlign: "center",
          }}
        >
          <div style={{ padding: "5px 4px", borderRadius: 6, background: "rgba(20,24,34,0.65)", border: "1px solid var(--border-subtle)" }}>
            <div style={{ color: "var(--text-primary)", fontWeight: 700 }}>{totalSymbols}</div>
            Symbols
          </div>
          <div style={{ padding: "5px 4px", borderRadius: 6, background: "rgba(20,24,34,0.65)", border: "1px solid var(--border-subtle)" }}>
            <div style={{ color: "var(--text-primary)", fontWeight: 700 }}>{world.rivers.length + world.trails.length}</div>
            Paths
          </div>
          <div style={{ padding: "5px 4px", borderRadius: 6, background: "rgba(20,24,34,0.65)", border: "1px solid var(--border-subtle)" }}>
            <div style={{ color: "var(--text-primary)", fontWeight: 700 }}>{world.regions.length}</div>
            Realms
          </div>
        </div>

        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ width: "100%", justifyContent: "center", fontSize: 11 }}
          onClick={() => st.setActiveTool("world_theme")}
        >
          <Palette size={12} style={{ color: "var(--accent-gold)" }} />
          Open Atlas Themes, Compass &amp; Legend (H)
        </button>
      </div>
    );
  }

  // 2B. Landmass Sculpt & Coastlines (B)
  if (activeTool === "world_land") {
    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Mountain size={13} /> LANDMASS SCULPT &amp; COASTLINES
        </div>

        {/* Raw Image Reference Magic Coastline & Lake Helper */}
        <div
          style={{
            padding: "8px 9px",
            borderRadius: 8,
            background:
              worldLandTraceMode !== "brush"
                ? "rgba(245, 158, 11, 0.12)"
                : "rgba(56, 189, 248, 0.07)",
            border:
              worldLandTraceMode !== "brush"
                ? "1px solid rgba(245, 158, 11, 0.4)"
                : "1px solid rgba(56, 189, 248, 0.22)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#FBBF24", letterSpacing: "0.04em" }}>
              MAGIC COASTLINE &amp; LAKE HELPER
            </span>
            {!doc.referenceOverlay && (
              <button
                type="button"
                className="dc-chip"
                style={{ fontSize: 9.5, padding: "2px 6px", color: "#7DD3FC" }}
                onClick={() => st.toggleReferencePanel(true)}
              >
                Load Ref…
              </button>
            )}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}>
            {(
              [
                { id: "brush" as const, label: "Brush", accent: "#94A3B8" },
                { id: "magic_fill" as const, label: "1-Click Fill", accent: "#F59E0B" },
                { id: "livewire" as const, label: "Livewire", accent: "#22D3EE" },
              ]
            ).map((tm) => (
              <button
                key={tm.id}
                type="button"
                data-testid={`world-land-trace-${tm.id}`}
                disabled={tm.id !== "brush" && !doc.referenceOverlay}
                aria-pressed={worldLandTraceMode === tm.id}
                style={{
                  ...pillBtnStyle(worldLandTraceMode === tm.id, tm.accent),
                  opacity: tm.id !== "brush" && !doc.referenceOverlay ? 0.45 : 1,
                }}
                onClick={() => st.setBrushParams({ worldLandTraceMode: tm.id })}
              >
                {tm.label}
              </button>
            ))}
          </div>

          {worldLandTraceMode !== "brush" && doc.referenceOverlay && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {(
                  [
                    { id: "raise_land" as const, label: "Raise Land", accent: "#F59E0B" },
                    { id: "carve_ocean" as const, label: "Carve Ocean", accent: "#38BDF8" },
                    { id: "stamp_lake" as const, label: "Stamp Lake", accent: "#22D3EE" },
                    { id: "erase_lake" as const, label: "Erase Lake", accent: "#FBBF24" },
                  ]
                ).map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`world-land-magic-action-${act.id}`}
                    aria-pressed={worldLandMagicAction === act.id}
                    style={pillBtnStyle(worldLandMagicAction === act.id, act.accent)}
                    onClick={() => st.setBrushParams({ worldLandMagicAction: act.id })}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
              <div className="dc-slider-row">
                <label>Sensitivity</label>
                <input
                  type="range"
                  min={8}
                  max={38}
                  step={1}
                  value={worldLandMagicTolerance}
                  onChange={(e) =>
                    st.setBrushParams({ worldLandMagicTolerance: Number(e.target.value) })
                  }
                />
                <span>{worldLandMagicTolerance}</span>
              </div>
              <div className="dc-slider-row">
                <label>Edge Feather</label>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={worldLandMagicFeather}
                  onChange={(e) =>
                    st.setBrushParams({ worldLandMagicFeather: Number(e.target.value) })
                  }
                />
                <span>{worldLandMagicFeather}px</span>
              </div>
              <div style={{ fontSize: 10, color: "var(--text-secondary)", lineHeight: 1.35 }}>
                {worldLandTraceMode === "magic_fill"
                  ? "Click inside any island, continent, bay, or lake on the Reference Overlay to auto-fill its shoreline in 1 click (Ctrl+Z undoes)."
                  : "Click points along a painted coastline to snap live edges around bays & islands. Click start point, Double-click, or Enter to commit · Backspace pops last point."}
              </div>
            </>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {(
            [
              { id: "raise" as WorldLandBrushMode, label: "Raise Land", accent: "#F59E0B" },
              { id: "lower" as WorldLandBrushMode, label: "Lower Ocean", accent: "#38BDF8" },
              { id: "smooth" as WorldLandBrushMode, label: "Smooth", accent: "#34D399" },
              { id: "lake_carve" as WorldLandBrushMode, label: "Carve Lake", accent: "#22D3EE" },
              { id: "lake_erase" as WorldLandBrushMode, label: "Fill Lake", accent: "#FBBF24" },
            ]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={worldLandMode === m.id}
              style={pillBtnStyle(worldLandMode === m.id, m.accent)}
              onClick={() => st.setBrushParams({ worldLandMode: m.id })}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="dc-slider-row">
          <label>Brush Radius</label>
          <input
            type="range"
            min={0.15}
            max={8.5}
            step={0.05}
            value={worldLandRadiusCells}
            onChange={(e) => st.setBrushParams({ worldLandRadiusCells: Number(e.target.value) })}
          />
          <span>{worldLandRadiusCells.toFixed(2)}</span>
        </div>

        <div className="dc-slider-row">
          <label>Brush Roughness</label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={worldLandRoughness}
            onChange={(e) => st.setBrushParams({ worldLandRoughness: Number(e.target.value) })}
          />
          <span>{Math.round(worldLandRoughness * 100)}%</span>
        </div>

        <div className="dc-slider-row">
          <label>Strength</label>
          <input
            type="range"
            min={0.15}
            max={1}
            step={0.05}
            value={worldLandStrength}
            onChange={(e) => st.setBrushParams({ worldLandStrength: Number(e.target.value) })}
          />
          <span>{Math.round(worldLandStrength * 100)}%</span>
        </div>

        {/* Live Global Sea Level & Coastline Roughness */}
        <div
          style={{
            borderTop: "1px solid var(--border-subtle)",
            paddingTop: 8,
            display: "flex",
            flexDirection: "column",
            gap: 7,
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.05em" }}>
            LIVE COASTLINE &amp; HEIGHTMAP UTILITIES
          </div>
          <div className="dc-slider-row">
            <label title="Raise or lower global sea level in real time without erasing terrain">Sea Level</label>
            <input
              type="range"
              min={40}
              max={215}
              step={1}
              value={world.seaLevel}
              onChange={(e) => st.updateWorldMeta({ seaLevel: Number(e.target.value) }, false)}
            />
            <span>{world.seaLevel}</span>
          </div>
          <div className="dc-slider-row">
            <label title="Global jaggedness of coastline contour tracing">Coast Detail</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.coastlineRoughness}
              onChange={(e) => st.updateWorldMeta({ coastlineRoughness: Number(e.target.value) }, false)}
            />
            <span>{Math.round(world.coastlineRoughness * 100)}%</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
            <button
              type="button"
              style={pillBtnStyle(false, "#34D399")}
              onClick={() => st.applyWorldLandUtility("smooth_all")}
            >
              Smooth Coasts
            </button>
            <button
              type="button"
              style={pillBtnStyle(false, "#38BDF8")}
              onClick={() =>
                requestConfirm({
                  title: "Invert land and sea?",
                  message: "Swap every ocean and landmass cell across the entire world canvas?",
                  hint: "You can undo this with Ctrl+Z.",
                  confirmLabel: "Invert Land/Sea",
                  tone: "warning",
                  onConfirm: () => useDocumentStore.getState().applyWorldLandUtility("invert"),
                })
              }
            >
              Invert Land/Sea
            </button>
            <button
              type="button"
              style={pillBtnStyle(false, "#60A5FA")}
              onClick={() =>
                requestConfirm({
                  title: "Clear landmass to blank ocean?",
                  message: "Erase all painted continents and islands, leaving an empty ocean canvas?",
                  hint: "You can undo this with Ctrl+Z.",
                  confirmLabel: "Blank Ocean",
                  tone: "warning",
                  onConfirm: () => useDocumentStore.getState().applyWorldLandUtility("clear_ocean"),
                })
              }
            >
              Blank Ocean
            </button>
            <button
              type="button"
              style={pillBtnStyle(false, "#F59E0B")}
              onClick={() =>
                requestConfirm({
                  title: "Fill entire canvas with landmass?",
                  message: "Replace the current coastline and ocean layout with a solid continent?",
                  hint: "You can undo this with Ctrl+Z.",
                  confirmLabel: "Fill Continent",
                  tone: "warning",
                  onConfirm: () => useDocumentStore.getState().applyWorldLandUtility("fill_land"),
                })
              }
            >
              Fill Continent
            </button>
          </div>
        </div>

        <details
          style={{
            borderTop: "1px solid var(--border-subtle)",
            paddingTop: 8,
          }}
        >
          <summary
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              color: "var(--accent-gold)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 5,
              listStyle: "none",
              userSelect: "none",
            }}
          >
            <Sparkles size={12} /> 1-CLICK LANDMASS GENERATOR WIZARD
          </summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 8 }}>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {LANDMASS_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={wizardPreset === p.id}
                style={pillBtnStyle(wizardPreset === p.id)}
                onClick={() => setWizardPreset(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <label style={{ fontSize: 11, color: "var(--text-secondary)" }}>Seed</label>
            <input
              type="number"
              className="dc-input"
              value={wizardSeed}
              onChange={(e) => setWizardSeed(Number(e.target.value) || 1)}
              style={{ flex: 1, height: 26 }}
            />
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 26, padding: "0 8px" }}
              title="Roll Random Seed"
              onClick={() => setWizardSeed(Math.floor(1000 + Math.random() * 89999))}
            >
              <Dices size={13} />
            </button>
          </div>

          <div className="dc-slider-row">
            <label>Water Level</label>
            <input
              type="range"
              min={0.28}
              max={0.68}
              step={0.02}
              value={wizardWater}
              onChange={(e) => setWizardWater(Number(e.target.value))}
            />
            <span>{Math.round(wizardWater * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Fractal Detail</label>
            <input
              type="range"
              min={0.2}
              max={0.95}
              step={0.05}
              value={wizardRoughness}
              onChange={(e) => setWizardRoughness(Number(e.target.value))}
            />
            <span>{Math.round(wizardRoughness * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Octaves</label>
            <input
              type="range"
              min={3}
              max={6}
              step={1}
              value={wizardDetail}
              onChange={(e) => setWizardDetail(Number(e.target.value))}
            />
            <span>{wizardDetail}</span>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--text-secondary)" }}>
            <input
              type="checkbox"
              checked={wizardClearFeatures}
              onChange={(e) => setWizardClearFeatures(e.target.checked)}
            />
            Clear rivers, biomes &amp; symbols on generate
          </label>

          <button
            type="button"
            className="dc-btn dc-btn-primary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() =>
              requestConfirm({
                title: "Generate new landmass?",
                message: wizardClearFeatures
                  ? "This will replace the current continents and clear all rivers, biomes, trails, regions, and symbols."
                  : "This will replace the current continent coastline with a newly generated landmass.",
                hint: "You can undo this with Ctrl+Z.",
                confirmLabel: "Generate Landmass",
                tone: "warning",
                onConfirm: () =>
                  useDocumentStore.getState().regenerateWorldLandmass({
                    preset: wizardPreset,
                    seed: wizardSeed,
                    waterLevel: wizardWater,
                    roughness: wizardRoughness,
                    detail: wizardDetail,
                    clearFeatures: wizardClearFeatures,
                  }),
              })
            }
          >
            <Sparkles size={13} />
            Generate New Landmass
          </button>
          </div>
        </details>
      </div>
    );
  }

  // 2C. Biomes & Oceans (G) + Dedicated Atmosphere & Weather Studio (A)
  if (activeTool === "world_biome") {
    const isAtmo = worldBiomeTarget === "atmosphere";
    const visibleKits = WORLD_BIOME_PALETTE_KITS.filter((k) =>
      isAtmo ? k.targetHint === "atmosphere" : k.targetHint !== "atmosphere",
    );
    const activeKit =
      visibleKits.find((k) => k.id === worldBiomePaletteKit) ?? visibleKits[0] ?? WORLD_BIOME_PALETTE_KITS[0];
    const swatches = activeKit.swatches;
    const isPaint = !worldBiomeEraseMode && !worldBiomeEyedropper && !worldBiomeBlendSmudge;
    const isBlend = worldBiomeBlendSmudge && !worldBiomeEraseMode && !worldBiomeEyedropper;
    const atmoCount = world.biomeStrokes.filter((s) => s.target === "atmosphere").length;
    const groundCount = world.biomeStrokes.length - atmoCount;
    const realmFogLayers = doc.layers.filter(
      (l) => l.levelId === doc.activeLevelId && l.kind === "world_fog",
    );
    const atmoVisible =
      world.atmosphereVisible !== false &&
      (realmFogLayers.length === 0 || realmFogLayers.some((l) => l.visible));
    const showPatternScale =
      !isAtmo &&
      (worldBiomePattern === "stipple" ||
        worldBiomePattern === "cracked_earth" ||
        worldBiomePattern === "dry_brush" ||
        worldBiomePattern === "vellum_mottle");
    const ALL_BRUSH_PATTERNS: Array<{
      id: WorldBiomeBrushPattern;
      label: string;
      accent: string;
    }> = [
      { id: "solid", label: "Watercolor", accent: "#E5A93C" },
      { id: "watercolor_cloud", label: "Cloud Wash", accent: "#34D399" },
      { id: "vellum_mottle", label: "Vellum Mottle", accent: "#38BDF8" },
      { id: "dry_brush", label: "Dry Brush", accent: "#F59E0B" },
      { id: "stipple", label: "Ink Stipple", accent: "#A78BFA" },
      { id: "cracked_earth", label: "Cracked Earth", accent: "#FB923C" },
    ];
    const ATMO_BRUSH_PATTERNS: Array<{
      id: WorldBiomeBrushPattern;
      label: string;
      accent: string;
    }> = [
      { id: "solid", label: "Soft Veil", accent: "#E5A93C" },
      { id: "watercolor_cloud", label: "Cloud Wash", accent: "#7DD3FC" },
      { id: "vellum_mottle", label: "Vellum Mottle", accent: "#38BDF8" },
    ];
    const visiblePatterns = isAtmo ? ATMO_BRUSH_PATTERNS : ALL_BRUSH_PATTERNS;
    const BLEND_MODES: Array<{
      id: WorldBiomeBlendMode;
      label: string;
      accent: string;
    }> = [
      { id: "watercolor", label: "Pigment", accent: "#E5A93C" },
      { id: "color_tint", label: "Color Tint", accent: "#F472B6" },
      { id: "multiply", label: "Multiply", accent: "#A78BFA" },
      { id: "soft_light", label: "Soft Glaze", accent: "#38BDF8" },
      { id: "darken", label: "Darken / Burn", accent: "#FB923C" },
      { id: "lighten", label: "Lighten / Lift", accent: "#FDE047" },
      { id: "opaque", label: "Opaque Lift", accent: "#34D399" },
    ];
    const inlineBehaviorText = worldBiomeEyedropper
      ? "Click map to sample color into brush · Esc exits"
      : isBlend
        ? "Drag across borders to softly feather seams"
        : worldBiomeEraseMode
          ? isAtmo
            ? "Carves overhead Fog / Mist only — land & ocean stay untouched"
            : "Erases painted biome washes back to base paper/ocean"
          : isAtmo
            ? "Overhead layer: drifts above peaks & coasts, beneath labels · Alt+Click samples"
            : worldBiomeTarget === "ocean"
              ? "Ocean-clipped: paints seas & trenches without bleeding onto land · Alt+Click samples"
              : worldBiomeTarget === "both"
                ? "Unclipped ground: washes across both land & ocean · Alt+Click samples"
                : "Land-clipped: never spills into oceans or lakes · Alt+Click samples";
    const inlineAccent = isAtmo
      ? "#7DD3FC"
      : worldBiomeTarget === "ocean"
        ? "#38BDF8"
        : worldBiomeTarget === "both"
          ? "#E5A93C"
          : "#34D399";
    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          {isAtmo ? (
            <>
              <CloudFog size={13} style={{ color: "#7DD3FC" }} /> ATMOSPHERE &amp; WEATHER STUDIO
            </>
          ) : (
            <>
              <Paintbrush size={13} /> BIOMES &amp; OCEANS BRUSH
            </>
          )}
        </div>

        {/* Live Hi-DPI miniature dab swatch preview */}
        {!worldBiomeEraseMode && !worldBiomeEyedropper && (
          <BiomeBrushSwatchPreview
            colorHex={worldBiomeColorHex}
            opacity={worldBiomeOpacity}
            softness={worldBiomeSoftness}
            roughness={worldBiomeRoughness}
            edgeNoise={worldBiomeEdgeNoise}
            pattern={worldBiomePattern}
            patternScale={worldBiomePatternScale}
            blendMode={worldBiomeBlendMode}
            target={worldBiomeTarget}
            landBaseColorHex={world.theme.landBaseColorHex}
            oceanBaseColorHex={world.theme.oceanColorHex}
          />
        )}

        {/* 1. Tool Mode: Paint / Blend / Local Eraser / Sample */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 4 }}>
          <button
            type="button"
            aria-pressed={isPaint}
            style={{ ...pillBtnStyle(isPaint, "#E5A93C"), padding: "0 4px" }}
            onClick={() =>
              st.setBrushParams({
                worldBiomeEraseMode: false,
                worldBiomeEyedropper: false,
                worldBiomeBlendSmudge: false,
              })
            }
          >
            <Paintbrush size={11} /> Paint
          </button>
          <button
            type="button"
            aria-pressed={isBlend}
            style={{ ...pillBtnStyle(isBlend, "#34D399"), padding: "0 4px" }}
            title="Drag across transitions to sample & feather harsh seams cleanly"
            onClick={() =>
              st.setBrushParams({
                worldBiomeBlendSmudge: !worldBiomeBlendSmudge,
                worldBiomeEraseMode: false,
                worldBiomeEyedropper: false,
              })
            }
          >
            <Sparkles size={11} /> Blend
          </button>
          <button
            type="button"
            aria-pressed={worldBiomeEraseMode}
            style={{ ...pillBtnStyle(worldBiomeEraseMode, "#F43F5E"), padding: "0 4px" }}
            onClick={() =>
              st.setBrushParams({
                worldBiomeEraseMode: true,
                worldBiomeEyedropper: false,
                worldBiomeBlendSmudge: false,
              })
            }
          >
            <Eraser size={11} /> Eraser
          </button>
          <button
            type="button"
            aria-pressed={worldBiomeEyedropper}
            style={{ ...pillBtnStyle(worldBiomeEyedropper, "#38BDF8"), padding: "0 4px" }}
            title="Click anywhere on the map to sample its color (or hold Alt+Click)"
            onClick={() =>
              st.setBrushParams({
                worldBiomeEyedropper: !worldBiomeEyedropper,
                worldBiomeEraseMode: false,
                worldBiomeBlendSmudge: false,
              })
            }
          >
            <Pipette size={11} /> Sample
          </button>
        </div>

        {/* 2. Target Layer (G: Land/Ocean/Both) OR Fog Visibility Header (A: Atmosphere) */}
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {!isAtmo && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}>
              {(
                [
                  { id: "land" as WorldBiomePaintTarget, label: "Land", accent: "#34D399" },
                  { id: "ocean" as WorldBiomePaintTarget, label: "Ocean", accent: "#38BDF8" },
                  { id: "both" as WorldBiomePaintTarget, label: "Both", accent: "#E5A93C" },
                ]
              ).map((tgt) => (
                <button
                  key={tgt.id}
                  type="button"
                  aria-pressed={worldBiomeTarget === tgt.id}
                  style={{ ...pillBtnStyle(worldBiomeTarget === tgt.id, tgt.accent), width: "100%" }}
                  onClick={() => st.selectWorldBiomeTarget(tgt.id)}
                >
                  {tgt.label}
                </button>
              ))}
            </div>
          )}

          {isAtmo && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 6,
                padding: "4px 7px",
                borderRadius: 6,
                background: atmoVisible ? "rgba(125, 211, 252, 0.08)" : "rgba(100, 116, 139, 0.12)",
                border: `1px solid ${atmoVisible ? "rgba(125, 211, 252, 0.28)" : "rgba(148, 163, 184, 0.28)"}`,
              }}
            >
              <span style={{ fontSize: 10.5, fontWeight: 600, color: atmoVisible ? "#BAE6FD" : "var(--text-muted)" }}>
                Atmosphere Fog ({atmoCount})
              </span>
              <button
                type="button"
                aria-pressed={atmoVisible}
                title="Toggle overhead Fog / Mist visibility for instant before/after preview"
                style={{
                  ...pillBtnStyle(atmoVisible, "#7DD3FC"),
                  height: 22,
                  padding: "0 8px",
                  fontSize: 10,
                }}
                onClick={() => st.updateWorldMeta({ atmosphereVisible: !atmoVisible }, true)}
              >
                {atmoVisible ? <Eye size={11} /> : <EyeOff size={11} />}
                {atmoVisible ? "Visible" : "Hidden"}
              </button>
            </div>
          )}

          <div
            style={{
              fontSize: 10,
              lineHeight: 1.3,
              padding: "4px 7px",
              borderRadius: 6,
              background: `${inlineAccent}12`,
              border: `1px solid ${inlineAccent}33`,
              color: "var(--text-secondary)",
            }}
          >
            {inlineBehaviorText}
          </div>
        </div>

        {/* 3. Scoped Palette Kits & Swatches (Above the Fold!) */}
        {!worldBiomeEraseMode && !isBlend && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div>
              <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
                {isAtmo ? "ATMOSPHERE KIT" : "PALETTE KIT"}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                {visibleKits.map((kit) => (
                  <button
                    key={kit.id}
                    type="button"
                    aria-pressed={activeKit.id === kit.id}
                    style={{
                      ...pillBtnStyle(
                        activeKit.id === kit.id,
                        kit.targetHint === "atmosphere"
                          ? "#7DD3FC"
                          : kit.targetHint === "ocean"
                            ? "#38BDF8"
                            : "#E5A93C",
                      ),
                      height: 22,
                      padding: "0 7px",
                      fontSize: 10.5,
                    }}
                    onClick={() => st.setBrushParams({ worldBiomePaletteKit: kit.id })}
                  >
                    {kit.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              {swatches.map((sw) => {
                const act = worldBiomeColorHex.toUpperCase() === sw.colorHex.toUpperCase();
                const safeRecPattern =
                  sw.recommendedPattern &&
                  (!isAtmo ||
                    sw.recommendedPattern === "solid" ||
                    sw.recommendedPattern === "watercolor_cloud" ||
                    sw.recommendedPattern === "vellum_mottle")
                    ? sw.recommendedPattern
                    : undefined;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    aria-pressed={act}
                    onClick={() =>
                      st.setBrushParams({
                        worldBiomeColorHex: sw.colorHex,
                        worldBiomeOpacity: sw.opacity,
                        worldBiomeEyedropper: false,
                        ...(safeRecPattern ? { worldBiomePattern: safeRecPattern } : {}),
                        ...(sw.recommendedBlend ? { worldBiomeBlendMode: sw.recommendedBlend } : {}),
                      })
                    }
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "4px 6px",
                      borderRadius: 6,
                      border: `1px solid ${act ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                      background: act ? "rgba(229,169,60,0.16)" : "rgba(20, 24, 34, 0.7)",
                      color: "var(--text-primary)",
                      fontSize: 10.5,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <span
                      style={{
                        width: 13,
                        height: 13,
                        borderRadius: 4,
                        background: sw.colorHex,
                        border: "1px solid rgba(0,0,0,0.35)",
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {sw.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {customSwatches.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {customSwatches.map((sw) => (
                  <div
                    key={sw.id}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      borderRadius: 5,
                      border: `1px solid ${
                        worldBiomeColorHex.toUpperCase() === sw.colorHex.toUpperCase()
                          ? "var(--accent-gold)"
                          : "var(--border-subtle)"
                      }`,
                      background: "rgba(20, 24, 34, 0.8)",
                      overflow: "hidden",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        st.setBrushParams({
                          worldBiomeColorHex: sw.colorHex,
                          worldBiomeOpacity: sw.opacity,
                          worldBiomeEraseMode: false,
                          worldBiomeEyedropper: false,
                        })
                      }
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "3px 6px",
                        background: "transparent",
                        border: "none",
                        color: "var(--text-primary)",
                        fontSize: 10,
                        cursor: "pointer",
                      }}
                    >
                      <span
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: 3,
                          background: sw.colorHex,
                          border: "1px solid rgba(0,0,0,0.35)",
                        }}
                      />
                      {sw.label}
                    </button>
                    <button
                      type="button"
                      title="Delete saved swatch"
                      onClick={() =>
                        requestConfirm({
                          title: `Delete biome swatch "${sw.label}"?`,
                          message: "Permanently remove this saved custom biome swatch?",
                          hint: "This cannot be undone.",
                          confirmLabel: "Delete Swatch",
                          tone: "danger",
                          onConfirm: () => setCustomSwatches(deleteCustomBiomeSwatch(sw.id)),
                        })
                      }
                      style={{
                        padding: "2px 4px",
                        background: "transparent",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                      }}
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                <span>Custom Wash</span>
                <input
                  type="color"
                  value={worldBiomeColorHex}
                  onChange={(e) => st.setBrushParams({ worldBiomeColorHex: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ height: 22, padding: "0 7px", fontSize: 10 }}
                onClick={() => {
                  const name = window.prompt("Save Biome Swatch as:", `Swatch ${customSwatches.length + 1}`);
                  if (!name?.trim()) return;
                  const saved = saveCustomBiomeSwatch({
                    id: `csw-${Date.now()}`,
                    label: name.trim().slice(0, 18),
                    colorHex: worldBiomeColorHex,
                    opacity: worldBiomeOpacity,
                  });
                  setCustomSwatches(saved);
                  st.pushToast(`Saved custom swatch "${name.trim()}"`, "success");
                }}
              >
                <Plus size={11} /> Save Swatch
              </button>
            </div>
          </div>
        )}

        {/* 4. Core Brush Sliders (Always Above the Fold!) */}
        <div className="dc-slider-row">
          <label>{worldBiomeEraseMode ? "Eraser Radius" : "Brush Radius"}</label>
          <input
            type="range"
            min={0.5}
            max={10}
            step={0.2}
            value={worldBiomeRadiusCells}
            onChange={(e) => st.setBrushParams({ worldBiomeRadiusCells: Number(e.target.value) })}
          />
          <span>{worldBiomeRadiusCells.toFixed(1)}</span>
        </div>

        {!worldBiomeEraseMode && (
          <>
            <div className="dc-slider-row">
              <label>{isAtmo ? "Mist Density" : "Wash Opacity"}</label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={worldBiomeOpacity}
                onChange={(e) => st.setBrushParams({ worldBiomeOpacity: Number(e.target.value) })}
              />
              <span>{Math.round(worldBiomeOpacity * 100)}%</span>
            </div>

            <div className="dc-slider-row">
              <label>Feather Softness</label>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={worldBiomeSoftness}
                onChange={(e) => st.setBrushParams({ worldBiomeSoftness: Number(e.target.value) })}
              />
              <span>{Math.round(worldBiomeSoftness * 100)}%</span>
            </div>
          </>
        )}

        {/* 5. Compact Texture & Blend (Context-Filtered for Fog / Mist vs Ground) */}
        {!worldBiomeEraseMode && !isBlend && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              paddingTop: 6,
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <div>
              <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
                {isAtmo ? "MIST STYLE" : "BRUSH TEXTURE"}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                {visiblePatterns.map((bp) => (
                  <button
                    key={bp.id}
                    type="button"
                    aria-pressed={worldBiomePattern === bp.id}
                    style={{
                      ...pillBtnStyle(worldBiomePattern === bp.id, bp.accent),
                      height: 22,
                      padding: "0 7px",
                      fontSize: 10.5,
                    }}
                    onClick={() =>
                      st.setBrushParams({
                        worldBiomePattern: bp.id,
                        ...(bp.id === "cracked_earth" ? { worldBiomeBlendMode: "multiply" } : {}),
                      })
                    }
                  >
                    {bp.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
                {isAtmo ? "ATMOSPHERE BLEND" : "PIGMENT BLEND"}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
                {BLEND_MODES.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    aria-pressed={worldBiomeBlendMode === bm.id}
                    style={{
                      ...pillBtnStyle(worldBiomeBlendMode === bm.id, bm.accent),
                      height: 22,
                      padding: "0 6px",
                      fontSize: 10.5,
                    }}
                    onClick={() => st.setBrushParams({ worldBiomeBlendMode: bm.id })}
                  >
                    {bm.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="dc-slider-row">
              <label>Brush Roughness</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={worldBiomeRoughness}
                onChange={(e) => st.setBrushParams({ worldBiomeRoughness: Number(e.target.value) })}
              />
              <span>{Math.round(worldBiomeRoughness * 100)}%</span>
            </div>

            <div className="dc-slider-row">
              <label>Edge Breakup</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={worldBiomeEdgeNoise}
                onChange={(e) => st.setBrushParams({ worldBiomeEdgeNoise: Number(e.target.value) })}
              />
              <span>{Math.round(worldBiomeEdgeNoise * 100)}%</span>
            </div>

            {showPatternScale && (
              <div className="dc-slider-row">
                <label>Pattern Scale</label>
                <input
                  type="range"
                  min={0.35}
                  max={2.2}
                  step={0.05}
                  value={worldBiomePatternScale}
                  onChange={(e) => st.setBrushParams({ worldBiomePatternScale: Number(e.target.value) })}
                />
                <span>{Math.round(worldBiomePatternScale * 100)}%</span>
              </div>
            )}
          </div>
        )}

        {isAtmo && (
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{
              width: "100%",
              justifyContent: "center",
              fontSize: 10.5,
              borderColor: "rgba(125, 211, 252, 0.35)",
              color: "#BAE6FD",
            }}
            title="Switch to Symbols (S) on the Overhead layer filtered to hand-inked cloud & mist assets"
            onClick={() => {
              st.setBrushParams({ worldSymbolTargetBand: "overhead", stampEraseMode: false });
              const vs = useVaultStore.getState();
              vs.setActiveCategory("symbol");
              vs.setSearchQuery("cloud");
              st.setActiveTool("stamp");
              st.pushToast("Switched to Overhead Cloud & Mist Stamps (S)", "info");
            }}
          >
            <Stamp size={11} /> Stamp Overhead Clouds &amp; Mist (S)
          </button>
        )}

        {!isAtmo && world.biomeRasterB64 && (
          <div
            style={{
              padding: 7,
              borderRadius: 7,
              background: "rgba(52, 211, 153, 0.08)",
              border: "1px solid rgba(52, 211, 153, 0.28)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 10.5, fontWeight: 700, color: "#6EE7B7" }}>
                Imported Ground Watercolor
              </span>
              <button
                type="button"
                style={pillBtnStyle(world.biomeRasterVisible !== false, "#34D399")}
                onClick={() =>
                  st.updateWorldMeta(
                    { biomeRasterVisible: world.biomeRasterVisible === false },
                    true,
                  )
                }
              >
                {world.biomeRasterVisible !== false ? <Eye size={11} /> : <EyeOff size={11} />}
                {world.biomeRasterVisible !== false ? "Visible" : "Hidden"}
              </button>
            </div>
            <div className="dc-slider-row">
              <label>Raster Opacity</label>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={world.biomeRasterOpacity ?? 0.94}
                {...scrubSliderProps(true)}
                onChange={(e) =>
                  st.updateWorldMeta({ biomeRasterOpacity: Number(e.target.value) }, false)
                }
              />
              <span>{Math.round((world.biomeRasterOpacity ?? 0.94) * 100)}%</span>
            </div>
          </div>
        )}

        {/* 6. Footer: Undo + Safe Target-Scoped Clear */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ justifyContent: "center", fontSize: 10.5 }}
            onClick={() => st.undoLastWorldBiomeStroke()}
            disabled={world.biomeStrokes.length === 0}
          >
            <Undo2 size={11} /> Undo Stroke
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ justifyContent: "center", fontSize: 10.5 }}
            onClick={() => {
              if (isAtmo) {
                if (atmoCount === 0) return;
                requestConfirm({
                  title: "Clear overhead Fog / Mist?",
                  message: `Remove all ${atmoCount} overhead Fog / Mist stroke${atmoCount === 1 ? "" : "s"}? Land and ocean biome washes stay untouched.`,
                  hint: "You can undo this with Ctrl+Z.",
                  confirmLabel: "Clear Fog",
                  tone: "warning",
                  onConfirm: () => useDocumentStore.getState().clearWorldBiomes("atmosphere"),
                });
              } else {
                if (groundCount === 0) return;
                requestConfirm({
                  title: "Clear ground & ocean biome washes?",
                  message: `Remove all ${groundCount} land/ocean biome stroke${groundCount === 1 ? "" : "s"}? Overhead Fog / Mist veils stay untouched.`,
                  hint: "You can undo this with Ctrl+Z.",
                  confirmLabel: "Clear Biomes",
                  tone: "warning",
                  onConfirm: () => useDocumentStore.getState().clearWorldBiomes("ground"),
                });
              }
            }}
            disabled={isAtmo ? atmoCount === 0 : groundCount === 0}
          >
            <Trash2 size={11} /> {isAtmo ? `Clear Fog (${atmoCount})` : `Clear Biomes (${groundCount})`}
          </button>
        </div>
      </div>
    );
  }

  // 2D. Meandering River Studio (R)
  if (activeTool === "world_river") {
    const RIVER_PRESETS: Array<{
      id: string;
      label: string;
      start: number;
      end: number;
      meander: number;
      fadeRatio: number;
    }> = [
      { id: "brook", label: "Brook", start: 0.02, end: 0.08, meander: 0.35, fadeRatio: 0.18 },
      { id: "river", label: "River", start: 0.03, end: 0.18, meander: 0.45, fadeRatio: 0.22 },
      { id: "great", label: "Great River", start: 0.05, end: 0.36, meander: 0.55, fadeRatio: 0.26 },
      { id: "delta", label: "Estuary Delta", start: 0.06, end: 0.68, meander: 0.65, fadeRatio: 0.34 },
    ];
    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        <div className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Waves size={13} /> MEANDERING RIVER STUDIO
        </div>

        {/* Reference Overlay Magic Trace River Wand */}
        <div
          style={{
            padding: "8px 9px",
            borderRadius: 8,
            background:
              worldRiverTraceMode !== "manual"
                ? "rgba(34, 211, 238, 0.12)"
                : "rgba(56, 189, 248, 0.07)",
            border:
              worldRiverTraceMode !== "manual"
                ? "1px solid rgba(34, 211, 238, 0.42)"
                : "1px solid rgba(56, 189, 248, 0.22)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#22D3EE", letterSpacing: "0.04em" }}>
              MAGIC TRACE RIVER WAND
            </span>
            {!doc.referenceOverlay && (
              <button
                type="button"
                className="dc-chip"
                style={{ fontSize: 9.5, padding: "2px 6px", color: "#7DD3FC" }}
                onClick={() => st.toggleReferencePanel(true)}
              >
                Load Ref…
              </button>
            )}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}>
            {(
              [
                { id: "manual" as const, label: "Manual", accent: "#94A3B8" },
                { id: "magic_2click" as const, label: "2-Click Trace", accent: "#22D3EE" },
                { id: "magic_1click" as const, label: "1-Click Auto", accent: "#38BDF8" },
              ]
            ).map((rm) => (
              <button
                key={rm.id}
                type="button"
                data-testid={`world-river-trace-${rm.id}`}
                disabled={rm.id !== "manual" && !doc.referenceOverlay}
                aria-pressed={worldRiverTraceMode === rm.id}
                style={{
                  ...pillBtnStyle(worldRiverTraceMode === rm.id, rm.accent),
                  opacity: rm.id !== "manual" && !doc.referenceOverlay ? 0.45 : 1,
                }}
                onClick={() => st.setBrushParams({ worldRiverTraceMode: rm.id })}
              >
                {rm.label}
              </button>
            ))}
          </div>
          {worldRiverTraceMode !== "manual" && doc.referenceOverlay && (
            <>
              <div className="dc-slider-row">
                <label>Water Match</label>
                <input
                  type="range"
                  min={8}
                  max={36}
                  step={1}
                  value={worldRiverMagicTolerance}
                  onChange={(e) =>
                    st.setBrushParams({ worldRiverMagicTolerance: Number(e.target.value) })
                  }
                />
                <span>{worldRiverMagicTolerance}</span>
              </div>
              <div style={{ fontSize: 10, color: "var(--text-secondary)", lineHeight: 1.35 }}>
                {worldRiverTraceMode === "magic_2click"
                  ? "Click Spring → optional mid bends → Double-click or press Enter at Mouth. Automatically follows rivers and bridges labels/trees!"
                  : "Click directly on any painted river channel on the Reference Overlay to auto-trace it in one click."}
              </div>
            </>
          )}
        </div>

        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
          Click from mountain spring downstream into a bay, lake, or larger river. Double-click or press Enter to commit.
        </div>
        <div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>RIVER PRESETS</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {RIVER_PRESETS.map((rp) => {
              const act =
                Math.abs(worldRiverStartWidth - rp.start) < 0.006 &&
                Math.abs(worldRiverEndWidth - rp.end) < 0.025;
              return (
                <button
                  key={rp.id}
                  type="button"
                  aria-pressed={act}
                  style={pillBtnStyle(act, "#38BDF8")}
                  onClick={() =>
                    st.setBrushParams({
                      worldRiverStartWidth: rp.start,
                      worldRiverEndWidth: rp.end,
                      worldRiverMeander: rp.meander,
                      worldRiverMouthFadeRatio: rp.fadeRatio,
                      worldRiverFadeSource: true,
                      worldRiverFadeMouth: true,
                    })
                  }
                >
                  {rp.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="dc-slider-row">
          <label>Spring Width</label>
          <input
            type="range"
            min={0.02}
            max={0.45}
            step={0.01}
            value={worldRiverStartWidth}
            onChange={(e) => st.setBrushParams({ worldRiverStartWidth: Number(e.target.value) })}
          />
          <span>{worldRiverStartWidth.toFixed(2)}</span>
        </div>
        <div className="dc-slider-row">
          <label>Mouth Width</label>
          <input
            type="range"
            min={0.08}
            max={1.4}
            step={0.02}
            value={worldRiverEndWidth}
            onChange={(e) => st.setBrushParams({ worldRiverEndWidth: Number(e.target.value) })}
          />
          <span>{worldRiverEndWidth.toFixed(2)}</span>
        </div>
        <div className="dc-slider-row">
          <label>Meander</label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={worldRiverMeander}
            onChange={(e) => st.setBrushParams({ worldRiverMeander: Number(e.target.value) })}
          />
          <span>{Math.round(worldRiverMeander * 100)}%</span>
        </div>
        <div className="dc-slider-row">
          <label>Wiggle Scale</label>
          <input
            type="range"
            min={0.4}
            max={2.2}
            step={0.1}
            value={worldRiverMeanderScale}
            onChange={(e) => st.setBrushParams({ worldRiverMeanderScale: Number(e.target.value) })}
          />
          <span>{worldRiverMeanderScale.toFixed(1)}×</span>
        </div>
        {worldRiverFadeMouth && (
          <div className="dc-slider-row">
            <label>Mouth Fade</label>
            <input
              type="range"
              min={0.05}
              max={0.5}
              step={0.02}
              value={worldRiverMouthFadeRatio}
              onChange={(e) => st.setBrushParams({ worldRiverMouthFadeRatio: Number(e.target.value) })}
            />
            <span>{Math.round(worldRiverMouthFadeRatio * 100)}%</span>
          </div>
        )}
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
            Water
            <input
              type="color"
              value={worldRiverColorHex || world.theme.freshwaterColorHex}
              onChange={(e) => st.setBrushParams({ worldRiverColorHex: e.target.value })}
            />
          </label>
          <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
            Bank Ink
            <input
              type="color"
              value={worldRiverBankColorHex || world.theme.freshwaterRimHex}
              onChange={(e) => st.setBrushParams({ worldRiverBankColorHex: e.target.value })}
            />
          </label>
          {(worldRiverColorHex || worldRiverBankColorHex) && (
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 22, padding: "0 7px", fontSize: 10 }}
              onClick={() => st.setBrushParams({ worldRiverColorHex: "", worldRiverBankColorHex: "" })}
            >
              Theme Default
            </button>
          )}
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <button
            type="button"
            style={pillBtnStyle(worldRiverFadeSource, "#34D399")}
            onClick={() => st.setBrushParams({ worldRiverFadeSource: !worldRiverFadeSource })}
          >
            Fade Source: {worldRiverFadeSource ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            style={pillBtnStyle(worldRiverFadeMouth, "#34D399")}
            onClick={() => st.setBrushParams({ worldRiverFadeMouth: !worldRiverFadeMouth })}
          >
            Fade Mouth: {worldRiverFadeMouth ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            style={pillBtnStyle(worldRiverClipToLand, "#38BDF8")}
            onClick={() => st.setBrushParams({ worldRiverClipToLand: !worldRiverClipToLand })}
          >
            Clip Coast: {worldRiverClipToLand ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            style={pillBtnStyle(worldRiverCurved, "#38BDF8")}
            onClick={() => st.setBrushParams({ worldRiverCurved: !worldRiverCurved })}
          >
            Spline: {worldRiverCurved ? "ON" : "OFF"}
          </button>
        </div>
      </div>
    );
  }

  // 2E. Trails, Roads & Sea Lanes (P)
  if (activeTool === "world_trail") {
    const ROUTE_PRESETS: Array<{
      id: string;
      label: string;
      style: WorldTrailStyle;
      width: number;
      dashScale: number;
      colorHex: string;
      outlineColorHex?: string;
      opacity: number;
    }> = [
      {
        id: "footpath",
        label: "Footpath",
        style: "dotted",
        width: 0.035,
        dashScale: 0.75,
        colorHex: world.theme.defaultTrailColorHex || "#4A3624",
        opacity: 0.84,
      },
      {
        id: "kingdom_road",
        label: "Kingdom Road",
        style: "dashed",
        width: 0.05,
        dashScale: 0.95,
        colorHex: world.theme.defaultTrailColorHex || "#3B291A",
        opacity: 0.88,
      },
      {
        id: "imperial_highway",
        label: "Imperial Highway",
        style: "double_road",
        width: 0.12,
        dashScale: 1.0,
        colorHex: "#3E2A1A",
        outlineColorHex: world.theme.landBaseColorHex || "#EFE4CA",
        opacity: 0.92,
      },
      {
        id: "sea_lane",
        label: "Sea Lane",
        style: "sea_lane",
        width: 0.06,
        dashScale: 1.1,
        colorHex: "#2E5470",
        opacity: 0.78,
      },
      {
        id: "realm_border",
        label: "Realm Border",
        style: "border",
        width: 0.09,
        dashScale: 1.0,
        colorHex: "#7A2E26",
        opacity: 0.86,
      },
    ];
    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        <div className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Route size={13} /> TRAILS, ROADS &amp; SEA LANES
        </div>
        <RouteSwatchPreview
          style={worldTrailStyle}
          widthCells={worldTrailWidth}
          dashScale={worldTrailDashScale}
          opacity={worldTrailOpacity}
          colorHex={worldTrailColorHex}
          outlineColorHex={worldTrailOutlineColorHex}
          curved={worldTrailCurved}
          parchmentHex={world.theme.landBaseColorHex || "#EFE4CA"}
          corridorHighlight={worldTrailCorridorHighlight}
          corridorHighlightColorHex={worldTrailCorridorHighlightColorHex}
          corridorHighlightOpacity={worldTrailCorridorHighlightOpacity}
          corridorHighlightWidth={worldTrailCorridorHighlightWidth}
          corridorHighlightSoftness={worldTrailCorridorHighlightSoftness}
        />
        <div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>ROUTE PRESETS</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {ROUTE_PRESETS.map((rp) => {
              const act =
                worldTrailStyle === rp.style &&
                Math.abs(worldTrailWidth - rp.width) < 0.015;
              return (
                <button
                  key={rp.id}
                  type="button"
                  aria-pressed={act}
                  style={pillBtnStyle(act, "#34D399")}
                  onClick={() =>
                    st.setBrushParams({
                      worldTrailStyle: rp.style,
                      worldTrailWidth: rp.width,
                      worldTrailDashScale: rp.dashScale,
                      worldTrailColorHex: rp.colorHex,
                      ...(rp.outlineColorHex ? { worldTrailOutlineColorHex: rp.outlineColorHex } : {}),
                      worldTrailOpacity: rp.opacity,
                      worldTrailCorridorHighlightClipToLand: rp.style !== "sea_lane",
                    })
                  }
                >
                  {rp.label}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>LINE STYLE</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {TRAIL_STYLES.map((ts) => (
              <button
                key={ts.id}
                type="button"
                aria-pressed={worldTrailStyle === ts.id}
                style={pillBtnStyle(worldTrailStyle === ts.id)}
                onClick={() =>
                  st.setBrushParams({
                    worldTrailStyle: ts.id,
                    worldTrailCorridorHighlightClipToLand: ts.id !== "sea_lane",
                  })
                }
              >
                {ts.label}
              </button>
            ))}
          </div>
        </div>
        <div className="dc-slider-row">
          <label>Line Width</label>
          <input
            type="range"
            min={0.03}
            max={0.4}
            step={0.01}
            value={worldTrailWidth}
            onChange={(e) => st.setBrushParams({ worldTrailWidth: Number(e.target.value) })}
          />
          <span>{worldTrailWidth.toFixed(2)}</span>
        </div>
        <div className="dc-slider-row">
          <label>Dash Scale</label>
          <input
            type="range"
            min={0.5}
            max={2.2}
            step={0.1}
            value={worldTrailDashScale}
            onChange={(e) => st.setBrushParams({ worldTrailDashScale: Number(e.target.value) })}
          />
          <span>{worldTrailDashScale.toFixed(1)}×</span>
        </div>
        <div className="dc-slider-row">
          <label>Opacity</label>
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={worldTrailOpacity}
            onChange={(e) => st.setBrushParams({ worldTrailOpacity: Number(e.target.value) })}
          />
          <span>{Math.round(worldTrailOpacity * 100)}%</span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
            Ink
            <input
              type="color"
              value={worldTrailColorHex}
              onChange={(e) => st.setBrushParams({ worldTrailColorHex: e.target.value })}
            />
          </label>
          <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
            Road Casing
            <input
              type="color"
              value={worldTrailOutlineColorHex}
              onChange={(e) => st.setBrushParams({ worldTrailOutlineColorHex: e.target.value })}
            />
          </label>
          <button
            type="button"
            style={pillBtnStyle(worldTrailCurved)}
            onClick={() => st.setBrushParams({ worldTrailCurved: !worldTrailCurved })}
          >
            Curved Spline
          </button>
        </div>
        {/* Reusable Road Corridor Highlight controls */}
        <div
          style={{
            borderRadius: 6,
            padding: "6px 7px",
            background: "rgba(229, 169, 60, 0.06)",
            border: "1px solid rgba(229, 169, 60, 0.22)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
            <button
              type="button"
              aria-pressed={worldTrailCorridorHighlight}
              style={pillBtnStyle(worldTrailCorridorHighlight, "#F59E0B")}
              onClick={() =>
                st.setBrushParams({ worldTrailCorridorHighlight: !worldTrailCorridorHighlight })
              }
            >
              ✦ Corridor Glow: {worldTrailCorridorHighlight ? "ON" : "OFF"}
            </button>
            {worldTrailCorridorHighlight && (
              <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 4 }}>
                Tint
                <input
                  type="color"
                  value={worldTrailCorridorHighlightColorHex}
                  onChange={(e) =>
                    st.setBrushParams({ worldTrailCorridorHighlightColorHex: e.target.value })
                  }
                />
              </label>
            )}
          </div>
          {worldTrailCorridorHighlight && (
            <>
              <div className="dc-slider-row">
                <label>Glow Strength</label>
                <input
                  type="range"
                  min={0.1}
                  max={0.85}
                  step={0.02}
                  value={worldTrailCorridorHighlightOpacity}
                  onChange={(e) =>
                    st.setBrushParams({ worldTrailCorridorHighlightOpacity: Number(e.target.value) })
                  }
                />
                <span>{Math.round(worldTrailCorridorHighlightOpacity * 100)}%</span>
              </div>
              <div className="dc-slider-row">
                <label>Corridor Width</label>
                <input
                  type="range"
                  min={0.18}
                  max={1.2}
                  step={0.02}
                  value={worldTrailCorridorHighlightWidth}
                  onChange={(e) =>
                    st.setBrushParams({ worldTrailCorridorHighlightWidth: Number(e.target.value) })
                  }
                />
                <span>{worldTrailCorridorHighlightWidth.toFixed(2)}</span>
              </div>
              <div className="dc-slider-row">
                <label>Softness</label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={worldTrailCorridorHighlightSoftness}
                  onChange={(e) =>
                    st.setBrushParams({ worldTrailCorridorHighlightSoftness: Number(e.target.value) })
                  }
                />
                <span>{Math.round(worldTrailCorridorHighlightSoftness * 100)}%</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <button
                  type="button"
                  aria-pressed={worldTrailCorridorHighlightClipToLand}
                  style={pillBtnStyle(worldTrailCorridorHighlightClipToLand, "#38BDF8")}
                  onClick={() =>
                    st.setBrushParams({
                      worldTrailCorridorHighlightClipToLand: !worldTrailCorridorHighlightClipToLand,
                    })
                  }
                  title="Mask corridor highlight strictly to landmasses so coastal roads never bleed into ocean water"
                >
                  Clip to Land: {worldTrailCorridorHighlightClipToLand ? "ON" : "OFF"}
                </button>
              </div>
            </>
          )}
        </div>
        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ width: "100%", justifyContent: "center", fontSize: 10.5 }}
          onClick={() =>
            appendTrailToLegend(
              TRAIL_STYLES.find((x) => x.id === worldTrailStyle)?.label ?? "Travel Route",
              worldTrailStyle,
              worldTrailColorHex,
              worldTrailDashScale,
            )
          }
        >
          <List size={12} /> Add Style to Travel Legend
        </button>
      </div>
    );
  }

  // 2F. Political Regions & Realms (K)
  if (activeTool === "world_region") {
    const politicalVisible = world.politicalOverlayVisible !== false;
    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <span className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Flag size={13} /> POLITICAL REGIONS
          </span>
          <button
            type="button"
            style={pillBtnStyle(politicalVisible, "#34D399")}
            title="Show or hide all political borders and fills on the map"
            onClick={() => st.updateWorldMeta({ politicalOverlayVisible: !politicalVisible }, true)}
          >
            {politicalVisible ? <Eye size={11} /> : <EyeOff size={11} />}
            {politicalVisible ? "View ON" : "Hidden"}
          </button>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <input
            type="text"
            className="dc-input"
            aria-label="New Realm Name"
            value={worldRegionName}
            onChange={(e) => st.setBrushParams({ worldRegionName: e.target.value })}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            title="Roll Kingdom Name"
            style={{ padding: "0 8px" }}
            onClick={() =>
              st.setBrushParams({
                worldRegionName: generateWorldName(worldNameCulture, Math.floor(Math.random() * 99999)),
              })
            }
          >
            <Dices size={13} />
          </button>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
            Fill
            <input
              type="color"
              value={worldRegionFillHex}
              onChange={(e) => st.setBrushParams({ worldRegionFillHex: e.target.value })}
            />
          </label>
          <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
            Border
            <input
              type="color"
              value={worldRegionBorderHex}
              onChange={(e) => st.setBrushParams({ worldRegionBorderHex: e.target.value })}
            />
          </label>
        </div>
        <div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>FILL PATTERN</div>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {REGION_FILL_PATTERNS.map((fp) => (
              <button
                key={fp.id}
                type="button"
                style={pillBtnStyle(worldRegionFillPattern === fp.id, "#A78BFA")}
                onClick={() => st.setBrushParams({ worldRegionFillPattern: fp.id })}
              >
                {fp.label}
              </button>
            ))}
          </div>
        </div>
        <div className="dc-slider-row">
          <label>Fill Opacity</label>
          <input
            type="range"
            min={0.05}
            max={0.65}
            step={0.02}
            value={worldRegionFillOpacity}
            onChange={(e) => st.setBrushParams({ worldRegionFillOpacity: Number(e.target.value) })}
          />
          <span>{Math.round(worldRegionFillOpacity * 100)}%</span>
        </div>
        <div className="dc-slider-row">
          <label>Border Width</label>
          <input
            type="range"
            min={0.8}
            max={5}
            step={0.2}
            value={worldRegionBorderWidth}
            onChange={(e) => st.setBrushParams({ worldRegionBorderWidth: Number(e.target.value) })}
          />
          <span>{worldRegionBorderWidth.toFixed(1)}px</span>
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {(["solid", "dashed", "dotted"] as const).map((bs) => (
            <button
              key={bs}
              type="button"
              style={pillBtnStyle(worldRegionBorderStyle === bs)}
              onClick={() => st.setBrushParams({ worldRegionBorderStyle: bs })}
            >
              {bs.charAt(0).toUpperCase() + bs.slice(1)}
            </button>
          ))}
          <button
            type="button"
            style={pillBtnStyle(worldRegionCurved, "#38BDF8")}
            onClick={() => st.setBrushParams({ worldRegionCurved: !worldRegionCurved })}
          >
            Curved Border
          </button>
          <button
            type="button"
            style={pillBtnStyle(worldRegionClipToLand, "#34D399")}
            onClick={() => st.setBrushParams({ worldRegionClipToLand: !worldRegionClipToLand })}
          >
            Clip Coast
          </button>
        </div>
        {world.regions.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 2 }}>
            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
              REALMS ON MAP ({world.regions.length})
            </div>
            {world.regions.map((rg) => (
              <div
                key={rg.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 4,
                  padding: "4px 7px",
                  borderRadius: 6,
                  background: "rgba(22,26,36,0.7)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    st.setSelection({ kind: "world_region", layerId: "__world__", id: rg.id });
                    if (rg.polygon.length > 0) {
                      const cx = rg.polygon.reduce((s, p) => s + p.x, 0) / rg.polygon.length;
                      const cy = rg.polygon.reduce((s, p) => s + p.y, 0) / rg.polygon.length;
                      jumpToWorldCell(cx, cy, 130);
                    }
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    background: "none",
                    border: "none",
                    color: "var(--text-primary)",
                    fontSize: 11,
                    cursor: "pointer",
                    flex: 1,
                    textAlign: "left",
                  }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 3,
                      background: rg.fillColorHex,
                      border: `1.5px solid ${rg.borderColorHex}`,
                    }}
                  />
                  {rg.name}
                </button>
                <button
                  type="button"
                  className="dc-mini-icon-btn"
                  title="Spawn centered label for this realm"
                  onClick={() => st.spawnRealmLabel(rg.id)}
                >
                  <Type size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 2G. Labels & Fantasy Name Generator v2 (T)
  if (activeTool === "world_label") {
    const resolvedToolThemeFont =
      worldLabelCategory === "continent" ||
      worldLabelCategory === "banner" ||
      worldLabelCategory === "ocean" ||
      worldLabelCategory === "region"
        ? world.theme.fontFamilyDisplay
        : world.theme.fontFamilyBody;
    const effectiveAutoPlace = resolveAutoPlaceType(worldLabelCategory);
    const effectiveAutoLabel =
      WORLD_NAME_PLACE_TYPES.find((p) => p.id === effectiveAutoPlace)?.label ?? "Town / Village";
    const isCurrentPinned = pinnedNames.some(
      (n) => n.toLowerCase() === worldLabelText.trim().toLowerCase(),
    );

    const openNewCustomListEditor = () => {
      setEditingCustomListId(null);
      setDraftListLabel("My Realm Conlang");
      setDraftListPrefixes("Ael, Vor, Thal, Cor, Kael, Sol, Mir, Drak");
      setDraftListMiddles("a, e, o, en, or, ia");
      setDraftListSuffixes("haven, hold, spire, vale, dor, wick, keep, reach");
      setDraftListTitles("Port , Fort , New , Old ");
      setCustomListEditorOpen(true);
    };

    const openEditCustomList = (list: CustomNameList) => {
      setEditingCustomListId(list.id);
      setDraftListLabel(list.label);
      setDraftListPrefixes(list.prefixes.join(", "));
      setDraftListMiddles(list.middles.join(", "));
      setDraftListSuffixes(list.suffixes.join(", "));
      setDraftListTitles(list.titles.join(", "));
      setCustomListEditorOpen(true);
    };

    const saveDraftCustomList = () => {
      const label = draftListLabel.trim();
      const splitTokens = (raw: string) =>
        raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      const splitTitles = (raw: string) =>
        raw
          .split(",")
          .map((s) => s.replace(/^\s+/, ""))
          .filter((s) => s.trim().length > 0)
          .map((s) => (s.endsWith(" ") || s.endsWith("-") ? s : `${s} `));
      const prefixes = splitTokens(draftListPrefixes);
      const suffixes = splitTokens(draftListSuffixes);
      if (!label || (prefixes.length === 0 && suffixes.length === 0)) {
        st.pushToast("Enter a list name and at least one prefix or suffix.", "warning");
        return;
      }
      const nextList: CustomNameList = {
        id: editingCustomListId ?? `cnl-${Date.now()}`,
        label,
        prefixes,
        middles: splitTokens(draftListMiddles),
        suffixes,
        titles: splitTitles(draftListTitles),
      };
      const updated = saveCustomNameList(nextList);
      setCustomNameLists(updated);
      st.setBrushParams({ worldNameCustomListId: nextList.id });
      setNameBatchSeed((s) => s + 13);
      setCustomListEditorOpen(false);
      st.pushToast(`Saved custom naming list "${label}"`, "success");
    };

    const cultureSelectValue = activeCustomNameList ? `custom:${activeCustomNameList.id}` : worldNameCulture;

    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        <div className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Type size={13} /> LABELS &amp; FANTASY NAME GENERATOR
        </div>

        {/* Unified 1-Click Typography Style Presets (Built-in + User Custom) */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ fontSize: 10, color: "var(--text-muted)" }}>STYLE PRESETS</span>
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 20, padding: "0 6px", fontSize: 9.5, gap: 3 }}
              title="Save current label typography as a reusable preset"
              onClick={() => {
                const name = window.prompt("Save label style preset as:", `${worldLabelCategory} Style`);
                if (!name?.trim()) return;
                const next = saveCustomLabelPreset({
                  id: `lbl-preset-${Date.now()}`,
                  label: name.trim(),
                  category: worldLabelCategory,
                  fontRole: "display",
                  fontFamily: worldLabelFontFamily || resolvedToolThemeFont,
                  fontSizePx: worldLabelFontSize,
                  bold: worldLabelBold,
                  italic: worldLabelItalic,
                  uppercase: worldLabelUppercase,
                  colorHex: worldLabelColorHex || world.theme.labelColorHex,
                  outlineColorHex: worldLabelOutlineColorHex || world.theme.labelOutlineHex,
                  outlineWidth: worldLabelOutlineWidth,
                  haloBlur: worldLabelHaloBlur,
                  letterSpacing: worldLabelLetterSpacing,
                  lineHeight: worldLabelLineHeight,
                  opacity: worldLabelOpacity,
                  boxStyle: worldLabelBoxStyle,
                  shadowColorHex: worldLabelShadowEnabled ? worldLabelShadowColorHex : undefined,
                  isCustom: true,
                });
                setCustomLabelPresets(next);
                st.pushToast(`Saved custom label preset "${name.trim()}"`, "success");
              }}
            >
              <Save size={10} /> Save
            </button>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {allLabelPresets.map((preset) => {
              const isAct =
                worldLabelCategory === preset.category &&
                Math.abs(worldLabelFontSize - preset.fontSizePx) < 0.6 &&
                worldLabelBoxStyle === preset.boxStyle;
              return (
                <div key={preset.id} style={{ display: "inline-flex", alignItems: "center" }}>
                  <button
                    type="button"
                    aria-pressed={isAct}
                    style={pillBtnStyle(isAct, preset.isCustom ? "#34D399" : "#E5A93C")}
                    onClick={() => {
                      const p = resolveLabelPresetPatch(preset);
                      st.setBrushParams({
                        worldLabelCategory: p.category,
                        worldLabelFontFamily: preset.fontFamily !== undefined ? preset.fontFamily : "",
                        worldLabelFontSize: p.fontSizePx,
                        worldLabelBold: p.bold,
                        worldLabelItalic: p.italic,
                        worldLabelUppercase: p.uppercase,
                        worldLabelColorHex: p.colorHex,
                        worldLabelOutlineColorHex: p.outlineColorHex,
                        worldLabelOutlineWidth: p.outlineWidth,
                        worldLabelHaloBlur: p.haloBlur,
                        worldLabelLetterSpacing: p.letterSpacing,
                        ...(p.lineHeight !== undefined ? { worldLabelLineHeight: p.lineHeight } : {}),
                        ...(p.opacity !== undefined ? { worldLabelOpacity: p.opacity } : {}),
                        worldLabelBoxStyle: p.boxStyle,
                        worldLabelShadowEnabled: Boolean(p.shadowColorHex),
                        worldLabelShadowColorHex: p.shadowColorHex ?? "rgba(0,0,0,0.45)",
                      });
                    }}
                  >
                    {preset.label}
                  </button>
                  {preset.isCustom && (
                    <button
                      type="button"
                      aria-label={`Delete preset ${preset.label}`}
                      title={`Delete preset "${preset.label}"`}
                      onClick={() => {
                        setCustomLabelPresets(deleteCustomLabelPreset(preset.id));
                        st.pushToast(`Removed custom preset "${preset.label}"`, "info");
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        padding: "0 2px",
                        display: "inline-flex",
                      }}
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Exact Canvas Typography Preview */}
        <LabelSwatchPreview
          text={worldLabelText}
          category={worldLabelCategory}
          fontFamily={worldLabelFontFamily}
          fontSizePx={worldLabelFontSize}
          bold={worldLabelBold}
          italic={worldLabelItalic}
          uppercase={worldLabelUppercase}
          letterSpacing={worldLabelLetterSpacing}
          lineHeight={worldLabelLineHeight}
          colorHex={worldLabelColorHex}
          outlineColorHex={worldLabelOutlineColorHex}
          outlineWidth={worldLabelOutlineWidth}
          haloBlur={worldLabelHaloBlur}
          opacity={worldLabelOpacity}
          curveBend={worldLabelCurveBend}
          rotationDeg={worldLabelRotationDeg}
          boxStyle={worldLabelBoxStyle}
          shadowColorHex={worldLabelShadowEnabled ? worldLabelShadowColorHex : undefined}
          world={world}
        />

        {/* Active Label Text + Pin */}
        <div style={{ display: "flex", gap: 5, alignItems: "flex-start" }}>
          <textarea
            rows={2}
            className="dc-input"
            aria-label="Active Label Text"
            placeholder="Type or click a generated name below… (Enter for multi-line)"
            value={worldLabelText}
            onChange={(e) => st.setBrushParams({ worldLabelText: e.target.value })}
            style={{ flex: 1, minHeight: 40, padding: "5px 7px", resize: "vertical", fontFamily: "inherit" }}
          />
          <button
            type="button"
            className="dc-mini-icon-btn"
            title={isCurrentPinned ? "Unpin current name from shortlist" : "Pin current name to shortlist"}
            aria-label={isCurrentPinned ? "Unpin current name" : "Pin current name"}
            style={{
              height: 28,
              width: 28,
              color: isCurrentPinned ? "#FBBF24" : "var(--text-secondary)",
              borderColor: isCurrentPinned ? "rgba(251,191,36,0.55)" : "var(--border-subtle)",
            }}
            onClick={() => setPinnedNames(togglePinnedWorldName(worldLabelText))}
          >
            <Star size={12} fill={isCurrentPinned ? "#FBBF24" : "none"} />
          </button>
        </div>

        {/* 14-Culture × 8-Place-Type Procedural Fantasy Name Generator v2 (Compact Expandable Bar) */}
        <div
          style={{
            padding: 7,
            borderRadius: 8,
            background: "rgba(18, 22, 32, 0.8)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <select
              aria-label="Name Generator Culture"
              className="dc-input"
              value={cultureSelectValue}
              onChange={(e) => {
                const v = e.target.value;
                if (v.startsWith("custom:")) {
                  st.setBrushParams({ worldNameCustomListId: v.slice(7) });
                } else {
                  st.setBrushParams({
                    worldNameCustomListId: "",
                    worldNameCulture: v as WorldNameCultureId,
                  });
                }
              }}
              style={{ flex: 1, height: 25, fontSize: 10.5 }}
            >
              <optgroup label="Built-In Cultures (14)">
                {WORLD_NAME_CULTURES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
              {customNameLists.length > 0 && (
                <optgroup label="Custom Conlang Lists">
                  {customNameLists.map((cl) => (
                    <option key={cl.id} value={`custom:${cl.id}`}>
                      ★ {cl.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <button
              type="button"
              className="dc-btn dc-btn-primary"
              style={{ height: 25, padding: "0 8px", fontSize: 10.5, gap: 4, flexShrink: 0 }}
              onClick={() => {
                setNameBatchSeed((s) => s + 17);
                setNameGenExpanded(true);
              }}
            >
              <Dices size={12} />
              Roll 6
            </button>
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              aria-expanded={nameGenExpanded}
              title={nameGenExpanded ? "Collapse Name Generator" : "Expand Name Generator chips & shortlist"}
              style={{ height: 25, width: 25, padding: 0, justifyContent: "center", flexShrink: 0 }}
              onClick={() => setNameGenExpanded((v) => !v)}
            >
              {nameGenExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>

          {nameGenExpanded && (
            <>
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <select
              aria-label="Name Generator Place Type"
              className="dc-input"
              disabled={Boolean(activeCustomNameList)}
              value={worldNamePlaceType}
              onChange={(e) =>
                st.setBrushParams({ worldNamePlaceType: e.target.value as WorldNamePlaceType })
              }
              style={{ flex: 1, height: 24, fontSize: 10.5 }}
            >
              {WORLD_NAME_PLACE_TYPES.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.id === "auto" ? `Auto (${effectiveAutoLabel})` : pt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={worldNameAutoRoll}
              title="Rapid-fire labeling: automatically roll the next unique name after every click on the map"
              style={{
                ...pillBtnStyle(worldNameAutoRoll, "#34D399"),
                height: 24,
                fontSize: 10,
                padding: "0 7px",
                whiteSpace: "nowrap",
              }}
              onClick={() => st.setBrushParams({ worldNameAutoRoll: !worldNameAutoRoll })}
            >
              Auto-Roll
            </button>
            <button
              type="button"
              aria-expanded={customListEditorOpen}
              title="Create or edit your own custom campaign word lists"
              style={{
                ...pillBtnStyle(customListEditorOpen, "#A78BFA"),
                height: 24,
                fontSize: 10,
                padding: "0 6px",
              }}
              onClick={() => {
                if (customListEditorOpen) {
                  setCustomListEditorOpen(false);
                } else if (activeCustomNameList) {
                  openEditCustomList(activeCustomNameList);
                } else {
                  openNewCustomListEditor();
                }
              }}
            >
              <Plus size={11} />
            </button>
          </div>

          {/* 6 Deduplicated Name Chips with Inline Shortlist Pin */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {generatedNames.map((nm) => {
              const pinned = pinnedNames.some((p) => p.toLowerCase() === nm.toLowerCase());
              const active = worldLabelText === nm;
              return (
                <div
                  key={nm}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    borderRadius: 5,
                    border: `1px solid ${active ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                    background: active ? "rgba(229,169,60,0.22)" : "rgba(28,33,46,0.72)",
                    overflow: "hidden",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => st.setBrushParams({ worldLabelText: nm })}
                    style={{
                      padding: "3px 6px",
                      border: "none",
                      background: "transparent",
                      color: "var(--text-primary)",
                      fontSize: 10.5,
                      cursor: "pointer",
                    }}
                  >
                    {nm}
                  </button>
                  <button
                    type="button"
                    aria-label={pinned ? `Unpin ${nm}` : `Pin ${nm}`}
                    title={pinned ? "Remove from shortlist" : "Pin to shortlist"}
                    onClick={() => setPinnedNames(togglePinnedWorldName(nm))}
                    style={{
                      padding: "3px 4px 3px 2px",
                      border: "none",
                      background: "transparent",
                      color: pinned ? "#FBBF24" : "var(--text-muted)",
                      cursor: "pointer",
                      display: "inline-flex",
                    }}
                  >
                    <Star size={10} fill={pinned ? "#FBBF24" : "none"} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Pinned Shortlist */}
          {pinnedNames.length > 0 && (
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: 5 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 4,
                }}
              >
                <span style={{ fontSize: 9.5, color: "#FBBF24", fontWeight: 700 }}>
                  ★ SHORTLIST ({pinnedNames.length})
                </span>
                <button
                  type="button"
                  onClick={() => setPinnedNames(clearPinnedWorldNames())}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--text-muted)",
                    fontSize: 9.5,
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  Clear
                </button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                {pinnedNames.map((nm) => (
                  <div
                    key={nm}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      borderRadius: 5,
                      border: `1px solid ${worldLabelText === nm ? "#FBBF24" : "rgba(251,191,36,0.35)"}`,
                      background: worldLabelText === nm ? "rgba(251,191,36,0.22)" : "rgba(251,191,36,0.08)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => st.setBrushParams({ worldLabelText: nm })}
                      style={{
                        padding: "2px 6px",
                        border: "none",
                        background: "transparent",
                        color: "#FEF3C7",
                        fontSize: 10,
                        cursor: "pointer",
                      }}
                    >
                      {nm}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove pinned name ${nm}`}
                      onClick={() => setPinnedNames(togglePinnedWorldName(nm))}
                      style={{
                        padding: "2px 4px 2px 1px",
                        border: "none",
                        background: "transparent",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        display: "inline-flex",
                      }}
                    >
                      <X size={9.5} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Custom Conlang Word List Editor */}
          {customListEditorOpen && (
            <div
              style={{
                borderTop: "1px solid rgba(167,139,250,0.3)",
                paddingTop: 6,
                display: "flex",
                flexDirection: "column",
                gap: 5,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: "#C4B5FD" }}>
                  {editingCustomListId ? "EDIT CUSTOM CONLANG LIST" : "NEW CUSTOM CONLANG LIST"}
                </span>
                <button
                  type="button"
                  onClick={openNewCustomListEditor}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--text-secondary)",
                    fontSize: 9.5,
                    cursor: "pointer",
                  }}
                >
                  + New
                </button>
              </div>
              <input
                type="text"
                className="dc-input"
                aria-label="Custom List Name"
                placeholder="List Name (e.g. Sunspire Conlang)"
                value={draftListLabel}
                onChange={(e) => setDraftListLabel(e.target.value)}
                style={{ height: 24, fontSize: 10.5 }}
              />
              <input
                type="text"
                className="dc-input"
                aria-label="Custom Prefixes"
                placeholder="Prefixes (comma-separated: Sol, Vael, Khaz…)"
                value={draftListPrefixes}
                onChange={(e) => setDraftListPrefixes(e.target.value)}
                style={{ height: 24, fontSize: 10.5 }}
              />
              <input
                type="text"
                className="dc-input"
                aria-label="Custom Middles"
                placeholder="Optional Middles (a, e, or, al-…)"
                value={draftListMiddles}
                onChange={(e) => setDraftListMiddles(e.target.value)}
                style={{ height: 24, fontSize: 10.5 }}
              />
              <input
                type="text"
                className="dc-input"
                aria-label="Custom Suffixes"
                placeholder="Suffixes (hold, spire, vale, port…)"
                value={draftListSuffixes}
                onChange={(e) => setDraftListSuffixes(e.target.value)}
                style={{ height: 24, fontSize: 10.5 }}
              />
              <input
                type="text"
                className="dc-input"
                aria-label="Custom Titles"
                placeholder="Optional Titles (Port, Fort, New…)"
                value={draftListTitles}
                onChange={(e) => setDraftListTitles(e.target.value)}
                style={{ height: 24, fontSize: 10.5 }}
              />
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  type="button"
                  className="dc-btn dc-btn-primary"
                  style={{ flex: 1, height: 24, fontSize: 10.5, justifyContent: "center" }}
                  onClick={saveDraftCustomList}
                >
                  Save List
                </button>
                {editingCustomListId && (
                  <button
                    type="button"
                    className="dc-btn dc-btn-ghost"
                    style={{ height: 24, fontSize: 10, color: "#F87171" }}
                    onClick={() => {
                      setCustomNameLists(deleteCustomNameList(editingCustomListId));
                      if (worldNameCustomListId === editingCustomListId) {
                        st.setBrushParams({ worldNameCustomListId: "" });
                      }
                      setCustomListEditorOpen(false);
                      st.pushToast("Deleted custom naming list", "info");
                    }}
                  >
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 24, fontSize: 10 }}
                  onClick={() => setCustomListEditorOpen(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
            </>
          )}
        </div>

        {/* Visual Cartography Font Picker + Custom Font Importer */}
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <label style={{ fontSize: 10.5, color: "var(--text-secondary)", whiteSpace: "nowrap" }}>Font</label>
          <VisualFontPicker
            ariaLabel="New Label Font Family"
            value={worldLabelFontFamily}
            allowThemeDefault={true}
            themeDefaultStack={resolvedToolThemeFont}
            sampleText={worldLabelText}
            onChange={(nextStack) => st.setBrushParams({ worldLabelFontFamily: nextStack })}
          />
        </div>

        {/* Core Typography Sliders */}
        <div className="dc-slider-row">
          <label>Font Size</label>
          <input
            type="range"
            min={4}
            max={72}
            step={0.5}
            value={worldLabelFontSize}
            onChange={(e) => st.setBrushParams({ worldLabelFontSize: Number(e.target.value) })}
          />
          <span>{worldLabelFontSize}px</span>
        </div>

        <div className="dc-slider-row">
          <label>Arc Curve Bend</label>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.04}
            value={worldLabelCurveBend}
            onChange={(e) => st.setBrushParams({ worldLabelCurveBend: Number(e.target.value) })}
          />
          <span>{Math.round(worldLabelCurveBend * 100)}%</span>
        </div>

        <div className="dc-slider-row">
          <label>Rotation</label>
          <input
            type="range"
            min={-90}
            max={90}
            step={1}
            value={worldLabelRotationDeg}
            onChange={(e) => st.setBrushParams({ worldLabelRotationDeg: Number(e.target.value) })}
          />
          <span>{worldLabelRotationDeg}°</span>
        </div>

        {/* Fine-Tuning Sliders */}
        <details>
          <summary
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              color: "var(--text-secondary)",
              cursor: "pointer",
              userSelect: "none",
            }}
          >
            Halo, Spacing &amp; Fine-Tuning
          </summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 7, paddingTop: 7 }}>
            <div className="dc-slider-row">
              <label>Spacing</label>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={worldLabelLetterSpacing}
                onChange={(e) => st.setBrushParams({ worldLabelLetterSpacing: Number(e.target.value) })}
              />
              <span>{worldLabelLetterSpacing.toFixed(1)}</span>
            </div>

            <div className="dc-slider-row">
              <label>Halo Outline</label>
              <input
                type="range"
                min={0}
                max={6}
                step={0.2}
                value={worldLabelOutlineWidth}
                onChange={(e) => st.setBrushParams({ worldLabelOutlineWidth: Number(e.target.value) })}
              />
              <span>{worldLabelOutlineWidth.toFixed(1)}px</span>
            </div>

            <div className="dc-slider-row">
              <label>Halo Glow</label>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={worldLabelHaloBlur}
                onChange={(e) => st.setBrushParams({ worldLabelHaloBlur: Number(e.target.value) })}
              />
              <span>{worldLabelHaloBlur.toFixed(1)}px</span>
            </div>

            <div className="dc-slider-row">
              <label>Opacity</label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={worldLabelOpacity}
                onChange={(e) => st.setBrushParams({ worldLabelOpacity: Number(e.target.value) })}
              />
              <span>{Math.round(worldLabelOpacity * 100)}%</span>
            </div>

            <div className="dc-slider-row">
              <label>Line Height</label>
              <input
                type="range"
                min={0.85}
                max={1.8}
                step={0.05}
                value={worldLabelLineHeight}
                onChange={(e) => st.setBrushParams({ worldLabelLineHeight: Number(e.target.value) })}
              />
              <span>{worldLabelLineHeight.toFixed(2)}</span>
            </div>
          </div>
        </details>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
            Ink
            <input
              type="color"
              value={toHex6(worldLabelColorHex || world.theme.labelColorHex, "#1E160E")}
              onChange={(e) => st.setBrushParams({ worldLabelColorHex: e.target.value })}
            />
          </label>
          <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
            Halo
            <input
              type="color"
              value={toHex6(worldLabelOutlineColorHex || world.theme.labelOutlineHex, "#EFE2C4")}
              onChange={(e) => st.setBrushParams({ worldLabelOutlineColorHex: e.target.value })}
            />
          </label>
          {worldLabelShadowEnabled && (
            <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
              Shadow
              <input
                type="color"
                value={toHex6(worldLabelShadowColorHex, "#000000")}
                onChange={(e) => st.setBrushParams({ worldLabelShadowColorHex: e.target.value })}
              />
            </label>
          )}
          {(worldLabelColorHex || worldLabelOutlineColorHex) && (
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 22, padding: "0 7px", fontSize: 10 }}
              onClick={() => st.setBrushParams({ worldLabelColorHex: "", worldLabelOutlineColorHex: "" })}
            >
              Theme Colors
            </button>
          )}
        </div>

        <div>
          <div style={{ fontSize: 10.5, color: "var(--text-muted)", marginBottom: 4 }}>SCROLL / CARTOUCHE BOX</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {BOX_STYLES.map((b) => (
              <button
                key={b.id}
                type="button"
                style={pillBtnStyle(worldLabelBoxStyle === b.id)}
                onClick={() => st.setBrushParams({ worldLabelBoxStyle: b.id })}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <button
            type="button"
            style={pillBtnStyle(worldLabelBold)}
            onClick={() => st.setBrushParams({ worldLabelBold: !worldLabelBold })}
          >
            Bold
          </button>
          <button
            type="button"
            style={pillBtnStyle(worldLabelItalic)}
            onClick={() => st.setBrushParams({ worldLabelItalic: !worldLabelItalic })}
          >
            Italic
          </button>
          <button
            type="button"
            style={pillBtnStyle(worldLabelUppercase)}
            onClick={() => st.setBrushParams({ worldLabelUppercase: !worldLabelUppercase })}
          >
            UPPER
          </button>
          <button
            type="button"
            style={pillBtnStyle(worldLabelShadowEnabled, "#A78BFA")}
            onClick={() => st.setBrushParams({ worldLabelShadowEnabled: !worldLabelShadowEnabled })}
          >
            Shadow
          </button>
          <button
            type="button"
            style={pillBtnStyle(worldLabelDmOnly, "#F43F5E")}
            onClick={() => st.setBrushParams({ worldLabelDmOnly: !worldLabelDmOnly })}
          >
            DM-Only
          </button>
        </div>
      </div>
    );
  }

  // 2H. Detail / Sub-Region Crop & Linked Battlemap Pin (C)
  if (activeTool === "world_crop") {
    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        <div className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Crop size={13} /> DETAIL CROP &amp; LINKED PINS
        </div>

        {/* Clean 2-Tab Mode Switcher: Detail Region Crop | Linked Battlemap Pin */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
          <button
            type="button"
            aria-pressed={!worldPinPlaceMode}
            style={pillBtnStyle(!worldPinPlaceMode, "#38BDF8")}
            onClick={() => st.setBrushParams({ worldPinPlaceMode: false })}
          >
            <Crop size={11} /> Detail Crop
          </button>
          <button
            type="button"
            aria-pressed={worldPinPlaceMode}
            style={pillBtnStyle(worldPinPlaceMode, "#E5A93C")}
            onClick={() => st.setBrushParams({ worldPinPlaceMode: true })}
          >
            <MapPin size={11} /> Battlemap Pin
          </button>
        </div>

        <div
          style={{
            fontSize: 10.5,
            color: "var(--text-secondary)",
            lineHeight: 1.35,
            padding: "5px 7px",
            borderRadius: 6,
            background: worldPinPlaceMode ? "rgba(229,169,60,0.09)" : "rgba(56,189,248,0.09)",
            border: `1px solid ${worldPinPlaceMode ? "rgba(229,169,60,0.3)" : "rgba(56,189,248,0.3)"}`,
          }}
        >
          {worldPinPlaceMode
            ? "Click anywhere on the continent to drop a Linked Battlemap Pin at that exact spot."
            : "Drag a rectangle on the map to choose: New Regional Atlas, New City / Local Map, New Linked Battlemap, Link Existing Map, or Undoable In-Place Crop."}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <label style={{ fontSize: 10, color: "var(--text-muted)" }}>
            {worldPinPlaceMode ? "BATTLEMAP PIN TITLE" : "DETAIL ATLAS TITLE"}
          </label>
          <input
            type="text"
            className="dc-input"
            aria-label="Detail Map Title"
            placeholder={worldPinPlaceMode ? `${doc.meta.title} — Encounter` : `${doc.meta.title} — Region`}
            value={worldCropTitle}
            onChange={(e) => st.setBrushParams({ worldCropTitle: e.target.value })}
          />
        </div>

        {!worldPinPlaceMode ? (
          <div
            style={{
              padding: 8,
              borderRadius: 7,
              background: "rgba(20, 24, 34, 0.72)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.05em" }}>
              COPY INTO DETAIL MAP
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={worldCropCopySymbols}
                  onChange={(e) => st.setBrushParams({ worldCropCopySymbols: e.target.checked })}
                />
                Symbols
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={worldCropCopyLabels}
                  onChange={(e) => st.setBrushParams({ worldCropCopyLabels: e.target.checked })}
                />
                Labels
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={worldCropCopyBiomes}
                  onChange={(e) => st.setBrushParams({ worldCropCopyBiomes: e.target.checked })}
                />
                Biome Paint
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={worldCropCopyVectors}
                  onChange={(e) => st.setBrushParams({ worldCropCopyVectors: e.target.checked })}
                />
                Rivers &amp; Roads
              </label>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ width: "100%", justifyContent: "center", fontSize: 11 }}
            onClick={() =>
              st.createLinkedBattlemapFromWorld(
                { x: doc.canvas.widthCells * 0.5, y: doc.canvas.heightCells * 0.5 },
                worldCropTitle.trim() || `${doc.meta.title} Encounter`,
              )
            }
          >
            <MapPin size={12} /> Quick-Drop Battlemap Pin at Center
          </button>
        )}

        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ width: "100%", justifyContent: "center", fontSize: 11, color: "#7DD3FC" }}
          onClick={() => st.setResizeMapModalOpen(true)}
        >
          <Maximize2 size={12} /> Expand / Resize World Canvas Margins
        </button>

        {world.subMapPins.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 2 }}>
            <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
              LINKED SUB-MAPS ({world.subMapPins.length})
            </div>
            {world.subMapPins.map((pin) => (
              <button
                key={pin.id}
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ justifyContent: "space-between", fontSize: 11 }}
                onClick={() => {
                  if (pin.targetDocId && st.documents.some((d) => d.id === pin.targetDocId)) {
                    st.switchDocument(pin.targetDocId);
                  } else if (pin.targetKind === "battlemap") {
                    st.switchToBattlemapMode();
                  }
                }}
              >
                <span>{pin.label}</span>
                <span style={{ fontSize: 10, color: pin.colorHex || "var(--accent-gold)" }}>
                  {pin.targetKind === "battlemap"
                    ? "Battlemap →"
                    : pin.targetKind === "world_city"
                      ? "City →"
                      : "Region →"}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 2I. Dedicated Overland Travel Ruler Calculator (M)
  if (activeTool === "measure") {
    let routeCells = 0;
    for (let i = 1; i < worldMeasureWaypoints.length; i++) {
      routeCells += Math.hypot(
        worldMeasureWaypoints[i].x - worldMeasureWaypoints[i - 1].x,
        worldMeasureWaypoints[i].y - worldMeasureWaypoints[i - 1].y,
      );
    }
    const breakdown = computeOverlandTravelBreakdown(routeCells, world.overlays);
    const activeTerrainMod = world.overlays.travelTerrainMod ?? 1.0;

    return (
      <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Ruler size={13} /> OVERLAND TRAVEL RULER
        </div>

        <div style={{ fontSize: 10.5, color: "var(--text-muted)", lineHeight: 1.4 }}>
          Click to drop <strong>multi-waypoint route legs</strong>, drag for quick straight-line measurement, or <strong>Shift+Click any existing Trail</strong> to calculate its travel times!
        </div>

        {/* Live Breakdown Card */}
        <div
          style={{
            padding: 9,
            borderRadius: 8,
            background: "rgba(18, 22, 32, 0.85)",
            border: `1px solid ${routeCells > 0 ? "rgba(56, 189, 248, 0.45)" : "var(--border-subtle)"}`,
            display: "flex",
            flexDirection: "column",
            gap: 7,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <span style={{ fontSize: 15, fontWeight: 800, color: "#7DD3FC", fontFamily: "var(--font-mono)" }}>
              {world.overlays.scaleBar.unit === "km"
                ? `${breakdown.km.toFixed(0)} km`
                : world.overlays.scaleBar.unit === "leagues"
                  ? `${breakdown.leagues.toFixed(1)} lgs`
                  : `${breakdown.miles.toFixed(0)} mi`}
            </span>
            <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
              {routeCells.toFixed(1)} cells · {worldMeasureWaypoints.length} pts
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
            {breakdown.modes.map((m) => {
              const isAct = world.overlays.travelMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => st.updateWorldOverlays({ travelMode: m.id }, true)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "4px 7px",
                    borderRadius: 6,
                    border: `1px solid ${isAct ? "#38BDF8CC" : "var(--border-subtle)"}`,
                    background: isAct ? "rgba(56, 189, 248, 0.16)" : "rgba(25, 30, 42, 0.65)",
                    color: isAct ? "#F8FAFC" : "var(--text-secondary)",
                    fontSize: 10.5,
                    cursor: "pointer",
                  }}
                >
                  <span>{m.label}</span>
                  <strong style={{ fontFamily: "var(--font-mono)", color: isAct ? "#7DD3FC" : "var(--text-primary)" }}>
                    {routeCells > 0 ? m.formatted : `${m.mpd} m/d`}
                  </strong>
                </button>
              );
            })}
          </div>

          {worldMeasureWaypoints.length > 0 && (
            <div style={{ display: "flex", gap: 5, marginTop: 2 }}>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                style={{ flex: 1, justifyContent: "center", fontSize: 10.5 }}
                onClick={() => st.setBrushParams({ worldMeasureWaypoints: [] })}
              >
                Clear Route
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-primary"
                style={{ flex: 1, justifyContent: "center", fontSize: 10.5 }}
                disabled={worldMeasureWaypoints.length < 2}
                onClick={() => st.convertMeasurePointsToWorldTrail(worldMeasureWaypoints)}
              >
                <Route size={11} /> Save as Trail
              </button>
            </div>
          )}
        </div>

        {/* Scale & Custom Speed Calibration */}
        <div className="dc-slider-row">
          <label>Miles / Cell</label>
          <input
            type="range"
            min={1}
            max={250}
            step={1}
            value={world.overlays.scaleBar.milesPerCell}
            onChange={(e) =>
              st.updateWorldOverlays({ scaleBar: { milesPerCell: Number(e.target.value) } }, false)
            }
          />
          <span>{world.overlays.scaleBar.milesPerCell} mi</span>
        </div>

        <div style={{ display: "flex", gap: 4 }}>
          {(["miles", "km", "leagues"] as const).map((u) => (
            <button
              key={u}
              type="button"
              style={{ ...pillBtnStyle(world.overlays.scaleBar.unit === u), flex: 1 }}
              onClick={() => st.updateWorldOverlays({ scaleBar: { unit: u } }, true)}
            >
              {u}
            </button>
          ))}
        </div>

        {world.overlays.travelMode === "custom" && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <label style={{ fontSize: 11, color: "var(--text-secondary)" }}>Custom Speed (mi/day)</label>
            <input
              type="number"
              className="dc-input"
              min={1}
              max={2000}
              value={world.overlays.travelCustomMilesPerDay ?? 30}
              onChange={(e) =>
                st.updateWorldOverlays(
                  { travelCustomMilesPerDay: Math.max(1, Number(e.target.value) || 30) },
                  false,
                )
              }
              style={{ width: 82, height: 26, fontSize: 11 }}
            />
          </div>
        )}

        <div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
            TERRAIN PACE MODIFIER (LAND TRAVEL)
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
            {TERRAIN_PACE_MODS.map((tm) => (
              <button
                key={tm.value}
                type="button"
                style={pillBtnStyle(Math.abs(activeTerrainMod - tm.value) < 0.02, "#34D399")}
                onClick={() => st.updateWorldOverlays({ travelTerrainMod: tm.value }, true)}
              >
                {tm.label}
              </button>
            ))}
          </div>
        </div>

        {/* Overland Hex / Square / Lat-Lon Grid Quick Controls */}
        <div
          style={{
            borderTop: "1px solid var(--border-subtle)",
            paddingTop: 8,
            display: "flex",
            flexDirection: "column",
            gap: 7,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, color: "var(--text-muted)" }}>
            <Grid3x3 size={11} /> OVERLAND HEX / LAT-LON GRID
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {GRID_STYLES.map((gs) => (
              <button
                key={gs.id}
                type="button"
                style={pillBtnStyle(world.overlays.grid.style === gs.id)}
                onClick={() => st.updateWorldOverlays({ grid: { style: gs.id } }, true)}
              >
                {gs.label}
              </button>
            ))}
          </div>
          {world.overlays.grid.style !== "none" && (
            <>
              <div className="dc-slider-row">
                <label>Grid Size</label>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.25}
                  value={world.overlays.grid.cellSizeCells}
                  onChange={(e) =>
                    st.updateWorldOverlays({ grid: { cellSizeCells: Number(e.target.value) } }, false)
                  }
                />
                <span>{world.overlays.grid.cellSizeCells.toFixed(1)}</span>
              </div>
              <div className="dc-slider-row">
                <label>Grid Opacity</label>
                <input
                  type="range"
                  min={0.05}
                  max={0.8}
                  step={0.05}
                  value={world.overlays.grid.opacity}
                  onChange={(e) =>
                    st.updateWorldOverlays({ grid: { opacity: Number(e.target.value) } }, false)
                  }
                />
                <span>{Math.round(world.overlays.grid.opacity * 100)}%</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                  Grid Color
                  <input
                    type="color"
                    value={world.overlays.grid.colorHex}
                    onChange={(e) =>
                      st.updateWorldOverlays({ grid: { colorHex: e.target.value } }, false)
                    }
                  />
                </label>
                <button
                  type="button"
                  style={pillBtnStyle(world.overlays.grid.showCoords, "#34D399")}
                  onClick={() =>
                    st.updateWorldOverlays({ grid: { showCoords: !world.overlays.grid.showCoords } }, true)
                  }
                >
                  Coords (0101): {world.overlays.grid.showCoords ? "ON" : "OFF"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. Atlas Themes, Coastlines, Compass, Scale Bar, Travel Legend & Frame (H)
  // =========================================================================
  const allThemes = [...WORLD_THEMES, ...customThemes];
  const customThemeIds = new Set(customThemes.map((t) => t.id));
  const legendEntries = world.overlays.legend?.entries ?? [];

  const updateLegendEntries = (next: WorldLegendEntry[], record = true) => {
    st.updateWorldOverlays({ legend: { entries: next } }, record);
  };

  return (
    <div className="dc-panel-section" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span className="dc-section-title" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Palette size={13} /> ATLAS THEMES &amp; CARTOGRAPHY
        </span>
        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ height: 22, padding: "0 7px", fontSize: 10.5, gap: 4 }}
          title="Save current customized theme preset"
          onClick={() => {
            const name = window.prompt("Save custom Atlas Theme as:", `${world.theme.shortLabel} Custom`);
            if (!name?.trim()) return;
            const saved: WorldThemeConfig = {
              ...structuredClone(world.theme),
              id: `custom-${Date.now()}`,
              name: name.trim(),
              shortLabel: name.trim().slice(0, 14),
            };
            saveCustomWorldTheme(saved);
            setCustomThemes(loadCustomWorldThemes());
            st.pushToast(`Saved Custom Theme "${saved.name}"`, "success");
          }}
        >
          <Save size={11} /> Save Theme
        </button>
      </div>

      {/* Clean 3-Tab Switcher for Atlas Style: Theme & Paper | Coast & Sea | Ornaments */}
      <div
        role="tablist"
        aria-label="Atlas Theme Studio Tabs"
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}
      >
        {(
          [
            { id: "theme" as const, label: "Theme & Paper", accent: "#E5A93C" },
            { id: "coast" as const, label: "Coast & Sea", accent: "#38BDF8" },
            { id: "ornaments" as const, label: "Ornaments", accent: "#34D399" },
          ]
        ).map((tb) => (
          <button
            key={tb.id}
            type="button"
            role="tab"
            aria-selected={themeTab === tb.id}
            style={{
              ...pillBtnStyle(themeTab === tb.id, tb.accent),
              padding: "0 4px",
              fontSize: 10.5,
              width: "100%",
            }}
            onClick={() => setThemeTab(tb.id)}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {themeTab === "theme" && (
        <>
      {/* 8-Theme Wonderdraft Gallery + Custom Themes */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
        {allThemes.map((th) => {
          const isAct = world.themeId === th.id;
          const isCustom = customThemeIds.has(th.id);
          return (
            <div
              key={th.id}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                borderRadius: 7,
                border: `1px solid ${isAct ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                background: isAct ? "rgba(229,169,60,0.18)" : "rgba(20,24,34,0.75)",
                overflow: "hidden",
              }}
            >
              <button
                type="button"
                aria-pressed={isAct}
                onClick={() => st.applyWorldTheme(th.id)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "5px 7px",
                  background: "transparent",
                  border: "none",
                  color: "var(--text-primary)",
                  fontSize: 11,
                  fontWeight: isAct ? 700 : 500,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 5,
                    background: `linear-gradient(135deg, ${th.oceanColorHex} 50%, ${th.landBaseColorHex} 50%)`,
                    border: `1.5px solid ${th.coastlineInkHex}`,
                    flexShrink: 0,
                  }}
                />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {th.shortLabel}
                </span>
              </button>
              {isCustom && (
                <button
                  type="button"
                  title="Delete custom theme"
                  onClick={() =>
                    requestConfirm({
                      title: `Delete world theme "${th.shortLabel}"?`,
                      message: "Permanently remove this custom world atlas theme from your studio library?",
                      hint: "This cannot be undone.",
                      confirmLabel: "Delete Theme",
                      tone: "danger",
                      onConfirm: () => {
                        setCustomThemes(deleteCustomWorldTheme(th.id));
                        st.pushToast(`Removed custom theme "${th.shortLabel}"`);
                      },
                    })
                  }
                  style={{
                    padding: "4px 5px",
                    background: "transparent",
                    border: "none",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                  }}
                >
                  <X size={11} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Atlas Typography Defaults (Display & Body Fonts) */}
      <details open>
        <summary style={{ fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", cursor: "pointer", marginBottom: 6 }}>
          Atlas Typography Defaults
        </summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 7, paddingTop: 4 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", width: 46, flexShrink: 0 }}>
              Display
            </label>
            <VisualFontPicker
              ariaLabel="Atlas Theme Display Font"
              value={world.theme.fontFamilyDisplay}
              allowThemeDefault={false}
              sampleText={doc.meta.title.replace(/\.dcmap$/i, "") || "Tro'fraderra"}
              compact={true}
              onChange={(nextStack) =>
                st.updateWorldTheme({ fontFamilyDisplay: nextStack }, true)
              }
            />
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", width: 46, flexShrink: 0 }}>
              Body
            </label>
            <VisualFontPicker
              ariaLabel="Atlas Theme Body Font"
              value={world.theme.fontFamilyBody}
              allowThemeDefault={false}
              sampleText="Aldervale · Stoneport"
              compact={true}
              onChange={(nextStack) =>
                st.updateWorldTheme({ fontFamilyBody: nextStack }, true)
              }
            />
          </div>
          <div style={{ fontSize: 9.5, color: "var(--text-muted)", lineHeight: 1.35 }}>
            Sets default fonts for Title/Region/Ocean (Display) &amp; City/Village (Body) labels, Compass cardinals, Scale Bar, and Legend.
          </div>
        </div>
      </details>

      {/* Surface Textures & Paper Grain */}
      <details open>
        <summary style={{ fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", cursor: "pointer", marginBottom: 6 }}>
          Surface Textures &amp; Paper Grain
        </summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
          <div>
            <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
              1-CLICK SURFACE FINISH
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              {WORLD_SURFACE_FINISH_PRESETS.map((preset) => {
                const isAct =
                  world.theme.landTextureAssetId === preset.patch.landTextureAssetId &&
                  world.theme.oceanTextureAssetId === preset.patch.oceanTextureAssetId &&
                  Math.abs(
                    (world.theme.symbolPaperIntegration ?? 0) -
                      (preset.patch.symbolPaperIntegration ?? 0),
                  ) < 0.03;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isAct}
                    title={preset.subtitle}
                    onClick={() => {
                      st.updateWorldTheme(preset.patch, true);
                      st.pushToast(
                        `Applied "${preset.label}" surface finish — press Ctrl+Z to revert`,
                        "success",
                      );
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      padding: "5px 7px",
                      borderRadius: 6,
                      border: `1px solid ${isAct ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                      background: isAct ? "rgba(229,169,60,0.18)" : "rgba(20,24,34,0.75)",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      textAlign: "left",
                      gap: 1,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: isAct ? "var(--accent-gold)" : "var(--text-primary)",
                      }}
                    >
                      {preset.label}
                    </span>
                    <span style={{ fontSize: 9, color: "var(--text-muted)", lineHeight: 1.2 }}>
                      {preset.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
              LAND PAPER TEXTURE
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, maxHeight: 152, overflowY: "auto", paddingRight: 2 }}>
              <button
                type="button"
                aria-pressed={!world.theme.landTextureAssetId}
                onClick={() => st.updateWorldTheme({ landTextureAssetId: undefined }, true)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                  padding: 3,
                  borderRadius: 6,
                  border: `1px solid ${!world.theme.landTextureAssetId ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                  background: !world.theme.landTextureAssetId ? "rgba(229,169,60,0.18)" : "rgba(18,22,32,0.75)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  gap: 3,
                }}
              >
                <span style={{ height: 24, borderRadius: 4, background: world.theme.landBaseColorHex, border: "1px dashed rgba(255,255,255,0.25)" }} />
                <span style={{ fontSize: 9.5, fontWeight: !world.theme.landTextureAssetId ? 700 : 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  None (Flat)
                </span>
              </button>
              {WORLD_LAND_TEXTURES.map((tex) => {
                const act = world.theme.landTextureAssetId === tex.assetId;
                return (
                  <button
                    key={tex.id}
                    type="button"
                    aria-pressed={act}
                    title={tex.label}
                    onClick={() => st.updateWorldTheme({ landTextureAssetId: tex.assetId }, true)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "stretch",
                      padding: 3,
                      borderRadius: 6,
                      border: `1px solid ${act ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                      background: act ? "rgba(229,169,60,0.18)" : "rgba(18,22,32,0.75)",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      gap: 3,
                    }}
                  >
                    <span
                      style={{
                        height: 24,
                        borderRadius: 4,
                        backgroundColor: tex.tintHex,
                        backgroundImage: `url(${tex.previewUrl})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                        border: "1px solid rgba(0,0,0,0.35)",
                      }}
                    />
                    <span style={{ fontSize: 9.5, fontWeight: act ? 700 : 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {tex.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="dc-slider-row">
            <label>Paper Scale</label>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.05}
              value={world.theme.landTextureScale ?? 1.0}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ landTextureScale: Number(e.target.value) }, false)}
            />
            <span>{Math.round((world.theme.landTextureScale ?? 1.0) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Paper Strength</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.landTextureStrength ?? 0.72}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ landTextureStrength: Number(e.target.value) }, false)}
            />
            <span>{Math.round((world.theme.landTextureStrength ?? 0.72) * 100)}%</span>
          </div>

          {/* Physical Print & Paper Integration Studio (0ms instant live preview!) */}
          <div
            style={{
              padding: 7,
              borderRadius: 8,
              background: "rgba(229, 169, 60, 0.06)",
              border: "1px solid rgba(229, 169, 60, 0.22)",
              display: "flex",
              flexDirection: "column",
              gap: 7,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: "#F6D58E", letterSpacing: "0.04em" }}>
                PRINT &amp; PAPER INTEGRATION
              </span>
              <span style={{ fontSize: 9.5, color: "var(--text-muted)" }}>
                Ink into vellum
              </span>
            </div>

            <PrintIntegrationPreview
              masterPrint={world.theme.symbolPaperIntegration ?? 0}
              paperToothEmboss={world.theme.paperToothEmboss ?? 0.85}
              inkAbsorption={world.theme.inkAbsorptionStrength ?? 0.78}
              symbolGrounding={world.theme.symbolGroundingStrength ?? 0.76}
              trailHandInked={world.theme.trailHandInkedStrength ?? 0.58}
              labelPrintBlend={world.theme.labelPrintBlendStrength ?? 0.72}
              printOverOverlays={world.theme.printOverOverlays !== false}
              landBaseColorHex={world.theme.landBaseColorHex}
              oceanColorHex={world.theme.oceanColorHex}
              coastlineInkHex={world.theme.coastlineInkHex}
              labelColorHex={world.theme.labelColorHex}
              labelOutlineHex={world.theme.labelOutlineHex}
              fontFamilyDisplay={world.theme.fontFamilyDisplay}
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}>
              {(
                [
                  {
                    id: "crisp",
                    label: "Crisp Digital",
                    patch: {
                      symbolPaperIntegration: 0,
                      paperToothEmboss: 0,
                      inkAbsorptionStrength: 0,
                      symbolGroundingStrength: 0,
                      trailHandInkedStrength: 0,
                      labelPrintBlendStrength: 0,
                      printOverOverlays: false,
                    },
                    match: (world.theme.symbolPaperIntegration ?? 0) <= 0.02,
                  },
                  {
                    id: "printed",
                    label: "Printed Atlas",
                    patch: {
                      symbolPaperIntegration: 0.56,
                      paperToothEmboss: 0.78,
                      inkAbsorptionStrength: 0.72,
                      symbolGroundingStrength: 0.72,
                      trailHandInkedStrength: 0.44,
                      labelPrintBlendStrength: 0.56,
                      printOverOverlays: true,
                    },
                    match:
                      (world.theme.symbolPaperIntegration ?? 0) >= 0.45 &&
                      (world.theme.symbolPaperIntegration ?? 0) <= 0.65,
                  },
                  {
                    id: "antique",
                    label: "Antique Press",
                    patch: {
                      symbolPaperIntegration: 0.80,
                      paperToothEmboss: 0.90,
                      inkAbsorptionStrength: 0.84,
                      symbolGroundingStrength: 0.82,
                      trailHandInkedStrength: 0.64,
                      labelPrintBlendStrength: 0.72,
                      printOverOverlays: true,
                    },
                    match: (world.theme.symbolPaperIntegration ?? 0) >= 0.72,
                  },
                ] as const
              ).map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  aria-pressed={rec.match}
                  style={{ ...pillBtnStyle(rec.match, "#E5A93C"), fontSize: 9.5, padding: "0 4px", height: 22 }}
                  onClick={() => st.updateWorldTheme(rec.patch, true)}
                >
                  {rec.label}
                </button>
              ))}
            </div>

            <div className="dc-slider-row">
              <label title="Master strength pressing symbols, trails, labels & overlays into the paper sheet">
                Master Print
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={world.theme.symbolPaperIntegration ?? 0}
                {...scrubSliderProps(false)}
                onChange={(e) => st.updateWorldTheme({ symbolPaperIntegration: Number(e.target.value) }, false)}
              />
              <span>{Math.round((world.theme.symbolPaperIntegration ?? 0) * 100)}%</span>
            </div>

            <details>
              <summary
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                  userSelect: "none",
                }}
              >
                Fine Print &amp; Ink Controls
              </summary>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 6 }}>
                <div className="dc-slider-row">
                  <label title="High-pass cold-press paper tooth & cellulose fibers embossing across artwork">
                    Paper Tooth
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={world.theme.paperToothEmboss ?? 0.85}
                    {...scrubSliderProps(false)}
                    onChange={(e) => st.updateWorldTheme({ paperToothEmboss: Number(e.target.value) }, false)}
                  />
                  <span>{Math.round((world.theme.paperToothEmboss ?? 0.85) * 100)}%</span>
                </div>

                <div className="dc-slider-row">
                  <label title="Warm vellum highlight seating, matte charcoal ink lift & dark ink absorption">
                    Ink Absorption
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={world.theme.inkAbsorptionStrength ?? 0.78}
                    {...scrubSliderProps(false)}
                    onChange={(e) => st.updateWorldTheme({ inkAbsorptionStrength: Number(e.target.value) }, false)}
                  />
                  <span>{Math.round((world.theme.inkAbsorptionStrength ?? 0.78) * 100)}%</span>
                </div>

                <div className="dc-slider-row">
                  <label title="Replace floating shadows with rooted multiply ground-contact washes beneath symbols">
                    Symbol Ground
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={world.theme.symbolGroundingStrength ?? 0.76}
                    {...scrubSliderProps(false)}
                    onChange={(e) => st.updateWorldTheme({ symbolGroundingStrength: Number(e.target.value) }, false)}
                  />
                  <span>{Math.round((world.theme.symbolGroundingStrength ?? 0.76) * 100)}%</span>
                </div>

                <div className="dc-slider-row">
                  <label title="Subtle deterministic hand-inked quill wobble on trails, roads & borders">
                    Inked Paths
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={world.theme.trailHandInkedStrength ?? 0.58}
                    {...scrubSliderProps(false)}
                    onChange={(e) => st.updateWorldTheme({ trailHandInkedStrength: Number(e.target.value) }, false)}
                  />
                  <span>{Math.round((world.theme.trailHandInkedStrength ?? 0.58) * 100)}%</span>
                </div>

                <div className="dc-slider-row">
                  <label title="Soften rigid digital label halos and blend dark letterforms into paper fibers">
                    Label Ink Blend
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={world.theme.labelPrintBlendStrength ?? 0.72}
                    {...scrubSliderProps(false)}
                    onChange={(e) => st.updateWorldTheme({ labelPrintBlendStrength: Number(e.target.value) }, false)}
                  />
                  <span>{Math.round((world.theme.labelPrintBlendStrength ?? 0.72) * 100)}%</span>
                </div>

                <button
                  type="button"
                  aria-pressed={world.theme.printOverOverlays !== false}
                  style={{ ...pillBtnStyle(world.theme.printOverOverlays !== false, "#34D399"), justifyContent: "center", fontSize: 10 }}
                  onClick={() =>
                    st.updateWorldTheme({ printOverOverlays: world.theme.printOverOverlays === false }, true)
                  }
                >
                  Print Over Labels, Legend &amp; Frame: {world.theme.printOverOverlays !== false ? "ON" : "OFF"}
                </button>
              </div>
            </details>
          </div>

          <div className="dc-slider-row">
            <label title="Subtle NW-lit topographic parchment hillshade & coastal emboss">Terrain Relief</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.terrainReliefStrength ?? 0}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ terrainReliefStrength: Number(e.target.value) }, false)}
            />
            <span>{Math.round((world.theme.terrainReliefStrength ?? 0) * 100)}%</span>
          </div>

          <div>
            <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4 }}>
              OCEAN SURFACE TEXTURE
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, maxHeight: 152, overflowY: "auto", paddingRight: 2 }}>
              <button
                type="button"
                aria-pressed={!world.theme.oceanTextureAssetId}
                onClick={() => st.updateWorldTheme({ oceanTextureAssetId: undefined }, true)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                  padding: 3,
                  borderRadius: 6,
                  border: `1px solid ${!world.theme.oceanTextureAssetId ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                  background: !world.theme.oceanTextureAssetId ? "rgba(56,189,248,0.18)" : "rgba(18,22,32,0.75)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  gap: 3,
                }}
              >
                <span style={{ height: 24, borderRadius: 4, background: world.theme.oceanColorHex, border: "1px dashed rgba(255,255,255,0.25)" }} />
                <span style={{ fontSize: 9.5, fontWeight: !world.theme.oceanTextureAssetId ? 700 : 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  None (Flat)
                </span>
              </button>
              {WORLD_OCEAN_TEXTURES.map((tex) => {
                const act = world.theme.oceanTextureAssetId === tex.assetId;
                return (
                  <button
                    key={tex.id}
                    type="button"
                    aria-pressed={act}
                    title={tex.label}
                    onClick={() => st.updateWorldTheme({ oceanTextureAssetId: tex.assetId }, true)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "stretch",
                      padding: 3,
                      borderRadius: 6,
                      border: `1px solid ${act ? "#38BDF8" : "var(--border-subtle)"}`,
                      background: act ? "rgba(56,189,248,0.18)" : "rgba(18,22,32,0.75)",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      gap: 3,
                    }}
                  >
                    <span
                      style={{
                        height: 24,
                        borderRadius: 4,
                        backgroundColor: tex.tintHex,
                        backgroundImage: `url(${tex.previewUrl})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                        border: "1px solid rgba(0,0,0,0.35)",
                      }}
                    />
                    <span style={{ fontSize: 9.5, fontWeight: act ? 700 : 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {tex.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="dc-slider-row">
            <label>Ocean Tex Scale</label>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.05}
              value={world.theme.oceanTextureScale ?? 1.0}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ oceanTextureScale: Number(e.target.value) }, false)}
            />
            <span>{Math.round((world.theme.oceanTextureScale ?? 1.0) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Ocean Strength</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.oceanTextureStrength ?? 0.85}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ oceanTextureStrength: Number(e.target.value) }, false)}
            />
            <span>{Math.round((world.theme.oceanTextureStrength ?? 0.85) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label title="Blend multi-tone pigment colors directly from the ocean texture (e.g. slate-teal & aged sepia clouds)">
              Ocean Tex Pigment
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.oceanTexturePigment ?? 0}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ oceanTexturePigment: Number(e.target.value) }, false)}
            />
            <span>{Math.round((world.theme.oceanTexturePigment ?? 0) * 100)}%</span>
          </div>
        </div>
      </details>
        </>
      )}

      {themeTab === "coast" && (
      /* Coastline & Ocean Styling */
      <details open>
        <summary style={{ fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", cursor: "pointer", marginBottom: 6 }}>
          Coastline Effects &amp; Colors
        </summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {COAST_EFFECTS.map((ce) => (
              <button
                key={ce.id}
                type="button"
                aria-pressed={world.theme.coastalEffect === ce.id}
                style={pillBtnStyle(world.theme.coastalEffect === ce.id, "#38BDF8")}
                onClick={() => st.updateWorldTheme({ coastalEffect: ce.id }, true)}
              >
                {ce.label}
              </button>
            ))}
          </div>

          {world.theme.coastalEffect === "ripples" && (
            <div className="dc-slider-row">
              <label>Ripple Rings</label>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={world.theme.coastalRippleCount}
                {...scrubSliderProps(true)}
                onChange={(e) => st.updateWorldTheme({ coastalRippleCount: Number(e.target.value) }, false)}
              />
              <span>{world.theme.coastalRippleCount}</span>
            </div>
          )}

          {/* Beach Line & Shoreline Tinting Studio */}
          <div
            style={{
              borderRadius: 6,
              padding: "7px 8px",
              background: "rgba(56, 189, 248, 0.06)",
              border: "1px solid rgba(56, 189, 248, 0.24)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: "var(--text-secondary)", letterSpacing: "0.04em" }}>
                ✦ BEACH LINE &amp; SHORELINE TINTING
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {WORLD_SHORELINE_PRESETS.map((sp) => {
                const isActive =
                  Math.abs((world.theme.coastalBeachTintStrength ?? 0) - (sp.patch.coastalBeachTintStrength ?? 0)) < 0.04 &&
                  Math.abs((world.theme.coastalShoreHaloStrength ?? 0) - (sp.patch.coastalShoreHaloStrength ?? 0)) < 0.04 &&
                  (!sp.patch.coastalShoreHaloHex ||
                    (world.theme.coastalShoreHaloHex || "").toLowerCase() === sp.patch.coastalShoreHaloHex.toLowerCase());
                return (
                  <button
                    key={sp.id}
                    type="button"
                    aria-pressed={isActive}
                    title={sp.subtitle}
                    style={pillBtnStyle(isActive, "#38BDF8")}
                    onClick={() => st.updateWorldTheme(sp.patch, true)}
                  >
                    {sp.label}
                  </button>
                );
              })}
            </div>

            {/* Live Coastline Cross-Section Preview Strip (Land -> Beach Tint & Stain -> Ink -> Shadow -> Shore Halo -> Ocean) */}
            {(() => {
              const bStr = Math.max(0, Math.min(1, world.theme.coastalBeachTintStrength ?? 0));
              const bW = Math.max(0.3, Math.min(2.5, world.theme.coastalBeachTintWidth ?? 1.0));
              const hStr = Math.max(0, Math.min(1, world.theme.coastalShoreHaloStrength ?? 0));
              const hW = Math.max(0.3, Math.min(2.5, world.theme.coastalShoreHaloWidth ?? 1.0));
              const stStr = Math.max(0, Math.min(1, world.theme.coastalInnerStainStrength ?? 0));
              const stW = Math.max(0.3, Math.min(2.5, world.theme.coastalInnerStainWidth ?? 1.0));
              const shStr = Math.max(0, Math.min(1, world.theme.coastalVignetteStrength));
              const shW = Math.max(0.3, Math.min(2.5, world.theme.coastalShadowWidth ?? 1.0));
              const inkW = Math.max(0.8, Math.min(4.5, world.theme.coastlineWidthPx));
              const beachSpan = Math.min(82, 16 + bW * 24);
              const stainSpan = Math.min(72, 12 + stW * 20);
              const haloSpan = Math.min(98, 22 + hW * 30);
              const shadowSpan = Math.min(44, 6 + shW * 13);
              const shorePath = "M 118 0 C 122 8, 113 15, 119 23 C 123 28, 116 32, 118 36";
              return (
                <div
                  title="Live shoreline cross-section preview: Land → Inner Beach Tint & Stain → Coastline Ink → Contact Shadow → Shallow Shore Halo → Deep Ocean"
                  style={{
                    borderRadius: 5,
                    overflow: "hidden",
                    border: "1px solid rgba(255,255,255,0.12)",
                    background: world.theme.oceanDeepColorHex,
                    position: "relative",
                    height: 36,
                  }}
                >
                  <svg
                    viewBox="0 0 240 36"
                    preserveAspectRatio="none"
                    width="100%"
                    height="36"
                    style={{ display: "block" }}
                  >
                    <defs>
                      <linearGradient id="dc-shore-ocean" x1="118" y1="0" x2="240" y2="0" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor={world.theme.oceanColorHex} />
                        <stop offset="100%" stopColor={world.theme.oceanDeepColorHex} />
                      </linearGradient>
                      <linearGradient id="dc-shore-beach" x1="118" y1="0" x2={Math.max(8, 118 - beachSpan)} y2="0" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor={world.theme.coastalBeachTintHex || "#87713E"} stopOpacity={(bStr * 0.85).toFixed(2)} />
                        <stop offset="65%" stopColor={world.theme.coastalBeachTintHex || "#87713E"} stopOpacity={(bStr * 0.34).toFixed(2)} />
                        <stop offset="100%" stopColor={world.theme.coastalBeachTintHex || "#87713E"} stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="dc-shore-stain" x1="118" y1="0" x2={Math.max(12, 118 - stainSpan)} y2="0" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor={world.theme.coastalInnerStainHex || "#6B4E28"} stopOpacity={(stStr * 0.65).toFixed(2)} />
                        <stop offset="100%" stopColor={world.theme.coastalInnerStainHex || "#6B4E28"} stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="dc-shore-shadow" x1="118" y1="0" x2={Math.min(236, 118 + shadowSpan)} y2="0" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor={world.theme.coastalEffectColorHex} stopOpacity={(world.theme.coastalEffect === "none" ? 0 : shStr * 0.72).toFixed(2)} />
                        <stop offset="100%" stopColor={world.theme.coastalEffectColorHex} stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="dc-shore-halo" x1="118" y1="0" x2={Math.min(240, 118 + haloSpan)} y2="0" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor={world.theme.coastalShoreHaloHex || "#8A9476"} stopOpacity={(hStr * 0.86).toFixed(2)} />
                        <stop offset="62%" stopColor={world.theme.coastalShoreHaloHex || "#8A9476"} stopOpacity={(hStr * 0.42).toFixed(2)} />
                        <stop offset="100%" stopColor={world.theme.coastalShoreHaloHex || "#8A9476"} stopOpacity="0" />
                      </linearGradient>
                      <clipPath id="dc-shore-land-clip">
                        <path d={`M 0 0 L 118 0 C 122 8, 113 15, 119 23 C 123 28, 116 32, 118 36 L 0 36 Z`} />
                      </clipPath>
                      <clipPath id="dc-shore-water-clip">
                        <path d={`M 118 0 L 240 0 L 240 36 L 118 36 C 116 32, 123 28, 119 23 C 113 15, 122 8, 118 0 Z`} />
                      </clipPath>
                    </defs>
                    {/* Ocean base + water-side contact shadow + post-texture luminous Shore Halo */}
                    <rect x="0" y="0" width="240" height="36" fill="url(#dc-shore-ocean)" />
                    <g clipPath="url(#dc-shore-water-clip)">
                      {world.theme.coastalEffect === "soft_shadow" && shStr > 0.01 && (
                        <rect x="112" y="0" width={shadowSpan + 8} height="36" fill="url(#dc-shore-shadow)" />
                      )}
                      {hStr > 0.01 && (
                        <rect x="112" y="0" width={haloSpan + 8} height="36" fill="url(#dc-shore-halo)" />
                      )}
                      {world.theme.coastalEffect === "ripples" &&
                        Array.from({ length: Math.min(4, Math.max(1, Math.round(world.theme.coastalRippleCount || 3))) }).map((_, ri) => (
                          <path
                            key={ri}
                            d={shorePath}
                            transform={`translate(${6 + ri * 7}, 0)`}
                            fill="none"
                            stroke={world.theme.coastalEffectColorHex}
                            strokeWidth="1"
                            strokeOpacity={(0.65 - ri * 0.14).toFixed(2)}
                          />
                        ))}
                    </g>
                    {/* Land parchment + Inner Beach Tint + Edge Stain */}
                    <g clipPath="url(#dc-shore-land-clip)">
                      <rect x="0" y="0" width="126" height="36" fill={world.theme.landBaseColorHex} />
                      {bStr > 0.01 && <rect x="0" y="0" width="126" height="36" fill="url(#dc-shore-beach)" />}
                      {stStr > 0.01 && <rect x="0" y="0" width="126" height="36" fill="url(#dc-shore-stain)" />}
                    </g>
                    {/* Crisp Coastline Ink */}
                    <path
                      d={shorePath}
                      fill="none"
                      stroke={world.theme.coastlineInkHex}
                      strokeWidth={Math.max(1.1, inkW * 1.15)}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "space-between",
                      padding: "2px 6px",
                      pointerEvents: "none",
                      fontSize: 8.5,
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      textShadow: "0 1px 2px rgba(0,0,0,0.75)",
                    }}
                  >
                    <span style={{ color: "rgba(255,250,235,0.92)" }}>LAND / BEACH</span>
                    <span style={{ color: "rgba(225,244,248,0.92)" }}>SHORE HALO / SEA</span>
                  </div>
                </div>
              );
            })()}

            <div className="dc-slider-row">
              <label title="Warm sunlit beach-line glaze hugging the inner land shoreline">Beach Tint</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={world.theme.coastalBeachTintStrength ?? 0}
                {...scrubSliderProps(true)}
                onChange={(e) =>
                  st.updateWorldTheme({ coastalBeachTintStrength: Number(e.target.value) }, false)
                }
              />
              <span>{Math.round((world.theme.coastalBeachTintStrength ?? 0) * 100)}%</span>
            </div>

            <div
              className="dc-slider-row"
              style={{ opacity: (world.theme.coastalBeachTintStrength ?? 0) > 0.01 ? 1 : 0.44, transition: "opacity 120ms ease" }}
            >
              <label title="Inland reach of the Beach Tint glaze (raise Beach Tint above 0% to see)">Beach Width</label>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.05}
                value={world.theme.coastalBeachTintWidth ?? 1.0}
                {...scrubSliderProps(true)}
                onChange={(e) =>
                  st.updateWorldTheme({ coastalBeachTintWidth: Number(e.target.value) }, false)
                }
              />
              <span>{Math.round((world.theme.coastalBeachTintWidth ?? 1.0) * 100)}%</span>
            </div>

            <div className="dc-slider-row">
              <label title="Luminous shallow-water beach halo on the water side (composited cleanly above ocean texture!)">
                Shore Halo
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={world.theme.coastalShoreHaloStrength ?? 0}
                {...scrubSliderProps(true)}
                onChange={(e) =>
                  st.updateWorldTheme({ coastalShoreHaloStrength: Number(e.target.value) }, false)
                }
              />
              <span>{Math.round((world.theme.coastalShoreHaloStrength ?? 0) * 100)}%</span>
            </div>

            <div
              className="dc-slider-row"
              style={{ opacity: (world.theme.coastalShoreHaloStrength ?? 0) > 0.01 ? 1 : 0.44, transition: "opacity 120ms ease" }}
            >
              <label title="Offshore spread of the luminous Shore Halo (raise Shore Halo above 0% to see)">Halo Spread</label>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.05}
                value={world.theme.coastalShoreHaloWidth ?? 1.0}
                {...scrubSliderProps(true)}
                onChange={(e) =>
                  st.updateWorldTheme({ coastalShoreHaloWidth: Number(e.target.value) }, false)
                }
              />
              <span>{Math.round((world.theme.coastalShoreHaloWidth ?? 1.0) * 100)}%</span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                Beach Color
                <input
                  type="color"
                  value={world.theme.coastalBeachTintHex || "#87713E"}
                  onChange={(e) => st.updateWorldTheme({ coastalBeachTintHex: e.target.value }, false)}
                />
              </label>
              <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                Shore Halo
                <input
                  type="color"
                  value={world.theme.coastalShoreHaloHex || "#8A9476"}
                  onChange={(e) => st.updateWorldTheme({ coastalShoreHaloHex: e.target.value }, false)}
                />
              </label>
            </div>
          </div>

          {/* Group 1: Shoreline Ink, Contact Shadow & Edge Stain */}
          <div style={{ fontSize: 9.5, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.06em", marginTop: 2 }}>
            SHORELINE INK, SHADOW &amp; STAIN
          </div>

          <div className="dc-slider-row">
            <label>Coastline Ink</label>
            <input
              type="range"
              min={0.8}
              max={4.5}
              step={0.1}
              value={world.theme.coastlineWidthPx}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ coastlineWidthPx: Number(e.target.value) }, false)}
            />
            <span>{world.theme.coastlineWidthPx.toFixed(1)}px</span>
          </div>

          <div className="dc-slider-row">
            <label>Coast Shadow</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.coastalVignetteStrength}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ coastalVignetteStrength: Number(e.target.value) }, false)}
            />
            <span>{Math.round(world.theme.coastalVignetteStrength * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Shadow Spread</label>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.05}
              value={world.theme.coastalShadowWidth ?? 1.0}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ coastalShadowWidth: Number(e.target.value) }, false)}
            />
            <span>{Math.round((world.theme.coastalShadowWidth ?? 1.0) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Coast Edge Stain</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.coastalInnerStainStrength ?? 0}
              {...scrubSliderProps(true)}
              onChange={(e) =>
                st.updateWorldTheme({ coastalInnerStainStrength: Number(e.target.value) }, false)
              }
            />
            <span>{Math.round((world.theme.coastalInnerStainStrength ?? 0) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Stain Spread</label>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.05}
              value={world.theme.coastalInnerStainWidth ?? 1.0}
              {...scrubSliderProps(true)}
              onChange={(e) =>
                st.updateWorldTheme({ coastalInnerStainWidth: Number(e.target.value) }, false)
              }
            />
            <span>{Math.round((world.theme.coastalInnerStainWidth ?? 1.0) * 100)}%</span>
          </div>

          {/* Group 2: Ocean & Paper Atmosphere */}
          <div style={{ fontSize: 9.5, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.06em", marginTop: 4, paddingTop: 6, borderTop: "1px solid var(--border-subtle)" }}>
            OCEAN &amp; PAPER ATMOSPHERE
          </div>

          <div className="dc-slider-row">
            <label>Ocean Mottle</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.oceanMottleStrength ?? 0}
              {...scrubSliderProps(true)}
              onChange={(e) =>
                st.updateWorldTheme({ oceanMottleStrength: Number(e.target.value) }, false)
              }
            />
            <span>{Math.round((world.theme.oceanMottleStrength ?? 0) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label title="Shallow-to-deep ocean coastal shelf transition width">Ocean Shelf Depth</label>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.05}
              value={world.theme.oceanShallowSpread ?? 1.0}
              {...scrubSliderProps(true)}
              onChange={(e) =>
                st.updateWorldTheme({ oceanShallowSpread: Number(e.target.value) }, false)
              }
            />
            <span>{Math.round((world.theme.oceanShallowSpread ?? 1.0) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Paper Vignette</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.vignetteStrength}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ vignetteStrength: Number(e.target.value) }, false)}
            />
            <span>{Math.round(world.theme.vignetteStrength * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label title="Warm aged-vellum patina and sun-weathered edge wear around the map margin">
              Edge Patina
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.paperEdgePatinaStrength ?? 0}
              {...scrubSliderProps(true)}
              onChange={(e) =>
                st.updateWorldTheme({ paperEdgePatinaStrength: Number(e.target.value) }, false)
              }
            />
            <span>{Math.round((world.theme.paperEdgePatinaStrength ?? 0) * 100)}%</span>
          </div>

          <div className="dc-slider-row">
            <label>Paper Grain</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={world.theme.paperGrainStrength}
              {...scrubSliderProps(true)}
              onChange={(e) => st.updateWorldTheme({ paperGrainStrength: Number(e.target.value) }, false)}
            />
            <span>{Math.round(world.theme.paperGrainStrength * 100)}%</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Ocean
              <input
                type="color"
                value={world.theme.oceanColorHex}
                onChange={(e) => st.updateWorldTheme({ oceanColorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Deep Sea
              <input
                type="color"
                value={world.theme.oceanDeepColorHex}
                onChange={(e) => st.updateWorldTheme({ oceanDeepColorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Land Base
              <input
                type="color"
                value={world.theme.landBaseColorHex}
                onChange={(e) => st.updateWorldTheme({ landBaseColorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Coast Ink
              <input
                type="color"
                value={world.theme.coastlineInkHex}
                onChange={(e) => st.updateWorldTheme({ coastlineInkHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Coast FX
              <input
                type="color"
                value={world.theme.coastalEffectColorHex}
                onChange={(e) => st.updateWorldTheme({ coastalEffectColorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Edge Stain
              <input
                type="color"
                value={world.theme.coastalInnerStainHex || world.theme.oceanStainHex || "#6E4826"}
                onChange={(e) => st.updateWorldTheme({ coastalInnerStainHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Lake Fill
              <input
                type="color"
                value={world.theme.freshwaterColorHex}
                onChange={(e) => st.updateWorldTheme({ freshwaterColorHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Lake Rim
              <input
                type="color"
                value={world.theme.freshwaterRimHex}
                onChange={(e) => st.updateWorldTheme({ freshwaterRimHex: e.target.value }, false)}
              />
            </label>
            <label style={{ fontSize: 10.5, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
              Vignette Tint
              <input
                type="color"
                value={world.theme.vignetteColorHex || "#160F07"}
                onChange={(e) => st.updateWorldTheme({ vignetteColorHex: e.target.value }, false)}
              />
            </label>
          </div>
        </div>
      </details>
      )}

      {themeTab === "ornaments" && (
        <>
      {/* Compass Rose, Windrose Rhumb Lines, Scale Bar & Ornamental Frame */}
      <details open>
        <summary style={{ fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", cursor: "pointer", marginBottom: 6 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Compass size={12} /> Compass, Scale Bar &amp; Frame
          </span>
        </summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            <button
              type="button"
              style={pillBtnStyle(world.overlays.compass.visible)}
              onClick={() =>
                st.updateWorldOverlays({ compass: { visible: !world.overlays.compass.visible } }, true)
              }
            >
              Compass Rose
            </button>
            <button
              type="button"
              style={pillBtnStyle(world.overlays.compass.showRhumbLines, "#38BDF8")}
              onClick={() =>
                st.updateWorldOverlays(
                  { compass: { showRhumbLines: !world.overlays.compass.showRhumbLines } },
                  true,
                )
              }
            >
              Rhumb Lines
            </button>
            <button
              type="button"
              style={pillBtnStyle(Boolean(world.overlays.compass.showCardinals), "#F59E0B")}
              onClick={() =>
                st.updateWorldOverlays(
                  { compass: { showCardinals: !world.overlays.compass.showCardinals } },
                  true,
                )
              }
            >
              Cardinals (N/E/S/W)
            </button>
            <button
              type="button"
              style={pillBtnStyle(world.overlays.scaleBar.visible, "#34D399")}
              onClick={() =>
                st.updateWorldOverlays({ scaleBar: { visible: !world.overlays.scaleBar.visible } }, true)
              }
            >
              Scale Bar
            </button>
            <button
              type="button"
              style={pillBtnStyle(Boolean(world.overlays.legend?.visible), "#A78BFA")}
              onClick={() =>
                st.updateWorldOverlays(
                  { legend: { visible: !world.overlays.legend?.visible } },
                  true,
                )
              }
            >
              Travel Legend
            </button>
          </div>

          {world.overlays.compass.visible && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "6px 7px", borderRadius: 7, background: "rgba(18,22,32,0.65)", border: "1px solid var(--border-subtle)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <label style={{ fontSize: 10.5, color: "var(--text-secondary)" }}>Compass Art</label>
                <select
                  aria-label="Compass Rose Graphic"
                  className="dc-input"
                  value={world.overlays.compass.assetId ?? ""}
                  onChange={(e) =>
                    st.updateWorldOverlays(
                      { compass: { assetId: e.target.value || undefined } },
                      true,
                    )
                  }
                  style={{ flex: 1, height: 24, fontSize: 10.5 }}
                >
                  <option value="">Vector Classic Star</option>
                  {compassAssets.map((ca) => (
                    <option key={ca.id} value={ca.id}>
                      {ca.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dc-slider-row">
                <label>Size</label>
                <input
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.05}
                  value={world.overlays.compass.scale}
                  onChange={(e) =>
                    st.updateWorldOverlays({ compass: { scale: Number(e.target.value) } }, false)
                  }
                />
                <span>{world.overlays.compass.scale.toFixed(2)}×</span>
              </div>
              <div className="dc-slider-row">
                <label>Rotation</label>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={world.overlays.compass.rotationDeg}
                  onChange={(e) =>
                    st.updateWorldOverlays({ compass: { rotationDeg: Number(e.target.value) } }, false)
                  }
                />
                <span>{world.overlays.compass.rotationDeg}°</span>
              </div>
              <div className="dc-slider-row">
                <label>Pos X / Y</label>
                <input
                  type="range"
                  min={1}
                  max={doc.canvas.widthCells - 1}
                  step={0.25}
                  value={world.overlays.compass.x}
                  onChange={(e) =>
                    st.updateWorldOverlays({ compass: { x: Number(e.target.value) } }, false)
                  }
                />
                <input
                  type="range"
                  min={1}
                  max={doc.canvas.heightCells - 1}
                  step={0.25}
                  value={world.overlays.compass.y}
                  onChange={(e) =>
                    st.updateWorldOverlays({ compass: { y: Number(e.target.value) } }, false)
                  }
                />
              </div>
              {world.overlays.compass.showRhumbLines && (
                <div className="dc-slider-row">
                  <label>Rhumb Opacity</label>
                  <input
                    type="range"
                    min={0.05}
                    max={0.8}
                    step={0.05}
                    value={world.overlays.compass.rhumbOpacity}
                    onChange={(e) =>
                      st.updateWorldOverlays({ compass: { rhumbOpacity: Number(e.target.value) } }, false)
                    }
                  />
                  <span>{Math.round(world.overlays.compass.rhumbOpacity * 100)}%</span>
                </div>
              )}
            </div>
          )}

          {world.overlays.scaleBar.visible && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "6px 7px", borderRadius: 7, background: "rgba(18,22,32,0.65)", border: "1px solid var(--border-subtle)" }}>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                {SCALE_BAR_STYLES.map((sb) => (
                  <button
                    key={sb.id}
                    type="button"
                    style={pillBtnStyle(world.overlays.scaleBar.style === sb.id, "#34D399")}
                    onClick={() => st.updateWorldOverlays({ scaleBar: { style: sb.id } }, true)}
                  >
                    {sb.label}
                  </button>
                ))}
                <button
                  type="button"
                  style={pillBtnStyle(Boolean(world.overlays.scaleBar.hideUnit), "#E5A93C")}
                  title="Show numeric tick only (e.g. 0 — 300) without unit suffix"
                  onClick={() =>
                    st.updateWorldOverlays(
                      { scaleBar: { hideUnit: !world.overlays.scaleBar.hideUnit } },
                      true,
                    )
                  }
                >
                  Hide Unit
                </button>
              </div>
              <div className="dc-slider-row">
                <label>Segments</label>
                <input
                  type="range"
                  min={2}
                  max={8}
                  step={1}
                  value={world.overlays.scaleBar.segments}
                  onChange={(e) =>
                    st.updateWorldOverlays({ scaleBar: { segments: Number(e.target.value) } }, false)
                  }
                />
                <span>{world.overlays.scaleBar.segments}</span>
              </div>
              <div className="dc-slider-row">
                <label>Scale X / Y</label>
                <input
                  type="range"
                  min={2}
                  max={doc.canvas.widthCells - 2}
                  step={0.25}
                  value={world.overlays.scaleBar.x}
                  onChange={(e) =>
                    st.updateWorldOverlays({ scaleBar: { x: Number(e.target.value) } }, false)
                  }
                />
                <input
                  type="range"
                  min={1}
                  max={doc.canvas.heightCells - 1}
                  step={0.25}
                  value={world.overlays.scaleBar.y}
                  onChange={(e) =>
                    st.updateWorldOverlays({ scaleBar: { y: Number(e.target.value) } }, false)
                  }
                />
              </div>
            </div>
          )}

          {/* Full Interactive Travel Legend Editor */}
          {world.overlays.legend?.visible && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "7px", borderRadius: 7, background: "rgba(167, 139, 250, 0.08)", border: "1px solid rgba(167, 139, 250, 0.3)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: "#DDD6FE" }}>
                  TRAVEL LEGEND BOX ({legendEntries.length} rows)
                </span>
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  style={{ height: 21, padding: "0 7px", fontSize: 10 }}
                  onClick={() =>
                    updateLegendEntries([
                      ...legendEntries,
                      {
                        label: "1 Day Travel By Foot",
                        style: "dashed",
                        colorHex: "#382B1E",
                        dashScale: 1.0,
                        barScale: 0.72,
                      },
                    ])
                  }
                >
                  <Plus size={11} /> Add Row
                </button>
              </div>

              <input
                type="text"
                className="dc-input"
                aria-label="Legend Title"
                placeholder="Optional Legend Title (leave blank for clean box)"
                value={world.overlays.legend.title ?? ""}
                onChange={(e) =>
                  st.updateWorldOverlays({ legend: { title: e.target.value } }, false)
                }
                style={{ height: 25, fontSize: 11 }}
              />

              <div className="dc-slider-row">
                <label>Legend X / Y</label>
                <input
                  type="range"
                  min={3}
                  max={doc.canvas.widthCells - 3}
                  step={0.25}
                  value={world.overlays.legend.x}
                  onChange={(e) =>
                    st.updateWorldOverlays({ legend: { x: Number(e.target.value) } }, false)
                  }
                />
                <input
                  type="range"
                  min={2}
                  max={doc.canvas.heightCells - 2}
                  step={0.25}
                  value={world.overlays.legend.y}
                  onChange={(e) =>
                    st.updateWorldOverlays({ legend: { y: Number(e.target.value) } }, false)
                  }
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {legendEntries.map((ent, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 5,
                      borderRadius: 6,
                      background: "rgba(18, 22, 32, 0.75)",
                      border: "1px solid var(--border-subtle)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                      <input
                        type="text"
                        className="dc-input"
                        value={ent.label}
                        onChange={(e) => {
                          const next = legendEntries.map((item, j) =>
                            j === idx ? { ...item, label: e.target.value } : item,
                          );
                          updateLegendEntries(next, false);
                        }}
                        style={{ flex: 1, height: 23, fontSize: 10.5 }}
                      />
                      <button
                        type="button"
                        className="dc-mini-icon-btn"
                        disabled={idx === 0}
                        title="Move Up"
                        onClick={() => {
                          if (idx === 0) return;
                          const next = [...legendEntries];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          updateLegendEntries(next, true);
                        }}
                      >
                        <ArrowUp size={10} />
                      </button>
                      <button
                        type="button"
                        className="dc-mini-icon-btn"
                        disabled={idx === legendEntries.length - 1}
                        title="Move Down"
                        onClick={() => {
                          if (idx >= legendEntries.length - 1) return;
                          const next = [...legendEntries];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          updateLegendEntries(next, true);
                        }}
                      >
                        <ArrowDown size={10} />
                      </button>
                      <button
                        type="button"
                        className="dc-mini-icon-btn"
                        title="Remove Row"
                        onClick={() =>
                          updateLegendEntries(
                            legendEntries.filter((_, j) => j !== idx),
                            true,
                          )
                        }
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <select
                        className="dc-input"
                        value={ent.style}
                        onChange={(e) => {
                          const next = legendEntries.map((item, j) =>
                            j === idx
                              ? { ...item, style: e.target.value as "dashed" | "dotted" | "solid" }
                              : item,
                          );
                          updateLegendEntries(next, true);
                        }}
                        style={{ width: 76, height: 22, fontSize: 10 }}
                      >
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                        <option value="solid">Solid</option>
                      </select>
                      <input
                        type="color"
                        value={ent.colorHex}
                        onChange={(e) => {
                          const next = legendEntries.map((item, j) =>
                            j === idx ? { ...item, colorHex: e.target.value } : item,
                          );
                          updateLegendEntries(next, false);
                        }}
                      />
                      <span style={{ fontSize: 9.5, color: "var(--text-muted)" }}>Bar</span>
                      <input
                        type="range"
                        min={0.3}
                        max={1}
                        step={0.05}
                        value={ent.barScale ?? 1}
                        style={{ flex: 1 }}
                        onChange={(e) => {
                          const next = legendEntries.map((item, j) =>
                            j === idx ? { ...item, barScale: Number(e.target.value) } : item,
                          );
                          updateLegendEntries(next, false);
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, color: "var(--text-muted)" }}>
            <Frame size={11} /> ORNAMENTAL MAP FRAME
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {FRAME_STYLES.map((fs) => (
              <button
                key={fs.id}
                type="button"
                style={pillBtnStyle(world.overlays.frame.style === fs.id)}
                onClick={() => st.updateWorldOverlays({ frame: { style: fs.id } }, true)}
              >
                {fs.label}
              </button>
            ))}
          </div>
          {world.overlays.frame.style !== "none" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div className="dc-slider-row">
                <label>Frame Width</label>
                <input
                  type="range"
                  min={10}
                  max={48}
                  step={1}
                  value={world.overlays.frame.widthPx}
                  onChange={(e) =>
                    st.updateWorldOverlays({ frame: { widthPx: Number(e.target.value) } }, false)
                  }
                />
                <span>{world.overlays.frame.widthPx}px</span>
              </div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                Frame Color
                <input
                  type="color"
                  value={world.overlays.frame.colorHex}
                  onChange={(e) =>
                    st.updateWorldOverlays({ frame: { colorHex: e.target.value } }, false)
                  }
                />
              </label>
            </div>
          )}

          {/* Universal Reference & Trace Image Overlay Studio Launcher */}
          <div
            style={{
              marginTop: 4,
              padding: "8px 9px",
              borderRadius: 8,
              background: "rgba(56, 189, 248, 0.08)",
              border: "1px solid rgba(56, 189, 248, 0.25)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <span style={{ fontSize: 10.5, fontWeight: 700, color: "#BAE6FD" }}>
                Reference &amp; Trace Overlay Studio
              </span>
              {doc.referenceOverlay && (
                <span style={{ fontSize: 9.5, color: doc.referenceOverlay.visible ? "#34D399" : "var(--text-muted)" }}>
                  {doc.referenceOverlay.visible
                    ? doc.referenceOverlay.displayMode === "curtain"
                      ? "SPLIT WIPE"
                      : doc.referenceOverlay.displayMode === "difference"
                        ? "DIFF GLOW"
                        : `${Math.round(doc.referenceOverlay.opacity * 100)}%`
                    : "HIDDEN"}
                </span>
              )}
            </div>
            <div style={{ fontSize: 10, color: "var(--text-muted)", lineHeight: 1.4 }}>
              {doc.referenceOverlay
                ? `${doc.referenceOverlay.fileName} (${doc.referenceOverlay.naturalWidth.toLocaleString()}×${doc.referenceOverlay.naturalHeight.toLocaleString()} px)`
                : "Overlay massive 10K+ maps, drag a Split Wipe curtain, spotlight Diff Glow, or 2-Point Align landmarks."}
            </div>
            <button
              type="button"
              style={pillBtnStyle(true, "#38BDF8")}
              onClick={() => st.toggleReferencePanel(true)}
            >
              {doc.referenceOverlay ? "Open Reference Trace Studio" : "Load Reference Map / Trace Image"}
            </button>
          </div>
        </div>
      </details>

      {/* Direct Link to Canonical Travel Scale & Overland Hex Grid Studio (M) */}
      <div
        style={{
          padding: 8,
          borderRadius: 7,
          background: "rgba(56, 189, 248, 0.07)",
          border: "1px solid rgba(56, 189, 248, 0.25)",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        <div style={{ fontSize: 10, color: "var(--text-muted)", lineHeight: 1.35 }}>
          Scale calibration (<strong>{world.overlays.scaleBar.milesPerCell} {world.overlays.scaleBar.unit}/cell</strong>), travel speeds &amp; Hex / Lat-Lon grids live in the dedicated Travel Ruler Studio.
        </div>
        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ width: "100%", justifyContent: "center", fontSize: 10.5, color: "#7DD3FC" }}
          onClick={() => st.setActiveTool("measure")}
        >
          <Ruler size={12} /> Open Scale, Travel Speed &amp; Hex Grid (M)
        </button>
      </div>
        </>
      )}
    </div>
  );
};
