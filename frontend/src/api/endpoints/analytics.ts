import { request } from '../client';
import type { Alert, AnalyticsSummary, DayValue, ReleaseStatus, TopTrack } from '../types';
import { toQuery } from './browse';

export type Period = AnalyticsSummary['period'];
/** A day range, both ends YYYY-MM-DD (Asia/Jakarta days on the server). */
export type DayRange = { from: string; to: string };

export const analyticsApi = {
  summary: (period: Period) =>
    request<AnalyticsSummary>('GET', `/artist/analytics/summary${toQuery({ period })}`),
  plays: (range: DayRange) =>
    request<DayValue[]>('GET', `/artist/analytics/plays${toQuery(range)}`),
  followers: (range: DayRange) =>
    request<DayValue[]>('GET', `/artist/analytics/followers${toQuery(range)}`),
  topTracks: (range: DayRange) =>
    request<TopTrack[]>('GET', `/artist/analytics/top-tracks${toQuery({ ...range, limit: 10 })}`),
  statusBreakdown: () =>
    request<Record<ReleaseStatus, number>>('GET', '/artist/analytics/status-breakdown'),
  alerts: () => request<Alert[]>('GET', '/artist/analytics/alerts'),
};
