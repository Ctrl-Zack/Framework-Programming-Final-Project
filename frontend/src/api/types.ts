export type Paginated<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};
export type Role = 'LISTENER' | 'ARTIST' | 'ADMIN';
export type CassetteStyle = 'CLASSIC' | 'CHROME' | 'METAL' | 'CLEAR';
export type ReleaseStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'TAKEN_DOWN';
export type Cassette = { color: string; style: CassetteStyle };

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
  following: boolean | null;
  albums: AlbumSummary[];
  topTracks: TrackSummary[];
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
  status?: ReleaseStatus;
};
export type AlbumDetail = AlbumSummary & {
  description: string | null;
  publishedAt: string | null;
  saved: boolean | null;
  tracks: TrackInAlbum[];
  rightsConfirmedAt?: string | null;
  deletedAt?: string | null;
};
export type LyricLine = { timeMs: number; text: string };
export type LyricsMode = 'NONE' | 'PLAIN' | 'SYNCED';

export type TrackInAlbum = {
  id: string;
  code: string;
  title: string;
  trackNumber: number;
  durationSec: number;
  explicit: boolean;
  playCount: number;
  lyricsMode: LyricsMode;
  peaks?: number[] | null;
  featuredArtists: ArtistRef[];
  hidden?: boolean;
  hasAudio?: boolean;
};
export type TrackSummary = {
  id: string;
  code: string;
  title: string;
  trackNumber: number;
  durationSec: number;
  explicit: boolean;
  playCount: number;
  lyricsMode: LyricsMode;
  peaks?: number[] | null;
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
export type TrackDetail = TrackSummary & {
  lyrics: string | null;
  syncedLyrics: LyricLine[] | null;
  hidden?: boolean;
};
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
  collaborators: Collaborator[];
  entries: PlaylistEntry[];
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
export type SearchSuggestion = {
  kind: 'track' | 'album' | 'artist' | 'playlist';
  id: string;
  name: string;
  subtitle: string | null;
  imageUrl: string | null;
  /** Album id for tracks and albums, artist slug, or mixtape id. */
  targetId: string;
  score: number;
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

export type Kpi = { value: number; previous: number; changePct: number | null };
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
export type DayValue = { date: string; value: number };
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

export type BlendStatus = 'PENDING' | 'ACTIVE';
export type BlendTrackReason = 'SHARED_FAVORITE' | 'FROM_MEMBER' | 'DISCOVERY';
export type BlendMemberView = {
  user: UserRef;
  status: 'INVITED' | 'JOINED';
  invitedAt: string;
  joinedAt: string | null;
};
export type BlendSummary = {
  id: string;
  title: string;
  colorA: string;
  colorB: string;
  status: BlendStatus;
  matchScore: number | null;
  memberCount: number;
  trackCount: number;
  members: UserRef[];
  lastRefreshedAt: string | null;
  updatedAt: string;
};
export type BlendEntry = {
  entryId: string;
  position: number;
  reason: BlendTrackReason;
  matchedUsers: UserRef[];
  available: boolean;
  track: TrackSummary;
};
export type BlendInsights = {
  unifyingTrack: TrackSummary | null;
  sharedArtists: ArtistRef[];
  sharedGenres: Genre[];
  coldStartUserIds: string[];
};
export type BlendDetail = BlendSummary & {
  customTitle: boolean;
  memberDetails: BlendMemberView[];
  insights: BlendInsights | null;
  entries: BlendEntry[];
};
export type BlendInvitePreview = {
  blendId: string;
  title: string;
  colorA: string;
  colorB: string;
  status: BlendStatus;
  members: UserRef[];
  invitedBy: UserRef | null;
  alreadyMember: boolean;
  isFull: boolean;
  expiresAt: string;
};
export type BlendPendingInvite = {
  blendId: string;
  title: string;
  colorA: string;
  colorB: string;
  invitedBy: UserRef | null;
  members: UserRef[];
  invitedAt: string;
};
export type CreateBlendResult = {
  blend: BlendDetail;
  invite: { code: string; expiresAt: string } | null;
};
export type CreateBlendInviteResult =
  | { kind: 'link'; code: string; expiresAt: string }
  | { kind: 'user'; username: string; status: 'INVITED' };
export type PlatformStats = {
  usersByRole: Record<Role, number>;
  albumsByStatus: Record<ReleaseStatus, number>;
  openReports: number;
  playsToday: number;
};

export type ApiErrorBody = {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
};

export type AuthResponse = { accessToken: string; user: Me };
