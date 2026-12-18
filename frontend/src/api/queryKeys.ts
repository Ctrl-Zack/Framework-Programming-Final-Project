import type { SearchParams, SearchType } from './endpoints/browse';
import type { ReleaseFilters, ReportFilters, UserFilters } from './endpoints/admin';
import type { DayRange, Period } from './endpoints/analytics';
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
  track: (id: string) => ['track', id] as const,
  /** Every studio album list (any status, any page). */
  myAlbums: ['my-albums'] as const,
  myAlbumsPage: (status: string, page: number) => ['my-albums', status, page] as const,
  statusLog: (albumId: string) => ['status-log', albumId] as const,
  /** Everything on the analytics dashboard, refreshed together after uploads or releases. */
  analytics: ['analytics'] as const,
  summary: (period: Period) => ['analytics', 'summary', period] as const,
  series: (kind: string, range: DayRange) => ['analytics', kind, range] as const,
  statusBreakdown: ['analytics', 'status-breakdown'] as const,
  alerts: ['analytics', 'alerts'] as const,
  /** Everything on the admin pages; moderation actions refresh it all (stats included). */
  admin: ['admin'] as const,
  adminStats: ['admin', 'stats'] as const,
  adminReleases: (f: ReleaseFilters, page: number) => ['admin', 'releases', f, page] as const,
  adminReports: (f: ReportFilters, page: number) => ['admin', 'reports', f, page] as const,
  adminUsers: (f: UserFilters, page: number) => ['admin', 'users', f, page] as const,
};
