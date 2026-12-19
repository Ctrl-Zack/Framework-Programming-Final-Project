import { useQuery } from '@tanstack/react-query';
import { CassetteTape, Heart, X } from 'lucide-react';
import { Link } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import type { TrackSummary } from '@/api/types';
import { GlassButton } from '@/components/glass/GlassButton';
import { Tape } from '@/components/Tape';
import { useLikedIds, useToggleLike } from '@/features/library/useLikes';
import { cn } from '@/lib/cn';
import { plural } from '@/lib/format';
import { useAuthStore } from '@/stores/auth';
import { playerStore, usePlayer } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { openDeck } from './deck';

const NEXT_SHOWN = 3;
const ARTIST_STALE_MS = 5 * 60_000; // the artist does not change while a track plays

type Props = {
  /** Over the page (narrower screens): the tape is drawn in 2D, above the 3D canvas. */
  overlay: boolean;
  onClose: () => void;
};

/**
 * The Now playing panel (FRONTEND_ITERATIVE 3): the current tape (reels turn, packs follow the
 * progress), its title and artist, a like button, the deck button, About the artist and the next
 * tracks in the queue.
 */
export function NowPlayingPanel({ overlay, onClose }: Props) {
  const track = usePlayer((s) => s.queue[s.index]?.track);
  // A plain block: the <aside> around it is the landmark.
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between pl-1">
        <h2 className="text-lg">Now playing</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Now playing"
          // Opened over the page: focus moves into it, and Esc or this button gives it back.
          autoFocus={overlay}
          className="grid size-11 place-items-center rounded-full text-muted hover:bg-paper/8 hover:text-paper"
        >
          <X size={18} />
        </button>
      </div>
      {track ? (
        <Playing track={track} overlay={overlay} />
      ) : (
        <p className="px-1 text-sm text-muted">Nothing playing. Pick a track to start the tape.</p>
      )}
    </div>
  );
}

function Playing({ track, overlay }: { track: TrackSummary; overlay: boolean }) {
  const playing = usePlayer((s) => s.status === 'playing');
  const progress = usePlayer((s) => (s.duration > 0 ? Math.min(1, s.currentTime / s.duration) : 0));
  return (
    <>
      <Tape
        color={track.album.cassette.color}
        style={track.album.cassette.style}
        coverUrl={track.album.coverUrl}
        title={track.album.title}
        artistName={track.artist.artistName}
        spinning={playing}
        progress={progress}
        flat={overlay}
        withDeck
        className="w-full"
      />
      <div className="flex items-start gap-2 px-1">
        <div className="min-w-0 flex-1">
          <Link
            to={`/album/${track.album.id}`}
            className="block truncate text-xl font-bold hover:underline"
          >
            {track.title}
          </Link>
          <Link
            to={`/artist/${track.artist.slug}`}
            className="block truncate text-muted hover:underline"
          >
            {track.artist.artistName}
          </Link>
        </div>
        <LikeButton track={track} />
      </div>
      <GlassButton onClick={(e) => openDeck(e.currentTarget)} className="mx-1">
        <CassetteTape size={18} aria-hidden /> Open tape deck
      </GlassButton>
      <AboutArtist slug={track.artist.slug} />
      <NextInQueue />
    </>
  );
}

/** Signed-in users only: guests like from a track list, which asks them to log in. */
function LikeButton({ track }: { track: TrackSummary }) {
  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  const liked = useLikedIds(loggedIn ? [track.id] : []).has(track.id);
  const toggle = useToggleLike();
  if (!loggedIn) return null;
  return (
    <button
      type="button"
      onClick={() => toggle.mutate({ trackId: track.id, liked: !liked })}
      aria-label={liked ? `Unlike ${track.title}` : `Like ${track.title}`}
      aria-pressed={liked}
      className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-paper/8"
    >
      <Heart size={20} className={cn(liked && 'fill-accent text-accent')} />
    </button>
  );
}

function AboutArtist({ slug }: { slug: string }) {
  const artist = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => catalogApi.artist(slug),
    staleTime: ARTIST_STALE_MS,
  });
  if (!artist.data) return null; // a side note: no spinner, no error line for it
  const a = artist.data;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-paper/4 p-4">
      <h3 className="text-base">About the artist</h3>
      <div className="flex items-center gap-3">
        {a.avatarUrl ? (
          <img src={a.avatarUrl} alt="" className="size-14 rounded-full object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-14 place-items-center rounded-full bg-paper/10 text-xl font-bold"
          >
            {a.artistName.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <Link to={`/artist/${a.slug}`} className="block truncate font-semibold hover:underline">
            {a.artistName}
          </Link>
          <p className="text-sm text-muted tabular-nums">{plural(a.followerCount, 'follower')}</p>
        </div>
      </div>
      {a.bio && <p className="line-clamp-4 text-sm text-muted">{a.bio}</p>}
    </div>
  );
}

function NextInQueue() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const next = queue.slice(index + 1, index + 1 + NEXT_SHOWN);
  return (
    <div className="flex flex-col gap-1 px-1">
      <div className="flex items-center justify-between">
        <h3 className="text-base">Next in queue</h3>
        <GlassButton onClick={() => useUiStore.getState().setQueueOpen(true)} className="px-4">
          Open queue
        </GlassButton>
      </div>
      {next.length === 0 ? (
        <p className="text-sm text-muted">Nothing after this track.</p>
      ) : (
        <ol>
          {next.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => playerStore.getState().jumpTo(item.key)}
                className="glass-row flex w-full min-h-11 flex-col justify-center px-2 py-1 text-left"
              >
                <span className="block truncate text-sm font-medium">{item.track.title}</span>
                <span className="sr-only">, </span>
                <span className="block truncate text-xs text-muted">
                  {item.track.artist.artistName}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
