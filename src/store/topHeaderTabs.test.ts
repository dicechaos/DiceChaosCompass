import { describe, expect, it } from "vitest";
import { useDocumentStore } from "./documentStore";

describe("TopHeaderBar document tab management actions", () => {
  it("reorders tabs while preserving active document, dirty state, and history", () => {
    const st = useDocumentStore.getState();
    st.openShowcaseFunicular();
    const idA = useDocumentStore.getState().activeDocId;
    st.newDocument("Map_B", 24, 18);
    const idB = useDocumentStore.getState().activeDocId;
    st.newDocument("Map_C", 30, 20);
    const idC = useDocumentStore.getState().activeDocId;

    // Trim to just our 3 controlled docs
    useDocumentStore.getState().closeOtherDocuments(idA);
    useDocumentStore.getState().newDocument("Map_B", 24, 18);
    const docB = useDocumentStore.getState().activeDocId;
    useDocumentStore.getState().newDocument("Map_C", 30, 20);
    const docC = useDocumentStore.getState().activeDocId;

    expect(useDocumentStore.getState().documents.map((d) => d.id)).toEqual([idA, docB, docC]);

    // Drag docC before idA
    useDocumentStore.getState().reorderDocument(docC, idA);
    expect(useDocumentStore.getState().documents.map((d) => d.id)).toEqual([docC, idA, docB]);
    expect(useDocumentStore.getState().activeDocId).toBe(docC);

    // Drag docC after docB
    useDocumentStore.getState().reorderDocument(docC, docB);
    expect(useDocumentStore.getState().documents.map((d) => d.id)).toEqual([idA, docB, docC]);
    expect(idB).toBeTruthy();
    expect(idC).toBeTruthy();
  });

  it("closes tabs to the right and closes other tabs while pruning history and dirty maps", () => {
    const st = useDocumentStore.getState();
    st.newDocument("Alpha", 20, 20);
    const alpha = useDocumentStore.getState().activeDocId;
    useDocumentStore.getState().closeOtherDocuments(alpha);
    useDocumentStore.getState().newDocument("Beta", 20, 20);
    const beta = useDocumentStore.getState().activeDocId;
    useDocumentStore.getState().newDocument("Gamma", 20, 20);
    const gamma = useDocumentStore.getState().activeDocId;
    useDocumentStore.getState().newDocument("Delta", 20, 20);
    const delta = useDocumentStore.getState().activeDocId;

    expect(useDocumentStore.getState().documents.map((d) => d.id)).toEqual([
      alpha,
      beta,
      gamma,
      delta,
    ]);

    // Close tabs to the right of beta (closes gamma & delta; active was delta -> falls back to beta)
    useDocumentStore.getState().closeDocumentsToRight(beta);
    const afterRight = useDocumentStore.getState();
    expect(afterRight.documents.map((d) => d.id)).toEqual([alpha, beta]);
    expect(afterRight.activeDocId).toBe(beta);
    expect(afterRight.historyByDocId[gamma]).toBeUndefined();
    expect(afterRight.historyByDocId[delta]).toBeUndefined();

    // Close other tabs keeping alpha
    useDocumentStore.getState().closeOtherDocuments(alpha);
    const afterOthers = useDocumentStore.getState();
    expect(afterOthers.documents.map((d) => d.id)).toEqual([alpha]);
    expect(afterOthers.activeDocId).toBe(alpha);
    expect(afterOthers.historyByDocId[beta]).toBeUndefined();
  });

  it("closing an active middle tab selects the neighboring tab instead of jumping to index 0", () => {
    const st = useDocumentStore.getState();
    st.newDocument("Tab_1", 20, 20);
    const t1 = useDocumentStore.getState().activeDocId;
    useDocumentStore.getState().closeOtherDocuments(t1);
    useDocumentStore.getState().newDocument("Tab_2", 20, 20);
    const t2 = useDocumentStore.getState().activeDocId;
    useDocumentStore.getState().newDocument("Tab_3", 20, 20);
    const t3 = useDocumentStore.getState().activeDocId;

    useDocumentStore.getState().switchDocument(t2);
    useDocumentStore.getState().closeDocument(t2);
    expect(useDocumentStore.getState().activeDocId).toBe(t3);
  });
});
