export type ToastTone = "info" | "success" | "warning";

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  durationMs: number;
  createdAt: number;
  updatedAt: number;
  count?: number;
}

export const MAX_VISIBLE_TOASTS = 4;

/**
 * Compute a readable auto-dismiss duration based on toast tone and message complexity.
 * Longer messages, warnings, and undo hints stay visible slightly longer so users never
 * miss actionable reminders like `Ctrl+Z to undo`.
 */
export function computeToastDurationMs(
  message: string,
  tone: ToastTone = "info",
): number {
  if (tone === "warning") return 4800;
  const trimmed = message.trim();
  if (trimmed.length >= 48 || /\b(ctrl\+z|undo)\b/i.test(trimmed)) {
    return 4600;
  }
  return 3800;
}

/**
 * Merge a newly pushed toast into the existing stack:
 * - Rapid identical toasts (same message + tone) coalesce into one refreshed entry
 *   with an incremented `count` instead of spamming duplicates across the map canvas.
 * - Keeps at most `maxToasts` items, dropping the oldest when full.
 */
export function coalesceToastList(
  existing: ToastItem[],
  incoming: ToastItem,
  maxToasts = MAX_VISIBLE_TOASTS,
): ToastItem[] {
  const matchIdx = existing.findIndex(
    (t) => t.message === incoming.message && t.tone === incoming.tone,
  );
  if (matchIdx >= 0) {
    const prev = existing[matchIdx];
    const refreshed: ToastItem = {
      ...prev,
      durationMs: incoming.durationMs,
      updatedAt: incoming.updatedAt,
      count: (prev.count ?? 1) + 1,
    };
    const withoutPrev = existing.filter((_, idx) => idx !== matchIdx);
    return [...withoutPrev.slice(-(maxToasts - 1)), refreshed];
  }
  return [...existing.slice(-(maxToasts - 1)), incoming];
}

export interface FallbackMapAnchorMetrics {
  bottomOffsetPx: number;
  rightOffsetPx: number;
  maxWidthPx: number;
}

/**
 * Pure fallback coordinate calculation for browsers without CSS Anchor Positioning.
 * Anchors the toast stack to the bottom-right corner inside the map viewport
 * (`.dc-viewport-wrap`), strictly above the Asset Vault drawer and optional hint pill,
 * while clamping safely inside narrow or short viewports (WCAG 1.4.10 Reflow).
 */
export function computeFallbackMapAnchor(
  mapRect: {
    top: number;
    right: number;
    bottom: number;
    left: number;
    width: number;
    height: number;
  },
  viewport: { width: number; height: number },
  bottomGapPx: number,
  rightGapPx = 16,
): FallbackMapAnchorMetrics {
  const safeViewportW = Math.max(320, viewport.width);
  const safeViewportH = Math.max(256, viewport.height);

  const rawBottom = Math.max(bottomGapPx, Math.round(safeViewportH - mapRect.bottom) + bottomGapPx);
  // Never push the toast stack above the map viewport's top HUD bar (~52px + pill height)
  const maxBottom = Math.max(
    bottomGapPx,
    Math.round(safeViewportH - mapRect.top - 96),
  );
  const bottomOffsetPx = Math.min(rawBottom, maxBottom);

  const rawRight = Math.max(rightGapPx, Math.round(safeViewportW - mapRect.right) + rightGapPx);
  const maxRight = Math.max(rightGapPx, safeViewportW - 236);
  const rightOffsetPx = Math.min(rawRight, maxRight);

  const availableW = Math.min(mapRect.width > 0 ? mapRect.width : safeViewportW, safeViewportW);
  const maxWidthPx = Math.max(200, Math.min(440, Math.round(availableW - rightGapPx * 2)));

  return { bottomOffsetPx, rightOffsetPx, maxWidthPx };
}
