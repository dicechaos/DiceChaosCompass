import type { DcMapDocument } from "@/types/map";
import rawSovereignCityCollegeDoc from "./sovereignCityCollegeDoc.json";

const SOVEREIGN_CITY_COLLEGE_TEMPLATE =
  rawSovereignCityCollegeDoc as unknown as DcMapDocument;

/**
 * Built-in Double-Tall 55" 4K Tabletop TV City Showcase:
 * Sovereign's Ley College — City Quarter (48×54 · B1 / 1F / 2F / ROOF · 1.00" Mini Scale).
 *
 * Combines the iconic walled Sovereign's Ley College campus (Upper 55" frame, 14 live
 * non-destructive Smart Scatter v2 rooms & Quad) across the Akademie-Allee Magipunk
 * Streetcar Boulevard into a lived-in 4-block University Quarter (Student Bierhalle &
 * Boardinghouse, Arcane Antiquariat & Clockwork Apothecary, Scholars' Pocket Park,
 * Café-Bakery & Municipal Watch Substation) plus B1 Ley-Tap Undercroft & Municipal Sewers.
 */
export function createSovereignCityCollegeMap(): DcMapDocument {
  return structuredClone(SOVEREIGN_CITY_COLLEGE_TEMPLATE);
}
