/// <reference types="vite/client" />
import { beforeEach, describe, expect, it } from "vitest";
import { createBlankWorldMap } from "@/data/worldShowcaseMap";
import {
  _resetFontLibraryForTests,
  BUNDLED_CARTOGRAPHY_FONTS,
  collectEmbeddedFontsForDocument,
  deleteCustomFont,
  detectFontFormat,
  findFontByStackOrFamily,
  getCustomFonts,
  hydrateEmbeddedDocumentFonts,
  importCustomFontFiles,
  loadFavoriteFontIds,
  resolveBundledFontUrl,
  sanitizeFontDisplayName,
  toggleFavoriteFontId,
} from "@/engine/fontLibraryEngine";
import {
  deleteCustomLabelPreset,
  loadCustomLabelPresets,
  saveCustomLabelPreset,
} from "@/engine/worldThemes";

const bundledFontGlobs = import.meta.glob("../../public/fonts/*.woff2", {
  query: "?url",
  eager: true,
});
const bundledLicenseGlobs = import.meta.glob("../../public/fonts/OFL-LICENSES.txt", {
  query: "?raw",
  eager: true,
});

describe("fontLibraryEngine", () => {
  beforeEach(() => {
    _resetFontLibraryForTests();
  });

  it("bundles all 21 SIL OFL cartography font families (including 3 DCC Originals) as .woff2 files in public/fonts", () => {
    expect(BUNDLED_CARTOGRAPHY_FONTS.length).toBe(21);
    expect(Object.keys(bundledLicenseGlobs).length).toBe(1);

    // The 3 bespoke Dice Chaos Compass Originals are pinned at the very top of the catalog
    const originals = BUNDLED_CARTOGRAPHY_FONTS.filter((f) => f.isOriginal);
    expect(originals.map((f) => f.id)).toEqual([
      "compass_quill",
      "vellum_chancery",
      "wayfarer_nib",
    ]);
    expect(BUNDLED_CARTOGRAPHY_FONTS.slice(0, 3).every((f) => f.isOriginal)).toBe(true);

    const diskNames = new Set(
      Object.keys(bundledFontGlobs).map((p) => p.split("/").pop() ?? ""),
    );
    expect(diskNames.size).toBeGreaterThanOrEqual(37);

    for (const entry of BUNDLED_CARTOGRAPHY_FONTS) {
      expect(entry.files && entry.files.length > 0).toBe(true);
      for (const spec of entry.files!) {
        expect(diskNames.has(spec.fileName)).toBe(true);
      }
    }

    // Bespoke DCC Originals and legacy font stacks match bundled catalog entries seamlessly
    expect(resolveBundledFontUrl("compass-quill-400.woff2")).toBe("/fonts/compass-quill-400.woff2");
    expect(resolveBundledFontUrl("vellum-chancery-700.woff2")).toBe("/fonts/vellum-chancery-700.woff2");
    expect(resolveBundledFontUrl("wayfarer-nib-400.woff2")).toBe("/fonts/wayfarer-nib-400.woff2");
    expect(findFontByStackOrFamily("'Compass Quill', 'Cinzel', Georgia, serif")?.id).toBe("compass_quill");
    expect(findFontByStackOrFamily("'Vellum Chancery', 'IM Fell English', Georgia, serif")?.id).toBe("vellum_chancery");
    expect(findFontByStackOrFamily("'Wayfarer Nib', 'EB Garamond', Georgia, serif")?.id).toBe("wayfarer_nib");
    expect(findFontByStackOrFamily("Cinzel, Georgia, serif")?.id).toBe("cinzel");
    expect(findFontByStackOrFamily("'IM Fell English', serif")?.id).toBe("im_fell_english");
  });

  it("validates font binary headers and rejects invalid or non-font files", () => {
    const woff2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
    const woff = new Uint8Array([0x77, 0x4f, 0x46, 0x46, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
    const otf = new Uint8Array([0x4f, 0x54, 0x54, 0x4f, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
    const ttf = new Uint8Array([0x00, 0x01, 0x00, 0x00, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
    const html = new TextEncoder().encode("<!DOCTYPE html><html><body>404</body></html>");

    expect(detectFontFormat(woff2, "test.woff2")).toBe("woff2");
    expect(detectFontFormat(woff, "test.woff")).toBe("woff");
    expect(detectFontFormat(otf, "test.otf")).toBe("opentype");
    expect(detectFontFormat(ttf, "test.ttf")).toBe("truetype");
    expect(detectFontFormat(html, "bad.ttf")).toBeNull();
    expect(detectFontFormat(new Uint8Array([1, 2, 3]), "tiny.ttf")).toBeNull();

    expect(sanitizeFontDisplayName("Elven_Runes-Bold_Webfont.woff2")).toBe("Elven Runes");
    expect(sanitizeFontDisplayName("Blackwood_Gothic-Regular.ttf")).toBe("Blackwood Gothic");
  });

  it("imports custom fonts, embeds only referenced ones into .dcmap, and re-hydrates on load", async () => {
    const makeFakeWoff2File = (name: string, salt: number) => {
      const bytes = new Uint8Array(32);
      bytes.set([0x77, 0x4f, 0x46, 0x32, 0, 1, 0, 0, salt, salt + 1, salt + 2, salt + 3]);
      return {
        name,
        arrayBuffer: async () => bytes.buffer,
      } as unknown as File;
    };

    const res = await importCustomFontFiles([
      makeFakeWoff2File("DragonScript_Regular.woff2", 11),
      makeFakeWoff2File("UnusedRuins.woff2", 22),
    ]);
    expect(res.failed).toHaveLength(0);
    expect(res.imported).toHaveLength(2);
    expect(getCustomFonts()).toHaveLength(2);

    const usedFont = res.imported[0];
    const doc = createBlankWorldMap({ title: "Custom Font Test" });
    doc.world!.labels.push({
      id: "lbl-custom-1",
      text: "Dragonspire",
      x: 10,
      y: 10,
      category: "city",
      fontFamily: usedFont.stack,
      fontSizePx: 14,
      colorHex: "#1E160E",
      outlineColorHex: "#EFE2C4",
      outlineWidth: 1.5,
      letterSpacing: 1,
      italic: false,
      bold: true,
      uppercase: false,
      rotationDeg: 0,
      curveBend: 0,
      boxStyle: "none",
      opacity: 1,
    });

    // Only DragonScript is referenced — UnusedRuins must NOT bloat the .dcmap file!
    const embedded = await collectEmbeddedFontsForDocument(doc);
    expect(embedded).toHaveLength(1);
    expect(embedded[0].family).toBe(usedFont.family);
    expect(embedded[0].dataB64.length).toBeGreaterThan(10);

    // Simulate opening that .dcmap on a brand-new machine with an empty font library
    doc.customFonts = embedded;
    _resetFontLibraryForTests();
    expect(getCustomFonts()).toHaveLength(0);

    const hydratedCount = await hydrateEmbeddedDocumentFonts(doc);
    expect(hydratedCount).toBe(1);
    expect(getCustomFonts().some((f) => f.family === usedFont.family)).toBe(true);

    // Deleting removes cleanly
    expect(await deleteCustomFont(getCustomFonts()[0].id)).toBe(true);
    expect(getCustomFonts()).toHaveLength(0);
  });

  it("embeds custom fonts referenced via theme fontFamilyRegion, fontFamilyOcean, or inactive World Realms", async () => {
    const makeFakeWoff2File = (name: string, salt: number) => {
      const bytes = new Uint8Array(32);
      bytes.set([0x77, 0x4f, 0x46, 0x32, 0, 1, 0, 0, salt, salt + 1, salt + 2, salt + 3]);
      return {
        name,
        arrayBuffer: async () => bytes.buffer,
      } as unknown as File;
    };
    const res = await importCustomFontFiles([
      makeFakeWoff2File("RegionRunes.woff2", 31),
      makeFakeWoff2File("OceanCursive.woff2", 32),
      makeFakeWoff2File("UnderRealmGlyph.woff2", 33),
      makeFakeWoff2File("UnusedExtra.woff2", 34),
    ]);
    expect(res.imported).toHaveLength(4);
    const [regionFont, oceanFont, realm2Font, unusedFont] = res.imported;

    const doc = createBlankWorldMap({ title: "Multi-Realm Fonts" });
    doc.world!.theme.fontFamilyRegion = regionFont.stack;
    doc.world!.theme.fontFamilyOcean = oceanFont.stack;

    const realm2 = structuredClone(doc.world!);
    realm2.theme.fontFamilyRegion = undefined;
    realm2.theme.fontFamilyOcean = undefined;
    realm2.labels.push({
      id: "lbl-r2-font",
      text: "Deep Spire",
      x: 12,
      y: 8,
      category: "city",
      fontFamily: realm2Font.stack,
      fontSizePx: 14,
      colorHex: "#1E160E",
      outlineColorHex: "#EFE2C4",
      outlineWidth: 1.5,
      letterSpacing: 1,
      italic: false,
      bold: false,
      uppercase: false,
      rotationDeg: 0,
      curveBend: 0,
      boxStyle: "none",
      opacity: 1,
    });
    doc.worldRealms = {
      [doc.activeLevelId]: doc.world!,
      "lvl-realm-2": realm2,
    };

    const embedded = await collectEmbeddedFontsForDocument(doc);
    const embeddedFamilies = embedded.map((f) => f.family).sort();
    expect(embeddedFamilies).toEqual([oceanFont.family, realm2Font.family, regionFont.family].sort());
    expect(embeddedFamilies).not.toContain(unusedFont.family);
  });

  it("persists favorite fonts and custom label style presets cleanly", () => {
    const initialFavs = loadFavoriteFontIds();
    const afterAdd = toggleFavoriteFontId("pirata_one");
    expect(afterAdd.includes("pirata_one")).toBe(!initialFavs.includes("pirata_one"));
    toggleFavoriteFontId("pirata_one"); // restore

    const saved = saveCustomLabelPreset({
      id: "test-custom-preset",
      label: "Dwarven Forge",
      category: "city",
      fontRole: "display",
      fontFamily: "'MedievalSharp', Georgia, serif",
      fontSizePx: 13,
      bold: true,
      italic: false,
      uppercase: true,
      colorHex: "#24180F",
      outlineColorHex: "#EFE2C4",
      outlineWidth: 1.4,
      haloBlur: 2,
      letterSpacing: 1.8,
      boxStyle: "plaque",
      isCustom: true,
    });
    expect(saved.some((p) => p.id === "test-custom-preset")).toBe(true);
    expect(loadCustomLabelPresets().some((p) => p.label === "Dwarven Forge")).toBe(true);

    const afterDel = deleteCustomLabelPreset("test-custom-preset");
    expect(afterDel.some((p) => p.id === "test-custom-preset")).toBe(false);
  });
});
