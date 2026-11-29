import { describe, expect, it } from "vitest";
import { createBlankMap } from "@/data/funicularShowcaseMap";
import { createTrofraderraWorldMap } from "@/data/trofraderraWorldMap";
import {
  buildRealmHierarchyBuckets,
  computeInPlaceCropRequest,
  getDocumentBreadcrumbChain,
  getEffectiveMapScale,
  suggestCropRegionTitle,
  wouldCreateHierarchyCycle,
} from "@/engine/mapHierarchy";
import { createDetailWorldFromBounds } from "@/engine/worldEngine";
import { useDocumentStore } from "@/store/documentStore";

describe("World Crop Studio & Per-Realm Map Hierarchy", () => {
  it("transforms Tro'fraderra biomeRasterBounds accurately into Regional and City cropped child maps", () => {
    const trof = createTrofraderraWorldMap();
    const origBounds = trof.world!.biomeRasterBounds!;
    expect(trof.world!.biomeRasterB64).toBeTruthy();

    // Crop a 20x15 region around the eastern archipelago
    const cropRect = { x0: 27, y0: 10, x1: 47, y1: 25 };
    const regionDoc = createDetailWorldFromBounds(trof, cropRect, "Eastern Wilds", {
      copyBiomes: true,
      copySymbols: true,
      copyLabels: true,
      copyVectors: true,
      scaleKind: "region",
    })!;
    expect(regionDoc).not.toBeNull();
    expect(regionDoc.hierarchy?.scaleKind).toBe("region");
    expect(regionDoc.hierarchy?.parentDocId).toBe(trof.id);
    expect(regionDoc.hierarchy?.parentLevelId).toBe(trof.activeLevelId);
    expect(regionDoc.referenceOverlay).toBeUndefined();
    expect(regionDoc.world!.biomeRasterB64).toBe(trof.world!.biomeRasterB64);

    // Exact linear coordinate mapping of biomeRasterBounds into cropped canvas space
    const scaleX = trof.canvas.widthCells / (cropRect.x1 - cropRect.x0);
    const scaleY = trof.canvas.heightCells / (cropRect.y1 - cropRect.y0);
    expect(regionDoc.world!.biomeRasterBounds!.x0).toBeCloseTo((origBounds.x0 - cropRect.x0) * scaleX, 3);
    expect(regionDoc.world!.biomeRasterBounds!.y0).toBeCloseTo((origBounds.y0 - cropRect.y0) * scaleY, 3);
    expect(regionDoc.world!.biomeRasterBounds!.x1).toBeCloseTo((origBounds.x1 - cropRect.x0) * scaleX, 3);
    expect(regionDoc.world!.biomeRasterBounds!.y1).toBeCloseTo((origBounds.y1 - cropRect.y0) * scaleY, 3);

    // City scale preset tightens scale bar and hides continent legend plaque
    const cityDoc = createDetailWorldFromBounds(trof, { x0: 20, y0: 16, x1: 26, y1: 20 }, "Passerrim City", {
      copyBiomes: false,
      scaleKind: "city",
    })!;
    expect(cityDoc.hierarchy?.scaleKind).toBe("city");
    expect(cityDoc.world!.biomeRasterB64).toBeUndefined();
    expect(cityDoc.world!.biomeRasterBounds).toBeUndefined();
    expect(cityDoc.world!.overlays.scaleBar.milesPerCell).toBeLessThan(
      regionDoc.world!.overlays.scaleBar.milesPerCell,
    );
    expect(cityDoc.world!.overlays.legend?.visible).toBe(false);

    // Smart crop title suggestion picks a real prominent label inside the dragged box
    const suggested = suggestCropRegionTitle(trof, { x0: 32, y0: 8, x1: 38, y1: 12 });
    expect(suggested.length).toBeGreaterThan(2);
    expect(suggested).not.toBe("Tro'fraderra — Region");
  });

  it("builds nested per-Realm hierarchy trees, links existing Battlemaps, rejects cycles, and resolves parent breadcrumbs", () => {
    const st = useDocumentStore.getState();
    st.openTrofraderraWorld();
    const trofId = useDocumentStore.getState().activeDocId;
    const surfaceRealmId = useDocumentStore.getState().getActiveDoc().activeLevelId;

    // 1. Create a Regional Atlas under MAP Surface
    const regionId = useDocumentStore.getState().createDetailWorldMap(
      { x0: 15, y0: 10, x1: 30, y1: 22 },
      "Heartland Region",
      { scaleKind: "region" },
    )!;
    expect(regionId).toBeTruthy();

    // 2. From inside Heartland Region, create a nested City Map
    const cityId = useDocumentStore.getState().createDetailWorldMap(
      { x0: 18, y0: 12, x1: 28, y1: 20 },
      "Heartland Capital",
      { scaleKind: "city" },
    )!;
    expect(cityId).toBeTruthy();

    // 3. Create an independent Battlemap and link it under Heartland Capital
    const keepDoc = createBlankMap("Citadel Gatehouse.dcmap", 36, 24);
    useDocumentStore.setState((s) => ({ documents: [...s.documents, keepDoc] }));
    const linked = useDocumentStore.getState().linkExistingDocumentToWorld(keepDoc.id, {
      point: { x: 22, y: 15 },
      createPin: true,
    });
    expect(linked).toBe(true);

    // 4. Attempting to link ancestor Tro'fraderra under its descendant Heartland Capital must fail (cycle guard!)
    expect(
      wouldCreateHierarchyCycle(useDocumentStore.getState().documents, cityId, trofId),
    ).toBe(true);
    expect(useDocumentStore.getState().linkExistingDocumentToWorld(trofId)).toBe(false);

    // 5. Verify full 4-level breadcrumb chain from Battlemap -> City -> Region -> Tro'fraderra
    const docs = useDocumentStore.getState().documents;
    const chain = getDocumentBreadcrumbChain(docs, keepDoc.id);
    expect(chain.map((c) => c.title)).toEqual([
      "Tro'fraderra",
      "Heartland Region",
      "Heartland Capital",
      "Citadel Gatehouse",
    ]);
    expect(chain.map((c) => c.scaleKind)).toEqual(["world", "region", "city", "battlemap"]);

    // 6. Verify per-Realm hierarchy bucket on Tro'fraderra nests Region -> City -> Battlemap
    const trofDoc = docs.find((d) => d.id === trofId)!;
    const buckets = buildRealmHierarchyBuckets(docs, trofDoc);
    const surfaceBucket = buckets.find((b) => b.levelId === surfaceRealmId)!;
    expect(surfaceBucket.totalDescendants).toBe(3);
    expect(surfaceBucket.children[0].docId).toBe(regionId);
    expect(surfaceBucket.children[0].children[0].docId).toBe(cityId);
    expect(surfaceBucket.children[0].children[0].children[0].docId).toBe(keepDoc.id);
    expect(getEffectiveMapScale(docs.find((d) => d.id === keepDoc.id)!)).toBe("battlemap");

    // 7. Unlinking detaches child without deleting the document
    useDocumentStore.getState().unlinkDocumentFromHierarchy(keepDoc.id);
    const docsAfterUnlink = useDocumentStore.getState().documents;
    expect(docsAfterUnlink.some((d) => d.id === keepDoc.id)).toBe(true);
    expect(getDocumentBreadcrumbChain(docsAfterUnlink, keepDoc.id).length).toBe(1);
  });

  it("supports undoable in-place World cropping via cropActiveWorldInPlace and Ctrl+Z undo", () => {
    useDocumentStore.getState().openTrofraderraWorld();
    const before = useDocumentStore.getState().getActiveDoc();
    expect(before.canvas.widthCells).toBe(54);
    expect(before.canvas.heightCells).toBe(37);

    // Tiny invalid box rejected cleanly
    expect(computeInPlaceCropRequest(before, { x0: 5, y0: 5, x1: 7, y1: 7 })).toBeNull();

    // Valid box crops canvas in place
    const ok = useDocumentStore.getState().cropActiveWorldInPlace({
      x0: 10,
      y0: 6,
      x1: 40,
      y1: 28,
    });
    expect(ok).toBe(true);
    const cropped = useDocumentStore.getState().getActiveDoc();
    expect(cropped.canvas.widthCells).toBe(30);
    expect(cropped.canvas.heightCells).toBe(22);

    // Undo cleanly restores full 54x37 canvas and original biomeRasterBounds
    useDocumentStore.getState().undo();
    const restored = useDocumentStore.getState().getActiveDoc();
    expect(restored.canvas.widthCells).toBe(54);
    expect(restored.canvas.heightCells).toBe(37);
    expect(restored.world!.biomeRasterBounds).toEqual(before.world!.biomeRasterBounds);
  });
});
