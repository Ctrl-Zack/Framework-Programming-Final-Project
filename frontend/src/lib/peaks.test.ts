import { afterEach, describe, expect, it, vi } from 'vitest';
import { PEAK_COUNT, computeAudioPeaks, peaksFromChannels } from './peaks';

describe('peaksFromChannels', () => {
  it('returns 100 zeros for silence or empty input', () => {
    expect(peaksFromChannels([])).toEqual(Array.from({ length: PEAK_COUNT }, () => 0));
    expect(peaksFromChannels([new Float32Array(0)])).toEqual(
      Array.from({ length: PEAK_COUNT }, () => 0),
    );
    expect(peaksFromChannels([new Float32Array(1000)])).toEqual(
      Array.from({ length: PEAK_COUNT }, () => 0),
    );
  });

  it('normalizes a linear ramp to monotonically increasing values ending at 100', () => {
    const samples = Float32Array.from({ length: 1000 }, (_, i) => (i + 1) / 1000);
    const peaks = peaksFromChannels([samples]);

    expect(peaks).toHaveLength(PEAK_COUNT);
    expect(peaks[PEAK_COUNT - 1]).toBe(100);
    for (let i = 1; i < peaks.length; i++) {
      expect(peaks[i]!).toBeGreaterThanOrEqual(peaks[i - 1]!);
    }
  });

  it('captures higher center energy and lower edges for an enveloped tone', () => {
    const len = 1000;
    const samples = Float32Array.from({ length: len }, (_, i) => {
      const env = Math.sin((Math.PI * i) / (len - 1));
      return env * (i % 2 === 0 ? 1 : -1) * 0.5;
    });
    const peaks = peaksFromChannels([samples]);

    expect(peaks).toHaveLength(PEAK_COUNT);
    expect(Math.max(...peaks)).toBe(100);
    expect(peaks[50]!).toBeGreaterThan(peaks[0]!);
    expect(peaks[50]!).toBeGreaterThan(peaks[PEAK_COUNT - 1]!);
  });

  it('takes the max absolute amplitude across stereo channels', () => {
    const left = new Float32Array(100);
    const right = new Float32Array(100);
    left[10] = -0.5;
    right[80] = 1.0;

    const peaks = peaksFromChannels([left, right]);

    expect(peaks[10]).toBe(50);
    expect(peaks[80]).toBe(100);
    expect(peaks[0]).toBe(0);
  });
});

describe('computeAudioPeaks', () => {
  const originalAudioContext = globalThis.AudioContext;
  const originalWebkit = (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext;

  afterEach(() => {
    if (originalAudioContext === undefined) {
      delete (globalThis as { AudioContext?: unknown }).AudioContext;
    } else {
      globalThis.AudioContext = originalAudioContext;
    }
    if (originalWebkit === undefined) {
      delete (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext;
    } else {
      (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext = originalWebkit;
    }
    vi.restoreAllMocks();
  });

  it('returns null when AudioContext is unavailable', async () => {
    delete (globalThis as { AudioContext?: unknown }).AudioContext;
    delete (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext;

    const file = new File([new Uint8Array([1, 2, 3])], 'test.wav', { type: 'audio/wav' });
    expect(await computeAudioPeaks(file)).toBeNull();
  });

  it('returns null and closes context when decodeAudioData rejects', async () => {
    const close = vi.fn().mockResolvedValue(undefined);
    const decodeAudioData = vi.fn().mockRejectedValue(new Error('Unsupported format'));
    (globalThis as { AudioContext?: unknown }).AudioContext = vi.fn(function () {
      return { decodeAudioData, close };
    });

    const file = new File([new Uint8Array([1, 2, 3])], 'bad.flac', { type: 'audio/flac' });
    expect(await computeAudioPeaks(file)).toBeNull();
    expect(close).toHaveBeenCalledOnce();
  });

  it('returns 100 normalized peaks when AudioContext decodes audio', async () => {
    const close = vi.fn().mockResolvedValue(undefined);
    const data = Float32Array.from({ length: 1000 }, (_, i) => (i + 1) / 1000);
    const decodeAudioData = vi.fn().mockResolvedValue({
      numberOfChannels: 1,
      getChannelData: () => data,
    });
    (globalThis as { AudioContext?: unknown }).AudioContext = vi.fn(function () {
      return { decodeAudioData, close };
    });

    const file = new File([new Uint8Array([1, 2, 3])], 'song.wav', { type: 'audio/wav' });
    const peaks = await computeAudioPeaks(file);

    expect(peaks).toHaveLength(PEAK_COUNT);
    expect(peaks![PEAK_COUNT - 1]).toBe(100);
    expect(close).toHaveBeenCalledOnce();
  });
});
