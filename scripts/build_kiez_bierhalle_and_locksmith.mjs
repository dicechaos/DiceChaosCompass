import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DOC_JSON_PATH = path.join(ROOT, "src/data/sovereignTempleDoc.json");
const ROOT_DCMAP_PATH = path.join(ROOT, "Temple_of_the_Sovereign.dcmap");

// Load all 3 CC0 manifests so every placed assetId is validated and aspect-ratio locked!
function loadAssetIndex() {
  const index = new Map();
  const packs = [
    ["", "public/assets/starter-cc0/manifest.json"],
    ["core-fantasy/", "public/assets/core-fantasy-cc0/manifest.json"],
    ["modular-suite/", "public/assets/modular-suite-cc0/manifest.json"],
  ];
  for (const [prefix, rel] of packs) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const data = JSON.parse(fs.readFileSync(full, "utf8"));
    for (const a of data.assets ?? []) {
      const id = a.id ?? `${prefix}${a.path}`;
      index.set(id, {
        id,
        widthPx: a.widthPx ?? 256,
        heightPx: a.heightPx ?? 256,
        defaultPpi: a.defaultPpi ?? 256,
        castsShadow: a.castsShadow ?? true,
      });
    }
  }
  return index;
}

const ASSET_INDEX = loadAssetIndex();

const BASE_RECOLOR = {
  enabled: false,
  tintHex: "#FFFFFF",
  channelR: "#FFFFFF",
  channelG: "#2E8B57",
  channelB: "#D4A438",
  hueShift: 0,
  saturation: 1,
  brightness: 1,
};

function makeTint(tintHex, strength = 0.85, mode = "auto") {
  return {
    ...BASE_RECOLOR,
    enabled: true,
    mode,
    tintHex,
    channelR: tintHex,
    strength,
  };
}

function assertValidAsset(assetId) {
  if (!ASSET_INDEX.has(assetId)) {
    throw new Error(`Invalid / unregistered assetId: ${assetId}`);
  }
  return ASSET_INDEX.get(assetId);
}

/**
 * Creates a natural-aspect-ratio-locked ObjectStamp (guarantees 0% distortion on stairs, lights & props!).
 * Specify `width` (height computed from true pixel aspect) or `height` (width computed from true pixel aspect)
 * or `scale` (multiplier on native `widthPx / defaultPpi`).
 */
function makeObj({
  id,
  assetId,
  x,
  y,
  width,
  height,
  scale = 1,
  rot = 0,
  flipX = false,
  flipY = false,
  opacity = 1,
  castsShadow,
  zOrder = 30,
  recolor,
}) {
  const meta = assertValidAsset(assetId);
  const aspect = meta.widthPx / Math.max(1, meta.heightPx);
  let widthCells;
  let heightCells;
  if (typeof width === "number" && typeof height === "number") {
    widthCells = width;
    heightCells = height;
  } else if (typeof width === "number") {
    widthCells = width;
    heightCells = width / aspect;
  } else if (typeof height === "number") {
    heightCells = height;
    widthCells = height * aspect;
  } else {
    widthCells = (meta.widthPx / meta.defaultPpi) * scale;
    heightCells = (meta.heightPx / meta.defaultPpi) * scale;
  }
  return {
    id,
    assetId,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    widthCells: Number(widthCells.toFixed(3)),
    heightCells: Number(heightCells.toFixed(3)),
    rotationRad: Number(rot.toFixed(4)),
    flipX,
    flipY,
    opacity,
    castsShadow: castsShadow ?? meta.castsShadow,
    locked: false,
    recolor: recolor ?? { ...BASE_RECOLOR },
    zOrder,
  };
}

function makePortal({
  id,
  kind,
  assetId,
  wallId,
  x,
  y,
  rot = 0,
  widthCells = 1.2,
  closed = true,
  blocksLightWhenClosed,
  swingInvert = false,
  hingeFlip = false,
}) {
  assertValidAsset(assetId);
  return {
    id,
    assetId,
    kind,
    wallId,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    rotationRad: Number(rot.toFixed(4)),
    widthCells,
    closed,
    locked: false,
    blocksLightWhenClosed: blocksLightWhenClosed ?? kind !== "window",
    swingInvert,
    hingeFlip,
  };
}

function makeWall({ id, assetId, points, thicknessCells = 0.17, closed = false, blocksLight = true }) {
  assertValidAsset(assetId);
  return {
    id,
    assetId,
    points: points.map(([x, y]) => ({ x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) })),
    thicknessCells,
    closed,
    curved: false,
    blocksLight,
  };
}

function makeFloorPoly({ id, assetId, points, opacity = 1, softness = 0.04, rotationDeg = 0 }) {
  assertValidAsset(assetId);
  return {
    id,
    assetId,
    points: points.map(([x, y]) => ({ x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) })),
    radiusCells: 0,
    opacity,
    softness,
    shape: "polygon",
    ...(rotationDeg ? { rotationDeg } : {}),
  };
}

function makeLight({ id, name, x, y, radiusCells = 6.0, colorHex = "#FFBE6B", intensity = 0.88, flicker = false }) {
  return {
    id,
    name,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    radiusCells,
    colorHex,
    intensity,
    castShadows: true,
    coneAngleDeg: 360,
    directionRad: 0,
    flicker,
  };
}

function makeNote({ id, x, y, title, body, colorHex = "#E5A93C" }) {
  return {
    id,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    badge: "NOTE",
    title,
    body,
    colorHex,
  };
}

// ============================================================================
// BUILDER
// ============================================================================
const doc = JSON.parse(fs.readFileSync(DOC_JSON_PATH, "utf8"));

const isManagedId = (id) =>
  typeof id === "string" && (id.startsWith("zahnrad-") || id.startsWith("eisen-"));

// Idempotently strip prior build items across all layers before re-inserting
for (const lyr of doc.layers) {
  if (lyr.terrainStrokes) lyr.terrainStrokes = lyr.terrainStrokes.filter((x) => !isManagedId(x.id));
  if (lyr.walls) lyr.walls = lyr.walls.filter((x) => !isManagedId(x.id));
  if (lyr.portals) lyr.portals = lyr.portals.filter((x) => !isManagedId(x.id));
  if (lyr.objects) lyr.objects = lyr.objects.filter((x) => !isManagedId(x.id));
  if (lyr.lights) lyr.lights = lyr.lights.filter((x) => !isManagedId(x.id));
  if (lyr.dmNotes) lyr.dmNotes = lyr.dmNotes.filter((x) => !isManagedId(x.id));
}

const layerById = (id) => {
  const l = doc.layers.find((x) => x.id === id);
  if (!l) throw new Error(`Layer not found: ${id}`);
  return l;
};

const b1Terrain = layerById("layer-sov-terrain-b1");
const b1Walls = layerById("layer-sov-walls-b1");
const b1Objects = layerById("layer-sov-objects-b1");
const b1Lights = layerById("layer-sov-lights-b1");
const b1Notes = layerById("layer-sov-dm-b1");

const f1Terrain = layerById("layer-dd-terrain-1");
const f1Walls = layerById("layer-dd-walls-1");
const f1Objects = layerById("layer-dd-objects-1");
const f1Lights = layerById("layer-sov-lights-1f");
const f1Notes = layerById("layer-dd-dm-notes");

const f2Terrain = layerById("layer-sov-terrain-2f");
const f2Walls = layerById("layer-sov-walls-2f");
const f2Objects = layerById("layer-sov-objects-2f");
const f2Lights = layerById("layer-sov-lights-2f");
const f2Notes = layerById("layer-sov-dm-2f");

// Exact wall angles for Building 1's two diagonal facades
const ANG_NW = Math.atan2(-8, 7); // -0.851966 rad (-48.81 deg) along (20,54)->(27,46)
const ANG_NE = Math.atan2(8, 8); // +0.785398 rad (+45.00 deg) along (28,46)->(36,54)

// ============================================================================
// 1. BUILDING 1 — ZUM GOLDENEN ZAHNRAD (1F)
// ============================================================================
// Open a clean 2.6-sq arched hearth pass-through across (26.2,52.0)-(28.8,52.0) on dd-wall-1-27
// so warm golden light from the Copper Brew-Kettle Hearth Pit pours naturally over the bar!
const wallB1 = f1Walls.walls.find((w) => w.id === "dd-wall-1-27");
if (wallB1) {
  wallB1.closed = false;
  wallB1.points = [
    { x: 26.2, y: 52.0 },
    { x: 26.0, y: 52.0 },
    { x: 23.5, y: 55.5 },
    { x: 16.5, y: 56.0 },
    { x: 15.0, y: 54.5 },
    { x: 20.0, y: 54.0 },
    { x: 27.0, y: 46.0 },
    { x: 28.0, y: 46.0 },
    { x: 36.0, y: 54.0 },
    { x: 36.5, y: 55.5 },
    { x: 33.0, y: 56.0 },
    { x: 29.0, y: 52.0 },
    { x: 28.8, y: 52.0 },
  ];
}

// Fireproof soot-darkened flagstone floor inside the central hexagonal brew-kettle & hearth recess
f1Terrain.terrainStrokes.push(
  makeFloorPoly({
    id: "zahnrad-1f-flr-hearth-pit",
    assetId: "modular-suite/terrain/forge_soot_flagstone.png",
    points: [
      [25.95, 51.95],
      [29.05, 51.95],
      [31.4, 54.3],
      [24.1, 54.3],
    ],
    softness: 0.03,
  }),
  // Warm slate tile hearth apron right behind the taproom bar + scullery kitchen floor patch
  makeFloorPoly({
    id: "zahnrad-1f-flr-kitchen-tile",
    assetId: "modular-suite/terrain/harmony/flr_dark_slate_hall_slabs.png",
    points: [
      [31.3, 52.1],
      [34.1, 52.1],
      [35.8, 53.9],
      [30.9, 53.9],
    ],
    softness: 0.03,
  }),
);

// Interior kitchen wainscot partition wall + enclosed south hearth cheek backing
f1Walls.walls.push(
  makeWall({
    id: "zahnrad-1f-wal-kitchen",
    assetId: "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png",
    points: [
      [31.1, 52.15],
      [34.15, 52.15],
    ],
    thicknessCells: 0.14,
    closed: false,
    blocksLight: true,
  }),
);

// Street Doors, Windows & Kitchen Door for Zum Goldenen Zahnrad (1F)
f1Walls.portals.push(
  // Main Souverän-Allee entrance door (centered in open sidewalk gap between planter & Litfass column)
  makePortal({
    id: "zahnrad-1f-prt-door-ne",
    kind: "door",
    assetId: "modular-suite/portals/harmony/door_bakery_warm_oak_glass.png",
    wallId: "dd-wall-1-27",
    x: 30.7,
    y: 48.7,
    rot: ANG_NE,
    widthCells: 1.35,
    closed: true,
  }),
  // Secondary Cathedral-side streetcar entrance door
  makePortal({
    id: "zahnrad-1f-prt-door-nw",
    kind: "door",
    assetId: "modular-suite/portals/harmony/door_bakery_warm_oak_glass.png",
    wallId: "dd-wall-1-27",
    x: 23.5,
    y: 50.0,
    rot: ANG_NW,
    widthCells: 1.25,
    closed: true,
  }),
  // Warm lit street windows along NE Souverän-Allee facade
  makePortal({
    id: "zahnrad-1f-prt-win-ne1",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_jugendstil_amber_teal.png",
    wallId: "dd-wall-1-27",
    x: 29.1,
    y: 47.1,
    rot: ANG_NE,
    widthCells: 1.35,
  }),
  makePortal({
    id: "zahnrad-1f-prt-win-ne2",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_bay_crimson_cafe.png",
    wallId: "dd-wall-1-27",
    x: 32.8,
    y: 50.8,
    rot: ANG_NE,
    widthCells: 1.5,
  }),
  makePortal({
    id: "zahnrad-1f-prt-win-ne3",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_tenement_sash_lit.png",
    wallId: "dd-wall-1-27",
    x: 34.7,
    y: 52.7,
    rot: ANG_NE,
    widthCells: 1.15,
  }),
  // Warm lit street windows along NW Cathedral-tram facade
  makePortal({
    id: "zahnrad-1f-prt-win-nw1",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_jugendstil_amber_teal.png",
    wallId: "dd-wall-1-27",
    x: 25.35,
    y: 47.88,
    rot: ANG_NW,
    widthCells: 1.4,
  }),
  makePortal({
    id: "zahnrad-1f-prt-win-nw2",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_bay_crimson_cafe.png",
    wallId: "dd-wall-1-27",
    x: 21.75,
    y: 52.0,
    rot: ANG_NW,
    widthCells: 1.45,
  }),
  // Interior swinging kitchen pass door
  makePortal({
    id: "zahnrad-1f-prt-door-kit",
    kind: "door",
    assetId: "portals/station_oak_door.png",
    wallId: "zahnrad-1f-wal-kitchen",
    x: 32.15,
    y: 52.15,
    rot: 0,
    widthCells: 1.0,
    closed: false,
  }),
);

// 1F Furnishings — Zum Goldenen Zahnrad
f1Objects.objects.push(
  // ── Floor Rugs & Doormats (zOrder 12..18) ──
  makeObj({
    id: "zahnrad-1f-obj-rug-main",
    assetId: "modular-suite/colorable/col_rug_rect_woven.png",
    x: 27.5,
    y: 47.95,
    width: 2.05,
    rot: 0,
    castsShadow: false,
    zOrder: 12,
    recolor: makeTint("#8B2D24", 0.72),
  }),
  makeObj({
    id: "zahnrad-1f-obj-mat-ne",
    assetId: "modular-suite/props/bedroom_home/home_woven_doormat.png",
    x: 30.25,
    y: 49.15,
    width: 0.95,
    rot: ANG_NE,
    castsShadow: false,
    zOrder: 14,
  }),
  makeObj({
    id: "zahnrad-1f-obj-mat-nw",
    assetId: "modular-suite/props/bedroom_home/home_woven_doormat.png",
    x: 24.0,
    y: 50.35,
    width: 0.9,
    rot: ANG_NW,
    castsShadow: false,
    zOrder: 14,
  }),

  // ── HERO CENTERPIECE #1: Enclosed Copper Brew-Kettle & Hearth Pit (x: 25..30, y: 52.1..53.8) ──
  makeObj({
    id: "zahnrad-1f-obj-copper-kettle-rig",
    assetId: "modular-suite/props/kiez_bierhalle_locksmith/zahnrad_copper_brew_kettle_rig.png",
    x: 27.5,
    y: 53.05,
    width: 3.1,
    rot: Math.PI, // glowing ember vents face NORTH toward the arched pass-through & taproom!
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-1f-obj-hearth-tools",
    assetId: "modular-suite/props/bedroom_home/home_fireplace_tools.png",
    x: 25.55,
    y: 53.35,
    width: 0.52,
    rot: 0.35,
    zOrder: 34,
  }),
  makeObj({
    id: "zahnrad-1f-obj-kindling",
    assetId: "modular-suite/props/kitchen/kit_kindling_basket.png",
    x: 29.45,
    y: 53.35,
    width: 0.78,
    rot: -0.25,
    zOrder: 34,
  }),
  makeObj({
    id: "zahnrad-1f-obj-pit-keg-l",
    assetId: "core-fantasy/objects/ale_barrel.png",
    x: 25.4,
    y: 52.55,
    width: 0.68,
    zOrder: 34,
  }),
  makeObj({
    id: "zahnrad-1f-obj-pit-keg-r",
    assetId: "core-fantasy/objects/ale_barrel.png",
    x: 29.55,
    y: 52.55,
    width: 0.68,
    zOrder: 34,
  }),

  // ── HERO CENTERPIECE #2: Brass-Gear Draught Tower & Oak Bierhalle Bar (y: 50.45) ──
  makeObj({
    id: "zahnrad-1f-obj-brass-bar",
    assetId: "modular-suite/props/kiez_bierhalle_locksmith/zahnrad_brass_beer_tap_bar.png",
    x: 27.5,
    y: 50.45,
    width: 3.1,
    rot: 0, // patron edge faces NORTH, bartender mug ledge & taps face SOUTH toward brew kettles
    zOrder: 34,
  }),
  // 4 Padded Bierhalle Bar Stools along the north bar rail
  ...[26.35, 27.12, 27.88, 28.65].map((sx, idx) =>
    makeObj({
      id: `zahnrad-1f-obj-barstool-${idx + 1}`,
      assetId: "modular-suite/colorable/col_bar_stool_padded.png",
      x: sx,
      y: 49.62,
      width: 0.58,
      zOrder: 32,
      recolor: makeTint("#8B2D24", 0.78),
    }),
  ),
  // Bartender's serving tray on right bar return
  makeObj({
    id: "zahnrad-1f-obj-tray",
    assetId: "modular-suite/props/tavern_clutter/tav_serving_tray_mugs.png",
    x: 29.45,
    y: 51.05,
    width: 0.56,
    rot: 0.3,
    zOrder: 36,
  }),

  // ── North Apex Dining Set (center-north taproom, y: 47.0..48.5) ──
  makeObj({
    id: "zahnrad-1f-obj-table-apex",
    assetId: "core-fantasy/objects/oak_table_round.png",
    x: 27.5,
    y: 47.7,
    width: 1.08,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-1f-obj-chair-a1",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
    x: 26.74,
    y: 47.7,
    width: 0.58,
    rot: Math.PI / 2,
    zOrder: 30,
  }),
  makeObj({
    id: "zahnrad-1f-obj-chair-a2",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
    x: 28.26,
    y: 47.7,
    width: 0.58,
    rot: -Math.PI / 2,
    zOrder: 30,
  }),
  makeObj({
    id: "zahnrad-1f-obj-chair-a3",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
    x: 27.5,
    y: 46.94,
    width: 0.58,
    rot: Math.PI,
    zOrder: 30,
  }),
  makeObj({
    id: "zahnrad-1f-obj-stew-apex",
    assetId: "modular-suite/props/tavern_clutter/tav_hot_stew_bowl.png",
    x: 27.26,
    y: 47.62,
    width: 0.35,
    zOrder: 40,
  }),
  makeObj({
    id: "zahnrad-1f-obj-sausage-apex",
    assetId: "modular-suite/props/kitchen/kit_ham_sausage_platter.png",
    x: 27.72,
    y: 47.85,
    width: 0.46,
    rot: 0.4,
    zOrder: 40,
  }),
  makeObj({
    id: "zahnrad-1f-obj-mug-apex",
    assetId: "modular-suite/props/tavern_clutter/tav_foamy_ale_mug.png",
    x: 27.68,
    y: 47.38,
    width: 0.27,
    zOrder: 41,
  }),
  makeObj({
    id: "zahnrad-1f-obj-candle-apex",
    assetId: "modular-suite/props/tavern_clutter/tav_brass_chamberstick.png",
    x: 27.45,
    y: 47.96,
    width: 0.27,
    zOrder: 41,
  }),

  // ── West Wing — Pub Booth, Card & Dart Corner + 2F Stairwell (x: 21..25.5, y: 50.8..53.6) ──
  makeObj({
    id: "zahnrad-1f-obj-west-dining",
    assetId: "core-fantasy/hero/hero_tavern_dining_set.png",
    x: 24.42,
    y: 51.82,
    width: 1.78,
    rot: 0.02,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-1f-obj-cards",
    assetId: "modular-suite/props/tavern_clutter/tav_playing_cards.png",
    x: 24.18,
    y: 51.72,
    width: 0.35,
    rot: 0.4,
    zOrder: 41,
  }),
  makeObj({
    id: "zahnrad-1f-obj-dice",
    assetId: "modular-suite/props/tavern_clutter/tav_leather_dice_cup.png",
    x: 24.68,
    y: 51.88,
    width: 0.33,
    rot: -0.3,
    zOrder: 41,
  }),
  makeObj({
    id: "zahnrad-1f-obj-mug-w1",
    assetId: "modular-suite/props/tavern_clutter/tav_foamy_ale_mug.png",
    x: 24.78,
    y: 51.58,
    width: 0.25,
    zOrder: 41,
  }),
  makeObj({
    id: "zahnrad-1f-obj-dartboard",
    assetId: "modular-suite/props/tavern_clutter/tav_dartboard_darts.png",
    x: 24.95,
    y: 53.05,
    width: 0.56,
    rot: -0.65,
    zOrder: 36,
  }),
  makeObj({
    id: "zahnrad-1f-obj-lute",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_lute.png",
    x: 23.8,
    y: 53.35,
    width: 0.65,
    rot: 0.5,
    zOrder: 35,
  }),
  makeObj({
    id: "zahnrad-1f-obj-pub-cat",
    assetId: "modular-suite/props/bedroom_home/home_sleeping_tabby_cat.png",
    x: 23.1,
    y: 53.35,
    width: 0.58,
    rot: -0.4,
    zOrder: 35,
  }),
  // 2F Guest Staircase in quiet SW nook (aligned 1:1 with 2F landing!)
  makeObj({
    id: "zahnrad-1f-obj-stair-up-2f",
    assetId: "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png",
    x: 21.85,
    y: 53.2,
    height: 1.48,
    rot: Math.PI / 2,
    zOrder: 25,
  }),

  // ── East Wing — Boulevard Dining Alcove & Compact Hot-Kitchen Scullery ──
  makeObj({
    id: "zahnrad-1f-obj-table-east",
    assetId: "core-fantasy/objects/oak_table_round.png",
    x: 30.55,
    y: 51.05,
    width: 1.04,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-1f-obj-chair-e1",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
    x: 29.84,
    y: 51.05,
    width: 0.56,
    rot: Math.PI / 2,
    zOrder: 30,
  }),
  makeObj({
    id: "zahnrad-1f-obj-chair-e2",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
    x: 31.26,
    y: 51.05,
    width: 0.56,
    rot: -Math.PI / 2,
    zOrder: 30,
  }),
  makeObj({
    id: "zahnrad-1f-obj-chair-e3",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
    x: 30.55,
    y: 50.3,
    width: 0.56,
    rot: Math.PI,
    zOrder: 30,
  }),
  makeObj({
    id: "zahnrad-1f-obj-chicken-east",
    assetId: "modular-suite/props/tavern_clutter/tav_roast_chicken_platter.png",
    x: 30.52,
    y: 51.05,
    width: 0.46,
    rot: -0.25,
    zOrder: 40,
  }),
  makeObj({
    id: "zahnrad-1f-obj-wine-east",
    assetId: "modular-suite/props/tavern_clutter/tav_wine_bottle_goblet.png",
    x: 30.86,
    y: 50.84,
    width: 0.32,
    zOrder: 41,
  }),
  makeObj({
    id: "zahnrad-1f-obj-plate-east",
    assetId: "modular-suite/props/tavern_clutter/tav_pewter_place_setting.png",
    x: 30.2,
    y: 51.18,
    width: 0.36,
    rot: 0.2,
    zOrder: 40,
  }),
  // Compact Kitchen & Scullery (x: 31.2..35.0, y: 52.3..53.8)
  // B1 Keg-Cellar Stone Stair aligned 1:1 with B1 cellar below!
  makeObj({
    id: "zahnrad-1f-obj-stair-down-b1",
    assetId: "modular-suite/props/stairs_architectural/stair_cellar_stone_descent.png",
    x: 31.95,
    y: 53.25,
    height: 1.32,
    rot: Math.PI / 2,
    zOrder: 25,
  }),
  makeObj({
    id: "zahnrad-1f-obj-cookstove",
    assetId: "modular-suite/props/kitchen/kit_iron_cookstove.png",
    x: 33.55,
    y: 53.05,
    width: 1.15,
    rot: 0,
    zOrder: 33,
  }),
  makeObj({
    id: "zahnrad-1f-obj-stockpot",
    assetId: "modular-suite/props/kitchen/kit_copper_stockpot.png",
    x: 33.3,
    y: 52.94,
    width: 0.42,
    zOrder: 40,
  }),
  makeObj({
    id: "zahnrad-1f-obj-skillet",
    assetId: "modular-suite/props/kitchen/kit_cast_iron_skillet.png",
    x: 33.82,
    y: 53.12,
    width: 0.38,
    rot: 0.6,
    zOrder: 40,
  }),
  makeObj({
    id: "zahnrad-1f-obj-butcherblock",
    assetId: "modular-suite/props/kitchen/kit_butcher_block.png",
    x: 34.55,
    y: 53.22,
    width: 0.72,
    zOrder: 33,
  }),
  makeObj({
    id: "zahnrad-1f-obj-plates",
    assetId: "modular-suite/props/kitchen/kit_ceramic_plate_stack.png",
    x: 34.58,
    y: 53.1,
    width: 0.34,
    zOrder: 40,
  }),
  makeObj({
    id: "zahnrad-1f-obj-mop",
    assetId: "modular-suite/props/tavern_clutter/tav_mop_water_bucket.png",
    x: 32.8,
    y: 52.52,
    width: 0.5,
    zOrder: 34,
  }),

  // ── Overhead Chandelier & Wall Lighting Fixtures (strict 1:1 aspect ratio!) ──
  makeObj({
    id: "zahnrad-1f-obj-chandelier",
    assetId: "core-fantasy/hero/hero_iron_chandelier.png",
    x: 27.5,
    y: 48.95,
    width: 1.16,
    castsShadow: false,
    zOrder: 84,
  }),
  makeObj({
    id: "zahnrad-1f-obj-sconce-w",
    assetId: "modular-suite/props/harmony_lighting/lgt_sconce_tavern_lantern_hook.png",
    x: 23.0,
    y: 51.0,
    width: 0.54,
    rot: ANG_NW + Math.PI / 2,
    castsShadow: false,
    zOrder: 60,
  }),
  makeObj({
    id: "zahnrad-1f-obj-sconce-e",
    assetId: "modular-suite/props/harmony_lighting/lgt_sconce_tavern_lantern_hook.png",
    x: 31.8,
    y: 50.25,
    width: 0.54,
    rot: ANG_NE - Math.PI / 2,
    castsShadow: false,
    zOrder: 60,
  }),

  // ── Exterior Boulevard Charm (Rectangular Striped Shop Awning + Daily Menu Signboard) ──
  makeObj({
    id: "zahnrad-1f-obj-awning-ne",
    assetId: "core-fantasy/colorable/market_awning_colorable.png",
    x: 31.12,
    y: 48.28,
    width: 1.95,
    rot: ANG_NE,
    zOrder: 78,
    recolor: makeTint("#1E5631", 0.78),
  }),
  makeObj({
    id: "zahnrad-1f-obj-chalkboard-ne",
    assetId: "modular-suite/props/market_tailor/mkt_sidewalk_chalkboard.png",
    x: 29.75,
    y: 47.2,
    width: 0.65,
    rot: ANG_NE + 0.15,
    zOrder: 36,
  }),
);

// 1F Dynamic Warm Lighting — Zum Goldenen Zahnrad
f1Lights.lights.push(
  makeLight({
    id: "zahnrad-1f-lgt-hearth",
    name: "Zahnrad Copper Brew-Kettle Hearth",
    x: 27.5,
    y: 52.45,
    radiusCells: 7.5,
    colorHex: "#FF9240",
    intensity: 0.96,
    flicker: true,
  }),
  makeLight({
    id: "zahnrad-1f-lgt-hall",
    name: "Zahnrad Bierhalle Chandelier",
    x: 27.5,
    y: 48.9,
    radiusCells: 7.2,
    colorHex: "#FFCC7A",
    intensity: 0.92,
  }),
  makeLight({
    id: "zahnrad-1f-lgt-west",
    name: "Zahnrad West Booth Lantern",
    x: 23.6,
    y: 51.8,
    radiusCells: 5.5,
    colorHex: "#FFBE6B",
    intensity: 0.84,
  }),
  makeLight({
    id: "zahnrad-1f-lgt-kitchen",
    name: "Zahnrad Scullery Kitchen Lamp",
    x: 33.4,
    y: 53.0,
    radiusCells: 5.0,
    colorHex: "#FFB85C",
    intensity: 0.86,
  }),
);

// 1F Slice-of-Life DM Note (Pure everyday neighborhood flavor — zero conspiracies!)
f1Notes.dmNotes.push(
  makeNote({
    id: "zahnrad-1f-note-main",
    x: 27.5,
    y: 49.4,
    title: "1F · Zum Goldenen Zahnrad (Bierhalle & House Brewery)",
    body: "Honest, bustling working-class Bierhalle run by Marta & Fritz Köhler right across the tracks from the Cathedral. Twin gleaming copper brew-kettles hiss inside the arched stone hearth pit behind the brass cogwheel draught bar, serving house amber lager (2 cp), steaming beef goulash, and hot salted pretzels to off-duty tram conductors, shopkeepers, and travelers. SW oak stairs lead up to 2 clean guest rooms (5 sp/night); SE scullery stone steps descend to the B1 Keg & Larder Cellar.",
    colorHex: "#E5A93C",
  }),
);

// ============================================================================
// 2. BUILDING 1 — ZUM GOLDENEN ZAHNRAD (B1 KEG & COLD LARDER CELLAR)
// ============================================================================
const ZAHNRAD_B1_POLY = [
  [27.5, 47.4],
  [35.2, 53.8],
  [30.9, 53.8],
  [29.0, 52.0],
  [26.0, 52.0],
  [24.2, 53.8],
  [23.2, 53.8],
  [23.2, 51.4],
];

b1Terrain.terrainStrokes.push(
  makeFloorPoly({
    id: "zahnrad-b1-flr-main",
    assetId: "core-fantasy/terrain/dungeon_flagstone.png",
    points: ZAHNRAD_B1_POLY,
    softness: 0.03,
  }),
);

b1Walls.walls.push(
  makeWall({
    id: "zahnrad-b1-wal-perim",
    assetId: "modular-suite/walls/wall_cellar_brick.png",
    points: ZAHNRAD_B1_POLY,
    thicknessCells: 0.2,
    closed: true,
    blocksLight: true,
  }),
);

b1Objects.objects.push(
  // Stone stairs aligned 1:1 directly beneath 1F kitchen cellar descent at (31.95, 53.25)
  makeObj({
    id: "zahnrad-b1-obj-stair",
    assetId: "modular-suite/props/stairs_architectural/stair_cellar_stone_descent.png",
    x: 31.95,
    y: 53.25,
    height: 1.32,
    rot: Math.PI / 2,
    zOrder: 25,
  }),
  makeObj({
    id: "zahnrad-b1-obj-keg-rack-1",
    assetId: "core-fantasy/hero/hero_ale_keg_rack.png",
    x: 27.5,
    y: 49.05,
    width: 1.85,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-b1-obj-keg-rack-2",
    assetId: "core-fantasy/hero/hero_ale_keg_rack.png",
    x: 29.8,
    y: 50.85,
    width: 1.75,
    rot: 0.78,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-b1-obj-keg-rack-3",
    assetId: "core-fantasy/hero/hero_ale_keg_rack.png",
    x: 24.95,
    y: 51.4,
    width: 1.7,
    rot: -0.78,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-b1-obj-wine-rack",
    assetId: "core-fantasy/hero/hero_wine_rack.png",
    x: 25.85,
    y: 49.8,
    width: 1.3,
    rot: -0.78,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-b1-obj-barrel-1",
    assetId: "modular-suite/modular/barrel_lying_oak.png",
    x: 28.8,
    y: 50.1,
    width: 0.85,
    rot: 0.4,
    zOrder: 33,
  }),
  makeObj({
    id: "zahnrad-b1-obj-sacks-1",
    assetId: "modular-suite/modular/sack_burlap_lg.png",
    x: 24.1,
    y: 52.85,
    width: 0.85,
    zOrder: 33,
  }),
  makeObj({
    id: "zahnrad-b1-obj-sacks-2",
    assetId: "modular-suite/modular/sack_burlap_lg.png",
    x: 24.95,
    y: 52.7,
    width: 0.8,
    rot: 0.6,
    zOrder: 33,
  }),
  makeObj({
    id: "zahnrad-b1-obj-apples",
    assetId: "modular-suite/props/market_tailor/mkt_apple_crate.png",
    x: 33.45,
    y: 53.25,
    width: 0.82,
    zOrder: 33,
  }),
  makeObj({
    id: "zahnrad-b1-obj-produce",
    assetId: "modular-suite/props/market_tailor/mkt_produce_crate.png",
    x: 32.85,
    y: 52.45,
    width: 0.82,
    rot: 0.78,
    zOrder: 33,
  }),
  makeObj({
    id: "zahnrad-b1-obj-cheese",
    assetId: "modular-suite/props/kitchen/kit_cheese_wheel.png",
    x: 26.85,
    y: 51.2,
    width: 0.55,
    zOrder: 34,
  }),
  makeObj({
    id: "zahnrad-b1-obj-firewood",
    assetId: "modular-suite/props/district_streets/str_split_firewood_rack.png",
    x: 28.1,
    y: 51.35,
    width: 1.15,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-b1-obj-pendant-1",
    assetId: "modular-suite/props/harmony_lighting/lgt_ceiling_enamel_workshop_pendant.png",
    x: 27.5,
    y: 50.5,
    width: 0.72,
    castsShadow: false,
    zOrder: 80,
  }),
  makeObj({
    id: "zahnrad-b1-obj-pendant-2",
    assetId: "modular-suite/props/harmony_lighting/lgt_ceiling_enamel_workshop_pendant.png",
    x: 31.8,
    y: 52.5,
    width: 0.72,
    castsShadow: false,
    zOrder: 80,
  }),
);

b1Lights.lights.push(
  makeLight({
    id: "zahnrad-b1-lgt-1",
    name: "Zahnrad Keg Cellar Pendant",
    x: 27.5,
    y: 50.5,
    radiusCells: 6.5,
    colorHex: "#FFC26B",
    intensity: 0.88,
  }),
  makeLight({
    id: "zahnrad-b1-lgt-2",
    name: "Zahnrad Larder Stair Light",
    x: 31.8,
    y: 52.5,
    radiusCells: 5.5,
    colorHex: "#FFC26B",
    intensity: 0.84,
  }),
);

b1Notes.dmNotes.push(
  makeNote({
    id: "zahnrad-b1-note-cellar",
    x: 27.5,
    y: 50.5,
    title: "B1 · Zahnrad Brewmaster's Keg & Larder Cellar",
    body: "Cool brick-vaulted brewery cellar beneath Zum Goldenen Zahnrad. Neat oak racks of maturing amber lager, sacks of malted barley, stacked beech firewood for the copper kettles overhead, and cold-larder crates of apples, cabbage, and aged cheese.",
    colorHex: "#E5A93C",
  }),
);

// ============================================================================
// 3. BUILDING 1 — ZUM GOLDENEN ZAHNRAD (2F PROPRIETORS' FLAT & 2 GUEST ROOMS)
// ============================================================================
const ZAHNRAD_2F_POLY = [
  [27.0, 46.0],
  [28.0, 46.0],
  [35.6, 53.6],
  [31.0, 53.6],
  [29.0, 51.8],
  [26.0, 51.8],
  [24.3, 53.6],
  [20.4, 53.6],
];

f2Terrain.terrainStrokes.push(
  makeFloorPoly({
    id: "zahnrad-2f-flr-main",
    assetId: "modular-suite/terrain/harmony/flr_honey_oak_herringbone.png",
    points: ZAHNRAD_2F_POLY,
    softness: 0.03,
  }),
  // Flat dark-slate chimney terrace cap directly above the 1F Brew-Kettle Hearth Pit so 1F kettles stay enclosed!
  makeFloorPoly({
    id: "zahnrad-2f-flr-flue-cap",
    assetId: "modular-suite/terrain/harmony/flr_dark_slate_hall_slabs.png",
    points: [
      [25.95, 51.8],
      [29.05, 51.8],
      [31.1, 54.0],
      [24.2, 54.0],
    ],
    softness: 0.02,
  }),
);

f2Walls.walls.push(
  makeWall({
    id: "zahnrad-2f-wal-perim",
    assetId: "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png",
    points: ZAHNRAD_2F_POLY,
    thicknessCells: 0.2,
    closed: true,
    blocksLight: true,
  }),
  // Horizontal partition separating North Apex Proprietors' Flat from central corridor
  makeWall({
    id: "zahnrad-2f-wal-flat-s",
    assetId: "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png",
    points: [
      [23.35, 50.2],
      [32.2, 50.2],
    ],
    thicknessCells: 0.14,
    closed: false,
    blocksLight: true,
  }),
  // Partition separating West Wayfarer Room from SW Stair Landing
  makeWall({
    id: "zahnrad-2f-wal-west-rm",
    assetId: "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png",
    points: [
      [23.35, 51.8],
      [25.9, 51.8],
    ],
    thicknessCells: 0.14,
    closed: false,
    blocksLight: true,
  }),
  // Partition separating East Wayfarer Room from central hallway
  makeWall({
    id: "zahnrad-2f-wal-east-rm",
    assetId: "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png",
    points: [
      [30.5, 50.2],
      [30.5, 53.1],
    ],
    thicknessCells: 0.14,
    closed: false,
    blocksLight: true,
  }),
);

f2Walls.portals.push(
  // Interior room doors
  makePortal({
    id: "zahnrad-2f-prt-door-flat",
    kind: "door",
    assetId: "portals/station_oak_door.png",
    wallId: "zahnrad-2f-wal-flat-s",
    x: 27.5,
    y: 50.2,
    rot: 0,
    widthCells: 1.0,
    closed: true,
  }),
  makePortal({
    id: "zahnrad-2f-prt-door-east",
    kind: "door",
    assetId: "portals/station_oak_door.png",
    wallId: "zahnrad-2f-wal-east-rm",
    x: 30.5,
    y: 51.1,
    rot: Math.PI / 2,
    widthCells: 1.0,
    closed: true,
  }),
  makePortal({
    id: "zahnrad-2f-prt-door-west",
    kind: "door",
    assetId: "portals/station_oak_door.png",
    wallId: "zahnrad-2f-wal-west-rm",
    x: 24.4,
    y: 51.8,
    rot: 0,
    widthCells: 0.95,
    closed: true,
  }),
  // Geranium flowerbox & lit sash windows overlooking Souverän-Allee & Cathedral
  makePortal({
    id: "zahnrad-2f-prt-win-ne1",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png",
    wallId: "zahnrad-2f-wal-perim",
    x: 29.7,
    y: 47.7,
    rot: ANG_NE,
    widthCells: 1.35,
  }),
  makePortal({
    id: "zahnrad-2f-prt-win-ne2",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png",
    wallId: "zahnrad-2f-wal-perim",
    x: 33.3,
    y: 51.3,
    rot: ANG_NE,
    widthCells: 1.35,
  }),
  makePortal({
    id: "zahnrad-2f-prt-win-nw1",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png",
    wallId: "zahnrad-2f-wal-perim",
    x: 25.15,
    y: 48.1,
    rot: ANG_NW,
    widthCells: 1.35,
  }),
  makePortal({
    id: "zahnrad-2f-prt-win-nw2",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_tenement_sash_lit.png",
    wallId: "zahnrad-2f-wal-perim",
    x: 22.1,
    y: 51.6,
    rot: ANG_NW,
    widthCells: 1.25,
  }),
);

f2Objects.objects.push(
  // Aligned 2F Oak Stair Landing directly above 1F stair at (21.85, 53.2)
  makeObj({
    id: "zahnrad-2f-obj-stair",
    assetId: "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png",
    x: 21.85,
    y: 53.2,
    height: 1.48,
    rot: Math.PI / 2,
    zOrder: 25,
  }),
  // Hallway runner rug
  makeObj({
    id: "zahnrad-2f-obj-hall-rug",
    assetId: "modular-suite/colorable/col_rug_rect_narrow.png",
    x: 27.5,
    y: 51.0,
    width: 2.8,
    height: 0.9,
    castsShadow: false,
    zOrder: 14,
    recolor: makeTint("#8B2D24", 0.72),
  }),

  // ── North Apex Proprietors' Cozy Family Flat (x: 24..31, y: 46.5..50.0) ──
  makeObj({
    id: "zahnrad-2f-obj-flat-rug",
    assetId: "modular-suite/colorable/col_rug_round_braid.png",
    x: 27.5,
    y: 48.6,
    width: 2.1,
    castsShadow: false,
    zOrder: 14,
    recolor: makeTint("#C28A3A", 0.65),
  }),
  makeObj({
    id: "zahnrad-2f-obj-flat-bed",
    assetId: "core-fantasy/colorable/inn_double_bed_colorable.png",
    x: 27.5,
    y: 47.45,
    width: 1.5,
    rot: 0,
    zOrder: 32,
    recolor: makeTint("#2E5E4E", 0.78),
  }),
  makeObj({
    id: "zahnrad-2f-obj-flat-wardrobe",
    assetId: "modular-suite/props/bedroom_home/home_oak_wardrobe.png",
    x: 25.4,
    y: 49.4,
    width: 1.25,
    rot: 0,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-2f-obj-flat-sofa",
    assetId: "modular-suite/colorable/col_study_settee.png",
    x: 29.7,
    y: 49.1,
    width: 1.5,
    rot: -0.78,
    zOrder: 32,
    recolor: makeTint("#7E302C", 0.76),
  }),
  makeObj({
    id: "zahnrad-2f-obj-flat-stove",
    assetId: "objects/potbelly_cast_stove.png",
    x: 28.58,
    y: 48.05,
    width: 0.82,
    zOrder: 33,
  }),
  makeObj({
    id: "zahnrad-2f-obj-flat-fern",
    assetId: "modular-suite/props/bedroom_home/home_potted_fern.png",
    x: 26.25,
    y: 47.7,
    width: 0.62,
    zOrder: 34,
  }),
  makeObj({
    id: "zahnrad-2f-obj-flat-lamp",
    assetId: "modular-suite/props/harmony_lighting/lgt_floor_parlor_pleated_cream.png",
    x: 29.0,
    y: 49.55,
    width: 0.64,
    zOrder: 36,
  }),

  // ── Twin Copper Brewery Chimney Flue Vents rising through the 2F Slate Hearth Roof Cap ──
  makeObj({
    id: "zahnrad-2f-obj-flue-l",
    assetId: "modular-suite/props/sewers_alleys/sew_storm_drain_grate.png",
    x: 26.65,
    y: 52.95,
    width: 0.88,
    zOrder: 30,
  }),
  makeObj({
    id: "zahnrad-2f-obj-flue-r",
    assetId: "modular-suite/props/sewers_alleys/sew_storm_drain_grate.png",
    x: 28.35,
    y: 52.95,
    width: 0.88,
    zOrder: 30,
  }),

  // ── West Wayfarer Guest Room #1 (x: 23.6..25.6, y: 52.0..53.4) + Reading Nook ──
  makeObj({
    id: "zahnrad-2f-obj-w-bed",
    assetId: "core-fantasy/colorable/inn_single_bed_colorable.png",
    x: 24.3,
    y: 52.85,
    width: 0.95,
    rot: Math.PI / 2,
    zOrder: 32,
    recolor: makeTint("#466B8A", 0.78),
  }),
  makeObj({
    id: "zahnrad-2f-obj-w-wash",
    assetId: "modular-suite/props/bedroom_home/home_washstand_basin.png",
    x: 23.72,
    y: 50.92,
    width: 0.74,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-2f-obj-w-trunk",
    assetId: "modular-suite/props/bedroom_home/home_brass_footlocker.png",
    x: 25.05,
    y: 50.7,
    width: 0.88,
    zOrder: 32,
  }),

  // ── East Wayfarer Guest Room #2 (x: 30.8..34.9, y: 50.5..53.3) ──
  makeObj({
    id: "zahnrad-2f-obj-e-rug",
    assetId: "core-fantasy/colorable/woven_oval_rug_colorable.png",
    x: 32.5,
    y: 52.1,
    width: 1.8,
    castsShadow: false,
    zOrder: 14,
    recolor: makeTint("#A66A38", 0.7),
  }),
  makeObj({
    id: "zahnrad-2f-obj-e-bed",
    assetId: "core-fantasy/colorable/inn_double_bed_colorable.png",
    x: 33.15,
    y: 52.55,
    width: 1.32,
    rot: Math.PI / 2,
    zOrder: 32,
    recolor: makeTint("#7B3E3E", 0.78),
  }),
  makeObj({
    id: "zahnrad-2f-obj-e-nightstand",
    assetId: "modular-suite/props/bedroom_home/home_bare_nightstand.png",
    x: 31.85,
    y: 51.1,
    width: 0.62,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-2f-obj-e-candle",
    assetId: "modular-suite/props/tavern_clutter/tav_brass_chamberstick.png",
    x: 31.85,
    y: 51.1,
    width: 0.28,
    zOrder: 40,
  }),
  makeObj({
    id: "zahnrad-2f-obj-e-wash",
    assetId: "modular-suite/props/bedroom_home/home_washstand_basin.png",
    x: 31.18,
    y: 52.7,
    width: 0.76,
    rot: Math.PI / 2,
    zOrder: 32,
  }),
  makeObj({
    id: "zahnrad-2f-obj-e-trunk",
    assetId: "modular-suite/props/bedroom_home/home_brass_footlocker.png",
    x: 31.3,
    y: 51.9,
    width: 0.9,
    rot: Math.PI / 2,
    zOrder: 32,
  }),
);

f2Lights.lights.push(
  makeLight({
    id: "zahnrad-2f-lgt-flat",
    name: "Zahnrad 2F Proprietors' Flat Lamp",
    x: 27.5,
    y: 48.6,
    radiusCells: 6.2,
    colorHex: "#FFD28C",
    intensity: 0.88,
  }),
  makeLight({
    id: "zahnrad-2f-lgt-hall",
    name: "Zahnrad 2F Landing Sconce",
    x: 26.8,
    y: 51.0,
    radiusCells: 5.2,
    colorHex: "#FFC875",
    intensity: 0.82,
  }),
  makeLight({
    id: "zahnrad-2f-lgt-east",
    name: "Zahnrad 2F Wayfarer Room Lamp",
    x: 32.4,
    y: 52.0,
    radiusCells: 5.5,
    colorHex: "#FFD08A",
    intensity: 0.84,
  }),
);

f2Notes.dmNotes.push(
  makeNote({
    id: "zahnrad-2f-note-rooms",
    x: 27.5,
    y: 48.8,
    title: "2F · Zum Goldenen Zahnrad — Proprietors' Flat & Wayfarer Rooms",
    body: "Sunlit upstairs home of the Köhler family (North Apex flat with geranium window boxes) plus two tidy, honest rentable guest rooms (5 sp/night including hot breakfast & morning coffee downstairs) overlooking the Cathedral spires and Souverän-Allee.",
    colorHex: "#E5A93C",
  }),
);

// ============================================================================
// 4. BUILDING 2 — EISEN & BOLZEN (1F IRONMONGER, LOCKSMITH & HARDWARE SHOP)
// ============================================================================
// Interior oak-wainscot stairwell partition wall on 1F (x = 41.25)
f1Walls.walls.push(
  makeWall({
    id: "eisen-1f-wal-stair",
    assetId: "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png",
    points: [
      [41.25, 13.0],
      [41.25, 17.0],
    ],
    thicknessCells: 0.14,
    closed: false,
    blocksLight: true,
  }),
);

// Shop Doors & Display Windows cut into dd-wall-1-29 (x: 39..48.5, y: 13..17)
f1Walls.portals.push(
  // Main South Street Door (just east of the glowing Wanted & Curfew Board at 39.9, 17.3!)
  makePortal({
    id: "eisen-1f-prt-door-south",
    kind: "door",
    assetId: "modular-suite/portals/harmony/door_bakery_warm_oak_glass.png",
    wallId: "dd-wall-1-29",
    x: 42.45,
    y: 17.0,
    rot: 0,
    widthCells: 1.25,
    closed: true,
  }),
  // South Showroom & Locksmith Bench Display Windows
  makePortal({
    id: "eisen-1f-prt-win-s1",
    kind: "window",
    assetId: "modular-suite/portals/portal_bakery_window.png",
    wallId: "dd-wall-1-29",
    x: 44.5,
    y: 17.0,
    rot: 0,
    widthCells: 1.35,
  }),
  makePortal({
    id: "eisen-1f-prt-win-s2",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_jugendstil_amber_teal.png",
    wallId: "dd-wall-1-29",
    x: 46.55,
    y: 17.0,
    rot: 0,
    widthCells: 1.4,
  }),
  // North Tram-Alley Workshop Windows
  makePortal({
    id: "eisen-1f-prt-win-n1",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_tenement_sash_lit.png",
    wallId: "dd-wall-1-29",
    x: 42.5,
    y: 13.0,
    rot: 0,
    widthCells: 1.2,
  }),
  makePortal({
    id: "eisen-1f-prt-win-n2",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_tenement_sash_lit.png",
    wallId: "dd-wall-1-29",
    x: 46.0,
    y: 13.0,
    rot: 0,
    widthCells: 1.25,
  }),
  // Interior door between Showroom & West Stairwell Core (closed cleanly so landing stays clear!)
  makePortal({
    id: "eisen-1f-prt-door-stair",
    kind: "door",
    assetId: "modular-suite/portals/harmony/door_tenement_peeling_green.png",
    wallId: "eisen-1f-wal-stair",
    x: 41.25,
    y: 15.85,
    rot: Math.PI / 2,
    widthCells: 0.95,
    closed: true,
  }),
);

// 1F Furnishings — Eisen & Bolzen
f1Objects.objects.push(
  // ── West Stairwell Core (x: 39.2..41.1, y: 13.2..16.8) ──
  // Cellar Stone Descent aligned PIXEL-FOR-PIXEL above existing B1 stair `sub-b1-obj-214` at (40.4, 15.0)!
  makeObj({
    id: "eisen-1f-obj-stair-down-b1",
    assetId: "modular-suite/props/stairs_architectural/stair_cellar_stone_descent.png",
    x: 40.4,
    y: 15.0,
    height: 1.25,
    rot: Math.PI / 2,
    zOrder: 25,
  }),
  // Narrow Oak Staircase rising to 2F Locksmith Flat at (40.1, 13.75) (aligned 1:1 with 2F!)
  makeObj({
    id: "eisen-1f-obj-stair-up-2f",
    assetId: "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png",
    x: 40.1,
    y: 13.75,
    height: 1.25,
    rot: Math.PI / 2,
    zOrder: 25,
  }),
  makeObj({
    id: "eisen-1f-obj-stair-crate",
    assetId: "core-fantasy/objects/wooden_crate.png",
    x: 39.75,
    y: 16.25,
    width: 0.68,
    zOrder: 32,
  }),
  makeObj({
    id: "eisen-1f-obj-stair-broom",
    assetId: "modular-suite/props/tavern_clutter/tav_straw_broom.png",
    x: 40.55,
    y: 16.42,
    width: 0.62,
    rot: 0.35,
    zOrder: 34,
  }),

  // ── Center Hardware Showroom (x: 41.4..45.2, y: 13.2..16.8) ──
  makeObj({
    id: "eisen-1f-obj-doormat",
    assetId: "modular-suite/props/bedroom_home/home_woven_doormat.png",
    x: 42.45,
    y: 16.48,
    width: 0.95,
    castsShadow: false,
    zOrder: 14,
  }),
  // HERO CENTERPIECE #4 (×2): Ironmonger Hardware & Lantern Display Racks along North Showroom Wall
  makeObj({
    id: "eisen-1f-obj-shelf-1",
    assetId: "modular-suite/props/kiez_bierhalle_locksmith/eisen_hardware_shelving_rack.png",
    x: 42.3,
    y: 13.65,
    width: 1.82,
    rot: 0,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-1f-obj-shelf-2",
    assetId: "modular-suite/props/kiez_bierhalle_locksmith/eisen_hardware_shelving_rack.png",
    x: 44.25,
    y: 13.65,
    width: 1.82,
    rot: 0,
    zOrder: 33,
  }),
  // Merchant Sales Counter + Brass Bell + Ledger + Padlocks + Lanterns
  makeObj({
    id: "eisen-1f-obj-counter",
    assetId: "modular-suite/props/market_tailor/mkt_bare_shop_counter.png",
    x: 43.95,
    y: 15.55,
    width: 1.55,
    rot: 0,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-1f-obj-bell",
    assetId: "modular-suite/props/post_office/po_brass_desk_bell.png",
    x: 43.45,
    y: 15.65,
    width: 0.34,
    zOrder: 40,
  }),
  makeObj({
    id: "eisen-1f-obj-ledger",
    assetId: "modular-suite/props/post_office/po_open_ledger.png",
    x: 43.95,
    y: 15.48,
    width: 0.56,
    rot: 0.1,
    zOrder: 40,
  }),
  makeObj({
    id: "eisen-1f-obj-padlocks-ctr",
    assetId: "modular-suite/props/market_tailor/mkt_iron_padlock_keys.png",
    x: 44.45,
    y: 15.62,
    width: 0.42,
    rot: -0.25,
    zOrder: 40,
  }),
  makeObj({
    id: "eisen-1f-obj-lantern-ctr",
    assetId: "modular-suite/props/camp_travel/cmp_brass_oil_lantern.png",
    x: 44.52,
    y: 15.22,
    width: 0.4,
    zOrder: 41,
  }),
  // Practical Adventurer Gear & Rope Display (SW showroom corner)
  makeObj({
    id: "eisen-1f-obj-rope-basket",
    assetId: "modular-suite/props/market_tailor/mkt_coiled_rope_basket.png",
    x: 41.78,
    y: 14.55,
    width: 0.78,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-1f-obj-grappling",
    assetId: "modular-suite/props/camp_travel/cmp_rope_grappling_hook.png",
    x: 42.58,
    y: 14.55,
    width: 0.62,
    rot: 0.4,
    zOrder: 34,
  }),
  makeObj({
    id: "eisen-1f-obj-pack",
    assetId: "modular-suite/props/camp_travel/cmp_leather_backpack.png",
    x: 42.65,
    y: 15.32,
    width: 0.6,
    rot: -0.2,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-1f-obj-helm",
    assetId: "modular-suite/props/mining_cavern/min_miner_helmet.png",
    x: 43.35,
    y: 15.2,
    width: 0.42,
    rot: 0.35,
    zOrder: 40,
  }),

  // ── East Master Locksmith's Precision Workshop (x: 45.2..47.8, y: 13.2..16.8) ──
  // HERO CENTERPIECE #3: Brass Key-Cutting Lathe & Locksmith Bench under sunlit south window!
  makeObj({
    id: "eisen-1f-obj-key-bench",
    assetId: "modular-suite/props/kiez_bierhalle_locksmith/eisen_locksmith_key_bench.png",
    x: 46.55,
    y: 16.18,
    width: 2.2,
    rot: Math.PI, // bench vise projects north toward craftsman standing at the window
    zOrder: 34,
  }),
  makeObj({
    id: "eisen-1f-obj-lock-stool",
    assetId: "modular-suite/modular/bare_oak_stool.png",
    x: 46.45,
    y: 15.22,
    width: 0.56,
    zOrder: 32,
  }),
  makeObj({
    id: "eisen-1f-obj-vise-bench",
    assetId: "modular-suite/props/blacksmith/bs_carpenter_workbench.png",
    x: 46.45,
    y: 13.78,
    width: 1.55,
    rot: 0,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-1f-obj-toolbox",
    assetId: "modular-suite/props/blacksmith/bs_open_toolbox.png",
    x: 46.05,
    y: 13.75,
    width: 0.62,
    rot: 0.15,
    zOrder: 40,
  }),
  makeObj({
    id: "eisen-1f-obj-tongs",
    assetId: "modular-suite/props/blacksmith/bs_tongs_hammer.png",
    x: 46.82,
    y: 13.8,
    width: 0.45,
    rot: -0.4,
    zOrder: 40,
  }),
  makeObj({
    id: "eisen-1f-obj-grindstone",
    assetId: "modular-suite/props/blacksmith/bs_grindstone_wheel.png",
    x: 45.32,
    y: 14.95,
    width: 0.72,
    rot: Math.PI / 2,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-1f-obj-anvil",
    assetId: "modular-suite/props/blacksmith/bs_iron_anvil_stump.png",
    x: 47.48,
    y: 14.9,
    width: 0.82,
    rot: Math.PI / 2,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-1f-obj-ingots",
    assetId: "modular-suite/props/blacksmith/bs_iron_ingot_stack.png",
    x: 47.55,
    y: 13.82,
    width: 0.68,
    zOrder: 33,
  }),
  // Overhead Workshop Pendant & Crisp Striped Wall Awning + Chalkboard
  makeObj({
    id: "eisen-1f-obj-pendant-1",
    assetId: "modular-suite/props/harmony_lighting/lgt_ceiling_enamel_workshop_pendant.png",
    x: 43.2,
    y: 14.55,
    width: 0.68,
    castsShadow: false,
    zOrder: 82,
  }),
  makeObj({
    id: "eisen-1f-obj-pendant-2",
    assetId: "modular-suite/props/harmony_lighting/lgt_ceiling_enamel_workshop_pendant.png",
    x: 46.4,
    y: 14.95,
    width: 0.68,
    castsShadow: false,
    zOrder: 82,
  }),
  makeObj({
    id: "eisen-1f-obj-awning",
    assetId: "core-fantasy/colorable/market_awning_colorable.png",
    x: 43.55,
    y: 17.55,
    width: 2.0,
    rot: 0,
    zOrder: 78,
    recolor: makeTint("#24486E", 0.8),
  }),
  makeObj({
    id: "eisen-1f-obj-signboard",
    assetId: "modular-suite/props/market_tailor/mkt_sidewalk_chalkboard.png",
    x: 41.35,
    y: 17.45,
    width: 0.6,
    rot: 0.15,
    zOrder: 36,
  }),
);

// 1F Dynamic Warm Lighting — Eisen & Bolzen
f1Lights.lights.push(
  makeLight({
    id: "eisen-1f-lgt-showroom",
    name: "Eisen & Bolzen Showroom Lamp",
    x: 43.3,
    y: 15.0,
    radiusCells: 6.2,
    colorHex: "#FFD280",
    intensity: 0.9,
  }),
  makeLight({
    id: "eisen-1f-lgt-bench",
    name: "Eisen & Bolzen Locksmith Desk Lamp",
    x: 46.4,
    y: 15.3,
    radiusCells: 5.8,
    colorHex: "#FFE099",
    intensity: 0.92,
  }),
  makeLight({
    id: "eisen-1f-lgt-stair",
    name: "Eisen & Bolzen Stairwell Sconce",
    x: 40.3,
    y: 15.2,
    radiusCells: 4.2,
    colorHex: "#FFC470",
    intensity: 0.8,
  }),
);

f1Notes.dmNotes.push(
  makeNote({
    id: "eisen-1f-note-shop",
    x: 44.5,
    y: 15.0,
    title: "1F · Eisen & Bolzen (Aether-Ironmonger, Locksmith & Hardware)",
    body: "Honest neighborhood hardware & precision locksmith shop run by master craftsman Heinrich Bolz and his apprentice daughter Clara. Stocks sturdy padlocks, spare keys cut to order (5 sp), hooded brass oil lanterns, climbing rope, grappling hooks, crowbars, nails, hinges, and brass clockwork spare parts. West stairwell drops straight to their B1 stockroom cellar and climbs up to their 2F flat.",
    colorHex: "#38BDF8",
  }),
);

// ============================================================================
// 5. BUILDING 2 — EISEN & BOLZEN (B1 POLISH — PRESERVES ALL EXISTING B1 ITEMS!)
// ============================================================================
b1Objects.objects.push(
  makeObj({
    id: "eisen-b1-obj-spool",
    assetId: "objects/rope_cable_spool.png",
    x: 41.35,
    y: 13.85,
    width: 0.78,
    zOrder: 32,
  }),
  makeObj({
    id: "eisen-b1-obj-ingots",
    assetId: "modular-suite/props/blacksmith/bs_iron_ingot_stack.png",
    x: 47.05,
    y: 13.85,
    width: 0.75,
    zOrder: 32,
  }),
  makeObj({
    id: "eisen-b1-obj-padlocks",
    assetId: "modular-suite/props/market_tailor/mkt_iron_padlock_keys.png",
    x: 45.2,
    y: 15.8,
    width: 0.44,
    rot: 0.4,
    zOrder: 40,
  }),
);

b1Notes.dmNotes.push(
  makeNote({
    id: "eisen-b1-note-cellar",
    x: 44.0,
    y: 15.0,
    title: "B1 · Eisen & Bolzen Hardware Stockroom Cellar",
    body: "Dry stone stockroom directly beneath Eisen & Bolzen, reached via the west cellar steps. Holds surplus lamp-oil barrels, iron ingots, steel cable spools, split stove firewood, packed shipping crates, and Heinrich's heavy backup tool chests.",
    colorHex: "#38BDF8",
  }),
);

// ============================================================================
// 6. BUILDING 2 — EISEN & BOLZEN (2F MASTER LOCKSMITH FLAT & DRAFTING NOOK)
// ============================================================================
const EISEN_2F_POLY = [
  [39.0, 13.0],
  [48.0, 13.0],
  [48.0, 17.0],
  [39.0, 17.0],
];

f2Terrain.terrainStrokes.push(
  makeFloorPoly({
    id: "eisen-2f-flr-main",
    assetId: "core-fantasy/terrain/tavern_oak_planks.png",
    points: EISEN_2F_POLY,
    softness: 0.03,
  }),
);

f2Walls.walls.push(
  makeWall({
    id: "eisen-2f-wal-perim",
    assetId: "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png",
    points: EISEN_2F_POLY,
    thicknessCells: 0.2,
    closed: true,
    blocksLight: true,
  }),
  makeWall({
    id: "eisen-2f-wal-landing",
    assetId: "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png",
    points: [
      [41.25, 13.0],
      [41.25, 17.0],
    ],
    thicknessCells: 0.14,
    closed: false,
    blocksLight: true,
  }),
  makeWall({
    id: "eisen-2f-wal-bedroom",
    assetId: "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png",
    points: [
      [44.85, 13.0],
      [44.85, 17.0],
    ],
    thicknessCells: 0.14,
    closed: false,
    blocksLight: true,
  }),
);

f2Walls.portals.push(
  makePortal({
    id: "eisen-2f-prt-door-flat",
    kind: "door",
    assetId: "portals/station_oak_door.png",
    wallId: "eisen-2f-wal-landing",
    x: 41.25,
    y: 15.65,
    rot: Math.PI / 2,
    widthCells: 0.95,
    closed: true,
  }),
  makePortal({
    id: "eisen-2f-prt-door-bed",
    kind: "door",
    assetId: "portals/station_oak_door.png",
    wallId: "eisen-2f-wal-bedroom",
    x: 44.85,
    y: 15.35,
    rot: Math.PI / 2,
    widthCells: 0.92,
    closed: true,
  }),
  makePortal({
    id: "eisen-2f-prt-win-s1",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png",
    wallId: "eisen-2f-wal-perim",
    x: 43.0,
    y: 17.0,
    rot: 0,
    widthCells: 1.35,
  }),
  makePortal({
    id: "eisen-2f-prt-win-s2",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png",
    wallId: "eisen-2f-wal-perim",
    x: 46.5,
    y: 17.0,
    rot: 0,
    widthCells: 1.35,
  }),
  makePortal({
    id: "eisen-2f-prt-win-n1",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_tenement_sash_lit.png",
    wallId: "eisen-2f-wal-perim",
    x: 43.0,
    y: 13.0,
    rot: 0,
    widthCells: 1.2,
  }),
  makePortal({
    id: "eisen-2f-prt-win-n2",
    kind: "window",
    assetId: "modular-suite/portals/harmony/win_tenement_sash_lit.png",
    wallId: "eisen-2f-wal-perim",
    x: 46.3,
    y: 13.0,
    rot: 0,
    widthCells: 1.2,
  }),
);

f2Objects.objects.push(
  // Aligned 2F Oak Stair Landing directly above 1F stair at (40.1, 13.75)!
  makeObj({
    id: "eisen-2f-obj-stair",
    assetId: "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png",
    x: 40.1,
    y: 13.75,
    height: 1.25,
    rot: Math.PI / 2,
    zOrder: 25,
  }),
  makeObj({
    id: "eisen-2f-obj-laundry",
    assetId: "modular-suite/props/bedroom_home/home_laundry_basket.png",
    x: 39.8,
    y: 16.05,
    width: 0.72,
    zOrder: 32,
  }),
  makeObj({
    id: "eisen-2f-obj-landing-trunk",
    assetId: "modular-suite/props/bedroom_home/home_brass_footlocker.png",
    x: 40.55,
    y: 16.3,
    width: 0.9,
    zOrder: 32,
  }),

  // ── Center Living Room & Kitchenette (x: 41.4..44.7, y: 13.2..16.8) ──
  makeObj({
    id: "eisen-2f-obj-living-rug",
    assetId: "modular-suite/colorable/col_rug_round_braid.png",
    x: 43.1,
    y: 15.1,
    width: 1.9,
    castsShadow: false,
    zOrder: 14,
    recolor: makeTint("#355C7D", 0.72),
  }),
  makeObj({
    id: "eisen-2f-obj-stove",
    assetId: "objects/potbelly_cast_stove.png",
    x: 41.8,
    y: 13.75,
    width: 0.85,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-2f-obj-dining-tbl",
    assetId: "core-fantasy/objects/oak_table_round.png",
    x: 43.4,
    y: 14.5,
    width: 0.96,
    zOrder: 32,
  }),
  makeObj({
    id: "eisen-2f-obj-chair-1",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
    x: 42.68,
    y: 14.5,
    width: 0.56,
    rot: Math.PI / 2,
    zOrder: 30,
  }),
  makeObj({
    id: "eisen-2f-obj-chair-2",
    assetId: "modular-suite/props/tavern_clutter/tav_wooden_chair.png",
    x: 44.12,
    y: 14.5,
    width: 0.56,
    rot: -Math.PI / 2,
    zOrder: 30,
  }),
  makeObj({
    id: "eisen-2f-obj-stew",
    assetId: "modular-suite/props/tavern_clutter/tav_hot_stew_bowl.png",
    x: 43.38,
    y: 14.5,
    width: 0.34,
    zOrder: 40,
  }),
  makeObj({
    id: "eisen-2f-obj-armchair",
    assetId: "modular-suite/colorable/col_armchair_club.png",
    x: 42.35,
    y: 16.05,
    width: 0.95,
    rot: -0.45,
    zOrder: 32,
    recolor: makeTint("#8C4A27", 0.78),
  }),
  makeObj({
    id: "eisen-2f-obj-bookshelf",
    assetId: "objects/wooden_wardrobe_shelf.png",
    x: 43.85,
    y: 16.38,
    width: 1.15,
    rot: Math.PI,
    zOrder: 32,
  }),
  makeObj({
    id: "eisen-2f-obj-washstand",
    assetId: "modular-suite/props/bedroom_home/home_washstand_basin.png",
    x: 41.78,
    y: 14.78,
    width: 0.72,
    rot: Math.PI / 2,
    zOrder: 32,
  }),

  // ── East Master Bedroom & Sunlit Clockwork/Key Drafting Nook (x: 45.0..47.8) ──
  makeObj({
    id: "eisen-2f-obj-bed",
    assetId: "core-fantasy/colorable/inn_double_bed_colorable.png",
    x: 46.65,
    y: 14.2,
    width: 1.38,
    rot: -Math.PI / 2,
    zOrder: 32,
    recolor: makeTint("#284B63", 0.8),
  }),
  makeObj({
    id: "eisen-2f-obj-nightstand",
    assetId: "modular-suite/props/bedroom_home/home_bare_nightstand.png",
    x: 45.45,
    y: 13.7,
    width: 0.62,
    zOrder: 32,
  }),
  makeObj({
    id: "eisen-2f-obj-candle",
    assetId: "modular-suite/props/tavern_clutter/tav_brass_chamberstick.png",
    x: 45.45,
    y: 13.7,
    width: 0.28,
    zOrder: 40,
  }),
  makeObj({
    id: "eisen-2f-obj-wardrobe",
    assetId: "modular-suite/props/bedroom_home/home_oak_wardrobe.png",
    x: 45.55,
    y: 16.25,
    width: 0.96,
    rot: Math.PI,
    zOrder: 32,
  }),
  // Sunlit evening clockwork & tumbler-lock drafting desk
  makeObj({
    id: "eisen-2f-obj-draft-desk",
    assetId: "objects/tool_workbench.png",
    x: 46.9,
    y: 16.28,
    width: 1.38,
    rot: Math.PI,
    zOrder: 33,
  }),
  makeObj({
    id: "eisen-2f-obj-lamp-read",
    assetId: "modular-suite/props/harmony_lighting/lgt_floor_brass_reading_lamp.png",
    x: 47.55,
    y: 15.5,
    width: 0.64,
    zOrder: 36,
  }),
);

f2Lights.lights.push(
  makeLight({
    id: "eisen-2f-lgt-living",
    name: "Eisen & Bolzen 2F Living Room Lamp",
    x: 43.1,
    y: 15.0,
    radiusCells: 5.5,
    colorHex: "#FFD28C",
    intensity: 0.86,
  }),
  makeLight({
    id: "eisen-2f-lgt-bedroom",
    name: "Eisen & Bolzen 2F Drafting Lamp",
    x: 46.5,
    y: 15.3,
    radiusCells: 5.2,
    colorHex: "#FFE099",
    intensity: 0.84,
  }),
);

f2Notes.dmNotes.push(
  makeNote({
    id: "eisen-2f-note-flat",
    x: 43.2,
    y: 15.0,
    title: "2F · Eisen & Bolzen — Bolz Family Flat & Drafting Nook",
    body: "Cozy, spotless upstairs flat above the hardware shop with geranium window boxes overlooking Wachturm Ost and the streetcar line. Features a warm potbelly stove, shared dinner table, and Heinrich's sunlit evening desk where he sketches honest tumbler-lock improvements.",
    colorHex: "#38BDF8",
  }),
);

// Update document timestamp & write BOTH canonical JSON and root .dcmap cleanly
doc.meta.updatedAt = new Date().toISOString();
const serialized = JSON.stringify(doc, null, 2) + "\n";
fs.writeFileSync(DOC_JSON_PATH, serialized, "utf8");
fs.writeFileSync(ROOT_DCMAP_PATH, serialized, "utf8");

console.log("SUCCESS! Built Zum Goldenen Zahnrad & Eisen & Bolzen across B1, 1F, and 2F.");
console.log(
  `  B1 objs=${b1Objects.objects.length}, 1F objs=${f1Objects.objects.length}, 2F objs=${f2Objects.objects.length}`,
);
console.log(
  `  B1 lights=${b1Lights.lights.length}, 1F lights=${f1Lights.lights.length}, 2F lights=${f2Lights.lights.length}`,
);
