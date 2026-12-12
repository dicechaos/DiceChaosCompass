import { describe, expect, it } from "vitest";
import { createBlankMap, createFunicularShowcaseMap } from "@/data/funicularShowcaseMap";
import { createWorldShowcaseMap } from "@/data/worldShowcaseMap";
import { DEFAULT_GHOST_OPTIONS } from "@/engine/layerMeta";
import {
  applyExportGridOverridesToDoc,
  buildExportFolderTreePreview,
  computeExportDimensions,
  createLevelSnapshotDoc,
  isTransparentFloorLevel,
  resolveBatchJobs,
  resolveDaylightPresetId,
  resolveExportEntry,
  resolveGhostLevelForExportJob,
  resolveInitialExportBattlemapGrid,
  resolveInitialExportGridEnabled,
  resolveInitialExportWorldGrid,
  sanitizePathSegment,
  sortLevelsBottomUp,
  type ExportJobConfig,
} from "./exportEngine";
import { writeBlobToDirectoryPath, type DirectoryHandleLike } from "./fileSaveService";

const BASE_CONFIG: ExportJobConfig = {
  preset: "tv",
  tvDiagonalInches: 55,
  tvResWidth: 3840,
  tvResHeight: 2160,
  imagePpi: 256,
  upscaleFactor: 1,
  sharpenUpscale: true,
  imageFormat: "png",
  pdfPaper: "letter",
  includeGrid: true,
  variantPlayer: true,
  variantDm: false,
  variantDayNight: false,
  variantUvtt: false,
  variantRoofs: false,
  tileSizePx: 2048,
};

describe("exportEngine — Upscale, Aspect Ratio & Batch Variants", () => {
  it("preserves exact 16:9 aspect ratio even when 2x Upscale clamps at browser GPU ceiling", () => {
    const dims = computeExportDimensions(48, 27, 256, 2, 12288);
    expect(dims.clamped).toBe(true);
    expect(dims.width).toBe(12288);
    expect(dims.height).toBe(6912); // exact 48:27 ratio, zero black bar!
    expect(dims.width / dims.height).toBeCloseTo(48 / 27, 4);
    expect(dims.pixelsPerCell).toBeCloseTo(256, 2);
  });

  it("scales 55-inch 4K TV cleanly by 1.5x and 2x without clamping", () => {
    const d15 = computeExportDimensions(48, 27, 80.11, 1.5);
    expect(d15.clamped).toBe(false);
    expect(d15.width).toBeCloseTo(5768, -1);
    expect(d15.height).toBeCloseTo(3244, -1);

    const d2 = computeExportDimensions(48, 27, 80.11, 2);
    expect(d2.clamped).toBe(false);
    expect(d2.width).toBeCloseTo(7691, -1);
    expect(d2.height).toBeCloseTo(4326, -1);
  });

  it("resolves the true daylight preset ('overcast') on the Berlin Funicular showcase map", () => {
    const doc = createFunicularShowcaseMap();
    expect(resolveDaylightPresetId(doc)).toBe("overcast");
  });

  it("respects variantPlayer=false and tags upscaled batch filenames cleanly", () => {
    const doc = createFunicularShowcaseMap();
    const jobs = resolveBatchJobs(doc, {
      ...BASE_CONFIG,
      preset: "image",
      upscaleFactor: 2,
      variantPlayer: false,
      variantDm: true,
      variantDayNight: true,
      variantRoofs: true,
    });
    expect(jobs.map((j) => j.suffix)).toEqual([
      "_2x_DM_Reference",
      "_2x_Daylight",
      "_2x_Roofs_Overlay",
    ]);
    expect(jobs[1].lightingPresetId).toBe("overcast");
  });

  it("exports all floors separately (transparent upper/roof/sky overlays) in bottom-to-top stacking order", () => {
    const doc = createFunicularShowcaseMap();
    const ordered = sortLevelsBottomUp(doc.levels);
    expect(ordered.map((l) => l.shortCode)).toEqual([
      "B1",
      "1F",
      "2F",
      "ROOF",
      "Sky 1",
      "Sky 2",
      "Sky 3",
    ]);

    const jobs = resolveBatchJobs(doc, {
      ...BASE_CONFIG,
      preset: "image",
      floorScope: "all_separate",
      variantPlayer: true,
      variantRoofs: true, // skipped automatically when all floors are exported
    });

    expect(jobs).toHaveLength(7);
    expect(jobs.map((j) => j.suffix)).toEqual([
      "_01_B1_-12ft_Layer_Player",
      "_02_1F_+0ft_Layer_Player",
      "_03_2F_+12ft_Layer_Player",
      "_04_ROOF_+24ft_Layer_Player",
      "_05_Sky1_+38ft_Layer_Player",
      "_06_Sky2_+48ft_Layer_Player",
      "_07_Sky3_+60ft_Layer_Player",
    ]);
    // B1 and 1F are opaque base maps; 2F, ROOF & SKY decks export with transparent alpha!
    expect(jobs.map((j) => Boolean(j.requiresAlpha))).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(jobs.every((j) => Boolean(j.isolatedLevelId))).toBe(true);
  });

  it("exports selected floors stacked (composited) with exact Elevator Shaft visibility", () => {
    const doc = createFunicularShowcaseMap();
    const skyIds = doc.levels.filter((l) => l.kind === "sky").map((l) => l.id);
    const jobs = resolveBatchJobs(doc, {
      ...BASE_CONFIG,
      preset: "tv",
      floorScope: "all_stacked",
      selectedLevelIds: skyIds,
      variantPlayer: true,
    });

    expect(jobs).toHaveLength(3);
    expect(jobs.every((j) => Boolean(j.stackedLevelId) && !j.requiresAlpha)).toBe(true);
    expect(jobs.map((j) => j.levelShortCode)).toEqual(["Sky 1", "Sky 2", "Sky 3"]);

    // Verify stacked snapshot visibility for Sky 3 shows 1F + ROOF + Sky 2 + Sky 3 (and hides Sky 1!)
    const snapU = createLevelSnapshotDoc(doc, "lvl-sky-upper");
    const visCodes = snapU.levels.filter((l) => l.visible).map((l) => l.shortCode);
    expect(visCodes).toEqual(["1F", "ROOF", "Sky 2", "Sky 3"]);
  });

  it("organizes exported files into clean nested folders by View/Light, File Type, Floor, Flat-in-Map, or legacy Flat", () => {
    const doc = createFunicularShowcaseMap();
    const multiConfig: ExportJobConfig = {
      ...BASE_CONFIG,
      preset: "tv",
      floorScope: "all_stacked",
      selectedLevelIds: ["lvl-ground", "lvl-roofs"],
      variantPlayer: true,
      variantDm: true,
      variantDayNight: true,
      variantUvtt: true,
      outputMode: "zip",
      includeMapRootFolder: true,
    };

    // 1. By View & Lighting (Player / Daylight / DM_Reference / VTT)
    const byRoleTree = buildExportFolderTreePreview(doc, {
      ...multiConfig,
      folderStructure: "by_role",
    });
    expect(byRoleTree.totalFiles).toBe(8);
    expect(byRoleTree.groups.map((g) => g.folderPath)).toEqual([
      "Berlin_Magipunk_Funicular_4K_55in/Player/",
      "Berlin_Magipunk_Funicular_4K_55in/DM_Reference/",
      "Berlin_Magipunk_Funicular_4K_55in/Daylight/",
      "Berlin_Magipunk_Funicular_4K_55in/VTT/",
    ]);
    expect(byRoleTree.groups.every((g) => g.files.length === 2)).toBe(true);

    // 2. By File Type (PNG / VTT_dd2vtt)
    const byTypeTree = buildExportFolderTreePreview(doc, {
      ...multiConfig,
      folderStructure: "by_file_type",
    });
    expect(byTypeTree.groups.map((g) => g.folderPath)).toEqual([
      "Berlin_Magipunk_Funicular_4K_55in/PNG/",
      "Berlin_Magipunk_Funicular_4K_55in/VTT_dd2vtt/",
    ]);
    expect(byTypeTree.groups[0].files).toHaveLength(6);
    expect(byTypeTree.groups[1].files).toHaveLength(2);

    // 3. By Floor / Level (01_1F_+0ft / 02_ROOF_+24ft)
    const byFloorTree = buildExportFolderTreePreview(doc, {
      ...multiConfig,
      folderStructure: "by_floor",
    });
    expect(byFloorTree.groups.map((g) => g.folderPath)).toEqual([
      "Berlin_Magipunk_Funicular_4K_55in/01_1F_+0ft/",
      "Berlin_Magipunk_Funicular_4K_55in/02_ROOF_+24ft/",
    ]);
    expect(byFloorTree.groups[0].files).toHaveLength(4);
    expect(byFloorTree.groups[1].files).toHaveLength(4);

    // 4. Flat inside Map folder (and without Map root folder)
    const flatInMap = buildExportFolderTreePreview(doc, {
      ...multiConfig,
      folderStructure: "flat_in_map",
      includeMapRootFolder: true,
    });
    expect(flatInMap.groups).toHaveLength(1);
    expect(flatInMap.groups[0].folderPath).toBe("Berlin_Magipunk_Funicular_4K_55in/");

    const noRoot = buildExportFolderTreePreview(doc, {
      ...multiConfig,
      folderStructure: "by_role",
      includeMapRootFolder: false,
    });
    expect(noRoot.groups.map((g) => g.folderPath)).toEqual([
      "Player/",
      "DM_Reference/",
      "Daylight/",
      "VTT/",
    ]);

    // 5. Legacy Flat mode ("all in one folder as it is now") has zero subfolder segments
    const jobs = resolveBatchJobs(doc, { ...multiConfig, outputMode: "flat" });
    const entry = resolveExportEntry("My:Weird/Map*Name...", jobs[0], {
      ...multiConfig,
      outputMode: "flat",
    });
    expect(entry.folderSegments).toEqual([]);
    expect(sanitizePathSegment("My:Weird/Map*Name...")).toBe("My_Weird_Map_Name");
  });

  it("writes nested subdirectories and blobs cleanly through DirectoryHandleLike", async () => {
    const writtenFiles = new Map<string, Blob>();
    const makeDir = (prefix: string): DirectoryHandleLike => ({
      name: prefix || "root",
      getDirectoryHandle: async (name) => makeDir(prefix ? `${prefix}/${name}` : name),
      getFileHandle: async (name) => ({
        name,
        createWritable: async () => {
          let latest: Blob | null = null;
          return {
            write: async (data) => {
              latest = data instanceof Blob ? data : new Blob([data]);
            },
            close: async () => {
              if (latest) {
                writtenFiles.set(prefix ? `${prefix}/${name}` : name, latest);
              }
            },
          };
        },
      }),
    });

    const root = makeDir("");
    await writeBlobToDirectoryPath(
      root,
      ["Berlin_Magirail_Station", "DM_Reference"],
      "Berlin_1F_DM.png",
      new Blob(["png-bytes"]),
    );
    expect(writtenFiles.has("Berlin_Magirail_Station/DM_Reference/Berlin_1F_DM.png")).toBe(true);
  });

  it("emits mirrored Player & DM Ghost batch variants into dedicated Ghost_Reference/ with source-tagged filenames", () => {
    const baseDoc = createFunicularShowcaseMap();
    const upperLevel = baseDoc.levels.find((l) => l.shortCode === "2F")!;
    const docOn2F = { ...baseDoc, activeLevelId: upperLevel.id };

    const cfg: ExportJobConfig = {
      ...BASE_CONFIG,
      preset: "image",
      variantPlayer: true,
      variantDm: true,
      variantGhost: true,
      ghostOptions: { ...DEFAULT_GHOST_OPTIONS, showBadge: false, opacity: 0.75 },
      outputMode: "zip",
      folderStructure: "by_role",
      includeMapRootFolder: true,
    };

    const jobs = resolveBatchJobs(docOn2F, cfg);
    expect(jobs.map((j) => j.suffix)).toEqual([
      "_Player",
      "_DM_Reference",
      "_Player_Ghost_1F",
      "_DM_Reference_Ghost_1F",
    ]);
    expect(jobs[2].includeGhost).toBe(true);
    expect(jobs[2].dmView).toBe(false);
    expect(jobs[2].ghostOptions?.opacity).toBe(0.75);
    expect(jobs[3].includeGhost).toBe(true);
    expect(jobs[3].dmView).toBe(true);

    // Clean Player/ and DM_Reference/ stay pure; Ghost files go to Ghost_Reference/
    const tree = buildExportFolderTreePreview(docOn2F, cfg);
    expect(tree.groups.map((g) => g.folderPath)).toEqual([
      "Berlin_Magipunk_Funicular_4K_55in/Player/",
      "Berlin_Magipunk_Funicular_4K_55in/DM_Reference/",
      "Berlin_Magipunk_Funicular_4K_55in/Ghost_Reference/",
    ]);
    expect(tree.groups[0].files).toEqual(["Berlin_Magipunk_Funicular_4K_55in_Player.png"]);
    expect(tree.groups[1].files).toEqual(["Berlin_Magipunk_Funicular_4K_55in_DM_Reference.png"]);
    expect(tree.groups[2].files).toEqual([
      "Berlin_Magipunk_Funicular_4K_55in_Player_Ghost_1F.png",
      "Berlin_Magipunk_Funicular_4K_55in_DM_Reference_Ghost_1F.png",
    ]);

    // When neither Player nor DM is checked, Ghost-only emits a single clean _Ghost_<SRC> file
    const ghostOnlyJobs = resolveBatchJobs(docOn2F, {
      ...cfg,
      variantPlayer: false,
      variantDm: false,
    });
    expect(ghostOnlyJobs).toHaveLength(1);
    expect(ghostOnlyJobs[0].suffix).toBe("_Ghost_1F");
    expect(ghostOnlyJobs[0].dmView).toBe(false);
    expect(ghostOnlyJobs[0].role).toBe("ghost");
  });

  it("handles single-level docs cleanly and resolves multi-realm World exports with pinned self-ghost guard", () => {
    // 1. Single-level battlemap emits zero Ghost jobs even if variantGhost=true
    const singleDoc = createBlankMap("Single Floor Tavern");
    const singleOnlyGround = {
      ...singleDoc,
      levels: [singleDoc.levels[0]],
      activeLevelId: singleDoc.levels[0].id,
    };
    const singleJobs = resolveBatchJobs(singleOnlyGround, {
      ...BASE_CONFIG,
      preset: "image",
      variantPlayer: true,
      variantGhost: true,
    });
    expect(singleJobs).toHaveLength(1);
    expect(singleJobs[0].includeGhost).toBeUndefined();

    // 2. Multi-Realm World Atlas (MAP Surface + UND Underworld)
    const worldDoc = createWorldShowcaseMap();
    const surfaceLv = worldDoc.levels[0];
    const underLv = {
      id: "lvl-world-und",
      name: "UnterWelt",
      shortCode: "UND",
      kind: "underground" as const,
      elevationFt: -120,
      visible: false,
      accentColorHex: "#A78BFA",
    };
    const underWorldData = {
      ...worldDoc.world!,
      themeId: "obsidian_night" as const,
      labels: [],
    };
    const twoRealmDoc = {
      ...worldDoc,
      activeLevelId: underLv.id,
      levels: [surfaceLv, underLv],
      world: underWorldData,
      worldRealms: {
        [surfaceLv.id]: worldDoc.world!,
        [underLv.id]: underWorldData,
      },
    };

    // World Realms are always opaque full-canvas maps
    expect(isTransparentFloorLevel({ ...surfaceLv, kind: "sky" }, "world")).toBe(false);

    // createLevelSnapshotDoc binds target Realm's world data cleanly
    const snapSurface = createLevelSnapshotDoc(twoRealmDoc, surfaceLv.id);
    expect(snapSurface.activeLevelId).toBe(surfaceLv.id);
    expect(snapSurface.world?.themeId).toBe(worldDoc.world!.themeId);

    // Pinned source = MAP skips self-ghosting on MAP while ghosting MAP onto UND
    expect(
      resolveGhostLevelForExportJob(twoRealmDoc, surfaceLv.id, {
        ...DEFAULT_GHOST_OPTIONS,
        targetLevelId: surfaceLv.id,
      }),
    ).toBeNull();
    expect(
      resolveGhostLevelForExportJob(twoRealmDoc, underLv.id, {
        ...DEFAULT_GHOST_OPTIONS,
        targetLevelId: surfaceLv.id,
      })?.shortCode,
    ).toBe(surfaceLv.shortCode);

    const pinnedAllRealmJobs = resolveBatchJobs(twoRealmDoc, {
      ...BASE_CONFIG,
      preset: "image",
      floorScope: "all_stacked",
      variantPlayer: true,
      variantDm: false,
      variantGhost: true,
      ghostOptions: { ...DEFAULT_GHOST_OPTIONS, targetLevelId: surfaceLv.id },
    });
    // 2 clean Player maps (UND + MAP) + 1 Ghost map (UND with MAP ghosted; MAP skips self-ghost)
    expect(pinnedAllRealmJobs).toHaveLength(3);
    const ghostJobs = pinnedAllRealmJobs.filter((j) => j.includeGhost);
    expect(ghostJobs).toHaveLength(1);
    expect(ghostJobs[0].levelShortCode).toBe("UND");
    expect(ghostJobs[0].ghostSourceShortCode).toBe(surfaceLv.shortCode);
    expect(ghostJobs[0].suffix).toContain(`_Player_Ghost_${sanitizePathSegment(surfaceLv.shortCode)}`);

    // Auto source resolves UND -> MAP and MAP -> UND across both Realms
    const autoAllRealmJobs = resolveBatchJobs(twoRealmDoc, {
      ...BASE_CONFIG,
      preset: "image",
      floorScope: "all_stacked",
      variantPlayer: true,
      variantDm: false,
      variantGhost: true,
      ghostOptions: { ...DEFAULT_GHOST_OPTIONS, targetLevelId: null },
    });
    expect(autoAllRealmJobs.filter((j) => j.includeGhost)).toHaveLength(2);
  });

  it("inherits map grid visibility, resolves fallbacks, and applies non-destructive Battlemap grid overrides (Silent Bug #1 fix)", () => {
    const doc = createBlankMap("Hidden Grid Dungeon");
    const hiddenGridDoc = {
      ...doc,
      canvas: {
        ...doc.canvas,
        grid: {
          ...doc.canvas.grid,
          type: "none" as const,
          visible: false,
          colorHex: "#F4E8CE",
          opacity: 0.4,
        },
      },
    };

    // WYSIWYG inheritance: hidden/none -> false for TV/Image, true for Print PDF
    expect(resolveInitialExportGridEnabled(hiddenGridDoc, "tv")).toBe(false);
    expect(resolveInitialExportGridEnabled(hiddenGridDoc, "image")).toBe(false);
    expect(resolveInitialExportGridEnabled(hiddenGridDoc, "pdf")).toBe(true);

    // Visible active grid -> true
    const visibleHexDoc = {
      ...doc,
      canvas: {
        ...doc.canvas,
        grid: {
          ...doc.canvas.grid,
          type: "hex_flat" as const,
          visible: true,
          colorHex: "#1E293B",
          opacity: 0.55,
        },
      },
    };
    expect(resolveInitialExportGridEnabled(visibleHexDoc, "tv")).toBe(true);

    // Seeding falls back "none" -> "square" while preserving color & opacity
    expect(resolveInitialExportBattlemapGrid(hiddenGridDoc)).toEqual({
      type: "square",
      colorHex: "#F4E8CE",
      opacity: 0.4,
    });
    expect(resolveInitialExportBattlemapGrid(visibleHexDoc)).toEqual({
      type: "hex_flat",
      colorHex: "#1E293B",
      opacity: 0.55,
    });

    // When showGrid is false, returns doc untouched (transparent floors / roof overlays)
    expect(applyExportGridOverridesToDoc(hiddenGridDoc, false)).toBe(hiddenGridDoc);

    // When showGrid is true, forces visible=true & active type even when canvas grid was hidden/none
    const overriddenDefault = applyExportGridOverridesToDoc(hiddenGridDoc, true);
    expect(overriddenDefault).not.toBe(hiddenGridDoc);
    expect(overriddenDefault.canvas.grid.visible).toBe(true);
    expect(overriddenDefault.canvas.grid.type).toBe("square");
    expect(overriddenDefault.canvas.grid.colorHex).toBe("#F4E8CE");
    expect(overriddenDefault.canvas.grid.opacity).toBe(0.4);

    // Explicit export-local override does not mutate the source document
    const overriddenCustom = applyExportGridOverridesToDoc(hiddenGridDoc, true, {
      type: "hex_pointy",
      colorHex: "#000000",
      opacity: 0.65,
    });
    expect(overriddenCustom.canvas.grid).toMatchObject({
      type: "hex_pointy",
      colorHex: "#000000",
      opacity: 0.65,
      visible: true,
    });
    expect(hiddenGridDoc.canvas.grid.visible).toBe(false);
    expect(hiddenGridDoc.canvas.grid.type).toBe("none");
    expect(hiddenGridDoc.canvas.grid.colorHex).toBe("#F4E8CE");
  });

  it("overrides World Atlas overland grid across single and Multi-Realm snapshots without mutating source doc (Silent Bug #2 fix)", () => {
    const worldDoc = createWorldShowcaseMap();
    const surfaceLv = worldDoc.levels[0];
    const underLv = {
      id: "lvl-world-und",
      name: "UnterWelt",
      shortCode: "UND",
      kind: "underground" as const,
      elevationFt: -120,
      visible: false,
      accentColorHex: "#A78BFA",
    };
    const gridlessSurfaceWorld = {
      ...worldDoc.world!,
      overlays: {
        ...worldDoc.world!.overlays,
        grid: {
          ...worldDoc.world!.overlays.grid,
          style: "none" as const,
          cellSizeCells: 3,
          opacity: 0.25,
          colorHex: "#432A0A",
          showCoords: false,
        },
      },
    };
    const underWorldData = {
      ...gridlessSurfaceWorld,
      themeId: "obsidian_night" as const,
    };
    const multiRealmDoc = {
      ...worldDoc,
      activeLevelId: surfaceLv.id,
      levels: [surfaceLv, underLv],
      world: gridlessSurfaceWorld,
      worldRealms: {
        [surfaceLv.id]: gridlessSurfaceWorld,
        [underLv.id]: underWorldData,
      },
    };

    // Gridless World starts OFF for Image preset and falls back "none" -> "hex_flat"
    expect(resolveInitialExportGridEnabled(multiRealmDoc, "image")).toBe(false);
    expect(resolveInitialExportWorldGrid(multiRealmDoc)).toEqual({
      style: "hex_flat",
      cellSizeCells: 3,
      opacity: 0.25,
      colorHex: "#432A0A",
      showCoords: false,
    });

    // Multi-Realm snapshot + override applies chosen World grid to the target Realm cleanly
    const underSnap = createLevelSnapshotDoc(multiRealmDoc, underLv.id);
    const exportWorldGrid = {
      style: "square" as const,
      cellSizeCells: 2,
      opacity: 0.5,
      colorHex: "#FFFFFF",
      showCoords: true,
    };
    const finalUnderDoc = applyExportGridOverridesToDoc(
      underSnap,
      true,
      undefined,
      exportWorldGrid,
    );
    expect(finalUnderDoc.world?.themeId).toBe("obsidian_night");
    expect(finalUnderDoc.world?.overlays.grid).toEqual(exportWorldGrid);

    // Original document & realm data remain completely unmutated
    expect(multiRealmDoc.world.overlays.grid.style).toBe("none");
    expect(underWorldData.overlays.grid.style).toBe("none");
    expect(underWorldData.overlays.grid.showCoords).toBe(false);

    // Active World grid starts ON
    const withActiveGrid = applyExportGridOverridesToDoc(
      multiRealmDoc,
      true,
      undefined,
      exportWorldGrid,
    );
    expect(resolveInitialExportGridEnabled(withActiveGrid, "image")).toBe(true);
  });
});
