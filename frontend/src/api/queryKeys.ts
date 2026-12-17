import type { SearchParams, SearchType } from './endpoints/browse';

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
};
