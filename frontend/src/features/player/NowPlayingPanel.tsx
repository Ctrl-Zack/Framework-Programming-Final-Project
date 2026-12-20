import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import type { TrackSummary } from '@/api/types';
import { Artwork } from '@/components/Artwork';
import { LikeButton } from '@/components/LikeButton';
import { Button } from '@/components/ui/button';
import { useTrackLike } from '@/features/library/useLikes';
import { formatDuration, plural } from '@/lib/format';
import { findActiveLyricIndex } from '@/lib/lyrics';
import { fadeRise } from '@/lib/motion';
import { PEAK_COUNT } from '@/lib/peaks';
import { cn } from '@/lib/utils';
import { playerStore, usePlayer } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { usePlaybackTime } from './usePlaybackTime';
import { WaveformScrubber } from './WaveformScrubber';

const NEXT_SHOWN = 3;
const ARTIST_STALE_MS = 5 * 60_000;

type Props = {
  overlay: boolean;
  onClose: () => void;
};

export function NowPlayingPanel({ overlay, onClose }: Props) {
  const track = usePlayer((s) => s.queue[s.index]?.track);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between pl-1">
        <h2 className="text-base font-bold">Now playing</h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close Now playing"
          autoFocus={overlay}
          className="rounded-full text-muted-foreground hover:text-foreground"
        >
          <X className="size-5" />
        </Button>
      </div>
      {track ? (
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={track.id} {...fadeRise} className="flex flex-col gap-4">
            <Playing track={track} />
          </m.div>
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
        {like && <LikeButton title={track.title} liked={like.liked} onToggle={like.toggle} />}
      </div>
      {track.peaks?.length === PEAK_COUNT && <NowPlayingWaveform track={track} />}
      {(track.lyricsMode === 'SYNCED' || track.lyricsMode === 'PLAIN') && (
        <LyricsPreview track={track} />
      )}
      <AboutArtist slug={track.artist.slug} />
      <NextInQueue />
    </>
  );
}

function NowPlayingWaveform({ track }: { track: TrackSummary }) {
  const currentTime = usePlaybackTime();
  const duration = usePlayer((s) => s.duration) || track.durationSec;
  const previewOnly = usePlayer((s) => s.previewOnly);
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-secondary/60 px-3 py-2.5">
      <WaveformScrubber
        peaks={track.peaks}
        currentTime={currentTime}
        duration={duration}
        trackDurationSec={track.durationSec}
        previewOnly={previewOnly}
        height={32}
        onSeek={(seconds) => playerStore.getState().seek(seconds)}
      />
      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{formatDuration(currentTime)}</span>
        <span>{formatDuration(duration)}</span>
      </div>
    </div>
  );
}

function LyricsPreview({ track }: { track: TrackSummary }) {
  const detail = useQuery({
    queryKey: queryKeys.track(track.id),
    queryFn: () => catalogApi.track(track.id),
    staleTime: ARTIST_STALE_MS,
  });
  const currentTime = usePlaybackTime();
  if (!detail.data) return null;

  const synced = detail.data.syncedLyrics;
  const plain = detail.data.lyrics;
  if (!synced?.length && !plain) return null;

  let body: ReactNode;
  if (synced?.length) {
    const active = findActiveLyricIndex(synced, currentTime * 1000);
    const start = Math.max(0, Math.min(Math.max(0, active - 1), Math.max(0, synced.length - 3)));
    const slice = synced.slice(start, start + 3);
    body = (
      <div className="flex flex-col gap-1.5 text-sm">
        {slice.map((line, offset) => {
          const index = start + offset;
          const isCurrent = index === active;
          return (
            <p
              key={`${line.timeMs}-${index}`}
              className={cn(
                'font-semibold leading-snug transition-colors',
                isCurrent ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {line.text || '•••'}
            </p>
          );
        })}
      </div>
    );
  } else {
    body = (
      <p className="line-clamp-4 whitespace-pre-line text-sm text-muted-foreground">{plain}</p>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-secondary/60 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">Lyrics</h3>
        <Button
          asChild
          variant="link"
          size="sm"
          className="h-auto p-0 text-muted-foreground hover:text-foreground"
        >
          <Link to="/lyrics">Show all</Link>
        </Button>
      </div>
      {body}
    </div>
  );
}

function AboutArtist({ slug }: { slug: string }) {
  const artist = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => catalogApi.artist(slug),
    staleTime: ARTIST_STALE_MS,
  });
  if (!artist.data) return null;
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
