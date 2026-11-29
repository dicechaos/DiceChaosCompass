import type { LayerKind } from "@/types/map";

/** Visual bounding geometry for a single rendered row in the Layers dock (top-to-bottom order). */
export interface VisualLayerRowMetric {
  id: string;
  kind?: LayerKind | string;
  levelId?: string;
  top: number;
  bottom: number;
}

/** Resolved drop target relative to a sibling row, or null when the pointer sits on the dragged item's own slot. */
export interface LayerDropDecision {
  targetLayerId: string;
  placement: "above" | "below";
}

/**
 * Pure visual drop-target solver for top-to-bottom Layers dock drag-and-drop.
 *
 * Key invariants:
 * - Evaluates drop slots strictly against non-dragged sibling rows so the dragged row never
 *   creates dead zones or false drop lines on its adjacent neighbor.
 * - Clamps any drop below a pinned `world_biomes` foundation row to `"above"`.
 * - Suppresses true no-op slots (dropping back into the dragged row's original position on
 *   the same floor/realm) by returning `null`, so no misleading gold insertion bar renders.
 */
export function computeVisualLayerDropTarget(
  rows: readonly VisualLayerRowMetric[],
  sourceLayerId: string,
  clientY: number,
): LayerDropDecision | null {
  if (rows.length === 0) return null;

  const origVisualIdx = rows.findIndex((r) => r.id === sourceLayerId);
  const sourceRow = origVisualIdx >= 0 ? rows[origVisualIdx] : null;
  const others: Array<{ row: VisualLayerRowMetric; origIdx: number; midY: number }> = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.id === sourceLayerId) continue;
    others.push({
      row,
      origIdx: i,
      midY: (row.top + row.bottom) / 2,
    });
  }
  if (others.length === 0) return null;

  let chosen: { row: VisualLayerRowMetric; origIdx: number };
  let placement: "above" | "below";

  if (clientY < others[0].midY) {
    chosen = others[0];
    placement = "above";
  } else {
    let matched = false;
    chosen = others[others.length - 1];
    placement = "below";
    for (let i = 0; i < others.length - 1; i++) {
      if (clientY < others[i + 1].midY) {
        const splitY = (others[i].row.bottom + others[i + 1].row.top) / 2;
        if (clientY <= splitY) {
          chosen = others[i];
          placement = "below";
        } else {
          chosen = others[i + 1];
          placement = "above";
        }
        matched = true;
        break;
      }
    }
    if (!matched) {
      chosen = others[others.length - 1];
      placement = "below";
    }
  }

  // Never preview a drop below the pinned Ground Biomes foundation row
  if (chosen.row.kind === "world_biomes" && placement === "below") {
    placement = "above";
  }

  // Mirror moveLayerRelative's no-op check in visual top-to-bottom coordinates:
  // "above" inserts before the target in visual order; "below" inserts after it.
  if (origVisualIdx >= 0) {
    const crossesFloor =
      sourceRow?.levelId !== undefined &&
      chosen.row.levelId !== undefined &&
      sourceRow.levelId !== chosen.row.levelId;
    if (!crossesFloor) {
      const adjustedTarget = chosen.origIdx > origVisualIdx ? chosen.origIdx - 1 : chosen.origIdx;
      const finalVisualIdx = placement === "above" ? adjustedTarget : adjustedTarget + 1;
      if (finalVisualIdx === origVisualIdx) {
        return null;
      }
    }
  }

  return {
    targetLayerId: chosen.row.id,
    placement,
  };
}
