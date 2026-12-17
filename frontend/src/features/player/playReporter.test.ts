import { describe, expect, it, vi } from 'vitest';
import { PlayReporter } from './playReporter';

/** Plays from `from` to `to` seconds in 250 ms steps, like real `timeupdate` events. */
function play(r: PlayReporter, from: number, to: number, duration: number) {
  for (let t = from; t <= to + 1e-9; t += 0.25) r.update(Number(t.toFixed(2)), duration);
}

describe('PlayReporter', () => {
  it('reports once, after 30 s of listening, in whole seconds', () => {
    const report = vi.fn();
    const r = new PlayReporter(report);
    play(r, 0, 29, 180);
    expect(report).not.toHaveBeenCalled();
    play(r, 29.25, 60, 180);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(30);
  });

  it('does not count a seek: jumping ahead 60 s adds nothing', () => {
    const report = vi.fn();
    const r = new PlayReporter(report);
    play(r, 0, 10, 180);
    r.seeked();
    play(r, 70, 85, 180); // 10 s + 15 s listened, not 85
    expect(r.listenedSec).toBeCloseTo(25, 5);
    expect(report).not.toHaveBeenCalled();
  });

  it('ignores a big jump even without a seeking event', () => {
    const r = new PlayReporter(vi.fn());
    r.update(0, 180);
    r.update(50, 180);
    expect(r.listenedSec).toBe(0);
  });

  it('a track shorter than 30 s counts when it is heard to the end', () => {
    const report = vi.fn();
    const r = new PlayReporter(report);
    play(r, 0, 5.5, 5.6); // last timeupdate a little before the end
    r.update(5.6, 5.6); // the player adds the end on `ended`
    expect(report).toHaveBeenCalledWith(6); // 5.6 s rounded up; the API rounds durations too
  });

  it('reset starts a new count (repeat one, replay)', () => {
    const report = vi.fn();
    const r = new PlayReporter(report);
    play(r, 0, 31, 60);
    r.reset();
    play(r, 0, 31, 60);
    expect(report).toHaveBeenCalledTimes(2);
  });
});
