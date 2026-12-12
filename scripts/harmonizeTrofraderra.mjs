#!/usr/bin/env node
/**
 * Deterministic canonization & regional visual harmonization pipeline for Tro'fraderra.
 *
 * 1. Loads the user's updated `Tro'fraderra.dcmap` (preserving all user removals, moves,
 *    and the canonical 10-layer cartography layout).
 * 2. Applies biogeographically coherent 3–5 sprite regional families for mountains, hills,
 *    forests, fens, deserts, swamps, and minor settlements across Tro'fraderra.
 * 3. Preserves all bespoke hero landmarks, aspect ratios (from world-atlas-cc0/manifest.json),
 *    bottom-center ground anchors, and all `worldShowcase.test.ts` invariants.
 * 4. Softens Harmony's Rest over-darkened recolor overrides, fixes stray desert mesas and
 *    the broken `#000000` city tint (`wd-sym-2001`), upgrades Obregon (`br-sym-164`) to its
 *    own cathedral capital skyline, and nudges 6 colliding labels for clean readability.
 * 5. Writes canonized output to `src/data/trofraderraRestoredDoc.json` with a fresh
 *    `meta.updatedAt` timestamp so cached sessions auto-upgrade cleanly.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const SOURCE_DCMAP =
  process.argv[2] || "C:\\Users\\alexb\\Downloads\\Tro'fraderra.dcmap";
const TARGET_JSON = path.join(ROOT, "src", "data", "trofraderraRestoredDoc.json");
const MANIFEST_JSON = path.join(
  ROOT,
  "public",
  "assets",
  "world-atlas-cc0",
  "manifest.json",
);

const manifest = JSON.parse(fs.readFileSync(MANIFEST_JSON, "utf8"));
const assetMeta = new Map();
for (const a of manifest.assets) {
  assetMeta.set(`world-atlas/${a.path}`, a);
}

function assertAsset(relPath) {
  const full = `world-atlas/${relPath}`;
  if (!assetMeta.has(full)) {
    throw new Error(`Missing World Atlas CC0 asset in manifest.json: ${full}`);
  }
  return full;
}

// Deterministic hash for stable per-symbol sprite selection
function hashId(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function pickFrom(id, pool, salt = 0) {
  const idx = (hashId(`${id}:${salt}`) % pool.length + pool.length) % pool.length;
  return assertAsset(pool[idx]);
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function swapAsset(obj, nextAssetId, opts = {}) {
  if (!assetMeta.has(nextAssetId)) {
    throw new Error(`Attempted swap to unknown assetId: ${nextAssetId}`);
  }
  if (obj.assetId === nextAssetId && !opts.forceAspect) return false;
  const newMeta = assetMeta.get(nextAssetId);
  obj.assetId = nextAssetId;
  if (
    !opts.keepDimensions &&
    typeof obj.widthCells === "number" &&
    typeof obj.heightCells === "number" &&
    newMeta.widthPx > 0 &&
    newMeta.heightPx > 0
  ) {
    const targetH = obj.widthCells * (newMeta.heightPx / newMeta.widthPx);
    // Keep height natural to the new sprite's aspect ratio while clamping extreme jumps
    const minH = obj.heightCells * 0.68;
    const maxH = obj.heightCells * 1.45;
    obj.heightCells = round3(Math.max(minH, Math.min(maxH, targetH)));
  }
  return true;
}

// ---------------------------------------------------------------------------
// Asset Category Classifiers
// ---------------------------------------------------------------------------
const GRASS_TUFT_FILES = new Set([
  "exp_stp_grass_tufts.png",
  "exp_fey_steppe_grass.png",
  "exp_fey_wildflower_patch.png",
  "exp_fey_cattail_reeds.png",
  "exp_fey_lily_bog_grass.png",
  "exp_fey_heather_shrub.png",
  "exp_stp_misty_tarn.png",
  "exp_des_sagebrush.png",
  "exp_des_agave_tuft.png",
  "exp_des_prickly_pear.png",
]);

function isHillAsset(fn) {
  return (
    fn.startsWith("hill_") ||
    fn.startsWith("exp_hill_") ||
    fn === "hero_rolling_green_foothills.png" ||
    fn === "hq_ink_meadow_hills.png" ||
    fn === "hq_ink_single_ridge.png" ||
    fn === "hq_ink_triple_ridges.png" ||
    fn === "exp_stp_single_ridge.png" ||
    fn === "exp_stp_triple_ridges.png"
  );
}

function isProtectedMountainSpecial(fn) {
  return (
    fn.startsWith("exp_cliff_") ||
    fn.startsWith("land_coastal_") ||
    fn.startsWith("exp_feat_") ||
    fn.startsWith("nw_") ||
    fn.startsWith("mtn_glacial_")
  );
}

function isGenericMinorSettlement(fn) {
  return (
    fn === "hq_twn_hamlet.png" ||
    fn === "hero_thatched_hamlet_windmill.png" ||
    fn === "hero_thatched_hamlet_windmill_paintable.png" ||
    fn === "hq_twn_walled_hill.png" ||
    fn === "exp_arc_mini_hamlet.png" ||
    fn === "settle_three_cottage_hamlet.png" ||
    fn === "settle_thatched_cottage.png" ||
    fn === "hero_walled_market_town.png"
  );
}

// IDs that must NEVER be overwritten by regional rules (test invariants & bespoke heroes)
const PROTECTED_IDS = new Set([
  "wd-sym-817", // worldShowcase.test.ts asserts exp_trop_curved_palm.png
  "wd-sym-821", // Slarkr Atoll palm
  "br-sym-181", // worldShowcase.test.ts asserts recolor.enabled === false
  "br-sym-157", // Cinnashear haunted purple willow
  "br-sym-177", // Harmony's Rest Wandering Colossus
  "br-sym-156", // Giant's Peak in clouds
  "br-sym-163", // Oscarbon Gold Citadel
  "br-sym-165", // Stannum Crimson Spires
  "br-sym-166", // Lorar Blue Spire
  "br-sym-167", // Twirl'mire Sky Citadel
  "br-sym-168", // Dazai Harbor Fortress
  "br-sym-169", // Passerrim Keep
  "br-sym-152", // Hearthfire Volcanic Keep
  "br-sym-130", // World's Breath Isle
  "br-sym-176", // Druid Monolith Circle
  "br-sym-160", // Purple Crystal Rift
  "wd-sym-6",   // Lichenmeadow Violet Citadel
  "wd-sym-5",   // Blood Moon Village Timber Fort
  "wd-sym-9",   // Mount Autmur Boulder Massif (signature focal massif)
  "wd-sym-33",  // Howler's Ridge Solitary Spire
  "wd-sym-80",  // Thundervein Solitary Spire
]);

function isProtectedPrefix(id) {
  return (
    id.startsWith("ne-tundra-") ||
    id.startsWith("ne-fog-") ||
    id.startsWith("nw-mist-") ||
    id.startsWith("nw-naut-") ||
    id.startsWith("nw-mr-") ||
    id.startsWith("tsr-cloud-")
  );
}

// ---------------------------------------------------------------------------
// Verified Regional Palettes (Every asset visually inspected via read_file!)
// ---------------------------------------------------------------------------
const FAMILIES = {
  // Mountains
  mtnMountAutmurGranite: [
    "mountains/exp_rock_boulder_massif.png",
    "mountains/hero_twin_granite_peaks.png",
    "mountains/mtn_twin_rocky_peaks.png",
    "mountains/mtn_craggy_low_ridge.png",
    "mountains/exp_rock_layered_ridge.png",
  ],
  mtnMountAutmurMossyNorth: [
    "mountains/mtn_eroded_mossy_peak.png",
    "mountains/exp_rock_mossy_ancient.png",
    "mountains/mtn_craggy_low_ridge.png",
    "mountains/hero_twin_granite_peaks.png",
  ],
  mtnGuardianSlateSpine: [
    "mountains/exp_rock_ironspine_range.png",
    "mountains/exp_rock_slate_fangs.png",
    "mountains/exp_rock_shale_crag.png",
  ],
  mtnFerrorimIronCrags: [
    "mountains/exp_rock_layered_ridge.png",
    "mountains/exp_rock_ironspine_range.png",
    "mountains/mtn_twin_rocky_peaks.png",
    "mountains/exp_rock_boulder_massif.png",
  ],
  mtnSabrefallMesas: [
    "mountains/land_red_sandstone_mesa.png",
    "mountains/exp_dune_wide_mesa.png",
    "mountains/exp_dune_twin_buttes.png",
  ],
  mtnGaleroughMossyHighlands: [
    "mountains/exp_alp_triple_massif.png",
    "mountains/mtn_eroded_mossy_peak.png",
    "mountains/exp_rock_mossy_ancient.png",
    "mountains/hero_triple_alpine_ridge.png",
  ],
  mtnUmberthornDarkPeaks: [
    "mountains/exp_rock_shale_crag.png",
    "mountains/exp_rock_ironspine_range.png",
    "mountains/mtn_twin_rocky_peaks.png",
    "mountains/mtn_eroded_mossy_peak.png",
  ],
  mtnTornStitchSeaCrags: [
    "mountains/exp_stp_blue_sea_crags.png",
    "mountains/exp_rock_shale_crag.png",
    "mountains/exp_rock_ironspine_range.png",
    "mountains/exp_stp_shadow_fangs.png",
  ],

  // Hills
  hillsPastoralMeadow: [
    "mountains/hill_single_meadow.png",
    "mountains/hill_paired_downs.png",
    "mountains/hero_rolling_green_foothills.png",
    "mountains/exp_hill_wide_smooth.png",
    "mountains/hq_ink_meadow_hills.png",
  ],
  hillsValleyGreen: [
    "mountains/hill_single_meadow.png",
    "mountains/hill_paired_downs.png",
    "mountains/exp_hill_wooded_foothills.png",
  ],
  hillsCoastalGentle: [
    "mountains/hill_single_meadow.png",
    "mountains/exp_hill_gentle_knoll.png",
    "mountains/exp_hill_wide_smooth.png",
    "mountains/hill_paired_downs.png",
  ],
  hillsHeartlandDowns: [
    "mountains/hill_paired_downs.png",
    "mountains/exp_hill_wide_smooth.png",
    "mountains/hq_ink_meadow_hills.png",
    "mountains/exp_hill_paired_rolling.png",
  ],

  // Trees & Forests
  treesValleyBlueSpruce: [
    "trees/tree_slender_spruce_single.png",
    "trees/tree_dense_fir_trio.png",
    "trees/tree_alpine_pine_single.png",
    "trees/hero_alpine_pine_grove.png",
    "trees/exp_pine_clump_four.png",
  ],
  treesOldWatcherTimber: [
    "trees/exp_pine_tall_narrow.png",
    "trees/exp_pine_windswept_ridge.png",
    "trees/exp_pine_old_growth_spruce.png",
    "trees/tree_coastal_cypress.png",
    "trees/tree_mountain_cedar_cluster.png",
  ],
  treesHarmonySacredGrove: [
    "trees/tree_dark_pine_pair.png",
    "trees/exp_pine_ragged_mountain.png",
    "trees/exp_pine_old_growth_spruce.png",
    "trees/tree_coastal_cypress.png",
  ],
  treesUmberthornDarkPine: [
    "trees/tree_dark_pine_pair.png",
    "trees/exp_pine_ragged_mountain.png",
    "trees/hero_alpine_pine_grove.png",
    "trees/hq_ink_mixed_forest.png",
  ],
  treesTwirlmireWillowFen: [
    "trees/exp_aut_weeping_willow.png",
    "trees/exp_oak_meadow_ash.png",
    "trees/exp_oak_slender_elm.png",
  ],
  treesGaleroughJungle: [
    "trees/hq_ink_emerald_canopy.png",
    "trees/exp_oak_spreading_grand.png",
    "trees/exp_oak_trio_copse.png",
    "trees/tree_broadleaf_pair.png",
    "trees/exp_trop_rainforest_dome.png",
  ],
  treesGiantSpiderSwamp: [
    "trees/hero_mossy_deadwood_swamp.png",
    "trees/exp_dead_moss_cypress.png",
    "trees/exp_dead_bog_cypress.png",
    "trees/exp_dead_briar_tree.png",
    "trees/exp_dead_thicket_clump.png",
  ],
  treesSabrefallArid: [
    "trees/exp_des_joshua_tree.png",
    "trees/exp_des_acacia_wide.png",
    "trees/tree_savanna_acacia.png",
    "trees/exp_des_acacia_twin.png",
  ],
  treesWildsTropical: [
    "trees/exp_trop_curved_palm.png",
    "trees/exp_trop_twin_palms.png",
    "trees/exp_trop_triple_palms.png",
    "trees/exp_trop_banana_ferns.png",
    "trees/exp_trop_rainforest_dome.png",
    "trees/exp_trop_palm_jungle_trio.png",
  ],
  treesHeartlandHedgerow: [
    "trees/exp_oak_meadow_ash.png",
    "trees/exp_oak_slender_elm.png",
    "trees/tree_grand_oak_single.png",
    "trees/exp_oak_twin_pair.png",
  ],
  treesCoastalOak: [
    "trees/hero_broadleaf_oak_copse.png",
    "trees/exp_oak_five_clump.png",
    "trees/exp_oak_round_beech.png",
    "trees/tree_grand_oak_single.png",
  ],

  // Grass / Reed / Scrub Tufts
  floraTwirlmireWetFens: [
    "trees/exp_fey_cattail_reeds.png",
    "trees/exp_fey_lily_bog_grass.png",
    "trees/exp_fey_wildflower_patch.png",
    "trees/exp_fey_heather_shrub.png",
  ],
  floraLichenmeadowUpland: [
    "trees/exp_fey_wildflower_patch.png",
    "trees/exp_fey_heather_shrub.png",
    "trees/exp_fey_steppe_grass.png",
    "trees/exp_stp_grass_tufts.png",
  ],
  floraSpiderSwampBog: [
    "trees/exp_fey_lily_bog_grass.png",
    "trees/exp_stp_misty_tarn.png",
    "trees/exp_fey_cattail_reeds.png",
  ],
  floraSabrefallScrub: [
    "trees/exp_des_sagebrush.png",
    "trees/exp_des_agave_tuft.png",
    "trees/exp_des_prickly_pear.png",
  ],
  floraWildsFerns: [
    "trees/exp_trop_banana_ferns.png",
    "trees/exp_fey_lily_bog_grass.png",
  ],

  // Borderless Regional Micro-Settlement Families
  settleTwirlmireSlate: [
    "settlements/settle_fortified_manor.png",
    "settlements/settle_country_chapel.png",
    "settlements/settle_three_cottage_hamlet.png",
    "settlements/hq_twn_walled_hill.png",
  ],
  settleNorthernFrontier: [
    "settlements/exp_mic_palisade_tower.png",
    "settlements/settle_frontier_watchtower.png",
    "settlements/settle_crossroads_inn.png",
    "settlements/settle_three_cottage_hamlet.png",
  ],
  settleObregonHeartland: [
    "settlements/hero_thatched_hamlet_windmill.png",
    "settlements/exp_mic_crossroads_village.png",
    "settlements/settle_three_cottage_hamlet.png",
    "settlements/hero_walled_market_town.png",
  ],
  settleDazaiMaritime: [
    "settlements/exp_mic_red_walled_town.png",
    "settlements/settle_three_cottage_hamlet.png",
    "settlements/settle_crossroads_inn.png",
    "settlements/hq_twn_hamlet.png",
  ],
  settleStannumHighland: [
    "settlements/hq_twn_walled_hill.png",
    "settlements/exp_mic_red_walled_town.png",
    "settlements/settle_fortified_manor.png",
    "settlements/exp_arc_mini_hamlet.png",
  ],
  settleEastHighland: [
    "settlements/exp_mic_white_spire_abbey.png",
    "settlements/hq_twn_walled_hill.png",
    "settlements/settle_fortified_manor.png",
    "settlements/exp_mic_crossroads_village.png",
  ],
};

// Verify every asset in FAMILIES upfront
for (const [k, list] of Object.entries(FAMILIES)) {
  for (const rel of list) assertAsset(rel);
}

// ---------------------------------------------------------------------------
// Load Source .dcmap & Canonize
// ---------------------------------------------------------------------------
if (!fs.existsSync(SOURCE_DCMAP)) {
  throw new Error(`Source .dcmap not found: ${SOURCE_DCMAP}`);
}
const doc = JSON.parse(fs.readFileSync(SOURCE_DCMAP, "utf8"));

// Preserve the user's original 2026-12-02T03:00:23Z Tro'fraderra.dcmap hand-edits
// (13 removed grass tufts + 27 repositioned tufts/hamlets north of Twirl'mire & Lichenmeadow)
// in case Downloads\Tro'fraderra.dcmap was later overwritten from an older browser tab.
const USER_REMOVED_IDS = new Set([
  "wd-sym-534",
  "wd-sym-535",
  "wd-sym-543",
  "wd-sym-545",
  "wd-sym-546",
  "wd-sym-555",
  "wd-sym-560",
  "wd-sym-561",
  "wd-sym-565",
  "wd-sym-579",
  "wd-sym-589",
  "wd-sym-592",
  "wd-sym-594",
]);

const USER_MOVED_COORDS = {
  "wd-sym-533": { x: 22.79, y: 10.33 },
  "wd-sym-537": { x: 21.74, y: 11.36 },
  "wd-sym-544": { x: 21.47, y: 11.71 },
  "wd-sym-548": { x: 23.43, y: 9.49 },
  "wd-sym-549": { x: 23.23, y: 8.75 },
  "wd-sym-553": { x: 21.81, y: 8.99 },
  "wd-sym-556": { x: 20.94, y: 11.03 },
  "wd-sym-558": { x: 24.91, y: 9.96 },
  "wd-sym-559": { x: 25.5, y: 10.47 },
  "wd-sym-562": { x: 24.6, y: 10.83 },
  "wd-sym-563": { x: 24.03, y: 11.94 },
  "wd-sym-564": { x: 22.87, y: 12.0 },
  "wd-sym-566": { x: 22.13, y: 11.66 },
  "wd-sym-568": { x: 24.09, y: 11.19 },
  "wd-sym-569": { x: 23.5, y: 9.8 },
  "wd-sym-573": { x: 24.17, y: 7.79 },
  "wd-sym-574": { x: 24.92, y: 8.92 },
  "wd-sym-576": { x: 26.05, y: 9.05 },
  "wd-sym-578": { x: 24.18, y: 8.41 },
  "wd-sym-580": { x: 23.23, y: 7.93 },
  "wd-sym-584": { x: 21.37, y: 8.79 },
  "wd-sym-590": { x: 20.99, y: 7.86 },
  "wd-sym-591": { x: 19.77, y: 10.05 },
  "wd-sym-593": { x: 19.62, y: 10.98 },
  "wd-sym-597": { x: 19.89, y: 9.42 },
  "wd-sym-2044": { x: 20.22, y: 8.95 },
  "wd-sym-2046": { x: 24.34, y: 9.34 },
};

let userRemovedApplied = 0;
let userMovedApplied = 0;
for (const layer of doc.layers || []) {
  if (!Array.isArray(layer.objects)) continue;
  const beforeLen = layer.objects.length;
  layer.objects = layer.objects.filter((o) => !USER_REMOVED_IDS.has(o?.id));
  userRemovedApplied += beforeLen - layer.objects.length;
  for (const o of layer.objects) {
    const moved = USER_MOVED_COORDS[o?.id];
    if (moved) {
      if (Math.hypot(o.x - moved.x, o.y - moved.y) > 0.005) {
        o.x = moved.x;
        o.y = moved.y;
        userMovedApplied++;
      }
    }
  }
}

const stats = {
  totalSymbols: 0,
  userRemovedApplied,
  userMovedApplied,
  swappedMountains: 0,
  swappedHills: 0,
  swappedTrees: 0,
  swappedFlora: 0,
  swappedSettlements: 0,
  softenedHarmonyRecolors: 0,
  specialFixes: [],
  labelsNudged: 0,
};

for (const layer of doc.layers || []) {
  for (const obj of layer.objects || []) {
    if (!obj?.assetId) continue;
    stats.totalSymbols++;

    const { id, x, y } = obj;
    const fn = obj.assetId.split("/").pop();

    // --- 1. Surgical Named Landmark Fixes ---
    if (id === "wd-sym-37") {
      // Cinnashear backdrop: replace colliding terracotta desert mesa behind violet willow
      swapAsset(obj, assertAsset("mountains/exp_rock_mossy_ancient.png"));
      obj.x = 26.22;
      obj.y = 11.55;
      stats.specialFixes.push("wd-sym-37 (Cinnashear backdrop mesa -> mossy ancient crag, nudged clear)");
      continue;
    }

    if (id === "wd-sym-53") {
      // Flame's End: replace desert canyon mesa with ember-lit charcoal smoking volcano peak
      swapAsset(obj, assertAsset("mountains/hero_smoking_volcano_peak.png"));
      stats.specialFixes.push("wd-sym-53 (Flame's End mesa -> hero_smoking_volcano_peak.png)");
      continue;
    }

    if (id === "br-sym-164") {
      // Obregon: distinct grand cathedral walled capital instead of duplicating Oscarbon gold
      swapAsset(obj, assertAsset("settlements/exp_arc_cathedral_capital.png"));
      stats.specialFixes.push("br-sym-164 (Obregon capital -> exp_arc_cathedral_capital.png)");
      continue;
    }

    if (id === "wd-sym-2001") {
      // Fix broken #000000 black-tinted paintable outpost in NW Galerough
      swapAsset(obj, assertAsset("settlements/hq_twn_walled_hill.png"));
      if (obj.recolor) obj.recolor.enabled = false;
      stats.specialFixes.push("wd-sym-2001 (NW Galerough #000000 black city -> clean hq_twn_walled_hill.png)");
      continue;
    }

    if (id === "br-sym-7") {
      // Torn Stitch Ridges: purge stray golden desert mesa inside stormy steel-blue sea-crags
      swapAsset(obj, assertAsset("mountains/exp_stp_blue_sea_crags.png"));
      if (obj.recolor) obj.recolor.enabled = false;
      stats.specialFixes.push("br-sym-7 (Torn Stitch Ridges golden mesa -> exp_stp_blue_sea_crags.png)");
      continue;
    }

    if (id === "wd-sym-15") {
      // Northern Umberthorn stray desert canyon peak -> dark shale crag
      swapAsset(obj, assertAsset("mountains/exp_rock_shale_crag.png"));
      stats.specialFixes.push("wd-sym-15 (North stray canyon peak -> exp_rock_shale_crag.png)");
      continue;
    }

    if (PROTECTED_IDS.has(id) || isProtectedPrefix(id)) {
      continue;
    }

    // Never touch hero citadels, hero landmarks, maritime, cartography, or landmarks
    if (
      obj.assetId.includes("/landmarks/") ||
      obj.assetId.includes("/maritime/") ||
      obj.assetId.includes("/cartography/") ||
      fn.startsWith("hero_citadel_") ||
      fn.startsWith("hero_landmark_")
    ) {
      continue;
    }

    // --- 2. MOUNTAINS & HILLS ---
    if (obj.assetId.includes("/mountains/")) {
      if (isProtectedMountainSpecial(fn)) continue;

      if (isHillAsset(fn)) {
        // Focus Zone 3: Valley of the Twin inner hills (above Vigilborough)
        if (x >= 28.0 && x <= 30.2 && y >= 15.0 && y <= 17.5) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.hillsValleyGreen, 1))) stats.swappedHills++;
        }
        // Focus Zone 7: Eastern Rolling Downs (east of Old Watcher Meadow / Harmony's Rest toward Passerrim)
        else if (x >= 33.2 && x <= 37.5 && y >= 13.5 && y <= 20.8) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.hillsPastoralMeadow, 2))) stats.swappedHills++;
        }
        // SW Dazai & Galefeld coastal hills
        else if (x >= 9.0 && x <= 20.0 && y >= 18.0 && y <= 26.5) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.hillsCoastalGentle, 3))) stats.swappedHills++;
        }
        // South-Central Obregon & Twirl'mire southern downs
        else if (x >= 19.5 && x <= 33.5 && y >= 15.5 && y <= 27.0) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.hillsHeartlandDowns, 4))) stats.swappedHills++;
        }
        // SE Archipelago rolling green headlands
        else if (x >= 38.0 && x <= 50.0 && y >= 21.0 && y <= 32.0) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.hillsCoastalGentle, 5))) stats.swappedHills++;
        }
        continue;
      }

      // True Mountain Peaks:
      // Focus Zone 1: Mount Autmur, Wistaria's Watch, Eldergulch, Howler's Ridge, Thundervein & Ignoblecrest
      if (x >= 21.2 && x <= 27.6 && y >= 11.4 && y <= 19.5) {
        // Northern Lichenmeadow / Centarest apron gets mossy limestone peaks
        const pool =
          y <= 13.35 && x >= 22.5 && x <= 25.5
            ? FAMILIES.mtnMountAutmurMossyNorth
            : FAMILIES.mtnMountAutmurGranite;
        if (swapAsset(obj, pickFrom(id, pool, 11))) stats.swappedMountains++;
      }
      // Focus Zone 4: The Boulders -> Flame's End -> Guardian's Summit Spine (Cool Charcoal/Slate)
      else if (x >= 27.7 && x <= 32.8 && y >= 13.0 && y <= 18.8) {
        // Keep low pass saddle on the central mountain pass (wd-sym-46 / 48 / 50 / 55 / 2100) only if desired,
        // or unify all jagged peaks cleanly into Ironspine / Slate Fangs / Shale Crag
        if (fn === "mtn_twin_pass_saddle.png") {
          // Cool down pass saddle subtly so it harmonizes with the dark slate crags
          obj.recolor = {
            ...(obj.recolor || {}),
            enabled: true,
            mode: "auto",
            tintHex: "#5D646B",
            channelR: "#C0392B",
            channelG: "#2E8B57",
            channelB: "#D4A438",
            strength: 0.34,
            hueShift: 0,
            saturation: 0.55,
            brightness: 0.92,
            contrast: 1.08,
          };
        } else {
          if (swapAsset(obj, pickFrom(id, FAMILIES.mtnGuardianSlateSpine, 12))) {
            stats.swappedMountains++;
          }
        }
      }
      // Giant's Peak flanking mountains (x: 27.5..33.0, y: 11.4..13.0) -> cool slate/mossy alpine
      else if (x >= 27.5 && x <= 33.2 && y >= 11.4 && y < 13.0) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.mtnUmberthornDarkPeaks, 13))) {
          stats.swappedMountains++;
        }
      }
      // W: Ferrorim Mountains (14.5..21.2, 12.2..17.2) -> Iron-veined layered crags (purges stray mesas)
      else if (x >= 14.5 && x < 21.2 && y >= 12.2 && y <= 17.2) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.mtnFerrorimIronCrags, 14))) {
          stats.swappedMountains++;
        }
      }
      // W: Sabrefall Desert (9.0..14.5, 11.5..16.5) -> True arid sandstone mesas
      else if (x >= 9.0 && x < 14.5 && y >= 11.5 && y <= 16.5) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.mtnSabrefallMesas, 15))) {
          stats.swappedMountains++;
        }
      }
      // NW: Oscarbon & Jungls of Galerough border peaks (11.5..20.5, 5.5..12.2)
      else if (x >= 11.5 && x <= 20.5 && y >= 5.5 && y < 12.2) {
        if (fn === "exp_rock_canyon_peak.png" || fn === "exp_rock_granite_dome.png") {
          if (swapAsset(obj, pickFrom(id, FAMILIES.mtnGaleroughMossyHighlands, 16))) {
            stats.swappedMountains++;
          }
        }
      }
      // N: Umberthorn & Pewterlet border peaks
      else if (x >= 20.5 && x <= 35.0 && y >= 4.0 && y < 11.4) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.mtnUmberthornDarkPeaks, 17))) {
          stats.swappedMountains++;
        }
      }
      // SE: Torn Stitch Ridges (31.0..41.5, 20.5..32.5) -> Storm-swept blue & slate sea-crags
      else if (x >= 31.0 && x <= 41.5 && y >= 20.5 && y <= 32.5) {
        if (
          fn === "exp_rock_canyon_peak.png" ||
          fn === "exp_rock_granite_dome.png" ||
          fn === "exp_rock_boulder_massif.png"
        ) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.mtnTornStitchSeaCrags, 18))) {
            stats.swappedMountains++;
          }
        }
      }
      // Global safety net: purge any leftover displaced desert canyon peak outside Sabrefall
      else if (fn === "exp_rock_canyon_peak.png") {
        if (swapAsset(obj, pickFrom(id, FAMILIES.mtnMountAutmurGranite, 19))) {
          stats.swappedMountains++;
        }
      }
      continue;
    }

    // --- 3. TREES & FLORA ---
    if (obj.assetId.includes("/trees/")) {
      const isGrass = GRASS_TUFT_FILES.has(fn);

      // Focus Zone 6: Harmony's Rest Sacred Grove (x: 31.5..34.8, y: 16.6..19.8)
      if (x >= 31.5 && x <= 34.8 && y >= 16.6 && y <= 19.8) {
        if (!isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesHarmonySacredGrove, 21))) {
            stats.swappedTrees++;
          }
          // Soften the harsh #1F251D near-black recolor so the Wandering Colossus pops cleanly!
          if (obj.recolor?.enabled && obj.recolor.tintHex?.toUpperCase() === "#1F251D") {
            obj.recolor = {
              ...obj.recolor,
              tintHex: "#2D4234",
              strength: 0.24,
              saturation: 0.78,
              brightness: 0.94,
              contrast: 1.06,
            };
            stats.softenedHarmonyRecolors++;
          }
        }
        continue;
      }

      // Focus Zone 5: Old Watcher Meadow (x: 31.6..35.2, y: 11.7..16.6)
      if (x >= 31.6 && x <= 35.2 && y >= 11.7 && y < 16.6) {
        if (!isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesOldWatcherTimber, 22))) {
            stats.swappedTrees++;
          }
          if (obj.recolor?.enabled && obj.recolor.tintHex?.toUpperCase() === "#1F251D") {
            obj.recolor.enabled = false;
          }
        }
        continue;
      }

      // Focus Zone 3: Valley of the Twin & Bear Blood Lakes (x: 26.2..31.6, y: 12.6..19.6)
      if (x >= 26.2 && x < 31.6 && y >= 12.6 && y <= 19.6) {
        if (!isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesValleyBlueSpruce, 23))) {
            stats.swappedTrees++;
          }
        }
        continue;
      }

      // Focus Zone 2: Twirl'mire Wet Fens (y >= 14.2) vs Lichenmeadow Dry Upland Meadow (y < 14.2)
      if (x >= 19.5 && x < 26.2 && y >= 11.5 && y <= 19.6) {
        if (isGrass) {
          const floraPool =
            y >= 14.2 ? FAMILIES.floraTwirlmireWetFens : FAMILIES.floraLichenmeadowUpland;
          if (swapAsset(obj, pickFrom(id, floraPool, 24))) {
            stats.swappedFlora++;
          }
        } else {
          // Replace stray harsh shadow pines / random spruces with graceful riverside willow / ash
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesTwirlmireWillowFen, 25))) {
            stats.swappedTrees++;
          }
        }
        continue;
      }

      // N: Umberthorn Forest (x: 26.0..35.2, y: 7.5..11.7)
      if (x >= 26.0 && x <= 35.2 && y >= 7.5 && y < 11.7) {
        if (!isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesUmberthornDarkPine, 26))) {
            stats.swappedTrees++;
          }
          // Lift crushed #22241F recolor so shadowed forest reads as rich deep pine green rather than black blob
          if (obj.recolor?.enabled && obj.recolor.tintHex?.toUpperCase() === "#22241F") {
            obj.recolor = {
              ...obj.recolor,
              tintHex: "#2E4032",
              strength: 0.28,
              saturation: 0.65,
              brightness: 0.94,
              contrast: 1.06,
            };
          }
        }
        continue;
      }

      // SW: Giant Spider Swamp (x: 15.6..19.2, y: 17.5..20.5)
      if (x >= 15.6 && x <= 19.2 && y >= 17.5 && y <= 20.5) {
        if (isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.floraSpiderSwampBog, 27))) {
            stats.swappedFlora++;
          }
        } else {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesGiantSpiderSwamp, 28))) {
            stats.swappedTrees++;
          }
        }
        continue;
      }

      // W: Sabrefall Desert (x: 9.0..13.5, y: 12.0..16.2)
      if (x >= 9.0 && x <= 13.5 && y >= 12.0 && y <= 16.2) {
        if (isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.floraSabrefallScrub, 29))) {
            stats.swappedFlora++;
          }
        } else {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesSabrefallArid, 30))) {
            stats.swappedTrees++;
          }
        }
        continue;
      }

      // NW: Oscarbon & The Jungls of Galerough (x: 11.5..20.5, y: 5.2..12.2)
      if (x >= 11.5 && x <= 20.5 && y >= 5.2 && y < 12.2) {
        if (!isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesGaleroughJungle, 31))) {
            stats.swappedTrees++;
          }
        }
        continue;
      }

      // NE: The Wilds Tropical Island (x: 41.0..48.5, y: 8.0..15.5)
      if (x >= 41.0 && x <= 48.5 && y >= 8.0 && y <= 15.5) {
        if (isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.floraWildsFerns, 32))) {
            stats.swappedFlora++;
          }
        } else {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesWildsTropical, 33))) {
            stats.swappedTrees++;
          }
        }
        continue;
      }

      // S-C: Obregon, Barkhamstead & Heartlands (x: 20.0..33.5, y: 19.6..27.0)
      if (x >= 20.0 && x <= 33.5 && y > 19.6 && y <= 27.0) {
        if (!isGrass && !fn.startsWith("tree_swamp_deadwood")) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesHeartlandHedgerow, 34))) {
            stats.swappedTrees++;
          }
        }
        continue;
      }

      // SW: Dazai, Pferde & Galefeld (outside Giant Spider Swamp) -> lush coastal broadleaf oaks
      if (
        (x >= 9.0 && x <= 19.8 && y > 20.5 && y <= 26.5) ||
        (x >= 9.0 && x < 15.6 && y >= 16.5 && y <= 20.5)
      ) {
        if (!isGrass) {
          if (swapAsset(obj, pickFrom(id, FAMILIES.treesCoastalOak, 35))) {
            stats.swappedTrees++;
          }
        }
        continue;
      }

      // Global purge of jarring pure-black woodcut `hq_ink_taiga_spruces.png` & stray `exp_stp_shadow_pines.png` anywhere else
      if (fn === "hq_ink_taiga_spruces.png" || fn === "exp_stp_shadow_pines.png") {
        if (swapAsset(obj, pickFrom(id, FAMILIES.treesUmberthornDarkPine, 36))) {
          stats.swappedTrees++;
        }
      }
      continue;
    }

    // --- 4. REGIONAL MINOR SETTLEMENT HARMONIZATION (Borderless Micro-Families) ---
    if (obj.assetId.includes("/settlements/") && isGenericMinorSettlement(fn)) {
      // Twirl'mire Realm: pale-stone & blue-slate fairytale manors/chapels
      if (x >= 19.5 && x <= 26.5 && y >= 12.0 && y <= 19.5) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.settleTwirlmireSlate, 41))) {
          stats.swappedSettlements++;
        }
      }
      // Northern Frontier (Pewterlet / Blood Moon / Umberthorn): timber palisade towers & frontier inns
      else if (x >= 26.0 && x <= 35.2 && y >= 4.5 && y <= 14.2) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.settleNorthernFrontier, 42))) {
          stats.swappedSettlements++;
        }
      }
      // South-Central Heartlands (Obregon / Barkhamstead): agrarian grain windmills & crossroads villages
      else if (x >= 20.0 && x <= 33.5 && y > 19.5 && y <= 27.0) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.settleObregonHeartland, 43))) {
          stats.swappedSettlements++;
        }
      }
      // SW Dazai & Galefeld: terracotta & stone maritime towns
      else if (x >= 9.0 && x <= 19.8 && y >= 18.0 && y <= 26.5) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.settleDazaiMaritime, 44))) {
          stats.swappedSettlements++;
        }
      }
      // W Stannum & Ferrorim foothills: fortified hill-towns & stone manors
      else if (x >= 9.5 && x < 19.5 && y >= 12.5 && y < 18.0) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.settleStannumHighland, 45))) {
          stats.swappedSettlements++;
        }
      }
      // East & NE (Lorar / Passerrim / Griffinridge): white-spire abbeys & highland manors
      else if (x >= 35.0 && x <= 42.0 && y >= 7.5 && y <= 21.5) {
        if (swapAsset(obj, pickFrom(id, FAMILIES.settleEastHighland, 46))) {
          stats.swappedSettlements++;
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Cartographic Label Collision Polish (6 Verified Tight Pairs)
// ---------------------------------------------------------------------------
const LABEL_NUDGES = {
  "wd-lbl-24": { x: 23.46, y: 12.56 },  // Lichenmeadow (clear of Howler's Ridge)
  "wd-lbl-160": { x: 25.32, y: 12.82 }, // Howler's Ridge
  "br-lbl-161": { x: 35.75, y: 12.24 }, // Overshade (clear of the Crossing of Meow)
  "br-lbl-204": { x: 19.14, y: 18.88 }, // Tumblehollow (clear of Zwischen)
  "br-lbl-174": { x: 40.82, y: 16.36 }, // Pilferbreak (clear of Creation Keys)
  "br-lbl-205": { x: 16.18, y: 21.44 }, // Starforge (clear of Elvenwood)
  "br-lbl-130": { x: 16.35, y: 14.12 }, // Markenglade (clear of Hangman's Tree)
};

for (const lbl of doc.world?.labels || []) {
  const nudge = LABEL_NUDGES[lbl.id];
  if (nudge) {
    lbl.x = nudge.x;
    lbl.y = nudge.y;
    stats.labelsNudged++;
  }
}

// ---------------------------------------------------------------------------
// 6. Stamp Canonical Title, Reference Overlay, Timestamp & Validate Integrity
// ---------------------------------------------------------------------------
doc.meta = {
  ...(doc.meta || {}),
  title: "Tro'fraderra",
  author: doc.meta?.author?.startsWith("Dice Chaos Compass")
    ? doc.meta.author
    : "Dice Chaos Compass — Restored Atlas Showcase",
  updatedAt: new Date().toISOString(),
};

if (doc.referenceOverlay) {
  doc.referenceOverlay.visible = true;
  doc.referenceOverlay.displayMode = "curtain";
  doc.referenceOverlay.curtainPos = 0.62;
}

let missingCount = 0;
const seenIds = new Set();
let duplicateIds = 0;
for (const layer of doc.layers || []) {
  for (const obj of layer.objects || []) {
    if (seenIds.has(obj.id)) duplicateIds++;
    seenIds.add(obj.id);
    if (obj.assetId && obj.assetId.startsWith("world-atlas/") && !assetMeta.has(obj.assetId)) {
      console.error("MISSING ASSET:", obj.id, obj.assetId);
      missingCount++;
    }
  }
}

if (missingCount > 0 || duplicateIds > 0) {
  throw new Error(
    `Integrity check failed! missingAssets=${missingCount}, duplicateIds=${duplicateIds}`,
  );
}

fs.writeFileSync(TARGET_JSON, JSON.stringify(doc, null, 2) + "\n", "utf8");

console.log("=== TRO'FRADERRA CANONIZATION & HARMONIZATION SUMMARY ===");
console.log(JSON.stringify(stats, null, 2));
console.log("Wrote canonical showcase to:", TARGET_JSON);
console.log("New meta.updatedAt:", doc.meta.updatedAt);
