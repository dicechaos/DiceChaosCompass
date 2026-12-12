import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Download,
  FileArchive,
  Folder,
  FolderOutput,
  FolderTree,
  Grid,
  Image as ImageIcon,
  Layers,
  Monitor,
  Printer,
} from "lucide-react";
import {
  pickExportDirectory,
  supportsNativeDirectoryPicker,
} from "@/engine/fileSaveService";
import { computeTvCalibration } from "@/engine/geometry";
import { resolveEffectiveTargetProfile } from "@/engine/mapPresets";
import {
  computeDcvttSummaryStats,
  DEFAULT_DCVTT_OPTIONS,
  type DcvttExportOptions,
} from "@/engine/dcvttExport";
import {
  applyExportGridOverridesToDoc,
  buildExportFolderTreePreview,
  computeExportDimensions,
  createLevelSnapshotDoc,
  isTransparentFloorLevel,
  resolveBatchJobs,
  resolveGhostLevelForExportJob,
  resolveInitialExportBattlemapGrid,
  resolveInitialExportGridEnabled,
  resolveInitialExportWorldGrid,
  runBatchExport,
  sanitizePathSegment,
  sortLevelsBottomUp,
  type ExportBattlemapGridOptions,
  type ExportFloorScope,
  type ExportFolderStructure,
  type ExportJobConfig,
  type ExportOutputMode,
  type ExportPresetId,
  type ExportProgress,
  type ExportWorldGridOptions,
} from "@/engine/exportEngine";
import {
  DEFAULT_GHOST_OPTIONS,
  GHOST_TINT_PRESETS,
  resolveGhostTintHex,
  type GhostBlueprintOptions,
  type GhostTintPreset,
} from "@/engine/layerMeta";
import {
  collectAllDocAssetUrls,
  renderMapScene,
  texturePool,
} from "@/engine/sceneRenderer";
import { sortLevelsTopDown, useDocumentStore } from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import { DiceLogo } from "@/ui/common/DiceLogo";
import { ModalDialog } from "@/ui/common/ModalDialog";

const TV_PRESETS = [
  { label: '43" 4K UHD (3840×2160)', diag: 43, w: 3840, h: 2160 },
  { label: '50" 4K UHD (3840×2160)', diag: 50, w: 3840, h: 2160 },
  { label: '55" 4K UHD (3840×2160)', diag: 55, w: 3840, h: 2160 },
  { label: '65" 4K UHD (3840×2160)', diag: 65, w: 3840, h: 2160 },
  { label: '55" 8K UHD (7680×4320)', diag: 55, w: 7680, h: 4320 },
];

const BATTLEMAP_GRID_STYLE_OPTIONS: Array<{
  id: ExportBattlemapGridOptions["type"];
  label: string;
  shortLabel: string;
}> = [
  { id: "square", label: 'Square (1")', shortLabel: "Square" },
  { id: "hex_flat", label: "Hex Flat", shortLabel: "Hex Flat" },
  { id: "hex_pointy", label: "Hex Pointy", shortLabel: "Hex Pointy" },
];

const BATTLEMAP_GRID_SWATCHES: Array<{ hex: string; name: string }> = [
  { hex: "#FFFFFF", name: "Crisp White" },
  { hex: "#F4E8CE", name: "Warm Vellum" },
  { hex: "#1E293B", name: "Slate Ink" },
  { hex: "#000000", name: "Print Black" },
];

const WORLD_GRID_STYLE_OPTIONS: Array<{
  id: ExportWorldGridOptions["style"];
  label: string;
  shortLabel: string;
}> = [
  { id: "hex_flat", label: "Hex Flat", shortLabel: "Hex Flat" },
  { id: "hex_pointy", label: "Hex Pointy", shortLabel: "Hex Pointy" },
  { id: "square", label: "Square", shortLabel: "Square" },
  { id: "lat_lon", label: "Lat / Lon", shortLabel: "Lat/Lon" },
];

const EXPORT_ORG_STORAGE_KEY = "dice-chaos-compass-export-org-v1";
const LEGACY_EXPORT_ORG_STORAGE_KEY = "dice-chaos-maps-export-org-v1";

function loadSavedExportOrg(): {
  outputMode: ExportOutputMode;
  folderStructure: ExportFolderStructure;
  includeMapRootFolder: boolean;
} {
  const defaultMode: ExportOutputMode = supportsNativeDirectoryPicker() ? "folder" : "zip";
  try {
    const raw =
      localStorage.getItem(EXPORT_ORG_STORAGE_KEY) ??
      localStorage.getItem(LEGACY_EXPORT_ORG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const outputMode: ExportOutputMode =
        parsed.outputMode === "folder" ||
        parsed.outputMode === "zip" ||
        parsed.outputMode === "flat"
          ? parsed.outputMode
          : defaultMode;
      const folderStructure: ExportFolderStructure =
        parsed.folderStructure === "by_role" ||
        parsed.folderStructure === "by_file_type" ||
        parsed.folderStructure === "by_floor" ||
        parsed.folderStructure === "flat_in_map"
          ? parsed.folderStructure
          : "by_role";
      return {
        outputMode,
        folderStructure,
        includeMapRootFolder: parsed.includeMapRootFolder !== false,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    outputMode: defaultMode,
    folderStructure: "by_role",
    includeMapRootFolder: true,
  };
}

export const ExportStudioModal: React.FC = () => {
  const open = useDocumentStore((s) => s.exportModalOpen);
  const doc = useDocumentStore((s) =>
    s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const preferences = useDocumentStore((s) => s.preferences);
  const dmPinDisplayStyle = useDocumentStore((s) => s.dmPinDisplayStyle);
  const assetLookup = useVaultStore((s) => s.assetById);
  const idPrefix = useId();
  const canPickDirectory = supportsNativeDirectoryPicker();

  const [config, setConfig] = useState<ExportJobConfig>(() => {
    const savedOrg = loadSavedExportOrg();
    return {
      preset: "tv",
      tvDiagonalInches: preferences.defaultTvDiagonal,
      tvResWidth: preferences.defaultTvWidth,
      tvResHeight: preferences.defaultTvHeight,
      imagePpi: 256,
      upscaleFactor: 1,
      sharpenUpscale: true,
      imageFormat: "png",
      pdfPaper: "letter",
      includeGrid: resolveInitialExportGridEnabled(doc, "tv"),
      battlemapGrid: resolveInitialExportBattlemapGrid(doc),
      worldGrid: resolveInitialExportWorldGrid(doc),
      variantPlayer: true,
      variantDm: true,
      variantDayNight: true,
      variantUvtt: true,
      variantDcvtt: false,
      dcvttOptions: { ...DEFAULT_DCVTT_OPTIONS },
      variantRoofs: false,
      variantGhost: false,
      ghostOptions: { ...DEFAULT_GHOST_OPTIONS, showBadge: false },
      tileSizePx: preferences.exportTileSize,
      floorScope: "active",
      selectedLevelIds: doc.levels.map((lv) => lv.id),
      outputMode: savedOrg.outputMode,
      folderStructure: savedOrg.folderStructure,
      includeMapRootFolder: savedOrg.includeMapRootFolder,
    };
  });

  // Persist user's preferred output packaging & folder organization across sessions
  useEffect(() => {
    try {
      localStorage.setItem(
        EXPORT_ORG_STORAGE_KEY,
        JSON.stringify({
          outputMode: config.outputMode ?? "folder",
          folderStructure: config.folderStructure ?? "by_role",
          includeMapRootFolder: config.includeMapRootFolder !== false,
        }),
      );
    } catch {
      // Ignore storage write errors
    }
  }, [config.outputMode, config.folderStructure, config.includeMapRootFolder]);

  const [previewLevelId, setPreviewLevelId] = useState<string>(doc.activeLevelId);
  const [previewWithGhost, setPreviewWithGhost] = useState<boolean>(false);
  const [splitPct, setSplitPct] = useState(50);
  const [treeOpen, setTreeOpen] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);

  const isWorld = doc.mode === "world";
  const canUseGhost = doc.levels.length > 1;
  const levelsTopDown = useMemo(() => sortLevelsTopDown(doc.levels), [doc.levels]);
  const levelsBottomUp = useMemo(() => sortLevelsBottomUp(doc.levels), [doc.levels]);

  // Keep selectedLevelIds, previewLevelId, Ghost inheritance, and target export preset synchronized when opening or switching documents
  useEffect(() => {
    if (!open) return;
    setPreviewLevelId(doc.activeLevelId);
    const liveState = useDocumentStore.getState();
    const latestDoc =
      liveState.documents.find((d) => d.id === liveState.activeDocId) ?? doc;
    const canGhost = doc.levels.length > 1;
    const inheritedGhostOn = canGhost && liveState.showOnionSkin;
    const validIds = new Set(doc.levels.map((l) => l.id));
    const livePinned = liveState.ghostOptions.targetLevelId;
    const seededGhostOpts: GhostBlueprintOptions = {
      ...DEFAULT_GHOST_OPTIONS,
      ...liveState.ghostOptions,
      targetLevelId: livePinned && validIds.has(livePinned) ? livePinned : null,
      // Keep exported maps clean by default; user can opt-in to Corner Badge inside Export Studio
      showBadge: false,
    };
    setPreviewWithGhost(inheritedGhostOn);

    const target = resolveEffectiveTargetProfile(doc, preferences);
    const matchedPreset: ExportPresetId =
      doc.mode === "world"
        ? "image"
        : target.kind === "tv"
          ? "tv"
          : target.kind === "print"
            ? "pdf"
            : target.kind === "vtt"
              ? "uvtt"
              : "image";
    const matchedPaper: "letter" | "a4" | "tabloid" =
      target.paperSize === "a4"
        ? "a4"
        : target.paperSize === "tabloid"
          ? "tabloid"
          : "letter";
    const seededGridOn = resolveInitialExportGridEnabled(latestDoc, matchedPreset);
    const seededBattlemapGrid = resolveInitialExportBattlemapGrid(latestDoc);
    const seededWorldGrid = resolveInitialExportWorldGrid(latestDoc);
    setConfig((prev) => {
      const kept = (prev.selectedLevelIds ?? []).filter((id) => validIds.has(id));
      return {
        ...prev,
        preset: matchedPreset,
        imagePpi: doc.canvas.ppi,
        tvDiagonalInches: target.tvDiagonalInches ?? preferences.defaultTvDiagonal,
        tvResWidth: target.tvResWidth ?? preferences.defaultTvWidth,
        tvResHeight: target.tvResHeight ?? preferences.defaultTvHeight,
        pdfPaper: matchedPaper,
        includeGrid: seededGridOn,
        battlemapGrid: seededBattlemapGrid,
        worldGrid: seededWorldGrid,
        variantGhost: inheritedGhostOn,
        ghostOptions: seededGhostOpts,
        selectedLevelIds: kept.length > 0 ? kept : doc.levels.map((l) => l.id),
      };
    });
  }, [open, doc.id, doc.activeLevelId, doc.levels, doc.canvas.ppi, doc.canvas.targetProfile, doc.mode, preferences]);

  const floorScope: ExportFloorScope = config.floorScope ?? "active";
  const selectedLevelSet = useMemo(
    () => new Set(config.selectedLevelIds ?? doc.levels.map((l) => l.id)),
    [config.selectedLevelIds, doc.levels],
  );
  const activePreviewLevel =
    doc.levels.find((l) => l.id === (floorScope === "active" ? doc.activeLevelId : previewLevelId)) ??
    doc.levels.find((l) => l.id === doc.activeLevelId) ??
    doc.levels[0];
  const previewIsTransparent =
    floorScope === "all_separate" && isTransparentFloorLevel(activePreviewLevel, doc.mode);
  const exportGhostOpts: GhostBlueprintOptions = config.ghostOptions ?? {
    ...DEFAULT_GHOST_OPTIONS,
    showBadge: false,
  };
  const previewTargetLevelId = activePreviewLevel?.id ?? doc.activeLevelId;
  const previewGhostRef = useMemo(
    () => resolveGhostLevelForExportJob(doc, previewTargetLevelId, exportGhostOpts),
    [doc, previewTargetLevelId, exportGhostOpts],
  );
  const effectivePreviewGhost =
    canUseGhost && previewWithGhost && previewGhostRef !== null;
  const activeGhostBadgeLabel = useMemo(() => {
    if (!canUseGhost) return null;
    if (exportGhostOpts.targetLevelId) {
      const pinned = doc.levels.find((l) => l.id === exportGhostOpts.targetLevelId);
      if (pinned) return pinned.shortCode;
    }
    return previewGhostRef ? `${previewGhostRef.shortCode} · Auto` : "Auto";
  }, [canUseGhost, doc.levels, exportGhostOpts.targetLevelId, previewGhostRef]);

  const updateExportGhostOptions = (patch: Partial<GhostBlueprintOptions>) => {
    setConfig((c) => ({
      ...c,
      ghostOptions: {
        ...DEFAULT_GHOST_OPTIONS,
        showBadge: false,
        ...(c.ghostOptions ?? {}),
        ...patch,
      },
    }));
  };

  const mapSeededBattlemapGrid = useMemo(
    () => resolveInitialExportBattlemapGrid(doc),
    [doc.canvas.grid],
  );
  const mapSeededWorldGrid = useMemo(
    () => resolveInitialExportWorldGrid(doc),
    [doc.world?.overlays.grid, doc.world?.theme.coastlineInkHex],
  );
  const exportBattlemapGrid: ExportBattlemapGridOptions =
    config.battlemapGrid ?? mapSeededBattlemapGrid;
  const exportWorldGrid: ExportWorldGridOptions =
    config.worldGrid ?? mapSeededWorldGrid;

  const updateExportBattlemapGrid = (patch: Partial<ExportBattlemapGridOptions>) => {
    setConfig((c) => ({
      ...c,
      battlemapGrid: {
        ...(c.battlemapGrid ?? mapSeededBattlemapGrid),
        ...patch,
      },
    }));
  };

  const updateExportWorldGrid = (patch: Partial<ExportWorldGridOptions>) => {
    setConfig((c) => ({
      ...c,
      worldGrid: {
        ...(c.worldGrid ?? mapSeededWorldGrid),
        ...patch,
      },
    }));
  };

  const hasGridParamEdits = isWorld
    ? exportWorldGrid.style !== mapSeededWorldGrid.style ||
      Math.abs(exportWorldGrid.cellSizeCells - mapSeededWorldGrid.cellSizeCells) > 0.01 ||
      Math.abs(exportWorldGrid.opacity - mapSeededWorldGrid.opacity) > 0.005 ||
      exportWorldGrid.colorHex.toUpperCase() !== mapSeededWorldGrid.colorHex.toUpperCase() ||
      exportWorldGrid.showCoords !== mapSeededWorldGrid.showCoords
    : exportBattlemapGrid.type !== mapSeededBattlemapGrid.type ||
      Math.abs(exportBattlemapGrid.opacity - mapSeededBattlemapGrid.opacity) > 0.005 ||
      exportBattlemapGrid.colorHex.toUpperCase() !== mapSeededBattlemapGrid.colorHex.toUpperCase();

  const mapCurrentlyHasGridOff = isWorld
    ? !doc.world || doc.world.overlays.grid.style === "none"
    : !doc.canvas.grid.visible || doc.canvas.grid.type === "none";

  const canSaveGridToMap = hasGridParamEdits || mapCurrentlyHasGridOff;

  const handleResetExportGrid = () => {
    if (isWorld) {
      setConfig((c) => ({ ...c, worldGrid: resolveInitialExportWorldGrid(doc) }));
    } else {
      setConfig((c) => ({ ...c, battlemapGrid: resolveInitialExportBattlemapGrid(doc) }));
    }
  };

  const handleSaveExportGridToMap = () => {
    if (isWorld) {
      useDocumentStore.getState().updateWorldOverlays(
        {
          grid: {
            style: exportWorldGrid.style,
            cellSizeCells: exportWorldGrid.cellSizeCells,
            opacity: exportWorldGrid.opacity,
            colorHex: exportWorldGrid.colorHex,
            showCoords: exportWorldGrid.showCoords,
          },
        },
        true,
      );
      useDocumentStore
        .getState()
        .pushToast("Saved overland grid settings to map", "success");
    } else {
      useDocumentStore.getState().setGridSettings({
        type: exportBattlemapGrid.type,
        colorHex: exportBattlemapGrid.colorHex,
        opacity: exportBattlemapGrid.opacity,
        visible: true,
      });
      useDocumentStore
        .getState()
        .pushToast("Saved tactical grid settings to map", "success");
    }
  };

  const activeGridSummaryBadge = useMemo(() => {
    if (isWorld) {
      const styleMeta =
        WORLD_GRID_STYLE_OPTIONS.find((opt) => opt.id === exportWorldGrid.style) ??
        WORLD_GRID_STYLE_OPTIONS[0];
      const pct = Math.round(exportWorldGrid.opacity * 100);
      if (exportWorldGrid.style === "lat_lon") {
        return `${styleMeta.shortLabel} · ${pct}%`;
      }
      return `${styleMeta.shortLabel} · ${exportWorldGrid.cellSizeCells}c · ${pct}%`;
    }
    const styleMeta =
      BATTLEMAP_GRID_STYLE_OPTIONS.find((opt) => opt.id === exportBattlemapGrid.type) ??
      BATTLEMAP_GRID_STYLE_OPTIONS[0];
    return `${styleMeta.shortLabel} · ${Math.round(exportBattlemapGrid.opacity * 100)}%`;
  }, [isWorld, exportBattlemapGrid, exportWorldGrid]);

  const worldGridSwatches = useMemo(() => {
    const themeInk = (doc.world?.theme.coastlineInkHex || "#3B2818").toUpperCase();
    const candidates = [
      { hex: themeInk, name: "Theme Ink" },
      { hex: "#FFFFFF", name: "Crisp White" },
      { hex: "#432A0A", name: "Sepia Ink" },
      { hex: "#1C1917", name: "Charcoal Black" },
    ];
    const seen = new Set<string>();
    return candidates.filter((sw) => {
      const k = sw.hex.toUpperCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [doc.world?.theme.coastlineInkHex]);

  const dcvttOpts: DcvttExportOptions = config.dcvttOptions ?? DEFAULT_DCVTT_OPTIONS;
  const updateDcvttOptions = (patch: Partial<DcvttExportOptions>) => {
    setConfig((c) => ({
      ...c,
      dcvttOptions: {
        ...DEFAULT_DCVTT_OPTIONS,
        ...(c.dcvttOptions ?? {}),
        ...patch,
      },
    }));
  };
  const dcvttSummary = useMemo(
    () =>
      computeDcvttSummaryStats(doc, {
        dcvttOptions: dcvttOpts,
        floorScope: config.floorScope,
        selectedLevelIds: config.selectedLevelIds,
      }),
    [doc, dcvttOpts, config.floorScope, config.selectedLevelIds],
  );

  const playerPreviewRef = useRef<HTMLCanvasElement>(null);
  const dmPreviewRef = useRef<HTMLCanvasElement>(null);

  const tvCal = computeTvCalibration(
    config.tvDiagonalInches,
    config.tvResWidth,
    config.tvResHeight,
  );

  const effectivePpi =
    config.preset === "tv"
      ? tvCal.exactPpi
      : config.preset === "pdf"
        ? 150
        : config.imagePpi;

  const dims = computeExportDimensions(
    doc.canvas.widthCells,
    doc.canvas.heightCells,
    effectivePpi,
    config.preset === "pdf" ? 1 : config.upscaleFactor,
  );
  const outW = dims.width;
  const outH = dims.height;
  const tileCols = Math.max(1, Math.ceil(outW / config.tileSizePx));
  const tileRows = Math.max(1, Math.ceil(outH / config.tileSizePx));
  const resolvedJobs = useMemo(() => resolveBatchJobs(doc, config), [doc, config]);
  const variantCount = resolvedJobs.length;
  const isSingleDcvtt = variantCount === 1 && Boolean(resolvedJobs[0]?.asDcvtt);
  const selectedFloorCount =
    floorScope === "active"
      ? 1
      : levelsBottomUp.filter((lv) => selectedLevelSet.has(lv.id)).length;
  const outputMode: ExportOutputMode = config.outputMode ?? "flat";
  const folderStructure: ExportFolderStructure = config.folderStructure ?? "by_role";
  const includeMapRoot = config.includeMapRootFolder !== false;
  const safeMapRootName = sanitizePathSegment(doc.meta.title);
  const treePreview = useMemo(
    () => buildExportFolderTreePreview(doc, config),
    [doc, config],
  );

  // Render live Player vs DM/VTT split comparison previews whenever modal, floor mode, grid overrides, ghost settings, or preview floor changes
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const baseRenderDoc =
      (floorScope === "all_stacked" || (isWorld && floorScope === "all_separate")) &&
      activePreviewLevel
        ? createLevelSnapshotDoc(doc, activePreviewLevel.id)
        : doc;
    const previewGridOn = previewIsTransparent ? false : config.includeGrid;
    const renderDoc = applyExportGridOverridesToDoc(
      baseRenderDoc,
      previewGridOn,
      config.battlemapGrid,
      config.worldGrid,
    );
    const isolatedId =
      !isWorld && floorScope === "all_separate" && activePreviewLevel
        ? activePreviewLevel.id
        : undefined;
    const previewGhostOptionsForRender: GhostBlueprintOptions | undefined =
      effectivePreviewGhost && previewGhostRef
        ? { ...exportGhostOpts, targetLevelId: previewGhostRef.id }
        : undefined;

    texturePool.ensureLoaded(collectAllDocAssetUrls(renderDoc, assetLookup)).then(() => {
      if (cancelled) return;
      const previewW = 640;
      const ppc = previewW / renderDoc.canvas.widthCells;
      const previewH = Math.round(renderDoc.canvas.heightCells * ppc);

      for (const [ref, dm, vtt] of [
        [playerPreviewRef, false, false],
        [dmPreviewRef, true, true],
      ] as const) {
        const c = ref.current;
        if (!c) continue;
        c.width = previewW;
        c.height = previewH;
        const ctx = c.getContext("2d");
        if (!ctx) continue;
        renderMapScene(ctx, renderDoc, assetLookup, {
          pixelsPerCell: ppc,
          dmView: dm,
          dmPinDisplayStyle,
          showVttOverlay: vtt,
          showScatterOutlines: false,
          showGrid: previewGridOn,
          showOnionSkin: effectivePreviewGhost,
          ghostOptions: previewGhostOptionsForRender,
          isolatedLevelId: isolatedId,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    open,
    doc,
    isWorld,
    assetLookup,
    config.includeGrid,
    config.battlemapGrid,
    config.worldGrid,
    dmPinDisplayStyle,
    floorScope,
    activePreviewLevel,
    previewIsTransparent,
    effectivePreviewGhost,
    previewGhostRef,
    exportGhostOpts,
  ]);

  const handleRunExport = async () => {
    const mode: ExportOutputMode = config.outputMode ?? "flat";
    let targetDirectory: Awaited<ReturnType<typeof pickExportDirectory>> extends infer R
      ? R extends { status: "picked"; handle: infer H }
        ? H
        : undefined
      : undefined;
    let effectiveConfig = config;

    // MUST invoke showDirectoryPicker immediately inside the user click gesture!
    if (mode === "folder") {
      const picked = await pickExportDirectory();
      if (picked.status === "cancelled") {
        useDocumentStore.getState().pushToast("Folder export cancelled", "info");
        return;
      }
      if (picked.status === "unsupported") {
        effectiveConfig = { ...config, outputMode: "zip" };
        setConfig(effectiveConfig);
        useDocumentStore
          .getState()
          .pushToast(
            "Direct folder writing isn't supported in this browser — exporting organized .ZIP archive instead!",
            "info",
          );
      } else {
        targetDirectory = picked.handle;
      }
    }

    setExporting(true);
    setProgress({ label: "Preparing GPU tiled stitcher…", percent: 5 });
    try {
      const files = await runBatchExport(
        doc,
        assetLookup,
        { ...effectiveConfig, dmPinDisplayStyle },
        setProgress,
        targetDirectory ? { targetDirectory } : undefined,
      );
      const finalMode = effectiveConfig.outputMode ?? "flat";
      const summaryMsg =
        finalMode === "zip"
          ? files.length === 1 && files[0].toLowerCase().endsWith(".dcvtt")
            ? `Packed compact multi-floor bundle → ${files[0]}`
            : `Packed ${files.length} organized file(s) into ${safeMapRootName}.zip`
          : finalMode === "folder" && targetDirectory
            ? `Saved ${files.length} organized file(s) inside "${targetDirectory.name}"`
            : `Exported ${files.length} file(s): ${files[0]}`;
      useDocumentStore.getState().pushToast(summaryMsg, "success");
    } catch (err) {
      useDocumentStore
        .getState()
        .pushToast(`Export error: ${(err as Error).message}`, "warning");
    } finally {
      setExporting(false);
    }
  };

  const PRESET_CARDS: Array<{
    id: ExportPresetId;
    title: string;
    sub: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "tv",
      title: "DiceChaosDisplay TV",
      sub: "True 1-Inch Physical Scale",
      icon: <Monitor size={18} />,
    },
    {
      id: "uvtt",
      title: "Universal VTT (.dd2vtt)",
      sub: "Foundry · Roll20 · Walls & Lights",
      icon: <Grid size={18} />,
    },
    {
      id: "pdf",
      title: "Print-Ready Tiled PDF",
      sub: "1-Inch Grid · Crop Marks",
      icon: <Printer size={18} />,
    },
    {
      id: "image",
      title: "Ultra-Res Image (PNG/WebP)",
      sub: "Up to 16K Tiled Rust Export",
      icon: <ImageIcon size={18} />,
    },
  ];

  return (
    <ModalDialog
      open={open}
      onClose={() => useDocumentStore.getState().setExportModalOpen(false)}
      title="Export Studio — 4K / 8K Tiled Renderer"
      icon={<DiceLogo size={20} />}
      maxWidthPx={1140}
      footer={
        <>
          <div
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              color: "var(--text-secondary)",
            }}
          >
            {progress
              ? `${progress.label} (${progress.percent}%)`
              : `${tileCols}×${tileRows} GPU → Rust Tiles · ${outW}×${outH} px · Peak RAM ~${Math.min(260, 95 + tileCols * 18)} MB`}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="dc-btn"
              onClick={() => useDocumentStore.getState().setExportModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="dc-btn dc-btn-gold"
              disabled={exporting || variantCount === 0 || (floorScope !== "active" && selectedFloorCount === 0)}
              onClick={handleRunExport}
            >
              {outputMode === "folder" ? (
                <FolderOutput size={14} />
              ) : outputMode === "zip" ? (
                <FileArchive size={14} />
              ) : (
                <Download size={14} />
              )}
              <span>
                {exporting
                  ? "Exporting…"
                  : outputMode === "folder"
                    ? `Save ${variantCount} File${variantCount === 1 ? "" : "s"} to Folder…`
                    : isSingleDcvtt
                      ? `Export .DCVTT (${dcvttSummary.levelCount} ${isWorld ? "Realm" : "Floor"}${dcvttSummary.levelCount === 1 ? "" : "s"})`
                      : outputMode === "zip"
                        ? `Export .ZIP (${variantCount} File${variantCount === 1 ? "" : "s"})`
                        : floorScope === "active"
                          ? `Export ${variantCount} Variant${variantCount === 1 ? "" : "s"}`
                          : `Export ${variantCount} File${variantCount === 1 ? "" : "s"} (${selectedFloorCount} ${isWorld ? "Realm" : "Floor"}${selectedFloorCount === 1 ? "" : "s"})`}
              </span>
            </button>
          </div>
        </>
      }
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "238px 286px 1fr",
          gap: 18,
          alignItems: "start",
        }}
      >
        {/* Column 1: Export Target Presets */}
        <div>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "var(--text-muted)",
              marginBottom: 8,
            }}
          >
            EXPORT PRESET
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {PRESET_CARDS.map((card) => {
              const active = config.preset === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, preset: card.id }))}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "11px 12px",
                    borderRadius: 8,
                    border: `1px solid ${active ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                    background: active ? "var(--accent-gold-soft)" : "var(--bg-panel)",
                    color: "var(--text-primary)",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ color: active ? "var(--accent-gold)" : "var(--text-secondary)" }}>
                    {card.icon}
                  </span>
                  <span>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{card.title}</div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>
                      {card.sub}
                    </div>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Multi-Floor Export Scope (Active Floor vs All Separate Layers vs All Stacked Views) */}
          <div style={{ marginTop: 14 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "var(--text-muted)",
                marginBottom: 8,
              }}
            >
              <Layers size={12} style={{ color: "var(--accent-cyan)" }} />
              <span>{isWorld ? "REALMS & LAYERS" : "FLOORS & STACKING"}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {(
                [
                  {
                    id: "active" as ExportFloorScope,
                    title: isWorld ? "Active Realm Only" : "Active Floor Only",
                    sub: `Current view (${doc.levels.find((l) => l.id === doc.activeLevelId)?.shortCode ?? (isWorld ? "MAP" : "1F")})`,
                  },
                  {
                    id: "all_separate" as ExportFloorScope,
                    title: isWorld ? "All Realms · Individual" : "All Floors · Separate",
                    sub: isWorld
                      ? "Each Realm exported as its own map"
                      : "Transparent PNG layers to re-stack",
                  },
                  {
                    id: "all_stacked" as ExportFloorScope,
                    title: isWorld ? "All Realms · Full Set" : "All Floors · Stacked",
                    sub: isWorld
                      ? "Full atlas set (pair with Ghost below)"
                      : "Composited view per floor",
                  },
                ]
              ).map((opt) => {
                const isAct = floorScope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isAct}
                    onClick={() =>
                      setConfig((c) => ({
                        ...c,
                        floorScope: opt.id,
                        selectedLevelIds:
                          c.selectedLevelIds && c.selectedLevelIds.length > 0
                            ? c.selectedLevelIds
                            : doc.levels.map((l) => l.id),
                      }))
                    }
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 1,
                      padding: "8px 10px",
                      borderRadius: 7,
                      border: `1px solid ${isAct ? "rgba(34, 211, 238, 0.78)" : "var(--border-subtle)"}`,
                      background: isAct ? "rgba(34, 211, 238, 0.12)" : "var(--bg-panel)",
                      color: "var(--text-primary)",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: isAct ? "var(--accent-cyan)" : "var(--text-primary)",
                      }}
                    >
                      {opt.title}
                    </div>
                    <div style={{ fontSize: 10, color: "var(--text-muted)" }}>{opt.sub}</div>
                  </button>
                );
              })}
            </div>

            {floorScope !== "active" && doc.levels.length > 1 && (
              <div
                style={{
                  marginTop: 8,
                  padding: "8px 9px",
                  borderRadius: 7,
                  background: "var(--bg-panel)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 6,
                    fontSize: 10,
                    color: "var(--text-muted)",
                  }}
                >
                  <span style={{ fontWeight: 700, letterSpacing: "0.04em" }}>
                    {isWorld ? "INCLUDE REALMS" : "INCLUDE FLOORS"} ({selectedFloorCount}/{doc.levels.length})
                  </span>
                  <div style={{ display: "inline-flex", gap: 6 }}>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({ ...c, selectedLevelIds: doc.levels.map((l) => l.id) }))
                      }
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--accent-cyan)",
                        fontSize: 10,
                        fontWeight: 600,
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      All
                    </button>
                    {doc.levels.some((l) => l.kind === "sky") && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((c) => ({
                            ...c,
                            selectedLevelIds: doc.levels
                              .filter((l) => l.kind === "sky")
                              .map((l) => l.id),
                          }))
                        }
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--accent-gold)",
                          fontSize: 10,
                          fontWeight: 600,
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        Sky
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, selectedLevelIds: [] }))}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        fontSize: 10,
                        fontWeight: 600,
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      None
                    </button>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {levelsTopDown.map((lv) => {
                    const checked = selectedLevelSet.has(lv.id);
                    return (
                      <button
                        key={lv.id}
                        type="button"
                        aria-pressed={checked}
                        title={`${lv.name} (${lv.elevationFt > 0 ? `+${lv.elevationFt}` : lv.elevationFt}ft)`}
                        onClick={() => {
                          setConfig((c) => {
                            const cur = new Set(c.selectedLevelIds ?? doc.levels.map((x) => x.id));
                            if (cur.has(lv.id)) cur.delete(lv.id);
                            else cur.add(lv.id);
                            return { ...c, selectedLevelIds: Array.from(cur) };
                          });
                          setPreviewLevelId(lv.id);
                        }}
                        className={`dc-chip ${checked ? "active" : ""}`}
                        style={{
                          fontSize: 10,
                          padding: "2px 6px",
                          fontFamily: "var(--font-mono)",
                        }}
                      >
                        {lv.shortCode}
                      </button>
                    );
                  })}
                </div>
                <div
                  style={{
                    fontSize: 9.5,
                    color: "var(--text-muted)",
                    marginTop: 6,
                    lineHeight: 1.35,
                  }}
                >
                  {isWorld
                    ? "Each selected World Realm exports as a full-resolution map; enable With Ghost Layer to emit cross-realm alignment sheets."
                    : floorScope === "all_separate"
                      ? "1F & B1 export opaque; upper floors, roofs & airship decks export transparent PNGs for pixel-perfect re-stacking."
                      : "Each floor exports as a full composited image with lower floors visible beneath it."}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Column 2: TV Calibration & Batch Variant Switches */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {config.preset === "tv" && (
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  color: "var(--text-muted)",
                  marginBottom: 8,
                }}
              >
                TV CALIBRATION (DICECHAOSDISPLAY)
              </div>
              <div className="dc-field-row">
                <span className="dc-field-label">TV Preset</span>
                <select
                  className="dc-select"
                  value={`${config.tvDiagonalInches}-${config.tvResWidth}`}
                  onChange={(e) => {
                    const found = TV_PRESETS.find(
                      (p) => `${p.diag}-${p.w}` === e.target.value,
                    );
                    if (found) {
                      setConfig((c) => ({
                        ...c,
                        tvDiagonalInches: found.diag,
                        tvResWidth: found.w,
                        tvResHeight: found.h,
                      }));
                    }
                  }}
                >
                  {TV_PRESETS.map((p) => (
                    <option key={p.label} value={`${p.diag}-${p.w}`}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div
                style={{
                  padding: "9px 10px",
                  borderRadius: 8,
                  border: "1px solid rgba(229,169,60,0.55)",
                  background: "var(--accent-gold-soft)",
                  color: "var(--accent-gold)",
                  fontFamily: "var(--font-mono)",
                  fontSize: 12,
                  fontWeight: 700,
                  textAlign: "center",
                }}
              >
                Exact 1-Inch Scale: {tvCal.exactPpi} PPI
                <div style={{ fontSize: 10, fontWeight: 500, opacity: 0.85, marginTop: 2, whiteSpace: "nowrap" }}>
                  {tvCal.physicalWidthInches}&quot; × {tvCal.physicalHeightInches}&quot; Surface · {tvCal.recommendedGridCols}×{tvCal.recommendedGridRows} Grid
                </div>
              </div>
            </div>
          )}

          {config.preset === "image" && (
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  color: "var(--text-muted)",
                  marginBottom: 8,
                }}
              >
                RESOLUTION & FORMAT
              </div>
              <div className="dc-field-row">
                <span className="dc-field-label">Pixels / Grid (PPI)</span>
                <select
                  className="dc-select"
                  value={config.imagePpi}
                  onChange={(e) => setConfig((c) => ({ ...c, imagePpi: Number(e.target.value) }))}
                >
                  <option value={70}>70 PPI (Roll20 Fast)</option>
                  <option value={80}>80 PPI (55&quot; 4K TV)</option>
                  <option value={140}>140 PPI (Foundry HD)</option>
                  <option value={256}>256 PPI (Ultra 8K+)</option>
                  <option value={300}>300 PPI (Print Master)</option>
                </select>
              </div>
              <div className="dc-field-row">
                <span className="dc-field-label">Format</span>
                <select
                  className="dc-select"
                  value={config.imageFormat}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      imageFormat: e.target.value as "png" | "webp" | "jpeg",
                    }))
                  }
                >
                  <option value="png">Lossless PNG</option>
                  <option value="webp">WebP (Compact VTT)</option>
                  <option value="jpeg">JPEG (95%)</option>
                </select>
              </div>
            </div>
          )}

          {config.preset !== "pdf" && (
            <div
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                background: "var(--bg-panel)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  color: "var(--accent-cyan)",
                  marginBottom: 6,
                }}
              >
                RESOLUTION UPSCALE
              </div>
              <div className="dc-field-row" style={{ marginBottom: 6 }}>
                <span className="dc-field-label">Upscale Multiplier</span>
                <div style={{ display: "inline-flex", gap: 4 }}>
                  {([1, 1.5, 2] as const).map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      className={`dc-chip ${config.upscaleFactor === mult ? "active" : ""}`}
                      onClick={() => setConfig((c) => ({ ...c, upscaleFactor: mult }))}
                    >
                      {mult === 1 ? "1×" : `${mult}×`}
                    </button>
                  ))}
                </div>
              </div>
              {config.upscaleFactor > 1 && (
                <div className="dc-field-row" style={{ marginBottom: 0 }}>
                  <span className="dc-field-label">Crisp Ink Sharpen</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.sharpenUpscale}
                    className="dc-switch"
                    onClick={() => setConfig((c) => ({ ...c, sharpenUpscale: !c.sharpenUpscale }))}
                  />
                </div>
              )}
              {dims.clamped && (
                <div style={{ fontSize: 10, color: "var(--accent-gold)", marginTop: 6 }}>
                  Aspect-locked at {outW}×{outH} px (browser GPU ceiling).
                </div>
              )}
            </div>
          )}

          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "var(--text-muted)",
                marginBottom: 8,
              }}
            >
              BATCH VARIANTS
            </div>
            {(
              [
                ["variantPlayer", "Player Map (Spoiler-Free)", false],
                ["variantDm", "DM Reference (Traps & Notes)", true],
                ["variantDayNight", "Day & Night Lighting Pass", false],
                ["variantUvtt", "Export Walls & Lights (.dd2vtt)", false],
                ["variantRoofs", "Separate Roofs Overlay (PNG)", false],
              ] as const
            ).map(([key, label, violet]) => {
              const disabledRoofs = key === "variantRoofs" && floorScope !== "active";
              const showMultiFloorUvttTip =
                key === "variantUvtt" &&
                (config.variantUvtt || config.preset === "uvtt") &&
                floorScope !== "active" &&
                doc.levels.length > 1 &&
                !config.variantDcvtt;
              return (
                <React.Fragment key={key}>
                  <div
                    className="dc-field-row"
                    style={{ opacity: disabledRoofs ? 0.45 : 1 }}
                    title={
                      disabledRoofs
                        ? "Roofs are already included as their own floor when exporting All Floors."
                        : undefined
                    }
                  >
                    <span className="dc-field-label" style={{ color: "var(--text-primary)" }}>
                      {label}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      disabled={disabledRoofs}
                      aria-checked={disabledRoofs ? false : config[key]}
                      className={`dc-switch ${violet ? "violet" : ""}`}
                      onClick={() => setConfig((c) => ({ ...c, [key]: !c[key] }))}
                    />
                  </div>
                  {showMultiFloorUvttTip && (
                    <div
                      style={{
                        fontSize: 9.5,
                        color: "var(--text-muted)",
                        lineHeight: 1.35,
                        marginTop: -4,
                        marginBottom: 6,
                      }}
                    >
                      Tip: For multi-floor DiceChaosDisplay or compact 1-file VTT packs, use{" "}
                      <strong style={{ color: "#34d399" }}>.dcvtt</strong> below.
                    </div>
                  )}
                </React.Fragment>
              );
            })}

            {/* DiceChaos Multi-Floor Bundle (.dcvtt) */}
            {(() => {
              const dcvttOn = Boolean(config.variantDcvtt);
              const dcvttPanelId = `${idPrefix}-dcvtt-options-panel`;
              const unitNoun = isWorld
                ? dcvttSummary.levelCount === 1
                  ? "realm"
                  : "realms"
                : dcvttSummary.levelCount === 1
                  ? "floor"
                  : "floors";
              const badgeText = `1 file · ${dcvttSummary.levelCount} ${unitNoun} · ${dcvttOpts.imageFormat.toUpperCase()}`;

              return (
                <>
                  <div className="dc-field-row">
                    <span
                      className="dc-field-label"
                      style={{
                        color: "var(--text-primary)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                      }}
                    >
                      <span>DiceChaos Multi-Floor (.dcvtt)</span>
                      {dcvttOn && (
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: 9.5,
                            fontWeight: 700,
                            padding: "1px 6px",
                            borderRadius: 99,
                            background: "rgba(16, 185, 129, 0.14)",
                            border: "1px solid rgba(16, 185, 129, 0.44)",
                            color: "#34d399",
                            lineHeight: 1.4,
                          }}
                        >
                          {badgeText}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={dcvttOn}
                      aria-expanded={dcvttOn}
                      aria-controls={dcvttPanelId}
                      className="dc-switch"
                      onClick={() =>
                        setConfig((c) => ({
                          ...c,
                          variantDcvtt: !c.variantDcvtt,
                        }))
                      }
                    />
                  </div>

                  {dcvttOn && (
                    <fieldset
                      id={dcvttPanelId}
                      className="dc-export-fieldset dc-export-dcvtt-panel"
                    >
                      <legend className="dc-visually-hidden">
                        DiceChaos Multi-Floor Bundle (.dcvtt) Settings
                      </legend>

                      <div className="dc-export-ghost-row">
                        <span className="dc-export-ghost-row-label">Plate Encoding</span>
                        <div className="dc-export-ghost-chips">
                          {(
                            [
                              ["webp", "WebP (Compact)"],
                              ["png", "Lossless PNG"],
                            ] as const
                          ).map(([fmt, lbl]) => (
                            <button
                              key={fmt}
                              type="button"
                              aria-pressed={dcvttOpts.imageFormat === fmt}
                              className="dc-export-dcvtt-chip"
                              onClick={() => updateDcvttOptions({ imageFormat: fmt })}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>

                      {!isWorld && doc.levels.length > 1 && (
                        <div className="dc-export-ghost-row">
                          <span className="dc-export-ghost-row-label">Floor Composition</span>
                          <div className="dc-export-ghost-chips">
                            {(
                              [
                                ["separate", "Transparent Upper"],
                                ["stacked", "Pre-Stacked"],
                              ] as const
                            ).map(([mode, lbl]) => (
                              <button
                                key={mode}
                                type="button"
                                aria-pressed={dcvttOpts.plateMode === mode}
                                className="dc-export-dcvtt-chip"
                                onClick={() => updateDcvttOptions({ plateMode: mode })}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="dc-export-ghost-row">
                        <span className="dc-export-ghost-row-label">Bundle Contents</span>
                        <div className="dc-export-ghost-chips">
                          {!isWorld && (
                            <button
                              type="button"
                              aria-pressed={dcvttOpts.includeVtt}
                              className="dc-export-dcvtt-chip"
                              onClick={() =>
                                updateDcvttOptions({ includeVtt: !dcvttOpts.includeVtt })
                              }
                            >
                              VTT Walls &amp; Lights
                            </button>
                          )}
                          <button
                            type="button"
                            aria-pressed={dcvttOpts.includeDmNotes}
                            className="dc-export-dcvtt-chip"
                            onClick={() =>
                              updateDcvttOptions({ includeDmNotes: !dcvttOpts.includeDmNotes })
                            }
                          >
                            DM Notes
                          </button>
                          <button
                            type="button"
                            aria-pressed={dcvttOpts.includeDaylight}
                            className="dc-export-dcvtt-chip"
                            onClick={() =>
                              updateDcvttOptions({ includeDaylight: !dcvttOpts.includeDaylight })
                            }
                          >
                            Daylight Plates
                          </button>
                          <button
                            type="button"
                            aria-pressed={dcvttOpts.includeDmReferencePlates}
                            className="dc-export-dcvtt-chip"
                            onClick={() =>
                              updateDcvttOptions({
                                includeDmReferencePlates: !dcvttOpts.includeDmReferencePlates,
                              })
                            }
                          >
                            DM Ref Plates
                          </button>
                          <button
                            type="button"
                            aria-pressed={dcvttOpts.includeSourceDcmap}
                            className="dc-export-dcvtt-chip"
                            onClick={() =>
                              updateDcvttOptions({
                                includeSourceDcmap: !dcvttOpts.includeSourceDcmap,
                              })
                            }
                          >
                            Embed .dcmap
                          </button>
                        </div>
                      </div>

                      <div
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: 9.5,
                          color: "var(--text-muted)",
                          lineHeight: 1.4,
                        }}
                      >
                        {`${dcvttSummary.levelCount} ${unitNoun} · ${dcvttSummary.plateCount} plate${dcvttSummary.plateCount === 1 ? "" : "s"}`}
                        {!isWorld && dcvttOpts.includeVtt
                          ? ` · ${dcvttSummary.wallCount} walls · ${dcvttSummary.portalCount} doors · ${dcvttSummary.lightCount} lights`
                          : ""}
                        {dcvttOpts.includeDmNotes
                          ? ` · ${dcvttSummary.dmNoteCount} DM note${dcvttSummary.dmNoteCount === 1 ? "" : "s"}`
                          : ""}
                      </div>
                    </fieldset>
                  )}
                </>
              );
            })()}

            {/* With Ghost Layer Overlay — Extra Batch Variant */}
            {(() => {
              const ghostOn = canUseGhost && Boolean(config.variantGhost);
              const ghostSwitchLabelId = `${idPrefix}-ghost-switch-label`;
              const ghostPanelId = `${idPrefix}-ghost-options-panel`;
              const ghostSrcSelectId = `${idPrefix}-ghost-src`;
              const tintList = GHOST_TINT_PRESETS.filter((p) => isWorld || !p.worldOnly);
              const shortTintLabel = (id: GhostTintPreset): string =>
                id === "cyan"
                  ? "Cyan"
                  : id === "realm_accent"
                    ? "Realm"
                    : id === "gold"
                      ? "Gold"
                      : id === "emerald"
                        ? "Emerald"
                        : id === "magenta"
                          ? "Magenta"
                          : "White";
              const mirrorDesc =
                config.variantPlayer && config.variantDm
                  ? "Adds Player + DM Ghost files → Ghost_Reference/ (clean maps stay pure)"
                  : config.variantDm
                    ? "Adds DM Ghost file → Ghost_Reference/ (clean DM map stays pure)"
                    : config.variantPlayer
                      ? "Adds Player Ghost file → Ghost_Reference/ (clean Player map stays pure)"
                      : "Adds clean Ghost map → Ghost_Reference/";
              return (
                <>
                  <div
                    className="dc-field-row"
                    style={{ opacity: canUseGhost ? 1 : 0.45 }}
                    title={
                      canUseGhost
                        ? "Emit extra Ghost-overlaid files in Ghost_Reference/ alongside your clean exports"
                        : isWorld
                          ? "Add a second Realm in the Realms rail to export with a Ghost overlay."
                          : "Add another Floor in the Elevation rail to export with a Ghost blueprint."
                    }
                  >
                    <span
                      id={ghostSwitchLabelId}
                      className="dc-field-label"
                      style={{
                        color: "var(--text-primary)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        minWidth: 0,
                      }}
                    >
                      <span>With Ghost Layer Overlay</span>
                      {activeGhostBadgeLabel && (
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: 9.5,
                            fontWeight: 700,
                            padding: "1px 5px",
                            borderRadius: 4,
                            border: `1px solid ${ghostOn ? "rgba(34, 211, 238, 0.55)" : "var(--border-subtle)"}`,
                            background: ghostOn ? "rgba(34, 211, 238, 0.14)" : "var(--bg-panel)",
                            color: ghostOn ? "var(--accent-cyan)" : "var(--text-muted)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {activeGhostBadgeLabel}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-labelledby={ghostSwitchLabelId}
                      aria-checked={ghostOn}
                      aria-expanded={ghostOn}
                      aria-controls={ghostPanelId}
                      disabled={!canUseGhost}
                      className="dc-switch cyan"
                      onClick={() => {
                        const next = !config.variantGhost;
                        setConfig((c) => ({ ...c, variantGhost: next }));
                        setPreviewWithGhost(next);
                      }}
                    />
                  </div>

                  {ghostOn && (
                    <fieldset
                      id={ghostPanelId}
                      className="dc-export-fieldset dc-export-ghost-panel"
                    >
                      <legend
                        className="dc-export-legend"
                        style={{
                          width: "100%",
                          justifyContent: "space-between",
                          color: "var(--accent-cyan)",
                          marginBlockEnd: 2,
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <Layers size={11} aria-hidden="true" />
                          <span>Ghost Export Settings</span>
                        </span>
                        <span
                          style={{
                            fontSize: 9,
                            fontWeight: 500,
                            textTransform: "none",
                            letterSpacing: 0,
                            color: "var(--text-muted)",
                          }}
                        >
                          Export-only
                        </span>
                      </legend>

                      {/* Ghost Reference Source */}
                      <div className="dc-export-ghost-row">
                        <label
                          htmlFor={ghostSrcSelectId}
                          className="dc-export-ghost-row-label"
                        >
                          {isWorld ? "Ghost Source Realm" : "Ghost Source Floor"}
                        </label>
                        <select
                          id={ghostSrcSelectId}
                          className="dc-select"
                          style={{ height: 26, fontSize: 11 }}
                          value={exportGhostOpts.targetLevelId ?? "__auto__"}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateExportGhostOptions({
                              targetLevelId: val === "__auto__" ? null : val,
                            });
                          }}
                        >
                          <option value="__auto__">
                            Auto ({isWorld ? "Surface / Adjacent" : "Adjacent Floor"})
                          </option>
                          {levelsTopDown.map((lv) => {
                            const isSelfInActive =
                              floorScope === "active" && lv.id === doc.activeLevelId;
                            return (
                              <option
                                key={lv.id}
                                value={lv.id}
                                disabled={isSelfInActive}
                              >
                                {lv.shortCode} · {lv.name}
                                {isSelfInActive ? " (Active)" : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Opacity / Intensity */}
                      <div className="dc-export-ghost-row">
                        <span className="dc-export-ghost-row-label">Intensity</span>
                        <div className="dc-export-ghost-chips">
                          {(
                            [
                              { label: "Subtle 20%", value: 0.2 },
                              { label: "Balanced 45%", value: 0.45 },
                              { label: "Strong 75%", value: 0.75 },
                            ] as const
                          ).map((preset) => {
                            const active = Math.abs(exportGhostOpts.opacity - preset.value) < 0.06;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                aria-pressed={active}
                                className="dc-export-ghost-chip"
                                onClick={() =>
                                  updateExportGhostOptions({ opacity: preset.value })
                                }
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tint */}
                      <div className="dc-export-ghost-row">
                        <span className="dc-export-ghost-row-label">Tint</span>
                        <div className="dc-export-ghost-chips">
                          {tintList.map((preset) => {
                            const active = exportGhostOpts.tint === preset.id;
                            const swatchHex = resolveGhostTintHex(
                              preset.id,
                              previewGhostRef,
                              isWorld,
                            );
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                aria-pressed={active}
                                title={preset.label}
                                className="dc-export-ghost-chip"
                                onClick={() =>
                                  updateExportGhostOptions({ tint: preset.id })
                                }
                              >
                                <span
                                  className="dc-export-ghost-swatch"
                                  style={{ background: swatchHex }}
                                  aria-hidden="true"
                                />
                                <span>{shortTintLabel(preset.id)}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Included Ghost Elements */}
                      <div className="dc-export-ghost-row">
                        <span className="dc-export-ghost-row-label">Include in Ghost</span>
                        <div className="dc-export-ghost-chips">
                          {(isWorld
                            ? ([
                                ["showCoastlines", "Coastlines"],
                                ["showLabels", "Labels"],
                                ["showTrails", "Trails"],
                                ["showRivers", "Rivers"],
                                ["showRegions", "Borders"],
                                ["showBadge", "Corner Badge"],
                              ] as const)
                            : ([
                                ["showWalls", "Walls"],
                                ["showPortals", "Doors"],
                                ["showStairs", "Stairs"],
                                ["showBadge", "Corner Badge"],
                              ] as const)
                          ).map(([optKey, optLabel]) => {
                            const active = Boolean(exportGhostOpts[optKey]);
                            return (
                              <button
                                key={optKey}
                                type="button"
                                aria-pressed={active}
                                className="dc-export-ghost-chip"
                                onClick={() =>
                                  updateExportGhostOptions({ [optKey]: !active })
                                }
                              >
                                {optLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div
                        style={{
                          fontSize: 9.5,
                          color: "var(--text-muted)",
                          lineHeight: 1.35,
                        }}
                      >
                        {mirrorDesc}
                      </div>
                    </fieldset>
                  )}
                </>
              );
            })()}

            {(() => {
              const gridPanelId = `${idPrefix}-grid-panel`;
              const gridOpacityId = `${idPrefix}-grid-opacity`;
              const gridSizeId = `${idPrefix}-grid-size`;
              const gridColorId = `${idPrefix}-grid-color`;
              const showVttGridTip =
                !isWorld && (config.preset === "uvtt" || config.variantUvtt);

              return (
                <>
                  <div className="dc-field-row">
                    <span
                      className="dc-field-label"
                      style={{
                        color: "var(--text-primary)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                      }}
                    >
                      <span>{isWorld ? "Bake Overland Grid" : "Bake 1-Inch Tactical Grid"}</span>
                      {config.includeGrid && (
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: 9.5,
                            fontWeight: 700,
                            padding: "1px 6px",
                            borderRadius: 99,
                            background: "rgba(245, 197, 81, 0.14)",
                            border: "1px solid rgba(245, 197, 81, 0.42)",
                            color: "var(--accent-gold)",
                            lineHeight: 1.4,
                          }}
                        >
                          {activeGridSummaryBadge}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={config.includeGrid}
                      aria-expanded={config.includeGrid}
                      aria-controls={gridPanelId}
                      className="dc-switch"
                      onClick={() =>
                        setConfig((c) => ({
                          ...c,
                          includeGrid: !c.includeGrid,
                        }))
                      }
                    />
                  </div>

                  {config.includeGrid && (
                    <fieldset
                      id={gridPanelId}
                      className="dc-export-fieldset dc-export-grid-panel"
                    >
                      <legend className="dc-visually-hidden">
                        {isWorld
                          ? "Overland Grid Export Settings"
                          : "Tactical Grid Export Settings"}
                      </legend>

                      {/* Grid Style Chips */}
                      <div className="dc-export-ghost-row">
                        <span className="dc-export-ghost-row-label">Grid Style</span>
                        <div className="dc-export-ghost-chips">
                          {isWorld
                            ? WORLD_GRID_STYLE_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  aria-pressed={exportWorldGrid.style === opt.id}
                                  className="dc-export-grid-chip"
                                  onClick={() => updateExportWorldGrid({ style: opt.id })}
                                >
                                  {opt.label}
                                </button>
                              ))
                            : BATTLEMAP_GRID_STYLE_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  aria-pressed={exportBattlemapGrid.type === opt.id}
                                  className="dc-export-grid-chip"
                                  onClick={() => updateExportBattlemapGrid({ type: opt.id })}
                                >
                                  {opt.label}
                                </button>
                              ))}
                        </div>
                      </div>

                      {/* World Overland Cell Size Slider */}
                      {isWorld && exportWorldGrid.style !== "lat_lon" && (
                        <div className="dc-export-ghost-row">
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <label htmlFor={gridSizeId} className="dc-export-ghost-row-label">
                              Grid Size
                            </label>
                            <span
                              style={{
                                fontFamily: "var(--font-mono)",
                                fontSize: 10,
                                color: "var(--accent-gold)",
                              }}
                            >
                              {exportWorldGrid.cellSizeCells.toFixed(2).replace(/\.00$/, "")} cells
                            </span>
                          </div>
                          <input
                            id={gridSizeId}
                            type="range"
                            min={1}
                            max={6}
                            step={0.25}
                            value={exportWorldGrid.cellSizeCells}
                            onChange={(e) =>
                              updateExportWorldGrid({
                                cellSizeCells: Number(e.target.value),
                              })
                            }
                            style={{ width: "100%" }}
                          />
                        </div>
                      )}

                      {/* Opacity Slider */}
                      <div className="dc-export-ghost-row">
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <label htmlFor={gridOpacityId} className="dc-export-ghost-row-label">
                            Opacity
                          </label>
                          <span
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: 10,
                              color: "var(--accent-gold)",
                            }}
                          >
                            {Math.round(
                              (isWorld
                                ? exportWorldGrid.opacity
                                : exportBattlemapGrid.opacity) * 100,
                            )}
                            %
                          </span>
                        </div>
                        <input
                          id={gridOpacityId}
                          type="range"
                          min={0.05}
                          max={isWorld ? 0.8 : 0.85}
                          step={0.05}
                          value={
                            isWorld ? exportWorldGrid.opacity : exportBattlemapGrid.opacity
                          }
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (isWorld) {
                              updateExportWorldGrid({ opacity: val });
                            } else {
                              updateExportBattlemapGrid({ opacity: val });
                            }
                          }}
                          style={{ width: "100%" }}
                        />
                      </div>

                      {/* Color Picker + Quick Swatches + Optional World Coords */}
                      <div className="dc-export-ghost-row">
                        <label htmlFor={gridColorId} className="dc-export-ghost-row-label">
                          Line Color
                        </label>
                        <div className="dc-export-grid-color-row">
                          <input
                            id={gridColorId}
                            type="color"
                            className="dc-export-grid-color-input"
                            value={
                              isWorld
                                ? exportWorldGrid.colorHex
                                : exportBattlemapGrid.colorHex
                            }
                            onChange={(e) => {
                              if (isWorld) {
                                updateExportWorldGrid({ colorHex: e.target.value });
                              } else {
                                updateExportBattlemapGrid({ colorHex: e.target.value });
                              }
                            }}
                          />
                          <div className="dc-export-grid-swatches">
                            {(isWorld ? worldGridSwatches : BATTLEMAP_GRID_SWATCHES).map(
                              (sw) => {
                                const currentHex = isWorld
                                  ? exportWorldGrid.colorHex
                                  : exportBattlemapGrid.colorHex;
                                const active =
                                  currentHex.toUpperCase() === sw.hex.toUpperCase();
                                return (
                                  <button
                                    key={sw.hex}
                                    type="button"
                                    aria-label={`Grid color ${sw.name}`}
                                    aria-pressed={active}
                                    title={`${sw.name} (${sw.hex})`}
                                    className="dc-export-grid-swatch-btn"
                                    style={{ background: sw.hex }}
                                    onClick={() => {
                                      if (isWorld) {
                                        updateExportWorldGrid({ colorHex: sw.hex });
                                      } else {
                                        updateExportBattlemapGrid({ colorHex: sw.hex });
                                      }
                                    }}
                                  />
                                );
                              },
                            )}
                          </div>
                          {isWorld && exportWorldGrid.style !== "lat_lon" && (
                            <button
                              type="button"
                              aria-pressed={exportWorldGrid.showCoords}
                              className="dc-export-grid-chip"
                              style={{ marginLeft: "auto" }}
                              onClick={() =>
                                updateExportWorldGrid({
                                  showCoords: !exportWorldGrid.showCoords,
                                })
                              }
                            >
                              Coords (0101)
                            </button>
                          )}
                        </div>
                      </div>

                      {showVttGridTip && (
                        <div
                          style={{
                            fontSize: 9.5,
                            color: "var(--text-muted)",
                            lineHeight: 1.35,
                          }}
                        >
                          VTT tip: Foundry &amp; Roll20 draw their own grid — keep opacity low or
                          toggle OFF for gridless VTT imports.
                        </div>
                      )}

                      {canSaveGridToMap && (
                        <div className="dc-export-grid-actions">
                          <span
                            style={{
                              fontSize: 9.5,
                              color: "var(--text-muted)",
                            }}
                          >
                            {hasGridParamEdits ? "Export-only edits" : "Grid hidden on map"}
                          </span>
                          <div style={{ display: "inline-flex", gap: 5 }}>
                            {hasGridParamEdits && (
                              <button
                                type="button"
                                className="dc-export-grid-chip"
                                onClick={handleResetExportGrid}
                              >
                                Reset
                              </button>
                            )}
                            <button
                              type="button"
                              className="dc-export-grid-chip dc-export-grid-save-btn"
                              onClick={handleSaveExportGridToMap}
                            >
                              Save to Map
                            </button>
                          </div>
                        </div>
                      )}
                    </fieldset>
                  )}
                </>
              );
            })()}
          </div>
        </div>

        {/* Column 3: Interactive Split Player vs DM/VTT Live Preview */}
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "var(--text-muted)",
              }}
            >
              LIVE OUTPUT PREVIEW (DRAG SLIDER TO COMPARE)
            </span>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              {canUseGhost && (
                <button
                  type="button"
                  aria-pressed={effectivePreviewGhost}
                  disabled={!previewGhostRef}
                  className="dc-export-ghost-chip"
                  title={
                    previewGhostRef
                      ? `Preview how ${previewGhostRef.shortCode} (${previewGhostRef.name}) Ghost overlays this export`
                      : "Selected Ghost Source matches the previewed level — choose another source or Auto"
                  }
                  onClick={() => setPreviewWithGhost((v) => !v)}
                  style={{ opacity: previewGhostRef ? 1 : 0.45 }}
                >
                  <Layers size={11} aria-hidden="true" />
                  <span>
                    {previewGhostRef
                      ? `Ghost Preview (${previewGhostRef.shortCode})`
                      : "Ghost Preview"}
                  </span>
                </button>
              )}
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent-cyan)" }}>
                {outW} × {outH} px
              </span>
            </div>
          </div>

          {floorScope !== "active" && doc.levels.length > 1 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                marginBottom: 8,
                padding: "5px 8px",
                borderRadius: 7,
                background: "var(--bg-panel)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "var(--text-muted)",
                    marginRight: 4,
                  }}
                >
                  {isWorld ? "PREVIEW REALM:" : "PREVIEW FLOOR:"}
                </span>
                {levelsBottomUp.map((lv) => {
                  const isPrev = activePreviewLevel?.id === lv.id;
                  return (
                    <button
                      key={lv.id}
                      type="button"
                      className={`dc-chip ${isPrev ? "active" : ""}`}
                      onClick={() => setPreviewLevelId(lv.id)}
                      style={{
                        fontSize: 10,
                        padding: "2px 7px",
                        fontFamily: "var(--font-mono)",
                        opacity: selectedLevelSet.has(lv.id) ? 1 : 0.45,
                      }}
                    >
                      {lv.shortCode}
                    </button>
                  );
                })}
              </div>
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  fontWeight: 700,
                  color: previewIsTransparent ? "var(--accent-cyan)" : "var(--accent-gold)",
                  whiteSpace: "nowrap",
                }}
              >
                {isWorld
                  ? "REALM MAP"
                  : previewIsTransparent
                    ? "TRANSPARENT PNG"
                    : floorScope === "all_stacked"
                      ? "STACKED VIEW"
                      : "OPAQUE BASE"}
              </span>
            </div>
          )}

          <div
            style={{
              position: "relative",
              borderRadius: 10,
              overflow: "hidden",
              border: "1px solid var(--border-strong)",
              background: previewIsTransparent
                ? "repeating-conic-gradient(#1b2030 0% 25%, #111520 0% 50%) 50% / 16px 16px"
                : "#0B0D12",
              aspectRatio: `${doc.canvas.widthCells} / ${doc.canvas.heightCells}`,
            }}
          >
            {/* Bottom layer: DM / VTT View */}
            <canvas
              ref={dmPreviewRef}
              style={{ width: "100%", height: "100%", display: "block" }}
            />
            {/* Top clipped layer: Clean Spoiler-Free Player View */}
            <canvas
              ref={playerPreviewRef}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                display: "block",
                clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
              }}
            />

            {/* Split Divider Line + Circular Draggable Thumb Handle */}
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${splitPct}%`,
                width: 2,
                background: "var(--accent-gold)",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "var(--bg-chrome)",
                  border: "2px solid var(--accent-gold)",
                  color: "var(--accent-gold)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 800,
                  boxShadow: "0 4px 14px rgba(0,0,0,0.65)",
                }}
              >
                ↔
              </div>
            </div>

            <span
              style={{
                position: "absolute",
                top: 10,
                left: 10,
                padding: "3px 8px",
                borderRadius: 5,
                background: "rgba(18,20,26,0.88)",
                border: `1px solid ${effectivePreviewGhost ? "rgba(34,211,238,0.55)" : "var(--border-strong)"}`,
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.05em",
              }}
            >
              {effectivePreviewGhost && previewGhostRef
                ? `PLAYER + GHOST (${previewGhostRef.shortCode})`
                : "PLAYER VIEW (SPOILER-FREE)"}
            </span>
            <span
              style={{
                position: "absolute",
                top: 10,
                right: 10,
                padding: "3px 8px",
                borderRadius: 5,
                background: "rgba(18,20,26,0.88)",
                border: "1px solid rgba(34,211,238,0.5)",
                color: "var(--accent-cyan)",
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.05em",
              }}
            >
              {effectivePreviewGhost && previewGhostRef
                ? `DM / VTT + GHOST (${previewGhostRef.shortCode})`
                : "DM / VTT VIEW"}
            </span>

            <input
              type="range"
              aria-label="Compare Player View and DM View"
              min={5}
              max={95}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                opacity: 0,
                cursor: "ew-resize",
              }}
            />
          </div>

          <div
            style={{
              marginTop: 10,
              padding: "8px 12px",
              borderRadius: 8,
              background: "var(--bg-panel)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              justifyContent: "space-between",
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              color: "var(--text-secondary)",
            }}
          >
            <span>
              Tiled Pipeline: {tileCols}×{tileRows} chunks ({config.tileSizePx}px)
            </span>
            <span style={{ color: "var(--accent-gold)" }}>Zero-Seam Stitch</span>
          </div>

          {/* Output Organization & Packaging Controls (Disk Folder / ZIP Archive / All in One Folder) */}
          <div
            style={{
              marginTop: 12,
              padding: "10px 12px",
              borderRadius: 9,
              background: "rgba(18, 21, 30, 0.72)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <fieldset className="dc-export-fieldset">
              <legend className="dc-export-legend">
                <FolderTree size={12} style={{ color: "var(--accent-gold)" }} />
                <span>Output Packaging &amp; Folders</span>
              </legend>
              <div
                className="dc-radio-card-grid"
                style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}
              >
                {(
                  [
                    {
                      id: "folder" as ExportOutputMode,
                      title: "Disk Folder",
                      sub: canPickDirectory
                        ? "Create real subfolders"
                        : "Auto-falls back to .ZIP",
                      icon: <FolderOutput size={13} />,
                    },
                    {
                      id: "zip" as ExportOutputMode,
                      title: "Zipped (.zip)",
                      sub: "1 clean archive w/ folders",
                      icon: <FileArchive size={13} />,
                    },
                    {
                      id: "flat" as ExportOutputMode,
                      title: "All in One Folder",
                      sub: "Individual downloads (flat)",
                      icon: <Download size={13} />,
                    },
                  ]
                ).map((opt) => {
                  const active = outputMode === opt.id;
                  const inputId = `${idPrefix}-mode-${opt.id}`;
                  return (
                    <label
                      key={opt.id}
                      htmlFor={inputId}
                      className={`dc-radio-card ${active ? "active" : ""}`}
                    >
                      <input
                        id={inputId}
                        type="radio"
                        name={`${idPrefix}-output-mode`}
                        value={opt.id}
                        checked={active}
                        onChange={() => setConfig((c) => ({ ...c, outputMode: opt.id }))}
                        className="dc-visually-hidden"
                      />
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: active ? "var(--accent-gold)" : "var(--text-primary)",
                        }}
                      >
                        {opt.icon}
                        <span>{opt.title}</span>
                      </span>
                      <span style={{ fontSize: 10, color: "var(--text-muted)", lineHeight: 1.25 }}>
                        {opt.sub}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {outputMode !== "flat" && (
              <>
                <fieldset className="dc-export-fieldset">
                  <legend className="dc-export-legend">
                    <span>Subfolder Organization</span>
                  </legend>
                  <div
                    className="dc-radio-card-grid"
                    style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}
                  >
                    {(
                      [
                        {
                          id: "by_role" as ExportFolderStructure,
                          title: "View & Light",
                          sub: "Player / DM / Ghost / VTT",
                        },
                        {
                          id: "by_file_type" as ExportFolderStructure,
                          title: "File Type",
                          sub: "PNG / VTT / Print",
                        },
                        {
                          id: "by_floor" as ExportFolderStructure,
                          title: isWorld ? "By Realm" : "By Floor",
                          sub: isWorld ? "MAP / UND / SKY" : "B1 / 1F / 2F / ROOF",
                        },
                        {
                          id: "flat_in_map" as ExportFolderStructure,
                          title: "Single Folder",
                          sub: "All inside map folder",
                        },
                      ]
                    ).map((opt) => {
                      const active = folderStructure === opt.id;
                      const inputId = `${idPrefix}-struct-${opt.id}`;
                      return (
                        <label
                          key={opt.id}
                          htmlFor={inputId}
                          className={`dc-radio-card cyan ${active ? "active" : ""}`}
                          style={{ padding: "6px 8px" }}
                        >
                          <input
                            id={inputId}
                            type="radio"
                            name={`${idPrefix}-folder-structure`}
                            value={opt.id}
                            checked={active}
                            onChange={() =>
                              setConfig((c) => ({ ...c, folderStructure: opt.id }))
                            }
                            className="dc-visually-hidden"
                          />
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: active ? "var(--accent-cyan)" : "var(--text-primary)",
                            }}
                          >
                            {opt.title}
                          </span>
                          <span
                            style={{
                              fontSize: 9.5,
                              color: "var(--text-muted)",
                              lineHeight: 1.25,
                            }}
                          >
                            {opt.sub}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <label
                  htmlFor={`${idPrefix}-map-root`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    fontSize: 11,
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                    width: "fit-content",
                  }}
                >
                  <input
                    id={`${idPrefix}-map-root`}
                    type="checkbox"
                    checked={includeMapRoot}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, includeMapRootFolder: e.target.checked }))
                    }
                    style={{
                      accentColor: "var(--accent-gold)",
                      colorScheme: "dark",
                      width: 14,
                      height: 14,
                      cursor: "pointer",
                    }}
                  />
                  <span>
                    Wrap inside map folder{" "}
                    <code
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 10.5,
                        color: "var(--accent-gold)",
                      }}
                    >
                      {safeMapRootName}/
                    </code>
                  </span>
                </label>
              </>
            )}

            {/* Collapsible Live Folder Tree Preview */}
            <details
              className="dc-export-tree-details"
              open={treeOpen}
              onToggle={(e) => setTreeOpen(e.currentTarget.open)}
            >
              <summary>
                <span style={{ color: "var(--text-primary)" }}>Output Preview</span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 10,
                    color: "var(--accent-cyan)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    minWidth: 0,
                  }}
                >
                  {treePreview.rootLabel}
                </span>
                <span
                  style={{
                    marginInlineStart: "auto",
                    fontFamily: "var(--font-mono)",
                    fontSize: 10,
                    color: "var(--text-muted)",
                    flexShrink: 0,
                  }}
                >
                  {outputMode === "flat"
                    ? `${treePreview.totalFiles} flat file${treePreview.totalFiles === 1 ? "" : "s"}`
                    : isSingleDcvtt
                      ? "1 compact .dcvtt archive"
                      : `${treePreview.groups.length} folder${treePreview.groups.length === 1 ? "" : "s"} · ${treePreview.totalFiles} file${treePreview.totalFiles === 1 ? "" : "s"}`}
                </span>
              </summary>
              <div
                className="dc-scroll"
                style={{
                  maxHeight: 126,
                  overflowY: "auto",
                  padding: "6px 10px 8px",
                  borderTop: "1px solid var(--border-subtle)",
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  lineHeight: 1.45,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                {config.variantDcvtt && (
                  <div
                    style={{
                      padding: "4px 6px",
                      borderRadius: 5,
                      background: "rgba(16, 185, 129, 0.08)",
                      border: "1px solid rgba(16, 185, 129, 0.25)",
                      color: "#a7f3d0",
                      fontSize: 9.5,
                    }}
                  >
                    {`${dcvttSummary.fileName} -> manifest.json, thumb.${dcvttOpts.imageFormat}, ${dcvttSummary.plateCount} plate${dcvttSummary.plateCount === 1 ? "" : "s"}`}
                    {!isWorld && dcvttOpts.includeVtt
                      ? `, ${dcvttSummary.wallCount} walls, ${dcvttSummary.portalCount} portals, ${dcvttSummary.lightCount} lights`
                      : ""}
                    {dcvttOpts.includeDmNotes
                      ? `, ${dcvttSummary.dmNoteCount} DM notes`
                      : ""}
                    {dcvttOpts.includeSourceDcmap ? ", source .dcmap" : ""}
                  </div>
                )}
                {treePreview.groups.length === 0 ? (
                  <span style={{ color: "var(--text-muted)" }}>
                    Enable at least one variant or floor to preview exported files.
                  </span>
                ) : (
                  treePreview.groups.map((grp) => (
                    <div key={grp.folderPath}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          color: "var(--accent-gold)",
                          fontWeight: 700,
                        }}
                      >
                        <Folder size={11} style={{ flexShrink: 0 }} />
                        <span>{grp.folderPath}</span>
                        <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
                          ({grp.files.length})
                        </span>
                      </div>
                      <div
                        style={{
                          paddingInlineStart: 16,
                          color: "var(--text-secondary)",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        {grp.files.slice(0, 3).map((fn) => (
                          <span
                            key={fn}
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {fn}
                          </span>
                        ))}
                        {grp.files.length > 3 && (
                          <span style={{ color: "var(--text-muted)" }}>
                            … +{grp.files.length - 3} more file{grp.files.length - 3 === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </details>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
};
