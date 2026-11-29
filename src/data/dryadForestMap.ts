import type { DcMapDocument } from "@/types/map";
import rawDryadForestDoc from "./dryadForestDoc.json";

const DRYAD_FOREST_TEMPLATE = rawDryadForestDoc as unknown as DcMapDocument;

/**
 * Built-in 3-Floor Enchanted Fey Forest & Living Treehouse Showcase:
 * Heartwood Glade of the Elder Dryad (48×27 · 3F · 55" 4K Tabletop TV 1.00" Mini Scale).
 *
 * Features a hollowed Heartwood Great-Tree Sanctuary & Heart-Sap Pool, Moonpool Waterfall
 * Cascade, Druidic Standing-Stone Fairy Ring, Bioluminescent Mushroom Grove (1F), suspended
 * Living-Bough & Vine-Bridge Canopy Treehouse Bowers (2F), and Sun-Dappled Fey Canopy Crown (ROOF).
 */
export function createDryadForestMap(): DcMapDocument {
  return structuredClone(DRYAD_FOREST_TEMPLATE);
}
