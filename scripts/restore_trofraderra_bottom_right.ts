/**
 * Art Director Restoration Builder — Tro'fraderra Bottom-Right Quadrant ("Gale's Landing",
 * "Torn Stitch Ridges", "The Breathing Currents", Outer Eastern & Southern Archipelagos).
 *
 * Pipeline:
 *   1. Decodes the user's real `Trofraderra.wonderdraft_map` (`4,546×3,100` -> `48×33`),
 *      preserving 100% of the authentic mainland, Western/Northern Isles, The Wilds,
 *      all mainland symbols, trails, labels, AND Wonderdraft's painted `ground` RGBA8
 *      watercolor layer (`biomeRasterB64`).
 *   2. Expands the canvas cleanly via `resizeDocumentCanvas` (`W +3, E +3, N +2, S +2` -> `54×37`)
 *      preserving exact `biomeRasterBounds` so the entire mainland stays locked 1:1 with
 *      `WorldMap-3-7-25 (2).png` while enclosing all lost outer islands & SE cloud banks.
 *   3. Removes ONLY obsolete old bottom-right props/trails/labels (old NW "Southeast Current"
 *      cloud halo, renamed `Crimsonhelm`/`Clovershade`/`Gale Landing`, superseded BR layout).
 *   4. Reconstructs every lost bottom-right feature calibrated directly from the `10,118×6,900`
 *      reference PNG (`OV_X0=0.105, OV_Y0=0.175, OV_W=53.71, OV_H=36.63` in `54×37` cells):
 *        - New outer islands (`Longvein`, `Astra Lane`, `Shiverstow`, `Arginkeep`, `Rockyfirth`,
 *          `Silverscot`, `Gloomscot`, `Warmfall`, `Pilferlot`, `Bowbell`, `Underhear`) + lakes
 *        - Ocean & land biome watercolor painting (`Deep Swell`, `Sirens Basin`, `Leviathan's Hallow`,
 *          emerald northern woods, warm ochre southern peninsula)
 *        - Sweeping `Torn Stitch Ridges` (interwoven steel-blue curved sea fangs + dark-ochre peaks)
 *        - Diagonal `The Breathing Currents` multi-tone billowing cloud bank + engraved sea serpent
 *        - Gale's Landing central mountain spine, southern ridge, dense forests, palms & deadwood
 *        - Complete rebuilt settlements, citadels, lighthouses, camps, mines, roads & ~98 labels
 *   5. Writes `Trofraderra_Restored.dcmap` directly to the workspace root.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { resizeDocumentCanvas } from "@/engine/canvasResize";
import { decodeDraftMapBytes, parseGodotPoolByteArray } from "@/engine/draftMapDecoder";
import { importWonderdraftMapData } from "@/engine/wonderdraftMapImport";
import { decodeMaskB64, encodeMaskB64 } from "@/engine/worldEngine";
import {
  DEFAULT_RECOLOR,
  type DcMapDocument,
  type ObjectStamp,
  type Point2D,
  type RgbRecolor,
  type VaultAsset,
  type WorldBiomeStroke,
  type WorldLabel,
  type WorldTrail,
} from "@/types/map";

// Exact mainland-calibrated transform of `WorldMap-3-7-25 (2).png` inside the expanded `54×37` canvas
const OV_X0 = 0.105;
const OV_Y0 = 0.175;
const OV_W = 53.71;
const OV_H = 36.63;

function pngToCell(u: number, v: number): Point2D {
  return {
    x: +(OV_X0 + u * OV_W).toFixed(3),
    y: +(OV_Y0 + v * OV_H).toFixed(3),
  };
}

function tint(hex: string, strength: number, brightness = 1, contrast = 1, saturation = 1): RgbRecolor {
  return {
    ...DEFAULT_RECOLOR,
    enabled: true,
    tintHex: hex,
    strength,
    brightness,
    contrast,
    saturation,
  };
}

function loadAllManifestAssets(): VaultAsset[] {
  const assets: VaultAsset[] = [];
  const manifests: Array<{ rel: string; prefix: string }> = [
    { rel: "public/assets/starter-cc0/manifest.json", prefix: "" },
    { rel: "public/assets/core-fantasy-cc0/manifest.json", prefix: "core-fantasy/" },
    { rel: "public/assets/modular-suite-cc0/manifest.json", prefix: "modular-suite/" },
    { rel: "public/assets/world-atlas-cc0/manifest.json", prefix: "world-atlas/" },
  ];
  for (const entry of manifests) {
    if (!fs.existsSync(entry.rel)) continue;
    const raw = JSON.parse(fs.readFileSync(entry.rel, "utf8"));
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.assets) ? raw.assets : [];
    for (const a of list) {
      const p = a.path || a.relPath || a.file || "";
      const id = a.id || (entry.prefix + p);
      assets.push({
        ...a,
        id,
        url: a.url || id,
        displayName: a.displayName || a.name || id,
        category: a.category || "symbol",
        tags: Array.isArray(a.tags) ? a.tags : [],
      });
    }
  }
  return assets;
}

/**
 * Encodes Wonderdraft's RGBA8 `ground` image into a crisp 1440px WebP data URL using Python PIL
 * (since Node doesn't have DOM `document.createElement("canvas")`), preserving 100% of the
 * user's original Wonderdraft mainland watercolor painting!
 */
function encodeWonderdraftGroundInNode(rawData: Record<string, unknown>): string | undefined {
  const ground = rawData.ground as any;
  const dataDict =
    ground?._godotType === "Object"
      ? ground.className === "ImageTexture"
        ? ground.props?.image?.props?.data
        : ground.props?.data
      : ground?.props?.data ?? ground;
  if (!dataDict || !dataDict.width || !dataDict.height || !dataDict.data) return undefined;

  const sw = Math.round(Number(dataDict.width));
  const sh = Math.round(Number(dataDict.height));
  const raw = parseGodotPoolByteArray(dataDict.data);
  if (!raw || sw <= 0 || sh <= 0) return undefined;

  const cpp = Math.round(raw.byteLength / (sw * sh));
  if (cpp !== 3 && cpp !== 4) return undefined;

  const tmpRaw = path.join(os.tmpdir(), `wd_ground_${Date.now()}.bin`);
  const tmpOut = path.join(os.tmpdir(), `wd_ground_${Date.now()}.webp`);
  try {
    fs.writeFileSync(tmpRaw, raw);
    const py = `
from PIL import Image
mode = 'RGBA' if ${cpp} == 4 else 'RGB'
with open(r'${tmpRaw}', 'rb') as f:
    raw = f.read()
img = Image.frombytes(mode, (${sw}, ${sh}), raw)
scale = min(1.0, 1440.0 / max(${sw}, ${sh}))
dw, dh = max(64, round(${sw} * scale)), max(64, round(${sh} * scale))
img = img.resize((dw, dh), Image.Resampling.LANCZOS)
img.save(r'${tmpOut}', 'WEBP', quality=88)
`;
    execFileSync("python", ["-c", py], { stdio: "pipe" });
    const webp = fs.readFileSync(tmpOut);
    return `data:image/webp;base64,${webp.toString("base64")}`;
  } finally {
    if (fs.existsSync(tmpRaw)) fs.unlinkSync(tmpRaw);
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
}

/** Deterministic micro-fractal jitter for natural Wonderdraft-style island silhouettes */
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function paintHeightBlob(
  hm: Uint8Array,
  gridW: number,
  gridH: number,
  wCells: number,
  hCells: number,
  u: number,
  v: number,
  ruU: number,
  rvV: number,
  targetVal: number,
  mode: "raise" | "lower" = "raise",
  rotRad = 0,
  roughness = 0.24,
) {
  const center = pngToCell(u, v);
  const rx = ruU * OV_W;
  const ry = rvV * OV_H;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const pad = Math.max(rx, ry) * 1.45;
  const gx0 = Math.max(0, Math.floor(((center.x - pad) / wCells) * (gridW - 1)));
  const gx1 = Math.min(gridW - 1, Math.ceil(((center.x + pad) / wCells) * (gridW - 1)));
  const gy0 = Math.max(0, Math.floor(((center.y - pad) / hCells) * (gridH - 1)));
  const gy1 = Math.min(gridH - 1, Math.ceil(((center.y + pad) / hCells) * (gridH - 1)));

  for (let gy = gy0; gy <= gy1; gy++) {
    const cy = (gy / (gridH - 1)) * hCells;
    for (let gx = gx0; gx <= gx1; gx++) {
      const cx = (gx / (gridW - 1)) * wCells;
      const dx = cx - center.x;
      const dy = cy - center.y;
      const lx = dx * cosR + dy * sinR;
      const ly = -dx * sinR + dy * cosR;
      const ang = Math.atan2(ly, lx);
      const wobble =
        1 +
        roughness *
          (0.55 * Math.sin(ang * 3 + u * 41) +
            0.3 * Math.cos(ang * 5 - v * 37) +
            0.15 * (hash2(gx * 0.25, gy * 0.25) * 2 - 1));
      const d = Math.hypot(lx / Math.max(0.05, rx * wobble), ly / Math.max(0.05, ry * wobble));
      if (d >= 1.25) continue;
      const falloff = d <= 0.72 ? 1 : Math.max(0, 1 - (d - 0.72) / 0.53);
      const smooth = falloff * falloff * (3 - 2 * falloff);
      const idx = gy * gridW + gx;
      if (mode === "raise") {
        const next = Math.round(hm[idx] + (targetVal - hm[idx]) * smooth);
        if (next > hm[idx]) hm[idx] = Math.min(255, next);
      } else {
        const next = Math.round(hm[idx] + (targetVal - hm[idx]) * smooth);
        if (next < hm[idx]) hm[idx] = Math.max(0, next);
      }
    }
  }
}

function paintFreshwaterBlob(
  fw: Uint8Array,
  gridW: number,
  gridH: number,
  wCells: number,
  hCells: number,
  u: number,
  v: number,
  ruU: number,
  rvV: number,
  rotRad = 0,
) {
  paintHeightBlob(fw, gridW, gridH, wCells, hCells, u, v, ruU, rvV, 235, "raise", rotRad, 0.22);
}

async function main() {
  console.log("1) Decoding Trofraderra.wonderdraft_map...");
  const bytes = new Uint8Array(fs.readFileSync("Trofraderra.wonderdraft_map"));
  const decoded = await decodeDraftMapBytes("Trofraderra.wonderdraft_map", bytes);
  const assets = loadAllManifestAssets();
  const assetById = new Map(assets.map((a) => [a.id, a]));

  const imported = importWonderdraftMapData(decoded.data, assets, {
    fileName: "Trofraderra.wonderdraft_map",
    policy: "balanced",
    spreadVariants: true,
  });

  // Preserve original Wonderdraft mainland watercolor ground raster!
  const groundB64 = encodeWonderdraftGroundInNode(decoded.data);
  if (groundB64 && imported.doc.world) {
    imported.doc.world.biomeRasterB64 = groundB64;
    console.log(`   Encoded Wonderdraft ground watercolor (${Math.round(groundB64.length / 1024)} KB)`);
  }

  console.log("2) Expanding canvas 48x33 -> 54x37 (W+3, E+3, N+2, S+2) preserving mainland & biomeRasterBounds...");
  const resized = resizeDocumentCanvas(imported.doc, {
    deltas: { left: 3, right: 3, top: 2, bottom: 2 },
    worldStrategy: "pad_crop",
    pruneOutsideItems: false,
  });
  const doc: DcMapDocument = resized.doc;
  const world = doc.world!;
  const wCells = doc.canvas.widthCells; // 54
  const hCells = doc.canvas.heightCells; // 37

  doc.meta.title = "Tro'fraderra — Restored (54×37)";
  doc.meta.updatedAt = new Date().toISOString();

  // Match WorldMap-3-7-25 museum-print luminosity: weathered mottled slate-parchment ocean,
  // warm burnt-umber inner coastal shoreline stain (rendered above biomes!), & softer 30% vignette!
  world.theme.oceanColorHex = "#5D5D4E";
  world.theme.vignetteStrength = 0.30;
  world.theme.coastalInnerStainHex = "#6B4523";
  world.theme.coastalInnerStainStrength = 0.62;
  world.theme.oceanMottleStrength = 0.58;

  // Position native Scale Bar (`0 — 300`) & double-bordered Travel Legend Plaque cleanly in open SW sea
  // with crisp breathing room to the right of the tall woodcut Starburst Compass Rose!
  const swScalePt = pngToCell(0.242, 0.802);
  const swLegendPt = pngToCell(0.242, 0.842);
  world.overlays.scaleBar = {
    ...world.overlays.scaleBar,
    visible: true,
    x: swScalePt.x,
    y: swScalePt.y,
    unit: "miles",
    milesPerCell: 62.5, // 62.5 × 1.6 cells/seg × 3 segs = exact 300!
    segments: 3,
    style: "classic",
    hideUnit: true,
  };
  world.overlays.legend = {
    visible: true,
    x: swLegendPt.x,
    y: swLegendPt.y,
    entries: [
      { label: "1 Week Travel By Horse", style: "dashed", colorHex: "#2A1F14", dashScale: 1.0, barScale: 1.0 },
      { label: "5 Day Travel By Carpet", style: "dashed", colorHex: "#2A1F14", dashScale: 0.72, barScale: 0.72 },
      { label: "4 Day Travel By Boat", style: "dotted", colorHex: "#2A1F14", dashScale: 0.9, barScale: 0.96 },
    ],
  };

  // ---------------------------------------------------------------------------
  // 3) Surgically remove obsolete Bottom-Right items + replaced SW/ocean/Emberwake legacy items
  //    AND softly tint existing Umbrathorn & Harmony's Rest individual pine spires!
  //    (mainland settlements, roads, rivers & painted ground stay 100% intact!)
  // ---------------------------------------------------------------------------
  const isObsoleteBr = (x: number, y: number): boolean => {
    const ox = x - 3;
    const oy = y - 2;
    return oy >= 17.0 && ox >= 30.5 && (oy >= 22.3 || ox >= 35.4);
  };
  const isObsoleteSeCloud = (o: ObjectStamp): boolean => {
    const ox = o.x - 3;
    const oy = o.y - 2;
    return o.assetId.includes("exp_cld_") && ox >= 26.5 && oy >= 14.5;
  };
  // Replaced legacy SW ocean symbols, old Emberwake (Radiant Halls) buildings, old Oscarbon/Obregon/Stannum/Lorar/Twirl'mire citadels, & old Harmony's Rest rocs
  const replacedSymbolIds = new Set<string>([
    "wd-sym-1368",
    "wd-sym-1369",
    "wd-sym-1370",
    "wd-sym-2833",
    "wd-sym-822",
    "wd-sym-2102",
    "wd-sym-2103",
    "wd-sym-2104",
    "wd-sym-2105",
    "wd-sym-2106",
    "wd-sym-2107",
    "wd-sym-2108",
    "wd-sym-4",
    "wd-sym-2008",
    "wd-sym-2009",
    "wd-sym-1700",
    "wd-sym-1701",
    // Bespoke 1:1 capital citadel upgrades (Stannum, Lorar, Twirl'mire, Obregon, Dazai, Passerrim)
    "wd-sym-79",
    "wd-sym-2",
    "wd-sym-1679",
    "wd-sym-1",
    "wd-sym-1680",
    "wd-sym-1681",
    "wd-sym-1682",
    "wd-sym-1683",
    "wd-sym-522",
    "wd-sym-1043",
    "wd-sym-1684",
    "wd-sym-1685",
    "wd-sym-1686",
    "wd-sym-1687",
    "wd-sym-1688",
    "wd-sym-1689",
    "wd-sym-76",
    ...Array.from({ length: 17 }, (_, i) => `wd-sym-${2080 + i}`),
  ]);
  // Replaced / renamed / relocated legacy labels (re-added cleanly at exact calibrated 3-7-25 positions!)
  const replacedLabelIds = new Set<string>([
    "wd-lbl-28",  // Old travel legend overlapping Galefeld
    "wd-lbl-103", // Old The World's (relocated north!)
    "wd-lbl-104", // Old Breath (relocated north!)
    "wd-lbl-67",  // The Radiant Halls -> Emberwake Island
    "wd-lbl-125", // le Foret -> Umbrathorn Forest
    "wd-lbl-22",  // de Demons -> Umbrathorn Forest
    "wd-lbl-124", // Lac des -> Loch Moonshroud
    "wd-lbl-23",  // Dragons -> Loch Moonshroud
    "wd-lbl-29",  // Tro'fraderra -> repositioned lower-left
    "wd-lbl-168", // Leviathan's -> repositioned cleanly left of Leviathan Galleon
    "wd-lbl-177", // Expanse -> repositioned cleanly left of Leviathan Galleon
    "wd-lbl-170", // Northern Call -> nudged cleanly above engraved ship
    "wd-lbl-181", // Tragedy Ocean -> warm antique gold
    "wd-lbl-172", // Patina -> warm antique gold
    "wd-lbl-173", // Sea -> warm antique gold
    "wd-lbl-169", // Somber Sea -> warm antique gold
    "wd-lbl-30",  // Giant's Peak -> centered on new cloud ring
  ]);

  let removedObjs = 0;
  let tintedPines = 0;
  let fixedJungleTrees = 0;
  const umbrathornPineTint = tint("#22241F", 0.54, 0.85, 1.14, 0.22);
  const harmonyPineTint = tint("#1F251D", 0.50, 0.82, 1.14, 0.32);
  const jungleEmeraldTint = tint("#3D7A22", 0.48, 0.96, 1.10, 1.18);
  const jungleChartreuseTint = tint("#709A26", 0.44, 1.04, 1.08, 1.22);
  const jungleReplAssets = [
    "world-atlas/trees/hq_ink_emerald_canopy.png",
    "world-atlas/trees/exp_oak_trio_copse.png",
    "world-atlas/trees/tree_broadleaf_pair.png",
  ];
  for (const lyr of doc.layers) {
    if (lyr.objects) {
      const before = lyr.objects.length;
      lyr.objects = lyr.objects.filter((o) => {
        if (isObsoleteBr(o.x, o.y) || isObsoleteSeCloud(o) || replacedSymbolIds.has(o.id)) {
          return false;
        }
        // De-crowd dense overlapping multi-pine clumps directly inside the core of Umbrathorn Forest
        // so individual serrated dark spires breathe naturally over pale parchment!
        const u = (o.x - OV_X0) / OV_W;
        const v = (o.y - OV_Y0) / OV_H;
        if (
          (o.assetId.includes("hero_alpine_pine_grove") ||
            o.assetId.includes("exp_pine_five_cluster") ||
            o.assetId.includes("exp_stp_shadow_pines")) &&
          u >= 0.535 &&
          u <= 0.608 &&
          v >= 0.264 &&
          v <= 0.298
        ) {
          return false;
        }
        return true;
      });
      removedObjs += before - lyr.objects.length;
      // Preserve individual Wonderdraft pine spire silhouettes in Umbrathorn Forest & Harmony's Rest
      // AND replace stray red/autumn tree imports inside The Jungls of Galerough with lush emerald/chartreuse canopy!
      for (const o of lyr.objects) {
        if (
          !o.assetId.includes("/trees/") ||
          o.assetId.includes("grass") ||
          o.assetId.includes("wildflower")
        ) {
          continue;
        }
        const u = (o.x - OV_X0) / OV_W;
        const v = (o.y - OV_Y0) / OV_H;
        if (u >= 0.526 && u <= 0.642 && v >= 0.248 && v <= 0.310) {
          o.recolor = { ...umbrathornPineTint };
          tintedPines++;
        } else if (u >= 0.588 && u <= 0.630 && v >= 0.458 && v <= 0.534) {
          o.recolor = { ...harmonyPineTint };
          tintedPines++;
        } else if (
          u >= 0.20 &&
          u <= 0.34 &&
          v >= 0.14 &&
          v <= 0.32 &&
          /exp_aut_|hero_autumn_|tree_silver_birch/i.test(o.assetId)
        ) {
          o.assetId = jungleReplAssets[fixedJungleTrees % jungleReplAssets.length];
          o.recolor = { ...(fixedJungleTrees % 2 === 0 ? jungleEmeraldTint : jungleChartreuseTint) };
          fixedJungleTrees++;
        }
      }
    }
  }
  const beforeTrails = world.trails.length;
  world.trails = world.trails.filter((t) => !t.points.some((p) => isObsoleteBr(p.x, p.y)));
  const beforeLabels = world.labels.length;
  world.labels = world.labels.filter(
    (lb) => !isObsoleteBr(lb.x, lb.y) && !replacedLabelIds.has(lb.id),
  );
  console.log(
    `3) Cleared obsolete BR/legacy items: ${removedObjs} props, ${beforeTrails - world.trails.length} trails, ${beforeLabels - world.labels.length} labels; tinted ${tintedPines} dark pines & converted ${fixedJungleTrees} Galerough autumn trees to emerald jungle!`,
  );

  // ---------------------------------------------------------------------------
  // 4) Sculpt ALL Lost Outer Islands, Reefs & Freshwater Lakes into Heightfield
  // ---------------------------------------------------------------------------
  const hm = decodeMaskB64(world.heightmapB64, world.gridW * world.gridH);
  const fw = world.freshwaterB64
    ? decodeMaskB64(world.freshwaterB64, world.gridW * world.gridH)
    : new Uint8Array(world.gridW * world.gridH);

  // 4a. NE / East Outer Archipelago (`Longvein`, `Astra Lane`, `Shiverstow`, `Arginkeep`, `Rockyfirth`)
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.905, 0.576, 0.0085, 0.0115, 198, "raise", -0.2); // Longvein
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.916, 0.578, 0.0035, 0.0045, 172, "raise", 0.1);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.924, 0.588, 0.0042, 0.0052, 175, "raise", 0.3);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.892, 0.592, 0.0032, 0.0040, 168, "raise", 0);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.909, 0.614, 0.0105, 0.0082, 198, "raise", 0.15); // Astra Lane
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.894, 0.616, 0.0045, 0.0055, 178, "raise", -0.2); // Shiverstow
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.897, 0.630, 0.0035, 0.0042, 165, "raise", 0.1);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.927, 0.625, 0.0075, 0.0105, 195, "raise", 0.2); // Arginkeep
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.910, 0.642, 0.0095, 0.0075, 194, "raise", -0.15); // Rockyfirth

  // 4b. East Sea Stacks & Lighthouse Islets (`Silverscot`, `Gloomscot`, `Warmfall`, `Rotten Currents`)
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.876, 0.674, 0.0065, 0.0052, 182, "raise", 0); // Silverscot
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.905, 0.664, 0.0065, 0.0042, 176, "raise", 0.1); // Gloomscot
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.931, 0.658, 0.0052, 0.0042, 176, "raise", 0); // Warmfall
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.889, 0.664, 0.0045, 0.0032, 162, "raise", -0.2); // Rotten Currents rock

  // 4c. SW / South Outer Islets (`Pilferlot`, `Bowbell`, `Underhear`)
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.700, 0.896, 0.0085, 0.0095, 196, "raise", 0.25); // Pilferlot main
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.688, 0.900, 0.0045, 0.0052, 176, "raise", -0.2); // Pilferlot west rock
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.678, 0.918, 0.0042, 0.0062, 180, "raise", 0.1); // Bowbell
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.679, 0.934, 0.0032, 0.0038, 165, "raise", 0);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.690, 0.932, 0.0068, 0.0055, 186, "raise", -0.15); // Underhear
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.695, 0.941, 0.0045, 0.0042, 172, "raise", 0.2);

  // 4d. Carve crisp `Derra Loch` dark-indigo inland lake basin + `Haunt's Lakes` & `Loch Valor`
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.749, 0.844, 0.0145, 0.0095, 36, "lower", -0.08, 0.18);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.764, 0.845, 0.0115, 0.0082, 36, "lower", 0.12, 0.18);
  paintFreshwaterBlob(fw, world.gridW, world.gridH, wCells, hCells, 0.820, 0.618, 0.0062, 0.0048, 0.2); // Haunt's Lakes N
  paintFreshwaterBlob(fw, world.gridW, world.gridH, wCells, hCells, 0.825, 0.630, 0.0052, 0.0058, -0.1); // Haunt's Lakes S
  paintFreshwaterBlob(fw, world.gridW, world.gridH, wCells, hCells, 0.818, 0.748, 0.0085, 0.0062, 0.3); // Loch Valor

  // 4e. PASS 1 FULL-MAP NEW LANDMASSES:
  //   1) Far-NE Cracked-Parchment Frontier Continent (`u: 0.81..1.00, v: 0.00..0.24`)
  for (const [u, v, ru, rv, rot] of [
    [0.845, 0.025, 0.042, 0.028, 0.2],
    [0.885, 0.045, 0.055, 0.045, -0.15],
    [0.945, 0.040, 0.065, 0.055, 0.1],
    [0.955, 0.095, 0.052, 0.048, -0.25],
    [0.975, 0.155, 0.036, 0.048, 0.15],
    [0.985, 0.215, 0.022, 0.035, 0.0],
    [0.865, 0.065, 0.025, 0.022, 0.3],
    [0.920, 0.088, 0.024, 0.020, -0.1],
    [0.960, 0.220, 0.008, 0.009, 0.2], // small NE offshore rock
  ] as Array<[number, number, number, number, number]>) {
    paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, u, v, ru, rv, 206, "raise", rot, 0.26);
  }

  //   2) Far-NW `Mooring Rings` Organic Concentric Reef Archipelago (`center (0.100, 0.125)`)
  //      Natural hand-sculpted irregular rocky slivers & broken arcs (not robotic evenly-spaced dots!)
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.098, 0.120, 0.0052, 0.0066, 192, "raise", 0.24, 0.30);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.104, 0.130, 0.0068, 0.0074, 198, "raise", -0.35, 0.32);
  for (let i = 0; i < 12; i++) {
    const jAng = (hash2(i * 3.1, 1.7) - 0.5) * 0.26;
    const a = (i / 12) * Math.PI * 2 + 0.18 + jAng;
    const rScale = 0.88 + hash2(i * 5.3, 2.9) * 0.28;
    const u = 0.100 + Math.cos(a) * 0.024 * rScale;
    const v = 0.125 + Math.sin(a) * 0.032 * rScale;
    const ru = 0.0032 + hash2(i * 7.1, 4.1) * 0.0034;
    const rv = 0.0036 + hash2(i * 4.3, 6.7) * 0.0040;
    paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, u, v, ru, rv, 184, "raise", a + 0.4, 0.32);
  }
  for (let i = 0; i < 19; i++) {
    const jAng = (hash2(i * 2.7, 8.3) - 0.5) * 0.22;
    const a = (i / 19) * Math.PI * 2 + 0.07 + jAng;
    const rScale = 0.88 + hash2(i * 6.1, 9.5) * 0.26;
    const u = 0.100 + Math.cos(a) * 0.046 * rScale;
    const v = 0.125 + Math.sin(a) * 0.059 * rScale;
    const ru = 0.0030 + hash2(i * 8.9, 3.3) * 0.0038;
    const rv = 0.0034 + hash2(i * 5.7, 7.9) * 0.0042;
    paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, u, v, ru, rv, 184, "raise", a - 0.3, 0.34);
  }

  //   3) Northern & Tragedy Ocean New Islets (`Turquoise Lagoon Islet`, `Emerald North Isle`, Emberwake N green islet)
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.646, 0.050, 0.0075, 0.0095, 194, "raise", 0.15); // Northern emerald islet
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.620, 0.044, 0.0035, 0.0042, 172, "raise", 0);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.652, 0.072, 0.0040, 0.0045, 174, "raise", 0.2);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.631, 0.118, 0.0055, 0.0068, 184, "raise", -0.2);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.824, 0.172, 0.0115, 0.0105, 194, "raise", -0.25); // Turquoise Lagoon Islet!
  paintFreshwaterBlob(fw, world.gridW, world.gridH, wCells, hCells, 0.825, 0.172, 0.0058, 0.0050, -0.2); // Cyan center lagoon!
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.794, 0.176, 0.0055, 0.0048, 176, "raise", 0.1);
  //   4) Sculpt crisp `Emberwake Island` northern Arden City lobe, green north cap islet & southern Djinnham Point
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.543, 0.088, 0.0070, 0.0065, 190, "raise", 0.15);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.538, 0.104, 0.0105, 0.0095, 200, "raise", 0.1);
  paintHeightBlob(hm, world.gridW, world.gridH, wCells, hCells, 0.534, 0.162, 0.0080, 0.0090, 194, "raise", -0.1);

  world.heightmapB64 = encodeMaskB64(hm);
  world.freshwaterB64 = encodeMaskB64(fw);

  // ---------------------------------------------------------------------------
  // 5) Bottom-Right Ocean & Land Biome Watercolor Painting (`world.biomeStrokes`)
  // ---------------------------------------------------------------------------
  let bsIdx = 0;
  const addBiome = (
    target: "land" | "ocean",
    uvPts: Array<[number, number]>,
    radiusCells: number,
    colorHex: string,
    opacity: number,
    softness = 0.82,
    roughness = 0.42,
    pattern: WorldBiomeStroke["pattern"] = "solid",
  ) => {
    world.biomeStrokes.push({
      id: `br-biome-${++bsIdx}`,
      points: uvPts.map(([u, v]) => pngToCell(u, v)),
      radiusCells,
      colorHex,
      opacity,
      softness,
      roughness,
      seed: 7000 + bsIdx * 37,
      target,
      pattern,
    });
  };

  // Ocean washes: dark abyssal Leviathan's Hallow, stormy blue channel, Deep Swell, Leviathan's Tail
  addBiome("ocean", [[0.865, 0.568]], 2.1, "#0B1018", 0.72, 0.88, 0.28); // Leviathan's Hallow dark trench!
  addBiome("ocean", [[0.736, 0.928]], 1.8, "#101720", 0.55, 0.88, 0.3);  // Leviathan's Tail dark trench!
  addBiome(
    "ocean",
    [[0.758, 0.640], [0.746, 0.700], [0.732, 0.752], [0.695, 0.780], [0.665, 0.794]],
    2.1,
    "#1B2B4A",
    0.58,
    0.84,
    0.35,
  ); // Deep blue Bridge Bay -> Sirens Basin -> Deep Swell channel!
  addBiome("ocean", [[0.882, 0.642], [0.905, 0.618], [0.920, 0.635]], 2.2, "#243544", 0.42, 0.86, 0.38); // Rotten Currents & Eastern Archipelago blue-slate
  // Warm sandy-mist shoal halo around Torn Stitch Ridges so sea-crags emerge organically from ocean mist
  addBiome(
    "ocean",
    [[0.752, 0.570], [0.735, 0.615], [0.720, 0.665], [0.682, 0.732], [0.640, 0.785], [0.606, 0.834]],
    1.95,
    "#93845D",
    0.52,
    0.88,
    0.45,
  );
  // Deep dark indigo water wash inside carved Derra Loch inland lake!
  addBiome("ocean", [[0.755, 0.844]], 1.05, "#14243B", 0.78, 0.75, 0.25);

  // Land washes: rich Gale's Landing emerald woods, burnt-ochre SW peninsula, mossy central & outer islets
  addBiome(
    "land",
    [[0.798, 0.616], [0.805, 0.642], [0.818, 0.654], [0.786, 0.666], [0.788, 0.688]],
    1.7,
    "#3E732D",
    0.56,
    0.78,
    0.4,
  ); // Northern emerald woods (Mudknock -> Oakenfer -> Willowmere)
  addBiome(
    "land",
    [[0.818, 0.742], [0.810, 0.764], [0.794, 0.768]],
    1.45,
    "#4B6D30",
    0.48,
    0.78,
    0.4,
  ); // Oakenmill -> Emberscar mossy green
  addBiome(
    "land",
    [[0.752, 0.822], [0.774, 0.826], [0.786, 0.842], [0.742, 0.846], [0.768, 0.856]],
    1.45,
    "#4A6C2A",
    0.52,
    0.78,
    0.4,
  ); // Derra Loch emerald basin
  addBiome(
    "land",
    [[0.672, 0.822], [0.692, 0.818], [0.712, 0.826], [0.706, 0.842], [0.680, 0.838]],
    1.6,
    "#8A5E2B",
    0.56,
    0.76,
    0.42,
  ); // Farhelm / Forest of Derra / Finshade rich burnt-ochre!
  addBiome(
    "land",
    [[0.728, 0.858], [0.755, 0.872], [0.784, 0.866]],
    1.3,
    "#8B7844",
    0.42,
    0.8,
    0.4,
  ); // Southern Elderfall / Sabreroth ochre coast
  addBiome(
    "land",
    [[0.838, 0.725], [0.845, 0.755], [0.836, 0.785], [0.812, 0.812]],
    1.45,
    "#8E7442",
    0.44,
    0.8,
    0.38,
  ); // Eastern highlands Vistafeld -> Goldenstar -> Redshale
  // New outer islets lush olive-green & rocky ochre
  addBiome("land", [[0.906, 0.576], [0.909, 0.614], [0.927, 0.625], [0.910, 0.642]], 1.0, "#50702B", 0.64, 0.7, 0.35);
  addBiome("land", [[0.700, 0.896], [0.690, 0.932], [0.678, 0.918]], 0.9, "#5C6E2E", 0.62, 0.7, 0.35);
  addBiome("land", [[0.876, 0.674], [0.905, 0.664], [0.931, 0.658]], 0.7, "#8F7A48", 0.58, 0.7, 0.35);

  // --- PASS 1 & 2 FULL-MAP OCEAN & MAINLAND WATERCOLOR BIOMES ---
  // 0) Weathered antique slate-teal ocean washes & subtle pale sea backing behind multiplied ink monsters/ships
  addBiome("ocean", [[0.35, 0.10], [0.46, 0.09], [0.60, 0.11], [0.74, 0.14], [0.88, 0.18]], 5.5, "#4E6166", 0.38, 0.90, 0.35); // Cool northern slate-blue sea
  addBiome("ocean", [[0.905, 0.172]], 3.6, "#878B7D", 0.48, 0.88, 0.32); // Luminous weathered sea wash behind NE Abyssal Leviathan!
  addBiome("ocean", [[0.328, 0.118]], 2.3, "#7E8378", 0.38, 0.88, 0.30); // Pale weathered sea wash behind Northern Call ship!
  addBiome("ocean", [[0.506, 0.805]], 4.6, "#85826F", 0.46, 0.90, 0.34); // Luminous weathered sea wash behind SW Leviathan Galleon!
  addBiome("ocean", [[0.105, 0.530]], 2.7, "#7B8764", 0.44, 0.88, 0.32); // Sunlit olive wash behind Patina Sea peeking Leviathan!

  // 1) Far-NW Mooring Rings soft mottled burnt-sienna shoal + rich amber reef rocks (organic, non-geometric!)
  addBiome("ocean", [[0.100, 0.125]], 4.4, "#6A4325", 0.48, 0.90, 0.58);
  const ringPts = (ru: number, rv: number, n: number): Array<[number, number]> =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const jit = 0.90 + hash2(i * 3.7, ru * 100) * 0.22;
      return [0.100 + Math.cos(a) * ru * jit, 0.125 + Math.sin(a) * rv * jit];
    });
  addBiome("ocean", ringPts(0.044, 0.056, 18), 0.92, "#86552B", 0.38, 0.88, 0.65);
  addBiome("ocean", ringPts(0.024, 0.032, 14), 0.74, "#925D30", 0.40, 0.86, 0.62);
  addBiome("land", [[0.100, 0.125]], 3.8, "#9C6131", 0.78, 0.72, 0.32);

  // 2) Far-NE Cracked Parchment Frontier Continent pale weathered vellum + sepia canyon shading
  addBiome("land", [[0.86, 0.035], [0.93, 0.06], [0.96, 0.13], [0.98, 0.21]], 4.2, "#D8CCB2", 0.88, 0.75, 0.35);
  addBiome("land", [[0.89, 0.055], [0.94, 0.09], [0.96, 0.15]], 2.2, "#B79E7A", 0.38, 0.82, 0.42);

  // 3) Patina Sea vivid moss-emerald underwater shallows (west of Stannum!)
  addBiome("ocean", [[0.115, 0.42], [0.145, 0.48], [0.125, 0.54], [0.165, 0.51]], 3.8, "#567D2C", 0.62, 0.88, 0.38);

  // 4) Fiery Rust-Terracotta Emberwake Island + northern green islet cap
  addBiome("ocean", [[0.535, 0.128]], 2.1, "#7F3B21", 0.46, 0.86, 0.35);
  addBiome("land", [[0.534, 0.122], [0.538, 0.104], [0.534, 0.162]], 1.65, "#C2592E", 0.82, 0.72, 0.32);
  addBiome("land", [[0.543, 0.088]], 0.55, "#4E8932", 0.82, 0.68, 0.28);

  // 5) Turquoise Lagoon Islet (sepia rock rim + bright cyan lagoon) + Northern Emerald Island
  addBiome("land", [[0.824, 0.172]], 0.90, "#83623D", 0.76, 0.72, 0.28);
  addBiome("ocean", [[0.825, 0.172]], 0.55, "#32C1D6", 0.80, 0.75, 0.22);
  addBiome("land", [[0.646, 0.050]], 0.85, "#4E8F31", 0.74, 0.72, 0.3);

  // 6) Oscarbon & The Jungls of Galerough — Deep Vivid Emerald + Glowing Purple Arcane Blight Corridor!
  addBiome("land", [[0.268, 0.195], [0.278, 0.240], [0.265, 0.285], [0.295, 0.230]], 3.2, "#397B23", 0.60, 0.8, 0.4);
  addBiome("land", [[0.274, 0.194], [0.282, 0.228], [0.292, 0.265], [0.298, 0.288]], 1.40, "#642AB0", 0.72, 0.78, 0.38);

  // 7) Cinnashear Purple Blighted Deadwood Grove west of Giant's Peak!
  addBiome("land", [[0.494, 0.332]], 1.15, "#652BB0", 0.72, 0.78, 0.36);

  // 8) Richer Mainland Emerald Greens (Lost Grove, Valley of the Twin, Loch Moonshroud, The Wilds, Passerrim!)
  addBiome("land", [[0.328, 0.415], [0.325, 0.435]], 1.8, "#3B7028", 0.52, 0.8, 0.38); // Lost Grove
  addBiome("land", [[0.535, 0.405], [0.560, 0.425], [0.545, 0.455]], 2.6, "#46762C", 0.44, 0.84, 0.38); // Valley of the Twin
  addBiome("land", [[0.654, 0.262]], 1.55, "#4E7830", 0.55, 0.8, 0.36); // Loch Moonshroud
  addBiome("land", [[0.822, 0.332], [0.808, 0.345], [0.842, 0.338]], 2.4, "#4C8728", 0.58, 0.8, 0.36); // The Wilds vivid palm jungle!
  addBiome("land", [[0.658, 0.555], [0.625, 0.595], [0.645, 0.618]], 2.4, "#548032", 0.42, 0.82, 0.38); // Passerrim -> Pentavayne lush green

  // 9) Warm Antique Parchment Contrast + NATIVE LAND-CLIPPED CRACKED-EARTH FISSURES (ZERO ocean spill!)
  addBiome("land", [[0.215, 0.360]], 1.9, "#C9B98E", 0.45, 0.82, 0.35);
  addBiome("land", [[0.715, 0.335]], 1.7, "#C8B88D", 0.45, 0.82, 0.35);
  // Cracked-earth Voronoi mud-fissure brush strokes across all 4 arid/frontier zones:
  addBiome("land", [[0.85, 0.03], [0.92, 0.05], [0.97, 0.11], [0.98, 0.21]], 4.8, "#3B2B1C", 0.78, 0.55, 0.35, "cracked_earth"); // Far-NE Frontier Continent
  addBiome("land", [[0.205, 0.355], [0.228, 0.392]], 2.8, "#42301F", 0.72, 0.55, 0.35, "cracked_earth"); // Sabrefall Desert
  addBiome("land", [[0.718, 0.334]], 2.5, "#42301F", 0.74, 0.50, 0.35, "cracked_earth"); // The Mable Palace
  addBiome("land", [[0.708, 0.226], [0.735, 0.244]], 2.6, "#463322", 0.64, 0.55, 0.35, "cracked_earth"); // NE Lorar / Alpinford / Blueacre Steppe

  // ---------------------------------------------------------------------------
  // 6) Place Hand-Curated CC0 World Symbols Across Bottom-Right Quadrant
  // ---------------------------------------------------------------------------
  const underlayLayer = doc.layers.find((l) => l.id === "layer-wd-underlay") ?? doc.layers[0];
  const mainLayer = doc.layers.find((l) => l.id === "layer-wd-symbols") ?? doc.layers[1] ?? doc.layers[0];
  const overheadLayer = doc.layers.find((l) => l.id === "layer-wd-overhead") ?? mainLayer;
  if (!underlayLayer.objects) underlayLayer.objects = [];
  if (!mainLayer.objects) mainLayer.objects = [];
  if (!overheadLayer.objects) overheadLayer.objects = [];

  let symIdx = 0;
  const placeSym = (
    targetLayer: "underlay" | "main" | "overhead",
    assetId: string,
    u: number,
    v: number,
    widthCells: number,
    opts?: {
      heightScale?: number;
      flipX?: boolean;
      rotDeg?: number;
      opacity?: number;
      zOrder?: number;
      recolor?: RgbRecolor;
      blendMode?: ObjectStamp["blendMode"];
    },
  ) => {
    const asset = assetById.get(assetId);
    const ratio =
      asset && asset.widthPx && asset.heightPx ? asset.heightPx / asset.widthPx : 0.85;
    const pt = pngToCell(u, v);
    const stamp: ObjectStamp = {
      id: `br-sym-${++symIdx}`,
      assetId,
      x: pt.x,
      y: pt.y,
      widthCells,
      heightCells: +(widthCells * ratio * (opts?.heightScale ?? 1)).toFixed(3),
      rotationRad: ((opts?.rotDeg ?? 0) * Math.PI) / 180,
      flipX: Boolean(opts?.flipX),
      flipY: false,
      opacity: opts?.opacity ?? 1,
      castsShadow: false,
      locked: false,
      zOrder: opts?.zOrder ?? 50,
      recolor: opts?.recolor ?? { ...DEFAULT_RECOLOR },
      ...(opts?.blendMode ? { blendMode: opts.blendMode } : {}),
    };
    if (targetLayer === "underlay") underlayLayer.objects!.push(stamp);
    else if (targetLayer === "overhead") overheadLayer.objects!.push(stamp);
    else mainLayer.objects!.push(stamp);
  };

  // --- 6A. TORN STITCH RIDGES (Sweeping SW -> NE Ocean Sea-Crag Wall!) ---
  const darkOchrePeak = tint("#8C783A", 0.58, 0.94, 1.15, 0.92);
  const deepOchreCrag = tint("#6E5D2B", 0.64, 0.86, 1.18, 0.88);
  const steelBlueFang = tint("#6E9BBC", 0.62, 1.0, 1.12, 0.95);
  const frostSlateFang = tint("#86ADC8", 0.56, 1.06, 1.1, 0.88);
  const goldenHeroFang = tint("#CDB263", 0.62, 1.1, 1.15, 0.96);

  // Northern Twin Dark-Ochre Ocean Peaks (above Bridge Bay & Mud City)
  placeSym("main", "world-atlas/mountains/exp_rock_ironspine_range.png", 0.768, 0.556, 2.55, { zOrder: 30, recolor: darkOchrePeak });
  placeSym("main", "world-atlas/mountains/exp_rock_shale_crag.png", 0.736, 0.568, 2.30, { zOrder: 31, flipX: true, recolor: darkOchrePeak });
  placeSym("main", "world-atlas/mountains/exp_stp_blue_sea_crags.png", 0.733, 0.606, 2.15, { zOrder: 34, recolor: steelBlueFang });
  placeSym("main", "world-atlas/mountains/exp_rock_shale_crag.png", 0.750, 0.604, 2.15, { zOrder: 33, recolor: deepOchreCrag });

  // Central Torn Stitch Ridges Hero Cluster (Steel-Blue Curved Sea Fangs + Bright Golden Hero Peak!)
  placeSym("main", "world-atlas/mountains/exp_stp_blue_sea_crags.png", 0.722, 0.638, 2.35, { zOrder: 36, flipX: true, recolor: frostSlateFang });
  placeSym("main", "world-atlas/mountains/exp_stp_shadow_fangs.png", 0.738, 0.648, 2.10, { zOrder: 37, recolor: steelBlueFang });
  placeSym("main", "world-atlas/mountains/exp_rock_canyon_peak.png", 0.718, 0.662, 2.15, { zOrder: 40, recolor: goldenHeroFang });
  placeSym("main", "world-atlas/mountains/exp_rock_slate_fangs.png", 0.736, 0.672, 1.90, { zOrder: 41, recolor: darkOchrePeak });
  placeSym("main", "world-atlas/mountains/exp_stp_blue_sea_crags.png", 0.718, 0.692, 2.30, { zOrder: 44, recolor: steelBlueFang });
  placeSym("main", "world-atlas/mountains/exp_stp_shadow_fangs.png", 0.736, 0.694, 1.95, { zOrder: 45, flipX: true, recolor: frostSlateFang });
  placeSym("main", "world-atlas/mountains/exp_stp_blue_sea_crags.png", 0.698, 0.706, 1.90, { zOrder: 46, flipX: true, recolor: steelBlueFang });

  // Mid-SW Crescent Spine (alternating dark-ochre crags & curved steel-blue fangs!)
  placeSym("main", "world-atlas/mountains/exp_rock_shale_crag.png", 0.674, 0.718, 2.10, { zOrder: 47, recolor: deepOchreCrag });
  placeSym("main", "world-atlas/mountains/exp_stp_blue_sea_crags.png", 0.679, 0.742, 2.05, { zOrder: 49, recolor: steelBlueFang });
  placeSym("main", "world-atlas/mountains/exp_rock_ironspine_range.png", 0.649, 0.748, 1.95, { zOrder: 50, recolor: darkOchrePeak });
  placeSym("main", "world-atlas/mountains/exp_stp_shadow_fangs.png", 0.659, 0.766, 1.85, { zOrder: 52, flipX: true, recolor: frostSlateFang });
  placeSym("main", "world-atlas/mountains/exp_rock_shale_crag.png", 0.630, 0.768, 1.85, { zOrder: 53, recolor: deepOchreCrag });
  placeSym("main", "world-atlas/mountains/exp_stp_blue_sea_crags.png", 0.636, 0.788, 1.95, { zOrder: 55, recolor: steelBlueFang });

  // Far-SW Towering Dark-Ochre Ocean Massif (west of Farhelm / Deep Swell)
  placeSym("main", "world-atlas/mountains/exp_rock_ironspine_range.png", 0.618, 0.818, 2.55, { zOrder: 57, recolor: darkOchrePeak });
  placeSym("main", "world-atlas/mountains/exp_rock_shale_crag.png", 0.600, 0.842, 2.40, { zOrder: 59, flipX: true, recolor: deepOchreCrag });
  placeSym("main", "world-atlas/mountains/exp_rock_boulder_massif.png", 0.583, 0.854, 1.85, { zOrder: 60, recolor: darkOchrePeak });

  // --- 6B. GALE'S LANDING CENTRAL-WEST MOUNTAIN SPINE & SOUTHERN NITREDAM / FARHELM RIDGE ---
  const spineDark = tint("#5A5334", 0.42, 0.9, 1.12, 0.85);
  const russetMtn = tint("#8E5F3E", 0.38, 0.95, 1.08, 0.95);
  // Central-west snow-capped massif (Emeraldbar -> Djinnloft -> Middlesstop -> OberVein -> Mulder Mine -> Tarsalden Mines)
  placeSym("main", "world-atlas/mountains/exp_alp_jagged_horn.png", 0.765, 0.684, 1.55, { zOrder: 48, recolor: spineDark });
  placeSym("main", "world-atlas/mountains/exp_alp_sawtooth_ridge.png", 0.758, 0.702, 1.75, { zOrder: 50, recolor: spineDark });
  placeSym("main", "world-atlas/mountains/hero_alpine_massif_peak.png", 0.768, 0.722, 2.05, { zOrder: 53, recolor: spineDark });
  placeSym("main", "world-atlas/mountains/exp_alp_towering_central.png", 0.762, 0.742, 1.90, { zOrder: 55, flipX: true, recolor: spineDark });
  placeSym("main", "world-atlas/mountains/exp_alp_triple_massif.png", 0.774, 0.754, 1.80, { zOrder: 56, recolor: spineDark });
  placeSym("main", "world-atlas/mountains/mtn_snow_alpine_peak.png", 0.772, 0.768, 1.55, { zOrder: 57, recolor: spineDark });
  // Southern snowy/tan ridge behind Nitredam, The Warf, RosenWren & Farhelm
  placeSym("main", "world-atlas/mountains/exp_alp_sawtooth_ridge.png", 0.744, 0.794, 1.65, { zOrder: 60, recolor: russetMtn });
  placeSym("main", "world-atlas/mountains/exp_alp_twin_sweep.png", 0.732, 0.802, 1.45, { zOrder: 61, recolor: russetMtn });
  placeSym("main", "world-atlas/mountains/exp_alp_foothill_spurs.png", 0.718, 0.822, 1.35, { zOrder: 63, recolor: russetMtn });
  placeSym("main", "world-atlas/mountains/mtn_twin_rocky_peaks.png", 0.678, 0.818, 1.45, { zOrder: 62, recolor: russetMtn }); // Farhelm mountain cape
  placeSym("main", "world-atlas/mountains/exp_alp_low_snow_ridge.png", 0.692, 0.834, 1.20, { zOrder: 64, recolor: russetMtn });

  // Eastern & central-south gentle hills (`Oakenmill`, `Vistafeld`, `Mystlock`, `Flatbend`, `Bransteel`)
  const hillTint = tint("#7A683B", 0.35, 0.94, 1.05, 0.85);
  for (const [u, v, w] of [
    [0.832, 0.736, 0.85],
    [0.838, 0.752, 0.95],
    [0.830, 0.762, 0.90],
    [0.840, 0.772, 0.95],
    [0.822, 0.778, 0.80],
    [0.814, 0.808, 1.05], // Bransteel hill
    [0.802, 0.676, 0.75],
  ] as Array<[number, number, number]>) {
    placeSym("main", "world-atlas/mountains/exp_hill_wide_smooth.png", u, v, w, { zOrder: 42, recolor: hillTint });
  }

  // --- 6C. FORESTS, GROVES, PALMS & OBSIDIANRIM TREE ---
  const lushEmerald = tint("#2D6E25", 0.45, 0.96, 1.12, 1.18);
  const darkDerraPine = tint("#223B1E", 0.55, 0.78, 1.15, 0.9);
  const warmWoodland = tint("#5A782F", 0.35, 0.96, 1.05, 1.05);
  const obsidianTreeTint = tint("#1C1A1D", 0.82, 0.55, 1.3, 0.3);

  // Dense lush emerald woods (Mudknock -> Bridgewaters -> Willowmere -> Oakenfer -> Djinnloft)
  for (const [asset, u, v, w] of [
    ["world-atlas/trees/hero_broadleaf_oak_copse.png", 0.802, 0.624, 1.35],
    ["world-atlas/trees/exp_oak_five_clump.png", 0.794, 0.638, 1.30],
    ["world-atlas/trees/exp_oak_five_clump.png", 0.812, 0.638, 1.25],
    ["world-atlas/trees/hero_broadleaf_oak_copse.png", 0.804, 0.648, 1.35],
    ["world-atlas/trees/exp_oak_trio_copse.png", 0.824, 0.654, 1.05],
    ["world-atlas/trees/exp_oak_five_clump.png", 0.780, 0.670, 1.25],
    ["world-atlas/trees/hero_broadleaf_oak_copse.png", 0.784, 0.686, 1.15],
    ["world-atlas/trees/exp_oak_trio_copse.png", 0.778, 0.702, 1.00],
  ] as Array<[string, number, number, number]>) {
    placeSym("main", asset, u, v, w, { zOrder: 45, recolor: lushEmerald });
  }

  // Mud City northern swamp/marsh thicket
  placeSym("main", "world-atlas/trees/hero_mossy_deadwood_swamp.png", 0.805, 0.594, 1.15, { zOrder: 44, recolor: tint("#3A4728", 0.45) });
  // Umberberry coastal palm grove!
  placeSym("main", "world-atlas/trees/hero_tropical_palm_cluster.png", 0.851, 0.712, 0.95, { zOrder: 52, recolor: tint("#314624", 0.35) });
  // Bransteel dense wooded cluster
  placeSym("main", "world-atlas/trees/exp_oak_five_clump.png", 0.812, 0.804, 1.20, { zOrder: 62, recolor: warmWoodland });
  placeSym("main", "world-atlas/trees/exp_oak_trio_copse.png", 0.818, 0.814, 0.90, { zOrder: 63, recolor: warmWoodland });
  // Forest of Derra (dark pine woodland east of Farhelm!)
  for (const [u, v, w] of [
    [0.702, 0.808, 1.05],
    [0.712, 0.806, 0.95],
    [0.694, 0.820, 1.00],
    [0.705, 0.824, 0.95],
  ] as Array<[number, number, number]>) {
    placeSym("main", "world-atlas/trees/hero_alpine_pine_grove.png", u, v, w, { zOrder: 63, recolor: darkDerraPine });
  }
  // Obsidianrim Tree (iconic gnarled black deadwood landmark!)
  placeSym("main", "world-atlas/trees/exp_dead_gnarled_oak.png", 0.722, 0.850, 1.25, { zOrder: 68, recolor: obsidianTreeTint });
  // Mortarfeld, Basalthear, CovenWall & Derra Loch shoreline copses
  for (const [u, v, w] of [
    [0.768, 0.812, 0.95], // Mortarfeld
    [0.784, 0.832, 1.05], // Basalthear -> CovenWall
    [0.794, 0.842, 0.95], // CovenWall
    [0.735, 0.840, 0.80], // Rustfer
  ] as Array<[number, number, number]>) {
    placeSym("main", "world-atlas/trees/exp_oak_trio_copse.png", u, v, w, { zOrder: 65, recolor: warmWoodland });
  }

  // --- 6D. HERO SETTLEMENTS, CITADELS, LIGHTHOUSES, MINES & LANDMARKS ---
  const blueCastleTint = tint("#3E6DB5", 0.48, 1.0, 1.08, 1.15);
  const redTentTint = tint("#B53E36", 0.45, 1.0, 1.08, 1.15);
  const goldLighthouse = tint("#D8B85C", 0.45, 1.08, 1.12, 1.1);
  const emeraldCitadel = tint("#3B9C5E", 0.45, 1.05, 1.08, 1.15);

  // Northern Gale's Landing
  placeSym("main", "world-atlas/settlements/settle_square_fortress_keep.png", 0.804, 0.580, 0.72, { zOrder: 58 }); // Mud City
  placeSym("main", "world-atlas/settlements/hero_orcish_palisade_fort.png", 0.800, 0.606, 0.86, { zOrder: 59 }); // Mudknock
  placeSym("main", "world-atlas/settlements/hero_coastal_harbor_castle.png", 0.839, 0.605, 1.18, { zOrder: 60, recolor: blueCastleTint }); // Branslate!
  placeSym("main", "world-atlas/settlements/exp_med_market_tents.png", 0.842, 0.664, 1.10, { zOrder: 62, recolor: redTentTint }); // Nightlaide!
  placeSym("main", "world-atlas/settlements/hero_walled_market_town.png", 0.778, 0.654, 0.78, { zOrder: 61 }); // Bridgewaters
  placeSym("main", "world-atlas/settlements/settle_frontier_watchtower.png", 0.768, 0.604, 0.42, { zOrder: 58 }); // Quillstead
  placeSym("main", "world-atlas/settlements/settle_thatched_cottage.png", 0.823, 0.638, 0.44, { zOrder: 59 }); // Willowmere
  placeSym("main", "world-atlas/settlements/settle_three_cottage_hamlet.png", 0.790, 0.676, 0.52, { zOrder: 60 }); // Oakenfer
  placeSym("main", "world-atlas/maritime/hero_headland_lighthouse.png", 0.845, 0.692, 0.58, { zOrder: 61 }); // Maelbar

  // Central Gale's Landing & Eastern Peninsula
  placeSym("main", "world-atlas/settlements/hero_walled_capital_city.png", 0.800, 0.718, 1.55, { zOrder: 66 }); // Gale's Landing Capital!
  placeSym("main", "world-atlas/settlements/exp_arc_harbor_port.png", 0.818, 0.720, 1.05, { zOrder: 65 }); // Gale's Landing Harbor Wing
  placeSym("main", "world-atlas/settlements/hero_stone_watchtower_keep.png", 0.840, 0.712, 0.52, { zOrder: 64 }); // Bran Fort
  placeSym("main", "world-atlas/settlements/settle_three_cottage_hamlet.png", 0.832, 0.724, 0.48, { zOrder: 64 }); // Branlet
  placeSym("main", "world-atlas/settlements/settle_fortified_manor.png", 0.824, 0.742, 0.58, { zOrder: 65 }); // Oakenmill
  placeSym("main", "world-atlas/settlements/settle_thatched_cottage.png", 0.848, 0.730, 0.42, { zOrder: 64 }); // Vistafeld
  placeSym("main", "world-atlas/settlements/settle_fortified_manor.png", 0.793, 0.760, 0.66, { zOrder: 66 }); // Mulderlock
  placeSym("main", "world-atlas/settlements/hero_stone_watchtower_keep.png", 0.792, 0.752, 0.46, { zOrder: 66 }); // Tarafern tower
  placeSym("main", "world-atlas/settlements/hero_walled_market_town.png", 0.840, 0.794, 0.72, { zOrder: 67 }); // Goldenstar
  placeSym("main", "world-atlas/settlements/exp_med_fishing_village.png", 0.812, 0.826, 0.58, { zOrder: 68 }); // Redshale

  // Mines & Tarsalden / OberVein Corridor
  placeSym("main", "world-atlas/landmarks/hero_mine_cave_entrance.png", 0.758, 0.756, 0.56, { zOrder: 65 }); // Ober Mine
  placeSym("main", "world-atlas/landmarks/poi_dwarven_mine_cart.png", 0.780, 0.748, 0.50, { zOrder: 65 }); // Mulder Mine
  placeSym("main", "world-atlas/landmarks/hero_mine_cave_entrance.png", 0.775, 0.774, 0.52, { zOrder: 66 }); // Tarsalden Mines
  placeSym("main", "world-atlas/settlements/cult_dwarven_bastion.png", 0.748, 0.764, 0.64, { zOrder: 66 }); // OberVein
  placeSym("main", "world-atlas/settlements/hero_walled_capital_city.png", 0.776, 0.786, 1.15, { zOrder: 68 }); // Tarsalden Citadel!

  // Southern & Western Peninsula
  placeSym("main", "world-atlas/settlements/hero_coastal_harbor_castle.png", 0.722, 0.796, 1.10, { zOrder: 67, recolor: redTentTint }); // The Warf!
  placeSym("main", "world-atlas/settlements/hero_walled_market_town.png", 0.742, 0.808, 0.78, { zOrder: 67 }); // Nitredam
  placeSym("main", "world-atlas/settlements/exp_arc_frost_citadel.png", 0.676, 0.820, 0.88, { zOrder: 67 }); // Farhelm!
  placeSym("main", "world-atlas/settlements/settle_three_cottage_hamlet.png", 0.704, 0.838, 0.65, { zOrder: 68 }); // Finshade
  placeSym("main", "world-atlas/settlements/hero_wizard_observatory_spire.png", 0.752, 0.822, 0.44, { zOrder: 69, recolor: goldLighthouse }); // Manawich Spire!
  placeSym("main", "world-atlas/settlements/hero_elven_spire_citadel.png", 0.755, 0.852, 0.64, { zOrder: 69, recolor: emeraldCitadel }); // Oakenhear Citadel!
  placeSym("main", "world-atlas/settlements/exp_med_walled_abbey.png", 0.791, 0.844, 0.72, { zOrder: 68 }); // CovenWall
  placeSym("main", "world-atlas/settlements/settle_three_cottage_hamlet.png", 0.770, 0.812, 0.48, { zOrder: 67 }); // Mortarfeld
  placeSym("main", "world-atlas/settlements/settle_thatched_cottage.png", 0.772, 0.870, 0.44, { zOrder: 68 }); // Sabreroth
  // Southern Pirate Skull Landmark!
  placeSym("main", "world-atlas/cartography/pin_skull_hazard_marker.png", 0.753, 0.868, 0.88, { zOrder: 70, recolor: tint("#4775A3", 0.45, 0.96, 1.1, 1.0) });

  // Outer Eastern Sea-Stack Lighthouses & Rocky Shoals (`Silverscot`, `Gloomscot`, `Warmfall`, `Rotten Currents`)
  placeSym("main", "world-atlas/maritime/exp_sea_stacks_cluster.png", 0.886, 0.665, 1.15, { zOrder: 58, recolor: tint("#5C4A33", 0.45) }); // Rotten Currents rocks
  placeSym("main", "world-atlas/maritime/exp_mic_sea_lighthouse.png", 0.876, 0.666, 0.88, { zOrder: 64, recolor: goldLighthouse }); // Silverscot Lighthouse!
  placeSym("main", "world-atlas/maritime/sea_coastal_rock_shoals.png", 0.905, 0.663, 0.78, { zOrder: 60, recolor: tint("#B29B56", 0.45) }); // Gloomscot rocky shoal
  placeSym("main", "world-atlas/maritime/exp_mic_sea_lighthouse.png", 0.931, 0.652, 0.68, { zOrder: 76, recolor: goldLighthouse }); // Warmfall Lighthouse peeking in clouds!

  // Subtle engraved sea-serpent coils peeking around Warmfall clouds
  placeSym("underlay", "world-atlas/maritime/exp_eng_sea_plesiosaur.png", 0.918, 0.654, 1.35, { zOrder: 20, opacity: 0.52, recolor: tint("#1E242B", 0.75) });
  placeSym("underlay", "world-atlas/maritime/exp_sea_horned_leviathan.png", 0.940, 0.692, 1.45, { zOrder: 20, opacity: 0.42, recolor: tint("#1E242B", 0.75) });

  // --- 6E. THE BREATHING CURRENTS (Turbulent Tumbling Multi-Shape Hand-Inked SE Cloud Bank!) ---
  // Mixes 3 distinct bespoke inked cloud shapes (round swirling billow, warm ochre trade eddy, wide cumulus)
  // with organic rotations & varied warm-cream / golden-amber / cool-slate tones so ZERO pancake repetition occurs!
  const ivoryCloud = tint("#F3EFE4", 0.14, 1.03, 1.03, 0.84);
  const creamCloud = tint("#EAE0C8", 0.24, 1.01, 1.03, 0.92);
  const ochreCloud = tint("#D8BC84", 0.32, 0.99, 1.04, 1.04);
  const slateStormCloud = tint("#B6C8DA", 0.28, 0.96, 1.04, 0.90);
  const INK_CLOUD = "world-atlas/cartography/hero_carto_ink_cloud_puff.png";
  const BILLOW_CLOUD = "world-atlas/cartography/hero_carto_ink_cloud_billow_tall.png";
  const OCHRE_EDDY = "world-atlas/cartography/hero_carto_ink_cloud_ochre_swirl.png";

  const cloudBank: Array<[string, number, number, number, RgbRecolor, boolean?, number?]> = [
    // NE crest around Warmfall (billowing ivory & cool slate puffs)
    [BILLOW_CLOUD, 0.944, 0.646, 2.05, ivoryCloud, false, -14],
    [BILLOW_CLOUD, 0.958, 0.666, 1.85, ivoryCloud, true, 16],
    [OCHRE_EDDY,   0.920, 0.666, 1.95, slateStormCloud, false, -22],
    [BILLOW_CLOUD, 0.938, 0.676, 1.90, creamCloud, false, 12],
    // Upper-mid swirling golden-ochre trade eddy!
    [OCHRE_EDDY,   0.920, 0.696, 2.05, ochreCloud, false, -16],
    [BILLOW_CLOUD, 0.944, 0.700, 1.95, creamCloud, true, 18],
    [OCHRE_EDDY,   0.928, 0.718, 1.90, ochreCloud, true, 10],
    [BILLOW_CLOUD, 0.952, 0.722, 2.00, ivoryCloud, false, -12],
    [OCHRE_EDDY,   0.906, 0.722, 1.85, ochreCloud, false, 24],
    [OCHRE_EDDY,   0.908, 0.746, 2.35, ochreCloud, true, -18],
    [BILLOW_CLOUD, 0.928, 0.750, 1.85, creamCloud, false, 14],
    // Massive towering tumbling mid-wall
    [BILLOW_CLOUD, 0.914, 0.778, 2.45, creamCloud, false, -10],
    [BILLOW_CLOUD, 0.892, 0.782, 2.15, ivoryCloud, true, 20],
    [OCHRE_EDDY,   0.924, 0.764, 2.00, ochreCloud, false, -24],
    [BILLOW_CLOUD, 0.876, 0.802, 2.35, slateStormCloud, false, 14],
    [OCHRE_EDDY,   0.906, 0.812, 2.55, creamCloud, true, -16],
    [BILLOW_CLOUD, 0.888, 0.824, 2.15, ivoryCloud, false, 8],
    [BILLOW_CLOUD, 0.864, 0.830, 2.05, ivoryCloud, true, -18],
    // Core swirling around "The Breathing Currents" label
    [BILLOW_CLOUD, 0.896, 0.846, 2.45, creamCloud, false, 12],
    [OCHRE_EDDY,   0.860, 0.860, 2.40, slateStormCloud, true, -20],
    [BILLOW_CLOUD, 0.886, 0.878, 2.20, ivoryCloud, false, -12],
    [OCHRE_EDDY,   0.846, 0.880, 2.10, creamCloud, true, 16],
    [BILLOW_CLOUD, 0.834, 0.878, 1.95, ivoryCloud, false, -8],
    // Sweeping lower-south & bottom-right tail
    [OCHRE_EDDY,   0.820, 0.898, 2.25, slateStormCloud, false, -24],
    [BILLOW_CLOUD, 0.858, 0.906, 2.25, ivoryCloud, true, 14],
    [INK_CLOUD,    0.806, 0.916, 2.15, creamCloud, false, -10],
    [BILLOW_CLOUD, 0.834, 0.930, 2.25, ivoryCloud, false, 18],
    [OCHRE_EDDY,   0.794, 0.936, 2.05, ivoryCloud, true, -15],
    [INK_CLOUD,    0.814, 0.946, 2.25, slateStormCloud, false, -6],
  ];

  cloudBank.forEach(([asset, u, v, w, rec, fx, rot], i) => {
    placeSym("overhead", asset, u, v, w, {
      zOrder: 80 + i,
      flipX: Boolean(fx),
      rotDeg: rot ?? 0,
      opacity: 0.97,
      recolor: rec,
    });
  });

  // --- 6F. FULL-MAP PASS 1 & 2 HERO FEATURES (SW, NW, North, NE & Mainland Updates!) ---
  const darkInkTint = tint("#1C1610", 0.56, 0.90, 1.20, 0.32);
  const crispEtchTint = tint("#221C15", 0.36, 1.04, 1.15, 0.38);
  const paleNeInk = tint("#5C4A36", 0.36, 1.08, 1.10, 0.38);
  const purpleBlightTint = tint("#672DB8", 0.74, 0.92, 1.16, 1.28);
  const crispDarkSpruce = tint("#1D1F1B", 0.58, 0.78, 1.16, 0.24);

  // 1) SW Ocean: Giant Engraved Leviathan Coiling Galleon (multiply ink!) + Bespoke The World's Breath + Tall Woodcut Compass!
  placeSym("underlay", "world-atlas/maritime/exp_eng_leviathan_ship.png", 0.506, 0.805, 7.2, {
    zOrder: 25,
    opacity: 0.92,
    recolor: crispEtchTint,
    blendMode: "multiply",
  });
  placeSym("overhead", "world-atlas/landmarks/hero_landmark_worlds_breath_isle.png", 0.415, 0.690, 2.55, {
    zOrder: 76,
    opacity: 0.98,
  });
  placeSym("overhead", "world-atlas/cartography/hero_carto_tall_woodcut_compass.png", 0.092, 0.840, 4.65, {
    heightScale: 1.08,
    zOrder: 78,
    opacity: 0.98,
  });

  // 1b) Far-NW Mooring Rings subtle multiplied vortex engraving beneath organic reef rings
  placeSym("underlay", "world-atlas/maritime/hero_ocean_maelstrom_vortex_ink.png", 0.100, 0.125, 6.2, {
    zOrder: 18,
    opacity: 0.24,
    recolor: tint("#4A2C16", 0.65, 0.95, 1.12, 0.65),
    blendMode: "multiply",
  });

  // 2) Patina Sea (Far West): Harmonized Inked Cumulus Cloud Bank + Peeking Multiplied Abyssal Fish-Leviathan!
  placeSym("overhead", "world-atlas/maritime/hero_eng_abyssal_leviathan_ink.png", 0.105, 0.525, 2.80, {
    flipX: true,
    zOrder: 72,
    opacity: 0.94,
    blendMode: "multiply",
  });
  placeSym("overhead", INK_CLOUD, 0.105, 0.556, 3.05, { zOrder: 75 });
  placeSym("overhead", INK_CLOUD, 0.118, 0.563, 1.75, { zOrder: 76, flipX: true, recolor: ivoryCloud });

  // 3) Tragedy Ocean (Far NE): Giant Multiplied Abyssal Fish-Leviathan + Northern Call Engraved Ship!
  placeSym("underlay", "world-atlas/maritime/hero_eng_abyssal_leviathan_ink.png", 0.910, 0.172, 5.15, {
    zOrder: 24,
    opacity: 0.94,
    blendMode: "multiply",
  });
  placeSym("underlay", "world-atlas/maritime/hero_sailing_galleon_ship_ink.png", 0.328, 0.118, 1.88, {
    zOrder: 24,
    opacity: 0.90,
    recolor: crispEtchTint,
    blendMode: "multiply",
  });

  // 4) Far-NE Cracked-Parchment Frontier Continent: Multiplied Antique Ink Mountain Ranges, Cliff Terrace & Deadwood
  for (const [asset, u, v, w, fx] of [
    ["world-atlas/mountains/hq_ink_alpine_massif_ink.png", 0.854, 0.032, 2.45, false],
    ["world-atlas/mountains/hero_triple_alpine_ridge_ink.png", 0.888, 0.042, 2.60, true],
    ["world-atlas/mountains/mtn_three_peak_massif_ink.png", 0.928, 0.036, 2.55, false],
    ["world-atlas/mountains/hero_alpine_massif_peak_ink.png", 0.966, 0.048, 2.45, true],
    ["world-atlas/mountains/exp_alp_sawtooth_ridge_ink.png", 0.866, 0.068, 2.20, false],
    ["world-atlas/mountains/mtn_twin_rocky_peaks_ink.png", 0.912, 0.064, 2.25, false],
    ["world-atlas/mountains/hero_terraced_cliff_plateau_ink.png", 0.958, 0.102, 2.75, false],
    ["world-atlas/mountains/exp_alp_sawtooth_ridge_ink.png", 0.978, 0.148, 2.35, true],
    ["world-atlas/mountains/mtn_craggy_low_ridge_ink.png", 0.978, 0.195, 1.90, false],
    ["world-atlas/trees/exp_dead_gnarled_oak_ink.png", 0.858, 0.056, 1.05, false],
    ["world-atlas/trees/exp_dead_gnarled_oak_ink.png", 0.888, 0.032, 0.95, true],
    ["world-atlas/trees/exp_dead_gnarled_oak_ink.png", 0.962, 0.088, 0.98, false],
    ["world-atlas/trees/exp_dead_gnarled_oak_ink.png", 0.976, 0.130, 0.92, true],
  ] as Array<[string, number, number, number, boolean]>) {
    placeSym("main", asset, u, v, w, { zOrder: 40, flipX: fx, opacity: 0.78, recolor: paleNeInk, blendMode: "multiply" });
  }

  // 5) Reworked Emberwake Island (Bespoke Hearthfire Keep + Volcanic Peak + Dark Palm + Arden City + Port Tumble)
  placeSym("main", "world-atlas/mountains/exp_alp_jagged_horn.png", 0.526, 0.112, 1.05, { zOrder: 48, recolor: tint("#7D442B", 0.45) });
  placeSym("main", "world-atlas/settlements/hero_citadel_hearthfire_volcanic.png", 0.525, 0.120, 0.96, { zOrder: 52 });
  placeSym("main", "world-atlas/trees/tree_coconut_palm_single.png", 0.544, 0.118, 0.78, { zOrder: 53, recolor: darkInkTint });
  placeSym("main", "world-atlas/settlements/settle_three_cottage_hamlet.png", 0.538, 0.104, 0.46, { zOrder: 51 }); // Arden City
  placeSym("main", "world-atlas/settlements/exp_med_fishing_village.png", 0.548, 0.144, 0.46, { zOrder: 53 }); // Port Tumble

  // 6) Giant's Peak — Bespoke Unified Cloud-Ringed Smoking Alpine Summit!
  placeSym("overhead", "world-atlas/landmarks/hero_landmark_giants_peak_clouds.png", 0.538, 0.314, 3.15, {
    zOrder: 78,
    opacity: 0.98,
  });

  // 7) Purple Arcane Blight Woods (Cinnashear west of Giant's Peak + Oscarbon/Galerough corridor — ZERO overlap on Oscarbon label!)
  for (const [asset, u, v, w] of [
    ["world-atlas/trees/exp_dead_haunted_willow.png", 0.494, 0.332, 1.12],
    ["world-atlas/trees/exp_dead_gnarled_oak.png", 0.488, 0.324, 0.92],
    ["world-atlas/trees/hero_mossy_deadwood_swamp.png", 0.500, 0.336, 0.92],
    ["world-atlas/landmarks/poi_purple_crystal_rift.png", 0.282, 0.222, 0.90],
    ["world-atlas/trees/exp_dead_haunted_willow.png", 0.278, 0.205, 1.00],
    ["world-atlas/trees/exp_dead_gnarled_oak.png", 0.274, 0.192, 0.92],
  ] as Array<[string, number, number, number]>) {
    placeSym("main", asset, u, v, w, { zOrder: 58, opacity: 0.92, recolor: purpleBlightTint });
  }
  // Bespoke 1:1 Mainland Capital Citadels (`Oscarbon`, `Obregon`, `Stannum`, `Lorar`, `Twirl'mire`, `Dazai`, `Passerrim`)!
  placeSym("main", "world-atlas/settlements/hero_citadel_oscarbon_gold.png", 0.296, 0.278, 1.28, { zOrder: 64 });
  placeSym("main", "world-atlas/settlements/hero_citadel_oscarbon_gold.png", 0.436, 0.621, 1.24, { zOrder: 64 });
  placeSym("main", "world-atlas/settlements/hero_citadel_stannum_spires.png", 0.222, 0.394, 1.48, { zOrder: 64 });
  placeSym("main", "world-atlas/settlements/hero_citadel_lorar_blue_spire.png", 0.687, 0.252, 0.72, { zOrder: 64 });
  placeSym("main", "world-atlas/settlements/hero_citadel_twirlmire_citadel.png", 0.431, 0.412, 1.78, { zOrder: 64 });
  placeSym("main", "world-atlas/settlements/hero_citadel_dazai_harbor_fortress.png", 0.207, 0.638, 1.95, { zOrder: 64 });
  placeSym("main", "world-atlas/settlements/hero_citadel_passerrim_keep.png", 0.688, 0.519, 1.18, { zOrder: 64 });

  // 8) Umbrathorn Forest accent individual dark spruce spires (supplementing tinted real Wonderdraft pines!) & Standing Druid Stone Circle
  for (const [asset, u, v, w] of [
    ["world-atlas/trees/tree_slender_spruce_single.png", 0.530, 0.268, 0.58],
    ["world-atlas/trees/tree_alpine_pine_single.png", 0.548, 0.258, 0.64],
    ["world-atlas/trees/tree_dark_pine_pair.png", 0.574, 0.260, 0.72],
    ["world-atlas/trees/tree_slender_spruce_single.png", 0.626, 0.266, 0.62],
    ["world-atlas/trees/tree_alpine_pine_single.png", 0.556, 0.292, 0.64],
    ["world-atlas/trees/tree_dark_pine_pair.png", 0.584, 0.296, 0.70],
  ] as Array<[string, number, number, number]>) {
    placeSym("main", asset, u, v, w, { zOrder: 54, recolor: crispDarkSpruce });
  }
  placeSym("main", "world-atlas/landmarks/hero_druid_monolith_circle.png", 0.405, 0.258, 1.38, { zOrder: 56 });

  // 9) Harmony's Rest Custom Multiplied Wandering Forest Colossus (soaks cleanly into parchment grain!)
  placeSym("main", "world-atlas/landmarks/hero_eng_wandering_colossus_ink.png", 0.585, 0.512, 1.08, {
    zOrder: 66,
    opacity: 0.94,
    blendMode: "multiply",
  });

  // 10) Vivid Palm Jungle Ring Around `The Wilds`
  for (const [u, v, w, fx] of [
    [0.772, 0.286, 0.85, false], [0.790, 0.286, 0.85, true], [0.818, 0.284, 0.90, false],
    [0.844, 0.284, 0.85, true], [0.785, 0.338, 0.95, false], [0.865, 0.342, 0.85, true],
    [0.828, 0.372, 0.90, false], [0.880, 0.318, 0.80, true], [0.848, 0.236, 0.72, false],
  ] as Array<[number, number, number, boolean]>) {
    placeSym("main", "world-atlas/trees/exp_trop_twin_palms.png", u, v, w, { zOrder: 62, flipX: fx, recolor: darkInkTint });
  }

  // ---------------------------------------------------------------------------
  // 7) Complete Updated Road & Trail Network Across Gale's Landing (`world.trails`)
  // ---------------------------------------------------------------------------
  let trIdx = 0;
  const addTrail = (
    uvPts: Array<[number, number]>,
    style: WorldTrail["style"] = "dotted",
    widthCells = 0.085,
  ) => {
    world.trails.push({
      id: `br-trail-${++trIdx}`,
      points: uvPts.map(([u, v]) => pngToCell(u, v)),
      style,
      widthCells,
      colorHex: "#362517",
      dashScale: 0.85,
      curved: true,
      opacity: 0.84,
    });
  };

  // Northern ring road: Quillstead -> Ever Pass -> Mudknock -> Branburg -> Branslate -> Darkton -> Brandocks -> Maelbar -> Smithersdeep -> Quillrough -> Maelvault -> Rustcreek -> Gale's Landing
  addTrail([
    [0.770, 0.606], [0.785, 0.614], [0.800, 0.612], [0.818, 0.608], [0.838, 0.610],
    [0.848, 0.630], [0.854, 0.654], [0.852, 0.674], [0.844, 0.692], [0.822, 0.694],
    [0.808, 0.702], [0.796, 0.706], [0.794, 0.718],
  ]);
  // Western north-south road: Mudknock -> Quickden -> Bridgewaters -> Liverknoll -> Oakenfer -> Pyroleigh -> Rustcreek -> Gale's Landing
  addTrail([
    [0.798, 0.612], [0.782, 0.632], [0.778, 0.654], [0.784, 0.668], [0.792, 0.678],
    [0.794, 0.694], [0.794, 0.714],
  ]);
  // Eastern loop: Gale's Landing -> Branlet -> Bran Fort -> Vistafeld -> Mystlock -> Flatbend -> Goldenstar -> Westergarten -> Oakenmere -> Mulderlock -> Gale's Landing
  addTrail([
    [0.806, 0.722], [0.828, 0.724], [0.840, 0.716], [0.852, 0.730], [0.856, 0.752],
    [0.848, 0.774], [0.840, 0.794], [0.820, 0.792], [0.806, 0.780], [0.794, 0.764],
    [0.798, 0.742], [0.800, 0.724],
  ]);
  // Central-south trunk: Mulderlock -> Tarsalden -> Vigilset -> Nitredam -> Shiveracre -> RosenWren -> Finshade -> Kesserdeep -> Farhelm
  addTrail([
    [0.792, 0.764], [0.776, 0.786], [0.764, 0.800], [0.744, 0.808], [0.728, 0.822],
    [0.718, 0.834], [0.704, 0.838], [0.688, 0.830], [0.676, 0.820],
  ]);
  // Southern Derra Loch loop: Vigilset -> Mortarfeld -> Basalthear -> CovenWall -> Hazelwren -> Oakenhear -> Rustfer -> Obsidianrim Tree
  addTrail([
    [0.764, 0.800], [0.772, 0.814], [0.782, 0.828], [0.791, 0.846], [0.772, 0.856],
    [0.755, 0.854], [0.736, 0.848], [0.722, 0.852],
  ]);
  // Spur to Redshale & Bransteel
  addTrail([[0.820, 0.792], [0.814, 0.808], [0.812, 0.826]]);
  // Spur to OberVein & The Warf
  addTrail([[0.776, 0.786], [0.760, 0.776], [0.748, 0.766]]);
  addTrail([[0.744, 0.808], [0.728, 0.800]]);

  // ---------------------------------------------------------------------------
  // 8) Complete Calibrated Bottom-Right Cartographic Labels (~103 labels with crisp halos!)
  // ---------------------------------------------------------------------------
  let lblIdx = 0;
  const labelFont = world.theme.fontFamilyDisplay || "Georgia, 'Times New Roman', serif";
  const addLbl = (
    text: string,
    u: number,
    v: number,
    tier: "region" | "ocean" | "water" | "major" | "city" | "town" | "village",
    opts?: { rotDeg?: number; italic?: boolean; colorHex?: string },
  ) => {
    const pt = pngToCell(u, v);
    const spec: Record<
      typeof tier,
      {
        size: number;
        color: string;
        outline: string;
        outlineW: number;
        bold: boolean;
        italic: boolean;
        shadow?: string;
        cat: WorldLabel["category"];
      }
    > = {
      region:  { size: 15.0, color: "#15110D", outline: "#F1E3BE", outlineW: 2.6, bold: true,  italic: false, shadow: "rgba(0,0,0,0.48)", cat: "region" },
      ocean:   { size: 10.5, color: "#C9AB6B", outline: "#16120E", outlineW: 1.8, bold: true,  italic: true,  shadow: "rgba(0,0,0,0.55)", cat: "ocean" },
      water:   { size: 6.4,  color: "#D0B475", outline: "#14110D", outlineW: 1.5, bold: true,  italic: true,  shadow: "rgba(0,0,0,0.45)", cat: "ocean" },
      major:   { size: 14.8, color: "#15110D", outline: "#F3E6C3", outlineW: 2.5, bold: true,  italic: false, shadow: "rgba(0,0,0,0.42)", cat: "city" },
      city:    { size: 11.2, color: "#15110D", outline: "#F1E3BE", outlineW: 2.1, bold: true,  italic: false, shadow: "rgba(0,0,0,0.35)", cat: "city" },
      town:    { size: 8.2,  color: "#18130E", outline: "#EDE0BA", outlineW: 1.7, bold: true,  italic: false, cat: "city" },
      village: { size: 5.2,  color: "#1B1510", outline: "#ECE0BC", outlineW: 1.25, bold: false, italic: false, cat: "river" },
    };
    const st = spec[tier];
    world.labels.push({
      id: `br-lbl-${++lblIdx}`,
      text,
      x: pt.x,
      y: pt.y,
      category: st.cat,
      fontFamily: labelFont,
      fontSizePx: st.size,
      colorHex: opts?.colorHex ?? st.color,
      outlineColorHex: st.outline,
      outlineWidth: st.outlineW,
      rotationDeg: opts?.rotDeg ?? 0,
      curveBend: 0,
      letterSpacing: tier === "region" || tier === "major" ? 0.5 : 0.15,
      bold: st.bold,
      italic: opts?.italic ?? st.italic,
      uppercase: false,
      boxStyle: "none",
      opacity: 1,
      shadowColorHex: st.shadow,
      lineHeight: 1.08,
    });
  };

  // Hero Region & Sea-Feature Titles (de-crowded & crisp parchment halo!)
  addLbl("Torn\nStitch\nRidges", 0.696, 0.668, "region");
  addLbl("The Breathing\nCurrents", 0.880, 0.842, "region");
  addLbl("Gale's Landing", 0.802, 0.731, "major");
  addLbl("Tarsalden", 0.774, 0.796, "city");
  addLbl("Branslate", 0.846, 0.619, "city");
  addLbl("Mudknock", 0.799, 0.614, "town");
  addLbl("Bridgewaters", 0.776, 0.656, "town");
  addLbl("Oakenfer", 0.792, 0.680, "town");
  addLbl("Rustcreek", 0.793, 0.712, "town");
  addLbl("Oakenmill", 0.827, 0.744, "town");
  addLbl("Branlet", 0.837, 0.728, "town");
  addLbl("Mulderlock", 0.796, 0.768, "town");
  addLbl("Goldenstar", 0.843, 0.802, "town");
  addLbl("OberVein", 0.746, 0.767, "town");
  addLbl("Nitredam", 0.742, 0.813, "town");
  addLbl("Farhelm", 0.674, 0.826, "town");
  addLbl("Finshade", 0.703, 0.845, "town");

  // Ocean, Trench, Bay & Lake Water Labels
  addLbl("Leviathan's Hallow", 0.865, 0.556, "water");
  addLbl("Rotten Currents", 0.874, 0.654, "water");
  addLbl("Bridge Bay", 0.758, 0.648, "water");
  addLbl("Sirens Basin", 0.730, 0.754, "water");
  addLbl("Deep Swell", 0.668, 0.790, "water");
  addLbl("Derrafin Banks", 0.712, 0.790, "water");
  addLbl("Behemoth Harbor", 0.823, 0.710, "water");
  addLbl("Loch Valor", 0.820, 0.752, "water");
  addLbl("Derra Loch", 0.744, 0.842, "water");
  addLbl("Haunt's Lakes", 0.820, 0.625, "water");
  addLbl("Leviathan's Tail", 0.736, 0.928, "water");

  // Northern Gale's Landing Towns & Hamlets
  addLbl("Mud City", 0.805, 0.588, "village");
  addLbl("Quillstead", 0.769, 0.610, "village");
  addLbl("Covennook", 0.785, 0.612, "village");
  addLbl("Ever Pass", 0.784, 0.620, "village");
  addLbl("Quickden", 0.779, 0.636, "village");
  addLbl("Branburg", 0.818, 0.611, "village");
  addLbl("Darkton", 0.852, 0.628, "village");
  addLbl("Willowmere", 0.824, 0.641, "village");
  addLbl("DerraCombs", 0.808, 0.652, "village");
  addLbl("Liverknoll", 0.785, 0.666, "village");
  addLbl("Green Springs", 0.805, 0.666, "village");
  addLbl("Nightlaide", 0.843, 0.662, "village");
  addLbl("Brandocks", 0.861, 0.674, "village");
  addLbl("Pyroleigh", 0.796, 0.695, "village");
  addLbl("Maelvault", 0.802, 0.705, "village");
  addLbl("Quillrough", 0.816, 0.702, "village");
  addLbl("Smithersdeep", 0.828, 0.692, "village");
  addLbl("Maelbar", 0.847, 0.693, "village");
  addLbl("Emeraldbar", 0.752, 0.708, "village");
  addLbl("Djinnloft", 0.769, 0.713, "village");

  // Central & Eastern Gale's Landing Settlements
  addLbl("Bran Fort", 0.840, 0.715, "village");
  addLbl("Umberberry", 0.852, 0.722, "village");
  addLbl("Vistafeld", 0.847, 0.735, "village");
  addLbl("Mystlock", 0.857, 0.752, "village");
  addLbl("Flatbend", 0.848, 0.772, "village");
  addLbl("Emberscar", 0.817, 0.759, "village");
  addLbl("Souther Town", 0.802, 0.741, "village");
  addLbl("Locust Town", 0.803, 0.749, "village");
  addLbl("Mulder Mine", 0.785, 0.751, "village");
  addLbl("Tarafern", 0.788, 0.760, "village");
  addLbl("Oakenmere", 0.811, 0.780, "village");
  addLbl("Westergarten", 0.825, 0.791, "village");
  addLbl("Bransteel", 0.812, 0.808, "village");
  addLbl("Redshale", 0.810, 0.828, "village");

  // Tarsalden & OberVein Mining Cluster
  addLbl("Middlesstop", 0.747, 0.752, "village");
  addLbl("Ober Mine", 0.758, 0.761, "village");
  addLbl("Oberwiese", 0.748, 0.775, "village");
  addLbl("Neubrandenburg", 0.735, 0.779, "village");
  addLbl("Wurmgate", 0.754, 0.779, "village");
  addLbl("Deepdrift Wall", 0.742, 0.786, "village");
  addLbl("West Tarsalden", 0.763, 0.783, "village");
  addLbl("Tarsalden Mines", 0.776, 0.779, "village");
  addLbl("East Tarsalden", 0.789, 0.782, "village");
  addLbl("Wasteburg", 0.766, 0.790, "village");
  addLbl("Draco Town", 0.785, 0.788, "village");

  // Southern & Western Peninsula Towns & Landmarks
  addLbl("The Warf", 0.722, 0.804, "village");
  addLbl("Forest of Derra", 0.703, 0.817, "village");
  addLbl("Kesserdeep", 0.688, 0.836, "village");
  addLbl("Maelthorn", 0.669, 0.848, "village");
  addLbl("RosenWren", 0.714, 0.836, "village");
  addLbl("Bilgehall", 0.724, 0.828, "village");
  addLbl("Shiveracre", 0.731, 0.821, "village");
  addLbl("Vigilset", 0.766, 0.805, "village");
  addLbl("Manawich", 0.752, 0.830, "village");
  addLbl("Mortarfeld", 0.772, 0.816, "village");
  addLbl("Basalthear", 0.778, 0.830, "village");
  addLbl("Easterburn", 0.774, 0.845, "village");
  addLbl("CovenWall", 0.794, 0.851, "village");
  addLbl("Hazelwren", 0.771, 0.861, "village");
  addLbl("Oakenhear", 0.755, 0.857, "village");
  addLbl("Rustfer", 0.735, 0.852, "village");
  addLbl("Obsidianrim Tree", 0.721, 0.865, "village");
  addLbl("Elderfall", 0.728, 0.884, "village");
  addLbl("Sabreroth", 0.771, 0.879, "village");

  // Outer Eastern & Southern Archipelago Labels
  addLbl("Longvein", 0.905, 0.576, "village");
  addLbl("Astra Lane", 0.909, 0.612, "village");
  addLbl("Shiverstow", 0.894, 0.620, "village");
  addLbl("Arginkeep", 0.927, 0.625, "village");
  addLbl("Rockyfirth", 0.911, 0.642, "village");
  addLbl("Silverscot", 0.876, 0.680, "village");
  addLbl("Gloomscot", 0.905, 0.668, "village");
  addLbl("Warmfall", 0.933, 0.666, "village");
  addLbl("Pilferlot", 0.700, 0.890, "village");
  addLbl("Bowbell", 0.678, 0.916, "village");
  addLbl("Underhear", 0.690, 0.930, "village");

  // ---------------------------------------------------------------------------
  // 9) PASS 3 — FULL MAP-WIDE RENAMED / RELOCATED & NEWLY APPEARED LABELS!
  // ---------------------------------------------------------------------------
  // 9a. Major Title, Ocean & Renamed Hero Titles
  const titlePt = pngToCell(0.242, 0.905);
  world.labels.push({
    id: "full-lbl-title",
    text: "Tro'fraderra",
    x: titlePt.x,
    y: titlePt.y,
    category: "banner",
    fontFamily: labelFont,
    fontSizePx: 54,
    colorHex: "#14100C",
    outlineColorHex: "#F1E3BE",
    outlineWidth: 2.8,
    letterSpacing: 1.8,
    italic: false,
    bold: true,
    uppercase: false,
    rotationDeg: 0,
    curveBend: 0,
    boxStyle: "none",
    opacity: 1,
    shadowColorHex: "rgba(0,0,0,0.55)",
  });
  // Cardinal Compass Letters around tall SW Starburst Compass Rose (generous margin from Travel Legend!)
  addLbl("N", 0.092, 0.735, "region", { italic: true });
  addLbl("S", 0.092, 0.946, "region", { italic: true });
  addLbl("W", 0.036, 0.840, "region", { italic: true });
  addLbl("E", 0.148, 0.840, "region", { italic: true });

  // Ocean Titles (crisp warm antique gold matching 3-7-25!)
  const addOceanTitle = (text: string, u: number, v: number, size = 21.5) => {
    const pt = pngToCell(u, v);
    world.labels.push({
      id: `full-lbl-${++lblIdx}`,
      text,
      x: pt.x,
      y: pt.y,
      category: "ocean",
      fontFamily: labelFont,
      fontSizePx: size,
      colorHex: "#A88B4D",
      outlineColorHex: "#15110D",
      outlineWidth: 2.0,
      letterSpacing: 1.0,
      italic: true,
      bold: true,
      uppercase: false,
      rotationDeg: 0,
      curveBend: 0,
      boxStyle: "none",
      opacity: 0.94,
      shadowColorHex: "rgba(0,0,0,0.55)",
      lineHeight: 1.05,
    });
  };
  addOceanTitle("Mooring Rings", 0.095, 0.096, 16.5);
  addOceanTitle("Northern Call", 0.330, 0.088, 21.5);
  addOceanTitle("Tragedy Ocean", 0.728, 0.140, 21.5);
  addOceanTitle("Patina\nSea", 0.125, 0.400, 21.5);
  addOceanTitle("Somber Sea", 0.846, 0.478, 22.0);
  addOceanTitle("Leviathan's\nExpanse", 0.386, 0.796, 21.5);

  // Renamed & Relocated Landmarks
  addLbl("Emberwake Island", 0.533, 0.138, "city");
  addLbl("Umbrathorn\nForest", 0.580, 0.286, "city");
  addLbl("Loch\nMoonshroud", 0.656, 0.264, "town");
  addLbl("Giant's Peak", 0.538, 0.336, "city");
  addLbl("The World's\nBreath", 0.415, 0.706, "town");

  // 9b. Sector 1 New Villages (NW Galerough / Oscarbon / Ferrorim)
  const newMainlandLabels: Array<[string, number, number]> = [
    ["Black Sky\nVillage", 0.274, 0.188],
    ["Junlge Grove", 0.301, 0.244],
    ["Arrow Springs", 0.348, 0.228],
    ["Ulstermouth", 0.343, 0.252],
    ["Marshborough", 0.355, 0.268],
    ["Bovinbury", 0.349, 0.306],
    ["Brotherwheel", 0.182, 0.338],
    ["Needlenaulde", 0.212, 0.338],
    ["Sisterharbor", 0.236, 0.338],
    ["Griffinville", 0.273, 0.330],
    ["Onyxglen", 0.285, 0.341],
    ["Markenglade", 0.296, 0.376],
    ["Season's Enclave", 0.331, 0.382],
    ["Galeacre", 0.237, 0.386],
    ["Cloverswade", 0.256, 0.402],
    ["Mulderburn", 0.365, 0.398],
    // Sector 2 (Emberwake / North Coast / Pewterlet / Umbrathorn)
    ["Arden City", 0.538, 0.103],
    ["Hearthfire", 0.525, 0.128],
    ["Port Tumble", 0.553, 0.151],
    ["Needleloft", 0.451, 0.180],
    ["Devilstar", 0.474, 0.197],
    ["Brazenby", 0.532, 0.183],
    ["Waldenview", 0.527, 0.199],
    ["Willowfort", 0.567, 0.192],
    ["Goldhost", 0.614, 0.191],
    ["Bismuthbridge", 0.634, 0.181],
    ["Granitewood", 0.511, 0.216],
    ["Oberscar", 0.583, 0.219],
    ["Mesaford", 0.625, 0.209],
    ["Alpinford", 0.692, 0.204],
    ["Yertleden", 0.435, 0.236],
    ["Tarsalmere", 0.483, 0.258],
    ["Northerspell", 0.537, 0.244],
    ["Managulch", 0.573, 0.250],
    ["Aureawood", 0.615, 0.239],
    ["Cindermont", 0.642, 0.220],
    ["Azureshire", 0.677, 0.223],
    ["Wurmrivier", 0.560, 0.267],
    ["Obsidianfirth", 0.601, 0.259],
    ["Elkenhorn", 0.654, 0.244],
    ["Deadcreek", 0.668, 0.281],
    ["Manahaven", 0.630, 0.315],
    ["Overshade", 0.660, 0.326],
    ["Blueshade", 0.376, 0.282],
    ["Eldergulch", 0.406, 0.361],
    ["Centarest", 0.449, 0.354],
    ["Cinnashear", 0.487, 0.327],
    ["Azureslate", 0.519, 0.364],
    ["Timberkeep", 0.657, 0.362],
    // Sector 3 (NE Coast / The Wilds / Creation Keys / East Coast)
    ["Slarkr\nAtoll", 0.858, 0.246],
    ["Blueacre", 0.746, 0.234],
    ["Talonberry", 0.761, 0.255],
    ["Southerbend", 0.742, 0.388],
    ["Netherloft", 0.780, 0.428],
    ["Wastespell", 0.802, 0.443],
    ["Pilferbreak", 0.758, 0.448],
    ["Umberpost", 0.728, 0.471],
    ["Locustgate", 0.663, 0.384],
    ["Branfirth", 0.695, 0.385],
    ["Vistacombe", 0.671, 0.422],
    ["Passionkeep", 0.680, 0.453],
    ["Ravenhaunt", 0.675, 0.511],
    ["Cinderfirth", 0.672, 0.583],
    ["Chastendrift", 0.662, 0.608],
    ["Lichennest", 0.642, 0.625],
    // Sector 4 (West Coast / Patina Sea / Dazai / Galefeld)
    ["Bluehear", 0.172, 0.415],
    ["Smitherscross", 0.180, 0.433],
    ["Frigidmell", 0.155, 0.478],
    ["Swinecrag", 0.167, 0.533],
    ["Redrim", 0.151, 0.594],
    ["Pegabane", 0.173, 0.663],
    ["Javelinspell", 0.157, 0.680],
    ["Bilgevale", 0.234, 0.462],
    ["Shortkirk", 0.207, 0.540],
    ["Wurmstar", 0.234, 0.553],
    ["Middlesborne", 0.188, 0.571],
    ["Coalhaunt", 0.235, 0.569],
    ["Willowbreak", 0.188, 0.587],
    ["Slitherburn", 0.215, 0.584],
    ["Opalsong", 0.222, 0.612],
    ["Fastingford", 0.258, 0.642],
    ["Shadowpoint", 0.360, 0.696],
    ["Smoulderport", 0.376, 0.667],
    ["Overbreak", 0.272, 0.506],
    ["Pewterfell", 0.285, 0.456],
    ["Tumblehollow", 0.351, 0.506],
    ["Starforge", 0.295, 0.575],
    ["Frigidfell", 0.326, 0.589],
    ["Warmsong", 0.270, 0.614],
    ["Brazenwilde", 0.348, 0.607],
    ["Javerbane", 0.330, 0.623],
    ["Vigilgrew", 0.347, 0.640],
    ["Necroport", 0.366, 0.630],
    // Sector 5 & 6 (Central & East-Central Mainland)
    ["Mystlock", 0.382, 0.381],
    ["The Boulders", 0.578, 0.391],
    ["Flame's End", 0.598, 0.443],
    ["Vigilborough", 0.544, 0.464],
    ["Harmony's Rest", 0.592, 0.502],
    ["Littlerootbluff", 0.625, 0.493],
    ["Hazel Abbey", 0.467, 0.422],
    ["Halcyrivier", 0.486, 0.408],
    ["Thundervein", 0.463, 0.473],
    ["Ignoblecrest", 0.487, 0.498],
    ["Basaltstep", 0.380, 0.496],
    ["Pega City", 0.441, 0.510],
    ["Knighthear", 0.381, 0.549],
    ["Crimson Lane", 0.402, 0.562],
    ["Bovinloft", 0.431, 0.553],
    ["Ghoulhurst", 0.452, 0.565],
    ["Arisshire", 0.476, 0.538],
    ["Vassalloft", 0.493, 0.548],
    ["Arcanlaide", 0.534, 0.534],
    ["Trappercrest", 0.553, 0.552],
    ["Dukewood", 0.499, 0.590],
    ["Ishtadale", 0.530, 0.605],
    ["Muddeep", 0.515, 0.618],
    ["Mortarhide", 0.503, 0.628],
    ["Potter Town", 0.545, 0.640],
    ["Griffinlow", 0.565, 0.626],
    ["Pinnamell", 0.595, 0.612],
    ["Gypsumpoint", 0.604, 0.666],
  ];
  for (const [txt, u, v] of newMainlandLabels) {
    addLbl(txt, u, v, "village");
  }

  const outPath = path.resolve("Trofraderra_Restored.dcmap");
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2), "utf8");
  const sizeMb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
  console.log(
    `4) Saved ${outPath} (${sizeMb} MB) — ${wCells}x${hCells} cells, ${symIdx} new BR symbols, ${trIdx} BR trails, ${bsIdx} BR biomes, ${lblIdx} BR labels!`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
