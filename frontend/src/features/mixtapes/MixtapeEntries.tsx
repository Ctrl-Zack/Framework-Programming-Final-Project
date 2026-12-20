import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type Modifier,
  type UniqueIdentifier,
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
import { memo, useCallback, useMemo } from 'react';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail, PlaylistEntry } from '@/api/types';
import { Avatar } from '@/components/Cards';
import { LIST_ROW } from '@/lib/styles';
import { cn } from '@/lib/utils';
import { formatDuration } from '@/lib/format';
import { playerStore, usePlayer } from '@/stores/player';
import { isCollaborative, moveEntry } from './reorder';
import { useReorderEntries } from './useReorderEntries';
import { toast } from '@/lib/toast';

type Props = { mixtape: PlaylistDetail; editable: boolean };

// Rows only move up and down.
const lockToVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });
const MODIFIERS = [lockToVertical];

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

  const reorder = useReorderEntries(mixtape);
  const { mutate: removeEntry } = useMutation({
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
    reorder(moved);
  };

  const { entries } = mixtape;
  const collaborative = isCollaborative(mixtape);
  // Stable between renders, so starting a drag does not redo work for all rows (50+ entries).
  const ids = useMemo(() => entries.map((e) => e.entryId), [entries]);
  const accessibility = useMemo(() => ({ announcements: announcementsFor(entries) }), [entries]);
  const play = useCallback(
    (entry: PlaylistEntry) => {
      const playable = entries.filter((e) => e.available);
      playerStore.getState().playList(
        playable.map((e) => e.track),
        playable.indexOf(entry),
      );
    },
    [entries],
  );

  if (mixtape.entries.length === 0)
    return (
      <p className="text-muted-foreground">
        No tracks yet. Use "Add to mixtape" in any track's menu.
      </p>
    );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={MODIFIERS}
      accessibility={accessibility}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className="flex flex-col">
          {mixtape.entries.map((entry, i) => (
            <EntryRow
              key={entry.entryId}
              entry={entry}
              number={i + 1}
              editable={editable}
              showAdder={collaborative}
              onPlay={play}
              onRemove={removeEntry}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

/** What screen readers hear while an entry moves: track titles and positions, not ids. */
function announcementsFor(entries: PlaylistEntry[]): Announcements {
  const title = (id: UniqueIdentifier) =>
    entries.find((e) => e.entryId === id)?.track.title ?? 'The track';
  const position = (id: UniqueIdentifier) => entries.findIndex((e) => e.entryId === id) + 1;
  return {
    onDragStart: ({ active }) =>
      `Picked up ${title(active.id)} at position ${position(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${title(active.id)} is over position ${position(over.id)}.`
        : `${title(active.id)} is outside the list.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${title(active.id)} dropped at position ${position(over.id)}.`
        : `${title(active.id)} put back.`,
    onDragCancel: ({ active }) => `Moving ${title(active.id)} cancelled.`,
  };
}

type RowProps = {
  entry: PlaylistEntry;
  number: number;
  editable: boolean;
  /** Show who added the entry (collaborative mixtapes, ADR-070). */
  showAdder: boolean;
  onPlay: (entry: PlaylistEntry) => void;
  onRemove: (entryId: string) => void;
};

/**
 * The sortable part of a row: dnd-kit re-renders it whenever a drag starts or moves, so it stays
 * small; the rest of the row is memoised in `EntryCells` (dnd-kit's advice for long lists).
 */
function EntryRow({ entry, number, editable, showAdder, onPlay, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.entryId,
    disabled: !editable,
  });
  const isCurrent = usePlayer(
    (s) => s.queue[s.index]?.track.id === entry.track.id && s.status !== 'idle',
  );
  const isPlaying = usePlayer((s) => s.status === 'playing') && isCurrent;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group grid grid-cols-[auto_2rem_1fr_auto] items-center gap-3 transition-[background-color,box-shadow,scale]',
        LIST_ROW,
        // SHADCN_PLAN 5: the lifted row grows a little and casts a shadow while dragged.
        isDragging && 'relative z-10 scale-[1.02] bg-popover shadow-xl shadow-black/40',
        isCurrent && !isDragging && 'bg-accent/40',
        !entry.available && 'opacity-50',
      )}
    >
      {editable ? (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Move ${entry.track.title} (position ${number})`}
          className="cursor-grab touch-none rounded p-1 text-muted-foreground hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical size={16} />
        </button>
      ) : (
        <span />
      )}
      <EntryCells
        entry={entry}
        number={number}
        editable={editable}
        showAdder={showAdder}
        isCurrent={isCurrent}
        isPlaying={isPlaying}
        onPlay={onPlay}
        onRemove={onRemove}
      />
    </li>
  );
}

type CellsProps = RowProps & { isCurrent: boolean; isPlaying: boolean };

/** Play button, titles and remove button: re-rendered only when its own props change. */
const EntryCells = memo(function EntryCells({
  entry,
  number,
  editable,
  showAdder,
  isCurrent,
  isPlaying,
  onPlay,
  onRemove,
}: CellsProps) {
  const { track } = entry;
  return (
    <>
      {entry.available ? (
        <button
          type="button"
          onClick={isCurrent ? playerStore.getState().toggle : () => onPlay(entry)}
          aria-label={`${isPlaying ? 'Pause' : 'Play'} ${track.title}`}
          className="grid size-8 place-items-center rounded-full text-sm text-muted-foreground tabular-nums hover:bg-accent hover:text-foreground active:scale-90"
        >
          {isPlaying ? <Pause size={16} /> : isCurrent ? <Play size={16} /> : number}
        </button>
      ) : (
        <span className="text-center text-sm text-muted-foreground">{number}</span>
      )}
      <div className="min-w-0">
        <p className={cn('truncate font-medium', isCurrent && 'text-primary')}>
          {track.title}
          {!entry.available && (
            <span className="ml-2 text-xs text-muted-foreground">(unavailable)</span>
          )}
        </p>
        <p className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
          <span className="truncate">
            {track.artist.artistName} · {track.album.title}
          </span>
          {showAdder && entry.addedBy && (
            <span className="flex shrink-0 items-center gap-1">
              {' · '}
              <Avatar
                name={entry.addedBy.displayName}
                url={entry.addedBy.avatarUrl}
                className="size-5 text-[0.6rem]"
              />
              added by {entry.addedBy.displayName}
            </span>
          )}
        </p>
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="tabular-nums">{formatDuration(track.durationSec)}</span>
        {editable && (
          <button
            type="button"
            onClick={() => onRemove(entry.entryId)}
            aria-label={`Remove ${track.title}`}
            className="rounded-full p-1 hover:bg-accent hover:text-foreground"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </>
  );
});
