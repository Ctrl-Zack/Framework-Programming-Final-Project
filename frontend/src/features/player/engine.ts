import { createStore } from 'zustand/vanilla';
import type { TrackSummary } from '@/api/types';
import { PlayReporter } from './playReporter';

export const PREVIEW_SEC = 30;
const RESTART_AFTER_SEC = 3;

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
export type RepeatMode = 'off' | 'all' | 'one';
export type QueueItem = { key: string; track: TrackSummary };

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
  random?: () => number;
  volume?: number;
};

export type PlayerState = {
  queue: QueueItem[];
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
  previewEnded: boolean;
  error: string | null;
};

export type PlayerActions = {
  playList: (tracks: TrackSummary[], start?: number) => void;
  toggle: () => void;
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

export function createPlayer(deps: PlayerDeps) {
  const { audio } = deps;
  const random = deps.random ?? Math.random;
  let keyCounter = 0;
  let loadId = 0;
  let retried = false;

  const item = (track: TrackSummary): QueueItem => ({ key: `q${++keyCounter}`, track });

  const store = createStore<PlayerState & PlayerActions>()((set, get) => {
    const current = () => get().queue[get().index]?.track;

    const reporter = new PlayReporter((listenedSec) => {
      const track = current();
      if (track) deps.reportPlay(track.id, listenedSec).catch(() => undefined);
    });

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
        if (err instanceof DOMException && err.name === 'NotAllowedError')
          set({ status: 'paused' });
        else set({ status: 'error', error: 'This track cannot be played right now.' });
      }
    }

    function startAt(index: number) {
      retried = false;
      void load(index);
    }

    function shuffledAfter(queue: QueueItem[], index: number): QueueItem[] {
      const head = queue.slice(0, index + 1);
      const tail = queue.slice(index + 1);
      for (let i = tail.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [tail[i], tail[j]] = [tail[j]!, tail[i]!];
      }
      return [...head, ...tail];
    }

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
      reporter.update(get().duration, get().duration);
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
      if (!get().queue[get().index] || get().status === 'idle') return;
      if (!retried) {
        retried = true;
        void load(get().index, get().currentTime);
      } else set({ status: 'error', error: 'This track cannot be played right now.' });
    });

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
        if (previewEnded) return;
        if (audio.paused) void audio.play().catch(() => undefined);
        else audio.pause();
      },
      stop: () => {
        if (get().status === 'idle' || get().queue.length === 0) return;
        loadId++;
        audio.pause();
        audio.currentTime = 0;
        set({ status: 'idle', currentTime: 0, previewEnded: false, error: null });
      },
      seek: (seconds) => {
        const limit = get().previewOnly ? Math.min(get().duration, PREVIEW_SEC) : get().duration;
        audio.currentTime = Math.max(0, Math.min(seconds, limit));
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
        if (at < 0 || at === index) return;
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
