import { describe, expect, it } from "vitest";
import { createBlankMap } from "@/data/funicularShowcaseMap";
import { createHarvestHollowMap } from "@/data/harvestHollowMap";
import {
  buildDmNoteNumberMap,
  collectDocumentDmNotes,
  computeDmNotePinBounds,
  DM_NOTE_BADGES,
  DM_NOTE_BADGE_META,
  formatDmNotesMarkdownKey,
  getDmNoteBadgeMeta,
  isDefaultBadgeColor,
  truncateDmNoteTitle,
} from "@/engine/dmNoteMeta";
import { createLevelSnapshotDoc } from "@/engine/exportEngine";
import { useDocumentStore } from "@/store/documentStore";

describe("DM Notes Engine, Floor Scoping, Undo & Export Isolation", () => {
  it("provides metadata for all 8 semantic DM Note badges and recognizes default colors", () => {
    expect(DM_NOTE_BADGES).toEqual([
      "NOTE",
      "TRAP",
      "SECRET",
      "AMBUSH",
      "HAZARD",
      "TREASURE",
      "NPC",
      "LORE",
    ]);
    for (const b of DM_NOTE_BADGES) {
      const m = DM_NOTE_BADGE_META[b];
      expect(m.badge).toBe(b);
      expect(m.defaultColorHex).toMatch(/^#[0-9A-F]{6}$/i);
      expect(isDefaultBadgeColor(m.defaultColorHex)).toBe(true);
    }
    expect(isDefaultBadgeColor("#123456")).toBe(false);
    expect(getDmNoteBadgeMeta("UNKNOWN_LEGACY").badge).toBe("NOTE");
    expect(truncateDmNoteTitle("A".repeat(40), 20).length).toBeLessThanOrEqual(20);
  });

  it("collects numbered DM notes in explicit chronological story order (#1 2F -> #18 B1) and formats a Markdown Encounter Key", () => {
    const doc = createHarvestHollowMap();
    const entries = collectDocumentDmNotes(doc);
    expect(entries.length).toBe(18);
    expect(entries.map((e) => e.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
    ]);
    expect(entries[0].levelCode).toBe("2F");
    expect(entries[0].note.title).toContain("ACT 1 START");
    expect(entries[0].note.readAloud).toBeTruthy();
    expect(entries[4].levelCode).toBe("1F");
    expect(entries[4].note.title).toContain("Julian Ashcroft");
    expect(entries[5].note.title).toContain("Cursed Gobbler");
    expect(entries[17].levelCode).toBe("B1");
    expect(entries[17].note.title).toContain("CLIMAX");
    expect(entries[17].note.readAloud).toBeTruthy();

    const numMap = buildDmNoteNumberMap(doc);
    expect(numMap.size).toBe(entries.length);

    const md = formatDmNotesMarkdownKey(doc);
    expect(md).toContain("# DM Encounter Key — Harvest_Hollow_Manor");
    expect(md).toContain("## 2F —");
    expect(md).toContain("## 1F —");
    expect(md).toContain("## B1 —");
    expect(md.indexOf("## 2F —")).toBeLessThan(md.indexOf("## 1F —"));
    expect(md.indexOf("## 1F —")).toBeLessThan(md.indexOf("## B1 —"));
    expect(md).toContain("### #1 [NOTE] ACT 1 START");
    expect(md).toContain("### #18 [AMBUSH] CLIMAX");
    expect(md).toContain("> **Read Aloud:**");
  });

  it("computes consistent screen hit-bounds across pill, numbered, and icon display styles", () => {
    const note = { badge: "TRAP" as const, title: "Poison Dart Wall", body: "DC 14 Dex", readAloud: "" };
    for (const style of ["pill", "numbered", "icon"] as const) {
      const b = computeDmNotePinBounds(note, { x: 200, y: 150, scalePx: 40, style, pinNumber: 3 });
      expect(b.x0).toBeLessThan(200);
      expect(b.x1).toBeGreaterThan(200);
      expect(b.y0).toBeLessThan(150);
      expect(b.y1).toBeGreaterThan(150);
    }
  });

  it("isolates DM notes strictly per floor when creating on upper/lower floors, duplicating, moving, undoing & exporting", () => {
    const blank = createBlankMap();
    useDocumentStore.setState({
      documents: [blank],
      activeDocId: blank.id,
      selection: null,
      dmViewMode: false,
      dmNoteEditorTarget: null,
      undoStack: [],
      redoStack: [],
      historyByDocId: { [blank.id]: { undo: [], redo: [] } },
    });

    // 1. Add a 2F floor (which has no DM layer yet) and drop a DM note while in Player View
    useDocumentStore.getState().addLevelAbove();
    const docAfter2F = useDocumentStore.getState().getActiveDoc();
    const lv2F = docAfter2F.levels.find((lv) => lv.kind === "upper")!;
    expect(docAfter2F.activeLevelId).toBe(lv2F.id);

    const added = useDocumentStore.getState().addDmNote(
      {
        id: "dm-2f-test",
        x: 12,
        y: 8,
        badge: "TREASURE",
        title: "Hidden Attic Lockbox",
        body: "Contains 250 gp and silver skeleton key.",
        readAloud: "Loose floorboards rattle beneath your boots.",
        colorHex: "#EAB308",
      },
      { openEditor: true },
    );

    // Must auto-switch to DM View, open editor target, and place note strictly on a 2F DM layer (NOT 1F!)
    const stateAfterAdd = useDocumentStore.getState();
    expect(stateAfterAdd.dmViewMode).toBe(true);
    expect(stateAfterAdd.dmNoteEditorTarget).toEqual(added);
    const createdLayer = stateAfterAdd.getActiveDoc().layers.find((l) => l.id === added.layerId)!;
    expect(createdLayer.kind).toBe("dm_notes");
    expect(createdLayer.dmOnly).toBe(true);
    expect(createdLayer.levelId).toBe(lv2F.id);

    // 2. Edit title with recordHistory=true and verify Ctrl+Z Undo restores original title
    stateAfterAdd.updateDmNote(added.layerId, added.id, { title: "Renamed Lockbox" }, true);
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === added.layerId)
        ?.dmNotes?.find((n) => n.id === added.id)?.title,
    ).toBe("Renamed Lockbox");

    useDocumentStore.getState().undo();
    expect(
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === added.layerId)
        ?.dmNotes?.find((n) => n.id === added.id)?.title,
    ).toBe("Hidden Attic Lockbox");

    // 3. Duplicate DM Note (Ctrl+D)
    useDocumentStore.getState().duplicateSelection(1.5, 1.0);
    const notesAfterDup =
      useDocumentStore
        .getState()
        .getActiveDoc()
        .layers.find((l) => l.id === added.layerId)?.dmNotes ?? [];
    expect(notesAfterDup.length).toBe(2);
    expect(notesAfterDup[1].x).toBeCloseTo(13.5, 3);
    expect(notesAfterDup[1].y).toBeCloseTo(9.0, 3);
    expect(notesAfterDup[1].title).toContain("(Copy)");

    // 4. Move the duplicated note down to 1F and verify multi-floor export snapshot isolates DM layers per floor!
    const lv1F = useDocumentStore.getState().getActiveDoc().levels.find((lv) => lv.kind === "ground")!;
    useDocumentStore.getState().moveDmNoteToLevel(added.layerId, notesAfterDup[1].id, lv1F.id);

    const finalDoc = useDocumentStore.getState().getActiveDoc();
    const snap1F = createLevelSnapshotDoc(finalDoc, lv1F.id);
    const visibleDm1F = snap1F.layers.filter((l) => l.kind === "dm_notes" && l.visible);
    expect(visibleDm1F.every((l) => l.levelId === lv1F.id)).toBe(true);

    const snap2F = createLevelSnapshotDoc(finalDoc, lv2F.id);
    const visibleDm2F = snap2F.layers.filter((l) => l.kind === "dm_notes" && l.visible);
    expect(visibleDm2F.every((l) => l.levelId === lv2F.id)).toBe(true);
  });
});
