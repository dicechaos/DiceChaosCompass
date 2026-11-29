import {
  DEFAULT_RECOLOR,
  type DmNotePin,
  type LightNode,
  type ObjectStamp,
  type SplinePath,
} from "@/types/map";

function mk1fProp(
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

function mk1fLight(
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
 * Sovereign-grade 1F architectural trim paths: overhead café string lights, cyan boarding garland,
 * brass stanchions, copper dynamo steam pipes, alley drain gutters, climbing vines & catenary wire.
 */
export function createFunicular1fExtraPaths(): SplinePath[] {
  return [
    // Inlaid Marble Mosaic Border framing Oberstadt Grand Waiting Salon
    {
      id: "path-1f-salon-mosaic-border",
      assetId: "modular-suite/paths/harmony/path_border_marble_mosaic.png",
      points: [
        { x: 37.3, y: 16.05 },
        { x: 46.3, y: 16.05 },
        { x: 46.3, y: 19.95 },
        { x: 37.3, y: 19.95 },
        { x: 37.3, y: 16.05 },
      ],
      widthCells: 0.36,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.9,
      blocksScatter: false,
    },
    // Cobalt Tile Trim framing Unterstadt Clinic Floor
    {
      id: "path-1f-clinic-tile-border",
      assetId: "modular-suite/paths/harmony/path_border_tile_cobalt.png",
      points: [
        { x: 1.0, y: 1.2 },
        { x: 5.05, y: 1.2 },
        { x: 5.05, y: 9.4 },
        { x: 1.0, y: 9.4 },
        { x: 1.0, y: 1.2 },
      ],
      widthCells: 0.28,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.88,
      blocksScatter: false,
    },
    // Twin Copper Steam Pipes along the Upper Dynamo Hall North & East Walls
    {
      id: "path-1f-dynamo-steam-pipes",
      assetId: "modular-suite/paths/harmony/path_copper_twin_steam_pipes.png",
      points: [
        { x: 37.1, y: 6.35 },
        { x: 42.1, y: 6.35 },
        { x: 42.1, y: 12.2 },
      ],
      widthCells: 0.48,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.96,
      blocksScatter: false,
    },
    // Brass Triple Conduit linking Dynamo Bullwheel Pit to Brake Cutoff Console
    {
      id: "path-1f-dynamo-brass-conduit",
      assetId: "modular-suite/paths/harmony/path_brass_triple_conduit.png",
      points: [
        { x: 38.6, y: 8.6 },
        { x: 38.6, y: 11.4 },
        { x: 40.2, y: 12.6 },
      ],
      widthCells: 0.42,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.95,
      blocksScatter: false,
    },
    // Velvet Brass Boarding Queue Stanchions on Oberstadt Platform
    {
      id: "path-1f-vip-stanchion-n",
      assetId: "modular-suite/paths/harmony/path_brass_stanchion_velvet.png",
      points: [
        { x: 34.8, y: 11.95 },
        { x: 36.2, y: 11.95 },
      ],
      widthCells: 0.42,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.96,
      blocksScatter: false,
    },
    {
      id: "path-1f-vip-stanchion-s",
      assetId: "modular-suite/paths/harmony/path_brass_stanchion_velvet.png",
      points: [
        { x: 34.8, y: 15.05 },
        { x: 36.2, y: 15.05 },
      ],
      widthCells: 0.42,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.96,
      blocksScatter: false,
    },
    // Cast-Iron Storm Drain Gutter running down Unterstadt Wet Market Alley
    {
      id: "path-1f-alley-gutter",
      assetId: "modular-suite/paths/harmony/path_iron_drain_gutter.png",
      points: [
        { x: 0.5, y: 10.35 },
        { x: 10.4, y: 10.35 },
      ],
      widthCells: 0.34,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.88,
      blocksScatter: false,
    },
    // Berlin Sidewalk Curb edging the Lower Timber Boarding Deck
    {
      id: "path-1f-lower-deck-curb",
      assetId: "modular-suite/paths/harmony/path_berlin_sidewalk_curb.png",
      points: [
        { x: 10.8, y: 0.4 },
        { x: 10.8, y: 10.2 },
        { x: 10.8, y: 17.2 },
        { x: 10.2, y: 26.6 },
      ],
      widthCells: 0.42,
      curved: false,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.92,
      blocksScatter: false,
    },
    // Overhead Warm Café String Lights draped across Oberstadt South Café Terrace
    {
      id: "path-1f-cafe-string-1",
      assetId: "modular-suite/paths/harmony/path_cafe_warm_string_lights.png",
      points: [
        { x: 36.6, y: 20.8 },
        { x: 38.8, y: 22.8 },
        { x: 42.2, y: 21.1 },
      ],
      widthCells: 0.46,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.94,
      blocksScatter: false,
    },
    {
      id: "path-1f-cafe-string-2",
      assetId: "modular-suite/paths/harmony/path_cafe_warm_string_lights.png",
      points: [
        { x: 34.4, y: 21.8 },
        { x: 37.8, y: 24.4 },
        { x: 41.8, y: 24.0 },
      ],
      widthCells: 0.46,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.92,
      blocksScatter: false,
    },
    // Overhead Cyan Aether Lantern Garland over Unterstadt Boarding Plaza
    {
      id: "path-1f-boarding-garland",
      assetId: "modular-suite/paths/harmony/path_aether_cyan_lantern_line.png",
      points: [
        { x: 10.7, y: 9.8 },
        { x: 11.7, y: 13.5 },
        { x: 10.0, y: 17.5 },
      ],
      widthCells: 0.46,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.92,
      blocksScatter: false,
    },
    // Overhead Tramway Catenary Power Wire arching from North Gantry to Upper Terminal
    {
      id: "path-1f-catenary-wire",
      assetId: "modular-suite/paths/harmony/path_overhead_trolley_wire.png",
      points: [
        { x: 13.5, y: 11.6 },
        { x: 24.0, y: 10.5 },
        { x: 34.8, y: 11.6 },
      ],
      widthCells: 0.24,
      curved: true,
      taperEnds: false,
      fadeEnds: false,
      opacity: 0.72,
      blocksScatter: false,
    },
    // Climbing Rose & Golden Ivy Vines draping Oberstadt Fountain Arch & South Escarpment
    {
      id: "path-1f-fountain-roses",
      assetId: "modular-suite/paths/harmony/path_climbing_rose_vine.png",
      points: [
        { x: 34.9, y: 1.6 },
        { x: 36.8, y: 0.75 },
        { x: 38.7, y: 1.6 },
      ],
      widthCells: 0.56,
      curved: true,
      taperEnds: true,
      fadeEnds: false,
      opacity: 0.92,
      blocksScatter: false,
    },
    {
      id: "path-1f-escarpment-ivy",
      assetId: "modular-suite/paths/harmony/path_golden_ivy_autumn.png",
      points: [
        { x: 26.8, y: 21.1 },
        { x: 28.4, y: 20.8 },
        { x: 29.8, y: 21.1 },
      ],
      widthCells: 0.55,
      curved: true,
      taperEnds: true,
      fadeEnds: false,
      opacity: 0.9,
      blocksScatter: false,
    },
    // Lavender Park Border framing Oberstadt South Garden
    {
      id: "path-1f-garden-lavender",
      assetId: "modular-suite/paths/harmony/path_lavender_park_border.png",
      points: [
        { x: 35.0, y: 26.35 },
        { x: 39.2, y: 26.35 },
        { x: 42.6, y: 26.2 },
      ],
      widthCells: 0.52,
      curved: true,
      taperEnds: true,
      fadeEnds: false,
      opacity: 0.92,
      blocksScatter: false,
    },
  ];
}

/**
 * Sovereign-grade 1F Set-Dressing & Architectural Storytelling Layer additions:
 *  - Floor medallions, doormats, glass cellar light-wells & focal inlays
 *  - Storefront awnings, hanging wrought-iron shop signs, station columns & wall buttresses
 *  - Dense NW Clinic & Postal/Ticket Office interiors
 *  - Dense SW Brick-Oven Bakery, Copper Range Hood & Aligned SW Staircase up to 2F
 *  - Lived-in Unterstadt Market Alley (Litfaßsäule, postbox, bicycles, vigil shrine, cellar hatch)
 *  - Escarpment Gantry & Belvedere tactical cover + masonry buttresses
 *  - Cathedral-grade Oberstadt Aether Dynamo Vault (sigil, switchboard, gauges, manifolds, clarifier, arc lamps)
 *  - Opulent Oberstadt Grand Waiting Salon & Aristocrat Café Terrace (windbreaks, bistro sets, marquee, timetable)
 *  - Fortified NE Watchtower Guardhouse (booking desk, telegraph, armory, wanted board, spiral stair to 2F, sandbags)
 *  - Physical Harmony lighting fixtures paired 1:1 with dynamic lights!
 */
export function createFunicular1fExtraObjects(): ObjectStamp[] {
  return [
    // =========================================================================
    // 1. FLOOR MEDALLIONS, DOORMATS, CELLAR LIGHT-WELLS & GRATES (z: 6..9, shadow: false)
    // =========================================================================
    // Glowing Cyan Aether Sigil directly beneath the Upper Bullwheel Dynamo!
    mk1fProp("obj-1f-sigil-dynamo", "modular-suite/props/harmony_arch/floor_sigil_aether_cyan.png", 40.65, 13.5, 4.4, 4.4, { shadow: false, z: 6, opacity: 0.86 }),
    mk1fProp("obj-1f-hub-cap", "modular-suite/props/harmony_arch/floor_conduit_hub_violet.png", 44.6, 9.8, 1.45, 1.45, { shadow: false, z: 7, opacity: 0.85 }),
    mk1fProp("obj-1f-hub-brake", "modular-suite/props/harmony_arch/floor_conduit_hub_cyan.png", 38.6, 9.8, 1.15, 1.15, { shadow: false, z: 7, opacity: 0.82 }),
    // Emerald & Brass Floor Compass in Oberstadt Grand Waiting Salon
    mk1fProp("obj-1f-compass-salon", "modular-suite/props/harmony_arch/floor_compass_emerald_brass.png", 42.1, 18.1, 2.35, 2.35, { shadow: false, z: 7, opacity: 0.92 }),
    // Marble & Gold Compass in Oberstadt North Fountain Plaza
    mk1fProp("obj-1f-compass-plaza", "modular-suite/props/harmony_arch/floor_compass_marble_gold.png", 36.8, 2.8, 4.35, 4.35, { shadow: false, z: 6, opacity: 0.72 }),
    // Doormats at every 1F doorway
    mk1fProp("obj-1f-mat-clinic", "modular-suite/props/harmony_arch/floor_doormat_emerald_woven.png", 3.2, 10.22, 1.05, 0.65, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-mat-ticket", "modular-suite/props/harmony_arch/floor_doormat_coir_rustic.png", 11.02, 6.4, 1.05, 0.65, { rot: Math.PI / 2, shadow: false, z: 8 }),
    mk1fProp("obj-1f-mat-bakery", "modular-suite/props/harmony_arch/floor_doormat_coir_rustic.png", 7.2, 17.18, 1.05, 0.65, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-mat-salon", "modular-suite/props/harmony_arch/floor_doormat_crimson_gold.png", 43.0, 21.05, 1.35, 0.78, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-mat-guard", "modular-suite/props/harmony_arch/floor_doormat_crimson_gold.png", 40.15, 2.0, 1.05, 0.65, { rot: Math.PI / 2, shadow: false, z: 8 }),
    // Berlin Sidewalk Glass-Prism Cellar Light-Wells, Manholes & Brass Tree Grates
    mk1fProp("obj-1f-prism-1", "modular-suite/props/harmony_arch/floor_sidewalk_glass_prism.png", 5.8, 10.22, 1.15, 0.68, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-prism-2", "modular-suite/props/harmony_arch/floor_sidewalk_glass_prism.png", 3.0, 17.15, 1.15, 0.68, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-prism-3", "modular-suite/props/harmony_arch/floor_sidewalk_glass_prism.png", 39.2, 21.05, 1.2, 0.72, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-manhole-berlin", "modular-suite/props/harmony_arch/floor_manhole_berlin_iron.png", 11.7, 11.15, 0.9, 0.9, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-manhole-aether", "modular-suite/props/harmony_arch/floor_manhole_aether_valve.png", 35.15, 10.1, 0.92, 0.92, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-cellar-hatch", "modular-suite/props/city_streets/st_sidewalk_cellar_hatch_flush.png", 10.45, 19.6, 1.35, 1.05, { rot: Math.PI / 2, shadow: false, z: 8 }),
    mk1fProp("obj-1f-tree-grate-1", "modular-suite/props/harmony_arch/str_tree_grate_brass_sq.png", 35.6, 25.4, 1.45, 1.45, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-tree-grate-2", "modular-suite/props/harmony_arch/str_tree_grate_brass_sq.png", 46.2, 22.0, 1.55, 1.55, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-tree-grate-3", "modular-suite/props/harmony_arch/str_tree_grate_berlin_sq.png", 34.8, 2.7, 1.35, 1.35, { shadow: false, z: 8 }),

    // =========================================================================
    // 2. STOREFRONT AWNINGS, HANGING SHOP SIGNS, COLUMNS & BUTTRESSES (z: 16..27)
    // =========================================================================
    // Striped Berlin Storefront Awnings
    mk1fProp("obj-1f-awn-clinic", "modular-suite/props/harmony_arch/facade_awning_emerald_cream.png", 3.2, 10.28, 2.25, 0.88, { z: 26 }),
    mk1fProp("obj-1f-awn-post", "modular-suite/props/post_housing/ph_postal_awning_prussian_gold.png", 11.08, 6.4, 2.4, 0.9, { rot: -Math.PI / 2, z: 26 }),
    mk1fProp("obj-1f-awn-bakery", "modular-suite/props/harmony_arch/facade_awning_burgundy_gold.png", 7.2, 17.12, 2.45, 0.92, { rot: Math.PI, z: 26 }),
    mk1fProp("obj-1f-awn-bake-win", "modular-suite/props/harmony_arch/facade_awning_mustard_walnut.png", 3.0, 17.12, 2.0, 0.82, { rot: Math.PI, z: 26 }),
    mk1fProp("obj-1f-marquee-salon", "modular-suite/props/harmony_arch/facade_marquee_theater_glass.png", 43.0, 21.15, 2.85, 1.25, { z: 26 }),
    mk1fProp("obj-1f-awn-cafe", "modular-suite/props/harmony_arch/facade_awning_navy_cream.png", 39.0, 21.08, 2.35, 0.9, { z: 26 }),
    // Hanging Wrought-Iron Guild & Shop Signs
    mk1fProp("obj-1f-sign-clinic", "modular-suite/props/harmony_arch/facade_sign_apothecary_flask.png", 1.7, 10.32, 0.85, 0.68, { z: 27 }),
    mk1fProp("obj-1f-sign-post", "modular-suite/props/harmony_arch/facade_sign_post_office.png", 11.12, 4.75, 0.85, 0.68, { rot: Math.PI / 2, z: 27 }),
    mk1fProp("obj-1f-sign-bakery", "modular-suite/props/harmony_arch/facade_sign_bakery_pretzel.png", 8.8, 17.08, 0.88, 0.7, { z: 27 }),
    mk1fProp("obj-1f-sign-cafe", "modular-suite/props/harmony_arch/facade_sign_cafe_teahouse.png", 37.35, 21.15, 0.88, 0.7, { z: 27 }),
    mk1fProp("obj-1f-sign-clock", "modular-suite/props/harmony_arch/facade_sign_clockmaker_gear.png", 36.12, 11.2, 0.85, 0.68, { rot: -Math.PI / 2, z: 27 }),
    // Cast-Iron Jugendstil Station Columns & Aether Pylons framing both portals & embankments
    mk1fProp("obj-1f-col-lower-n", "modular-suite/props/harmony_arch/col_jugendstil_station_iron.png", 13.75, 11.75, 0.88, 0.88, { z: 23 }),
    mk1fProp("obj-1f-col-lower-s", "modular-suite/props/harmony_arch/col_jugendstil_station_iron.png", 13.75, 15.25, 0.88, 0.88, { z: 23 }),
    mk1fProp("obj-1f-col-upper-n", "modular-suite/props/harmony_arch/col_pylon_aether_cyan.png", 36.05, 11.9, 0.92, 0.92, { z: 23 }),
    mk1fProp("obj-1f-col-upper-s", "modular-suite/props/harmony_arch/col_pylon_aether_cyan.png", 36.05, 15.1, 0.92, 0.92, { z: 23 }),
    mk1fProp("obj-1f-col-plaza-1", "modular-suite/props/harmony_arch/col_jugendstil_verdigris.png", 34.4, 6.2, 0.86, 0.86, { z: 23 }),
    mk1fProp("obj-1f-col-plaza-2", "modular-suite/props/harmony_arch/col_jugendstil_verdigris.png", 34.4, 21.0, 0.86, 0.86, { z: 23 }),
    mk1fProp("obj-1f-col-dynamo-1", "modular-suite/props/harmony_arch/col_pylon_sovereign_violet.png", 42.95, 6.3, 0.84, 0.84, { z: 22 }),
    mk1fProp("obj-1f-col-dynamo-2", "modular-suite/props/harmony_arch/col_pylon_sovereign_violet.png", 42.95, 14.8, 0.84, 0.84, { z: 22 }),
    // Masonry Buttresses anchoring the Steep Escarpment Retaining Walls
    mk1fProp("obj-1f-but-e1", "modular-suite/props/harmony_arch/col_buttress_limestone.png", 32.3, 9.2, 0.85, 1.15, { rot: Math.PI / 2, z: 12 }),
    mk1fProp("obj-1f-but-e2", "modular-suite/props/harmony_arch/col_buttress_limestone.png", 32.3, 17.8, 0.85, 1.15, { rot: Math.PI / 2, z: 12 }),
    mk1fProp("obj-1f-but-w1", "modular-suite/props/harmony_arch/col_buttress_brick.png", 15.1, 8.8, 0.85, 1.15, { rot: -Math.PI / 2, z: 12 }),
    mk1fProp("obj-1f-but-w2", "modular-suite/props/harmony_arch/col_buttress_brick.png", 15.1, 18.4, 0.85, 1.15, { rot: -Math.PI / 2, z: 12 }),

    // =========================================================================
    // 3. NW CLINIC & POSTAL / FUNICULAR TICKET OFFICE UPGRADES (x: 0.6..10.6)
    // =========================================================================
    mk1fProp("obj-1f-clinic-kachel", "modular-suite/props/harmony_arch/int_kachelofen_emerald.png", 1.35, 1.55, 0.88, 0.88, { z: 14 }),
    mk1fProp("obj-1f-clinic-vanity", "modular-suite/props/harmony_arch/int_washroom_marble_vanity.png", 4.75, 1.5, 1.15, 0.62, { z: 13 }),
    mk1fProp("obj-1f-clinic-rad", "modular-suite/props/harmony_arch/int_radiator_iron_short.png", 1.0, 7.2, 0.92, 0.42, { rot: Math.PI / 2, z: 13 }),
    mk1fProp("obj-1f-post-pobox", "modular-suite/props/post_housing/ph_po_box_brass_wall_bank.png", 7.4, 1.35, 2.35, 0.88, { z: 14 }),
    mk1fProp("obj-1f-post-sorting", "modular-suite/props/post_housing/ph_mail_sorting_table_bins.png", 6.4, 5.2, 1.75, 1.0, { rot: Math.PI / 2, z: 13 }),
    mk1fProp("obj-1f-post-kiosk", "modular-suite/props/post_housing/ph_postal_writing_kiosk_stand.png", 9.65, 4.3, 1.45, 0.82, { rot: Math.PI / 2, z: 13 }),
    mk1fProp("obj-1f-post-mailboxes", "modular-suite/props/post_housing/ph_tenant_mailbox_key_rack.png", 6.2, 9.25, 1.65, 0.72, { z: 13 }),
    mk1fProp("obj-1f-post-cart", "modular-suite/props/post_housing/ph_mail_sack_canvas_cart.png", 9.65, 8.75, 1.25, 0.9, { rot: -0.22, z: 14 }),
    mk1fProp("obj-1f-ticket-punch", "modular-suite/props/tram_rotunda/rot_ticket_punch_dispenser.png", 8.45, 3.45, 0.72, 0.58, { shadow: false, z: 19 }),

    // =========================================================================
    // 4. SW BRICK-OVEN BAKERY, BAKEHOUSE & ALIGNED 2F STAIRWELL (x: 0.6..9.8)
    // =========================================================================
    // Aligned Wooden Interior Staircase ascending to NEW SW 2F Baker Family Apartment!
    mk1fProp("obj-1f-sw-stairs-up", "objects/wood_interior_stairs.png", 1.8, 24.4, 1.75, 2.55, { z: 14 }),
    // Copper Range Hood over Brick Bread Oven + Baker Tools
    mk1fProp("obj-1f-bak-hood", "modular-suite/props/harmony_arch/int_kitchen_copper_hood.png", 2.0, 18.25, 1.75, 0.85, { z: 22 }),
    mk1fProp("obj-1f-bak-trough", "modular-suite/props/bakery/bak_dough_trough.png", 3.85, 18.95, 1.35, 0.88, { z: 13 }),
    mk1fProp("obj-1f-bak-peel", "modular-suite/props/bakery/bak_wooden_bread_peel.png", 3.3, 20.1, 0.55, 1.35, { rot: 0.3, z: 14 }),
    mk1fProp("obj-1f-bak-coolrack", "modular-suite/props/bakery/bak_cookie_cooling_rack.png", 4.15, 21.1, 1.05, 0.78, { z: 14 }),
    mk1fProp("obj-1f-bak-cinnamon", "modular-suite/props/bakery/bak_cinnamon_rolls_tray.png", 3.7, 22.8, 0.62, 0.82, { shadow: false, z: 19 }),
    mk1fProp("obj-1f-bak-jam", "modular-suite/props/bakery/bak_jam_honey_jars.png", 2.25, 22.8, 0.58, 0.34, { shadow: false, z: 19 }),
    // East Bakery Salesroom & Café Showcase
    mk1fProp("obj-1f-bak-showcase", "modular-suite/props/tram_rotunda/rot_pastry_glass_dome_case.png", 8.65, 23.6, 1.45, 1.05, { rot: Math.PI / 2, z: 15 }),
    mk1fProp("obj-1f-bak-espresso", "modular-suite/props/tram_rotunda/rot_brass_espresso_machine.png", 8.75, 18.6, 1.1, 0.92, { rot: Math.PI / 2, z: 15 }),
    mk1fProp("obj-1f-bak-scale", "modular-suite/props/bakery/bak_brass_balance_scale.png", 8.75, 22.65, 0.68, 0.42, { rot: Math.PI / 2, shadow: false, z: 20 }),
    mk1fProp("obj-1f-bak-bistro", "modular-suite/props/tram_rotunda/rot_marble_bistro_table_set.png", 6.45, 21.9, 1.55, 1.55, { z: 14 }),
    mk1fProp("obj-1f-bak-kachel", "modular-suite/props/harmony_arch/int_kachelofen_ochre.png", 5.6, 25.4, 0.86, 0.86, { z: 14 }),

    // =========================================================================
    // 5. UNTERSTADT WET COBBLE MARKET ALLEY & BOARDING PLAZA (x: 0.5..14.2)
    // =========================================================================
    mk1fProp("obj-1f-alley-postbox", "modular-suite/props/harmony_arch/str_letterbox_prussian_blue.png", 10.9, 9.95, 0.72, 0.72, { z: 16 }),
    mk1fProp("obj-1f-alley-bikerack", "modular-suite/props/harmony_arch/str_bike_rack_iron.png", 1.55, 10.55, 1.35, 0.68, { z: 14 }),
    mk1fProp("obj-1f-alley-noticeboard", "modular-suite/props/harmony_arch/str_noticeboard_civic.png", 10.95, 3.3, 1.18, 0.52, { rot: Math.PI / 2, z: 15 }),
    mk1fProp("obj-1f-alley-newsrack", "modular-suite/props/tram_rotunda/rot_street_newsstand_rack.png", 11.4, 17.6, 1.35, 0.82, { rot: Math.PI / 2, z: 14 }),
    mk1fProp("obj-1f-alley-bench-n", "modular-suite/props/harmony_arch/str_bench_berlin_park.png", 12.6, 7.6, 1.35, 0.62, { rot: Math.PI / 2, z: 14 }),
    mk1fProp("obj-1f-alley-bench-s", "modular-suite/props/harmony_arch/str_bench_berlin_park.png", 12.6, 19.3, 1.35, 0.62, { rot: Math.PI / 2, z: 14 }),
    mk1fProp("obj-1f-alley-bollards-n", "modular-suite/props/city_streets/st_iron_bollard_chain_pair.png", 12.2, 11.95, 1.55, 0.58, { z: 14 }),
    mk1fProp("obj-1f-alley-bollards-s", "modular-suite/props/city_streets/st_iron_bollard_chain_pair.png", 12.2, 15.05, 1.55, 0.58, { z: 14 }),
    mk1fProp("obj-1f-alley-vigil", "modular-suite/props/harmony_arch/int_shrine_vigil_candles.png", 0.9, 17.05, 1.05, 0.62, { z: 14 }),
    mk1fProp("obj-1f-alley-fountain", "modular-suite/props/harmony_arch/str_drinking_fountain_iron.png", 13.1, 4.1, 0.78, 0.78, { z: 14 }),
    mk1fProp("obj-1f-alley-steam-grate", "modular-suite/props/city_streets/st_cast_iron_alley_steam_vent.png", 6.2, 15.35, 1.1, 1.1, { shadow: false, z: 9 }),
    mk1fProp("obj-1f-alley-planter-1", "modular-suite/props/harmony_arch/str_planter_brick_roses.png", 5.5, 17.05, 1.25, 0.62, { z: 14 }),
    mk1fProp("obj-1f-alley-luggage", "modular-suite/props/city_streets/st_brass_porter_luggage_cart.png", 12.55, 17.9, 1.45, 0.88, { rot: -0.25, z: 14 }),

    // =========================================================================
    // 6. ESCARPMENT SERVICE GANTRY & BELVEDERE LANDINGS (x: 19..30)
    // =========================================================================
    mk1fProp("obj-1f-gantry-sandbag", "modular-suite/props/watchtower_garrison/wt_sandbag_embrasure_arc.png", 25.0, 4.65, 1.3, 0.72, { rot: Math.PI / 2, z: 22 }),
    mk1fProp("obj-1f-gantry-semaphore", "modular-suite/props/watchtower_garrison/wt_semaphore_signal_rack.png", 22.8, 5.75, 1.05, 0.72, { z: 22 }),
    mk1fProp("obj-1f-gantry-cart", "modular-suite/props/municipal_sewers/sew_maintenance_tool_cart.png", 23.6, 5.5, 1.35, 0.95, { rot: -0.1, z: 22 }),
    mk1fProp("obj-1f-south-fountain", "modular-suite/props/harmony_arch/str_drinking_fountain_stone.png", 21.7, 23.85, 0.8, 0.8, { z: 22 }),
    mk1fProp("obj-1f-south-planter-lav", "modular-suite/props/harmony_arch/str_planter_stone_lavender.png", 28.25, 23.9, 1.3, 0.65, { z: 22 }),

    // =========================================================================
    // 7. OBERSTADT AETHER DYNAMO VAULT — MAGI-PUNK CATHEDRAL OF ENGINEERING (x: 36.6..47.0, y: 5.8..15.4)
    //    (Zero overlap with Bullwheel @ 40.65,13.5, Sheaves @ 38.56,12.98/14.02, or Haulage Cables!)
    // =========================================================================
    // Circular Brass & Cyan Aether Tram Switchboard Console in NW Dynamo Bay
    mk1fProp("obj-1f-dyn-switchboard", "modular-suite/props/tram_rotunda/rot_aether_tram_switchboard.png", 40.9, 8.35, 2.0, 2.0, { z: 16 }),
    // Riveted Brass Pneumatic Dispatch Manifold along North Wall (cleanly separated from bench!)
    mk1fProp("obj-1f-dyn-pneumatic", "modular-suite/props/tram_rotunda/rot_pneumatic_tube_manifold.png", 38.6, 6.42, 1.65, 0.84, { z: 15 }),
    // Twin Boiler Pressure Gauge Panels along West, Divider & North Bulkheads (zero clarifier overlap!)
    mk1fProp("obj-1f-dyn-gauge-1", "modular-suite/props/harmony_arch/int_boiler_gauge_panel.png", 37.2, 8.85, 1.2, 0.58, { rot: Math.PI / 2, z: 16 }),
    mk1fProp("obj-1f-dyn-gauge-2", "modular-suite/props/harmony_arch/int_boiler_gauge_panel.png", 42.08, 10.4, 1.2, 0.58, { rot: -Math.PI / 2, z: 16 }),
    mk1fProp("obj-1f-dyn-gauge-3", "modular-suite/props/harmony_arch/int_boiler_gauge_panel.png", 44.5, 6.4, 1.3, 0.64, { z: 16 }),
    // Copper Aether Cooling Clarifier & Auxiliary Tool Benches in Dynamo Hall
    mk1fProp("obj-1f-dyn-clarifier", "modular-suite/props/municipal_sewers/sew_aether_drain_clarifier_tank.png", 37.75, 10.85, 1.9, 1.04, { rot: Math.PI / 2, z: 15 }),
    mk1fProp("obj-1f-dyn-toolbench", "modular-suite/props/watchtower_garrison/wt_armorer_cleaning_bench.png", 46.0, 6.65, 1.35, 0.85, { z: 15 }),
    mk1fProp("obj-1f-dyn-valve-1", "modular-suite/props/sewers_alleys/sew_pipe_wheel_valve.png", 42.1, 14.55, 0.82, 0.82, { z: 16 }),
    mk1fProp("obj-1f-dyn-keybench", "modular-suite/props/kiez_bierhalle_locksmith/eisen_locksmith_key_bench.png", 40.95, 6.45, 1.75, 0.72, { z: 15 }),
    mk1fProp("obj-1f-dyn-toolcart", "modular-suite/props/municipal_sewers/sew_maintenance_tool_cart.png", 37.55, 14.75, 1.3, 0.9, { rot: -0.25, z: 15 }),
    mk1fProp("obj-1f-dyn-safe", "modular-suite/props/boulevard_shops/bs_vintner_counting_safe_cabinet.png", 46.15, 14.65, 1.05, 0.82, { z: 15 }),
    mk1fProp("obj-1f-dyn-shrine", "modular-suite/props/harmony_arch/int_shrine_aether_reliquary.png", 46.3, 9.8, 1.15, 0.68, { rot: -Math.PI / 2, z: 16 }),

    // =========================================================================
    // 8. OBERSTADT GRAND WAITING SALON (x: 36.6..47.0, y: 15.4..20.6)
    // =========================================================================
    mk1fProp("obj-1f-salon-timetable", "modular-suite/props/tram_rotunda/rot_tram_timetable_board.png", 39.2, 16.0, 1.85, 0.82, { z: 16 }),
    mk1fProp("obj-1f-salon-curio", "modular-suite/props/boulevard_shops/bs_curio_glass_display_case.png", 42.3, 16.08, 1.55, 0.85, { z: 15 }),
    mk1fProp("obj-1f-salon-newsstick", "modular-suite/props/tram_rotunda/rot_newspaper_stick_rack.png", 41.3, 17.15, 1.05, 0.76, { z: 15 }),
    mk1fProp("obj-1f-salon-kachel", "modular-suite/props/harmony_arch/int_kachelofen_ivory_gold.png", 46.25, 16.2, 0.9, 0.9, { z: 15 }),
    mk1fProp("obj-1f-salon-rad-1", "modular-suite/props/harmony_arch/int_radiator_brass_gilded.png", 39.0, 20.1, 1.25, 0.44, { z: 14 }),
    mk1fProp("obj-1f-salon-porter", "modular-suite/props/city_streets/st_brass_porter_luggage_cart.png", 40.95, 19.75, 1.3, 0.8, { rot: 0.08, z: 15 }),
    mk1fProp("obj-1f-salon-clock", "modular-suite/props/boulevard_shops/bs_grandfather_orrery_clock.png", 37.3, 18.1, 0.88, 0.88, { z: 15 }),

    // =========================================================================
    // 9. OBERSTADT NORTH FOUNTAIN PLAZA & SOUTH ARISTOCRAT CAFÉ TERRACE
    // =========================================================================
    // North Fountain Plaza (x: 34..40.4, y: 0.4..5.6)
    mk1fProp("obj-1f-plaza-bench-n", "modular-suite/props/harmony_arch/str_bench_marble_palace.png", 36.8, 4.95, 1.45, 0.68, { z: 14 }),
    mk1fProp("obj-1f-plaza-bench-e", "modular-suite/props/harmony_arch/str_bench_marble_palace.png", 39.25, 2.75, 1.45, 0.68, { rot: Math.PI / 2, z: 14 }),
    mk1fProp("obj-1f-plaza-planter-1", "modular-suite/props/city_streets/st_stone_boulevard_planter.png", 39.4, 5.15, 1.45, 0.9, { z: 14 }),
    mk1fProp("obj-1f-plaza-planter-2", "modular-suite/props/harmony_arch/str_planter_stone_marigold.png", 44.8, 5.15, 1.35, 0.68, { z: 14 }),
    mk1fProp("obj-1f-plaza-postbox", "modular-suite/props/harmony_arch/str_letterbox_brass_magipunk.png", 40.3, 4.75, 0.72, 0.72, { z: 15 }),
    mk1fProp("obj-1f-plaza-bollard-1", "modular-suite/props/harmony_arch/str_bollard_iron_brass.png", 34.4, 11.5, 0.56, 0.56, { z: 15 }),
    mk1fProp("obj-1f-plaza-bollard-2", "modular-suite/props/harmony_arch/str_bollard_iron_brass.png", 34.4, 15.5, 0.56, 0.56, { z: 15 }),
    mk1fProp("obj-1f-plaza-litfass", "modular-suite/props/city_streets/st_berlin_litfass_column.png", 46.5, 4.65, 1.28, 1.28, { z: 16 }),
    // South Aristocrat Café Terrace (x: 34.2..47.5, y: 20.8..26.6)
    mk1fProp("obj-1f-cafe-wind-1", "modular-suite/props/harmony_arch/str_cafe_glass_windbreak.png", 34.7, 22.8, 1.45, 0.54, { rot: Math.PI / 2, z: 15 }),
    mk1fProp("obj-1f-cafe-wind-2", "modular-suite/props/harmony_arch/str_cafe_glass_windbreak.png", 36.2, 21.45, 1.45, 0.54, { z: 15 }),
    mk1fProp("obj-1f-cafe-wind-3", "modular-suite/props/harmony_arch/str_cafe_glass_windbreak.png", 41.2, 22.3, 1.45, 0.54, { rot: Math.PI / 2, z: 15 }),
    mk1fProp("obj-1f-cafe-bistro-new", "modular-suite/props/tram_rotunda/rot_marble_bistro_table_set.png", 38.4, 22.15, 1.55, 1.55, { z: 14 }),
    mk1fProp("obj-1f-cafe-bistro-se", "modular-suite/props/tram_rotunda/rot_marble_bistro_table_set.png", 41.65, 25.05, 1.45, 1.45, { rot: 0.35, z: 14 }),
    mk1fProp("obj-1f-cafe-planter-1", "modular-suite/props/harmony_arch/str_planter_stone_lavender.png", 35.1, 21.5, 1.25, 0.62, { z: 14 }),
    mk1fProp("obj-1f-cafe-planter-2", "modular-suite/props/harmony_arch/str_planter_stone_marigold.png", 44.9, 21.25, 1.25, 0.62, { z: 14 }),
    mk1fProp("obj-1f-cafe-bench", "modular-suite/props/harmony_arch/str_bench_green_park.png", 45.1, 25.85, 1.45, 0.66, { z: 14 }),
    mk1fProp("obj-1f-cafe-bollard-1", "modular-suite/props/harmony_arch/str_bollard_iron_brass.png", 42.15, 21.75, 0.54, 0.54, { z: 15 }),
    mk1fProp("obj-1f-cafe-bollard-2", "modular-suite/props/harmony_arch/str_bollard_iron_brass.png", 43.95, 21.75, 0.54, 0.54, { z: 15 }),
    mk1fProp("obj-1f-cafe-step-lantern", "modular-suite/props/harmony_lighting/lgt_street_courtyard_pillar_lantern.png", 46.8, 25.55, 0.78, 0.78, { shadow: false, z: 24 }),

    // =========================================================================
    // 10. NE WATCHTOWER GUARDHOUSE (1F — x: 40.6..47.4, y: 0.4..3.6)
    // =========================================================================
    // Aligned Fortress Spiral Stair linking 1F <-> 2F Command <-> ROOF Searchlight
    mk1fProp("obj-1f-wt-spiral", "modular-suite/props/watchtower_garrison/wt_fortress_spiral_stair.png", 46.3, 2.5, 1.55, 1.55, { z: 16 }),
    mk1fProp("obj-1f-wt-rug", "modular-suite/props/watchtower_garrison/wt_colorable_garrison_rug.png", 43.4, 2.0, 2.35, 1.85, { shadow: false, z: 8, tintHex: "#1E3A5F" }),
    mk1fProp("obj-1f-wt-wanted", "modular-suite/props/watchtower_garrison/wt_wanted_curfew_board.png", 42.0, 0.9, 1.25, 0.7, { z: 15 }),
    mk1fProp("obj-1f-wt-telegraph", "modular-suite/props/watchtower_garrison/wt_aether_telegraph_console.png", 44.95, 1.05, 1.35, 0.85, { z: 15 }),
    mk1fProp("obj-1f-wt-armory", "modular-suite/props/watchtower_garrison/wt_garrison_armory_rack.png", 41.45, 2.95, 1.35, 0.76, { z: 15 }),
    mk1fProp("obj-1f-wt-boots", "modular-suite/props/watchtower_garrison/wt_greatcoat_boot_rack.png", 43.4, 3.08, 1.25, 0.72, { z: 15 }),
    mk1fProp("obj-1f-wt-speaking", "modular-suite/props/watchtower_garrison/wt_speaking_tube_pipe.png", 45.25, 2.95, 0.65, 0.65, { z: 16 }),
    mk1fProp("obj-1f-wt-keys", "modular-suite/props/watchtower_garrison/wt_key_cabinet_wall.png", 46.8, 1.15, 0.82, 0.58, { rot: -Math.PI / 2, z: 15 }),
    mk1fProp("obj-1f-wt-sandbag-ext", "modular-suite/props/watchtower_garrison/wt_sandbag_embrasure_arc.png", 39.85, 0.95, 1.25, 0.68, { rot: -Math.PI / 2, z: 15 }),

    // =========================================================================
    // 11. 1F PHYSICAL HARMONY LIGHTING FIXTURES (castsShadow: false, z: 22..28)
    // =========================================================================
    // NW Clinic & Post Office
    mk1fProp("obj-1f-lgt-clinic-pend", "modular-suite/props/harmony_lighting/lgt_ceiling_enamel_workshop_pendant.png", 3.1, 5.2, 0.78, 0.78, { shadow: false, z: 27 }),
    mk1fProp("obj-1f-lgt-clinic-spirit", "modular-suite/props/harmony_lighting/lgt_table_apothecaries_spirit_lamp.png", 2.75, 3.1, 0.48, 0.48, { shadow: false, z: 22 }),
    mk1fProp("obj-1f-lgt-post-pend", "modular-suite/props/harmony_lighting/lgt_ceiling_billiard_green_pendant.png", 8.0, 5.8, 0.84, 0.84, { shadow: false, z: 27 }),
    // SW Bakery & Bakehouse
    mk1fProp("obj-1f-lgt-bak-pend-1", "modular-suite/props/harmony_lighting/lgt_ceiling_copper_kitchen_pendant.png", 3.2, 21.0, 0.8, 0.8, { shadow: false, z: 27 }),
    mk1fProp("obj-1f-lgt-bak-pend-2", "modular-suite/props/harmony_lighting/lgt_ceiling_cafe_milkglass_pendant.png", 7.2, 21.6, 0.82, 0.82, { shadow: false, z: 27 }),
    // Unterstadt Street & Storefront Sconces
    mk1fProp("obj-1f-lgt-alley-sconce-1", "modular-suite/props/harmony_lighting/lgt_sconce_storefront_gooseneck.png", 5.2, 10.12, 0.65, 0.65, { shadow: false, z: 27 }),
    mk1fProp("obj-1f-lgt-alley-sconce-2", "modular-suite/props/harmony_lighting/lgt_sconce_alley_gas_bracket.png", 1.1, 13.5, 0.68, 0.68, { rot: Math.PI / 2, shadow: false, z: 27 }),
    mk1fProp("obj-1f-lgt-alley-sconce-3", "modular-suite/props/harmony_lighting/lgt_sconce_storefront_gooseneck.png", 5.6, 17.28, 0.65, 0.65, { rot: Math.PI, shadow: false, z: 27 }),
    mk1fProp("obj-1f-lgt-lower-post-n", "modular-suite/props/harmony_lighting/lgt_street_berlin_single_gas.png", 13.4, 3.6, 0.88, 0.88, { shadow: false, z: 26 }),
    mk1fProp("obj-1f-lgt-lower-post-s", "modular-suite/props/harmony_lighting/lgt_street_berlin_single_gas.png", 13.4, 21.0, 0.88, 0.88, { shadow: false, z: 26 }),
    // Escarpment Gantry & Belvedere Lamps
    mk1fProp("obj-1f-lgt-gantry-arc", "modular-suite/props/harmony_lighting/lgt_sconce_caged_bulkhead_iron.png", 25.1, 5.85, 0.65, 0.65, { shadow: false, z: 26 }),
    // Oberstadt Dynamo Hall Arc Lamps & Aether Ring Chandelier (clear of bullwheel & switchboard!)
    mk1fProp("obj-1f-lgt-dyn-ring", "modular-suite/props/harmony_lighting/lgt_ceiling_aether_ring_chandelier.png", 40.05, 10.25, 1.25, 1.25, { shadow: false, z: 28 }),
    mk1fProp("obj-1f-lgt-dyn-arc-1", "modular-suite/props/harmony_lighting/lgt_floor_industrial_arc_lamp.png", 37.45, 7.2, 0.82, 0.82, { shadow: false, z: 24 }),
    mk1fProp("obj-1f-lgt-dyn-sconce-1", "modular-suite/props/harmony_lighting/lgt_sconce_aether_cyan_bracket.png", 37.1, 11.8, 0.66, 0.66, { rot: Math.PI / 2, shadow: false, z: 26 }),
    mk1fProp("obj-1f-lgt-dyn-sconce-2", "modular-suite/props/harmony_lighting/lgt_sconce_aether_violet_sovereign.png", 46.5, 9.8, 0.68, 0.68, { rot: -Math.PI / 2, shadow: false, z: 26 }),
    // Oberstadt Grand Salon Chandelier & Torchieres
    mk1fProp("obj-1f-lgt-salon-chand", "modular-suite/props/harmony_lighting/lgt_ceiling_crystal_palace_chandelier.png", 41.6, 18.1, 1.35, 1.35, { shadow: false, z: 28 }),
    mk1fProp("obj-1f-lgt-salon-torch-1", "modular-suite/props/harmony_lighting/lgt_floor_jugendstil_torchiere.png", 37.4, 17.2, 0.78, 0.78, { shadow: false, z: 25 }),
    mk1fProp("obj-1f-lgt-salon-torch-2", "modular-suite/props/harmony_lighting/lgt_floor_jugendstil_torchiere.png", 44.3, 19.65, 0.78, 0.78, { shadow: false, z: 25 }),
    mk1fProp("obj-1f-lgt-salon-sconce", "modular-suite/props/harmony_lighting/lgt_sconce_berlin_jugendstil_gas.png", 41.2, 15.85, 0.66, 0.66, { shadow: false, z: 26 }),
    // Oberstadt Promenade & Café Terrace Double-Globe Streetlamps
    mk1fProp("obj-1f-lgt-prom-dbl-n", "modular-suite/props/harmony_lighting/lgt_street_berlin_double_globe.png", 34.6, 1.2, 0.92, 0.92, { shadow: false, z: 26 }),
    mk1fProp("obj-1f-lgt-prom-dbl-ne", "modular-suite/props/harmony_lighting/lgt_street_berlin_double_globe.png", 43.2, 4.9, 0.92, 0.92, { shadow: false, z: 26 }),
    mk1fProp("obj-1f-lgt-prom-dbl-se", "modular-suite/props/harmony_lighting/lgt_street_berlin_double_globe.png", 44.7, 22.8, 0.92, 0.92, { shadow: false, z: 26 }),
    mk1fProp("obj-1f-lgt-prom-bollard-1", "modular-suite/props/harmony_lighting/lgt_street_park_bollard_lamp.png", 34.7, 24.4, 0.72, 0.72, { shadow: false, z: 24 }),
    // NE Guardhouse Sconces & Banker Desk Lamp
    mk1fProp("obj-1f-lgt-wt-desk", "modular-suite/props/harmony_lighting/lgt_table_banker_amber_desk.png", 44.2, 1.75, 0.54, 0.54, { shadow: false, z: 22 }),
    mk1fProp("obj-1f-lgt-wt-sconce", "modular-suite/props/harmony_lighting/lgt_sconce_berlin_jugendstil_gas.png", 40.15, 3.1, 0.65, 0.65, { rot: -Math.PI / 2, shadow: false, z: 26 }),

    // =========================================================================
    // 12. CURATED MAGIPUNK & STREETSCAPE ENHANCEMENTS (1F — Newly Added Packs)
    // =========================================================================
    // NW Clinic & Apothecary (clockwork_alchemy, sovereign_college, renovation_shops)
    mk1fProp("obj-1f-enh-clinic-alembic", "modular-suite/props/clockwork_alchemy/ck_alchemist_alembic_bench.png", 4.85, 8.45, 1.28, 0.96, { rot: Math.PI / 2, z: 14 }),
    mk1fProp("obj-1f-enh-clinic-coil", "modular-suite/props/sovereign_college/slc_glass_distillation_coil.png", 3.52, 2.85, 0.5, 0.47, { shadow: false, z: 20 }),
    mk1fProp("obj-1f-enh-clinic-flasks", "modular-suite/props/sovereign_college/slc_mana_flask_rack.png", 2.15, 3.6, 0.58, 0.39, { shadow: false, z: 20 }),
    mk1fProp("obj-1f-enh-clinic-drawers", "modular-suite/props/renovation_shops/ren_apothecary_drawer_wall_cabinet.png", 1.12, 2.82, 1.36, 0.51, { rot: Math.PI / 2, z: 14 }),

    // NW Postal & Lower Ticket Office (clockwork_alchemy, district_streets)
    mk1fProp("obj-1f-enh-post-pneumatic", "modular-suite/props/clockwork_alchemy/ck_pneumatic_dispatch_console.png", 5.98, 2.85, 1.14, 0.82, { rot: Math.PI / 2, z: 14 }),
    mk1fProp("obj-1f-enh-post-newspapers", "modular-suite/props/district_streets/str_tied_newspaper_bundle.png", 7.85, 9.18, 0.62, 0.62, { rot: 0.12, z: 13 }),

    // SW Brick-Oven Bakehouse & Café (district_streets, kitchen)
    mk1fProp("obj-1f-enh-bak-firewood", "modular-suite/props/district_streets/str_split_firewood_rack.png", 1.18, 21.05, 1.12, 0.65, { rot: Math.PI / 2, z: 13 }),
    mk1fProp("obj-1f-enh-bak-kindling", "modular-suite/props/kitchen/kit_kindling_basket.png", 2.15, 20.85, 0.68, 0.6, { rot: -0.15, z: 13 }),
    mk1fProp("obj-1f-enh-bak-boule", "modular-suite/props/kitchen/kit_sourdough_boule.png", 2.45, 22.35, 0.46, 0.44, { shadow: false, z: 20 }),
    mk1fProp("obj-1f-enh-bak-eggs", "modular-suite/props/kitchen/kit_egg_basket.png", 3.38, 22.35, 0.5, 0.43, { shadow: false, z: 20 }),
    mk1fProp("obj-1f-enh-bak-chopboard", "modular-suite/props/kitchen/kit_bare_chopping_board.png", 2.65, 23.26, 0.4, 0.63, { rot: Math.PI / 2, shadow: false, z: 19 }),
    mk1fProp("obj-1f-enh-bak-knife", "modular-suite/props/kitchen/kit_part_chef_carving_knife.png", 2.72, 23.26, 0.55, 0.12, { rot: 0.25, shadow: false, z: 20 }),
    mk1fProp("obj-1f-enh-bak-grain", "modular-suite/props/kitchen/kit_grain_sack.png", 8.95, 25.35, 0.78, 0.78, { rot: -0.2, z: 13 }),

    // Unterstadt Market Alley & Lower Boarding Plaza (district_streets, tavern_guild, aged_streetcar_line)
    mk1fProp("obj-1f-enh-alley-bike", "modular-suite/props/district_streets/str_vintage_bicycle.png", 1.55, 11.28, 1.12, 0.7, { rot: 0.14, z: 14 }),
    mk1fProp("obj-1f-enh-alley-hydrant", "modular-suite/props/district_streets/str_iron_fire_hydrant.png", 11.55, 8.65, 0.62, 0.62, { z: 15 }),
    mk1fProp("obj-1f-enh-alley-litterbin", "modular-suite/props/district_streets/str_cast_iron_litter_bin.png", 12.65, 6.45, 0.56, 0.56, { z: 14 }),
    mk1fProp("obj-1f-enh-alley-bins", "modular-suite/props/district_streets/str_alley_bin_cluster.png", 10.45, 25.55, 1.18, 0.88, { rot: Math.PI / 2, z: 13 }),
    mk1fProp("obj-1f-enh-alley-cats", "modular-suite/props/tavern_guild/th_alley_trash_barrels_cats.png", 11.45, 1.05, 1.08, 1.08, { rot: -0.2, z: 14 }),
    mk1fProp("obj-1f-enh-alley-pushcart", "modular-suite/props/tavern_guild/th_produce_vendor_pushcart.png", 9.75, 16.3, 1.45, 1.13, { rot: -0.14, z: 14 }),
    mk1fProp("obj-1f-enh-alley-drain", "modular-suite/props/aged_streetcar_line/st_curb_storm_drain_basin.png", 5.35, 16.35, 0.88, 0.64, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-enh-alley-cobble", "modular-suite/props/aged_streetcar_line/st_track_cobble_repair_patch.png", 5.0, 12.15, 1.6, 1.0, { rot: 0.06, shadow: false, z: 6, opacity: 0.85 }),
    mk1fProp("obj-1f-enh-rail-box-w", "modular-suite/props/aged_streetcar_line/st_rail_switch_point_box.png", 13.35, 12.65, 0.84, 0.7, { shadow: false, z: 10 }),
    mk1fProp("obj-1f-enh-sem-w-south", "modular-suite/props/aged_streetcar_line/st_aged_tram_semaphore_signal.png", 13.35, 16.45, 0.92, 0.92, { z: 24 }),

    // Escarpment Service Gantry & South Belvedere Overlook (clockwork_alchemy, sovereign_college, district_streets)
    mk1fProp("obj-1f-enh-gantry-hatch", "modular-suite/props/clockwork_alchemy/ck_octagonal_steel_hatch.png", 22.1, 5.38, 0.95, 0.95, { shadow: false, z: 10 }),
    mk1fProp("obj-1f-enh-gantry-manifold", "modular-suite/props/clockwork_alchemy/ck_brass_steam_valve_manifold.png", 24.3, 4.45, 0.86, 0.76, { z: 22 }),
    mk1fProp("obj-1f-enh-gantry-tools", "modular-suite/props/sovereign_college/slc_caretaker_tool_rack.png", 20.95, 4.55, 0.86, 0.62, { rot: Math.PI / 2, z: 22 }),
    mk1fProp("obj-1f-enh-belv-roses", "modular-suite/props/district_streets/str_flower_bucket_roses.png", 27.18, 21.88, 0.62, 0.62, { z: 22 }),
    mk1fProp("obj-1f-enh-belv-marigolds", "modular-suite/props/district_streets/str_flower_bucket_marigolds.png", 29.35, 21.88, 0.62, 0.62, { z: 22 }),

    // Oberstadt Aether Dynamo Vault & Substation Exterior (clockwork_alchemy, astral_planar)
    mk1fProp("obj-1f-enh-dyn-gearpit", "modular-suite/props/clockwork_alchemy/ck_recessed_brass_gear_pit.png", 40.75, 10.85, 1.25, 1.24, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-enh-dyn-cellrack", "modular-suite/props/clockwork_alchemy/ck_cyan_aether_cell_rack.png", 43.55, 9.8, 1.22, 0.78, { z: 15 }),
    mk1fProp("obj-1f-enh-dyn-boiler", "modular-suite/props/clockwork_alchemy/ck_copper_steam_boiler.png", 46.34, 12.9, 0.94, 0.92, { z: 15 }),
    mk1fProp("obj-1f-enh-dyn-blueprint", "modular-suite/props/clockwork_alchemy/ck_inventor_blueprint_desk.png", 39.1, 11.15, 1.28, 0.86, { z: 15 }),
    mk1fProp("obj-1f-enh-dyn-pylons", "modular-suite/props/astral_planar/as_twin_aether_arc_pylons.png", 36.08, 9.85, 1.12, 0.7, { rot: Math.PI / 2, z: 16 }),
    mk1fProp("obj-1f-enh-dyn-tesla", "modular-suite/props/clockwork_alchemy/ck_twin_tesla_coil_bank.png", 41.95, 5.32, 1.2, 0.78, { z: 16 }),

    // Oberstadt Waiting Salon, Promenade, Café Terrace & NE Watchtower 1F
    mk1fProp("obj-1f-enh-sem-e-north", "modular-suite/props/aged_streetcar_line/st_aged_tram_semaphore_signal.png", 34.35, 10.45, 0.92, 0.92, { rot: Math.PI, z: 24 }),
    mk1fProp("obj-1f-enh-rail-box-e", "modular-suite/props/aged_streetcar_line/st_rail_switch_point_box.png", 35.35, 12.6, 0.82, 0.68, { shadow: false, z: 10 }),
    mk1fProp("obj-1f-enh-prom-manhole", "modular-suite/props/aged_streetcar_line/st_street_manhole_granite_collar.png", 35.35, 18.85, 0.9, 0.9, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-enh-plaza-drain", "modular-suite/props/sovereign_college/slc_brass_courtyard_drain.png", 40.25, 3.65, 0.84, 0.84, { shadow: false, z: 8 }),
    mk1fProp("obj-1f-enh-salon-cloche", "modular-suite/props/sovereign_college/slc_bell_jar_cloche.png", 39.45, 18.25, 0.48, 0.48, { shadow: false, z: 20 }),
    mk1fProp("obj-1f-enh-cafe-orchids", "modular-suite/props/sovereign_college/slc_glowing_ley_orchids.png", 39.75, 21.48, 0.76, 0.72, { z: 15 }),
    mk1fProp("obj-1f-enh-prom-bookbin", "modular-suite/props/bookshop_antiquariat/bk_sidewalk_book_bin_stall.png", 36.02, 7.1, 1.28, 0.7, { rot: Math.PI / 2, z: 14 }),
    mk1fProp("obj-1f-enh-plaza-chess", "modular-suite/props/neighborhood_park/pk_concrete_chess_table.png", 44.2, 4.25, 1.26, 0.87, { z: 14 }),
    mk1fProp("obj-1f-enh-cafe-lilies", "modular-suite/props/district_streets/str_flower_bucket_lilies.png", 40.45, 21.48, 0.62, 0.62, { z: 14 }),
    mk1fProp("obj-1f-enh-wt-strongbox", "modular-suite/props/tavern_guild/th_chained_guild_strongbox.png", 45.05, 1.98, 0.78, 0.7, { z: 15 }),
  ];
}

/**
 * Dedicated 1F Atmospheric Weathering & Street Patina Layer (`castsShadow: false`):
 * Ground grime, rain puddle sheen, curb moss, coal soot along rails, axle grease strips,
 * mortar debris, oil slicks, and autumn leaf drifts.
 */
export function createFunicular1fWeatheringObjects(): ObjectStamp[] {
  return [
    // Unterstadt Wet Market Alley — Rain Puddles, Cobble Cracks, Silt & Grime
    mk1fProp("wth-1f-puddle-1", "modular-suite/props/weathering_overlays/wth_puddle_rain_film_sheen.png", 4.6, 12.6, 2.2, 1.6, { rot: 0.15, shadow: false, z: 5, opacity: 0.62 }),
    mk1fProp("wth-1f-puddle-2", "modular-suite/props/weathering_overlays/wth_puddle_rain_film_sheen.png", 7.8, 14.8, 2.1, 1.5, { rot: -0.22, shadow: false, z: 5, opacity: 0.58 }),
    mk1fProp("wth-1f-puddle-3", "modular-suite/props/weathering_overlays/wth_puddle_rain_film_sheen.png", 12.0, 22.8, 1.9, 1.4, { rot: 0.4, shadow: false, z: 5, opacity: 0.54 }),
    mk1fProp("wth-1f-crack-1", "modular-suite/props/weathering_overlays/wth_tar_cobble_crack_network.png", 2.8, 13.0, 2.1, 1.6, { shadow: false, z: 5, opacity: 0.65 }),
    mk1fProp("wth-1f-crack-2", "modular-suite/props/weathering_overlays/wth_tar_cobble_crack_network.png", 11.4, 20.6, 2.0, 1.5, { rot: 0.7, shadow: false, z: 5, opacity: 0.6 }),
    mk1fProp("wth-1f-grime-1", "modular-suite/props/weathering_overlays/wth_grime_dust_wash_lg.png", 1.8, 15.2, 2.4, 1.9, { shadow: false, z: 5, opacity: 0.56 }),
    mk1fProp("wth-1f-grime-2", "modular-suite/props/weathering_overlays/wth_grime_dust_wash_lg.png", 11.4, 7.6, 2.3, 1.8, { rot: 0.3, shadow: false, z: 5, opacity: 0.5 }),
    mk1fProp("wth-1f-silt-1", "modular-suite/props/weathering_overlays/wth_gutter_silt_runoff_streak.png", 6.2, 10.6, 2.5, 1.0, { shadow: false, z: 5, opacity: 0.62 }),
    mk1fProp("wth-1f-wheel-1", "modular-suite/props/weathering_overlays/wth_muddy_wheel_track_smear.png", 11.9, 9.8, 2.4, 1.1, { rot: Math.PI / 2, shadow: false, z: 5, opacity: 0.56 }),
    mk1fProp("wth-1f-moss-alley-1", "modular-suite/props/weathering_overlays/wth_curb_moss_weed_tufts.png", 10.4, 18.4, 2.0, 0.95, { rot: Math.PI / 2, shadow: false, z: 5, opacity: 0.65 }),
    mk1fProp("wth-1f-moss-alley-2", "modular-suite/props/weathering_overlays/wth_curb_moss_weed_tufts.png", 14.0, 2.4, 2.1, 0.95, { rot: Math.PI / 2, shadow: false, z: 5, opacity: 0.6 }),
    mk1fProp("wth-1f-grit-1", "modular-suite/props/weathering_overlays/wth_street_grit_cinder_scatter.png", 9.6, 13.5, 1.9, 1.5, { shadow: false, z: 5, opacity: 0.62 }),
    mk1fProp("wth-1f-mortar-1", "modular-suite/props/weathering_overlays/wth_crumbled_mortar_gravel_edge.png", 0.95, 10.1, 2.1, 0.9, { shadow: false, z: 5, opacity: 0.62 }),

    // Funicular Track Bed & Viaduct — Coal Soot & Axle Grease Strips
    mk1fProp("wth-1f-grease-w", "modular-suite/props/weathering_overlays/wth_axle_grease_oil_drip_strip.png", 13.2, 13.5, 2.5, 1.1, { shadow: false, z: 5, opacity: 0.66 }),
    mk1fProp("wth-1f-grease-e", "modular-suite/props/weathering_overlays/wth_axle_grease_oil_drip_strip.png", 35.2, 13.5, 2.5, 1.1, { shadow: false, z: 5, opacity: 0.64 }),
    mk1fProp("wth-1f-soot-n", "modular-suite/props/weathering_overlays/wth_soot_cinder_smear_band.png", 23.0, 5.1, 2.6, 1.1, { shadow: false, z: 5, opacity: 0.56 }),
    mk1fProp("wth-1f-soot-bak", "modular-suite/props/weathering_overlays/wth_soot_cinder_smear_band.png", 2.9, 19.8, 2.0, 1.0, { rot: 0.5, shadow: false, z: 5, opacity: 0.52 }),
    mk1fProp("wth-1f-moss-escarp-1", "modular-suite/props/weathering_overlays/wth_damp_lichen_moss_film.png", 20.8, 22.8, 2.2, 1.8, { shadow: false, z: 5, opacity: 0.55 }),
    mk1fProp("wth-1f-moss-escarp-2", "modular-suite/props/weathering_overlays/wth_damp_lichen_moss_film.png", 28.4, 22.8, 2.2, 1.8, { rot: -0.4, shadow: false, z: 5, opacity: 0.52 }),

    // Oberstadt Dynamo Hall — Oil Slicks, Aether Arc Burns & Rust Streaks
    mk1fProp("wth-1f-dyn-oil-1", "modular-suite/props/weathering_overlays/wth_oil_slick_stain_organic.png", 39.2, 11.8, 1.75, 1.45, { shadow: false, z: 5, opacity: 0.68 }),
    mk1fProp("wth-1f-dyn-oil-2", "modular-suite/props/weathering_overlays/wth_oil_slick_stain_organic.png", 44.6, 13.9, 1.8, 1.5, { rot: 0.6, shadow: false, z: 5, opacity: 0.64 }),
    mk1fProp("wth-1f-dyn-scorch-1", "modular-suite/props/weathering_overlays/wth_scorch_aether_arc_burn.png", 44.2, 9.8, 1.65, 1.5, { shadow: false, z: 5, opacity: 0.65 }),
    mk1fProp("wth-1f-dyn-scorch-2", "modular-suite/props/weathering_overlays/wth_scorch_aether_arc_burn.png", 40.65, 13.5, 2.4, 2.2, { shadow: false, z: 5, opacity: 0.42 }),
    mk1fProp("wth-1f-dyn-rust-1", "modular-suite/props/weathering_overlays/wth_rust_oxide_runoff_stain.png", 37.3, 8.6, 1.6, 1.3, { shadow: false, z: 5, opacity: 0.58 }),

    // Oberstadt Promenade & Café Terrace — Autumn Leaves Drift, Rain Sheen & Subtle Curb Moss
    mk1fProp("wth-1f-leaves-1", "modular-suite/props/weathering_overlays/wth_autumn_leaves_curb_drift.png", 35.6, 24.4, 2.2, 1.3, { rot: 0.25, shadow: false, z: 5, opacity: 0.68 }),
    mk1fProp("wth-1f-leaves-2", "modular-suite/props/weathering_overlays/wth_autumn_leaves_curb_drift.png", 45.2, 22.8, 2.1, 1.25, { rot: -0.45, shadow: false, z: 5, opacity: 0.64 }),
    mk1fProp("wth-1f-leaves-3", "modular-suite/props/weathering_overlays/wth_autumn_leaves_curb_drift.png", 35.4, 1.5, 2.0, 1.2, { rot: 0.5, shadow: false, z: 5, opacity: 0.62 }),
    mk1fProp("wth-1f-prom-puddle", "modular-suite/props/weathering_overlays/wth_puddle_rain_film_sheen.png", 35.2, 9.6, 2.0, 1.4, { rot: -0.15, shadow: false, z: 5, opacity: 0.46 }),
    mk1fProp("wth-1f-prom-moss", "modular-suite/props/weathering_overlays/wth_curb_moss_weed_tufts.png", 33.7, 18.6, 2.0, 0.9, { rot: Math.PI / 2, shadow: false, z: 5, opacity: 0.52 }),

    // Subtle 1F Storytelling FX Decals (tactical_fx — castsShadow: false)
    mk1fProp("wth-1f-fx-clinic-glass", "modular-suite/props/tactical_fx/fx_shattered_potion_glass.png", 3.95, 7.35, 0.62, 0.61, { rot: 0.28, shadow: false, z: 5, opacity: 0.82 }),
    mk1fProp("wth-1f-fx-gantry-grease", "modular-suite/props/tactical_fx/fx_magical_grease_slick.png", 22.55, 5.15, 1.05, 1.0, { rot: -0.35, shadow: false, z: 5, opacity: 0.62 }),
  ];
}

/**
 * Balanced, Sovereign-grade 1F Dynamic Lighting (`layer-lights`):
 * 36 tuned lights paired 1:1 with physical fixtures, eliminating harsh cross-chasm shadow artifacts
 * while accentuating the warm-amber Unterstadt vs. cyan/violet/gold Oberstadt contrast!
 */
export function createFunicular1fLights(): LightNode[] {
  return [
    // --- UNTERSTADT INTERIORS (Warm Gaslight, Clinic Enamel Lamp, Bakery Hearth) ---
    mk1fLight("lt-lower-ticket", "Lower Ticket & Post Office Pendant", 8.0, 5.8, 6.8, 1.12, "#FFB854", { flicker: true }),
    mk1fLight("lt-lower-clinic", "Unterstadt Clinic Enamel Lamp", 3.1, 4.6, 5.8, 1.04, "#FFE5B0"),
    mk1fLight("lt-lower-stove", "Clinic Kachelofen & Stove Glow", 2.4, 7.6, 4.6, 0.92, "#FF8230", { flicker: true }),
    mk1fLight("lt-bak-oven", "Bakery Brick Bread Oven Hearth", 2.4, 19.6, 5.8, 1.12, "#FF7A28", { flicker: true }),
    mk1fLight("lt-slum-south-room", "Bakery Café Milkglass Pendant", 7.2, 21.6, 6.4, 1.08, "#FFC266", { flicker: false }),
    mk1fLight("lt-bak-stair-glow", "SW Bakehouse Copper Pendant", 3.2, 22.8, 4.8, 0.88, "#FFAE4E", { flicker: true }),

    // --- UNTERSTADT MARKET ALLEY & BOARDING PLATFORM (Gas Sconces + Bootleg Teal Aether) ---
    mk1fLight("lt-alley-west", "West Alley Wall Gas Bracket", 1.8, 13.5, 5.6, 0.92, "#FFB44C", { flicker: true }),
    mk1fLight("lt-alley-clinic-ext", "Clinic Storefront Gooseneck", 4.8, 10.4, 5.0, 0.88, "#FFC773", { castShadows: false }),
    mk1fLight("lt-alley-bakery-ext", "Bakery Storefront Gooseneck", 6.2, 16.9, 5.2, 0.92, "#FFBD63", { castShadows: false }),
    mk1fLight("lt-slum-alley", "Alley Bootleg Aether Lamp", 9.2, 11.4, 6.0, 0.96, "#48E5D8", { flicker: true }),
    mk1fLight("lt-slum-deck-n", "Lower Boarding Aether Lamp N", 12.8, 11.5, 5.8, 0.95, "#52E8DF", { castShadows: false }),
    mk1fLight("lt-slum-deck-s", "Lower Boarding Gas Lamp S", 12.8, 15.6, 5.8, 0.95, "#FFB85C", { castShadows: false }),
    mk1fLight("lt-lower-post-n", "Lower Escarpment North Streetlamp", 13.4, 3.6, 5.6, 0.85, "#FFB04D", { castShadows: false, flicker: true }),
    mk1fLight("lt-lower-post-s", "Lower Escarpment South Streetlamp", 13.4, 21.0, 5.6, 0.85, "#FFB04D", { castShadows: false, flicker: true }),

    // --- CENTRAL VIADUCT: Balanced Headlamps + Subtle Chasm Depth Fill ---
    mk1fLight("lt-car-n-beam", "Kaiserin Aether Headlamp (East)", 27.0, 10.7, 9.2, 1.05, "#A8F4FF", {
      castShadows: false,
      coneAngleDeg: 44,
      directionRad: 0.06,
    }),
    mk1fLight("lt-car-s-beam", "Unterstadt Express Headlamp (West)", 20.2, 16.3, 9.2, 1.05, "#FFE299", {
      castShadows: false,
      coneAngleDeg: 44,
      directionRad: Math.PI - 0.06,
    }),
    mk1fLight("lt-car-n-cabin", "Carriage #1 Aether Core Glow", 24.4, 10.7, 4.8, 0.92, "#58E4FF", { castShadows: false }),
    mk1fLight("lt-car-s-cabin", "Carriage #2 Interior Warm Glow", 22.8, 16.3, 4.8, 0.92, "#FFD278", { castShadows: false }),
    mk1fLight("lt-viaduct-chasm-glow", "Passing-Loop Under-Chasm Ley Mist", 24.0, 13.5, 7.6, 0.42, "#38BDF8", { castShadows: false }),
    mk1fLight("lt-switch-w-glow", "West Abt Track Switch Induction", 16.5, 13.5, 4.2, 0.65, "#38BDF8", { castShadows: false }),
    mk1fLight("lt-switch-e-glow", "East Abt Track Switch Induction", 31.5, 13.5, 4.2, 0.65, "#38BDF8", { castShadows: false }),

    // --- ESCARPMENT STAIRCASE, GANTRY & UNDER-CITY DEPTH GLOW ---
    mk1fLight("lt-north-gantry-beacon", "North Service Gantry Lamp", 21.15, 5.65, 5.6, 0.88, "#FFB85C", { castShadows: false, flicker: true }),
    mk1fLight("lt-north-gantry-e", "North Gantry Bulkhead Lamp E", 25.1, 5.85, 4.8, 0.78, "#FFCE7A", { castShadows: false }),
    mk1fLight("lt-south-terrace-lamp-w", "South Lower Terrace Gaslamp", 19.65, 24.0, 5.4, 0.85, "#FFB254", { castShadows: false, flicker: true }),
    mk1fLight("lt-south-belvedere-lamp", "South Belvedere Overlook Lamp", 29.25, 23.8, 6.0, 0.94, "#FFE08A", { castShadows: false }),
    mk1fLight("lt-abyss-city-glow-n", "Under-City Ley-Canal Glow (80ft Down)", 24.0, 2.8, 8.2, 0.44, "#38BDF8", { castShadows: false }),
    mk1fLight("lt-abyss-city-glow-s", "Under-City Rooftop Streetlamp Glow", 24.0, 24.2, 7.8, 0.42, "#F59E0B", { castShadows: false }),

    // --- OBERSTADT DYNAMO HALL, SALON, PROMENADE & WATCHTOWER ---
    mk1fLight("lt-aether-dynamo", "Aether-Core Bullwheel Dynamo", 40.65, 13.5, 7.8, 1.32, "#48DCFF", { flicker: true }),
    mk1fLight("lt-dynamo-switch", "Aether Switchboard Ring Chandelier", 40.65, 9.2, 6.2, 1.05, "#67E8F9", { flicker: false }),
    mk1fLight("lt-capacitor-bank", "Arcane Crystal Capacitors", 44.6, 9.8, 6.8, 1.18, "#A78BFA", { flicker: true }),
    mk1fLight("lt-upper-salon", "Upper Salon Crystal Chandelier", 41.6, 18.1, 7.8, 1.24, "#FFE296"),
    mk1fLight("lt-upper-salon-w", "Upper Salon Jugendstil Torchiere", 37.8, 18.1, 5.0, 0.92, "#FFD880"),
    mk1fLight("lt-upper-prom-n", "Promenade Fountain & Double-Globe Lamp", 37.2, 3.4, 7.0, 1.05, "#FFE296", { castShadows: false }),
    mk1fLight("lt-upper-prom-ne", "North Promenade Courtyard Lamp", 43.2, 4.9, 6.2, 0.96, "#FFE08A", { castShadows: false }),
    mk1fLight("lt-upper-prom-deck", "Upper Terrace Boarding Lamps", 35.1, 13.5, 6.6, 1.02, "#FFDA7D", { castShadows: false }),
    mk1fLight("lt-upper-cafe", "Aristocrat Café String-Light Canopy", 38.6, 22.8, 6.8, 1.08, "#FFE08A", { castShadows: false }),
    mk1fLight("lt-upper-cafe-e", "Boulevard Steps Double-Globe Lamp", 44.7, 22.8, 6.4, 0.98, "#FFDC84", { castShadows: false }),
    mk1fLight("lt-upper-guardhouse", "Oberstadt Guard Checkpoint Lamp", 43.8, 2.0, 5.8, 1.06, "#FFE4A0"),
  ];
}

/**
 * Expanded 1F DM Tactical Notes (10 detailed encounter, hazard, secret & heist notes).
 */
export function createFunicular1fDmNotes(): DmNotePin[] {
  return [
    {
      id: "dm-1",
      x: 38.6,
      y: 7.8,
      badge: "TRAP",
      title: "Aether Brake Cutoff (DC 15)",
      body: "Killing the dynamo drops Carriage #1 into emergency magi-brake screech; DC 14 Dex save or fall prone.",
      colorHex: "#F59E0B",
    },
    {
      id: "dm-2",
      x: 24.0,
      y: 19.3,
      badge: "HAZARD",
      title: "80ft Steep Escarpment Drop",
      body: "Falling off the Hochbahn viaduct plunges down the terraced masonry embankment (6d6–8d6 bludgeoning) toward Unterstadt.",
      colorHex: "#EF4444",
    },
    {
      id: "dm-3",
      x: 23.3,
      y: 4.6,
      badge: "AMBUSH",
      title: "Gantry Saboteurs + Flare Crate",
      body: "2 Unterstadt rebels behind the sandbag embrasure on the mid-slope gantry; igniting the dynamite crate deals 4d6 fire in a 15ft radius.",
      colorHex: "#8B5CF6",
    },
    {
      id: "dm-4",
      x: 44.6,
      y: 9.8,
      badge: "SECRET",
      title: "Overcharge Crystal Banks",
      body: "Arcana DC 14 surges the central Magi-Rail coils—creatures touching the center rail take 3d8 lightning.",
      colorHex: "#22D3EE",
    },
    {
      id: "dm-5",
      x: 35.4,
      y: 17.4,
      badge: "AMBUSH",
      title: "Clockwork Sentry Activates",
      body: "Oberstadt guard automaton powers up on Round 2 if unauthorized Lower-Town intruders breach the gate.",
      colorHex: "#38BDF8",
    },
    {
      id: "dm-6",
      x: 6.2,
      y: 12.8,
      badge: "NOTE",
      title: "Black-Market Smuggler Shortcut",
      body: "Alley apothecary knows the unlocked cellar hatch at (10.45, 19.6) leading into B1's Bakery Ice-Vault & Sewer Cistern.",
      colorHex: "#10B981",
    },
    {
      id: "dm-7",
      x: 8.0,
      y: 2.2,
      badge: "NOTE",
      title: "Postal Drop & Forged Transit Passes",
      body: "P.O. Box #19 holds a wax-sealed contraband ledger; DC 13 Persuasion or Sleight of Hand lets the party claim it without tipping off the clerk.",
      colorHex: "#F59E0B",
    },
    {
      id: "dm-8",
      x: 2.0,
      y: 19.2,
      badge: "NOTE",
      title: "Corner Bakery Warm Cover & Stairwell",
      body: "Thick bread-oven steam obscures sightlines in the bakehouse; the interior stairs at (1.8, 24.4) descend to the Ice-Vault or climb to the 2F Baker Family flat.",
      colorHex: "#10B981",
    },
    {
      id: "dm-9",
      x: 43.4,
      y: 1.8,
      badge: "AMBUSH",
      title: "Guardhouse Telegraph & Speaking Tube",
      body: "A duty sergeant can shout up the brass speaking tube to alert the 2F Watchtower Captain and ROOF Searchlight crew in 1 action.",
      colorHex: "#EF4444",
    },
    {
      id: "dm-10",
      x: 38.6,
      y: 22.8,
      badge: "NOTE",
      title: "Aristocrat Café Terrace Cover",
      body: "Glass windbreaks grant half cover against gunfire from the South Escarpment stairs; string lights can be severed to plunge the terrace into dim light.",
      colorHex: "#38BDF8",
    },
  ];
}
