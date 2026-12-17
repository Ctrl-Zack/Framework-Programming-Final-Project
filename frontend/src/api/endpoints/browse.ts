import { request } from '../client';
import type {
  AlbumSummary,
  ArtistSummary,
  Paginated,
  PlaylistSummary,
  SearchAll,
  TrackSummary,
} from '../types';

export type SearchType = 'all' | 'tracks' | 'albums' | 'artists' | 'playlists';

/** Query parameters of GET /search (ARCHITECTURE 7.5). Durations are in seconds. */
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

/** The result shape depends on the type: `all` gives the top 5 of each kind, the others a page. */
export type SearchResult = {
  all: SearchAll;
  tracks: Paginated<TrackSummary>;
  albums: Paginated<AlbumSummary>;
  artists: Paginated<ArtistSummary>;
  playlists: Paginated<PlaylistSummary>;
};

/** Builds a query string; arrays become repeated keys (`genreId=1&genreId=3`), empty values are left out. */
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
  newReleases: (page: number, limit = 12) =>
    request<Paginated<AlbumSummary>>('GET', `/browse/new-releases${toQuery({ page, limit })}`),
  trending: (limit = 20) => request<TrackSummary[]>('GET', `/browse/trending${toQuery({ limit })}`),
};
