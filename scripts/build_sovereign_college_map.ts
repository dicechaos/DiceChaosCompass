/**
 * Dice Chaos Compass — Smart Scatter v2 Live Showcase Builder:
 *   "Courtyard of the Sovereign's Ley College (48×27 · 3F)"
 *
 * Proves Smart Scatter v2 end-to-end by furnishing ALL 15 campus rooms & the Central Quad
 * programmatically via LIVE non-destructive Smart Scatter v2 Zones:
 *   - West Wing (1F + 2F): Common Lounge, Senior Prefect Suite, and 6 distinct College Dorms
 *     automatically differentiated across 6 Student Personalities & 6 House Color Palettes!
 *   - East Wing (1F + 2F): 24-segment Circular Sovereign Wizard Tower showcasing curved-wall
 *     arc-bridging (Curved Arcane Bookcases + Enchanter Desks + Astral Orrery + Ley-Telescope).
 *   - 3 Outbuildings:
 *     1. North: Arcane Botanical Greenhouse (iron & glass conservatory + glowing ley-orchids)
 *     2. SW:    Octagonal Spell-Dueling Pavilion (warded circle + spectator benches + targets)
 *     3. SE:    Caretaker's Ley-Shed (1F) & Octagonal Owlery Roost (2F)
 *   - Central Quad (1F): Courtyard / Quad mode (`courtyard_quad`) with Ley-Obelisk centerpiece,
 *     diagonal inward cloister benches, planters, noticeboards, lampposts, corner trees & leaves!
 *   - ROOF (+28ft): Slate gable dorm roof, Verdigris Copper Wizard Spire, translucent Glass
 *     Conservatory gable, octagonal Dueling Pavilion roof & Owlery turret spire.
 *
 * Writes:
 *   - `src/data/sovereignCollegeDoc.json`
 *
 * Usage: npx tsx scripts/build_sovereign_college_map.ts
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
const uid = (prefix: string) => `slc-${prefix}-${++seq}`;

function rectPts(x0: number, y0: number, x1: number, y1: number): Point2D[] {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

function regularPoly(cx: number, cy: number, rx: number, ry: number, sides: number, rotOffset = 0): Point2D[] {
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
  strength = 0.75,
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

function loadAllVaultAssets(): Map<string, VaultAsset> {
  const packs: Array<{ dir: string; prefix: string; srcId: string; srcName: string }> = [
    { dir: "public/assets/starter-cc0", prefix: "", srcId: "src-starter", srcName: "Starter CC0" },
    { dir: "public/assets/core-fantasy-cc0", prefix: "core-fantasy/", srcId: "src-core", srcName: "Core Fantasy CC0" },
    { dir: "public/assets/modular-suite-cc0", prefix: "modular-suite/", srcId: "src-modular", srcName: "Modular Suite CC0" },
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
  opts?: { closed?: boolean; thickness?: number; blocksLight?: boolean; id?: string; recolor?: RgbRecolor },
): string {
  const id = opts?.id ?? uid("wall");
  f.walls.push({
    id,
    assetId,
    points,
    closed: Boolean(opts?.closed),
    curved: false,
    thicknessCells: opts?.thickness ?? 0.34,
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
    x,
    y,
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
  opts?: { curved?: boolean; opacity?: number; blocksScatter?: boolean; fadeEnds?: boolean; recolor?: RgbRecolor },
) {
  f.paths.push({
    id: uid("pth"),
    assetId,
    points,
    widthCells,
    curved: opts?.curved ?? false,
    taperEnds: false,
    fadeEnds: opts?.fadeEnds ?? false,
    opacity: opts?.opacity ?? 0.92,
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
  opts?: { rotDeg?: number; z?: number; shadow?: boolean; opacity?: number; recolor?: RgbRecolor },
) {
  f.objects.push({
    id: uid("obj"),
    assetId,
    x,
    y,
    widthCells: w,
    heightCells: h,
    rotationRad: ((opts?.rotDeg ?? 0) * Math.PI) / 180,
    flipX: false,
    flipY: false,
    opacity: opts?.opacity ?? 1,
    castsShadow: opts?.shadow ?? true,
    locked: false,
    recolor: opts?.recolor ?? { ...DEFAULT_RECOLOR },
    zOrder: opts?.z ?? 15,
  });
}

function addLight(
  f: FloorData,
  name: string,
  x: number,
  y: number,
  radiusCells: number,
  colorHex: string,
  intensity = 0.85,
  flicker = false,
) {
  f.lights.push({
    id: uid("lgt"),
    name,
    x,
    y,
    radiusCells,
    intensity,
    colorHex,
    castShadows: true,
    coneAngleDeg: 360,
    directionRad: 0,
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
    x,
    y,
    badge,
    title,
    body,
    readAloud,
    colorHex,
  });
}

/**
 * Furnishes a room or outdoor courtyard via LIVE Smart Scatter v2 Zone (non-destructive!),
 * updating sibling tracking so consecutive Dorms automatically get distinct personalities & House palettes!
 */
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

function buildSovereignCollegeDocument(): DcMapDocument {
  const assetById = loadAllVaultAssets();
  const f1 = makeFloor();
  const f2 = makeFloor();
  const fRoof = makeFloor();

  // Shared Dorm sibling tracker across 1F & 2F so ALL 6 student dorms get 6 distinct personalities & palettes!
  const campusSiblings: SiblingZoneSummary[] = [];

  // =========================================================================
  // FLOOR 1F — CAMPUS GROUNDS, WEST DORMS, 3 OUTBUILDINGS, CENTRAL QUAD & TOWER
  // =========================================================================

  // 1. Campus Grounds & Paved Plazas
  addPolyFloor(f1, "terrain/berlin_wet_cobble.png", rectPts(0.5, 0.5, 47.5, 26.5), { opacity: 0.92 });
  // Lush mossy campus lawns framing West, Central Quad, and East Tower garden
  addPolyFloor(f1, "modular-suite/terrain/graveyard_moss_grass.png", rectPts(13.4, 1.4, 46.6, 25.6), {
    opacity: 0.96,
    softness: 0.14,
  });
  // Central Quad ceremonial marble & gravel plaza around Ley Obelisk (24.2, 13.2)
  addPolyFloor(f1, "modular-suite/terrain/garden_gravel_walk.png", rectPts(14.0, 8.0, 34.6, 18.4), {
    opacity: 0.88,
    softness: 0.18,
  });
  addPolyFloor(f1, "terrain/upper_marble_promenade.png", regularPoly(24.2, 13.2, 3.6, 3.2, 12), {
    opacity: 0.96,
    softness: 0.08,
  });
  // Circular limestone terrace apron around East Wizard Tower
  addPolyFloor(f1, "terrain/upper_marble_promenade.png", regularPoly(40.5, 13.5, 6.4, 6.4, 24), {
    opacity: 0.92,
    softness: 0.12,
  });

  // 2. Cardinal Flagstone & Brick Academy Walkways (blocksScatter: true so Quad benches/planters/trees stay off paths!)
  addPath(
    f1,
    "modular-suite/paths/path_brick_walkway.png",
    [
      { x: 13.2, y: 13.4 },
      { x: 20.9, y: 13.2 },
    ],
    2.1,
    { blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_brick_walkway.png",
    [
      { x: 27.5, y: 13.2 },
      { x: 35.1, y: 13.5 },
    ],
    2.1,
    { blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_brick_walkway.png",
    [
      { x: 24.0, y: 7.4 },
      { x: 24.2, y: 10.1 },
    ],
    1.9,
    { blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_brick_walkway.png",
    [
      { x: 24.2, y: 16.3 },
      { x: 24.5, y: 26.0 },
    ],
    2.1,
    { blocksScatter: true },
  );
  // Branches to SW Dueling Pavilion & SE Caretaker's Ley-Shed
  addPath(
    f1,
    "modular-suite/paths/path_brick_walkway.png",
    [
      { x: 24.2, y: 17.5 },
      { x: 21.2, y: 18.0 },
      { x: 19.2, y: 19.0 },
    ],
    1.55,
    { curved: true, blocksScatter: true },
  );
  addPath(
    f1,
    "modular-suite/paths/path_brick_walkway.png",
    [
      { x: 24.2, y: 17.5 },
      { x: 27.2, y: 18.0 },
      { x: 29.6, y: 19.0 },
    ],
    1.55,
    { curved: true, blocksScatter: true },
  );

  // Glowing Cyan Ley-Line Power Conduits radiating from Obelisk to Tower, Greenhouse & Dorms (blocksScatter: false)
  addPath(
    f1,
    "paths/aether_power_conduit.png",
    [
      { x: 24.2, y: 13.2 },
      { x: 35.2, y: 13.5 },
      { x: 40.5, y: 13.5 },
    ],
    0.42,
    { opacity: 0.78, blocksScatter: false },
  );
  addPath(
    f1,
    "paths/aether_power_conduit.png",
    [
      { x: 24.2, y: 13.2 },
      { x: 24.0, y: 7.4 },
    ],
    0.36,
    { opacity: 0.68, blocksScatter: false },
  );
  addPath(
    f1,
    "paths/aether_power_conduit.png",
    [
      { x: 24.2, y: 13.2 },
      { x: 13.2, y: 13.4 },
    ],
    0.36,
    { opacity: 0.65, blocksScatter: false },
  );

  // 3. Outer Campus Wrought-Iron Perimeter Fence + South Gate Arch
  addWall(
    f1,
    "modular-suite/walls/wall_cemetery_iron.png",
    [
      { x: 22.8, y: 26.0 },
      { x: 1.2, y: 26.0 },
      { x: 1.2, y: 1.2 },
      { x: 46.8, y: 1.2 },
      { x: 46.8, y: 26.0 },
      { x: 26.2, y: 26.0 },
    ],
    { closed: false, thickness: 0.24, blocksLight: false },
  );
  // Ornamental Campus South Gate Arch + flanking topiaries & lampposts
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_gate_arch.png", 24.5, 25.9, 3.2, 1.35, {
    z: 18,
    shadow: true,
  });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 22.3, 25.4, 0.95, 0.95, { z: 18 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 26.7, 25.4, 0.95, 0.95, { z: 18 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_owl_topiary_statue.png", 21.0, 25.1, 1.15, 1.15, { z: 16 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_owl_topiary_statue.png", 28.0, 25.1, 1.15, 1.15, { z: 16 });
  // Lush framing campus trees around the outer Wizard Tower lawn (outside all room zones!)
  addObj(f1, "modular-suite/props/trees_deciduous/tree_birch_silver.png", 35.8, 4.2, 3.1, 3.1, { rotDeg: 22, z: 22 });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_autumn_maple_red.png", 44.2, 4.5, 3.2, 3.2, { rotDeg: 110, z: 22 });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_golden_birch.png", 44.5, 22.8, 3.0, 3.0, { rotDeg: 65, z: 22 });
  addObj(f1, "modular-suite/props/trees_deciduous/tree_birch_silver.png", 36.2, 23.0, 2.9, 2.9, { rotDeg: 195, z: 22 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 34.4, 11.4, 0.92, 0.92, { z: 18 });
  addObj(f1, "modular-suite/props/sovereign_college/slc_iron_ley_lamppost.png", 34.4, 15.6, 0.92, 0.92, { z: 18 });

  // -------------------------------------------------------------------------
  // WEST WING (1F): SOVEREIGN DORMITORY HALL (x: 2.0..13.2, y: 2.0..25.0)
  // -------------------------------------------------------------------------
  addPolyFloor(f1, "terrain/upper_marble_promenade.png", rectPts(10.5, 2.0, 13.2, 25.0));
  addPolyFloor(f1, "modular-suite/terrain/funeral_dark_parquet.png", rectPts(2.0, 2.0, 10.5, 8.6));
  addPolyFloor(f1, "terrain/herringbone_parquet.png", rectPts(2.0, 8.6, 10.5, 14.0));
  addPolyFloor(f1, "core-fantasy/terrain/aged_dark_floorboards.png", rectPts(2.0, 14.0, 10.5, 19.4));
  addPolyFloor(f1, "core-fantasy/terrain/tavern_oak_planks.png", rectPts(2.0, 19.4, 10.5, 25.0));

  // Cloister hallway crimson runner + staircase up to 2F
  addPath(
    f1,
    "modular-suite/paths/path_braided_runner.png",
    [
      { x: 11.85, y: 6.2 },
      { x: 11.85, y: 23.8 },
    ],
    1.05,
    { blocksScatter: false },
  );
  addObj(f1, "objects/wood_interior_stairs.png", 11.85, 3.8, 2.0, 2.6, { rotDeg: 0, z: 13 });

  // Dormitory outer limestone shell & interior partitions
  const wDormOuter1F = addWall(f1, "walls/prussian_limestone_wall.png", rectPts(2.0, 2.0, 13.2, 25.0), {
    closed: true,
    thickness: 0.36,
  });
  const wDormHall1F = addWall(
    f1,
    "core-fantasy/walls/mansion_wainscot_wall.png",
    [
      { x: 10.5, y: 2.0 },
      { x: 10.5, y: 25.0 },
    ],
    { thickness: 0.24 },
  );
  addWall(
    f1,
    "core-fantasy/walls/mansion_wainscot_wall.png",
    [
      { x: 2.0, y: 8.6 },
      { x: 10.5, y: 8.6 },
    ],
    { thickness: 0.24 },
  );
  addWall(
    f1,
    "core-fantasy/walls/mansion_wainscot_wall.png",
    [
      { x: 2.0, y: 14.0 },
      { x: 10.5, y: 14.0 },
    ],
    { thickness: 0.24 },
  );
  addWall(
    f1,
    "core-fantasy/walls/mansion_wainscot_wall.png",
    [
      { x: 2.0, y: 19.4 },
      { x: 10.5, y: 19.4 },
    ],
    { thickness: 0.24 },
  );

  // Dormitory 1F Doors & Lancet Windows
  addPortal(f1, "portals/jugendstil_brass_door.png", "door", 13.2, 13.4, 1.55, 90, { wallId: wDormOuter1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 13.2, 7.2, 1.8, 90, { wallId: wDormOuter1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 13.2, 19.6, 1.8, 90, { wallId: wDormOuter1F });
  // West exterior windows for Lounge & Dorms 101-103
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 6.2, 2.0, 1.8, 0, { wallId: wDormOuter1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 2.0, 5.3, 1.8, 90, { wallId: wDormOuter1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 2.0, 11.3, 1.7, 90, { wallId: wDormOuter1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 2.0, 16.7, 1.7, 90, { wallId: wDormOuter1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 2.0, 22.2, 1.7, 90, { wallId: wDormOuter1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 6.2, 25.0, 1.8, 0, { wallId: wDormOuter1F });
  // Interior room doors from Cloister Hallway
  addPortal(f1, "portals/station_oak_door.png", "door", 10.5, 6.2, 1.2, 90, { wallId: wDormHall1F });
  addPortal(f1, "portals/station_oak_door.png", "door", 10.5, 11.3, 1.15, 90, { wallId: wDormHall1F });
  addPortal(f1, "portals/station_oak_door.png", "door", 10.5, 16.7, 1.15, 90, { wallId: wDormHall1F });
  addPortal(f1, "portals/station_oak_door.png", "door", 10.5, 22.1, 1.15, 90, { wallId: wDormHall1F });

  // -------------------------------------------------------------------------
  // EAST WING (1F): CURVED CIRCULAR SOVEREIGN WIZARD TOWER (center 40.5, 13.5 · r 5.4)
  // -------------------------------------------------------------------------
  const towerPoly1F = regularPoly(40.5, 13.5, 5.4, 5.4, 24);
  addPolyFloor(f1, "modular-suite/terrain/temple_mosaic_atrium.png", towerPoly1F);
  const wTower1F = addWall(f1, "core-fantasy/walls/castle_ashlar_wall.png", towerPoly1F, {
    closed: true,
    thickness: 0.38,
  });
  // Grand West Tower Entrance facing Central Quad + 3 stained lancet windows
  addPortal(f1, "portals/jugendstil_brass_door.png", "door", 35.1, 13.5, 1.65, 90, { wallId: wTower1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 40.5, 8.1, 1.7, 0, { wallId: wTower1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 45.9, 13.5, 1.7, 90, { wallId: wTower1F });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 40.5, 18.9, 1.7, 0, { wallId: wTower1F });
  // Brass spiral staircase tucked in SE inner bay (real obstacle Smart Scatter routes around!)
  addObj(f1, "objects/brass_spiral_staircase.png", 43.3, 16.3, 1.95, 1.95, { z: 16 });

  // -------------------------------------------------------------------------
  // OUTBUILDING 1 (NORTH): ARCANE BOTANICAL GREENHOUSE (x: 16.5..31.5, y: 2.0..7.4)
  // -------------------------------------------------------------------------
  const greenhousePoly = rectPts(16.5, 2.0, 31.5, 7.4);
  addPolyFloor(f1, "modular-suite/terrain/garden_brick_patio.png", greenhousePoly);
  const wGreenhouse = addWall(f1, "modular-suite/walls/wall_cemetery_iron.png", greenhousePoly, {
    closed: true,
    thickness: 0.26,
    blocksLight: false,
  });
  addPortal(f1, "portals/jugendstil_brass_door.png", "door", 24.0, 7.4, 1.6, 0, { wallId: wGreenhouse });
  addPortal(f1, "modular-suite/portals/portal_greenhouse_win.png", "window", 19.8, 7.4, 2.4, 0, { wallId: wGreenhouse });
  addPortal(f1, "modular-suite/portals/portal_greenhouse_win.png", "window", 28.2, 7.4, 2.4, 0, { wallId: wGreenhouse });
  addPortal(f1, "modular-suite/portals/portal_greenhouse_win.png", "window", 20.5, 2.0, 2.6, 0, { wallId: wGreenhouse });
  addPortal(f1, "modular-suite/portals/portal_greenhouse_win.png", "window", 27.5, 2.0, 2.6, 0, { wallId: wGreenhouse });
  addPortal(f1, "modular-suite/portals/portal_greenhouse_win.png", "window", 16.5, 4.7, 2.2, 90, { wallId: wGreenhouse });
  addPortal(f1, "modular-suite/portals/portal_greenhouse_win.png", "window", 31.5, 4.7, 2.2, 90, { wallId: wGreenhouse });

  // -------------------------------------------------------------------------
  // OUTBUILDING 2 (SW): OCTAGONAL SPELL-DUELING PAVILION (center 19.2, 22.1)
  // -------------------------------------------------------------------------
  const duelingPoly = regularPoly(19.2, 22.1, 4.3, 3.4, 8, Math.PI / 8);
  addPolyFloor(f1, "modular-suite/terrain/forge_soot_flagstone.png", duelingPoly);
  const wDueling = addWall(f1, "walls/prussian_limestone_wall.png", duelingPoly, {
    closed: true,
    thickness: 0.34,
  });
  addPortal(f1, "modular-suite/portals/portal_crypt_arch.png", "archway", 19.2, 18.96, 2.0, 0, {
    wallId: wDueling,
    closed: false,
    blocksLight: false,
  });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 15.22, 22.1, 1.6, 90, { wallId: wDueling });
  addPortal(f1, "modular-suite/portals/portal_stained_lancet.png", "window", 23.18, 22.1, 1.6, 90, { wallId: wDueling });

  // -------------------------------------------------------------------------
  // OUTBUILDING 3 (SE · 1F): CARETAKER'S LEY-SHED (x: 26.2..33.4, y: 19.0..25.2)
  // -------------------------------------------------------------------------
  const shedPoly = rectPts(26.2, 19.0, 33.4, 25.2);
  addPolyFloor(f1, "core-fantasy/terrain/aged_dark_floorboards.png", shedPoly);
  const wShed = addWall(f1, "modular-suite/walls/wall_barn_timber.png", shedPoly, {
    closed: true,
    thickness: 0.3,
  });
  addPortal(f1, "portals/station_oak_door.png", "door", 29.6, 19.0, 1.35, 0, { wallId: wShed });
  addPortal(f1, "portals/station_mullion_window.png", "window", 33.4, 22.1, 1.6, 90, { wallId: wShed });
  // Staircase up to 2F Owlery Roost
  addObj(f1, "objects/wood_interior_stairs.png", 32.1, 23.9, 1.5, 1.8, { rotDeg: 0, z: 14 });

  // =========================================================================
  // LIVE SMART SCATTER V2 FURNISHING — ALL 9 ZONES ON 1F!
  // =========================================================================
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-lounge",
    name: "1F Student Common Lounge",
    polygon: rectPts(2.0, 2.0, 10.5, 8.6),
    archetypeId: "room-student-lounge",
    seed: 1101,
    colorPaletteId: "sovereign_navy",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-dorm-101",
    name: "Dorm 101 · Tidy Scholar",
    polygon: rectPts(2.0, 8.6, 10.5, 14.0),
    archetypeId: "room-college-dorm",
    seed: 2100,
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-dorm-102",
    name: "Dorm 102 · Alchemist Student",
    polygon: rectPts(2.0, 14.0, 10.5, 19.4),
    archetypeId: "room-college-dorm",
    seed: 2102,
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-dorm-103",
    name: "Dorm 103 · Spell-Duelist",
    polygon: rectPts(2.0, 19.4, 10.5, 25.0),
    archetypeId: "room-college-dorm",
    seed: 2103,
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-tower-sanctum",
    name: "1F Wizard Tower Sanctum",
    polygon: towerPoly1F,
    archetypeId: "room-wizard-sanctum",
    seed: 3101,
    sourceWallId: wTower1F,
    roomPersonality: "archmage_enchanter",
    colorPaletteId: "astral_violet",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-greenhouse",
    name: "Arcane Botanical Greenhouse",
    polygon: greenhousePoly,
    archetypeId: "room-arcane-greenhouse",
    seed: 4101,
    sourceWallId: wGreenhouse,
    colorPaletteId: "verdigris_sage",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-dueling",
    name: "Spell-Dueling Pavilion",
    polygon: duelingPoly,
    archetypeId: "room-dueling-pavilion",
    seed: 5101,
    sourceWallId: wDueling,
    colorPaletteId: "crimson_scholar",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-caretaker",
    name: "Caretaker's Ley-Shed",
    polygon: shedPoly,
    archetypeId: "room-caretaker-shed",
    seed: 6101,
    sourceWallId: wShed,
    colorPaletteId: "amber_parchment",
  });
  furnishLiveZone(f1, assetById, campusSiblings, {
    id: "zone-1f-central-quad",
    name: "Sovereign's Ley Courtyard (Quad)",
    polygon: rectPts(13.8, 7.8, 34.6, 18.6),
    archetypeId: "room-ley-courtyard",
    seed: 7101,
    colorPaletteId: "sovereign_navy",
  });

  // Extra hallway & gate accent lights on 1F
  addLight(f1, "Cloister Corridor Lamp N", 11.8, 8.8, 5.2, "#FBBF24", 0.72, false);
  addLight(f1, "Cloister Corridor Lamp S", 11.8, 18.5, 5.2, "#FBBF24", 0.72, false);
  addLight(f1, "South Gate Ley Lantern W", 22.3, 25.4, 5.0, "#38BDF8", 0.8, false);
  addLight(f1, "South Gate Ley Lantern E", 26.7, 25.4, 5.0, "#38BDF8", 0.8, false);
  addLight(f1, "Wizard Tower Entry Lamp N", 34.4, 11.4, 4.8, "#38BDF8", 0.78, false);
  addLight(f1, "Wizard Tower Entry Lamp S", 34.4, 15.6, 4.8, "#38BDF8", 0.78, false);

  // 1F DM Secret Notes (6 pins)
  addNote(
    f1,
    24.2,
    13.2,
    "SECRET",
    "Forbidden Ley-Tap Beneath the Obelisk",
    "A hairline brass seam around the obelisk plinth unlocks with the Caretaker's tri-prong wrench (DC 15 Investigation), revealing an illicit ley-siphon draining 12% of the College's weave toward the city sewer grid.",
    "The cyan crystal hums against your teeth; beneath the plinth's engraved runes, a faint rhythmic clicking echoes from below.",
    "#38BDF8",
  );
  addNote(
    f1,
    6.2,
    16.7,
    "HAZARD",
    "Dorm 102 · Volatile Aether Tincture",
    "Sophomore alchemist Mira Kess left a pressurized copper distillation coil simmering unattended. Any thunder or fire damage within 10 ft triggers a 15 ft foam-and-force burst (DC 13 Dex save, 2d6 force, room turns slick).",
    "Glass coils bubble with luminous teal vapor across a slate fume desk; notes scribbled in frantic shorthand warn: 'DO NOT EXTINGUISH BELOW 40 BAR!'",
    "#F59E0B",
  );
  addNote(
    f1,
    24.0,
    4.6,
    "LORE",
    "Conservatory · Silenced Mandrake Bed",
    "Glass bell-jar cloches dampen the potted mandrakes' wails. Shattering two or more jars during combat forces all creatures in the greenhouse to make a DC 13 Con save or become Stunned for 1 round.",
    "Humid air fragrant with ozone and wet loam greets you; cobalt-violet ley-orchids pulse softly beneath misting copper pipes.",
    "#10B981",
  );
  addNote(
    f1,
    19.2,
    22.1,
    "TRAP",
    "Dueling Pavilion · Hair-Trigger Ward Ring",
    "The ward ring is still armed from last night's unauthorized duel. Stepping across the outer brass glyph without speaking 'Sovereign Accord' triggers a non-lethal kinetic shove (DC 14 Str save or knocked 10 ft prone).",
    "Scorch marks streak the dark flagstones around a gleaming concentric arena ring; cyan braziers flare as you cross the threshold.",
    "#EF4444",
  );
  addNote(
    f1,
    40.5,
    13.5,
    "NPC",
    "Wizard Tower 1F · Archivist Orren Vane",
    "Archivist Vane monitors the ley-conduit scrying console. He suspects the Senior Prefect of forging nocturnal Owlery dispatches and will trade a Tower passkey for proof from 2F.",
    "Towering curved bookshelves embrace the circular stone wall like an amphitheater of leather-bound grimoires and floating blue crystals.",
    "#A855F7",
  );
  addNote(
    f1,
    29.6,
    22.2,
    "TREASURE",
    "Caretaker's Shed · Brass Ley-Master Wrench",
    "Hanging behind the caretaker's lantern rack is a masterwork brass ley-wrench (+1 to Thieves' Tools / Arcana checks on Sovereign locks & conduits) plus 2 vials of stabilized cyan aether oil.",
    "Smells of machine oil, wet terracotta, and ozone. Rows of brass wrenches and storm lanterns line the timber wall beside stacked crates.",
    "#EAB308",
  );

  // =========================================================================
  // FLOOR 2F — UPPER DORMS (201-203 + PREFECT), ASTRAL OBSERVATORY & OWLERY
  // =========================================================================
  addPolyFloor(f2, "terrain/upper_marble_promenade.png", rectPts(10.5, 2.0, 13.2, 25.0));
  addPolyFloor(f2, "terrain/herringbone_parquet.png", rectPts(2.0, 2.0, 10.5, 8.6));
  addPolyFloor(f2, "modular-suite/terrain/school_light_pine.png", rectPts(2.0, 8.6, 10.5, 14.0));
  addPolyFloor(f2, "core-fantasy/terrain/tavern_oak_planks.png", rectPts(2.0, 14.0, 10.5, 19.4));
  addPolyFloor(f2, "modular-suite/terrain/funeral_dark_parquet.png", rectPts(2.0, 19.4, 10.5, 25.0));

  addPath(
    f2,
    "modular-suite/paths/path_braided_runner.png",
    [
      { x: 11.85, y: 6.2 },
      { x: 11.85, y: 23.8 },
    ],
    1.05,
    { blocksScatter: false },
  );
  addObj(f2, "objects/wood_interior_stairs.png", 11.85, 3.8, 2.0, 2.6, { rotDeg: 0, z: 13 });

  const wDormOuter2F = addWall(f2, "walls/prussian_limestone_wall.png", rectPts(2.0, 2.0, 13.2, 25.0), {
    closed: true,
    thickness: 0.36,
  });
  const wDormHall2F = addWall(
    f2,
    "core-fantasy/walls/mansion_wainscot_wall.png",
    [
      { x: 10.5, y: 2.0 },
      { x: 10.5, y: 25.0 },
    ],
    { thickness: 0.24 },
  );
  addWall(
    f2,
    "core-fantasy/walls/mansion_wainscot_wall.png",
    [
      { x: 2.0, y: 8.6 },
      { x: 10.5, y: 8.6 },
    ],
    { thickness: 0.24 },
  );
  addWall(
    f2,
    "core-fantasy/walls/mansion_wainscot_wall.png",
    [
      { x: 2.0, y: 14.0 },
      { x: 10.5, y: 14.0 },
    ],
    { thickness: 0.24 },
  );
  addWall(
    f2,
    "core-fantasy/walls/mansion_wainscot_wall.png",
    [
      { x: 2.0, y: 19.4 },
      { x: 10.5, y: 19.4 },
    ],
    { thickness: 0.24 },
  );

  // 2F Overlooking East & West Lancet Windows + Room Doors
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 13.2, 7.2, 1.8, 90, { wallId: wDormOuter2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 13.2, 13.4, 1.8, 90, { wallId: wDormOuter2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 13.2, 19.6, 1.8, 90, { wallId: wDormOuter2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 6.2, 2.0, 1.8, 0, { wallId: wDormOuter2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 2.0, 5.3, 1.8, 90, { wallId: wDormOuter2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 2.0, 11.3, 1.7, 90, { wallId: wDormOuter2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 2.0, 16.7, 1.7, 90, { wallId: wDormOuter2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 2.0, 22.2, 1.7, 90, { wallId: wDormOuter2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 6.2, 25.0, 1.8, 0, { wallId: wDormOuter2F });
  addPortal(f2, "portals/station_oak_door.png", "door", 10.5, 6.2, 1.2, 90, { wallId: wDormHall2F });
  addPortal(f2, "portals/station_oak_door.png", "door", 10.5, 11.3, 1.15, 90, { wallId: wDormHall2F });
  addPortal(f2, "portals/station_oak_door.png", "door", 10.5, 16.7, 1.15, 90, { wallId: wDormHall2F });
  addPortal(f2, "portals/station_oak_door.png", "door", 10.5, 22.1, 1.15, 90, { wallId: wDormHall2F });

  // EAST WING (2F): CIRCULAR ASTRAL OBSERVATORY (center 40.5, 13.5 · r 5.2)
  const towerPoly2F = regularPoly(40.5, 13.5, 5.2, 5.2, 24);
  addPolyFloor(f2, "modular-suite/terrain/mausoleum_marble.png", towerPoly2F);
  const wTower2F = addWall(f2, "core-fantasy/walls/castle_ashlar_wall.png", towerPoly2F, {
    closed: true,
    thickness: 0.36,
  });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 35.3, 13.5, 1.8, 90, { wallId: wTower2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 40.5, 8.3, 1.8, 0, { wallId: wTower2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 45.7, 13.5, 1.8, 90, { wallId: wTower2F });
  addPortal(f2, "modular-suite/portals/portal_stained_lancet.png", "window", 40.5, 18.7, 1.8, 0, { wallId: wTower2F });
  addObj(f2, "objects/brass_spiral_staircase.png", 43.1, 16.1, 1.9, 1.9, { z: 16 });

  // SE OUTBUILDING (2F): OCTAGONAL OWLERY & FAMILIAR ROOST (center 29.8, 22.1 · r 3.6)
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
  addObj(f2, "objects/wood_interior_stairs.png", 31.6, 23.7, 1.4, 1.6, { rotDeg: 0, z: 14 });

  // LIVE SMART SCATTER V2 FURNISHING — ALL 6 ZONES ON 2F!
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "zone-2f-prefect",
    name: "2F Senior Prefect Suite",
    polygon: rectPts(2.0, 2.0, 10.5, 8.6),
    archetypeId: "room-prefect-suite",
    seed: 8101,
    colorPaletteId: "crimson_scholar",
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "zone-2f-dorm-201",
    name: "Dorm 201 · Botanist Student",
    polygon: rectPts(2.0, 8.6, 10.5, 14.0),
    archetypeId: "room-college-dorm",
    seed: 2201,
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "zone-2f-dorm-202",
    name: "Dorm 202 · Shared Bunk Dorm",
    polygon: rectPts(2.0, 14.0, 10.5, 19.4),
    archetypeId: "room-college-dorm",
    seed: 2202,
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "zone-2f-dorm-203",
    name: "Dorm 203 · Astronomer Student",
    polygon: rectPts(2.0, 19.4, 10.5, 25.0),
    archetypeId: "room-college-dorm",
    seed: 2203,
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "zone-2f-observatory",
    name: "2F Circular Astral Observatory",
    polygon: towerPoly2F,
    archetypeId: "room-astral-observatory",
    seed: 9101,
    sourceWallId: wTower2F,
    colorPaletteId: "astral_violet",
  });
  furnishLiveZone(f2, assetById, campusSiblings, {
    id: "zone-2f-owlery",
    name: "2F Owlery & Familiar Roost",
    polygon: owleryPoly,
    archetypeId: "room-owlery-roost",
    seed: 9201,
    sourceWallId: wOwlery,
    colorPaletteId: "amber_parchment",
  });

  addLight(f2, "2F Cloister Corridor Lamp N", 11.8, 8.8, 5.2, "#FBBF24", 0.72, false);
  addLight(f2, "2F Cloister Corridor Lamp S", 11.8, 18.5, 5.2, "#FBBF24", 0.72, false);

  // 2F DM Secret Notes (4 pins)
  addNote(
    f2,
    6.2,
    5.3,
    "SECRET",
    "Prefect Suite · Forged Sovereign Charter",
    "Hidden inside the Senior Prefect's locked desk blotter (DC 14 Sleight of Hand / Thieves' Tools) sits a crimson-waxed writ authorizing secret nocturnal ley-harvesting.",
    "Rich mahogany wainscoting and gilded candlelight set this spacious chamber apart from the bustling student dorms below.",
    "#F43F5E",
  );
  addNote(
    f2,
    6.2,
    22.2,
    "LORE",
    "Dorm 203 · Stargazer's Eclipse Chart",
    "Star charts pinned near the brass telescope prove the Ley Obelisk's resonance spikes exactly at midnight during tonight's crescent conjunction.",
    "A polished brass telescope stands aimed through the tall western lancet window, surrounded by rolled celestial charts and violet candlelight.",
    "#8B5CF6",
  );
  addNote(
    f2,
    40.5,
    13.5,
    "AMBUSH",
    "Astral Observatory · Unbound Star-Wisp Guardians",
    "Two Star-Wisp Constructs detach from the spinning Astral Orrery if anyone touches the planar chalk circle without wearing a College signet ring.",
    "A towering brass orrery turns silently over an illuminated chalk ritual ring at the heart of the circular stone observatory.",
    "#38BDF8",
  );
  addNote(
    f2,
    29.8,
    22.1,
    "TREASURE",
    "Owlery Roost · Intercepted Sovereign Dispatch",
    "A snowy owl perched on the north rail carries a ciphered brass scroll tube containing 45 gp in guild promissory notes and the passphrase 'Sovereign Accord'.",
    "Cool night air sweeps through open stone arches; pairs of snowy and barn owls swivel solemn golden eyes from straw-lined oak perches.",
    "#F59E0B",
  );

  // =========================================================================
  // FLOOR ROOF (+28ft) — SOVEREIGN SLATE, VERDIGRIS SPIRE & GLASS CONSERVATORY
  // =========================================================================
  // 1. West Dormitory Hall steep dark slate gable roof
  fRoof.roofs.push({
    id: uid("roof"),
    style: "gable",
    assetId: "modular-suite/terrain/slate_shingle_roof.png",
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
    dropShadow: 0.65,
    shadowDistanceCells: 0.85,
    textureScale: 1.0,
    weathering: 0.25,
    opacity: 0.96,
    recolor: mkTint("#314259", 0.35, "tint", 0.92),
  });

  // 2. East Wizard Tower dramatic 12-faceted Verdigris Copper Cone Spire
  fRoof.roofs.push({
    id: uid("roof"),
    style: "cone",
    assetId: "modular-suite/terrain/slate_shingle_roof.png",
    points: [
      { x: 40.5, y: 13.5 },
      { x: 46.5, y: 13.5 },
    ],
    widthCells: 12.0,
    coneFacets: 12,
    sunAngleDeg: 315,
    slopeShade: 0.78,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.22,
    eaveTrim: true,
    dropShadow: 0.75,
    shadowDistanceCells: 1.1,
    textureScale: 0.9,
    weathering: 0.28,
    opacity: 0.98,
    recolor: mkTint("#2D7F76", 0.68, "tint", 1.02, 1.15),
  });

  // 3. North Botanical Greenhouse translucent Iron-and-Glass Gable Roof
  fRoof.roofs.push({
    id: uid("roof"),
    style: "gable",
    assetId: "modular-suite/terrain/clinic_white_tile.png",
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
    opacity: 0.56,
    recolor: mkTint("#7DD3FC", 0.58, "tint", 1.05, 0.85),
  });

  // 4. SW Spell-Dueling Pavilion Octagonal Charcoal Slate Roof
  fRoof.roofs.push({
    id: uid("roof"),
    style: "cone",
    assetId: "terrain/slate_rooftop_tiles.png",
    points: [
      { x: 19.2, y: 22.1 },
      { x: 23.8, y: 22.1 },
    ],
    widthCells: 9.2,
    coneFacets: 8,
    sunAngleDeg: 315,
    slopeShade: 0.7,
    ridgeCapStyle: "stone",
    ridgeCapWidthCells: 0.22,
    eaveTrim: true,
    dropShadow: 0.6,
    shadowDistanceCells: 0.75,
    textureScale: 0.95,
    weathering: 0.25,
    opacity: 0.96,
  });

  // 5. SE Owlery Tower Octagonal Bronze-Slate Spire Roof
  fRoof.roofs.push({
    id: uid("roof"),
    style: "cone",
    assetId: "modular-suite/terrain/slate_shingle_roof.png",
    points: [
      { x: 29.8, y: 22.1 },
      { x: 34.0, y: 22.1 },
    ],
    widthCells: 8.4,
    coneFacets: 8,
    sunAngleDeg: 315,
    slopeShade: 0.74,
    ridgeCapStyle: "copper",
    ridgeCapWidthCells: 0.2,
    eaveTrim: true,
    dropShadow: 0.65,
    shadowDistanceCells: 0.9,
    textureScale: 0.9,
    weathering: 0.32,
    opacity: 0.97,
    recolor: mkTint("#4A5568", 0.35, "tint", 0.95),
  });

  // Roof Spire Ley Beacon, Cool Silver-Indigo Grazing Moonlight & 2 Roof DM Notes
  addObj(fRoof, "modular-suite/props/sovereign_college/slc_ley_crystal_spire.png", 40.5, 13.5, 1.35, 1.35, { z: 25 });
  addLight(fRoof, "Tower Spire Ley Beacon", 40.5, 13.5, 9.5, "#38BDF8", 0.95, false);
  addLight(fRoof, "Roof Moonlight Grazing West Dorms", 7.6, 13.5, 16.0, "#93C5FD", 0.52, false);
  addLight(fRoof, "Roof Moonlight Grazing Greenhouse", 24.0, 4.7, 11.5, "#67E8F9", 0.65, false);
  addLight(fRoof, "Roof Moonlight Grazing Pavilions", 24.5, 22.1, 13.0, "#818CF8", 0.48, false);

  addNote(
    fRoof,
    24.0,
    4.7,
    "SECRET",
    "Greenhouse Skylight Infiltration Hatch",
    "One unlatched iron glass pane along the south ridge permits a quiet rope drop directly onto the central orchid planter (DC 12 Acrobatics).",
    "Moonlight gleams across frosted conservatory glass panels; faint cyan luminescence pulses from the botanical beds below.",
    "#38BDF8",
  );
  addNote(
    fRoof,
    40.5,
    13.5,
    "HAZARD",
    "Verdigris Spire · Ley Lightning Finial",
    "Arcing cyan energy leaps across the verdigris spire whenever spells of 3rd level or higher are cast on the rooftop (DC 14 Dex save or 2d6 lightning).",
    "The tall verdigris copper turret rises above the slate dormitories, crowned with a humming crystal lightning rod.",
    "#A855F7",
  );

  // =========================================================================
  // ASSEMBLE 3-FLOOR DOCUMENT (Exact multi-floor visibility & layer kinds!)
  // =========================================================================
  const levels: MapLevel[] = [
    {
      id: "lv-1f",
      name: "1F · Grounds, Dorms & Outbuildings",
      shortCode: "1F",
      kind: "ground",
      elevationFt: 0,
      visible: true,
    },
    {
      id: "lv-2f",
      name: "2F · Upper Dorms, Observatory & Owlery",
      shortCode: "2F",
      kind: "upper",
      elevationFt: 14,
      visible: false,
    },
    {
      id: "lv-roof",
      name: "ROOF · Spires & Glass Conservatory",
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
        name: `${code} Floors & Grounds`,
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
        name: `${code} Walkways & Ley Conduits`,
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
      // Portals MUST live inside kind: "walls" so SceneRenderer cuts crisp openings & renders every door/window!
      out.push({
        id: `ly-${lvId}-walls`,
        name: `${code} Walls, Doors & Lancet Windows`,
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
    if (d.objects.length > 0) {
      out.push({
        id: `ly-${lvId}-objects`,
        name: `${code} Stairs & Landmarks`,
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
        name: `${code} Smart Scatter Rooms`,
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
    if (d.roofs.length > 0) {
      out.push({
        id: `ly-${lvId}-roofs`,
        name: `${code} Slate, Glass & Verdigris Roofs`,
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
    ...buildFloorLayers("lv-1f", "1F", f1),
    ...buildFloorLayers("lv-2f", "2F", f2),
    ...buildFloorLayers("lv-roof", "ROOF", fRoof),
  ];

  const doc: DcMapDocument = {
    schemaVersion: "1.0.0",
    id: "map-sovereign-ley-college-3f",
    mode: "battlemap",
    meta: {
      title: "Sovereign's Ley College Courtyard (3F)",
      author: "Dice Chaos Compass — Smart Scatter v2",
      createdAt: "2026-11-27T08:00:00.000Z",
      updatedAt: "2026-11-27T08:00:00.000Z",
      tags: ["sovereign", "college", "wizard_tower", "dormitory", "courtyard", "smart_scatter_v2"],
    },
    canvas: {
      widthCells: 48,
      heightCells: 27,
      ppi: 256,
      baseTerrainAssetId: "modular-suite/terrain/graveyard_moss_grass.png",
      baseTerrainTransparent: false,
      targetProfile: {
        kind: "tv",
        label: '55" 4K Tabletop TV (1.0" grid)',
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
        opacity: 0.16,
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
          name: "Golden Cloister Afternoon",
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
    activeLayerId: "ly-lv-1f-scatter",
    layers,
  };

  return doc;
}

function main() {
  const doc = buildSovereignCollegeDocument();
  const outPath = path.resolve("src/data/sovereignCollegeDoc.json");
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2), "utf8");

  const allZones = doc.layers.flatMap((l) => l.scatterZones ?? []);
  const totalScattered = allZones.reduce((sum, z) => sum + z.placements.length, 0);
  const totalLights = doc.layers.reduce((sum, l) => sum + (l.lights?.length ?? 0), 0);
  const totalNotes = doc.layers.reduce((sum, l) => sum + (l.dmNotes?.length ?? 0), 0);
  console.log(`Built Sovereign's Ley College Courtyard -> ${outPath}`);
  console.log(`  Live Smart Scatter Zones: ${allZones.length} (${totalScattered} procedural props)`);
  for (const z of allZones) {
    console.log(
      `    - ${z.name}: ${z.placements.length} props | mode=${z.layoutMode} | personality=${z.roomPersonality} | palette=${z.colorPaletteId}`,
    );
  }
  console.log(`  Lights: ${totalLights} | DM Notes: ${totalNotes}`);
}

main();
