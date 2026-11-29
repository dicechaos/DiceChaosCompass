import React, { useCallback, useEffect, useId, useRef, useState } from "react";

export interface ContextMenuSubItem {
  type?: "item";
  id: string;
  label: string;
  shortcut?: string;
  checked?: boolean;
  danger?: boolean;
  disabled?: boolean;
  thumbnailUrl?: string;
  onSelect: () => void;
}

export type ContextMenuSubEntry =
  | { type: "separator" }
  | { type: "label"; id: string; label: string }
  | ContextMenuSubItem;

export type ContextMenuEntry =
  | { type: "separator" }
  | {
      type: "item";
      id: string;
      label: string;
      shortcut?: string;
      checked?: boolean;
      danger?: boolean;
      disabled?: boolean;
      thumbnailUrl?: string;
      onSelect: () => void;
    }
  | {
      type: "submenu";
      id: string;
      label: string;
      disabled?: boolean;
      thumbnailUrl?: string;
      items: ContextMenuSubEntry[];
    };

export interface ContextMenuState {
  open: boolean;
  x: number;
  y: number;
  ariaLabel: string;
  entries: ContextMenuEntry[];
}

interface ContextMenuProps {
  menu: ContextMenuState;
  onClose: () => void;
}

export interface FlyoutPlacement {
  left: number;
  top: number;
  side: "right" | "left" | "below";
}

/**
 * Pure viewport-aware side/flip/clamp placement for cascading flyout submenus
 * (used as the deterministic JS fallback when CSS Anchor Positioning is unavailable).
 */
export function computeFlyoutPosition(
  triggerRect: { left: number; right: number; top: number; bottom: number },
  flyoutSize: { width: number; height: number },
  viewport: { width: number; height: number },
  pad = 8,
): FlyoutPlacement {
  const gap = 3;
  const fitsRight = triggerRect.right + gap + flyoutSize.width <= viewport.width - pad;
  const fitsLeft = triggerRect.left - gap - flyoutSize.width >= pad;

  let side: "right" | "left" | "below";
  let left: number;
  let top: number;

  if (fitsRight) {
    side = "right";
    left = triggerRect.right + gap;
    top = triggerRect.top - 5;
  } else if (fitsLeft) {
    side = "left";
    left = triggerRect.left - gap - flyoutSize.width;
    top = triggerRect.top - 5;
  } else {
    side = "below";
    left = Math.max(pad, Math.min(triggerRect.left + 14, viewport.width - flyoutSize.width - pad));
    top = triggerRect.bottom + 2;
  }

  const clampedTop = Math.max(pad, Math.min(top, viewport.height - flyoutSize.height - pad));
  const clampedLeft = Math.max(pad, Math.min(left, viewport.width - flyoutSize.width - pad));
  return { left: Math.round(clampedLeft), top: Math.round(clampedTop), side };
}

function supportsNativeAnchoredSubmenus(): boolean {
  if (typeof CSS === "undefined" || typeof ToggleEvent === "undefined") return false;
  return (
    CSS.supports("position-area: block-end") &&
    "source" in ToggleEvent.prototype
  );
}

function getOwnMenuButtons(group: HTMLElement): HTMLButtonElement[] {
  return Array.from(group.querySelectorAll<HTMLButtonElement>("button")).filter(
    (btn) => btn.closest("[focusgroup]") === group && !btn.disabled,
  );
}

/**
 * Native Popover + focusgroup cascading context menu per modern-web-guidance `menu` & `context-menu`:
 * - Zero-size fixed anchor placeholder positioned at pointer coordinates
 * - True nested `popover="auto"` cascading flyout submenus (`▸`) directly after triggers
 * - CSS Anchor Positioning (`inline-end span-block-end` + `flip-inline, flip-block, --below`) with JS fallback
 * - Hover intent delay + CSS safe-triangle pointer bridge (`[data-bridge]::before`) for smooth diagonal travel
 * - Full keyboard navigation (`ArrowUp`/`ArrowDown`/`Home`/`End`/`ArrowRight`/`ArrowLeft`/`Escape` one level at a time)
 */
export const ContextMenu: React.FC<ContextMenuProps> = ({ menu, onClose }) => {
  const uid = useId();
  const anchorRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const submenuPopRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const submenuTriggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const hoverOpenTimerRef = useRef<number | null>(null);
  const bridgeCleanupRef = useRef<(() => void) | null>(null);
  const [openSubmenuId, setOpenSubmenuId] = useState<string | null>(null);

  const clearHoverTimer = useCallback(() => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
  }, []);

  const stopActiveBridge = useCallback(() => {
    if (bridgeCleanupRef.current) {
      bridgeCleanupRef.current();
      bridgeCleanupRef.current = null;
    }
  }, []);

  const closeAllSubmenus = useCallback(() => {
    clearHoverTimer();
    stopActiveBridge();
    submenuPopRefs.current.forEach((subPop) => {
      if (subPop.matches(":popover-open")) {
        try {
          subPop.hidePopover();
        } catch {
          // ignore
        }
      }
    });
    setOpenSubmenuId(null);
  }, [clearHoverTimer, stopActiveBridge]);

  const closeMenu = useCallback(() => {
    closeAllSubmenus();
    const pop = popoverRef.current;
    if (pop && pop.matches(":popover-open")) {
      try {
        pop.hidePopover();
      } catch {
        // ignore
      }
    }
    onClose();
  }, [closeAllSubmenus, onClose]);

  const openSubmenu = useCallback(
    (submenuId: string, focusFirstItem = false) => {
      clearHoverTimer();
      stopActiveBridge();
      const trigger = submenuTriggerRefs.current.get(submenuId);
      const subPop = submenuPopRefs.current.get(submenuId);
      if (!trigger || !subPop || trigger.disabled) return;

      // Close any other open sibling submenu cleanly
      submenuPopRefs.current.forEach((otherPop, otherId) => {
        if (otherId !== submenuId && otherPop.matches(":popover-open")) {
          try {
            otherPop.hidePopover();
          } catch {
            // ignore
          }
        }
      });

      if (!subPop.matches(":popover-open")) {
        try {
          (
            subPop as HTMLElement & { showPopover: (opts?: { source?: Element }) => void }
          ).showPopover({ source: trigger });
        } catch {
          try {
            subPop.showPopover();
          } catch {
            // ignore
          }
        }
      }

      if (!supportsNativeAnchoredSubmenus()) {
        requestAnimationFrame(() => {
          if (!subPop.matches(":popover-open")) return;
          const tRect = trigger.getBoundingClientRect();
          const sRect = subPop.getBoundingClientRect();
          const pos = computeFlyoutPosition(
            tRect,
            { width: sRect.width || 240, height: sRect.height || 120 },
            { width: window.innerWidth, height: window.innerHeight },
          );
          subPop.style.left = `${pos.left}px`;
          subPop.style.top = `${pos.top}px`;
        });
      }

      setOpenSubmenuId(submenuId);

      if (focusFirstItem) {
        requestAnimationFrame(() => {
          const innerGroup = subPop.querySelector<HTMLElement>("[focusgroup]");
          if (!innerGroup) return;
          const items = getOwnMenuButtons(innerGroup);
          items[0]?.focus({ preventScroll: true });
        });
      }
    },
    [clearHoverTimer, stopActiveBridge],
  );

  const startSafeTriangleBridge = useCallback(
    (submenuId: string, event: React.PointerEvent<HTMLButtonElement>) => {
      if (typeof window === "undefined") return;
      if (!window.matchMedia("(hover: hover)").matches) return;
      const subPop = submenuPopRefs.current.get(submenuId);
      if (!subPop || !subPop.matches(":popover-open")) return;

      const rect = subPop.getBoundingClientRect();
      const left = event.clientX < rect.left;
      // Skip if submenu fell into `--below` placement (no side edge)
      if (!left && event.clientX <= rect.right) return;

      stopActiveBridge();
      subPop.style.setProperty("--pointer-x", `${event.clientX - rect.left}px`);
      subPop.style.setProperty("--pointer-y", `${event.clientY - rect.top}px`);
      subPop.dataset.bridge = "";

      let lastX = event.clientX;
      let idleTimer: number | null = null;

      const stop = () => {
        if (idleTimer !== null) {
          window.clearTimeout(idleTimer);
          idleTimer = null;
        }
        subPop.removeEventListener("pointermove", onBridgeMove);
        subPop.removeAttribute("data-bridge");
        if (bridgeCleanupRef.current === stop) {
          bridgeCleanupRef.current = null;
        }
      };

      const onBridgeMove = (ev: PointerEvent) => {
        // Reached an item inside the submenu, or turned horizontally away from the submenu
        if (ev.target !== subPop || (left ? ev.clientX < lastX - 1 : ev.clientX > lastX + 1)) {
          stop();
          return;
        }
        lastX = ev.clientX;
        if (idleTimer !== null) window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(stop, 300);
      };

      idleTimer = window.setTimeout(stop, 300);
      subPop.addEventListener("pointermove", onBridgeMove);
      subPop.addEventListener("toggle", stop, { once: true });
      bridgeCleanupRef.current = stop;
    },
    [stopActiveBridge],
  );

  // Open/close root popover and keep it clamped inside the viewport
  useEffect(() => {
    const pop = popoverRef.current;
    const anchor = anchorRef.current;
    if (!pop || !anchor) return;

    closeAllSubmenus();

    if (menu.open) {
      anchor.style.left = `${menu.x}px`;
      anchor.style.top = `${menu.y}px`;
      try {
        (pop as HTMLElement & { showPopover: (opts?: { source?: Element }) => void }).showPopover({
          source: anchor,
        });
      } catch {
        try {
          pop.showPopover();
        } catch {
          // ignore
        }
      }

      requestAnimationFrame(() => {
        const rect = pop.getBoundingClientRect();
        const pad = 8;
        const clampedX = Math.max(pad, Math.min(menu.x, window.innerWidth - rect.width - pad));
        const clampedY = Math.max(pad, Math.min(menu.y, window.innerHeight - rect.height - pad));
        if (!supportsNativeAnchoredSubmenus()) {
          pop.style.left = `${clampedX}px`;
          pop.style.top = `${clampedY}px`;
        } else {
          anchor.style.left = `${Math.max(pad, Math.min(menu.x, window.innerWidth - pad))}px`;
          anchor.style.top = `${Math.max(pad, Math.min(menu.y, window.innerHeight - pad))}px`;
        }
      });
    } else if (pop.matches(":popover-open")) {
      try {
        pop.hidePopover();
      } catch {
        // ignore
      }
    }
  }, [menu, closeAllSubmenus]);

  // Clean up timers and bridges on unmount
  useEffect(() => {
    return () => {
      clearHoverTimer();
      stopActiveBridge();
    };
  }, [clearHoverTimer, stopActiveBridge]);

  // One-level-at-a-time Escape capture: closes an open submenu first (restoring focus to its trigger),
  // then closes the root menu without clearing canvas selection!
  useEffect(() => {
    if (!menu.open) return;
    const onEscCapture = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();

      // Check if any nested submenu is open — close ONLY that level and restore focus to trigger
      for (const [subId, subPop] of submenuPopRefs.current.entries()) {
        if (subPop.matches(":popover-open")) {
          const trigger = submenuTriggerRefs.current.get(subId);
          stopActiveBridge();
          trigger?.focus({ preventScroll: true });
          try {
            subPop.hidePopover();
          } catch {
            // ignore
          }
          setOpenSubmenuId(null);
          return;
        }
      }

      closeMenu();
    };
    window.addEventListener("keydown", onEscCapture, true);
    return () => window.removeEventListener("keydown", onEscCapture, true);
  }, [menu.open, closeMenu, stopActiveBridge]);

  // Own-level keyboard navigation (Up/Down/Home/End fallback when native focusgroup is absent,
  // plus ArrowRight/ArrowLeft submenu control across all browsers!)
  useEffect(() => {
    const pop = popoverRef.current;
    if (!pop || !menu.open) return;

    const hasNativeFocusgroup = "focusGroup" in HTMLElement.prototype;
    if (!hasNativeFocusgroup) {
      pop.querySelectorAll<HTMLElement>("[focusgroup]").forEach((grp) => {
        grp.setAttribute("role", "menu");
        getOwnMenuButtons(grp).forEach((btn) => {
          if (!btn.hasAttribute("role")) btn.setAttribute("role", "menuitem");
        });
      });
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (!pop.matches(":popover-open")) return;
      const active = document.activeElement as HTMLElement | null;
      const insideMenu = Boolean(active && pop.contains(active));

      // If user right-clicked the canvas (focus still on body/canvas) and presses an arrow/Home/End key,
      // smoothly enter the root menu without requiring an extra hover or Tab first.
      if (!insideMenu) {
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          const rootGroup = groupRef.current;
          if (!rootGroup) return;
          const items = getOwnMenuButtons(rootGroup);
          if (items.length === 0) return;
          event.preventDefault();
          event.stopPropagation();
          const targetIdx =
            event.key === "ArrowUp" || event.key === "End" ? items.length - 1 : 0;
          items[targetIdx].focus({ preventScroll: true });
        }
        return;
      }

      const currentGroup =
        (active?.closest("[focusgroup]") as HTMLElement | null) ?? groupRef.current;
      if (!currentGroup) return;

      if (event.key === "ArrowRight") {
        const triggerSubId = active?.getAttribute("data-submenu-trigger-id");
        if (triggerSubId) {
          event.preventDefault();
          event.stopPropagation();
          openSubmenu(triggerSubId, true);
        }
        return;
      }

      if (event.key === "ArrowLeft") {
        const subPop = currentGroup.closest<HTMLDivElement>("[data-submenu-popover-id]");
        if (subPop) {
          const subId = subPop.getAttribute("data-submenu-popover-id");
          event.preventDefault();
          event.stopPropagation();
          stopActiveBridge();
          if (subId) {
            submenuTriggerRefs.current.get(subId)?.focus({ preventScroll: true });
          }
          if (subPop.matches(":popover-open")) {
            try {
              subPop.hidePopover();
            } catch {
              // ignore
            }
          }
          setOpenSubmenuId(null);
        }
        return;
      }

      if (event.key === "Tab") {
        closeMenu();
        return;
      }

      if (
        !hasNativeFocusgroup &&
        ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
      ) {
        const items = getOwnMenuButtons(currentGroup);
        if (items.length === 0) return;
        const idx = active ? items.indexOf(active as HTMLButtonElement) : -1;
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : idx < 0
                ? event.key === "ArrowUp"
                  ? items.length - 1
                  : 0
                : (idx + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
        event.preventDefault();
        event.stopPropagation();
        items[next].focus({ preventScroll: true });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menu.open, menu.entries, openSubmenu, closeMenu, stopActiveBridge]);

  const handleRootItemPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    // Guard per `menu` guide: if pointer is gliding across an active safe-triangle bridge,
    // ignore sibling moves underneath the bridge so the submenu stays open!
    const topEl = document.elementFromPoint(e.clientX, e.clientY);
    if (topEl && !e.currentTarget.contains(topEl)) return;
    clearHoverTimer();
    if (openSubmenuId !== null) {
      closeAllSubmenus();
    }
  };

  const renderItemContent = (label: string, thumbnailUrl?: string, trailing?: React.ReactNode) => (
    <>
      <span className="dc-menu-item-main">
        {thumbnailUrl && (
          <img
            src={thumbnailUrl}
            alt=""
            className="dc-menu-thumb"
          />
        )}
        <span className="dc-menu-item-label">{label}</span>
      </span>
      {trailing}
    </>
  );

  return (
    <>
      <div ref={anchorRef} className="dc-menu-anchor" aria-hidden="true" />
      <div
        ref={popoverRef}
        className="dc-context-popover"
        popover="auto"
        onToggle={(e) => {
          const ev = e as unknown as ToggleEvent;
          if (ev.target !== popoverRef.current) return;
          if (ev.newState === "closed") {
            closeAllSubmenus();
            onClose();
          }
        }}
      >
        <div
          ref={groupRef}
          className="dc-context-list"
          aria-label={menu.ariaLabel}
          {...({ focusgroup: "menu nomemory" } as Record<string, string>)}
        >
          {menu.entries.map((entry, idx) => {
            if (entry.type === "separator") {
              return <hr key={`sep-${idx}`} />;
            }

            if (entry.type === "submenu") {
              const safeId = `${uid}-sub-${entry.id}`;
              const triggerId = `${safeId}-trigger`;
              const isOpen = openSubmenuId === entry.id;
              const isDisabled = Boolean(entry.disabled) || entry.items.length === 0;

              return (
                <React.Fragment key={entry.id}>
                  <button
                    ref={(el) => {
                      if (el) submenuTriggerRefs.current.set(entry.id, el);
                      else submenuTriggerRefs.current.delete(entry.id);
                    }}
                    id={triggerId}
                    type="button"
                    className="dc-submenu-trigger"
                    disabled={isDisabled}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    data-submenu-trigger-id={entry.id}
                    {...({ commandfor: safeId, command: "toggle-popover" } as Record<string, string>)}
                    onPointerEnter={() => {
                      if (isDisabled) return;
                      clearHoverTimer();
                      if (openSubmenuId === entry.id) return;
                      // Short hover-intent delay so moving vertically across triggers never flashes flyouts
                      hoverOpenTimerRef.current = window.setTimeout(() => {
                        openSubmenu(entry.id, false);
                      }, 85);
                    }}
                    onPointerLeave={(e) => {
                      clearHoverTimer();
                      if (openSubmenuId === entry.id) {
                        startSafeTriangleBridge(entry.id, e);
                      }
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (isDisabled) return;
                      if (openSubmenuId === entry.id) {
                        closeAllSubmenus();
                      } else {
                        openSubmenu(entry.id, false);
                      }
                    }}
                  >
                    {renderItemContent(
                      entry.label,
                      entry.thumbnailUrl,
                      <span className="hint dc-submenu-chevron" aria-hidden="true">
                        ▸
                      </span>,
                    )}
                  </button>

                  <div
                    ref={(el) => {
                      if (el) submenuPopRefs.current.set(entry.id, el);
                      else submenuPopRefs.current.delete(entry.id);
                    }}
                    id={safeId}
                    className="dc-context-popover dc-context-submenu"
                    popover="auto"
                    data-submenu-popover-id={entry.id}
                    onToggle={(e) => {
                      const ev = e as unknown as ToggleEvent;
                      if (ev.target !== e.currentTarget) return;
                      if (ev.newState === "open") {
                        setOpenSubmenuId(entry.id);
                      } else if (openSubmenuId === entry.id) {
                        stopActiveBridge();
                        setOpenSubmenuId(null);
                      }
                    }}
                  >
                    <div
                      className="dc-context-list dc-context-sublist"
                      aria-labelledby={triggerId}
                      {...({ focusgroup: "menu nomemory" } as Record<string, string>)}
                    >
                      {entry.items.map((sub, sIdx) => {
                        if (sub.type === "separator") {
                          return <hr key={`sub-sep-${entry.id}-${sIdx}`} />;
                        }
                        if (sub.type === "label") {
                          return (
                            <div key={sub.id} className="dc-menu-group-label">
                              {sub.label}
                            </div>
                          );
                        }
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            className={sub.danger ? "danger" : undefined}
                            disabled={sub.disabled}
                            role={sub.checked !== undefined ? "menuitemcheckbox" : undefined}
                            aria-checked={sub.checked}
                            onClick={() => {
                              sub.onSelect();
                              closeMenu();
                            }}
                          >
                            {renderItemContent(
                              sub.label,
                              sub.thumbnailUrl,
                              sub.shortcut ? (
                                <span className="hint" aria-hidden="true">
                                  {sub.shortcut}
                                </span>
                              ) : undefined,
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            return (
              <button
                key={entry.id}
                type="button"
                className={entry.danger ? "danger" : undefined}
                disabled={entry.disabled}
                role={entry.checked !== undefined ? "menuitemcheckbox" : undefined}
                aria-checked={entry.checked}
                onPointerMove={handleRootItemPointerMove}
                onClick={() => {
                  entry.onSelect();
                  closeMenu();
                }}
              >
                {renderItemContent(
                  entry.label,
                  entry.thumbnailUrl,
                  entry.shortcut ? (
                    <span className="hint" aria-hidden="true">
                      {entry.shortcut}
                    </span>
                  ) : undefined,
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
