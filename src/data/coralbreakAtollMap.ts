import type { DcMapDocument } from "@/types/map";
import rawCoralbreakAtollDoc from "./coralbreakAtollDoc.json";

const CORALBREAK_ATOLL_TEMPLATE = rawCoralbreakAtollDoc as unknown as DcMapDocument;

/**
 * Built-in Flagship 4-Floor Tropical Island Beach Showcase:
 * Coralbreak Atoll — Smuggler's Cove & Sunlit Beach (48×32 · B1 / 1F / 2F / ROOF).
 *
 * Complete 360° tropical island ringed by 3-depth meshed sapphire/turquoise ocean and coral
 * shoals, golden sunlit coral beach & wet tidal shoreline, beached galleon wreck ("The Gilded
 * Siren"), driftwood beach bonfire camp, cascading jungle waterfall & bamboo footbridge,
 * ancient Sun-Tide Kraken ruins, "The Salty Sextant" timber pier & bamboo tiki cantina,
 * 3-level Coralbreak Stone Lighthouse with sweeping Fresnel beacon, canopy treehouse, and
 * subterranean bioluminescent Sea-Cave Grotto & Smuggler's Tide-Vault (B1).
 */
export function createCoralbreakAtollMap(): DcMapDocument {
  return structuredClone(CORALBREAK_ATOLL_TEMPLATE);
}
