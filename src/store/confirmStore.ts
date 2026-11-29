import { create } from "zustand";

export interface ConfirmSecondaryAction {
  label: string;
  tone?: "gold" | "neutral";
  /** Return true to dismiss the dialog after completion; return false (e.g. cancelled OS file picker) to keep the dialog open or abort cleanly. */
  onAction: () => Promise<boolean> | boolean;
}

export interface ConfirmRequest {
  title: string;
  message: string;
  /** Optional scannable list of affected items (e.g. unsaved map titles or impact details). */
  items?: string[];
  /** Optional muted footer note (e.g. "Ctrl+Z can undo this action."). */
  hint?: string;
  tone?: "danger" | "warning";
  confirmLabel: string;
  cancelLabel?: string;
  secondaryAction?: ConfirmSecondaryAction;
  onConfirm: () => void | Promise<void>;
}

interface ConfirmStoreState {
  active: ConfirmRequest | null;
  busyAction: null | "confirm" | "secondary";
  openConfirm: (req: ConfirmRequest) => void;
  closeConfirm: () => void;
  runConfirm: () => Promise<void>;
  runSecondary: () => Promise<boolean>;
}

export const useConfirmStore = create<ConfirmStoreState>((set, get) => ({
  active: null,
  busyAction: null,

  openConfirm: (req) => set({ active: req, busyAction: null }),

  closeConfirm: () => {
    if (get().busyAction !== null) return;
    set({ active: null, busyAction: null });
  },

  runConfirm: async () => {
    const req = get().active;
    if (!req || get().busyAction !== null) return;
    set({ busyAction: "confirm" });
    try {
      await req.onConfirm();
      set({ active: null, busyAction: null });
    } catch {
      set({ busyAction: null });
    }
  },

  runSecondary: async () => {
    const req = get().active;
    if (!req?.secondaryAction || get().busyAction !== null) return false;
    set({ busyAction: "secondary" });
    try {
      const done = await req.secondaryAction.onAction();
      if (done) {
        set({ active: null, busyAction: null });
        return true;
      }
      set({ busyAction: null });
      return false;
    } catch {
      set({ busyAction: null });
      return false;
    }
  },
}));

export function requestConfirm(req: ConfirmRequest): void {
  useConfirmStore.getState().openConfirm(req);
}

export function closeConfirm(): void {
  useConfirmStore.getState().closeConfirm();
}
