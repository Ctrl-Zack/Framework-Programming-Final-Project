import { resolveLite, useLiteStore } from '@/stores/lite';
import { playerAudio } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { startVuMeter } from './vuMeter';

// The button that opened the deck (player bar or Now playing panel); it gets focus back.
let opener: HTMLElement | null = null;

/** Opens the tape deck panel (ADR-067) from a click on `button`. */
export function openDeck(button: HTMLElement) {
  opener = button;
  // This click lets the browser start Web Audio, so the VU meters start here (3D only).
  if (!resolveLite(useLiteStore.getState())) void startVuMeter(playerAudio);
  useUiStore.getState().setDeckOpen(true);
}

/** Closes the deck and gives focus back to the button that opened it. */
export function closeDeck() {
  useUiStore.getState().setDeckOpen(false);
  // The opener may be gone (the Now playing panel closed); the player bar's button stays.
  const target = opener?.isConnected ? opener : document.getElementById('deck-toggle');
  target?.focus();
  opener = null;
}
