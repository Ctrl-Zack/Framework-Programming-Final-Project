import { request } from '../client';
import type {
  AlbumSummary,
  ArtistSummary,
  Paginated,
  PlaylistSummary,
  SearchAll,
  SearchSuggestion,
  TrackSummary,
} from '../types';

export type SearchType = 'all' | 'tracks' | 'albums' | 'artists' | 'playlists';

export type SearchParams = {
  q?: string;
  genreId?: number[];
  yearFrom?: number;
  yearTo?: number;
  minDuration?: number;
  maxDuration?: number;
  explicit?: boolean;
  albumType?: 'SINGLE' | 'EP' | 'ALBUM';
  sort?: string;
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
};

export type SearchResult = {
  all: SearchAll;
  tracks: Paginated<TrackSummary>;
  albums: Paginated<AlbumSummary>;
  artists: Paginated<ArtistSummary>;
  playlists: Paginated<PlaylistSummary>;
};

export function toQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const values = Array.isArray(value) ? value : [value];
    for (const v of values)
      if (v !== undefined && v !== null && v !== '') search.append(key, String(v));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export const browseApi = {
  search: <T extends SearchType>(type: T, params: SearchParams) =>
    request<SearchResult[T]>('GET', `/search${toQuery({ type, ...params })}`),
  suggest: (q: string, limit = 8) =>
    request<SearchSuggestion[]>('GET', `/search/suggest${toQuery({ q, limit })}`),
  newReleases: (page: number, limit = 12) =>
    request<Paginated<AlbumSummary>>('GET', `/browse/new-releases${toQuery({ page, limit })}`),
  trending: (limit = 20) => request<TrackSummary[]>('GET', `/browse/trending${toQuery({ limit })}`),
};
