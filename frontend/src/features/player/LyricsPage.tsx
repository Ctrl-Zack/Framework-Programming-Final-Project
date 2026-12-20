import { useQuery } from '@tanstack/react-query';
import { MicVocal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import type { LyricLine, TrackSummary } from '@/api/types';
import { Artwork } from '@/components/Artwork';
import { EmptyState } from '@/components/EmptyState';
import { QueryState } from '@/components/QueryState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { findActiveLyricIndex } from '@/lib/lyrics';
import { cn } from '@/lib/utils';
import { playerStore, usePlayer } from '@/stores/player';
import { PREVIEW_SEC } from './engine';
import { usePlaybackTime } from './usePlaybackTime';

const TRACK_STALE_MS = 5 * 60_000;

export function LyricsPage() {
  const track = usePlayer((s) => s.queue[s.index]?.track);
  const previewOnly = usePlayer((s) => s.previewOnly);
  const navigate = useNavigate();

  const detail = useQuery({
    queryKey: track ? queryKeys.track(track.id) : (['track', 'none'] as const),
    queryFn: () => catalogApi.track(track!.id),
    enabled: Boolean(track),
    staleTime: TRACK_STALE_MS,
  });

  if (!track) {
    return (
      <EmptyState icon={<MicVocal />} title="Nothing playing">
        Pick a track to view its lyrics.
      </EmptyState>
    );
  }

  const mode = detail.data?.syncedLyrics?.length ? 'SYNCED' : detail.data?.lyrics ? 'PLAIN' : null;

  return (
    <div className="flex flex-col gap-6">
      <header className="relative isolate -mx-4 -mt-4 flex flex-wrap items-center gap-4 px-4 pt-6 pb-5 md:-mx-6 md:-mt-6 md:px-6 md:pt-8">
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-1 rounded-t-lg"
          style={{
            background: `linear-gradient(to bottom, color-mix(in oklab, ${track.album.cassette.color} 25%, var(--card)), var(--card))`,
          }}
        />
        <Artwork
          src={track.album.coverUrl}
          name={track.album.title}
          color={track.album.cassette.color}
          className="size-16 shrink-0 rounded-md shadow-md shadow-black/30 sm:size-20"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">
              <Link to={`/album/${track.album.id}`} className="hover:underline">
                {track.title}
              </Link>
            </h1>
            {mode && <Badge variant="secondary">{mode === 'SYNCED' ? 'Synced' : 'Plain'}</Badge>}
          </div>
          <Link
            to={`/artist/${track.artist.slug}`}
            className="text-sm text-muted-foreground hover:text-foreground hover:underline"
          >
            {track.artist.artistName}
          </Link>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          aria-label="Close lyrics"
          className="rounded-full text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" />
          Close
        </Button>
      </header>

      <QueryState
        isPending={detail.isPending}
        error={detail.error}
        what="lyrics"
        skeleton={
          <div className="flex max-w-2xl flex-col gap-4 py-2">
            {[72, 58, 80, 64, 52, 70].map((w, i) => (
              <Skeleton key={i} className="h-7" style={{ width: `${w}%` }} />
            ))}
          </div>
        }
      />

      {detail.data &&
        (detail.data.syncedLyrics?.length ? (
          <SyncedLyricsView
            key={track.id}
            track={track}
            lines={detail.data.syncedLyrics}
            previewOnly={previewOnly}
          />
        ) : detail.data.lyrics ? (
          <p className="max-w-2xl whitespace-pre-line text-lg leading-relaxed text-foreground/90">
            {detail.data.lyrics}
          </p>
        ) : (
          <EmptyState icon={<MicVocal />} title="No lyrics yet">
            This track does not have lyrics yet.
          </EmptyState>
        ))}
    </div>
  );
}

function SyncedLyricsView({
  track,
  lines,
  previewOnly,
}: {
  track: TrackSummary;
  lines: LyricLine[];
  previewOnly: boolean;
}) {
  const currentTime = usePlaybackTime();
  const activeIndex = findActiveLyricIndex(lines, currentTime * 1000);
  const [autoScroll, setAutoScroll] = useState(true);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const location = useLocation();
  const firstLockedIndex = previewOnly
    ? lines.findIndex((line) => line.timeMs >= PREVIEW_SEC * 1000)
    : -1;

  useEffect(() => {
    if (!autoScroll || activeIndex < 0) return;
    const activeEl = lineRefs.current[activeIndex];
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    activeEl?.scrollIntoView?.({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  }, [activeIndex, autoScroll]);

  const handleSeek = (timeMs: number) => {
    setAutoScroll(true);
    playerStore.getState().seek(timeMs / 1000);
  };

  const next = encodeURIComponent(location.pathname + location.search);

  return (
    <div
      className="relative flex flex-col gap-3 pb-16"
      onWheel={() => setAutoScroll(false)}
      onTouchStart={() => setAutoScroll(false)}
    >
      <ol aria-label={`Synced lyrics for ${track.title}`} className="flex max-w-3xl flex-col gap-3">
        {lines.map((line, i) => {
          const isActive = i === activeIndex;
          const isPast = activeIndex >= 0 && i < activeIndex;
          const isLocked = previewOnly && line.timeMs >= PREVIEW_SEC * 1000;
          return (
            <li key={`${line.timeMs}-${i}`} className="flex flex-col gap-2">
              {i === firstLockedIndex && (
                <p className="mt-4 text-sm text-muted-foreground">
                  Preview ends at {PREVIEW_SEC} s.{' '}
                  <Link to={`/login?next=${next}`} className="text-foreground underline">
                    Log in to hear the full track and jump to these lines
                  </Link>
                </p>
              )}
              <button
                ref={(el) => {
                  lineRefs.current[i] = el;
                }}
                type="button"
                disabled={isLocked}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => handleSeek(line.timeMs)}
                className={cn(
                  'w-fit max-w-full rounded-md px-1 py-0.5 text-left text-2xl font-bold tracking-tight transition-[color,opacity,transform] sm:text-3xl',
                  isActive
                    ? 'text-foreground motion-safe:origin-left motion-safe:scale-[1.01]'
                    : isPast
                      ? 'text-muted-foreground/55 hover:text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  isLocked && 'cursor-not-allowed opacity-45 hover:text-muted-foreground',
                )}
              >
                {line.text.length > 0 ? (
                  line.text
                ) : (
                  <span aria-label="Instrumental break" className="tracking-widest opacity-60">
                    •••
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      {!autoScroll && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setAutoScroll(true);
            if (activeIndex >= 0) {
              lineRefs.current[activeIndex]?.scrollIntoView?.({
                block: 'center',
                behavior: 'smooth',
              });
            }
          }}
          className="fixed bottom-24 left-1/2 z-20 -translate-x-1/2 rounded-full shadow-lg"
        >
          Sync to music
        </Button>
      )}
    </div>
  );
}
