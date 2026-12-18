import { request } from '../client';
import type {
  AdminUser,
  AlbumDetail,
  AlbumSummary,
  Paginated,
  PlatformStats,
  ReleaseStatus,
  Report,
  Role,
} from '../types';
import { toQuery } from './browse';

/** Review queue filters; `from` / `to` are submission days (YYYY-MM-DD). */
export type ReleaseFilters = {
  status: ReleaseStatus;
  genreId?: number;
  from?: string;
  to?: string;
};
export type ReportFilters = { status?: Report['status']; reason?: Report['reason'] };
export type UserFilters = { q?: string; role?: Role; suspended?: boolean };

export const adminApi = {
  stats: () => request<PlatformStats>('GET', '/admin/stats'),

  releases: (filters: ReleaseFilters, page: number) =>
    request<Paginated<AlbumSummary>>(
      'GET',
      `/admin/releases${toQuery({ ...filters, page, limit: 20 })}`,
    ),
  approve: (id: string) => request<AlbumDetail>('POST', `/admin/releases/${id}/approve`),
  reject: (id: string, reason: string) =>
    request<AlbumDetail>('POST', `/admin/releases/${id}/reject`, { body: { reason } }),
  takedown: (id: string, reason: string) =>
    request<AlbumDetail>('POST', `/admin/releases/${id}/takedown`, { body: { reason } }),

  reports: (filters: ReportFilters, page: number) =>
    request<Paginated<Report>>('GET', `/admin/reports${toQuery({ ...filters, page, limit: 20 })}`),
  resolve: (id: string, status: 'DISMISSED' | 'ACTION_TAKEN', note?: string) =>
    request<Report>('PATCH', `/admin/reports/${id}`, {
      body: { status, ...(note ? { note } : {}) },
    }),

  users: (filters: UserFilters, page: number) =>
    request<Paginated<AdminUser>>('GET', `/admin/users${toQuery({ ...filters, page, limit: 20 })}`),
  setSuspended: (id: string, suspended: boolean) =>
    request<AdminUser>('PATCH', `/admin/users/${id}`, { body: { suspended } }),
};
