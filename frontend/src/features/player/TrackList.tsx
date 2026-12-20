import { Flag, ListEnd, ListPlus, ListStart, Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { TrackSummary } from '@/api/types';
import { Equalizer } from '@/components/Equalizer';
import { LikeButton } from '@/components/LikeButton';
import { MoreMenu, type MoreItem } from '@/components/MoreMenu';
import { Badge } from '@/components/ui/badge';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { useLikedIds, useToggleLike } from '@/features/library/useLikes';
import { AddToMixtapeDialog } from '@/features/mixtapes/AddToMixtapeDialog';
import { ReportDialog } from '@/features/report/ReportDialog';
import { LIST_ROW } from '@/lib/styles';
import { cn } from '@/lib/utils';
import { formatCount, formatDuration } from '@/lib/format';
import { playerStore, usePlayer } from '@/stores/player';
import { toast } from '@/lib/toast';

type Props = {
  tracks: TrackSummary[];
  /** Number column: the album's track number, or the position in the list (charts, search). */
  numbering?: 'trackNumber' | 'position';
  showAlbum?: boolean;
  /** False on an album by one artist: the artist is in the hero, featured artists still show. */
  showArtist?: boolean;
  /** Play counts, only where they rank the list (charts, top tracks, search by plays). */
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
  showArtist = true,
  showPlays = false,
  unavailableIds,
  empty = 'No tracks.',
}: Props) {
  const liked = useLikedIds(tracks.map((t) => t.id));
  const [reporting, setReporting] = useState<TrackSummary | null>(null);
  const [adding, setAdding] = useState<TrackSummary | null>(null);
  const playable = tracks.filter((t) => !unavailableIds?.has(t.id));

  if (tracks.length === 0) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <>
      <ol className="flex flex-col">
        {tracks.map((track, i) => (
          <TrackRow
            key={`${track.id}-${i}`}
            track={track}
            number={numbering === 'trackNumber' ? track.trackNumber : i + 1}
            showAlbum={showAlbum}
            showArtist={showArtist}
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
  showArtist: boolean;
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
  showArtist,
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
        // Hover tints the row; the current row keeps a light tint (SHADCN_PLAN 5, track row).
        'group grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 focus-within:bg-accent/60',
        LIST_ROW,
        isCurrent && 'bg-accent/40',
        !available && 'opacity-50',
      )}
    >
      {/* The number is a sibling of the play button, not inside it: the button's name ("Play
          <title>") would not contain its visible text, which screen reader users speaking
          commands rely on (Lighthouse label-content-name-mismatch). */}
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
        {/* The current row shows bouncing bars instead of its number until it is hovered. */}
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
            className={cn(
              'absolute inset-0 mx-auto grid size-8 place-items-center rounded-full text-foreground opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 active:scale-90',
            )}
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
        {/* A flex row, so each part is cut short inside the column: inline links would run on
            under the buttons beside it, which makes them hard to tap on a phone. */}
        <p className="flex min-w-0 text-sm whitespace-nowrap text-muted-foreground">
          {showArtist && (
            <Link to={`/artist/${track.artist.slug}`} className="truncate hover:underline">
              {track.artist.artistName}
            </Link>
          )}
          {track.featuredArtists.length > 0 && (
            <span className="truncate">
              {showArtist && <>&nbsp;</>}feat.{' '}
              {track.featuredArtists.map((a) => a.artistName).join(', ')}
            </span>
          )}
          {showAlbum && (
            // Spacing, not a middle dot, between the parts (audit F9); hidden on phones.
            <Link
              to={`/album/${track.album.id}`}
              className="ml-3 hidden truncate hover:underline sm:inline"
            >
              {track.album.title}
            </Link>
          )}
        </p>
      </div>

      <div className="flex items-center gap-1 text-sm text-muted-foreground">
        {showPlays && (
          <span className="mr-2 hidden sm:inline">{formatCount(track.playCount)} plays</span>
        )}
        <LikeButton
          size="sm"
          title={track.title}
          liked={liked}
          onToggle={requireLogin(() => toggleLike.mutate({ trackId: track.id, liked: !liked }))}
          // Only liked hearts stay visible; the others show on hover, like the reference app.
          className={cn(
            !liked && 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100',
          )}
        />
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

type MenuProps = {
  track: TrackSummary;
  available: boolean;
  onReport: () => void;
  onAddToMixtape: () => void;
};

/** The row's "more" menu: queue actions for playable tracks, then Report. */
function TrackMenu({ track, available, onReport, onAddToMixtape }: MenuProps) {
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
