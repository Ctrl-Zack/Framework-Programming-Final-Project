import { describe, expect, it } from 'vitest';
import {
  findActiveLyricIndex,
  formatLrcTimestamp,
  MAX_LRC_LINES,
  serializeLrc,
  validateLrcClient,
} from './lyrics';

describe('lyrics utilities', () => {
  it('finds the active line index via binary search', () => {
    const lines = [
      { timeMs: 1000, text: 'First' },
      { timeMs: 5000, text: 'Second' },
      { timeMs: 9000, text: 'Third' },
    ];
    expect(findActiveLyricIndex(lines, 0)).toBe(-1);
    expect(findActiveLyricIndex(lines, 999)).toBe(-1);
    expect(findActiveLyricIndex(lines, 1000)).toBe(0);
    expect(findActiveLyricIndex(lines, 4999)).toBe(0);
    expect(findActiveLyricIndex(lines, 5000)).toBe(1);
    expect(findActiveLyricIndex(lines, 12000)).toBe(2);
    expect(findActiveLyricIndex([], 1000)).toBe(-1);
  });

  it('formats timestamps and serializes lines (including instrumental breaks)', () => {
    expect(formatLrcTimestamp(0)).toBe('[00:00.00]');
    expect(formatLrcTimestamp(65430)).toBe('[01:05.43]');
    expect(
      serializeLrc([
        { timeMs: 2000, text: 'Hello' },
        { timeMs: 5500, text: '' },
        { timeMs: 8250, text: 'World' },
      ]),
    ).toBe('[00:02.00] Hello\n[00:05.50]\n[00:08.25] World');
  });

  it('parses valid LRC with metadata, multi-timestamp, and sorts chronologically', () => {
    const raw = [
      '[ti:Demo Track]',
      '[00:06.50] Later',
      '[00:01][00:04.250] Hook',
      '[00:02.00]',
    ].join('\n');
    const result = validateLrcClient(raw, 10);
    expect(result.error).toBeNull();
    expect(result.lines).toEqual([
      { timeMs: 1000, text: 'Hook' },
      { timeMs: 2000, text: '' },
      { timeMs: 4250, text: 'Hook' },
      { timeMs: 6500, text: 'Later' },
    ]);
  });

  it('returns clear errors for invalid LRC inputs', () => {
    expect(validateLrcClient('').error).toBeNull();
    expect(validateLrcClient('no timestamp').error).toMatch(/timestamp/);
    expect(validateLrcClient('[00:61.00] bad').error).toMatch(/under 60/);
    expect(validateLrcClient('[00:12.00] late', 10).error).toMatch(/exceeds track duration/);
    expect(validateLrcClient('[00:01.00]\n[00:02.00]').error).toMatch(/at least one lyric line/);
    const tooMany = Array.from({ length: MAX_LRC_LINES + 1 }, () => '[00:01.00] line').join('\n');
    expect(validateLrcClient(tooMany).error).toMatch(/At most 500/);
  });
});
