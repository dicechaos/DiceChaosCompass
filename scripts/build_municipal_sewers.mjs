#!/usr/bin/env node
/**
 * Idempotent builder for the Cathedral of the Sovereign B1 & B2 Municipal Sewer System:
 *   - B1: Municipal Storm Collectors & Utility Galleries (-14 ft), with new native `layer-sov-water-b1`
 *         and pixel-aligned vertical shafts beneath the 1F street manholes.
 *   - B2: Grand Imperial Brick Canals, Pillared Settling Cistern, Great Radial Sluice-Gate Chamber,
 *         East Pressure-Relief Clarifier Vault, Smuggler Boat Slip, Southern Retention Cistern,
 *         faction infiltration grates, and B2↔B3 Deep Overflow Drop-Well aligned over B3's grotto stream.
 *
 * Preserves 100% of existing B1 cellars, B2 faction rooms/sewer stub, and B3 caves.
 * Re-runnable safely: strips only `msw-*` IDs before rebuilding and syncs both
 * `src/data/sovereignTempleDoc.json` and `Temple_of_the_Sovereign.dcmap`.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DOC_PATH = path.join(ROOT, "src", "data", "sovereignTempleDoc.json");
const DCMAP_PATH = path.join(ROOT, "Temple_of_the_Sovereign.dcmap");

// ── 1. Load all 3 Vault manifests for strict assetId + aspect-ratio validation ──
const dimMap = new Map();
const validIds = new Set();
for (const [rel, prefix] of [
  ["public/assets/starter-cc0/manifest.json", ""],
  ["public/assets/core-fantasy-cc0/manifest.json", "core-fantasy/"],
  ["public/assets/modular-suite-cc0/manifest.json", "modular-suite/"],
]) {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  for (const a of m.assets) {
    const id = a.id ?? `${prefix}${a.path}`;
    validIds.add(id);
    if (typeof a.widthPx === "number" && typeof a.heightPx === "number") {
      dimMap.set(id, { w: a.widthPx, h: a.heightPx });
    }
  }
}

function assertAsset(id) {
  if (!validIds.has(id)) throw new Error(`Missing Vault assetId: ${id}`);
  return id;
}

function propNatural(id, assetId, x, y, widthCells, rotationDeg = 0, extra = {}) {
  assertAsset(assetId);
  const d = dimMap.get(assetId);
  const ratio = d ? d.h / d.w : 1;
  const heightCells = Number((widthCells * ratio).toFixed(3));
  return {
    id,
    assetId,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    widthCells: Number(widthCells.toFixed(3)),
    heightCells,
    rotationRad: Number(((rotationDeg * Math.PI) / 180).toFixed(4)),
    opacity: 1,
    flipX: false,
    flipY: false,
    zOrder: 30,
    castsShadow: true,
    locked: false,
    ...extra,
  };
}

function propByHeight(id, assetId, x, y, heightCells, rotationDeg = 0, extra = {}) {
  assertAsset(assetId);
  const d = dimMap.get(assetId);
  const ratio = d ? d.w / d.h : 1;
  return propNatural(id, assetId, x, y, heightCells * ratio, rotationDeg, extra);
}

// ── 2. Geometry helpers for clean mitered sewer corridors & chamfered chambers ──
function pt(x, y) {
  return { x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
}

function ribbonEdges(centerPts, halfW) {
  const left = [];
  const right = [];
  const n = centerPts.length;
  for (let i = 0; i < n; i++) {
    const p = centerPts[i];
    let nx = 0,
      ny = 0;
    if (i === 0) {
      const dx = centerPts[1].x - p.x;
      const dy = centerPts[1].y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      nx = -dy / len;
      ny = dx / len;
    } else if (i === n - 1) {
      const dx = p.x - centerPts[i - 1].x;
      const dy = p.y - centerPts[i - 1].y;
      const len = Math.hypot(dx, dy) || 1;
      nx = -dy / len;
      ny = dx / len;
    } else {
      const dx1 = p.x - centerPts[i - 1].x;
      const dy1 = p.y - centerPts[i - 1].y;
      const l1 = Math.hypot(dx1, dy1) || 1;
      const n1x = -dy1 / l1,
        n1y = dx1 / l1;
      const dx2 = centerPts[i + 1].x - p.x;
      const dy2 = centerPts[i + 1].y - p.y;
      const l2 = Math.hypot(dx2, dy2) || 1;
      const n2x = -dy2 / l2,
        n2y = dx2 / l2;
      let bx = n1x + n2x,
        by = n1y + n2y;
      const bl = Math.hypot(bx, by);
      if (bl < 1e-4) {
        nx = n1x;
        ny = n1y;
      } else {
        bx /= bl;
        by /= bl;
        const dot = Math.max(0.45, bx * n1x + by * n1y);
        const scale = Math.min(1.65, 1 / dot);
        nx = bx * scale;
        ny = by * scale;
      }
    }
    left.push(pt(p.x + nx * halfW, p.y + ny * halfW));
    right.push(pt(p.x - nx * halfW, p.y - ny * halfW));
  }
  return { left, right, poly: [...left, ...[...right].reverse()] };
}

function chamferRect(x0, y0, x1, y1, c = 1.1) {
  return [
    pt(x0 + c, y0),
    pt(x1 - c, y0),
    pt(x1, y0 + c),
    pt(x1, y1 - c),
    pt(x1 - c, y1),
    pt(x0 + c, y1),
    pt(x0, y1 - c),
    pt(x0, y0 + c),
  ];
}

function rectPoly(x0, y0, x1, y1) {
  return [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];
}

function terrainPoly(id, assetId, points) {
  assertAsset(assetId);
  return {
    id,
    assetId,
    points,
    brushRadiusCells: 1.5,
    mode: "polygon",
    featherCells: 0.15,
    opacity: 1,
    blendMode: "normal",
    textureScale: 1,
    textureRotationRad: 0,
  };
}

function wallLine(id, assetId, points, closed = false, thicknessCells = 0.22) {
  assertAsset(assetId);
  return {
    id,
    assetId,
    points: points.map((p) => pt(p.x, p.y)),
    closed,
    thicknessCells,
    blocksLight: true,
  };
}

function waterRiver(id, points, widthCells, style = "b1") {
  const isDeep = style === "b2";
  const tex = isDeep
    ? assertAsset("core-fantasy/terrain/deep_pond_water.png")
    : assertAsset("core-fantasy/terrain/deep_pond_water.png");
  return {
    id,
    kind: "swamp",
    shape: "river",
    widthCells,
    curved: false,
    textureAssetId: tex,
    points: points.map((p) => pt(p.x, p.y)),
    deepColorHex: isDeep ? "#11282B" : "#162F31",
    shallowColorHex: isDeep ? "#214643" : "#2A504C",
    rimColorHex: isDeep ? "#3A6356" : "#476D5F",
    opacity: isDeep ? 0.93 : 0.89,
    rippleIntensity: isDeep ? 0.38 : 0.28,
    causticsIntensity: isDeep ? 0.2 : 0.14,
    depthFeather: isDeep ? 0.36 : 0.28,
    shoreBankIntensity: isDeep ? 0.46 : 0.4,
    coastRoughness: 0.1,
  };
}

function waterBasin(id, points, style = "b2") {
  const tex = assertAsset("core-fantasy/terrain/deep_pond_water.png");
  return {
    id,
    kind: "swamp",
    shape: "polygon",
    widthCells: 2,
    curved: false,
    textureAssetId: tex,
    points: points.map((p) => pt(p.x, p.y)),
    deepColorHex: "#102629",
    shallowColorHex: "#204542",
    rimColorHex: "#3C6658",
    opacity: 0.94,
    rippleIntensity: 0.36,
    causticsIntensity: 0.22,
    depthFeather: 0.42,
    shoreBankIntensity: 0.48,
    coastRoughness: 0.12,
  };
}

function pathStrip(id, assetId, points, widthCells = 0.72, opacity = 0.95) {
  assertAsset(assetId);
  return {
    id,
    assetId,
    points: points.map((p) => pt(p.x, p.y)),
    widthCells,
    curved: false,
    taperEnds: false,
    fadeEnds: false,
    opacity,
    blocksScatter: false,
  };
}

function lightPt(id, name, x, y, radiusCells, intensity, colorHex, flicker = false) {
  return {
    id,
    name,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    radiusCells,
    intensity,
    colorHex,
    castShadows: true,
    coneAngleDeg: 360,
    directionRad: 0,
    flicker,
  };
}

function dmNote(id, x, y, badge, title, body, colorHex) {
  return {
    id,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    badge,
    title,
    body,
    colorHex,
  };
}

function portalObj(id, assetId, wallId, x, y, rotationDeg, widthCells = 1.15, closed = true, kind = "gate") {
  assertAsset(assetId);
  return {
    id,
    assetId,
    kind,
    wallId,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    rotationRad: Number(((rotationDeg * Math.PI) / 180).toFixed(4)),
    widthCells,
    closed,
    locked: closed,
    blocksLightWhenClosed: kind === "door",
  };
}

// ── 3. Asset constants ──
const A = {
  // Bespoke 10 municipal_sewers Harmony props
  sluice: "modular-suite/props/municipal_sewers/sew_brass_sluice_gate_wheel.png",
  pier: "modular-suite/props/municipal_sewers/sew_cistern_mossy_brick_pier.png",
  manholeShaft: "modular-suite/props/municipal_sewers/sew_manhole_shaft_ring_ladder.png",
  culvertMouth: "modular-suite/props/municipal_sewers/sew_arched_brick_culvert_mouth.png",
  trashRack: "modular-suite/props/municipal_sewers/sew_iron_trash_rack_screen.png",
  clarifier: "modular-suite/props/municipal_sewers/sew_aether_drain_clarifier_tank.png",
  duckboard: "modular-suite/props/municipal_sewers/sew_wooden_duckboard_walkway.png",
  toolCart: "modular-suite/props/municipal_sewers/sew_maintenance_tool_cart.png",
  flotsam: "modular-suite/props/municipal_sewers/sew_floating_flotsam_debris_raft.png",
  ratNest: "modular-suite/props/municipal_sewers/sew_rat_nest_bone_den.png",
  // Curated Harmony architectural materials & props
  flrSewerBrick: "core-fantasy/terrain/sewer_wet_brick.png",
  flrSewerBrickMod: "modular-suite/terrain/dungeon_floor_sewer_brick.png",
  flrMossCrypt: "modular-suite/terrain/harmony/flr_mossy_crypt_tomb_slabs.png",
  flrBrassDeck: "modular-suite/terrain/harmony/flr_brass_engine_deck.png",
  wallSewerBrick: "modular-suite/walls/harmony/wall_sewer_slimy_brick.png",
  wallCanalStone: "modular-suite/walls/harmony/wall_canal_algae_stone.png",
  wallSootBrick: "modular-suite/walls/harmony/wall_victorian_soot_brick.png",
  wallIronBars: "core-fantasy/walls/dungeon_iron_bars.png",
  pthCopperPipes: "modular-suite/paths/harmony/path_copper_twin_steam_pipes.png",
  pthIronWaterMain: "modular-suite/paths/harmony/path_iron_water_main.png",
  pthCatwalk: "modular-suite/paths/harmony/path_iron_catwalk_bridge.png",
  pthDrainGutter: "modular-suite/paths/harmony/path_iron_drain_gutter.png",
  prtIronGrate: "core-fantasy/portals/iron_sewer_grate.png",
  prtRomanArch: "modular-suite/portals/harmony/arch_roman_brick_open.png",
  prtIronDoor: "core-fantasy/portals/iron_dungeon_door.png",
  // Existing Vault subterranean/sewer props
  catwalkBridge: "modular-suite/props/subterranean_caves/sub_sewer_iron_catwalk_bridge.png",
  outfallGrate: "modular-suite/props/subterranean_caves/sub_sewer_pipe_outfall_grate.png",
  sumpGrate: "modular-suite/props/subterranean_caves/sub_sewer_overflow_sludge_grate.png",
  shaftLadder: "modular-suite/props/subterranean_caves/sub_iron_shaft_ladder_down.png",
  rowboat: "modular-suite/props/subterranean_caves/sub_smuggler_rowboat_moored.png",
  glowShroomCyan: "modular-suite/props/subterranean_caves/sub_cave_glow_shroom_cluster_cyan.png",
  mossLichen: "modular-suite/props/subterranean_caves/sub_cave_moss_lichen_patch.png",
  wheelValve: "modular-suite/props/sewers_alleys/sew_pipe_wheel_valve.png",
  mossPuddle: "modular-suite/props/sewers_alleys/sew_mossy_puddle.png",
  oilPuddle: "modular-suite/props/sewers_alleys/sew_oil_slick_puddle.png",
  brokenCrate: "modular-suite/props/sewers_alleys/sew_broken_crate_debris.png",
  burlapSack: "modular-suite/props/sewers_alleys/sew_burlap_trash_sack.png",
  bottles: "modular-suite/props/sewers_alleys/sew_scattered_bottles.png",
  mossCurtain: "modular-suite/props/harmony_arch/ruin_moss_curtain_damp.png",
  gaugePanel: "modular-suite/props/harmony_arch/int_boiler_gauge_panel.png",
  crateWood: "core-fantasy/objects/wooden_crate.png",
  barrelAle: "core-fantasy/objects/ale_barrel.png",
  // Lighting fixtures (strict square 160x160 / 144x144!)
  sconceSewerIron: "modular-suite/props/harmony_lighting/lgt_sconce_caged_bulkhead_iron.png",
  sconceSewerBrass: "modular-suite/props/harmony_lighting/lgt_sconce_caged_bulkhead_brass.png",
  sconceCyan: "modular-suite/props/harmony_lighting/lgt_sconce_aether_cyan_bracket.png",
  lanternHooded: "modular-suite/props/harmony_lighting/lgt_lantern_hooded_iron.png",
  lanternRailBrass: "modular-suite/props/harmony_lighting/lgt_lantern_railroad_brass.png",
};

// ── 4. Load Document & Strip Previous `msw-*` Entries ──
const doc = JSON.parse(fs.readFileSync(DOC_PATH, "utf8"));

const lvB1 = doc.levels.find((l) => l.shortCode === "B1");
const lvB2 = doc.levels.find((l) => l.shortCode === "B2");
const lvB3 = doc.levels.find((l) => l.shortCode === "B3");
if (!lvB1 || !lvB2 || !lvB3) throw new Error("Missing B1/B2/B3 levels!");

lvB1.name = "District Basements, Crypts & Storm Sewers";
lvB2.name = "Hidden Black-Site, Speakeasy & Grand Sewers";

const stripMsw = (arr) => (arr || []).filter((x) => !String(x.id || "").startsWith("msw-"));
for (const layer of doc.layers) {
  if (layer.terrainStrokes) layer.terrainStrokes = stripMsw(layer.terrainStrokes);
  if (layer.waterRegions) layer.waterRegions = stripMsw(layer.waterRegions);
  if (layer.paths) layer.paths = stripMsw(layer.paths);
  if (layer.walls) layer.walls = stripMsw(layer.walls);
  if (layer.portals) layer.portals = stripMsw(layer.portals);
  if (layer.objects) layer.objects = stripMsw(layer.objects);
  if (layer.lights) layer.lights = stripMsw(layer.lights);
  if (layer.dmNotes) layer.dmNotes = stripMsw(layer.dmNotes);
}

// Ensure native `layer-sov-water-b1` exists right after `layer-sov-terrain-b1`
let b1WaterLayer = doc.layers.find((l) => l.id === "layer-sov-water-b1");
if (!b1WaterLayer) {
  const b1TerrIdx = doc.layers.findIndex((l) => l.id === "layer-sov-terrain-b1");
  b1WaterLayer = {
    id: "layer-sov-water-b1",
    name: "B1 Storm Runoff Channels",
    kind: "water",
    visible: false,
    locked: false,
    dmOnly: false,
    opacity: 1,
    blendMode: "normal",
    levelId: lvB1.id,
    waterRegions: [],
    waterMeshEnabled: true,
    waterBlendRadiusCells: 0.75,
  };
  doc.layers.splice(b1TerrIdx + 1, 0, b1WaterLayer);
} else {
  b1WaterLayer.waterRegions = stripMsw(b1WaterLayer.waterRegions);
  b1WaterLayer.waterMeshEnabled = true;
}

const getLayer = (id) => {
  const l = doc.layers.find((x) => x.id === id);
  if (!l) throw new Error(`Missing layer ${id}`);
  return l;
};

const b1Terrain = getLayer("layer-sov-terrain-b1");
const b1Water = getLayer("layer-sov-water-b1");
const b1Paths = getLayer("layer-sov-paths-b1");
const b1Walls = getLayer("layer-sov-walls-b1");
const b1Objs = getLayer("layer-sov-objects-b1");
const b1Lights = getLayer("layer-sov-lights-b1");
const b1Notes = getLayer("layer-sov-dm-b1");

const b2Terrain = getLayer("layer-sov-terrain-b2");
const b2Water = getLayer("layer-sov-water-b2");
const b2Paths = getLayer("layer-sov-paths-b2");
const b2Walls = getLayer("layer-sov-walls-b2");
const b2Objs = getLayer("layer-sov-objects-b2");
const b2Lights = getLayer("layer-sov-lights-b2");
const b2Notes = getLayer("layer-sov-dm-b2");

const b3Objs = getLayer("layer-sov-objects-b3");
const b3Lights = getLayer("layer-sov-lights-b3");
const b3Notes = getLayer("layer-sov-dm-b3");

// Snapshot pre-existing B1 & B2 room polygons for automated overlap verification!
function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x,
      yi = poly[i].y,
      xj = poly[j].x,
      yj = poly[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}
const existingB1Rooms = b1Terrain.terrainStrokes.map((t) => ({ id: t.id, pts: t.points || [] }));
const existingB2Protected = b2Terrain.terrainStrokes
  .filter((t) => !["sub-b2-flr-1", "sub-b2-flr-2", "sub-b2-flr-3"].includes(t.id))
  .map((t) => ({ id: t.id, pts: t.points || [] }));

// ============================================================================
// PART A — B1: MUNICIPAL STORM COLLECTORS & UTILITY GALLERIES (-14 ft)
// ============================================================================
// Aligned B1↔B2 vertical drop-shaft coordinates (exact match across both floors!):
const SHAFTS = {
  westBlvd: { x: 8.15, y: 23.2 }, // West Boulevard Sump ↔ B2 West Cathedral Trunk
  northBlvd: { x: 24.0, y: 9.0 }, // North Boulevard Landing ↔ B2 North Collector
  eastAlley: { x: 42.5, y: 19.4 }, // East Alley Utility Gallery ↔ B2 East Clarifier Vault
  centralProm: { x: 26.2, y: 40.7 }, // Central Promenade Sump ↔ B2 Southern Retention Approach
  seOutfall: { x: 40.0, y: 50.8 }, // SE Outfall Chamber ↔ B2 SE Outfall Tunnel
  b2ToB3Well: { x: 29.6, y: 41.2 }, // B2 Southern Retention Cistern ↔ B3 Underground Grotto Stream
};

// 1. B1 Chambers & Corridors
const b1Chambers = [];
const b1CorridorWallSegs = [];

// Chamber 1: West Boulevard Sump Junction (x: 4.4..9.5, y: 20.6..25.6) under 1F manhole (6.65, 22.85)
b1Terrain.terrainStrokes.push(
  terrainPoly("msw-b1-flr-west-sump", A.flrSewerBrick, chamferRect(4.4, 20.6, 9.5, 25.6, 0.7)),
);
b1Chambers.push({ id: "msw-b1-flr-west-sump", pts: chamferRect(4.4, 20.6, 9.5, 25.6, 0.7) });

// Chamber 2: North Boulevard Inspection Landing (x: 22.6..29.0, y: 7.4..11.6) under 1F manhole (27.35, 10.35)
b1Terrain.terrainStrokes.push(
  terrainPoly("msw-b1-flr-north-landing", A.flrSewerBrick, chamferRect(22.6, 7.4, 29.0, 11.6, 0.6)),
);
b1Chambers.push({ id: "msw-b1-flr-north-landing", pts: chamferRect(22.6, 7.4, 29.0, 11.6, 0.6) });

// Chamber 3: East Alley Utility Gallery (x: 38.2..46.8, y: 17.8..21.2)
b1Terrain.terrainStrokes.push(
  terrainPoly("msw-b1-flr-east-gallery", A.flrMossCrypt, chamferRect(38.2, 17.8, 46.8, 21.2, 0.45)),
);
b1Chambers.push({ id: "msw-b1-flr-east-gallery", pts: chamferRect(38.2, 17.8, 46.8, 21.2, 0.45) });

// Chamber 4 & 5: SE Outfall & Trash-Screen Chamber (around 1F manhole (41.25, 51.65) & drop-shaft (40.0, 50.8))
const seChamberPoly = [
  pt(39.4, 49.0),
  pt(43.2, 51.4),
  pt(42.0, 53.3),
  pt(38.1, 50.9),
];
b1Terrain.terrainStrokes.push(terrainPoly("msw-b1-flr-se-chamber", A.flrSewerBrick, seChamberPoly));

// Helper to emit a B1 storm corridor (floor + water + side walls)
function addB1Corridor(id, centerPts, halfW, waterW, wallAsset = A.wallSewerBrick, flrAsset = A.flrSewerBrickMod, opts = {}) {
  const { left, right, poly } = ribbonEdges(centerPts, halfW);
  b1Terrain.terrainStrokes.push(terrainPoly(`msw-b1-flr-${id}`, flrAsset, poly));
  if (waterW > 0) {
    b1Water.waterRegions.push(waterRiver(`msw-b1-wat-${id}`, centerPts, waterW, "b1"));
  }
  if (!opts.skipLeftWall) b1Walls.walls.push(wallLine(`msw-b1-wal-${id}-l`, wallAsset, left, false, 0.2));
  if (!opts.skipRightWall) b1Walls.walls.push(wallLine(`msw-b1-wal-${id}-r`, wallAsset, right, false, 0.2));
  if (opts.capStart) {
    b1Walls.walls.push(wallLine(`msw-b1-wal-${id}-cap0`, wallAsset, [left[0], right[0]], false, 0.2));
  }
  if (opts.capEnd) {
    const k = left.length - 1;
    b1Walls.walls.push(wallLine(`msw-b1-wal-${id}-cap1`, wallAsset, [left[k], right[k]], false, 0.2));
  }
  return { left, right, poly };
}

// Branch 1A: NW Manhole (2.65, 14.35) -> West Sump Junction (5.2, 20.6)
addB1Corridor(
  "nw-spur",
  [pt(2.65, 13.4), pt(2.65, 18.2), pt(5.3, 21.0)],
  1.0,
  0.72,
  A.wallSewerBrick,
  A.flrSewerBrickMod,
  { capStart: true },
);

// Branch 1B: West Sump Junction (5.3, 25.4) -> SW Cathedral Manhole (3.25, 32.35)
addB1Corridor(
  "sw-spur",
  [pt(5.5, 25.3), pt(5.4, 29.0), pt(3.25, 32.35), pt(2.5, 33.4)],
  1.02,
  0.75,
  A.wallSewerBrick,
  A.flrSewerBrickMod,
  { capEnd: true },
);

// Branch 1C: West Sump Junction (9.3, 21.9) -> NE Diagonal Eisenbahnstraße -> North Landing (23.0, 9.2)
addB1Corridor(
  "ne-diag",
  [pt(9.2, 22.0), pt(11.6, 20.4), pt(14.8, 17.7), pt(18.0, 14.2), pt(20.6, 10.6), pt(23.1, 9.2)],
  1.15,
  0.82,
  A.wallSewerBrick,
  A.flrSewerBrickMod,
);

// Branch 1D: North Intake Culvert from North Landing (27.4, 7.6) -> north edge (27.5, 1.4)
addB1Corridor(
  "north-intake",
  [pt(27.5, 1.4), pt(27.4, 7.7)],
  1.12,
  0.84,
  A.wallSewerBrick,
  A.flrSewerBrickMod,
  { capStart: true },
);

// Branch 2: Souverän-Allee Diagonal Storm Collector: West Sump (8.3, 25.4) -> Cathedral Promenade -> Zahnrad -> SE Chamber
// Split neatly around the midwest-manhole-spur opening on the NE edge so ZERO walls cross walkways!
const southDiagPts = [
  pt(8.2, 25.3),
  pt(10.8, 28.0),
  pt(16.85, 32.05),
  pt(20.8, 36.2),
  pt(24.95, 39.65),
  pt(29.2, 43.2),
  pt(33.35, 46.55),
  pt(37.4, 49.2),
  pt(39.1, 50.2),
];
const sdRib = ribbonEdges(southDiagPts, 1.32);
b1Terrain.terrainStrokes.push(terrainPoly("msw-b1-flr-south-diag", A.flrSewerBrick, sdRib.poly));
b1Water.waterRegions.push(
  waterRiver("msw-b1-wat-south-diag", [...southDiagPts, pt(41.25, 51.65)], 0.88, "b1"),
);
// Continuous SW wall (sdRib.left) + split NE wall (sdRib.right) with clean throat into midwest-manhole-spur!
b1Walls.walls.push(
  wallLine("msw-b1-wal-south-diag-l", A.wallSewerBrick, sdRib.left, false, 0.2),
  wallLine("msw-b1-wal-south-diag-r1", A.wallSewerBrick, [sdRib.right[0], pt(10.75, 26.45)], false, 0.2),
  wallLine("msw-b1-wal-south-diag-r2", A.wallSewerBrick, [pt(11.9, 27.3), ...sdRib.right.slice(2)], false, 0.2),
);

// Tiny inspection spur under 1F manhole (12.25, 25.95) joined cleanly corner-to-corner onto south-diag's NE wall!
const spurPts = [pt(11.35, 26.9), pt(12.25, 25.95)];
const spurRib = ribbonEdges(spurPts, 0.58);
b1Terrain.terrainStrokes.push(terrainPoly("msw-b1-flr-midwest-manhole-spur", A.flrSewerBrickMod, spurRib.poly));
b1Water.waterRegions.push(waterRiver("msw-b1-wat-midwest-manhole-spur", [pt(10.8, 28.0), pt(12.25, 25.95)], 0.44, "b1"));
b1Walls.walls.push(
  wallLine("msw-b1-wal-midwest-spur-u", A.wallSootBrick, [
    pt(10.75, 26.45),
    spurRib.right[1],
    spurRib.left[1],
    pt(11.9, 27.3),
  ], false, 0.2),
);

// Branch 3A: North Alley Pipe-Chase from North Landing (28.8, 10.6) -> Watchtower North Manhole (34.75, 13.75)
addB1Corridor(
  "north-alley",
  [pt(28.7, 10.7), pt(31.8, 11.75), pt(34.75, 13.75)],
  0.68,
  0.52,
  A.wallSootBrick,
  A.flrSewerBrickMod,
);

// Branch 3B: Watchtower NE Bypass Duct connecting (34.75, 13.75) -> East Alley Utility Gallery (38.55, 17.8)
addB1Corridor(
  "east-bypass",
  [pt(34.75, 13.75), pt(37.8, 14.3), pt(38.45, 16.4), pt(38.55, 17.85)],
  0.62,
  0.48,
  A.wallSootBrick,
  A.flrSewerBrickMod,
);

// Branch 3C: Watchtower South Manhole (34.75, 21.75) -> East Alley Utility Gallery west rim (38.2, 20.0)
const wtSouthPts = [pt(34.75, 21.75), pt(37.2, 21.3), pt(38.2, 20.1)];
const wtSouthRib = ribbonEdges(wtSouthPts, 0.68);
b1Terrain.terrainStrokes.push(terrainPoly("msw-b1-flr-wt-south-link", A.flrSewerBrickMod, wtSouthRib.poly));
b1Water.waterRegions.push(waterRiver("msw-b1-wat-wt-south-link", [...wtSouthPts, pt(39.0, 19.6)], 0.55, "b1"));
b1Walls.walls.push(
  wallLine("msw-b1-wal-wt-south-l", A.wallSootBrick, wtSouthRib.left, false, 0.2),
  wallLine("msw-b1-wal-wt-south-r", A.wallSootBrick, wtSouthRib.right, false, 0.2),
  wallLine("msw-b1-wal-wt-south-cap", A.wallSootBrick, [wtSouthRib.left[0], wtSouthRib.right[0]], false, 0.2),
);

// East Alley water channel inside East Gallery
b1Water.waterRegions.push(
  waterRiver("msw-b1-wat-east-gallery", [pt(38.5, 19.6), pt(46.2, 19.6)], 0.78, "b1"),
);

// Water cross-link inside West Sump & North Landing so rivers merge smoothly
b1Water.waterRegions.push(
  waterRiver("msw-b1-wat-west-sump-x", [pt(5.3, 21.0), pt(6.65, 22.85), pt(9.2, 22.0)], 0.85, "b1"),
  waterRiver("msw-b1-wat-west-sump-y", [pt(5.5, 25.3), pt(6.65, 22.85), pt(8.2, 25.3)], 0.85, "b1"),
  waterRiver("msw-b1-wat-north-landing", [pt(23.1, 9.2), pt(27.4, 7.7), pt(27.35, 10.35), pt(28.7, 10.7)], 0.82, "b1"),
);

// B1 Chamber Perimeter Wall Segments (leaving clean wide openings for corridors!)
b1Walls.walls.push(
  // West Sump perimeter walls (north, east-south, west)
  wallLine("msw-b1-wal-ws-n", A.wallSewerBrick, [pt(6.2, 20.6), pt(8.8, 20.6), pt(9.5, 21.1)]),
  wallLine("msw-b1-wal-ws-e", A.wallSewerBrick, [pt(9.5, 23.0), pt(9.5, 24.9), pt(9.0, 25.4)]),
  wallLine("msw-b1-wal-ws-w", A.wallSewerBrick, [pt(4.4, 21.8), pt(4.4, 24.9), pt(4.6, 25.3)]),
  wallLine("msw-b1-wal-ws-s", A.wallSewerBrick, [pt(6.4, 25.6), pt(7.2, 25.6)]),
  // North Landing perimeter walls
  wallLine("msw-b1-wal-nl-n", A.wallSewerBrick, [pt(22.6, 8.2), pt(23.2, 7.4), pt(26.3, 7.4)]),
  wallLine("msw-b1-wal-nl-ne", A.wallSewerBrick, [pt(28.5, 7.4), pt(29.0, 8.0), pt(29.0, 10.1)]),
  wallLine("msw-b1-wal-nl-s", A.wallSewerBrick, [pt(23.6, 10.3), pt(24.0, 11.6), pt(28.1, 11.6)]),
  // East Alley Utility Gallery perimeter walls (north, east, south)
  wallLine("msw-b1-wal-eg-n", A.wallSootBrick, [pt(39.2, 17.8), pt(46.35, 17.8), pt(46.8, 18.25), pt(46.8, 20.75), pt(46.35, 21.2), pt(38.55, 21.2)]),
  // SE Outfall Chamber cap walls (open cleanly on NW mouth where south-diag arrives!)
  wallLine("msw-b1-wal-se-ne", A.wallSewerBrick, [pt(39.7, 49.1), pt(43.2, 51.4), pt(42.0, 53.3), pt(38.4, 51.1)]),
  // Padlocked iron-bar storm grate stub toward Cathedral Crypts at SW Spur
  wallLine("msw-b1-wal-sw-grate", A.wallIronBars, [pt(4.1, 32.8), pt(5.3, 31.6)], false, 0.18),
);

// B1 Utility Conduits & Pipe Runs (Paths Layer)
b1Paths.paths.push(
  pathStrip("msw-b1-pth-pipes-ne", A.pthCopperPipes, [pt(8.8, 21.2), pt(14.4, 17.1), pt(20.1, 10.1), pt(23.2, 8.3)], 0.56),
  pathStrip("msw-b1-pth-pipes-east", A.pthIronWaterMain, [pt(39.4, 18.25), pt(46.0, 18.25)], 0.54),
  pathStrip("msw-b1-pth-pipes-south", A.pthCopperPipes, [pt(17.5, 31.4), pt(25.5, 38.8), pt(33.9, 45.8)], 0.52),
);

// B1 Props (all 1F manhole shafts + B1↔B2 ladders + bespoke Harmony sewer props!)
b1Objs.objects.push(
  // ── 1F Street Manhole Chimney Shafts (PIXEL-ALIGNED to 1F st_street_manhole_granite_collar.png!) ──
  propNatural("msw-b1-obj-mh-nw", A.manholeShaft, 2.65, 14.35, 1.05, 0),
  propNatural("msw-b1-obj-mh-wblvd", A.manholeShaft, 6.65, 22.85, 1.12, 0),
  propNatural("msw-b1-obj-mh-sw", A.manholeShaft, 3.25, 32.35, 1.05, 45),
  propNatural("msw-b1-obj-mh-midw", A.manholeShaft, 12.25, 25.95, 0.96, 135),
  propNatural("msw-b1-obj-mh-nblvd", A.manholeShaft, 27.35, 10.35, 1.12, 180),
  propNatural("msw-b1-obj-mh-wtn", A.manholeShaft, 34.75, 13.75, 1.02, 0),
  propNatural("msw-b1-obj-mh-wts", A.manholeShaft, 34.75, 21.75, 1.02, 180),
  propNatural("msw-b1-obj-mh-p1", A.manholeShaft, 16.85, 32.05, 1.08, 45),
  propNatural("msw-b1-obj-mh-p2", A.manholeShaft, 24.95, 39.65, 1.12, 45),
  propNatural("msw-b1-obj-mh-zahn", A.manholeShaft, 33.35, 46.55, 1.12, 45),
  propNatural("msw-b1-obj-mh-se", A.manholeShaft, 41.25, 51.65, 1.08, 45),

  // ── B1 ↔ B2 Vertical Iron Drop-Shaft Ladders (EXACT match with SHAFTS!) ──
  propNatural("msw-b1-obj-drop-wblvd", A.shaftLadder, SHAFTS.westBlvd.x, SHAFTS.westBlvd.y, 0.92, 0),
  propNatural("msw-b1-obj-drop-nblvd", A.shaftLadder, SHAFTS.northBlvd.x, SHAFTS.northBlvd.y, 0.92, 0),
  propNatural("msw-b1-obj-drop-east", A.shaftLadder, SHAFTS.eastAlley.x, SHAFTS.eastAlley.y, 0.92, 90),
  propNatural("msw-b1-obj-drop-prom", A.shaftLadder, SHAFTS.centralProm.x, SHAFTS.centralProm.y, 0.92, 45),
  propNatural("msw-b1-obj-drop-se", A.shaftLadder, SHAFTS.seOutfall.x, SHAFTS.seOutfall.y, 0.92, 45),

  // ── B1 Hero Sewer Storytelling & Bespoke Harmony Props ──
  // West Sump Chamber
  propNatural("msw-b1-obj-cart-ws", A.toolCart, 5.4, 23.4, 1.38, 12),
  propNatural("msw-b1-obj-duck-ws", A.duckboard, 7.6, 21.5, 1.9, -18),
  propNatural("msw-b1-obj-valve-ws1", A.wheelValve, 8.85, 24.5, 0.64, 0),
  propNatural("msw-b1-obj-valve-ws2", A.wheelValve, 4.9, 21.8, 0.62, 0),
  propNatural("msw-b1-obj-puddle-ws", A.mossPuddle, 6.2, 24.6, 1.05, 20),

  // North Intake & North Landing
  propNatural("msw-b1-obj-culv-north", A.culvertMouth, 27.5, 2.05, 1.85, 0),
  propNatural("msw-b1-obj-duck-ne1", A.duckboard, 14.8, 17.7, 2.0, -45),
  propNatural("msw-b1-obj-duck-ne2", A.duckboard, 19.3, 12.4, 1.9, -52),
  propNatural("msw-b1-obj-rat-nl", A.ratNest, 25.4, 8.3, 1.08, 25),
  propNatural("msw-b1-obj-gauge-nl", A.gaugePanel, 28.4, 8.6, 0.96, 90),

  // Souverän-Allee Diagonal Collector (Zahnrad Brewery Runoff + SE Trash Screen!)
  propNatural("msw-b1-obj-duck-s1", A.duckboard, 18.9, 34.2, 1.95, 42),
  propNatural("msw-b1-obj-duck-s2", A.duckboard, 29.2, 43.2, 1.95, 40),
  propNatural("msw-b1-obj-culv-zahnrad", A.culvertMouth, 32.3, 47.4, 1.65, -135),
  propNatural("msw-b1-obj-rat-prom", A.ratNest, 24.25, 39.65, 0.96, -20),
  propNatural("msw-b1-obj-trash-se", A.trashRack, 38.6, 49.9, 1.9, 36),
  propNatural("msw-b1-obj-culv-se", A.culvertMouth, 42.3, 52.3, 1.85, 125),

  // East Alley Utility Gallery
  propNatural("msw-b1-obj-duck-eg", A.duckboard, 40.4, 19.5, 1.95, 0),
  propNatural("msw-b1-obj-valve-eg", A.wheelValve, 44.3, 18.4, 0.66, 0),
  propNatural("msw-b1-obj-culv-east", A.culvertMouth, 46.1, 19.6, 1.68, 90),
  propNatural("msw-b1-obj-oil-eg", A.oilPuddle, 44.2, 20.3, 1.05, -15),
  propNatural("msw-b1-obj-sacks-eg", A.burlapSack, 39.6, 20.5, 0.68, 10),

  // Wall-mounted iron cage sconces (exact 1:1 natural ratio!)
  propNatural("msw-b1-obj-lgt-1", A.sconceSewerIron, 7.6, 20.8, 0.56, 180),
  propNatural("msw-b1-obj-lgt-2", A.sconceSewerIron, 16.4, 16.0, 0.56, 135),
  propNatural("msw-b1-obj-lgt-3", A.sconceSewerIron, 25.8, 7.6, 0.56, 180),
  propNatural("msw-b1-obj-lgt-4", A.sconceSewerIron, 41.2, 18.0, 0.56, 180),
  propNatural("msw-b1-obj-lgt-5", A.sconceSewerIron, 26.8, 40.0, 0.56, -135),
  propNatural("msw-b1-obj-lgt-6", A.sconceSewerIron, 34.4, 45.8, 0.56, -135),
  propNatural("msw-b1-obj-lgt-7", A.sconceSewerIron, 41.4, 50.6, 0.56, -135),
);

// B1 Atmospheric Sewer Lights (warm amber municipal cage lamps + faint teal runoff glow)
b1Lights.lights.push(
  lightPt("msw-b1-lgt-nw", "B1 NW Manhole Shaft Spill", 2.65, 14.35, 3.8, 0.55, "#F5B971"),
  lightPt("msw-b1-lgt-ws", "B1 West Sump Cage Lamp", 6.8, 22.8, 5.5, 0.78, "#F59E42"),
  lightPt("msw-b1-lgt-sw", "B1 Cathedral Storm Grate Lamp", 3.4, 31.8, 3.8, 0.52, "#F5B971"),
  lightPt("msw-b1-lgt-ne", "B1 Eisenbahnstraße Collector Lamp", 16.4, 16.0, 5.2, 0.65, "#F59E42"),
  lightPt("msw-b1-lgt-nl", "B1 North Boulevard Landing Lamp", 25.8, 9.4, 5.6, 0.76, "#F59E42"),
  lightPt("msw-b1-lgt-eg", "B1 East Alley Utility Lamp", 42.2, 19.4, 5.4, 0.72, "#7DD3C0"),
  lightPt("msw-b1-lgt-p1", "B1 Promenade North Sump", 17.0, 32.2, 4.8, 0.64, "#F59E42"),
  lightPt("msw-b1-lgt-p2", "B1 Central Promenade Drop-Shaft", 25.6, 40.2, 5.6, 0.78, "#F59E42"),
  lightPt("msw-b1-lgt-zahn", "B1 Zahnrad Brewery Steam Drain", 33.4, 46.6, 5.2, 0.72, "#F5A742"),
  lightPt("msw-b1-lgt-se", "B1 SE Outfall Screen Lamp", 40.6, 51.2, 5.0, 0.68, "#F59E42"),
);

// B1 Slice-of-Life Municipal DM Notes (pure everyday civic infrastructure `[NOTE]` pins!)
b1Notes.dmNotes.push(
  dmNote(
    "msw-b1-note-ws",
    6.8,
    22.8,
    "NOTE",
    "B1 · West Eisenbahnstraße Storm Collector (-14ft)",
    "Gründerzeit municipal storm-drainage gallery threaded between the district basements. Street manhole ladders descend from Eisenbahnstraße above, while a stenciled municipal drop-shaft descends further to the B2 Grand Imperial Brick Canals. Watch the slime-slick timber duckboards!",
    "#60A5FA",
  ),
  dmNote(
    "msw-b1-note-zahn",
    33.35,
    46.55,
    "NOTE",
    "B1 · Souverän-Allee Collector & Brewery Runoff (-14ft)",
    "Main diagonal storm gallery connecting the Cathedral promenade down to the SE river outfall screen. Warm, hop-scented steam wafts from Zum Goldenen Zahnrad's barred kettle-rinse culvert on the south-west brick wall. Vertical ladders at Central Promenade and SE Outfall drop cleanly into B2.",
    "#60A5FA",
  ),
  dmNote(
    "msw-b1-note-east",
    42.5,
    19.4,
    "NOTE",
    "B1 · East Alley Utility & Pipe Gallery (-14ft)",
    "Narrow municipal steam-and-water service tunnel skirting around the Watchtower Pump-House beneath Eisen & Bolzen's alley. A vertical iron ladder drops straight into the B2 Magipunk Clarifier & Pressure-Relief Vault below.",
    "#60A5FA",
  ),
);

// ============================================================================
// PART B — B2: GRAND IMPERIAL BRICK CANALS, SLUICE-WORKS & CISTERNS (-28 ft)
// ============================================================================

// Seamlessly open existing B2 sewer stub walls ONLY where our new canals weld in:
// 1. `sub-b2-wal-4` originally ran (33.2, 11.2) -> (33.2, 15.0): keep short stub (33.2, 11.2)->(33.2, 11.7)
//    so the NW Imperial Main enters cleanly across y=11.7..15.0!
const stubW4 = b2Walls.walls.find((w) => w.id === "sub-b2-wal-4");
if (stubW4) stubW4.points = [pt(33.2, 11.2), pt(33.2, 11.65)];
// 2. `sub-b2-wal-7` originally ran (36.4, 20.5) -> (36.4, 25.0) -> (22.5, 25.0):
//    split off its bottom south-canal cap so the canal flows smoothly south into the Great Sluice Chamber!
const stubW7 = b2Walls.walls.find((w) => w.id === "sub-b2-wal-7");
if (stubW7) stubW7.points = [pt(32.5, 25.0), pt(22.5, 25.0)];
// Re-frame the east flank of sub-b2-flr-1 south of the Pump-House cleanly down to the Great Sluice Chamber!
b2Walls.walls.push(
  wallLine("msw-b2-wal-stub-east-se", A.wallCanalStone, [pt(36.4, 21.6), pt(36.4, 26.2)]),
  wallLine("msw-b2-wal-stub-west-se", A.wallCanalStone, [pt(32.5, 25.0), pt(32.5, 26.2)]),
);

// Helper for B2 monumental vaulted brick canals (wide brick towpaths + deep navigable canal!)
function addB2Canal(id, centerPts, halfW, waterW, wallAsset = A.wallCanalStone, flrAsset = A.flrSewerBrick, opts = {}) {
  const { left, right, poly } = ribbonEdges(centerPts, halfW);
  b2Terrain.terrainStrokes.push(terrainPoly(`msw-b2-flr-${id}`, flrAsset, poly));
  if (waterW > 0) {
    b2Water.waterRegions.push(waterRiver(`msw-b2-wat-${id}`, centerPts, waterW, "b2"));
  }
  if (!opts.skipLeftWall) b2Walls.walls.push(wallLine(`msw-b2-wal-${id}-l`, wallAsset, left, false, 0.24));
  if (!opts.skipRightWall) b2Walls.walls.push(wallLine(`msw-b2-wal-${id}-r`, wallAsset, right, false, 0.24));
  if (opts.capStart) b2Walls.walls.push(wallLine(`msw-b2-wal-${id}-cap0`, wallAsset, [left[0], right[0]], false, 0.24));
  if (opts.capEnd) {
    const k = left.length - 1;
    b2Walls.walls.push(wallLine(`msw-b2-wal-${id}-cap1`, wallAsset, [left[k], right[k]], false, 0.24));
  }
  return { left, right, poly };
}

// ── B2 ZONE A: North-West Imperial Main & Pillared Settling Cistern ──
// Canal from existing stub (33.3, 13.3) -> (28.4, 13.3) -> North Drop-Shaft (24.0, 9.0) -> (18.2, 10.6)
addB2Canal(
  "nw-main",
  [pt(33.4, 13.3), pt(28.5, 13.3), pt(24.0, 9.0), pt(18.0, 10.6)],
  1.85,
  1.75,
  A.wallCanalStone,
  A.flrSewerBrick,
);

// Grand Pillared North Settling Cistern (x: 7.5..18.5, y: 6.2..15.2)
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-north-cistern", A.flrSewerBrick, chamferRect(7.5, 6.2, 18.5, 15.2, 1.4)),
);
b2Water.waterRegions.push(
  waterBasin("msw-b2-wat-north-cistern", chamferRect(9.2, 7.7, 16.8, 13.7, 1.0)),
);

// Dry Sewer-Crew Maintenance & Blueprint Alcove off North Cistern's north ledge (x: 10.6..15.6, y: 2.8..6.4)
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-crew-alcove", A.flrMossCrypt, rectPoly(10.6, 2.8, 15.6, 6.4)),
);

// North Cistern & Alcove Walls (leaving clean openings for East NW-Main, South West-Trunk, and Crew Alcove doorway!)
b2Walls.walls.push(
  // Crew Alcove U-wall + partition door wall
  wallLine("msw-b2-wal-alcove-u", A.wallSootBrick, [pt(10.6, 6.2), pt(10.6, 2.8), pt(15.6, 2.8), pt(15.6, 6.2)]),
  wallLine("msw-b2-wal-alcove-s", A.wallSootBrick, [pt(10.6, 6.2), pt(15.6, 6.2)]),
  // North Cistern NW, W, SW, NE, SE walls
  wallLine("msw-b2-wal-nc-nw", A.wallCanalStone, [pt(10.6, 6.2), pt(8.9, 6.2), pt(7.5, 7.6), pt(7.5, 13.8), pt(8.5, 15.2)]),
  wallLine("msw-b2-wal-nc-ne", A.wallCanalStone, [pt(15.6, 6.2), pt(17.1, 6.2), pt(18.5, 7.6), pt(18.5, 8.9)]),
  wallLine("msw-b2-wal-nc-se", A.wallCanalStone, [pt(18.5, 12.3), pt(18.5, 13.8), pt(17.1, 15.2), pt(12.2, 15.2)]),
);
b2Walls.portals.push(
  portalObj("msw-b2-prt-alcove-door", A.prtIronDoor, "msw-b2-wal-alcove-s", 13.1, 6.2, 0, 1.1, false, "door"),
);

// ── B2 ZONE B: Western Cathedral Trunk & Black-Site Drain Outfall ──
// Wide N-S brick canal welded seamlessly corner-to-corner onto North Cistern's south rim (y=15.2)
// while extending water smoothly inside the cistern basin (y=13.0) so water merges 100% seamlessly!
const westTrunkWallPts = [pt(10.3, 15.2), pt(7.6, 19.2), pt(7.6, 23.2), pt(7.6, 29.5), pt(8.0, 32.7)];
const wtRib = ribbonEdges(westTrunkWallPts, 1.88);
// Going south (dy > 0): left = WEST (smaller x), right = EAST (larger x)!
wtRib.left[0] = pt(8.5, 15.2);
wtRib.right[0] = pt(12.2, 15.2);
b2Terrain.terrainStrokes.push(terrainPoly("msw-b2-flr-west-trunk", A.flrSewerBrick, wtRib.poly));
b2Water.waterRegions.push(
  waterRiver("msw-b2-wat-west-trunk", [pt(10.5, 12.8), pt(10.3, 15.2), pt(7.6, 19.2), pt(7.6, 23.2), pt(7.6, 29.5), pt(8.0, 33.8)], 1.82, "b2"),
);
b2Walls.walls.push(
  wallLine("msw-b2-wal-west-trunk-l", A.wallCanalStone, wtRib.left, false, 0.24),
  wallLine("msw-b2-wal-west-trunk-r", A.wallCanalStone, wtRib.right, false, 0.24),
);
// Black-Site North Inspection Outfall Chamber (x: 5.2..11.2, y: 32.6..35.7 — safely north of sub-b2-flr-26 y>=36.4!)
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-bs-outfall", A.flrMossCrypt, chamferRect(5.2, 32.6, 11.2, 35.7, 0.5)),
);
b2Water.waterRegions.push(
  waterRiver("msw-b2-wat-bs-outfall", [pt(8.0, 33.6), pt(8.0, 35.4)], 1.6, "b2"),
);
b2Walls.walls.push(
  wallLine("msw-b2-wal-bs-w", A.wallCanalStone, [pt(6.1, 32.6), pt(5.7, 32.6), pt(5.2, 33.1), pt(5.2, 35.2), pt(5.7, 35.7), pt(10.7, 35.7), pt(11.2, 35.2), pt(11.2, 33.1), pt(10.7, 32.6), pt(9.8, 32.6)]),
);
// Rusted Iron-Bar Inspection Grate looking directly toward the Sovereign Black-Site cells!
b2Walls.portals.push(
  portalObj("msw-b2-prt-bs-grate", A.prtIronGrate, "msw-b2-wal-bs-w", 8.0, 35.7, 0, 1.45, true, "gate"),
);

// ── B2 ZONE C: East Pressure-Relief Clarifier Vault (branching off Watchtower Pump-House!) ──
// Vault chamber (x: 37.6..46.6, y: 16.4..22.2) welded seamlessly to sub-b2-flr-3 east rim (x=37.8, y=16.5..20.5)
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-east-vault", A.flrSewerBrickMod, chamferRect(37.4, 16.4, 46.6, 22.2, 0.7)),
  // Elevated riveted brass-deck machinery platform along the dry northern half!
  terrainPoly("msw-b2-flr-east-deck", A.flrBrassDeck, rectPoly(38.6, 16.8, 45.6, 19.3)),
);
b2Water.waterRegions.push(
  waterRiver("msw-b2-wat-east-vault", [pt(36.2, 18.2), pt(38.5, 20.5), pt(45.8, 20.5)], 1.65, "b2"),
);
b2Walls.walls.push(
  wallLine("msw-b2-wal-ev-perim", A.wallSootBrick, [
    pt(37.4, 16.4),
    pt(45.9, 16.4),
    pt(46.6, 17.1),
    pt(46.6, 21.5),
    pt(45.9, 22.2),
    pt(37.4, 22.2),
    pt(36.4, 21.6),
  ]),
  // Close Pump-House NW/W/SW exposed arcs cleanly around sub-b2-flr-3
  wallLine("msw-b2-wal-pump-w", A.wallCanalStone, [pt(33.2, 15.0), pt(31.8, 16.2), pt(31.4, 17.8), pt(31.8, 19.4), pt(33.2, 20.5)]),
  wallLine("msw-b2-wal-pump-ne", A.wallCanalStone, [pt(36.4, 15.0), pt(37.6, 15.8), pt(37.8, 16.4)]),
);

// ── B2 ZONE D: The Great Radial Sluice-Gate Chamber & East Smuggler Boat Slip ──
// Monumental vaulted 4-way Sluice Chamber (x: 29.2..38.8, y: 26.0..36.4)
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-sluice-chamber", A.flrSewerBrick, chamferRect(29.2, 26.0, 38.8, 36.4, 1.4)),
);
b2Water.waterRegions.push(
  waterBasin("msw-b2-wat-sluice-basin", chamferRect(30.6, 27.3, 37.4, 35.1, 1.0)),
  // Seamless water neck north into existing stub (34.75, 23.5)
  waterRiver("msw-b2-wat-sluice-north", [pt(34.75, 23.5), pt(34.75, 27.8)], 1.85, "b2"),
);
// Elevated Central Brick Control Island (drawn OVER water using paths/props? Wait: terrain renders under water!
// So let's keep the basin split cleanly OR use a sturdy riveted iron-catwalk + brick island cutout!
// Even cleaner: render the Sluice Basin with 2 crisp river arms + surrounding ring water around a DRY central island!
// Let's replace msw-b2-wat-sluice-basin with a 4-arm cross-ring water layout so the central island stays 100% DRY!)
b2Water.waterRegions.pop(); // remove sluice-north temporarily
b2Water.waterRegions.pop(); // remove full-filled basin
b2Water.waterRegions.push(
  // North-south left & right bypass channels framing the dry central Brass Sluice Control Island (32.7..35.3, 29.7..32.5)!
  waterRiver("msw-b2-wat-sluice-n", [pt(34.75, 23.5), pt(34.75, 27.5), pt(34.0, 28.4)], 1.85, "b2"),
  waterRiver("msw-b2-wat-sluice-w", [pt(34.0, 28.4), pt(31.5, 29.2), pt(31.5, 33.2), pt(34.0, 34.2)], 1.65, "b2"),
  waterRiver("msw-b2-wat-sluice-e", [pt(34.0, 28.4), pt(36.5, 29.2), pt(36.5, 33.2), pt(34.0, 34.2)], 1.65, "b2"),
  waterRiver("msw-b2-wat-sluice-s", [pt(34.0, 34.2), pt(34.0, 36.6)], 1.85, "b2"),
);
// Highlight the dry central control island with brass engine deck!
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-sluice-island", A.flrBrassDeck, chamferRect(32.8, 29.8, 35.2, 32.6, 0.5)),
);

// East Smuggler Boat Slip branching east off Great Sluice Chamber (x: 38.6..45.2, y: 29.2..35.0)
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-smuggler-slip", A.flrMossCrypt, chamferRect(38.4, 29.2, 45.2, 35.0, 0.6)),
);
b2Water.waterRegions.push(
  waterRiver("msw-b2-wat-smuggler-slip", [pt(36.5, 31.8), pt(43.2, 31.8)], 1.8, "b2"),
);

// Great Sluice Chamber & Smuggler Slip Perimeter Walls
b2Walls.walls.push(
  wallLine("msw-b2-wal-sc-nw", A.wallCanalStone, [pt(32.5, 26.0), pt(30.6, 26.0), pt(29.2, 27.4), pt(29.2, 35.0), pt(30.6, 36.4), pt(31.6, 36.4)]),
  wallLine("msw-b2-wal-sc-ne", A.wallCanalStone, [pt(36.4, 26.0), pt(37.4, 26.0), pt(38.8, 27.4), pt(38.8, 29.6)]),
  wallLine("msw-b2-wal-sc-se", A.wallCanalStone, [pt(38.8, 34.6), pt(38.8, 35.0), pt(37.4, 36.4), pt(35.8, 36.4)]),
  wallLine("msw-b2-wal-slip-u", A.wallCanalStone, [pt(38.8, 29.6), pt(39.0, 29.2), pt(44.6, 29.2), pt(45.2, 29.8), pt(45.2, 34.4), pt(44.6, 35.0), pt(39.0, 35.0), pt(38.8, 34.6)]),
);

// ── B2 ZONE E: Southern Grand Retention Cistern, Pale Root Overlook & B3 Overflow Well ──
// SW Connector Canal welded cleanly onto South Cistern's north rim (y=40.4) with ZERO walls poking inside the cistern!
const southLinkWallPts = [pt(33.7, 36.2), pt(30.2, 38.4), pt(26.5, 40.4)];
const slRib = ribbonEdges(southLinkWallPts, 1.88);
// Going SW (dx < 0, dy > 0): left = NW/WEST (x=24.6), right = SE/EAST (x=28.4)!
slRib.left[slRib.left.length - 1] = pt(24.6, 40.4);
slRib.right[slRib.right.length - 1] = pt(28.4, 40.4);
b2Terrain.terrainStrokes.push(terrainPoly("msw-b2-flr-south-link", A.flrSewerBrick, slRib.poly));
b2Water.waterRegions.push(
  waterRiver("msw-b2-wat-south-link", [pt(33.8, 35.8), pt(30.2, 38.4), pt(26.6, 40.5), pt(27.2, 43.2)], 1.82, "b2"),
);
b2Walls.walls.push(
  wallLine("msw-b2-wal-south-link-l", A.wallCanalStone, slRib.left, false, 0.24),
  wallLine("msw-b2-wal-south-link-r", A.wallCanalStone, slRib.right, false, 0.24),
);

// Southern Grand Retention Cistern (x: 22.0..34.4, y: 40.4..51.2 — clear of Black-Site x<=21.7 & Pale Root x>=35.8!)
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-south-cistern", A.flrSewerBrick, chamferRect(22.0, 40.4, 34.4, 51.2, 1.4)),
  // Elevated dry brick spillway landing around B2↔B3 Deep Overflow Drop-Well (29.6, 41.2)
  terrainPoly("msw-b2-flr-b3-well-ledge", A.flrMossCrypt, rectPoly(28.3, 40.5, 31.2, 42.3)),
);
b2Water.waterRegions.push(
  waterBasin("msw-b2-wat-south-cistern", chamferRect(23.5, 42.4, 32.9, 49.7, 1.1)),
);

// Pale Root Moss-Breach Inspection Stub (x: 34.2..35.4, y: 43.2..45.6) — safely clear of Pale Root wall at x>=35.8!
b2Terrain.terrainStrokes.push(
  terrainPoly("msw-b2-flr-pr-stub", A.flrMossCrypt, rectPoly(34.2, 43.2, 35.5, 45.6)),
);

// SE River Outfall Tunnel welded cleanly onto South Cistern's SE rim (starting at x=34.4 / 33.8) with water flowing seamlessly out!
const seOutWallPts = [pt(34.4, 48.9), pt(37.4, 50.0), pt(40.0, 50.8), pt(42.8, 51.8)];
const seRib = ribbonEdges(seOutWallPts, 1.6);
// Going ESE (dx > 0, dy > 0): left = SW/SOUTH (33.8, 50.4), right = NE/NORTH (34.4, 47.0)!
seRib.left[0] = pt(33.8, 50.4);
seRib.right[0] = pt(34.4, 47.0);
b2Terrain.terrainStrokes.push(terrainPoly("msw-b2-flr-se-outfall", A.flrSewerBrick, seRib.poly));
b2Water.waterRegions.push(
  waterRiver("msw-b2-wat-se-outfall", [pt(32.0, 48.2), pt(34.4, 48.9), pt(37.4, 50.0), pt(40.0, 50.8), pt(42.6, 51.7)], 1.56, "b2"),
);
b2Walls.walls.push(
  wallLine("msw-b2-wal-se-outfall-l", A.wallCanalStone, seRib.left, false, 0.24),
  wallLine("msw-b2-wal-se-outfall-r", A.wallCanalStone, seRib.right, false, 0.24),
  wallLine("msw-b2-wal-se-outfall-cap", A.wallCanalStone, [seRib.left[seRib.left.length - 1], seRib.right[seRib.right.length - 1]], false, 0.24),
);

// South Cistern & Pale Root Stub Walls
b2Walls.walls.push(
  wallLine("msw-b2-wal-so-w", A.wallCanalStone, [pt(24.6, 40.4), pt(23.4, 40.4), pt(22.0, 41.8), pt(22.0, 49.8), pt(23.4, 51.2), pt(33.0, 51.2), pt(33.8, 50.4)]),
  wallLine("msw-b2-wal-so-ne", A.wallCanalStone, [pt(28.4, 40.4), pt(33.0, 40.4), pt(34.4, 41.8), pt(34.4, 43.2)]),
  wallLine("msw-b2-wal-pr-stub", A.wallCanalStone, [pt(34.4, 43.2), pt(35.5, 43.2), pt(35.5, 45.6), pt(34.4, 45.6), pt(34.4, 47.0)]),
);
// Moss-choked iron grate peering toward the Shrine of the Pale Root!
b2Walls.portals.push(
  portalObj("msw-b2-prt-pr-grate", A.prtIronGrate, "msw-b2-wal-pr-stub", 35.5, 44.4, 90, 1.35, true, "gate"),
);

// ── B2 Conduits & Iron Catwalk Paths ──
b2Paths.paths.push(
  pathStrip("msw-b2-pth-catwalk-nc", A.pthCatwalk, [pt(9.3, 10.7), pt(16.7, 10.7)], 0.88),
  pathStrip("msw-b2-pth-pipes-ev", A.pthCopperPipes, [pt(38.2, 17.1), pt(45.4, 17.1)], 0.56),
  pathStrip("msw-b2-pth-catwalk-sc-n", A.pthCatwalk, [pt(29.8, 31.2), pt(32.9, 31.2)], 0.85),
  pathStrip("msw-b2-pth-catwalk-sc-e", A.pthCatwalk, [pt(35.1, 31.2), pt(38.4, 31.2)], 0.85),
  pathStrip("msw-b2-pth-catwalk-so", A.pthCatwalk, [pt(23.4, 46.0), pt(32.9, 46.0)], 0.88),
);

// ── B2 Props (All 10 bespoke Harmony sewer assets + curated Vault props, 100% natural aspect ratio!) ──
b2Objs.objects.push(
  // ── B1 ↔ B2 Vertical Iron Drop-Shaft Ladders (EXACT match with SHAFTS!) ──
  propNatural("msw-b2-obj-drop-wblvd", A.shaftLadder, SHAFTS.westBlvd.x, SHAFTS.westBlvd.y, 0.92, 0),
  propNatural("msw-b2-obj-drop-nblvd", A.shaftLadder, SHAFTS.northBlvd.x, SHAFTS.northBlvd.y, 0.92, 0),
  propNatural("msw-b2-obj-drop-east", A.shaftLadder, SHAFTS.eastAlley.x, SHAFTS.eastAlley.y, 0.92, 90),
  propNatural("msw-b2-obj-drop-prom", A.shaftLadder, SHAFTS.centralProm.x, SHAFTS.centralProm.y, 0.92, 45),
  propNatural("msw-b2-obj-drop-se", A.shaftLadder, SHAFTS.seOutfall.x, SHAFTS.seOutfall.y, 0.92, 45),

  // ── B2 Zone A: North Settling Cistern & Sewer-Crew Alcove ──
  propNatural("msw-b2-obj-pier-nc1", A.pier, 11.4, 9.1, 1.48, 0),
  propNatural("msw-b2-obj-pier-nc2", A.pier, 14.8, 9.1, 1.48, 90),
  propNatural("msw-b2-obj-pier-nc3", A.pier, 11.4, 12.4, 1.48, 180),
  propNatural("msw-b2-obj-pier-nc4", A.pier, 14.8, 12.4, 1.48, 270),
  propNatural("msw-b2-obj-sluice-nc", A.sluice, 17.5, 10.6, 2.35, 90),
  propNatural("msw-b2-obj-flotsam-nc", A.flotsam, 10.1, 12.1, 1.38, -24),
  propNatural("msw-b2-obj-culv-nc-w", A.culvertMouth, 8.65, 10.6, 1.85, -90),
  propNatural("msw-b2-obj-duck-nmain", A.duckboard, 26.2, 11.2, 2.05, 42),
  // Sewer-Crew Dry Maintenance Alcove
  propNatural("msw-b2-obj-cart-alcove", A.toolCart, 12.2, 4.4, 1.55, 8),
  propNatural("msw-b2-obj-crate-alcove", A.crateWood, 14.6, 3.8, 0.86, 12),
  propNatural("msw-b2-obj-barrel-alcove", A.barrelAle, 14.7, 5.0, 0.78, 0),
  propNatural("msw-b2-obj-lantern-alcove", A.lanternRailBrass, 13.5, 4.2, 0.56, 0),
  propNatural("msw-b2-obj-valve-nc", A.wheelValve, 16.5, 7.1, 0.68, 0),

  // ── B2 Zone B: Western Cathedral Trunk & Black-Site Drain Outfall ──
  propNatural("msw-b2-obj-bridge-west", A.catwalkBridge, 7.6, 26.6, 2.25, 0),
  propNatural("msw-b2-obj-duck-west", A.duckboard, 6.2, 23.2, 1.95, 90),
  propNatural("msw-b2-obj-flotsam-west", A.flotsam, 7.5, 29.8, 1.42, 72),
  propNatural("msw-b2-obj-rat-bs", A.ratNest, 6.0, 34.1, 1.18, 15),
  propNatural("msw-b2-obj-culv-bs", A.culvertMouth, 8.0, 34.7, 1.75, 180),
  propNatural("msw-b2-obj-puddle-bs", A.mossPuddle, 9.8, 34.2, 1.05, -20),

  // ── B2 Zone C: East Pressure-Relief Clarifier Vault ──
  propNatural("msw-b2-obj-clarifier", A.clarifier, 41.8, 18.0, 2.6, 0),
  propNatural("msw-b2-obj-gauge-ev", A.gaugePanel, 44.6, 17.2, 1.0, 0),
  propNatural("msw-b2-obj-valve-ev1", A.wheelValve, 39.4, 18.2, 0.68, 0),
  propNatural("msw-b2-obj-valve-ev2", A.wheelValve, 44.8, 18.6, 0.68, 0),
  propNatural("msw-b2-obj-trash-ev", A.trashRack, 40.2, 20.6, 2.0, 90),
  propNatural("msw-b2-obj-culv-ev", A.culvertMouth, 45.6, 20.5, 1.85, 90),
  propNatural("msw-b2-obj-oil-ev", A.oilPuddle, 43.4, 21.3, 1.1, 10),

  // ── B2 Zone D: Great Radial Sluice-Gate Chamber & East Smuggler Boat Slip ──
  propNatural("msw-b2-obj-sluice-n", A.sluice, 34.0, 28.0, 2.45, 0),
  propNatural("msw-b2-obj-sluice-s", A.sluice, 34.0, 34.6, 2.45, 180),
  propNatural("msw-b2-obj-valve-isl1", A.wheelValve, 33.4, 30.8, 0.72, 0),
  propNatural("msw-b2-obj-valve-isl2", A.wheelValve, 34.6, 31.6, 0.72, 0),
  propNatural("msw-b2-obj-gauge-isl", A.gaugePanel, 34.0, 30.1, 0.96, 0),
  propNatural("msw-b2-obj-flotsam-sc", A.flotsam, 31.4, 33.1, 1.32, 38),
  // East Smuggler Boat Slip
  propNatural("msw-b2-obj-boat-slip", A.rowboat, 41.4, 31.8, 2.25, 6),
  propNatural("msw-b2-obj-crate-slip1", A.crateWood, 43.8, 30.2, 0.85, -14),
  propNatural("msw-b2-obj-crate-slip2", A.barrelAle, 44.1, 33.6, 0.78, 0),
  propNatural("msw-b2-obj-lantern-slip", A.lanternHooded, 42.9, 30.1, 0.56, 0),
  propNatural("msw-b2-obj-rat-slip", A.ratNest, 40.4, 34.1, 1.15, -35),
  propNatural("msw-b2-obj-duck-slip", A.duckboard, 41.6, 30.0, 1.9, 0),

  // ── B2 Zone E: Southern Grand Retention Cistern, Pale Root Overlook & B3 Overflow Well ──
  propNatural("msw-b2-obj-pier-so1", A.pier, 25.4, 44.0, 1.48, 0),
  propNatural("msw-b2-obj-pier-so2", A.pier, 30.8, 44.0, 1.48, 90),
  propNatural("msw-b2-obj-pier-so3", A.pier, 25.4, 48.0, 1.48, 180),
  propNatural("msw-b2-obj-pier-so4", A.pier, 30.8, 48.0, 1.48, 270),
  propNatural("msw-b2-obj-flotsam-so", A.flotsam, 28.0, 47.6, 1.52, -16),
  propNatural("msw-b2-obj-shroom-so1", A.glowShroomCyan, 23.0, 49.4, 1.05, 20),
  propNatural("msw-b2-obj-shroom-so2", A.glowShroomCyan, 34.6, 44.9, 0.96, -45),
  propNatural("msw-b2-obj-moss-pr", A.mossLichen, 34.7, 43.9, 1.15, 15),
  // B2 ↔ B3 Deep Overflow Drop-Well (aligned EXACTLY at (29.6, 41.2) over B3's sub-b3-grotto-stream!)
  propNatural("msw-b2-obj-b3-well", A.manholeShaft, SHAFTS.b2ToB3Well.x, SHAFTS.b2ToB3Well.y, 1.24, 0),
  // SE Outfall Arch & Clogged Trash Screen
  propNatural("msw-b2-obj-trash-se", A.trashRack, 37.8, 50.2, 2.05, 18),
  propNatural("msw-b2-obj-culv-se", A.culvertMouth, 42.1, 51.6, 1.95, 110),
  propNatural("msw-b2-obj-duck-se", A.duckboard, 35.6, 49.2, 1.9, 20),

  // Wall-mounted iron/brass/cyan sewer bulkhead sconces (exact 1:1 natural aspect ratio!)
  propNatural("msw-b2-obj-lgt-1", A.sconceSewerIron, 9.6, 6.6, 0.58, 180),
  propNatural("msw-b2-obj-lgt-2", A.sconceSewerIron, 17.8, 8.2, 0.58, 270),
  propNatural("msw-b2-obj-lgt-3", A.sconceSewerIron, 6.2, 23.2, 0.58, 90),
  propNatural("msw-b2-obj-lgt-4", A.sconceSewerIron, 6.4, 33.4, 0.58, 90),
  propNatural("msw-b2-obj-lgt-5", A.sconceCyan, 41.8, 16.7, 0.58, 180),
  propNatural("msw-b2-obj-lgt-6", A.sconceSewerBrass, 34.0, 31.2, 0.62, 0),
  propNatural("msw-b2-obj-lgt-7", A.sconceSewerIron, 29.6, 31.2, 0.58, 90),
  propNatural("msw-b2-obj-lgt-8", A.sconceSewerIron, 22.4, 46.0, 0.58, 90),
  propNatural("msw-b2-obj-lgt-9", A.sconceCyan, 29.6, 40.7, 0.58, 180),
  propNatural("msw-b2-obj-lgt-10", A.sconceSewerIron, 39.2, 50.1, 0.58, 200),
);

// B2 Atmospheric Lights (cool teal canal bounce contrasted with warm amber sconces & cyan aether machines)
b2Lights.lights.push(
  lightPt("msw-b2-lgt-alcove", "B2 Sewer-Crew Alcove Lantern", 13.2, 4.4, 4.8, 0.78, "#F5B041", true),
  lightPt("msw-b2-lgt-nc-w", "B2 North Settling Cistern West", 11.2, 10.6, 6.5, 0.72, "#67D5C4"),
  lightPt("msw-b2-lgt-nc-e", "B2 North Settling Cistern Sluice", 17.4, 10.6, 5.8, 0.72, "#F59E42"),
  lightPt("msw-b2-lgt-nmain", "B2 North Imperial Collector Drop", 24.0, 9.2, 5.8, 0.74, "#F59E42"),
  lightPt("msw-b2-lgt-west1", "B2 West Trunk Drop-Shaft", 7.6, 23.2, 6.0, 0.74, "#F59E42"),
  lightPt("msw-b2-lgt-bs", "B2 Black-Site Drain Outfall", 8.0, 34.0, 4.8, 0.62, "#5EEAD4"),
  lightPt("msw-b2-lgt-ev", "B2 Aether Clarifier Glow", 41.8, 18.4, 6.4, 0.88, "#38BDF8"),
  lightPt("msw-b2-lgt-sc-center", "B2 Great Radial Sluice Island", 34.0, 31.2, 7.2, 0.85, "#F5A742"),
  lightPt("msw-b2-lgt-slip", "B2 Smuggler Boat Slip Lantern", 42.4, 31.6, 5.4, 0.72, "#F5B041", true),
  lightPt("msw-b2-lgt-so-n", "B2 Southern Cistern Overflow Well", 29.6, 41.5, 5.6, 0.76, "#38BDF8"),
  lightPt("msw-b2-lgt-so-c", "B2 Southern Retention Cistern", 28.0, 46.2, 7.2, 0.75, "#5EEAD4"),
  lightPt("msw-b2-lgt-se", "B2 SE Outfall Arch Lamp", 40.0, 50.8, 5.2, 0.68, "#F59E42"),
);

// B2 Dungeon-Craft & Worldbuilding DM Notes
b2Notes.dmNotes.push(
  dmNote(
    "msw-b2-note-nc",
    13.1,
    4.6,
    "NOTE",
    "B2 · North Pillared Settling Cistern & Crew Alcove (-28ft)",
    "Grand vaulted Imperial brick cistern supported by four algae-stained masonry piers. Off the northern towpath sits a dry municipal sewer-worker's alcove with handcart, waders, safety lamps, and a rolled Prussian-blue blueprint mapping every street manhole and sluice valve in the district.",
    "#60A5FA",
  ),
  dmNote(
    "msw-b2-note-bs",
    8.0,
    34.4,
    "SECRET",
    "B2 · Black-Site North Drain Outfall (-28ft)",
    "Corroded iron bars seal a drainage outfall just feet north of the Sovereign Inquisition Black-Site prison corridor. From here, quiet parties can eavesdrop on cell patrols or pry the rusted grate (DC 15 Athletics or Thieves' Tools) for a tense stealth infiltration route.",
    "#C084FC",
  ),
  dmNote(
    "msw-b2-note-ev",
    41.8,
    18.0,
    "NOTE",
    "B2 · East Aether-Drain Clarifier Vault (-28ft)",
    "Connected directly to the Watchtower Pump-House, this riveted copper filtration manifold scrubs stray aether-coolant runoff out of the district's storm drains before it reaches the river. A vertical ladder rises straight into the B1 East Alley Utility Gallery.",
    "#38BDF8",
  ),
  dmNote(
    "msw-b2-note-sluice",
    34.0,
    31.2,
    "HAZARD",
    "B2 · The Great Radial Sluice-Gate Chamber (-28ft)",
    "Central 4-way canal crossroads anchored by an elevated brass-decked control island. Cranking either twin brass floodgate wheel (Action, DC 13 Athletics) redirects a roaring 10-ft tidal surge down the East Smuggler Slip or Southern Retention Cistern — forcing DC 14 STR saves or sweeping wading foes 20 ft downstream!",
    "#F59E0B",
  ),
  dmNote(
    "msw-b2-note-slip",
    41.8,
    31.8,
    "NOTE",
    "B2 · Smuggler Skiff Slip (-28ft)",
    "Tucked off the eastern floodgate sits a quiet brick boat-niche with a moored wooden skiff, contraband casks, and a hooded watchman's lantern — used by Velvet Engine runners to move bootleg absinthe past the Inquisition street checkpoints.",
    "#60A5FA",
  ),
  dmNote(
    "msw-b2-note-south",
    29.6,
    44.4,
    "SECRET",
    "B2 · Southern Retention Cistern, Pale Root Grate & B3 Overflow Well (-28ft)",
    "Octagonal vaulted flood-retention basin nestled between the Black-Site and the Pale Root Shrine. A moss-choked east grate peers toward the cult's sanctuary, while the iron-runged Deep Overflow Drop-Well on the north-east spillway (29.6, 41.2) descends directly into the B3 Subterranean Grotto Stream!",
    "#C084FC",
  ),
);

// ── B3 Receiving Ladder & Note at (29.6, 41.2) so 1F → B1 → B2 → B3 Loop Is 100% Seamless! ──
b3Objs.objects.push(
  propNatural("msw-b3-obj-overflow-ladder", A.shaftLadder, SHAFTS.b2ToB3Well.x, SHAFTS.b2ToB3Well.y, 0.96, 0),
);
b3Lights.lights.push(
  lightPt("msw-b3-lgt-overflow", "B3 Sewer Overflow Shaft Spill", SHAFTS.b2ToB3Well.x, SHAFTS.b2ToB3Well.y, 4.6, 0.65, "#38BDF8"),
);
b3Notes.dmNotes.push(
  dmNote(
    "msw-b3-note-overflow",
    SHAFTS.b2ToB3Well.x,
    SHAFTS.b2ToB3Well.y,
    "NOTE",
    "B3 · Imperial Sewer Overflow Drop-Well (-42ft)",
    "Iron wall rungs climb straight up the wet masonry overflow shaft into the B2 Southern Retention Cistern above — linking the subterranean crystal-lake grotto all the way up to the 1F street manholes.",
    "#38BDF8",
  ),
);

// ============================================================================
// PART C — AUTOMATED INTEGRITY & OVERLAP VERIFICATION
// ============================================================================
let errors = 0;

// 1. Check ZERO polygon vertex/center overlap of new B1 sewer floors inside existing B1 rooms
for (const stroke of b1Terrain.terrainStrokes.filter((s) => s.id.startsWith("msw-"))) {
  const pts = stroke.points || [];
  const cx = pts.reduce((a, p) => a + p.x, 0) / (pts.length || 1);
  const cy = pts.reduce((a, p) => a + p.y, 0) / (pts.length || 1);
  for (const room of existingB1Rooms) {
    for (const p of [...pts, { x: cx, y: cy }]) {
      if (pointInPoly(p.x, p.y, room.pts)) {
        console.error(`OVERLAP B1: ${stroke.id} point (${p.x.toFixed(2)}, ${p.y.toFixed(2)}) intrudes into ${room.id}!`);
        errors++;
        break;
      }
    }
  }
}

// 2. Check ZERO polygon vertex/center overlap of new B2 sewer floors inside protected B2 faction rooms
for (const stroke of b2Terrain.terrainStrokes.filter((s) => s.id.startsWith("msw-"))) {
  const pts = stroke.points || [];
  const cx = pts.reduce((a, p) => a + p.x, 0) / (pts.length || 1);
  const cy = pts.reduce((a, p) => a + p.y, 0) / (pts.length || 1);
  for (const room of existingB2Protected) {
    for (const p of [...pts, { x: cx, y: cy }]) {
      if (pointInPoly(p.x, p.y, room.pts)) {
        console.error(`OVERLAP B2: ${stroke.id} point (${p.x.toFixed(2)}, ${p.y.toFixed(2)}) intrudes into ${room.id}!`);
        errors++;
        break;
      }
    }
  }
}

// 3. Check ALL msw-* placed objects for natural aspect ratio (<= 1.05x) and valid Vault assetId
for (const l of doc.layers) {
  for (const o of (l.objects || []).filter((x) => x.id.startsWith("msw-"))) {
    assertAsset(o.assetId);
    const d = dimMap.get(o.assetId);
    if (d) {
      const nat = d.w / d.h;
      const plc = o.widthCells / o.heightCells;
      const stretch = Math.max(nat / plc, plc / nat);
      if (stretch > 1.05) {
        console.error(`STRETCH ERROR: ${o.id} (${o.assetId}) stretch=${stretch.toFixed(3)}x`);
        errors++;
      }
    }
  }
}

if (errors > 0) {
  throw new Error(`Aborted writing document due to ${errors} geometry/asset error(s)!`);
}

// ── Write BOTH canonical files atomically ──
const jsonOut = JSON.stringify(doc, null, 2) + "\n";
fs.writeFileSync(DOC_PATH, jsonOut, "utf8");
fs.writeFileSync(DCMAP_PATH, jsonOut, "utf8");

console.log("SUCCESS! Built B1 & B2 Municipal Sewer System (0 overlaps, 0 stretch errors).");
console.log(
  `  B1: floors=${b1Terrain.terrainStrokes.length}, water=${b1Water.waterRegions.length}, walls=${b1Walls.walls.length}, objs=${b1Objs.objects.length}, lights=${b1Lights.lights.length}, notes=${b1Notes.dmNotes.length}`,
);
console.log(
  `  B2: floors=${b2Terrain.terrainStrokes.length}, water=${b2Water.waterRegions.length}, walls=${b2Walls.walls.length}, portals=${b2Walls.portals.length}, objs=${b2Objs.objects.length}, lights=${b2Lights.lights.length}, notes=${b2Notes.dmNotes.length}`,
);
