import { createStore } from 'zustand/vanilla';
import type { TrackSummary } from '@/api/types';
import { PlayReporter } from './playReporter';

/** Guests hear about the first 30 s of a track (US-04); the server also cuts the stream. */
export const PREVIEW_SEC = 30;
/** "Previous" restarts the current track when it has played longer than this. */
const RESTART_AFTER_SEC = 3;

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
export type RepeatMode = 'off' | 'all' | 'one';
/** One place in the queue. `key` is unique, so the same track can be queued twice. */
export type QueueItem = { key: string; track: TrackSummary };

/** The parts of HTMLAudioElement the player uses; tests pass a fake. */
export type AudioLike = Pick<
  HTMLAudioElement,
  | 'src'
  | 'currentTime'
  | 'duration'
  | 'volume'
  | 'muted'
  | 'paused'
  | 'play'
  | 'pause'
  | 'addEventListener'
>;

export type PlayerDeps = {
  audio: AudioLike;
  streamUrl: (trackId: string) => Promise<{ url: string; previewOnly: boolean }>;
  reportPlay: (trackId: string, listenedSec: number) => Promise<unknown>;
  /** Random number in [0, 1); injectable so shuffle is testable. */
  random?: () => number;
  /** Starting volume (0-1), e.g. read from localStorage. */
  volume?: number;
};

export type PlayerState = {
  /** Play order (shuffled when shuffle is on). */
  queue: QueueItem[];
  /** The list order, kept so shuffle can be turned off again. */
  original: QueueItem[];
  index: number;
  status: PlayerStatus;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  previewOnly: boolean;
  /** A guest reached the end of the 30 s preview. */
  previewEnded: boolean;
  error: string | null;
};

export type PlayerActions = {
  /** Replaces the queue with `tracks` and plays `tracks[start]`. */
  playList: (tracks: TrackSummary[], start?: number) => void;
  toggle: () => void;
  /** Stops and rewinds the current track, keeping the queue (the deck ejects the tape). */
  stop: () => void;
  seek: (seconds: number) => void;
  next: () => void;
  previous: () => void;
  jumpTo: (key: string) => void;
  playNext: (track: TrackSummary) => void;
  addToQueue: (track: TrackSummary) => void;
  remove: (key: string) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
};

export type PlayerStore = ReturnType<typeof createPlayer>;

/**
 * The player engine (FRONTEND_PLAN 5.3): one audio element outside React and a Zustand store
 * with the queue and playback state. React components only read the store and call actions.
 */
export function createPlayer(deps: PlayerDeps) {
  const { audio } = deps;
  const random = deps.random ?? Math.random;
  let keyCounter = 0;
  let loadId = 0; // ignores answers for a track the user already skipped
  let retried = false; // one fresh stream URL per track start (expired token)

  const item = (track: TrackSummary): QueueItem => ({ key: `q${++keyCounter}`, track });

  const store = createStore<PlayerState & PlayerActions>()((set, get) => {
    const current = () => get().queue[get().index]?.track;

    const reporter = new PlayReporter((listenedSec) => {
      const track = current();
      if (track) deps.reportPlay(track.id, listenedSec).catch(() => undefined);
    });

    /** Fetches a stream URL for queue[index] and starts it, optionally at `startAt` seconds. */
    async function load(index: number, startAt = 0): Promise<void> {
      const target = get().queue[index];
      if (!target) return;
      const id = ++loadId;
      set({
        index,
        status: 'loading',
        currentTime: startAt,
        duration: target.track.durationSec,
        previewEnded: false,
        error: null,
      });
      try {
        const { url, previewOnly } = await deps.streamUrl(target.track.id);
        if (id !== loadId) return;
        set({ previewOnly });
        audio.src = url;
        if (startAt > 0) audio.currentTime = startAt;
        else reporter.reset();
        await audio.play();
      } catch (err) {
        if (id !== loadId) return;
        // Autoplay blocked (no user gesture yet): stay paused, the user can press play.
        if (err instanceof DOMException && err.name === 'NotAllowedError')
          set({ status: 'paused' });
        else set({ status: 'error', error: 'This track cannot be played right now.' });
      }
    }

    function startAt(index: number) {
      retried = false;
      void load(index);
    }

    /** Shuffles the items after the current one (Fisher-Yates with the injected random). */
    function shuffledAfter(queue: QueueItem[], index: number): QueueItem[] {
      const head = queue.slice(0, index + 1);
      const tail = queue.slice(index + 1);
      for (let i = tail.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [tail[i], tail[j]] = [tail[j]!, tail[i]!];
      }
      return [...head, ...tail];
    }

    // --- audio element events -------------------------------------------------------------
    audio.addEventListener('playing', () => set({ status: 'playing' }));
    audio.addEventListener('pause', () => {
      if (get().status === 'playing') set({ status: 'paused' });
    });
    audio.addEventListener('durationchange', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) set({ duration: audio.duration });
    });
    audio.addEventListener('seeking', () => reporter.seeked());
    audio.addEventListener('timeupdate', () => {
      const time = audio.currentTime;
      set({ currentTime: time });
      reporter.update(time, get().duration);
      const track = current();
      if (get().previewOnly && track && track.durationSec > PREVIEW_SEC && time >= PREVIEW_SEC) {
        audio.pause();
        set({ previewEnded: true, status: 'paused' });
      }
    });
    audio.addEventListener('ended', () => {
      reporter.update(get().duration, get().duration); // count the last fraction of a second
      const track = current();
      if (get().previewOnly && track && track.durationSec > PREVIEW_SEC) {
        set({ previewEnded: true, status: 'paused' });
        return;
      }
      if (get().repeat === 'one') {
        reporter.reset();
        audio.currentTime = 0;
        void audio.play();
        return;
      }
      advance(true);
    });
    audio.addEventListener('error', () => {
      // Most often an expired stream token after a long pause: get a new URL once and resume.
      if (!get().queue[get().index] || get().status === 'idle') return;
      if (!retried) {
        retried = true;
        void load(get().index, get().currentTime);
      } else set({ status: 'error', error: 'This track cannot be played right now.' });
    });

    /** Moves to the next item; `auto` is true when a track ended by itself. */
    function advance(auto: boolean) {
      const { index, queue, repeat } = get();
      if (index < queue.length - 1) startAt(index + 1);
      else if (repeat === 'all' && queue.length > 0) startAt(0);
      else if (auto) set({ status: 'paused', currentTime: get().duration });
    }

    return {
      queue: [],
      original: [],
      index: 0,
      status: 'idle',
      currentTime: 0,
      duration: 0,
      volume: deps.volume ?? 1,
      muted: false,
      shuffle: false,
      repeat: 'off',
      previewOnly: false,
      previewEnded: false,
      error: null,

      playList: (tracks, start = 0) => {
        if (tracks.length === 0) return;
        const original = tracks.map(item);
        const queue = get().shuffle
          ? shuffledAfter([original[start]!, ...original.filter((_, i) => i !== start)], 0)
          : original;
        set({ original, queue });
        startAt(get().shuffle ? 0 : start);
      },
      toggle: () => {
        const { status, previewEnded } = get();
        if (status === 'idle' || status === 'error')
          return void (get().queue.length && startAt(get().index));
        if (previewEnded) return; // the preview is over; logging in is the way on
        if (audio.paused) void audio.play().catch(() => undefined);
        else audio.pause();
      },
      stop: () => {
        if (get().status === 'idle' || get().queue.length === 0) return;
        loadId++; // a stream URL still on its way must not start playing
        audio.pause();
        audio.currentTime = 0;
        // 'idle' is the stopped state: play starts the current track again from the top.
        set({ status: 'idle', currentTime: 0, previewEnded: false, error: null });
      },
      seek: (seconds) => {
        const limit = get().previewOnly ? Math.min(get().duration, PREVIEW_SEC) : get().duration;
        audio.currentTime = Math.max(0, Math.min(seconds, limit));
        // Seeking back inside the preview lets a guest play it again.
        set({
          currentTime: audio.currentTime,
          previewEnded: get().previewEnded && audio.currentTime >= PREVIEW_SEC,
        });
      },
      next: () => advance(false),
      previous: () => {
        const { currentTime, index } = get();
        if (currentTime > RESTART_AFTER_SEC || index === 0) get().seek(0);
        else startAt(index - 1);
      },
      jumpTo: (key) => {
        const index = get().queue.findIndex((q) => q.key === key);
        if (index >= 0) startAt(index);
      },
      playNext: (track) => {
        const { queue, original, index } = get();
        if (queue.length === 0) return get().playList([track]);
        const added = item(track);
        const cur = queue[index]!;
        const at = original.findIndex((q) => q.key === cur.key) + 1;
        set({
          queue: [...queue.slice(0, index + 1), added, ...queue.slice(index + 1)],
          original: [...original.slice(0, at), added, ...original.slice(at)],
        });
      },
      addToQueue: (track) => {
        if (get().queue.length === 0) return get().playList([track]);
        const added = item(track);
        set({ queue: [...get().queue, added], original: [...get().original, added] });
      },
      remove: (key) => {
        const { queue, index } = get();
        const at = queue.findIndex((q) => q.key === key);
        if (at < 0 || at === index) return; // the playing item cannot be removed
        set({
          queue: queue.filter((q) => q.key !== key),
          original: get().original.filter((q) => q.key !== key),
          index: at < index ? index - 1 : index,
        });
      },
      setVolume: (volume) => {
        const v = Math.max(0, Math.min(1, volume));
        audio.volume = v;
        audio.muted = false;
        set({ volume: v, muted: false });
      },
      toggleMute: () => {
        audio.muted = !get().muted;
        set({ muted: !get().muted });
      },
      toggleShuffle: () => {
        const { shuffle, queue, original, index } = get();
        if (!shuffle) {
          set({ shuffle: true, queue: shuffledAfter(queue, index) });
        } else {
          // Back to list order, still on the same item.
          const key = queue[index]?.key;
          set({
            shuffle: false,
            queue: original,
            index: Math.max(
              0,
              original.findIndex((q) => q.key === key),
            ),
          });
        }
      },
      cycleRepeat: () => {
        const order: RepeatMode[] = ['off', 'all', 'one'];
        set({ repeat: order[(order.indexOf(get().repeat) + 1) % order.length] });
      },
    };
  });

  audio.volume = store.getState().volume;
  return store;
}
