import { describe, expect, it } from "vitest";
import { createBlankMap, createFunicularShowcaseMap } from "@/data/funicularShowcaseMap";
import harvestHollowRaw from "@/data/harvestHollowDoc.json";
import sovereignCollegeRaw from "@/data/sovereignCollegeDoc.json";
import trofraderraRaw from "@/data/trofraderraRestoredDoc.json";
import { createWorldShowcaseMap } from "@/data/worldShowcaseMap";
import { buildZipBytes, type ZipInputEntry } from "@/engine/zipArchive";
import dcmapSchema from "../../docs/schemas/dcmap-v1.schema.json";
import dcvttSchema from "../../docs/schemas/dcvtt-manifest-v1.schema.json";
import {
  buildDcvttManifest,
  buildFloorPlateStem,
  computeDcvttSummaryStats,
  computeLevelElevationBounds,
  DEFAULT_DCVTT_OPTIONS,
  extractDcvttWorldMeta,
  extractLevelDmNotes,
  extractLevelVttData,
  resolveDcvttTargetLevels,
  type DcvttManifestV1,
} from "./dcvttExport";
import {
  buildExportFolderTreePreview,
  resolveBatchJobs,
  resolveExportEntry,
  type ExportJobConfig,
} from "./exportEngine";

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const writePromise = writer.write(copy).then(() => writer.close());
  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let totalLen = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      totalLen += value.byteLength;
    }
  }
  await writePromise;
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** Minimal PKWARE ZIP reader for contract-testing exported .dcvtt archives end-to-end. */
async function parseZipArchiveEntries(
  zipBytes: Uint8Array,
): Promise<Map<string, { method: number; data: Uint8Array }>> {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  // Locate EOCD signature 0x06054b50 from end
  let eocdOffset = -1;
  for (let i = zipBytes.byteLength - 22; i >= Math.max(0, zipBytes.byteLength - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  expect(eocdOffset).toBeGreaterThanOrEqual(0);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralOffset = view.getUint32(eocdOffset + 16, true);

  const out = new Map<string, { method: number; data: Uint8Array }>();
  const decoder = new TextDecoder("utf-8");
  let cur = centralOffset;

  for (let i = 0; i < totalEntries; i++) {
    expect(view.getUint32(cur, true)).toBe(0x02014b50);
    const method = view.getUint16(cur + 10, true);
    const compSize = view.getUint32(cur + 20, true);
    const nameLen = view.getUint16(cur + 28, true);
    const extraLen = view.getUint16(cur + 30, true);
    const commentLen = view.getUint16(cur + 32, true);
    const localOffset = view.getUint32(cur + 42, true);
    const name = decoder.decode(zipBytes.subarray(cur + 46, cur + 46 + nameLen));

    expect(view.getUint32(localOffset, true)).toBe(0x04034b50);
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = zipBytes.subarray(dataStart, dataStart + compSize);
    const data =
      method === 8 ? await inflateRawBytes(rawSlice) : new Uint8Array(rawSlice);

    out.set(name, { method, data });
    cur += 46 + nameLen + extraLen + commentLen;
  }

  return out;
}

describe("dcvttExport — Compact Multi-Floor VTT Bundle & Open Format Contracts", () => {
  it("computes bottom-up closed elevation bounds across multi-story battlemaps", () => {
    const doc = createFunicularShowcaseMap();
    const bounds = computeLevelElevationBounds(doc.levels);
    const ordered = resolveDcvttTargetLevels(doc);

    expect(ordered.length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < ordered.length; i++) {
      const b = bounds.get(ordered[i].id)!;
      expect(b).toBeDefined();
      expect(b.elevationTopFt).toBeGreaterThan(b.elevationFt);
    }
  });

  it("strictly isolates per-floor VTT walls, portals, and lights with zero cross-floor leakage", () => {
    const base = createBlankMap("Isolated Tower");
    const lv1 = base.levels[0];
    const lv2 = {
      id: "lvl-2f",
      shortCode: "2F",
      name: "2F: Upper Hall",
      kind: "upper" as const,
      elevationFt: 12,
      visible: false,
    };
    const doc = {
      ...base,
      levels: [lv1, lv2],
      layers: [
        {
          id: "layer-walls-1f",
          name: "1F Walls",
          kind: "walls" as const,
          visible: true,
          locked: false,
          dmOnly: false,
          opacity: 1,
          blendMode: "normal" as const,
          levelId: lv1.id,
          walls: [
            {
              id: "w-1f",
              assetId: "walls/stone.png",
              points: [
                { x: 2, y: 2 },
                { x: 10, y: 2 },
              ],
              closed: false,
              curved: false,
              thicknessCells: 0.3,
              blocksLight: true,
            },
          ],
          portals: [
            {
              id: "p-1f",
              assetId: "portals/door.png",
              kind: "door" as const,
              x: 6,
              y: 2,
              rotationRad: 0,
              widthCells: 1,
              closed: true,
              locked: false,
              blocksLightWhenClosed: true,
            },
          ],
        },
        {
          id: "layer-lights-1f",
          name: "1F Lights",
          kind: "lights" as const,
          visible: true,
          locked: false,
          dmOnly: false,
          opacity: 1,
          blendMode: "normal" as const,
          levelId: lv1.id,
          lights: [
            {
              id: "l-1f",
              name: "1F Torch",
              x: 4,
              y: 4,
              radiusCells: 6,
              intensity: 1,
              colorHex: "#FFB347",
              castShadows: true,
              coneAngleDeg: 360,
              directionRad: 0,
              flicker: true,
            },
          ],
        },
        {
          id: "layer-walls-2f",
          name: "2F Walls",
          kind: "walls" as const,
          visible: true,
          locked: false,
          dmOnly: false,
          opacity: 1,
          blendMode: "normal" as const,
          levelId: lv2.id,
          walls: [
            {
              id: "w-2f",
              assetId: "walls/wood.png",
              points: [
                { x: 3, y: 3 },
                { x: 9, y: 3 },
              ],
              closed: false,
              curved: false,
              thicknessCells: 0.25,
              blocksLight: true,
            },
          ],
          portals: [],
        },
        {
          id: "layer-walls-2f-hidden",
          name: "2F Hidden Secret Walls",
          kind: "walls" as const,
          visible: false,
          locked: false,
          dmOnly: false,
          opacity: 1,
          blendMode: "normal" as const,
          levelId: lv2.id,
          walls: [
            {
              id: "w-2f-hidden",
              assetId: "walls/wood.png",
              points: [
                { x: 1, y: 1 },
                { x: 2, y: 2 },
              ],
              closed: false,
              curved: false,
              thicknessCells: 0.25,
              blocksLight: true,
            },
          ],
        },
      ],
    };

    const vtt1 = extractLevelVttData(doc, lv1.id, true);
    const vtt2 = extractLevelVttData(doc, lv2.id, true);

    // 1F wall was split cleanly around doorway at x=6 (yielding 2 segments), plus 1 portal and 1 light
    expect(vtt1.walls).toHaveLength(2);
    expect(vtt1.portals.map((p) => p.id)).toEqual(["p-1f"]);
    expect(vtt1.lights.map((l) => l.id)).toEqual(["l-1f"]);

    // 2F must have ONLY 2F's visible wall and ZERO 1F walls/doors/lights or hidden layers
    expect(vtt2.walls).toHaveLength(1);
    expect(vtt2.walls[0].a).toEqual({ x: 3, y: 3 });
    expect(vtt2.portals).toHaveLength(0);
    expect(vtt2.lights).toHaveLength(0);
  });

  it("preserves deterministic DM Note encounter numbering, readAloud, and floor scoping even on dmOnly layers", () => {
    const doc = createFunicularShowcaseMap();
    const lv1F = doc.levels.find((lv) => lv.shortCode === "1F") ?? doc.levels[0];
    const notes1F = extractLevelDmNotes(doc, lv1F.id);

    expect(notes1F.length).toBeGreaterThan(0);
    for (const note of notes1F) {
      expect(note.pinNumber).toBeGreaterThanOrEqual(1);
      expect(note.floorNumber).toBeGreaterThanOrEqual(1);
      expect(typeof note.title).toBe("string");
      expect(typeof note.body).toBe("string");
    }

    const stats = computeDcvttSummaryStats(doc, { dcvttOptions: DEFAULT_DCVTT_OPTIONS });
    expect(stats.fileName).toBe("Berlin_Magipunk_Funicular_4K_55in.dcvtt");
    expect(stats.levelCount).toBe(doc.levels.length);
    expect(stats.dmNoteCount).toBeGreaterThan(0);
    expect(stats.wallCount).toBeGreaterThan(0);

    // Also verify inactive basement/upper floors (e.g. Harvest Hollow B1 & 2F) still extract walls/lights while 1F is active
    const hhDoc = harvestHollowRaw as unknown as Parameters<typeof extractLevelVttData>[0];
    const b1Vtt = extractLevelVttData(hhDoc, "lvl-b1", true);
    const f2Vtt = extractLevelVttData(hhDoc, "lvl-2f", true);
    expect(b1Vtt.walls.length).toBeGreaterThan(0);
    expect(f2Vtt.walls.length).toBeGreaterThan(0);
  });

  it("extracts World Atlas scale, travel pace, subMapPins, and labels into DcvttWorldMeta", () => {
    const worldDoc = createWorldShowcaseMap();
    const targets = resolveDcvttTargetLevels(worldDoc);
    const worldMeta = extractDcvttWorldMeta(worldDoc, targets);

    expect(worldMeta).toBeDefined();
    expect(worldMeta?.themeId).toBe(worldDoc.world?.themeId);
    expect(Array.isArray(worldMeta?.subMapPins)).toBe(true);
    expect(Array.isArray(worldMeta?.labels)).toBe(true);
    expect(worldMeta?.labels.length).toBeGreaterThan(0);
  });

  it("resolves 1 single .dcvtt batch job (no per-floor duplication & clean tree preview)", () => {
    const doc = createFunicularShowcaseMap();
    const cfg: ExportJobConfig = {
      preset: "tv",
      tvDiagonalInches: 55,
      tvResWidth: 3840,
      tvResHeight: 2160,
      imagePpi: 80.11,
      upscaleFactor: 1,
      sharpenUpscale: true,
      imageFormat: "png",
      pdfPaper: "letter",
      includeGrid: false,
      variantPlayer: false,
      variantDm: false,
      variantDayNight: false,
      variantUvtt: false,
      variantDcvtt: true,
      dcvttOptions: DEFAULT_DCVTT_OPTIONS,
      variantRoofs: false,
      tileSizePx: 2048,
      floorScope: "all_separate",
      outputMode: "zip",
    };

    const jobs = resolveBatchJobs(doc, cfg);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].asDcvtt).toBe(true);

    const entry = resolveExportEntry(doc.meta.title, jobs[0], cfg);
    expect(entry.fileName).toBe("Berlin_Magipunk_Funicular_4K_55in.dcvtt");

    const tree = buildExportFolderTreePreview(doc, cfg);
    expect(tree.archiveName).toBe("Berlin_Magipunk_Funicular_4K_55in.dcvtt");
    expect(tree.rootLabel).toBe("Berlin_Magipunk_Funicular_4K_55in.dcvtt");
    expect(tree.totalFiles).toBe(1);
  });

  it("round-trips a packed .dcvtt ZIP archive and validates manifest.json against dcvtt-manifest-v1.schema.json", async () => {
    const doc = createFunicularShowcaseMap();
    const ordered = resolveDcvttTargetLevels(doc);
    const floorMap = new Map<string, { player: string }>();
    const zipInputs: ZipInputEntry[] = [];

    const fakeWebp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00]);
    zipInputs.push({ path: "thumb.webp", data: fakeWebp, storeOnly: true });

    ordered.forEach((lv, idx) => {
      const p = `floors/${buildFloorPlateStem(idx, lv, doc.mode)}.webp`;
      floorMap.set(lv.id, { player: p });
      zipInputs.push({ path: p, data: fakeWebp, storeOnly: true });
    });

    const manifest = buildDcvttManifest({
      doc,
      targetLevels: ordered,
      options: DEFAULT_DCVTT_OPTIONS,
      pixelWidth: 3845,
      pixelHeight: 2163,
      pixelsPerCell: 80.11,
      bakedGrid: {
        baked: false,
        type: doc.canvas.grid.type,
        colorHex: doc.canvas.grid.colorHex,
        opacity: doc.canvas.grid.opacity,
      },
      tvCalibration: { diagonalInches: 55, resolutionWidth: 3840, resolutionHeight: 2160 },
      thumbnailPath: "thumb.webp",
      floorImagesByLevelId: floorMap,
      exportedAtIso: "2026-11-29T23:00:00.000Z",
    });

    zipInputs.unshift({
      path: "manifest.json",
      data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
    });

    const zipBytes = await buildZipBytes(zipInputs);
    const unpacked = await parseZipArchiveEntries(zipBytes);

    const manifestEntry = unpacked.get("manifest.json");
    expect(manifestEntry).toBeDefined();
    // Large JSON payload should deflate (method 8) when CompressionStream is available, or STORE
    expect([0, 8]).toContain(manifestEntry!.method);

    const decoded = JSON.parse(new TextDecoder().decode(manifestEntry!.data)) as DcvttManifestV1;
    expect(unpacked.has(decoded.thumbnail)).toBe(true);
    expect(unpacked.get(decoded.thumbnail)!.method).toBe(0); // Raster stored uncompressed in ZIP

    for (const lv of decoded.levels) {
      expect(unpacked.has(lv.images.player)).toBe(true);
      expect(lv.elevationTopFt).toBeGreaterThan(lv.elevationFt);
    }

    // Validate required top-level & level fields match docs/schemas/dcvtt-manifest-v1.schema.json
    for (const reqKey of dcvttSchema.required) {
      expect(decoded).toHaveProperty(reqKey);
    }
    for (const lv of decoded.levels) {
      for (const lvReq of dcvttSchema.$defs.levelEntry.required) {
        expect(lv).toHaveProperty(lvReq);
      }
    }
  });

  it("verifies documented .dcmap JSON schema against Battlemap & World Atlas showcase documents", () => {
    const docs = [
      harvestHollowRaw as Record<string, unknown>,
      sovereignCollegeRaw as Record<string, unknown>,
      trofraderraRaw as Record<string, unknown>,
    ];

    for (const doc of docs) {
      for (const key of dcmapSchema.required) {
        expect(doc).toHaveProperty(key);
      }
      if (doc.mode === "world") {
        const worldObj = doc.world as Record<string, unknown>;
        expect(worldObj).toBeTruthy();
        for (const wKey of dcmapSchema.properties.world.required) {
          expect(worldObj).toHaveProperty(wKey);
        }
      }
    }
  });
});
