import {
  Flag,
  Heart,
  ListEnd,
  ListPlus,
  ListStart,
  MoreHorizontal,
  Pause,
  Play,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { TrackSummary } from '@/api/types';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { useLikedIds, useToggleLike } from '@/features/library/useLikes';
import { AddToMixtapeDialog } from '@/features/mixtapes/AddToMixtapeDialog';
import { ReportDialog } from '@/features/report/ReportDialog';
import { cn } from '@/lib/cn';
import { formatCount, formatDuration } from '@/lib/format';
import { playerStore, usePlayer } from '@/stores/player';
import { toast } from '@/stores/ui';

type Props = {
  tracks: TrackSummary[];
  /** Number column: the album's track number, or the position in the list (charts, search). */
  numbering?: 'trackNumber' | 'position';
  showAlbum?: boolean;
  showPlays?: boolean;
  /** Ids that cannot be played (hidden, no audio): shown dimmed without a play button. */
  unavailableIds?: Set<string>;
  /** Shown when there are no tracks. */
  empty?: string;
};

/**
 * A list of tracks. Playing one replaces the queue with this list, starting at that track (ADR-054).
 */
export function TrackList({
  tracks,
  numbering = 'position',
  showAlbum = true,
  showPlays = false,
  unavailableIds,
  empty = 'No tracks.',
}: Props) {
  const liked = useLikedIds(tracks.map((t) => t.id));
  const [reporting, setReporting] = useState<TrackSummary | null>(null);
  const [adding, setAdding] = useState<TrackSummary | null>(null);
  const playable = tracks.filter((t) => !unavailableIds?.has(t.id));

  if (tracks.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <>
      <ol className="flex flex-col">
        {tracks.map((track, i) => (
          <TrackRow
            key={`${track.id}-${i}`}
            track={track}
            number={numbering === 'trackNumber' ? track.trackNumber : i + 1}
            showAlbum={showAlbum}
            showPlays={showPlays}
            liked={liked.has(track.id)}
            available={!unavailableIds?.has(track.id)}
            onPlay={() => playerStore.getState().playList(playable, playable.indexOf(track))}
            onReport={() => setReporting(track)}
            onAddToMixtape={() => setAdding(track)}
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

type RowProps = {
  track: TrackSummary;
  number: number;
  showAlbum: boolean;
  showPlays: boolean;
  liked: boolean;
  available: boolean;
  onPlay: () => void;
  onReport: () => void;
  onAddToMixtape: () => void;
};

function TrackRow({
  track,
  number,
  showAlbum,
  showPlays,
  liked,
  available,
  onPlay,
  onReport,
  onAddToMixtape,
}: RowProps) {
  const isCurrent = usePlayer(
    (s) => s.queue[s.index]?.track.id === track.id && s.status !== 'idle',
  );
  const isPlaying = usePlayer((s) => s.status === 'playing') && isCurrent;
  const toggleLike = useToggleLike();
  const requireLogin = useRequireLogin();

  return (
    <li
      className={cn(
        'group grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 rounded-md px-2 py-2 hover:bg-shelf',
        isCurrent && 'bg-shelf',
        !available && 'opacity-50',
      )}
    >
      <span className="text-center text-sm text-muted">
        {available ? (
          <button
            type="button"
            onClick={isCurrent ? playerStore.getState().toggle : onPlay}
            aria-label={`${isPlaying ? 'Pause' : 'Play'} ${track.title}`}
            className="grid size-8 place-items-center rounded-full hover:bg-accent hover:text-ink"
          >
            {isPlaying ? (
              <Pause size={16} />
            ) : isCurrent ? (
              <Play size={16} />
            ) : (
              <>
                <span className="group-hover:hidden">{number}</span>
                <Play size={16} className="hidden group-hover:block" />
              </>
            )}
          </button>
        ) : (
          number
        )}
      </span>

      <div className="min-w-0">
        <p className={cn('truncate font-medium', isCurrent && 'text-accent')}>
          {track.title}
          {track.explicit && (
            <span
              title="Explicit"
              className="ml-2 rounded bg-muted px-1 text-xs font-bold text-ink"
            >
              E
            </span>
          )}
          {!available && <span className="ml-2 text-xs text-muted">(unavailable)</span>}
        </p>
        {/* A flex row, so each part is cut short inside the column: inline links would run on
            under the buttons beside it, which makes them hard to tap on a phone. */}
        <p className="flex min-w-0 text-sm whitespace-nowrap text-muted">
          <Link to={`/artist/${track.artist.slug}`} className="truncate hover:underline">
            {track.artist.artistName}
          </Link>
          {track.featuredArtists.length > 0 && (
            <span className="truncate">
              &nbsp;feat. {track.featuredArtists.map((a) => a.artistName).join(', ')}
            </span>
          )}
          {showAlbum && (
            <>
              <span className="shrink-0">&nbsp;·&nbsp;</span>
              <Link to={`/album/${track.album.id}`} className="truncate hover:underline">
                {track.album.title}
              </Link>
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-1 text-sm text-muted">
        {showPlays && (
          <span className="mr-2 hidden sm:inline">{formatCount(track.playCount)} plays</span>
        )}
        <button
          type="button"
          onClick={requireLogin(() => toggleLike.mutate({ trackId: track.id, liked: !liked }))}
          aria-label={liked ? `Unlike ${track.title}` : `Like ${track.title}`}
          aria-pressed={liked}
          className="rounded-md p-2 hover:bg-ink"
        >
          <Heart size={16} className={cn(liked && 'fill-accent text-accent')} />
        </button>
        <span className="w-12 text-right tabular-nums">{formatDuration(track.durationSec)}</span>
        <TrackMenu
          track={track}
          available={available}
          onReport={requireLogin(onReport)}
          onAddToMixtape={requireLogin(onAddToMixtape)}
        />
      </div>
    </li>
  );
}

/** "More" menu built on <details>, so it opens with keyboard and mouse without extra code. */
type MenuProps = {
  track: TrackSummary;
  available: boolean;
  onReport: () => void;
  onAddToMixtape: () => void;
};

function TrackMenu({ track, available, onReport, onAddToMixtape }: MenuProps) {
  // Closing hides the item that had focus, so hand focus back to the menu button. A dialog the
  // item opens then returns focus there too when it closes.
  const close = (e: React.MouseEvent) => {
    const details = e.currentTarget.closest('details');
    details?.removeAttribute('open');
    details?.querySelector('summary')?.focus();
  };
  const item = 'flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-ink';
  return (
    <details className="relative">
      <summary
        aria-label={`More actions for ${track.title}`}
        className="cursor-pointer list-none rounded-md p-2 hover:bg-ink"
      >
        <MoreHorizontal size={16} />
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-44 rounded-md border border-shelf-line bg-shelf p-1 text-paper shadow-xl">
        {available && (
          <>
            <button
              type="button"
              className={item}
              onClick={(e) => {
                close(e);
                playerStore.getState().playNext(track);
                toast(`"${track.title}" plays next`);
              }}
            >
              <ListStart size={16} /> Play next
            </button>
            <button
              type="button"
              className={item}
              onClick={(e) => {
                close(e);
                playerStore.getState().addToQueue(track);
                toast(`"${track.title}" added to the queue`);
              }}
            >
              <ListEnd size={16} /> Add to queue
            </button>
            <button
              type="button"
              className={item}
              onClick={(e) => {
                close(e);
                onAddToMixtape();
              }}
            >
              <ListPlus size={16} /> Add to mixtape…
            </button>
          </>
        )}
        <button
          type="button"
          className={item}
          onClick={(e) => {
            close(e);
            onReport();
          }}
        >
          <Flag size={16} /> Report
        </button>
      </div>
    </details>
  );
}
