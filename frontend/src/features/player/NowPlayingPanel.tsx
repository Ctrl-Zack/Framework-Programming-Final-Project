import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import type { TrackSummary } from '@/api/types';
import { Artwork } from '@/components/Artwork';
import { LikeButton } from '@/components/LikeButton';
import { Button } from '@/components/ui/button';
import { useTrackLike } from '@/features/library/useLikes';
import { plural } from '@/lib/format';
import { fadeRise } from '@/lib/motion';
import { playerStore, usePlayer } from '@/stores/player';
import { useUiStore } from '@/stores/ui';

const NEXT_SHOWN = 3;
const ARTIST_STALE_MS = 5 * 60_000; // the artist does not change while a track plays

type Props = {
  /** In the sheet over the page (narrower screens): the close button takes the focus. */
  overlay: boolean;
  onClose: () => void;
};

/**
 * The Now playing panel (SHADCN_PLAN S1): the cover, the title and artist, a like button, About
 * the artist and the next tracks in the queue. A new track fades and rises in.
 */
export function NowPlayingPanel({ overlay, onClose }: Props) {
  const track = usePlayer((s) => s.queue[s.index]?.track);
  // A plain block: the <aside> or sheet around it is the landmark.
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between pl-1">
        <h2 className="text-base font-bold">Now playing</h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close Now playing"
          // Opened over the page: focus moves into it, and Esc or this button gives it back.
          autoFocus={overlay}
          className="rounded-full text-muted-foreground hover:text-foreground"
        >
          <X className="size-5" />
        </Button>
      </div>
      {track ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={track.id} {...fadeRise} className="flex flex-col gap-4">
            <Playing track={track} />
          </motion.div>
        </AnimatePresence>
      ) : (
        <p className="px-1 text-sm text-muted-foreground">
          Nothing playing. Pick a track to start.
        </p>
      )}
    </div>
  );
}

function Playing({ track }: { track: TrackSummary }) {
  const like = useTrackLike(track.id);
  return (
    <>
      <Artwork
        src={track.album.coverUrl}
        name={track.album.title}
        color={track.album.cassette.color}
        className="w-full rounded-lg shadow-xl shadow-black/40"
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
            className="block truncate text-muted-foreground hover:text-foreground hover:underline"
          >
            {track.artist.artistName}
          </Link>
        </div>
        {/* Signed-in users only: guests like from a track list, which asks them to log in. */}
        {like && <LikeButton title={track.title} liked={like.liked} onToggle={like.toggle} />}
      </div>
      <AboutArtist slug={track.artist.slug} />
      <NextInQueue />
    </>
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
    <div className="flex flex-col gap-3 rounded-lg bg-secondary/60 p-4">
      <h3 className="text-sm font-bold">About the artist</h3>
      <div className="flex items-center gap-3">
        <Artwork src={a.avatarUrl} name={a.artistName} shape="round" className="size-14" />
        <div className="min-w-0">
          <Link to={`/artist/${a.slug}`} className="block truncate font-semibold hover:underline">
            {a.artistName}
          </Link>
          <p className="text-sm text-muted-foreground tabular-nums">
            {plural(a.followerCount, 'follower')}
          </p>
        </div>
      </div>
      {a.bio && <p className="line-clamp-4 text-sm text-muted-foreground">{a.bio}</p>}
    </div>
  );
}

function NextInQueue() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const next = queue.slice(index + 1, index + 1 + NEXT_SHOWN);
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-secondary/60 p-3">
      <div className="flex items-center justify-between pl-1">
        <h3 className="text-sm font-bold">Next in queue</h3>
        <Button
          variant="link"
          size="sm"
          onClick={() => useUiStore.getState().setQueueOpen(true)}
          className="text-muted-foreground hover:text-foreground"
        >
          Open queue
        </Button>
      </div>
      {next.length === 0 ? (
        <p className="px-1 text-sm text-muted-foreground">Nothing after this track.</p>
      ) : (
        <ol>
          {next.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => playerStore.getState().jumpTo(item.key)}
                className="flex w-full items-center gap-3 rounded-md p-1 text-left transition-colors hover:bg-accent/60"
              >
                <Artwork
                  src={item.track.album.coverUrl}
                  name={item.track.album.title}
                  color={item.track.album.cassette.color}
                  className="size-10"
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.track.title}</span>
                  <span className="sr-only">, </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.track.artist.artistName}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
