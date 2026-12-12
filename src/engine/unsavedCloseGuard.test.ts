import { describe, expect, it, vi } from "vitest";
import { createBlankMap } from "@/data/funicularShowcaseMap";
import type { ConfirmRequest } from "@/store/confirmStore";
import {
  buildUnsavedCloseConfirmCopy,
  createDesktopCloseGuardHandler,
  formatStudioWindowTitle,
  getUnsavedDocuments,
} from "./unsavedCloseGuard";

describe("unsavedCloseGuard — Browser & Tauri v2 Unsaved-Changes Close Protection", () => {
  it("identifies unsaved documents in tab order and formats clean vs dirty window titles", () => {
    const docA = { ...createBlankMap("Tavern_1F.dcmap"), id: "doc-a" };
    const docB = { ...createBlankMap("Dungeon_B1.dcmap"), id: "doc-b" };
    const docC = { ...createBlankMap("World_Atlas.dcmap"), id: "doc-c" };

    expect(getUnsavedDocuments([docA, docB, docC], {})).toEqual([]);
    expect(
      getUnsavedDocuments([docA, docB, docC], { "doc-a": false, "doc-b": true, "doc-c": true }).map(
        (d) => d.id,
      ),
    ).toEqual(["doc-b", "doc-c"]);

    expect(formatStudioWindowTitle("Tavern_1F.dcmap", false)).toBe(
      "Tavern_1F — Dice Chaos Compass",
    );
    expect(formatStudioWindowTitle("Tavern_1F.dcmap", true)).toBe(
      "● Tavern_1F — Dice Chaos Compass",
    );
    expect(formatStudioWindowTitle(undefined, true)).toBe("● Dice Chaos Compass");
  });

  it("builds tailored confirmation copy for single vs multiple unsaved maps", () => {
    const docA = createBlankMap("Tavern_1F.dcmap");
    const docB = createBlankMap("Dungeon_B1.dcmap");

    const single = buildUnsavedCloseConfirmCopy([docA]);
    expect(single.title).toBe('Unsaved changes in "Tavern_1F.dcmap"');
    expect(single.secondaryLabel).toBe("Save & Close");
    expect(single.items).toBeUndefined();

    const multi = buildUnsavedCloseConfirmCopy([docA, docB]);
    expect(multi.title).toBe("Unsaved changes in 2 maps");
    expect(multi.secondaryLabel).toBe("Save All & Close");
    expect(multi.items).toEqual(["Tavern_1F.dcmap", "Dungeon_B1.dcmap"]);
  });

  it("allows instant OS close when clean, and prompts with Save All / Discard / Cancel when dirty", async () => {
    const docA = { ...createBlankMap("Tavern_1F.dcmap"), id: "doc-a" };
    const docB = { ...createBlankMap("Dungeon_B1.dcmap"), id: "doc-b" };

    let dirtyMap: Record<string, boolean> = {};
    let activeConfirm: ConfirmRequest | null = null;
    const savedIds: string[] = [];
    let failDocB = false;
    const destroyWindow = vi.fn();

    const guard = createDesktopCloseGuardHandler({
      getDocuments: () => [docA, docB],
      getDirtyDocIds: () => dirtyMap,
      isConfirmOpen: () => activeConfirm !== null,
      openConfirm: (req) => {
        activeConfirm = req;
      },
      saveDocument: async (docId) => {
        if (docId === "doc-b" && failDocB) return false;
        savedIds.push(docId);
        dirtyMap = { ...dirtyMap, [docId]: false };
        return true;
      },
      destroyWindow,
    });

    // 1. Clean state -> does NOT call preventDefault, closes immediately
    const cleanEvt = { preventDefault: vi.fn() };
    guard.onCloseRequested(cleanEvt);
    expect(cleanEvt.preventDefault).not.toHaveBeenCalled();
    expect(activeConfirm).toBeNull();

    // 2. Dirty state -> prevents immediate close and opens 3-button Obsidian confirm dialog
    dirtyMap = { "doc-a": true, "doc-b": true };
    const dirtyEvt = { preventDefault: vi.fn() };
    guard.onCloseRequested(dirtyEvt);
    expect(dirtyEvt.preventDefault).toHaveBeenCalledTimes(1);
    expect(activeConfirm).not.toBeNull();
    expect(activeConfirm!.items).toEqual(["Tavern_1F.dcmap", "Dungeon_B1.dcmap"]);

    // 3. Re-entrancy guard: pressing X again while confirm dialog is open does not overwrite dialog
    const firstModal = activeConfirm;
    const dupEvt = { preventDefault: vi.fn() };
    guard.onCloseRequested(dupEvt);
    expect(dupEvt.preventDefault).toHaveBeenCalledTimes(1);
    expect(activeConfirm).toBe(firstModal);

    // 4. Clicking Save All & Close when user cancels 2nd file picker -> aborts close cleanly!
    failDocB = true;
    const aborted = await activeConfirm!.secondaryAction!.onAction();
    expect(aborted).toBe(false);
    expect(savedIds).toEqual(["doc-a"]);
    expect(destroyWindow).not.toHaveBeenCalled();
    expect(guard.isClosingConfirmed()).toBe(false);

    // 5. Clicking Save All & Close when all saves succeed -> destroys window cleanly!
    failDocB = false;
    const completed = await activeConfirm!.secondaryAction!.onAction();
    expect(completed).toBe(true);
    expect(destroyWindow).toHaveBeenCalledTimes(1);
    expect(guard.isClosingConfirmed()).toBe(true);

    // 6. Discard & Close path on a fresh guard destroys window immediately without saving
    const discardDestroy = vi.fn();
    let discardConfirm: ConfirmRequest | null = null;
    const saveSpy = vi.fn(async () => true);
    const guard2 = createDesktopCloseGuardHandler({
      getDocuments: () => [docA],
      getDirtyDocIds: () => ({ "doc-a": true }),
      isConfirmOpen: () => discardConfirm !== null,
      openConfirm: (req) => {
        discardConfirm = req;
      },
      saveDocument: saveSpy,
      destroyWindow: discardDestroy,
    });
    const ev2 = { preventDefault: vi.fn() };
    guard2.onCloseRequested(ev2);
    expect(ev2.preventDefault).toHaveBeenCalledTimes(1);
    await discardConfirm!.onConfirm();
    expect(saveSpy).not.toHaveBeenCalled();
    expect(discardDestroy).toHaveBeenCalledTimes(1);
  });
});
