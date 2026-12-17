import type { SearchParams, SearchType } from './endpoints/browse';
import type { HistoryFilters } from './endpoints/me';

// Query key factory: every TanStack Query key is built here, so invalidation uses the same keys.
export const queryKeys = {
  me: ['me'] as const,
  verifyEmail: (token: string) => ['verify-email', token] as const,
  genres: ['genres'] as const,
  album: (id: string) => ['album', id] as const,
  artist: (slug: string) => ['artist', slug] as const,
  newReleases: ['browse', 'new-releases'] as const,
  trending: ['browse', 'trending'] as const,
  search: (type: SearchType, params: SearchParams) => ['search', type, params] as const,
  /** All "which of these tracks do I like" lookups; invalidated after a like or unlike. */
  likedIds: ['liked-ids'] as const,
  likedIdsFor: (ids: string[]) => ['liked-ids', ids] as const,
  playlist: (id: string) => ['playlist', id] as const,
  /** Every "my mixtapes" list (owned, shared, all, any page). */
  myPlaylists: ['my-playlists'] as const,
  myPlaylistsPage: (scope: string, page: number) => ['my-playlists', scope, page] as const,
  invites: ['invites'] as const,
  /** Every library list (liked tracks, saved albums, following), any page. */
  libraryAll: ['library'] as const,
  library: (list: string, page: number) => ['library', list, page] as const,
  history: (filters: HistoryFilters, page: number) => ['history', filters, page] as const,
  top: ['top'] as const,
};
