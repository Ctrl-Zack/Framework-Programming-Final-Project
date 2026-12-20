import { create } from 'zustand';

type UiState = {
  /** The queue sheet. */
  queueOpen: boolean;
  setQueueOpen: (open: boolean) => void;
  /** Wide screens: the Now playing panel beside the page (open until the user closes it). */
  nowPlayingDocked: boolean;
  /** Narrower screens: the Now playing panel over the page (closed until the user opens it). */
  nowPlayingOverlay: boolean;
  setNowPlaying: (open: { docked?: boolean; overlay?: boolean }) => void;
};

/**
 * Which panels are open (queue, Now playing). Kept for the visit only, not saved. Toasts are in
 * `lib/toast.ts` (sonner).
 */
export const useUiStore = create<UiState>()((set) => ({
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
