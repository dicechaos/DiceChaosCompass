import { ensureWorldLabelsLayers } from "@/engine/layerMeta";
import type { DcMapDocument, WorldLabelCategory } from "@/types/map";
import rawTrofraderraRestoredDoc from "./trofraderraRestoredDoc.json";

const TROFRADERRA_RESTORED_TEMPLATE =
  rawTrofraderraRestoredDoc as unknown as DcMapDocument;

interface TrofraderraLabelMergeSpec {
  keepId: string;
  removeIds: string[];
  text: string;
  category: WorldLabelCategory;
  x?: number;
  y?: number;
  fontSizePx?: number;
}

const TROFRADERRA_LABEL_MERGES: readonly TrofraderraLabelMergeSpec[] = [
  // Category 1: Confirmed Slarkr Atoll 3-way duplicate -> single crisp multi-line label
  {
    keepId: "wd-lbl-171",
    removeIds: ["wd-lbl-176", "br-lbl-168"],
    text: "Slarkr\nAtoll",
    x: 46.22,
    y: 9.19,
    category: "city",
    fontSizePx: 6.8,
  },
  // Category 4: 28 split Wonderdraft multi-line fragment groups
  { keepId: "wd-lbl-47", removeIds: ["wd-lbl-126"], text: "The Jungls\nof Galerough", category: "region" },
  { keepId: "wd-lbl-48", removeIds: ["wd-lbl-112"], text: "The Straights\nof Revilis", category: "ocean" },
  { keepId: "wd-lbl-93", removeIds: ["wd-lbl-49"], text: "Mount\nAutmur", category: "mountain" },
  { keepId: "wd-lbl-80", removeIds: ["wd-lbl-81"], text: "Cresent Moon\nAbby", category: "city" },
  { keepId: "wd-lbl-53", removeIds: ["wd-lbl-85"], text: "from the\nMouth of Lowa", category: "river" },
  { keepId: "wd-lbl-54", removeIds: ["wd-lbl-95", "wd-lbl-94"], text: "the\nCrossing\nof Meow", category: "city" },
  { keepId: "wd-lbl-55", removeIds: ["wd-lbl-122", "wd-lbl-123"], text: "The\nInselberg\nof Eza", category: "mountain" },
  { keepId: "wd-lbl-60", removeIds: ["wd-lbl-90"], text: "Guardian's\nSummit", category: "mountain" },
  { keepId: "wd-lbl-83", removeIds: ["wd-lbl-84"], text: "Giant\nSpider Swamp", category: "region" },
  { keepId: "wd-lbl-91", removeIds: ["wd-lbl-92"], text: "Ferrorim\nMountains", category: "mountain" },
  { keepId: "wd-lbl-105", removeIds: ["wd-lbl-106"], text: "Temperbar\nBay", category: "ocean" },
  { keepId: "wd-lbl-108", removeIds: ["wd-lbl-109"], text: "Highblaze\nTrail", category: "city" },
  { keepId: "wd-lbl-110", removeIds: ["wd-lbl-111"], text: "Giant's\nFall", category: "city" },
  { keepId: "wd-lbl-113", removeIds: ["wd-lbl-114"], text: "Black Sand\nIsle", category: "city" },
  { keepId: "wd-lbl-115", removeIds: ["wd-lbl-116"], text: "Athira\nFalls", category: "river" },
  { keepId: "wd-lbl-119", removeIds: ["wd-lbl-178"], text: "Sirens\nPassage", category: "ocean" },
  { keepId: "wd-lbl-133", removeIds: ["wd-lbl-135", "wd-lbl-134"], text: "Old\nWatcher\nMeadow", category: "region" },
  { keepId: "wd-lbl-136", removeIds: ["wd-lbl-137"], text: "Djinnham\nPoint", category: "city", fontSizePx: 9.0 },
  { keepId: "wd-lbl-147", removeIds: ["wd-lbl-148"], text: "Tree of\nEyes", category: "city" },
  { keepId: "wd-lbl-150", removeIds: ["wd-lbl-151"], text: "Bear Blood\nLakes", category: "ocean" },
  { keepId: "wd-lbl-154", removeIds: ["wd-lbl-155"], text: "Owlhorn\nRock", category: "mountain" },
  { keepId: "wd-lbl-158", removeIds: ["wd-lbl-159"], text: "Whiteborne\nRuins", category: "city" },
  { keepId: "wd-lbl-161", removeIds: ["wd-lbl-162"], text: "Mulderwick\nRiver", category: "river" },
  { keepId: "wd-lbl-163", removeIds: ["wd-lbl-164"], text: "Heartvain\nRiver", category: "river" },
  { keepId: "wd-lbl-166", removeIds: ["wd-lbl-167"], text: "Howler's\nCove", category: "ocean" },
  { keepId: "wd-lbl-174", removeIds: ["wd-lbl-175"], text: "Traveler's\nPoint", category: "city" },
  { keepId: "wd-lbl-179", removeIds: ["wd-lbl-180"], text: "Hughdraxov\nLand", category: "region" },
  { keepId: "wd-lbl-182", removeIds: ["wd-lbl-183"], text: "Oda\nIsle", category: "city", fontSizePx: 11.8 },
];

const ARCHIPELAGO_DUP_PALM_IDS = new Set([
  "br-sym-178",
  "br-sym-179",
  "br-sym-180",
  "br-sym-182",
  "br-sym-183",
  "br-sym-184",
  "br-sym-185",
  "br-sym-186",
]);

const SW_OCEAN_BURIED_IDS = new Set([
  "wd-sym-2043",
  "wd-sym-2845",
  "wd-sym-2846",
  "wd-sym-2847",
]);

const GIANTS_PEAK_BURIED_IDS = new Set([
  "wd-sym-7",
  "wd-sym-42",
  "wd-sym-1982",
  "wd-sym-1983",
  "wd-sym-1984",
  "wd-sym-1985",
  "wd-sym-1986",
  "wd-sym-1987",
  "wd-sym-1988",
  "wd-sym-1989",
]);

const DAZAI_BURIED_IDS = new Set([
  "wd-sym-1045",
  "wd-sym-1046",
  "wd-sym-1050",
  "wd-sym-1053",
  "wd-sym-1054",
  "wd-sym-1055",
  "wd-sym-1056",
  "wd-sym-1371",
  "wd-sym-1372",
  "wd-sym-1373",
  "wd-sym-1374",
]);

/**
 * Idempotent, non-destructive cleanup pass for previously auto-saved Tro'fraderra
 * documents in localStorage: sheds confirmed canonical duplicate IDs (Slarkr Atoll
 * triple label, split Wonderdraft fragments, stacked archipelago palms, buried legacy
 * placeholders, duplicate Griffinridge trail & backtracking vertices) while leaving
 * every user-created or user-modified entity untouched.
 */
export function deduplicateTrofraderraDocument(doc: DcMapDocument): boolean {
  if (
    doc.mode !== "world" ||
    !doc.world ||
    (doc.id !== "dcmap-world-trofraderra" && doc.meta?.title !== "Tro'fraderra")
  ) {
    return false;
  }

  let changed = false;

  // 1. Labels: merge Slarkr Atoll duplicate & split Wonderdraft multi-line fragments
  const lblById = new Map(doc.world.labels.map((l) => [l.id, l]));
  const removeLabelIds = new Set<string>();
  for (const spec of TROFRADERRA_LABEL_MERGES) {
    const keep = lblById.get(spec.keepId);
    const presentRemovals = spec.removeIds.filter((id) => lblById.has(id));
    if (!keep || presentRemovals.length === 0) continue;
    // Only merge if the kept label wasn't already manually turned into a multi-line label
    if (!keep.text.includes("\n")) {
      const group = [keep, ...presentRemovals.map((id) => lblById.get(id)!)];
      keep.text = spec.text;
      keep.x =
        spec.x ?? Number((group.reduce((sum, item) => sum + item.x, 0) / group.length).toFixed(3));
      keep.y =
        spec.y ?? Number((group.reduce((sum, item) => sum + item.y, 0) / group.length).toFixed(3));
      keep.category = spec.category;
      if (spec.fontSizePx !== undefined) keep.fontSizePx = spec.fontSizePx;
      keep.lineHeight = 1.08;
    }
    for (const rid of presentRemovals) removeLabelIds.add(rid);
  }
  if (removeLabelIds.size > 0) {
    doc.world.labels = doc.world.labels.filter((l) => !removeLabelIds.has(l.id));
    changed = true;
  }

  // 2. Symbols: guard each buried-placeholder group by presence of its hero replacement
  const allObjIds = new Set<string>();
  for (const lyr of doc.layers) {
    for (const o of lyr.objects ?? []) allObjIds.add(o.id);
  }
  const hasSwHero = allObjIds.has("br-sym-133") && allObjIds.has("br-sym-134");
  const hasGiantsHero = allObjIds.has("br-sym-156");
  const hasDazaiHero = allObjIds.has("br-sym-168");

  const symbolIdsToDrop = new Set<string>();
  for (const id of ARCHIPELAGO_DUP_PALM_IDS) {
    if (allObjIds.has(id)) symbolIdsToDrop.add(id);
  }
  if (hasSwHero) {
    for (const id of SW_OCEAN_BURIED_IDS) if (allObjIds.has(id)) symbolIdsToDrop.add(id);
  }
  if (hasGiantsHero) {
    for (const id of GIANTS_PEAK_BURIED_IDS) if (allObjIds.has(id)) symbolIdsToDrop.add(id);
  }
  if (hasDazaiHero) {
    for (const id of DAZAI_BURIED_IDS) if (allObjIds.has(id)) symbolIdsToDrop.add(id);
  }

  for (const lyr of doc.layers) {
    if (!Array.isArray(lyr.objects)) continue;
    if (symbolIdsToDrop.size > 0) {
      const prevLen = lyr.objects.length;
      lyr.objects = lyr.objects.filter((o) => !symbolIdsToDrop.has(o.id));
      if (lyr.objects.length !== prevLen) changed = true;
    }
    for (const o of lyr.objects) {
      if (
        o.id === "br-sym-181" &&
        o.recolor?.enabled &&
        o.recolor.tintHex?.toUpperCase() === "#1C1610"
      ) {
        o.recolor = { ...o.recolor, enabled: false };
        changed = true;
      }
      if (
        (o.id === "wd-sym-817" || o.id === "wd-sym-830") &&
        o.assetId === "world-atlas/trees/exp_trop_banana_ferns.png"
      ) {
        o.assetId = "world-atlas/trees/exp_trop_curved_palm.png";
        o.widthCells = 0.85;
        o.heightCells = 1.28;
        changed = true;
      }
    }
  }

  // 3. Trails: drop duplicate Griffinridge route, fix br-trail-2 backtrack & wd-trail-3 shortcut
  const hasWd47 = doc.world.trails.some((t) => t.id === "wd-trail-47");
  if (hasWd47) {
    const prevTrails = doc.world.trails.length;
    doc.world.trails = doc.world.trails.filter((t) => t.id !== "trl-add-griffinridge-east");
    if (doc.world.trails.length !== prevTrails) changed = true;
  }
  const hasLostGroveWest = doc.world.trails.some((t) => t.id === "trl-add-lostgrove-west");
  for (const trail of doc.world.trails) {
    if (trail.id === "br-trail-2" && trail.points.length === 11) {
      const d68 = Math.hypot(
        trail.points[6].x - trail.points[8].x,
        trail.points[6].y - trail.points[8].y,
      );
      const d79 = Math.hypot(
        trail.points[7].x - trail.points[9].x,
        trail.points[7].y - trail.points[9].y,
      );
      if (d68 < 0.02 && d79 < 0.02) {
        trail.points = [...trail.points.slice(0, 8), ...trail.points.slice(10)];
        changed = true;
      }
    }
    if (trail.id === "wd-trail-3" && hasLostGroveWest && trail.points.length === 4) {
      const d0 = Math.hypot(trail.points[0].x - 12.14, trail.points[0].y - 15.1);
      if (d0 < 0.15) {
        trail.points = trail.points.slice(1);
        changed = true;
      }
    }
  }

  // 4. Migrate bespoke Tro'fraderra slate-vellum palette tag to the dedicated "DC Classic" preset ID
  if (
    doc.world.themeId === "aged_antique" &&
    doc.world.theme?.oceanColorHex?.toUpperCase() === "#5C6A68" &&
    doc.world.theme?.landTextureAssetId === "world-atlas/textures/world_paper_aged_vellum_fiber_hq.png"
  ) {
    doc.world.themeId = "dc_classic";
    doc.world.theme = {
      ...doc.world.theme,
      id: "dc_classic",
      name: "DC Classic",
      shortLabel: "DC Classic",
    };
    changed = true;
  }

  return changed;
}

/**
 * Canonical Restored World Atlas Showcase of "Tro'fraderra" (54×37 cells).
 *
 * Built from the restored Wonderdraft import + bottom-right reconstruction
 * (preserving the authentic mainland watercolor ground raster, 2,630 deduplicated world symbols,
 * 361 unified cartographic labels, 77 overland roads, 25 exact Wonderdraft-traced vector rivers,
 * 16 pure freshwater lakes, 180 organic watercolor & cracked-earth biome washes, Round 1–3
 * cold-press parchment / antique sea surface shaders, interactive Compass Rose, Scale Bar &
 * 5-row Travel Legend, and a pre-calibrated Split-Wipe Reference Overlay of the original map).
 */
export function createTrofraderraWorldMap(): DcMapDocument {
  const doc = structuredClone(TROFRADERRA_RESTORED_TEMPLATE);
  ensureWorldLabelsLayers(doc);
  return doc;
}
