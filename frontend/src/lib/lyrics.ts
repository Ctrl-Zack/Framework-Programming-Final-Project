import type { LyricLine } from '@/api/types';

export const MAX_LRC_CHARS = 30_000;
export const MAX_LRC_LINES = 500;

const METADATA_TAG = /^\[[a-zA-Z]+:[^\]]*\]$/;
const TIMESTAMP_PREFIX = /^((?:\[\d{1,3}:\d{2}(?:\.\d{1,3})?\])+)(.*)$/;
const SINGLE_TIMESTAMP = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;

export function findActiveLyricIndex(lines: LyricLine[], currentMs: number): number {
  let low = 0;
  let high = lines.length - 1;
  let result = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid]!.timeMs <= currentMs) {
      result = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return result;
}

export function formatLrcTimestamp(timeMs: number): string {
  const clamped = Math.max(0, Math.round(timeMs));
  const totalSec = Math.floor(clamped / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  const centis = Math.floor((clamped % 1000) / 10);
  return `[${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}]`;
}

export function serializeLrc(lines: LyricLine[]): string {
  return lines
    .map((line) =>
      line.text.length > 0
        ? `${formatLrcTimestamp(line.timeMs)} ${line.text}`
        : formatLrcTimestamp(line.timeMs),
    )
    .join('\n');
}

export function validateLrcClient(
  raw: string,
  durationSec?: number,
): { lines: LyricLine[]; error: string | null } {
  const trimmedRaw = raw.trim();
  if (!trimmedRaw) return { lines: [], error: null };
  if (trimmedRaw.length > MAX_LRC_CHARS) {
    return { lines: [], error: `At most ${MAX_LRC_CHARS.toLocaleString()} characters` };
  }

  const maxMs = durationSec !== undefined ? durationSec * 1000 : undefined;
  const lines: LyricLine[] = [];

  for (const [idx, rawLine] of trimmedRaw.split(/\r?\n/).entries()) {
    const trimmed = rawLine.trim();
    if (!trimmed || METADATA_TAG.test(trimmed)) continue;

    const match = TIMESTAMP_PREFIX.exec(trimmed);
    if (!match) {
      return {
        lines: [],
        error: `Line ${idx + 1}: expected a [mm:ss.xx] timestamp`,
      };
    }

    const prefix = match[1]!;
    const text = match[2]!.trim();
    for (const ts of prefix.matchAll(SINGLE_TIMESTAMP)) {
      const minutes = Number(ts[1]);
      const seconds = Number(ts[2]);
      const frac = ts[3];
      if (seconds >= 60) {
        return { lines: [], error: `Line ${idx + 1}: seconds must be under 60` };
      }
      const msPart = frac ? Number(frac.padEnd(3, '0')) : 0;
      const timeMs = (minutes * 60 + seconds) * 1000 + msPart;
      if (maxMs !== undefined && timeMs > maxMs) {
        return {
          lines: [],
          error: `Line ${idx + 1}: timestamp exceeds track duration (${durationSec}s)`,
        };
      }
      lines.push({ timeMs, text });
    }
  }

  if (lines.length > MAX_LRC_LINES) {
    return { lines: [], error: `At most ${MAX_LRC_LINES} synced lines` };
  }
  if (!lines.some((line) => line.text.length > 0)) {
    return { lines: [], error: 'Add at least one lyric line with text' };
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  return { lines, error: null };
}
