import { create } from 'zustand';

type UiState = {
  queueOpen: boolean;
  setQueueOpen: (open: boolean) => void;
  nowPlayingDocked: boolean;
  nowPlayingOverlay: boolean;
  setNowPlaying: (open: { docked?: boolean; overlay?: boolean }) => void;
};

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
