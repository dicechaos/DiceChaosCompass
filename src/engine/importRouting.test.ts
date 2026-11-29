import { describe, expect, it } from "vitest";
import {
  ACCEPT_BY_FILTER_PRESET,
  buildUnsupportedFileToast,
  classifyImportFile,
  SUPPORTED_IMPORT_EXTENSIONS,
  type OpenFileFilterPreset,
} from "./importRouting";

describe("importRouting", () => {
  it("classifies every supported studio file extension deterministically (case-insensitive)", () => {
    expect(classifyImportFile("Berlin_Funicular.dcmap")).toBe("dcmap");
    expect(classifyImportFile("MY.WORLD.DCMAP")).toBe("dcmap");
    expect(classifyImportFile("Trofraderra.wonderdraft_map")).toBe("wonderdraft");
    expect(classifyImportFile("Castle.WONDERDRAFT_MAP")).toBe("wonderdraft");
    expect(classifyImportFile("TannerFort.dungeondraft_map")).toBe("dungeondraft");
    expect(classifyImportFile("Keep_2F.DUNGEONDRAFT_MAP")).toBe("dungeondraft");
    expect(classifyImportFile("overland.png")).toBe("image");
    expect(classifyImportFile("parchment.JPG")).toBe("image");
    expect(classifyImportFile("scan.jpeg")).toBe("image");
    expect(classifyImportFile("atlas.webp")).toBe("image");
    expect(classifyImportFile("blueprint.bmp")).toBe("image");
    expect(classifyImportFile("Community_Trees_Pack.zip")).toBe("asset_zip");
    expect(classifyImportFile("extracted_map.json")).toBe("json");
  });

  it("rejects empty and unsupported filenames with a helpful toast summary", () => {
    expect(classifyImportFile("")).toBe("unsupported");
    expect(classifyImportFile("   ")).toBe("unsupported");
    expect(classifyImportFile("campaign_notes.pdf")).toBe("unsupported");
    expect(classifyImportFile("map_draft.psd")).toBe("unsupported");
    expect(classifyImportFile("readme.txt")).toBe("unsupported");

    const msg = buildUnsupportedFileToast("map_draft.psd");
    expect(msg).toContain("map_draft.psd");
    expect(msg).toContain(".dcmap");
    expect(msg).toContain(".wonderdraft_map");
    expect(msg).toContain(".dungeondraft_map");
    expect(msg).toContain(".zip");
  });

  it("exposes non-empty accept filters for every picker preset and display badges", () => {
    const presets: OpenFileFilterPreset[] = [
      "all",
      "dcmap",
      "wonderdraft",
      "dungeondraft",
      "image",
      "asset_zip",
    ];
    for (const p of presets) {
      expect(ACCEPT_BY_FILTER_PRESET[p].length).toBeGreaterThan(3);
    }
    expect(ACCEPT_BY_FILTER_PRESET.all).toContain(".wonderdraft_map");
    expect(ACCEPT_BY_FILTER_PRESET.all).toContain(".dungeondraft_map");
    expect(ACCEPT_BY_FILTER_PRESET.all).toContain(".dcmap");
    expect(ACCEPT_BY_FILTER_PRESET.all).toContain(".zip");
    expect(SUPPORTED_IMPORT_EXTENSIONS.length).toBeGreaterThanOrEqual(5);
  });
});
