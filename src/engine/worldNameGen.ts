/**
 * Procedural Overland Cartography Name Generator v2 (Culture × Place-Type Matrix).
 *
 * - 14 rich naming cultures × 8 place types (with automatic matching to active Label Category).
 * - Phonetic join sanitizer eliminates awkward double-consonants, triple letters, and duplicate roots.
 * - Map-aware deduplication skips names already placed on the active atlas.
 * - Shortlist pins & user-editable Custom Conlang Word Lists persisted locally.
 */

import type { WorldLabelCategory } from "@/types/map";

export type WorldNameCultureId =
  | "high_fantasy"
  | "elven"
  | "dwarven"
  | "nordic"
  | "maritime_pirate"
  | "desert"
  | "eastern"
  | "grimdark"
  | "celtic_sylvan"
  | "imperial_roman"
  | "slavic_frost"
  | "arcane_fey"
  | "geographical_water"
  | "geographical_land";

export type WorldNamePlaceType =
  | "auto"
  | "settlement"
  | "capital_fort"
  | "realm"
  | "water"
  | "mountain"
  | "forest_wilds"
  | "ruin_landmark";

export interface WorldNameCultureMeta {
  id: WorldNameCultureId;
  label: string;
  example: string;
}

export interface WorldNamePlaceTypeMeta {
  id: WorldNamePlaceType;
  label: string;
}

export interface CustomNameList {
  id: string;
  label: string;
  prefixes: string[];
  middles: string[];
  suffixes: string[];
  titles: string[];
}

export interface GenerateWorldNameOptions {
  placeType?: WorldNamePlaceType;
  labelCategory?: WorldLabelCategory;
  excludeNames?: Iterable<string>;
  customList?: CustomNameList | null;
}

export const WORLD_NAME_CULTURES: WorldNameCultureMeta[] = [
  { id: "high_fantasy", label: "High Fantasy", example: "Valenhold" },
  { id: "elven", label: "Elven Realms", example: "Lothalor" },
  { id: "dwarven", label: "Dwarven Holds", example: "Khaz-Dûm" },
  { id: "nordic", label: "Nordic Fjords", example: "Skaldvik" },
  { id: "maritime_pirate", label: "Pirate & Coastal", example: "Blackwater Cay" },
  { id: "desert", label: "Desert & Oasis", example: "Qadim al-Shar" },
  { id: "eastern", label: "Eastern Dynasties", example: "Kuroshio" },
  { id: "grimdark", label: "Grimdark & Cursed", example: "Ashenmire" },
  { id: "celtic_sylvan", label: "Celtic & Sylvan", example: "Dunmoreen" },
  { id: "imperial_roman", label: "Imperial & Classical", example: "Aurelia Nova" },
  { id: "slavic_frost", label: "Slavic & Frostland", example: "Morozgrad" },
  { id: "arcane_fey", label: "Arcane & Feywild", example: "Starweaver Spire" },
  { id: "geographical_water", label: "Seas, Bays & Rivers", example: "The Shattered Sound" },
  { id: "geographical_land", label: "Mountains & Wilds", example: "Ironspine Peaks" },
];

export const WORLD_NAME_PLACE_TYPES: WorldNamePlaceTypeMeta[] = [
  { id: "auto", label: "Auto (Match Label)" },
  { id: "settlement", label: "Town / Village" },
  { id: "capital_fort", label: "City / Citadel" },
  { id: "realm", label: "Kingdom / Region" },
  { id: "water", label: "Sea / Bay / River" },
  { id: "mountain", label: "Mountains / Peaks" },
  { id: "forest_wilds", label: "Forest / Marsh / Wilds" },
  { id: "ruin_landmark", label: "Ruins / Landmark" },
];

interface NameGrammar {
  prefixes: string[];
  middles?: string[];
  suffixes: string[];
  titles?: string[];
  /** Culture-flavor geographical descriptors for Water / Mountain / Forest / Realm / Ruins */
  descriptors?: string[];
  placeSuffixes?: Partial<Record<Exclude<WorldNamePlaceType, "auto">, string[]>>;
  realmPrefixes?: string[];
}

const DEFAULT_PLACE_SUFFIXES: Record<Exclude<WorldNamePlaceType, "auto">, string[]> = {
  settlement: ["stead", "brook", "wick", "bury", "vale", "crossing", "ford", "ham", "mill", "haven"],
  capital_fort: ["hold", "keep", "citadel", "spire", "gate", "bridge", "port", "hall", "watch", "crown"],
  realm: [" Reach", " Marches", " Dominion", " Kingdom", " Realm", " Duchy", " Coast", " Expanse", " Crownlands", " Frontier"],
  water: [" Sea", " Ocean", " Bay", " Sound", " Strait", " Gulf", " River", " Firth", " Channel", " Basin"],
  mountain: [" Peaks", " Mountains", " Range", " Crags", " Ridge", " Highlands", " Summit", " Spine", " Tor", " Heights"],
  forest_wilds: [" Forest", " Woods", " Weald", " Glade", " Mire", " Marsh", " Fen", " Wilds", " Wastes", " Downs"],
  ruin_landmark: [" Ruins", " Barrow", " Cairn", " Spire", " Sanctuary", " Watchtower", " Vault", " Pillar", " Abyss", " Gate"],
};

const GRAMMARS: Record<WorldNameCultureId, NameGrammar> = {
  high_fantasy: {
    prefixes: [
      "Valen", "Aethel", "Cael", "Oak", "Silver", "Gold", "Storm", "High", "Raven",
      "Iron", "Bright", "Sun", "Crown", "Alder", "Bramble", "West", "East", "North",
      "Stone", "Winter", "Amber", "Falcon", "Thorn", "King", "Hearth", "Lark", "Gale", "Dawn",
    ],
    suffixes: [
      "hold", "haven", "keep", "ford", "watch", "crest", "spire", "gate", "bridge",
      "vale", "stead", "port", "brook", "hall", "march", "fall", "wood", "moor",
      "wick", "bury", "gard", "reach", "field", "mere", "cross",
    ],
    titles: ["", "", "", "", "Port ", "Fort ", "New ", "Old "],
    descriptors: ["Gilded", "Sovereign", "Silver", "Emerald", "Amber", "Storm", "Sunlit", "High", "Whispering", "Crown", "White", "Iron"],
  },
  elven: {
    prefixes: [
      "Loth", "Syl", "Ael", "Thal", "Elen", "Cala", "Fae", "Gal", "Nym", "Vael",
      "Ili", "Ser", "Mir", "Lor", "Tael", "Oroph", "Aran", "Yav", "Auri", "Celi",
    ],
    middles: ["a", "e", "i", "o", "ae", "ia", "el", "an", "or"],
    suffixes: [
      "lor", "dor", "thil", "rien", "wen", "mir", "neth", "vorn", "syr", "lith",
      "driel", "lan", "vael", "nor", "thas", "rion", "las", "thien",
    ],
    descriptors: ["Starlit", "Silverleaf", "Moonlit", "Gossamer", "Elder", "Sylvan", "Aureate", "Luminous", "Whispering", "Evergreen"],
    placeSuffixes: {
      realm: ["'s Grace", " Enclave", " Glades", " Dominion", " Realm", " Court"],
      forest_wilds: [" Woods", " Weald", " Canopy", " Glade", " Sanctuary", " Grove"],
    },
  },
  dwarven: {
    prefixes: [
      "Khaz", "Kaz", "Barak", "Karak", "Thar", "Durn", "Grim", "Bryn", "Krag",
      "Gund", "Morn", "Nain", "Drak", "Keld", "Zorn", "Varn", "Thrum", "Bael",
    ],
    suffixes: [
      "-dûm", "-gûl", "-kadrin", "hold", "anvil", "delve", "deep", "helm",
      "peak", "forge", "crag", "hammer", "stone", "grum", "bain", "kar", "bar",
    ],
    descriptors: ["Ironspine", "Anvil", "Deepstone", "Mithril", "Obsidian", "Thunder", "Granite", "Redrock", "Runecarved", "Hammerfall"],
    placeSuffixes: {
      capital_fort: ["-dûm", "-kadrin", "hold", "forge", "anvil", "delve", "deep", "helm"],
      mountain: [" Peaks", " Anvil", " Spine", " Crags", " Range", " Deep", " Heights"],
    },
  },
  nordic: {
    prefixes: [
      "Skald", "Fjord", "Rime", "Frost", "Ulf", "Valk", "Hrafn", "Solv", "Kald",
      "Jotun", "Bjorn", "Tor", "Asg", "Hald", "Vind", "Styr", "Skael", "Norr",
    ],
    suffixes: [
      "vik", "heim", "fjord", "ness", "mark", "gard", "borg", "stad", "lund",
      "ey", "holme", "fell", "dal", "by", "skerry", "havn",
    ],
    descriptors: ["Rime", "Frostfang", "Winter", "Storm", "Wolf", "Glacier", "Whalebone", "Grey", "Cold", "Jotun"],
    placeSuffixes: {
      water: [" Fjord", " Sound", " Sea", " Strait", " Reach", " Icebay"],
      realm: ["mark", "heim", "land", " Hold", " Jarldom", " Wastes"],
    },
  },
  maritime_pirate: {
    prefixes: [
      "Black", "Salt", "Cutlass", "Barnacle", "Siren", "Kraken", "Corsair",
      "Smuggler's", "Driftwood", "Deadman's", "Gale", "Reef", "Rum", "Cinder",
      "Crimson", "Shipwreck", "Tempest", "Dagger", "Brimstone", "Viper", "Sunken",
    ],
    suffixes: [
      " Cay", " Cove", " Atoll", " Shoals", " Point", " Anchorage", " Haven",
      " Bluff", " Harbor", " Landing", " Keys", " Rock", " Strait", " Reef", " Bay",
    ],
    descriptors: ["Shattered", "Kraken's", "Siren's", "Deadman's", "Crimson", "Tempest", "Drowned", "Salt", "Corsair's", "Abyssal"],
    placeSuffixes: {
      water: [" Sea", " Strait", " Shoals", " Bay", " Trench", " Current", " Passage", " Sound"],
      settlement: [" Cove", " Landing", " Harbor", " Anchorage", " Haven", " Port", " Keys"],
    },
  },
  desert: {
    prefixes: [
      "Qadim", "Sahr", "Zahir", "Marak", "Khar", "Sul", "Azir", "Rash",
      "Nadir", "Jabal", "Wadi", "Samir", "Tarq", "Malik", "Fayr", "Hakam", "Zayd",
    ],
    middles: [" al-", " ", "a", "i", "u"],
    suffixes: [
      "Shar", "Mir", "Kesh", "Raan", "Dune", "Bahr", "Qasr", "Zan",
      "Oasis", "Safa", "Noor", "Khal", "Mar", "Hazar", "Sands",
    ],
    descriptors: ["Sunscorched", "Saffron", "Ochre", "Mirage", "Golden", "Gilded", "Burning", "Red", "Sirocco", "Amber"],
    placeSuffixes: {
      realm: [" Sultanate", " Emirates", " Wastes", " Expanse", " Sands", " Basin"],
      water: [" Oasis", " Gulf", " Bahr", " Strait", " River", " Shallows"],
      forest_wilds: [" Dunes", " Erg", " Badlands", " Salt Flats", " Wastes", " Oasis"],
    },
  },
  eastern: {
    prefixes: [
      "Kuro", "Shiro", "Aka", "Ao", "Taka", "Mori", "Kawa", "Yama",
      "Hoshi", "Kiri", "Tatsu", "Sora", "Mizu", "Hana", "Kaze", "Shin", "Aki", "Haru",
    ],
    suffixes: [
      "shio", "yama", "kawa", "mori", "jo", "to", "hama", "saki",
      "mura", "dera", "kura", "guchi", "mine", "hara", "no", "tsu",
    ],
    descriptors: ["Jade", "Mist", "Crimson", "Lotus", "Dragon", "Cloud", "Bamboo", "Azure", "Celestial", "Saffron"],
    placeSuffixes: {
      capital_fort: ["jo", "to", "kura", " Citadel", " Keep", " Pavilion"],
      settlement: ["mura", "hama", "tsu", "guchi", "saki", "dera"],
      mountain: ["yama", "mine", " Peaks", " Ridge", " Cloudspire"],
    },
  },
  grimdark: {
    prefixes: [
      "Ashen", "Blight", "Dread", "Gloom", "Wither", "Bleak", "Cinder", "Marrow",
      "Raven", "Sorrow", "Hollow", "Grim", "Mire", "Shroud", "Rot", "Bane",
      "Wraith", "Night", "Vesper", "Weeping", "Gallows",
    ],
    suffixes: [
      "mire", "fell", "hollow", "moor", "fen", "crag", "tomb", "scar",
      "watch", "spire", "pit", "waste", "keep", "barrow", "grave", "reach", "wick",
    ],
    descriptors: ["Cursed", "Weeping", "Ashen", "Blighted", "Dread", "Shattered", "Mourning", "Withered", "Black", "Bone"],
  },
  celtic_sylvan: {
    prefixes: [
      "Dun", "Caer", "Bally", "Glen", "Kil", "Loch", "Tor", "Bryn",
      "Aber", "Cairn", "Rowan", "Moss", "Briar", "Fern", "Aven", "Derry", "Rath", "Gwen",
    ],
    middles: ["a", "e", "o", "en", "in", "or"],
    suffixes: [
      "more", "glen", "loch", "cairn", "fen", "wood", "vale", "crag",
      "hill", "ford", "mere", "brook", "heath", "tor", "dale", "moor",
    ],
    descriptors: ["Emerald", "Misty", "Briar", "Rowan", "Mossy", "Druid's", "Whispering", "Heather", "Ancient", "Verdant"],
    placeSuffixes: {
      water: [" Loch", " Firth", " Bay", " River", " Mere", " Sound"],
      forest_wilds: [" Weald", " Wood", " Glade", " Moor", " Heath", " Glen"],
    },
  },
  imperial_roman: {
    prefixes: [
      "Aurel", "Valer", "Cass", "Tiber", "Sever", "Magn", "Octav", "Luc",
      "Marc", "Flav", "Corv", "Solv", "Vesp", "Drus", "Reg", "Imper", "Cald",
    ],
    middles: ["i", "a", "o", "an", "en", "ul"],
    suffixes: [
      "ia", "ium", "um", "polis", "burg", "portus", "castrum", "mont",
      "valles", "via", "arx", "magna", "nova", "grad",
    ],
    titles: ["", "", "", "", "Nova ", "Fort ", "Portus "],
    descriptors: ["Aurelian", "Imperial", "Sovereign", "Marble", "Sunlit", "Grand", "Senatorial", "Crowned", "Aquiline", "High"],
    placeSuffixes: {
      realm: [" Imperium", " Province", " Republic", " Marches", " Dominion", " Heartland"],
      water: [" Mare", " Gulf", " Strait", " Bay", " Basin", " Sea"],
    },
  },
  slavic_frost: {
    prefixes: [
      "Moroz", "Bel", "Chern", "Zlat", "Sneg", "Volf", "Vetr", "Kamen",
      "Ozer", "Les", "Gorn", "Nov", "Star", "Krasn", "Vost", "Sereb", "Buran",
    ],
    middles: ["o", "a", "e", "ov", "in"],
    suffixes: [
      "grad", "gor", "sk", "opol", "yev", "mire", "bor", "vod",
      "kholm", "step", "dvor", "ostrog", "berg", "var",
    ],
    descriptors: ["Frozen", "White", "Silver", "Boreal", "Iron", "Wolf", "Buran", "Sable", "Winter", "Taiga"],
    placeSuffixes: {
      capital_fort: ["grad", "ostrog", "gor", "dvor", "kholm", "var"],
      forest_wilds: [" Taiga", " Steppe", " Forest", " Tundra", " Wastes", " Mire"],
    },
  },
  arcane_fey: {
    prefixes: [
      "Star", "Aether", "Spell", "Glimmer", "Prism", "Ley", "Moon", "Astral",
      "Twilight", "Opal", "Shimmer", "Runic", "Veil", "Dream", "Fey", "Cinder", "Chroma", "Lumen",
    ],
    suffixes: [
      "spire", "weave", "glade", "well", "nexus", "rift", "gleam", "hollow",
      "crown", "watch", "sanctum", "bloom", "vault", "arch", "fall", "gate",
    ],
    descriptors: ["Astral", "Starfall", "Glimmering", "Twilight", "Prismatic", "Veiled", "Fey", "Luminous", "Aether", "Shattered"],
    placeSuffixes: {
      ruin_landmark: [" Nexus", " Obelisk", " Rift", " Sanctum", " Leyspire", " Orrery", " Vault"],
      water: [" Mirror", " Sea", " Tide", " Lagoon", " Mistbay", " Well"],
    },
  },
  geographical_water: {
    prefixes: [
      "Shattered", "Sapphire", "Whispering", "Emerald", "Silver", "Storm", "Gilded",
      "Sunken", "Misty", "Cobalt", "Serpent's", "Sunlit", "Iron", "Crying",
      "Moonlit", "Tidebreak", "Azure", "Abyssal", "Leviathan's", "Somber", "Patina",
    ],
    suffixes: [
      " Sea", " Ocean", " Bay", " Sound", " Strait", " Gulf", " River",
      " Delta", " Rapids", " Estuary", " Reach", " Passage", " Basin", " Lake", " Expanse",
    ],
    titles: ["The ", "The ", ""],
    descriptors: ["Shattered", "Sapphire", "Whispering", "Sunken", "Misty", "Leviathan's", "Abyssal", "Azure", "Storm", "Cobalt"],
  },
  geographical_land: {
    prefixes: [
      "Ironspine", "Frostfang", "Whispering", "Elder", "Shattered", "Dragonback",
      "Emerald", "Amber", "Shadow", "High", "Redrock", "Starfall", "Briar",
      "Thunder", "Sunscorched", "Cloud", "Mistwood", "Gloom", "Torn", "Bramble",
    ],
    suffixes: [
      " Peaks", " Mountains", " Range", " Forest", " Woods", " Weald", " Highlands",
      " Wastes", " Plains", " Steppes", " Valley", " Marshes", " Badlands", " Ridge", " Downs",
    ],
    titles: ["The ", ""],
    descriptors: ["Ironspine", "Frostfang", "Dragonback", "Starfall", "Redrock", "Sunscorched", "Whispering", "Cloud", "Thunder", "Briar"],
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function resolveAutoPlaceType(
  category: WorldLabelCategory | undefined,
): Exclude<WorldNamePlaceType, "auto"> {
  switch (category) {
    case "ocean":
      return "water";
    case "mountain":
      return "mountain";
    case "continent":
    case "region":
    case "banner":
      return "realm";
    case "city":
      return "capital_fort";
    case "river":
      return "settlement";
    default:
      return "settlement";
  }
}

/**
 * Cleans up awkward phonetic boundaries (double-consonant stem collisions,
 * triple letters, duplicate "The The", tautological Port/Fort/Mire repeats, etc.).
 */
export function sanitizeGeneratedName(raw: string): string {
  let out = raw
    .replace(/\s+/g, " ")
    .replace(/-\s+/g, "-")
    .replace(/\s+-/g, "-")
    .replace(/--+/g, "-")
    .trim();

  // Fix duplicate leading articles/titles ("The The ...", "New New ...")
  out = out.replace(/^(The|New|Old|Port|Fort)\s+\1\b/i, "$1");

  // Fix awkward stem-boundary collisions like "Oakhreach" -> "Oakreach", "Ravensspire" -> "Ravenspire"
  out = out.replace(/oakh([bcdfghjklmnpqrstvwxyz])/gi, "Oak$1");
  out = out.replace(/([a-z])\1\1+/gi, "$1$1");

  // Collapse unnatural double consonants formed at compound seams (e.g. Ravens+spire -> Ravenspire)
  out = out.replace(/([bcdfghjklmnpqrstvwxz])s\s*s([ptkcmn])/gi, "$1s$2");
  out = out.replace(/([a-z]{3,})([bdgkmnpqtvwxz])\2([aeiou])/gi, (m, pre, c, vow) => {
    // Keep legitimate English doubles like "hammer", "hollow", "willow", "barrow", "summit", "dagger", "bramble"
    if (/^(ha|ho|wi|ba|su|da|sh|gl|st|dr|gr|br|co|pe|va|fa|mi|bu|ca|ga|le|mo|ne|ro|so|to)/i.test(pre + c)) {
      return m;
    }
    return `${pre}${c}${vow}`;
  });

  // Remove tautological title+suffix repeats ("Port ...port", "Fort ...fort")
  if (/^Port\s+\S+port$/i.test(out)) {
    out = out.replace(/^Port\s+/i, "");
  }
  if (/^Fort\s+\S+fort$/i.test(out)) {
    out = out.replace(/^Fort\s+/i, "");
  }

  // Normalize initial cap while preserving internal camel/al- forms
  if (out.length > 0 && out[0] >= "a" && out[0] <= "z") {
    out = out[0].toUpperCase() + out.slice(1);
  }
  return out.trim();
}

function hasDuplicateStem(pre: string, suf: string): boolean {
  const p = pre.toLowerCase().replace(/[^a-z]/g, "");
  const s = suf.toLowerCase().replace(/[^a-z]/g, "");
  if (!p || !s) return false;
  if (p === s) return true;
  if (p.length >= 4 && s.length >= 4 && (p.endsWith(s) || s.startsWith(p))) return true;
  return false;
}

function combineWordParts(title: string, pre: string, mid: string, suf: string): string {
  // Smooth boundary join if pre ends with same consonant that suf starts with (e.g. Ravens + spire)
  let cleanPre = pre;
  if (
    !mid &&
    suf.length > 1 &&
    !suf.startsWith(" ") &&
    !suf.startsWith("-") &&
    cleanPre.length >= 3 &&
    cleanPre[cleanPre.length - 1].toLowerCase() === suf[0].toLowerCase() &&
    /[bcdfghjklmnpqrstvwxyz]/i.test(suf[0])
  ) {
    cleanPre = cleanPre.slice(0, -1);
  }
  return sanitizeGeneratedName(`${title}${cleanPre}${mid}${suf}`);
}

export function generateFromCustomNameList(list: CustomNameList, seed?: number): string {
  const rng = seed !== undefined ? mulberry32(seed) : Math.random;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const prefixes = list.prefixes.filter((s) => s.trim().length > 0);
  const suffixes = list.suffixes.filter((s) => s.trim().length > 0);
  const middles = list.middles.filter((s) => s.length > 0);
  const titles = list.titles;
  if (prefixes.length === 0 && suffixes.length === 0) return "New Place";
  const title = titles.length > 0 && rng() < 0.35 ? pick(titles) : "";
  const pre = prefixes.length > 0 ? pick(prefixes) : "";
  const mid = middles.length > 0 && rng() < 0.55 ? pick(middles) : "";
  const suf = suffixes.length > 0 ? pick(suffixes) : "";
  return combineWordParts(title, pre, mid, suf);
}

export function generateWorldName(
  culture: WorldNameCultureId,
  seed?: number,
  opts?: GenerateWorldNameOptions,
): string {
  if (opts?.customList) {
    return generateFromCustomNameList(opts.customList, seed);
  }
  const rng = seed !== undefined ? mulberry32(seed) : Math.random;
  const g = GRAMMARS[culture] ?? GRAMMARS.high_fantasy;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  const rawPlace = opts?.placeType;
  const placeType: Exclude<WorldNamePlaceType, "auto"> | null =
    !rawPlace
      ? null
      : rawPlace === "auto"
        ? opts?.labelCategory
          ? resolveAutoPlaceType(opts.labelCategory)
          : null
        : rawPlace;

  // Geographical cultures already encode water/land directly; honor explicit override if given
  const isGeoPlace =
    placeType === "water" ||
    placeType === "mountain" ||
    placeType === "forest_wilds" ||
    placeType === "ruin_landmark" ||
    placeType === "realm";

  if (isGeoPlace && culture !== "geographical_water" && culture !== "geographical_land") {
    const placeSufs = g.placeSuffixes?.[placeType] ?? DEFAULT_PLACE_SUFFIXES[placeType];
    const useDescriptor = rng() < 0.45 && (g.descriptors?.length ?? 0) > 0;
    const leadThe =
      (placeType === "water" || placeType === "mountain" || placeType === "forest_wilds") &&
      rng() < 0.42
        ? "The "
        : "";
    if (useDescriptor) {
      const desc = pick(g.descriptors!);
      const suf = pick(placeSufs);
      return sanitizeGeneratedName(`${leadThe}${desc}${suf.startsWith(" ") || suf.startsWith("-") || suf.startsWith("'") ? suf : ` ${suf}`}`);
    }
    // Cultural root + place-type geographical noun (e.g., "Khaz-dûm Peaks", "Lothalor Weald", "Skaldvik Sound")
    let root = "";
    for (let t = 0; t < 4; t++) {
      const pre = pick(g.prefixes);
      const mid = g.middles && rng() < 0.5 ? pick(g.middles) : "";
      const suf = pick(g.suffixes);
      if (!hasDuplicateStem(pre, suf)) {
        root = combineWordParts("", pre, mid, suf);
        break;
      }
    }
    if (!root) root = pick(g.prefixes);
    const pSuf = pick(placeSufs);
    // Avoid attaching another space suffix if root already has 2 words
    if (root.includes(" ") && pSuf.startsWith(" ")) {
      const firstWord = root.split(" ")[0];
      return sanitizeGeneratedName(`${leadThe}${firstWord}${pSuf}`);
    }
    return sanitizeGeneratedName(`${leadThe}${root}${pSuf}`);
  }

  // Settlement / Capital / Default cultural generation
  const sufPool =
    placeType && g.placeSuffixes?.[placeType]
      ? g.placeSuffixes[placeType]!
      : placeType === "capital_fort" && culture === "high_fantasy"
        ? DEFAULT_PLACE_SUFFIXES.capital_fort
        : placeType === "settlement" && culture === "high_fantasy"
          ? DEFAULT_PLACE_SUFFIXES.settlement
          : g.suffixes;

  const title = g.titles ? pick(g.titles) : "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const pre = pick(g.prefixes);
    const mid = g.middles && rng() < 0.62 ? pick(g.middles) : "";
    const suf = pick(sufPool);
    if (hasDuplicateStem(pre, suf)) continue;
    return combineWordParts(title, pre, mid, suf);
  }
  return combineWordParts(title, pick(g.prefixes), "", pick(sufPool));
}

export function generateWorldNameBatch(
  culture: WorldNameCultureId,
  count = 8,
  seed?: number,
  opts?: GenerateWorldNameOptions,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  if (opts?.excludeNames) {
    for (const nm of opts.excludeNames) {
      const norm = nm.trim().toLowerCase();
      if (norm) seen.add(norm);
    }
  }
  const baseSeed = seed ?? Math.floor(Math.random() * 1_000_000);
  let attempts = 0;
  const maxAttempts = Math.max(48, count * 14);
  while (out.length < count && attempts < maxAttempts) {
    const candidate = generateWorldName(culture, baseSeed + attempts * 7919, opts);
    const norm = candidate.trim().toLowerCase();
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      out.push(candidate);
    }
    attempts++;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Shortlist Pinned Names & Custom Conlang Word Lists Persistence
// ---------------------------------------------------------------------------

const PINNED_NAMES_KEY = "dice-chaos-compass-pinned-world-names-v1";
const CUSTOM_NAME_LISTS_KEY = "dice-chaos-compass-custom-name-lists-v1";

let memoryPinnedNames: string[] | null = null;
let memoryCustomNameLists: CustomNameList[] | null = null;

export function loadPinnedWorldNames(): string[] {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(PINNED_NAMES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryPinnedNames = parsed.filter((x): x is string => typeof x === "string").slice(0, 24);
          return [...memoryPinnedNames];
        }
      }
    }
  } catch {
    // Fall back to in-memory mirror
  }
  return memoryPinnedNames ? [...memoryPinnedNames] : [];
}

export function togglePinnedWorldName(name: string): string[] {
  const clean = name.trim();
  if (!clean) return loadPinnedWorldNames();
  const cur = loadPinnedWorldNames();
  const exists = cur.some((x) => x.toLowerCase() === clean.toLowerCase());
  const next = exists
    ? cur.filter((x) => x.toLowerCase() !== clean.toLowerCase())
    : [clean, ...cur].slice(0, 24);
  memoryPinnedNames = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PINNED_NAMES_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearPinnedWorldNames(): string[] {
  memoryPinnedNames = [];
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(PINNED_NAMES_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function loadCustomNameLists(): CustomNameList[] {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(CUSTOM_NAME_LISTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryCustomNameLists = parsed;
          return [...parsed];
        }
      }
    }
  } catch {
    // Fall back to in-memory mirror
  }
  return memoryCustomNameLists ? [...memoryCustomNameLists] : [];
}

export function saveCustomNameList(list: CustomNameList): CustomNameList[] {
  const existing = loadCustomNameLists().filter((x) => x.id !== list.id);
  const next = [list, ...existing].slice(0, 20);
  memoryCustomNameLists = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CUSTOM_NAME_LISTS_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function deleteCustomNameList(id: string): CustomNameList[] {
  const next = loadCustomNameLists().filter((x) => x.id !== id);
  memoryCustomNameLists = next;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CUSTOM_NAME_LISTS_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}
