import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { TrackSummary } from '@/api/types';
import { createPlayer, type AudioLike } from './engine';

/** A stand-in for HTMLAudioElement: plays instantly and lets the test move time. */
class FakeAudio extends EventTarget {
  src = '';
  currentTime = 0;
  duration = NaN;
  volume = 1;
  muted = false;
  paused = true;
  play = vi.fn(async () => {
    this.paused = false;
    this.dispatchEvent(new Event('playing'));
  });
  pause = vi.fn(() => {
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  });
  /** Moves playback to `t` seconds and fires timeupdate. */
  tick(t: number) {
    this.currentTime = t;
    this.dispatchEvent(new Event('timeupdate'));
  }
  emit(type: string) {
    this.dispatchEvent(new Event(type));
  }
}

const track = (n: number, durationSec = 120): TrackSummary =>
  ({
    id: `t${n}`,
    title: `Track ${n}`,
    durationSec,
    artist: { id: 'a', artistName: 'A', slug: 'a' },
    album: {},
  }) as TrackSummary;
const tracks = [1, 2, 3, 4, 5].map((n) => track(n));
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('player engine', () => {
  let audio: FakeAudio;
  type StreamUrl = (id: string) => Promise<{ url: string; previewOnly: boolean }>;
  let streamUrl: Mock<StreamUrl>;
  let reportPlay: Mock<(id: string, sec: number) => Promise<unknown>>;
  let player: ReturnType<typeof createPlayer>;
  const state = () => player.getState();
  const ids = () => state().queue.map((q) => q.track.id);
  const now = () => state().queue[state().index]?.track.id;

  /** Creates the player; `previewOnly` is what the stream-url endpoint answers. */
  function setup(previewOnly = false) {
    audio = new FakeAudio();
    streamUrl = vi.fn<StreamUrl>(async (id) => ({ url: `/api/tracks/${id}/stream`, previewOnly }));
    reportPlay = vi.fn(async () => ({ counted: true }));
    // Deterministic "random": Fisher-Yates always swaps with slot 0, so [a, b, c] becomes [b, c, a].
    player = createPlayer({
      audio: audio as unknown as AudioLike,
      streamUrl,
      reportPlay,
      random: () => 0,
    });
  }
  beforeEach(() => setup());

  it('playList replaces the queue and starts at the chosen track', async () => {
    state().playList(tracks, 2);
    await flush();
    expect(ids()).toEqual(['t1', 't2', 't3', 't4', 't5']);
    expect(now()).toBe('t3');
    expect(audio.src).toBe('/api/tracks/t3/stream');
    expect(state().status).toBe('playing');
  });

  it('next and previous move through the queue; previous restarts after 3 s', async () => {
    state().playList(tracks, 0);
    await flush();
    state().next();
    await flush();
    expect(now()).toBe('t2');
    audio.tick(10);
    state().previous(); // more than 3 s in: restart
    expect(now()).toBe('t2');
    expect(audio.currentTime).toBe(0);
    state().previous(); // at the start: go back
    await flush();
    expect(now()).toBe('t1');
  });

  it('stops at the end with repeat off, wraps with repeat all, loops with repeat one', async () => {
    state().playList(tracks, 4);
    await flush();
    audio.emit('ended');
    expect(now()).toBe('t5');
    expect(state().status).toBe('paused');

    state().cycleRepeat(); // all
    audio.emit('ended');
    await flush();
    expect(now()).toBe('t1');

    state().cycleRepeat(); // one
    expect(state().repeat).toBe('one');
    audio.tick(119);
    audio.emit('ended');
    expect(now()).toBe('t1');
    expect(audio.currentTime).toBe(0);
    expect(audio.play).toHaveBeenCalledTimes(3);
  });

  it('shuffle reorders only the tracks after the current one, and turning it off restores the list', async () => {
    state().playList(tracks, 1);
    await flush();
    state().toggleShuffle();
    expect(ids()).toEqual(['t1', 't2', 't4', 't5', 't3']);
    expect(now()).toBe('t2');
    state().next();
    await flush();
    expect(now()).toBe('t4');
    state().toggleShuffle();
    expect(ids()).toEqual(['t1', 't2', 't3', 't4', 't5']);
    expect(now()).toBe('t4'); // still on the same track, now in list order
    state().next();
    await flush();
    expect(now()).toBe('t5'); // and the list order continues from there
  });

  it('play next inserts after the current track, add to queue appends, remove drops an item', async () => {
    state().playList(tracks.slice(0, 3), 0);
    await flush();
    state().addToQueue(track(9));
    state().playNext(track(8));
    expect(ids()).toEqual(['t1', 't8', 't2', 't3', 't9']);
    state().remove(state().queue[2]!.key);
    expect(ids()).toEqual(['t1', 't8', 't3', 't9']);
    state().remove(state().queue[0]!.key); // the playing item stays
    expect(ids()).toHaveLength(4);
  });

  it('reports one play after 30 s of real listening, not counting seeks', async () => {
    state().playList(tracks, 0);
    await flush();
    for (let t = 0; t <= 20; t += 0.25) audio.tick(t);
    audio.emit('seeking');
    for (let t = 80; t <= 95; t += 0.25) audio.tick(t);
    expect(reportPlay).toHaveBeenCalledTimes(1);
    expect(reportPlay).toHaveBeenCalledWith('t1', 30);
  });

  it('guests: pauses at 30 s and shows the preview end; seeking back allows replay', async () => {
    setup(true);
    state().playList(tracks, 0);
    await flush();
    expect(state().previewOnly).toBe(true);
    audio.tick(29.9);
    expect(state().previewEnded).toBe(false);
    audio.tick(30);
    expect(audio.pause).toHaveBeenCalled();
    expect(state()).toMatchObject({ previewEnded: true, status: 'paused' });

    state().toggle(); // play does nothing while the preview is over
    expect(audio.play).toHaveBeenCalledTimes(1);
    state().seek(100); // cannot seek past the preview
    expect(audio.currentTime).toBe(30);
    state().seek(5);
    expect(state().previewEnded).toBe(false);
  });

  it('a short track is not cut for guests', async () => {
    setup(true);
    state().playList([track(1, 20)], 0);
    await flush();
    audio.tick(19);
    audio.emit('ended');
    expect(state().previewEnded).toBe(false);
  });

  it('on an audio error (expired token) it fetches a new URL once and resumes at the same time', async () => {
    state().playList(tracks, 0);
    await flush();
    audio.tick(42);
    audio.emit('error');
    await flush();
    expect(streamUrl).toHaveBeenCalledTimes(2);
    expect(audio.currentTime).toBe(42);
    expect(state().status).toBe('playing');
    audio.emit('error'); // second failure: give up
    expect(state().status).toBe('error');
  });

  it('ignores the answer for a track the user already skipped', async () => {
    let release: (v: { url: string; previewOnly: boolean }) => void = () => {};
    streamUrl.mockImplementationOnce(() => new Promise((r) => (release = r)));
    state().playList(tracks, 0); // slow answer for t1
    state().next(); // user moves on to t2
    await flush();
    release({ url: '/api/tracks/t1/stream', previewOnly: false });
    await flush();
    expect(audio.src).toBe('/api/tracks/t2/stream');
  });

  it('stop rewinds and keeps the queue; play starts the same track again', async () => {
    state().playList(tracks, 1);
    await flush();
    audio.tick(40);
    state().stop();
    expect(state().status).toBe('idle');
    expect(state().currentTime).toBe(0);
    expect(audio.currentTime).toBe(0);
    expect(audio.paused).toBe(true);
    expect(now()).toBe('t2');
    expect(ids()).toHaveLength(5);

    state().toggle();
    await flush();
    expect(state().status).toBe('playing');
    expect(now()).toBe('t2');
    expect(streamUrl).toHaveBeenCalledTimes(2); // a fresh start, so a new play can be counted
  });

  it('stop while a track is still loading keeps it from starting', async () => {
    state().playList(tracks, 0); // the stream URL has not arrived yet
    state().stop();
    await flush();
    expect(state().status).toBe('idle');
    expect(audio.play).not.toHaveBeenCalled();
  });

  it('volume is clamped and unmutes', () => {
    state().toggleMute();
    state().setVolume(1.7);
    expect(state()).toMatchObject({ volume: 1, muted: false });
    expect(audio.volume).toBe(1);
  });
});
