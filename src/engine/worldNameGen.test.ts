import { describe, expect, it } from "vitest";
import {
  deleteCustomNameList,
  generateFromCustomNameList,
  generateWorldName,
  generateWorldNameBatch,
  loadCustomNameLists,
  resolveAutoPlaceType,
  sanitizeGeneratedName,
  saveCustomNameList,
  togglePinnedWorldName,
  WORLD_NAME_CULTURES,
  WORLD_NAME_PLACE_TYPES,
  type CustomNameList,
} from "@/engine/worldNameGen";

describe("worldNameGen", () => {
  it("supports all 14 naming cultures with deterministic seeded generation", () => {
    expect(WORLD_NAME_CULTURES.length).toBe(14);
    expect(WORLD_NAME_PLACE_TYPES.length).toBe(8);
    for (const culture of WORLD_NAME_CULTURES) {
      const a = generateWorldName(culture.id, 4242);
      const b = generateWorldName(culture.id, 4242);
      expect(a).toBe(b);
      expect(a.length).toBeGreaterThan(2);
      expect(a.includes("  ")).toBe(false);
    }
  });

  it("generates clean Culture × Place-Type combinations and maps auto place types from label categories", () => {
    expect(resolveAutoPlaceType("ocean")).toBe("water");
    expect(resolveAutoPlaceType("mountain")).toBe("mountain");
    expect(resolveAutoPlaceType("continent")).toBe("realm");
    expect(resolveAutoPlaceType("region")).toBe("realm");
    expect(resolveAutoPlaceType("city")).toBe("capital_fort");
    expect(resolveAutoPlaceType("river")).toBe("settlement");

    for (const pt of WORLD_NAME_PLACE_TYPES) {
      if (pt.id === "auto") continue;
      const batch = generateWorldNameBatch("dwarven", 6, 777, { placeType: pt.id });
      expect(batch.length).toBe(6);
      for (const nm of batch) {
        expect(nm.length).toBeGreaterThan(2);
        expect(nm.includes("  ")).toBe(false);
        expect(/^The\s+The\b/i.test(nm)).toBe(false);
        expect(/([a-z])\1\1/i.test(nm)).toBe(false);
      }
    }
  });

  it("sanitizes awkward phonetic joins and deduplicates against existing map labels", () => {
    expect(sanitizeGeneratedName("New Oakhreach")).toBe("New Oakreach");
    expect(sanitizeGeneratedName("New Ravensspire")).toBe("New Ravenspire");
    expect(sanitizeGeneratedName("The The Shattered Sea")).toBe("The Shattered Sea");
    expect(sanitizeGeneratedName("Port Stoneport")).toBe("Stoneport");

    const base = generateWorldNameBatch("high_fantasy", 6, 9001);
    expect(base.length).toBe(6);
    expect(new Set(base).size).toBe(6);

    const deduped = generateWorldNameBatch("high_fantasy", 6, 9001, {
      excludeNames: base,
    });
    expect(deduped.length).toBe(6);
    const baseLower = new Set(base.map((n) => n.toLowerCase()));
    for (const nm of deduped) {
      expect(baseLower.has(nm.toLowerCase())).toBe(false);
    }
  });

  it("supports custom conlang word lists and shortlist pins", () => {
    const list: CustomNameList = {
      id: "test-conlang-1",
      label: "Sunspire Dialect",
      prefixes: ["Sol", "Vael", "Auri"],
      middles: ["a", "or"],
      suffixes: ["spire", "haven", "vale"],
      titles: ["Port ", ""],
    };
    saveCustomNameList(list);
    expect(loadCustomNameLists().some((l) => l.id === list.id)).toBe(true);

    const rolled = generateFromCustomNameList(list, 1234);
    expect(rolled.length).toBeGreaterThan(3);
    const customBatch = generateWorldNameBatch("high_fantasy", 4, 555, { customList: list });
    expect(customBatch.length).toBe(4);

    const pinned = togglePinnedWorldName("Solhaven");
    expect(pinned).toContain("Solhaven");
    const unpinned = togglePinnedWorldName("Solhaven");
    expect(unpinned).not.toContain("Solhaven");

    deleteCustomNameList(list.id);
    expect(loadCustomNameLists().some((l) => l.id === list.id)).toBe(false);
  });
});
