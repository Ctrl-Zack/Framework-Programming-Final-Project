import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GripVertical, Pause, Play, X } from 'lucide-react';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail, PlaylistEntry } from '@/api/types';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/format';
import { playerStore, usePlayer } from '@/stores/player';
import { moveEntry } from './reorder';
import { toast } from '@/stores/ui';

type Props = { mixtape: PlaylistDetail; editable: boolean };

/**
 * The mixtape's tracks. Owners and editors drag to reorder (mouse, touch or keyboard: focus the
 * handle, Space, arrows, Space) and remove entries. Unavailable tracks stay listed but cannot play.
 */
export function MixtapeEntries({ mixtape, editable }: Props) {
  const queryClient = useQueryClient();
  const key = queryKeys.playlist(mixtape.id);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), // a click is not a drag
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const reorder = useMutation({
    mutationFn: (entryIds: string[]) => playlistsApi.reorder(mixtape.id, entryIds),
    onSuccess: (detail) => queryClient.setQueryData(key, detail),
    onError: () => {
      // Someone else may have changed the list: reload the real order.
      toast('The order could not be saved; showing the current order.', 'error');
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const remove = useMutation({
    mutationFn: (entryId: string) => playlistsApi.removeEntry(mixtape.id, entryId),
    onSuccess: (detail) => {
      queryClient.setQueryData(key, detail);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myPlaylists });
    },
    onError: () => toast('Could not remove the track.', 'error'),
  });

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const moved = moveEntry(mixtape.entries, String(active.id), over ? String(over.id) : null);
    if (!moved) return;
    // Show the new order at once; the server answer replaces it (or the error handler reloads).
    queryClient.setQueryData<PlaylistDetail>(key, { ...mixtape, entries: moved });
    reorder.mutate(moved.map((e) => e.entryId));
  };

  const playable = mixtape.entries.filter((e) => e.available);
  const play = (entry: PlaylistEntry) =>
    playerStore.getState().playList(
      playable.map((e) => e.track),
      playable.indexOf(entry),
    );

  if (mixtape.entries.length === 0)
    return <p className="text-muted">No tracks yet. Use "Add to mixtape" in any track's menu.</p>;
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext
        items={mixtape.entries.map((e) => e.entryId)}
        strategy={verticalListSortingStrategy}
      >
        <ol className="flex flex-col">
          {mixtape.entries.map((entry, i) => (
            <EntryRow
              key={entry.entryId}
              entry={entry}
              number={i + 1}
              editable={editable}
              onPlay={() => play(entry)}
              onRemove={() => remove.mutate(entry.entryId)}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

type RowProps = {
  entry: PlaylistEntry;
  number: number;
  editable: boolean;
  onPlay: () => void;
  onRemove: () => void;
};

function EntryRow({ entry, number, editable, onPlay, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.entryId,
    disabled: !editable,
  });
  const { track } = entry;
  const isCurrent = usePlayer(
    (s) => s.queue[s.index]?.track.id === track.id && s.status !== 'idle',
  );
  const isPlaying = usePlayer((s) => s.status === 'playing') && isCurrent;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'grid grid-cols-[auto_2rem_1fr_auto] items-center gap-3 rounded-md px-2 py-2 hover:bg-shelf',
        isDragging && 'relative z-10 bg-shelf shadow-xl',
        isCurrent && 'bg-shelf',
        !entry.available && 'opacity-50',
      )}
    >
      {editable ? (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Move ${track.title} (position ${number})`}
          className="cursor-grab rounded p-1 text-muted hover:text-paper active:cursor-grabbing"
        >
          <GripVertical size={16} />
        </button>
      ) : (
        <span />
      )}
      {entry.available ? (
        <button
          type="button"
          onClick={isCurrent ? playerStore.getState().toggle : onPlay}
          aria-label={`${isPlaying ? 'Pause' : 'Play'} ${track.title}`}
          className="grid size-8 place-items-center rounded-full text-sm text-muted hover:bg-accent hover:text-ink"
        >
          {isPlaying ? <Pause size={16} /> : isCurrent ? <Play size={16} /> : number}
        </button>
      ) : (
        <span className="text-center text-sm text-muted">{number}</span>
      )}
      <div className="min-w-0">
        <p className={cn('truncate font-medium', isCurrent && 'text-accent')}>
          {track.title}
          {!entry.available && <span className="ml-2 text-xs text-muted">(unavailable)</span>}
        </p>
        <p className="truncate text-sm text-muted">
          {track.artist.artistName} · {track.album.title}
          {entry.addedBy && <span> · added by {entry.addedBy.displayName}</span>}
        </p>
      </div>
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className="tabular-nums">{formatDuration(track.durationSec)}</span>
        {editable && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${track.title}`}
            className="rounded p-1 hover:bg-ink hover:text-paper"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </li>
  );
}
