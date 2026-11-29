/**
 * 9 Wonderdraft-Parity Cartography Themes + Saveable Custom Themes +
 * Curated Surface Texture Catalogs + Overland Biome Palette Kits.
 */

import { resolveBundledAssetUrl } from "@/engine/bundledAssetBase";
import { BUNDLED_CARTOGRAPHY_FONTS } from "@/engine/fontLibraryEngine";
import type {
  WorldBiomeBlendMode,
  WorldBiomeBrushPattern,
  WorldLabelBoxStyle,
  WorldLabelCategory,
  WorldThemeConfig,
} from "@/types/map";

export interface WorldSurfaceFinishPreset {
  id: "aged_vellum" | "clean_atlas" | "sea_chart" | "painted_relief" | "trofraderra_vellum";
  label: string;
  subtitle: string;
  patch: Partial<WorldThemeConfig>;
}

/**
 * Curated 1-click non-destructive surface finishing recipes that tune paper, ocean texture,
 * coastal stain, mottling, relief, and symbol-paper unification while preserving base palette & frame.
 */
export const WORLD_SURFACE_FINISH_PRESETS: WorldSurfaceFinishPreset[] = [
  {
    id: "aged_vellum",
    label: "Aged Vellum",
    subtitle: "Cold-press rag & warm coastal stain",
    patch: {
      landTextureAssetId: "world-atlas/textures/world_paper_coldpress_rag_hq.png",
      oceanTextureAssetId: "world-atlas/textures/world_ocean_antique_parchment_sea_hq.png",
      coastalInnerStainStrength: 0.78,
      coastalInnerStainWidth: 1.2,
      oceanMottleStrength: 0.64,
      symbolPaperIntegration: 0.66,
      paperToothEmboss: 0.85,
      inkAbsorptionStrength: 0.78,
      symbolGroundingStrength: 0.78,
      trailHandInkedStrength: 0.56,
      labelPrintBlendStrength: 0.68,
      printOverOverlays: true,
      terrainReliefStrength: 0.24,
      paperGrainStrength: 0.62,
      vignetteStrength: 0.44,
    },
  },
  {
    id: "clean_atlas",
    label: "Clean Atlas",
    subtitle: "Crisp parchment, light grain & stain",
    patch: {
      landTextureAssetId: "world-atlas/textures/world_paper_aged_parchment.png",
      oceanTextureAssetId: "world-atlas/textures/world_ocean_parchment_sea.png",
      coastalInnerStainStrength: 0.22,
      paperGrainStrength: 0.28,
      oceanMottleStrength: 0.18,
      symbolPaperIntegration: 0.24,
      paperToothEmboss: 0.55,
      inkAbsorptionStrength: 0.45,
      symbolGroundingStrength: 0.5,
      trailHandInkedStrength: 0.2,
      labelPrintBlendStrength: 0.35,
      printOverOverlays: true,
      terrainReliefStrength: 0.12,
      vignetteStrength: 0.24,
    },
  },
  {
    id: "sea_chart",
    label: "Weathered Sea Chart",
    subtitle: "Tea-stained vellum & heavy patina",
    patch: {
      landTextureAssetId: "world-atlas/textures/world_paper_tea_stained_vellum_hq.png",
      oceanTextureAssetId: "world-atlas/textures/world_ocean_weathered_vellum_hq.png",
      coastalInnerStainStrength: 0.88,
      coastalInnerStainWidth: 1.35,
      oceanMottleStrength: 0.82,
      symbolPaperIntegration: 0.82,
      paperToothEmboss: 0.92,
      inkAbsorptionStrength: 0.88,
      symbolGroundingStrength: 0.82,
      trailHandInkedStrength: 0.72,
      labelPrintBlendStrength: 0.76,
      printOverOverlays: true,
      terrainReliefStrength: 0.18,
      vignetteStrength: 0.58,
    },
  },
  {
    id: "painted_relief",
    label: "Painted Relief",
    subtitle: "Pronounced hillshade & lush coast",
    patch: {
      landTextureAssetId: "world-atlas/textures/world_paper_coldpress_rag_hq.png",
      oceanTextureAssetId: "world-atlas/textures/world_ocean_stormy_vellum_hq.png",
      terrainReliefStrength: 0.52,
      symbolPaperIntegration: 0.56,
      paperToothEmboss: 0.76,
      inkAbsorptionStrength: 0.68,
      symbolGroundingStrength: 0.84,
      trailHandInkedStrength: 0.46,
      labelPrintBlendStrength: 0.58,
      printOverOverlays: true,
      coastalInnerStainStrength: 0.55,
      oceanMottleStrength: 0.52,
    },
  },
  {
    id: "trofraderra_vellum",
    label: "Tro'fraderra Vellum",
    subtitle: "Fibrous aged vellum & slate-sepia ocean",
    patch: {
      landTextureAssetId: "world-atlas/textures/world_paper_aged_vellum_fiber_hq.png",
      oceanTextureAssetId: "world-atlas/textures/world_ocean_slate_vellum_hq.png",
      landTextureStrength: 0.72,
      oceanTextureStrength: 0.90,
      oceanTexturePigment: 0.42,
      coastalInnerStainStrength: 0.34,
      coastalInnerStainWidth: 0.78,
      coastalInnerStainHex: "#6B4E28",
      coastalBeachTintHex: "#87713E",
      coastalBeachTintStrength: 0.54,
      coastalBeachTintWidth: 1.05,
      coastalShoreHaloHex: "#8A9476",
      coastalShoreHaloStrength: 0.64,
      coastalShoreHaloWidth: 1.35,
      coastlineInkHex: "#49361B",
      coastlineWidthPx: 1.7,
      coastalEffect: "soft_shadow",
      coastalEffectColorHex: "#2E3224",
      coastalVignetteStrength: 0.26,
      coastalShadowWidth: 0.52,
      oceanMottleStrength: 0.36,
      paperGrainStrength: 0.46,
      paperEdgePatinaStrength: 0.42,
      symbolPaperIntegration: 0.74,
      paperToothEmboss: 0.86,
      inkAbsorptionStrength: 0.80,
      symbolGroundingStrength: 0.78,
      trailHandInkedStrength: 0.52,
      labelPrintBlendStrength: 0.66,
      printOverOverlays: true,
      terrainReliefStrength: 0.16,
      vignetteStrength: 0.26,
      vignetteColorHex: "#1B150E",
      fontFamilyDisplay: "'Compass Quill', 'Cinzel', Georgia, serif",
      fontFamilyBody: "'Wayfarer Nib', 'EB Garamond', Georgia, serif",
    },
  },
];

export interface WorldShorelinePreset {
  id: string;
  label: string;
  subtitle: string;
  patch: Partial<WorldThemeConfig>;
}

/** 1-Click Shoreline & Beach-Line Tinting presets (inner beach rim + combinable water-side shallow beach halo) */
export const WORLD_SHORELINE_PRESETS: WorldShorelinePreset[] = [
  {
    id: "antique_mist",
    label: "Antique Mist",
    subtitle: "Warm olive-umber beach rim & misty sage shallow water",
    patch: {
      coastlineInkHex: "#49361B",
      coastlineWidthPx: 1.7,
      coastalEffect: "soft_shadow",
      coastalEffectColorHex: "#2E3224",
      coastalVignetteStrength: 0.26,
      coastalShadowWidth: 0.52,
      coastalInnerStainHex: "#6B4E28",
      coastalInnerStainStrength: 0.34,
      coastalInnerStainWidth: 0.78,
      coastalBeachTintHex: "#87713E",
      coastalBeachTintStrength: 0.54,
      coastalBeachTintWidth: 1.05,
      coastalShoreHaloHex: "#8A9476",
      coastalShoreHaloStrength: 0.64,
      coastalShoreHaloWidth: 1.35,
    },
  },
  {
    id: "golden_sand",
    label: "Golden Sand",
    subtitle: "Sunlit sandy shore & translucent coastal shallows",
    patch: {
      coastlineInkHex: "#543E24",
      coastlineWidthPx: 1.5,
      coastalEffect: "ripples",
      coastalEffectColorHex: "#6B868C",
      coastalVignetteStrength: 0.22,
      coastalShadowWidth: 0.55,
      coastalInnerStainStrength: 0.22,
      coastalBeachTintHex: "#DFC78B",
      coastalBeachTintStrength: 0.62,
      coastalBeachTintWidth: 1.15,
      coastalShoreHaloHex: "#8AB8B2",
      coastalShoreHaloStrength: 0.64,
      coastalShoreHaloWidth: 1.35,
    },
  },
  {
    id: "turquoise_reef",
    label: "Turquoise Reef",
    subtitle: "Coral-sand beaches & glowing tropical reef shelf",
    patch: {
      coastlineInkHex: "#4A3B28",
      coastlineWidthPx: 1.4,
      coastalEffect: "ripples",
      coastalEffectColorHex: "#4AA0A6",
      coastalVignetteStrength: 0.18,
      coastalShadowWidth: 0.45,
      coastalInnerStainStrength: 0.14,
      coastalBeachTintHex: "#EAD9A8",
      coastalBeachTintStrength: 0.68,
      coastalBeachTintWidth: 1.2,
      coastalShoreHaloHex: "#5EC4BC",
      coastalShoreHaloStrength: 0.76,
      coastalShoreHaloWidth: 1.55,
    },
  },
  {
    id: "stormy_cliff",
    label: "Stormy Cliff",
    subtitle: "Dark weathered coast rim & cool seafoam surf mist",
    patch: {
      coastlineInkHex: "#2A241E",
      coastlineWidthPx: 1.8,
      coastalEffect: "soft_shadow",
      coastalEffectColorHex: "#192024",
      coastalVignetteStrength: 0.44,
      coastalShadowWidth: 0.72,
      coastalInnerStainHex: "#4E3E2D",
      coastalInnerStainStrength: 0.46,
      coastalBeachTintHex: "#6A5C48",
      coastalBeachTintStrength: 0.42,
      coastalBeachTintWidth: 0.9,
      coastalShoreHaloHex: "#7F9296",
      coastalShoreHaloStrength: 0.54,
      coastalShoreHaloWidth: 1.1,
    },
  },
  {
    id: "clean_ink",
    label: "Clean Ink",
    subtitle: "Crisp vintage ink coastline without beach tinting",
    patch: {
      coastalBeachTintStrength: 0,
      coastalShoreHaloStrength: 0,
      coastalInnerStainStrength: 0.18,
      coastalVignetteStrength: 0.24,
      coastalShadowWidth: 0.6,
    },
  },
];

export interface WorldLabelStylePreset {
  id: string;
  label: string;
  category: WorldLabelCategory;
  fontRole: "display" | "body";
  /** Optional explicit CSS font-family stack (used by custom presets or themed built-ins) */
  fontFamily?: string;
  fontSizePx: number;
  bold: boolean;
  italic: boolean;
  uppercase: boolean;
  colorHex: string;
  outlineColorHex: string;
  outlineWidth: number;
  haloBlur: number;
  letterSpacing: number;
  lineHeight?: number;
  opacity?: number;
  boxStyle: WorldLabelBoxStyle;
  shadowColorHex?: string;
  isCustom?: boolean;
}

export const WORLD_LABEL_STYLE_PRESETS: WorldLabelStylePreset[] = [
  {
    id: "title",
    label: "Title",
    category: "continent",
    fontRole: "display",
    fontFamily: "'Compass Quill', 'Cinzel', Georgia, serif",
    fontSizePx: 34,
    bold: true,
    italic: false,
    uppercase: false,
    colorHex: "#0D0A07",
    outlineColorHex: "#ECE0C2",
    outlineWidth: 1.5,
    haloBlur: 2.5,
    letterSpacing: 2.4,
    boxStyle: "none",
    shadowColorHex: "rgba(0, 0, 0, 0.52)",
  },
  {
    id: "continent",
    label: "Continent",
    category: "continent",
    fontRole: "display",
    fontFamily: "'Compass Quill', 'Cinzel', Georgia, serif",
    fontSizePx: 20,
    bold: true,
    italic: false,
    uppercase: true,
    colorHex: "#1E140B",
    outlineColorHex: "#EFE2C4",
    outlineWidth: 1.2,
    haloBlur: 2.0,
    letterSpacing: 4.5,
    boxStyle: "none",
  },
  {
    id: "ocean",
    label: "Ocean",
    category: "ocean",
    fontRole: "display",
    fontFamily: "'Vellum Chancery', 'IM Fell English', Georgia, serif",
    fontSizePx: 14,
    bold: true,
    italic: true,
    uppercase: false,
    colorHex: "#AD9454",
    outlineColorHex: "#14100A",
    outlineWidth: 1.0,
    haloBlur: 4,
    letterSpacing: 2.0,
    boxStyle: "none",
    shadowColorHex: "rgba(10, 9, 7, 0.65)",
  },
  {
    id: "region",
    label: "Region",
    category: "region",
    fontRole: "display",
    fontFamily: "'Vellum Chancery', 'IM Fell English', Georgia, serif",
    fontSizePx: 12.5,
    bold: true,
    italic: true,
    uppercase: false,
    colorHex: "#1A120A",
    outlineColorHex: "rgba(235, 224, 198, 0.88)",
    outlineWidth: 0.9,
    haloBlur: 2,
    letterSpacing: 1.2,
    boxStyle: "none",
  },
  {
    id: "capital",
    label: "Capital",
    category: "city",
    fontRole: "body",
    fontFamily: "'Wayfarer Nib', 'EB Garamond', Georgia, serif",
    fontSizePx: 11.5,
    bold: true,
    italic: false,
    uppercase: false,
    colorHex: "#140E09",
    outlineColorHex: "#ECE2C8",
    outlineWidth: 0.9,
    haloBlur: 0,
    letterSpacing: 0.3,
    boxStyle: "none",
  },
  {
    id: "village",
    label: "Village",
    category: "river",
    fontRole: "body",
    fontFamily: "'Wayfarer Nib', 'EB Garamond', Georgia, serif",
    fontSizePx: 6.8,
    bold: true,
    italic: false,
    uppercase: false,
    colorHex: "#15100A",
    outlineColorHex: "#EBE0C4",
    outlineWidth: 0.6,
    haloBlur: 0,
    letterSpacing: 0.15,
    boxStyle: "none",
  },
  {
    id: "landmark",
    label: "Landmark",
    category: "mountain",
    fontRole: "display",
    fontFamily: "'Vellum Chancery', 'IM Fell English', Georgia, serif",
    fontSizePx: 9.2,
    bold: true,
    italic: false,
    uppercase: false,
    colorHex: "#2B1B10",
    outlineColorHex: "#EFE4C8",
    outlineWidth: 0.75,
    haloBlur: 2.5,
    letterSpacing: 0.6,
    boxStyle: "none",
  },
  {
    id: "banner",
    label: "Banner",
    category: "banner",
    fontRole: "display",
    fontFamily: "'Compass Quill', 'Cinzel', Georgia, serif",
    fontSizePx: 22,
    bold: true,
    italic: false,
    uppercase: true,
    colorHex: "#26190D",
    outlineColorHex: "#F4E9CE",
    outlineWidth: 0,
    haloBlur: 0,
    letterSpacing: 3.0,
    boxStyle: "scroll",
  },
];

export interface WorldTextureOption {
  id: string;
  label: string;
  assetId: string;
  previewUrl: string;
  tintHex: string;
}

const makeTexOpt = (
  id: string,
  label: string,
  fileName: string,
  tintHex: string,
): WorldTextureOption => ({
  id,
  label,
  assetId: `world-atlas/textures/${fileName}`,
  previewUrl: resolveBundledAssetUrl(`world-atlas-cc0/textures/${fileName}`),
  tintHex,
});

export const WORLD_LAND_TEXTURES: WorldTextureOption[] = [
  makeTexOpt("aged_vellum_fiber_hq", "Fibrous Vellum", "world_paper_aged_vellum_fiber_hq.png", "#DDD2B8"),
  makeTexOpt("coldpress_rag_hq", "Cold-Press Rag", "world_paper_coldpress_rag_hq.png", "#E3D6B7"),
  makeTexOpt("tea_stained_vellum_hq", "Tea-Stained Vellum", "world_paper_tea_stained_vellum_hq.png", "#D8C295"),
  makeTexOpt("antique_rag_hq", "Antique Rag HQ", "world_paper_antique_rag_hq.png", "#ECDFC2"),
  makeTexOpt("aged_parchment", "Aged Parchment", "world_paper_aged_parchment.png", "#D2BA93"),
  makeTexOpt("antique_vellum", "Linen Vellum", "world_paper_antique_vellum.png", "#DFD0B4"),
  makeTexOpt("vibrant_atlas", "Atlas Ivory", "world_paper_vibrant_atlas.png", "#DFD9C1"),
  makeTexOpt("worn_pirate", "Worn Linen", "world_paper_worn_pirate.png", "#B79970"),
  makeTexOpt("desert_ochre", "Desert Ochre", "world_paper_desert_ochre.png", "#D5B27D"),
  makeTexOpt("fey_sylvan", "Sylvan Sage", "world_paper_fey_sylvan.png", "#C8D4B8"),
  makeTexOpt("ink_wash", "Rice Paper", "world_paper_ink_wash.png", "#DFD9CC"),
  makeTexOpt("feudal_mono", "Feudal Grain", "world_paper_feudal_mono.png", "#D6D1C9"),
  makeTexOpt("pastel_story", "Story Cream", "world_paper_pastel_story.png", "#ECE2D3"),
  makeTexOpt("tundra_frost", "Arctic Frost", "world_paper_tundra_frost.png", "#D3DFE5"),
  makeTexOpt("volcanic_ash", "Volcanic Ash", "world_paper_volcanic_ash.png", "#3E3836"),
  makeTexOpt("obsidian_night", "Obsidian Slate", "world_paper_obsidian_night.png", "#252A37"),
  makeTexOpt("cartographer_grid", "Blueprint Grid", "world_paper_cartographer_grid.png", "#2B496F"),
];

export const WORLD_OCEAN_TEXTURES: WorldTextureOption[] = [
  makeTexOpt("slate_vellum_hq", "Slate & Sepia", "world_ocean_slate_vellum_hq.png", "#4C5A5B"),
  makeTexOpt("antique_parchment_sea_hq", "Antique Sea Chart", "world_ocean_antique_parchment_sea_hq.png", "#5B5C4E"),
  makeTexOpt("stormy_vellum_hq", "Stormy Vellum", "world_ocean_stormy_vellum_hq.png", "#3E4140"),
  makeTexOpt("weathered_vellum_hq", "Weathered Vellum", "world_ocean_weathered_vellum_hq.png", "#616354"),
  makeTexOpt("parchment_sea", "Parchment Sea", "world_ocean_parchment_sea.png", "#9DA9A1"),
  makeTexOpt("pirate_sepia", "Pirate Sepia", "world_ocean_pirate_sepia.png", "#948165"),
  makeTexOpt("azure_atlas", "Azure Atlas", "world_ocean_azure_atlas.png", "#598EAC"),
  makeTexOpt("deep_nautical", "Deep Nautical", "world_ocean_deep_nautical.png", "#315A78"),
  makeTexOpt("coral_lagoon", "Coral Lagoon", "world_ocean_coral_lagoon.png", "#4EA5AC"),
  makeTexOpt("stormy_indigo", "Storm Indigo", "world_ocean_stormy_indigo.png", "#2B3E54"),
  makeTexOpt("ink_monochrome", "Ink Wash Sea", "world_ocean_ink_monochrome.png", "#B2AEA6"),
  makeTexOpt("midnight_abyss", "Midnight Abyss", "world_ocean_midnight_abyss.png", "#121B2A"),
  makeTexOpt("freshwater", "Freshwater", "world_ocean_freshwater.png", "#71AABA"),
  makeTexOpt("blueprint", "Blueprint", "world_ocean_blueprint.png", "#1E3D65"),
  makeTexOpt("celestial_stars", "Celestial Stars", "world_ocean_celestial_stars.png", "#101527"),
];

export const WORLD_THEMES: WorldThemeConfig[] = [
  {
    id: "parchment",
    name: "Aged Parchment (Classic)",
    shortLabel: "Parchment",
    oceanColorHex: "#9BB0AC",
    oceanDeepColorHex: "#6E8888",
    oceanStainHex: "#879A92",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_parchment_sea.png",
    landBaseColorHex: "#E3CFA8",
    landTextureAssetId: "world-atlas/textures/world_paper_aged_parchment.png",
    coastlineInkHex: "#3C2B1E",
    coastlineWidthPx: 2.2,
    coastalEffect: "ripples",
    coastalRippleCount: 3,
    coastalEffectColorHex: "#4E6666",
    coastalVignetteStrength: 0.45,
    freshwaterColorHex: "#8CB5BC",
    freshwaterRimHex: "#4A3A2C",
    vignetteStrength: 0.36,
    paperGrainStrength: 0.28,
    symbolPaperIntegration: 0.42,
    paperToothEmboss: 0.78,
    inkAbsorptionStrength: 0.68,
    symbolGroundingStrength: 0.70,
    trailHandInkedStrength: 0.42,
    labelPrintBlendStrength: 0.54,
    printOverOverlays: true,
    terrainReliefStrength: 0.16,
    fontFamilyDisplay: "'Compass Quill', 'Cinzel', Georgia, serif",
    fontFamilyBody: "'Wayfarer Nib', 'EB Garamond', Georgia, 'Palatino Linotype', serif",
    labelColorHex: "#2C1E14",
    labelOutlineHex: "#EFE2C4",
    frameStyle: "classic_double",
    frameColorHex: "#4A3624",
    defaultTrailColorHex: "#6E462C",
  },
  {
    id: "vibrant_atlas",
    name: "Vibrant Atlas (Avoro)",
    shortLabel: "Vibrant Atlas",
    oceanColorHex: "#5C9EC0",
    oceanDeepColorHex: "#2F668E",
    oceanStainHex: "#4684A8",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_azure_atlas.png",
    landBaseColorHex: "#CED8A6",
    landTextureAssetId: "world-atlas/textures/world_paper_vibrant_atlas.png",
    coastlineInkHex: "#364638",
    coastlineWidthPx: 1.9,
    coastalEffect: "glow",
    coastalRippleCount: 2,
    coastalEffectColorHex: "#B8E6F5",
    coastalVignetteStrength: 0.35,
    freshwaterColorHex: "#62B2CE",
    freshwaterRimHex: "#355C6E",
    vignetteStrength: 0.22,
    paperGrainStrength: 0.16,
    fontFamilyDisplay: "'Spectral SC', 'Cinzel', Georgia, serif",
    fontFamilyBody: "'Cormorant Garamond', Georgia, serif",
    labelColorHex: "#1E2822",
    labelOutlineHex: "#F5F2E4",
    frameStyle: "ornate_gold",
    frameColorHex: "#A8843E",
    defaultTrailColorHex: "#7A4C2E",
  },
  {
    id: "ink_wash",
    name: "Eastward Ink & Wash",
    shortLabel: "Ink & Wash",
    oceanColorHex: "#C9D0CE",
    oceanDeepColorHex: "#9DA8AA",
    oceanStainHex: "#B5BEBC",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_ink_monochrome.png",
    landBaseColorHex: "#EAE2D2",
    landTextureAssetId: "world-atlas/textures/world_paper_ink_wash.png",
    coastlineInkHex: "#242220",
    coastlineWidthPx: 2.6,
    coastalEffect: "wave_lines",
    coastalRippleCount: 4,
    coastalEffectColorHex: "#4D5456",
    coastalVignetteStrength: 0.32,
    freshwaterColorHex: "#A8BEB8",
    freshwaterRimHex: "#2E302E",
    vignetteStrength: 0.28,
    paperGrainStrength: 0.24,
    symbolPaperIntegration: 0.46,
    paperToothEmboss: 0.80,
    inkAbsorptionStrength: 0.76,
    symbolGroundingStrength: 0.65,
    trailHandInkedStrength: 0.50,
    labelPrintBlendStrength: 0.64,
    printOverOverlays: true,
    fontFamilyDisplay: "'IM Fell English', Georgia, serif",
    fontFamilyBody: "'EB Garamond', Georgia, serif",
    labelColorHex: "#1F1D1B",
    labelOutlineHex: "#F5F0E4",
    frameStyle: "feudal_ink",
    frameColorHex: "#2C2824",
    defaultTrailColorHex: "#8C332B",
  },
  {
    id: "feudal_mono",
    name: "Feudal Monochrome Ink",
    shortLabel: "Feudal Ink",
    oceanColorHex: "#CFC9BC",
    oceanDeepColorHex: "#B4AC9E",
    oceanStainHex: "#C2BBB0",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_ink_monochrome.png",
    landBaseColorHex: "#EBE5D8",
    landTextureAssetId: "world-atlas/textures/world_paper_feudal_mono.png",
    coastlineInkHex: "#1A1714",
    coastlineWidthPx: 2.8,
    coastalEffect: "hatch",
    coastalRippleCount: 3,
    coastalEffectColorHex: "#3A3530",
    coastalVignetteStrength: 0.28,
    freshwaterColorHex: "#D6D0C4",
    freshwaterRimHex: "#26221E",
    vignetteStrength: 0.3,
    paperGrainStrength: 0.3,
    symbolPaperIntegration: 0.58,
    paperToothEmboss: 0.86,
    inkAbsorptionStrength: 0.84,
    symbolGroundingStrength: 0.60,
    trailHandInkedStrength: 0.62,
    labelPrintBlendStrength: 0.72,
    printOverOverlays: true,
    fontFamilyDisplay: "'Grenze Gotisch', Georgia, serif",
    fontFamilyBody: "'IM Fell English', Georgia, serif",
    labelColorHex: "#181512",
    labelOutlineHex: "#F4EFE2",
    frameStyle: "feudal_ink",
    frameColorHex: "#221E1A",
    defaultTrailColorHex: "#383028",
  },
  {
    id: "pirate_chart",
    name: "Worn Pirate Sea Chart",
    shortLabel: "Pirate Chart",
    oceanColorHex: "#A6906E",
    oceanDeepColorHex: "#7A6448",
    oceanStainHex: "#927A58",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_pirate_sepia.png",
    landBaseColorHex: "#D5B886",
    landTextureAssetId: "world-atlas/textures/world_paper_worn_pirate.png",
    coastlineInkHex: "#301E12",
    coastlineWidthPx: 2.5,
    coastalEffect: "ripples",
    coastalRippleCount: 4,
    coastalEffectColorHex: "#543B24",
    coastalVignetteStrength: 0.52,
    freshwaterColorHex: "#8FA08A",
    freshwaterRimHex: "#3A2618",
    vignetteStrength: 0.5,
    paperGrainStrength: 0.38,
    symbolPaperIntegration: 0.62,
    paperToothEmboss: 0.86,
    inkAbsorptionStrength: 0.80,
    symbolGroundingStrength: 0.74,
    trailHandInkedStrength: 0.64,
    labelPrintBlendStrength: 0.68,
    printOverOverlays: true,
    terrainReliefStrength: 0.16,
    fontFamilyDisplay: "'Pirata One', Georgia, serif",
    fontFamilyBody: "'IM Fell English', Georgia, serif",
    labelColorHex: "#2B190D",
    labelOutlineHex: "#E8D2A6",
    frameStyle: "torn_parchment",
    frameColorHex: "#4E341E",
    defaultTrailColorHex: "#9A281E",
  },
  {
    id: "pastel_story",
    name: "Storybook Pastel",
    shortLabel: "Storybook",
    oceanColorHex: "#A7CDD8",
    oceanDeepColorHex: "#7CAFC2",
    oceanStainHex: "#94BFD0",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_freshwater.png",
    landBaseColorHex: "#F2E6CE",
    landTextureAssetId: "world-atlas/textures/world_paper_pastel_story.png",
    coastlineInkHex: "#5B4A3E",
    coastlineWidthPx: 1.8,
    coastalEffect: "stipple",
    coastalRippleCount: 2,
    coastalEffectColorHex: "#628E9E",
    coastalVignetteStrength: 0.24,
    freshwaterColorHex: "#8FC8D6",
    freshwaterRimHex: "#5C7E8C",
    vignetteStrength: 0.18,
    paperGrainStrength: 0.16,
    fontFamilyDisplay: "'Almendra', Georgia, serif",
    fontFamilyBody: "'EB Garamond', Georgia, serif",
    labelColorHex: "#3D2F26",
    labelOutlineHex: "#FFF8EC",
    frameStyle: "classic_double",
    frameColorHex: "#8B745E",
    defaultTrailColorHex: "#9C6B4E",
  },
  {
    id: "obsidian_night",
    name: "Obsidian Starlight Night",
    shortLabel: "Obsidian Night",
    oceanColorHex: "#172234",
    oceanDeepColorHex: "#0D1522",
    oceanStainHex: "#1E2D44",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_midnight_abyss.png",
    landBaseColorHex: "#2D3647",
    landTextureAssetId: "world-atlas/textures/world_paper_obsidian_night.png",
    coastlineInkHex: "#C9A255",
    coastlineWidthPx: 2.0,
    coastalEffect: "glow",
    coastalRippleCount: 3,
    coastalEffectColorHex: "#4D8CB8",
    coastalVignetteStrength: 0.42,
    freshwaterColorHex: "#265578",
    freshwaterRimHex: "#7AA4C4",
    vignetteStrength: 0.42,
    paperGrainStrength: 0.18,
    fontFamilyDisplay: "'Cinzel Decorative', 'Cinzel', Georgia, serif",
    fontFamilyBody: "'Cormorant Garamond', Georgia, serif",
    labelColorHex: "#F4E4BC",
    labelOutlineHex: "#0C111C",
    frameStyle: "ornate_gold",
    frameColorHex: "#C9A255",
    defaultTrailColorHex: "#E5A93C",
  },
  {
    id: "nautical_blueprint",
    name: "Nautical Architect Blueprint",
    shortLabel: "Blueprint",
    oceanColorHex: "#1E426D",
    oceanDeepColorHex: "#142D4E",
    oceanStainHex: "#244D7D",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_blueprint.png",
    landBaseColorHex: "#2B5B91",
    landTextureAssetId: "world-atlas/textures/world_ocean_blueprint.png",
    coastlineInkHex: "#D8EEFF",
    coastlineWidthPx: 2.2,
    coastalEffect: "ripples",
    coastalRippleCount: 3,
    coastalEffectColorHex: "#8CC4F0",
    coastalVignetteStrength: 0.34,
    freshwaterColorHex: "#1A3D66",
    freshwaterRimHex: "#B8E0FF",
    vignetteStrength: 0.32,
    paperGrainStrength: 0.14,
    fontFamilyDisplay: "'JetBrains Mono', monospace",
    fontFamilyBody: "'JetBrains Mono', monospace",
    labelColorHex: "#EDF6FF",
    labelOutlineHex: "#0F243E",
    frameStyle: "nautical_degree",
    frameColorHex: "#B8DEFF",
    defaultTrailColorHex: "#F5D06B",
  },
  {
    id: "aged_antique",
    name: "Weathered Antique Atlas",
    shortLabel: "Antique Atlas",
    oceanColorHex: "#66644E",
    oceanDeepColorHex: "#29291B",
    oceanStainHex: "#4D4026",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_weathered_vellum_hq.png",
    landBaseColorHex: "#DFD7B3",
    landTextureAssetId: "world-atlas/textures/world_paper_antique_rag_hq.png",
    coastlineInkHex: "#4A3822",
    coastlineWidthPx: 1.5,
    coastalEffect: "soft_shadow",
    coastalRippleCount: 2,
    coastalEffectColorHex: "#2E3224",
    coastalVignetteStrength: 0.34,
    coastalInnerStainHex: "#7A5526",
    coastalInnerStainStrength: 0.52,
    coastalInnerStainWidth: 0.95,
    coastalBeachTintHex: "#87713E",
    coastalBeachTintStrength: 0.52,
    coastalBeachTintWidth: 1.05,
    coastalShoreHaloHex: "#8A9476",
    coastalShoreHaloStrength: 0.64,
    coastalShoreHaloWidth: 1.35,
    coastalShadowWidth: 0.85,
    oceanMottleStrength: 0.68,
    landTextureScale: 1.0,
    oceanTextureScale: 1.15,
    landTextureStrength: 0.78,
    oceanTextureStrength: 0.88,
    symbolPaperIntegration: 0.68,
    paperToothEmboss: 0.85,
    inkAbsorptionStrength: 0.78,
    symbolGroundingStrength: 0.76,
    trailHandInkedStrength: 0.52,
    labelPrintBlendStrength: 0.66,
    printOverOverlays: true,
    terrainReliefStrength: 0.22,
    vignetteColorHex: "#181108",
    freshwaterColorHex: "#5C7458",
    freshwaterRimHex: "#42392A",
    vignetteStrength: 0.68,
    paperGrainStrength: 0.38,
    fontFamilyDisplay: "'Compass Quill', 'Cinzel', Georgia, serif",
    fontFamilyBody: "'Wayfarer Nib', 'EB Garamond', Georgia, 'Palatino Linotype', serif",
    labelColorHex: "#261B12",
    labelOutlineHex: "#E8DDB8",
    frameStyle: "stepped_ivory",
    frameColorHex: "#EFE4CC",
    defaultTrailColorHex: "#382B1E",
  },
  {
    id: "dc_classic",
    name: "DC Classic",
    shortLabel: "DC Classic",
    oceanColorHex: "#5C6A68",
    oceanDeepColorHex: "#3B494C",
    oceanStainHex: "#6C5E46",
    oceanTextureAssetId: "world-atlas/textures/world_ocean_slate_vellum_hq.png",
    landBaseColorHex: "#D4C9A2",
    landTextureAssetId: "world-atlas/textures/world_paper_aged_vellum_fiber_hq.png",
    coastlineInkHex: "#49361B",
    coastlineWidthPx: 1.7,
    coastalEffect: "soft_shadow",
    coastalRippleCount: 2,
    coastalEffectColorHex: "#2E3224",
    coastalVignetteStrength: 0.26,
    coastalInnerStainHex: "#6B4E28",
    coastalInnerStainStrength: 0.34,
    coastalInnerStainWidth: 0.78,
    coastalBeachTintHex: "#87713E",
    coastalBeachTintStrength: 0.54,
    coastalBeachTintWidth: 1.05,
    coastalShoreHaloHex: "#8A9476",
    coastalShoreHaloStrength: 0.64,
    coastalShoreHaloWidth: 1.35,
    coastalShadowWidth: 0.52,
    oceanShallowSpread: 1.22,
    oceanMottleStrength: 0.36,
    landTextureScale: 1.05,
    oceanTextureScale: 1.48,
    landTextureStrength: 0.72,
    oceanTextureStrength: 0.9,
    oceanTexturePigment: 0.42,
    paperEdgePatinaStrength: 0.42,
    symbolPaperIntegration: 0.74,
    paperToothEmboss: 0.86,
    inkAbsorptionStrength: 0.8,
    symbolGroundingStrength: 0.78,
    trailHandInkedStrength: 0.52,
    labelPrintBlendStrength: 0.66,
    printOverOverlays: true,
    terrainReliefStrength: 0.16,
    vignetteColorHex: "#1B150E",
    freshwaterColorHex: "#5B7477",
    freshwaterRimHex: "#2F2212",
    vignetteStrength: 0.26,
    paperGrainStrength: 0.46,
    fontFamilyDisplay: "'Compass Quill', 'Cinzel', Georgia, serif",
    fontFamilyBody: "'Wayfarer Nib', 'EB Garamond', Georgia, serif",
    fontFamilyRegion: "'Vellum Chancery', 'IM Fell English', Georgia, serif",
    fontFamilyOcean: "'Vellum Chancery', 'IM Fell English', Georgia, serif",
    labelColorHex: "#1B1510",
    labelOutlineHex: "#ECE0BC",
    oceanLabelColorHex: "#C4A662",
    oceanLabelOutlineHex: "#15110D",
    oceanLabelHaloBlur: 4,
    bannerLabelColorHex: "#14100C",
    bannerLabelOutlineHex: "#F1E3BE",
    gridColorHex: "#432A0A",
    frameStyle: "stepped_ivory",
    frameColorHex: "#ECE1C5",
    defaultTrailColorHex: "#201F1B",
  },
];

export interface WorldBiomeSwatch {
  id: string;
  label: string;
  colorHex: string;
  opacity: number;
  recommendedPattern?: WorldBiomeBrushPattern;
  recommendedBlend?: WorldBiomeBlendMode;
}

export type WorldBiomePaletteKitId = "antique" | "forest" | "arid" | "mystic" | "frost_fog" | "storm_fog" | "dusk_brine" | "oceans";

export interface WorldBiomePaletteKit {
  id: WorldBiomePaletteKitId;
  label: string;
  targetHint: "land" | "ocean" | "atmosphere";
  swatches: WorldBiomeSwatch[];
}

export const WORLD_BIOME_SWATCHES: WorldBiomeSwatch[] = [
  { id: "meadow", label: "Lush Meadow", colorHex: "#8DA866", opacity: 0.44 },
  { id: "emerald_jungle", label: "Emerald Jungle", colorHex: "#3E6E24", opacity: 0.68 },
  { id: "deep_forest", label: "Deep Forest", colorHex: "#4A6E36", opacity: 0.56 },
  { id: "dark_taiga", label: "Dark Taiga", colorHex: "#2F3E28", opacity: 0.58 },
  { id: "golden_steppe", label: "Golden Steppe", colorHex: "#C9B472", opacity: 0.48 },
  { id: "sahara_sand", label: "Desert Sand", colorHex: "#DFC082", opacity: 0.52 },
  { id: "red_mesa", label: "Red Badlands", colorHex: "#B56A46", opacity: 0.52 },
  { id: "tundra_snow", label: "Frost Tundra", colorHex: "#DDE8F0", opacity: 0.76 },
  { id: "murky_marsh", label: "Misty Marsh", colorHex: "#627352", opacity: 0.56 },
  { id: "highland_rock", label: "Highland Slate", colorHex: "#8A8476", opacity: 0.50 },
  { id: "arcane_amethyst", label: "Arcane Violet", colorHex: "#5B2B8C", opacity: 0.72 },
  { id: "volcanic_ash", label: "Volcanic Ash", colorHex: "#4A413D", opacity: 0.62 },
];

export const WORLD_OCEAN_SWATCHES: WorldBiomeSwatch[] = [
  { id: "abyssal_shadow", label: "Abyssal Shadow", colorHex: "#151512", opacity: 0.66 },
  { id: "putrid_sea", label: "Putrid Moss Sea", colorHex: "#4A6B1C", opacity: 0.62 },
  { id: "sapphire_trench", label: "Sapphire Trench", colorHex: "#1F366A", opacity: 0.64 },
  { id: "northern_slate", label: "Northern Slate", colorHex: "#3E5B6B", opacity: 0.52 },
  { id: "mourning_violet", label: "Mourning Dusk", colorHex: "#3E2C36", opacity: 0.56 },
  { id: "turquoise_reef", label: "Turquoise Reef", colorHex: "#388E96", opacity: 0.54 },
  { id: "sepia_shoals", label: "Sepia Shallows", colorHex: "#7A6A4E", opacity: 0.46 },
  { id: "somber_mist", label: "Somber Storm", colorHex: "#424D50", opacity: 0.50 },
];

export const WORLD_BIOME_PALETTE_KITS: WorldBiomePaletteKit[] = [
  {
    id: "antique",
    label: "Antique",
    targetHint: "land",
    swatches: [
      { id: "ant_vellum_sand", label: "Pale Chalk", colorHex: "#E8DFC2", opacity: 0.76, recommendedBlend: "opaque" },
      { id: "ant_moss_halo", label: "Moss Wash", colorHex: "#7A9446", opacity: 0.56 },
      { id: "ant_emerald", label: "Antique Jungle", colorHex: "#3D6C1E", opacity: 0.72 },
      { id: "ant_ochre_mt", label: "Ochre Shadow", colorHex: "#9A7A49", opacity: 0.46, recommendedBlend: "multiply" },
      { id: "ant_steppe", label: "Golden Steppe", colorHex: "#D2C088", opacity: 0.52 },
      { id: "ant_fissure", label: "Mud Fissure", colorHex: "#3E2C1B", opacity: 0.76, recommendedPattern: "cracked_earth" },
      { id: "ant_arcane", label: "Arcane Blight", colorHex: "#5C229E", opacity: 0.78 },
      { id: "ant_snow", label: "Glacial Peak", colorHex: "#EDF4F8", opacity: 0.90, recommendedBlend: "opaque" },
    ],
  },
  {
    id: "forest",
    label: "Forest",
    targetHint: "land",
    swatches: WORLD_BIOME_SWATCHES.slice(0, 4).concat([
      WORLD_BIOME_SWATCHES[8],
      { id: "for_pine_needle", label: "Pine Shadow", colorHex: "#24361C", opacity: 0.64, recommendedBlend: "multiply" },
      { id: "for_autumn_ochre", label: "Autumn Canopy", colorHex: "#B86E2E", opacity: 0.58 },
      { id: "for_fern_glade", label: "Fern Glade", colorHex: "#628E3A", opacity: 0.56 },
    ]),
  },
  {
    id: "arid",
    label: "Arid",
    targetHint: "land",
    swatches: [
      WORLD_BIOME_SWATCHES[4],
      WORLD_BIOME_SWATCHES[5],
      WORLD_BIOME_SWATCHES[6],
      { id: "arid_chalk", label: "Salt Flat", colorHex: "#EDE5CE", opacity: 0.82, recommendedBlend: "opaque" },
      { id: "arid_sienna", label: "Burnt Sienna", colorHex: "#8F4A29", opacity: 0.58 },
      { id: "arid_crack", label: "Desert Cracks", colorHex: "#3B2B1C", opacity: 0.78, recommendedPattern: "cracked_earth" },
      WORLD_BIOME_SWATCHES[9],
      { id: "arid_ochre_wash", label: "Sandstone", colorHex: "#C79A5A", opacity: 0.54 },
    ],
  },
  {
    id: "mystic",
    label: "Mystic",
    targetHint: "land",
    swatches: [
      WORLD_BIOME_SWATCHES[10],
      { id: "mys_fey_plum", label: "Fey Twilight", colorHex: "#7A3E82", opacity: 0.62 },
      { id: "mys_frost", label: "Glacial Frost", colorHex: "#E3EFF6", opacity: 0.84, recommendedBlend: "opaque" },
      { id: "mys_teal_fen", label: "Aether Fen", colorHex: "#2E6D6E", opacity: 0.60 },
      WORLD_BIOME_SWATCHES[11],
      { id: "mys_crimson_ash", label: "Ember Scar", colorHex: "#8A2B26", opacity: 0.62 },
      { id: "mys_moon_silver", label: "Moon Mist", colorHex: "#C7CED8", opacity: 0.65, recommendedBlend: "soft_light" },
      { id: "mys_void_ink", label: "Void Shadow", colorHex: "#1E1924", opacity: 0.68, recommendedBlend: "multiply" },
    ],
  },
  {
    id: "frost_fog",
    label: "Frost",
    targetHint: "atmosphere",
    swatches: [
      { id: "fr_snowpack", label: "Glacial Snowpack", colorHex: "#E6ECEE", opacity: 0.78, recommendedPattern: "watercolor_cloud", recommendedBlend: "opaque" },
      { id: "fr_permafrost", label: "Permafrost Slate", colorHex: "#B2C2CA", opacity: 0.48, recommendedPattern: "vellum_mottle", recommendedBlend: "watercolor" },
      { id: "fr_ice_fissure", label: "Ice Fissures", colorHex: "#4A5C68", opacity: 0.56, recommendedPattern: "cracked_earth", recommendedBlend: "multiply" },
      { id: "fr_hoarfrost", label: "Hoarfrost Drift", colorHex: "#F3F7F8", opacity: 0.52, recommendedPattern: "watercolor_cloud", recommendedBlend: "lighten" },
      { id: "fr_tundra_fog", label: "Tundra Fog Bank", colorHex: "#E2EAEB", opacity: 0.42, recommendedPattern: "watercolor_cloud", recommendedBlend: "watercolor" },
      { id: "fr_sea_mist", label: "Freezing Sea Mist", colorHex: "#CEDCE2", opacity: 0.38, recommendedPattern: "watercolor_cloud", recommendedBlend: "soft_light" },
      { id: "fr_glacial_shadow", label: "Glacial Shadow", colorHex: "#5E7382", opacity: 0.44, recommendedPattern: "vellum_mottle", recommendedBlend: "multiply" },
      { id: "fr_arctic_bay", label: "Arctic Bay Ice", colorHex: "#7A98A4", opacity: 0.46, recommendedPattern: "vellum_mottle", recommendedBlend: "color_tint" },
    ],
  },
  {
    id: "storm_fog",
    label: "Storm & Fog",
    targetHint: "atmosphere",
    swatches: [
      { id: "st_sea_fog", label: "Sea-Fog Veil", colorHex: "#C6D0CC", opacity: 0.42, recommendedPattern: "watercolor_cloud", recommendedBlend: "watercolor" },
      { id: "st_ridge_mist", label: "Pale Ridge Mist", colorHex: "#DCE4E2", opacity: 0.38, recommendedPattern: "watercolor_cloud", recommendedBlend: "soft_light" },
      { id: "st_squall_gray", label: "Storm Squall Gray", colorHex: "#6E7F8E", opacity: 0.46, recommendedPattern: "watercolor_cloud", recommendedBlend: "watercolor" },
      { id: "st_indigo_fog", label: "Deep Indigo Fog", colorHex: "#24354F", opacity: 0.44, recommendedPattern: "vellum_mottle", recommendedBlend: "multiply" },
      { id: "st_tempest_shadow", label: "Tempest Shadow", colorHex: "#192434", opacity: 0.48, recommendedPattern: "watercolor_cloud", recommendedBlend: "darken" },
      { id: "st_twilight_haze", label: "Twilight Haze", colorHex: "#4B5F7A", opacity: 0.38, recommendedPattern: "vellum_mottle", recommendedBlend: "color_tint" },
      { id: "st_silver_glow", label: "Silver Cloud Glow", colorHex: "#EAEFEA", opacity: 0.40, recommendedPattern: "watercolor_cloud", recommendedBlend: "lighten" },
      { id: "st_arcane_mist", label: "Arcane Rift Mist", colorHex: "#6D5994", opacity: 0.42, recommendedPattern: "watercolor_cloud", recommendedBlend: "soft_light" },
    ],
  },
  {
    id: "dusk_brine",
    label: "Dusk & Brine",
    targetHint: "atmosphere",
    swatches: [
      { id: "db_dusk_plum", label: "Dusk Plum Shadow", colorHex: "#2C1E34", opacity: 0.42, recommendedPattern: "vellum_mottle", recommendedBlend: "multiply" },
      { id: "db_verdigris", label: "Oxidized Verdigris", colorHex: "#6A7C42", opacity: 0.38, recommendedPattern: "vellum_mottle", recommendedBlend: "color_tint" },
      { id: "db_patina_haze", label: "Patina Sea Haze", colorHex: "#9CB09A", opacity: 0.34, recommendedPattern: "watercolor_cloud", recommendedBlend: "soft_light" },
      { id: "db_brine_mist", label: "Brine Mist", colorHex: "#C6CFC5", opacity: 0.36, recommendedPattern: "watercolor_cloud", recommendedBlend: "watercolor" },
      { id: "db_copper_shoal", label: "Copper Shoal", colorHex: "#8D5428", opacity: 0.46, recommendedPattern: "vellum_mottle", recommendedBlend: "watercolor" },
      { id: "db_kelp_drift", label: "Kelp Drift", colorHex: "#4F6332", opacity: 0.40, recommendedPattern: "vellum_mottle", recommendedBlend: "multiply" },
      { id: "db_ghost_harbor", label: "Ghost Harbor Veil", colorHex: "#C4C2CC", opacity: 0.36, recommendedPattern: "watercolor_cloud", recommendedBlend: "watercolor" },
      { id: "db_amber_doldrums", label: "Amber Doldrums", colorHex: "#B59F76", opacity: 0.34, recommendedPattern: "solid", recommendedBlend: "soft_light" },
    ],
  },
  {
    id: "oceans",
    label: "Oceans",
    targetHint: "ocean",
    swatches: WORLD_OCEAN_SWATCHES,
  },
];

export const WORLD_LABEL_FONT_OPTIONS: Array<{ id: string; label: string; stack: string }> = [
  { id: "theme", label: "Theme Default", stack: "" },
  ...BUNDLED_CARTOGRAPHY_FONTS.map((f) => ({
    id: f.id,
    label: f.label,
    stack: f.stack,
  })),
];

const CUSTOM_THEMES_STORAGE_KEY = "dice-chaos-compass-world-themes-v1";
const LEGACY_CUSTOM_THEMES_STORAGE_KEY = "dice-chaos-maps-world-themes-v1";
const CUSTOM_BIOME_SWATCHES_KEY = "dice-chaos-compass-world-biome-swatches-v1";
const CUSTOM_LABEL_PRESETS_KEY = "dice-chaos-compass-world-label-presets-v1";

let memoryCustomLabelPresets: WorldLabelStylePreset[] | null = null;

export function loadCustomLabelPresets(): WorldLabelStylePreset[] {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(CUSTOM_LABEL_PRESETS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryCustomLabelPresets = parsed;
          return parsed;
        }
      }
    }
  } catch {
    // Fall back to in-memory mirror
  }
  return memoryCustomLabelPresets ? [...memoryCustomLabelPresets] : [];
}

export function saveCustomLabelPreset(preset: WorldLabelStylePreset): WorldLabelStylePreset[] {
  const clean: WorldLabelStylePreset = { ...preset, isCustom: true };
  const existing = loadCustomLabelPresets().filter((p) => p.id !== clean.id);
  const next = [clean, ...existing].slice(0, 16);
  memoryCustomLabelPresets = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CUSTOM_LABEL_PRESETS_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function deleteCustomLabelPreset(presetId: string): WorldLabelStylePreset[] {
  const next = loadCustomLabelPresets().filter((p) => p.id !== presetId);
  memoryCustomLabelPresets = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CUSTOM_LABEL_PRESETS_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function getWorldThemeById(themeId: string): WorldThemeConfig {
  const custom = loadCustomWorldThemes();
  const foundCustom = custom.find((t) => t.id === themeId);
  if (foundCustom) return { ...foundCustom };
  return { ...(WORLD_THEMES.find((t) => t.id === themeId) ?? WORLD_THEMES[0]) };
}

export function loadCustomWorldThemes(): WorldThemeConfig[] {
  try {
    const raw =
      localStorage.getItem(CUSTOM_THEMES_STORAGE_KEY) ??
      localStorage.getItem(LEGACY_CUSTOM_THEMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomWorldTheme(theme: WorldThemeConfig): WorldThemeConfig[] {
  const existing = loadCustomWorldThemes().filter((t) => t.id !== theme.id);
  const next = [theme, ...existing].slice(0, 16);
  try {
    localStorage.setItem(CUSTOM_THEMES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function deleteCustomWorldTheme(themeId: string): WorldThemeConfig[] {
  const next = loadCustomWorldThemes().filter((t) => t.id !== themeId);
  try {
    localStorage.setItem(CUSTOM_THEMES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function loadCustomBiomeSwatches(): WorldBiomeSwatch[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BIOME_SWATCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomBiomeSwatch(swatch: WorldBiomeSwatch): WorldBiomeSwatch[] {
  const existing = loadCustomBiomeSwatches().filter((s) => s.id !== swatch.id);
  const next = [swatch, ...existing].slice(0, 12);
  try {
    localStorage.setItem(CUSTOM_BIOME_SWATCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function deleteCustomBiomeSwatch(swatchId: string): WorldBiomeSwatch[] {
  const next = loadCustomBiomeSwatches().filter((s) => s.id !== swatchId);
  try {
    localStorage.setItem(CUSTOM_BIOME_SWATCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
