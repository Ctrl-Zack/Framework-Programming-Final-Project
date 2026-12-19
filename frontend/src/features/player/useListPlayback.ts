import type { TrackSummary } from '@/api/types';
import { playerStore, usePlayer } from '@/stores/player';

/**
 * Play / pause for a page's whole list (the hero's big Play). While the current track belongs to
 * this list, the button pauses and resumes it; otherwise it starts the list from the top.
 */
export function useListPlayback(playable: TrackSummary[]) {
  const current = usePlayer((s) => (s.status === 'idle' ? undefined : s.queue[s.index]?.track.id));
  const status = usePlayer((s) => s.status);
  const isThisList = current !== undefined && playable.some((t) => t.id === current);
  return {
    playing: isThisList && status === 'playing',
    onPlay: () =>
      isThisList ? playerStore.getState().toggle() : playerStore.getState().playList(playable),
  };
}
