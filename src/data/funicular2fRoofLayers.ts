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

function mkUpperProp(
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
    zOrder: opts?.z ?? 25,
  };
}

function mkUpperLight(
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
 * Complete Sovereign-grade Level 2F (+12 ft) & ROOF (+24 ft) stacks:
 *
 * 2F (+12 ft):
 *  - NW Tenement 2F: Underground Rebel Safehouse & Messy Berlin Flat (bedroom, WC, kitchen sink, planning table)
 *  - SW Tenement 2F: Baker Family's Cozy Apartment (aligned to 1F SW stair @ 1.8, 24.4; double bed, nursery crib, family table, kitchenette, toy corner)
 *  - Oberstadt 2F VIP Mezzanine: Grand Jugendstil Salon overlooking the double-height Dynamo Hall + north/west steel catwalk
 *  - NE Watchtower 2F: Garrison Tactical Command & Viaduct Observatory (aligned to 1F/ROOF spiral stair @ 46.3, 2.5)
 *
 * ROOF (+24 ft):
 *  - Detailed Berlin Mansard & Slate Rooftops with chimneys, lit/dusk dormers, glass skylights, oak & copper water towers,
 *    whirring roof turbines, weathervanes, soot/verdigris weathering, glowing aether dome collector array,
 *    and a fortified NE Watchtower Aether Searchlight Sniper Post!
 */
export function createFunicular2fAndRoofLayers(): MapLayer[] {
  // =========================================================================
  // LEVEL 2F (+12 ft)
  // =========================================================================
  const f2Terrains: TerrainStroke[] = [
    // 1. NW Rebel Safehouse & Messy Flat — Aged Oak Herringbone (East) + Attic Planks (West) + Mosaic WC
    {
      id: "ts-f2-lower-loft-w",
      assetId: "modular-suite/terrain/harmony/flr_weathered_attic_planks.png",
      shape: "polygon",
      points: [
        { x: 0.6, y: 0.8 },
        { x: 5.4, y: 0.8 },
        { x: 5.4, y: 9.8 },
        { x: 0.6, y: 9.8 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
    {
      id: "ts-f2-lower-loft-e",
      assetId: "modular-suite/terrain/harmony/flr_honey_oak_herringbone.png",
      shape: "polygon",
      points: [
        { x: 5.4, y: 0.8 },
        { x: 10.6, y: 0.8 },
        { x: 10.6, y: 9.8 },
        { x: 5.4, y: 9.8 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
    {
      id: "ts-f2-lower-wc-tile",
      assetId: "modular-suite/terrain/harmony/flr_cobalt_bathhouse_mosaic.png",
      shape: "polygon",
      points: [
        { x: 3.2, y: 6.9 },
        { x: 5.3, y: 6.9 },
        { x: 5.3, y: 9.65 },
        { x: 3.2, y: 9.65 },
      ],
      radiusCells: 0,
      opacity: 0.98,
      softness: 0,
    },
    // 2. SW Baker Family Cozy Apartment — Honey Oak Bedroom (West) + Walnut Parlor (East) + Terracotta Kitchenette
    {
      id: "ts-f2-sw-bedroom",
      assetId: "modular-suite/terrain/harmony/flr_honey_oak_herringbone.png",
      shape: "polygon",
      points: [
        { x: 0.6, y: 17.6 },
        { x: 5.0, y: 17.6 },
        { x: 5.0, y: 26.3 },
        { x: 0.6, y: 26.3 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
    {
      id: "ts-f2-sw-parlor",
      assetId: "modular-suite/terrain/harmony/flr_dark_walnut_parquet.png",
      shape: "polygon",
      points: [
        { x: 5.0, y: 17.6 },
        { x: 9.8, y: 17.6 },
        { x: 9.8, y: 26.3 },
        { x: 5.0, y: 26.3 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
    {
      id: "ts-f2-sw-kitchen-corner",
      assetId: "modular-suite/terrain/harmony/flr_terracotta_kitchen_quarry.png",
      shape: "polygon",
      points: [
        { x: 5.1, y: 17.7 },
        { x: 9.65, y: 17.7 },
        { x: 9.65, y: 20.1 },
        { x: 5.1, y: 20.1 },
      ],
      radiusCells: 0,
      opacity: 0.98,
      softness: 0,
    },
    // 3. Oberstadt Grand Terminal 2F VIP Mezzanine — Dark Walnut Parquet + Emerald Grand Carpet Inlay
    {
      id: "ts-f2-upper-mezzanine",
      assetId: "modular-suite/terrain/harmony/flr_dark_walnut_parquet.png",
      shape: "polygon",
      points: [
        { x: 36.6, y: 15.4 },
        { x: 38.6, y: 15.4 },
        { x: 41.2, y: 14.9 },
        { x: 42.8, y: 14.45 },
        { x: 44.4, y: 14.9 },
        { x: 47.0, y: 15.4 },
        { x: 47.0, y: 20.6 },
        { x: 36.6, y: 20.6 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
    {
      id: "ts-f2-upper-carpet-inlay",
      assetId: "modular-suite/terrain/harmony/flr_emerald_grand_carpet.png",
      shape: "polygon",
      points: [
        { x: 37.8, y: 16.2 },
        { x: 43.8, y: 16.2 },
        { x: 43.8, y: 19.9 },
        { x: 37.8, y: 19.9 },
      ],
      radiusCells: 0,
      opacity: 0.94,
      softness: 0,
    },
    // 4. NE Watchtower 2F Command & Observatory — Dark Slate Slabs
    {
      id: "ts-f2-watchtower-floor",
      assetId: "modular-suite/terrain/harmony/flr_dark_slate_hall_slabs.png",
      shape: "polygon",
      points: [
        { x: 40.6, y: 0.4 },
        { x: 47.4, y: 0.4 },
        { x: 47.4, y: 3.6 },
        { x: 40.6, y: 3.6 },
      ],
      radiusCells: 0,
      opacity: 1,
      softness: 0,
    },
  ];

  const f2Paths: SplinePath[] = [
    // Riveted Iron Inspection Catwalk wrapping West AND North interior edges of the Double-Height Dynamo Hall!
    {
      id: "path-f2-mezz-catwalk",
      assetId: "modular-suite/paths/harmony/path_iron_catwalk_bridge.png",
      points: [
        { x: 37.75, y: 15.3 },
        { x: 37.75, y: 6.95 },
        { x: 46.0, y: 6.95 },
      ],
      widthCells: 1.45,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.98,
      blocksScatter: true,
    },
    // Gilded Brass Floor Inlay framing the VIP Mezzanine Emerald Carpet
    {
      id: "path-f2-mezz-brass-trim",
      assetId: "modular-suite/paths/harmony/path_border_brass_inlay.png",
      points: [
        { x: 37.8, y: 16.2 },
        { x: 43.8, y: 16.2 },
        { x: 43.8, y: 19.9 },
        { x: 37.8, y: 19.9 },
        { x: 37.8, y: 16.2 },
      ],
      widthCells: 0.28,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.94,
      blocksScatter: false,
    },
    // Tattered Hall Runner in NW Rebel Flat
    {
      id: "path-f2-nw-runner",
      assetId: "modular-suite/paths/harmony/path_runner_tattered_slum.png",
      points: [
        { x: 3.1, y: 6.15 },
        { x: 6.8, y: 6.15 },
      ],
      widthCells: 0.95,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.9,
      blocksScatter: false,
    },
    // Warm Burgundy Parlor Runner in SW Baker Family Flat
    {
      id: "path-f2-sw-runner",
      assetId: "modular-suite/paths/harmony/path_runner_burgundy_parlor.png",
      points: [
        { x: 3.0, y: 24.4 },
        { x: 6.6, y: 24.4 },
      ],
      widthCells: 1.0,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.92,
      blocksScatter: false,
    },
  ];

  const f2Walls: WallSegment[] = [
    // NW Tenement 2F Exterior Brick Walls
    {
      id: "w-f2-lower-north",
      assetId: "modular-suite/walls/harmony/wall_victorian_soot_brick.png",
      points: [
        { x: 0.6, y: 0.8 },
        { x: 10.6, y: 0.8 },
        { x: 10.6, y: 9.8 },
        { x: 0.6, y: 9.8 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.42,
      blocksLight: true,
    },
    // NW 2F Peeling Sage Interior Partition
    {
      id: "w-f2-lower-bedroom",
      assetId: "modular-suite/walls/harmony/wall_tenement_peeling_sage.png",
      points: [
        { x: 5.4, y: 0.8 },
        { x: 5.4, y: 9.8 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.28,
      blocksLight: true,
    },
    // NW 2F Mini WC Partition
    {
      id: "w-f2-lower-wc",
      assetId: "modular-suite/walls/harmony/wall_subway_white_tile.png",
      points: [
        { x: 3.15, y: 9.8 },
        { x: 3.15, y: 6.9 },
        { x: 5.4, y: 6.9 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.24,
      blocksLight: true,
    },
    // SW Baker Family Apartment 2F Exterior Ochre Stucco-Brick Walls
    {
      id: "w-f2-sw-flat",
      assetId: "modular-suite/walls/harmony/wall_berlin_ochre_stucco_brick.png",
      points: [
        { x: 0.6, y: 17.6 },
        { x: 9.8, y: 17.6 },
        { x: 9.8, y: 26.3 },
        { x: 0.6, y: 26.3 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.42,
      blocksLight: true,
    },
    // SW 2F Interior Half-Timber Bedroom Partition
    {
      id: "w-f2-sw-div",
      assetId: "modular-suite/walls/harmony/wall_fachwerk_cream_oak.png",
      points: [
        { x: 5.0, y: 17.6 },
        { x: 5.0, y: 26.3 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.28,
      blocksLight: true,
    },
    // Oberstadt Grand Terminal 2F VIP Mezzanine Exterior Sandstone Walls
    {
      id: "w-f2-upper-mezz",
      assetId: "modular-suite/walls/harmony/wall_berlin_dressed_sandstone.png",
      points: [
        { x: 36.6, y: 15.4 },
        { x: 36.6, y: 20.6 },
        { x: 47.0, y: 20.6 },
        { x: 47.0, y: 15.4 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.46,
      blocksLight: true,
    },
    // Curved Gilded Opera-Box Balcony Balustrade overlooking the Double-Height Aether Bullwheel Hall
    {
      id: "w-f2-upper-rail-south",
      assetId: "modular-suite/walls/harmony/wall_opera_gilded_balustrade.png",
      points: [
        { x: 38.6, y: 15.4 },
        { x: 41.2, y: 14.9 },
        { x: 42.8, y: 14.45 },
        { x: 44.4, y: 14.9 },
        { x: 47.0, y: 15.4 },
      ],
      closed: false,
      curved: true,
      thicknessCells: 0.26,
      blocksLight: false,
    },
    // Jugendstil Brass Catwalk Railings along West, North & East Endcap of Catwalk Overlook
    {
      id: "w-f2-upper-rail-catwalk",
      assetId: "modular-suite/walls/harmony/wall_jugendstil_brass_balcony.png",
      points: [
        { x: 38.55, y: 15.4 },
        { x: 38.55, y: 7.75 },
        { x: 46.15, y: 7.75 },
        { x: 46.15, y: 6.15 },
      ],
      closed: false,
      curved: false,
      thicknessCells: 0.24,
      blocksLight: false,
    },
    // NE Watchtower 2F Command & Observatory Fortress Walls
    {
      id: "w-f2-watchtower",
      assetId: "modular-suite/walls/harmony/wall_granite_fortress_parapet.png",
      points: [
        { x: 40.6, y: 0.4 },
        { x: 47.4, y: 0.4 },
        { x: 47.4, y: 3.6 },
        { x: 40.6, y: 3.6 },
      ],
      closed: true,
      curved: false,
      thicknessCells: 0.42,
      blocksLight: true,
    },
  ];

  const f2Portals: PortalNode[] = [
    // NW 2F Doors & Sniper Windows
    {
      id: "p-f2-bedroom-door",
      assetId: "modular-suite/portals/harmony/door_tenement_weathered_blue.png",
      kind: "door",
      wallId: "w-f2-lower-bedroom",
      x: 5.4,
      y: 6.15,
      rotationRad: Math.PI / 2,
      widthCells: 1.45,
      closed: false,
      locked: false,
      blocksLightWhenClosed: true,
    },
    {
      id: "p-f2-wc-door",
      assetId: "modular-suite/portals/harmony/door_tenement_peeling_green.png",
      kind: "door",
      wallId: "w-f2-lower-wc",
      x: 4.25,
      y: 6.9,
      rotationRad: 0,
      widthCells: 1.15,
      closed: false,
      locked: false,
      blocksLightWhenClosed: true,
    },
    {
      id: "p-f2-win-e1",
      assetId: "modular-suite/portals/harmony/win_tenement_sash_lit.png",
      kind: "window",
      wallId: "w-f2-lower-north",
      x: 10.6,
      y: 3.4,
      rotationRad: Math.PI / 2,
      widthCells: 1.8,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-win-e2",
      assetId: "modular-suite/portals/harmony/win_tenement_sash_lit.png",
      kind: "window",
      wallId: "w-f2-lower-north",
      x: 10.6,
      y: 7.2,
      rotationRad: Math.PI / 2,
      widthCells: 1.8,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-win-s1",
      assetId: "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png",
      kind: "window",
      wallId: "w-f2-lower-north",
      x: 2.0,
      y: 9.8,
      rotationRad: 0,
      widthCells: 1.75,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-win-s2",
      assetId: "modular-suite/portals/harmony/win_flowerbox_berlin_geranium.png",
      kind: "window",
      wallId: "w-f2-lower-north",
      x: 7.8,
      y: 9.8,
      rotationRad: 0,
      widthCells: 1.8,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    // SW 2F Baker Family Apartment Doors & Flowerbox Windows
    {
      id: "p-f2-sw-door",
      assetId: "modular-suite/portals/harmony/door_cottage_sage_dutch.png",
      kind: "door",
      wallId: "w-f2-sw-div",
      x: 5.0,
      y: 24.4,
      rotationRad: Math.PI / 2,
      widthCells: 1.45,
      closed: false,
      locked: false,
      blocksLightWhenClosed: true,
    },
    {
      id: "p-f2-sw-win-n1",
      assetId: "modular-suite/portals/harmony/win_flowerbox_cottage_rose.png",
      kind: "window",
      wallId: "w-f2-sw-flat",
      x: 2.8,
      y: 17.6,
      rotationRad: 0,
      widthCells: 1.8,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-sw-win-n2",
      assetId: "modular-suite/portals/harmony/win_flowerbox_cottage_rose.png",
      kind: "window",
      wallId: "w-f2-sw-flat",
      x: 7.4,
      y: 17.6,
      rotationRad: 0,
      widthCells: 1.8,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-sw-win-e1",
      assetId: "modular-suite/portals/harmony/win_shuttered_green_open.png",
      kind: "window",
      wallId: "w-f2-sw-flat",
      x: 9.8,
      y: 21.8,
      rotationRad: Math.PI / 2,
      widthCells: 1.8,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    // Oberstadt 2F VIP Mezzanine Jugendstil Stained-Glass Windows
    {
      id: "p-f2-upper-win-w",
      assetId: "modular-suite/portals/harmony/win_jugendstil_amber_teal.png",
      kind: "window",
      wallId: "w-f2-upper-mezz",
      x: 36.6,
      y: 18.0,
      rotationRad: Math.PI / 2,
      widthCells: 2.2,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-upper-win-s1",
      assetId: "modular-suite/portals/harmony/win_jugendstil_amber_teal.png",
      kind: "window",
      wallId: "w-f2-upper-mezz",
      x: 39.4,
      y: 20.6,
      rotationRad: 0,
      widthCells: 2.1,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-upper-win-s2",
      assetId: "modular-suite/portals/harmony/win_jugendstil_amber_teal.png",
      kind: "window",
      wallId: "w-f2-upper-mezz",
      x: 43.4,
      y: 20.6,
      rotationRad: 0,
      widthCells: 2.1,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    // NE Watchtower 2F Observation & Aether Windows
    {
      id: "p-f2-wt-win-w",
      assetId: "modular-suite/portals/harmony/win_arcane_aether_cyan.png",
      kind: "window",
      wallId: "w-f2-watchtower",
      x: 40.6,
      y: 2.0,
      rotationRad: Math.PI / 2,
      widthCells: 1.7,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-wt-win-s1",
      assetId: "modular-suite/portals/harmony/win_factory_multipane_iron.png",
      kind: "window",
      wallId: "w-f2-watchtower",
      x: 42.6,
      y: 3.6,
      rotationRad: 0,
      widthCells: 1.75,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
    {
      id: "p-f2-wt-win-s2",
      assetId: "modular-suite/portals/harmony/win_factory_multipane_iron.png",
      kind: "window",
      wallId: "w-f2-watchtower",
      x: 45.2,
      y: 3.6,
      rotationRad: 0,
      widthCells: 1.75,
      closed: true,
      locked: false,
      blocksLightWhenClosed: false,
    },
  ];

  const f2Objects: ObjectStamp[] = [
    // =========================================================================
    // 1. NW TENEMENT 2F — REBEL SAFEHOUSE & MESSY FLAT (x: 0.6..10.6, y: 0.8..9.8)
    // =========================================================================
    // Matching Wooden Staircase descending to 1F
    mkUpperProp("obj-f2-lower-stairs-down", "objects/wood_interior_stairs.png", 2.0, 5.0, 1.85, 2.75, { rot: Math.PI, z: 24 }),
    // West Wing: Unmade Bed, Drying Rack, Dirty Laundry, WC Stall + Copper Tub
    mkUpperProp("obj-f2-nw-bed", "modular-suite/props/messy_apartment/apt_unmade_messy_bed.png", 2.3, 2.25, 1.55, 2.15, { rot: Math.PI / 2, z: 25 }),
    mkUpperProp("obj-f2-nw-laundry", "modular-suite/props/messy_apartment/apt_dirty_laundry_pile.png", 4.35, 1.9, 1.25, 1.08, { rot: 0.3, z: 25 }),
    mkUpperProp("obj-f2-nw-dryrack", "modular-suite/props/messy_apartment/apt_clothesline_drying_rack.png", 4.1, 4.15, 1.45, 0.92, { rot: Math.PI / 2, z: 25 }),
    mkUpperProp("obj-f2-nw-pack", "modular-suite/props/camp_travel/cmp_leather_backpack.png", 1.55, 7.65, 0.85, 0.85, { rot: 0.25, z: 26 }),
    mkUpperProp("obj-f2-nw-boxes", "modular-suite/props/messy_apartment/apt_cardboard_moving_boxes.png", 1.75, 8.75, 1.25, 1.05, { z: 25 }),
    // Mini WC Stall (x: 3.2..5.3, y: 7.0..9.6)
    mkUpperProp("obj-f2-nw-wc", "modular-suite/props/messy_apartment/apt_toilet_wc_stall.png", 4.65, 7.85, 0.92, 1.12, { rot: -Math.PI / 2, z: 25 }),
    mkUpperProp("obj-f2-nw-bathmat", "modular-suite/props/messy_apartment/apt_blue_bathmat_rug.png", 3.85, 7.85, 0.72, 0.52, { rot: Math.PI / 2, shadow: false, z: 22 }),
    mkUpperProp("obj-f2-nw-bathtub", "modular-suite/props/bedroom_home/home_copper_bathtub.png", 4.25, 9.0, 1.65, 0.95, { z: 25 }),
    // East Wing: Rebel Planning Room, Dirty Dishes Sink, Sabotage Bench, Kachelofen, Carbines
    mkUpperProp("obj-f2-lower-rug", "objects/threadbare_rug.png", 8.0, 5.2, 3.3, 2.3, { shadow: false, z: 21, opacity: 0.95 }),
    mkUpperProp("obj-f2-lower-dining", "objects/worn_dining_table.png", 8.0, 5.2, 2.65, 1.75, { z: 25 }),
    mkUpperProp("obj-f2-blueprints", "modular-suite/props/school_courtroom/sch_blueprints_compass.png", 8.5, 5.15, 0.9, 0.75, { rot: 0.12, shadow: false, z: 28 }),
    mkUpperProp("obj-f2-cards", "modular-suite/props/tavern_clutter/tav_playing_cards.png", 7.25, 5.4, 0.48, 0.4, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-pizza", "modular-suite/props/messy_apartment/apt_open_pizza_box.png", 7.65, 4.9, 0.62, 0.62, { rot: -0.2, shadow: false, z: 28 }),
    mkUpperProp("obj-f2-mug", "modular-suite/props/messy_apartment/apt_coffee_mug.png", 8.95, 5.5, 0.36, 0.36, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-nw-sink", "modular-suite/props/messy_apartment/apt_dirty_dishes_sink.png", 6.9, 1.75, 1.85, 1.05, { z: 25 }),
    mkUpperProp("obj-f2-nw-trash", "modular-suite/props/messy_apartment/apt_overflowing_trash_bin.png", 5.95, 2.75, 0.85, 0.85, { z: 25 }),
    mkUpperProp("obj-f2-nw-wires", "modular-suite/props/messy_apartment/apt_tangled_aether_wires.png", 9.35, 2.0, 1.25, 1.15, { z: 25 }),
    mkUpperProp("obj-f2-nw-dynamite", "modular-suite/props/mining_cavern/min_dynamite_bundle.png", 9.3, 1.95, 0.65, 0.55, { rot: -0.3, shadow: false, z: 28 }),
    mkUpperProp("obj-f2-nw-kachelofen", "modular-suite/props/harmony_arch/int_kachelofen_burgundy.png", 6.1, 8.95, 0.92, 0.92, { z: 25 }),
    mkUpperProp("obj-f2-nw-radiator", "modular-suite/props/harmony_arch/int_radiator_iron_long.png", 10.1, 5.2, 1.25, 0.42, { rot: Math.PI / 2, z: 25 }),
    mkUpperProp("obj-f2-nw-flares", "modular-suite/props/watchtower_garrison/wt_signal_flare_crate.png", 9.45, 7.8, 1.05, 0.88, { rot: 0.18, z: 25 }),
    mkUpperProp("obj-f2-nw-carbine", "modular-suite/props/watchtower_garrison/wt_aether_carbine_rifle.png", 9.75, 3.6, 1.25, 0.52, { rot: Math.PI / 2, z: 26 }),
    mkUpperProp("obj-f2-nw-papers", "modular-suite/props/messy_apartment/apt_scattered_newspapers.png", 7.8, 8.2, 1.2, 1.0, { shadow: false, z: 22 }),
    mkUpperProp("obj-f2-nw-dust", "modular-suite/props/weathering_overlays/wth_obj_dust_film_veil.png", 6.4, 3.6, 1.3, 1.3, { shadow: false, z: 22, opacity: 0.5 }),
    // Exterior 2F Balconies overlooking the Alley & Viaduct
    mkUpperProp("obj-f2-nw-balc-e", "modular-suite/props/harmony_arch/facade_balcony_fire_escape.png", 11.15, 7.2, 1.45, 0.72, { rot: Math.PI / 2, z: 26 }),
    mkUpperProp("obj-f2-nw-balc-s", "modular-suite/props/harmony_arch/facade_balcony_flowerbox_iron.png", 7.8, 10.3, 1.55, 0.82, { z: 26 }),

    // =========================================================================
    // 2. SW TENEMENT 2F — BAKER FAMILY'S COZY APARTMENT (x: 0.6..9.8, y: 17.6..26.3)
    // =========================================================================
    // Aligned Wooden Staircase descending to 1F SW Bakehouse
    mkUpperProp("obj-f2-sw-stairs-down", "objects/wood_interior_stairs.png", 1.8, 24.4, 1.75, 2.55, { rot: Math.PI, z: 24 }),
    // West Bedroom & Nursery (x: 0.8..4.8)
    mkUpperProp("obj-f2-sw-bed", "modular-suite/props/crowded_family/cf_crowded_parent_double_bed.png", 2.1, 19.3, 1.95, 2.05, { rot: Math.PI / 2, z: 25, tintHex: "#8C3B4A" }),
    mkUpperProp("obj-f2-sw-crib", "modular-suite/props/crowded_family/cf_wooden_baby_crib.png", 3.95, 19.0, 1.25, 1.55, { z: 25 }),
    mkUpperProp("obj-f2-sw-wardrobe", "objects/wooden_wardrobe_shelf.png", 1.7, 21.75, 1.85, 0.9, { z: 25 }),
    mkUpperProp("obj-f2-sw-laundry", "modular-suite/props/crowded_family/cf_overflowing_family_laundry.png", 4.05, 21.65, 1.2, 1.05, { z: 25 }),
    mkUpperProp("obj-f2-sw-pram", "modular-suite/props/crowded_family/cf_wicker_baby_pram.png", 3.7, 25.0, 1.05, 1.45, { rot: Math.PI / 2, z: 25 }),
    mkUpperProp("obj-f2-sw-kachelofen", "modular-suite/props/harmony_arch/int_kachelofen_cobalt.png", 4.3, 23.1, 0.9, 0.9, { z: 25 }),
    // East Kitchenette, Family Dining & Kids' Play Parlor (x: 5.2..9.6)
    mkUpperProp("obj-f2-sw-kitchen", "modular-suite/props/post_housing/ph_single_studio_kitchenette.png", 7.35, 18.6, 2.25, 1.1, { z: 25 }),
    mkUpperProp("obj-f2-sw-table", "modular-suite/props/crowded_family/cf_crowded_family_dining_table.png", 7.4, 21.6, 2.35, 1.65, { z: 25 }),
    mkUpperProp("obj-f2-sw-sofa", "modular-suite/props/crowded_family/cf_bare_parlor_sofa_colorable.png", 8.95, 24.45, 1.95, 0.98, { rot: -Math.PI / 2, z: 25, tintHex: "#2F6B5D" }),
    mkUpperProp("obj-f2-sw-round-rug", "modular-suite/props/hostel_living/hs_bare_round_braided_rug.png", 7.1, 24.4, 1.85, 1.85, { shadow: false, z: 21 }),
    mkUpperProp("obj-f2-sw-train", "modular-suite/props/crowded_family/cf_wooden_train_track_loop.png", 7.1, 24.4, 1.15, 1.15, { shadow: false, z: 24 }),
    mkUpperProp("obj-f2-sw-toychest", "modular-suite/props/crowded_family/cf_overflowing_toy_chest.png", 5.95, 25.55, 1.35, 0.92, { z: 25 }),
    mkUpperProp("obj-f2-sw-radiator", "modular-suite/props/harmony_arch/int_radiator_iron_short.png", 9.3, 21.8, 0.95, 0.42, { rot: Math.PI / 2, z: 25 }),
    mkUpperProp("obj-f2-sw-cat", "modular-suite/props/bedroom_home/home_sleeping_tabby_cat.png", 8.85, 24.6, 0.72, 0.72, { rot: 0.4, z: 27 }),
    // SW Exterior Flowerbox Balconies
    mkUpperProp("obj-f2-sw-balc-n", "modular-suite/props/harmony_arch/facade_balcony_flowerbox_iron.png", 7.4, 17.1, 1.55, 0.82, { rot: Math.PI, z: 26 }),
    mkUpperProp("obj-f2-sw-balc-e", "modular-suite/props/harmony_arch/facade_balcony_jugendstil_iron.png", 10.3, 21.8, 1.45, 0.72, { rot: Math.PI / 2, z: 26 }),

    // =========================================================================
    // 3. OBERSTADT 2F VIP GRAND MEZZANINE & CATWALK (x: 36.6..47.0, y: 6.2..20.6)
    // =========================================================================
    // Aligned Brass Spiral Staircase descending to 1F Salon
    mkUpperProp("obj-f2-upper-spiral", "objects/brass_spiral_staircase.png", 45.4, 19.0, 2.15, 2.15, { z: 26 }),
    // Focal Emerald & Brass Compass Medallion + Plush Velvet Seating
    mkUpperProp("obj-f2-upper-compass", "modular-suite/props/harmony_arch/floor_compass_emerald_brass.png", 40.8, 18.0, 2.35, 2.35, { shadow: false, z: 22, opacity: 0.92 }),
    mkUpperProp("obj-f2-upper-banquette-1", "modular-suite/props/tram_rotunda/rot_curved_velvet_banquette_colorable.png", 39.2, 16.95, 2.25, 1.08, { z: 25, tintHex: "#8C1D35" }),
    mkUpperProp("obj-f2-upper-banquette-2", "modular-suite/props/tram_rotunda/rot_curved_velvet_banquette_colorable.png", 39.2, 19.15, 2.25, 1.08, { rot: Math.PI, z: 25, tintHex: "#8C1D35" }),
    mkUpperProp("obj-f2-upper-tea", "objects/grand_tea_table.png", 41.0, 18.05, 1.75, 1.2, { z: 25 }),
    mkUpperProp("obj-f2-decanter", "modular-suite/props/boulevard_shops/bs_wine_decanter_glasses_tray.png", 40.75, 18.05, 0.78, 0.62, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-candelabra", "modular-suite/props/harmony_lighting/lgt_table_brass_candelabra_triple.png", 41.4, 18.05, 0.56, 0.56, { shadow: false, z: 28 }),
    // Wine Tasting Bar, Orrery Clock, Telescope, Harp, Globe, Kachelofen & Gilded Radiators
    mkUpperProp("obj-f2-upper-winebar", "modular-suite/props/boulevard_shops/bs_vintner_tasting_bar.png", 43.3, 16.45, 2.15, 1.0, { z: 25 }),
    mkUpperProp("obj-f2-upper-bookshelf", "objects/arcane_bookshelf_cabinet.png", 45.75, 16.65, 1.95, 0.95, { rot: Math.PI / 2, z: 25 }),
    mkUpperProp("obj-f2-upper-orrery", "modular-suite/props/boulevard_shops/bs_grandfather_orrery_clock.png", 42.6, 19.75, 0.92, 0.92, { z: 26 }),
    mkUpperProp("obj-f2-upper-kachelofen", "modular-suite/props/harmony_arch/int_kachelofen_ivory_gold.png", 37.45, 16.25, 0.92, 0.92, { z: 26 }),
    mkUpperProp("obj-f2-upper-radiator", "modular-suite/props/harmony_arch/int_radiator_brass_gilded.png", 40.8, 20.1, 1.25, 0.44, { z: 25 }),
    mkUpperProp("obj-f2-harp", "modular-suite/props/music_theater_tea/mus_mahogany_harp.png", 37.55, 17.9, 1.02, 1.2, { rot: -0.2, z: 26 }),
    mkUpperProp("obj-f2-telescope", "modular-suite/props/boulevard_shops/bs_telescope_brass_tripod.png", 37.45, 19.55, 1.05, 0.92, { rot: Math.PI, z: 26 }),
    mkUpperProp("obj-f2-globe", "modular-suite/props/library_alchemy/arc_terrestrial_globe.png", 43.4, 18.2, 0.8, 0.8, { z: 26 }),
    mkUpperProp("obj-f2-upper-palm-2", "objects/potted_palm_urn.png", 43.9, 19.6, 1.1, 1.1, { rot: -0.3, z: 26 }),
    // North Catwalk Inspection Overlook Gauges & Flare Box
    mkUpperProp("obj-f2-cat-gauge", "modular-suite/props/harmony_arch/int_boiler_gauge_panel.png", 41.2, 6.45, 1.15, 0.56, { z: 26 }),
    mkUpperProp("obj-f2-cat-toolbox", "modular-suite/props/watchtower_garrison/wt_signal_flare_crate.png", 45.2, 7.0, 0.95, 0.8, { z: 25 }),

    // =========================================================================
    // 4. NE WATCHTOWER 2F — GARRISON COMMAND & OBSERVATORY (x: 40.6..47.4, y: 0.4..3.6)
    // =========================================================================
    // Fortress Spiral Stair linking 1F Guardhouse <-> 2F Command <-> ROOF Searchlight!
    mkUpperProp("obj-f2-wt-stair", "modular-suite/props/watchtower_garrison/wt_fortress_spiral_stair.png", 46.3, 2.5, 1.55, 1.55, { z: 26 }),
    mkUpperProp("obj-f2-wt-rug", "modular-suite/props/watchtower_garrison/wt_colorable_garrison_rug.png", 43.6, 2.0, 2.35, 1.9, { shadow: false, z: 22, tintHex: "#1E3A5F" }),
    mkUpperProp("obj-f2-wt-maptable", "modular-suite/props/watchtower_garrison/wt_tactical_district_map_table.png", 43.5, 2.05, 1.75, 1.75, { z: 25 }),
    mkUpperProp("obj-f2-wt-rangefinder", "modular-suite/props/watchtower_garrison/wt_observatory_rangefinder.png", 41.5, 1.85, 1.05, 1.05, { rot: Math.PI, z: 26 }),
    mkUpperProp("obj-f2-wt-shutterlamp", "modular-suite/props/watchtower_garrison/wt_shutter_signal_lamp.png", 41.55, 2.95, 0.85, 0.85, { rot: Math.PI, z: 26 }),
    mkUpperProp("obj-f2-wt-dossier", "modular-suite/props/watchtower_garrison/wt_captain_dossier_cabinet.png", 45.1, 1.05, 1.35, 0.78, { z: 25 }),
    mkUpperProp("obj-f2-wt-speaking-tube", "modular-suite/props/watchtower_garrison/wt_speaking_tube_pipe.png", 45.25, 2.95, 0.65, 0.65, { z: 26 }),
    mkUpperProp("obj-f2-wt-armory", "modular-suite/props/watchtower_garrison/wt_garrison_armory_rack.png", 42.15, 0.95, 1.35, 0.75, { z: 25 }),
    mkUpperProp("obj-f2-wt-balc-w", "modular-suite/props/harmony_arch/facade_balcony_limestone_manor.png", 40.1, 2.0, 1.45, 0.75, { rot: -Math.PI / 2, z: 26 }),

    // =========================================================================
    // 5. 2F PHYSICAL LIGHTING FIXTURES (castsShadow: false, z: 28..30)
    // =========================================================================
    mkUpperProp("obj-f2-lgt-nw-pendant", "modular-suite/props/harmony_lighting/lgt_ceiling_enamel_workshop_pendant.png", 8.0, 5.2, 0.82, 0.82, { shadow: false, z: 30 }),
    mkUpperProp("obj-f2-lgt-nw-bedside", "modular-suite/props/harmony_lighting/lgt_table_bedside_amber_lamp.png", 1.3, 3.65, 0.55, 0.55, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-nw-sconce", "modular-suite/props/harmony_lighting/lgt_sconce_oil_reflector_wall.png", 10.1, 7.6, 0.62, 0.62, { rot: -Math.PI / 2, shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-sw-pendant", "modular-suite/props/harmony_lighting/lgt_ceiling_parlor_pleated_pendant.png", 7.4, 21.6, 0.82, 0.82, { shadow: false, z: 30 }),
    mkUpperProp("obj-f2-lgt-sw-parlor-floor", "modular-suite/props/harmony_lighting/lgt_floor_parlor_pleated_cream.png", 8.95, 25.55, 0.75, 0.75, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-sw-bedside", "modular-suite/props/harmony_lighting/lgt_table_bedside_rose_lamp.png", 3.15, 20.6, 0.52, 0.52, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-mezz-chand", "modular-suite/props/harmony_lighting/lgt_ceiling_crystal_palace_chandelier.png", 40.9, 18.0, 1.35, 1.35, { shadow: false, z: 30 }),
    mkUpperProp("obj-f2-lgt-mezz-torch-1", "modular-suite/props/harmony_lighting/lgt_floor_jugendstil_torchiere.png", 38.6, 15.9, 0.78, 0.78, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-mezz-torch-2", "modular-suite/props/harmony_lighting/lgt_floor_jugendstil_torchiere.png", 44.5, 15.9, 0.78, 0.78, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-mezz-tiffany", "modular-suite/props/harmony_lighting/lgt_table_tiffany_sovereign_lamp.png", 43.3, 16.45, 0.56, 0.56, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-cat-sconce-1", "modular-suite/props/harmony_lighting/lgt_sconce_aether_cyan_bracket.png", 37.1, 10.6, 0.65, 0.65, { rot: Math.PI / 2, shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-cat-sconce-2", "modular-suite/props/harmony_lighting/lgt_sconce_aether_cyan_bracket.png", 42.8, 6.4, 0.65, 0.65, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-lgt-wt-pendant", "modular-suite/props/harmony_lighting/lgt_ceiling_victorian_amber_pendant.png", 43.5, 2.0, 0.8, 0.8, { shadow: false, z: 30 }),
    mkUpperProp("obj-f2-lgt-wt-cyan", "modular-suite/props/harmony_lighting/lgt_table_aether_cyan_desk.png", 41.5, 1.35, 0.54, 0.54, { shadow: false, z: 28 }),

    // =========================================================================
    // 6. CURATED MAGIPUNK & RESIDENTIAL ENHANCEMENTS (2F — Newly Added Packs)
    // =========================================================================
    // NW Rebel Safehouse (clockwork_alchemy, tavern_guild, kiez_bierhalle_locksmith, messy_apartment)
    mkUpperProp("obj-f2-enh-nw-spider", "modular-suite/props/clockwork_alchemy/ck_clockwork_spider_chassis.png", 8.25, 2.65, 0.95, 0.82, { rot: -0.25, z: 26 }),
    mkUpperProp("obj-f2-enh-nw-climbgear", "modular-suite/props/tavern_guild/th_climbing_gear_cloak_tarp.png", 9.55, 6.45, 0.98, 0.95, { rot: 0.2, z: 25 }),
    mkUpperProp("obj-f2-enh-nw-shelf", "modular-suite/props/kiez_bierhalle_locksmith/eisen_hardware_shelving_rack.png", 5.9, 4.35, 1.38, 0.68, { rot: Math.PI / 2, z: 25 }),
    mkUpperProp("obj-f2-enh-nw-ashtray", "modular-suite/props/messy_apartment/apt_ashtray_playing_cards.png", 7.15, 4.78, 0.5, 0.44, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-enh-nw-paper", "modular-suite/props/messy_apartment/apt_single_open_newspaper.png", 8.6, 5.72, 0.54, 0.47, { rot: 0.14, shadow: false, z: 28 }),

    // SW Baker Family Apartment (bookshop_antiquariat, sovereign_college, kitchen)
    mkUpperProp("obj-f2-enh-sw-armchair", "modular-suite/props/bookshop_antiquariat/bk_tufted_reading_armchair_colorable.png", 5.75, 23.15, 0.96, 0.96, { rot: -0.45, z: 25, tintHex: "#8C3B4A" }),
    mkUpperProp("obj-f2-enh-sw-teatray", "modular-suite/props/sovereign_college/slc_student_tea_tray.png", 7.45, 21.55, 0.52, 0.52, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-enh-sw-stockpot", "modular-suite/props/kitchen/kit_copper_stockpot.png", 8.02, 18.58, 0.48, 0.41, { shadow: false, z: 28 }),
    mkUpperProp("obj-f2-enh-sw-plates", "modular-suite/props/kitchen/kit_ceramic_plate_stack.png", 6.65, 18.58, 0.4, 0.42, { shadow: false, z: 28 }),

    // Oberstadt 2F VIP Mezzanine & Inspection Catwalk (bookshop_antiquariat, sovereign_college, astral_planar, clockwork_alchemy)
    mkUpperProp("obj-f2-enh-mezz-foliotable", "modular-suite/props/bookshop_antiquariat/bk_curved_folio_globe_table.png", 41.3, 16.32, 1.22, 0.85, { z: 25 }),
    mkUpperProp("obj-f2-enh-cat-armillary", "modular-suite/props/sovereign_college/slc_celestial_armillary_stand.png", 37.6, 14.05, 1.02, 1.02, { z: 26 }),
    mkUpperProp("obj-f2-enh-cat-orrery", "modular-suite/props/astral_planar/as_brass_celestial_orrery.png", 37.65, 12.15, 1.12, 1.12, { z: 26 }),
    mkUpperProp("obj-f2-enh-cat-pneumatic", "modular-suite/props/clockwork_alchemy/ck_pneumatic_dispatch_console.png", 39.35, 6.68, 1.14, 0.82, { z: 26 }),

    // NE Watchtower 2F Command Room (tavern_guild, astral_planar)
    mkUpperProp("obj-f2-enh-wt-noticeboard", "modular-suite/props/tavern_guild/tv_guild_quest_noticeboard.png", 43.62, 0.88, 1.0, 0.72, { z: 25 }),
    mkUpperProp("obj-f2-enh-wt-telescope", "modular-suite/props/astral_planar/as_brass_observatory_telescope.png", 45.02, 2.0, 0.94, 0.94, { rot: Math.PI / 2, z: 26 }),
  ];

  const f2Lights: LightNode[] = [
    mkUpperLight("lt-f2-rebel-planning", "2F Rebel Loft Planning Lamp", 8.0, 5.2, 6.2, 1.18, "#FFD57E", { flicker: true }),
    mkUpperLight("lt-f2-bedroom-lamp", "2F Rebel Bedroom Bedside Lamp", 2.2, 3.2, 5.0, 0.96, "#FFC46B", { flicker: true }),
    mkUpperLight("lt-f2-nw-stove", "2F Burgundy Kachelofen Glow", 6.1, 8.95, 4.0, 0.78, "#FF8A3D", { flicker: true }),
    mkUpperLight("lt-f2-sw-dining", "2F Baker Family Dining Pendant", 7.4, 21.6, 6.2, 1.16, "#FFDA85"),
    mkUpperLight("lt-f2-sw-parlor", "2F Baker Parlor Floor Lamp", 8.8, 25.2, 4.6, 0.88, "#FFE099"),
    mkUpperLight("lt-f2-sw-bedroom", "2F Baker Bedroom Nursery Lamp", 2.9, 20.6, 5.2, 0.98, "#FFCC80"),
    mkUpperLight("lt-f2-vip-mezzanine", "2F VIP Mezzanine Crystal Chandelier", 40.9, 18.0, 7.6, 1.24, "#FFE296"),
    mkUpperLight("lt-f2-mezz-bar", "2F VIP Wine Bar Tiffany Lamp", 43.3, 16.45, 4.8, 0.9, "#FFCB70"),
    mkUpperLight("lt-f2-catwalk-w", "2F Dynamo Catwalk Aether Sconce W", 37.5, 10.6, 5.2, 0.85, "#48DCFF", { castShadows: false }),
    mkUpperLight("lt-f2-catwalk-n", "2F Dynamo Catwalk Aether Sconce N", 42.8, 6.8, 5.0, 0.82, "#48DCFF", { castShadows: false }),
    mkUpperLight("lt-f2-wt-command", "2F Watchtower Command Pendant", 43.5, 2.0, 5.8, 1.12, "#FFE08A"),
    mkUpperLight("lt-f2-wt-rangefinder", "2F Watchtower Aether Rangefinder Glow", 41.5, 1.85, 4.2, 0.82, "#58E4FF", { castShadows: false }),
  ];

  const f2Notes: DmNotePin[] = [
    {
      id: "dm-f2-1",
      x: 8.2,
      y: 5.0,
      badge: "SECRET",
      title: "Funicular Sabotage Blueprints",
      body: "Blueprints pinned to the table mark the exact voltage needed to derail Carriage #1 at the Abt passing switch, plus tonight's smuggler password.",
      colorHex: "#F59E0B",
    },
    {
      id: "dm-f2-2",
      x: 10.6,
      y: 7.2,
      badge: "AMBUSH",
      title: "Fire-Escape Sniper Nest",
      body: "Rebel sharpshooter with three-quarters cover overlooking the Lower Boarding Plaza and both funicular tracks (+12ft elevation).",
      colorHex: "#EF4444",
    },
    {
      id: "dm-f2-3",
      x: 7.4,
      y: 21.6,
      badge: "NOTE",
      title: "Baker Family Sanctuary",
      body: "Non-combatant household sheltering an injured courier beneath the kids' toy fort; sympathetic to Unterstadt rebels if approached peacefully.",
      colorHex: "#10B981",
    },
    {
      id: "dm-f2-4",
      x: 41.0,
      y: 14.9,
      badge: "NOTE",
      title: "Opera-Box Overlook (+12ft Drop)",
      body: "Vaulting the gilded balustrade drops directly onto the Aether Bullwheel catwalk or into the spinning cable pit (DC 13 Acrobatics).",
      colorHex: "#38BDF8",
    },
    {
      id: "dm-f2-5",
      x: 43.5,
      y: 2.0,
      badge: "AMBUSH",
      title: "Watchtower Captain's Command Room",
      body: "Contains the speaking tube to 1F Guardhouse, cipher key for the B1 Containment Safe, and rangefinder tracking both skyships.",
      colorHex: "#8B5CF6",
    },
  ];

  // =========================================================================
  // LEVEL ROOF (+24 ft) — ICONIC BERLIN MANSARD ROOFTOP PARKOUR & SNIPER ARENA
  // =========================================================================
  const roofObjects: ObjectStamp[] = [
    // Base Roof Silhouettes (z: 30..33)
    mkUpperProp("obj-roof-car-n", "objects/magipunk_funicular_roof.png", 24.4, 10.7, 5.15, 2.55, { z: 30 }),
    mkUpperProp("obj-roof-car-s", "objects/magipunk_funicular_roof.png", 22.8, 16.3, 5.15, 2.55, { rot: Math.PI, z: 31 }),
    mkUpperProp("obj-roof-lower-n", "objects/lower_tenement_roof_a.png", 5.6, 5.3, 11.1, 10.1, { z: 32 }),
    mkUpperProp("obj-roof-lower-s", "objects/lower_tenement_roof_b.png", 5.2, 21.95, 10.3, 9.8, { z: 32 }),
    mkUpperProp("obj-roof-upper-dome", "objects/upper_terminal_glass_dome.png", 41.8, 13.2, 11.4, 15.9, { z: 33, opacity: 0.96 }),
    mkUpperProp("obj-roof-upper-mansion", "objects/upper_town_mansard_roof.png", 44.0, 2.0, 7.4, 3.8, { z: 33 }),

    // --- NW TENEMENT ROOFTOP DRESSING (x: 0.4..10.9, y: 0.5..10.1) ---
    mkUpperProp("obj-roof-nw-soot-1", "modular-suite/props/weathering_overlays/wth_obj_soot_smudge_cap.png", 2.3, 2.1, 2.0, 1.7, { shadow: false, z: 34, opacity: 0.65 }),
    mkUpperProp("obj-roof-nw-soot-2", "modular-suite/props/weathering_overlays/wth_obj_soot_smudge_cap.png", 6.2, 8.6, 1.9, 1.6, { shadow: false, z: 34, opacity: 0.62 }),
    mkUpperProp("obj-roof-nw-moss", "modular-suite/props/weathering_overlays/wth_obj_verdigris_copper_patina.png", 8.8, 3.0, 2.2, 1.8, { shadow: false, z: 34, opacity: 0.55 }),
    mkUpperProp("obj-roof-nw-chim-1", "modular-suite/props/harmony_arch/roof_chimney_brick_triple.png", 2.3, 2.1, 1.55, 0.85, { z: 36 }),
    mkUpperProp("obj-roof-nw-chim-2", "modular-suite/props/harmony_arch/roof_chimney_brick_double.png", 6.1, 8.75, 1.35, 0.85, { z: 36 }),
    mkUpperProp("obj-roof-nw-dormer-1", "modular-suite/props/harmony_arch/roof_dormer_slate_lit.png", 3.6, 9.5, 1.15, 1.35, { z: 37 }),
    mkUpperProp("obj-roof-nw-dormer-2", "modular-suite/props/harmony_arch/roof_dormer_slate_lit.png", 8.0, 9.5, 1.15, 1.35, { z: 37 }),
    mkUpperProp("obj-roof-nw-dormer-3", "modular-suite/props/harmony_arch/roof_dormer_slate_dark.png", 10.35, 3.6, 1.15, 1.35, { rot: -Math.PI / 2, z: 37 }),
    mkUpperProp("obj-roof-nw-dormer-4", "modular-suite/props/harmony_arch/roof_dormer_copper_verdigris.png", 10.35, 7.2, 1.15, 1.35, { rot: -Math.PI / 2, z: 37 }),
    mkUpperProp("obj-roof-nw-skylight", "modular-suite/props/harmony_arch/roof_skylight_brass_warm.png", 7.8, 5.2, 1.7, 1.28, { z: 36 }),
    mkUpperProp("obj-roof-nw-watertower", "modular-suite/props/harmony_arch/roof_water_tower_oak.png", 2.4, 7.6, 1.85, 1.85, { z: 38 }),
    mkUpperProp("obj-roof-nw-vent-1", "modular-suite/props/harmony_arch/roof_turbine_iron_exhaust.png", 5.2, 2.3, 0.92, 0.92, { z: 37 }),
    mkUpperProp("obj-roof-nw-vent-2", "modular-suite/props/harmony_arch/roof_turbine_brass_vent.png", 8.6, 2.3, 0.92, 0.92, { z: 37 }),
    mkUpperProp("obj-roof-nw-breach", "modular-suite/props/harmony_arch/roof_attic_rafter_breach.png", 4.7, 5.3, 1.35, 1.15, { z: 36 }),
    mkUpperProp("obj-roof-nw-vane", "modular-suite/props/harmony_arch/roof_spire_iron_weathervane.png", 9.6, 1.3, 0.95, 0.95, { z: 39 }),
    mkUpperProp("obj-roof-nw-flare", "modular-suite/props/watchtower_garrison/wt_signal_flare_crate.png", 9.4, 8.2, 0.92, 0.78, { rot: 0.25, z: 37 }),
    mkUpperProp("obj-roof-nw-chim-3", "modular-suite/props/harmony_arch/roof_chimney_brick_single.png", 1.8, 5.2, 0.95, 0.95, { z: 36 }),
    mkUpperProp("obj-roof-nw-dormer-w", "modular-suite/props/harmony_arch/roof_dormer_slate_lit.png", 1.15, 3.4, 1.1, 1.28, { rot: Math.PI / 2, z: 37 }),
    mkUpperProp("obj-roof-nw-sniper-bags", "modular-suite/props/watchtower_garrison/wt_sandbag_embrasure_arc.png", 9.65, 5.6, 1.35, 0.72, { rot: Math.PI / 2, z: 37 }),
    mkUpperProp("obj-roof-nw-lantern", "modular-suite/props/harmony_lighting/lgt_lantern_hooded_iron.png", 8.85, 6.25, 0.56, 0.56, { shadow: false, z: 39 }),
    mkUpperProp("obj-roof-nw-hatch", "modular-suite/portals/harmony/hatch_attic_pine_trapdoor.png", 3.4, 4.9, 1.15, 1.15, { shadow: false, z: 35 }),

    // --- SW BAKERY TENEMENT ROOFTOP DRESSING (x: 0.4..10.1, y: 17.4..26.5) ---
    mkUpperProp("obj-roof-sw-soot-1", "modular-suite/props/weathering_overlays/wth_obj_soot_smudge_cap.png", 2.0, 19.2, 2.3, 1.9, { shadow: false, z: 34, opacity: 0.72 }),
    mkUpperProp("obj-roof-sw-patina", "modular-suite/props/weathering_overlays/wth_obj_verdigris_copper_patina.png", 7.4, 23.6, 2.2, 1.8, { shadow: false, z: 34, opacity: 0.52 }),
    // Bakery Oven Main Brick Chimney Stack (directly above 1F Brick Bread Oven @ 2.0, 19.2!)
    mkUpperProp("obj-roof-sw-chim-oven", "modular-suite/props/harmony_arch/roof_chimney_brick_triple.png", 2.0, 19.2, 1.7, 0.95, { z: 37 }),
    mkUpperProp("obj-roof-sw-chim-2", "modular-suite/props/harmony_arch/roof_chimney_yellow_klinker.png", 4.3, 23.1, 1.35, 0.85, { z: 36 }),
    mkUpperProp("obj-roof-sw-dormer-1", "modular-suite/props/harmony_arch/roof_dormer_terracotta.png", 3.0, 17.9, 1.15, 1.35, { rot: Math.PI, z: 37 }),
    mkUpperProp("obj-roof-sw-dormer-2", "modular-suite/props/harmony_arch/roof_dormer_slate_lit.png", 7.4, 17.9, 1.15, 1.35, { rot: Math.PI, z: 37 }),
    mkUpperProp("obj-roof-sw-dormer-3", "modular-suite/props/harmony_arch/roof_dormer_slate_lit.png", 9.6, 21.8, 1.15, 1.35, { rot: -Math.PI / 2, z: 37 }),
    mkUpperProp("obj-roof-sw-dormer-s", "modular-suite/props/harmony_arch/roof_dormer_copper_verdigris.png", 6.2, 25.95, 1.15, 1.32, { z: 37 }),
    mkUpperProp("obj-roof-sw-skylight", "modular-suite/props/harmony_arch/roof_skylight_conservatory_lg.png", 7.2, 21.8, 1.95, 1.2, { z: 36 }),
    mkUpperProp("obj-roof-sw-skylight-2", "modular-suite/props/harmony_arch/roof_skylight_brass_warm.png", 4.35, 20.5, 1.45, 1.08, { z: 36 }),
    mkUpperProp("obj-roof-sw-watertower", "modular-suite/props/harmony_arch/roof_water_tower_copper.png", 2.1, 24.4, 1.8, 1.8, { z: 38 }),
    mkUpperProp("obj-roof-sw-turbine", "modular-suite/props/harmony_arch/roof_turbine_brass_vent.png", 5.6, 24.6, 0.95, 0.95, { z: 37 }),
    mkUpperProp("obj-roof-sw-lightning", "modular-suite/props/harmony_arch/roof_spire_copper_lightning.png", 9.1, 25.4, 0.95, 0.95, { z: 39 }),
    mkUpperProp("obj-roof-sw-lantern", "modular-suite/props/harmony_lighting/lgt_lantern_railroad_brass.png", 8.5, 20.3, 0.56, 0.56, { shadow: false, z: 39 }),

    // --- EAST OBERSTADT GLASS DOME AETHER COLLECTOR ARRAY (x: 36.4..47.2, y: 5.5..20.8) ---
    mkUpperProp("obj-roof-dome-patina-n", "modular-suite/props/weathering_overlays/wth_obj_verdigris_copper_patina.png", 37.6, 7.2, 2.1, 1.8, { shadow: false, z: 34, opacity: 0.45 }),
    mkUpperProp("obj-roof-dome-patina-s", "modular-suite/props/weathering_overlays/wth_obj_verdigris_copper_patina.png", 45.8, 19.2, 2.1, 1.8, { shadow: false, z: 34, opacity: 0.45 }),
    // Grand Central Aether Collector Cupola (above Bullwheel Dynamo @ 40.65, 13.5!)
    mkUpperProp("obj-roof-dome-center", "modular-suite/props/harmony_arch/roof_skylight_dome_aether.png", 41.8, 11.4, 2.85, 2.85, { z: 38 }),
    // Twin Brass Secondary Cupolas flanking the Atrium Ridge
    mkUpperProp("obj-roof-dome-brass-n", "modular-suite/props/harmony_arch/roof_skylight_dome_brass.png", 41.8, 7.6, 1.85, 1.85, { z: 37 }),
    mkUpperProp("obj-roof-dome-brass-s", "modular-suite/props/harmony_arch/roof_skylight_dome_glass.png", 41.8, 17.6, 2.25, 2.25, { z: 37 }),
    // Glowing Cyan Aether-Coil Roof Turbines + Relay Dish + 4 Corner Copper Lightning Spires
    mkUpperProp("obj-roof-dome-coil-w", "modular-suite/props/harmony_arch/roof_turbine_aether_coil.png", 38.2, 11.4, 1.25, 1.25, { z: 38 }),
    mkUpperProp("obj-roof-dome-coil-e", "modular-suite/props/harmony_arch/roof_turbine_aether_coil.png", 45.4, 11.4, 1.25, 1.25, { z: 38 }),
    mkUpperProp("obj-roof-dome-dish", "modular-suite/props/harmony_arch/roof_spire_aether_dish.png", 45.2, 7.6, 1.3, 1.3, { rot: -0.4, z: 39 }),
    mkUpperProp("obj-roof-dome-spire-nw", "modular-suite/props/harmony_arch/roof_spire_copper_lightning.png", 37.1, 6.4, 0.92, 0.92, { z: 39 }),
    mkUpperProp("obj-roof-dome-spire-ne", "modular-suite/props/harmony_arch/roof_spire_copper_lightning.png", 46.5, 6.4, 0.92, 0.92, { z: 39 }),
    mkUpperProp("obj-roof-dome-spire-sw", "modular-suite/props/harmony_arch/roof_spire_copper_lightning.png", 37.1, 20.0, 0.92, 0.92, { z: 39 }),
    mkUpperProp("obj-roof-dome-spire-se", "modular-suite/props/harmony_arch/roof_spire_copper_lightning.png", 46.5, 20.0, 0.92, 0.92, { z: 39 }),

    // --- NE WATCHTOWER ROOFTOP SEARCHLIGHT & SNIPER EMPLACEMENT (x: 40.4..47.5, y: 0.3..3.7) ---
    mkUpperProp("obj-roof-wt-sandbag-n", "modular-suite/props/watchtower_garrison/wt_sandbag_embrasure_arc.png", 41.2, 1.2, 1.4, 0.78, { rot: -Math.PI / 2, z: 36 }),
    mkUpperProp("obj-roof-wt-sandbag-s", "modular-suite/props/watchtower_garrison/wt_sandbag_embrasure_arc.png", 41.2, 2.85, 1.4, 0.78, { rot: -Math.PI / 2, z: 36 }),
    mkUpperProp("obj-roof-wt-searchlight", "modular-suite/props/watchtower_garrison/wt_searchlight_turret_aether.png", 42.3, 2.0, 1.55, 1.55, { rot: Math.PI, z: 38 }),
    mkUpperProp("obj-roof-wt-capbank", "modular-suite/props/watchtower_garrison/wt_searchlight_capacitor_bank.png", 44.1, 1.25, 1.35, 0.92, { z: 37 }),
    mkUpperProp("obj-roof-wt-alarm", "modular-suite/props/watchtower_garrison/wt_district_alarm_bell.png", 44.2, 2.9, 1.05, 1.05, { z: 38 }),
    mkUpperProp("obj-roof-wt-semaphore", "modular-suite/props/watchtower_garrison/wt_semaphore_signal_rack.png", 45.6, 1.1, 1.1, 0.78, { z: 37 }),
    mkUpperProp("obj-roof-wt-hatch", "modular-suite/portals/harmony/hatch_iron_coal_chute.png", 46.3, 2.5, 1.2, 1.2, { shadow: false, z: 36 }),
    mkUpperProp("obj-roof-wt-lantern", "modular-suite/props/harmony_lighting/lgt_lantern_aether_portable.png", 43.25, 2.85, 0.58, 0.58, { shadow: false, z: 39 }),

    // --- CURATED ROOFTOP AIRSHIP DOCK, TESLA COILS & PARKOUR ENHANCEMENTS (ROOF) ---
    mkUpperProp("obj-roof-enh-bollard-w", "modular-suite/props/clockwork_alchemy/ck_airship_mooring_bollard.png", 37.9, 15.2, 1.05, 1.05, { z: 38 }),
    mkUpperProp("obj-roof-enh-bollard-e", "modular-suite/props/clockwork_alchemy/ck_airship_mooring_bollard.png", 45.7, 15.2, 1.05, 1.05, { z: 38 }),
    mkUpperProp("obj-roof-enh-crane", "modular-suite/props/clockwork_alchemy/ck_airship_dock_loading_crane.png", 45.55, 17.85, 1.55, 1.55, { rot: -0.35, z: 39 }),
    mkUpperProp("obj-roof-enh-tesla", "modular-suite/props/clockwork_alchemy/ck_twin_tesla_coil_bank.png", 41.8, 14.55, 1.45, 0.94, { z: 38 }),
    mkUpperProp("obj-roof-enh-scar-dome", "modular-suite/props/tactical_fx/fx_lightning_bolt_scar.png", 43.8, 11.4, 1.45, 1.5, { rot: 0.35, shadow: false, z: 35, opacity: 0.56 }),
    mkUpperProp("obj-roof-enh-scar-sw", "modular-suite/props/tactical_fx/fx_lightning_bolt_scar.png", 8.5, 24.8, 1.25, 1.29, { rot: -0.4, shadow: false, z: 35, opacity: 0.54 }),
    mkUpperProp("obj-roof-enh-nw-climbgear", "modular-suite/props/tavern_guild/th_climbing_gear_cloak_tarp.png", 7.15, 6.85, 1.02, 0.99, { rot: -0.25, z: 37 }),
  ];

  const roofPaths: SplinePath[] = [
    // NW Rooftop Parkour Plank Catwalk linking Attic Hatch -> Rafter Breach -> East Sniper Embrasure (clear of skylights/chimneys!)
    {
      id: "path-roof-nw-catwalk",
      assetId: "modular-suite/paths/harmony/path_wooden_boardwalk.png",
      points: [
        { x: 3.9, y: 6.2 },
        { x: 6.3, y: 6.45 },
        { x: 8.75, y: 6.2 },
      ],
      widthCells: 0.68,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.92,
      blocksScatter: false,
    },
    // SW Rooftop Plank Maintenance Walkway linking Copper Water Tower -> Skylight -> East Eave (clear of chimneys!)
    {
      id: "path-roof-sw-catwalk",
      assetId: "modular-suite/paths/harmony/path_wooden_boardwalk.png",
      points: [
        { x: 3.15, y: 24.2 },
        { x: 5.6, y: 23.75 },
        { x: 8.6, y: 23.4 },
      ],
      widthCells: 0.68,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.92,
      blocksScatter: false,
    },
  ];

  const roofLights: LightNode[] = [
    // Warm Berlin Blue-Hour Skylight, Dormer & Rooftop Lantern Rim Illumination on West Tenement Roofs!
    mkUpperLight("lt-roof-nw-skylight", "NW Atelier Skylight Spill", 7.8, 5.2, 6.2, 0.95, "#FFD37A", { castShadows: false }),
    mkUpperLight("lt-roof-nw-watertower", "NW Rooftop Ridge Moonlight & Dormer Spill", 3.2, 5.2, 6.4, 0.72, "#A8C8F0", { castShadows: false }),
    mkUpperLight("lt-roof-nw-dormer", "NW South Dormer Warm Glow", 5.8, 9.5, 4.8, 0.82, "#FFC96E", { castShadows: false }),
    mkUpperLight("lt-roof-nw-sniper", "NW Rooftop Sniper Lantern", 8.85, 6.25, 4.6, 0.86, "#FFB854", { castShadows: false, flicker: true }),
    mkUpperLight("lt-roof-sw-skylight", "SW Bakery Skylight Spill", 7.2, 21.8, 6.4, 0.95, "#FFD680", { castShadows: false }),
    mkUpperLight("lt-roof-sw-ridge", "SW Bakery Roof Warm Dormer & Skylight Spill", 4.3, 21.4, 6.2, 0.82, "#FFCA78", { castShadows: false }),
    mkUpperLight("lt-roof-sw-watertower", "SW Copper Water Tower Moonlight Rim", 2.4, 24.4, 5.4, 0.65, "#9BC4EE", { castShadows: false }),
    mkUpperLight("lt-roof-sw-chimney", "SW Brick Oven Flue Ember Glow", 2.0, 19.2, 4.2, 0.76, "#FF7F32", { castShadows: false, flicker: true }),
    // Stained-Glass Clerestory Glow on Both Funicular Carriage Roofs!
    mkUpperLight("lt-roof-car-n-glass", "Carriage #1 Clerestory Aether Glow", 24.4, 10.7, 4.2, 0.84, "#58E4FF", { castShadows: false }),
    mkUpperLight("lt-roof-car-s-glass", "Carriage #2 Clerestory Warm Glow", 22.8, 16.3, 4.2, 0.84, "#FFD47A", { castShadows: false }),
    // East Grand Dome Collector & Watchtower Rooftop Searchlight
    mkUpperLight("lt-roof-dome-aether", "Grand Dome Aether Collector Beacon", 41.8, 11.4, 8.0, 1.2, "#48DCFF", { castShadows: false, flicker: true }),
    mkUpperLight("lt-roof-dome-salon", "Grand Dome Salon Warm Glow", 41.8, 17.6, 6.4, 0.92, "#FFE299", { castShadows: false }),
    mkUpperLight("lt-roof-dome-dish", "Aether Relay Dish Pulse", 45.2, 7.6, 4.6, 0.82, "#A78BFA", { castShadows: false, flicker: true }),
    mkUpperLight("lt-roof-wt-beacon", "Watchtower Roof Lantern", 43.3, 2.5, 5.2, 0.9, "#FFE08A", { castShadows: false }),
    // Dramatic Swiveling Rooftop Aether Searchlight sweeping west across the viaduct!
    mkUpperLight("lt-roof-wt-searchlight", "Watchtower Rooftop Aether Searchlight", 41.6, 2.0, 11.5, 1.15, "#B8F2FF", {
      castShadows: false,
      coneAngleDeg: 36,
      directionRad: Math.PI - 0.22,
    }),
  ];

  const roofNotes: DmNotePin[] = [
    {
      id: "dm-roof-1",
      x: 42.3,
      y: 2.0,
      badge: "AMBUSH",
      title: "Watchtower Searchlight & Alarm Bell",
      body: "Sweeping the Aether Searchlight reveals invisible or hiding creatures within its 55ft cone; ringing the District Alarm Bell summons 4 Oberstadt guards in 2 rounds.",
      colorHex: "#EF4444",
    },
    {
      id: "dm-roof-2",
      x: 41.8,
      y: 11.4,
      badge: "HAZARD",
      title: "Live Aether Collector Dome",
      body: "The glass panels shatter under 15 damage (24ft drop straight onto the Bullwheel!). Sabotaging both flanking coils cuts funicular haulage power.",
      colorHex: "#22D3EE",
    },
    {
      id: "dm-roof-3",
      x: 4.7,
      y: 5.3,
      badge: "SECRET",
      title: "Attic Rafter Breach & Rooftop Zipline",
      body: "Loose slate rafters drop cleanly into the 2F Rebel Safehouse. A grappling hook anchored to the oak water tower reaches the passing Sky-Brig's boarding rope.",
      colorHex: "#10B981",
    },
    {
      id: "dm-roof-4",
      x: 2.0,
      y: 19.2,
      badge: "NOTE",
      title: "Bakery Smoke Flue Cover",
      body: "Warm coal smoke drifts east from the triple chimney, granting lightly obscured concealment along the SW roof ridge.",
      colorHex: "#F59E0B",
    },
  ];

  return [
    {
      id: "layer-floor2-slabs",
      name: "Loft & Mezzanine",
      kind: "terrain",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-floor2",
      terrainStrokes: f2Terrains,
    },
    {
      id: "layer-floor2-balcony",
      name: "Mezzanine Catwalk",
      kind: "paths",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-floor2",
      paths: f2Paths,
    },
    {
      id: "layer-floor2-walls",
      name: "Upper Walls & Rails",
      kind: "walls",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-floor2",
      walls: f2Walls,
      portals: f2Portals,
    },
    {
      id: "layer-floor2-objects",
      name: "Loft Furnishings",
      kind: "objects",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-floor2",
      objects: f2Objects,
    },
    {
      id: "layer-floor2-lights",
      name: "Upper Interior Lights",
      kind: "lights",
      visible: false,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      levelId: "lvl-floor2",
      lights: f2Lights,
    },
    {
      id: "layer-floor2-notes",
      name: "Upper Floor Notes",
      kind: "dm_notes",
      visible: false,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-floor2",
      dmNotes: f2Notes,
    },
    {
      id: "layer-roofs",
      name: "Roofs & Glass Dome",
      kind: "objects",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-roofs",
      objects: roofObjects,
    },
    {
      id: "layer-roof-paths",
      name: "Rooftop Catwalks",
      kind: "paths",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-roofs",
      paths: roofPaths,
    },
    {
      id: "layer-roof-lights",
      name: "Rooftop Beacons",
      kind: "lights",
      visible: true,
      locked: false,
      dmOnly: false,
      opacity: 1,
      blendMode: "add",
      levelId: "lvl-roofs",
      lights: roofLights,
    },
    {
      id: "layer-roof-notes",
      name: "Rooftop Notes",
      kind: "dm_notes",
      visible: false,
      locked: false,
      dmOnly: true,
      opacity: 1,
      blendMode: "normal",
      levelId: "lvl-roofs",
      dmNotes: roofNotes,
    },
  ];
}
