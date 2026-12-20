import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { cleanText } from '../common/utils/sanitize';

export type LyricLine = { timeMs: number; text: string };
export type LyricsMode = 'NONE' | 'PLAIN' | 'SYNCED';

export const MAX_LRC_CHARS = 30_000;
export const MAX_LRC_LINES = 500;

const METADATA_TAG = /^\[[a-zA-Z]+:[^\]]*\]$/;
const TIMESTAMP_PREFIX = /^((?:\[\d{1,3}:\d{2}(?:\.\d{1,3})?\])+)(.*)$/;
const SINGLE_TIMESTAMP = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;

/**
 * Parses LRC text into sorted `{ timeMs, text }` lines, validated against track duration.
 * Supports `[mm:ss]`, `[mm:ss.xx]`, `[mm:ss.xxx]`, multi-timestamp lines, metadata tags
 * (`[ti:...]`), and empty instrumental break lines (at least one line must contain text).
 */
export function parseLrc(raw: string, durationSec: number): LyricLine[] {
  const maxMs = durationSec * 1000;
  const lines: LyricLine[] = [];

  for (const [idx, rawLine] of raw.split(/\r?\n/).entries()) {
    const trimmed = rawLine.trim();
    if (!trimmed || METADATA_TAG.test(trimmed)) continue;

    const match = TIMESTAMP_PREFIX.exec(trimmed);
    if (!match) {
      throw new BadRequestException(
        `Invalid LRC format on line ${idx + 1}: expected [mm:ss.xx] timestamp`,
      );
    }

    const [, prefix, rest] = match;
    const text = cleanText(rest);
    for (const ts of prefix.matchAll(SINGLE_TIMESTAMP)) {
      const minutes = Number(ts[1]);
      const seconds = Number(ts[2]);
      const frac = ts[3];
      if (seconds >= 60) {
        throw new BadRequestException(
          `Invalid timestamp on line ${idx + 1}: seconds must be under 60`,
        );
      }
      const msPart = frac ? Number(frac.padEnd(3, '0')) : 0;
      const timeMs = (minutes * 60 + seconds) * 1000 + msPart;
      if (timeMs < 0 || timeMs > maxMs) {
        throw new BadRequestException(
          `Timestamp on line ${idx + 1} exceeds track duration (${durationSec}s)`,
        );
      }
      lines.push({ timeMs, text });
    }
  }

  if (lines.length > MAX_LRC_LINES) {
    throw new BadRequestException(
      `Synced lyrics have at most ${MAX_LRC_LINES} lines`,
    );
  }
  if (!lines.some((line) => line.text.length > 0)) {
    throw new BadRequestException(
      'Synced lyrics must contain at least one lyric line',
    );
  }

  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

/** Validates a stored JSON value into typed `LyricLine[]` without unsafe casts. */
export function readSyncedLyrics(
  raw: Prisma.JsonValue | null,
): LyricLine[] | null {
  if (!Array.isArray(raw)) return null;
  const out: LyricLine[] = [];
  for (const item of raw) {
    if (
      item !== null &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof item.timeMs === 'number' &&
      Number.isFinite(item.timeMs) &&
      typeof item.text === 'string'
    ) {
      out.push({ timeMs: item.timeMs, text: item.text });
    }
  }
  return out.length > 0 ? out : null;
}

/** Drops synced lyric timestamps past a replaced audio file's shorter duration. */
export function clampSyncedLyrics(
  raw: Prisma.JsonValue | null,
  durationSec: number,
): LyricLine[] | null {
  const lines = readSyncedLyrics(raw);
  if (!lines) return null;
  const kept = lines.filter((line) => line.timeMs <= durationSec * 1000);
  return kept.some((line) => line.text.length > 0) ? kept : null;
}

export function getLyricsMode(
  lyrics: string | null,
  syncedLyrics: Prisma.JsonValue | null,
): LyricsMode {
  if (readSyncedLyrics(syncedLyrics)) return 'SYNCED';
  if (lyrics && lyrics.trim().length > 0) return 'PLAIN';
  return 'NONE';
}
