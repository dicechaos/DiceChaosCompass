export type MapMode = "battlemap" | "world";

export type GridType = "square" | "hex_flat" | "hex_pointy" | "none";

export type BlendModeName =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "add"
  | "darken";

export type ToolId =
  | "select"
  | "terrain"
  | "cave"
  | "water"
  | "wall"
  | "portal"
  | "path"
  | "roof"
  | "stamp"
  | "template"
  | "scatter"
  | "light"
  | "dm_note"
  | "measure"
  // World Atlas 1.5 Tools
  | "world_land"
  | "world_biome"
  | "world_river"
  | "world_trail"
  | "world_region"
  | "world_label"
  | "world_crop"
  | "world_theme";

export type WorldAssetGroup =
  | "mountains"
  | "trees"
  | "settlements"
  | "landmarks"
  | "maritime"
  | "cartography"
  | "textures";

export type SnapMode = "grid" | "half" | "free";

export type AssetCategory =
  | "all"
  | "object"
  | "wall"
  | "terrain"
  | "path"
  | "portal"
  | "light"
  | "symbol";

export type SourceKind =
  | "folder"
  | "zip"
  | "dungeondraft_pack"
  | "wonderdraft"
  | "dcpack";

export interface Point2D {
  x: number; // Grid cell units (e.g. 0..48)
  y: number; // Grid cell units (e.g. 0..27)
}

export type RecolorMode =
  | "auto"
  | "dd_red"
  | "rgb_channels"
  | "tint"
  | "universal";

export interface RgbRecolor {
  enabled: boolean;
  mode?: RecolorMode;
  tintHex: string;
  channelR: string;
  channelG: string;
  channelB: string;
  strength?: number; // 0..1 blend weight (defaults: 1.0 for dd_red/rgb/tint, 0.55 for universal)
  hueShift: number; // -180..180
  saturation: number; // 0..2
  brightness: number; // 0.3..1.8
  contrast?: number; // 0.5..1.6
}

export const DEFAULT_RECOLOR: RgbRecolor = {
  enabled: false,
  mode: "auto",
  tintHex: "#2E86AB",
  channelR: "#C0392B",
  channelG: "#2E8B57",
  channelB: "#D4A438",
  strength: 0.72,
  hueShift: 0,
  saturation: 1,
  brightness: 1,
  contrast: 1,
};

export interface VaultSource {
  id: string;
  kind: SourceKind;
  name: string;
  rootPath: string;
  enabled: boolean;
  assetCount: number;
  ramEstimateMb: number;
  lastIndexedAt: number;
}

export type AssetFrontDir = "south" | "north" | "east" | "west" | "none";

export type AssetPlacementRole =
  | "floor_overlay"
  | "wall_hug"
  | "corner_hug"
  | "center_anchor"
  | "satellite"
  | "surface_clutter"
  | "free_organic";

export type AssetDoorBehavior = "allow" | "avoid_swing" | "strict_clear";

export type AssetWindowBehavior = "avoid" | "prefer" | "ignore";

export interface AssetPlacementProfile {
  role: AssetPlacementRole;
  frontDir: AssetFrontDir;
  doorBehavior: AssetDoorBehavior;
  windowBehavior: AssetWindowBehavior;
  /** True for tables, desks, counters, workbenches that can host tabletop clutter */
  supportSurface?: boolean;
  /** Optional paired wall vignette hint (e.g. desk -> tucked facing chair, bed -> flanking nightstand/trunk) */
  pairedSatellite?: "chair_front" | "nightstand_side" | "trunk_foot" | "rug_front";
  /** Extra wall clearance margin in grid cells (default 0.04) */
  wallMarginCells?: number;
}

export interface VaultAsset {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceKind: SourceKind;
  internalPath: string;
  url: string;
  thumbUrl: string;
  displayName: string;
  category: Exclude<AssetCategory, "all">;
  worldGroup?: WorldAssetGroup;
  widthPx: number;
  heightPx: number;
  defaultPpi: number;
  drawMode: "normal" | "tint" | "dd_red" | "rgb_channels" | "sample_color";
  dominantHex: string;
  castsShadow: boolean;
  anchorOffsetX?: number;
  anchorOffsetY?: number;
  /** Optional Tier-2 placement orientation & semantic rule overrides (manifest or user-edited) */
  placement?: Partial<AssetPlacementProfile>;
  isFavorite: boolean;
  tags: string[];
}

export interface BiomeKit {
  id: string;
  name: string;
  accentHex: string;
  assetIds: string[];
}

export type TerrainMode = "brush" | "flood" | "replace" | "rect" | "polygon" | "erase";

export type TerrainReplaceScope = "patch" | "layer" | "floor" | "map";

export type TerrainEraseShape = "brush" | "room" | "rect" | "polygon";

export type StampPlacementOrder = "above" | "below";

export type StampRotateMode = "random" | "follow" | "step";

export interface TerrainStroke {
  id: string;
  assetId: string;
  points: Point2D[];
  radiusCells: number;
  opacity: number;
  softness: number;
  continuous?: boolean; // True for live freehand fluid brush strokes (draws seamless connected capsule)
  shape?: "brush" | "polygon"; // Default "brush"; "polygon" fills closed outer contour + optional holes cleanly
  holes?: Point2D[][]; // Optional interior cutouts (e.g., open courtyard fill flowing around enclosed buildings)
  /** Optional per-edge signed circular-arc sagitta (bulge in grid cells) for closed polygon fills */
  segmentCurves?: Array<number | null>;
  /** When true, subtracts/punches a transparent cutout strictly on this terrain layer */
  erase?: boolean;
  /** Optional repeating texture tile scale multiplier (0.4..2.5, default 1.0) */
  textureScale?: number;
  /** Optional parent wall ID for fills created via Fill Room so curving/moving the wall auto-refits the floor */
  sourceWallId?: string;
  rotationDeg?: number; // Texture & slope downhill direction in degrees (0=East ->, 90=South, 180=West, 270=North)
  slopeShade?: number; // 0..1 directional uphill-light to downhill-shadow gradient across the filled area
  recolor?: RgbRecolor;
  /** Original Wonderdraft / Dungeondraft asset reference preserved for live bulk re-swapping */
  importedSourceRef?: string;
}

export type WaterDrawMode = "lake_brush" | "river_path" | "polygon" | "erase";
export type WaterBodyKind = "water" | "swamp" | "ice" | "lava" | "chasm";

export interface WaterRegion {
  id: string;
  kind: WaterBodyKind;
  presetId?: string;
  /** "polygon" = closed lake/pond/cove/chasm; "river" = centerline spline expanded by widthCells */
  shape?: "polygon" | "river";
  widthCells?: number;
  curved?: boolean;
  /** Optional per-edge signed circular-arc sagitta (bulge in grid cells), parallel to edges */
  segmentCurves?: Array<number | null>;
  textureAssetId?: string;
  points: Point2D[];
  deepColorHex: string;
  shallowColorHex?: string;
  rimColorHex: string;
  opacity: number;
  /** 0..1 shoreline wave & foam ripple intensity */
  rippleIntensity?: number;
  /** 0..1 sunlit underwater caustics shimmer intensity */
  causticsIntensity?: number;
  /** 0..1 shallow-to-deep shoreline depth transition width */
  depthFeather?: number;
  /** 0..1 damp wet-sand / dark shore bank shadow outside the waterline */
  shoreBankIntensity?: number;
  /** 0..1 deterministic organic coastline roughness */
  organicRoughness?: number;
  seed?: number;
  /** Optional dry islands, sandbars, or rock outcrops punched cleanly out of this water body */
  cutouts?: Point2D[][];
}

export type WallDrawMode = "free" | "box" | "circle" | "arc" | "split" | "corridor";

export type WallPolygonShape = "round" | "oval" | "hex" | "octagon" | "dodecagon";

export type WallSplitSubMode = "split" | "breach";

export interface WallSegment {
  id: string;
  assetId: string;
  points: Point2D[];
  closed: boolean;
  curved: boolean;
  /**
   * Optional per-edge signed circular-arc sagitta (bulge in grid cells),
   * parallel to edges i -> (i + 1) % n.
   * null / undefined / 0 = razor-straight section; non-zero = localized circular arc.
   */
  segmentCurves?: Array<number | null>;
  thicknessCells: number;
  blocksLight: boolean;
  recolor?: RgbRecolor;
  importedSourceRef?: string;
}

export interface PortalNode {
  id: string;
  assetId: string;
  kind: "door" | "gate" | "window" | "hatch";
  wallId?: string;
  x: number;
  y: number;
  rotationRad: number;
  widthCells: number;
  closed: boolean;
  locked: boolean;
  blocksLightWhenClosed: boolean;
  swingInvert?: boolean; // Flips which side of the wall the door swings into (Inward / Outward)
  hingeFlip?: boolean; // Flips which jamb holds the hinge (Left / Right)
  recolor?: RgbRecolor;
  importedSourceRef?: string;
}

export interface SplinePath {
  id: string;
  assetId: string;
  points: Point2D[];
  widthCells: number;
  curved?: boolean; // Defaults to true (Catmull-Rom spline); false = sharp straight polyline
  /** Optional per-edge signed circular-arc sagitta (bulge in grid cells), parallel to edges */
  segmentCurves?: Array<number | null>;
  flipSide?: boolean; // Mirrors path perpendicular axis (reverses uphill crest vs downhill drop on embankments/cliffs!)
  taperEnds: boolean;
  fadeEnds: boolean;
  opacity: number;
  blocksScatter: boolean;
  recolor?: RgbRecolor;
  importedSourceRef?: string;
}

export type RoofDrawMode = "ridge_path" | "box" | "cone" | "auto_room";

export type RoofStyle = "gable" | "hip" | "shed" | "mansard" | "cone";

export type RoofRidgeCapStyle = "matching" | "timber" | "stone" | "copper" | "none";

export interface RoofStructure {
  id: string;
  /** Architectural roof shape */
  style: RoofStyle;
  /** Seamless roof shingle/tile texture assetId */
  assetId: string;
  /**
   * Control points in grid-cell coordinates:
   * - For gable/hip/shed/mansard: ridge spine polyline (>= 2 pts, works just like SplinePath)
   * - For cone: [centerPt, rimPt] (radius = distance between them)
   */
  points: Point2D[];
  /** Total roof span width perpendicular to the ridge in grid squares (e.g. 6.0 = 3.0 sq slope on each side) */
  widthCells: number;
  /** Curved Catmull-Rom ridge spine (for curved longhouses / organic pavilions) */
  curved?: boolean;
  /** Optional per-edge signed circular-arc sagitta (bulge in grid cells), parallel to ridge edges */
  segmentCurves?: Array<number | null>;
  /** For shed (single-slope) roofs: flips which side of the spine slopes downhill */
  flipSlope?: boolean;
  /** Asymmetric ridge offset (-0.4..+0.4, 0 = centered symmetric ridge; great for saltbox roofs) */
  ridgeOffset?: number;
  /** For hip & mansard roofs: end slope bevel inset ratio (0.2..1.0 * halfWidth, default 0.72) */
  hipInsetRatio?: number;
  /** For mansard roofs: flat central crown width ratio (0.18..0.68, default 0.42) */
  mansardCrownRatio?: number;
  /** For cone/turret roofs: facet count (0 = smooth 16-wedge round turret, 6 = hex, 8 = octagon, 12 = dodecagon) */
  coneFacets?: number;
  /** Eave overhang beyond walls when generated via Box or Auto-Room (cells) */
  overhangCells?: number;
  /** Sun light direction angle in degrees (0=E, 90=S, 180=W, 270=N; default 315 = NW studio key light) */
  sunAngleDeg: number;
  /** 0..1 directional slope shading intensity (sunlit warm slope vs cool shaded slope) */
  slopeShade: number;
  /** Ridge beam / crest cap style along main ridge & hip seams */
  ridgeCapStyle: RoofRidgeCapStyle;
  /** Ridge cap visual width in cells (0.12..0.6, default 0.24) */
  ridgeCapWidthCells?: number;
  /** Crisp dark bargeboard / fascia outline around outer eaves */
  eaveTrim: boolean;
  /** 0..1 directional ground drop shadow darkness */
  dropShadow: number;
  /** Ground drop shadow offset distance in cells (0.2..1.8, default 0.65) */
  shadowDistanceCells?: number;
  /** Roof shingle texture repeat scale multiplier (0.5..2.0, default 1.0) */
  textureScale?: number;
  /** 0..1 subtle organic eave grime / weathering vignette */
  weathering?: number;
  /** 0.15..1.0 opacity (lets DMs peek at interior floor plans underneath!) */
  opacity: number;
  /** Universal RGB / tint recolor shader */
  recolor?: RgbRecolor;
  importedSourceRef?: string;
}

export type ObjectMorphMode = "bend" | "pull";
export type ObjectMorphAxis = "x" | "y";

export interface ObjectMorph {
  /** Deformation mode:
   * - "bend": Quadratic Bezier tangential ribbon arch along the chosen axis
   * - "pull": Border-anchored smooth C1 elastic center-pin warp
   */
  mode: ObjectMorphMode;
  /** Normalized unflipped local offset of the center morph point relative to (widthCells/2, heightCells/2) */
  dx: number;
  dy: number;
  /** Spine axis for Bend mode ("x" = horizontal span, "y" = vertical span); defaults to longer dimension */
  axis?: ObjectMorphAxis;
}

export interface ObjectStamp {
  id: string;
  assetId: string;
  x: number;
  y: number;
  widthCells: number;
  heightCells: number;
  rotationRad: number;
  flipX: boolean;
  flipY: boolean;
  opacity: number;
  castsShadow: boolean;
  locked: boolean;
  recolor: RgbRecolor;
  zOrder: number;
  /** Optional non-destructive center-point morph/warp (preserved across Rotate, Flip, Scale, Templates & Export) */
  morph?: ObjectMorph;
  /** Optional per-stamp compositing blend mode (e.g. "multiply" lets antique ink engravings soak into paper/ocean grain!) */
  blendMode?: "normal" | "multiply" | "overlay";
  importedSourceRef?: string;
}

export type ScatterLayoutMode =
  | "organic"
  | "smart_room"
  | "wall_perimeter"
  | "surface_dress"
  | "courtyard_quad";

export type ScatterDrawMode = "room_fill" | "polygon";

export interface ScatterPlacement {
  assetId: string;
  x: number;
  y: number;
  scale: number;
  rotationRad: number;
  flipX: boolean;
  /** Exact scaled footprint in grid cells (preserves aspect ratio in renderer & bake) */
  widthCells?: number;
  heightCells?: number;
  /** Layered draw order (e.g. rugs ~8, chairs ~13, furniture ~14, tabletop clutter ~18) */
  zOrder?: number;
  /** Per-placement shadow override (e.g. false for floor rugs/decals) */
  castsShadow?: boolean;
  /** Semantic role assigned by the smart solver for live inspector breakdowns */
  role?: AssetPlacementRole;
  /** Optional palette-aware RGB/dd_red tint applied cleanly to colorable scatter props */
  recolor?: RgbRecolor;
}

export interface ScatterZone {
  id: string;
  name: string;
  polygon: Point2D[];
  assetIds: string[];
  seed: number;
  minSpacingCells: number;
  minScale: number;
  maxScale: number;
  avoidWalls: boolean;
  avoidPaths: boolean;
  /** Skip placing foliage/props inside lakes, rivers, or chasms (default false for backwards compat) */
  avoidWater?: boolean;
  /** Skip placing props on top of existing non-rug objects (default true) */
  avoidObjects?: boolean;
  /** Spatial layout strategy (defaults to "organic" for backward compatibility) */
  layoutMode?: ScatterLayoutMode;
  /** Optional curated room archetype preset ID */
  roomArchetypeId?: string;
  /** Optional room personality/sub-variant ID (e.g. dorm student archetype) so sibling rooms feel distinct */
  roomPersonality?: string;
  /** Optional color palette ID for auto-tinting colorable rugs/bedding/seating ("auto" cycles sibling rooms) */
  colorPaletteId?: string;
  /** Optional linked wall ID so reshaped rooms can re-fit this zone in 1 click */
  sourceWallId?: string;
  /** 0 = lived-in organic jitter, 1 = museum-crisp alignment (default 0.78) */
  orderliness?: number;
  /** 0..1 controls tabletop dressing and ambient clutter richness (default 0.55) */
  clutterDensity?: number;
  /** Keep door swing arcs & door-to-door corridors clear, respect windows (default true) */
  respectDoorsAndWindows?: boolean;
  /** Automatically tuck chairs/stools around placed tables & desks (default true in smart_room) */
  pairSeating?: boolean;
  /** Sprinkle small clutter onto tables/desks/counters (default true in smart_room) */
  dressSurfaces?: boolean;
  placements: ScatterPlacement[];
}

export type BattlemapSelectionFilter =
  | "all"
  | "object"
  | "wall"
  | "portal"
  | "path"
  | "water"
  | "roof"
  | "light"
  | "dm_note"
  | "scatter";

export type TacticalMeasureShape = "line" | "sphere" | "cone" | "cube";

export type TacticalDiagonalRule = "exact" | "5e" | "pf2e";

export interface LightNode {
  id: string;
  name: string;
  x: number;
  y: number;
  radiusCells: number;
  intensity: number; // 0.1..2.0
  colorHex: string;
  castShadows: boolean;
  coneAngleDeg: number; // 360 = point light, < 360 = directional headlamp/spotlight
  directionRad: number;
  flicker: boolean;
}

export type DmNoteBadge =
  | "NOTE"
  | "TRAP"
  | "SECRET"
  | "HAZARD"
  | "AMBUSH"
  | "TREASURE"
  | "NPC"
  | "LORE";

export type DmPinDisplayStyle = "pill" | "numbered" | "icon";

export interface DmNotePin {
  id: string;
  x: number;
  y: number;
  /** Optional explicit encounter key number (#1, #2, ...) overriding automatic floor-stack numbering */
  pinNumber?: number;
  badge: DmNoteBadge;
  title: string;
  body: string;
  /** Optional boxed player-facing read-aloud description shown distinctly in DM hover card & Markdown Key */
  readAloud?: string;
  /** Optional alternate names matched by `[[Wiki-Links]]` (aligned with DiceChaosConnections `aliases[]`) */
  aliases?: string[];
  /** Optional search/dossier tags (aligned with DiceChaosConnections `tags[]`) */
  tags?: string[];
  colorHex: string;
  /** Optional progressive campaign discovery flag: when true, this pin stays visible in Player View too */
  revealedToPlayers?: boolean;
  /** Optional linked Battlemap, Regional Atlas, or City Map document ID */
  linkedDocId?: string;
}

export type CaveDrawMode =
  | "cave_brush"
  | "dungeon_rect"
  | "polygon"
  | "erase"
  | "entrance";

export type CaveThresholdStyle = "none" | "rock_mouth" | "stone_arch";

export interface CaveOperation {
  id: string;
  kind: "brush" | "rect" | "polygon" | "erase_brush" | "erase_rect";
  points: Point2D[];
  radiusCells?: number; // For brush / erase_brush
  organicRoughness?: number; // 0 = crisp dungeon geometry, 0.25..1.0 = jagged organic cavern
  seed: number;
}

export interface CaveEntranceOpening {
  id: string;
  x: number;
  y: number;
  normalRad: number; // Outward angle pointing from cave interior into normal terrain
  widthCells: number; // Width of the wall break (1.0..6.0 sq)
  fadeLengthCells: number; // Outward feathered floor fade into normal terrain (0.5..5.5 sq)
  thresholdStyle: CaveThresholdStyle;
  markerLabel: string;
  showMarker: boolean;
  markerDmOnly: boolean;
}

export interface CaveDungeonSystem {
  id: string;
  themeId: string;
  floorAssetId: string;
  wallAssetId: string;
  wallThicknessCells: number;
  outerRimCells: number;
  outerRimColorHex: string;
  roughness: number; // Default roughness for organic cave brush (0..1)
  blocksLight: boolean;
  undergroundFill: boolean;
  undergroundColorHex: string;
  floorRecolor?: RgbRecolor;
  wallRecolor?: RgbRecolor;
  operations: CaveOperation[];
  entrances: CaveEntranceOpening[];
}

export type LayerKind =
  | "group"
  | "terrain"
  | "caves"
  | "water"
  | "walls"
  | "paths"
  | "roofs"
  | "objects"
  | "scatter_zone"
  | "lights"
  | "world_biomes"
  | "world_regions"
  | "world_rivers"
  | "world_trails"
  | "world_fog"
  | "world_labels"
  | "dm_notes";

export interface MapLayer {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked: boolean;
  dmOnly: boolean;
  opacity: number;
  blendMode: BlendModeName;
  levelId: string;
  /** Optional explicit render band for World Atlas asset layers ("underlay" sits beneath trails/grid; "main" & "overhead" composite in exact user layer order). */
  worldBand?: "underlay" | "main" | "overhead";
  terrainStrokes?: TerrainStroke[];
  caveSystem?: CaveDungeonSystem;
  waterRegions?: WaterRegion[];
  /** When true (default), all liquid water bodies on this layer mesh seamlessly with a shared transitioning shoreline; set false to stack separately on the same layer */
  waterMeshEnabled?: boolean;
  /** Biome-to-biome blend transition width in grid squares (0 = crisp split, 1.1 = smooth default, up to 3.0 = wide painterly fade) */
  waterBlendRadiusCells?: number;
  walls?: WallSegment[];
  portals?: PortalNode[];
  paths?: SplinePath[];
  roofs?: RoofStructure[];
  objects?: ObjectStamp[];
  scatterZones?: ScatterZone[];
  lights?: LightNode[];
  dmNotes?: DmNotePin[];
}

export type LevelKind = "underground" | "ground" | "upper" | "roof" | "sky";

export interface MapLevel {
  id: string;
  shortCode: string; // e.g., "B2", "B1", "1F", "2F", "3F", "ROOF", "SKY" or World Realm badges "SRF", "UND", "SKY", "FEY"
  name: string;
  kind: LevelKind;
  elevationFt: number;
  visible: boolean;
  /** Optional custom pill accent color (primarily used for freeform World Atlas Realms). */
  accentColorHex?: string;
}

export interface LightingPreset {
  id: string;
  name: string;
  ambientColorHex: string;
  ambientIntensity: number; // 0 = pitch black, 1 = bright daylight
}

export type WorldLandBrushMode = "raise" | "lower" | "smooth" | "lake_carve" | "lake_erase";

export type WorldCoastalEffect =
  | "ripples"
  | "wave_lines"
  | "stipple"
  | "glow"
  | "soft_shadow"
  | "hatch"
  | "none";

export type WorldFrameStyle =
  | "none"
  | "classic_double"
  | "ornate_gold"
  | "stepped_ivory"
  | "nautical_degree"
  | "feudal_ink"
  | "torn_parchment";

export type WorldTrailStyle =
  | "dotted"
  | "dashed"
  | "solid"
  | "double_road"
  | "railroad"
  | "sea_lane"
  | "border";

export type WorldLabelCategory =
  | "continent"
  | "ocean"
  | "region"
  | "city"
  | "river"
  | "mountain"
  | "banner";

export type WorldLabelBoxStyle = "none" | "scroll" | "banner" | "ribbon" | "plaque";

export type WorldGridStyle = "none" | "hex_flat" | "hex_pointy" | "square" | "lat_lon";

export type WorldTravelMode = "walk" | "horse" | "carpet" | "wagon" | "ship" | "airship" | "custom";

export type WorldRegionFillPattern = "solid" | "hatch" | "crosshatch" | "hollow";

export type WorldSelectionFilter =
  | "all"
  | "object"
  | "world_label"
  | "world_river"
  | "world_trail"
  | "world_region"
  | "world_pin";

export type WorldLandmassPreset =
  | "continents"
  | "archipelago"
  | "pangaea"
  | "atoll"
  | "inland_sea"
  | "highlands"
  | "equirectangular";

export interface WorldThemeConfig {
  id: string;
  name: string;
  shortLabel: string;
  oceanColorHex: string;
  oceanDeepColorHex: string;
  oceanStainHex: string;
  oceanTextureAssetId?: string;
  landBaseColorHex: string;
  landTextureAssetId?: string;
  coastlineInkHex: string;
  coastlineWidthPx: number;
  coastalEffect: WorldCoastalEffect;
  coastalRippleCount: number; // 1..5
  coastalEffectColorHex: string;
  coastalVignetteStrength: number; // 0..1
  /** Warm inner shoreline vellum stain color rendered above land biomes (authentic Wonderdraft coast shading) */
  coastalInnerStainHex?: string;
  /** 0..1 inner coastal shoreline stain strength */
  coastalInnerStainStrength?: number;
  /** Inner coastal shoreline stain reach multiplier (0.3..2.5, default 1.0) */
  coastalInnerStainWidth?: number;
  /** Warm sunlit inner beach-line tint color glazed along the land edge inside the coastline ink */
  coastalBeachTintHex?: string;
  /** 0..1 inner beach-line tint strength (organic sunlit shoreline glaze, independent of dark edge stain) */
  coastalBeachTintStrength?: number;
  /** Inner beach-line tint width multiplier (0.3..2.5, default 1.0) */
  coastalBeachTintWidth?: number;
  /** Luminous shallow-water / beach-line halo color on the water side (combinable with any coastalEffect!) */
  coastalShoreHaloHex?: string;
  /** 0..1 water-side shallow beach-line halo strength */
  coastalShoreHaloStrength?: number;
  /** Water-side shallow beach-line halo spread multiplier (0.3..2.5, default 1.0) */
  coastalShoreHaloWidth?: number;
  /** Outer coastal drop-shadow & stain spread multiplier (0.3..2.5, default 1.0) */
  coastalShadowWidth?: number;
  /** Shallow-to-deep ocean shelf transition distance multiplier (0.3..2.5, default 1.0) */
  oceanShallowSpread?: number;
  /** 0..1 multi-octave weathered watercolor ocean mottling & antique sea clouding */
  oceanMottleStrength?: number;
  /** Seamless land paper texture scale multiplier (0.4..2.5, default 1.0) */
  landTextureScale?: number;
  /** Seamless ocean surface texture scale multiplier (0.4..2.5, default 1.0) */
  oceanTextureScale?: number;
  /** 0..1 land paper texture composite intensity (default 0.72) */
  landTextureStrength?: number;
  /** 0..1 ocean surface texture composite intensity (default 0.85) */
  oceanTextureStrength?: number;
  /** 0..1 direct ocean texture pigment blend so slate-teal/sepia sea patina hues show cleanly through the base tint (default 0) */
  oceanTexturePigment?: number;
  /** 0..1 warm aged-vellum fibrous edge & corner patina framing the atlas border (default 0) */
  paperEdgePatinaStrength?: number;
  /** 0..1 global rag-paper & warm vellum Master Print Integration multiplier composited across the atlas */
  symbolPaperIntegration?: number;
  /** 0..1 high-pass tactile cold-press paper tooth & cellulose fiber emboss over finished artwork */
  paperToothEmboss?: number;
  /** 0..1 aged paper fiber multiply veil + matte black/white ink seating + dark ink absorption */
  inkAbsorptionStrength?: number;
  /** 0..1 rooted multiply ground-contact wash at symbol bases (replaces floating drop shadows) */
  symbolGroundingStrength?: number;
  /** 0..1 subtle deterministic world-space hand-inked nib micro-wobble & ink absorption on trails */
  trailHandInkedStrength?: number;
  /** 0..1 translucent feathered paper-matched halos & multiply ink absorption on map labels */
  labelPrintBlendStrength?: number;
  /** When true (default when print integration > 0), Master Paper Tooth & Fiber also unifies Labels, Compass, Scale Bar, Legend & Frame */
  printOverOverlays?: boolean;
  /** 0..1 subtle NW-lit parchment hillshade & coastal emboss derived from heightfield slopes */
  terrainReliefStrength?: number;
  /** Optional dark sepia/charcoal paper edge vignette tint color */
  vignetteColorHex?: string;
  freshwaterColorHex: string;
  freshwaterRimHex: string;
  vignetteStrength: number; // 0..1
  paperGrainStrength: number; // 0..1
  fontFamilyDisplay: string;
  fontFamilyBody: string;
  /** Optional dedicated font stack for Region callouts (e.g. Vellum Chancery in DC Classic) */
  fontFamilyRegion?: string;
  /** Optional dedicated font stack for Ocean / Sea callouts */
  fontFamilyOcean?: string;
  labelColorHex: string;
  labelOutlineHex: string;
  /** Optional dedicated ink color for Ocean / Sea callouts (defaults to coastalEffectColorHex) */
  oceanLabelColorHex?: string;
  /** Optional dedicated halo/outline color for Ocean / Sea callouts (defaults to labelOutlineHex) */
  oceanLabelOutlineHex?: string;
  /** Optional halo feather blur for Ocean / Sea callouts */
  oceanLabelHaloBlur?: number;
  /** Optional dedicated ink & halo colors for Banner / Title callouts */
  bannerLabelColorHex?: string;
  bannerLabelOutlineHex?: string;
  /** Optional grid line color override (defaults to coastlineInkHex) */
  gridColorHex?: string;
  frameStyle: WorldFrameStyle;
  frameColorHex: string;
  defaultTrailColorHex: string;
}

export type WorldBiomePaintTarget = "land" | "ocean" | "both" | "atmosphere";

export type WorldBiomeBrushPattern =
  | "solid"
  | "watercolor_cloud"
  | "vellum_mottle"
  | "dry_brush"
  | "stipple"
  | "cracked_earth";

export type WorldBiomeBlendMode =
  | "watercolor"
  | "multiply"
  | "soft_light"
  | "color_tint"
  | "darken"
  | "lighten"
  | "opaque";

export interface WorldBiomeStroke {
  id: string;
  points: Point2D[];
  radiusCells: number;
  colorHex: string;
  opacity: number; // 0.05..1
  softness: number; // 0.1..1
  roughness: number; // 0..1
  seed: number;
  /** Where this watercolor wash applies (defaults to "land" so coastlines stay crisp; "ocean" paints Putrid Seas, deep trenches & reefs!) */
  target?: WorldBiomePaintTarget;
  /** Surface pigment pattern (solid/watercolor wash, multi-lobe cloud, dry brush tooth, ink stipple, or cracked earth fissures) */
  pattern?: WorldBiomeBrushPattern;
  /** Pigment blending behavior on top of paper/parchment (defaults to "watercolor") */
  blendMode?: WorldBiomeBlendMode;
  /** Pattern scale multiplier for stipple / cracked_earth / dry_brush (0.35..2.2, default 1.0) */
  patternScale?: number;
  /** 0..1 organic feather edge breakup & watercolor granulation (default 0.55) */
  edgeNoise?: number;
  /** Optional owning `world_fog` (when target === "atmosphere") MapLayer ID. */
  layerId?: string;
}

export interface WorldRiver {
  id: string;
  name?: string;
  /** Optional owning `world_rivers` MapLayer ID (defaults to the Realm's primary Rivers layer). */
  layerId?: string;
  points: Point2D[];
  startWidthCells: number; // narrow mountain spring
  endWidthCells: number; // wide river mouth / delta
  meanderRoughness: number; // 0..1
  meanderScale: number; // 0.2..2.0
  curved: boolean;
  /** Optional per-edge signed circular-arc sagitta (bulge in grid cells), parallel to river edges */
  segmentCurves?: Array<number | null>;
  colorHex?: string;
  bankColorHex?: string;
  seed: number;
  /** Smoothly fade river banks & water fill into the receiving ocean, lake, or parent river (default true) */
  fadeMouth?: boolean;
  /** Smoothly taper/fade hairline spring source (default true) */
  fadeSource?: boolean;
  /** Fraction of river length near mouth over which banks & fill blend into water (default 0.22) */
  mouthFadeRatio?: number;
  /** Clip river overshoot against ocean/lake shoreline cleanly (default true) */
  clipToLand?: boolean;
}

export interface WorldTrail {
  id: string;
  name?: string;
  /** Optional owning `world_trails` MapLayer ID (defaults to the Realm's primary Trails layer). */
  layerId?: string;
  points: Point2D[];
  style: WorldTrailStyle;
  widthCells: number;
  colorHex: string;
  outlineColorHex?: string;
  dashScale: number; // 0.5..2.5
  curved: boolean;
  /** Optional per-edge signed circular-arc sagitta (bulge in grid cells), parallel to route edges */
  segmentCurves?: Array<number | null>;
  opacity: number;
  /** Optional soft sun-bleached parchment corridor under-glow beneath the road */
  corridorHighlight?: boolean;
  corridorHighlightColorHex?: string;
  corridorHighlightOpacity?: number; // 0..1
  corridorHighlightWidth?: number; // corridor width in grid cells (0.15..1.4)
  /** Edge feathering softness (0 = crisp ribbon, 1 = silky painterly mist; default 0.78) */
  corridorHighlightSoftness?: number;
  /** Mask corridor glow strictly to land surface (default true for overland routes, false for sea_lane) */
  corridorHighlightClipToLand?: boolean;
}

export interface WorldRegion {
  id: string;
  name: string;
  /** Optional owning `world_regions` MapLayer ID (defaults to the Realm's primary Regions layer). */
  layerId?: string;
  polygon: Point2D[];
  curved: boolean;
  /** Optional per-edge signed circular-arc sagitta (bulge in grid cells), parallel to border edges */
  segmentCurves?: Array<number | null>;
  fillColorHex: string;
  fillOpacity: number; // 0.05..0.8
  /** Optional geopolitical fill style (default "solid") */
  fillPattern?: WorldRegionFillPattern;
  borderColorHex: string;
  borderWidth: number; // px at 32px/cell
  borderStyle: "solid" | "dashed" | "dotted";
  clipToLand: boolean;
}

export interface WorldLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  category: WorldLabelCategory;
  fontFamily: string;
  fontSizePx: number;
  colorHex: string;
  outlineColorHex: string;
  outlineWidth: number;
  letterSpacing: number;
  italic: boolean;
  bold: boolean;
  uppercase: boolean;
  rotationDeg: number;
  curveBend: number; // -1..+1 arc bend
  boxStyle: WorldLabelBoxStyle;
  opacity: number;
  dmOnly?: boolean;
  /** Optional owning `world_labels` MapLayer ID (defaults to the Realm's primary `world_labels` layer when omitted). */
  layerId?: string;
  /** Optional drop-shadow color for dramatic ocean or display titles */
  shadowColorHex?: string;
  /** Soft blurred outline halo glow radius (px at 32px/cell, 0..12, default 0) */
  haloBlur?: number;
  /** Line-height multiplier for multi-line (`\n`) labels (default 1.14) */
  lineHeight?: number;
}

export interface WorldLegendEntry {
  label: string;
  style: WorldTrailStyle;
  colorHex: string;
  dashScale?: number;
  /** Optional relative rule length (0.3..1.0, default 1.0) so shorter travel intervals show shorter bracket bars */
  barScale?: number;
}

export type WorldOverlayKind = "scaleBar" | "legend" | "compass";

export interface WorldLegendOverlay {
  visible: boolean;
  x: number;
  y: number;
  title?: string;
  entries: WorldLegendEntry[];
  /** Optional uniform scale multiplier (0.5..2.0, default 1.0) */
  scale?: number;
  /** Optional owning `world_labels` layer ID (undefined binds to the Realm's primary Map Labels layer) */
  layerId?: string;
}

export interface WorldTraceOverlay {
  visible: boolean;
  imageUrl: string;
  opacity: number;
  aboveLand: boolean;
  scale: number;
  offsetXCells: number;
  offsetYCells: number;
}

export type ReferenceDisplayMode = "overlay" | "curtain" | "difference";
export type ReferenceTintPreset = "none" | "cyan" | "magenta" | "amber" | "grayscale";

export interface ReferenceImageOverlay {
  /** IndexedDB storage key (e.g. "ref-...") or bundled/URL path */
  refId: string;
  fileName: string;
  naturalWidth: number;
  naturalHeight: number;
  visible: boolean;
  /** Locked = clicks pass straight through to sculpting/stamping tools; Unlocked = drag/resize/rotate on canvas */
  locked: boolean;
  displayMode: ReferenceDisplayMode;
  /** Opacity in Overlay mode (0.05..1.0) */
  opacity: number;
  /** Blend intensity in Difference Glow mode (0.15..1.0, default 0.95) */
  diffIntensity?: number;
  /** "above" renders over the live map; "below" places reference underneath so live map & strokes show over it */
  placement: "above" | "below";
  tintPreset: ReferenceTintPreset;
  /** Split-curtain normalized divider position (0.05..0.95) & axis */
  curtainPos: number;
  curtainAxis: "vertical" | "horizontal";
  /** World-grid placement preserving natural aspect ratio by default */
  centerXCells: number;
  centerYCells: number;
  widthCells: number;
  heightCells: number;
  rotationDeg: number;
  lockAspect: boolean;
  /** Optional floor lock on multi-story battlemaps (undefined = visible on all floors) */
  levelId?: string;
}

export type MapScaleKind = "world" | "region" | "city" | "battlemap";

export interface MapHierarchyMeta {
  /** Owning parent DcMapDocument ID when this map is a nested Region, City, or linked Battlemap */
  parentDocId?: string;
  /** Owning parent Realm (`MapLevel.id`) inside the parent World/Region map */
  parentLevelId?: string;
  /** Optional `WorldSubMapPin.id` on the parent map anchored to this child map */
  parentPinId?: string;
  /** Cartographic hierarchy level */
  scaleKind?: MapScaleKind;
  /** Optional normalized/cell crop rectangle on the parent map from which this child was created */
  parentBounds?: { x0: number; y0: number; x1: number; y1: number };
}

export type WorldSubMapPinTargetKind =
  | "world_detail"
  | "world_region"
  | "world_city"
  | "battlemap";

export interface WorldSubMapPin {
  id: string;
  label: string;
  x: number;
  y: number;
  targetDocId?: string;
  /** Optional cached title fallback when the linked document tab is currently closed */
  linkedDocTitle?: string;
  targetKind: WorldSubMapPinTargetKind;
  bounds?: { x0: number; y0: number; x1: number; y1: number };
  colorHex: string;
  /** Optional owning Realm (`MapLevel.id`) on multi-realm World maps */
  levelId?: string;
  /** Optional Markdown/[[Wiki-Link]] campaign notes attached to this sub-map pin */
  notes?: string;
  /** Optional alternate names matched by `[[Wiki-Links]]` */
  aliases?: string[];
}

export interface WorldCartographyOverlays {
  compass: {
    visible: boolean;
    x: number;
    y: number;
    scale: number;
    assetId: string;
    rotationDeg: number;
    showRhumbLines: boolean;
    rhumbOpacity: number;
    /** Render classic N / E / S / W cardinal letters outside the compass tips */
    showCardinals?: boolean;
    /** Optional owning `world_labels` layer ID (undefined binds to the Realm's primary Map Labels layer) */
    layerId?: string;
  };
  scaleBar: {
    visible: boolean;
    x: number;
    y: number;
    unit: "miles" | "km" | "leagues";
    milesPerCell: number;
    segments: number;
    style: "classic" | "double_bar" | "minimal";
    /** Optional compact numeric label ("0" ... "300") omitting the unit suffix */
    hideUnit?: boolean;
    /** Optional uniform scale multiplier (0.5..2.0, default 1.0) */
    scale?: number;
    /** Optional owning `world_labels` layer ID (undefined binds to the Realm's primary Map Labels layer) */
    layerId?: string;
  };
  grid: {
    style: WorldGridStyle;
    cellSizeCells: number;
    opacity: number;
    colorHex: string;
    showCoords: boolean;
  };
  frame: {
    style: WorldFrameStyle;
    colorHex: string;
    widthPx: number;
  };
  travelMode: WorldTravelMode;
  /** Optional custom travel pace in miles per day when travelMode === "custom" */
  travelCustomMilesPerDay?: number;
  /** Optional terrain pace multiplier (e.g. 1.25 Road, 1.0 Open, 0.75 Woods/Hills, 0.5 Mountains/Swamp) */
  travelTerrainMod?: number;
  legend?: WorldLegendOverlay;
  traceOverlay?: WorldTraceOverlay;
}

export interface WorldMapData {
  themeId: string;
  theme: WorldThemeConfig;
  gridW: number; // e.g. 240
  gridH: number; // e.g. 135
  /** Base64-encoded Uint8Array(gridW * gridH) heightfield: >= 128 is land, < 128 is ocean. */
  heightmapB64: string;
  /** Optional Base64-encoded Uint8Array(gridW * gridH) freshwater inland lake mask (> 127 is freshwater). */
  freshwaterB64?: string;
  /** Optional data-URL (WebP/PNG) base painted biome watercolor raster (e.g. imported from Wonderdraft ground layer), clipped strictly to dry land underneath editable biomeStrokes. */
  biomeRasterB64?: string;
  /** Optional world-cell rect covered by `biomeRasterB64` (defaults to full [0..W] x [0..H]; preserved cleanly across canvas pad/crop!). */
  biomeRasterBounds?: { x0: number; y0: number; x1: number; y1: number };
  /** Toggle visibility of imported base ground watercolor raster (default true) */
  biomeRasterVisible?: boolean;
  /** Opacity of imported base ground watercolor raster (0..1, default 0.94) */
  biomeRasterOpacity?: number;
  /** Toggle visibility of painted ground/ocean biome washes & base biome raster (default true) */
  groundBiomesVisible?: boolean;
  /** Global opacity multiplier for ground/ocean biome washes & base biome raster (0..1, default 1.0) */
  groundBiomesOpacity?: number;
  /** Toggle visibility of overhead atmospheric Fog / Mist strokes (default true) */
  atmosphereVisible?: boolean;
  /** Toggle visibility of all political region overlays at once (default true) */
  politicalOverlayVisible?: boolean;
  /** Toggle visibility of all cartographic map labels at once (default true) */
  labelsVisible?: boolean;
  /** Toggle visibility of all overland trails & road corridors at once (default true) */
  trailsVisible?: boolean;
  /** Toggle visibility of all meandering rivers & waterways at once (default true) */
  riversVisible?: boolean;
  /** Optional scale multiplier for DM Campaign Pins on large world maps (0.6..2.0, default 1.0) */
  dmPinScale?: number;
  seaLevel: number; // default 128
  seed: number;
  coastlineRoughness: number; // 0..1 micro-fractal edge detail
  biomeStrokes: WorldBiomeStroke[];
  rivers: WorldRiver[];
  trails: WorldTrail[];
  regions: WorldRegion[];
  labels: WorldLabel[];
  subMapPins: WorldSubMapPin[];
  overlays: WorldCartographyOverlays;
}

export type MapTargetKind = "vtt" | "tv" | "print" | "custom";

export type MapCellScaleUnit = "ft" | "m" | "yd";

export type MapPrintPaperSize = "letter" | "a4" | "tabloid" | "poster_24x36" | "custom";

export type MapStarterLevelPreset = "single" | "building" | "multi_story";

export interface MapTargetProfile {
  kind: MapTargetKind;
  label?: string;
  cellScaleValue?: number;
  cellScaleUnit?: MapCellScaleUnit;
  tvDiagonalInches?: number;
  tvResWidth?: number;
  tvResHeight?: number;
  paperSize?: MapPrintPaperSize;
  paperOrientation?: "landscape" | "portrait";
}

export type CanvasResizeAnchor =
  | "top_left"
  | "top"
  | "top_right"
  | "left"
  | "center"
  | "right"
  | "bottom_left"
  | "bottom"
  | "bottom_right";

export type WorldResizeStrategy = "pad_crop" | "stretch";

export interface CanvasEdgeDeltas {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface CanvasResizeRequest {
  /** Edge expansion (+) or crop (-) in integer grid cells */
  deltas: CanvasEdgeDeltas;
  /** When true, deletes entities wholly outside the new [0..newW] x [0..newH] bounds */
  pruneOutsideItems?: boolean;
  /** World Atlas heightfield behavior: default "pad_crop" preserves coastline scale */
  worldStrategy?: WorldResizeStrategy;
  /** Optional simultaneous canvas settings updates */
  ppi?: number;
  gridType?: GridType;
  targetProfile?: MapTargetProfile;
}

export interface NewBattlemapOptions {
  title?: string;
  widthCells?: number;
  heightCells?: number;
  ppi?: number;
  gridType?: GridType;
  baseTerrainAssetId?: string;
  baseTerrainTransparent?: boolean;
  starterLevels?: MapStarterLevelPreset;
  targetProfile?: MapTargetProfile;
}

export interface NewWorldAtlasOptions {
  title?: string;
  widthCells?: number;
  heightCells?: number;
  ppi?: number;
  themeId?: string;
  preset?: WorldLandmassPreset;
  seed?: number;
  waterLevel?: number;
  roughness?: number;
  scaleUnit?: "miles" | "km" | "leagues";
  milesPerCell?: number;
  targetProfile?: MapTargetProfile;
}

export interface UserMapPreset {
  id: string;
  name: string;
  mode: MapMode;
  widthCells: number;
  heightCells: number;
  ppi: number;
  gridType: GridType;
  targetProfile: MapTargetProfile;
  baseTerrainAssetId?: string;
  baseTerrainTransparent?: boolean;
  starterLevels?: MapStarterLevelPreset;
  createdAt: string;
}

export interface EmbeddedCustomFont {
  id: string;
  family: string;
  label: string;
  format: "woff2" | "woff" | "truetype" | "opentype";
  /** Base64-encoded font binary for portable .dcmap saves */
  dataB64: string;
}

export interface DcMapDocument {
  schemaVersion: "1.0.0";
  id: string;
  mode: MapMode;
  meta: {
    title: string;
    author: string;
    createdAt: string;
    updatedAt: string;
  };
  /** Optional portable custom font binaries embedded on .dcmap save when referenced by labels or world theme */
  customFonts?: EmbeddedCustomFont[];
  canvas: {
    widthCells: number;
    heightCells: number;
    ppi: number;
    baseTerrainAssetId: string;
    baseTerrainImportedRef?: string;
    /** When true, 1F ground renders as transparent alpha void (for ships, airships, floating islands & VTT cutouts) */
    baseTerrainTransparent?: boolean;
    /** Authoring destination profile (VTT, Tabletop TV, Physical Print, Custom) & grid scale */
    targetProfile?: MapTargetProfile;
    /** Optional Battlemap DM pin display scale multiplier (0.6..1.8, default 1.0) */
    dmPinScale?: number;
    grid: {
      type: GridType;
      visible: boolean;
      colorHex: string;
      opacity: number;
    };
  };
  levels: MapLevel[];
  activeLevelId: string;
  layers: MapLayer[];
  activeLayerId: string;
  lighting: {
    enabled: boolean;
    activePresetId: string;
    ambientColorHex: string;
    ambientIntensity: number;
    shadowSoftness: number;
    presets: LightingPreset[];
  };
  /** Populated when `mode === "world"` (Wonderdraft-parity overland atlas state — always mirrors active Realm). */
  world?: WorldMapData;
  /** Optional Multi-Realm World Atlas planes keyed by `MapLevel.id` (lazily created when adding a second Realm; `world` always mirrors `worldRealms[activeLevelId]`). */
  worldRealms?: Record<string, WorldMapData>;
  /** Optional World → Realm → Region → City → Battlemap hierarchy metadata (non-breaking) */
  hierarchy?: MapHierarchyMeta;
  /** Editor-only Universal Reference & Trace Image Overlay (works on both World Atlas & Battlemaps; never exported). */
  referenceOverlay?: ReferenceImageOverlay;
}

/** Read-only snapshot of DiceChaosConnections D&D entity fields for unified Data Spine inspection */
export interface ConnectionsDndFields {
  ancestry?: string;
  classOrRole?: string;
  alignment?: string;
  faction?: string;
  disposition?: string;
  ac?: string;
  hp?: string;
  voiceCue?: string;
  region?: string;
  locationType?: string;
  dangerTier?: string;
  rarity?: string;
  attunement?: boolean;
  holder?: string;
  influence?: string;
  headquarters?: string;
  goal?: string;
  questStatus?: string;
  sessionDate?: string;
}

export interface ConnectionsCustomEntityType {
  label: string;
  color: string;
  icon?: string;
  archetype?: "character" | "location" | "item" | "organization" | "event";
}

export interface ConnectionsSpineNode {
  id: string;
  label: string;
  entityType: string;
  isGroup?: boolean;
  publicNotes?: string;
  partyNotes?: string;
  dmNotes?: string;
  aliases?: string[];
  tags?: string[];
  stats?: string;
  portrait?: string;
  isHidden?: boolean;
  dndFields?: ConnectionsDndFields;
}

export interface ConnectionsSpineEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  preset?: string;
  color?: string;
  direction?: "none" | "forward" | "reverse" | "bidirectional";
  publicNotes?: string;
  partyNotes?: string;
  dmNotes?: string;
  isHidden?: boolean;
}

/** Workspace-level read-only DiceChaosConnections CampaignFileV2 spine snapshot (never embedded into .dcmap files) */
export interface ConnectionsSpineSnapshot {
  version: number;
  campaignTitle: string;
  fileName: string;
  importedAt: string;
  nodes: ConnectionsSpineNode[];
  edges: ConnectionsSpineEdge[];
  customEntityTypes: ConnectionsCustomEntityType[];
}

export interface TvCalibration {
  diagonalInches: number;
  resolutionWidth: number;
  resolutionHeight: number;
  exactPpi: number;
  physicalWidthInches: number;
  physicalHeightInches: number;
  recommendedGridCols: number;
  recommendedGridRows: number;
}

export type UpdateChannel = "stable" | "beta";

export interface AppPreferences {
  defaultPpi: number;
  defaultTargetKind?: MapTargetKind;
  defaultMapWidthCells?: number;
  defaultMapHeightCells?: number;
  defaultCellScaleValue?: number;
  defaultCellScaleUnit?: MapCellScaleUnit;
  defaultTvDiagonal: number;
  defaultTvWidth: number;
  defaultTvHeight: number;
  snapMode: SnapMode;
  wheelZoomSpeed: number;
  invertZoom: boolean;
  vramBudgetMb: number;
  shadowRayQuality: "standard" | "high" | "ultra";
  exportTileSize: 1024 | 2048 | 4096;
  autosaveMinutes: number;
  showCanvasMetrics: boolean;
  showToolHints: boolean;
  watchFoldersLive: boolean;
  autoCheckUpdates?: boolean;
  updateChannel?: UpdateChannel;
  skippedUpdateVersion?: string;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  defaultPpi: 256,
  defaultTargetKind: "vtt",
  defaultMapWidthCells: 30,
  defaultMapHeightCells: 20,
  defaultCellScaleValue: 5,
  defaultCellScaleUnit: "ft",
  defaultTvDiagonal: 55,
  defaultTvWidth: 3840,
  defaultTvHeight: 2160,
  snapMode: "half",
  wheelZoomSpeed: 1.0,
  invertZoom: false,
  vramBudgetMb: 1024,
  shadowRayQuality: "high",
  exportTileSize: 2048,
  autosaveMinutes: 3,
  showCanvasMetrics: true,
  showToolHints: true,
  watchFoldersLive: true,
  autoCheckUpdates: true,
};

export type ObjectTemplateCategory =
  | "saved"
  | "water_ships"
  | "camp_wilds"
  | "magipunk"
  | "interiors";

export interface ObjectTemplateItem {
  assetId: string;
  dx: number; // Offset from template centroid in grid cells
  dy: number;
  widthCells: number;
  heightCells: number;
  rotationRad: number;
  flipX?: boolean;
  flipY?: boolean;
  opacity?: number;
  castsShadow?: boolean;
  recolor?: RgbRecolor;
  morph?: ObjectMorph;
  zOrder?: number;
}

export interface ObjectTemplate {
  id: string;
  name: string;
  category: ObjectTemplateCategory;
  description: string;
  accentHex: string;
  items: ObjectTemplateItem[];
  isBuiltIn?: boolean;
  createdAt: string;
}
