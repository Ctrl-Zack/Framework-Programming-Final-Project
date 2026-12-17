// API response shapes, copied from ARCHITECTURE.md section 8 (the frozen contract).
// Keep this file in step with that section; do not add fields the backend does not send.

export type Paginated<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};
export type Role = 'LISTENER' | 'ARTIST' | 'ADMIN';
export type CassetteStyle = 'CLASSIC' | 'CHROME' | 'METAL' | 'CLEAR';
export type ReleaseStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'TAKEN_DOWN';
export type Cassette = { color: string; style: CassetteStyle }; // color '#RRGGBB'

export type UserRef = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
};
export type ArtistRef = { id: string; artistName: string; slug: string };
export type Genre = { id: number; name: string; slug: string };

export type Me = UserRef & {
  email: string;
  role: Role;
  bio: string | null;
  emailVerified: boolean;
  emailPrefs: { newReleases: boolean; weeklyReport: boolean };
  artist: (ArtistRef & { storageUsedBytes: number; storageQuotaBytes: number }) | null;
  createdAt: string;
};

export type ArtistSummary = ArtistRef & { avatarUrl: string | null; followerCount: number };
export type ArtistDetail = ArtistSummary & {
  bio: string | null;
  following: boolean | null; // null when anonymous
  albums: AlbumSummary[];
  topTracks: TrackSummary[]; // published only, top 5 by playCount
};

export type AlbumSummary = {
  id: string;
  title: string;
  slug: string;
  type: 'SINGLE' | 'EP' | 'ALBUM';
  releaseDate: string;
  coverUrl: string | null;
  cassette: Cassette;
  artist: ArtistRef;
  genre: Genre;
  trackCount: number;
  totalDurationSec: number;
  status?: ReleaseStatus; // owner/admin responses only
};
export type AlbumDetail = AlbumSummary & {
  description: string | null;
  publishedAt: string | null;
  saved: boolean | null; // null when anonymous
  tracks: TrackInAlbum[]; // owner/admin: all, others: visible only
  rightsConfirmedAt?: string | null;
  deletedAt?: string | null; // owner/admin only
};
export type TrackInAlbum = {
  id: string;
  code: string;
  title: string;
  trackNumber: number;
  durationSec: number;
  explicit: boolean;
  playCount: number;
  featuredArtists: ArtistRef[];
  hidden?: boolean;
  hasAudio?: boolean; // owner/admin only
};
export type TrackSummary = {
  id: string;
  code: string;
  title: string;
  trackNumber: number;
  durationSec: number;
  explicit: boolean;
  playCount: number;
  featuredArtists: ArtistRef[];
  artist: ArtistRef;
  album: {
    id: string;
    title: string;
    coverUrl: string | null;
    cassette: Cassette;
    releaseDate: string;
  };
};
export type TrackDetail = TrackSummary & { lyrics: string | null; hidden?: boolean };
export type StatusLogEntry = {
  id: string;
  from: ReleaseStatus | null;
  to: ReleaseStatus;
  reason: string | null;
  actor: UserRef | null;
  createdAt: string;
};

export type PlaylistSummary = {
  id: string;
  title: string;
  visibility: 'PUBLIC' | 'PRIVATE' | 'UNLISTED';
  coverUrl: string | null;
  cassetteColor: string;
  owner: UserRef;
  trackCount: number;
  totalDurationSec: number;
  updatedAt: string;
};
export type PlaylistEntry = {
  entryId: string;
  position: number;
  addedAt: string;
  addedBy: UserRef | null;
  available: boolean;
  track: TrackSummary;
};
export type Collaborator = {
  user: UserRef;
  role: 'EDITOR' | 'VIEWER';
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  invitedAt: string;
};
export type PlaylistDetail = PlaylistSummary & {
  description: string | null;
  allowDuplicates: boolean;
  myRole: 'OWNER' | 'EDITOR' | 'VIEWER' | null;
  collaborators: Collaborator[]; // owner: all; accepted collaborators: accepted only; others: []
  entries: PlaylistEntry[]; // ordered by position
};
export type Invite = {
  playlist: PlaylistSummary;
  role: 'EDITOR' | 'VIEWER';
  invitedBy: UserRef;
  invitedAt: string;
};

export type SearchAll = {
  tracks: TrackSummary[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  playlists: PlaylistSummary[];
};
export type HistoryItem = {
  playId: string;
  playedAt: string;
  listenedSec: number;
  track: TrackSummary;
};
export type TopStats = {
  tracks: { track: TrackSummary; plays: number }[];
  artists: { artist: ArtistSummary; plays: number }[];
};

export type Kpi = { value: number; previous: number; changePct: number | null }; // null when previous is 0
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
export type DayValue = { date: string; value: number }; // every day in range, zeros filled
export type TopTrack = { track: TrackSummary; plays: number };
export type Alert = {
  type: 'STORAGE' | 'PLAY_DROP' | 'REJECTED';
  severity: 'warning' | 'critical';
  message: string;
  trackId?: string;
  albumId?: string;
};

export type Report = {
  id: string;
  targetType: 'TRACK' | 'ALBUM' | 'PLAYLIST';
  targetId: string;
  reason: 'COPYRIGHT' | 'OFFENSIVE' | 'SPAM' | 'OTHER';
  details: string | null;
  status: 'OPEN' | 'DISMISSED' | 'ACTION_TAKEN';
  reporter: UserRef;
  resolver: UserRef | null;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
};
export type AdminUser = UserRef & {
  email: string;
  role: Role;
  emailVerified: boolean;
  suspended: boolean;
  createdAt: string;
};
export type PlatformStats = {
  usersByRole: Record<Role, number>;
  albumsByStatus: Record<ReleaseStatus, number>;
  openReports: number;
  playsToday: number;
};

/** Error body of every failed request: `message` is a string or a list of validation messages. */
export type ApiErrorBody = {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
};

/** Body of POST /auth/login and POST /auth/refresh (ARCHITECTURE.md 7.1). */
export type AuthResponse = { accessToken: string; user: Me };
