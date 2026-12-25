/**
 * Dice Chaos Compass — Double-Tall 55" 4K Tabletop TV City Showcase Builder:
 *   "Sovereign's Ley College — City Quarter (48×54 · B1–2F + ROOF)"
 *
 * Built across 6 specialist roles (Art & Level Director, Urban Planner, Interior Set Dresser /
 * Smart Scatter Artist, Lighting Compositor, Narrative Designer, Systems/QA Engineer):
 *
 *   - Upper 55" TV Frame (y = 0..26): Walled Sovereign's Ley College (Urban Edition)
 *       · West Academic Hall (1F: Dean's Hearth Parlor, Arcane Lecture Hall, Alchemical Lab,
 *         Artifact & Sparring Hall; 2F: Senior Prefect Suite + 3 Live Smart Scatter Dorms)
 *       · North Arcane Botanical Conservatory (iron & glass greenhouse + translucent roof)
 *       · Central Quad Courtyard (Ley Fountain & Obelisk + radiating conduits + live Quad zone)
 *       · East 24-segment Circular Wizard Rotunda (1F Sanctum + 2F Astral Observatory + Verdigris Spire)
 *       · SW Octagonal Spell-Dueling Sanctum & SE Gatekeeper's Lodge / 2F Owlery Roost
 *   - Center Boulevard Spine (y = 26..34.5): Akademie-Allee Magipunk Streetcar Boulevard
 *       · Aged granite-sett roadbed, Line #7 single tram rail, halted Tram Car #7, Collegiate
 *         Tram Stop Shelter, crosswalks, Litfaß poster column, bikes, vendor cart & striped awnings
 *   - Lower 55" TV Frame (y = 34.5..54): 4 Lived-In University Quarter Blocks & Alleys
 *       · SW Block: "The Copper Alembic" Student Bierhalle (1F) + 3 Messy Student Flats (2F)
 *       · SC-West Block: "Silberblatt Arcane Antiquariat" & "Vane's Clockwork Apothecary" (1F/2F)
 *         + Rear Hinterhof Courtyard
 *       · SC-East Plaza: "Scholars' Pocket Park" (chess tables, benches, fountain, garden, café terrace)
 *       · SE Block: "The Gilded Scone" Café-Bakery & Cryo-Parlor + Municipal Watch / Post Substation
 *         (1F) + Student Broadsheet Printshop & Watch Captain's Lookout (2F)
 *   - Subterranean B1 (-12ft): Forbidden Obelisk Ley-Tap Vault, Wizard Tower Aether Core,
 *     West Boiler Cellar, Akademie-Allee Brick Municipal Sewer Canal (aligned manholes!) &
 *     connected Tavern/Bookshop/Watch cellars.
 *
 * Writes:
 *   1. `src/data/sovereignCityCollegeDoc.json` (bundled in-app for instant showcase launch)
 *   2. `Sovereign_City_Ley_College_48x54.dcmap` (standalone project file in workspace root)
 *
 * Usage: npx tsx scripts/build_sovereign_city_college_map.ts
 */

import fs from "node:fs";
import path from "node:path";
import {
  ROOM_ARCHETYPES,
  generateRoomLightsForZone,
  generateSmartScatterPlacements,
  resolveEffectivePalette,
  resolveEffectivePersonality,
  type SiblingZoneSummary,
} from "../src/engine/smartScatterEngine";
import {
  DEFAULT_RECOLOR,
  type DcMapDocument,
  type DmNotePin,
  type LightNode,
  type MapLayer,
  type MapLevel,
  type ObjectStamp,
  type Point2D,
  type PortalNode,
  type RgbRecolor,
  type RoofStructure,
  type ScatterZone,
  type SplinePath,
  type TerrainStroke,
  type VaultAsset,
  type WallSegment,
} from "../src/types/map";

let seq = 0;
const uid = (prefix: string) => `scc-${prefix}-${++seq}`;

function rectPts(x0: number, y0: number, x1: number, y1: number): Point2D[] {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

function regularPoly(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number,
  rotOffset = 0,
): Point2D[] {
  const out: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * Math.PI * 2;
    out.push({
      x: Math.round((cx + Math.cos(a) * rx) * 1000) / 1000,
      y: Math.round((cy + Math.sin(a) * ry) * 1000) / 1000,
    });
  }
  return out;
}

function mkTint(
  tintHex: string,
  strength = 0.78,
  mode: RgbRecolor["mode"] = "tint",
  brightness = 1.0,
  saturation = 1.0,
): RgbRecolor {
  return {
    ...DEFAULT_RECOLOR,
    enabled: true,
    mode,
    tintHex,
    channelR: tintHex,
    strength,
    brightness,
    saturation,
  };
}

function ddTint(hex: string, strength = 0.9): RgbRecolor {
  return mkTint(hex, strength, "dd_red");
}

function loadAllVaultAssets(): Map<string, VaultAsset> {
  const packs: Array<{ dir: string; prefix: string; srcId: string; srcName: string }> = [
    { dir: "public/assets/starter-cc0", prefix: "", srcId: "src-starter", srcName: "Starter CC0" },
    {
      dir: "public/assets/core-fantasy-cc0",
      prefix: "core-fantasy/",
      srcId: "src-core",
      srcName: "Core Fantasy CC0",
    },
    {
      dir: "public/assets/modular-suite-cc0",
      prefix: "modular-suite/",
      srcId: "src-modular",
      srcName: "Modular Suite CC0",
    },
  ];
  const map = new Map<string, VaultAsset>();
  for (const p of packs) {
    const manifest = JSON.parse(fs.readFileSync(path.join(p.dir, "manifest.json"), "utf8"));
    for (const a of manifest.assets ?? []) {
      const rel = a.path || a.internalPath || a.id;
      const id = a.id ? `${p.prefix}${a.id}` : `${p.prefix}${rel}`;
      map.set(id, {
        id,
        sourceId: p.srcId,
        sourceName: p.srcName,
        sourceKind: "dcpack",
        internalPath: rel,
        url: `/${p.dir.replace(/^public\//, "")}/${rel}`,
        thumbUrl: `/${p.dir.replace(/^public\//, "")}/${rel}`,
        displayName: a.displayName || a.name || rel,
        category: a.category,
        widthPx: a.widthPx || 256,
        heightPx: a.heightPx || 256,
        defaultPpi: a.defaultPpi || 256,
        drawMode: a.drawMode || "normal",
        dominantHex: a.dominantHex || "#64748B",
        castsShadow: a.castsShadow !== false,
        isFavorite: false,
        tags: a.tags || [],
      });
    }
  }
  return map;
}

interface FloorData {
  terrain: TerrainStroke[];
  paths: SplinePath[];
  walls: WallSegment[];
  portals: PortalNode[];
  objects: ObjectStamp[];
  scatterZones: ScatterZone[];
  roofs: RoofStructure[];
  lights: LightNode[];
  dmNotes: DmNotePin[];
}

function makeFloor(): FloorData {
  return {
    terrain: [],
    paths: [],
    walls: [],
    portals: [],
    objects: [],
    scatterZones: [],
    roofs: [],
    lights: [],
    dmNotes: [],
  };
}

function addPolyFloor(
  f: FloorData,
  assetId: string,
  points: Point2D[],
  opts?: { opacity?: number; softness?: number; textureScale?: number; recolor?: RgbRecolor },
) {
  f.terrain.push({
    id: uid("flr"),
    assetId,
    shape: "polygon",
    points,
    radiusCells: 0,
    opacity: opts?.opacity ?? 1,
    softness: opts?.softness ?? 0.03,
    textureScale: opts?.textureScale ?? 1.0,
    recolor: opts?.recolor,
  });
}

function addWall(
  f: FloorData,
  assetId: string,
  points: Point2D[],
  opts?: {
    closed?: boolean;
    thickness?: number;
    blocksLight?: boolean;
    id?: string;
    recolor?: RgbRecolor;
  },
): string {
  const id = opts?.id ?? uid("wall");
  f.walls.push({
    id,
    assetId,
    points,
    closed: Boolean(opts?.closed),
    curved: false,
    thicknessCells: opts?.thickness ?? 0.32,
    blocksLight: opts?.blocksLight ?? true,
    recolor: opts?.recolor,
  });
  return id;
}

function addPortal(
  f: FloorData,
  assetId: string,
  kind: PortalNode["kind"],
  x: number,
  y: number,
  widthCells: number,
  rotDeg: number,
  opts?: { wallId?: string; closed?: boolean; blocksLight?: boolean },
) {
  f.portals.push({
    id: uid("prt"),
    assetId,
    kind,
    wallId: opts?.wallId,
    x: Math.round(x * 1000) / 1000,
    y: Math.round(y * 1000) / 1000,
    rotationRad: (rotDeg * Math.PI) / 180,
    widthCells,
    closed: opts?.closed ?? true,
    locked: false,
    blocksLightWhenClosed: opts?.blocksLight ?? kind !== "window",
  });
}

function addPath(
  f: FloorData,
  assetId: string,
  points: Point2D[],
  widthCells: number,
  opts?: {
    curved?: boolean;
    opacity?: number;
    blocksScatter?: boolean;
    fadeEnds?: boolean;
    recolor?: RgbRecolor;
  },
) {
  f.paths.push({
    id: uid("pth"),
    assetId,
    points,
    widthCells,
    curved: opts?.curved ?? false,
    taperEnds: false,
    fadeEnds: opts?.fadeEnds ?? false,
    opacity: opts?.opacity ?? 0.94,
    blocksScatter: opts?.blocksScatter ?? true,
    recolor: opts?.recolor,
  });
}

function addObj(
  f: FloorData,
  assetId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: {
    rotDeg?: number;
    z?: number;
    shadow?: boolean;
    opacity?: number;
    flipX?: boolean;
    flipY?: boolean;
    recolor?: RgbRecolor;
  },
) {
  f.objects.push({
    id: uid("obj"),
    assetId,
    x: Math.round(x * 1000) / 1000,
    y: Math.round(y * 1000) / 1000,
    widthCells: w,
    heightCells: h,
    rotationRad: ((opts?.rotDeg ?? 0) * Math.PI) / 180,
    flipX: Boolean(opts?.flipX),
    flipY: Boolean(opts?.flipY),
    opacity: opts?.opacity ?? 1,
    castsShadow: opts?.shadow ?? true,
    locked: false,
    recolor: opts?.recolor ?? { ...DEFAULT_RECOLOR },
    zOrder: opts?.z ?? 20,
  });
}

const CLC = (filename: string) => `modular-suite/props/city_ley_college/${filename}`;

/** Places a bespoke City Ley College Studio Harmony asset at its exact natural aspect ratio (zero stretch). */
function addClc(
  f: FloorData,
  assetById: Map<string, VaultAsset>,
  filename: string,
  x: number,
  y: number,
  widthCells: number,
  opts?: {
    rotDeg?: number;
    z?: number;
    shadow?: boolean;
    opacity?: number;
    flipX?: boolean;
    flipY?: boolean;
    recolor?: RgbRecolor;
  },
) {
  const id = CLC(filename);
  const meta = assetById.get(id);
  const ratio = meta && meta.widthPx > 0 ? meta.heightPx / meta.widthPx : 1;
  const h = Math.round(widthCells * ratio * 1000) / 1000;
  addObj(f, id, x, y, widthCells, h, {
    ...opts,
    shadow: opts?.shadow ?? (meta ? meta.castsShadow : true),
  });
}

function addLight(
  f: FloorData,
  name: string,
  x: number,
  y: number,
  radiusCells: number,
  colorHex: string,
  intensity = 0.84,
  flicker = false,
  coneAngleDeg = 360,
  directionDeg = 0,
) {
  f.lights.push({
    id: uid("lgt"),
    name,
    x: Math.round(x * 1000) / 1000,
    y: Math.round(y * 1000) / 1000,
    radiusCells,
    intensity,
    colorHex,
    castShadows: true,
    coneAngleDeg,
    directionRad: (directionDeg * Math.PI) / 180,
    flicker,
  });
}

function addNote(
  f: FloorData,
  x: number,
  y: number,
  badge: DmNotePin["badge"],
  title: string,
  body: string,
  readAloud: string,
  colorHex: string,
) {
  f.dmNotes.push({
    id: uid("dm"),
    x: Math.round(x * 1000) / 1000,
    y: Math.round(y * 1000) / 1000,
    badge,
    title,
    body,
    readAloud,
    colorHex,
  });
}

function furnishLiveZone(
  f: FloorData,
  assetById: Map<string, VaultAsset>,
  siblingTracker: SiblingZoneSummary[],
  opts: {
    id: string;
    name: string;
    polygon: Point2D[];
    archetypeId: string;
    seed: number;
    sourceWallId?: string;
    roomPersonality?: string;
    colorPaletteId?: string;
    spacingOverride?: number;
    orderlinessOverride?: number;
    clutterOverride?: number;
    autoLights?: boolean;
  },
): ScatterZone {
  const arch = ROOM_ARCHETYPES.find((a) => a.id === opts.archetypeId);
  if (!arch) {
    throw new Error(`Unknown ROOM_ARCHETYPE: ${opts.archetypeId}`);
  }
  const draft = {
    roomArchetypeId: arch.id,
    roomPersonality: opts.roomPersonality ?? "auto",
    colorPaletteId: opts.colorPaletteId ?? "auto",
    seed: opts.seed,
  };
  const effPersonality = resolveEffectivePersonality(draft, siblingTracker);
  const effPalette = resolveEffectivePalette(draft, siblingTracker, effPersonality);

  const zone: ScatterZone = {
    id: opts.id,
    name:
      effPersonality && opts.archetypeId === "room-college-dorm"
        ? `${opts.name.split("·")[0].trim()} · ${effPersonality.label}`
        : opts.name,
    polygon: opts.polygon,
    assetIds: [...arch.assetIds],
    seed: opts.seed,
    minSpacingCells: opts.spacingOverride ?? arch.spacing,
    minScale: arch.minScale,
    maxScale: arch.maxScale,
    avoidWalls: true,
    avoidPaths: true,
    avoidWater: true,
    avoidObjects: true,
    layoutMode: arch.defaultLayoutMode ?? "smart_room",
    roomArchetypeId: arch.id,
    roomPersonality: effPersonality?.id ?? "auto",
    colorPaletteId: effPalette.id,
    sourceWallId: opts.sourceWallId,
    orderliness: opts.orderlinessOverride ?? arch.orderliness,
    clutterDensity: opts.clutterOverride ?? arch.clutterDensity,
    respectDoorsAndWindows: true,
    pairSeating: true,
    dressSurfaces: true,
    placements: [],
  };

  zone.placements = generateSmartScatterPlacements(zone, {
    walls: f.walls,
    paths: f.paths,
    portals: f.portals,
    objects: f.objects,
    assetById,
    siblingZones: siblingTracker,
  });

  f.scatterZones.push(zone);
  siblingTracker.push({
    id: zone.id,
    roomArchetypeId: zone.roomArchetypeId,
    roomPersonality: zone.roomPersonality,
    colorPaletteId: zone.colorPaletteId,
    placements: zone.placements,
  });

  if (opts.autoLights !== false) {
    const autoLights = generateRoomLightsForZone(zone);
    f.lights.push(...autoLights);
  }
  return zone;
}

// Color palettes for recolorable textiles & chairs
const COL_NAVY = ddTint("#284B78", 0.9);
const COL_CRIMSON = ddTint("#8E1B2E", 0.92);
const COL_EMERALD = ddTint("#227252", 0.9);
const COL_AMBER = ddTint("#C48A30", 0.88);
const COL_PLUM = ddTint("#6B265C", 0.9);
const COL_TEAL = ddTint("#2B7D82", 0.9);
const COL_VIOLET = ddTint("#5B2D90", 0.9);

// =============================================================================
// PART A: NORTH HALF (y = 0..26) — WALLED SOVEREIGN'S LEY COLLEGE CAMPUS
// =============================================================================
function buildCampusNorthHalf(
  f1: FloorData,
  f2: FloorData,
  fRoof: FloorData,
  assetById: Map<string, VaultAsset>,
  campusSiblings: SiblingZoneSummary[],
): void {
  // 1. Urban Perimeter Service Lanes (damp basalt cobbles wrapping North, West & East)
  addPolyFloor(f1, "modular-suite/terrain/city_streets/terr_alley_damp_basalt_cobbles.png", rectPts(0, 0, 48, 26.4), {
    opacity: 0.98,
    softness: 0.02,
  });
  // Collegiate manicured mossy lawn inside the walled compound (x=1.4..46.6, y=1.4..25.9)
  addPolyFloor(f1, "modular-suite/terrain/graveyard_moss_grass.png", rectPts(1.4, 1.4, 46.6, 25.9), {
    opacity: 0.96,
    softness: 0.06,
  });
  // Central Quad gravel & pale limestone plaza
  addPolyFloor(f1, "modular-suite/terrain/garden_gravel_walk.png", rectPts(13.8, 7.9, 34.7, 18.5), {
    opacity: 0.9,
    softness: 0.14,
  });
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_limestone_cloister_slabs.png", regularPoly(24.2, 13.2, 3.8, 3.4, 12), {
    opacity: 0.97,
    softness: 0.08,
  });
  // Circular limestone terrace apron around East Wizard Rotunda
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_limestone_cloister_slabs.png", regularPoly(40.5, 13.5, 6.5, 6.5, 24), {
    opacity: 0.93,
    softness: 0.1,
  });

  // Cardinal brick academy walkways (blocksScatter: true so Quad scatter stays clear!)
  addPath(f1, "modular-suite/paths/harmony/path_herringbone_brick_walk.png", [
    { x: 13.2, y: 13.4 },
    { x: 20.6, y: 13.2 },
  ], 2.1, { blocksScatter: true });
  addPath(f1, "modular-suite/paths/harmony/path_herringbone_brick_walk.png", [
    { x: 27.8, y: 13.2 },
    { x: 35.1, y: 13.5 },
  ], 2.1, { blocksScatter: true });
  addPath(f1, "modular-suite/paths/harmony/path_herringbone_brick_walk.png", [
    { x: 24.0, y: 7.4 },
    { x: 24.2, y: 9.8 },
  ], 1.9, { blocksScatter: true });
  addPath(f1, "modular-suite/paths/harmony/path_herringbone_brick_walk.png", [
    { x: 24.2, y: 16.5 },
    { x: 24.5, y: 26.8 },
  ], 2.25, { blocksScatter: true });
  // Curved courtyard spurs to SW Dueling Pavilion & SE Gatekeeper's Lodge (smoothly joined to south walk)
  addPath(f1, "modular-suite/paths/harmony/path_herringbone_brick_walk.png", [
    { x: 24.3, y: 17.5 },
    { x: 21.1, y: 17.85 },
    { x: 19.2, y: 19.0 },
  ], 1.5, { curved: true, blocksScatter: true });
  addPath(f1, "modular-suite/paths/harmony/path_herringbone_brick_walk.png", [
    { x: 24.3, y: 17.5 },
    { x: 27.4, y: 17.85 },
    { x: 29.6, y: 19.0 },
  ], 1.5, { curved: true, blocksScatter: true });

  // NE Scholar's Sundial Lawn gravel nook & SE Memorial Garden limestone pad
  addPolyFloor(f1, "modular-suite/terrain/garden_gravel_walk.png", regularPoly(39.8, 4.4, 2.35, 1.9, 12), {
    opacity: 0.92,
    softness: 0.14,
  });
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_limestone_cloister_slabs.png", regularPoly(40.4, 22.8, 1.9, 1.7, 8), {
    opacity: 0.94,
    softness: 0.1,
  });

  // Glowing cyan ley-line channels radiating from the Central Fountain Obelisk
  addPath(f1, "paths/aether_power_conduit.png", [
    { x: 24.2, y: 13.2 },
    { x: 35.2, y: 13.5 },
    { x: 40.5, y: 13.5 },
  ], 0.42, { opacity: 0.82, blocksScatter: false });
  addPath(f1, "paths/aether_power_conduit.png", [
    { x: 24.2, y: 13.2 },
    { x: 24.0, y: 7.4 },
  ], 0.36, { opacity: 0.72, blocksScatter: false });
  addPath(f1, "paths/aether_power_conduit.png", [
    { x: 24.2, y: 13.2 },
    { x: 13.2, y: 13.4 },
  ], 0.36, { opacity: 0.7, blocksScatter: false });

  // Outer perimeter drainage runnels in flanking urban lanes
  addPath(f1, "modular-suite/paths/city_streets/path_alley_central_drain_gutter.png", [
    { x: 0.65, y: 0.6 },
    { x: 0.65, y: 26.2 },
  ], 0.45, { opacity: 0.72, blocksScatter: false });
  addPath(f1, "modular-suite/paths/city_streets/path_alley_central_drain_gutter.png", [
    { x: 47.35, y: 0.6 },
    { x: 47.35, y: 26.2 },
  ], 0.45, { opacity: 0.72, blocksScatter: false });

  // Wrought-iron & dressed sandstone collegiate perimeter wall with South Grand Gate
  addWall(f1, "modular-suite/walls/wall_cemetery_iron.png", [
    { x: 22.7, y: 26.0 },
    { x: 1.3, y: 26.0 },
    { x: 1.3, y: 1.3 },
    { x: 46.7, y: 1.3 },
    { x: 46.7, y: 26.0 },
    { x: 26.3, y: 26.0 },
  ], { closed: false, thickness: 0.28, blocksLight: false });

  // Corner collegiate sandstone gate pillars & buttress piers
  for (const [px, py] of [
    [1.3, 1.3],
    [46.7, 1.3],
    [1.3, 26.0],
    [46.7, 26.0],
    [22.7, 26.0],
    [26.3, 26.0],
    [14.0, 26.0],
    [35.2, 26.0],
  ]) {
    addObj(f1, "modular-suite/props/harmony_arch/col_granite_berlin_civic.png", px, py, 0.72, 0.72, { z: 24 });
  }

  // Ornamental Campus South Gate Arch + flanking topiaries, lanterns & perimeter alley lamps
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_gate_arch.png", 24.5, 25.95, 3.6, 1.4, { z: 25 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 22.1, 25.4, 0.95, 0.95, { z: 24 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 26.9, 25.4, 0.95, 0.95, { z: 24 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_owl_topiary_statue.png", 20.8, 25.1, 1.15, 1.15, { z: 20 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_owl_topiary_statue.png", 28.2, 25.1, 1.15, 1.15, { z: 20 });

  // Central Ley Fountain Basin & Glowing Obelisk Core (explicit landmark matching reference image!)
  addObj(f1, "modular-suite/props/sovereign_college/slc_ley_conduit_rune_ring.png", 24.2, 13.2, 4.4, 4.4, {
    z: 10,
    shadow: false,
    opacity: 0.85,
  });
  addClc(f1, assetById, "clc_acad_14_ley_fountain_rune_inlay.png", 24.2, 13.2, 3.85, {
    z: 11,
    shadow: false,
    opacity: 0.9,
  });
  addObj(f1, "modular-suite/props/sovereign_college/slc_bare_fountain_basin.png", 24.2, 13.2, 3.1, 3.1, { z: 16 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_fountain_water_jet.png", 24.2, 13.2, 2.2, 2.2, {
    z: 18,
    shadow: false,
  });

  // Campus Quad academic focal furniture (clear of walkways & Smart Scatter room footprints)
  addClc(f1, assetById, "clc_acad_10_duel_notice_kiosk.png", 15.1, 15.6, 1.55, { rotDeg: 90, z: 20 });
  addClc(f1, assetById, "clc_acad_18_campus_atlas_easel.png", 21.8, 24.3, 1.45, { rotDeg: -14, z: 20 });
  addClc(f1, assetById, "clc_blvd_09_potted_laurel_bay_tree.png", 22.5, 17.1, 0.95, { z: 20 });
  addClc(f1, assetById, "clc_blvd_09_potted_laurel_bay_tree.png", 26.0, 17.1, 0.95, { z: 20 });

  // Campus corner framing trees, NE Sundial Lawn & SE Memorial Garden (Pass 2 lawn dressing!)
  addObj(f1, "modular-suite/props/trees_deciduous/tree_birch_silver.png", 35.6, 4.1, 3.1, 3.1, { rotDeg: 22, z: 28 });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_autumn_maple_red.png", 44.1, 4.3, 3.2, 3.2, { rotDeg: 110, z: 28 });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_golden_birch.png", 44.3, 22.8, 3.0, 3.0, { rotDeg: 65, z: 28 });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_birch_silver.png", 36.1, 23.0, 2.8, 2.8, { rotDeg: 195, z: 28 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 34.4, 11.4, 0.92, 0.92, { z: 22 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 34.4, 15.6, 0.92, 0.92, { z: 22 });
  // NE Scholar's Sundial Lawn
  addClc(f1, assetById, "clc_acad_13_campus_sundial_plaza.png", 39.8, 4.4, 1.55, { z: 20 });
  addClc(f1, assetById, "clc_park_03_curved_park_bench.png", 39.8, 2.45, 1.75, { rotDeg: 0, z: 19 });
  addClc(f1, assetById, "clc_park_03_curved_park_bench.png", 39.8, 6.45, 1.75, { rotDeg: 180, z: 19 });
  addClc(f1, assetById, "clc_park_04_rose_lavender_bed.png", 42.6, 6.4, 1.65, { z: 18 });
  addClc(f1, assetById, "clc_park_20_autumn_leaf_drift.png", 37.8, 5.4, 2.0, { rotDeg: 18, z: 11, shadow: false });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 37.6, 3.0, 0.88, 0.88, { z: 22 });
  // SE Memorial Garden Lawn
  addClc(f1, assetById, "clc_park_02_scholar_monument.png", 40.4, 22.8, 1.55, { z: 21 });
  addClc(f1, assetById, "clc_park_13_stepping_stones_decal.png", 38.2, 22.8, 1.85, { z: 11, shadow: false });
  addClc(f1, assetById, "clc_park_11_bench_broadsheet.png", 40.4, 24.85, 1.75, { rotDeg: 180, z: 19 });
  addClc(f1, assetById, "clc_park_16_stone_birdbath.png", 37.6, 20.6, 1.0, { z: 19 });
  addClc(f1, assetById, "clc_park_18_scholar_picnic_quilt.png", 42.6, 20.6, 1.9, { rotDeg: -12, z: 14, shadow: false });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 38.6, 24.5, 0.88, 0.88, { z: 22 });
  // Subtle organic ground wear & leaf scatter around perimeter lawns
  addObj(f1, "modular-suite/props/weathering_overlays/wth_autumn_leaves_curb_drift.png", 38.0, 5.2, 2.6, 1.4, {
    rotDeg: 15,
    z: 9,
    shadow: false,
    opacity: 0.75,
  });
  addObj(f1, "modular-suite/props/weathering_overlays/wth_autumn_leaves_curb_drift.png", 41.2, 24.2, 2.6, 1.4, {
    rotDeg: -22,
    z: 9,
    shadow: false,
    opacity: 0.75,
  });

  // -------------------------------------------------------------------------
  // WEST ACADEMIC HALL — 1F (x: 2.0..13.2, y: 2.0..25.0)
  // Matches reference image: Dean's Hearth Parlor, Lecture Hall, Alchemy Lab, Artifact/Sparring Hall
  // -------------------------------------------------------------------------
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_limestone_cloister_slabs.png", rectPts(10.5, 2.0, 13.2, 25.0));
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_dark_walnut_parquet.png", rectPts(2.0, 2.0, 10.5, 8.6));
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_honey_oak_herringbone.png", rectPts(2.0, 8.6, 10.5, 14.0));
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_dark_slate_hall_slabs.png", rectPts(2.0, 14.0, 10.5, 19.4));
  addPolyFloor(f1, "core-fantasy/terrain/tavern_oak_planks.png", rectPts(2.0, 19.4, 10.5, 25.0));

  // Cloister red runner + architectural oak switchback stair (aligned B1 <-> 1F <-> 2F at 11.85, 3.8!)
  addPath(f1, "modular-suite/paths/path_braided_runner.png", [
    { x: 11.85, y: 6.0 },
    { x: 11.85, y: 23.9 },
  ], 1.05, { blocksScatter: false });
  addObj(f1, "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png", 11.85, 3.8, 1.85, 2.86, {
    rotDeg: 0,
    z: 15,
  });
  // West Cloister Hallway 1F lived-in collegiate dressing (benches, founder busts, umbrella stands, house banners!)
  addClc(f1, assetById, "clc_acad_03_founder_marble_bust.png", 12.48, 5.65, 0.85, { z: 20 });
  addClc(f1, assetById, "clc_acad_03_founder_marble_bust.png", 12.48, 23.8, 0.85, { z: 20 });
  addClc(f1, assetById, "clc_acad_01_cloister_window_bench.png", 12.68, 9.2, 1.75, { rotDeg: -90, z: 19 });
  addClc(f1, assetById, "clc_acad_01_cloister_window_bench.png", 12.68, 17.2, 1.75, { rotDeg: -90, z: 19 });
  addClc(f1, assetById, "clc_acad_04_umbrella_cane_stand.png", 12.55, 11.9, 0.75, { z: 20 });
  addClc(f1, assetById, "clc_acad_04_umbrella_cane_stand.png", 12.55, 14.9, 0.75, { z: 20 });
  addClc(f1, assetById, "clc_acad_15_satchel_cloak_bench.png", 12.68, 21.3, 1.65, { rotDeg: -90, z: 19 });
  addClc(f1, assetById, "clc_acad_02_house_crest_banner_col.png", 10.95, 2.95, 0.78, { recolor: COL_NAVY, z: 18 });
  addClc(f1, assetById, "clc_acad_02_house_crest_banner_col.png", 10.95, 14.1, 0.78, { recolor: COL_CRIMSON, z: 18 });
  addClc(f1, assetById, "clc_acad_02_house_crest_banner_col.png", 10.95, 24.25, 0.78, { recolor: COL_EMERALD, z: 18 });

  const wWestOuter1F = addWall(f1, "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png", rectPts(2.0, 2.0, 13.2, 25.0), {
    closed: true,
    thickness: 0.36,
  });
  const wWestHall1F = addWall(f1, "modular-suite/walls/harmony/wall_walnut_library_paneled.png", [
    { x: 10.5, y: 2.0 },
    { x: 10.5, y: 25.0 },
  ], { thickness: 0.24 });
  addWall(f1, "modular-suite/walls/harmony/wall_walnut_library_paneled.png", [
    { x: 2.0, y: 8.6 },
    { x: 10.5, y: 8.6 },
  ], { thickness: 0.24 });
  addWall(f1, "modular-suite/walls/harmony/wall_walnut_library_paneled.png", [
    { x: 2.0, y: 14.0 },
    { x: 10.5, y: 14.0 },
  ], { thickness: 0.24 });
  addWall(f1, "modular-suite/walls/harmony/wall_walnut_library_paneled.png", [
    { x: 2.0, y: 19.4 },
    { x: 10.5, y: 19.4 },
  ], { thickness: 0.24 });

  // 1F Portals (East Cloister door + stained lancets + room doors)
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_double_glass.png", "door", 13.2, 13.4, 1.65, 90, {
    wallId: wWestOuter1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_cathedral_rose_lancet.png", "window", 13.2, 7.2, 1.85, 90, {
    wallId: wWestOuter1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_cathedral_sapphire_lancet.png", "window", 13.2, 19.6, 1.85, 90, {
    wallId: wWestOuter1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_cathedral_sovereign_violet.png", "window", 6.2, 2.0, 1.8, 0, {
    wallId: wWestOuter1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_cathedral_sapphire_lancet.png", "window", 2.0, 5.3, 1.8, 90, {
    wallId: wWestOuter1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_jugendstil_amber_teal.png", "window", 2.0, 11.3, 1.8, 90, {
    wallId: wWestOuter1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_arcane_aether_cyan.png", "window", 2.0, 16.7, 1.8, 90, {
    wallId: wWestOuter1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_cathedral_rose_lancet.png", "window", 2.0, 22.2, 1.8, 90, {
    wallId: wWestOuter1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_jugendstil_amber_teal.png", "window", 6.2, 25.0, 1.8, 0, {
    wallId: wWestOuter1F,
  });
  // Interior room doors from East Cloister
  addPortal(f1, "modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 10.5, 6.2, 1.25, 90, {
    wallId: wWestHall1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 10.5, 11.3, 1.2, 90, {
    wallId: wWestHall1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_magipunk_aether_iris.png", "door", 10.5, 16.7, 1.2, 90, {
    wallId: wWestHall1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_gothic_cathedral_oak.png", "door", 10.5, 22.1, 1.25, 90, {
    wallId: wWestHall1F,
  });

  // Architectural hero fireplaces & academic wall fixtures inside 1F West Wing
  addObj(f1, "modular-suite/props/harmony_arch/int_fireplace_gothic_lit.png", 3.6, 2.55, 2.1, 0.95, { z: 18 });
  // Dean's Hearth Parlor (Room 1) bespoke academic storytelling accents
  addClc(f1, assetById, "clc_acad_11_trophy_vitrine.png", 6.5, 2.55, 1.7, { z: 19 });
  addClc(f1, assetById, "clc_acad_17_faculty_tea_cart.png", 8.8, 3.4, 1.35, { rotDeg: -18, z: 20 });
  addClc(f1, assetById, "clc_acad_09_diploma_wax_seal_tray.png", 5.2, 3.3, 0.95, { z: 22 });
  // Arcane Lecture Hall (Room 2) chalkboard, ley lectern, tiered lecture desks & exam booklets
  addObj(f1, "modular-suite/props/school_courtroom/sch_slate_chalkboard.png", 6.2, 9.05, 2.6, 0.55, { z: 18 });
  addClc(f1, assetById, "clc_acad_06_ley_diagram_lectern.png", 6.2, 10.1, 1.35, { z: 20 });
  addClc(f1, assetById, "clc_acad_05_lecture_desk_row.png", 5.5, 11.9, 2.65, { z: 19 });
  addClc(f1, assetById, "clc_acad_05_lecture_desk_row.png", 5.5, 13.15, 2.65, { z: 19 });
  addClc(f1, assetById, "clc_acad_12_exam_booklets_ink.png", 8.8, 9.5, 0.85, { z: 21 });
  // Alchemical & Ley Lab (Room 3) bell-jar specimens, tuning-fork stand, triple-coil distiller & reagent spill
  addObj(f1, "modular-suite/props/clockwork_alchemy/ck_alchemist_alembic_bench.png", 6.1, 16.7, 2.8, 1.35, { z: 18 });
  addObj(f1, "modular-suite/props/clockwork_alchemy/ck_cyan_aether_cell_rack.png", 3.1, 15.0, 1.25, 0.85, { z: 18 });
  addClc(f1, assetById, "clc_acad_07_belljar_specimen_cabinet.png", 6.4, 14.55, 1.9, { z: 19 });
  addClc(f1, assetById, "clc_acad_08_ley_tuning_fork_stand.png", 8.7, 15.1, 1.0, { z: 20 });
  addClc(f1, assetById, "clc_apoth_03_triple_coil_distiller.png", 3.65, 18.2, 1.85, { z: 20 });
  addClc(f1, assetById, "clc_apoth_20_luminous_reagent_spill.png", 7.8, 18.1, 1.15, { z: 14, shadow: false });
  // Artifact & Sparring Hall (Room 4, y = 19.4..25.0) curated lived-in academic training hall
  addObj(f1, "modular-suite/colorable/col_rug_rect_woven.png", 6.1, 22.2, 4.4, 2.2, {
    z: 11,
    shadow: false,
    recolor: COL_CRIMSON,
  });
  addObj(f1, "modular-suite/props/sovereign_college/slc_duelist_staff_rack.png", 3.3, 20.05, 1.8, 0.75, { z: 18 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_duelist_staff_rack.png", 5.8, 20.05, 1.8, 0.75, { z: 18 });
  addClc(f1, assetById, "clc_acad_19_wand_calibration_rack.png", 8.4, 20.05, 1.65, { z: 19 });
  addObj(f1, "modular-suite/props/boulevard_shops/bs_curio_glass_display_case.png", 3.6, 24.15, 2.1, 0.95, { z: 18 });
  addObj(f1, "modular-suite/props/boulevard_shops/bs_curio_glass_display_case.png", 8.6, 24.15, 2.1, 0.95, { z: 18 });
  addClc(f1, assetById, "clc_acad_20_arcane_sparring_target.png", 3.6, 22.2, 1.2, { z: 19 });
  addClc(f1, assetById, "clc_acad_16_astrolabe_floor_stand.png", 6.1, 22.2, 1.25, { z: 19 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_bare_judge_lectern.png", 8.5, 22.1, 1.1, 1.0, {
    rotDeg: -90,
    z: 19,
  });
  addObj(f1, "modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_brass.png", 2.7, 20.2, 0.72, 0.72, {
    z: 20,
  });
  addObj(f1, "modular-suite/props/harmony_lighting/lgt_floor_cathedral_candelabra_brass.png", 9.6, 24.2, 0.72, 0.72, {
    z: 20,
  });

  // -------------------------------------------------------------------------
  // EAST CIRCULAR WIZARD ROTUNDA — 1F (cx: 40.5, cy: 13.5, r: 5.4)
  // -------------------------------------------------------------------------
  const towerPoly1F = regularPoly(40.5, 13.5, 5.4, 5.4, 24);
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_cathedral_diamond_marble.png", towerPoly1F);
  const wTower1F = addWall(f1, "modular-suite/walls/harmony/wall_cathedral_buttress_limestone.png", towerPoly1F, {
    closed: true,
    thickness: 0.38,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_double_glass.png", "door", 35.1, 13.5, 1.7, 90, {
    wallId: wTower1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_arcane_aether_cyan.png", "window", 40.5, 8.1, 1.75, 0, {
    wallId: wTower1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_cathedral_sovereign_violet.png", "window", 45.9, 13.5, 1.75, 90, {
    wallId: wTower1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_arcane_aether_cyan.png", "window", 40.5, 18.9, 1.75, 0, {
    wallId: wTower1F,
  });
  addObj(f1, "objects/brass_spiral_staircase.png", 43.3, 16.3, 1.95, 1.95, { z: 18 });

  // -------------------------------------------------------------------------
  // NORTH ARCANE BOTANICAL CONSERVATORY — 1F (x: 16.5..31.5, y: 2.0..7.4)
  // -------------------------------------------------------------------------
  const greenhousePoly = rectPts(16.5, 2.0, 31.5, 7.4);
  addPolyFloor(f1, "modular-suite/terrain/garden_brick_patio.png", greenhousePoly);
  const wGreenhouse = addWall(f1, "modular-suite/walls/wall_cemetery_iron.png", greenhousePoly, {
    closed: true,
    thickness: 0.26,
    blocksLight: false,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_double_glass.png", "door", 24.0, 7.4, 1.65, 0, {
    wallId: wGreenhouse,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_greenhouse_verdigris.png", "window", 19.8, 7.4, 2.4, 0, {
    wallId: wGreenhouse,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_greenhouse_verdigris.png", "window", 28.2, 7.4, 2.4, 0, {
    wallId: wGreenhouse,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_greenhouse_verdigris.png", "window", 20.5, 2.0, 2.6, 0, {
    wallId: wGreenhouse,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_greenhouse_verdigris.png", "window", 27.5, 2.0, 2.6, 0, {
    wallId: wGreenhouse,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_greenhouse_verdigris.png", "window", 16.5, 4.7, 2.2, 90, {
    wallId: wGreenhouse,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_greenhouse_verdigris.png", "window", 31.5, 4.7, 2.2, 90, {
    wallId: wGreenhouse,
  });

  // -------------------------------------------------------------------------
  // SW OCTAGONAL SPELL-DUELING SANCTUM — 1F (cx: 19.2, cy: 22.1)
  // -------------------------------------------------------------------------
  const duelingPoly = regularPoly(19.2, 22.1, 4.3, 3.4, 8, Math.PI / 8);
  addPolyFloor(f1, "modular-suite/terrain/forge_soot_flagstone.png", duelingPoly);
  const wDueling = addWall(f1, "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png", duelingPoly, {
    closed: true,
    thickness: 0.34,
  });
  addPortal(f1, "modular-suite/portals/portal_crypt_arch.png", "archway", 19.2, 18.96, 2.0, 0, {
    wallId: wDueling,
    closed: false,
    blocksLight: false,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_cathedral_sapphire_lancet.png", "window", 15.22, 22.1, 1.6, 90, {
    wallId: wDueling,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_cathedral_sapphire_lancet.png", "window", 23.18, 22.1, 1.6, 90, {
    wallId: wDueling,
  });

  // -------------------------------------------------------------------------
  // SE GATEKEEPER'S LODGE & CARETAKER'S LEY-SHED — 1F (x: 26.2..33.4, y: 19.0..25.2)
  // -------------------------------------------------------------------------
  const shedPoly = rectPts(26.2, 19.0, 33.4, 25.2);
  addPolyFloor(f1, "core-fantasy/terrain/aged_dark_floorboards.png", shedPoly);
  const wShed = addWall(f1, "modular-suite/walls/harmony/wall_berlin_ochre_stucco_brick.png", shedPoly, {
    closed: true,
    thickness: 0.3,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 29.6, 19.0, 1.35, 0, {
    wallId: wShed,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png", "window", 33.4, 22.1, 1.6, 90, {
    wallId: wShed,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_jugendstil_amber_teal.png", "window", 29.6, 25.2, 1.6, 0, {
    wallId: wShed,
  });
  addObj(f1, "modular-suite/props/harmony_arch/int_fireplace_brick_kettle.png", 27.6, 24.45, 1.6, 0.85, {
    rotDeg: 180,
    z: 18,
  });
  addObj(f1, "objects/wood_interior_stairs.png", 32.1, 23.8, 1.2, 1.8, { rotDeg: 0, z: 16 });
  // Pass 2 Caretaker's Lodge lived-in interior dressing (filling sparse center floor!)
  addClc(f1, assetById, "clc_dorm_06_patchwork_student_rug_col.png", 29.6, 22.1, 2.75, {
    recolor: COL_AMBER,
    z: 12,
    shadow: false,
  });
  addClc(f1, assetById, "clc_dorm_05_muddy_boots_doormat.png", 29.6, 19.65, 1.15, { z: 14, shadow: false });
  addClc(f1, assetById, "clc_dorm_07_tea_kettle_hotplate.png", 29.6, 22.1, 1.3, { z: 20 });
  addClc(f1, assetById, "clc_apoth_17_mechanic_tool_chest.png", 27.2, 20.5, 1.25, { z: 19 });
  addClc(f1, assetById, "clc_sewer_06_copper_pipe_manifold.png", 26.75, 22.3, 1.95, { rotDeg: 90, z: 19 });
  addClc(f1, assetById, "clc_acad_15_satchel_cloak_bench.png", 31.8, 19.65, 1.65, { z: 19 });
  addClc(f1, assetById, "clc_blvd_05_book_crate_handtruck.png", 31.9, 21.4, 1.25, { rotDeg: -22, z: 19 });
  addClc(f1, assetById, "clc_acad_11_trophy_vitrine.png", 27.5, 19.65, 1.55, { z: 19 });

  // LIVE SMART SCATTER V2 FURNISHING — 8 CAMPUS ZONES ON 1F!
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "scc-zone-1f-dean-lounge",
    name: "1F Dean's Hearth & Faculty Parlor",
    polygon: rectPts(2.0, 2.0, 10.5, 8.6),
    archetypeId: "room-student-lounge",
    seed: 1201,
    colorPaletteId: "sovereign_navy",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "scc-zone-1f-lecture",
    name: "1F Arcane Lecture Hall",
    polygon: rectPts(2.0, 8.6, 10.5, 14.0),
    archetypeId: "room-arcane-lecture",
    seed: 1202,
    colorPaletteId: "amber_parchment",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "scc-zone-1f-alchemy-lab",
    name: "1F Alchemical & Ley Lab",
    polygon: rectPts(2.0, 14.0, 10.5, 19.4),
    archetypeId: "room-wizard-sanctum",
    seed: 1203,
    roomPersonality: "ley_alchemist",
    colorPaletteId: "verdigris_sage",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "scc-zone-1f-tower-sanctum",
    name: "1F Wizard Rotunda & Library",
    polygon: towerPoly1F,
    archetypeId: "room-wizard-sanctum",
    seed: 3201,
    sourceWallId: wTower1F,
    roomPersonality: "archmage_enchanter",
    colorPaletteId: "astral_violet",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "scc-zone-1f-greenhouse",
    name: "1F Arcane Botanical Conservatory",
    polygon: greenhousePoly,
    archetypeId: "room-arcane-greenhouse",
    seed: 4201,
    sourceWallId: wGreenhouse,
    colorPaletteId: "verdigris_sage",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "scc-zone-1f-dueling",
    name: "1F Octagonal Dueling Sanctum",
    polygon: duelingPoly,
    archetypeId: "room-dueling-pavilion",
    seed: 5201,
    sourceWallId: wDueling,
    colorPaletteId: "crimson_scholar",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "scc-zone-1f-gatehouse",
    name: "1F Gatekeeper's Ley-Lodge",
    polygon: shedPoly,
    archetypeId: "room-caretaker-shed",
    seed: 6201,
    sourceWallId: wShed,
    colorPaletteId: "amber_parchment",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "scc-zone-1f-quad",
    name: "1F Sovereign's Ley Quad",
    polygon: rectPts(13.8, 7.8, 34.6, 18.6),
    archetypeId: "room-ley-courtyard",
    seed: 7201,
    colorPaletteId: "sovereign_navy",
  });

  // Campus 1F Lighting
  addLight(f1, "Dean's Hearth Fire", 3.6, 2.9, 5.5, "#FB923C", 0.88, true);
  addLight(f1, "Sparring Hall Candelabra N", 2.8, 20.4, 5.2, "#FBBF24", 0.78, true);
  addLight(f1, "Sparring Hall Candelabra S", 9.4, 24.0, 5.2, "#FBBF24", 0.76, true);
  addLight(f1, "Cloister Corridor Lamp N", 11.8, 8.8, 5.2, "#FBBF24", 0.72, false);
  addLight(f1, "Cloister Corridor Lamp S", 11.8, 18.5, 5.2, "#FBBF24", 0.72, false);
  addLight(f1, "Central Ley Fountain Glow", 24.2, 13.2, 8.8, "#38BDF8", 0.94, false);
  addLight(f1, "South Gate Ley Lantern W", 22.1, 25.4, 5.5, "#38BDF8", 0.82, false);
  addLight(f1, "South Gate Ley Lantern E", 26.9, 25.4, 5.5, "#38BDF8", 0.82, false);
  addLight(f1, "Wizard Rotunda Entry Lamp N", 34.4, 11.4, 5.0, "#38BDF8", 0.78, false);
  addLight(f1, "Wizard Rotunda Entry Lamp S", 34.4, 15.6, 5.0, "#38BDF8", 0.78, false);
  addLight(f1, "Gatekeeper Hearth Glow", 27.6, 24.0, 4.6, "#FB923C", 0.78, true);
  addLight(f1, "NE Sundial Lawn Lantern", 38.6, 3.8, 6.2, "#FDE68A", 0.72, false);
  addLight(f1, "SE Memorial Garden Lantern", 39.6, 23.2, 6.2, "#FDE68A", 0.72, false);

  // -------------------------------------------------------------------------
  // CAMPUS FLOOR 2F — PREFECT SUITE, 3 LIVE DORMS, OBSERVATORY & OWLERY
  // -------------------------------------------------------------------------
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_limestone_cloister_slabs.png", rectPts(10.5, 2.0, 13.2, 25.0));
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_honey_oak_herringbone.png", rectPts(2.0, 2.0, 10.5, 8.6));
  addPolyFloor(f2, "modular-suite/terrain/school_light_pine.png", rectPts(2.0, 8.6, 10.5, 14.0));
  addPolyFloor(f2, "core-fantasy/terrain/tavern_oak_planks.png", rectPts(2.0, 14.0, 10.5, 19.4));
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_dark_walnut_parquet.png", rectPts(2.0, 19.4, 10.5, 25.0));

  addPath(f2, "modular-suite/paths/path_braided_runner.png", [
    { x: 11.85, y: 6.0 },
    { x: 11.85, y: 23.9 },
  ], 1.05, { blocksScatter: false });
  addObj(f2, "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png", 11.85, 3.8, 1.85, 2.86, {
    rotDeg: 0,
    z: 15,
  });
  // 2F West Dormitory Cloister dressing (mail cubbies, shoe bench, banners, laundry hamper, bust)
  addClc(f2, assetById, "clc_dorm_16_hallway_mail_cubbies.png", 12.7, 9.2, 1.7, { rotDeg: -90, z: 19 });
  addClc(f2, assetById, "clc_dorm_11_hallway_shoe_bench.png", 12.7, 15.6, 1.85, { rotDeg: -90, z: 19 });
  addClc(f2, assetById, "clc_dorm_04_wicker_laundry_hamper.png", 12.5, 21.8, 0.85, { z: 19 });
  addClc(f2, assetById, "clc_acad_03_founder_marble_bust.png", 12.48, 23.9, 0.85, { z: 20 });
  addClc(f2, assetById, "clc_acad_02_house_crest_banner_col.png", 10.95, 2.95, 0.78, { recolor: COL_VIOLET, z: 18 });
  addClc(f2, assetById, "clc_acad_02_house_crest_banner_col.png", 10.95, 19.2, 0.78, { recolor: COL_TEAL, z: 18 });

  const wWestOuter2F = addWall(f2, "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png", rectPts(2.0, 2.0, 13.2, 25.0), {
    closed: true,
    thickness: 0.36,
  });
  const wWestHall2F = addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 10.5, y: 2.0 },
    { x: 10.5, y: 25.0 },
  ], { thickness: 0.24 });
  addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 2.0, y: 8.6 },
    { x: 10.5, y: 8.6 },
  ], { thickness: 0.24 });
  addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 2.0, y: 14.0 },
    { x: 10.5, y: 14.0 },
  ], { thickness: 0.24 });
  addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 2.0, y: 19.4 },
    { x: 10.5, y: 19.4 },
  ], { thickness: 0.24 });

  addPortal(f2, "modular-suite/portals/harmony/win_cathedral_rose_lancet.png", "window", 13.2, 7.2, 1.8, 90, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_cathedral_sapphire_lancet.png", "window", 13.2, 13.4, 1.8, 90, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_cathedral_rose_lancet.png", "window", 13.2, 19.6, 1.8, 90, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_cathedral_sovereign_violet.png", "window", 6.2, 2.0, 1.8, 0, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_flowerbox_lavender_blue.png", "window", 2.0, 5.3, 1.8, 90, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png", "window", 2.0, 11.3, 1.7, 90, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_tenement_sash_lit.png", "window", 2.0, 16.7, 1.7, 90, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_arcane_violet_tower.png", "window", 2.0, 22.2, 1.7, 90, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png", "window", 6.2, 25.0, 1.8, 0, {
    wallId: wWestOuter2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 10.5, 6.2, 1.2, 90, {
    wallId: wWestHall2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 10.5, 11.3, 1.15, 90, {
    wallId: wWestHall2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 10.5, 16.7, 1.15, 90, {
    wallId: wWestHall2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 10.5, 22.1, 1.15, 90, {
    wallId: wWestHall2F,
  });

  // East Wing 2F: Circular Astral Observatory
  const towerPoly2F = regularPoly(40.5, 13.5, 5.2, 5.2, 24);
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_sovereign_gilded_mosaic.png", towerPoly2F);
  const wTower2F = addWall(f2, "modular-suite/walls/harmony/wall_cathedral_buttress_limestone.png", towerPoly2F, {
    closed: true,
    thickness: 0.36,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_arcane_violet_tower.png", "window", 35.3, 13.5, 1.8, 90, {
    wallId: wTower2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_arcane_aether_cyan.png", "window", 40.5, 8.3, 1.8, 0, {
    wallId: wTower2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_arcane_violet_tower.png", "window", 45.7, 13.5, 1.8, 90, {
    wallId: wTower2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_arcane_aether_cyan.png", "window", 40.5, 18.7, 1.8, 0, {
    wallId: wTower2F,
  });
  addObj(f2, "modular-suite/props/harmony_arch/floor_compass_navy_observatory.png", 40.5, 13.5, 4.4, 4.4, {
    z: 10,
    shadow: false,
  });
  addObj(f2, "objects/brass_spiral_staircase.png", 43.3, 16.3, 1.95, 1.95, { z: 18 });
  addClc(f2, assetById, "clc_acad_16_astrolabe_floor_stand.png", 37.5, 13.5, 1.25, { z: 20 });

  // SE 2F: Octagonal Owlery & Familiar Roost
  const owleryPoly = regularPoly(29.8, 22.1, 3.7, 3.3, 8, Math.PI / 8);
  addPolyFloor(f2, "core-fantasy/terrain/stable_straw_floor.png", owleryPoly);
  const wOwlery = addWall(f2, "modular-suite/walls/wall_chapel_stone.png", owleryPoly, {
    closed: true,
    thickness: 0.3,
  });
  addPortal(f2, "modular-suite/portals/portal_crypt_arch.png", "window", 29.8, 19.05, 1.8, 0, {
    wallId: wOwlery,
    closed: false,
    blocksLight: false,
  });
  addPortal(f2, "modular-suite/portals/portal_crypt_arch.png", "window", 33.22, 22.1, 1.6, 90, {
    wallId: wOwlery,
    closed: false,
    blocksLight: false,
  });
  addPortal(f2, "modular-suite/portals/portal_crypt_arch.png", "window", 26.38, 22.1, 1.6, 90, {
    wallId: wOwlery,
    closed: false,
    blocksLight: false,
  });
  addObj(f2, "objects/wood_interior_stairs.png", 32.1, 23.8, 1.2, 1.8, { rotDeg: 0, z: 16 });

  // LIVE SMART SCATTER V2 FURNISHING — 6 CAMPUS ZONES ON 2F!
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "scc-zone-2f-prefect",
    name: "2F Senior Prefect Suite",
    polygon: rectPts(2.0, 2.0, 10.5, 8.6),
    archetypeId: "room-prefect-suite",
    seed: 8201,
    colorPaletteId: "crimson_scholar",
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "scc-zone-2f-dorm-201",
    name: "Dorm 201 · Botanist",
    polygon: rectPts(2.0, 8.6, 10.5, 14.0),
    archetypeId: "room-college-dorm",
    seed: 2211,
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "scc-zone-2f-dorm-202",
    name: "Dorm 202 · Alchemist",
    polygon: rectPts(2.0, 14.0, 10.5, 19.4),
    archetypeId: "room-college-dorm",
    seed: 2212,
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "scc-zone-2f-dorm-203",
    name: "Dorm 203 · Astronomer",
    polygon: rectPts(2.0, 19.4, 10.5, 25.0),
    archetypeId: "room-college-dorm",
    seed: 2213,
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "scc-zone-2f-observatory",
    name: "2F Circular Astral Observatory",
    polygon: towerPoly2F,
    archetypeId: "room-astral-observatory",
    seed: 9201,
    sourceWallId: wTower2F,
    colorPaletteId: "astral_violet",
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "scc-zone-2f-owlery",
    name: "2F Owlery & Familiar Roost",
    polygon: owleryPoly,
    archetypeId: "room-owlery-roost",
    seed: 9202,
    sourceWallId: wOwlery,
    colorPaletteId: "amber_parchment",
  });

  addLight(f2, "2F Cloister Lamp N", 11.8, 8.8, 5.2, "#FBBF24", 0.72, false);
  addLight(f2, "2F Cloister Lamp S", 11.8, 18.5, 5.2, "#FBBF24", 0.72, false);

  // -------------------------------------------------------------------------
  // CAMPUS ROOF STRUCTURES (+28ft)
  // -------------------------------------------------------------------------
  fRoof.roofs.push({
    id: uid("roof"),
    style: "gable",
    assetId: "modular-suite/terrain/harmony/roof_prussian_fishscale_slate.png",
    points: [
      { x: 7.6, y: 1.5 },
      { x: 7.6, y: 25.5 },
    ],
    widthCells: 12.2,
    overhangCells: 0.5,
    sunAngleDeg: 315,
    slopeShade: 0.72,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.26,
    eaveTrim: true,
    dropShadow: 0.68,
    shadowDistanceCells: 0.9,
    textureScale: 1.0,
    weathering: 0.24,
    opacity: 0.98,
  });
  fRoof.roofs.push({
    id: uid("roof"),
    style: "cone",
    assetId: "modular-suite/terrain/harmony/roof_verdigris_standing_seam.png",
    points: [
      { x: 40.5, y: 13.5 },
      { x: 46.6, y: 13.5 },
    ],
    widthCells: 12.2,
    coneFacets: 12,
    sunAngleDeg: 315,
    slopeShade: 0.76,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.22,
    eaveTrim: true,
    dropShadow: 0.78,
    shadowDistanceCells: 1.15,
    textureScale: 0.95,
    weathering: 0.26,
    opacity: 0.99,
  });
  fRoof.roofs.push({
    id: uid("roof"),
    style: "gable",
    assetId: "modular-suite/terrain/harmony/roof_conservatory_glass_panes.png",
    points: [
      { x: 16.2, y: 4.7 },
      { x: 31.8, y: 4.7 },
    ],
    widthCells: 6.0,
    overhangCells: 0.3,
    sunAngleDeg: 315,
    slopeShade: 0.45,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.2,
    eaveTrim: true,
    dropShadow: 0.42,
    shadowDistanceCells: 0.55,
    textureScale: 0.85,
    weathering: 0.1,
    opacity: 0.62,
  });
  fRoof.roofs.push({
    id: uid("roof"),
    style: "cone",
    assetId: "modular-suite/terrain/harmony/roof_berlin_charcoal_mansard.png",
    points: [
      { x: 19.2, y: 22.1 },
      { x: 23.8, y: 22.1 },
    ],
    widthCells: 9.2,
    coneFacets: 8,
    sunAngleDeg: 315,
    slopeShade: 0.72,
    ridgeCapStyle: "stone",
    ridgeCapWidthCells: 0.22,
    eaveTrim: true,
    dropShadow: 0.62,
    shadowDistanceCells: 0.75,
    textureScale: 0.95,
    weathering: 0.24,
    opacity: 0.97,
  });
  fRoof.roofs.push({
    id: uid("roof"),
    style: "cone",
    assetId: "modular-suite/terrain/harmony/roof_warm_aged_copper.png",
    points: [
      { x: 29.8, y: 22.1 },
      { x: 34.0, y: 22.1 },
    ],
    widthCells: 8.4,
    coneFacets: 8,
    sunAngleDeg: 315,
    slopeShade: 0.72,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.2,
    eaveTrim: true,
    dropShadow: 0.65,
    shadowDistanceCells: 0.9,
    textureScale: 0.92,
    weathering: 0.28,
    opacity: 0.97,
  });

  // Campus roof architectural ornaments (rendered ON TOP of all 5 campus roofs!)
  // West Academic Hall Prussian Slate Roof
  addClc(fRoof, assetById, "clc_roof_02_gothic_stone_chimney.png", 3.6, 3.2, 1.75, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_02_gothic_stone_chimney.png", 3.6, 15.8, 1.65, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 11.6, 6.2, 1.8, { rotDeg: 90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 11.6, 13.4, 1.8, { rotDeg: 90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 11.6, 20.6, 1.8, { rotDeg: 90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 3.6, 10.6, 1.8, { rotDeg: -90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 3.6, 21.8, 1.8, { rotDeg: -90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_07_duckboard_walkway.png", 7.6, 8.8, 2.8, { rotDeg: 90, z: 30 });
  addClc(fRoof, assetById, "clc_roof_07_duckboard_walkway.png", 7.6, 18.2, 2.8, { rotDeg: 90, z: 30 });
  addClc(fRoof, assetById, "clc_roof_08_student_lookout_nest.png", 5.6, 5.4, 1.9, { rotDeg: 14, z: 31 });
  addClc(fRoof, assetById, "clc_roof_11_copper_lightning_vane.png", 7.6, 2.2, 1.35, { z: 33 });
  addClc(fRoof, assetById, "clc_roof_11_copper_lightning_vane.png", 7.6, 24.8, 1.35, { z: 33 });
  addClc(fRoof, assetById, "clc_roof_17_moss_soot_ridge_decal.png", 7.6, 13.5, 2.5, {
    rotDeg: 90,
    z: 29,
    shadow: false,
    opacity: 0.85,
  });
  addClc(fRoof, assetById, "clc_roof_19_parapet_herb_boxes.png", 12.65, 9.8, 2.0, { rotDeg: 90, z: 31 });
  // East Wizard Rotunda Verdigris Spire
  addClc(fRoof, assetById, "clc_roof_04_verdigris_oculus.png", 40.5, 9.5, 1.3, { z: 32 });
  addClc(fRoof, assetById, "clc_roof_04_verdigris_oculus.png", 44.5, 13.5, 1.3, { rotDeg: 90, z: 32 });
  addClc(fRoof, assetById, "clc_roof_04_verdigris_oculus.png", 40.5, 17.5, 1.3, { rotDeg: 180, z: 32 });
  addClc(fRoof, assetById, "clc_roof_04_verdigris_oculus.png", 36.5, 13.5, 1.3, { rotDeg: -90, z: 32 });
  addClc(fRoof, assetById, "clc_roof_20_arcane_spire_beacon.png", 40.5, 13.5, 1.85, { z: 34 });
  // North Conservatory Glass Roof & Rain Cistern
  addClc(fRoof, assetById, "clc_roof_05_iron_skylight_hatch.png", 24.0, 5.4, 2.0, { z: 32 });
  addClc(fRoof, assetById, "clc_roof_12_copper_rain_cistern.png", 17.4, 3.3, 1.45, { z: 31 });
  // SW Dueling Octagon & SE Owlery Cone
  addClc(fRoof, assetById, "clc_roof_11_copper_lightning_vane.png", 19.2, 22.1, 1.4, { z: 32 });
  addClc(fRoof, assetById, "clc_roof_09_owl_dovecote_coop.png", 29.8, 20.1, 1.7, { z: 32 });

  addLight(fRoof, "Tower Spire Ley Beacon", 40.5, 13.5, 10.5, "#38BDF8", 0.95, false);
  addLight(fRoof, "West Hall Dormer Glow", 11.6, 13.4, 7.5, "#FBBF24", 0.72, false);
  addLight(fRoof, "Campus Roof Moonlight W", 7.6, 13.5, 16.0, "#93C5FD", 0.56, false);
  addLight(fRoof, "Conservatory Skylight Glow", 24.0, 4.7, 11.5, "#67E8F9", 0.68, false);
}

// =============================================================================
// PART B: CENTER SPINE (y = 26.0..34.5) — AKADEMIE-ALLEE TRAM BOULEVARD
// =============================================================================
function buildAkademieAlleeBoulevard(f1: FloorData, assetById: Map<string, VaultAsset>): void {
  // Sidewalk promendade base (y = 26.0..34.6)
  addPolyFloor(f1, "modular-suite/terrain/terrain_mountain_scree_talus.png", rectPts(0, 26.0, 48, 34.6), {
    opacity: 0.96,
    softness: 0.04,
  });
  // Curb-to-curb aged granite-sett boulevard roadbed (y = 28.2..32.5)
  addPolyFloor(f1, "modular-suite/terrain/city_streets/terr_berlin_aged_granite_setts.png", rectPts(0, 28.2, 48, 32.5), {
    opacity: 0.99,
    softness: 0.03,
  });

  // Dressed granite sidewalk curbs along both North (y=28.2) & South (y=32.5) edges
  addPath(f1, "modular-suite/paths/city_streets/path_granite_curb_gutter_edge.png", [
    { x: 0, y: 28.2 },
    { x: 48, y: 28.2 },
  ], 0.55, { opacity: 0.92, blocksScatter: false });
  addPath(f1, "modular-suite/paths/city_streets/path_granite_curb_gutter_edge.png", [
    { x: 0, y: 32.5 },
    { x: 48, y: 32.5 },
  ], 0.55, { opacity: 0.92, blocksScatter: false });

  // Carriage wheel ruts along south travel lane + weathered grime along curbs
  addPath(f1, "modular-suite/paths/city_streets/path_avenue_carriage_tracks.png", [
    { x: 0, y: 31.45 },
    { x: 48, y: 31.45 },
  ], 1.55, { opacity: 0.52, blocksScatter: false });
  addPath(f1, "modular-suite/paths/streetcar/path_aged_curb_gutter_grime.png", [
    { x: 0, y: 28.45 },
    { x: 48, y: 28.45 },
  ], 0.5, { opacity: 0.55, blocksScatter: false });
  addPath(f1, "modular-suite/paths/streetcar/path_aged_curb_gutter_grime.png", [
    { x: 0, y: 32.25 },
    { x: 48, y: 32.25 },
  ], 0.5, { opacity: 0.55, blocksScatter: false });

  // Single-track Aged Magipunk Streetcar Line #7 along y = 29.85
  addPath(f1, "modular-suite/paths/streetcar/path_aged_streetcar_cobble_track.png", [
    { x: 0, y: 29.85 },
    { x: 48, y: 29.85 },
  ], 1.75, { opacity: 0.96, blocksScatter: false });

  // Aged granite crosswalks at College South Gate (24.5), Bookbinder's Alley (14.9), and Watchman's Mews (35.5)
  for (const cx of [14.9, 24.5, 35.5]) {
    addObj(f1, "modular-suite/props/aged_streetcar_line/st_aged_granite_crosswalk.png", cx, 30.35, 2.2, 4.1, {
      z: 10,
      shadow: false,
      opacity: 0.88,
    });
    addObj(f1, "modular-suite/props/aged_streetcar_line/st_tram_crossing_iron_plates.png", cx, 29.85, 2.0, 1.75, {
      z: 11,
      shadow: false,
      opacity: 0.82,
    });
  }

  // Halted Magipunk Streetcar #7 at Collegiate Stop + Stop Shelter + Semaphore + Catenary Poles
  addObj(f1, "modular-suite/props/aged_streetcar_line/st_aged_magipunk_tram_car.png", 17.8, 29.85, 6.8, 2.25, {
    rotDeg: 0,
    z: 24,
  });
  addObj(f1, "modular-suite/props/aged_streetcar_line/st_aged_tram_stop_shelter.png", 17.8, 27.25, 3.8, 1.5, {
    rotDeg: 0,
    z: 22,
  });
  addObj(f1, "modular-suite/props/aged_streetcar_line/st_aged_tram_stop_signpost.png", 20.3, 27.6, 0.72, 0.72, {
    z: 23,
  });
  addObj(f1, "modular-suite/props/aged_streetcar_line/st_aged_tram_semaphore_signal.png", 22.0, 27.85, 0.78, 0.78, {
    z: 23,
  });
  for (const px of [5.5, 14.2, 31.2, 42.5]) {
    addObj(f1, "modular-suite/props/aged_streetcar_line/st_overhead_catenary_pole.png", px, 28.0, 0.75, 0.75, {
      z: 24,
    });
  }

  // Aligned Municipal Sewer Manholes (EXACT match with B1 Ladder Shafts at (10.5, 31.6) & (38.5, 31.6)!)
  addObj(f1, "modular-suite/props/aged_streetcar_line/st_street_manhole_granite_collar.png", 10.5, 31.6, 1.15, 1.15, {
    z: 12,
    shadow: false,
  });
  addObj(f1, "modular-suite/props/aged_streetcar_line/st_street_manhole_granite_collar.png", 38.5, 31.6, 1.15, 1.15, {
    z: 12,
    shadow: false,
  });
  // Curb storm drains & bubbling steam grates
  for (const dx of [6.8, 21.8, 27.4, 43.0]) {
    addObj(f1, "modular-suite/props/aged_streetcar_line/st_curb_storm_drain_basin.png", dx, 28.42, 0.95, 0.55, {
      z: 11,
      shadow: false,
    });
  }
  addObj(f1, "modular-suite/props/aged_streetcar_line/st_street_steam_grate_vent.png", 30.8, 32.15, 0.95, 0.75, {
    z: 11,
    shadow: false,
  });

  // North Collegiate Promenade Life (Litfaß poster pillar, Zeitungsstand kiosk, pretzel cart, street clock, benches, bikes!)
  addObj(f1, "modular-suite/props/city_streets/st_berlin_litfass_column.png", 12.2, 27.15, 1.15, 1.15, { z: 22 });
  addObj(f1, "modular-suite/props/harmony_arch/str_noticeboard_civic.png", 8.5, 26.45, 1.65, 0.65, { z: 21 });
  // West Boulevard Promenade (x=1.8..15.8)
  addClc(f1, assetById, "clc_blvd_15_curb_marigold_trough.png", 2.2, 27.85, 1.8, { z: 19 });
  addClc(f1, assetById, "clc_blvd_20_vendor_parasol_col.png", 6.5, 27.1, 1.75, { recolor: COL_CRIMSON, z: 25 });
  addClc(f1, assetById, "clc_blvd_02_chestnut_pretzel_cart.png", 7.8, 27.25, 1.9, { rotDeg: -5, z: 21 });
  addClc(f1, assetById, "clc_blvd_06_chalk_menu_aframe.png", 9.3, 27.3, 0.72, { rotDeg: 10, z: 20 });
  addClc(f1, assetById, "clc_blvd_13_bicycle_iron_rail.png", 10.7, 26.85, 1.55, { z: 19 });
  addClc(f1, assetById, "clc_blvd_15_curb_marigold_trough.png", 13.0, 27.85, 1.7, { z: 19 });
  addClc(f1, assetById, "clc_blvd_07_tram_waiting_bench.png", 14.3, 27.0, 1.75, { z: 19 });
  addClc(f1, assetById, "clc_blvd_17_student_luggage_trunks.png", 15.65, 27.35, 1.45, { rotDeg: 8, z: 20 });
  // Collegiate Stop & South Gate Approach (x=19.8..28.6)
  addClc(f1, assetById, "clc_blvd_08_bollard_trio_brass.png", 19.7, 28.0, 1.75, { z: 19 });
  addClc(f1, assetById, "clc_blvd_12_tram_signal_bell_box.png", 21.1, 27.65, 0.85, { z: 22 });
  addClc(f1, assetById, "clc_blvd_03_brass_street_clock.png", 22.65, 27.05, 1.05, { z: 24 });
  addClc(f1, assetById, "clc_blvd_09_potted_laurel_bay_tree.png", 22.9, 26.35, 0.95, { z: 21 });
  addClc(f1, assetById, "clc_blvd_09_potted_laurel_bay_tree.png", 26.1, 26.35, 0.95, { z: 21 });
  addClc(f1, assetById, "clc_blvd_19_tram_aether_junction.png", 26.15, 28.0, 0.95, { z: 21 });
  addClc(f1, assetById, "clc_blvd_08_bollard_trio_brass.png", 28.2, 28.0, 1.75, { z: 19 });
  // East Boulevard Promenade (x=29.0..46.8)
  addObj(f1, "modular-suite/props/harmony_arch/str_bike_rack_iron.png", 29.1, 27.05, 2.0, 0.85, { z: 18 });
  addObj(f1, "modular-suite/props/district_streets/str_vintage_bicycle.png", 28.7, 27.1, 0.95, 0.65, {
    rotDeg: 85,
    z: 19,
  });
  addObj(f1, "modular-suite/props/district_streets/str_vintage_bicycle.png", 29.6, 27.1, 0.95, 0.65, {
    rotDeg: 94,
    z: 19,
  });
  addClc(f1, assetById, "clc_blvd_01_zeitungsstand_kiosk.png", 31.6, 27.05, 2.25, { z: 22 });
  addObj(f1, "modular-suite/props/district_streets/str_flower_candle_cart.png", 34.4, 27.15, 2.0, 1.2, {
    rotDeg: -6,
    z: 20,
  });
  addClc(f1, assetById, "clc_blvd_20_vendor_parasol_col.png", 34.9, 27.0, 1.65, { recolor: COL_NAVY, z: 25 });
  addClc(f1, assetById, "clc_blvd_13_bicycle_iron_rail.png", 36.6, 26.9, 1.55, { z: 19 });
  addObj(f1, "modular-suite/props/harmony_arch/str_bench_berlin_park.png", 38.6, 26.8, 1.85, 0.75, { z: 19 });
  addClc(f1, assetById, "clc_blvd_07_tram_waiting_bench.png", 40.9, 26.85, 1.75, { z: 19 });
  addClc(f1, assetById, "clc_blvd_14_royal_pillar_postbox.png", 42.4, 27.55, 0.85, { z: 22 });
  addClc(f1, assetById, "clc_blvd_15_curb_marigold_trough.png", 45.8, 27.85, 1.8, { z: 19 });
  addClc(f1, assetById, "clc_blvd_16_streetlamp_pennant.png", 10.0, 28.05, 1.0, { z: 24 });
  addClc(f1, assetById, "clc_blvd_16_streetlamp_pennant.png", 39.2, 28.05, 1.0, { z: 24 });

  addObj(f1, "modular-suite/props/harmony_arch/str_tree_grate_berlin_sq.png", 4.2, 27.25, 1.5, 1.5, {
    z: 11,
    shadow: false,
  });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_golden_birch.png", 4.2, 27.25, 2.4, 2.4, {
    rotDeg: 35,
    z: 29,
  });
  addObj(f1, "modular-suite/props/harmony_arch/str_tree_grate_berlin_sq.png", 44.0, 27.25, 1.5, 1.5, {
    z: 11,
    shadow: false,
  });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_birch_silver.png", 44.0, 27.25, 2.4, 2.4, {
    rotDeg: 140,
    z: 29,
  });
  // Bollard chains framing South Gate approach
  addObj(f1, "modular-suite/props/city_streets/st_iron_bollard_chain_pair.png", 21.6, 27.95, 1.6, 0.45, { z: 19 });
  addObj(f1, "modular-suite/props/city_streets/st_iron_bollard_chain_pair.png", 27.4, 27.95, 1.6, 0.45, { z: 19 });

  // Hero Boulevard Vehicle: Parked Magipunk Aether Delivery Carriage on East Carriage Lane!
  addClc(f1, assetById, "clc_blvd_04_aether_delivery_carriage.png", 39.8, 31.35, 4.1, { rotDeg: 180, z: 24 });
  addLight(f1, "Delivery Carriage Lantern", 37.9, 31.35, 5.2, "#FDE68A", 0.78, false, 60, 180);

  // South Storefront Sidewalk Furniture (hydrant, postbox, chalk boards, hand-truck, milk crates, laurel pots)
  addObj(f1, "modular-suite/props/district_streets/str_iron_fire_hydrant.png", 13.7, 32.85, 0.62, 0.62, { z: 20 });
  addObj(f1, "modular-suite/props/harmony_arch/str_letterbox_prussian_blue.png", 36.7, 32.95, 0.75, 0.75, { z: 21 });
  addObj(f1, "modular-suite/props/city_streets/st_stone_boulevard_planter.png", 2.2, 33.1, 1.25, 0.95, { z: 19 });
  addObj(f1, "modular-suite/props/city_streets/st_stone_boulevard_planter.png", 46.1, 33.1, 1.25, 0.95, { z: 19 });
  addObj(f1, "modular-suite/props/city_streets/st_sidewalk_cellar_hatch_flush.png", 12.6, 33.65, 1.35, 0.95, {
    z: 12,
    shadow: false,
  });
  addClc(f1, assetById, "clc_blvd_09_potted_laurel_bay_tree.png", 1.85, 33.5, 0.9, { z: 20 });
  addClc(f1, assetById, "clc_blvd_06_chalk_menu_aframe.png", 5.5, 33.4, 0.75, { rotDeg: -8, z: 20 });
  addClc(f1, assetById, "clc_blvd_06_chalk_menu_aframe.png", 17.5, 33.4, 0.72, { rotDeg: 6, z: 20 });
  addClc(f1, assetById, "clc_blvd_05_book_crate_handtruck.png", 20.5, 33.35, 1.25, { rotDeg: -14, z: 20 });
  addClc(f1, assetById, "clc_blvd_06_chalk_menu_aframe.png", 37.8, 33.4, 0.75, { rotDeg: -6, z: 20 });
  addClc(f1, assetById, "clc_blvd_10_milk_bread_delivery.png", 43.6, 33.45, 1.3, { z: 20 });
  addClc(f1, assetById, "clc_blvd_09_potted_laurel_bay_tree.png", 45.6, 33.5, 0.9, { z: 20 });

  // Boulevard steam vents with vapor, wet cobble puddles & cobble crack patina
  addClc(f1, assetById, "clc_blvd_11_steam_grate_vapor.png", 30.8, 32.05, 1.3, { z: 13, shadow: false, opacity: 0.9 });
  addClc(f1, assetById, "clc_blvd_11_steam_grate_vapor.png", 6.8, 32.05, 1.25, { z: 13, shadow: false, opacity: 0.85 });
  addClc(f1, assetById, "clc_blvd_18_wet_cobble_puddle_decal.png", 12.2, 31.35, 1.9, {
    rotDeg: 6,
    z: 10,
    shadow: false,
    opacity: 0.75,
  });
  addClc(f1, assetById, "clc_blvd_18_wet_cobble_puddle_decal.png", 33.2, 31.2, 1.9, {
    rotDeg: -10,
    z: 10,
    shadow: false,
    opacity: 0.75,
  });
  addObj(f1, "modular-suite/props/weathering_overlays/wth_puddle_rain_film_sheen.png", 26.2, 31.3, 2.4, 1.3, {
    rotDeg: 8,
    z: 10,
    shadow: false,
    opacity: 0.62,
  });
  addObj(f1, "modular-suite/props/weathering_overlays/wth_tar_cobble_crack_network.png", 7.8, 30.8, 2.6, 1.5, {
    rotDeg: -10,
    z: 10,
    shadow: false,
    opacity: 0.55,
  });
  addObj(f1, "modular-suite/props/weathering_overlays/wth_axle_grease_oil_drip_strip.png", 18.0, 29.85, 3.8, 0.8, {
    z: 10,
    shadow: false,
    opacity: 0.5,
  });

  // Boulevard Gas & Aether Streetlamps + Streetcar Headlamp Beam!
  for (const lx of [6.0, 14.0, 21.8, 27.4, 35.2, 43.2]) {
    addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", lx, 28.05, 0.85, 0.85, { z: 24 });
    addLight(f1, `Akademie-Allee Lamp N ${lx}`, lx, 28.1, 6.2, "#FBBF24", 0.74, false);
  }
  for (const lx of [8.2, 18.2, 31.0, 41.2]) {
    addLight(f1, `Storefront Sidewalk Glow ${lx}`, lx, 33.5, 5.4, "#F59E0B", 0.65, false);
  }
  // Directional warm beam from Streetcar #7's brass headlamp pointing East!
  addLight(f1, "Streetcar #7 Brass Headlamp", 21.2, 29.85, 9.2, "#FEF08A", 0.92, false, 48, 0);
}

// =============================================================================
// PART C: SOUTH HALF (y = 34.5..54.0) — 4 LIVED-IN UNIVERSITY QUARTER BLOCKS
// =============================================================================
function buildUniversityQuarterSouthHalf(
  f1: FloorData,
  f2: FloorData,
  fRoof: FloorData,
  assetById: Map<string, VaultAsset>,
): void {
  // Damp-basalt cobble base across entire South Half (alleys, service lanes & south edge)
  addPolyFloor(f1, "modular-suite/terrain/city_streets/terr_alley_damp_basalt_cobbles.png", rectPts(0, 34.5, 48, 54.0), {
    opacity: 0.99,
    softness: 0.02,
  });

  // Alley drainage gutters & subtle urban alley props (trash bins, steam vents, wall lanterns)
  for (const ax of [14.9, 26.15, 35.5]) {
    addPath(f1, "modular-suite/paths/city_streets/path_alley_central_drain_gutter.png", [
      { x: ax, y: 34.4 },
      { x: ax, y: 53.8 },
    ], 0.45, { opacity: 0.72, blocksScatter: false });
  }
  addPath(f1, "modular-suite/paths/city_streets/path_alley_central_drain_gutter.png", [
    { x: 0.5, y: 53.25 },
    { x: 47.5, y: 53.25 },
  ], 0.48, { opacity: 0.68, blocksScatter: false });

  addObj(f1, "modular-suite/props/district_streets/str_alley_bin_cluster.png", 14.7, 45.2, 1.15, 0.95, { z: 18 });
  addObj(f1, "modular-suite/props/city_streets/st_cast_iron_alley_steam_vent.png", 14.9, 39.8, 0.82, 0.82, { z: 18 });
  addObj(f1, "modular-suite/props/city_streets/st_alley_wall_lantern_bracket.png", 14.2, 42.0, 0.65, 0.65, { z: 22 });
  addObj(f1, "modular-suite/props/city_streets/st_alley_wall_lantern_bracket.png", 36.0, 44.0, 0.65, 0.65, { z: 22 });
  addObj(f1, "modular-suite/props/district_streets/str_cellar_storm_doors.png", 14.65, 50.6, 1.1, 1.45, {
    rotDeg: 90,
    z: 14,
  });
  addLight(f1, "Bookbinder Alley Lantern", 14.8, 42.0, 4.6, "#F59E0B", 0.64, true);
  addLight(f1, "Watchman Mews Lantern", 35.6, 44.0, 4.6, "#F59E0B", 0.64, true);

  // =========================================================================
  // BLOCK 1 (SW: x 1.5..14.0, y 34.5..52.5)
  // 1F: "The Copper Alembic" Student Bierhalle & Kitchen
  // 2F: Off-Campus Student Boardinghouse (3 Lived-In Student Flats + Shared Bath/Galley)
  // =========================================================================
  addPolyFloor(f1, "core-fantasy/terrain/tavern_oak_planks.png", rectPts(1.5, 34.5, 14.0, 46.8));
  addPolyFloor(f1, "modular-suite/terrain/tavern_checker_tile.png", rectPts(8.8, 35.2, 13.7, 41.8));
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_terracotta_kitchen_quarry.png", rectPts(1.5, 46.8, 14.0, 52.5));

  const wTav1F = addWall(f1, "modular-suite/walls/harmony/wall_flemish_cream_crimson_brick.png", rectPts(1.5, 34.5, 14.0, 52.5), {
    closed: true,
    thickness: 0.34,
  });
  const wTavKit1F = addWall(f1, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 1.5, y: 46.8 },
    { x: 14.0, y: 46.8 },
  ], { thickness: 0.24 });
  addWall(f1, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 5.2, y: 46.8 },
    { x: 5.2, y: 52.5 },
  ], { thickness: 0.22 });

  // Tavern 1F Portals
  addPortal(f1, "modular-suite/portals/harmony/door_tavern_heavy_plank.png", "door", 7.4, 34.5, 1.75, 0, {
    wallId: wTav1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_bay_crimson_cafe.png", "window", 4.1, 34.5, 2.3, 0, {
    wallId: wTav1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_bay_crimson_cafe.png", "window", 11.2, 34.5, 2.3, 0, {
    wallId: wTav1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_shuttered_crimson_open.png", "window", 1.5, 40.5, 1.8, 90, {
    wallId: wTav1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_shuttered_crimson_open.png", "window", 14.0, 42.5, 1.7, 90, {
    wallId: wTav1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_tavern_heavy_plank.png", "door", 14.0, 49.4, 1.25, 90, {
    wallId: wTav1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_tavern_batwing_dark.png", "door", 8.2, 46.8, 1.35, 0, {
    wallId: wTavKit1F,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 3.4, 46.8, 1.15, 0, {
    wallId: wTavKit1F,
  });

  // Tavern Storefront Full-Width Burgundy-Gold Awnings (bay windows + entrance!) & Hanging Sign
  addObj(f1, "modular-suite/props/harmony_arch/facade_awning_burgundy_gold.png", 4.0, 33.95, 3.3, 1.05, { z: 27 });
  addObj(f1, "modular-suite/props/harmony_arch/facade_awning_burgundy_gold.png", 7.45, 33.95, 3.6, 1.15, { z: 27 });
  addObj(f1, "modular-suite/props/harmony_arch/facade_awning_burgundy_gold.png", 11.2, 33.95, 3.5, 1.05, { z: 27 });
  addObj(f1, "modular-suite/props/harmony_arch/facade_sign_tavern_mug.png", 9.6, 34.05, 1.05, 0.85, { z: 28 });
  addObj(f1, "modular-suite/props/harmony_arch/floor_doormat_crimson_gold.png", 7.4, 35.15, 1.4, 0.8, {
    z: 12,
    shadow: false,
  });

  // Tavern 1F Hero Props (Pass 2 Aligned Bar, Brass 4-Spout Taps, Mash-Tun Vat, Settles, Tables, Stage & Kitchen!)
  // Cleanly aligned bar run along x=11.45, back-bar shelf flush to east wall x=13.45, 4 colorable stools at x=10.3!
  addClc(f1, assetById, "clc_tav_17_liquor_backbar_shelf.png", 13.45, 39.2, 3.3, { rotDeg: -90, z: 19 });
  addObj(f1, "modular-suite/props/tavern_guild/tv_curved_oak_ale_bar.png", 11.35, 39.2, 3.8, 1.55, {
    rotDeg: -90,
    z: 20,
  });
  addClc(f1, assetById, "clc_tav_05_brass_beer_tap_tower.png", 11.55, 39.2, 1.9, { rotDeg: -90, z: 22 });
  addClc(f1, assetById, "clc_tav_07_ley_ale_flight_paddle.png", 11.15, 37.9, 1.05, { rotDeg: 90, z: 23 });
  addClc(f1, assetById, "clc_tav_06_copper_mash_tun_vat.png", 12.45, 36.15, 1.95, { z: 21 });
  addClc(f1, assetById, "clc_tav_12_oak_keg_cradle.png", 12.6, 41.65, 1.35, { z: 20 });
  for (const sy of [37.7, 38.7, 39.7, 40.7]) {
    addClc(f1, assetById, "clc_tav_03_padded_barstool_col.png", 10.15, sy, 0.7, {
      recolor: COL_CRIMSON,
      z: 19,
    });
  }
  // West wall oak settle benches & round brass-rim student tables (replacing crowded booths!)
  addClc(f1, assetById, "clc_tav_02_brass_rim_round_table.png", 3.6, 36.6, 1.5, { z: 19 });
  addClc(f1, assetById, "clc_tav_04_pub_settle_bench.png", 2.25, 39.3, 2.2, { rotDeg: 90, z: 19 });
  addClc(f1, assetById, "clc_tav_02_brass_rim_round_table.png", 3.7, 39.3, 1.45, { z: 19 });
  addClc(f1, assetById, "clc_tav_04_pub_settle_bench.png", 2.25, 42.4, 2.2, { rotDeg: 90, z: 19 });
  addClc(f1, assetById, "clc_tav_02_brass_rim_round_table.png", 3.7, 42.4, 1.45, { z: 19 });
  addClc(f1, assetById, "clc_tav_10_dartboard_cabinet.png", 2.05, 45.4, 0.95, { rotDeg: 90, z: 20 });
  addObj(f1, "modular-suite/props/tavern_guild/tv_curved_leather_pub_booth.png", 3.8, 45.2, 2.1, 1.75, {
    rotDeg: 180,
    z: 19,
  });
  // Center taproom: Oak Student Pub Tables w/ Steins, Felt Dice Table, Debate Stage, Hearth & Specials Board
  addClc(f1, assetById, "clc_tav_01_student_pub_table.png", 6.65, 38.6, 2.5, { rotDeg: 90, z: 20 });
  addClc(f1, assetById, "clc_tav_15_tankard_pretzel_tray.png", 6.65, 38.6, 0.92, { z: 22 });
  addClc(f1, assetById, "clc_tav_01_student_pub_table.png", 6.65, 41.7, 2.5, { rotDeg: 90, z: 20 });
  addObj(f1, "modular-suite/props/tavern_guild/tv_felt_dice_gambling_table.png", 7.1, 44.6, 2.1, 2.1, { z: 20 });
  addObj(f1, "modular-suite/props/tavern_clutter/tav_playing_cards.png", 6.9, 44.4, 0.55, 0.55, { z: 22 });
  addObj(f1, "modular-suite/props/tavern_clutter/tav_leather_dice_cup.png", 7.4, 44.8, 0.45, 0.45, { z: 22 });
  addObj(f1, "modular-suite/props/tavern_guild/tv_bard_lute_harp_stage.png", 11.7, 44.4, 3.0, 2.4, { z: 17 });
  addClc(f1, assetById, "clc_tav_11_debate_podium_stand.png", 10.9, 44.1, 1.1, { rotDeg: -90, z: 21 });
  addObj(f1, "modular-suite/props/tavern_guild/tv_spit_roast_stone_hearth.png", 11.6, 46.2, 2.4, 1.1, {
    rotDeg: 180,
    z: 20,
  });
  addClc(f1, assetById, "clc_tav_20_house_crest_pub_shield.png", 11.6, 46.15, 0.95, { z: 23 });
  addClc(f1, assetById, "clc_tav_08_daily_specials_board.png", 5.5, 35.05, 1.55, { z: 20 });
  addClc(f1, assetById, "clc_tav_16_tavern_cloak_stand.png", 9.0, 35.35, 0.92, { z: 20 });
  addClc(f1, assetById, "clc_tav_18_spilled_ale_rag_decal.png", 9.3, 41.8, 1.15, { z: 14, shadow: false });
  addClc(f1, assetById, "clc_tav_09_brass_pub_lantern_cluster.png", 6.7, 40.2, 1.65, {
    z: 27,
    shadow: false,
    opacity: 0.94,
  });

  // Back Tavern Kitchen + Aligned Stairhall (3.2, 50.1) + Prep Rack + Firewood + Dumbwaiter + Cellar Trapdoor (12.2, 50.8)
  addObj(f1, "modular-suite/props/stairs_architectural/stair_tenement_switchback_wood.png", 3.2, 50.1, 2.4, 3.0, {
    z: 16,
  });
  addObj(f1, "modular-suite/props/kitchen/kit_iron_cookstove.png", 7.1, 51.4, 2.0, 1.25, { z: 19 });
  addObj(f1, "modular-suite/props/harmony_arch/int_kitchen_copper_hood.png", 7.1, 51.4, 2.1, 1.15, {
    z: 23,
    shadow: false,
    opacity: 0.85,
  });
  addClc(f1, assetById, "clc_tav_14_hearth_firewood_cauldron.png", 9.4, 51.55, 1.55, { z: 19 });
  addClc(f1, assetById, "clc_tav_13_copper_pan_prep_rack.png", 9.9, 47.45, 2.05, { z: 19 });
  addClc(f1, assetById, "clc_tav_19_kitchen_dumbwaiter_hatch.png", 13.1, 47.65, 1.0, { z: 19 });
  addObj(f1, "modular-suite/props/kitchen/kit_butcher_block.png", 9.6, 49.4, 1.75, 1.1, { z: 19 });
  addObj(f1, "modular-suite/props/kitchen/kit_copper_stockpot.png", 6.6, 51.3, 0.72, 0.72, { z: 21 });
  addObj(f1, "modular-suite/props/tavern_guild/tv_stacked_wine_cask_rack.png", 6.2, 48.0, 1.7, 1.2, { z: 19 });
  addObj(f1, "modular-suite/props/tavern_guild/tv_iron_hinged_cellar_trapdoor.png", 12.2, 50.8, 1.45, 1.45, {
    z: 13,
    shadow: false,
  });

  addLight(f1, "Copper Alembic Chandelier", 6.8, 40.4, 7.6, "#F59E0B", 0.9, true);
  addLight(f1, "Copper Alembic Bar Glow", 11.4, 38.6, 5.8, "#FBBF24", 0.82, false);
  addLight(f1, "Copper Alembic Hearth", 11.6, 45.6, 5.5, "#FB923C", 0.88, true);
  addLight(f1, "Copper Alembic Kitchen Stove", 7.1, 50.6, 5.0, "#FB923C", 0.76, true);

  // BLOCK 1 — 2F: OFF-CAMPUS STUDENT BOARDINGHOUSE (3 Distinct Lived-In Flats + Shared Bath & Galley)
  addPolyFloor(f2, "modular-suite/terrain/school_light_pine.png", rectPts(1.5, 34.5, 14.0, 52.5));
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_cobalt_bathhouse_mosaic.png", rectPts(5.2, 47.0, 9.4, 52.5));
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_terracotta_kitchen_quarry.png", rectPts(9.4, 47.0, 14.0, 52.5));

  const wBoard2F = addWall(f2, "modular-suite/walls/harmony/wall_flemish_cream_crimson_brick.png", rectPts(1.5, 34.5, 14.0, 52.5), {
    closed: true,
    thickness: 0.34,
  });
  // Central L-corridor dividing Flats 2A (NW), 2B (NE), 2C (SW), and Shared Bath/Galley (SE)
  const wBoardH = addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 1.5, y: 41.2 },
    { x: 14.0, y: 41.2 },
  ], { thickness: 0.22 });
  const wBoardV = addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 7.8, y: 34.5 },
    { x: 7.8, y: 41.2 },
  ], { thickness: 0.22 });
  const wBoardS = addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 1.5, y: 47.0 },
    { x: 14.0, y: 47.0 },
  ], { thickness: 0.22 });
  const wBoardHall = addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 5.2, y: 41.2 },
    { x: 5.2, y: 52.5 },
  ], { thickness: 0.22 });
  addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 9.4, y: 47.0 },
    { x: 9.4, y: 52.5 },
  ], { thickness: 0.22 });

  // 2F Boardinghouse Portals
  addPortal(f2, "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png", "window", 4.6, 34.5, 2.0, 0, {
    wallId: wBoard2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png", "window", 10.9, 34.5, 2.0, 0, {
    wallId: wBoard2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_tenement_sash_lit.png", "window", 1.5, 38.0, 1.6, 90, {
    wallId: wBoard2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_tenement_sash_lit.png", "window", 14.0, 44.0, 1.6, 90, {
    wallId: wBoard2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_tenement_weathered_blue.png", "door", 3.4, 41.2, 1.1, 0, {
    wallId: wBoardH,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_tenement_peeling_green.png", "door", 10.5, 41.2, 1.1, 0, {
    wallId: wBoardH,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_tenement_weathered_blue.png", "door", 5.2, 44.0, 1.1, 90, {
    wallId: wBoardHall,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_tenement_peeling_green.png", "door", 7.2, 47.0, 1.05, 0, {
    wallId: wBoardS,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_tenement_weathered_blue.png", "door", 11.6, 47.0, 1.1, 0, {
    wallId: wBoardS,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 3.4, 47.0, 1.1, 0, {
    wallId: wBoardS,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 7.8, 37.8, 1.0, 90, {
    wallId: wBoardV,
    closed: true,
  });

  // Balcony overlooking Akademie-Allee + aligned stair at (3.2, 50.1)
  addObj(f2, "modular-suite/props/harmony_arch/facade_balcony_flowerbox_iron.png", 4.6, 33.9, 2.8, 1.0, { z: 26 });
  addObj(f2, "modular-suite/props/harmony_arch/facade_balcony_jugendstil_iron.png", 10.9, 33.9, 2.8, 1.0, { z: 26 });
  addObj(f2, "modular-suite/props/stairs_architectural/stair_tenement_switchback_wood.png", 3.2, 50.1, 2.4, 3.0, {
    z: 16,
  });
  // 2F Landing & Corridor (1.5..5.2, 41.2..47.0)
  addClc(f2, assetById, "clc_dorm_11_hallway_shoe_bench.png", 2.1, 44.1, 1.9, { rotDeg: 90, z: 19 });
  addClc(f2, assetById, "clc_dorm_16_hallway_mail_cubbies.png", 4.65, 42.3, 1.65, { rotDeg: -90, z: 19 });
  addClc(f2, assetById, "clc_dorm_05_muddy_boots_doormat.png", 3.4, 41.9, 1.15, { z: 14, shadow: false });

  // Flat 2A (NW: 1.5..7.8, 34.5..41.2) — "The Midnight Crammers"
  addClc(f2, assetById, "clc_dorm_06_patchwork_student_rug_col.png", 4.65, 38.4, 2.55, {
    recolor: COL_NAVY,
    z: 12,
    shadow: false,
  });
  addObj(f2, "modular-suite/props/hostel_living/hs_hostel_bunk_bed_colorable.png", 2.85, 36.1, 2.1, 1.4, {
    recolor: COL_NAVY,
    z: 19,
  });
  addClc(f2, assetById, "clc_dorm_01_cramming_desk_clutter.png", 4.75, 35.3, 1.85, { z: 20 });
  addClc(f2, assetById, "clc_dorm_19_crystal_nightstand.png", 7.1, 35.25, 0.85, { z: 19 });
  addObj(f2, "modular-suite/props/messy_apartment/apt_unmade_messy_bed.png", 6.4, 36.7, 1.7, 2.0, { z: 19 });
  addClc(f2, assetById, "clc_dorm_07_tea_kettle_hotplate.png", 2.35, 38.2, 1.25, { rotDeg: 90, z: 19 });
  addObj(f2, "modular-suite/props/messy_apartment/apt_messy_coffee_table.png", 4.65, 38.6, 1.8, 1.2, { z: 20 });
  addClc(f2, assetById, "clc_dorm_09_supper_boxes_bottles.png", 4.65, 38.6, 0.95, { z: 22 });
  addObj(f2, "modular-suite/props/sovereign_college/slc_strapped_textbooks.png", 5.2, 39.1, 0.7, 0.55, { z: 22 });
  addObj(f2, "modular-suite/props/messy_apartment/apt_dirty_laundry_pile.png", 2.45, 40.0, 1.05, 0.9, { z: 18 });
  addClc(f2, assetById, "clc_dorm_20_lecture_notes_scatter.png", 6.2, 39.8, 1.55, { z: 14, shadow: false });

  // Flat 2B (NE: 7.8..14.0, 34.5..41.2) — "The Rogue Artificer"
  addClc(f2, assetById, "clc_dorm_02_rumpled_bunk_col.png", 12.6, 36.3, 2.0, {
    rotDeg: 90,
    recolor: COL_TEAL,
    z: 19,
  });
  addClc(f2, assetById, "clc_dorm_17_windowsill_herb_trio.png", 10.9, 34.95, 1.45, { z: 20 });
  addObj(f2, "modular-suite/props/sovereign_college/slc_bare_alchemy_fume_desk.png", 9.6, 35.8, 2.1, 1.1, { z: 20 });
  addObj(f2, "modular-suite/props/messy_apartment/apt_tangled_aether_wires.png", 9.8, 37.5, 1.6, 1.2, {
    z: 16,
    shadow: false,
  });
  addClc(f2, assetById, "clc_dorm_14_contraband_potion_kit.png", 11.1, 38.7, 1.3, { z: 20 });
  addClc(f2, assetById, "clc_dorm_08_open_suitcase_robes.png", 9.0, 39.7, 1.5, { rotDeg: -10, z: 19 });
  addClc(f2, assetById, "clc_dorm_13_crate_plank_shelf.png", 13.35, 39.3, 2.0, { rotDeg: -90, z: 19 });

  // Flat 2C (Middle-East: 5.2..14.0, 41.2..47.0) — "The Duelist & Botanist Roommates"
  addClc(f2, assetById, "clc_dorm_06_patchwork_student_rug_col.png", 9.5, 44.3, 3.2, {
    recolor: COL_EMERALD,
    z: 12,
    shadow: false,
  });
  addObj(f2, "modular-suite/props/hostel_living/hs_hostel_bunk_bed_colorable.png", 12.2, 42.6, 2.2, 1.4, {
    recolor: COL_CRIMSON,
    z: 19,
  });
  addClc(f2, assetById, "clc_dorm_18_folded_camp_bedroll.png", 10.1, 42.1, 1.45, { z: 18 });
  addClc(f2, assetById, "clc_dorm_10_acoustic_lute_stand.png", 5.85, 42.2, 0.8, { z: 20 });
  addObj(f2, "modular-suite/props/sovereign_college/slc_student_desk_blotter.png", 7.4, 42.2, 1.7, 1.0, { z: 19 });
  addClc(f2, assetById, "clc_dorm_03_floor_cushion_study.png", 9.2, 44.4, 1.85, { z: 20 });
  addClc(f2, assetById, "clc_dorm_15_art_easel_palette.png", 6.45, 45.6, 1.3, { rotDeg: 18, z: 20 });
  addObj(f2, "modular-suite/props/sovereign_college/slc_potted_mandrake.png", 7.8, 46.0, 0.75, 0.75, { z: 20 });
  addClc(f2, assetById, "clc_dorm_04_wicker_laundry_hamper.png", 13.2, 44.3, 0.9, { z: 19 });
  addObj(f2, "modular-suite/props/hostel_living/hs_padlock_locker_bank.png", 12.4, 46.0, 2.0, 0.85, { z: 19 });

  // Shared Washroom (5.2..9.4, 47.0..52.5) & Shared Galley Kitchen (9.4..14.0, 47.0..52.5)
  addObj(f2, "modular-suite/props/hostel_living/hs_shared_wash_trough_mirrors.png", 7.3, 51.5, 2.4, 1.0, { z: 19 });
  addClc(f2, assetById, "clc_dorm_12_porcelain_washstand.png", 7.4, 47.9, 1.25, { z: 19 });
  addObj(f2, "modular-suite/props/messy_apartment/apt_toilet_wc_stall.png", 6.0, 48.9, 1.2, 1.4, { z: 19 });
  addObj(f2, "modular-suite/props/bedroom_home/home_copper_bathtub.png", 8.4, 49.4, 1.35, 1.85, { z: 19 });
  addObj(f2, "modular-suite/props/hostel_living/hs_shared_kitchen_galley.png", 11.7, 51.4, 3.2, 1.15, { z: 19 });
  addObj(f2, "modular-suite/props/messy_apartment/apt_dirty_dishes_sink.png", 10.6, 48.6, 1.4, 1.0, { z: 19 });
  addObj(f2, "modular-suite/props/messy_apartment/apt_overflowing_trash_bin.png", 13.1, 48.3, 0.75, 0.75, { z: 19 });

  addLight(f2, "Flat 2A Study Lamp", 4.6, 38.6, 5.5, "#FBBF24", 0.78, false);
  addLight(f2, "Flat 2B Aether Lamp", 10.0, 37.0, 5.5, "#38BDF8", 0.76, false);
  addLight(f2, "Flat 2C Parlor Lamp", 9.8, 44.2, 6.0, "#FBBF24", 0.8, false);
  addLight(f2, "Boardinghouse Galley Lamp", 11.6, 49.8, 4.8, "#F59E0B", 0.7, false);

  // =========================================================================
  // BLOCK 2 (SC-West: x 15.8..25.5, y 34.5..48.5 + Rear Hinterhof y 48.5..52.5)
  // West Bay: Silberblatt Arcane Antiquariat Bookshop (1F) / Bookbindery (2F)
  // East Bay: Vane's Clockwork Apothecary & Horology (1F) / Inventor's Loft (2F)
  // =========================================================================
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_dark_walnut_parquet.png", rectPts(15.8, 34.5, 20.7, 48.5));
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_emerald_parlor_checker.png", rectPts(20.7, 34.5, 25.5, 48.5));
  // Rear Hinterhof Courtyard
  addPolyFloor(f1, "modular-suite/terrain/garden_brick_patio.png", rectPts(15.8, 48.5, 25.5, 52.5));

  const wShop2 = addWall(f1, "modular-suite/walls/harmony/wall_berlin_ochre_stucco_brick.png", rectPts(15.8, 34.5, 25.5, 48.5), {
    closed: true,
    thickness: 0.32,
  });
  const wShopDiv1F = addWall(f1, "modular-suite/walls/harmony/wall_walnut_library_paneled.png", [
    { x: 20.7, y: 34.5 },
    { x: 20.7, y: 48.5 },
  ], { thickness: 0.24 });
  // Hinterhof brick yard fence with south service gate
  addWall(f1, "modular-suite/walls/wall_bakery_brick.png", [
    { x: 15.8, y: 48.5 },
    { x: 15.8, y: 52.5 },
    { x: 19.8, y: 52.5 },
  ], { closed: false, thickness: 0.22, blocksLight: false });
  addWall(f1, "modular-suite/walls/wall_bakery_brick.png", [
    { x: 21.6, y: 52.5 },
    { x: 25.5, y: 52.5 },
    { x: 25.5, y: 48.5 },
  ], { closed: false, thickness: 0.22, blocksLight: false });

  // Block 2 1F Portals
  addPortal(f1, "modular-suite/portals/harmony/door_shop_emerald_glass.png", "door", 18.2, 34.5, 1.45, 0, {
    wallId: wShop2,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_bay_parlor_marble.png", "window", 16.7, 34.5, 1.35, 0, {
    wallId: wShop2,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_shop_teal_parlor.png", "door", 23.1, 34.5, 1.45, 0, {
    wallId: wShop2,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_bay_apothecary_emerald.png", "window", 24.5, 34.5, 1.35, 0, {
    wallId: wShop2,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 18.4, 48.5, 1.15, 0, {
    wallId: wShop2,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 22.8, 48.5, 1.15, 0, {
    wallId: wShop2,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_secret_library_walnut.png", "door", 20.7, 45.2, 1.1, 90, {
    wallId: wShopDiv1F,
  });

  // Sidewalk Awnings, Signs & Penny-Book Bins
  addObj(f1, "modular-suite/props/bookshop_antiquariat/bk_bookshop_burgundy_awning.png", 18.2, 33.95, 4.4, 1.15, {
    z: 27,
  });
  addObj(f1, "modular-suite/props/boulevard_shops/bs_bookshop_awning_emerald.png", 23.1, 33.95, 4.4, 1.15, { z: 27 });
  addObj(f1, "modular-suite/props/harmony_arch/facade_sign_bookshop_emblem.png", 16.3, 34.05, 0.95, 0.85, { z: 28 });
  addObj(f1, "modular-suite/props/harmony_arch/facade_sign_apothecary_flask.png", 21.3, 34.05, 0.95, 0.85, { z: 28 });
  addObj(f1, "modular-suite/props/harmony_arch/facade_sign_clockmaker_gear.png", 25.0, 34.05, 0.95, 0.85, { z: 28 });
  addObj(f1, "modular-suite/props/bookshop_antiquariat/bk_sidewalk_book_bin_stall.png", 16.9, 33.6, 1.75, 0.85, {
    z: 20,
  });
  addObj(f1, "modular-suite/props/bookshop_antiquariat/bk_sidewalk_book_bin_stall.png", 19.6, 33.6, 1.75, 0.85, {
    z: 20,
  });

  // Silberblatt Arcane Bookshop 1F Interior (15.8..20.7, 34.5..48.5) — Pass 2 dense antiquarian bookshop!
  addClc(f1, assetById, "clc_book_09_reading_rug_col.png", 18.25, 37.8, 2.5, {
    recolor: COL_CRIMSON,
    z: 12,
    shadow: false,
  });
  addClc(f1, assetById, "clc_book_09_reading_rug_col.png", 18.25, 44.8, 2.3, {
    recolor: COL_NAVY,
    z: 12,
    shadow: false,
  });
  addClc(f1, assetById, "clc_book_01_shelf_brass_ladder.png", 16.3, 37.2, 2.6, { rotDeg: 90, z: 19 });
  addObj(f1, "modular-suite/props/bookshop_antiquariat/bk_mahogany_bookcase_packed.png", 16.35, 41.0, 2.7, 0.95, {
    rotDeg: 90,
    z: 19,
  });
  addClc(f1, assetById, "clc_book_07_scroll_cubby_rack.png", 16.3, 44.4, 1.9, { rotDeg: 90, z: 19 });
  addClc(f1, assetById, "clc_book_02_corner_folio_case.png", 16.65, 47.55, 1.45, { rotDeg: -90, z: 19 });
  addClc(f1, assetById, "clc_book_01_shelf_brass_ladder.png", 20.15, 37.2, 2.6, { rotDeg: -90, z: 19 });
  addObj(f1, "modular-suite/props/bookshop_antiquariat/bk_mahogany_bookcase_packed.png", 20.15, 41.2, 2.7, 0.95, {
    rotDeg: -90,
    z: 19,
  });
  addClc(f1, assetById, "clc_book_05_magnifying_folio_table.png", 18.25, 36.6, 1.8, { z: 20 });
  addClc(f1, assetById, "clc_book_06_grimoire_velvet_cushion.png", 18.25, 36.6, 0.75, { z: 22 });
  addClc(f1, assetById, "clc_book_14_penny_novel_crate.png", 19.35, 35.4, 1.05, { z: 19 });
  addClc(f1, assetById, "clc_book_04_rolling_book_cart.png", 18.25, 39.3, 1.45, { rotDeg: -8, z: 20 });
  addClc(f1, assetById, "clc_book_03_floor_tome_stack.png", 17.0, 39.8, 0.9, { z: 19 });
  addClc(f1, assetById, "clc_book_03_floor_tome_stack.png", 19.45, 43.3, 0.9, { z: 19 });
  addClc(f1, assetById, "clc_book_08_brass_register_counter.png", 18.25, 41.7, 2.1, { z: 20 });
  addClc(f1, assetById, "clc_book_20_tabby_cat_basket.png", 19.45, 40.6, 0.88, { z: 20 });
  addClc(f1, assetById, "clc_book_15_glass_domed_folio_plinth.png", 18.25, 44.8, 1.3, { z: 20 });
  addClc(f1, assetById, "clc_book_16_twin_globes_stand.png", 19.45, 46.8, 1.45, { z: 19 });
  addObj(f1, "modular-suite/props/tavern_guild/tv_iron_hinged_cellar_trapdoor.png", 17.2, 47.0, 1.3, 1.3, {
    z: 13,
    shadow: false,
  });

  // Vane's Clockwork Apothecary & Horology 1F Interior (20.7..25.5, 34.5..48.5) — Pass 2 dense apothecary!
  addClc(f1, assetById, "clc_apoth_04_mana_phial_shelf.png", 21.25, 36.8, 2.2, { rotDeg: 90, z: 19 });
  addClc(f1, assetById, "clc_apoth_19_leaded_glass_curio_case.png", 21.35, 40.2, 2.1, { rotDeg: 90, z: 19 });
  addClc(f1, assetById, "clc_apoth_01_herb_drawer_cabinet.png", 24.9, 37.4, 2.5, { rotDeg: -90, z: 19 });
  addClc(f1, assetById, "clc_apoth_09_clockwork_songbird_jar.png", 24.4, 35.4, 0.9, { z: 20 });
  addClc(f1, assetById, "clc_apoth_02_emerald_dispense_counter.png", 23.1, 39.5, 2.35, { z: 20 });
  addClc(f1, assetById, "clc_apoth_05_brass_balance_scale.png", 22.6, 39.4, 0.85, { z: 22 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_mana_flask_rack.png", 23.65, 39.4, 0.72, 0.55, { z: 22 });
  addClc(f1, assetById, "clc_apoth_08_regulator_wall_clock.png", 24.85, 40.9, 0.95, { rotDeg: -90, z: 20 });
  addClc(f1, assetById, "clc_apoth_11_dried_botanical_rack.png", 24.9, 43.3, 1.95, { rotDeg: -90, z: 19 });
  addClc(f1, assetById, "clc_apoth_06_horology_jeweler_bench.png", 22.1, 42.7, 2.0, { z: 20 });
  addClc(f1, assetById, "clc_apoth_07_pocketwatch_gear_tray.png", 22.25, 42.6, 0.8, { z: 22 });
  addClc(f1, assetById, "clc_apoth_10_mortar_herb_station.png", 21.9, 45.2, 1.5, { z: 20 });
  addClc(f1, assetById, "clc_apoth_20_luminous_reagent_spill.png", 23.35, 44.4, 1.05, { z: 14, shadow: false });
  // Aligned unstretched oak stairs up to 2F Bookbindery & Inventor's Loft at (24.1, 46.8)
  addObj(f1, "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png", 24.1, 46.8, 1.56, 2.41, {
    z: 16,
  });

  // Rear Hinterhof Courtyard props (15.8..25.5, 48.5..52.5)
  addObj(f1, "modular-suite/props/district_streets/str_backyard_clothesline.png", 18.2, 50.6, 3.2, 1.1, {
    rotDeg: -8,
    z: 22,
  });
  addObj(f1, "modular-suite/props/district_streets/str_backyard_coal_shed.png", 23.8, 50.8, 2.3, 1.8, { z: 19 });
  addObj(f1, "modular-suite/props/harmony_arch/str_planter_brick_roses.png", 16.8, 49.4, 1.35, 0.8, { z: 18 });
  addClc(f1, assetById, "clc_book_14_penny_novel_crate.png", 20.6, 49.3, 1.1, { rotDeg: 12, z: 19 });

  addLight(f1, "Silberblatt Bookshop Lamp", 18.2, 39.8, 6.2, "#FBBF24", 0.85, false);
  addLight(f1, "Apothecary Counter Glow", 23.1, 39.8, 6.0, "#34D399", 0.78, false);
  addLight(f1, "Hinterhof Yard Lantern", 20.6, 49.2, 4.8, "#F59E0B", 0.65, true);

  // BLOCK 2 — 2F: MASTER BOOKBINDERY GALLERY + CLOCKWORK INVENTOR'S LOFT
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_honey_oak_herringbone.png", rectPts(15.8, 34.5, 20.7, 48.5));
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_bleached_pine_workshop.png", rectPts(20.7, 34.5, 25.5, 48.5));
  const wShop2F = addWall(f2, "modular-suite/walls/harmony/wall_berlin_ochre_stucco_brick.png", rectPts(15.8, 34.5, 25.5, 48.5), {
    closed: true,
    thickness: 0.32,
  });
  const wShopDiv2F = addWall(f2, "modular-suite/walls/harmony/wall_walnut_library_paneled.png", [
    { x: 20.7, y: 34.5 },
    { x: 20.7, y: 48.5 },
  ], { thickness: 0.22 });
  addPortal(f2, "modular-suite/portals/harmony/win_flowerbox_lavender_blue.png", "window", 18.2, 34.5, 2.0, 0, {
    wallId: wShop2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_jugendstil_amber_teal.png", "window", 23.1, 34.5, 2.0, 0, {
    wallId: wShop2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_tenement_sash_lit.png", "window", 18.2, 48.5, 1.8, 0, {
    wallId: wShop2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_manor_carved_walnut.png", "door", 20.7, 41.5, 1.2, 90, {
    wallId: wShopDiv2F,
  });
  addObj(f2, "modular-suite/props/harmony_arch/facade_balcony_jugendstil_iron.png", 18.2, 33.9, 2.8, 1.0, { z: 26 });

  // 2F Bookbindery & Reading Gallery (West) — Pass 2 rich bindery craft studio!
  addClc(f2, assetById, "clc_book_09_reading_rug_col.png", 18.25, 45.2, 2.5, {
    recolor: COL_EMERALD,
    z: 12,
    shadow: false,
  });
  addClc(f2, assetById, "clc_book_10_parchment_twine_table.png", 17.5, 36.2, 1.8, { z: 20 });
  addClc(f2, assetById, "clc_book_18_leather_trim_bench.png", 19.95, 36.8, 1.95, { rotDeg: -90, z: 19 });
  addClc(f2, assetById, "clc_book_12_gold_leaf_emboss_press.png", 17.3, 39.2, 1.65, { z: 20 });
  addClc(f2, assetById, "clc_book_11_paper_cutter_guillotine.png", 19.35, 39.5, 1.65, { z: 20 });
  addClc(f2, assetById, "clc_book_13_signature_drying_rack.png", 16.35, 42.4, 2.1, { rotDeg: 90, z: 19 });
  addClc(f2, assetById, "clc_book_19_flatfile_map_cabinet.png", 19.7, 43.3, 1.9, { rotDeg: -90, z: 19 });
  addObj(f2, "modular-suite/props/bookshop_antiquariat/bk_tufted_reading_armchair_colorable.png", 18.1, 45.2, 1.4, 1.4, {
    rotDeg: 180,
    recolor: COL_EMERALD,
    z: 19,
  });
  addClc(f2, assetById, "clc_book_17_bankers_lamp_desk.png", 18.8, 47.2, 1.75, { z: 20 });
  addObj(f2, "modular-suite/props/harmony_arch/int_kachelofen_burgundy.png", 16.5, 47.0, 1.2, 1.2, { z: 20 });
  addObj(f2, "modular-suite/props/harmony_lighting/lgt_floor_tiffany_stained_lamp.png", 19.7, 45.4, 0.72, 0.72, {
    z: 21,
  });

  // 2F Clockwork-Alchemy Inventor's Loft (East) — Pass 2 packed magipunk workshop!
  addClc(f2, assetById, "clc_apoth_12_brass_turning_lathe.png", 21.45, 36.9, 2.35, { rotDeg: 90, z: 20 });
  addClc(f2, assetById, "clc_apoth_14_aether_capacitor_bank.png", 24.4, 36.1, 1.7, { z: 20 });
  addClc(f2, assetById, "clc_apoth_16_copper_coil_bench.png", 23.2, 38.4, 2.0, { z: 20 });
  addObj(f2, "modular-suite/props/clockwork_alchemy/ck_clockwork_spider_chassis.png", 23.2, 38.3, 0.88, 0.88, { z: 22 });
  addClc(f2, assetById, "clc_apoth_13_brass_gear_spring_bin.png", 24.5, 40.5, 1.35, { z: 19 });
  addClc(f2, assetById, "clc_apoth_15_blueprint_drafting_board.png", 22.8, 42.1, 2.05, { z: 20 });
  addClc(f2, assetById, "clc_apoth_17_mechanic_tool_chest.png", 21.6, 44.5, 1.3, { z: 19 });
  addClc(f2, assetById, "clc_apoth_18_clockwork_familiar_cradle.png", 21.8, 46.8, 1.35, { z: 20 });
  addObj(f2, "modular-suite/props/stairs_architectural/stair_parlor_oak_runner.png", 24.1, 46.8, 1.56, 2.41, {
    z: 16,
  });

  addLight(f2, "Bookbindery Tiffany Lamp", 18.6, 42.4, 5.8, "#FBBF24", 0.82, false);
  addLight(f2, "Clockwork Loft Tesla Glow", 23.8, 37.8, 5.8, "#38BDF8", 0.84, true);

  // =========================================================================
  // BLOCK 3 (SC-East: x 26.8..34.8, y 34.5..52.5)
  // "SCHOLARS' POCKET PARK & OUTDOOR CAFÉ SQUARE"
  // =========================================================================
  addPolyFloor(f1, "modular-suite/terrain/terrain_trimmed_park_lawn.png", rectPts(27.0, 35.0, 34.6, 51.8), {
    opacity: 0.97,
    softness: 0.1,
  });
  addPolyFloor(f1, "modular-suite/terrain/garden_gravel_walk.png", regularPoly(30.8, 43.2, 3.0, 3.4, 12), {
    opacity: 0.92,
    softness: 0.14,
  });
  addPath(f1, "modular-suite/paths/harmony/path_park_gravel_edged.png", [
    { x: 30.8, y: 34.4 },
    { x: 30.8, y: 53.5 },
  ], 1.75, { blocksScatter: false });
  addPath(f1, "modular-suite/paths/harmony/path_park_gravel_edged.png", [
    { x: 26.7, y: 43.2 },
    { x: 35.0, y: 43.2 },
  ], 1.45, { blocksScatter: false });

  // Pocket Park Hero Vignettes (Pass 2 full European University Square dressing — all 20 clc_park assets!)
  // Wrought-iron perimeter railings & ivy trellis arches framing north/south entries
  addClc(f1, assetById, "clc_park_12_iron_park_railing.png", 28.3, 35.0, 2.5, { z: 20 });
  addClc(f1, assetById, "clc_park_12_iron_park_railing.png", 33.3, 35.0, 2.5, { z: 20 });
  addClc(f1, assetById, "clc_park_12_iron_park_railing.png", 28.3, 51.9, 2.5, { z: 20 });
  addClc(f1, assetById, "clc_park_12_iron_park_railing.png", 33.3, 51.9, 2.5, { z: 20 });
  addClc(f1, assetById, "clc_park_12_iron_park_railing.png", 27.0, 38.4, 2.6, { rotDeg: 90, z: 20 });
  addClc(f1, assetById, "clc_park_12_iron_park_railing.png", 27.0, 47.6, 2.6, { rotDeg: 90, z: 20 });
  addClc(f1, assetById, "clc_park_10_ivy_trellis_arch.png", 30.8, 35.05, 2.2, { z: 24 });
  addClc(f1, assetById, "clc_park_10_ivy_trellis_arch.png", 30.8, 51.85, 2.2, { z: 24 });
  // Central Verdigris Octagonal Gazebo + Verdigris Drinking Fountain + Rose-Lavender Flowerbeds
  addClc(f1, assetById, "clc_park_01_verdigris_gazebo.png", 30.8, 43.2, 3.3, { z: 23 });
  addClc(f1, assetById, "clc_park_08_iron_drinking_fountain.png", 30.8, 37.8, 1.1, { z: 20 });
  addClc(f1, assetById, "clc_park_04_rose_lavender_bed.png", 28.5, 36.7, 1.75, { z: 18 });
  addClc(f1, assetById, "clc_park_04_rose_lavender_bed.png", 33.1, 49.4, 1.75, { z: 18 });
  // Concrete Chess Tables, Curved Park Benches, Sketch Easel, Espresso Cart & Picnic Quilt
  addClc(f1, assetById, "clc_park_05_concrete_chess_table.png", 28.4, 39.7, 1.65, { z: 19 });
  addClc(f1, assetById, "clc_park_05_concrete_chess_table.png", 33.0, 46.6, 1.65, { z: 19 });
  addClc(f1, assetById, "clc_park_03_curved_park_bench.png", 28.3, 43.2, 1.85, { rotDeg: 90, z: 19 });
  addClc(f1, assetById, "clc_park_11_bench_broadsheet.png", 33.3, 43.2, 1.85, { rotDeg: -90, z: 19 });
  addClc(f1, assetById, "clc_park_15_espresso_pastry_cart.png", 33.1, 36.8, 1.85, { rotDeg: -10, z: 20 });
  addClc(f1, assetById, "clc_park_09_outdoor_sketch_easel.png", 33.1, 40.3, 1.2, { rotDeg: -24, z: 20 });
  addClc(f1, assetById, "clc_park_18_scholar_picnic_quilt.png", 28.7, 47.6, 2.05, {
    rotDeg: 14,
    z: 15,
    shadow: false,
  });
  addClc(f1, assetById, "clc_park_19_park_bin_dog_bowl.png", 29.6, 36.0, 0.9, { z: 19 });
  addClc(f1, assetById, "clc_park_13_stepping_stones_decal.png", 28.6, 45.4, 1.75, { z: 11, shadow: false });
  addClc(f1, assetById, "clc_park_20_autumn_leaf_drift.png", 32.8, 44.8, 1.9, { rotDeg: 25, z: 12, shadow: false });
  addClc(f1, assetById, "clc_park_17_circular_tree_bench.png", 28.2, 50.4, 2.0, { z: 19 });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_autumn_maple_red.png", 28.2, 50.4, 2.9, 2.9, {
    rotDeg: 45,
    z: 28,
  });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_golden_birch.png", 33.5, 50.4, 2.7, 2.7, {
    rotDeg: 130,
    z: 28,
  });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 29.3, 41.2, 0.85, 0.85, { z: 22 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 32.3, 45.2, 0.85, 0.85, { z: 22 });
  addLight(f1, "Scholars Park Gazebo Warm Glow", 30.8, 43.2, 6.8, "#FDE68A", 0.84, false);
  addLight(f1, "Scholars Park Lantern N", 29.3, 41.2, 5.6, "#FDE68A", 0.72, false);
  addLight(f1, "Scholars Park Lantern S", 32.3, 45.2, 5.6, "#FDE68A", 0.72, false);

  // =========================================================================
  // BLOCK 4 (SE: x 36.2..46.8, y 34.5..52.5)
  // 1F North: "The Gilded Scone" Café-Bakery & Cryo-Parlor
  // 1F South: Collegiate Post & Municipal Watch Substation
  // 2F: Student Broadsheet Printshop (N) & Watch Captain's Lookout Office (S)
  // =========================================================================
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_jugendstil_hex_mosaic.png", rectPts(36.2, 34.5, 42.6, 43.2));
  addPolyFloor(f1, "modular-suite/terrain/bakery_terracotta_tile.png", rectPts(42.6, 34.5, 46.8, 43.2));
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_victorian_foyer_encaustic.png", rectPts(36.2, 43.2, 41.8, 52.5));
  addPolyFloor(f1, "modular-suite/terrain/harmony/flr_dark_slate_hall_slabs.png", rectPts(41.8, 43.2, 46.8, 52.5));

  const wBlock4 = addWall(f1, "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png", rectPts(36.2, 34.5, 46.8, 52.5), {
    closed: true,
    thickness: 0.34,
  });
  addWall(f1, "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png", [
    { x: 36.2, y: 43.2 },
    { x: 46.8, y: 43.2 },
  ], { thickness: 0.28 });
  const wCafeKit = addWall(f1, "modular-suite/walls/wall_bakery_brick.png", [
    { x: 42.6, y: 34.5 },
    { x: 42.6, y: 43.2 },
  ], { thickness: 0.22 });
  const wWatchCell = addWall(f1, "modular-suite/walls/wall_industrial_iron.png", [
    { x: 41.8, y: 43.2 },
    { x: 41.8, y: 48.2 },
    { x: 46.8, y: 48.2 },
  ], { closed: false, thickness: 0.22, blocksLight: false });

  // Block 4 1F Portals
  addPortal(f1, "modular-suite/portals/harmony/door_bakery_warm_oak_glass.png", "door", 39.4, 34.5, 1.6, 0, {
    wallId: wBlock4,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_bay_bakery_warm.png", "window", 44.6, 34.5, 2.2, 0, {
    wallId: wBlock4,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_cafe_burgundy_french.png", "door", 36.2, 39.0, 1.5, 90, {
    wallId: wBlock4,
  });
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 42.6, 39.8, 1.2, 90, {
    wallId: wCafeKit,
  });
  // Watch / Post entrances (West facing Park + South)
  addPortal(f1, "modular-suite/portals/harmony/door_grunderzeit_double_glass.png", "door", 36.2, 47.6, 1.65, 90, {
    wallId: wBlock4,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_jugendstil_amber_teal.png", "window", 36.2, 50.6, 1.6, 90, {
    wallId: wBlock4,
  });
  addPortal(f1, "modular-suite/portals/harmony/win_prison_barred_iron.png", "window", 46.8, 45.8, 1.5, 90, {
    wallId: wBlock4,
  });
  addPortal(f1, "modular-suite/portals/portal_prison_grate.png", "door", 41.8, 45.8, 1.25, 90, {
    wallId: wWatchCell,
    blocksLight: false,
  });

  // Café Awnings, Signs & Outdoor Bistro Terrace spilling toward Pocket Park
  addObj(f1, "modular-suite/props/ice_cream_train/ic_striped_parlor_awning.png", 39.4, 33.95, 4.6, 1.15, { z: 27 });
  addObj(f1, "modular-suite/props/harmony_arch/facade_sign_bakery_pretzel.png", 42.3, 34.05, 0.95, 0.85, { z: 28 });
  addObj(f1, "modular-suite/props/harmony_arch/facade_sign_gelato_cone.png", 36.9, 34.05, 0.95, 0.85, { z: 28 });
  addObj(f1, "modular-suite/props/post_housing/ph_postal_awning_prussian_gold.png", 35.65, 47.6, 3.6, 1.1, {
    rotDeg: -90,
    z: 27,
  });
  addObj(f1, "modular-suite/props/harmony_arch/facade_sign_post_office.png", 35.75, 45.2, 0.95, 0.85, {
    rotDeg: -90,
    z: 28,
  });
  addObj(f1, "modular-suite/props/harmony_arch/facade_sign_sovereign_crown.png", 35.75, 49.8, 0.95, 0.85, {
    rotDeg: -90,
    z: 28,
  });

  // Outdoor Café Glass Windbreaks, Striped Umbrellas, Bistro Tables & Potted Citrus Trees along park edge!
  addObj(f1, "modular-suite/props/harmony_arch/str_cafe_glass_windbreak.png", 34.65, 37.0, 1.8, 0.45, {
    rotDeg: 90,
    z: 19,
  });
  addClc(f1, assetById, "clc_park_14_potted_citrus_tree.png", 35.0, 35.3, 0.95, { z: 20 });
  addClc(f1, assetById, "clc_park_14_potted_citrus_tree.png", 35.0, 42.4, 0.95, { z: 20 });
  addClc(f1, assetById, "clc_park_06_bistro_coffee_table.png", 35.3, 36.6, 1.15, { z: 19 });
  addClc(f1, assetById, "clc_park_07_cafe_umbrella_col.png", 35.3, 36.6, 1.7, { recolor: COL_CRIMSON, z: 26 });
  addClc(f1, assetById, "clc_park_06_bistro_coffee_table.png", 35.3, 41.1, 1.15, { z: 19 });
  addClc(f1, assetById, "clc_park_07_cafe_umbrella_col.png", 35.3, 41.1, 1.7, { recolor: COL_TEAL, z: 26 });

  // 1F Café-Bakery & Cryo-Parlor Interior (36.2..46.8, 34.5..43.2) — Pass 2 bespoke pastry vitrine, espresso & cryo bar!
  addClc(f1, assetById, "clc_civic_02_brass_espresso_counter.png", 39.4, 35.3, 2.15, { z: 20 });
  addClc(f1, assetById, "clc_civic_01_marble_pastry_vitrine.png", 41.4, 37.5, 2.55, { rotDeg: 90, z: 20 });
  addClc(f1, assetById, "clc_civic_05_cryo_gelato_bar.png", 41.4, 41.0, 2.15, { rotDeg: 90, z: 20 });
  addObj(f1, "modular-suite/props/ice_cream_train/ic_cryo_aether_churner.png", 41.8, 35.4, 1.1, 1.1, { z: 20 });
  addClc(f1, assetById, "clc_park_06_bistro_coffee_table.png", 37.8, 36.5, 1.35, { z: 19 });
  addClc(f1, assetById, "clc_civic_03_tiered_scone_stand.png", 37.8, 38.6, 0.9, { z: 20 });
  addClc(f1, assetById, "clc_park_06_bistro_coffee_table.png", 37.8, 41.3, 1.35, { z: 19 });
  addObj(f1, "modular-suite/props/ice_cream_train/ic_parlor_bistro_sundae_table.png", 39.8, 41.4, 1.35, 1.35, { z: 19 });
  // Bakery Kitchen (42.6..46.8)
  addObj(f1, "modular-suite/props/bakery/bak_brick_bread_oven.png", 45.4, 36.4, 2.0, 1.9, { rotDeg: -90, z: 20 });
  addClc(f1, assetById, "clc_civic_04_baker_cooling_rack.png", 43.4, 36.9, 2.0, { rotDeg: 90, z: 19 });
  addObj(f1, "modular-suite/props/bakery/bak_bare_baker_table.png", 44.6, 39.8, 2.2, 1.2, { z: 19 });
  addObj(f1, "modular-suite/props/bakery/bak_croissant_tray.png", 44.2, 39.7, 0.72, 0.55, { z: 21 });
  addObj(f1, "modular-suite/props/bakery/bak_cinnamon_rolls_tray.png", 45.1, 39.9, 0.72, 0.55, { z: 21 });
  addObj(f1, "modular-suite/props/bakery/bak_flour_sack.png", 43.4, 42.1, 0.85, 0.85, { z: 18 });
  addObj(f1, "modular-suite/props/bakery/bak_baguette_basket.png", 45.8, 42.0, 0.85, 0.85, { z: 18 });

  // 1F Municipal Watch & Collegiate Post Substation (36.2..46.8, 43.2..52.5)
  addClc(f1, assetById, "clc_civic_19_mail_pigeonhole_cabinet.png", 38.8, 43.8, 2.55, { z: 19 });
  addClc(f1, assetById, "clc_civic_18_parcel_weighing_desk.png", 39.6, 45.4, 2.15, { z: 20 });
  addObj(f1, "modular-suite/props/post_housing/ph_mail_sack_canvas_cart.png", 37.4, 45.4, 1.15, 0.9, { z: 19 });
  addClc(f1, assetById, "clc_civic_14_watch_roster_table.png", 39.4, 49.4, 2.0, { z: 20 });
  addObj(f1, "modular-suite/props/watchtower_garrison/wt_wanted_curfew_board.png", 37.0, 49.2, 1.35, 0.6, {
    rotDeg: 90,
    z: 20,
  });
  addClc(f1, assetById, "clc_civic_15_telegraph_patchboard.png", 38.4, 51.8, 1.85, { z: 20 });
  addClc(f1, assetById, "clc_civic_17_watch_helmet_rack.png", 41.2, 51.8, 1.9, { z: 19 });
  addClc(f1, assetById, "clc_civic_13_contraband_steel_cage.png", 43.1, 49.6, 1.45, { z: 19 });
  // Holding Cell (41.8..46.8, 43.2..48.2) + Aligned Unstretched Iron Stairwell at (45.2, 50.8)
  addClc(f1, assetById, "clc_sewer_19_holding_cell_cot.png", 45.0, 44.5, 1.9, { z: 19 });
  addObj(f1, "modular-suite/props/watchtower_garrison/wt_iron_pump_hatch_padlocked.png", 43.4, 46.6, 1.15, 1.15, {
    z: 14,
    shadow: false,
  });
  addObj(f1, "modular-suite/props/stairs_architectural/stair_magipunk_iron_catwalk.png", 45.2, 50.8, 1.6, 2.56, {
    z: 16,
  });

  addLight(f1, "Gilded Scone Café Warm Glow", 39.2, 38.8, 6.4, "#FDE68A", 0.88, false);
  addLight(f1, "Bakery Bread Oven Hearth", 45.0, 36.8, 5.2, "#FB923C", 0.85, true);
  addLight(f1, "Post & Watch Duty Lamp", 39.4, 48.2, 6.2, "#FBBF24", 0.82, false);
  addLight(f1, "Aether Telegraph Indicator", 38.4, 51.4, 3.6, "#38BDF8", 0.72, false);

  // BLOCK 4 — 2F: STUDENT BROADSHEET PRINTSHOP (N) + WATCH CAPTAIN'S LOOKOUT OFFICE (S)
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_bleached_pine_workshop.png", rectPts(36.2, 34.5, 46.8, 43.2));
  addPolyFloor(f2, "modular-suite/terrain/harmony/flr_dark_walnut_parquet.png", rectPts(36.2, 43.2, 46.8, 52.5));
  const wBlock4_2F = addWall(f2, "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png", rectPts(36.2, 34.5, 46.8, 52.5), {
    closed: true,
    thickness: 0.34,
  });
  const wBlock4Div2F = addWall(f2, "modular-suite/walls/harmony/wall_oak_wainscot_parlor.png", [
    { x: 36.2, y: 43.2 },
    { x: 46.8, y: 43.2 },
  ], { thickness: 0.24 });
  addPortal(f2, "modular-suite/portals/harmony/win_factory_multipane_iron.png", "window", 41.5, 34.5, 2.6, 0, {
    wallId: wBlock4_2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_jugendstil_amber_teal.png", "window", 36.2, 38.8, 1.8, 90, {
    wallId: wBlock4_2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_jugendstil_amber_teal.png", "window", 36.2, 47.8, 1.8, 90, {
    wallId: wBlock4_2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/win_tenement_sash_lit.png", "window", 46.8, 47.8, 1.8, 90, {
    wallId: wBlock4_2F,
  });
  addPortal(f2, "modular-suite/portals/harmony/door_grunderzeit_mahogany.png", "door", 43.2, 43.2, 1.25, 0, {
    wallId: wBlock4Div2F,
  });

  // 2F North: "The Sovereign Broadsheet" Student Press & Typesetting Studio — Pass 2 bespoke printshop!
  addClc(f2, assetById, "clc_civic_06_cylinder_printing_press.png", 39.8, 37.3, 2.85, { z: 20 });
  addClc(f2, assetById, "clc_civic_10_ink_brayer_cart.png", 37.3, 36.4, 1.5, { z: 19 });
  addClc(f2, assetById, "clc_civic_07_letterpress_type_case.png", 44.3, 36.6, 2.05, { z: 20 });
  addClc(f2, assetById, "clc_civic_08_broadsheet_drying_line.png", 42.4, 39.3, 2.8, { z: 25, shadow: false });
  addClc(f2, assetById, "clc_civic_11_editor_keycaster_desk.png", 40.3, 41.4, 2.0, { z: 20 });
  addClc(f2, assetById, "clc_civic_09_bundled_newspapers.png", 37.4, 41.6, 1.45, { z: 19 });
  addClc(f2, assetById, "clc_civic_09_bundled_newspapers.png", 45.4, 41.6, 1.35, { rotDeg: 18, z: 19 });
  addObj(f2, "modular-suite/props/school_courtroom/sch_slate_chalkboard.png", 40.0, 35.0, 2.4, 0.55, { z: 19 });
  addObj(f2, "modular-suite/props/post_housing/ph_mail_sorting_table_bins.png", 44.8, 39.8, 2.0, 1.1, { z: 19 });

  // 2F South: Watch Captain's Tactical Lookout & Garrison Quarters — Pass 2 dense tactical command!
  addClc(f2, assetById, "clc_civic_16_watch_briefing_table.png", 40.2, 47.4, 2.6, { z: 20 });
  addClc(f2, assetById, "clc_civic_12_evidence_locker_bank.png", 36.85, 47.0, 2.6, { rotDeg: 90, z: 19 });
  addClc(f2, assetById, "clc_civic_15_telegraph_patchboard.png", 38.4, 43.9, 1.8, { z: 19 });
  addClc(f2, assetById, "clc_civic_20_watch_ledger_safe.png", 37.35, 51.3, 1.25, { z: 20 });
  addObj(f2, "modular-suite/props/watchtower_garrison/wt_speaking_tube_pipe.png", 37.0, 49.4, 0.75, 0.75, { z: 20 });
  addObj(f2, "modular-suite/props/watchtower_garrison/wt_garrison_bunk_cot.png", 44.6, 45.2, 2.0, 1.15, { z: 19 });
  addClc(f2, assetById, "clc_civic_17_watch_helmet_rack.png", 41.6, 51.8, 1.9, { z: 19 });
  addObj(f2, "modular-suite/props/stairs_architectural/stair_magipunk_iron_catwalk.png", 45.2, 50.8, 1.6, 2.56, {
    z: 16,
  });

  addLight(f2, "Student Press Lamp W", 39.8, 38.0, 6.2, "#FDE68A", 0.84, false);
  addLight(f2, "Student Press Lamp E", 44.2, 39.6, 5.2, "#FBBF24", 0.72, false);
  addLight(f2, "Watch Captain Map Table Lamp", 40.2, 47.4, 6.4, "#FBBF24", 0.84, false);

  // =========================================================================
  // SOUTH HALF CITY QUARTER ROOFS (+28ft)
  // =========================================================================
  // Block 1 (SW Tavern & Boardinghouse): Burgundy Diamond Slate Gable
  fRoof.roofs.push({
    id: uid("roof"),
    style: "gable",
    assetId: "modular-suite/terrain/harmony/roof_burgundy_diamond_slate.png",
    points: [
      { x: 7.75, y: 34.1 },
      { x: 7.75, y: 52.9 },
    ],
    widthCells: 13.3,
    overhangCells: 0.45,
    sunAngleDeg: 315,
    slopeShade: 0.72,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.24,
    eaveTrim: true,
    dropShadow: 0.68,
    shadowDistanceCells: 0.9,
    textureScale: 1.0,
    weathering: 0.28,
    opacity: 0.98,
  });
  addClc(fRoof, assetById, "clc_roof_01_brick_chimney_triple.png", 11.4, 46.2, 1.9, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_01_brick_chimney_triple.png", 7.1, 51.1, 1.75, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 12.2, 37.8, 1.75, { rotDeg: 90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 12.2, 43.2, 1.75, { rotDeg: 90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 3.3, 39.2, 1.75, { rotDeg: -90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 3.3, 46.6, 1.75, { rotDeg: -90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_13_dormer_clothesline.png", 3.6, 42.9, 2.8, { rotDeg: 90, z: 32 });
  addClc(fRoof, assetById, "clc_roof_14_terracotta_chimney_pots.png", 5.2, 36.2, 1.45, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_18_slate_repair_ladder.png", 5.4, 49.0, 2.25, { rotDeg: -18, z: 31 });
  addClc(fRoof, assetById, "clc_roof_17_moss_soot_ridge_decal.png", 7.75, 41.2, 2.4, {
    rotDeg: 90,
    z: 29,
    shadow: false,
    opacity: 0.85,
  });
  // Rooftop Iron Catwalk Bridge spanning Bookbinder's Alley between Boardinghouse & Bookshop!
  addClc(fRoof, assetById, "clc_roof_06_iron_catwalk_bridge.png", 14.9, 39.5, 3.25, { z: 33 });

  // Block 2 (SC-West Twin Rowhouses): Emerald Fishscale + Warm Aged Copper
  fRoof.roofs.push({
    id: uid("roof"),
    style: "gable",
    assetId: "modular-suite/terrain/harmony/roof_emerald_fishscale_tile.png",
    points: [
      { x: 18.25, y: 34.2 },
      { x: 18.25, y: 48.8 },
    ],
    widthCells: 5.5,
    overhangCells: 0.35,
    sunAngleDeg: 315,
    slopeShade: 0.7,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.2,
    eaveTrim: true,
    dropShadow: 0.62,
    shadowDistanceCells: 0.8,
    textureScale: 0.95,
    weathering: 0.24,
    opacity: 0.98,
  });
  fRoof.roofs.push({
    id: uid("roof"),
    style: "gable",
    assetId: "modular-suite/terrain/harmony/roof_warm_aged_copper.png",
    points: [
      { x: 23.1, y: 34.2 },
      { x: 23.1, y: 48.8 },
    ],
    widthCells: 5.4,
    overhangCells: 0.35,
    sunAngleDeg: 315,
    slopeShade: 0.7,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.2,
    eaveTrim: true,
    dropShadow: 0.62,
    shadowDistanceCells: 0.8,
    textureScale: 0.95,
    weathering: 0.28,
    opacity: 0.98,
  });
  addClc(fRoof, assetById, "clc_roof_06_iron_catwalk_bridge.png", 20.7, 42.4, 3.2, { z: 33 });
  addClc(fRoof, assetById, "clc_roof_05_iron_skylight_hatch.png", 23.1, 38.4, 2.05, { z: 32 });
  addClc(fRoof, assetById, "clc_roof_01_brick_chimney_triple.png", 17.0, 46.6, 1.6, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_19_parapet_herb_boxes.png", 18.25, 35.0, 2.0, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_19_parapet_herb_boxes.png", 23.1, 35.0, 2.0, { z: 31 });

  // Block 4 (SE Café-Bakery & Watch Substation): Charcoal Berlin Mansard + Watch Searchlight Turret!
  fRoof.roofs.push({
    id: uid("roof"),
    style: "gable",
    assetId: "modular-suite/terrain/harmony/roof_berlin_charcoal_mansard.png",
    points: [
      { x: 41.5, y: 34.1 },
      { x: 41.5, y: 52.9 },
    ],
    widthCells: 11.4,
    overhangCells: 0.45,
    sunAngleDeg: 315,
    slopeShade: 0.74,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.24,
    eaveTrim: true,
    dropShadow: 0.7,
    shadowDistanceCells: 0.95,
    textureScale: 1.0,
    weathering: 0.26,
    opacity: 0.98,
  });
  addClc(fRoof, assetById, "clc_roof_16_armored_searchlight.png", 38.2, 47.6, 2.35, { rotDeg: -40, z: 33 });
  addClc(fRoof, assetById, "clc_roof_15_copper_water_tower.png", 44.4, 38.0, 2.4, { z: 32 });
  addClc(fRoof, assetById, "clc_roof_10_aether_telegraph_mast.png", 44.4, 49.4, 1.95, { z: 33 });
  addClc(fRoof, assetById, "clc_roof_01_brick_chimney_triple.png", 45.0, 35.8, 1.8, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_07_duckboard_walkway.png", 41.4, 48.4, 2.8, { z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 37.3, 38.2, 1.75, { rotDeg: -90, z: 31 });
  addClc(fRoof, assetById, "clc_roof_03_lit_mansard_dormer.png", 37.3, 42.2, 1.75, { rotDeg: -90, z: 31 });

  // City Roof Lighting + Watch Searchlight Sweeping Akademie-Allee + Warm Dormers!
  addLight(fRoof, "Watch Rooftop Aether Searchlight", 38.2, 47.6, 17.5, "#7DD3FC", 0.92, false, 36, -128);
  addLight(fRoof, "Boardinghouse Dormer Glow", 12.2, 40.5, 7.5, "#FBBF24", 0.68, false);
  addLight(fRoof, "Clockwork Skylight Glow", 23.1, 38.4, 7.0, "#38BDF8", 0.72, false);
  addLight(fRoof, "Telegraph Mast Beacon", 44.4, 49.4, 6.2, "#38BDF8", 0.76, false);
  addLight(fRoof, "City Roof Moonlight SW", 7.8, 43.5, 15.0, "#93C5FD", 0.52, false);
  addLight(fRoof, "City Roof Moonlight SE", 21.0, 42.0, 14.0, "#93C5FD", 0.5, false);
}

// =============================================================================
// PART D: SUBTERRANEAN B1 (-12ft) — LEY-TAP VAULT, MUNICIPAL SEWERS & CELLARS
// =============================================================================
function buildSubterraneanLeySewers(fB1: FloorData, assetById: Map<string, VaultAsset>): void {
  // Deep subterranean bedrock void
  addPolyFloor(fB1, "modular-suite/terrain/underdark_shale.png", rectPts(0, 0, 48, 54), {
    opacity: 1,
    softness: 0,
  });

  // 1. Campus Obelisk Forbidden Ley-Tap Vault (x: 20.5..27.9, y: 10.0..17.0) + South Siphon Tunnel (x: 22.8..26.0, y: 17.0..28.2)
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_mossy_crypt_tomb_slabs.png", rectPts(20.5, 10.0, 27.9, 17.0));
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(22.8, 16.8, 26.0, 28.4));
  // Connecting east ley-tunnel from Obelisk Vault to Wizard Tower Aether Core
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(27.7, 12.2, 36.2, 14.8));
  // Connecting west steam-maintenance tunnel from West Boiler Cellar to Obelisk Vault (100% B1 connectivity!)
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(13.0, 9.7, 20.7, 11.7));

  // 2. Wizard Tower Sub-Cellar Aether Core (cx: 40.5, cy: 13.5, r: 4.8)
  const towerCoreB1 = regularPoly(40.5, 13.5, 4.8, 4.8, 20);
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_brass_engine_deck.png", towerCoreB1);

  // 3. West Wing Boiler & Archival Cellar (x: 2.0..13.2, y: 2.0..11.5)
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(2.0, 2.0, 13.2, 11.5));

  // 4. Akademie-Allee Municipal Brick Sewer Canal (x: 0.6..47.4, y: 27.8..33.0)
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(0.6, 27.8, 47.4, 33.0));
  addPolyFloor(fB1, "modular-suite/terrain/water_murky_swamp_bayou.png", rectPts(0.6, 29.1, 47.4, 31.7), {
    opacity: 0.94,
    softness: 0.08,
  });

  // 5. South Connected Cellars & Smuggler Culverts
  // Copper Alembic Ale & Smuggler Cellar (1.5..14.0, 45.5..52.5) + tunnel north to sewer (7.0..9.2, 32.8..45.8)
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(1.5, 45.5, 14.0, 52.5));
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_mossy_crypt_tomb_slabs.png", rectPts(7.0, 32.8, 9.2, 45.8));
  // Silberblatt Hidden Relic Vault (15.8..22.5, 42.0..48.5) + culvert to sewer (18.0..20.2, 32.8..42.2)
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_mossy_crypt_tomb_slabs.png", rectPts(15.8, 42.0, 22.5, 48.5));
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(18.0, 32.8, 20.2, 42.2));
  // Watch Evidence & Holding Cellar (36.2..46.8, 44.5..52.5) + barred drainage culvert to sewer (42.4..44.4, 32.8..44.8)
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(36.2, 44.5, 46.8, 52.5));
  addPolyFloor(fB1, "modular-suite/terrain/harmony/flr_damp_basement_concrete.png", rectPts(42.4, 32.8, 44.4, 44.8));

  // Subterranean Sewer Current & Siphoned Cyan Ley-Conduit Pipeline!
  addPath(fB1, "modular-suite/paths/water_river_current_rapids.png", [
    { x: 0.6, y: 30.4 },
    { x: 47.4, y: 30.4 },
  ], 1.8, { opacity: 0.52, blocksScatter: false });
  addPath(fB1, "paths/aether_power_conduit.png", [
    { x: 40.5, y: 13.5 },
    { x: 24.2, y: 13.2 },
    { x: 24.4, y: 29.0 },
    { x: 19.1, y: 29.0 },
    { x: 19.1, y: 44.6 },
  ], 0.45, { opacity: 0.88, blocksScatter: false });

  // B1 Masonry Walls (with open west steam-tunnel junction at x=20.5, y=9.7..11.7!)
  const wVaultB1 = addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 22.8, y: 17.0 },
    { x: 20.5, y: 17.0 },
    { x: 20.5, y: 11.7 },
  ], { closed: false, thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 20.5, y: 9.7 },
    { x: 27.9, y: 9.7 },
    { x: 27.9, y: 12.2 },
  ], { closed: false, thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 13.2, y: 9.7 },
    { x: 20.5, y: 9.7 },
  ], { closed: false, thickness: 0.32 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 13.2, y: 11.7 },
    { x: 20.5, y: 11.7 },
  ], { closed: false, thickness: 0.32 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 27.9, y: 14.8 },
    { x: 27.9, y: 17.0 },
    { x: 26.0, y: 17.0 },
    { x: 26.0, y: 27.8 },
  ], { closed: false, thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 22.8, y: 17.0 },
    { x: 22.8, y: 27.8 },
  ], { closed: false, thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 27.9, y: 12.2 },
    { x: 35.9, y: 12.2 },
  ], { closed: false, thickness: 0.34 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 27.9, y: 14.8 },
    { x: 35.9, y: 14.8 },
  ], { closed: false, thickness: 0.34 });

  // Tower Sub-Core circular shell + Connected Boiler Cellar shell
  const wCoreB1 = addWall(fB1, "modular-suite/walls/harmony/wall_sovereign_obsidian_brass.png", towerCoreB1, {
    closed: true,
    thickness: 0.38,
  });
  addPortal(fB1, "modular-suite/portals/harmony/door_magipunk_aether_iris.png", "door", 35.75, 13.5, 1.6, 90, {
    wallId: wCoreB1,
  });
  const wBoilerB1 = addWall(fB1, "modular-suite/walls/wall_cellar_brick.png", rectPts(2.0, 2.0, 13.2, 11.5), {
    closed: true,
    thickness: 0.34,
  });
  addPortal(fB1, "modular-suite/portals/harmony/door_magipunk_aether_iris.png", "door", 13.2, 10.65, 1.35, 90, {
    wallId: wBoilerB1,
  });

  // Main Sewer North & South retaining walls with tunnel openings
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 0.6, y: 27.8 },
    { x: 22.8, y: 27.8 },
  ], { thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 26.0, y: 27.8 },
    { x: 47.4, y: 27.8 },
  ], { thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 0.6, y: 33.0 },
    { x: 7.0, y: 33.0 },
  ], { thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 9.2, y: 33.0 },
    { x: 18.0, y: 33.0 },
  ], { thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 20.2, y: 33.0 },
    { x: 42.4, y: 33.0 },
  ], { thickness: 0.36 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 44.4, y: 33.0 },
    { x: 47.4, y: 33.0 },
  ], { thickness: 0.36 });

  // South Cellar Shells + Secret Doors & Barred Grates
  const wAleCellar = addWall(fB1, "modular-suite/walls/wall_cellar_brick.png", rectPts(1.5, 45.5, 14.0, 52.5), {
    closed: true,
    thickness: 0.34,
  });
  addPortal(fB1, "modular-suite/portals/harmony/door_secret_stone_pivot.png", "door", 8.1, 45.5, 1.4, 0, {
    wallId: wAleCellar,
  });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 7.0, y: 33.0 },
    { x: 7.0, y: 45.5 },
  ], { thickness: 0.3 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 9.2, y: 33.0 },
    { x: 9.2, y: 45.5 },
  ], { thickness: 0.3 });

  const wRelicVault = addWall(fB1, "modular-suite/walls/wall_cellar_brick.png", rectPts(15.8, 42.0, 22.5, 48.5), {
    closed: true,
    thickness: 0.34,
  });
  addPortal(fB1, "modular-suite/portals/harmony/door_magipunk_violet_vault.png", "door", 19.1, 42.0, 1.45, 0, {
    wallId: wRelicVault,
  });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 18.0, y: 33.0 },
    { x: 18.0, y: 42.0 },
  ], { thickness: 0.3 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 20.2, y: 33.0 },
    { x: 20.2, y: 42.0 },
  ], { thickness: 0.3 });

  const wWatchCellar = addWall(fB1, "modular-suite/walls/wall_cellar_brick.png", rectPts(36.2, 44.5, 46.8, 52.5), {
    closed: true,
    thickness: 0.34,
  });
  addPortal(fB1, "modular-suite/portals/portal_prison_grate.png", "door", 43.4, 44.5, 1.4, 0, {
    wallId: wWatchCellar,
    blocksLight: false,
  });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 42.4, y: 33.0 },
    { x: 42.4, y: 44.5 },
  ], { thickness: 0.3 });
  addWall(fB1, "modular-suite/walls/harmony/wall_sewer_slimy_brick.png", [
    { x: 44.4, y: 33.0 },
    { x: 44.4, y: 44.5 },
  ], { thickness: 0.3 });

  // Suppress unused variable lint on wVaultB1
  void wVaultB1;

  // B1 Props (Pass 2 full 20-asset clc_sewer dressing + connected steam tunnel + glowing branch sconces!)
  // Aligned Manhole Shafts matching 1F at (10.5, 31.6) & (38.5, 31.6)!
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_manhole_shaft_ring_ladder.png", 10.5, 31.6, 1.35, 1.35, {
    z: 20,
  });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_manhole_shaft_ring_ladder.png", 38.5, 31.6, 1.35, 1.35, {
    z: 20,
  });
  // Aligned Obelisk Ley-Tap Shaft at (24.2, 13.2) + Ley-Siphon Valve + Bronze Capacitor Pylons!
  addObj(fB1, "modular-suite/props/harmony_arch/floor_conduit_hub_cyan.png", 24.2, 13.2, 2.8, 2.8, {
    z: 14,
    shadow: false,
  });
  addClc(fB1, assetById, "clc_sewer_01_ley_siphon_elbow.png", 24.2, 15.1, 1.65, { z: 20 });
  addClc(fB1, assetById, "clc_sewer_02_ley_capacitor_pylon.png", 22.0, 12.2, 1.45, { z: 20 });
  addClc(fB1, assetById, "clc_sewer_02_ley_capacitor_pylon.png", 26.5, 15.0, 1.45, { z: 20 });
  addObj(fB1, "modular-suite/props/clockwork_alchemy/ck_brass_steam_valve_manifold.png", 22.0, 15.4, 1.6, 1.1, {
    z: 19,
  });
  addObj(fB1, "modular-suite/props/clockwork_alchemy/ck_cyan_aether_cell_rack.png", 26.4, 11.2, 1.6, 1.0, { z: 19 });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_manhole_shaft_ring_ladder.png", 24.2, 11.1, 1.25, 1.25, {
    z: 20,
  });
  // Brick Arch Ribs & Runoff Grate inside Siphon & Core Connecting Tunnels
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 24.4, 19.2, 3.1, { z: 24 });
  addClc(fB1, assetById, "clc_sewer_07_arcane_runoff_grate.png", 24.4, 22.0, 1.3, { z: 15, shadow: false });
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 24.4, 25.0, 3.1, { z: 24 });
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 31.8, 13.5, 2.55, { rotDeg: 90, z: 24 });
  addClc(fB1, assetById, "clc_sewer_06_copper_pipe_manifold.png", 16.8, 10.1, 2.3, { z: 19 });
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 16.8, 10.7, 2.0, { rotDeg: 90, z: 24 });

  // Wizard Tower Sub-Cellar Aether Core (40.5, 13.5) + Aligned Unstretched Brass Spiral Stair at (43.3, 16.3)!
  addObj(fB1, "modular-suite/props/harmony_arch/floor_sigil_aether_cyan.png", 40.5, 13.5, 4.6, 4.6, {
    z: 12,
    shadow: false,
  });
  addObj(fB1, "modular-suite/props/clockwork_alchemy/ck_quad_alchemical_vats.png", 40.5, 13.5, 2.6, 2.6, { z: 20 });
  addClc(fB1, assetById, "clc_sewer_02_ley_capacitor_pylon.png", 38.6, 15.6, 1.45, { z: 20 });
  addClc(fB1, assetById, "clc_sewer_02_ley_capacitor_pylon.png", 42.6, 11.4, 1.45, { z: 20 });
  addClc(fB1, assetById, "clc_sewer_01_ley_siphon_elbow.png", 37.5, 13.5, 1.35, { z: 20 });
  addObj(fB1, "modular-suite/props/clockwork_alchemy/ck_twin_tesla_coil_bank.png", 38.2, 11.2, 1.5, 1.1, { z: 20 });
  addObj(fB1, "objects/brass_spiral_staircase.png", 43.3, 16.3, 1.95, 1.95, { z: 20 });

  // West Boiler Cellar (aligned unstretched stone descent stair at 11.85, 3.8!)
  addObj(fB1, "modular-suite/props/stairs_architectural/stair_cellar_stone_descent.png", 11.85, 3.8, 1.85, 2.69, {
    z: 16,
  });
  addClc(fB1, assetById, "clc_sewer_14_coal_boiler_furnace.png", 5.2, 5.2, 2.7, { z: 20 });
  addClc(fB1, assetById, "clc_sewer_06_copper_pipe_manifold.png", 8.6, 2.65, 2.3, { z: 19 });
  addObj(fB1, "modular-suite/props/harmony_arch/int_boiler_gauge_panel.png", 5.2, 2.65, 2.0, 0.75, { z: 19 });
  addClc(fB1, assetById, "clc_sewer_11_stocked_wine_rack.png", 3.4, 9.9, 2.2, { z: 19 });
  addObj(fB1, "modular-suite/props/tavern_guild/tv_stacked_wine_cask_rack.png", 8.6, 9.8, 2.1, 1.35, { z: 19 });
  addClc(fB1, assetById, "clc_sewer_18_seepage_algae_puddle.png", 9.6, 6.8, 1.8, { z: 13, shadow: false });

  // Municipal Sewer Canal Props (Smuggler Skiff, Sluice Bulkhead, Railed Catwalk Bridges, Arch Ribs, Contraband!)
  for (const wx of [5.0, 13.5, 24.4, 33.5, 43.0]) {
    addObj(fB1, "modular-suite/props/municipal_sewers/sew_wooden_duckboard_walkway.png", wx, 28.45, 3.8, 0.95, {
      z: 16,
    });
  }
  for (const wx of [8.2, 19.1, 29.0, 38.5]) {
    addObj(fB1, "modular-suite/props/municipal_sewers/sew_wooden_duckboard_walkway.png", wx, 32.35, 3.8, 0.95, {
      z: 16,
    });
  }
  // Railed wooden sewer catwalk bridges spanning the canal cleanly beside both aligned manhole ladders!
  addClc(fB1, assetById, "clc_sewer_05_railed_catwalk_bridge.png", 10.5, 30.35, 3.1, { rotDeg: 90, z: 19 });
  addClc(fB1, assetById, "clc_sewer_05_railed_catwalk_bridge.png", 38.5, 30.35, 3.1, { rotDeg: 90, z: 19 });
  // Smuggler's Wooden Sewer Skiff floating in canal + Iron Sluice-Gate Bulkhead + Vault Arch Ribs!
  addClc(fB1, assetById, "clc_sewer_08_smuggler_sewer_skiff.png", 16.4, 30.4, 3.0, { rotDeg: -6, z: 18 });
  addClc(fB1, assetById, "clc_sewer_03_sluice_gate_bulkhead.png", 22.1, 30.4, 2.85, { rotDeg: 90, z: 19 });
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 6.2, 30.4, 5.0, { rotDeg: 90, z: 24 });
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 30.8, 30.4, 5.0, { rotDeg: 90, z: 24 });
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 44.2, 30.4, 5.0, { rotDeg: 90, z: 24 });
  addClc(fB1, assetById, "clc_sewer_09_tarped_aether_crates.png", 5.8, 32.25, 1.75, { z: 19 });
  addClc(fB1, assetById, "clc_sewer_09_tarped_aether_crates.png", 21.4, 32.25, 1.65, { rotDeg: 10, z: 19 });
  addClc(fB1, assetById, "clc_sewer_10_thieves_cant_chalk.png", 8.1, 33.5, 0.95, { z: 14, shadow: false });
  addClc(fB1, assetById, "clc_sewer_10_thieves_cant_chalk.png", 19.1, 33.5, 0.95, { z: 14, shadow: false });
  addClc(fB1, assetById, "clc_sewer_20_collapsed_stash_alcove.png", 31.6, 28.45, 1.65, { z: 19 });
  addClc(fB1, assetById, "clc_sewer_18_seepage_algae_puddle.png", 27.4, 28.5, 1.65, { z: 13, shadow: false });
  addClc(fB1, assetById, "clc_sewer_18_seepage_algae_puddle.png", 41.2, 32.3, 1.65, { z: 13, shadow: false });

  addObj(fB1, "modular-suite/props/municipal_sewers/sew_brass_sluice_gate_wheel.png", 24.4, 28.4, 1.35, 1.25, { z: 20 });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_aether_drain_clarifier_tank.png", 15.2, 28.5, 1.9, 1.35, {
    z: 19,
  });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_cistern_mossy_brick_pier.png", 12.5, 30.4, 1.4, 1.4, { z: 18 });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_cistern_mossy_brick_pier.png", 34.8, 30.4, 1.4, 1.4, { z: 18 });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_iron_trash_rack_screen.png", 2.0, 30.4, 1.1, 2.4, { z: 18 });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_floating_flotsam_debris_raft.png", 28.8, 30.5, 2.1, 1.35, {
    z: 17,
  });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_maintenance_tool_cart.png", 36.2, 32.3, 1.5, 1.0, { z: 19 });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_rat_nest_bone_den.png", 45.6, 28.6, 1.25, 1.1, { z: 17 });

  // Sewer Branch Tunnel Wall-Sconce Torches (illuminating every connecting passage!)
  for (const [sx, sy, rot] of [
    [16.8, 10.0, 0],
    [31.8, 12.5, 0],
    [23.2, 22.0, 90],
    [7.35, 38.8, 90],
    [18.35, 37.5, 90],
    [42.75, 38.5, 90],
  ] as Array<[number, number, number]>) {
    addClc(fB1, assetById, "clc_sewer_17_sewer_sconce_torch.png", sx, sy, 0.72, { rotDeg: rot, z: 22 });
  }
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 8.1, 39.2, 2.1, { z: 24 });
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 19.1, 37.6, 2.1, { z: 24 });
  addClc(fB1, assetById, "clc_sewer_04_brick_arch_rib.png", 43.4, 38.6, 2.0, { z: 24 });

  // South Cellars Props (aligned unstretched stairs/trapdoors + ale kegs + pivot gears + reliquary + containment ring!)
  addObj(fB1, "modular-suite/props/stairs_architectural/stair_tenement_switchback_wood.png", 3.2, 50.1, 2.4, 3.0, {
    z: 16,
  });
  addClc(fB1, assetById, "clc_sewer_11_stocked_wine_rack.png", 3.8, 46.2, 2.25, { z: 19 });
  addClc(fB1, assetById, "clc_sewer_12_ale_keg_pyramid.png", 6.5, 47.4, 2.0, { z: 19 });
  addClc(fB1, assetById, "clc_sewer_12_ale_keg_pyramid.png", 6.5, 50.8, 2.0, { z: 19 });
  addClc(fB1, assetById, "clc_sewer_13_pivot_door_gears.png", 9.65, 46.3, 1.25, { z: 20 });
  addObj(fB1, "modular-suite/props/tavern_guild/tv_copper_moonshine_still.png", 10.7, 48.2, 2.0, 1.5, { z: 20 });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_manhole_shaft_ring_ladder.png", 12.2, 50.8, 1.25, 1.25, {
    z: 20,
  });
  // Silberblatt Hidden Relic Vault (15.8..22.5, 42.0..48.5)
  addClc(fB1, assetById, "clc_sewer_16_violet_containment_ring.png", 19.1, 45.2, 3.45, {
    z: 13,
    shadow: false,
  });
  addClc(fB1, assetById, "clc_sewer_15_chained_reliquary_chest.png", 20.8, 46.5, 1.65, { z: 20 });
  addClc(fB1, assetById, "clc_sewer_01_ley_siphon_elbow.png", 17.2, 43.4, 1.3, { z: 20 });
  addObj(fB1, "modular-suite/props/boulevard_shops/bs_rare_books_stack_pedestal.png", 19.1, 45.2, 1.4, 1.2, { z: 20 });
  addObj(fB1, "modular-suite/props/municipal_sewers/sew_manhole_shaft_ring_ladder.png", 17.2, 47.0, 1.25, 1.25, {
    z: 20,
  });
  // Watch Evidence Cellar (36.2..46.8, 44.5..52.5)
  addObj(fB1, "modular-suite/props/stairs_architectural/stair_magipunk_iron_catwalk.png", 45.2, 50.8, 1.6, 2.56, {
    z: 16,
  });
  addClc(fB1, assetById, "clc_sewer_19_holding_cell_cot.png", 37.9, 45.9, 1.85, { z: 19 });
  addObj(fB1, "modular-suite/props/tavern_guild/th_fence_stolen_loot_table.png", 40.4, 48.2, 2.3, 1.35, { z: 20 });
  addClc(fB1, assetById, "clc_sewer_09_tarped_aether_crates.png", 41.5, 50.9, 1.7, { z: 19 });
  addClc(fB1, assetById, "clc_civic_20_watch_ledger_safe.png", 37.4, 51.0, 1.25, { z: 20 });

  // B1 Dramatic Subterranean Lighting (including warm tunnel sconce lights!)
  addLight(fB1, "Ley-Tap Siphon Surge", 24.2, 13.2, 8.0, "#38BDF8", 0.94, true);
  addLight(fB1, "Wizard Tower Aether Core", 40.5, 13.5, 8.2, "#38BDF8", 0.96, false);
  addLight(fB1, "Boiler Room Furnace Glow", 5.2, 5.2, 7.0, "#FB923C", 0.84, true);
  addLight(fB1, "Steam Maintenance Tunnel Torch", 16.8, 10.6, 5.2, "#F59E0B", 0.72, true);
  addLight(fB1, "Core Conduit Tunnel Torch", 31.8, 13.5, 5.2, "#38BDF8", 0.72, false);
  addLight(fB1, "Siphon Tunnel Runoff Glow", 24.4, 22.0, 5.6, "#38BDF8", 0.76, false);
  addLight(fB1, "Sewer Sluice Lantern", 24.4, 29.0, 7.2, "#38BDF8", 0.8, false);
  addLight(fB1, "Sewer West Manhole Lamp", 10.5, 31.6, 6.2, "#F59E0B", 0.72, true);
  addLight(fB1, "Sewer East Manhole Lamp", 38.5, 31.6, 6.2, "#F59E0B", 0.72, true);
  addLight(fB1, "Smuggler Skiff Canal Glow", 16.4, 30.4, 5.4, "#F59E0B", 0.68, true);
  addLight(fB1, "Tavern Tunnel Torch", 8.1, 38.8, 5.0, "#F59E0B", 0.7, true);
  addLight(fB1, "Bookshop Tunnel Torch", 19.1, 37.5, 5.0, "#A855F7", 0.7, false);
  addLight(fB1, "Watch Culvert Torch", 43.4, 38.5, 5.0, "#F59E0B", 0.68, true);
  addLight(fB1, "Copper Alembic Smuggler Still", 10.7, 48.2, 6.4, "#F59E0B", 0.82, true);
  addLight(fB1, "Silberblatt Vault Rune Glow", 19.1, 45.2, 6.2, "#A855F7", 0.86, false);
  addLight(fB1, "Watch Evidence Cellar Lamp", 40.4, 48.4, 6.4, "#FBBF24", 0.74, false);
}

// =============================================================================
// PART E: INTERCONNECTED CAMPAIGN DM SECRET NOTES (22 Pins across B1..ROOF)
// =============================================================================
function buildCityCollegeDmNotes(
  fB1: FloorData,
  f1: FloorData,
  f2: FloorData,
  fRoof: FloorData,
): void {
  // 1F Campus Notes (5)
  addNote(f1, 24.2, 13.2, "SECRET", "Forbidden Ley-Tap Beneath the Fountain",
    "A concealed brass service plate beneath the Ley Fountain unlocks with the Gatekeeper's tri-prong wrench (DC 15 Investigation), dropping directly into the B1 Ley-Tap Vault where 12% of the College's weave is being siphoned south under Akademie-Allee.",
    "Cool cyan light shimmers across the carved stone fountain basin; beneath the splashing water, a faint metallic pulse ticks in rhythm with the streetcar rails outside.", "#38BDF8");
  addNote(f1, 6.2, 11.3, "LORE", "Arcane Lecture Hall · Chalkboard Counter-Formula",
    "Half-erased chalk equations on the north slate prove the College's ley output dropped on the exact nights Streetcar #7 ran an unscheduled midnight maintenance loop.",
    "Rows of ink-stained oak desks face a tall slate chalkboard covered in glowing cyan vector diagrams and hurried red marginalia.", "#F59E0B");
  addNote(f1, 6.1, 16.7, "HAZARD", "Alchemical Lab · Pressurized Aether Coil",
    "An unattended copper distillation bench is running at 48 bar. Fire or thunder damage within 10 ft causes a non-lethal 15-ft foam-and-force blowout (DC 13 Dex save, 2d6 force, floor turns slick).",
    "Glass coils hiss with luminous teal vapor across a slate workbench; a frantic brass tag warns: 'DO NOT VENT BEFORE THIRD BELL!'", "#10B981");
  addNote(f1, 40.5, 13.5, "NPC", "Wizard Rotunda · Archivist Orren Vane",
    "Archivist Vane (cousin to the apothecary across the street) suspects Senior Prefect Delmar of routing ley-power off-campus. He offers a Tower passkey for proof from either 2F Prefect Suite or B1 Sewers.",
    "Curved mahogany bookcases hug the circular limestone walls like an amphitheater of leather grimoires and softly levitating blue lanterns.", "#A855F7");
  addNote(f1, 19.2, 22.1, "TRAP", "Dueling Sanctum · Armed Accord Ward",
    "Stepping across the inlaid arena circle without speaking 'Sovereign Accord' triggers a kinetic ring push (DC 14 Str save or shoved 10 ft prone).",
    "Charred spell-marks radiate across dark flagstones around an inlaid bronze ward ring humming softly beneath stained-glass light.", "#EF4444");

  // 1F Boulevard & City Quarter Notes (7)
  addNote(f1, 17.8, 29.85, "AMBUSH", "Streetcar #7 · Midnight Conductor's Drop",
    "Conductor Lukas keeps a false floor compartment under the rear tram bench used to move contraband aether-cells past the Watch Substation. Great tactical mobile cover during a boulevard skirmish!",
    "Brass headlamp blazing down the wet granite setts, Streetcar #7 idles with a gentle crackle of blue sparks along its overhead wire.", "#38BDF8");
  addNote(f1, 7.0, 44.4, "NPC", "The Copper Alembic · Student Rumor Mill",
    "Bartender Greta pours spiced ley-lager and knows every campus secret. Winning a hand at the felt dice table (DC 13 Deception/Gaming Set) yields the passphrase to the Tavern's smuggler cellar door.",
    "Laughter, clinking steins, and the warm scent of roasted barley pour out from beneath the burgundy awning; freshmen argue spell theory over a felt dice ring.", "#F59E0B");
  addNote(f1, 18.3, 41.8, "SECRET", "Silberblatt Antiquariat · The Sleeping Tabby's Ledger",
    "Proprietor Miriam Silberblatt keeps an encrypted catalog beneath her desk blotter indexing a stolen Sovereign Grimoire locked down in her B1 Relic Vault (trapdoor behind the rear shelves).",
    "Towering mahogany stacks smell of beeswax and old vellum; a plump tabby cat purrs atop the brass register beside a glowing emerald banker's lamp.", "#A855F7");
  addNote(f1, 23.1, 39.8, "TREASURE", "Vane's Clockwork Apothecary · Stabilized Aether Vials",
    "Horologist Tobias Vane sells 3 Potions of Healing, 2 Flasks of Alchemist's Fire, and repairs damaged clockwork/arcane focuses for half price if players carry a letter from Archivist Vane.",
    "Dozens of brass pendulums tick in near-unison behind emerald curio glass, casting prisms across rows of stopper-sealed tincture bottles.", "#10B981");
  addNote(f1, 30.8, 43.2, "LORE", "Scholars' Pocket Park · Chess Table Dead-Drop",
    "A hollowed brass knight under the north concrete chess table holds a ciphered note scheduling a B1 sewer rendezvous at midnight between 'P.D.' (Prefect Delmar) and 'The Bookbinder'.",
    "Fallen amber maple leaves drift across quiet gravel walks where hooded scholars lean intently over worn concrete chessboards.", "#EAB308");
  addNote(f1, 39.4, 38.8, "NPC", "The Gilded Scone · Cryo-Aether Pastry Counter",
    "Baker-alchemist Lottie serves warm cinnamon brioche and cryo-churned lavender gelato. Her ovens vent directly beside the alley wall — giving stealthy climbers an updraft to the 2F Press windows.",
    "Warm vanilla, toasted butter, and cool mint mist drift through open French doors onto the park-side bistro terrace.", "#F472B6");
  addNote(f1, 39.4, 49.4, "HAZARD", "Municipal Watch Substation · Curfew Telegraph Wire",
    "Watch Sergeant Halder can summon 6 City Watch reinforcements in 3 rounds via the Aether Telegraph console — unless someone cuts the conduit line or trips the B1 sewer breaker first.",
    "Beneath a gilded Sovereign crest, iron curfew placards line the oak wall while a brass telegraph ticker chatters behind the booking counter.", "#EF4444");

  // 2F Campus & City Flats Notes (4)
  addNote(f2, 6.2, 5.3, "SECRET", "Prefect Suite · Forged Sovereign Siphon Charter",
    "Locked in the Prefect's desk (DC 14 Thieves' Tools) sits a crimson-sealed ledger tracing the diverted ley energy straight to Silberblatt's B1 Relic Vault.",
    "Mahogany wainscoting, gilded sconces, and velvet drapes mark the Senior Prefect's private quarters far above the bustling student row.", "#F43F5E");
  addNote(f2, 40.5, 13.5, "AMBUSH", "Astral Observatory · Unbound Star-Wisp Sentinels",
    "Two Star-Wisp Constructs detach from the spinning brass orrery if anyone disturbs the celestial chart table without wearing a College signet.",
    "A gleaming brass orrery rotates silently above an inlaid navy-and-gold compass rose as moonlight floods the four lancet windows.", "#38BDF8");
  addNote(f2, 9.6, 37.5, "TREASURE", "Boardinghouse Flat 2B · Rogue Artificer's Aether Prototype",
    "Dropout artificer Pip left a jury-rigged Aether-Grapple Pistol (1/short rest, 40-ft rooftop zip line) tangled among moving boxes and spare coils.",
    "A rat's nest of glowing cyan copper leads snakes across pine floorboards littered with takeout boxes, textbooks, and half-soldered brass housings.", "#10B981");
  addNote(f2, 40.0, 47.4, "LORE", "Watch Captain's Lookout · District Patrol Map",
    "Colored glass pins on the Captain's tactical table reveal the exact 10-minute gap when no Watch patrol covers the Akademie-Allee sewer manholes.",
    "High windows command a sweeping view of Streetcar #7, the Scholars' Park, and the towering verdigris spire of the Ley College across the avenue.", "#F59E0B");

  // B1 Subterranean Notes (4)
  addNote(fB1, 24.2, 13.2, "SECRET", "B1 Obelisk Ley-Tap · Illicit Brass Manifold",
    "Turning the brass valve counter-clockwise (DC 14 Arcana or Caretaker's Wrench) shuts off the illicit siphon to the city, immediately cutting power to the Silberblatt Relic Vault ward!",
    "Condensation drips down mossy brick walls around a pulsing cyan conduit pipe bolted illegally onto the College's foundational ley-stone.", "#38BDF8");
  addNote(fB1, 24.4, 29.0, "HAZARD", "Akademie-Allee Sewer · Sluice Gate Surge",
    "Opening the brass sluice wheel floods the central channel 4 ft deeper in 1 round, sweeping creatures in the water 25 ft east (DC 13 Str save) and exposing a dry smuggler ledge.",
    "Echoing footsteps and tram rumble vibrate overhead through the vaulted brick ceiling as dark canal water rushes past mossy piers.", "#10B981");
  addNote(fB1, 10.6, 48.0, "SECRET", "Copper Alembic Cellar · Secret Smuggler Pivot Door",
    "A hidden stone pivot door behind the copper moonshine still connects directly into the Municipal Sewer Canal — the classic student escape route during Watch curfew sweeps.",
    "Sweet malt vapor and flickering lantern light fill the brick cellar lined with stacked oak ale casks and a gleaming contraband still.", "#F59E0B");
  addNote(fB1, 19.1, 45.2, "TREASURE", "Silberblatt Hidden Relic Vault · The Siphoned Grimoire",
    "Protected by a violet ley-ward powered from the Campus Obelisk! Disabling the B1 Ley-Tap disables the ward safely, yielding the Sovereign Star-Codex & 120 gp in guild notes.",
    "An eerie violet sigil glows on cold tomb slabs beneath a chained strongbox and an illuminated leather folio resting on an obsidian pedestal.", "#A855F7");

  // ROOF Notes (2)
  addNote(fRoof, 24.0, 4.7, "SECRET", "Conservatory Skylight Infiltration Pane",
    "An unlatched iron glass skylight along the south conservatory ridge allows a silent rope drop directly into the 1F Greenhouse (DC 12 Acrobatics).",
    "Silver moonlight reflects across misted greenhouse glass while bioluminescent cyan orchids pulse softly below.", "#38BDF8");
  addNote(fRoof, 38.2, 47.6, "HAZARD", "Watch Rooftop Aether Searchlight",
    "The Watch's sweeping cyan-white searchlight cone illuminates Akademie-Allee every 2 rounds (DC 14 Stealth to cross rooftops unseen while the beam passes).",
    "A riveted brass aether searchlight pivots steadily atop the charcoal mansard, slicing through twilight haze toward the College spire.", "#F59E0B");
}

// =============================================================================
// ASSEMBLE COMPLETE 4-FLOOR (B1, 1F, 2F, ROOF) 48×54 DOCUMENT
// =============================================================================
function buildSovereignCityCollegeDocument(): DcMapDocument {
  const assetById = loadAllVaultAssets();
  const fB1 = makeFloor();
  const f1 = makeFloor();
  const f2 = makeFloor();
  const fRoof = makeFloor();
  const campusSiblings: SiblingZoneSummary[] = [];

  buildCampusNorthHalf(f1, f2, fRoof, assetById, campusSiblings);
  buildAkademieAlleeBoulevard(f1, assetById);
  buildUniversityQuarterSouthHalf(f1, f2, fRoof, assetById);
  buildSubterraneanLeySewers(fB1, assetById);
  buildCityCollegeDmNotes(fB1, f1, f2, fRoof);

  const levels: MapLevel[] = [
    {
      id: "lv-b1",
      name: "B1 · Ley Undercroft, Sewers & Cellars",
      shortCode: "B1",
      kind: "underground",
      elevationFt: -12,
      visible: false,
    },
    {
      id: "lv-1f",
      name: "1F · Campus, Tram Boulevard & City Quarter",
      shortCode: "1F",
      kind: "ground",
      elevationFt: 0,
      visible: true,
    },
    {
      id: "lv-2f",
      name: "2F · Dorms, Observatory & City Flats",
      shortCode: "2F",
      kind: "upper",
      elevationFt: 14,
      visible: false,
    },
    {
      id: "lv-roof",
      name: "ROOF · Spires, Conservatory & City Mansards",
      shortCode: "ROOF",
      kind: "roof",
      elevationFt: 28,
      visible: false,
    },
  ];

  const buildFloorLayers = (lvId: string, code: string, d: FloorData): MapLayer[] => {
    const startVisible = lvId === "lv-1f";
    const out: MapLayer[] = [];
    if (d.terrain.length > 0) {
      out.push({
        id: `ly-${lvId}-terrain`,
        name: `${code} Floors, Streets & Grounds`,
        kind: "terrain",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        terrainStrokes: d.terrain,
      });
    }
    if (d.paths.length > 0) {
      out.push({
        id: `ly-${lvId}-paths`,
        name: `${code} Walkways, Tram Rails & Conduits`,
        kind: "paths",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        paths: d.paths,
      });
    }
    if (d.walls.length > 0 || d.portals.length > 0) {
      out.push({
        id: `ly-${lvId}-walls`,
        name: `${code} Walls, Storefronts & Windows`,
        kind: "walls",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        walls: d.walls,
        portals: d.portals,
      });
    }
    // Emit roof planes BEFORE objects on ROOF so chimneys, dormers, skylights, catwalks & searchlight render ON TOP!
    if (d.roofs.length > 0) {
      out.push({
        id: `ly-${lvId}-roofs`,
        name: `${code} Spires, Glass & City Mansards`,
        kind: "roofs",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        roofs: d.roofs,
      });
    }
    if (d.objects.length > 0) {
      out.push({
        id: `ly-${lvId}-objects`,
        name: `${code} City Props, Vignettes & Stairs`,
        kind: "objects",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        objects: d.objects,
      });
    }
    if (d.scatterZones.length > 0) {
      out.push({
        id: `ly-${lvId}-scatter`,
        name: `${code} Live Smart Scatter Rooms`,
        kind: "scatter_zone",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "normal",
        scatterZones: d.scatterZones,
      });
    }
    if (d.lights.length > 0) {
      out.push({
        id: `ly-${lvId}-lights`,
        name: `${code} Atmospheric 2D Lights`,
        kind: "lights",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: false,
        opacity: 1,
        blendMode: "add",
        lights: d.lights,
      });
    }
    if (d.dmNotes.length > 0) {
      out.push({
        id: `ly-${lvId}-dm`,
        name: `${code} DM Secret Notes`,
        kind: "dm_notes",
        levelId: lvId,
        visible: startVisible,
        locked: false,
        dmOnly: true,
        opacity: 1,
        blendMode: "normal",
        dmNotes: d.dmNotes,
      });
    }
    return out;
  };

  const layers: MapLayer[] = [
    ...buildFloorLayers("lv-b1", "B1", fB1),
    ...buildFloorLayers("lv-1f", "1F", f1),
    ...buildFloorLayers("lv-2f", "2F", f2),
    ...buildFloorLayers("lv-roof", "ROOF", fRoof),
  ];

  return {
    schemaVersion: "1.0.0",
    id: "map-sovereign-city-ley-college-4f",
    mode: "battlemap",
    meta: {
      title: "Sovereign's Ley College — City Quarter (4F)",
      author: "Dice Chaos Compass — City Atlas & Smart Scatter v2",
      createdAt: "2026-12-03T07:00:00.000Z",
      updatedAt: "2026-12-03T07:00:00.000Z",
      tags: [
        "sovereign",
        "college",
        "city_quarter",
        "double_tall_55in_tv",
        "tram_boulevard",
        "magipunk",
        "smart_scatter_v2",
      ],
    },
    canvas: {
      widthCells: 48,
      heightCells: 54,
      ppi: 256,
      baseTerrainAssetId: "modular-suite/terrain/city_streets/terr_alley_damp_basalt_cobbles.png",
      baseTerrainTransparent: false,
      targetProfile: {
        kind: "tv",
        label: '55" 4K Tabletop TV Double-Tall (1.0" grid)',
        cellScaleValue: 5,
        cellScaleUnit: "ft",
        tvDiagonalInches: 55,
        tvResWidth: 3840,
        tvResHeight: 2160,
      },
      grid: {
        type: "square",
        visible: true,
        colorHex: "#E2E8F0",
        opacity: 0.14,
      },
    },
    lighting: {
      enabled: true,
      activePresetId: "ley_twilight",
      ambientColorHex: "#1E2942",
      ambientIntensity: 0.56,
      shadowSoftness: 0.52,
      presets: [
        {
          id: "campus_morning",
          name: "Campus Sunlit Morning",
          ambientColorHex: "#DCE8F7",
          ambientIntensity: 0.9,
        },
        {
          id: "golden_cloister",
          name: "Golden Boulevard Afternoon",
          ambientColorHex: "#FFE1B5",
          ambientIntensity: 0.76,
        },
        {
          id: "ley_twilight",
          name: "Arcane Ley-Line Twilight",
          ambientColorHex: "#1E2942",
          ambientIntensity: 0.56,
        },
        {
          id: "midnight_curfew",
          name: "Midnight Curfew Watch",
          ambientColorHex: "#0F172A",
          ambientIntensity: 0.28,
        },
      ],
    },
    levels,
    activeLevelId: "lv-1f",
    activeLayerId: "ly-lv-1f-objects",
    layers,
  };
}

function validateAssetIds(doc: DcMapDocument, assetById: Map<string, VaultAsset>): string[] {
  const used = new Set<string>([doc.canvas.baseTerrainAssetId]);
  for (const l of doc.layers) {
    for (const s of l.terrainStrokes ?? []) used.add(s.assetId);
    for (const p of l.paths ?? []) used.add(p.assetId);
    for (const w of l.walls ?? []) used.add(w.assetId);
    for (const po of l.portals ?? []) used.add(po.assetId);
    for (const o of l.objects ?? []) used.add(o.assetId);
    for (const r of l.roofs ?? []) used.add(r.assetId);
    for (const z of l.scatterZones ?? []) {
      for (const aid of z.assetIds) used.add(aid);
      for (const pl of z.placements) used.add(pl.assetId);
    }
  }
  return [...used].filter((id) => !assetById.has(id));
}

function main() {
  const assetById = loadAllVaultAssets();
  const doc = buildSovereignCityCollegeDocument();
  const missing = validateAssetIds(doc, assetById);
  if (missing.length > 0) {
    console.error("MISSING ASSET IDS:", missing);
    process.exit(1);
  }

  const jsonStr = JSON.stringify(doc, null, 2);
  const outJson = path.resolve("src/data/sovereignCityCollegeDoc.json");
  const outDcmap = path.resolve("Sovereign_City_Ley_College_48x54.dcmap");
  fs.writeFileSync(outJson, jsonStr, "utf8");
  fs.writeFileSync(outDcmap, jsonStr, "utf8");

  const allZones = doc.layers.flatMap((l) => l.scatterZones ?? []);
  const totalScattered = allZones.reduce((sum, z) => sum + z.placements.length, 0);
  const totalObjects = doc.layers.reduce((sum, l) => sum + (l.objects?.length ?? 0), 0);
  const totalPortals = doc.layers.reduce((sum, l) => sum + (l.portals?.length ?? 0), 0);
  const totalLights = doc.layers.reduce((sum, l) => sum + (l.lights?.length ?? 0), 0);
  const totalNotes = doc.layers.reduce((sum, l) => sum + (l.dmNotes?.length ?? 0), 0);
  const totalRoofs = doc.layers.reduce((sum, l) => sum + (l.roofs?.length ?? 0), 0);
  console.log(`Built Sovereign's Ley College — City Quarter (48x54 · 4F)`);
  console.log(`  JSON  -> ${outJson}`);
  console.log(`  DCMAP -> ${outDcmap}`);
  console.log(
    `  Zones: ${allZones.length} (${totalScattered} scatter props) | Hand-Dressed Objects: ${totalObjects} | Portals: ${totalPortals} | Roofs: ${totalRoofs} | Lights: ${totalLights} | DM Notes: ${totalNotes}`,
  );
}

main();
