import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useConfirmStore } from "@/store/confirmStore";
import { useDocumentStore, type ToastItem } from "@/store/documentStore";
import { computeFallbackMapAnchor } from "@/ui/common/toastUtils";

interface ToastTimerEntry {
  remainingMs: number;
  startedAt: number | null;
  updatedAt: number;
  timeoutId: number | null;
}

let cachedSupportsDisplayTransition: boolean | undefined;

/**
 * Runtime probe per modern-web-guidance `animate-to-from-top-layer`:
 * Firefox 129+ parses `transition-behavior: allow-discrete` without actually
 * transitioning `display`, so probe computed `display` directly.
 */
function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) {
    return cachedSupportsDisplayTransition;
  }
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  window.getComputedStyle(probe).display;
  probe.style.display = "none";
  cachedSupportsDisplayTransition =
    window.getComputedStyle(probe).display === "block";
  probe.remove();
  return cachedSupportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  if (typeof window === "undefined") return false;
  return (
    Boolean(window.CSS?.supports?.("overlay", "auto")) && canTransitionDisplay()
  );
}

function hasNativePopoverSupport(): boolean {
  return (
    typeof HTMLElement !== "undefined" &&
    Object.hasOwn(HTMLElement.prototype, "popover")
  );
}

/**
 * Map-area-anchored Top-Layer Toast Notification Stack (Option B — Bottom-Right of Map Canvas):
 * - Anchored directly to `.dc-viewport-wrap` via CSS Anchor Positioning (`--dc-map-viewport`)
 *   with a live `ResizeObserver` fallback for browsers without native `anchor()`.
 * - Uses `popover="manual"` so map clicks never light-dismiss toasts and stacking stays
 *   in the Top Layer cleanly above canvas overlays.
 * - Automatically lifts above the Asset Vault drawer (open, resized, or collapsed) and clears
 *   the bottom tool hint pill when hints are enabled.
 * - Suppresses toasts while a modal `<dialog>` is open and releases them smoothly on close.
 * - Pauses auto-dismiss while hovered or keyboard-focused, supports manual `×` dismissal with
 *   focus restoration, and announces messages via `document.ariaNotify()` with an ARIA live
 *   region fallback.
 */
export const StudioToastStack: React.FC = React.memo(() => {
  const toasts = useDocumentStore((s) => s.toasts);
  const dismissToast = useDocumentStore((s) => s.dismissToast);
  const showToolHints = useDocumentStore((s) => s.preferences.showToolHints);
  const referenceAlignActive = useDocumentStore(
    (s) => s.referenceAlignState !== null,
  );
  const vaultDrawerOpen = useDocumentStore((s) => s.vaultDrawerOpen);
  const hasAppModalOpen = useDocumentStore(
    (s) =>
      s.vaultExpandedModal ||
      s.exportModalOpen ||
      s.newMapModalOpen ||
      s.resizeMapModalOpen ||
      s.mapImportModalOpen ||
      s.preferencesModalOpen ||
      s.shortcutsModalOpen,
  );
  const hasConfirmOpen = useConfirmStore((s) => s.active !== null);
  const modalBlocking = hasAppModalOpen || hasConfirmOpen;

  const stackId = useId();
  const stackRef = useRef<HTMLDivElement>(null);
  const priorFocusRef = useRef<HTMLElement | null>(null);
  const timersRef = useRef<Map<string, ToastTimerEntry>>(new Map());
  const announcedRef = useRef<Map<string, number>>(new Map());
  const closeTokenRef = useRef(0);

  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [renderedToasts, setRenderedToasts] = useState<ToastItem[]>([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [fallbackMetrics, setFallbackMetrics] = useState({
    bottomOffsetPx: 304,
    rightOffsetPx: 316,
    maxWidthPx: 420,
  });

  const nativePopover = hasNativePopoverSupport();
  const hintPillVisible = showToolHints && !referenceAlignActive;
  const bottomGapPx = hintPillVisible ? 48 : 16;
  const shouldShow = toasts.length > 0 && !modalBlocking;
  const isPaused = isHovered || isFocused || modalBlocking;

  // 1. Track `.dc-viewport-wrap` live geometry for non-anchor browsers & max-width clamping
  const measureMapViewport = useCallback(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const wrap = document.querySelector<HTMLElement>(".dc-viewport-wrap");
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const next = computeFallbackMapAnchor(
      rect,
      { width: window.innerWidth, height: window.innerHeight },
      bottomGapPx,
      16,
    );
    setFallbackMetrics((prev) =>
      prev.bottomOffsetPx === next.bottomOffsetPx &&
      prev.rightOffsetPx === next.rightOffsetPx &&
      prev.maxWidthPx === next.maxWidthPx
        ? prev
        : next,
    );
  }, [bottomGapPx]);

  useEffect(() => {
    measureMapViewport();
    const wrap = document.querySelector<HTMLElement>(".dc-viewport-wrap");
    let ro: ResizeObserver | null = null;
    if (wrap && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => measureMapViewport());
      ro.observe(wrap);
    }
    window.addEventListener("resize", measureMapViewport);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measureMapViewport);
    };
  }, [measureMapViewport, vaultDrawerOpen]);

  // 2. Sync visible toast snapshot and top-layer popover show/hide with exit fallback
  useEffect(() => {
    const el = stackRef.current;
    if (shouldShow) {
      closeTokenRef.current += 1;
      setRenderedToasts(toasts);
      if (el) {
        el.removeAttribute("data-closing");
        if (nativePopover) {
          try {
            if (!el.matches(":popover-open")) {
              el.showPopover();
            }
          } catch {
            // Ignore InvalidStateError if already open or detached during unmount
          }
        }
      }
      return;
    }

    // Closing or temporarily suppressed by an open modal dialog
    const myToken = ++closeTokenRef.current;
    if (!el) {
      setRenderedToasts([]);
      return;
    }

    if (modalBlocking) {
      el.removeAttribute("data-closing");
      if (nativePopover) {
        try {
          if (el.matches(":popover-open")) {
            el.hidePopover();
          }
        } catch {
          // Safe ignore
        }
      }
      setRenderedToasts([]);
      return;
    }

    const closeStack = async () => {
      if (nativePopover) {
        const isOpen = (() => {
          try {
            return el.matches(":popover-open");
          } catch {
            return false;
          }
        })();
        if (!isOpen) {
          if (closeTokenRef.current === myToken) setRenderedToasts([]);
          return;
        }
        if (!supportsTopLayerExit()) {
          el.setAttribute("data-closing", "");
          const animations =
            typeof el.getAnimations === "function"
              ? el.getAnimations({ subtree: true })
              : [];
          if (animations.length > 0) {
            await Promise.race([
              Promise.allSettled(animations.map((a) => a.finished)),
              new Promise((r) => window.setTimeout(r, 320)),
            ]);
          }
          if (closeTokenRef.current !== myToken || !el.hasAttribute("data-closing")) {
            return;
          }
          el.removeAttribute("data-closing");
        }
        try {
          el.hidePopover();
        } catch {
          // Safe ignore
        }
        if (supportsTopLayerExit()) {
          // Wait briefly for native overlay/display fade before emptying inner cards
          await new Promise((r) => window.setTimeout(r, 200));
        }
      }
      if (closeTokenRef.current === myToken) {
        setRenderedToasts([]);
      }
    };

    void closeStack();
  }, [shouldShow, toasts, modalBlocking, nativePopover]);

  // Reset hover/focus pause flags whenever the queue empties so dismissed elements
  // (which may not fire mouseleave on display: none) never leave future toasts paused.
  useEffect(() => {
    if (toasts.length === 0) {
      setIsHovered(false);
      setIsFocused(false);
    }
  }, [toasts.length]);

  // 3. Manage per-toast auto-dismiss timers with hover, keyboard-focus, and modal pause
  useEffect(() => {
    const map = timersRef.current;
    const activeIds = new Set(toasts.map((t) => t.id));

    // Prune dismissed toasts
    for (const [id, entry] of map.entries()) {
      if (!activeIds.has(id)) {
        if (entry.timeoutId !== null) window.clearTimeout(entry.timeoutId);
        map.delete(id);
      }
    }

    const now = Date.now();
    for (const toast of toasts) {
      const existing = map.get(toast.id);
      if (!existing || existing.updatedAt !== toast.updatedAt) {
        if (existing?.timeoutId !== null && existing?.timeoutId !== undefined) {
          window.clearTimeout(existing.timeoutId);
        }
        const entry: ToastTimerEntry = {
          remainingMs: toast.durationMs,
          startedAt: null,
          updatedAt: toast.updatedAt,
          timeoutId: null,
        };
        if (!isPaused) {
          entry.startedAt = now;
          entry.timeoutId = window.setTimeout(() => {
            dismissToast(toast.id);
          }, entry.remainingMs);
        }
        map.set(toast.id, entry);
      } else if (isPaused && existing.timeoutId !== null) {
        window.clearTimeout(existing.timeoutId);
        const elapsed =
          existing.startedAt !== null ? now - existing.startedAt : 0;
        existing.remainingMs = Math.max(1200, existing.remainingMs - elapsed);
        existing.startedAt = null;
        existing.timeoutId = null;
      } else if (!isPaused && existing.timeoutId === null) {
        existing.startedAt = now;
        existing.timeoutId = window.setTimeout(() => {
          dismissToast(toast.id);
        }, existing.remainingMs);
      }
    }
  }, [toasts, isPaused, dismissToast]);

  // Clear all timers on unmount
  useEffect(() => {
    const map = timersRef.current;
    return () => {
      for (const entry of map.values()) {
        if (entry.timeoutId !== null) window.clearTimeout(entry.timeoutId);
      }
      map.clear();
    };
  }, []);

  // 4. Announce visible toast messages via document.ariaNotify() or fallback live region
  useEffect(() => {
    if (modalBlocking) return;
    const announced = announcedRef.current;
    const activeIds = new Set(toasts.map((t) => t.id));
    for (const id of announced.keys()) {
      if (!activeIds.has(id)) announced.delete(id);
    }

    const docWithNotify = document as Document & {
      ariaNotify?: (
        message: string,
        options?: { priority?: "normal" | "high" },
      ) => void;
    };

    for (const toast of toasts) {
      if (announced.get(toast.id) === toast.updatedAt) continue;
      announced.set(toast.id, toast.updatedAt);

      if (typeof docWithNotify.ariaNotify === "function") {
        try {
          docWithNotify.ariaNotify(toast.message, {
            priority: toast.tone === "warning" ? "high" : "normal",
          });
        } catch {
          setLiveAnnouncement(toast.message);
        }
      } else {
        // Reset briefly if repeating identical wording so screen readers announce again
        setLiveAnnouncement((prev) =>
          prev === toast.message ? `${toast.message}\u00A0` : toast.message,
        );
      }
    }
  }, [toasts, modalBlocking]);

  const handleFocusCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      setIsFocused(true);
      const related = e.relatedTarget;
      if (
        related instanceof HTMLElement &&
        !stackRef.current?.contains(related)
      ) {
        priorFocusRef.current = related;
      }
    },
    [],
  );

  const handleBlurCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      const next = e.relatedTarget;
      if (!next || !stackRef.current?.contains(next as Node)) {
        setIsFocused(false);
      }
    },
    [],
  );

  const handleManualDismiss = useCallback(
    (id: string, index: number, e: React.MouseEvent<HTMLButtonElement>) => {
      const wasFocused = Boolean(
        stackRef.current?.contains(document.activeElement),
      );
      const triggeredByKeyboard = e.detail === 0;
      dismissToast(id);

      if (wasFocused) {
        window.requestAnimationFrame(() => {
          const remaining = Array.from(
            stackRef.current?.querySelectorAll<HTMLButtonElement>(
              ".dc-toast-close",
            ) ?? [],
          );
          if (remaining.length > 0) {
            remaining[Math.min(index, remaining.length - 1)]?.focus({
              preventScroll: true,
            });
          } else {
            setIsFocused(false);
            if (triggeredByKeyboard && priorFocusRef.current?.isConnected) {
              priorFocusRef.current.focus({ preventScroll: true });
            }
            priorFocusRef.current = null;
          }
        });
      }
    },
    [dismissToast],
  );

  const stackStyle = {
    "--dc-toast-bottom-gap": `${bottomGapPx}px`,
    "--dc-toast-fallback-bottom": `${fallbackMetrics.bottomOffsetPx}px`,
    "--dc-toast-fallback-right": `${fallbackMetrics.rightOffsetPx}px`,
    "--dc-toast-max-width": `${fallbackMetrics.maxWidthPx}px`,
  } as React.CSSProperties;

  return (
    <div
      className="dc-toast-region"
      role="region"
      aria-label="Studio notifications"
    >
      {/* Pre-mounted accessible fallback live region with preceding context per modern-web-guidance */}
      <p className="dc-visually-hidden">Studio notifications</p>
      <div
        className="dc-visually-hidden"
        aria-live="polite"
        aria-atomic="true"
      >
        {liveAnnouncement}
      </div>

      <div
        id={stackId}
        ref={stackRef}
        className="dc-toast-stack"
        {...(nativePopover
          ? ({ popover: "manual" } as Record<string, string>)
          : {})}
        data-open={shouldShow ? "true" : "false"}
        style={stackStyle}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
      >
        {renderedToasts.map((t, idx) => {
          const ToneIcon =
            t.tone === "success"
              ? CheckCircle2
              : t.tone === "warning"
                ? AlertTriangle
                : Info;
          return (
            <div key={t.id} className={`dc-toast ${t.tone}`}>
              <span className="dc-toast-icon" aria-hidden="true">
                <ToneIcon size={15} strokeWidth={2.2} />
              </span>
              <span className="dc-toast-body">
                <span className="dc-toast-message">{t.message}</span>
                {(t.count ?? 1) > 1 && (
                  <span
                    className="dc-toast-count"
                    aria-label={`repeated ${t.count} times`}
                  >
                    ×{t.count}
                  </span>
                )}
              </span>
              <button
                type="button"
                className="dc-toast-close"
                aria-label="Dismiss notification"
                title="Dismiss notification"
                onClick={(e) => handleManualDismiss(t.id, idx, e)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});
