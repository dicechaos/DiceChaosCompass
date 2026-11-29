import { cleanDocumentDisplayTitle } from "@/engine/wikiLinkSpine";
import { MIN_MAP_CELLS } from "@/engine/mapPresets";
import type {
  CanvasResizeRequest,
  DcMapDocument,
  MapScaleKind,
  WorldSubMapPin,
} from "@/types/map";

export interface HierarchyTreeNode {
  docId: string;
  title: string;
  scaleKind: MapScaleKind;
  parentLevelId?: string;
  parentPinId?: string;
  children: HierarchyTreeNode[];
}

export interface RealmHierarchyBucket {
  levelId: string;
  shortCode: string;
  name: string;
  accentColorHex?: string;
  children: HierarchyTreeNode[];
  /** Total nested descendants under this Realm (direct + grandchildren) */
  totalDescendants: number;
}

export interface DocumentBreadcrumbItem {
  docId: string;
  title: string;
  scaleKind: MapScaleKind;
  /** Parent Realm ID inside this ancestor doc that hosts the next child in the breadcrumb */
  childHostLevelId?: string;
  childHostLevelCode?: string;
  /** Pin ID inside this ancestor doc pointing at the next child */
  childHostPinId?: string;
}

/** Resolves the effective cartographic scale kind for any Compass document. */
export function getEffectiveMapScale(doc: DcMapDocument): MapScaleKind {
  if (doc.hierarchy?.scaleKind) return doc.hierarchy.scaleKind;
  if (doc.mode === "battlemap") return "battlemap";
  if (doc.id.startsWith("world-detail-")) return "region";
  return "world";
}

export function getMapScaleMeta(scale: MapScaleKind): {
  label: string;
  shortLabel: string;
  colorHex: string;
} {
  if (scale === "world") {
    return { label: "World Atlas", shortLabel: "WORLD", colorHex: "#E5A93C" };
  }
  if (scale === "region") {
    return { label: "Regional Atlas", shortLabel: "REGION", colorHex: "#38BDF8" };
  }
  if (scale === "city") {
    return { label: "City / Local Map", shortLabel: "CITY", colorHex: "#34D399" };
  }
  return { label: "Battlemap", shortLabel: "BATTLE", colorHex: "#F59E0B" };
}

/** Returns true if making `childDocId` a child of `parentDocId` would create a cycle. */
export function wouldCreateHierarchyCycle(
  documents: readonly DcMapDocument[],
  parentDocId: string,
  childDocId: string,
): boolean {
  if (parentDocId === childDocId) return true;
  const byId = new Map(documents.map((d) => [d.id, d]));
  const visited = new Set<string>([childDocId]);
  let cursor: string | undefined = parentDocId;
  while (cursor) {
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = byId.get(cursor)?.hierarchy?.parentDocId;
  }
  return false;
}

/** Collects all sub-map pins across all Realms of a World document with their owning Realm ID. */
function collectAllWorldPinsWithRealm(
  doc: DcMapDocument,
): Array<{ levelId: string; pin: WorldSubMapPin }> {
  if (doc.mode !== "world") return [];
  const out: Array<{ levelId: string; pin: WorldSubMapPin }> = [];
  const seenLevels = new Set<string>();
  const addPlane = (lvId: string, pins: WorldSubMapPin[] | undefined) => {
    if (!pins?.length) return;
    for (const pin of pins) {
      out.push({ levelId: pin.levelId ?? lvId, pin });
    }
  };
  if (doc.world) {
    seenLevels.add(doc.activeLevelId);
    addPlane(doc.activeLevelId, doc.world.subMapPins);
  }
  if (doc.worldRealms) {
    for (const [lvId, plane] of Object.entries(doc.worldRealms)) {
      if (seenLevels.has(lvId) || !plane) continue;
      seenLevels.add(lvId);
      addPlane(lvId, plane.subMapPins);
    }
  }
  return out;
}

/**
 * Builds the nested per-Realm hierarchy tree (`Realm → Region → City → Battlemap`) for a
 * given World Atlas document, combining explicit `hierarchy.parentDocId` links and legacy
 * `WorldSubMapPin.targetDocId` links with cycle guards.
 */
export function buildRealmHierarchyBuckets(
  documents: readonly DcMapDocument[],
  rootDoc: DcMapDocument,
): RealmHierarchyBucket[] {
  const byId = new Map(documents.map((d) => [d.id, d]));

  // Map parentDocId -> list of direct child docs (with optional parentLevelId & parentPinId)
  const childrenByParent = new Map<
    string,
    Array<{ doc: DcMapDocument; parentLevelId?: string; parentPinId?: string }>
  >();

  const registerEdge = (
    parentId: string,
    child: DcMapDocument,
    parentLevelId?: string,
    parentPinId?: string,
  ) => {
    if (parentId === child.id) return;
    let list = childrenByParent.get(parentId);
    if (!list) {
      list = [];
      childrenByParent.set(parentId, list);
    }
    const existing = list.find((item) => item.doc.id === child.id);
    if (existing) {
      if (!existing.parentLevelId && parentLevelId) existing.parentLevelId = parentLevelId;
      if (!existing.parentPinId && parentPinId) existing.parentPinId = parentPinId;
      return;
    }
    list.push({ doc: child, parentLevelId, parentPinId });
  };

  // 1. Explicit `doc.hierarchy.parentDocId` links
  for (const doc of documents) {
    const pid = doc.hierarchy?.parentDocId;
    if (pid && byId.has(pid)) {
      registerEdge(pid, doc, doc.hierarchy?.parentLevelId, doc.hierarchy?.parentPinId);
    }
  }

  // 2. Fallback: legacy `WorldSubMapPin.targetDocId` links on World docs where child lacked `hierarchy`
  for (const doc of documents) {
    if (doc.mode !== "world") continue;
    for (const { levelId, pin } of collectAllWorldPinsWithRealm(doc)) {
      if (!pin.targetDocId) continue;
      const targetDoc = byId.get(pin.targetDocId);
      if (!targetDoc) continue;
      if (targetDoc.hierarchy?.parentDocId && targetDoc.hierarchy.parentDocId !== doc.id) {
        continue;
      }
      registerEdge(doc.id, targetDoc, levelId, pin.id);
    }
  }

  const scaleSortRank: Record<MapScaleKind, number> = {
    world: 0,
    region: 1,
    city: 2,
    battlemap: 3,
  };

  const buildNode = (
    doc: DcMapDocument,
    ancestry: Set<string>,
    parentLevelId?: string,
    parentPinId?: string,
  ): HierarchyTreeNode => {
    const nextAncestry = new Set(ancestry);
    nextAncestry.add(doc.id);
    const rawKids = (childrenByParent.get(doc.id) ?? []).filter(
      (k) => !nextAncestry.has(k.doc.id),
    );
    rawKids.sort((a, b) => {
      const ra = scaleSortRank[getEffectiveMapScale(a.doc)];
      const rb = scaleSortRank[getEffectiveMapScale(b.doc)];
      if (ra !== rb) return ra - rb;
      return cleanDocumentDisplayTitle(a.doc.meta.title).localeCompare(
        cleanDocumentDisplayTitle(b.doc.meta.title),
      );
    });
    return {
      docId: doc.id,
      title: cleanDocumentDisplayTitle(doc.meta.title),
      scaleKind: getEffectiveMapScale(doc),
      parentLevelId,
      parentPinId,
      children: rawKids.map((k) =>
        buildNode(k.doc, nextAncestry, k.parentLevelId, k.parentPinId),
      ),
    };
  };

  const countTree = (nodes: readonly HierarchyTreeNode[]): number => {
    let total = 0;
    for (const n of nodes) {
      total += 1 + countTree(n.children);
    }
    return total;
  };

  const rootChildren = childrenByParent.get(rootDoc.id) ?? [];
  const defaultLevelId = rootDoc.levels[0]?.id ?? rootDoc.activeLevelId;
  const validLevelIds = new Set(rootDoc.levels.map((lv) => lv.id));

  return rootDoc.levels.map((lv) => {
    const matching = rootChildren.filter((c) => {
      const targetLv =
        c.parentLevelId && validLevelIds.has(c.parentLevelId)
          ? c.parentLevelId
          : defaultLevelId;
      return targetLv === lv.id;
    });
    matching.sort((a, b) => {
      const ra = scaleSortRank[getEffectiveMapScale(a.doc)];
      const rb = scaleSortRank[getEffectiveMapScale(b.doc)];
      if (ra !== rb) return ra - rb;
      return cleanDocumentDisplayTitle(a.doc.meta.title).localeCompare(
        cleanDocumentDisplayTitle(b.doc.meta.title),
      );
    });
    const rootAncestry = new Set<string>([rootDoc.id]);
    const treeNodes = matching.map((m) =>
      buildNode(m.doc, rootAncestry, lv.id, m.parentPinId),
    );
    return {
      levelId: lv.id,
      shortCode: lv.shortCode,
      name: lv.name,
      accentColorHex: lv.accentColorHex,
      children: treeNodes,
      totalDescendants: countTree(treeNodes),
    };
  });
}

/**
 * Walks parent links upward from `activeDocId` to produce an ordered root-to-active
 * breadcrumb chain (e.g. `Tro'fraderra (MAP) › Eldermere Region › Ruined Keep`).
 */
export function getDocumentBreadcrumbChain(
  documents: readonly DcMapDocument[],
  activeDocId: string,
): DocumentBreadcrumbItem[] {
  const byId = new Map(documents.map((d) => [d.id, d]));
  const active = byId.get(activeDocId);
  if (!active) return [];

  // Fallback reverse-pin lookup for legacy documents without explicit `hierarchy.parentDocId`
  const findImplicitParent = (
    childId: string,
  ): { parentDocId: string; parentLevelId?: string; parentPinId?: string } | null => {
    for (const d of documents) {
      if (d.id === childId || d.mode !== "world") continue;
      for (const { levelId, pin } of collectAllWorldPinsWithRealm(d)) {
        if (pin.targetDocId === childId) {
          return { parentDocId: d.id, parentLevelId: levelId, parentPinId: pin.id };
        }
      }
    }
    return null;
  };

  const chain: DocumentBreadcrumbItem[] = [
    {
      docId: active.id,
      title: cleanDocumentDisplayTitle(active.meta.title),
      scaleKind: getEffectiveMapScale(active),
    },
  ];
  const visited = new Set<string>([active.id]);
  let cursor: DcMapDocument | undefined = active;

  while (cursor) {
    let parentId = cursor.hierarchy?.parentDocId;
    let parentLevelId = cursor.hierarchy?.parentLevelId;
    let parentPinId = cursor.hierarchy?.parentPinId;

    if (!parentId || !byId.has(parentId)) {
      const implicit = findImplicitParent(cursor.id);
      if (!implicit) break;
      parentId = implicit.parentDocId;
      parentLevelId = implicit.parentLevelId;
      parentPinId = implicit.parentPinId;
    }

    if (visited.has(parentId)) break;
    const parentDoc = byId.get(parentId);
    if (!parentDoc) break;
    visited.add(parentId);

    const hostLevel = parentLevelId
      ? parentDoc.levels.find((lv) => lv.id === parentLevelId)
      : parentDoc.levels[0];

    chain.unshift({
      docId: parentDoc.id,
      title: cleanDocumentDisplayTitle(parentDoc.meta.title),
      scaleKind: getEffectiveMapScale(parentDoc),
      childHostLevelId: hostLevel?.id,
      childHostLevelCode: hostLevel?.shortCode,
      childHostPinId: parentPinId,
    });
    cursor = parentDoc;
  }

  return chain;
}

/**
 * Converts a dragged world-cell rectangle `{ x0, y0, x1, y1 }` into an undoable
 * `CanvasResizeRequest` (`pad_crop`) for `resizeActiveDocumentCanvas`.
 */
export function computeInPlaceCropRequest(
  doc: DcMapDocument,
  bounds: { x0: number; y0: number; x1: number; y1: number },
): CanvasResizeRequest | null {
  const oldW = Math.round(doc.canvas.widthCells);
  const oldH = Math.round(doc.canvas.heightCells);
  const minX = Math.max(0, Math.min(oldW, Math.floor(Math.min(bounds.x0, bounds.x1))));
  const maxX = Math.max(0, Math.min(oldW, Math.ceil(Math.max(bounds.x0, bounds.x1))));
  const minY = Math.max(0, Math.min(oldH, Math.floor(Math.min(bounds.y0, bounds.y1))));
  const maxY = Math.max(0, Math.min(oldH, Math.ceil(Math.max(bounds.y0, bounds.y1))));

  const targetW = maxX - minX;
  const targetH = maxY - minY;
  if (targetW < MIN_MAP_CELLS || targetH < MIN_MAP_CELLS) {
    return null;
  }
  const left = -minX;
  const right = -(oldW - maxX);
  const top = -minY;
  const bottom = -(oldH - maxY);
  if (left === 0 && right === 0 && top === 0 && bottom === 0) {
    return null;
  }

  return {
    deltas: { top, right, bottom, left },
    worldStrategy: "pad_crop",
    pruneOutsideItems: true,
  };
}

/**
 * Finds the most prominent settlement/region label inside a dragged crop rectangle
 * to suggest a smart default title in the Crop Action Popover.
 */
export function suggestCropRegionTitle(
  doc: DcMapDocument,
  bounds: { x0: number; y0: number; x1: number; y1: number },
): string {
  const cleanDocTitle = cleanDocumentDisplayTitle(doc.meta.title);
  const world = doc.world;
  if (!world) return `${cleanDocTitle} — Region`;

  const minX = Math.min(bounds.x0, bounds.x1);
  const maxX = Math.max(bounds.x0, bounds.x1);
  const minY = Math.min(bounds.y0, bounds.y1);
  const maxY = Math.max(bounds.y0, bounds.y1);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  const inside = world.labels.filter(
    (l) => l.x >= minX && l.x <= maxX && l.y >= minY && l.y <= maxY && l.text.trim().length > 1,
  );
  if (inside.length === 0) return `${cleanDocTitle} — Region`;

  const categoryPriority: Record<string, number> = {
    continent: 5,
    region: 4,
    capital: 4,
    title: 3,
    city: 3,
    village: 2,
    landmark: 2,
    ocean: 1,
  };

  inside.sort((a, b) => {
    const pa = (categoryPriority[a.category] ?? 1) * 100 + a.fontSizePx;
    const pb = (categoryPriority[b.category] ?? 1) * 100 + b.fontSizePx;
    if (Math.abs(pb - pa) > 12) return pb - pa;
    return Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy);
  });

  const best = inside[0].text.replace(/\s+/g, " ").trim();
  return best || `${cleanDocTitle} — Region`;
}
