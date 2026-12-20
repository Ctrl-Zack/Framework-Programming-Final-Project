import type { SearchParams, SearchType } from './endpoints/browse';
import type { ReleaseFilters, ReportFilters, UserFilters } from './endpoints/admin';
import type { DayRange, Period } from './endpoints/analytics';
import type { HistoryFilters } from './endpoints/me';

export const queryKeys = {
  me: ['me'] as const,
  verifyEmail: (token: string) => ['verify-email', token] as const,
  genres: ['genres'] as const,
  album: (id: string) => ['album', id] as const,
  artist: (slug: string) => ['artist', slug] as const,
  newReleases: ['browse', 'new-releases'] as const,
  trending: ['browse', 'trending'] as const,
  search: (type: SearchType, params: SearchParams) => ['search', type, params] as const,
  likedIds: ['liked-ids'] as const,
  likedIdsFor: (ids: string[]) => ['liked-ids', ids] as const,
  playlist: (id: string) => ['playlist', id] as const,
  myPlaylists: ['my-playlists'] as const,
  myPlaylistsPage: (scope: string, page: number) => ['my-playlists', scope, page] as const,
  invites: ['invites'] as const,
  libraryAll: ['library'] as const,
  library: (list: string, page: number) => ['library', list, page] as const,
  history: (filters: HistoryFilters, page: number) => ['history', filters, page] as const,
  top: ['top'] as const,
  track: (id: string) => ['track', id] as const,
  myAlbums: ['my-albums'] as const,
  myAlbumsPage: (status: string, page: number) => ['my-albums', status, page] as const,
  statusLog: (albumId: string) => ['status-log', albumId] as const,
  analytics: ['analytics'] as const,
  summary: (period: Period) => ['analytics', 'summary', period] as const,
  series: (kind: string, range: DayRange) => ['analytics', kind, range] as const,
  statusBreakdown: ['analytics', 'status-breakdown'] as const,
  alerts: ['analytics', 'alerts'] as const,
  admin: ['admin'] as const,
  adminStats: ['admin', 'stats'] as const,
  adminReleases: (f: ReleaseFilters, page: number) => ['admin', 'releases', f, page] as const,
  adminReports: (f: ReportFilters, page: number) => ['admin', 'reports', f, page] as const,
  adminUsers: (f: UserFilters, page: number) => ['admin', 'users', f, page] as const,
};
