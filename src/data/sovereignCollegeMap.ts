import type { DcMapDocument } from "@/types/map";
import rawSovereignCollegeDoc from "./sovereignCollegeDoc.json";

const SOVEREIGN_COLLEGE_TEMPLATE = rawSovereignCollegeDoc as unknown as DcMapDocument;

/**
 * Built-in 3-Floor Smart Scatter v2 Showcase:
 * Courtyard of the Sovereign's Ley College (48×27 · 3F · 55" 4K Tabletop TV 1.00" Mini Scale).
 *
 * All 15 campus rooms & the Central Quad ship with LIVE non-destructive Smart Scatter v2 Zones
 * so users can select any Dorm, Curved Wizard Tower floor, Outbuilding, or the Courtyard to
 * Re-Seed, swap Room Personality, swap House Color Palette, add matching 2D lights, or Bake!
 */
export function createSovereignCollegeMap(): DcMapDocument {
  return structuredClone(SOVEREIGN_COLLEGE_TEMPLATE);
}
