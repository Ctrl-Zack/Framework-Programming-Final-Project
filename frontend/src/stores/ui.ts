import { create } from 'zustand';

export type Toast = { id: number; message: string; tone: 'info' | 'error' };

type UiState = {
  toasts: Toast[];
  toast: (message: string, tone?: Toast['tone']) => void;
  dismiss: (id: number) => void;
};

let nextId = 1;

/** Short notices ("Added to queue"); each disappears after 4 seconds. */
export const useUiStore = create<UiState>()((set, get) => ({
  toasts: [],
  toast: (message, tone = 'info') => {
    const id = nextId++;
    set({ toasts: [...get().toasts, { id, message, tone }] });
    setTimeout(() => get().dismiss(id), 4000);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

/** Shortcut for code outside components. */
export const toast = (message: string, tone?: Toast['tone']) =>
  useUiStore.getState().toast(message, tone);
