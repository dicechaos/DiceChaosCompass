import type { DcMapDocument } from "@/types/map";
import rawBramblebrookFarmDoc from "./bramblebrookFarmDoc.json";

const BRAMBLEBROOK_FARM_TEMPLATE = rawBramblebrookFarmDoc as unknown as DcMapDocument;

/**
 * Built-in 3-Floor Pastoral Farmstead & Gristmill Showcase:
 * Bramblebrook Mill & Homestead (48×27 · 3F · 55" 4K Tabletop TV 1.00" Mini Scale).
 *
 * Features a sunlit 2-story Farmhouse, Grand Timber Barn & Hayloft, stone Waterwheel Gristmill
 * straddling a babbling creek, tilled wheat/corn/pumpkin crop fields, fenced livestock paddock,
 * apple orchard & apiary, live Smart Scatter v2 rooms, and 12 DM encounter hooks.
 */
export function createBramblebrookFarmMap(): DcMapDocument {
  return structuredClone(BRAMBLEBROOK_FARM_TEMPLATE);
}
