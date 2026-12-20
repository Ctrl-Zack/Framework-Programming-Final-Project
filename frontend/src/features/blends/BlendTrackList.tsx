import { Flag, ListEnd, ListPlus, ListStart, Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { BlendEntry, TrackSummary } from '@/api/types';
import { Avatar } from '@/components/Cards';
import { Equalizer } from '@/components/Equalizer';
import { LikeButton } from '@/components/LikeButton';
import { MoreMenu, type MoreItem } from '@/components/MoreMenu';
import { Badge } from '@/components/ui/badge';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { useLikedIds, useToggleLike } from '@/features/library/useLikes';
import { AddToMixtapeDialog } from '@/features/mixtapes/AddToMixtapeDialog';
import { ReportDialog } from '@/features/report/ReportDialog';
import { formatDuration } from '@/lib/format';
import { CURRENT_ROW, LIST_ROW } from '@/lib/styles';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { playerStore, usePlayer } from '@/stores/player';

export function BlendTrackList({ entries }: { entries: BlendEntry[] }) {
  const liked = useLikedIds(entries.map((e) => e.track.id));
  const [reporting, setReporting] = useState<TrackSummary | null>(null);
  const [adding, setAdding] = useState<TrackSummary | null>(null);
  const playable = entries.filter((e) => e.available).map((e) => e.track);

  if (entries.length === 0) {
    return <p className="text-muted-foreground">No tracks in this Blend yet.</p>;
  }

  return (
    <>
      <ol className="flex flex-col">
        {entries.map((entry, i) => (
          <BlendTrackRow
            key={entry.entryId}
            entry={entry}
            number={i + 1}
            liked={liked.has(entry.track.id)}
            onPlay={() =>
              playerStore.getState().playList(
                playable,
                playable.findIndex((t) => t.id === entry.track.id),
              )
            }
            onReport={() => setReporting(entry.track)}
            onAddToMixtape={() => setAdding(entry.track)}
          />
        ))}
      </ol>
      <ReportDialog
        target={reporting && { type: 'TRACK', id: reporting.id, name: reporting.title }}
        onClose={() => setReporting(null)}
      />
      <AddToMixtapeDialog track={adding} onClose={() => setAdding(null)} />
    </>
  );
}

function BlendTrackRow({
  entry,
  number,
  liked,
  onPlay,
  onReport,
  onAddToMixtape,
}: {
  entry: BlendEntry;
  number: number;
  liked: boolean;
  onPlay: () => void;
  onReport: () => void;
  onAddToMixtape: () => void;
}) {
  const { track, available } = entry;
  const isCurrent = usePlayer(
    (s) => s.queue[s.index]?.track.id === track.id && s.status !== 'idle',
  );
  const isPlaying = usePlayer((s) => s.status === 'playing') && isCurrent;
  const toggleLike = useToggleLike();
  const requireLogin = useRequireLogin();

  return (
    <li
      className={cn(
        'group grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 focus-within:bg-accent/60',
        LIST_ROW,
        isCurrent && CURRENT_ROW,
        !available && 'opacity-50',
      )}
    >
      <span className="relative grid h-8 place-items-center text-sm text-muted-foreground">
        <span
          aria-hidden={available && !isCurrent ? true : undefined}
          className={cn(
            'tabular-nums',
            available && 'group-focus-within:invisible group-hover:invisible',
            available && isCurrent && 'invisible',
          )}
        >
          {number}
        </span>
        {isCurrent && (
          <Equalizer
            playing={isPlaying}
            className="absolute inset-0 m-auto w-fit group-focus-within:invisible group-hover:invisible"
          />
        )}
        {available && (
          <button
            type="button"
            onClick={isCurrent ? playerStore.getState().toggle : onPlay}
            aria-label={`${isPlaying ? 'Pause' : 'Play'} ${track.title}`}
            className="absolute inset-0 mx-auto grid size-8 place-items-center rounded-full text-foreground opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 active:scale-90"
          >
            {isPlaying ? (
              <Pause className="size-4 fill-current" />
            ) : (
              <Play className="size-4 fill-current" />
            )}
          </button>
        )}
      </span>

      <div className="min-w-0">
        <p className={cn('truncate font-medium', isCurrent && 'text-primary')}>
          {track.title}
          {track.explicit && (
            <Badge
              title="Explicit"
              variant="secondary"
              className="ml-2 h-4 rounded-sm px-1 text-[0.65rem] font-bold"
            >
              E
            </Badge>
          )}
          {!available && <span className="ml-2 text-xs text-muted-foreground">(unavailable)</span>}
        </p>
        <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <Link to={`/artist/${track.artist.slug}`} className="truncate hover:underline">
            {track.artist.artistName}
          </Link>
          <span className="hidden truncate sm:inline">·</span>
          <Link
            to={`/album/${track.album.id}`}
            className="hidden truncate hover:underline sm:inline"
          >
            {track.album.title}
          </Link>
        </p>
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Attribution entry={entry} />
        <LikeButton
          size="sm"
          title={track.title}
          liked={liked}
          onToggle={requireLogin(() => toggleLike.mutate({ trackId: track.id, liked: !liked }))}
          className={cn(
            !liked && 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100',
          )}
        />
        <span className="w-12 text-right tabular-nums">{formatDuration(track.durationSec)}</span>
        <BlendTrackMenu
          track={track}
          available={available}
          onReport={requireLogin(onReport)}
          onAddToMixtape={requireLogin(onAddToMixtape)}
        />
      </div>
    </li>
  );
}

function Attribution({ entry }: { entry: BlendEntry }) {
  if (entry.reason === 'DISCOVERY') {
    return (
      <Badge variant="outline" className="hidden sm:inline-flex">
        Discovery
      </Badge>
    );
  }
  const users = entry.matchedUsers;
  if (users.length === 0) return null;
  if (entry.reason === 'SHARED_FAVORITE' || users.length >= 2) {
    const names = users.map((u) => u.displayName).join(' & ');
    return (
      <span
        className="hidden items-center gap-1.5 text-xs md:flex"
        title={`Shared taste: ${names}`}
      >
        <span className="flex -space-x-1.5">
          {users.slice(0, 3).map((u) => (
            <Avatar
              key={u.id}
              name={u.displayName}
              url={u.avatarUrl}
              className="size-5 text-[0.55rem] ring-1 ring-card"
            />
          ))}
        </span>
        <span>Shared</span>
      </span>
    );
  }
  const user = users[0]!;
  return (
    <span
      className="hidden items-center gap-1.5 text-xs md:flex"
      title={`Added for ${user.displayName}`}
    >
      <Avatar name={user.displayName} url={user.avatarUrl} className="size-5 text-[0.55rem]" />
      <span className="max-w-20 truncate">For {user.displayName}</span>
    </span>
  );
}

function BlendTrackMenu({
  track,
  available,
  onReport,
  onAddToMixtape,
}: {
  track: TrackSummary;
  available: boolean;
  onReport: () => void;
  onAddToMixtape: () => void;
}) {
  const queueItems: MoreItem[] = available
    ? [
        {
          label: 'Play next',
          icon: <ListStart size={16} />,
          onSelect: () => {
            playerStore.getState().playNext(track);
            toast(`"${track.title}" plays next`);
          },
        },
        {
          label: 'Add to queue',
          icon: <ListEnd size={16} />,
          onSelect: () => {
            playerStore.getState().addToQueue(track);
            toast(`"${track.title}" added to the queue`);
          },
        },
        { label: 'Add to mixtape…', icon: <ListPlus size={16} />, onSelect: onAddToMixtape },
      ]
    : [];
  return (
    <MoreMenu
      label={`More actions for ${track.title}`}
      items={[...queueItems, { label: 'Report', icon: <Flag size={16} />, onSelect: onReport }]}
    />
  );
}
