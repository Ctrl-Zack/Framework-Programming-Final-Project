import {
  CassetteTape,
  ListMusic,
  PanelRight,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassSlider } from '@/components/glass/GlassSlider';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/format';
import { useDockedNowPlaying } from '@/lib/useMediaQuery';
import { playerStore, usePlayer } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { closeDeck, openDeck } from './deck';
import { PREVIEW_SEC } from './engine';
import { Queue } from './Queue';
import { useMediaSession } from './useMediaSession';
import { usePlayerShortcuts } from './usePlayerShortcuts';

/** The global player bar (US-04). It lives in the app layout, so it survives page navigation. */
export function PlayerBar() {
  const track = usePlayer((s) => s.queue[s.index]?.track);
  const queueOpen = useUiStore((s) => s.queueOpen);
  const setQueueOpen = useUiStore((s) => s.setQueueOpen);
  usePlayerShortcuts();
  useMediaSession();

  if (!track) {
    return (
      <div className="px-4 py-4 text-sm text-muted md:px-6">
        Nothing playing. Pick a track to start the tape.
      </div>
    );
  }
  return (
    // Phones: the track and the buttons on one row, the transport and progress under them.
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-3 py-2 md:grid-cols-[1fr_2fr_1fr] md:px-4">
      <NowPlaying />
      <div className="col-span-2 row-start-2 flex flex-col items-center gap-1 md:col-span-1 md:row-start-auto">
        <Controls />
        <Progress />
      </div>
      <div className="flex items-center justify-end gap-1 md:gap-2">
        <NowPlayingToggle />
        <DeckToggle />
        <button
          type="button"
          onClick={() => setQueueOpen(!queueOpen)}
          aria-label="Queue"
          aria-expanded={queueOpen}
          className={cn('rounded-full p-2 hover:bg-paper/8', queueOpen && 'text-accent')}
        >
          <ListMusic size={18} />
        </button>
        <VolumeControl />
      </div>
      {queueOpen && <Queue onClose={() => setQueueOpen(false)} />}
    </div>
  );
}

function NowPlaying() {
  const track = usePlayer((s) => s.queue[s.index]!.track);
  const previewOnly = usePlayer((s) => s.previewOnly);
  return (
    <div className="flex min-w-0 items-center gap-3">
      {track.album.coverUrl ? (
        <img src={track.album.coverUrl} alt="" className="size-12 rounded" />
      ) : (
        <span
          className="size-12 rounded"
          style={{ background: track.album.cassette.color }}
          aria-hidden
        />
      )}
      <div className="min-w-0">
        <Link
          to={`/album/${track.album.id}`}
          className="block truncate font-medium hover:underline"
        >
          {track.title}
        </Link>
        <Link
          to={`/artist/${track.artist.slug}`}
          className="block truncate text-sm text-muted hover:underline"
        >
          {track.artist.artistName}
        </Link>
      </div>
      {previewOnly && (
        <span className="rounded-full bg-warn px-2 text-xs font-bold text-ink">Preview</span>
      )}
    </div>
  );
}

function Controls() {
  const status = usePlayer((s) => s.status);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const p = playerStore.getState();
  const btn = 'rounded-full p-2 hover:bg-paper/8 disabled:opacity-40';
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat;
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={p.toggleShuffle}
        aria-label="Shuffle"
        aria-pressed={shuffle}
        className={cn(btn, shuffle && 'text-accent')}
      >
        <Shuffle size={18} />
      </button>
      <button type="button" onClick={p.previous} aria-label="Previous" className={btn}>
        <SkipBack size={18} />
      </button>
      {/* The bar's main action: a primary glass circle (ADR-081). */}
      <GlassButton
        tone="primary"
        onClick={p.toggle}
        aria-label={status === 'playing' ? 'Pause' : 'Play'}
        className="size-12 px-0"
      >
        {status === 'playing' ? <Pause size={20} /> : <Play size={20} />}
      </GlassButton>
      <button type="button" onClick={p.next} aria-label="Next" className={btn}>
        <SkipForward size={18} />
      </button>
      <button
        type="button"
        onClick={p.cycleRepeat}
        aria-label={`Repeat: ${repeat}`}
        className={cn(btn, repeat !== 'off' && 'text-accent')}
      >
        <RepeatIcon size={18} />
      </button>
    </div>
  );
}

function Progress() {
  const currentTime = usePlayer((s) => s.currentTime);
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
        <Link to={`/login?next=${next}`} className="text-accent underline">
          Log in to hear the full track
        </Link>
      </p>
    );
  }
  if (status === 'error')
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  return (
    <div className="flex w-full max-w-xl items-center gap-2 text-xs text-muted tabular-nums">
      <span className="w-10 text-right">{formatDuration(currentTime)}</span>
      <input
        type="range"
        min={0}
        max={Math.max(1, Math.floor(duration))}
        step={1}
        value={Math.floor(currentTime)}
        onChange={(e) => playerStore.getState().seek(Number(e.target.value))}
        aria-label="Seek"
        aria-valuetext={`${formatDuration(currentTime)} of ${formatDuration(duration)}`}
        className="flex-1 accent-accent"
      />
      <span className="w-10">{status === 'loading' ? '…' : formatDuration(duration)}</span>
    </div>
  );
}

function VolumeControl() {
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  return (
    <>
      <button
        type="button"
        onClick={playerStore.getState().toggleMute}
        aria-label={muted ? 'Unmute' : 'Mute'}
        aria-pressed={muted}
        className="rounded-full p-2 hover:bg-paper/8"
      >
        {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
      {/* Phones set the volume with their own buttons; the mute button stays. The wrapper
          hides it: the slider element sets its own display, which a class on it would lose to. */}
      <div className="hidden w-28 lg:block">
        <GlassSlider
          label="Volume"
          value={muted ? 0 : Math.round(volume * 100)}
          onChange={(v) => playerStore.getState().setVolume(v / 100)}
        />
      </div>
    </>
  );
}

/** Opens or closes the tape deck panel (ADR-067). */
function DeckToggle() {
  const open = useUiStore((s) => s.deckOpen);
  return (
    <button
      id="deck-toggle"
      type="button"
      onClick={(e) => (open ? closeDeck() : openDeck(e.currentTarget))}
      aria-label="Tape deck"
      aria-expanded={open}
      className={cn('rounded-full p-2 hover:bg-paper/8', open && 'text-accent')}
    >
      <CassetteTape size={18} />
    </button>
  );
}

/**
 * Shows or hides the Now playing panel: beside the page on wide screens, over it on narrower
 * ones (each remembers its own state for the visit).
 */
function NowPlayingToggle() {
  const docked = useDockedNowPlaying();
  const open = useUiStore((s) => (docked ? s.nowPlayingDocked : s.nowPlayingOverlay));
  const toggle = () =>
    useUiStore.getState().setNowPlaying(docked ? { docked: !open } : { overlay: !open });
  return (
    <button
      id="now-playing-toggle"
      type="button"
      onClick={toggle}
      aria-label="Now playing"
      aria-expanded={open}
      className={cn('rounded-full p-2 hover:bg-paper/8', open && 'text-accent')}
    >
      <PanelRight size={18} />
    </button>
  );
}
