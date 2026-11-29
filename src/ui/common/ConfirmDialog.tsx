import React, { useEffect, useId, useRef } from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { useConfirmStore } from "@/store/confirmStore";

/**
 * Accessible studio confirmation modal built on native <dialog>.showModal():
 * - Native top-layer stacking (stacks cleanly above already-open modals like AssetVaultModal / PreferencesModal)
 * - No redundant role="dialog", aria-modal, or manual focus trap
 * - Safe Cancel button receives initial focus so accidental Enter/Space never destroys work
 * - closedby="closerequest" prevents accidental backdrop misclicks while honoring Esc
 */
export const ConfirmDialog: React.FC = () => {
  const active = useConfirmStore((s) => s.active);
  const busyAction = useConfirmStore((s) => s.busyAction);
  const closeConfirm = useConfirmStore((s) => s.closeConfirm);
  const runConfirm = useConfirmStore((s) => s.runConfirm);
  const runSecondary = useConfirmStore((s) => s.runSecondary);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (active) {
      if (!dlg.open) {
        dlg.showModal();
      }
      // Explicitly place initial focus on the safe Cancel action on every open
      requestAnimationFrame(() => {
        cancelBtnRef.current?.focus();
      });
    } else if (dlg.open) {
      dlg.returnValue = "";
      dlg.close();
    }
  }, [active]);

  const isDanger = (active?.tone ?? "danger") === "danger";

  return (
    <dialog
      ref={dialogRef}
      className={`dc-dialog dc-confirm-dialog ${isDanger ? "danger" : "warning"}`}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        // Block native Esc dismissal only while an async action (e.g. Save & Close) is in flight
        if (useConfirmStore.getState().busyAction !== null) {
          e.preventDefault();
        }
      }}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        if (useConfirmStore.getState().active) {
          closeConfirm();
        }
      }}
      {...({ closedby: "closerequest" } as Record<string, string>)}
    >
      {active && (
        <>
          <div className="dc-confirm-body">
            <div className={`dc-confirm-icon ${isDanger ? "danger" : "warning"}`} aria-hidden="true">
              {isDanger ? <ShieldAlert size={20} /> : <AlertTriangle size={20} />}
            </div>
            <div className="dc-confirm-copy">
              <h1 id={titleId} className="dc-confirm-title">
                {active.title}
              </h1>
              <p id={descId} className="dc-confirm-message">
                {active.message}
              </p>
              {active.items && active.items.length > 0 && (
                <ul className="dc-confirm-list dc-scroll">
                  {active.items.map((item, idx) => (
                    <li key={`${idx}-${item}`}>{item}</li>
                  ))}
                </ul>
              )}
              {active.hint && <p className="dc-confirm-hint">{active.hint}</p>}
            </div>
          </div>

          <div className="dc-confirm-foot">
            <button
              ref={cancelBtnRef}
              type="button"
              className="dc-btn"
              autoFocus
              disabled={busyAction !== null}
              onClick={closeConfirm}
            >
              {active.cancelLabel ?? "Cancel"}
            </button>

            <div className="dc-confirm-actions-right">
              <button
                type="button"
                className={isDanger ? "dc-btn dc-btn-danger" : "dc-btn dc-btn-gold"}
                disabled={busyAction !== null}
                onClick={() => void runConfirm()}
              >
                {busyAction === "confirm" ? "Working…" : active.confirmLabel}
              </button>
              {active.secondaryAction && (
                <button
                  type="button"
                  className={
                    active.secondaryAction.tone === "gold"
                      ? "dc-btn dc-btn-gold"
                      : "dc-btn"
                  }
                  disabled={busyAction !== null}
                  onClick={() => void runSecondary()}
                >
                  {busyAction === "secondary" ? "Saving…" : active.secondaryAction.label}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </dialog>
  );
};
