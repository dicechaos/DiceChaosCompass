import { describe, expect, it, vi } from "vitest";
import { countLayerEntities, summarizeLevelImpact } from "./destructiveImpact";
import { createBlankMap } from "@/data/funicularShowcaseMap";
import { createSovereignTempleMap } from "@/data/sovereignTempleMap";
import { closeConfirm, requestConfirm, useConfirmStore } from "@/store/confirmStore";

describe("destructiveImpact helpers", () => {
  it("distinguishes empty layers/floors from populated ones with accurate counts", () => {
    const blank = createBlankMap();
    const emptyObjLayer = blank.layers.find((l) => l.kind === "objects")!;
    emptyObjLayer.objects = [];
    expect(countLayerEntities(emptyObjLayer).total).toBe(0);

    const sovereign = createSovereignTempleMap();
    const b1 = sovereign.levels.find((lv) => lv.shortCode === "B1")!;
    const impact = summarizeLevelImpact(sovereign, b1.id);
    expect(impact.layerCount).toBeGreaterThanOrEqual(5);
    expect(impact.entityCount).toBeGreaterThan(300);
    expect(impact.summary).toContain("props");
    expect(impact.summary).toContain("walls");
  });
});

describe("useConfirmStore confirmation lifecycle", () => {
  it("opens, cancels, confirms, and keeps dialog open when secondary Save & Close returns false", async () => {
    const onConfirm = vi.fn();
    const onSaveCancelled = vi.fn(async () => false);

    requestConfirm({
      title: "Unsaved Changes",
      message: "Save before closing?",
      confirmLabel: "Discard & Close",
      secondaryAction: {
        label: "Save & Close",
        tone: "gold",
        onAction: onSaveCancelled,
      },
      onConfirm,
    });
    expect(useConfirmStore.getState().active?.title).toBe("Unsaved Changes");

    // User cancels OS file picker -> secondary returns false -> dialog stays open, onConfirm NOT called!
    const saved = await useConfirmStore.getState().runSecondary();
    expect(saved).toBe(false);
    expect(useConfirmStore.getState().active).not.toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();

    // User chooses Discard & Close -> runs onConfirm and closes cleanly
    await useConfirmStore.getState().runConfirm();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(useConfirmStore.getState().active).toBeNull();

    // Cancel dismisses without calling onConfirm
    const onConfirm2 = vi.fn();
    requestConfirm({
      title: "Delete Layer",
      message: "Delete layer?",
      confirmLabel: "Delete",
      onConfirm: onConfirm2,
    });
    closeConfirm();
    expect(useConfirmStore.getState().active).toBeNull();
    expect(onConfirm2).not.toHaveBeenCalled();
  });
});
