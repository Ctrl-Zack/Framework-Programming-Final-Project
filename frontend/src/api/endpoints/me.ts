import { request } from '../client';
import { upload, fileForm, type OnProgress } from '../upload';
import type {
  AlbumSummary,
  ArtistSummary,
  HistoryItem,
  Me,
  Paginated,
  TopStats,
  TrackSummary,
} from '../types';
import { toQuery } from './browse';

export type ProfileFields = {
  displayName?: string;
  bio?: string;
  emailPrefs?: Partial<Me['emailPrefs']>;
};

/** History filters: days as YYYY-MM-DD (Asia/Jakarta days on the server). */
export type HistoryFilters = { from?: string; to?: string; genreId?: number };

export const meApi = {
  update: (body: ProfileFields) => request<Me>('PATCH', '/me', { body }),
  uploadAvatar: (file: File, onProgress?: OnProgress) =>
    upload<Me>('POST', '/me/avatar', fileForm(file), onProgress),
  becomeArtist: (artistName: string) =>
    request<Me>('POST', '/me/artist-profile', { body: { artistName } }),
  deleteAccount: (password: string) => request<void>('DELETE', '/me', { body: { password } }),

  likedTracks: (page: number) =>
    request<Paginated<TrackSummary>>('GET', `/me/likes/tracks${toQuery({ page, limit: 20 })}`),
  /** 12 a page by default: one full tape shelf (ADR-069). */
  savedAlbums: (page: number, limit = 12) =>
    request<Paginated<AlbumSummary>>('GET', `/me/saved-albums${toQuery({ page, limit })}`),
  following: (page: number, limit = 20) =>
    request<Paginated<ArtistSummary>>('GET', `/me/following${toQuery({ page, limit })}`),
  history: (filters: HistoryFilters, page: number) =>
    request<Paginated<HistoryItem>>(
      'GET',
      `/me/history${toQuery({ ...filters, page, limit: 20 })}`,
    ),
  top: () => request<TopStats>('GET', '/me/stats/top'),
};
