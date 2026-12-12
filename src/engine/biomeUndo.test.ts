import { describe, expect, it, beforeEach } from "vitest";
import { useDocumentStore } from "@/store/documentStore";
import {
  computeBiomeSignature,
  getWorldAtmosphereMistSig,
} from "@/engine/worldRenderer";
import { isTextEditingTargetForUndo } from "@/App";
import type { WorldBiomeStroke } from "@/types/map";

function makeStroke(overrides: Partial<WorldBiomeStroke>): WorldBiomeStroke {
  return {
    id: overrides.id ?? `wb-test-${Math.random().toString(36).slice(2, 8)}`,
    points: overrides.points ?? [
      { x: 10, y: 10 },
      { x: 12, y: 10 },
      { x: 14, y: 10 },
    ],
    radiusCells: overrides.radiusCells ?? 1.8,
    colorHex: overrides.colorHex ?? "#C83E37",
    opacity: overrides.opacity ?? 0.8,
    softness: overrides.softness ?? 0.7,
    roughness: overrides.roughness ?? 0.4,
    seed: overrides.seed ?? 42,
    target: overrides.target ?? "land",
    pattern: overrides.pattern ?? "solid",
    blendMode: overrides.blendMode ?? "watercolor",
    patternScale: overrides.patternScale ?? 1.0,
    edgeNoise: overrides.edgeNoise ?? 0.55,
  };
}

describe("Biomes & Oceans Brush Undo / Redo & History Integrity", () => {
  beforeEach(() => {
    const st = useDocumentStore.getState();
    st.newWorldDocument({
      title: "Biome Undo Test Atlas",
      widthCells: 40,
      heightCells: 28,
      preset: "continents",
      themeId: "parchment",
      seed: 9001,
    });
  });

  it("supports clean undo/redo round-trips for land, ocean, both, and atmosphere strokes with exact renderer signatures", () => {
    const st = useDocumentStore.getState();
    const initialWorld = st.getActiveDoc().world!;
    const sig0 = computeBiomeSignature(initialWorld);
    const atmoSig0 = getWorldAtmosphereMistSig(initialWorld);

    const targets: Array<WorldBiomeStroke["target"]> = ["land", "ocean", "both", "atmosphere"];
    const sigHistory: string[] = [sig0];
    const atmoHistory: string[] = [atmoSig0];

    for (let i = 0; i < targets.length; i++) {
      useDocumentStore.getState().addWorldBiomeStroke(
        makeStroke({
          id: `wb-roundtrip-${i}`,
          target: targets[i],
          points: [
            { x: 8 + i * 4, y: 8 },
            { x: 10 + i * 4, y: 9 },
          ],
          colorHex: i === 1 ? "#1D8FA3" : "#B84A39",
        }),
      );
      const w = useDocumentStore.getState().getActiveDoc().world!;
      sigHistory.push(computeBiomeSignature(w));
      atmoHistory.push(getWorldAtmosphereMistSig(w));
    }

    expect(useDocumentStore.getState().undoStack.length).toBe(4);
    expect(useDocumentStore.getState().redoStack.length).toBe(0);
    // Ground signature must NOT change when adding an atmosphere stroke!
    expect(sigHistory[4]).toBe(sigHistory[3]);
    // Atmosphere signature MUST change when adding an atmosphere stroke!
    expect(atmoHistory[4]).not.toBe(atmoHistory[3]);

    // Undo all 4 strokes step by step
    for (let step = 3; step >= 0; step--) {
      useDocumentStore.getState().undo();
      const w = useDocumentStore.getState().getActiveDoc().world!;
      expect(computeBiomeSignature(w)).toBe(sigHistory[step]);
      expect(getWorldAtmosphereMistSig(w)).toBe(atmoHistory[step]);
    }
    expect(useDocumentStore.getState().undoStack.length).toBe(0);
    expect(useDocumentStore.getState().redoStack.length).toBe(4);

    // Redo all 4 strokes back
    for (let step = 1; step <= 4; step++) {
      useDocumentStore.getState().redo();
      const w = useDocumentStore.getState().getActiveDoc().world!;
      expect(computeBiomeSignature(w)).toBe(sigHistory[step]);
      expect(getWorldAtmosphereMistSig(w)).toBe(atmoHistory[step]);
    }
    expect(useDocumentStore.getState().undoStack.length).toBe(4);
    expect(useDocumentStore.getState().redoStack.length).toBe(0);
  });

  it("never creates phantom undo checkpoints when Biome Eraser misses strokes or hits the wrong target", () => {
    const st = useDocumentStore.getState();
    st.addWorldBiomeStroke(
      makeStroke({
        id: "wb-ocean-only",
        target: "ocean",
        points: [
          { x: 20, y: 14 },
          { x: 22, y: 14 },
        ],
      }),
    );
    expect(useDocumentStore.getState().undoStack.length).toBe(1);

    // 1. Empty space miss -> returns false, 0 checkpoints pushed
    const preMiss = useDocumentStore.getState().getActiveDoc();
    const hitEmpty = useDocumentStore.getState().eraseWorldBiomesInRadius({ x: 2, y: 2 }, 1.5, "ocean", false);
    expect(hitEmpty).toBe(false);
    expect(useDocumentStore.getState().undoStack.length).toBe(1);

    // 2. Wrong target miss (land eraser directly over ocean stroke) -> returns false, 0 checkpoints
    const hitWrongTarget = useDocumentStore.getState().eraseWorldBiomesInRadius({ x: 20, y: 14 }, 2.0, "land", false);
    expect(hitWrongTarget).toBe(false);
    expect(useDocumentStore.getState().getActiveDoc()).toBe(preMiss);
    expect(useDocumentStore.getState().undoStack.length).toBe(1);

    // 3. Deferred single-checkpoint drag: starts on empty space, then sweeps into the ocean stroke
    const preEraseDoc = useDocumentStore.getState().getActiveDoc();
    let checkpointed = false;
    const sweepPts = [
      { x: 4, y: 4 },
      { x: 20, y: 14 },
      { x: 22, y: 14 },
    ];
    for (const pt of sweepPts) {
      const hit = useDocumentStore.getState().eraseWorldBiomesInRadius(pt, 1.5, "ocean", false);
      if (hit && !checkpointed) {
        useDocumentStore.getState().pushHistorySnapshot(preEraseDoc);
        checkpointed = true;
      }
    }
    expect(checkpointed).toBe(true);
    expect(useDocumentStore.getState().undoStack.length).toBe(2);
    expect(useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.some((s) => s.id === "wb-ocean-only")).toBe(false);

    // Single undo restores the full ocean stroke; single redo re-erases it!
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.some((s) => s.id === "wb-ocean-only")).toBe(true);
    expect(useDocumentStore.getState().redoStack.length).toBe(1);

    useDocumentStore.getState().redo();
    expect(useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.some((s) => s.id === "wb-ocean-only")).toBe(false);
  });

  it("scopes undoLastWorldBiomeStroke to ground vs atmosphere so trailing fog never gets deleted in Biomes & Oceans", () => {
    const st = useDocumentStore.getState();
    st.addWorldBiomeStroke(makeStroke({ id: "wb-land-1", target: "land" }), false);
    st.addWorldBiomeStroke(makeStroke({ id: "wb-ocean-1", target: "ocean" }), false);
    st.addWorldBiomeStroke(makeStroke({ id: "wb-fog-tail", target: "atmosphere" }), false);

    // Popping ground stroke must skip the trailing atmosphere stroke and remove wb-ocean-1!
    const removedGround = useDocumentStore.getState().undoLastWorldBiomeStroke("ground");
    expect(removedGround).toBe(true);
    const idsAfterGround = useDocumentStore
      .getState()
      .getActiveDoc()
      .world!.biomeStrokes.map((s) => s.id);
    expect(idsAfterGround).toContain("wb-land-1");
    expect(idsAfterGround).toContain("wb-fog-tail");
    expect(idsAfterGround).not.toContain("wb-ocean-1");

    // Popping ground again removes wb-land-1, leaving only wb-fog-tail
    expect(useDocumentStore.getState().undoLastWorldBiomeStroke("ground")).toBe(true);
    // Third ground pop must return false and NEVER delete wb-fog-tail!
    const undoLenBeforeNoop = useDocumentStore.getState().undoStack.length;
    expect(useDocumentStore.getState().undoLastWorldBiomeStroke("ground")).toBe(false);
    expect(useDocumentStore.getState().undoStack.length).toBe(undoLenBeforeNoop);
    expect(useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.map((s) => s.id)).toContain("wb-fog-tail");

    // Scoped atmosphere pop removes wb-fog-tail cleanly
    expect(useDocumentStore.getState().undoLastWorldBiomeStroke("atmosphere")).toBe(true);
    expect(useDocumentStore.getState().getActiveDoc().world!.biomeStrokes.some((s) => s.id === "wb-fog-tail")).toBe(false);
  });

  it("invalidates computeBiomeSignature when interior stroke coordinates or IDs change even at identical point count", () => {
    const baseWorld = useDocumentStore.getState().getActiveDoc().world!;
    const strokeA1 = makeStroke({
      id: "wb-interior",
      target: "land",
      points: [
        { x: 10, y: 10 },
        { x: 12, y: 10 },
        { x: 14, y: 10 },
      ],
    });
    const strokeA2 = makeStroke({
      id: "wb-interior",
      target: "land",
      points: [
        { x: 10, y: 10 },
        { x: 16, y: 12 },
        { x: 20, y: 14 },
      ],
    });
    const tailStroke = makeStroke({ id: "wb-tail", target: "ocean" });

    const sig1 = computeBiomeSignature({ ...baseWorld, biomeStrokes: [strokeA1, tailStroke] });
    const sig2 = computeBiomeSignature({ ...baseWorld, biomeStrokes: [strokeA2, tailStroke] });
    expect(sig1).not.toBe(sig2);
  });

  it("allows Ctrl+Z / Ctrl+Y when a <select> dropdown has focus while blocking real text inputs", () => {
    const fakeEl = (tagName: string, extra: Record<string, unknown> = {}) =>
      ({ tagName, isContentEditable: false, ...extra }) as unknown as HTMLElement;

    expect(isTextEditingTargetForUndo(null)).toBe(false);
    expect(isTextEditingTargetForUndo(fakeEl("SELECT"))).toBe(false);
    expect(isTextEditingTargetForUndo(fakeEl("BUTTON"))).toBe(false);
    expect(isTextEditingTargetForUndo(fakeEl("INPUT", { type: "range" }))).toBe(false);
    expect(isTextEditingTargetForUndo(fakeEl("INPUT", { type: "color" }))).toBe(false);

    expect(isTextEditingTargetForUndo(fakeEl("TEXTAREA"))).toBe(true);
    expect(isTextEditingTargetForUndo(fakeEl("INPUT", { type: "text" }))).toBe(true);
    expect(isTextEditingTargetForUndo(fakeEl("INPUT", { type: "search" }))).toBe(true);
    expect(isTextEditingTargetForUndo(fakeEl("INPUT", { type: "number" }))).toBe(true);
    expect(isTextEditingTargetForUndo(fakeEl("DIV", { isContentEditable: true }))).toBe(true);
  });
});
