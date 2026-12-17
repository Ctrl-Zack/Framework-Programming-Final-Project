import { useEffect } from 'react';
import { playerStore } from '@/stores/player';

const SEEK_STEP_SEC = 5;

/** True when the key press belongs to a field or control the user is typing in or pressing. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * Keyboard shortcuts (FRONTEND_PLAN 5.3): Space play/pause, Left/Right seek 5 s,
 * Shift+Left/Right previous/next, M mute. Ignored while typing in a field.
 */
export function usePlayerShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const player = playerStore.getState();
      if (player.queue.length === 0) return;
      // Space on a focused button or link already activates it; do not toggle twice.
      if (
        e.key === ' ' &&
        e.target instanceof HTMLElement &&
        e.target.closest('button, a, summary')
      )
        return;

      if (e.key === ' ') player.toggle();
      else if (e.key === 'ArrowLeft' && e.shiftKey) player.previous();
      else if (e.key === 'ArrowRight' && e.shiftKey) player.next();
      else if (e.key === 'ArrowLeft') player.seek(player.currentTime - SEEK_STEP_SEC);
      else if (e.key === 'ArrowRight') player.seek(player.currentTime + SEEK_STEP_SEC);
      else if (e.key.toLowerCase() === 'm') player.toggleMute();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
