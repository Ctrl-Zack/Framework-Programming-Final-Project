import {
  CassetteTape,
  ListMusic,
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
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/format';
import { useLiteStore, resolveLite } from '@/stores/lite';
import { playerAudio, playerStore, usePlayer } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { PREVIEW_SEC } from './engine';
import { Queue } from './Queue';
import { useMediaSession } from './useMediaSession';
import { startVuMeter } from './vuMeter';
import { usePlayerShortcuts } from './usePlayerShortcuts';

/** The global player bar (US-04). It lives in the app layout, so it survives page navigation. */
export function PlayerBar() {
  const track = usePlayer((s) => s.queue[s.index]?.track);
  const [queueOpen, setQueueOpen] = useState(false);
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
        <DeckToggle />
        <button
          type="button"
          onClick={() => setQueueOpen((o) => !o)}
          aria-label="Queue"
          aria-expanded={queueOpen}
          className={cn('rounded-md p-2 hover:bg-ink', queueOpen && 'text-accent')}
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
        <span className="rounded bg-warn px-1.5 text-xs font-bold text-ink">PREVIEW</span>
      )}
    </div>
  );
}

function Controls() {
  const status = usePlayer((s) => s.status);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const p = playerStore.getState();
  const btn = 'rounded-full p-2 hover:bg-ink disabled:opacity-40';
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
      <button
        type="button"
        onClick={p.toggle}
        aria-label={status === 'playing' ? 'Pause' : 'Play'}
        className="grid size-10 place-items-center rounded-full bg-paper text-ink hover:scale-105"
      >
        {status === 'playing' ? <Pause size={20} /> : <Play size={20} />}
      </button>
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
        className="rounded-md p-2 hover:bg-ink"
      >
        {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
      <input
        type="range"
        min={0}
        max={100}
        value={muted ? 0 : Math.round(volume * 100)}
        onChange={(e) => playerStore.getState().setVolume(Number(e.target.value) / 100)}
        aria-label="Volume"
        // Phones set the volume with their own buttons; the mute button stays.
        className="hidden w-24 accent-accent lg:block"
      />
    </>
  );
}

/** Opens or closes the tape deck panel (ADR-067). */
function DeckToggle() {
  const open = useUiStore((s) => s.deckOpen);
  const toggle = () => {
    // This click lets the browser start Web Audio, so the VU meters start here (3D only).
    if (!open && !resolveLite(useLiteStore.getState())) void startVuMeter(playerAudio);
    useUiStore.getState().setDeckOpen(!open);
  };
  return (
    <button
      id="deck-toggle"
      type="button"
      onClick={toggle}
      aria-label="Tape deck"
      aria-expanded={open}
      className={cn('rounded-md p-2 hover:bg-ink', open && 'text-accent')}
    >
      <CassetteTape size={18} />
    </button>
  );
}
