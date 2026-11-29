import {
  DEFAULT_RECOLOR,
  type DmNotePin,
  type LightNode,
  type MapLayer,
  type ObjectStamp,
  type PortalNode,
  type SplinePath,
  type TerrainStroke,
  type WallSegment,
} from "@/types/map";

function mkB1Prop(
  id: string,
  assetId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: {
    rot?: number;
    z?: number;
    shadow?: boolean;
    flipX?: boolean;
    flipY?: boolean;
    opacity?: number;
    tintHex?: string;
  },
): ObjectStamp {
  return {
    id,
    assetId,
    x,
    y,
    widthCells: w,
    heightCells: h,
    rotationRad: opts?.rot ?? 0,
    flipX: opts?.flipX ?? false,
    flipY: opts?.flipY ?? false,
    opacity: opts?.opacity ?? 1,
    castsShadow: opts?.shadow ?? true,
    locked: false,
    recolor: opts?.tintHex
      ? { ...DEFAULT_RECOLOR, enabled: true, mode: "auto" as const, tintHex: opts.tintHex, strength: 1.0 }
      : { ...DEFAULT_RECOLOR },
    zOrder: opts?.z ?? 14,
  };
}

function mkB1Light(
  id: string,
  name: string,
  x: number,
  y: number,
  radiusCells: number,
  intensity: number,
  colorHex: string,
  opts?: { castShadows?: boolean; flicker?: boolean; coneAngleDeg?: number; directionRad?: number },
): LightNode {
  return {
    id,
    name,
    x,
    y,
    radiusCells,
    intensity,
    colorHex,
    castShadows: opts?.castShadows ?? true,
    coneAngleDeg: opts?.coneAngleDeg ?? 360,
    directionRad: opts?.directionRad ?? 0,
    flicker: opts?.flicker ?? false,
  };
}

/**
 * Complete Sovereign-grade Level B1 (-12 ft) stack:
 *  - NW: Smuggler Speakeasy, Absinthe Bar & Counterfeit Printing Cellar (aligned to 1F NW stairs @ 2.0, 5.0)
 *  - SW: Bakery Cold-Storage Ice Vault & Coal Smuggling Cellar (aligned to 1F SW bakehouse stairs @ 1.8, 24.4)
 *  - Center: Flooded Municipal Sewer Cistern with mossy piers, brick culvert outfalls, brass sluice gate,
 *    clogged iron trash rack, curved maintenance catwalk, smuggler rowboat jetty, ley-line rift & glow flora
 *  - East: Armored Oberstadt Aether Undercroft & Clarifier Sump Vault (aligned to 1F spiral stairs @ 45.4, 19.0)
 */
export function createFunicularB1Layers(): MapLayer[] {
  const b1Terrains: TerrainStroke[] = [
    // NW Smuggler Speakeasy & Counterfeit Cellar — Crisp damp concrete slab
    {
      id: "ts-b1-cellar-floor",
      assetId: "modular-suite/terrain/harmony/flr_damp_basement_concrete.png",
      shape: "polygon",
      points: [
        { x: 0.6, y: 0.8 },
        { x: 10.6, y: 0.8 },
        { x: 10.6, y: 9.8 },
        { x: 0.6, y: 9.8 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
    // NW Curved Brick Connector Tunnel descending into the West Cistern Landing
    {
      id: "ts-b1-tunnel-nw",
      assetId: "modular-suite/terrain/harmony/flr_mossy_crypt_tomb_slabs.png",
      shape: "polygon",
      points: [
        { x: 7.4, y: 9.6 },
        { x: 10.6, y: 9.6 },
        { x: 13.8, y: 11.4 },
        { x: 14.0, y: 15.6 },
        { x: 11.4, y: 15.4 },
        { x: 9.0, y: 13.5 },
      ],
      radiusCells: 0,
      opacity: 0.98,
      softness: 0,
    },
    // SW Bakery Ice-Vault & Smuggler Coal Cellar (directly beneath 1F SW Corner Bakery!)
    {
      id: "ts-b1-bakery-ice-vault",
      assetId: "modular-suite/terrain/harmony/flr_mossy_crypt_tomb_slabs.png",
      shape: "polygon",
      points: [
        { x: 0.6, y: 17.6 },
        { x: 9.8, y: 17.6 },
        { x: 9.8, y: 26.3 },
        { x: 0.6, y: 26.3 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
    // SW Packed-earth coal bin floor inset on west side of Bakery Cellar
    {
      id: "ts-b1-coal-earth-inset",
      assetId: "modular-suite/terrain/harmony/flr_worn_cellar_earth.png",
      shape: "polygon",
      points: [
        { x: 0.8, y: 17.8 },
        { x: 4.8, y: 17.8 },
        { x: 4.8, y: 22.8 },
        { x: 0.8, y: 22.8 },
      ],
      radiusCells: 0,
      opacity: 0.92,
      softness: 0,
    },
    // SW Breached Masonry Sewer Culvert Passage linking Bakery Ice-Vault to South Cistern Jetty
    {
      id: "ts-b1-tunnel-sw",
      assetId: "modular-suite/terrain/harmony/flr_damp_basement_concrete.png",
      shape: "polygon",
      points: [
        { x: 9.6, y: 18.2 },
        { x: 13.8, y: 18.0 },
        { x: 13.8, y: 20.8 },
        { x: 9.6, y: 21.0 },
      ],
      radiusCells: 0,
      opacity: 0.96,
      softness: 0,
    },
    // East Oberstadt Armored Aether Undercroft — Riveted Brass Engine Decking
    {
      id: "ts-b1-upper-vault",
      assetId: "modular-suite/terrain/harmony/flr_brass_engine_deck.png",
      shape: "polygon",
      points: [
        { x: 36.6, y: 6.8 },
        { x: 47.0, y: 6.8 },
        { x: 47.0, y: 20.6 },
        { x: 36.6, y: 20.6 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
    // East Undercroft Sump Trench Grating & East Cistern Bulkhead Apron
    {
      id: "ts-b1-upper-grating",
      assetId: "modular-suite/terrain/harmony/flr_steel_factory_grating.png",
      shape: "polygon",
      points: [
        { x: 34.4, y: 11.9 },
        { x: 42.4, y: 11.9 },
        { x: 42.4, y: 15.1 },
        { x: 34.4, y: 15.1 },
      ],
      radiusCells: 0,
      opacity: 0.96,
      softness: 0,
    },
    // East Undercroft South Inspection Archive Bay — Dark Slate Slabs
    {
      id: "ts-b1-upper-archive",
      assetId: "modular-suite/terrain/harmony/flr_dark_slate_hall_slabs.png",
      shape: "polygon",
      points: [
        { x: 36.8, y: 16.0 },
        { x: 46.8, y: 16.0 },
        { x: 46.8, y: 20.4 },
        { x: 36.8, y: 20.4 },
      ],
      radiusCells: 0,
      opacity: 0.98,
      softness: 0,
    },
  ];

  const b1Paths: SplinePath[] = [
    // Main Sweeping Curved Subterranean Maintenance Catwalk crossing the Flooded Cistern
    {
      id: "path-b1-smuggler-catwalk",
      assetId: "paths/maintenance_catwalk.png",
      points: [
        { x: 12.2, y: 13.5 },
        { x: 18.2, y: 11.2 },
        { x: 24.0, y: 12.2 },
        { x: 29.8, y: 15.2 },
        { x: 36.6, y: 13.5 },
      ],
      widthCells: 1.45,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 1,
      blocksScatter: true,
    },
    // South Timber Boardwalk Spur from SW Breached Culvert to Smuggler Rowboat Jetty
    {
      id: "path-b1-south-boardwalk",
      assetId: "modular-suite/paths/harmony/path_wooden_boardwalk.png",
      points: [
        { x: 10.0, y: 19.4 },
        { x: 13.6, y: 19.4 },
        { x: 16.4, y: 19.0 },
      ],
      widthCells: 1.15,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.96,
      blocksScatter: false,
    },
    // North & South Glowing Cyan Ley-Line Trunk Mains feeding the East Turbine
    {
      id: "path-b1-ley-main-n",
      assetId: "paths/aether_power_conduit.png",
      points: [
        { x: 14.0, y: 8.6 },
        { x: 24.0, y: 8.2 },
        { x: 33.8, y: 10.6 },
        { x: 39.4, y: 11.6 },
      ],
      widthCells: 0.65,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.96,
      blocksScatter: false,
    },
    {
      id: "path-b1-ley-main-s",
      assetId: "paths/aether_power_conduit.png",
      points: [
        { x: 14.0, y: 18.2 },
        { x: 24.0, y: 18.6 },
        { x: 33.8, y: 16.0 },
        { x: 39.4, y: 12.8 },
      ],
      widthCells: 0.65,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.96,
      blocksScatter: false,
    },
    // High-Voltage Sovereign Violet Feed from Clarifier Tank to Capacitor Bank
    {
      id: "path-b1-violet-ley",
      assetId: "modular-suite/paths/harmony/path_aether_violet_leyline.png",
      points: [
        { x: 39.4, y: 11.6 },
        { x: 42.4, y: 9.0 },
        { x: 44.6, y: 9.0 },
      ],
      widthCells: 0.42,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.94,
      blocksScatter: false,
    },
    // Riveted Twin Copper Steam Pipes along the East Undercroft Perimeter
    {
      id: "path-b1-copper-steam",
      assetId: "modular-suite/paths/harmony/path_copper_twin_steam_pipes.png",
      points: [
        { x: 37.4, y: 7.4 },
        { x: 46.2, y: 7.4 },
        { x: 46.2, y: 15.2 },
      ],
      widthCells: 0.56,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.95,
      blocksScatter: false,
    },
    // Cast-Iron Municipal Water Main feeding the Sluice Valve & Clarifier
    {
      id: "path-b1-water-main",
      assetId: "modular-suite/paths/harmony/path_iron_water_main.png",
      points: [
        { x: 13.8, y: 6.2 },
        { x: 24.0, y: 5.2 },
        { x: 35.0, y: 6.4 },
        { x: 37.5, y: 8.6 },
      ],
      widthCells: 0.52,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.9,
      blocksScatter: false,
    },
    // Wet Stone Runoff Gutters draining both west cellars into the cistern
    {
      id: "path-b1-runoff-nw",
      assetId: "modular-suite/paths/harmony/path_sewer_stone_runoff.png",
      points: [
        { x: 9.6, y: 9.8 },
        { x: 11.4, y: 12.2 },
        { x: 13.4, y: 13.4 },
      ],
      widthCells: 0.62,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.85,
      blocksScatter: false,
    },
    {
      id: "path-b1-runoff-sw",
      assetId: "modular-suite/paths/harmony/path_sewer_stone_runoff.png",
      points: [
        { x: 7.4, y: 19.75 },
        { x: 10.2, y: 19.65 },
        { x: 13.4, y: 19.4 },
      ],
      widthCells: 0.56,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.82,
      blocksScatter: false,
    },
  ];

  const b1Walls: WallSegment[] = [
    // NW Smuggler Speakeasy & Bootleg Cellar Perimeter
    {
      id: "w-b1-cellar",
      assetId: "modular-suite/walls/harmony/wall_victorian_soot_brick.png",
      points: [
        { x: 0.6, y: 0.8 },
        { x: 10.6, y: 0.8 },
        { x: 10.6, y: 9.8 },
        { x: 0.6, y: 9.8 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.48,
      blocksLight: true,
    },
    // NW Interior Partition separating Stairwell/Pantry from Backroom Speakeasy & Press
    {
      id: "w-b1-cellar-div",
      assetId: "modular-suite/walls/harmony/wall_sewer_slimy_brick.png",
      points: [
        { x: 4.5, y: 0.8 },
        { x: 4.5, y: 6.0 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.34,
      blocksLight: true,
    },
    // Curved Brick Sewer Tunnel Walls funneling NW Cellar to Cistern
    {
      id: "w-b1-tunnel-n",
      assetId: "modular-suite/walls/harmony/wall_sewer_slimy_brick.png",
      points: [
        { x: 10.6, y: 9.8 },
        { x: 12.4, y: 10.8 },
        { x: 13.6, y: 11.4 },
      ],
      closed: false,
      curved: true,
      thicknessCells: 0.44,
      blocksLight: true,
    },
    {
      id: "w-b1-tunnel-s",
      assetId: "modular-suite/walls/harmony/wall_sewer_slimy_brick.png",
      points: [
        { x: 7.4, y: 9.8 },
        { x: 9.4, y: 13.6 },
        { x: 13.4, y: 15.6 },
      ],
      closed: false,
      curved: true,
      thicknessCells: 0.44,
      blocksLight: true,
    },
    // SW Bakery Cold-Storage Ice Vault & Coal Cellar Perimeter
    {
      id: "w-b1-bakery-vault",
      assetId: "modular-suite/walls/harmony/wall_sewer_slimy_brick.png",
      points: [
        { x: 0.6, y: 17.6 },
        { x: 9.8, y: 17.6 },
        { x: 9.8, y: 26.3 },
        { x: 0.6, y: 26.3 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.46,
      blocksLight: true,
    },
    // SW Interior Timber Shoring dividing Coal Bin from Ice-Vault
    {
      id: "w-b1-bakery-div",
      assetId: "modular-suite/walls/harmony/wall_mine_timber_shoring.png",
      points: [
        { x: 4.9, y: 17.6 },
        { x: 4.9, y: 22.8 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.3,
      blocksLight: true,
    },
    // SW Culvert Tunnel Walls linking Ice Vault to South Cistern Jetty
    {
      id: "w-b1-sw-tunnel-n",
      assetId: "modular-suite/walls/harmony/wall_sewer_slimy_brick.png",
      points: [
        { x: 9.8, y: 17.85 },
        { x: 13.4, y: 17.75 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.4,
      blocksLight: true,
    },
    {
      id: "w-b1-sw-tunnel-s",
      assetId: "modular-suite/walls/harmony/wall_sewer_slimy_brick.png",
      points: [
        { x: 9.8, y: 21.0 },
        { x: 13.4, y: 21.0 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.4,
      blocksLight: true,
    },
    // Oberstadt Heavy Armored Aether Undercroft Vault Perimeter
    {
      id: "w-b1-upper-vault",
      assetId: "modular-suite/walls/harmony/wall_aether_violet_bulkhead.png",
      points: [
        { x: 36.6, y: 6.8 },
        { x: 47.0, y: 6.8 },
        { x: 47.0, y: 20.6 },
        { x: 36.6, y: 20.6 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.48,
      blocksLight: true,
    },
    // East Undercroft Interior Riveted Copper Partition dividing Turbine Sump from Inspector Archive
    {
      id: "w-b1-upper-div",
      assetId: "modular-suite/walls/harmony/wall_copper_boiler_riveted.png",
      points: [
        { x: 36.6, y: 15.8 },
        { x: 43.2, y: 15.8 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.34,
      blocksLight: true,
    },
    // Curved Algae-Crusted Cistern Retaining Walls North & South
    {
      id: "w-b1-cistern-n",
      assetId: "modular-suite/walls/harmony/wall_canal_algae_stone.png",
      points: [
        { x: 13.2, y: 5.5 },
        { x: 24.0, y: 4.5 },
        { x: 35.2, y: 5.5 },
      ],
      closed: false,
      curved: true,
      thicknessCells: 0.52,
      blocksLight: true,
    },
    {
      id: "w-b1-cistern-s",
      assetId: "modular-suite/walls/harmony/wall_canal_algae_stone.png",
      points: [
        { x: 13.2, y: 21.5 },
        { x: 24.0, y: 22.5 },
        { x: 35.2, y: 21.5 },
      ],
      closed: false,
      curved: true,
      thicknessCells: 0.52,
      blocksLight: true,
    },
  ];

  const b1Portals: PortalNode[] = [
    // Reinforced Oak Smuggler Door opening from NW Speakeasy into Sewer Tunnel
    {
      id: "p-b1-cellar-door",
      assetId: "modular-suite/portals/harmony/door_dungeon_oak_reinforced.png",
      kind: "door",
      wallId: "w-b1-cellar",
      x: 9.0,
      y: 9.8,
      rotationRad: 0,
      widthCells: 1.6,
      closed: false,
      locked: false,
      blocksLightWhenClosed: true,
    },
    // Breached Stone Smuggler Archway from SW Bakery Ice-Vault into South Culvert
    {
      id: "p-b1-sw-breach",
      assetId: "modular-suite/portals/harmony/arch_mossy_ruin_breach.png",
      kind: "door",
      wallId: "w-b1-bakery-vault",
      x: 9.8,
      y: 19.6,
      rotationRad: Math.PI / 2,
      widthCells: 1.9,
      closed: false,
      locked: false,
      blocksLightWhenClosed: false,
    },
    // Heavy Magi-Punk Aether Iris Bulkhead guarding the Oberstadt Undercroft
    {
      id: "p-b1-vault-hatch",
      assetId: "modular-suite/portals/harmony/door_magipunk_aether_iris.png",
      kind: "hatch",
      wallId: "w-b1-upper-vault",
      x: 36.6,
      y: 13.5,
      rotationRad: Math.PI / 2,
      widthCells: 2.0,
      closed: true,
      locked: true,
      blocksLightWhenClosed: true,
    },
    // Arcane Violet Security Gate between Undercroft Turbine & Archive Bay
    {
      id: "p-b1-archive-gate",
      assetId: "modular-suite/portals/harmony/gate_aether_energy_barrier.png",
      kind: "gate",
      wallId: "w-b1-upper-div",
      x: 40.4,
      y: 15.8,
      rotationRad: 0,
      widthCells: 1.7,
      closed: false,
      locked: false,
      blocksLightWhenClosed: false,
    },
  ];

  const b1Objects: ObjectStamp[] = [
    // =========================================================================
    // 1. FLOOR DECALS, GRATES, SIGILS & WEATHERING (z: 6..10, castsShadow: false)
    // =========================================================================
    mkB1Prop("obj-b1-dec-sigil", "modular-suite/props/harmony_arch/floor_sigil_sovereign_violet.png", 39.4, 11.6, 4.3, 4.3, { shadow: false, z: 7, opacity: 0.85 }),
    mkB1Prop("obj-b1-dec-conduit-hub", "modular-suite/props/harmony_arch/floor_conduit_hub_cyan.png", 44.4, 11.2, 1.4, 1.4, { shadow: false, z: 7 }),
    mkB1Prop("obj-b1-dec-grate-1", "modular-suite/props/harmony_arch/floor_grate_cistern_round.png", 37.8, 13.5, 1.15, 1.15, { shadow: false, z: 8 }),
    mkB1Prop("obj-b1-dec-grate-2", "modular-suite/props/harmony_arch/floor_grate_dungeon_pit_sq.png", 42.2, 13.5, 1.25, 1.25, { shadow: false, z: 8 }),
    mkB1Prop("obj-b1-dec-trapdoor", "modular-suite/props/subterranean_caves/sub_secret_floor_trapdoor_rug.png", 6.8, 8.35, 1.4, 1.4, { shadow: false, z: 8 }),
    mkB1Prop("obj-b1-dec-speakeasy-rug", "objects/threadbare_rug.png", 7.6, 5.2, 3.2, 2.2, { shadow: false, z: 8, opacity: 0.92 }),
    mkB1Prop("obj-b1-dec-archive-rug", "objects/ornate_persian_carpet.png", 40.6, 18.2, 3.3, 2.2, { shadow: false, z: 8, opacity: 0.9 }),
    mkB1Prop("obj-b1-dec-seep-1", "modular-suite/props/weathering_overlays/wth_damp_seepage_stain_lg.png", 2.8, 2.5, 2.3, 1.9, { shadow: false, z: 9, opacity: 0.62 }),
    mkB1Prop("obj-b1-dec-seep-2", "modular-suite/props/weathering_overlays/wth_damp_seepage_stain_lg.png", 8.8, 9.0, 2.2, 1.7, { rot: 0.5, shadow: false, z: 9, opacity: 0.58 }),
    mkB1Prop("obj-b1-dec-seep-3", "modular-suite/props/weathering_overlays/wth_damp_seepage_stain_lg.png", 7.4, 24.4, 2.4, 1.9, { rot: -0.4, shadow: false, z: 9, opacity: 0.58 }),
    mkB1Prop("obj-b1-dec-moss-1", "modular-suite/props/weathering_overlays/wth_damp_lichen_moss_film.png", 12.2, 14.5, 1.8, 1.6, { shadow: false, z: 9, opacity: 0.65 }),
    mkB1Prop("obj-b1-dec-moss-2", "modular-suite/props/weathering_overlays/wth_damp_lichen_moss_film.png", 11.4, 19.6, 1.9, 1.5, { rot: 0.8, shadow: false, z: 9, opacity: 0.62 }),
    mkB1Prop("obj-b1-dec-oil-1", "modular-suite/props/weathering_overlays/wth_oil_slick_stain_organic.png", 41.8, 14.3, 1.7, 1.4, { shadow: false, z: 9, opacity: 0.72 }),
    mkB1Prop("obj-b1-dec-oil-2", "modular-suite/props/weathering_overlays/wth_axle_grease_oil_drip_strip.png", 43.2, 12.0, 1.9, 0.9, { rot: 0.25, shadow: false, z: 9, opacity: 0.68 }),
    mkB1Prop("obj-b1-dec-rust-1", "modular-suite/props/weathering_overlays/wth_rust_oxide_runoff_stain.png", 37.6, 9.8, 1.6, 1.3, { shadow: false, z: 9, opacity: 0.65 }),
    mkB1Prop("obj-b1-dec-scorch-1", "modular-suite/props/weathering_overlays/wth_scorch_aether_arc_burn.png", 44.5, 10.6, 1.5, 1.4, { shadow: false, z: 9, opacity: 0.7 }),
    mkB1Prop("obj-b1-dec-silt-1", "modular-suite/props/weathering_overlays/wth_gutter_silt_runoff_streak.png", 11.2, 12.6, 2.0, 0.9, { rot: 0.65, shadow: false, z: 9, opacity: 0.65 }),
    mkB1Prop("obj-b1-dec-cobweb-1", "modular-suite/props/weathering_overlays/wth_obj_cobweb_dust_corner.png", 1.25, 1.45, 1.25, 1.25, { shadow: false, z: 22, opacity: 0.72 }),
    mkB1Prop("obj-b1-dec-cobweb-2", "modular-suite/props/weathering_overlays/wth_obj_cobweb_dust_corner.png", 1.25, 18.25, 1.25, 1.25, { shadow: false, z: 22, opacity: 0.72 }),
    mkB1Prop("obj-b1-dec-cobweb-3", "modular-suite/props/weathering_overlays/wth_obj_cobweb_dust_corner.png", 46.25, 7.45, 1.25, 1.25, { rot: Math.PI / 2, shadow: false, z: 22, opacity: 0.65 }),

    // =========================================================================
    // 2. NW SMUGGLER SPEAKEASY, ABSINTHE BAR & COUNTERFEIT CELLAR (x: 0.6..10.6)
    // =========================================================================
    // Aligned Wooden Staircase ascending to 1F NW Tenement
    mkB1Prop("obj-b1-stairs-up", "objects/wood_interior_stairs.png", 2.0, 5.0, 1.85, 2.75, { z: 14 }),
    // West Pantry & Bootleg Distillery Alcove (x: 0.8..4.4)
    mkB1Prop("obj-b1-still", "modular-suite/props/subterranean_caves/sub_moonshine_copper_still.png", 3.45, 2.0, 1.65, 1.25, { z: 14 }),
    mkB1Prop("obj-b1-wine-rack", "modular-suite/props/subterranean_caves/sub_wine_cask_rack_double.png", 1.85, 2.05, 1.55, 1.08, { z: 13 }),
    mkB1Prop("obj-b1-pantry-shelf", "modular-suite/props/subterranean_caves/sub_preserved_jars_pantry_shelf.png", 3.7, 4.4, 1.35, 0.8, { rot: Math.PI / 2, z: 13 }),
    mkB1Prop("obj-b1-root-bins", "modular-suite/props/subterranean_caves/sub_root_cellar_potato_bins.png", 1.75, 8.3, 1.5, 1.08, { z: 13 }),
    mkB1Prop("obj-b1-cask", "modular-suite/modular/barrel_lying_dark.png", 3.45, 8.3, 1.35, 0.92, { rot: 0.12, z: 13 }),
    mkB1Prop("obj-b1-keg", "modular-suite/props/armory_dungeon/arm_gunpowder_keg.png", 4.7, 8.5, 0.9, 0.9, { z: 14 }),

    // East Backroom Underground Speakeasy & Counterfeit Printing Press (x: 4.7..10.4)
    mkB1Prop("obj-b1-speakeasy-bar", "modular-suite/props/subterranean_caves/sub_smuggler_speakeasy_bar.png", 7.6, 1.95, 2.65, 1.48, { z: 14 }),
    mkB1Prop("obj-b1-absinthe", "modular-suite/props/subterranean_caves/sub_absinthe_fountain_glasses.png", 7.35, 1.9, 0.85, 0.85, { shadow: false, z: 19 }),
    mkB1Prop("obj-b1-bottle-shelf", "modular-suite/props/subterranean_caves/sub_dusty_wine_bottle_shelf.png", 9.85, 2.3, 1.55, 0.82, { rot: Math.PI / 2, z: 13 }),
    mkB1Prop("obj-b1-poker-table", "modular-suite/props/subterranean_caves/sub_bare_octagonal_baize_table.png", 7.3, 5.1, 1.85, 1.85, { z: 14 }),
    mkB1Prop("obj-b1-poker-chips", "modular-suite/props/subterranean_caves/sub_poker_chips_cards_pot.png", 7.3, 5.1, 1.05, 1.05, { shadow: false, z: 19 }),
    mkB1Prop("obj-b1-stool-1", "modular-suite/props/doctor_apothecary/doc_leather_stool.png", 6.1, 4.7, 0.65, 0.65, { z: 13 }),
    mkB1Prop("obj-b1-stool-2", "modular-suite/props/doctor_apothecary/doc_leather_stool.png", 8.5, 4.7, 0.65, 0.65, { z: 13 }),
    mkB1Prop("obj-b1-stool-3", "modular-suite/props/doctor_apothecary/doc_leather_stool.png", 7.3, 6.25, 0.65, 0.65, { z: 13 }),
    mkB1Prop("obj-b1-printing-press", "modular-suite/props/subterranean_caves/sub_counterfeit_printing_press.png", 9.35, 5.4, 1.75, 1.3, { rot: Math.PI / 2, z: 15 }),
    mkB1Prop("obj-b1-explosives", "objects/dynamite_supply_crate.png", 9.25, 7.6, 1.25, 1.25, { rot: -0.15, z: 14 }),
    mkB1Prop("obj-b1-crate-iron", "modular-suite/modular/crate_walnut_iron.png", 5.55, 6.9, 1.05, 1.05, { rot: -0.1, z: 13 }),
    mkB1Prop("obj-b1-rolled-carpets", "modular-suite/props/subterranean_caves/sub_cellar_rolled_carpets_trunk.png", 3.3, 6.55, 1.45, 1.15, { rot: 0.18, z: 13 }),
    mkB1Prop("obj-b1-steam-1", "objects/alley_steam_vent.png", 11.4, 12.8, 1.45, 1.45, { shadow: false, z: 10, opacity: 0.9 }),

    // =========================================================================
    // 3. SW BAKERY COLD-STORAGE ICE VAULT & COAL CELLAR (x: 0.6..9.8, y: 17.6..26.3)
    // =========================================================================
    // Aligned Wooden Staircase ascending to 1F SW Bakehouse
    mkB1Prop("obj-b1-sw-stairs", "objects/wood_interior_stairs.png", 1.8, 24.4, 1.75, 2.55, { z: 14 }),
    // West Coal Storage & Furnace Chute Alcove
    mkB1Prop("obj-b1-sw-coal-1", "objects/coal_sack_pile.png", 1.85, 19.2, 1.65, 1.4, { rot: 0.15, z: 13 }),
    mkB1Prop("obj-b1-sw-coal-2", "objects/coal_sack_pile.png", 3.55, 19.0, 1.5, 1.3, { rot: -0.25, z: 13 }),
    mkB1Prop("obj-b1-sw-keller-pile", "modular-suite/props/subterranean_caves/sub_slatted_keller_storage_pile.png", 2.2, 21.35, 1.75, 1.4, { z: 13 }),
    mkB1Prop("obj-b1-sw-boiler", "modular-suite/props/subterranean_caves/sub_copper_wash_boiler_tub.png", 3.9, 21.6, 1.25, 1.08, { z: 14 }),
    mkB1Prop("obj-b1-sw-coal-chute", "modular-suite/portals/harmony/hatch_iron_coal_chute.png", 3.6, 25.25, 1.25, 1.25, { shadow: false, z: 11 }),
    // East Refrigerated Ice-Block & Cream Vault (with secret breached culvert!)
    mkB1Prop("obj-b1-sw-ice-pile", "modular-suite/props/subterranean_caves/sub_ice_block_sawdust_pile.png", 6.3, 18.75, 1.75, 1.32, { z: 14 }),
    mkB1Prop("obj-b1-sw-brine-vat", "modular-suite/props/subterranean_caves/sub_cryo_brine_chiller_vat.png", 8.45, 22.0, 1.65, 1.45, { z: 14 }),
    mkB1Prop("obj-b1-sw-milk-rack", "modular-suite/props/subterranean_caves/sub_milk_cream_can_rack.png", 6.2, 22.3, 1.6, 1.05, { z: 13 }),
    mkB1Prop("obj-b1-sw-pantry-2", "modular-suite/props/subterranean_caves/sub_preserved_jars_pantry_shelf.png", 6.5, 25.35, 1.75, 0.95, { z: 13 }),
    mkB1Prop("obj-b1-sw-trunk", "modular-suite/props/subterranean_caves/sub_bare_steamer_trunk.png", 8.6, 24.8, 1.45, 0.98, { rot: -0.2, z: 13 }),
    mkB1Prop("obj-b1-sw-breach-rubble", "modular-suite/props/subterranean_caves/sub_cave_breached_masonry_rubble.png", 10.75, 20.55, 1.55, 0.98, { rot: 0.15, z: 12 }),
    mkB1Prop("obj-b1-sw-manhole-shaft", "modular-suite/props/municipal_sewers/sew_manhole_shaft_ring_ladder.png", 11.75, 18.65, 1.15, 1.15, { z: 14 }),

    // =========================================================================
    // 4. CENTRAL FLOODED MUNICIPAL SEWER CISTERN (x: 13.4..34.8)
    // =========================================================================
    // Massive Viaduct Foundation Pylons buttressed by Mossy Cistern Brick Piers
    mkB1Prop("obj-b1-pier-w", "objects/bridge_stone_pylon.png", 17.2, 13.5, 3.4, 4.6, { z: 15 }),
    mkB1Prop("obj-b1-pier-e", "objects/bridge_stone_pylon.png", 30.8, 13.5, 3.4, 4.6, { z: 15 }),
    mkB1Prop("obj-b1-moss-pier-nw", "modular-suite/props/municipal_sewers/sew_cistern_mossy_brick_pier.png", 20.6, 8.2, 1.9, 1.75, { z: 14 }),
    mkB1Prop("obj-b1-moss-pier-ne", "modular-suite/props/municipal_sewers/sew_cistern_mossy_brick_pier.png", 27.6, 8.2, 1.9, 1.75, { rot: Math.PI / 2, z: 14 }),
    mkB1Prop("obj-b1-moss-pier-sw", "modular-suite/props/municipal_sewers/sew_cistern_mossy_brick_pier.png", 20.6, 18.8, 1.9, 1.75, { rot: Math.PI, z: 14 }),
    mkB1Prop("obj-b1-moss-pier-se", "modular-suite/props/municipal_sewers/sew_cistern_mossy_brick_pier.png", 27.6, 18.8, 1.9, 1.75, { rot: -Math.PI / 2, z: 14 }),

    // Municipal Sewer Outfalls, Brass Sluice Gate, Clogged Iron Trash Rack & Duckboards
    mkB1Prop("obj-b1-culvert-n", "modular-suite/props/municipal_sewers/sew_arched_brick_culvert_mouth.png", 24.0, 5.4, 2.6, 1.6, { z: 15 }),
    mkB1Prop("obj-b1-culvert-s", "modular-suite/props/municipal_sewers/sew_arched_brick_culvert_mouth.png", 24.0, 21.6, 2.6, 1.6, { rot: Math.PI, z: 15 }),
    mkB1Prop("obj-b1-sluice-gate", "modular-suite/props/municipal_sewers/sew_brass_sluice_gate_wheel.png", 34.4, 9.0, 2.4, 0.96, { rot: Math.PI / 2, z: 16 }),
    mkB1Prop("obj-b1-trash-rack", "modular-suite/props/municipal_sewers/sew_iron_trash_rack_screen.png", 14.3, 9.6, 2.35, 1.1, { rot: Math.PI / 2, z: 15 }),
    mkB1Prop("obj-b1-duckboard-1", "modular-suite/props/municipal_sewers/sew_wooden_duckboard_walkway.png", 15.6, 15.8, 2.2, 0.9, { rot: 0.45, z: 13 }),
    mkB1Prop("obj-b1-duckboard-2", "modular-suite/props/municipal_sewers/sew_wooden_duckboard_walkway.png", 33.0, 11.4, 2.1, 0.88, { rot: -0.5, z: 13 }),
    mkB1Prop("obj-b1-sewer-cart", "modular-suite/props/municipal_sewers/sew_maintenance_tool_cart.png", 24.0, 12.15, 1.5, 1.05, { rot: 0.14, z: 16 }),
    mkB1Prop("obj-b1-flotsam-1", "modular-suite/props/municipal_sewers/sew_floating_flotsam_debris_raft.png", 23.4, 15.6, 1.95, 1.2, { rot: -0.25, shadow: false, z: 12 }),
    mkB1Prop("obj-b1-flotsam-2", "modular-suite/props/municipal_sewers/sew_floating_flotsam_debris_raft.png", 29.2, 9.9, 1.75, 1.08, { rot: 0.42, shadow: false, z: 12 }),
    mkB1Prop("obj-b1-rat-den", "modular-suite/props/municipal_sewers/sew_rat_nest_bone_den.png", 14.8, 17.0, 1.45, 1.45, { z: 13 }),

    // Smuggler Rowboat Jetty & Moored Getaway Skiff
    mkB1Prop("obj-b1-jetty", "modular-suite/props/subterranean_caves/sub_cave_wooden_smuggler_jetty.png", 16.5, 18.9, 2.05, 1.25, { z: 14 }),
    mkB1Prop("obj-b1-rowboat", "modular-suite/props/subterranean_caves/sub_smuggler_rowboat_moored.png", 18.55, 19.65, 2.15, 1.2, { rot: 0.18, z: 15 }),
    mkB1Prop("obj-b1-hawser", "modular-suite/props/docks_streets/doc_coiled_hawser.png", 13.8, 14.4, 0.95, 0.95, { z: 13 }),
    mkB1Prop("obj-b1-rubble", "modular-suite/props/mining_cavern/min_cavern_rubble.png", 12.6, 16.4, 1.45, 1.45, { rot: 0.3, z: 12 }),

    // Glowing Ley-Line Rift, Crystal Veins & Bioluminescent Cave Flora
    mkB1Prop("obj-b1-ley-rift", "modular-suite/props/subterranean_caves/sub_primordial_leyline_rift.png", 24.2, 9.6, 2.35, 1.88, { shadow: false, z: 11 }),
    mkB1Prop("obj-b1-tidepool", "modular-suite/props/subterranean_caves/sub_cave_bioluminescent_tidepool.png", 26.8, 16.5, 1.8, 1.55, { shadow: false, z: 11 }),
    mkB1Prop("obj-b1-crys-w", "modular-suite/props/subterranean_caves/sub_cave_crystal_vein_cyan_lg.png", 15.2, 11.4, 1.55, 1.35, { rot: 0.4, z: 14 }),
    mkB1Prop("obj-b1-crys-e", "modular-suite/props/subterranean_caves/sub_cave_crystal_vein_cyan_lg.png", 32.8, 16.6, 1.45, 1.25, { rot: -0.7, z: 14 }),
    mkB1Prop("obj-b1-amethyst", "modular-suite/props/subterranean_caves/sub_cave_crystal_vein_amethyst_lg.png", 22.0, 10.2, 1.45, 1.25, { rot: 0.2, z: 14 }),
    mkB1Prop("obj-b1-shroom-c", "modular-suite/props/subterranean_caves/sub_cave_glow_shroom_cluster_cyan.png", 19.6, 15.8, 1.35, 1.25, { rot: 0.5, z: 14 }),
    mkB1Prop("obj-b1-shroom-v", "modular-suite/props/subterranean_caves/sub_cave_glow_shroom_cluster_violet.png", 28.4, 12.6, 1.3, 1.2, { rot: -0.4, z: 14 }),

    // =========================================================================
    // 5. EAST ARMORED AETHER UNDERCROFT & CLARIFIER VAULT (x: 36.6..47.0)
    // =========================================================================
    // Aligned Brass Spiral Staircase ascending to 1F Upper Waiting Salon
    mkB1Prop("obj-b1-spiral-stairs", "objects/brass_spiral_staircase.png", 45.4, 19.0, 2.15, 2.15, { z: 16 }),
    // North Machinery Sump: Foundation Turbine, Aether Clarifier, Pump Well, Capacitors, Gauges
    mkB1Prop("obj-b1-dynamo-base", "objects/aether_core_dynamo.png", 39.4, 11.6, 3.4, 3.4, { rot: 0.4, z: 16 }),
    mkB1Prop("obj-b1-clarifier", "modular-suite/props/municipal_sewers/sew_aether_drain_clarifier_tank.png", 39.0, 8.2, 2.5, 1.4, { z: 15 }),
    mkB1Prop("obj-b1-pump-well", "modular-suite/props/subterranean_caves/sub_aether_pump_gear_well.png", 42.1, 13.5, 1.75, 1.75, { z: 15 }),
    mkB1Prop("obj-b1-cap-1", "objects/crystal_capacitor_bank.png", 44.6, 9.0, 2.75, 1.85, { z: 15 }),
    mkB1Prop("obj-b1-gears-1", "objects/gear_winch_assembly.png", 44.5, 13.2, 2.55, 1.65, { z: 15 }),
    mkB1Prop("obj-b1-gauge-1", "modular-suite/props/harmony_arch/int_boiler_gauge_panel.png", 37.5, 10.6, 1.2, 0.6, { rot: Math.PI / 2, z: 16 }),
    mkB1Prop("obj-b1-gauge-2", "modular-suite/props/harmony_arch/int_boiler_gauge_panel.png", 42.0, 7.45, 1.25, 0.62, { z: 16 }),
    mkB1Prop("obj-b1-valve", "modular-suite/props/sewers_alleys/sew_pipe_wheel_valve.png", 37.7, 14.8, 0.85, 0.85, { z: 16 }),
    // South Secret Sovereign Inspector Archive & Containment Vault (y: 16.0..20.4)
    mkB1Prop("obj-b1-relic-cage", "modular-suite/props/subterranean_caves/sub_cursed_relic_containment_cage.png", 38.0, 17.5, 1.45, 1.45, { z: 15 }),
    mkB1Prop("obj-b1-insp-desk", "modular-suite/props/boulevard_shops/bs_antiquarian_appraisal_desk.png", 41.0, 18.2, 1.95, 1.1, { z: 15 }),
    mkB1Prop("obj-b1-floor-safe", "modular-suite/props/boulevard_shops/bs_vintner_counting_safe_cabinet.png", 37.9, 19.55, 1.25, 0.95, { z: 15 }),
    mkB1Prop("obj-b1-trunks", "objects/luggage_trunk_stack.png", 43.2, 19.1, 1.55, 1.55, { rot: 0.2, z: 14 }),
    mkB1Prop("obj-b1-dossier", "modular-suite/props/watchtower_garrison/wt_captain_dossier_cabinet.png", 43.4, 16.8, 1.45, 0.82, { z: 14 }),

    // =========================================================================
    // 6. PHYSICAL LIGHTING FIXTURES (B1 — castsShadow: false, z: 21..24)
    // =========================================================================
    mkB1Prop("obj-b1-lgt-pendant-poker", "modular-suite/props/harmony_lighting/lgt_ceiling_billiard_green_pendant.png", 7.3, 5.1, 0.85, 0.85, { shadow: false, z: 24 }),
    mkB1Prop("obj-b1-lgt-sconce-nw1", "modular-suite/props/harmony_lighting/lgt_sconce_caged_bulkhead_brass.png", 1.1, 3.2, 0.65, 0.65, { rot: Math.PI / 2, shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-sconce-nw2", "modular-suite/props/harmony_lighting/lgt_sconce_caged_bulkhead_brass.png", 10.1, 7.2, 0.65, 0.65, { rot: -Math.PI / 2, shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-lamp-bar", "modular-suite/props/harmony_lighting/lgt_table_hurricane_oil_lamp.png", 8.45, 1.95, 0.55, 0.55, { shadow: false, z: 21 }),
    mkB1Prop("obj-b1-lgt-sw-dome", "modular-suite/props/harmony_lighting/lgt_ceiling_iron_dome_pendant.png", 7.2, 21.4, 0.8, 0.8, { shadow: false, z: 24 }),
    mkB1Prop("obj-b1-lgt-sw-sconce", "modular-suite/props/harmony_lighting/lgt_sconce_caged_bulkhead_iron.png", 1.15, 22.8, 0.65, 0.65, { rot: Math.PI / 2, shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-tunnel-nw", "modular-suite/props/harmony_lighting/lgt_sconce_caged_bulkhead_iron.png", 12.1, 11.3, 0.65, 0.65, { shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-pier-w", "modular-suite/props/harmony_lighting/lgt_sconce_aether_cyan_bracket.png", 18.85, 12.2, 0.68, 0.68, { rot: Math.PI / 2, shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-pier-e", "modular-suite/props/harmony_lighting/lgt_sconce_aether_cyan_bracket.png", 29.15, 14.8, 0.68, 0.68, { rot: -Math.PI / 2, shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-jetty", "modular-suite/props/harmony_lighting/lgt_lantern_railroad_brass.png", 17.2, 18.55, 0.58, 0.58, { shadow: false, z: 21 }),
    mkB1Prop("obj-b1-lgt-sluice", "modular-suite/props/harmony_lighting/lgt_sconce_caged_bulkhead_iron.png", 35.4, 12.2, 0.68, 0.68, { rot: -Math.PI / 2, shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-vault-arc", "modular-suite/props/harmony_lighting/lgt_floor_industrial_arc_lamp.png", 42.4, 11.2, 0.82, 0.82, { shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-vault-violet", "modular-suite/props/harmony_lighting/lgt_sconce_aether_violet_sovereign.png", 46.5, 11.2, 0.68, 0.68, { rot: -Math.PI / 2, shadow: false, z: 22 }),
    mkB1Prop("obj-b1-lgt-archive-desk", "modular-suite/props/harmony_lighting/lgt_table_banker_amber_desk.png", 41.35, 18.1, 0.55, 0.55, { shadow: false, z: 21 }),
    mkB1Prop("obj-b1-lgt-brazier", "modular-suite/props/harmony_lighting/lgt_brazier_cyan_aether_basin.png", 37.6, 16.5, 0.72, 0.72, { shadow: false, z: 21 }),

    // =========================================================================
    // 7. CURATED MAGIPUNK & CISTERN ENHANCEMENTS (B1 — Newly Added Packs)
    // =========================================================================
    // NW Smuggler Speakeasy, Bootleg Distillery & Counterfeit Cellar
    mkB1Prop("obj-b1-enh-coinpress", "modular-suite/props/tavern_guild/th_counterfeiter_coin_press.png", 9.55, 3.8, 1.04, 0.9, { z: 15 }),
    mkB1Prop("obj-b1-enh-maskcrate", "modular-suite/props/tavern_guild/th_smuggler_potion_mask_crate.png", 5.6, 8.45, 0.94, 0.91, { rot: 0.14, z: 14 }),
    mkB1Prop("obj-b1-enh-loottable", "modular-suite/props/tavern_guild/th_fence_stolen_loot_table.png", 7.95, 7.35, 1.22, 1.03, { z: 14 }),
    mkB1Prop("obj-b1-enh-spilledale", "modular-suite/props/tavern_guild/tv_smashed_stool_spilled_ale.png", 6.05, 3.55, 0.86, 0.86, { rot: -0.25, z: 13 }),
    mkB1Prop("obj-b1-enh-brewkettle", "modular-suite/props/kiez_bierhalle_locksmith/zahnrad_copper_brew_kettle_rig.png", 5.22, 2.25, 1.56, 0.9, { rot: Math.PI / 2, z: 14 }),

    // SW Bakery Coal Cellar & Cold-Storage Ice-Vault
    mkB1Prop("obj-b1-enh-coalshovel", "modular-suite/props/district_streets/str_coal_heap_shovel.png", 3.78, 23.48, 1.12, 0.92, { rot: 0.15, z: 13 }),
    mkB1Prop("obj-b1-enh-winerack", "modular-suite/props/tavern_guild/tv_stacked_wine_cask_rack.png", 5.68, 20.6, 1.06, 1.06, { z: 14 }),
    mkB1Prop("obj-b1-enh-grainsack", "modular-suite/props/kitchen/kit_grain_sack.png", 7.72, 18.38, 0.8, 0.8, { rot: -0.2, z: 13 }),
    mkB1Prop("obj-b1-enh-churn", "modular-suite/props/kitchen/kit_butter_churn.png", 5.75, 23.85, 0.78, 0.78, { z: 13 }),

    // Central Flooded Municipal Sewer Cistern — Diving Bell & Live Water Surface FX (castsShadow: false)
    mkB1Prop("obj-b1-enh-divingbell", "modular-suite/props/clockwork_alchemy/ck_copper_diving_bell_dome.png", 33.35, 15.1, 1.55, 1.55, { z: 15 }),
    mkB1Prop("obj-b1-enh-wat-eddy", "modular-suite/props/water_ripples_foam/wat_eddy_whirlpool.png", 24.0, 7.15, 2.05, 1.98, { shadow: false, z: 10, opacity: 0.72 }),
    mkB1Prop("obj-b1-enh-wat-vortex", "modular-suite/props/tactical_fx/fx_water_whirlpool_vortex.png", 24.0, 19.75, 2.05, 2.09, { shadow: false, z: 10, opacity: 0.66 }),
    mkB1Prop("obj-b1-enh-wat-hull", "modular-suite/props/water_ripples_foam/wat_ripple_oval_hull.png", 18.55, 19.65, 2.75, 1.85, { rot: 0.18, shadow: false, z: 11, opacity: 0.78 }),
    mkB1Prop("obj-b1-enh-wat-piling-nw", "modular-suite/props/water_ripples_foam/wat_piling_ripple_pair.png", 20.6, 8.2, 2.45, 1.2, { shadow: false, z: 10, opacity: 0.72 }),
    mkB1Prop("obj-b1-enh-wat-piling-se", "modular-suite/props/water_ripples_foam/wat_piling_ripple_pair.png", 27.6, 18.8, 2.45, 1.2, { rot: Math.PI / 2, shadow: false, z: 10, opacity: 0.72 }),
    mkB1Prop("obj-b1-enh-wat-caustics", "modular-suite/props/water_ripples_foam/wat_caustics_patch.png", 24.2, 9.6, 2.65, 2.5, { shadow: false, z: 10, opacity: 0.56 }),

    // East Armored Aether Undercroft & Sovereign Inspector Archive
    mkB1Prop("obj-b1-enh-quadvats", "modular-suite/props/clockwork_alchemy/ck_quad_alchemical_vats.png", 42.05, 9.55, 1.42, 1.34, { z: 15 }),
    mkB1Prop("obj-b1-enh-manifold", "modular-suite/props/clockwork_alchemy/ck_brass_steam_valve_manifold.png", 46.25, 11.2, 0.95, 0.84, { rot: -Math.PI / 2, z: 15 }),
    mkB1Prop("obj-b1-enh-runering", "modular-suite/props/sovereign_college/slc_ley_conduit_rune_ring.png", 42.1, 13.5, 2.55, 2.55, { shadow: false, z: 8, opacity: 0.78 }),
    mkB1Prop("obj-b1-enh-floorvault", "modular-suite/props/tavern_guild/th_stone_floor_iron_vault.png", 39.55, 14.72, 1.22, 1.22, { shadow: false, z: 10 }),
    mkB1Prop("obj-b1-enh-astrohatch", "modular-suite/props/clockwork_alchemy/ck_astrolabe_gear_vault_hatch.png", 40.95, 19.65, 1.12, 1.14, { shadow: false, z: 10 }),
    mkB1Prop("obj-b1-enh-soulcrystal", "modular-suite/props/astral_planar/as_brass_bound_soul_crystal.png", 45.55, 16.85, 1.05, 1.06, { z: 15 }),
  ];

  const b1Lights: LightNode[] = [
    // NW Smuggler Speakeasy & Bootleg Cellar
    mkB1Light("lt-b1-cellar", "Speakeasy Green-Shade Pendant", 7.3, 5.1, 6.8, 1.12, "#FFBD59", { flicker: true }),
    mkB1Light("lt-b1-bar-lamp", "Absinthe Bar Oil Lamp", 8.4, 2.0, 4.4, 0.88, "#FFA23A", { flicker: true }),
    mkB1Light("lt-b1-still-glow", "Copper Still Hearth Glow", 3.3, 2.2, 4.5, 0.92, "#FF8330", { flicker: true }),
    mkB1Light("lt-b1-tunnel-nw", "Sewer Tunnel Bulkhead Lamp", 12.1, 12.4, 4.8, 0.78, "#FFB65C", { flicker: true }),
    // SW Bakery Cold-Storage Ice Vault & Coal Cellar
    mkB1Light("lt-b1-sw-ice", "Bakery Ice-Vault Hanging Lamp", 7.2, 21.4, 6.2, 1.0, "#B8E8FF", { flicker: false }),
    mkB1Light("lt-b1-sw-coal", "Coal Cellar Stair Bulkhead", 2.0, 23.0, 5.0, 0.88, "#FFA748", { flicker: true }),
    // Central Flooded Municipal Sewer Cistern
    mkB1Light("lt-b1-cistern-w", "West Viaduct Pier Aether Sconce", 18.8, 12.2, 7.6, 1.02, "#38BDF8", { castShadows: false }),
    mkB1Light("lt-b1-cistern-rift", "Primordial Ley-Line Rift Glow", 24.2, 9.6, 7.2, 1.05, "#22D3EE", { castShadows: false, flicker: true }),
    mkB1Light("lt-b1-cistern-e", "East Viaduct Pier Aether Sconce", 29.2, 14.8, 7.6, 1.02, "#22D3EE", { castShadows: false }),
    mkB1Light("lt-b1-shroom-glow", "Bioluminescent Tidepool & Shrooms", 26.8, 16.5, 5.2, 0.78, "#67E8F9", { castShadows: false }),
    mkB1Light("lt-b1-amethyst-glow", "Amethyst Crystal Vein Shimmer", 22.0, 10.2, 4.6, 0.72, "#C084FC", { castShadows: false }),
    mkB1Light("lt-b1-jetty-lantern", "Smuggler Jetty Railroad Lantern", 17.2, 18.55, 5.2, 0.92, "#FFC266", { castShadows: false, flicker: true }),
    mkB1Light("lt-b1-sluice-lamp", "Sluice Gate Bulkhead Lamp", 34.8, 12.2, 5.0, 0.82, "#FFE096", { castShadows: false }),
    mkB1Light("lt-b1-culvert-n", "North Brick Culvert Reflection", 24.0, 5.8, 4.8, 0.68, "#58E4FF", { castShadows: false }),
    mkB1Light("lt-b1-culvert-s", "South Brick Culvert Reflection", 24.0, 21.1, 4.8, 0.68, "#58E4FF", { castShadows: false }),
    // East Armored Aether Undercroft & Archive
    mkB1Light("lt-b1-undercroft", "Undercroft Aether Turbine Core", 39.4, 11.6, 8.6, 1.35, "#60A5FA", { flicker: true }),
    mkB1Light("lt-b1-cap-violet", "Undercroft Capacitor Bank Surge", 44.6, 9.2, 6.8, 1.18, "#A78BFA", { flicker: true }),
    mkB1Light("lt-b1-clarifier-glow", "Aether Clarifier Tank Glow", 39.0, 8.2, 5.2, 0.88, "#38BDF8", { castShadows: false }),
    mkB1Light("lt-b1-archive-lamp", "Inspector Archive Banker Lamp", 41.35, 18.1, 6.6, 1.18, "#FFE08A"),
    mkB1Light("lt-b1-stairs-e", "Undercroft Spiral Stair Sconce", 45.2, 18.6, 5.6, 1.05, "#FFD97D"),
  ];

  const b1Notes: DmNotePin[] = [
    {
      id: "dm-b1-1",
      x: 7.4,
      y: 2.3,
      badge: "SECRET",
      title: "Unterstadt Speakeasy & Counterfeit Press",
      body: "Knock three times on the cellar stair post and whisper 'Grüne Fee'. The printing press turns out forged Oberstadt transit passes (DC 14 Investigation to spot the hidden floor trapdoor under the south rug).",
      colorHex: "#10B981",
    },
    {
      id: "dm-b1-2",
      x: 11.4,
      y: 19.3,
      badge: "NOTE",
      title: "Breached Bakery Ice-Vault Shortcut",
      body: "The baker's nephew knocked through the cellar brick into the sewer culvert; the manhole ladder at (11.4, 18.6) emerges straight into the Unterstadt alley.",
      colorHex: "#38BDF8",
    },
    {
      id: "dm-b1-3",
      x: 18.5,
      y: 19.6,
      badge: "NOTE",
      title: "Moored Smuggler Getaway Skiff",
      body: "Seats 4 Medium creatures; rowing quietly past the viaduct piers requires DC 12 Stealth to avoid alerting rats or Oberstadt sluice monitors.",
      colorHex: "#F59E0B",
    },
    {
      id: "dm-b1-4",
      x: 34.4,
      y: 9.0,
      badge: "TRAP",
      title: "Municipal Brass Sluice Gate (DC 15 Str)",
      body: "Spinning the brass wheel flushes the cistern: water rises 4ft in 2 rounds, sweeping creatures off the duckboards (DC 14 Str save or washed 20ft west into the iron trash rack).",
      colorHex: "#EF4444",
    },
    {
      id: "dm-b1-5",
      x: 24.2,
      y: 9.6,
      badge: "HAZARD",
      title: "Submerged Ley-Line Rift",
      body: "Raw arcane current leaks into the cistern water. Casting a lightning or force spell within 15ft causes a feedback arc (3d6 lightning, DC 13 Con save for half).",
      colorHex: "#22D3EE",
    },
    {
      id: "dm-b1-6",
      x: 38.0,
      y: 17.5,
      badge: "SECRET",
      title: "Sovereign Containment Cage & Safe",
      body: "Holds a confiscated aether-clockwork core and Oberstadt Inspector's cipher ledger (DC 17 Thieves' Tools or key from the 2F Watchtower Captain's desk).",
      colorHex: "#8B5CF6",
    },
  ];

  return [
    {
      id: "layer-b1-terrain",
      name: "Cellars & Undercroft",
      kind: "terrain",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-b1",
      terrainStrokes: b1Terrains,
    },
    {
      id: "layer-b1-water",
      name: "Sewer & Cistern",
      kind: "water",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-b1",
      waterRegions: [
        {
          id: "water-b1-cistern",
          kind: "water",
          textureAssetId: "terrain/berlin_canal_dark.png",
          points: [
            { x: 13.4, y: 5.5 },
            { x: 34.8, y: 5.5 },
            { x: 35.4, y: 13.5 },
            { x: 34.8, y: 21.5 },
            { x: 13.4, y: 21.5 },
            { x: 12.8, y: 13.5 },
          ],
          deepColorHex: "#082534",
          rimColorHex: "#1E6F88",
          opacity: 0.94,
        },
      ],
    },
    {
      id: "layer-b1-paths",
      name: "Catwalks & Mains",
      kind: "paths",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-b1",
      paths: b1Paths,
    },
    {
      id: "layer-b1-walls",
      name: "Vault & Sewer Walls",
      kind: "walls",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-b1",
      walls: b1Walls,
      portals: b1Portals,
    },
    {
      id: "layer-b1-objects",
      name: "Contraband & Machinery",
      kind: "objects",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-b1",
      objects: b1Objects,
    },
    {
      id: "layer-b1-lights",
      name: "Cellar & Ley Lights",
      kind: "lights",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      levelId: "lvl-b1",
      lights: b1Lights,
    },
    {
      id: "layer-b1-notes",
      name: "Undercroft Notes",
      kind: "dm_notes",
      visible: false,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-b1",
      dmNotes: b1Notes,
    },
  ];
}
