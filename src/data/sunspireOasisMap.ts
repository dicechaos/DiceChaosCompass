import type { DcMapDocument } from "@/types/map";
import rawSunspireOasisDoc from "./sunspireOasisDoc.json";

const SUNSPIRE_OASIS_TEMPLATE = rawSunspireOasisDoc as unknown as DcMapDocument;

/**
 * Built-in 3-Floor Arabian-Fantasy Showcase:
 * Sunspire Oasis Bazaar & Sunken Djinn Vault (48×27 · B1 / 1F / 2F · 55" 4K Tabletop TV).
 *
 * Features a turquoise Palm Oasis Lagoon with central Tea Pavilion Island, vibrant jewel-toned
 * Grand Silk Spice Bazaar, Caravanserai Tea-Court & Inn, Circular Sandstone Minaret, Camel
 * Caravan Yard with hidden trapdoor, Rooftop Chase Terraces + Magic-Carpet Landing Pad (2F),
 * and an underground Lapis-and-Gold Sunken Djinn Vault with Glowing Oil-Lamp Sanctum (B1).
 */
export function createSunspireOasisMap(): DcMapDocument {
  return structuredClone(SUNSPIRE_OASIS_TEMPLATE);
}
