import type { TrackSummary } from '@/api/types';
import { playerStore, usePlayer } from '@/stores/player';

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
