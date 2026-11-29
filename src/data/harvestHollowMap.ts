import type { DcMapDocument } from "@/types/map";
import rawHarvestHollowDoc from "./harvestHollowDoc.json";

const HARVEST_HOLLOW_TEMPLATE = rawHarvestHollowDoc as unknown as DcMapDocument;

/**
 * Built-in 4-Level "Nightmare Before Thanksgiving" Showcase:
 * Harvest-Hollow Manor & Feast Grounds (48×27 · 55" 4K Tabletop LCD 1.00" Mini Scale).
 * Includes B1 (Cider Vault, Root Larder & Holiday-Door Gravy Crypt), 1F (Pumpkin Courtyard,
 * Pie Bakehouse, Study, Foyer, Grand Banquet Hall, Scullery & Graveyard-Edge Garden),
 * 2F (Crooked Guest Bedrooms, Pilgrim Parlor & Banquet Overlook Balcony), and ROOF.
 */
export function createHarvestHollowMap(): DcMapDocument {
  return structuredClone(HARVEST_HOLLOW_TEMPLATE);
}
