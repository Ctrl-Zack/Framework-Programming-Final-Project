import { useStore } from 'zustand';
import { streamApi } from '@/api/endpoints/stream';
import { createPlayer, type PlayerActions, type PlayerState } from '@/features/player/engine';

const VOLUME_KEY = 'ritmo.volume'; // a UI preference, so localStorage is fine (FRONTEND_PLAN 5.2)

function savedVolume(): number {
  const value = Number(localStorage.getItem(VOLUME_KEY));
  return localStorage.getItem(VOLUME_KEY) !== null && value >= 0 && value <= 1 ? value : 0.8;
}

/** The one audio element of the app. It lives outside React, so playback survives navigation. */
export const playerAudio = new Audio();

export const playerStore = createPlayer({
  audio: playerAudio,
  streamUrl: streamApi.streamUrl,
  reportPlay: streamApi.reportPlay,
  volume: savedVolume(),
});

playerStore.subscribe((state, previous) => {
  if (state.volume !== previous.volume) localStorage.setItem(VOLUME_KEY, String(state.volume));
});

/** React hook: `usePlayer((s) => s.status)` re-renders only when the selected value changes. */
export function usePlayer<T>(selector: (state: PlayerState & PlayerActions) => T): T {
  return useStore(playerStore, selector);
}
