import {
  ListMusic,
  MicVocal,
  PanelRight,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useCallback, useMemo, type ComponentProps } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Artwork } from '@/components/Artwork';
import { LikeButton } from '@/components/LikeButton';
import { PlayButton } from '@/components/PlayButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { usePlaybackTime } from './usePlaybackTime';
import { useTrackLike } from '@/features/library/useLikes';
import { formatDuration } from '@/lib/format';
import { fadeRise } from '@/lib/motion';
import { useDockedNowPlaying } from '@/lib/useMediaQuery';
import { cn } from '@/lib/utils';
import { playerStore, usePlayer } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { PREVIEW_SEC } from './engine';
import { Queue } from './Queue';
import { useMediaSession } from './useMediaSession';
import { usePlayerShortcuts } from './usePlayerShortcuts';
import { WaveformScrubber } from './WaveformScrubber';

export function PlayerBar() {
  const track = usePlayer((s) => s.queue[s.index]?.track);
  const location = useLocation();
  const navigate = useNavigate();
  const onLyrics = location.pathname === '/lyrics';
  const hasLyrics = track?.lyricsMode === 'SYNCED' || track?.lyricsMode === 'PLAIN';
  const toggleLyrics = useCallback(() => {
    if (!track) return;
    if (onLyrics) navigate(-1);
    else if (hasLyrics) navigate('/lyrics');
  }, [hasLyrics, navigate, onLyrics, track]);
  const shortcutOpts = useMemo(() => ({ onToggleLyrics: toggleLyrics }), [toggleLyrics]);
  usePlayerShortcuts(shortcutOpts);
  useMediaSession();

  if (!track) {
    return (
      <div className="px-4 py-5 text-sm text-muted-foreground">
        Nothing playing. Pick a track to start.
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-2 py-2 md:grid-cols-[1fr_2fr_1fr]">
      <NowPlaying />
      <div className="col-span-2 row-start-2 flex flex-col items-center gap-1 md:col-span-1 md:row-start-auto">
        <Controls />
        <Progress />
      </div>
      <div className="flex items-center justify-end gap-1">
        <LyricsToggle disabled={!hasLyrics && !onLyrics} on={onLyrics} onToggle={toggleLyrics} />
        <NowPlayingToggle />
        <QueueToggle />
        <VolumeControl />
      </div>
      <Queue />
    </div>
  );
}

function BarButton({ on, className, ...rest }: ComponentProps<typeof Button> & { on?: boolean }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      {...rest}
      className={cn(
        'rounded-full text-muted-foreground hover:text-foreground active:scale-90',
        on && 'text-primary hover:text-primary',
        className,
      )}
    />
  );
}

function NowPlaying() {
  const track = usePlayer((s) => s.queue[s.index]!.track);
  const previewOnly = usePlayer((s) => s.previewOnly);
  const like = useTrackLike(track.id);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <AnimatePresence mode="wait" initial={false}>
        <m.div key={track.id} {...fadeRise} className="flex min-w-0 items-center gap-3">
          <Artwork
            src={track.album.coverUrl}
            name={track.album.title}
            color={track.album.cassette.color}
            className="size-12"
          />
          <div className="min-w-0">
            <Link
              to={`/album/${track.album.id}`}
              className="block truncate text-sm font-medium hover:underline"
            >
              {track.title}
            </Link>
            <Link
              to={`/artist/${track.artist.slug}`}
              className="block truncate text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              {track.artist.artistName}
            </Link>
          </div>
        </m.div>
      </AnimatePresence>
      {like && (
        <LikeButton
          title={track.title}
          liked={like.liked}
          onToggle={like.toggle}
          size="sm"
          className="hidden sm:inline-flex"
        />
      )}
      {previewOnly && <Badge className="bg-warning text-primary-foreground">Preview</Badge>}
    </div>
  );
}

function Controls() {
  const status = usePlayer((s) => s.status);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const p = playerStore.getState();
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;
  const playing = status === 'playing';
  return (
    <div className="flex items-center gap-2">
      <BarButton onClick={p.toggleShuffle} aria-label="Shuffle" aria-pressed={shuffle} on={shuffle}>
        <Shuffle />
      </BarButton>
      <BarButton onClick={p.previous} aria-label="Previous">
        <SkipBack className="fill-current" />
      </BarButton>
      <PlayButton
        playing={playing}
        onClick={p.toggle}
        aria-label={playing ? 'Pause' : 'Play'}
        className="bg-foreground text-background hover:bg-foreground"
      />
      <BarButton onClick={p.next} aria-label="Next">
        <SkipForward className="fill-current" />
      </BarButton>
      <BarButton onClick={p.cycleRepeat} aria-label={`Repeat: ${repeat}`} on={repeat !== 'off'}>
        <RepeatIcon />
      </BarButton>
    </div>
  );
}

function Progress() {
  const peaks = usePlayer((s) => s.queue[s.index]?.track.peaks);
  const trackDurationSec = usePlayer((s) => s.queue[s.index]?.track.durationSec ?? 0);
  const previewOnly = usePlayer((s) => s.previewOnly);
  const currentTime = usePlaybackTime();
  const duration = usePlayer((s) => s.duration);
  const status = usePlayer((s) => s.status);
  const error = usePlayer((s) => s.error);
  const previewEnded = usePlayer((s) => s.previewEnded);
  const location = useLocation();

  if (previewEnded) {
    const next = encodeURIComponent(location.pathname + location.search);
    return (
      <p role="status" className="text-sm">
        Preview over ({PREVIEW_SEC} s).{' '}
        <Link to={`/login?next=${next}`} className="text-primary underline">
          Log in to hear the full track
        </Link>
      </p>
    );
  }
  if (status === 'error')
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  return (
    <div className="flex w-full max-w-xl items-center gap-2 text-xs text-muted-foreground tabular-nums">
      <span className="w-10 text-right">{formatDuration(currentTime)}</span>
      <WaveformScrubber
        peaks={peaks}
        currentTime={currentTime}
        duration={duration}
        trackDurationSec={trackDurationSec}
        previewOnly={previewOnly}
        onSeek={(seconds) => playerStore.getState().seek(seconds)}
      />
      <span className="w-10">{status === 'loading' ? '…' : formatDuration(duration)}</span>
    </div>
  );
}

function VolumeControl() {
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const level = muted ? 0 : Math.round(volume * 100);
  return (
    <>
      <BarButton
        onClick={playerStore.getState().toggleMute}
        aria-label={muted ? 'Unmute' : 'Mute'}
        aria-pressed={muted}
      >
        {muted || volume === 0 ? <VolumeX /> : <Volume2 />}
      </BarButton>
      <Slider
        min={0}
        max={100}
        step={1}
        value={[level]}
        onValueChange={([v]) => playerStore.getState().setVolume(v! / 100)}
        aria-label="Volume"
        aria-valuetext={`${level} %`}
        className="hidden w-24 lg:flex"
      />
    </>
  );
}

function QueueToggle() {
  const open = useUiStore((s) => s.queueOpen);
  return (
    <BarButton
      onClick={() => useUiStore.getState().setQueueOpen(!open)}
      aria-label="Queue"
      aria-expanded={open}
      on={open}
    >
      <ListMusic />
    </BarButton>
  );
}

function LyricsToggle({
  disabled,
  on,
  onToggle,
}: {
  disabled: boolean;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <BarButton
      onClick={onToggle}
      disabled={disabled}
      aria-label="Lyrics"
      aria-pressed={on}
      title={disabled ? 'No lyrics available' : 'Lyrics (L)'}
      on={on}
    >
      <MicVocal />
    </BarButton>
  );
}

function NowPlayingToggle() {
  const docked = useDockedNowPlaying();
  const open = useUiStore((s) => (docked ? s.nowPlayingDocked : s.nowPlayingOverlay));
  const toggle = () =>
    useUiStore.getState().setNowPlaying(docked ? { docked: !open } : { overlay: !open });
  return (
    <BarButton
      id="now-playing-toggle"
      onClick={toggle}
      aria-label="Now playing"
      aria-expanded={open}
      on={open}
    >
      <PanelRight />
    </BarButton>
  );
}
