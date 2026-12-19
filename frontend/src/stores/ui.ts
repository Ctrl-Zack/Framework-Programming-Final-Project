import { create } from 'zustand';

export type Toast = { id: number; message: string; tone: 'info' | 'error' };

type UiState = {
  toasts: Toast[];
  toast: (message: string, tone?: Toast['tone']) => void;
  dismiss: (id: number) => void;
  /** The tape deck panel over the page (opened from the player bar). */
  deckOpen: boolean;
  setDeckOpen: (open: boolean) => void;
  /** The tape colour of the page on screen (album, mixtape), tinting the background; null = none. */
  pageTape: string | null;
  setPageTape: (color: string | null) => void;
  /** The queue drawer above the player bar. */
  queueOpen: boolean;
  setQueueOpen: (open: boolean) => void;
  /** Wide screens: the Now playing panel beside the page (open until the user closes it). */
  nowPlayingDocked: boolean;
  /** Narrower screens: the Now playing panel over the page (closed until the user opens it). */
  nowPlayingOverlay: boolean;
  setNowPlaying: (open: { docked?: boolean; overlay?: boolean }) => void;
};

let nextId = 1;

/**
 * Short notices ("Added to queue"), each gone after 4 seconds; which panels are open (deck,
 * queue, Now playing); the page's tape colour. Kept for the visit only, not saved.
 */
export const useUiStore = create<UiState>()((set, get) => ({
  toasts: [],
  toast: (message, tone = 'info') => {
    const id = nextId++;
    set({ toasts: [...get().toasts, { id, message, tone }] });
    setTimeout(() => get().dismiss(id), 4000);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  deckOpen: false,
  setDeckOpen: (deckOpen) => set({ deckOpen }),
  pageTape: null,
  setPageTape: (pageTape) => set({ pageTape }),
  queueOpen: false,
  setQueueOpen: (queueOpen) => set({ queueOpen }),
  nowPlayingDocked: true,
  nowPlayingOverlay: false,
  setNowPlaying: ({ docked, overlay }) =>
    set((s) => ({
      nowPlayingDocked: docked ?? s.nowPlayingDocked,
      nowPlayingOverlay: overlay ?? s.nowPlayingOverlay,
    })),
}));

/** Shortcut for code outside components. */
export const toast = (message: string, tone?: Toast['tone']) =>
  useUiStore.getState().toast(message, tone);
