import { useEffect } from 'react';
import { playerStore } from '@/stores/player';

const SEEK_STEP_SEC = 5;

const ARROW_CONTROLS =
  '[role="slider"], [role="radiogroup"], [role="tablist"], [role="menu"], [role="listbox"]';

function isTyping(e: KeyboardEvent): boolean {
  const target = e.target;
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
    return true;
  return e.key.startsWith('Arrow') && target.closest(ARROW_CONTROLS) !== null;
}

export function usePlayerShortcuts(opts?: { onToggleLyrics?: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const player = playerStore.getState();
      if (player.queue.length === 0) return;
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
      else if (e.key.toLowerCase() === 'l' && opts?.onToggleLyrics) opts.onToggleLyrics();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [opts]);
}
