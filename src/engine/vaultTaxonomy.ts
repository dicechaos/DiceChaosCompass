import { isNativeColorableAsset } from "@/engine/colorShader";
import { WORLD_GROUP_SPECIES } from "@/engine/worldEngine";
import type {
  AssetCategory,
  DcMapDocument,
  MapMode,
  VaultAsset,
  WorldAssetGroup,
} from "@/types/map";

export type BattlemapThemeId =
  | "tavern_shops"
  | "home_parlor"
  | "streets_city"
  | "dungeon_fortress"
  | "temple_crypt"
  | "caves_sewers"
  | "magipunk_workshop"
  | "study_arcane"
  | "wilderness_farm"
  | "water_docks"
  | "ships_airships"
  | "architecture_bases";

export type WorldBiomeId =
  | "temperate_forest"
  | "snow_alpine"
  | "desert_arid"
  | "volcanic_dark"
  | "coastal_maritime"
  | "fey_arcane";

export type WorldScaleFilter = "all" | "hero" | "cluster" | "single";
export type VaultGroupByMode = "none" | "scene" | "style" | "pack";

export interface BattlemapThemeDef {
  id: BattlemapThemeId;
  label: string;
  shortLabel: string;
  accentHex: string;
  tokens: Set<string>;
}

export interface WorldBiomeDef {
  id: WorldBiomeId;
  label: string;
  shortLabel: string;
  accentHex: string;
  setTags: Set<string>;
  tokens: Set<string>;
}

export interface CategoryFacetDef {
  id: string;
  label: string;
  match: (asset: VaultAsset, tokens: Set<string>, hay: string) => boolean;
}

export interface ParsedVaultQuery {
  raw: string;
  includeTokens: string[];
  excludeTokens: string[];
  phrases: string[];
  hasQuery: boolean;
}

export interface CrossCategoryHit {
  category: AssetCategory;
  worldGroup?: WorldAssetGroup;
  label: string;
  count: number;
}

export interface VaultAssetGroupSection {
  id: string;
  label: string;
  accentHex?: string;
  assets: VaultAsset[];
}

// ---------------------------------------------------------------------------
// 1. Strict Battlemap vs. World Mode Classification
// ---------------------------------------------------------------------------

export function isWorldModeAsset(asset: VaultAsset): boolean {
  if (asset.category === "symbol") return true;
  if (asset.category === "terrain") {
    if (
      asset.worldGroup === "textures" ||
      asset.tags.includes("world_texture") ||
      asset.id.includes("world-atlas/") ||
      asset.internalPath.includes("world-atlas/")
    ) {
      return true;
    }
  }
  return false;
}

export function matchesMapModeScope(
  asset: VaultAsset,
  docMode: MapMode,
  showCrossMode: boolean,
): boolean {
  if (showCrossMode) return true;
  return docMode === "world" ? isWorldModeAsset(asset) : !isWorldModeAsset(asset);
}

// ---------------------------------------------------------------------------
// 2. Normalized Word-Boundary Token Cache (Eliminates Substring Collisions!)
// ---------------------------------------------------------------------------

const tokenSetCache = new WeakMap<VaultAsset, Set<string>>();
const cleanHaystackCache = new WeakMap<VaultAsset, string>();
const searchHaystackCache = new WeakMap<VaultAsset, string>();
const themesCache = new WeakMap<VaultAsset, BattlemapThemeId[]>();
const worldBiomesCache = new WeakMap<VaultAsset, WorldBiomeId[]>();

export function getAssetTokenSet(asset: VaultAsset): Set<string> {
  let set = tokenSetCache.get(asset);
  if (!set) {
    const raw = `${asset.displayName} ${asset.tags.join(" ")} ${asset.internalPath} ${asset.id}`.toLowerCase();
    const parts = raw.split(/[^a-z0-9]+/);
    set = new Set<string>();
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.length >= 2) {
        set.add(p);
        // Add simple singular stem for plurals (e.g. "tables" -> "table", "torches" -> "torch")
        if (p.length > 4 && p.endsWith("es")) set.add(p.slice(0, -2));
        if (p.length > 3 && p.endsWith("s") && !p.endsWith("ss")) set.add(p.slice(0, -1));
      }
    }
    // Preserve compound snake_case tags verbatim (e.g. "set_pine", "world_texture", "post_office")
    for (let i = 0; i < asset.tags.length; i++) {
      const t = asset.tags[i].toLowerCase().trim();
      if (t) set.add(t);
    }
    tokenSetCache.set(asset, set);
  }
  return set;
}

export function getAssetCleanHaystack(asset: VaultAsset): string {
  let hay = cleanHaystackCache.get(asset);
  if (hay === undefined) {
    hay = `${asset.id} ${asset.displayName} ${asset.tags.join(" ")}`.toLowerCase();
    cleanHaystackCache.set(asset, hay);
  }
  return hay;
}

export function getAssetSearchHaystack(asset: VaultAsset): string {
  let hay = searchHaystackCache.get(asset);
  if (hay === undefined) {
    hay = `${asset.displayName} ${asset.category} ${asset.sourceName} ${asset.tags.join(" ")} ${asset.internalPath}`.toLowerCase();
    searchHaystackCache.set(asset, hay);
  }
  return hay;
}

function hasAnyToken(tokens: Set<string>, candidates: Set<string>): boolean {
  for (const c of candidates) {
    if (tokens.has(c)) return true;
  }
  return false;
}

function tokSet(list: string[]): Set<string> {
  return new Set(list.map((s) => s.toLowerCase()));
}

// ---------------------------------------------------------------------------
// 3. Battlemap Scene Themes (Axis 2 — Cross-Cuts Props, Walls, Portals, Terrain, Paths)
// ---------------------------------------------------------------------------

export const BATTLEMAP_THEMES: BattlemapThemeDef[] = [
  {
    id: "tavern_shops",
    label: "Tavern, Bakery & Shops",
    shortLabel: "Tavern & Shops",
    accentHex: "#F59E0B",
    tokens: tokSet([
      "tavern", "inn", "pub", "speakeasy", "brewery", "bierhalle", "bar", "taproom",
      "bakery", "kitchen", "pantry", "bread", "cake", "pie", "pastry", "food", "drink",
      "ale", "wine", "vintner", "beer", "keg", "cookware", "skillet", "stove", "oven",
      "tableware", "plate", "bowl", "mug", "cheese", "market", "stall", "shop", "store",
      "tailor", "cobbler", "mannequin", "fabric", "dye_vat", "ice_cream", "sundae",
      "waffle", "parlor", "poker", "mash_tun", "moonshine", "boulevard_shops",
      "dining", "banquet", "counter", "display_case", "cash_register",
    ]),
  },
  {
    id: "home_parlor",
    label: "Home, Parlor & Living",
    shortLabel: "Home & Parlor",
    accentHex: "#F472B6",
    tokens: tokSet([
      "home", "bedroom", "bath", "bathroom", "mansion", "palace", "manor", "apartment",
      "messy_apartment", "hostel", "hostel_living", "dormitory", "shared_living",
      "crowded_family", "post_housing", "housing", "kitchenette", "living",
      "bed", "bunk", "crib", "nursery", "rug", "carpet", "cushion", "pillow", "quilt",
      "sofa", "couch", "divan", "wardrobe", "bathtub", "vanity", "dresser", "armchair",
      "tea", "music", "theater", "theatre", "stage", "festival", "chess", "harp", "piano",
      "gramophone", "laundry", "clothesline", "toys", "pram", "highchair", "tricycle",
      "renovation", "renovation_shops", "drop_cloth", "wallpaper", "toymaker", "puppet",
      "parquet", "mahogany", "velvet", "tapestry", "curtain", "plaster", "fireplace", "hearth",
    ]),
  },
  {
    id: "streets_city",
    label: "Streets, Parks & Transit",
    shortLabel: "Streets & City",
    accentHex: "#60A5FA",
    tokens: tokSet([
      "street", "streets", "district_streets", "city_streets", "city", "urban", "alley",
      "cobble", "cobblestone", "paving", "asphalt", "sidewalk", "crosswalk", "curb",
      "boulevard", "plaza", "square", "fountain", "park", "neighborhood_park", "playground",
      "swing", "sandbox", "picnic", "kiosk", "litfass", "streetlamp", "lamppost", "hydrant",
      "tram", "tram_rotunda", "streetcar", "aged_streetcar_line", "catenary", "train",
      "station", "depot", "facade", "tenement", "berlin", "gruenderzeit", "jugendstil",
      "cart", "wagon", "carriage", "bike", "bicycle", "signpost", "bunting", "playbill",
      "community_kid_theater", "iron_railing", "wrought", "hedge", "hedgerow", "garden",
    ]),
  },
  {
    id: "dungeon_fortress",
    label: "Dungeon, Gaol & Keep",
    shortLabel: "Dungeon & Keep",
    accentHex: "#A855F7",
    tokens: tokSet([
      "dungeon", "prison", "gaol", "cell", "inquisition", "castle", "fortress", "keep",
      "citadel", "watchtower", "garrison", "guard", "barracks", "battlement", "rampart",
      "armory", "weapon", "sword", "shield", "armor", "halberd", "spear", "crossbow",
      "trap", "shackles", "chains", "stocks", "cage", "interrogation", "barricade",
      "sandbag", "portcullis", "grate", "flagstone", "ashlar", "throne", "banner",
      "torch", "brazier", "skull", "bones", "skeleton", "faraday", "secret",
      "siege", "trebuchet", "catapult", "ballista", "gabion", "trench", "battlefield",
      "military", "war", "cannon", "arena", "lair", "dragon", "hoard", "boss",
      "tactical", "combat", "thieves", "pharaoh", "pyramid", "nordic", "viking",
    ]),
  },
  {
    id: "temple_crypt",
    label: "Temple, Crypt & Gothic",
    shortLabel: "Temple & Crypt",
    accentHex: "#C084FC",
    tokens: tokSet([
      "temple", "chapel", "cathedral", "sovereign", "sovereign_temple", "sanctuary", "church",
      "altar", "pew", "pulpit", "chalice", "censer", "statue", "gargoyle", "shrine", "ritual",
      "cult", "vigil", "stained_glass", "rose_window", "bell", "organ",
      "funeral", "graveyard", "cemetery", "coffin", "casket", "tombstone", "headstone",
      "grave", "crypt", "mausoleum", "sarcophagus", "ossuary", "urn", "wreath",
      "harvest_nightmare", "nightmare", "gothic", "scarecrow", "cornucopia", "cursed", "occult",
      "vampire", "necropolis", "confessional", "reliquary",
    ]),
  },
  {
    id: "caves_sewers",
    label: "Caves, Sewers & Cellars",
    shortLabel: "Caves & Sewers",
    accentHex: "#818CF8",
    tokens: tokSet([
      "cave", "cavern", "grotto", "underdark", "subterranean", "subterranean_caves",
      "mining", "mine", "ore", "pickaxe", "minecart", "stalagmite", "stalactite", "crystal",
      "shroom", "mushroom", "fungus", "fungi", "myconid", "drow", "mycelium", "spore",
      "tidepool", "sinkhole", "leyline", "basalt", "shale",
      "lava", "magma", "volcanic", "infernal", "obsidian", "sulfur", "brimstone", "chasm", "abyss", "cliff", "ledge", "fissure",
      "sewer", "sewers", "municipal_sewers", "sewers_alleys", "culvert", "sluice", "drain",
      "manhole", "cistern", "sludge", "rat", "basement", "cellar", "keller", "vault",
      "cryo_brine", "ice_block", "pump_gear",
    ]),
  },
  {
    id: "magipunk_workshop",
    label: "Magi-Punk, Forge & Craft",
    shortLabel: "Magi-Punk & Forge",
    accentHex: "#22D3EE",
    tokens: tokSet([
      "magipunk", "aether", "dynamo", "funicular", "hochbahn", "magirail", "clockwork",
      "machinery", "machine", "boiler", "turbine", "generator", "conduit", "pipe", "valve",
      "cable", "rail", "rails", "track", "bulkhead", "steel", "brass", "copper", "rivet",
      "blacksmith", "forge", "anvil", "workshop", "smithy", "locksmith", "tool", "tools",
      "ingot", "bellows", "furnace", "workbench", "lathe", "printing_press", "sewing",
      "blueprint", "gauge", "coil", "capacitor", "dynamite", "semaphore", "rangefinder",
      "dwarven", "dwarf", "foundry", "crucible", "mithril", "gears", "turntable",
    ]),
  },
  {
    id: "study_arcane",
    label: "Office, Study & Arcane",
    shortLabel: "Study & Arcane",
    accentHex: "#38BDF8",
    tokens: tokSet([
      "office", "study", "library", "bookshop", "bookshop_antiquariat", "antiquariat",
      "book", "books", "bookcase", "bookshelf", "bookbinder", "folio", "scroll", "grimoire",
      "post_office", "po_box", "mailbox", "mailbag", "letter", "envelope", "parcel",
      "bank", "ledger", "school", "classroom", "chalkboard", "courtroom", "gavel",
      "quill", "ink", "globe", "orrery", "telescope", "astrolabe", "lithograph", "portfolio",
      "doctor", "clinic", "medical", "surgical", "exam", "apothecary", "alchemy", "arcane",
      "magic", "potion", "vial", "flask", "alembic", "herb", "mortar", "microscope", "rune",
      "telegraph", "typewriter", "desk", "banker",
      "sovereign_college", "college", "academy", "ley", "owlery", "greenhouse", "dueling",
      "astral", "planar", "celestial", "spelljammer", "ethereal", "portal", "rift", "summoning", "scrying", "void",
    ]),
  },
  {
    id: "wilderness_farm",
    label: "Wilderness, Camp & Farm",
    shortLabel: "Wilderness & Farm",
    accentHex: "#34D399",
    tokens: tokSet([
      "wilderness", "forest", "woods", "woodland", "meadow", "grass", "dirt", "mud", "moss",
      "snow", "sand", "gravel", "swamp", "marsh", "bog", "bayou", "hag", "witch", "fey", "feywild", "sylvan", "elven", "outdoor", "nature", "flora",
      "arctic", "tundra", "glacier", "jungle", "tropical", "bamboo", "eastern", "zen", "sakura", "monastery", "desert", "bazaar", "adobe",
      "tree", "oak", "pine", "birch", "maple", "willow", "palm", "cypress", "spruce",
      "bush", "shrub", "fern", "flower", "ivy", "vine", "boulder", "rock", "stump", "log",
      "roots", "leaves", "camp", "campfire", "tent", "pavilion", "bedroll", "travel", "trail",
      "farm", "stable", "barn", "hay", "haystack", "saddle", "pumpkin", "wheelbarrow",
      "crop", "fence", "palisade", "log_cabin", "frontier", "embankment",
    ]),
  },
  {
    id: "water_docks",
    label: "Water, Docks & Bridges",
    shortLabel: "Water & Docks",
    accentHex: "#0EA5E9",
    tokens: tokSet([
      "water", "water_suite", "lake", "river", "creek", "stream", "pond", "ocean", "sea",
      "shore", "shoreline", "beach", "ripple", "foam", "wake", "caustics", "waterfall",
      "rapids", "lily", "lotus", "reeds", "cattail", "kelp", "koi", "trout", "pike", "fish",
      "swan", "duck", "turtle", "submerged", "lakebed", "ice", "frozen", "lagoon", "bayou",
      "pier", "dock", "docks", "jetty", "wharf", "piling", "buoy", "fishing", "seawall",
      "kayak", "canoe", "raft", "pontoon", "yacht", "rowboat", "bridge", "boardwalk",
      "walkway", "waterwheel", "flotsam",
    ]),
  },
  {
    id: "ships_airships",
    label: "Ships & Airships",
    shortLabel: "Ships & Airships",
    accentHex: "#0284C7",
    tokens: tokSet([
      "ship", "ships", "airship", "skyship", "shipbuilding", "shipyard", "drydock", "boat",
      "nautical", "maritime", "vessel", "galleon", "sloop", "frigate", "deck", "hull",
      "helm", "wheel", "mast", "sail", "rigging", "cannon", "gunport", "anchor", "mooring",
      "galley", "hammock", "propeller", "lifeboat", "figurehead", "capstan", "porthole",
      "cargo", "captain", "cabin", "plank", "gangplank",
    ]),
  },
  {
    id: "architecture_bases",
    label: "Architecture, Bases & FX",
    shortLabel: "Arch, Bases & FX",
    accentHex: "#D97706",
    tokens: tokSet([
      "bare", "modular", "furniture", "table", "chair", "bench", "stool", "shelf", "pedestal",
      "sideboard", "rack", "locker", "crate", "barrel", "cask", "sack", "basket", "chest",
      "trunk", "strongbox", "bucket", "storage",
      "stair", "stairs", "staircase", "spiral", "ladder", "trapdoor", "hatch", "lift",
      "balcony", "pillar", "column", "arch", "archway", "door", "window", "gate",
      "roof", "shingle", "slate", "thatch", "dormer", "gable", "ridge", "chimney",
      "skylight", "awning", "canopy", "gazebo", "dome", "mansard", "spire", "turret",
      "lighting", "lamp", "sconce", "chandelier", "lantern", "candelabra", "candle",
      "weathering", "grime", "overlay", "decal", "soot", "stain", "crack", "puddle",
      "cobweb", "rubble", "debris", "blood", "scorch", "medallion", "doormat", "screen",
    ]),
  },
];

export const BATTLEMAP_THEME_BY_ID = new Map(BATTLEMAP_THEMES.map((t) => [t.id, t]));

/** Deterministic folder-prefix map covering all 87 bundled prop folders cleanly. */
export const PROP_FOLDER_TO_THEMES: Record<string, BattlemapThemeId[]> = {
  "props/bakery": ["tavern_shops"],
  "props/kitchen": ["tavern_shops", "home_parlor"],
  "props/tavern_clutter": ["tavern_shops"],
  "props/market_tailor": ["tavern_shops"],
  "props/boulevard_shops": ["tavern_shops", "streets_city"],
  "props/ice_cream_train": ["tavern_shops", "magipunk_workshop"],
  "props/kiez_bierhalle_locksmith": ["tavern_shops", "magipunk_workshop"],
  "props/renovation_shops": ["tavern_shops", "home_parlor"],

  "props/bedroom_home": ["home_parlor"],
  "props/messy_apartment": ["home_parlor"],
  "props/hostel_living": ["home_parlor"],
  "props/crowded_family": ["home_parlor"],
  "props/post_housing": ["home_parlor"],
  "props/music_theater_tea": ["home_parlor"],
  "props/community_kid_theater": ["home_parlor", "streets_city"],

  "props/district_streets": ["streets_city"],
  "props/city_streets": ["streets_city"],
  "props/neighborhood_park": ["streets_city", "wilderness_farm"],
  "props/tram_rotunda": ["streets_city", "magipunk_workshop"],
  "props/aged_streetcar_line": ["streets_city", "magipunk_workshop"],
  "props/docks_streets": ["streets_city", "water_docks"],

  "props/armory_dungeon": ["dungeon_fortress"],
  "props/watchtower_garrison": ["dungeon_fortress"],

  "props/sovereign_temple": ["temple_crypt"],
  "props/temple_ritual": ["temple_crypt"],
  "props/funeral": ["temple_crypt"],
  "props/harvest_nightmare": ["temple_crypt"],

  "props/subterranean_caves": ["caves_sewers"],
  "props/mining_cavern": ["caves_sewers"],
  "props/sewers_alleys": ["caves_sewers"],
  "props/municipal_sewers": ["caves_sewers"],

  "props/blacksmith": ["magipunk_workshop"],

  "props/doctor_apothecary": ["study_arcane"],
  "props/post_office": ["study_arcane"],
  "props/library_alchemy": ["study_arcane"],
  "props/school_courtroom": ["study_arcane"],
  "props/bookshop_antiquariat": ["study_arcane"],
  "props/sovereign_college": ["study_arcane"],
  "props/city_ley_college": ["study_arcane", "streets_city"],

  "props/flora": ["wilderness_farm"],
  "props/rocks_nature": ["wilderness_farm"],
  "props/farm_stable": ["wilderness_farm"],
  "props/bramblebrook_farm": ["wilderness_farm"],
  "props/dryad_forest": ["wilderness_farm"],
  "props/sunspire_oasis": ["tavern_shops", "wilderness_farm"],
  "props/camp_travel": ["wilderness_farm"],
  "props/trees_deciduous": ["wilderness_farm"],
  "props/trees_biomes": ["wilderness_farm"],

  "props/water_ripples_foam": ["water_docks"],
  "props/water_flora_banks": ["water_docks"],
  "props/water_wildlife_submerged": ["water_docks"],
  "props/water_docks_fishing": ["water_docks"],
  "props/water_boats_craft": ["water_docks"],
  "props/water_yacht_luxury": ["water_docks"],
  "props/water_bridges_structures": ["water_docks"],
  "props/coralbreak_island": ["water_docks", "wilderness_farm"],

  "props/ship_helm_nav": ["ships_airships"],
  "props/skyship_engines": ["ships_airships", "magipunk_workshop"],
  "props/ship_masts_sails": ["ships_airships"],
  "props/ship_anchors_mooring": ["ships_airships"],
  "props/ship_weapons": ["ships_airships"],
  "props/ship_hatches_deck": ["ships_airships"],
  "props/ship_boats_oars": ["ships_airships", "water_docks"],
  "props/ship_captain_cabin": ["ships_airships"],
  "props/ship_crew_galley": ["ships_airships"],
  "props/shipyard_building": ["ships_airships"],
  "props/ship_cargo_hold": ["ships_airships"],
  "props/ship_ornaments_damage": ["ships_airships"],

  "props/bare_furniture": ["architecture_bases"],
  "props/stairs_architectural": ["architecture_bases"],
  "props/weathering_overlays": ["architecture_bases"],
  "props/harmony_lighting": ["architecture_bases"],
  "props/harmony_arch": ["architecture_bases"],

  "props/underdark_realms": ["caves_sewers"],
  "props/astral_planar": ["study_arcane"],
  "props/siege_warfare": ["dungeon_fortress"],
  "props/volcanic_infernal": ["caves_sewers"],
  "props/swamp_bog": ["wilderness_farm"],
  "props/dwarven_hold": ["magipunk_workshop"],
  "props/lairs_ruins": ["dungeon_fortress"],
  "props/gothic_castle": ["temple_crypt"],

  "props/arctic_nordic": ["wilderness_farm"],
  "props/pirate_jungle": ["water_docks"],
  "props/eastern_monastery": ["temple_crypt"],
  "props/feywild_glade": ["wilderness_farm"],
  "props/tavern_guild": ["tavern_shops"],
  "props/desert_tomb": ["temple_crypt"],
  "props/clockwork_alchemy": ["magipunk_workshop"],
  "props/tactical_fx": ["dungeon_fortress"],
};

function extractPropFolderKey(internalPath: string): string | null {
  const parts = internalPath.toLowerCase().split("/");
  if (parts.length >= 3 && parts[0] === "props") {
    return `${parts[0]}/${parts[1]}`;
  }
  return null;
}

export function getAssetBattlemapThemes(asset: VaultAsset): BattlemapThemeId[] {
  let cached = themesCache.get(asset);
  if (cached) return cached;

  if (isWorldModeAsset(asset)) {
    themesCache.set(asset, []);
    return [];
  }

  const folderKey = extractPropFolderKey(asset.internalPath);
  const tokens = getAssetTokenSet(asset);

  // 1. Authored prop folder wins deterministically (no keyword bleed!)
  if (folderKey && PROP_FOLDER_TO_THEMES[folderKey]) {
    const base = [...PROP_FOLDER_TO_THEMES[folderKey]];
    // For cross-cutting lighting & architectural sets, optionally attach 1 specific setting theme if explicitly tagged
    if (folderKey === "props/harmony_lighting" || folderKey === "props/harmony_arch") {
      for (let i = 0; i < BATTLEMAP_THEMES.length; i++) {
        const def = BATTLEMAP_THEMES[i];
        if (def.id === "architecture_bases") continue;
        if (hasAnyToken(tokens, def.tokens)) {
          base.push(def.id);
          if (base.length >= 2) break;
        }
      }
    }
    cached = base;
    themesCache.set(asset, cached);
    return cached;
  }

  // 2. Word-boundary token matching ranked by hit specificity (max 2 setting themes to avoid clutter)
  const scoredHits: Array<{ id: BattlemapThemeId; count: number }> = [];
  for (let i = 0; i < BATTLEMAP_THEMES.length; i++) {
    const def = BATTLEMAP_THEMES[i];
    if (def.id === "architecture_bases") continue;
    let count = 0;
    for (const c of def.tokens) {
      if (tokens.has(c)) count++;
    }
    if (count > 0) {
      scoredHits.push({ id: def.id, count });
    }
  }
  scoredHits.sort((a, b) => b.count - a.count);
  const hits: BattlemapThemeId[] = scoredHits.slice(0, 2).map((h) => h.id);

  // Only include architecture_bases if explicitly structural/modular OR as clean zero-orphan fallback
  const archDef = BATTLEMAP_THEME_BY_ID.get("architecture_bases")!;
  if (hits.length === 0 || hasAnyToken(tokens, archDef.tokens)) {
    if (
      hits.length === 0 ||
      asset.internalPath.includes("/modular/") ||
      tokens.has("bare") ||
      tokens.has("roof") ||
      tokens.has("stair") ||
      tokens.has("stairs")
    ) {
      hits.push("architecture_bases");
    }
  }
  if (hits.length === 0) {
    hits.push("architecture_bases");
  }

  cached = hits;
  themesCache.set(asset, cached);
  return cached;
}

export function matchesBattlemapTheme(asset: VaultAsset, themeId: BattlemapThemeId): boolean {
  return getAssetBattlemapThemes(asset).includes(themeId);
}

// ---------------------------------------------------------------------------
// 4. World Atlas Region Biomes (Axis 2 for World Mode)
// ---------------------------------------------------------------------------

export const WORLD_BIOMES: WorldBiomeDef[] = [
  {
    id: "temperate_forest",
    label: "Temperate & Forest",
    shortLabel: "Temperate",
    accentHex: "#34D399",
    setTags: tokSet(["set_pine", "set_oak", "set_autumn", "set_hills", "set_medieval_towns", "set_city_wards", "set_city_monuments", "set_dwarven_infra", "set_eastern_realms"]),
    tokens: tokSet([
      "forest", "woodland", "pine", "oak", "birch", "maple", "meadow", "grassland", "grass", "plains",
      "temperate", "green", "autumn", "sakura", "village", "medieval", "farm", "rolling",
      "hill", "hills", "valley", "mill", "pasture", "river", "city", "ward", "guildhall", "cathedral", "aqueduct", "dwarven", "bridge", "viaduct", "eastern", "pagoda", "torii", "monastery", "bamboo",
    ]),
  },
  {
    id: "snow_alpine",
    label: "Snow & Alpine",
    shortLabel: "Snow & Alpine",
    accentHex: "#7DD3FC",
    setTags: tokSet(["set_alpine_peaks", "set_snow_trees", "set_dwarven_infra", "set_nordic_realms"]),
    tokens: tokSet([
      "snow", "alpine", "winter", "ice", "frozen", "glacier", "glacial", "taiga", "nordic", "viking", "fjord", "tundra",
      "frost", "peak", "peaks", "snowy", "arctic", "cold", "blizzard", "aurora",
    ]),
  },
  {
    id: "desert_arid",
    label: "Desert & Arid",
    shortLabel: "Desert & Arid",
    accentHex: "#F59E0B",
    setTags: tokSet(["set_desert_dunes", "set_desert_flora", "set_jungle_realms"]),
    tokens: tokSet([
      "desert", "dune", "dunes", "mesa", "canyon", "oasis", "arid", "sand", "sandstorm", "savanna", "steppe", "scrub",
      "egypt", "arabian", "badlands", "pyramid", "sphinx", "cactus", "sun", "adobe", "ziggurat", "colossus", "sultanate", "kasbah", "caravanserai",
    ]),
  },
  {
    id: "volcanic_dark",
    label: "Volcanic & Dark",
    shortLabel: "Volcanic & Dark",
    accentHex: "#F87171",
    setTags: tokSet(["set_volcanic", "set_rocky_peaks", "set_dark_forts", "set_underdark_realms", "set_dungeon_entrances", "set_beasts"]),
    tokens: tokSet([
      "volcano", "volcanic", "lava", "magma", "ash", "dark", "shadow", "obsidian", "dread",
      "crypt", "ruin", "ruins", "skull", "fortress", "citadel", "evil", "blight", "crag",
      "crags", "mine", "cave", "dungeon", "chasm", "dragon", "beast", "monster", "titan", "behemoth",
      "underdark", "drow", "duergar", "infernal", "gothic", "vampire", "barrow",
    ]),
  },
  {
    id: "coastal_maritime",
    label: "Coastal & Maritime",
    shortLabel: "Maritime",
    accentHex: "#38BDF8",
    setTags: tokSet(["set_tropical", "set_cliffs", "set_ships", "set_sea_hazards", "set_jungle_realms", "set_terrain_features"]),
    tokens: tokSet([
      "tropical", "jungle", "palm", "island", "coast", "coastal", "ship", "ships", "sea",
      "ocean", "harbor", "port", "kraken", "serpent", "nautical", "maritime", "whale",
      "lighthouse", "coral", "atoll", "cliff", "cliffs", "falls", "waterfall", "pirate",
      "canal", "dock", "shipyard", "drydock", "ferry", "hurricane", "waterspout", "cenote", "mayan", "geyser",
    ]),
  },
  {
    id: "fey_arcane",
    label: "Fey, Arcane & Sky",
    shortLabel: "Fey & Arcane",
    accentHex: "#C084FC",
    setTags: tokSet(["set_fey_flora", "set_deadwood", "set_fantasy_cities", "set_world_cities", "set_clouds", "set_underdark_flora", "set_magical_storms", "set_sky_realms", "set_compasses", "set_banners", "set_heraldry"]),
    tokens: tokSet([
      "fey", "swamp", "marsh", "bog", "deadwood", "mushroom", "fungi", "myconid", "elven", "elf", "wizard",
      "arcane", "crystal", "mystic", "cloud", "clouds", "sky", "floating", "ancient",
      "storm", "maelstrom", "rift", "planar", "astral", "celestial", "comet", "eclipse", "leyline", "moonwell", "hag",
      "monolith", "stonehenge", "pagoda", "eastern", "jade", "temple", "spire", "citadel", "airship", "skyship", "compass", "heraldry", "cartouche", "crest",
      "star", "celestial", "magic",
    ]),
  },
];

export const WORLD_BIOME_BY_ID = new Map(WORLD_BIOMES.map((b) => [b.id, b]));

export function getAssetWorldBiomes(asset: VaultAsset): WorldBiomeId[] {
  let cached = worldBiomesCache.get(asset);
  if (cached) return cached;

  if (!isWorldModeAsset(asset)) {
    worldBiomesCache.set(asset, []);
    return [];
  }

  const tokens = getAssetTokenSet(asset);
  const hits: WorldBiomeId[] = [];
  for (let i = 0; i < WORLD_BIOMES.length; i++) {
    const def = WORLD_BIOMES[i];
    if (hasAnyToken(tokens, def.setTags) || hasAnyToken(tokens, def.tokens)) {
      hits.push(def.id);
    }
  }
  cached = hits;
  worldBiomesCache.set(asset, cached);
  return cached;
}

export function matchesWorldBiome(asset: VaultAsset, biomeId: WorldBiomeId): boolean {
  return getAssetWorldBiomes(asset).includes(biomeId);
}

export function matchesWorldScale(asset: VaultAsset, scale: WorldScaleFilter): boolean {
  if (scale === "all") return true;
  const isHero = asset.tags.includes("hero") || asset.internalPath.includes("/hero_") || asset.internalPath.includes("hero_");
  const isCluster = asset.tags.includes("cluster") || asset.displayName.toLowerCase().includes("cluster") || asset.displayName.toLowerCase().includes("range");
  if (scale === "hero") return isHero;
  if (scale === "cluster") return isCluster;
  return !isHero && !isCluster;
}

// ---------------------------------------------------------------------------
// 5. Orthogonal Category Facets (Word-Boundary Safe!)
// ---------------------------------------------------------------------------

const OBJECT_FURNITURE_TOKENS = tokSet([
  "bare", "table", "desk", "counter", "bench", "stool", "chair", "armchair", "shelf",
  "bookshelf", "bookcase", "pedestal", "sideboard", "worktable", "workbench", "sofa",
  "couch", "divan", "booth", "podium", "bed", "bunk", "crib", "wardrobe", "cabinet",
  "pew", "throne", "altar", "bar", "display_case",
]);

const OBJECT_LIGHTING_TOKENS = tokSet([
  "harmony_lighting", "lighting", "lamp", "sconce", "chandelier", "brazier", "lantern",
  "candelabra", "candle", "torch", "hearth", "campfire", "firepit", "streetlamp",
  "searchlight", "footlight", "spotlight", "pendant", "torchiere", "fireplace",
]);

const OBJECT_WEATHERING_TOKENS = tokSet([
  "weathering_overlays", "weathering", "grime", "overlay", "decal", "soot", "cinder",
  "grease", "mud", "silt", "seepage", "mildew", "rust", "patina", "verdigris", "scuff",
  "stain", "splatter", "scorch", "crack", "fissure", "puddle", "cobweb", "rubble",
  "debris", "blood",
]);

const OBJECT_CLUTTER_TOKENS = tokSet([
  "clutter", "decal", "crate", "barrel", "cask", "keg", "sack", "basket", "chest",
  "trunk", "bucket", "bottle", "bottles", "mug", "plate", "bowl", "book", "scroll",
  "potion", "vial", "candle", "food", "bread", "cake", "pie", "tool", "tools", "papers",
  "letter", "parcel", "toys",
]);

const OBJECT_STAIRS_ROOFS_TOKENS = tokSet([
  "stairs", "stair", "staircase", "spiral", "ladder", "trapdoor", "hatch", "lift",
  "bridge", "viaduct", "balcony", "roof", "chimney", "skylight", "awning", "canopy",
  "gazebo", "dome", "spire", "turret",
]);

export const CATEGORY_FACETS: Partial<Record<AssetCategory, CategoryFacetDef[]>> = {
  object: [
    {
      id: "hero",
      label: "Hero Pieces",
      match: (a, tokens, hay) =>
        tokens.has("hero") || hay.includes("/hero/") || a.widthPx * a.heightPx >= 260 * 260,
    },
    {
      id: "furniture",
      label: "Furniture & Bases",
      match: (_a, tokens, hay) =>
        hay.includes("bare_furniture") || hasAnyToken(tokens, OBJECT_FURNITURE_TOKENS),
    },
    {
      id: "lighting",
      label: "Lighting & Fire",
      match: (_a, tokens, hay) =>
        hay.includes("harmony_lighting") || hay.includes("lgt_") || hasAnyToken(tokens, OBJECT_LIGHTING_TOKENS),
    },
    {
      id: "clutter",
      label: "Clutter & Storage",
      match: (a, tokens, hay) =>
        tokens.has("clutter") ||
        hay.includes("dec_") ||
        a.widthPx * a.heightPx <= 150 * 150 ||
        hasAnyToken(tokens, OBJECT_CLUTTER_TOKENS),
    },
    {
      id: "weathering",
      label: "Weathering & Grime",
      match: (_a, tokens, hay) =>
        hay.includes("weathering_overlays") || hay.includes("wth_") || hasAnyToken(tokens, OBJECT_WEATHERING_TOKENS),
    },
    {
      id: "stairs_roofs",
      label: "Stairs & Roofs",
      match: (_a, tokens, hay) =>
        hay.includes("stairs_architectural") || hasAnyToken(tokens, OBJECT_STAIRS_ROOFS_TOKENS),
    },
    {
      id: "modular",
      label: "Modular Splits",
      match: (_a, tokens, hay) =>
        tokens.has("modular") || hay.includes("/modular/") || hay.includes("_bare_"),
    },
    {
      id: "colorable",
      label: "Colorable",
      match: (a) => isNativeColorableAsset(a),
    },
    {
      id: "harmony",
      label: "Studio Harmony",
      match: (a, tokens, hay) =>
        tokens.has("harmony") ||
        tokens.has("ttrpg_500") ||
        tokens.has("ttrpg_500_w2") ||
        hay.includes("harmony_") ||
        hay.includes("subterranean_caves") ||
        hay.includes("stairs_architectural") ||
        hay.includes("weathering_overlays") ||
        hay.includes("sovereign_temple") ||
        hay.includes("sovereign_college") ||
        hay.includes("city_ley_college") ||
        hay.includes("bramblebrook_farm") ||
        hay.includes("dryad_forest") ||
        hay.includes("sunspire_oasis") ||
        hay.includes("harvest_nightmare") ||
        hay.includes("boulevard_shops") ||
        hay.includes("watchtower_garrison") ||
        hay.includes("district_streets") ||
        hay.includes("municipal_sewers") ||
        hay.includes("kiez_bierhalle_locksmith") ||
        hay.includes("aged_streetcar_line") ||
        hay.includes("community_kid_theater") ||
        hay.includes("crowded_family") ||
        hay.includes("hostel_living") ||
        hay.includes("post_housing") ||
        hay.includes("tram_rotunda") ||
        hay.includes("bookshop_antiquariat") ||
        hay.includes("renovation_shops") ||
        hay.includes("ice_cream_train") ||
        hay.includes("messy_apartment") ||
        hay.includes("neighborhood_park") ||
        a.tags.includes("harmony"),
    },
  ],
  portal: [
    {
      id: "doors",
      label: "Doors",
      match: (_a, tokens) => tokens.has("door") && !tokens.has("trapdoor") && !tokens.has("secret"),
    },
    {
      id: "windows",
      label: "Windows",
      match: (_a, tokens, hay) => tokens.has("window") || hay.includes("win_"),
    },
    {
      id: "gates",
      label: "Gates & Bars",
      match: (_a, tokens) => tokens.has("gate") || tokens.has("grate") || tokens.has("portcullis") || tokens.has("bars"),
    },
    {
      id: "secret",
      label: "Secret Doors",
      match: (_a, tokens) => tokens.has("secret") || tokens.has("pivot"),
    },
    {
      id: "hatches",
      label: "Hatches & Trapdoors",
      match: (_a, tokens) => tokens.has("hatch") || tokens.has("trapdoor"),
    },
    {
      id: "arches",
      label: "Archways & Curtains",
      match: (_a, tokens) =>
        tokens.has("arch") ||
        tokens.has("archway") ||
        tokens.has("curtain") ||
        tokens.has("portiere") ||
        tokens.has("drape"),
    },
    { id: "colorable", label: "Colorable", match: (a) => isNativeColorableAsset(a) },
  ],
  wall: [
    {
      id: "stone",
      label: "Stone & Crypt",
      match: (_a, tokens) =>
        hasAnyToken(
          tokens,
          tokSet([
            "stone", "crypt", "castle", "marble", "dungeon", "ashlar", "limestone", "sandstone",
            "obsidian", "basalt", "granite", "ice", "glacial", "bone", "coral", "glass", "crystal",
          ]),
        ),
    },
    {
      id: "brick",
      label: "Brick & Interior",
      match: (_a, tokens) =>
        hasAnyToken(
          tokens,
          tokSet([
            "brick", "cellar", "berlin", "tenement", "plaster", "stucco",
            "wallpaper", "damask", "lacquer", "adobe", "mudbrick", "tile", "ceramic",
          ]),
        ),
    },
    {
      id: "wood",
      label: "Wood & Timber",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["wood", "timber", "log", "plank", "tudor", "mahogany", "palisade", "bamboo", "shoji"])),
    },
    {
      id: "fence",
      label: "Fences & Barricades",
      match: (_a, tokens) =>
        hasAnyToken(
          tokens,
          tokSet(["fence", "bars", "railing", "iron", "wrought", "gate", "balustrade", "barricade", "sandbag", "trench"]),
        ),
    },
    {
      id: "magipunk",
      label: "Magi-Punk & Tech",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["aether", "bulkhead", "brass", "steel", "copper", "magipunk", "pipe"])),
    },
    {
      id: "cave",
      label: "Caves & Hedges",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["cave", "cavern", "hedge", "hedgerow", "moss", "rock", "cliff", "vine", "fey", "root", "fungal", "mushroom"])),
    },
    { id: "colorable", label: "Colorable", match: (a) => isNativeColorableAsset(a) },
  ],
  terrain: [
    {
      id: "wood",
      label: "Wood, Carpets & Mats",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["wood", "plank", "parquet", "deck", "oak", "timber", "floorboard", "tatami", "bamboo", "carpet", "rug", "straw"])),
    },
    {
      id: "stone",
      label: "Stone & Metal",
      match: (_a, tokens) =>
        hasAnyToken(
          tokens,
          tokSet([
            "stone", "flagstone", "dungeon", "crypt", "tile", "marble", "cave", "basalt", "shale", "slate",
            "sandstone", "obsidian", "mosaic", "terrazzo", "limestone", "granite", "concrete",
            "metal", "brass", "copper", "iron", "steel", "grating", "aether", "astral", "hoard", "blueprint",
          ]),
        ),
    },
    {
      id: "street",
      label: "Streets & Cobble",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["cobble", "cobblestone", "street", "paving", "asphalt", "brick", "gravel", "plaza", "travertine", "chasm"])),
    },
    {
      id: "nature",
      label: "Grass, Dirt & Snow",
      match: (_a, tokens) =>
        hasAnyToken(
          tokens,
          tokSet([
            "grass", "dirt", "moss", "snow", "sand", "mud", "forest", "meadow", "clay",
            "desert", "steppe", "turf", "clover", "soil", "earth", "fungal", "mycelium", "ash", "volcanic", "wheat", "field",
          ]),
        ),
    },
    {
      id: "water",
      label: "Water & Ice",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["water", "pond", "ice", "swamp", "lava", "creek", "lagoon", "ocean", "magma", "canal", "bog"])),
    },
    {
      id: "roof",
      label: "Roof Textures",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["roof", "shingle", "slate", "thatch"])),
    },
    {
      id: "world_texture",
      label: "World Atlas Paper",
      match: (a, tokens, hay) =>
        tokens.has("world_texture") || hay.includes("world-atlas/") || tokens.has("parchment") || tokens.has("linen") || isWorldModeAsset(a),
    },
  ],
  path: [
    {
      id: "street",
      label: "Streets, Trim & Borders",
      match: (_a, tokens) =>
        hasAnyToken(
          tokens,
          tokSet([
            "road", "street", "cobble", "brick", "paving", "carpet", "runner", "rug",
            "sidewalk", "curb", "border", "trim", "inlay", "mosaic", "footpath", "trail",
            "sandstone", "snow", "dirt", "ruts", "mud", "wagon", "stone",
          ]),
        ),
    },
    {
      id: "rails",
      label: "Rails, Tubes & Wards",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["rail", "rails", "track", "conduit", "pipe", "cable", "tram", "aether", "tube", "pneumatic", "ward", "arcane"])),
    },
    {
      id: "cliff",
      label: "Cliffs & Trenches",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["cliff", "embankment", "crack", "ridge", "ledge", "chasm", "fissure", "trench", "sewer", "drainage"])),
    },
    {
      id: "water",
      label: "Water & Streams",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["water", "shore", "river", "foam", "wake", "pier", "dock", "canal", "stream", "blood", "lava", "magma"])),
    },
    {
      id: "stairs",
      label: "Stairs & Bridges",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["stair", "stairs", "bridge", "walkway", "boardwalk", "catwalk", "keel", "deck", "plank"])),
    },
    {
      id: "nature",
      label: "Vines & Foliage",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["vine", "ivy", "hedge", "flower", "moss", "tree", "root", "garden", "grass", "forest"])),
    },
    {
      id: "chains",
      label: "Ropes, Chains & Lights",
      match: (_a, tokens) =>
        hasAnyToken(tokens, tokSet(["rope", "chain", "chains", "fence", "laundry", "wire", "lights", "lantern", "string", "banner", "garland", "bunting"])),
    },
  ],
};

export function matchesCategoryFacet(
  asset: VaultAsset,
  category: AssetCategory,
  facetId: string | null,
): boolean {
  if (!facetId) return true;
  const list = CATEGORY_FACETS[category];
  if (!list) return true;
  const def = list.find((f) => f.id === facetId);
  if (!def) return true;
  return def.match(asset, getAssetTokenSet(asset), getAssetCleanHaystack(asset));
}

// ---------------------------------------------------------------------------
// 6. Smart TTRPG Search Engine (Synonyms + -Exclude + Phrases + Cross-Category Jump)
// ---------------------------------------------------------------------------

const VAULT_SYNONYM_GROUPS: string[][] = [
  ["couch", "sofa", "divan", "settee", "loveseat"],
  ["chair", "stool", "armchair", "seat", "bench", "pew"],
  ["table", "desk", "worktable", "workbench", "counter", "sideboard"],
  ["pub", "tavern", "inn", "bar", "taproom", "speakeasy", "bierhalle"],
  ["ale", "beer", "wine", "drink", "mug", "tankard", "keg", "cask"],
  ["lamp", "lantern", "torch", "sconce", "chandelier", "brazier", "candelabra", "candle", "light"],
  ["fire", "flame", "hearth", "fireplace", "campfire", "firepit", "brazier"],
  ["grave", "graveyard", "cemetery", "crypt", "tomb", "tombstone", "headstone", "coffin", "mausoleum"],
  ["church", "temple", "chapel", "cathedral", "shrine", "sanctuary", "altar"],
  ["jail", "gaol", "prison", "cell", "dungeon", "shackles", "cage"],
  ["castle", "fortress", "keep", "citadel", "stronghold", "tower", "watchtower"],
  ["woods", "forest", "tree", "trees", "pine", "oak", "birch", "maple", "willow"],
  ["bush", "shrub", "hedge", "hedgerow", "fern", "foliage", "plant"],
  ["rock", "boulder", "stone", "cliff", "crag", "pebble"],
  ["cave", "cavern", "grotto", "underdark", "tunnel", "mine"],
  ["sewer", "drain", "culvert", "cistern", "sluice", "manhole"],
  ["road", "street", "alley", "cobble", "cobblestone", "path", "trail", "lane"],
  ["rug", "carpet", "runner", "mat", "doormat"],
  ["bed", "bunk", "cot", "crib", "mattress"],
  ["box", "crate", "chest", "trunk", "barrel", "sack", "cargo", "storage"],
  ["boat", "ship", "galleon", "sloop", "yacht", "skiff", "rowboat", "canoe", "kayak", "raft"],
  ["airship", "skyship", "zeppelin", "dirigible", "propeller"],
  ["dock", "pier", "jetty", "wharf", "harbor", "port"],
  ["stair", "stairs", "staircase", "steps", "ladder"],
  ["door", "gate", "portal", "archway", "portcullis", "hatch", "trapdoor"],
  ["window", "casement", "stained", "skylight", "porthole"],
  ["magic", "arcane", "wizard", "mage", "alchemy", "potion", "rune", "grimoire", "scroll"],
  ["doctor", "clinic", "hospital", "medical", "apothecary", "healer"],
  ["smith", "blacksmith", "forge", "anvil", "foundry", "workshop"],
  ["book", "books", "library", "bookcase", "bookshelf", "bookshop", "folio", "tome"],
  ["town", "village", "city", "hamlet", "settlement", "capital"],
  ["mountain", "mountains", "peak", "peaks", "alpine", "volcano", "hill", "hills"],
  ["desert", "dune", "dunes", "mesa", "oasis", "sand", "arid"],
  ["snow", "winter", "ice", "frozen", "frost", "tundra", "glacier"],
  ["swamp", "marsh", "bog", "bayou", "deadwood"],
  ["monster", "beast", "kraken", "serpent", "dragon", "sea_monster"],
  ["compass", "windrose", "rose", "banner", "scroll", "cartouche", "heraldry"],
  ["grime", "dirt", "stain", "blood", "mud", "moss", "cobweb", "debris", "rubble", "crack"],
  ["train", "tram", "streetcar", "rail", "rails", "funicular", "track"],
  ["wall", "fence", "railing", "palisade", "bulkhead", "hedge"],
  ["floor", "ground", "terrain", "parquet", "flagstone", "tile"],
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of VAULT_SYNONYM_GROUPS) {
  for (const term of group) {
    const existing = SYNONYM_LOOKUP.get(term) ?? [];
    for (const peer of group) {
      if (peer !== term && !existing.includes(peer)) existing.push(peer);
    }
    SYNONYM_LOOKUP.set(term, existing);
  }
}

export function getSynonymsForToken(token: string): string[] {
  return SYNONYM_LOOKUP.get(token) ?? [];
}

export function parseVaultQuery(rawInput: string): ParsedVaultQuery {
  const raw = rawInput.trim().toLowerCase();
  if (!raw) {
    return { raw: "", includeTokens: [], excludeTokens: [], phrases: [], hasQuery: false };
  }

  const phrases: string[] = [];
  const stripped = raw.replace(/"([^"]+)"/g, (_m, inner: string) => {
    const clean = inner.trim();
    if (clean) phrases.push(clean);
    return " ";
  });

  const includeTokens: string[] = [];
  const excludeTokens: string[] = [];

  for (const part of stripped.split(/\s+/)) {
    if (!part) continue;
    if (part.startsWith("-") && part.length > 1) {
      const ex = part.slice(1).replace(/^#/, "");
      if (ex) excludeTokens.push(ex);
    } else {
      const inc = part.replace(/^#/, "");
      if (inc) includeTokens.push(inc);
    }
  }

  return {
    raw,
    includeTokens,
    excludeTokens,
    phrases,
    hasQuery: includeTokens.length > 0 || excludeTokens.length > 0 || phrases.length > 0,
  };
}

export function matchesVaultQuery(asset: VaultAsset, parsed: ParsedVaultQuery): boolean {
  if (!parsed.hasQuery) return true;
  const hay = getAssetSearchHaystack(asset);
  const tokens = getAssetTokenSet(asset);

  // 1. Exclusions (-term) must NOT match token or haystack
  for (let i = 0; i < parsed.excludeTokens.length; i++) {
    const ex = parsed.excludeTokens[i];
    if (tokens.has(ex) || hay.includes(ex)) return false;
  }

  // 2. Quoted phrases must match literally
  for (let i = 0; i < parsed.phrases.length; i++) {
    if (!hay.includes(parsed.phrases[i])) return false;
  }

  // 3. Each include token matches directly OR via TTRPG synonym expansion
  for (let i = 0; i < parsed.includeTokens.length; i++) {
    const tok = parsed.includeTokens[i];
    if (hay.includes(tok)) continue;
    const syns = SYNONYM_LOOKUP.get(tok);
    if (!syns || !syns.some((syn) => tokens.has(syn) || hay.includes(syn))) {
      return false;
    }
  }

  return true;
}

export function scoreVaultQueryMatch(
  asset: VaultAsset,
  parsed: ParsedVaultQuery,
  harmonyPriority: number,
): number {
  const name = asset.displayName.toLowerCase();
  const tokens = getAssetTokenSet(asset);
  let score = 0;

  if (parsed.raw && name === parsed.raw) score += 140;
  else if (parsed.raw && name.startsWith(parsed.raw)) score += 90;
  else if (parsed.raw && name.includes(parsed.raw)) score += 55;

  for (let i = 0; i < parsed.includeTokens.length; i++) {
    const tok = parsed.includeTokens[i];
    if (name === tok) score += 50;
    else if (name.startsWith(tok)) score += 34;
    else if (name.includes(` ${tok}`)) score += 26;
    else if (name.includes(tok)) score += 18;
    else if (tokens.has(tok)) score += 14;
    else {
      // Matched via synonym — intentionally scored lower than direct matches
      const syns = SYNONYM_LOOKUP.get(tok);
      if (syns && syns.some((s) => name.includes(s))) score += 9;
      else score += 4;
    }
  }

  for (let i = 0; i < parsed.phrases.length; i++) {
    if (name.includes(parsed.phrases[i])) score += 45;
  }

  if (asset.isFavorite) score += 8;
  score += harmonyPriority * 2;
  return score;
}

// ---------------------------------------------------------------------------
// 7. Sticky Section Grouping (`groupVaultAssets`)
// ---------------------------------------------------------------------------

const WORLD_SPECIES_LABEL = new Map<string, string>();
for (const list of Object.values(WORLD_GROUP_SPECIES)) {
  for (const sp of list) {
    WORLD_SPECIES_LABEL.set(sp.id, sp.label);
  }
}

const WORLD_GROUP_LABELS: Record<WorldAssetGroup, string> = {
  mountains: "Mountains & Hills",
  trees: "Forests & Trees",
  settlements: "Cities & Castles",
  landmarks: "Ruins & POIs",
  maritime: "Ships & Sea Monsters",
  cartography: "Compasses & Banners",
  textures: "Atlas Paper & Ocean",
};

const PROP_FOLDER_LABELS: Record<string, string> = {
  "props/tactical_fx": "Tactical FX",
  "props/kiez_bierhalle_locksmith": "Bierhalle & Locksmith",
  "props/music_theater_tea": "Music, Theater & Tea",
  "props/water_ripples_foam": "Water Ripples & Foam",
  "props/water_flora_banks": "Water Flora & Banks",
  "props/water_wildlife_submerged": "Water Wildlife & Submerged",
  "props/water_docks_fishing": "Water Docks & Fishing",
  "props/water_boats_craft": "Boats & Watercraft",
  "props/water_yacht_luxury": "Luxury Yacht & Marina",
  "props/water_bridges_structures": "Bridges & Water Structures",
  "props/ship_helm_nav": "Ship Helm & Navigation",
  "props/ship_masts_sails": "Ship Masts & Sails",
  "props/ship_anchors_mooring": "Anchors & Mooring",
  "props/ship_hatches_deck": "Deck Hatches & Fittings",
  "props/ship_boats_oars": "Ship Boats & Oars",
  "props/ship_captain_cabin": "Captain's Cabin",
  "props/ship_crew_galley": "Crew Galley & Quarters",
  "props/ship_ornaments_damage": "Ship Ornaments & Damage",
  "props/doctor_apothecary": "Doctor & Apothecary",
  "props/market_tailor": "Market & Tailor",
  "props/bedroom_home": "Bedroom & Home",
  "props/library_alchemy": "Library & Alchemy",
  "props/armory_dungeon": "Armory & Dungeon",
  "props/docks_streets": "Docks & Streets",
  "props/temple_ritual": "Temple & Ritual",
  "props/farm_stable": "Farm & Stable",
  "props/camp_travel": "Camp & Travel",
  "props/mining_cavern": "Mining & Cavern",
  "props/school_courtroom": "School & Courtroom",
  "props/sewers_alleys": "Sewers & Alleys",
  "props/rocks_nature": "Rocks & Nature",
  "props/trees_deciduous": "Deciduous Trees",
  "props/trees_biomes": "Biome Trees",
  "props/bookshop_antiquariat": "Bookshop & Antiquariat",
  "props/clockwork_alchemy": "Clockwork & Alchemy",
  "props/astral_planar": "Astral & Planar",
  "props/volcanic_infernal": "Volcanic & Infernal",
  "props/swamp_bog": "Swamp & Bog",
  "props/lairs_ruins": "Lairs & Ruins",
  "props/arctic_nordic": "Arctic & Nordic",
  "props/pirate_jungle": "Pirate & Jungle",
  "props/tavern_guild": "Tavern & Guild",
  "props/harmony_arch": "Architecture & Facades",
  "props/harmony_lighting": "Studio Lighting",
  "props/stairs_architectural": "Architectural Stairs",
  "props/city_ley_college": "City Ley College Quarter",
  "props/coralbreak_island": "Coralbreak Island & Beach",
};

function prettifyFolderSegment(seg: string): string {
  const lower = seg.toLowerCase();
  if (PROP_FOLDER_LABELS[lower]) return PROP_FOLDER_LABELS[lower];
  return seg
    .replace(/^(props|objects|walls|portals|terrain|paths)\//i, "")
    .replace(/^harmony_/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\b(Fx|Ttrpg|Po|Wc)\b/g, (m) => m.toUpperCase());
}

export function groupVaultAssets(
  assets: VaultAsset[],
  groupBy: VaultGroupByMode,
  opts: {
    docMode: MapMode;
    activeThemeId: BattlemapThemeId | null;
    formatSourceLabel: (name: string) => string;
  },
): VaultAssetGroupSection[] {
  if (groupBy === "none" || assets.length === 0) return [];

  const buckets = new Map<string, VaultAssetGroupSection>();
  const add = (id: string, label: string, asset: VaultAsset, accentHex?: string) => {
    let sec = buckets.get(id);
    if (!sec) {
      sec = { id, label, accentHex, assets: [] };
      buckets.set(id, sec);
    }
    sec.assets.push(asset);
  };

  for (let i = 0; i < assets.length; i++) {
    const a = assets[i];
    if (groupBy === "pack") {
      const label = opts.formatSourceLabel(a.sourceName);
      add(a.sourceId, label, a);
      continue;
    }

    if (groupBy === "style") {
      if (isWorldModeAsset(a)) {
        if (a.category === "terrain") {
          add("world-paper", "Atlas Paper & Ocean", a, "#38BDF8");
        } else if (a.drawMode === "normal") {
          add("style-normal", "Full Color", a, "#E5A93C");
        } else if (a.drawMode === "sample_color") {
          add("style-sample", "Paintable (Biome)", a, "#34D399");
        } else if (a.drawMode === "tint") {
          add("style-tint", "Engraved Ink", a, "#94A3B8");
        } else {
          add("style-rgb", "Custom RGB", a, "#C084FC");
        }
      } else {
        if (isNativeColorableAsset(a)) {
          add("style-colorable", "Colorable / Recolor Ready", a, "#C084FC");
        } else if (a.tags.includes("harmony") || a.id.includes("harmony")) {
          add("style-harmony", "Studio Harmony", a, "#E5A93C");
        } else if (a.tags.includes("modular") || a.internalPath.includes("/modular/")) {
          add("style-modular", "Modular Splits", a, "#38BDF8");
        } else if (a.sourceKind !== "dcpack") {
          add("style-external", "External / Imported Packs", a, "#34D399");
        } else {
          add("style-classic", "Classic Studio Art", a, "#94A3B8");
        }
      }
      continue;
    }

    // groupBy === "scene"
    if (isWorldModeAsset(a)) {
      const setTag = a.tags.find((t) => t.startsWith("set_"));
      if (setTag) {
        const label = WORLD_SPECIES_LABEL.get(setTag) ?? prettifyFolderSegment(setTag.replace(/^set_/, ""));
        add(setTag, label, a, "#38BDF8");
      } else if (a.worldGroup) {
        add(`wg-${a.worldGroup}`, WORLD_GROUP_LABELS[a.worldGroup] ?? a.worldGroup, a, "#E5A93C");
      } else {
        add("wg-other", "World Symbols", a);
      }
    } else if (opts.activeThemeId) {
      // Inside a specific Battlemap Theme: sub-group cleanly by authored folder / set!
      const folder = extractPropFolderKey(a.internalPath);
      if (folder) {
        add(folder, prettifyFolderSegment(folder), a, BATTLEMAP_THEME_BY_ID.get(opts.activeThemeId)?.accentHex);
      } else {
        const catLabel =
          a.category === "wall"
            ? "Walls & Fences"
            : a.category === "portal"
              ? "Doors & Windows"
              : a.category === "terrain"
                ? "Floors & Terrain"
                : a.category === "path"
                  ? "Paths & Tracks"
                  : prettifyFolderSegment(a.internalPath.split("/")[0] || "Props");
        add(`cat-${a.category}-${catLabel}`, catLabel, a, BATTLEMAP_THEME_BY_ID.get(opts.activeThemeId)?.accentHex);
      }
    } else {
      const primaryThemeId = getAssetBattlemapThemes(a)[0] ?? "architecture_bases";
      const def = BATTLEMAP_THEME_BY_ID.get(primaryThemeId);
      add(primaryThemeId, def?.label ?? "General", a, def?.accentHex);
    }
  }

  return Array.from(buckets.values());
}

// ---------------------------------------------------------------------------
// 8. Live "In This Map" Asset Usage Extractor
// ---------------------------------------------------------------------------

export function extractMapUsedAssetCounts(doc: DcMapDocument | null | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  if (!doc) return counts;

  const bump = (id: string | null | undefined) => {
    if (!id) return;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  };

  if (doc.mode === "world" && doc.world) {
    bump(doc.world.theme?.landTextureAssetId);
    bump(doc.world.theme?.oceanTextureAssetId);
    for (let i = 0; i < doc.layers.length; i++) {
      const lyr = doc.layers[i];
      if (lyr.objects) {
        for (let j = 0; j < lyr.objects.length; j++) bump(lyr.objects[j].assetId);
      }
    }
    return counts;
  }

  bump(doc.canvas.baseTerrainAssetId);
  for (let i = 0; i < doc.layers.length; i++) {
    const lyr = doc.layers[i];
    if (lyr.objects) {
      for (let j = 0; j < lyr.objects.length; j++) bump(lyr.objects[j].assetId);
    }
    if (lyr.walls) {
      for (let j = 0; j < lyr.walls.length; j++) bump(lyr.walls[j].assetId);
    }
    if (lyr.portals) {
      for (let j = 0; j < lyr.portals.length; j++) bump(lyr.portals[j].assetId);
    }
    if (lyr.paths) {
      for (let j = 0; j < lyr.paths.length; j++) bump(lyr.paths[j].assetId);
    }
    if (lyr.terrainStrokes) {
      for (let j = 0; j < lyr.terrainStrokes.length; j++) {
        if (!lyr.terrainStrokes[j].erase) bump(lyr.terrainStrokes[j].assetId);
      }
    }
    if (lyr.roofs) {
      for (let j = 0; j < lyr.roofs.length; j++) bump(lyr.roofs[j].assetId);
    }
    if (lyr.waterRegions) {
      for (let j = 0; j < lyr.waterRegions.length; j++) bump(lyr.waterRegions[j].textureAssetId);
    }
    if (lyr.caveSystem && lyr.caveSystem.operations.length > 0) {
      bump(lyr.caveSystem.floorAssetId);
      bump(lyr.caveSystem.wallAssetId);
    }
  }

  return counts;
}

// ---------------------------------------------------------------------------
// 9. Concise Footprint Badge Formatter for Tiles
// ---------------------------------------------------------------------------

export function formatAssetFootprint(asset: VaultAsset): string | null {
  if (asset.category === "terrain" || asset.category === "wall" || asset.category === "path") {
    return null;
  }
  const ppi = asset.defaultPpi > 0 ? asset.defaultPpi : 256;
  const w = Math.max(0.25, asset.widthPx / ppi);
  const h = Math.max(0.25, asset.heightPx / ppi);
  const fmt = (n: number) => {
    const rounded = Math.round(n * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  };
  return `${fmt(w)}×${fmt(h)}`;
}
