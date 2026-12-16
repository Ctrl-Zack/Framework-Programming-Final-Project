import { TrackSummary } from '../catalog/catalog.mapper';

export type Kpi = { value: number; previous: number; changePct: number | null };
export type AnalyticsSummary = {
  period: 'day' | 'week' | 'month';
  from: string;
  to: string;
  plays: Kpi;
  uniqueListeners: Kpi;
  newFollowers: Kpi;
  newLikes: Kpi;
  totals: { followers: number; allTimePlays: number; publishedAlbums: number };
  storage: { usedBytes: number; quotaBytes: number; usedPct: number };
};
export type DayValue = { date: string; value: number };
export type TopTrack = { track: TrackSummary; plays: number };
export type Alert = {
  type: 'STORAGE' | 'PLAY_DROP' | 'REJECTED';
  severity: 'warning' | 'critical';
  message: string;
  trackId?: string;
  albumId?: string;
};

/** One decimal place, e.g. 33.333 -> 33.3. */
export const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Percent change versus the previous period; null when there is nothing to compare with. */
export function toKpi(value: number, previous: number): Kpi {
  return {
    value,
    previous,
    changePct:
      previous === 0 ? null : round1(((value - previous) / previous) * 100),
  };
}

/** Every day of the range, with 0 for days without data. */
export function fillDays(
  days: string[],
  values: Map<string, number>,
): DayValue[] {
  return days.map((date) => ({ date, value: values.get(date) ?? 0 }));
}
