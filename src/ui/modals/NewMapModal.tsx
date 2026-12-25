import React, { useEffect, useMemo, useState } from "react";
import { requestConfirm } from "@/store/confirmStore";
import {
  AlertTriangle,
  ArrowLeftRight,
  Compass,
  Globe,
  Grid,
  Monitor,
  Plus,
  Printer,
  Shuffle,
  Sliders,
  Star,
  Trash2,
} from "lucide-react";
import {
  BUILTIN_BATTLEMAP_PRESETS,
  BUILTIN_WORLD_PRESETS,
  MAX_MAP_CELLS,
  MAX_WORLD_CELLS,
  MIN_MAP_CELLS,
  STARTER_TERRAIN_OPTIONS,
  computeCustomTvDimensions,
  deleteUserMapPreset,
  estimateCanvasOutputStats,
  loadLastNewMapSettings,
  loadUserMapPresets,
  saveLastNewMapSettings,
  saveUserMapPreset,
  type SavedLastNewMapSettings,
} from "@/engine/mapPresets";
import { WORLD_THEMES } from "@/engine/worldThemes";
import { useDocumentStore } from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import { ModalDialog } from "@/ui/common/ModalDialog";
import type {
  GridType,
  MapCellScaleUnit,
  MapMode,
  MapStarterLevelPreset,
  MapTargetKind,
  MapTargetProfile,
  UserMapPreset,
  WorldLandmassPreset,
} from "@/types/map";

const WORLD_LANDMASS_OPTIONS: Array<{ id: WorldLandmassPreset; label: string }> = [
  { id: "continents", label: "Continents" },
  { id: "archipelago", label: "Archipelago" },
  { id: "pangaea", label: "Pangaea" },
  { id: "atoll", label: "Ring Atoll" },
  { id: "inland_sea", label: "Inland Sea" },
  { id: "highlands", label: "Highlands" },
  { id: "equirectangular", label: "Full Globe" },
];

const PPI_OPTIONS = [
  { value: 70, label: "70 PPI (Light Roll20)" },
  { value: 100, label: "100 PPI (Large VTT)" },
  { value: 140, label: "140 PPI (Foundry HD)" },
  { value: 200, label: "200 PPI (High-Res)" },
  { value: 256, label: "256 PPI (Studio HD)" },
  { value: 300, label: "300 PPI (Print Master)" },
];

const TV_RES_OPTIONS = [
  { label: "1080p HD (1920×1080)", w: 1920, h: 1080 },
  { label: "1440p QHD (2560×1440)", w: 2560, h: 1440 },
  { label: "4K UHD (3840×2160)", w: 3840, h: 2160 },
  { label: "8K UHD (7680×4320)", w: 7680, h: 4320 },
];

export const NewMapModal: React.FC = () => {
  const open = useDocumentStore((s) => s.newMapModalOpen);
  const initialMode = useDocumentStore((s) => s.newMapModalInitialMode);
  const prefs = useDocumentStore((s) => s.preferences);

  const [mode, setMode] = useState<MapMode | "showcases">(initialMode);
  const [title, setTitle] = useState("");
  const [settings, setSettings] = useState<SavedLastNewMapSettings>(() =>
    loadLastNewMapSettings(prefs),
  );
  const [worldSeed, setWorldSeed] = useState<number>(() => Math.floor(1000 + Math.random() * 8999));
  const [worldWaterLevel, setWorldWaterLevel] = useState<number>(0.48);
  const [userPresets, setUserPresets] = useState<UserMapPreset[]>(() => loadUserMapPresets());
  const [newPresetName, setNewPresetName] = useState("");
  const [savingPresetOpen, setSavingPresetOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setSettings(loadLastNewMapSettings(prefs));
    setTitle("");
    setUserPresets(loadUserMapPresets());
    setWorldSeed(Math.floor(1000 + Math.random() * 8999));
    setSavingPresetOpen(false);
    setNewPresetName("");
  }, [open, initialMode, prefs]);

  const patchSettings = (partial: Partial<SavedLastNewMapSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const activeW = mode === "world" ? settings.worldWidthCells : settings.widthCells;
  const activeH = mode === "world" ? settings.worldHeightCells : settings.heightCells;
  const activePpi = mode === "world" ? 128 : settings.ppi;

  const tvCalc = useMemo(
    () =>
      computeCustomTvDimensions(
        settings.tvDiagonalInches,
        settings.tvResWidth,
        settings.tvResHeight,
      ),
    [settings.tvDiagonalInches, settings.tvResWidth, settings.tvResHeight],
  );

  const stats = useMemo(
    () => estimateCanvasOutputStats(activeW, activeH, activePpi),
    [activeW, activeH, activePpi],
  );

  const categoryPresets = useMemo(
    () => BUILTIN_BATTLEMAP_PRESETS.filter((p) => p.category === settings.battlemapCategory),
    [settings.battlemapCategory],
  );

  const buildTargetProfile = (): MapTargetProfile => {
    if (mode === "world") {
      return { kind: "custom", label: "World Atlas" };
    }
    if (settings.battlemapCategory === "tv") {
      return {
        kind: "tv",
        label: tvCalc.label,
        cellScaleValue: settings.cellScaleValue,
        cellScaleUnit: settings.cellScaleUnit,
        tvDiagonalInches: settings.tvDiagonalInches,
        tvResWidth: settings.tvResWidth,
        tvResHeight: settings.tvResHeight,
      };
    }
    if (settings.battlemapCategory === "print") {
      return {
        kind: "print",
        label:
          settings.paperSize === "a4"
            ? "A4 Print"
            : settings.paperSize === "tabloid"
              ? "Tabloid Print"
              : settings.paperSize === "poster_24x36"
                ? '36×24" Poster'
                : "Letter Print",
        cellScaleValue: settings.cellScaleValue,
        cellScaleUnit: settings.cellScaleUnit,
        paperSize: settings.paperSize,
        paperOrientation: settings.paperOrientation,
      };
    }
    if (settings.battlemapCategory === "vtt") {
      return {
        kind: "vtt",
        label: "VTT",
        cellScaleValue: settings.cellScaleValue,
        cellScaleUnit: settings.cellScaleUnit,
      };
    }
    return {
      kind: "custom",
      label: "Custom",
      cellScaleValue: settings.cellScaleValue,
      cellScaleUnit: settings.cellScaleUnit,
    };
  };

  const handleCreate = () => {
    if (mode === "showcases") return;
    const st = useDocumentStore.getState();
    saveLastNewMapSettings({ ...settings, mode });

    if (mode === "world") {
      const cleanTitle = title.trim() || "Untitled World Atlas";
      st.newWorldDocument({
        title: cleanTitle,
        widthCells: Math.max(16, Math.min(MAX_WORLD_CELLS, Math.round(settings.worldWidthCells))),
        heightCells: Math.max(16, Math.min(MAX_WORLD_CELLS, Math.round(settings.worldHeightCells))),
        ppi: 128,
        themeId: settings.worldThemeId,
        preset: settings.worldPreset,
        seed: worldSeed,
        waterLevel: worldWaterLevel,
        scaleUnit: settings.worldScaleUnit,
        targetProfile: { kind: "custom", label: "World Atlas" },
      });
      useVaultStore.getState().setActiveCategory("symbol");
    } else {
      const cleanTitle = title.trim() || "Untitled_Battlemap.dcmap";
      st.newDocument({
        title: cleanTitle,
        widthCells: Math.max(MIN_MAP_CELLS, Math.min(MAX_MAP_CELLS, Math.round(settings.widthCells))),
        heightCells: Math.max(MIN_MAP_CELLS, Math.min(MAX_MAP_CELLS, Math.round(settings.heightCells))),
        ppi: settings.ppi,
        gridType: settings.gridType,
        baseTerrainAssetId: settings.baseTerrainAssetId,
        baseTerrainTransparent: settings.baseTerrainTransparent,
        starterLevels: settings.starterLevels,
        targetProfile: buildTargetProfile(),
      });
    }
    st.setNewMapModalOpen(false);
  };

  const handleSaveUserPreset = () => {
    if (mode === "showcases") return;
    const name = newPresetName.trim();
    if (!name) return;
    const next = saveUserMapPreset({
      id: `user-preset-${Date.now()}`,
      name,
      mode,
      widthCells: activeW,
      heightCells: activeH,
      ppi: activePpi,
      gridType: mode === "world" ? "none" : settings.gridType,
      targetProfile: buildTargetProfile(),
      baseTerrainAssetId: settings.baseTerrainAssetId,
      baseTerrainTransparent: settings.baseTerrainTransparent,
      starterLevels: settings.starterLevels,
      createdAt: new Date().toISOString(),
    });
    setUserPresets(next);
    setNewPresetName("");
    setSavingPresetOpen(false);
    useDocumentStore.getState().pushToast(`Saved preset "${name}"`, "success");
  };

  const applyUserPreset = (p: UserMapPreset) => {
    setMode(p.mode);
    if (p.mode === "world") {
      patchSettings({ worldWidthCells: p.widthCells, worldHeightCells: p.heightCells });
    } else {
      patchSettings({
        battlemapCategory: p.targetProfile.kind,
        widthCells: p.widthCells,
        heightCells: p.heightCells,
        ppi: p.ppi,
        gridType: p.gridType,
        cellScaleValue: p.targetProfile.cellScaleValue ?? 5,
        cellScaleUnit: p.targetProfile.cellScaleUnit ?? "ft",
        tvDiagonalInches: p.targetProfile.tvDiagonalInches ?? settings.tvDiagonalInches,
        tvResWidth: p.targetProfile.tvResWidth ?? settings.tvResWidth,
        tvResHeight: p.targetProfile.tvResHeight ?? settings.tvResHeight,
        paperSize: p.targetProfile.paperSize ?? settings.paperSize,
        paperOrientation: p.targetProfile.paperOrientation ?? settings.paperOrientation,
        baseTerrainAssetId: p.baseTerrainAssetId ?? settings.baseTerrainAssetId,
        baseTerrainTransparent: Boolean(p.baseTerrainTransparent),
        starterLevels: p.starterLevels ?? settings.starterLevels,
      });
    }
  };

  // Proportional preview box dimensions (fits cleanly inside 210x136)
  const previewScale = Math.min(198 / Math.max(1, activeW), 124 / Math.max(1, activeH));
  const previewW = Math.max(36, Math.round(activeW * previewScale));
  const previewH = Math.max(36, Math.round(activeH * previewScale));

  const categoryTabs: Array<{ id: MapTargetKind; label: string; icon: React.ReactNode }> = [
    { id: "vtt", label: "Online VTT", icon: <Grid size={13} /> },
    { id: "tv", label: "Tabletop TV", icon: <Monitor size={13} /> },
    { id: "print", label: "Physical Print", icon: <Printer size={13} /> },
    { id: "custom", label: "Custom / Saved", icon: <Sliders size={13} /> },
  ];

  const st = useDocumentStore.getState();

  const showcaseGalleryItems: Array<{
    id: string;
    title: string;
    sizeBadge: string;
    floorsBadge: string;
    biome: string;
    isNew?: boolean;
    kind: "battlemap" | "world";
    accentHex: string;
    onOpen: () => void;
  }> = [
    {
      id: "sc-coralbreak",
      title: "Coralbreak Atoll — Smuggler's Cove & Sunlit Beach",
      sizeBadge: "48×32",
      floorsBadge: "B1 · 1F · 2F · ROOF",
      biome:
        "3-depth turquoise reef island, sunlit coral beach, beached galleon wreck, waterfall lagoon, pier cantina, lighthouse & bioluminescent sea-cave",
      isNew: true,
      kind: "battlemap",
      accentHex: "#14B8A6",
      onOpen: () => st.openShowcaseCoralbreakAtoll(),
    },
    {
      id: "sc-farm",
      title: "Bramblebrook Mill & Homestead",
      sizeBadge: "48×27",
      floorsBadge: "1F · 2F · ROOF",
      biome: "Sunlit pastoral farmstead, timber barn, waterwheel gristmill, crop fields & orchard",
      isNew: true,
      kind: "battlemap",
      accentHex: "#F59E0B",
      onOpen: () => st.openShowcaseBramblebrookFarm(),
    },
    {
      id: "sc-dryad",
      title: "Heartwood Glade of the Elder Dryad",
      sizeBadge: "48×27",
      floorsBadge: "1F · 2F · ROOF",
      biome: "Bioluminescent fey sanctuary, moonpool cascade, canopy treehouses & vine bridges",
      isNew: true,
      kind: "battlemap",
      accentHex: "#10B981",
      onOpen: () => st.openShowcaseDryadForest(),
    },
    {
      id: "sc-oasis",
      title: "Sunspire Oasis Bazaar & Djinn Vault",
      sizeBadge: "48×27",
      floorsBadge: "B1 · 1F · 2F",
      biome: "Arabian silk bazaar, palm lagoon, magic-carpet roof terraces & sunken djinn vault",
      isNew: true,
      kind: "battlemap",
      accentHex: "#06B6D4",
      onOpen: () => st.openShowcaseSunspireOasis(),
    },
    {
      id: "sc-city-college",
      title: "Sovereign's Ley College — City Quarter",
      sizeBadge: "48×54",
      floorsBadge: "B1 · 1F · 2F · ROOF",
      biome:
        "Double-tall 55\" TV campus, Magipunk tram boulevard, student tavern, bookshop, pocket park & sewers",
      isNew: true,
      kind: "battlemap",
      accentHex: "#6366F1",
      onOpen: () => st.openShowcaseSovereignCityCollege(),
    },
    {
      id: "sc-college",
      title: "Sovereign's Ley College Courtyard",
      sizeBadge: "48×27",
      floorsBadge: "1F · 2F · ROOF",
      biome: "Arcane campus dorms, wizard tower, cloister quad & 15 live Smart Scatter rooms",
      kind: "battlemap",
      accentHex: "#8B5CF6",
      onOpen: () => st.openShowcaseSovereignCollege(),
    },
    {
      id: "sc-temple",
      title: "Cathedral of the Sovereign",
      sizeBadge: "48×54",
      floorsBadge: "B3–5F + ROOF",
      biome: "Grand 9-level cathedral nave, subterranean vaults, stained-glass chapels & belfries",
      kind: "battlemap",
      accentHex: "#EC4899",
      onOpen: () => st.openShowcaseSovereignTemple(),
    },
    {
      id: "sc-funicular",
      title: "Berlin Magi-Punk Funicular",
      sizeBadge: "48×27",
      floorsBadge: "1F",
      biome: "Gründerzeit brick streetcar terminus, canal promenade, cafés & clockwork rails",
      kind: "battlemap",
      accentHex: "#F97316",
      onOpen: () => st.openShowcaseFunicular(),
    },
    {
      id: "sc-manor",
      title: "Harvest-Hollow Manor",
      sizeBadge: "48×27",
      floorsBadge: "B1–3F · 4F",
      biome: "Autumn manor house, wine cellar, grand library, stables & carriage drive",
      kind: "battlemap",
      accentHex: "#D97706",
      onOpen: () => st.openShowcaseHarvestHollow(),
    },
    {
      id: "sc-sloop",
      title: "Hidden Cove & Stolen Sloop",
      sizeBadge: "48×27",
      floorsBadge: "1F",
      biome: "Coastal smuggler grotto, tidal lagoon, moored wooden sloop & sea-cliff caves",
      kind: "battlemap",
      accentHex: "#38BDF8",
      onOpen: () => st.openShowcaseHiddenSloop(),
    },
    {
      id: "sc-yacht",
      title: "Lake Shore & Sky-Yacht",
      sizeBadge: "48×27",
      floorsBadge: "1F",
      biome: "Alpine lake pier, moored luxury airship sky-yacht & wooded shoreline camp",
      kind: "battlemap",
      accentHex: "#60A5FA",
      onOpen: () => st.openShowcaseLakeYacht(),
    },
    {
      id: "sc-trofraderra",
      title: "Tro'fraderra World Atlas",
      sizeBadge: "54×37",
      floorsBadge: "WORLD · WIPE",
      biome: "Restored 2,600+ symbol campaign atlas with calibrated Split-Wipe Reference Overlay",
      kind: "world",
      accentHex: "#C084FC",
      onOpen: () => {
        st.openTrofraderraWorld();
        useVaultStore.getState().setActiveCategory("symbol");
      },
    },
    {
      id: "sc-shattered",
      title: "The Shattered Reach",
      sizeBadge: "48×36",
      floorsBadge: "WORLD",
      biome: "Archipelago campaign atlas with ink compass rose, sea monsters & sailing routes",
      kind: "world",
      accentHex: "#34D399",
      onOpen: () => {
        st.openShowcaseWorld();
        useVaultStore.getState().setActiveCategory("symbol");
      },
    },
  ];

  return (
    <ModalDialog
      open={open}
      onClose={() => st.setNewMapModalOpen(false)}
      title="New Map Studio — Choose Size, Purpose & Showcases"
      icon={<Compass size={17} style={{ color: "var(--accent-gold)" }} />}
      maxWidthPx={960}
      footer={
        <>
          <div
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              color: "var(--text-muted)",
              marginRight: "auto",
            }}
          >
            {mode === "showcases" ? (
              <>Click any Showcase Card above to launch its full multi-floor map instantly</>
            ) : (
              <>
                Tip: You can expand or crop any map mid-build anytime via{" "}
                <strong style={{ color: "var(--text-secondary)" }}>Ctrl+Shift+R</strong>
              </>
            )}
          </div>
          <button
            type="button"
            className="dc-btn"
            onClick={() => st.setNewMapModalOpen(false)}
          >
            Cancel
          </button>
          {mode !== "showcases" && (
            <button
              type="button"
              className="dc-btn dc-btn-gold"
              onClick={handleCreate}
            >
              <Plus size={14} />
              <span>Create {mode === "world" ? "World Atlas" : "Battlemap"}</span>
            </button>
          )}
        </>
      }
    >
      {/* Top Mode Switcher + Map Title */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <div className="dc-mode-switch" role="tablist" aria-label="New Map Type">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "battlemap"}
            className={`dc-mode-pill ${mode === "battlemap" ? "active" : ""}`}
            onClick={() => setMode("battlemap")}
          >
            <Grid size={12} aria-hidden="true" />
            Battlemap
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "world"}
            className={`dc-mode-pill ${mode === "world" ? "active" : ""}`}
            onClick={() => setMode("world")}
          >
            <Globe size={12} aria-hidden="true" />
            World Atlas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "showcases"}
            className={`dc-mode-pill ${mode === "showcases" ? "active" : ""}`}
            onClick={() => setMode("showcases")}
          >
            <Star size={12} aria-hidden="true" />
            Showcases ({showcaseGalleryItems.length})
          </button>
        </div>

        {mode !== "showcases" && (
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleCreate();
              }
            }}
            placeholder={
              mode === "world"
                ? "Map Title (e.g. Kingdoms of Valdoria)"
                : "Map Title (e.g. Tavern_Ambush.dcmap)"
            }
            style={{
              flex: 1,
              minWidth: 220,
              height: 32,
              padding: "0 10px",
              borderRadius: 7,
              background: "var(--bg-chrome)",
              border: "1px solid var(--border-strong)",
              color: "var(--text-primary)",
              fontSize: 12.5,
            }}
          />
        )}
      </div>

      {mode === "showcases" ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))",
            gap: 10,
            maxHeight: 460,
            overflowY: "auto",
            paddingRight: 4,
          }}
        >
          {showcaseGalleryItems.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                sc.onOpen();
                st.setNewMapModalOpen(false);
              }}
              style={{
                textAlign: "left",
                padding: "11px 12px",
                borderRadius: 9,
                background: "var(--bg-panel)",
                border: `1px solid ${sc.isNew ? "rgba(229, 169, 60, 0.55)" : "var(--border-subtle)"}`,
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                gap: 6,
                position: "relative",
                transition: "border-color 0.12s ease, background 0.12s ease",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-primary)" }}>
                  {sc.title}
                </span>
                {sc.isNew && (
                  <span
                    style={{
                      fontSize: 9.5,
                      fontWeight: 800,
                      letterSpacing: "0.04em",
                      padding: "2px 6px",
                      borderRadius: 99,
                      background: "rgba(229, 169, 60, 0.2)",
                      color: "#FDE68A",
                      border: "1px solid rgba(229, 169, 60, 0.55)",
                      flexShrink: 0,
                    }}
                  >
                    NEW
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                {sc.biome}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: "auto", paddingTop: 2 }}>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 10,
                    fontWeight: 700,
                    padding: "2px 6px",
                    borderRadius: 4,
                    background: "var(--bg-chrome)",
                    color: sc.accentHex,
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  {sc.floorsBadge}
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 10,
                    color: "var(--text-muted)",
                  }}
                >
                  {sc.sizeBadge} sq
                </span>
                <span
                  style={{
                    marginLeft: "auto",
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: "var(--accent-gold)",
                  }}
                >
                  Open →
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.45fr) minmax(0, 0.85fr)", gap: 16 }}>
        {/* LEFT COLUMN: Presets & Controls */}
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
          {mode === "battlemap" ? (
            <>
              {/* Destination Purpose Tabs */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: 6,
                }}
              >
                {categoryTabs.map((tab) => {
                  const act = settings.battlemapCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        const first = BUILTIN_BATTLEMAP_PRESETS.find((p) => p.category === tab.id);
                        if (first) {
                          patchSettings({
                            battlemapCategory: tab.id,
                            widthCells: first.widthCells,
                            heightCells: first.heightCells,
                            ppi: first.ppi,
                            gridType: first.gridType,
                            ...(first.targetProfile.tvDiagonalInches
                              ? {
                                  tvDiagonalInches: first.targetProfile.tvDiagonalInches,
                                  tvResWidth: first.targetProfile.tvResWidth ?? 3840,
                                  tvResHeight: first.targetProfile.tvResHeight ?? 2160,
                                }
                              : {}),
                            ...(first.targetProfile.paperSize
                              ? {
                                  paperSize: first.targetProfile.paperSize,
                                  paperOrientation:
                                    first.targetProfile.paperOrientation ?? "landscape",
                                }
                              : {}),
                          });
                        } else {
                          patchSettings({ battlemapCategory: tab.id });
                        }
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        height: 32,
                        borderRadius: 7,
                        border: `1px solid ${act ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                        background: act ? "rgba(229, 169, 60, 0.16)" : "var(--bg-panel)",
                        color: act ? "#FDE68A" : "var(--text-secondary)",
                        fontSize: 11.5,
                        fontWeight: act ? 700 : 500,
                        cursor: "pointer",
                      }}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Preset Cards Grid */}
              {settings.battlemapCategory !== "custom" ? (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, 1fr)",
                    gap: 8,
                  }}
                >
                  {categoryPresets.map((p) => {
                    const isSelected =
                      settings.widthCells === p.widthCells &&
                      settings.heightCells === p.heightCells &&
                      settings.ppi === p.ppi;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          patchSettings({
                            widthCells: p.widthCells,
                            heightCells: p.heightCells,
                            ppi: p.ppi,
                            gridType: p.gridType,
                            ...(p.targetProfile.tvDiagonalInches
                              ? {
                                  tvDiagonalInches: p.targetProfile.tvDiagonalInches,
                                  tvResWidth: p.targetProfile.tvResWidth ?? 3840,
                                  tvResHeight: p.targetProfile.tvResHeight ?? 2160,
                                }
                              : {}),
                            ...(p.targetProfile.paperSize
                              ? {
                                  paperSize: p.targetProfile.paperSize,
                                  paperOrientation:
                                    p.targetProfile.paperOrientation ?? "landscape",
                                }
                              : {}),
                          })
                        }
                        style={{
                          textAlign: "left",
                          padding: "9px 10px",
                          borderRadius: 8,
                          background: isSelected ? "rgba(229, 169, 60, 0.12)" : "var(--bg-panel)",
                          border: `1px solid ${
                            isSelected ? "rgba(229, 169, 60, 0.78)" : "var(--border-subtle)"
                          }`,
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          gap: 3,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: isSelected ? "#FDE68A" : "var(--text-primary)",
                            }}
                          >
                            {p.name}
                          </span>
                          <span
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: 10.5,
                              color: "var(--accent-gold)",
                              flexShrink: 0,
                            }}
                          >
                            {p.widthCells}×{p.heightCells}
                          </span>
                        </div>
                        <span style={{ fontSize: 10.5, color: "var(--text-secondary)" }}>
                          {p.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    background: "var(--bg-panel)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: "var(--accent-gold)",
                      marginBottom: 8,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span>MY SAVED PRESETS ({userPresets.length})</span>
                    <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>
                      Save any size using ★ on the right
                    </span>
                  </div>
                  {userPresets.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", padding: "6px 0" }}>
                      No custom presets saved yet. Dial in any Width × Height, PPI, or custom TV below and click{" "}
                      <strong>Save Preset</strong> to pin it here.
                    </div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                      {userPresets.map((up) => (
                        <div
                          key={up.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "6px 8px",
                            borderRadius: 6,
                            background: "var(--bg-chrome)",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => applyUserPreset(up)}
                            style={{
                              flex: 1,
                              textAlign: "left",
                              background: "none",
                              border: "none",
                              color: "var(--text-primary)",
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            <div style={{ fontSize: 11.5, fontWeight: 600 }}>{up.name}</div>
                            <div
                              style={{
                                fontSize: 10,
                                fontFamily: "var(--font-mono)",
                                color: "var(--text-muted)",
                              }}
                            >
                              {up.widthCells}×{up.heightCells} · {up.ppi} PPI ·{" "}
                              {up.targetProfile.kind.toUpperCase()}
                            </div>
                          </button>
                          <button
                            type="button"
                            className="dc-mini-icon-btn"
                            title="Delete saved preset"
                            aria-label={`Delete ${up.name}`}
                            onClick={() =>
                              requestConfirm({
                                title: `Delete map preset "${up.name}"?`,
                                message: `Permanently remove "${up.name}" (${up.widthCells}×${up.heightCells} · ${up.ppi} PPI) from your saved presets?`,
                                hint: "This cannot be undone.",
                                confirmLabel: "Delete Preset",
                                tone: "danger",
                                onConfirm: () => setUserPresets(deleteUserMapPreset(up.id)),
                              })
                            }
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Custom TV 1-Inch Calculator (shown in TV tab) */}
              {settings.battlemapCategory === "tv" && (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    background: "rgba(16, 185, 129, 0.08)",
                    border: "1px solid rgba(16, 185, 129, 0.32)",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#6EE7B7" }}>
                    CUSTOM TV 1" CALCULATOR:
                  </span>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Diagonal</span>
                    <input
                      type="number"
                      min={15}
                      max={120}
                      value={settings.tvDiagonalInches}
                      onChange={(e) => {
                        const diag = Math.max(15, Math.min(120, Number(e.target.value) || 55));
                        const next = computeCustomTvDimensions(
                          diag,
                          settings.tvResWidth,
                          settings.tvResHeight,
                        );
                        patchSettings({
                          tvDiagonalInches: diag,
                          widthCells: next.widthCells,
                          heightCells: next.heightCells,
                        });
                      }}
                      style={{
                        width: 58,
                        height: 26,
                        padding: "0 6px",
                        borderRadius: 5,
                        background: "var(--bg-chrome)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 11.5,
                      }}
                    />
                    <span style={{ color: "var(--text-muted)" }}>&quot;</span>
                  </label>
                  <select
                    className="dc-select"
                    value={`${settings.tvResWidth}x${settings.tvResHeight}`}
                    onChange={(e) => {
                      const [w, h] = e.target.value.split("x").map(Number);
                      const next = computeCustomTvDimensions(settings.tvDiagonalInches, w, h);
                      patchSettings({
                        tvResWidth: w,
                        tvResHeight: h,
                        widthCells: next.widthCells,
                        heightCells: next.heightCells,
                      });
                    }}
                  >
                    {TV_RES_OPTIONS.map((r) => (
                      <option key={r.label} value={`${r.w}x${r.h}`}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 10.5,
                      color: "#A7F3D0",
                      marginLeft: "auto",
                    }}
                  >
                    → {tvCalc.widthCells}×{tvCalc.heightCells} @ {tvCalc.cal.exactPpi} PPI
                  </span>
                </div>
              )}

              {/* Fine-Tune Dimensions, Grid, Scale, Floor & Levels */}
              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  background: "var(--bg-panel)",
                  border: "1px solid var(--border-subtle)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Width</span>
                    <input
                      type="number"
                      min={MIN_MAP_CELLS}
                      max={MAX_MAP_CELLS}
                      value={settings.widthCells}
                      onChange={(e) =>
                        patchSettings({
                          widthCells: Math.max(
                            MIN_MAP_CELLS,
                            Math.min(MAX_MAP_CELLS, Number(e.target.value) || MIN_MAP_CELLS),
                          ),
                        })
                      }
                      style={{
                        width: 62,
                        height: 28,
                        padding: "0 7px",
                        borderRadius: 6,
                        background: "var(--bg-chrome)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 12,
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="dc-mini-icon-btn"
                    title="Swap Width & Height (Landscape ↔ Portrait)"
                    aria-label="Swap orientation"
                    onClick={() =>
                      patchSettings({
                        widthCells: settings.heightCells,
                        heightCells: settings.widthCells,
                        paperOrientation:
                          settings.paperOrientation === "landscape" ? "portrait" : "landscape",
                      })
                    }
                  >
                    <ArrowLeftRight size={13} />
                  </button>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Height</span>
                    <input
                      type="number"
                      min={MIN_MAP_CELLS}
                      max={MAX_MAP_CELLS}
                      value={settings.heightCells}
                      onChange={(e) =>
                        patchSettings({
                          heightCells: Math.max(
                            MIN_MAP_CELLS,
                            Math.min(MAX_MAP_CELLS, Number(e.target.value) || MIN_MAP_CELLS),
                          ),
                        })
                      }
                      style={{
                        width: 62,
                        height: 28,
                        padding: "0 7px",
                        borderRadius: 6,
                        background: "var(--bg-chrome)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 12,
                      }}
                    />
                  </label>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>sq</span>

                  <div style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Resolution</span>
                    <select
                      className="dc-select"
                      value={settings.ppi}
                      onChange={(e) => patchSettings({ ppi: Number(e.target.value) })}
                    >
                      {PPI_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Grid Type & Scale Units (Imperial + Metric) */}
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Grid</span>
                    <select
                      className="dc-select"
                      value={settings.gridType}
                      onChange={(e) => patchSettings({ gridType: e.target.value as GridType })}
                    >
                      <option value="square">Square Grid</option>
                      <option value="hex_flat">Hex (Flat-Top)</option>
                      <option value="hex_pointy">Hex (Pointy-Top)</option>
                      <option value="none">Gridless</option>
                    </select>
                  </label>

                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5 }}>
                    <span style={{ color: "var(--text-secondary)" }}>1 sq =</span>
                    <input
                      type="number"
                      step={0.5}
                      min={0.5}
                      max={100}
                      value={settings.cellScaleValue}
                      onChange={(e) =>
                        patchSettings({
                          cellScaleValue: Math.max(0.5, Number(e.target.value) || 5),
                        })
                      }
                      style={{
                        width: 52,
                        height: 26,
                        padding: "0 6px",
                        borderRadius: 5,
                        background: "var(--bg-chrome)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 11.5,
                      }}
                    />
                    <select
                      className="dc-select"
                      value={settings.cellScaleUnit}
                      onChange={(e) => {
                        const unit = e.target.value as MapCellScaleUnit;
                        patchSettings({
                          cellScaleUnit: unit,
                          cellScaleValue:
                            unit === "m" && settings.cellScaleValue === 5
                              ? 1.5
                              : unit === "ft" && settings.cellScaleValue === 1.5
                                ? 5
                                : settings.cellScaleValue,
                        });
                      }}
                    >
                      <option value="ft">ft (Imperial)</option>
                      <option value="m">m (Metric)</option>
                      <option value="yd">yd</option>
                    </select>
                  </label>

                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, marginLeft: "auto" }}>
                    <span style={{ color: "var(--text-secondary)" }}>Floors</span>
                    <select
                      className="dc-select"
                      value={settings.starterLevels}
                      onChange={(e) =>
                        patchSettings({ starterLevels: e.target.value as MapStarterLevelPreset })
                      }
                    >
                      <option value="single">Single Floor (1F)</option>
                      <option value="building">Building (1F + ROOF)</option>
                      <option value="multi_story">Multi-Story (B1 + 1F + ROOF)</option>
                    </select>
                  </label>
                </div>

                {/* Starting Base Terrain Swatch Picker */}
                <div>
                  <div style={{ fontSize: 10.5, color: "var(--text-secondary)", marginBottom: 6 }}>
                    Starting Base Floor (1F):
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {STARTER_TERRAIN_OPTIONS.map((opt) => {
                      const act =
                        Boolean(opt.transparent) === settings.baseTerrainTransparent &&
                        (opt.transparent || settings.baseTerrainAssetId === opt.assetId);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            patchSettings({
                              baseTerrainAssetId: opt.assetId,
                              baseTerrainTransparent: Boolean(opt.transparent),
                            })
                          }
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "4px 8px",
                            borderRadius: 6,
                            border: `1px solid ${act ? "var(--accent-gold)" : "var(--border-subtle)"}`,
                            background: act ? "rgba(229, 169, 60, 0.16)" : "var(--bg-chrome)",
                            color: act ? "#FDE68A" : "var(--text-secondary)",
                            fontSize: 11,
                            fontWeight: act ? 700 : 500,
                            cursor: "pointer",
                          }}
                        >
                          <span
                            style={{
                              width: 11,
                              height: 11,
                              borderRadius: 3,
                              background: opt.transparent
                                ? "repeating-conic-gradient(#334155 0% 25%, #0F172A 0% 50%) 50% / 6px 6px"
                                : opt.swatchHex,
                              border: "1px solid rgba(255,255,255,0.22)",
                            }}
                          />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* WORLD ATLAS TAB */
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
                {BUILTIN_WORLD_PRESETS.map((wp) => {
                  const isSel =
                    settings.worldWidthCells === wp.widthCells &&
                    settings.worldHeightCells === wp.heightCells;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() =>
                        patchSettings({
                          worldWidthCells: wp.widthCells,
                          worldHeightCells: wp.heightCells,
                        })
                      }
                      style={{
                        textAlign: "left",
                        padding: "9px 10px",
                        borderRadius: 8,
                        background: isSel ? "rgba(229, 169, 60, 0.12)" : "var(--bg-panel)",
                        border: `1px solid ${
                          isSel ? "rgba(229, 169, 60, 0.78)" : "var(--border-subtle)"
                        }`,
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: 3,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: isSel ? "#FDE68A" : "var(--text-primary)",
                          }}
                        >
                          {wp.name}
                        </span>
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: 10.5,
                            color: "var(--accent-gold)",
                          }}
                        >
                          {wp.widthCells}×{wp.heightCells}
                        </span>
                      </div>
                      <span style={{ fontSize: 10.5, color: "var(--text-secondary)" }}>
                        {wp.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  background: "var(--bg-panel)",
                  border: "1px solid var(--border-subtle)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Width</span>
                    <input
                      type="number"
                      min={16}
                      max={MAX_WORLD_CELLS}
                      value={settings.worldWidthCells}
                      onChange={(e) =>
                        patchSettings({
                          worldWidthCells: Math.max(
                            16,
                            Math.min(MAX_WORLD_CELLS, Number(e.target.value) || 48),
                          ),
                        })
                      }
                      style={{
                        width: 62,
                        height: 28,
                        padding: "0 7px",
                        borderRadius: 6,
                        background: "var(--bg-chrome)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 12,
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="dc-mini-icon-btn"
                    title="Swap Width & Height"
                    onClick={() =>
                      patchSettings({
                        worldWidthCells: settings.worldHeightCells,
                        worldHeightCells: settings.worldWidthCells,
                      })
                    }
                  >
                    <ArrowLeftRight size={13} />
                  </button>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Height</span>
                    <input
                      type="number"
                      min={16}
                      max={MAX_WORLD_CELLS}
                      value={settings.worldHeightCells}
                      onChange={(e) =>
                        patchSettings({
                          worldHeightCells: Math.max(
                            16,
                            Math.min(MAX_WORLD_CELLS, Number(e.target.value) || 36),
                          ),
                        })
                      }
                      style={{
                        width: 62,
                        height: 28,
                        padding: "0 7px",
                        borderRadius: 6,
                        background: "var(--bg-chrome)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 12,
                      }}
                    />
                  </label>

                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, marginLeft: "auto" }}>
                    <span style={{ color: "var(--text-secondary)" }}>Scale Unit</span>
                    <select
                      className="dc-select"
                      value={settings.worldScaleUnit}
                      onChange={(e) =>
                        patchSettings({
                          worldScaleUnit: e.target.value as "miles" | "km" | "leagues",
                        })
                      }
                    >
                      <option value="miles">Miles</option>
                      <option value="km">Kilometers</option>
                      <option value="leagues">Leagues</option>
                    </select>
                  </label>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Landmass Shape</span>
                    <select
                      className="dc-select"
                      value={settings.worldPreset}
                      onChange={(e) =>
                        patchSettings({ worldPreset: e.target.value as WorldLandmassPreset })
                      }
                    >
                      {WORLD_LANDMASS_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Cartography Theme</span>
                    <select
                      className="dc-select"
                      value={settings.worldThemeId}
                      onChange={(e) => patchSettings({ worldThemeId: e.target.value })}
                    >
                      {WORLD_THEMES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Seed</span>
                    <input
                      type="number"
                      value={worldSeed}
                      onChange={(e) => setWorldSeed(Number(e.target.value) || 1337)}
                      style={{
                        width: 78,
                        height: 26,
                        padding: "0 6px",
                        borderRadius: 5,
                        background: "var(--bg-chrome)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 11.5,
                      }}
                    />
                    <button
                      type="button"
                      className="dc-mini-icon-btn"
                      title="Roll Random Seed"
                      onClick={() => setWorldSeed(Math.floor(1000 + Math.random() * 8999))}
                    >
                      <Shuffle size={12} />
                    </button>
                  </div>

                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                      fontSize: 11.5,
                      marginLeft: "auto",
                    }}
                  >
                    <span style={{ color: "var(--text-secondary)" }}>
                      Ocean Level ({Math.round(worldWaterLevel * 100)}%)
                    </span>
                    <input
                      type="range"
                      className="dc-range"
                      min={0.3}
                      max={0.68}
                      step={0.02}
                      value={worldWaterLevel}
                      onChange={(e) => setWorldWaterLevel(Number(e.target.value))}
                      style={{ width: 96 }}
                    />
                  </label>
                </div>
              </div>
            </>
          )}
        </div>

        {/* RIGHT COLUMN: Live Proportional Canvas Preview & Specs */}
        <div
          style={{
            padding: 14,
            borderRadius: 10,
            background: "var(--bg-panel)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--accent-gold)", letterSpacing: "0.05em" }}>
            CANVAS PREVIEW &amp; SPECS
          </div>

          {/* Aspect-Ratio Visual Frame */}
          <div
            style={{
              height: 152,
              borderRadius: 8,
              background: "#0B0E16",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: previewW,
                height: previewH,
                borderRadius: 4,
                border: "1.5px solid rgba(229, 169, 60, 0.85)",
                background:
                  mode === "world"
                    ? "linear-gradient(135deg, rgba(196, 174, 134, 0.28), rgba(74, 108, 128, 0.35))"
                    : settings.baseTerrainTransparent
                      ? "repeating-conic-gradient(rgba(148,163,184,0.16) 0% 25%, rgba(15,23,42,0.5) 0% 50%) 50% / 12px 12px"
                      : "linear-gradient(rgba(226,232,240,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(226,232,240,0.08) 1px, transparent 1px), rgba(34, 41, 58, 0.88)",
                backgroundSize:
                  mode === "world" || settings.baseTerrainTransparent
                    ? undefined
                    : `${Math.max(6, previewW / Math.min(20, activeW))}px ${Math.max(6, previewH / Math.min(20, activeH))}px`,
                boxShadow: "0 8px 22px rgba(0, 0, 0, 0.55)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "column",
                gap: 2,
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#FDE68A",
                  textShadow: "0 1px 6px rgba(0,0,0,0.9)",
                }}
              >
                {activeW} × {activeH}
              </span>
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 9.5,
                  color: "#CBD5E1",
                  textShadow: "0 1px 4px rgba(0,0,0,0.9)",
                }}
              >
                {(activeW / Math.max(1, activeH)).toFixed(2)}:1 ·{" "}
                {activeW > activeH ? "Landscape" : activeW < activeH ? "Portrait" : "Square"}
              </span>
            </div>
          </div>

          {/* Live Numeric Breakdown */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              fontSize: 11.5,
              padding: "8px 10px",
              borderRadius: 7,
              background: "var(--bg-chrome)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Destination</span>
              <strong style={{ color: "var(--text-primary)" }}>
                {mode === "world"
                  ? "World Atlas"
                  : settings.battlemapCategory === "tv"
                    ? tvCalc.label
                    : settings.battlemapCategory === "print"
                      ? `Print (${activeW}" × ${activeH}")`
                      : settings.battlemapCategory === "vtt"
                        ? "Online VTT"
                        : "Custom / Freeform"}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>
                {mode === "world" ? "Overland Span" : "Tactical Area"}
              </span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>
                {mode === "world"
                  ? `${activeW * 25} × ${activeH * 25} ${settings.worldScaleUnit}`
                  : `${(activeW * settings.cellScaleValue).toFixed(0)} × ${(activeH * settings.cellScaleValue).toFixed(0)} ${settings.cellScaleUnit}`}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--text-muted)" }}>Native Output</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-secondary)" }}>
                {stats.pixelW.toLocaleString()} × {stats.pixelH.toLocaleString()} px ({stats.megapixels.toFixed(1)} MP)
              </span>
            </div>
          </div>

          {/* Performance Advisory for Ultra-Large Maps */}
          {stats.advice && mode === "battlemap" && (
            <div
              style={{
                padding: "8px 10px",
                borderRadius: 7,
                background:
                  stats.severity === "heavy"
                    ? "rgba(245, 158, 11, 0.14)"
                    : "rgba(56, 189, 248, 0.1)",
                border: `1px solid ${
                  stats.severity === "heavy"
                    ? "rgba(245, 158, 11, 0.5)"
                    : "rgba(56, 189, 248, 0.35)"
                }`,
                fontSize: 11,
                color: stats.severity === "heavy" ? "#FDE68A" : "#BAE6FD",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{stats.advice}</span>
              </div>
              {stats.recommendedPpi !== settings.ppi && (
                <button
                  type="button"
                  className="dc-btn"
                  style={{ height: 24, fontSize: 10.5, alignSelf: "flex-start" }}
                  onClick={() => patchSettings({ ppi: stats.recommendedPpi })}
                >
                  Optimize to {stats.recommendedPpi} PPI
                </button>
              )}
            </div>
          )}

          {/* Save as Personal Preset */}
          <div style={{ marginTop: "auto" }}>
            {!savingPresetOpen ? (
              <button
                type="button"
                className="dc-btn"
                style={{ width: "100%", justifyContent: "center", gap: 6 }}
                onClick={() => setSavingPresetOpen(true)}
              >
                <Star size={13} style={{ color: "var(--accent-gold)" }} />
                <span>Save as Personal Preset…</span>
              </button>
            ) : (
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveUserPreset();
                  }}
                  placeholder='e.g. "My 40\" Table TV"'
                  autoFocus
                  style={{
                    flex: 1,
                    height: 28,
                    padding: "0 8px",
                    borderRadius: 6,
                    background: "var(--bg-chrome)",
                    border: "1px solid var(--accent-gold)",
                    color: "var(--text-primary)",
                    fontSize: 11.5,
                  }}
                />
                <button
                  type="button"
                  className="dc-btn dc-btn-gold"
                  style={{ height: 28, padding: "0 10px" }}
                  onClick={handleSaveUserPreset}
                >
                  Save
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      )}
    </ModalDialog>
  );
};
