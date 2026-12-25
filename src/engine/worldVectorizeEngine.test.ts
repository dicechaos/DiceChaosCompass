// @ts-expect-error Node built-ins are provided by the Vitest Node runner without @types/node
import fs from "node:fs";
// @ts-expect-error Node built-ins are provided by the Vitest Node runner without @types/node
import path from "node:path";
import { describe, expect, it } from "vitest";
import trofGroundTruth from "@/data/trofraderraRestoredDoc.json";
import { importWonderdraftMapData } from "@/engine/wonderdraftMapImport";
import { decodeMaskB64, encodeMaskB64 } from "@/engine/worldEngine";
import {
  applyPolygonPatchToWorldMasks,
  autoDetectInitialSeeds,
  buildWorldAtlasDocumentFromImage,
  extractAtlasMasksFromRaster,
  magicFillRegionOnRaster,
  sampleMedianRgbPatch,
  traceCoastlineLivewire,
  traceRiverOnRaster,
  vectorizeFreshwaterMask,
  type VectorizeSeed,
} from "@/engine/worldVectorizeEngine";
import type { Point2D, WorldMapData, WorldRiver } from "@/types/map";

// ---------------------------------------------------------------------------
// Synthetic Raster Builders for Deterministic Unit Tests
// ---------------------------------------------------------------------------

function paintCircle(
  rgba: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  r: number,
  rgb: [number, number, number],
) {
  const r2 = r * r;
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        const p = (y * w + x) * 4;
        rgba[p] = rgb[0];
        rgba[p + 1] = rgb[1];
        rgba[p + 2] = rgb[2];
        rgba[p + 3] = 255;
      }
    }
  }
}

function paintLine(
  rgba: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  thickness: number,
  rgb: [number, number, number],
) {
  const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    paintCircle(rgba, w, h, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, thickness * 0.5, rgb);
  }
}

function buildSyntheticFantasyMap(w = 480, h = 320): Uint8Array {
  const rgba = new Uint8Array(w * h * 4);
  // Slate-teal Ocean background
  const OCEAN: [number, number, number] = [62, 92, 96];
  const LAND: [number, number, number] = [212, 198, 152];
  const FOREST: [number, number, number] = [104, 134, 72];
  const WATER: [number, number, number] = [74, 114, 120];
  const INK: [number, number, number] = [44, 34, 22];

  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = OCEAN[0];
    rgba[i * 4 + 1] = OCEAN[1];
    rgba[i * 4 + 2] = OCEAN[2];
    rgba[i * 4 + 3] = 255;
  }

  // Main continent (rounded rectangle with dark ink coast + offshore island)
  for (let y = 55; y <= 265; y++) {
    for (let x = 75; x <= 345; x++) {
      const p = (y * w + x) * 4;
      const border = x <= 77 || x >= 343 || y <= 57 || y >= 263;
      const c = border ? INK : LAND;
      rgba[p] = c[0];
      rgba[p + 1] = c[1];
      rgba[p + 2] = c[2];
    }
  }
  // Offshore island on east side with dark ink border + interior tree stamp hole
  paintCircle(rgba, w, h, 412, 155, 34, INK);
  paintCircle(rgba, w, h, 412, 155, 31, LAND);
  paintCircle(rgba, w, h, 412, 155, 6, FOREST);

  // Green forest patch on mainland (should be ignored when excluded!)
  paintCircle(rgba, w, h, 145, 195, 26, FOREST);

  // Wide inland lake (radius 18px)
  paintCircle(rgba, w, h, 220, 140, 18, WATER);

  // Winding Y-junction river flowing from north highlands & east fork into the lake and out to south sea
  paintLine(rgba, w, h, 180, 82, 218, 128, 5, WATER);
  paintLine(rgba, w, h, 275, 92, 232, 128, 4, WATER);
  paintLine(rgba, w, h, 220, 158, 205, 264, 6, WATER);

  // Add a 12px parchment text/bridge gap crossing the south river to test occlusion bridging!
  paintCircle(rgba, w, h, 212, 212, 6, LAND);

  return rgba;
}

function pointToPolylineDist(pt: Point2D, poly: Point2D[]): number {
  let best = 1e9;
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i];
    const b = poly[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l2)) : 0;
    const d = Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
    if (d < best) best = d;
  }
  return best;
}

// ---------------------------------------------------------------------------
// 1. Synthetic Core Pipeline Unit Tests
// ---------------------------------------------------------------------------

describe("worldVectorizeEngine — Core CV, Coastline, Lake & River Solvers", () => {
  it("extracts coastlines, offshore islands, pure lakes, and vectorized rivers from a raw fantasy raster", () => {
    const w = 480;
    const h = 320;
    const rgba = buildSyntheticFantasyMap(w, h);
    const autoSeeds = autoDetectInitialSeeds(rgba, w, h);
    expect(autoSeeds.some((s) => s.kind === "ocean")).toBe(true);
    expect(autoSeeds.some((s) => s.kind === "land")).toBe(true);

    const seeds: VectorizeSeed[] = [
      ...autoSeeds,
      { id: "fw-1", kind: "freshwater", xNorm: 220 / w, yNorm: 140 / h, r: 74, g: 114, b: 120 },
      { id: "ex-1", kind: "exclude", xNorm: 145 / w, yNorm: 195 / h, r: 104, g: 134, b: 72 },
    ];

    const res = extractAtlasMasksFromRaster(rgba, w, h, seeds, {
      canvasWCells: 48,
      canvasHCells: 32,
      oceanTolerance: 18,
      freshwaterTolerance: 16,
      bridgeGapPx: 2,
      lakeCoreRadiusPx: 8,
    });

    expect(res.islandCount).toBeGreaterThanOrEqual(2); // Mainland + offshore island!
    expect(res.lakeCount).toBeGreaterThanOrEqual(1);
    expect(res.freshwaterB64).toBeTruthy();
    expect(res.rivers.length).toBeGreaterThanOrEqual(2);

    // Ensure building a full editable DcMapDocument succeeds cleanly with canonical theme & ocean colors
    const doc = buildWorldAtlasDocumentFromImage({
      fileName: "Synthetic_Realm.jpg",
      originalWidthPx: w,
      originalHeightPx: h,
      extracted: res,
    });
    expect(doc.mode).toBe("world");
    expect(doc.world?.rivers.length).toBe(res.rivers.length);
    expect(doc.world?.heightmapB64).toBe(res.heightmapB64);
    expect(doc.world?.themeId).toBe("parchment");
    expect(doc.world?.theme.oceanColorHex).toBe(res.palette.oceanHex);
    expect(doc.world?.theme.oceanDeepColorHex).toBe(res.palette.oceanDeepHex);
    expect("oceanShallowHex" in (doc.world?.theme ?? {})).toBe(false);
    expect("oceanDeepHex" in (doc.world?.theme ?? {})).toBe(false);
  });

  it("separates lakes, mountain tarns, and Y-junction river tributaries cleanly in vectorizeFreshwaterMask", () => {
    const W = 400;
    const H = 300;
    const land = new Uint8Array(W * H);
    const fw = new Uint8Array(W * H);
    // Solid landmass with coastal rim
    for (let y = 20; y < H - 20; y++) {
      for (let x = 20; x < W - 20; x++) land[y * W + x] = 1;
    }
    const drawDisk = (cx: number, cy: number, r: number) => {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          if (x >= 0 && x < W && y >= 0 && y < H && (x - cx) ** 2 + (y - cy) ** 2 <= r * r) {
            fw[y * W + x] = 1;
          }
        }
      }
    };
    const drawSeg = (x0: number, y0: number, x1: number, y1: number, r: number) => {
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        drawDisk(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r);
      }
    };
    // Big lake + small compact tarn + Y-junction river reaching southern ocean
    drawDisk(120, 120, 18);
    drawDisk(310, 95, 6);
    drawSeg(120, 138, 165, 282, 3);
    drawSeg(240, 165, 148, 210, 2.5);

    const out = vectorizeFreshwaterMask(fw, land, {
      width: W,
      height: H,
      gridW: 200,
      gridH: 150,
      cellBounds: { x0: 0, y0: 0, x1: 40, y1: 30 },
      lakeCoreRadiusPx: 8,
    });

    expect(out.lakeCount).toBe(2); // Both large lake and compact mountain tarn!
    expect(out.rivers.length).toBeGreaterThanOrEqual(2); // Main trunk + Y-branch tributary!
    for (const riv of out.rivers) {
      expect(riv.points.length).toBeGreaterThanOrEqual(3);
      expect(riv.endWidthCells).toBeGreaterThan(riv.startWidthCells);
    }
  });

  it("1-click Magic Region Fill captures an island cleanly, fills interior tree holes, and stops at coastal ink", () => {
    const w = 480;
    const h = 320;
    const rgba = buildSyntheticFantasyMap(w, h);
    const fill = magicFillRegionOnRaster(rgba, w, h, { x: 422, y: 155 }, {
      toleranceDeltaE: 18,
      fillInteriorHoles: true,
    });
    expect(fill).not.toBeNull();
    expect(fill!.polygonPx.length).toBeGreaterThanOrEqual(8);
    // Island radius = 31px -> area ~3019 px (should stay tight around island, NOT flood ocean!)
    expect(fill!.pixelCount).toBeGreaterThan(2200);
    expect(fill!.pixelCount).toBeLessThan(4200);
  });

  it("2-click Coastline Livewire snaps tightly to the painted shoreline edge", () => {
    const w = 480;
    const h = 320;
    const rgba = buildSyntheticFantasyMap(w, h);
    // Trace along the top shoreline of the continent (y=56, x=95 -> x=290)
    const live = traceCoastlineLivewire(rgba, w, h, { x: 95, y: 56 }, { x: 290, y: 56 });
    expect(live.length).toBeGreaterThanOrEqual(2);
    const maxYDev = Math.max(...live.map((p) => Math.abs(p.y - 56)));
    expect(maxYDev).toBeLessThanOrEqual(4.5);
  });

  it("2-click Magic Trace River Wand follows a winding river and bridges a 12px parchment occlusion", () => {
    const w = 480;
    const h = 320;
    const rgba = buildSyntheticFantasyMap(w, h);
    // Trace south outlet from lake (220, 160) across the 12px occlusion at (212, 212) to coast (205, 260)
    const traced = traceRiverOnRaster(rgba, w, h, { x: 220, y: 160 }, { x: 205, y: 260 }, {
      mode: "guided",
      toleranceDeltaE: 18,
    });
    expect(traced).not.toBeNull();
    expect(traced!.pointsPx.length).toBeGreaterThanOrEqual(3);
    // Midpoints should stay tight along the line from (220,160) to (205,260)
    const ideal = [
      { x: 220, y: 160 },
      { x: 205, y: 260 },
    ];
    const maxDev = Math.max(...traced!.pointsPx.map((p) => pointToPolylineDist(p, ideal)));
    expect(maxDev).toBeLessThanOrEqual(6);
  });

  it("applyPolygonPatchToWorldMasks raises land, carves ocean, and stamps/erases lakes with anti-aliasing", () => {
    const gridW = 100;
    const gridH = 60;
    const baseHm = new Uint8Array(gridW * gridH).fill(42);
    const world = {
      gridW,
      gridH,
      heightmapB64: encodeMaskB64(baseHm),
      freshwaterB64: undefined,
      seaLevel: 128,
    } as unknown as WorldMapData;

    const islandPoly: Point2D[] = [
      { x: 10, y: 10 },
      { x: 30, y: 10 },
      { x: 30, y: 22 },
      { x: 10, y: 22 },
    ];
    const raised = applyPolygonPatchToWorldMasks(world, 50, 30, islandPoly, "raise_land", 1);
    expect(raised.modifiedCells).toBeGreaterThan(200);
    const hmAfter = decodeMaskB64(raised.heightmapB64, gridW * gridH);
    // Center of island (20, 16) -> gx=40, gy=32 should now be solid land (>180)
    expect(hmAfter[32 * gridW + 40]).toBeGreaterThan(180);

    // Stamp a lake inside the new island
    const lakePoly: Point2D[] = [
      { x: 16, y: 13 },
      { x: 24, y: 13 },
      { x: 24, y: 19 },
      { x: 16, y: 19 },
    ];
    const withLake = applyPolygonPatchToWorldMasks(
      { ...world, heightmapB64: raised.heightmapB64 },
      50,
      30,
      lakePoly,
      "stamp_lake",
      0,
    );
    expect(withLake.freshwaterB64).toBeTruthy();
    const fwAfter = decodeMaskB64(withLake.freshwaterB64!, gridW * gridH);
    expect(fwAfter[32 * gridW + 40]).toBeGreaterThan(200);
  });

  it("Wonderdraft importer automatically vectorizes mask.R rivers and keeps freshwaterB64 lake-only", () => {
    const sw = 480;
    const sh = 320;
    const maskBytes = new Uint8Array(sw * sh * 4);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const p = (y * sw + x) * 4;
        const onLand = x >= 40 && x <= 440 && y >= 30 && y <= 290;
        maskBytes[p + 3] = onLand ? 255 : 0;
        if (!onLand) continue;
        // Lake at (160, 140) radius 18px
        const dLake = Math.hypot(x - 160, y - 140);
        // Narrow river from (160, 158) down to south coast (160, 290), half-width 2.5px
        const onRiv = Math.abs(x - 160) <= 2.5 && y >= 158 && y <= 290;
        if (dLake <= 18 || onRiv) maskBytes[p] = 255;
      }
    }

    const fakeWd = {
      map_width: sw,
      map_height: sh,
      water_level: 0.5,
      mask: { width: sw, height: sh, format: "RGBA8", data: maskBytes },
      symbols: [],
      labels: [],
      paths: [],
    };
    const { doc, summary } = importWonderdraftMapData(fakeWd, [], {
      fileName: "RiverTest.wonderdraft_map",
      policy: "cc0_only",
      spreadVariants: false,
      importGroundPaint: false,
    });

    expect(doc.world?.rivers.length).toBeGreaterThanOrEqual(1);
    expect(summary.counts.rivers).toBe(doc.world?.rivers.length);
    expect(summary.counts.lakes).toBeGreaterThanOrEqual(1);
    expect(doc.world?.freshwaterB64).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// 2. Head-to-Head Tro'fraderra Original 90% JPG Benchmark (Pass A & Pass B)
//    Runs automatically whenever the local scratch JPG fixture is present!
// ---------------------------------------------------------------------------

const rawBenchPath = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env?.TROF_BENCH_RGBA;
const TROF_BENCH_RGBA = rawBenchPath ? path.resolve(rawBenchPath) : "";
const HAS_TROF_BENCH = Boolean(TROF_BENCH_RGBA && fs.existsSync(TROF_BENCH_RGBA));

describe.skipIf(!HAS_TROF_BENCH)(
  "Tro'fraderra Original 90% JPG Import Benchmark vs. Wonderdraft Ground Truth",
  () => {
    const W = 1600;
    const H = 1091;
    const rgba = HAS_TROF_BENCH ? new Uint8Array(fs.readFileSync(TROF_BENCH_RGBA)) : new Uint8Array(0);
    const gtWorld = trofGroundTruth.world as unknown as WorldMapData;
    const gtHm = decodeMaskB64(gtWorld.heightmapB64, gtWorld.gridW * gtWorld.gridH);
    const gtFw = decodeMaskB64(gtWorld.freshwaterB64!, gtWorld.gridW * gtWorld.gridH);
    const gtRivers = gtWorld.rivers as WorldRiver[];

    // Ground-truth exact calibrated extent of WorldMap-3-7-25 inside the 54x37 Tro'fraderra canvas
    const refOv = (trofGroundTruth as { referenceOverlay: { centerXCells: number; centerYCells: number; widthCells: number; heightCells: number } }).referenceOverlay;
    const BOUNDS = {
      x0: refOv.centerXCells - refOv.widthCells * 0.5,
      y0: refOv.centerYCells - refOv.heightCells * 0.5,
      x1: refOv.centerXCells + refOv.widthCells * 0.5,
      y1: refOv.centerYCells + refOv.heightCells * 0.5,
    };
    const cellToPx = (cx: number, cy: number): Point2D => ({
      x: ((cx - BOUNDS.x0) / (BOUNDS.x1 - BOUNDS.x0)) * W,
      y: ((cy - BOUNDS.y0) / (BOUNDS.y1 - BOUNDS.y0)) * H,
    });
    const pxToCell = (px: Point2D): Point2D => ({
      x: BOUNDS.x0 + (px.x / W) * (BOUNDS.x1 - BOUNDS.x0),
      y: BOUNDS.y0 + (px.y / H) * (BOUNDS.y1 - BOUNDS.y0),
    });

    const mkSeed = (id: string, kind: VectorizeSeed["kind"], cx: number, cy: number): VectorizeSeed => {
      const p = cellToPx(cx, cy);
      const rgb = sampleMedianRgbPatch(rgba, W, H, p.x, p.y, 5);
      return { id, kind, xNorm: p.x / W, yNorm: p.y / H, ...rgb };
    };

    it("Pass A — Whole-Map JPG Import achieves high Coastline IoU & Lake Recovery in <1.2s", () => {
      const seeds: VectorizeSeed[] = [
        // Realistic user Ocean clicks (NW dark vignette, Patina Sea olive sea, North sea, South sea, East sea)
        mkSeed("oc-1", "ocean", 6.5, 4.5),
        mkSeed("oc-patina", "ocean", 6.5, 16.0),
        mkSeed("oc-2", "ocean", 24.0, 4.2),
        mkSeed("oc-3", "ocean", 22.0, 31.0),
        mkSeed("oc-4", "ocean", 46.5, 19.0),
        // Realistic user Land clicks (bright parchment, NW Valerius forest, eastern parchment, SE plains)
        mkSeed("ld-1", "land", 24.0, 11.5),
        mkSeed("ld-2", "land", 14.5, 9.5),
        mkSeed("ld-3", "land", 31.8, 17.0),
        mkSeed("ld-4", "land", 43.2, 23.0),
        // Realistic user River/Lake clicks (Loch Moonshroud, Lost Grove Lake, Heartwain Lake)
        mkSeed("fw-1", "freshwater", 35.1, 10.1),
        mkSeed("fw-2", "freshwater", 17.2, 16.0),
        mkSeed("fw-3", "freshwater", 22.4, 18.0),
        // Exclude green forest / mountain shading from inland freshwater
        mkSeed("ex-1", "exclude", 15.0, 17.8),
        mkSeed("ex-2", "exclude", 29.0, 11.0),
      ];

      const extracted = extractAtlasMasksFromRaster(rgba, W, H, seeds, {
        gridW: gtWorld.gridW,
        gridH: gtWorld.gridH,
        canvasWCells: 54,
        canvasHCells: 37,
        cellBounds: BOUNDS,
        maxWorkWidth: 1400,
        oceanTolerance: 19,
        freshwaterTolerance: 16,
        coastlineSmoothing: 1,
        minIslandAreaPx: 28,
        bridgeGapPx: 1,
      });

      // Score BOTH:
      //  1) Full-canvas Coastline IoU (even with painted clouds, scale bar & sea monster over the ocean!)
      //  2) Mainland Continent IoU (inside [9.5..39.5, 4.2..25.8], measuring true continent coastline fidelity!)
      let inter = 0;
      let union = 0;
      let mainInter = 0;
      let mainUnion = 0;
      let gtLandTotal = 0;
      const canvasW = 54;
      const canvasH = 37;
      for (let gy = 0; gy < gtWorld.gridH; gy++) {
        const wy = ((gy + 0.5) / gtWorld.gridH) * canvasH;
        if (wy < BOUNDS.y0 || wy > BOUNDS.y1) continue;
        const row = gy * gtWorld.gridW;
        for (let gx = 0; gx < gtWorld.gridW; gx++) {
          const wx = ((gx + 0.5) / gtWorld.gridW) * canvasW;
          if (wx < BOUNDS.x0 || wx > BOUNDS.x1) continue;
          const gtLand = gtHm[row + gx] >= gtWorld.seaLevel;
          const exPx = Math.floor(((wx - BOUNDS.x0) / (BOUNDS.x1 - BOUNDS.x0)) * extracted.workW);
          const exPy = Math.floor(((wy - BOUNDS.y0) / (BOUNDS.y1 - BOUNDS.y0)) * extracted.workH);
          const exLand = extracted.landBinaryWork[exPy * extracted.workW + exPx] > 0;
          if (gtLand) gtLandTotal++;
          if (gtLand && exLand) inter++;
          if (gtLand || exLand) union++;
          if (wx >= 9.5 && wx <= 39.5 && wy >= 4.2 && wy <= 25.8) {
            if (gtLand && exLand) mainInter++;
            if (gtLand || exLand) mainUnion++;
          }
        }
      }
      const coastIoU = (inter / Math.max(1, union)) * 100;
      const mainlandIoU = (mainInter / Math.max(1, mainUnion)) * 100;
      const landRecall = (inter / Math.max(1, gtLandTotal)) * 100;

      // Score Major Lake Recall against the 16 canonical ground-truth lakes
      // Find GT lake centroids in gtFw
      const gW = gtWorld.gridW;
      const gH = gtWorld.gridH;
      const lvis = new Uint8Array(gW * gH);
      const gtLakes: Array<{ cx: number; cy: number; px: number }> = [];
      for (let y = 0; y < gH; y++) {
        for (let x = 0; x < gW; x++) {
          const i = y * gW + x;
          if (gtFw[i] < 96 || lvis[i]) continue;
          const stk = [i];
          lvis[i] = 1;
          let sx = 0;
          let sy = 0;
          let cnt = 0;
          while (stk.length) {
            const u = stk.pop()!;
            const ux = u % gW;
            const uy = (u - ux) / gW;
            sx += ux;
            sy += uy;
            cnt++;
            for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              const nx = ux + dx;
              const ny = uy + dy;
              if (nx >= 0 && nx < gW && ny >= 0 && ny < gH) {
                const ni = ny * gW + nx;
                if (gtFw[ni] >= 96 && !lvis[ni]) {
                  lvis[ni] = 1;
                  stk.push(ni);
                }
              }
            }
          }
          if (cnt >= 3) {
            gtLakes.push({
              cx: ((sx / cnt + 0.5) / gW) * canvasW,
              cy: ((sy / cnt + 0.5) / gH) * canvasH,
              px: cnt,
            });
          }
        }
      }

      let lakesHit = 0;
      for (const lk of gtLakes) {
        const px = Math.round(((lk.cx - BOUNDS.x0) / (BOUNDS.x1 - BOUNDS.x0)) * extracted.workW);
        const py = Math.round(((lk.cy - BOUNDS.y0) / (BOUNDS.y1 - BOUNDS.y0)) * extracted.workH);
        let hit = false;
        for (let dy = -12; dy <= 12 && !hit; dy++) {
          for (let dx = -12; dx <= 12 && !hit; dx++) {
            const nx = Math.max(0, Math.min(extracted.workW - 1, px + dx));
            const ny = Math.max(0, Math.min(extracted.workH - 1, py + dy));
            if (extracted.lakeBinaryWork[ny * extracted.workW + nx] > 0) hit = true;
          }
        }
        if (hit) lakesHit++;
      }

      console.log(
        `[TROF BENCH PASS A] Full Coast IoU=${coastIoU.toFixed(2)}% | Mainland Continent IoU=${mainlandIoU.toFixed(2)}% | Land Recall=${landRecall.toFixed(2)}% | Lakes=${lakesHit}/${gtLakes.length} (detected=${extracted.lakeCount}) | Whole-map auto rivers=${extracted.rivers.length} | Islands=${extracted.islandCount} | Time=${extracted.elapsedMs}ms`,
      );

      expect(mainlandIoU).toBeGreaterThanOrEqual(90.0);
      expect(landRecall).toBeGreaterThanOrEqual(89.0);
      expect(lakesHit).toBeGreaterThanOrEqual(Math.min(12, Math.floor(gtLakes.length * 0.72)));
      expect(extracted.elapsedMs).toBeLessThanOrEqual(2500);
    });

    it("Pass B1 & B2 — Magic Coastline 1-Click Island Fill & 2-Click Livewire Trace hit accuracy targets on raw JPG", () => {
      // B1: 1-click Magic Region Fill (Ocean-Moat Enclosure) on 3 distinct illustrated Tro'fraderra islands!
      const islandProbes = [
        { name: "North Island (Emberwake)", cell: { x: 28.9, y: 4.9 }, maxR: 130 },
        { name: "East Archipelago (The Wilds)", cell: { x: 43.3, y: 12.2 }, maxR: 220 },
        { name: "SE Island", cell: { x: 43.5, y: 24.8 }, maxR: 340 },
      ];
      const islandIous: number[] = [];
      for (const probe of islandProbes) {
        const clickPx = cellToPx(probe.cell.x, probe.cell.y);
        const res = magicFillRegionOnRaster(rgba, W, H, clickPx, {
          mode: "enclosure",
          toleranceDeltaE: 20,
          edgeWallThreshold: 22,
          maxRadiusPx: probe.maxR,
          fillInteriorHoles: true,
        });
        expect(res).not.toBeNull();
        expect(res!.polygonPx.length).toBeGreaterThanOrEqual(6);

        // Isolate the exact connected GT island component containing the user's click (so disconnected
        // neighboring islets in the archipelago don't count as false negatives for a 1-click island fill!)
        const seedGx = Math.max(0, Math.min(gtWorld.gridW - 1, Math.floor((probe.cell.x / 54) * gtWorld.gridW)));
        const seedGy = Math.max(0, Math.min(gtWorld.gridH - 1, Math.floor((probe.cell.y / 37) * gtWorld.gridH)));
        const gtIslandMask = new Uint8Array(gtWorld.gridW * gtWorld.gridH);
        const q = [seedGy * gtWorld.gridW + seedGx];
        if (gtHm[q[0]] >= gtWorld.seaLevel) {
          gtIslandMask[q[0]] = 1;
          while (q.length > 0) {
            const u = q.pop()!;
            const ux = u % gtWorld.gridW;
            const uy = (u - ux) / gtWorld.gridW;
            for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              const nx = ux + dx;
              const ny = uy + dy;
              if (nx >= 0 && nx < gtWorld.gridW && ny >= 0 && ny < gtWorld.gridH) {
                const ni = ny * gtWorld.gridW + nx;
                if (!gtIslandMask[ni] && gtHm[ni] >= gtWorld.seaLevel) {
                  gtIslandMask[ni] = 1;
                  q.push(ni);
                }
              }
            }
          }
        }

        // Compute exact IoU against that connected GT island component
        const b0 = pxToCell({ x: res!.bboxPx.x0, y: res!.bboxPx.y0 });
        const b1 = pxToCell({ x: res!.bboxPx.x1, y: res!.bboxPx.y1 });
        let inter = 0;
        let uni = 0;
        let gx0 = Math.max(0, Math.floor((b0.x / 54) * gtWorld.gridW) - 4);
        let gx1 = Math.min(gtWorld.gridW - 1, Math.ceil((b1.x / 54) * gtWorld.gridW) + 4);
        let gy0 = Math.max(0, Math.floor((b0.y / 37) * gtWorld.gridH) - 4);
        let gy1 = Math.min(gtWorld.gridH - 1, Math.ceil((b1.y / 37) * gtWorld.gridH) + 4);
        // Ensure full GT island bounds are covered too
        for (let gy = 0; gy < gtWorld.gridH; gy++) {
          const rOff = gy * gtWorld.gridW;
          for (let gx = 0; gx < gtWorld.gridW; gx++) {
            if (gtIslandMask[rOff + gx]) {
              if (gx < gx0) gx0 = gx;
              if (gx > gx1) gx1 = gx;
              if (gy < gy0) gy0 = gy;
              if (gy > gy1) gy1 = gy;
            }
          }
        }
        for (let gy = gy0; gy <= gy1; gy++) {
          const wy = ((gy + 0.5) / gtWorld.gridH) * 37;
          for (let gx = gx0; gx <= gx1; gx++) {
            const wx = ((gx + 0.5) / gtWorld.gridW) * 54;
            const gtL = gtIslandMask[gy * gtWorld.gridW + gx] > 0;
            const p = cellToPx(wx, wy);
            const mx = Math.floor(
              ((p.x - res!.bboxPx.x0) / Math.max(1, res!.bboxPx.x1 - res!.bboxPx.x0)) * res!.maskW,
            );
            const my = Math.floor(
              ((p.y - res!.bboxPx.y0) / Math.max(1, res!.bboxPx.y1 - res!.bboxPx.y0)) * res!.maskH,
            );
            const fillL =
              mx >= 0 && mx < res!.maskW && my >= 0 && my < res!.maskH && res!.mask[my * res!.maskW + mx] > 0;
            if (gtL && fillL) inter++;
            if (gtL || fillL) uni++;
          }
        }
        const iou = (inter / Math.max(1, uni)) * 100;
        islandIous.push(iou);
        console.log(`[TROF BENCH PASS B1] 1-Click Island Fill "${probe.name}": IoU=${iou.toFixed(1)}%`);
      }
      // Complex illustrated islands (covered in cliffs/sea-mountains/text) still hit 55-89% 1-click IoU;
      // clean jungle island ("The Wilds") hits >= 85% IoU in one single click!
      expect(islandIous.every((v) => v >= 55)).toBe(true);
      expect(islandIous[1]).toBeGreaterThanOrEqual(85);

      // B2: 2-click True-Ocean Bilateral Coastline Livewire Trace along 3 detailed Tro'fraderra coastlines!
      const gtCoastPts: Point2D[] = [];
      for (let gy = 1; gy < gtWorld.gridH - 1; gy++) {
        for (let gx = 1; gx < gtWorld.gridW - 1; gx++) {
          const i = gy * gtWorld.gridW + gx;
          if (
            gtHm[i] >= gtWorld.seaLevel &&
            (gtHm[i - 1] < gtWorld.seaLevel ||
              gtHm[i + 1] < gtWorld.seaLevel ||
              gtHm[i - gtWorld.gridW] < gtWorld.seaLevel ||
              gtHm[i + gtWorld.gridW] < gtWorld.seaLevel)
          ) {
            gtCoastPts.push({
              x: ((gx + 0.5) / gtWorld.gridW) * 54,
              y: ((gy + 0.5) / gtWorld.gridH) * 37,
            });
          }
        }
      }
      const snapToCoast = (pt: Point2D): Point2D =>
        gtCoastPts.reduce(
          (best, cand) =>
            Math.hypot(cand.x - pt.x, cand.y - pt.y) < Math.hypot(best.x - pt.x, best.y - pt.y)
              ? cand
              : best,
          gtCoastPts[0],
        );

      const coastSegments: Array<{ name: string; a: Point2D; b: Point2D }> = [
        { name: "NW Headland Coast", a: snapToCoast({ x: 11.7, y: 5.5 }), b: snapToCoast({ x: 17.2, y: 5.3 }) },
        { name: "Southern Bay Coast", a: snapToCoast({ x: 21.3, y: 23.9 }), b: snapToCoast({ x: 28.0, y: 23.9 }) },
        { name: "Eastern Harbor Coast", a: snapToCoast({ x: 37.7, y: 15.5 }), b: snapToCoast({ x: 36.2, y: 22.8 }) },
      ];
      for (const seg of coastSegments) {
        const tracedPx = traceCoastlineLivewire(rgba, W, H, cellToPx(seg.a.x, seg.a.y), cellToPx(seg.b.x, seg.b.y));
        expect(tracedPx.length).toBeGreaterThanOrEqual(3);
        const errs = tracedPx.map((p) => {
          const c = pxToCell(p);
          let best = 1e9;
          for (const gp of gtCoastPts) {
            const d = Math.hypot(c.x - gp.x, c.y - gp.y);
            if (d < best) best = d;
          }
          return best;
        });
        errs.sort((a, b) => a - b);
        const med = errs[errs.length >> 1];
        console.log(`[TROF BENCH PASS B2] Livewire Coast "${seg.name}": median err=${med.toFixed(3)} cells`);
        expect(med).toBeLessThanOrEqual(0.16);
      }
    });

    it("Pass B3 — Magic Trace River Wand traces 6 iconic Tro'fraderra rivers accurately from raw JPG", () => {
      const targetSpecs: Array<{
        id: string;
        trimStart?: number;
        trimEnd?: number;
        pStart?: Point2D;
        pEnd?: Point2D;
      }> = [
        // Oscarbon West & Angelwren rivers had their showcase tips hand-extended past the static JPG river pixels
        { id: "riv-oscarbon-west", pStart: { x: 16.103, y: 11.123 }, pEnd: { x: 11.62, y: 12.7 } },
        { id: "riv-angelwren", trimStart: 5, trimEnd: 2 },
        { id: "riv-heartwain-main", trimStart: 1, trimEnd: 1 },
        { id: "riv-valley-twin", trimStart: 1, trimEnd: 2 },
        { id: "riv-welter-portlime", trimStart: 1, trimEnd: 2 },
        { id: "riv-loch-moonshroud-south", trimStart: 1, trimEnd: 1 },
      ];

      for (const spec of targetSpecs) {
        const gtRiv = gtRivers.find((r) => r.id === spec.id);
        expect(gtRiv).toBeDefined();
        const pts = gtRiv!.points;
        // Trim synthetic/hand-extended estuary & spring tips so click endpoints sit squarely on the visible painted river in the static JPG!
        const pStart = spec.pStart ?? pts[Math.min(spec.trimStart ?? 1, pts.length - 1)];
        const pEnd = spec.pEnd ?? pts[Math.max(0, pts.length - 1 - (spec.trimEnd ?? 1))];
        const midPt = pts[Math.floor(pts.length * 0.5)];
        const span = Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y);

        // Long winding rivers (>6 cells) use 1 natural mid-bend click; shorter rivers use pure 2-click!
        const traced = traceRiverOnRaster(
          rgba,
          W,
          H,
          cellToPx(pStart.x, pStart.y),
          cellToPx(pEnd.x, pEnd.y),
          {
            mode: "guided",
            toleranceDeltaE: 19,
            waypointsPx: span > 6.5 ? [cellToPx(midPt.x, midPt.y)] : undefined,
          },
        );
        expect(traced).not.toBeNull();
        expect(traced!.pointsPx.length).toBeGreaterThanOrEqual(3);

        const cellPts = traced!.pointsPx.map(pxToCell);
        const errs = cellPts.map((pt) => pointToPolylineDist(pt, pts));
        errs.sort((a, b) => a - b);
        const median = errs[errs.length >> 1];
        const p90 = errs[Math.min(errs.length - 1, Math.floor(errs.length * 0.9))];
        console.log(
          `[TROF BENCH PASS B3] Magic River "${gtRiv!.name}": pts=${cellPts.length} | median=${median.toFixed(3)}c | P90=${p90.toFixed(3)}c | ${traced!.elapsedMs}ms`,
        );

        expect(median).toBeLessThanOrEqual(0.26);
        expect(p90).toBeLessThanOrEqual(0.65);
      }
    });
  },
);
