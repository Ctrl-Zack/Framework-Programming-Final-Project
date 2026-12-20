import {
  AlbumType,
  CassetteStyle,
  Prisma,
  ReleaseStatus,
} from '@prisma/client';
import { imageUrl } from '../common/mappers/urls';
import { toDateKey } from '../common/utils/dates';
import {
  getLyricsMode,
  LyricLine,
  LyricsMode,
  readSyncedLyrics,
} from './lyrics-lrc';

export type { LyricLine, LyricsMode };

// ---------- response types (ARCHITECTURE.md section 8) ----------

export type ArtistRef = { id: string; artistName: string; slug: string };
export type Genre = { id: number; name: string; slug: string };
export type Cassette = { color: string; style: CassetteStyle };

export type TrackInAlbum = {
  id: string;
  code: string;
  title: string;
  trackNumber: number;
  durationSec: number;
  explicit: boolean;
  playCount: number;
  lyricsMode: LyricsMode;
  peaks: number[] | null;
  featuredArtists: ArtistRef[];
  hidden?: boolean;
  hasAudio?: boolean;
};
export type TrackSummary = Omit<TrackInAlbum, 'hidden' | 'hasAudio'> & {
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

export type AlbumSummary = {
  id: string;
  title: string;
  slug: string;
  type: AlbumType;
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

export type ArtistSummary = ArtistRef & {
  avatarUrl: string | null;
  followerCount: number;
};
export type ArtistDetail = ArtistSummary & {
  bio: string | null;
  following: boolean | null;
  albums: AlbumSummary[];
  topTracks: TrackSummary[];
};

/** `privileged` = the viewer is the owner or an admin: they get status fields and hidden tracks. */
export type View = { privileged: boolean };

// ---------- includes: each query loads exactly what its mapper needs ----------

const featuredInclude = {
  featuredArtists: { include: { artist: true } },
} satisfies Prisma.TrackInclude;

export const trackInclude = {
  ...featuredInclude,
  album: { include: { artist: true, cover: true } },
} satisfies Prisma.TrackInclude;

export const albumSummaryInclude = {
  artist: true,
  genre: true,
  cover: true,
  tracks: { select: { durationSec: true, hidden: true, audioId: true } },
} satisfies Prisma.AlbumInclude;

export const albumDetailInclude = {
  artist: true,
  genre: true,
  cover: true,
  tracks: { orderBy: { trackNumber: 'asc' }, include: featuredInclude },
} satisfies Prisma.AlbumInclude;

export const artistSummaryInclude = {
  user: { select: { bio: true, avatar: true } },
  _count: { select: { followers: true } },
} satisfies Prisma.ArtistProfileInclude;

type TrackRow = Prisma.TrackGetPayload<{ include: typeof trackInclude }>;
type AlbumSummaryRow = Prisma.AlbumGetPayload<{
  include: typeof albumSummaryInclude;
}>;
type AlbumDetailRow = Prisma.AlbumGetPayload<{
  include: typeof albumDetailInclude;
}>;
type ArtistRow = Prisma.ArtistProfileGetPayload<{
  include: typeof artistSummaryInclude;
}>;
type FeaturedRow = { featuredArtists: { artist: ArtistRef }[] };

// ---------- mappers ----------

export const toArtistRef = (a: ArtistRef): ArtistRef => ({
  id: a.id,
  artistName: a.artistName,
  slug: a.slug,
});
export const toGenre = (g: Genre): Genre => ({
  id: g.id,
  name: g.name,
  slug: g.slug,
});
const toCassette = (a: {
  cassetteColor: string;
  cassetteStyle: CassetteStyle;
}): Cassette => ({
  color: a.cassetteColor,
  style: a.cassetteStyle,
});
const toFeatured = (t: FeaturedRow): ArtistRef[] =>
  t.featuredArtists
    .map((f) => toArtistRef(f.artist))
    .sort((a, b) => a.artistName.localeCompare(b.artistName));

/** A track counts for the viewer if they are privileged or the track is visible (not hidden, has audio). */
const countsForViewer = (
  t: { hidden: boolean; audioId: string | null },
  view: View,
): boolean => view.privileged || (!t.hidden && t.audioId !== null);

function trackBase(
  t: Omit<TrackRow, 'album'> | AlbumDetailRow['tracks'][number],
) {
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    trackNumber: t.trackNumber,
    durationSec: t.durationSec,
    explicit: t.explicit,
    playCount: t.playCount,
    lyricsMode: getLyricsMode(t.lyrics, t.syncedLyrics),
    peaks: t.peaks.length === 100 ? t.peaks : null,
    featuredArtists: toFeatured(t),
  };
}

export function toTrackSummary(t: TrackRow): TrackSummary {
  return {
    ...trackBase(t),
    artist: toArtistRef(t.album.artist),
    album: {
      id: t.album.id,
      title: t.album.title,
      coverUrl: imageUrl(t.album.cover),
      cassette: toCassette(t.album),
      releaseDate: toDateKey(t.album.releaseDate),
    },
  };
}

export function toTrackDetail(t: TrackRow, view: View): TrackDetail {
  return {
    ...toTrackSummary(t),
    lyrics: t.lyrics,
    syncedLyrics: readSyncedLyrics(t.syncedLyrics),
    ...(view.privileged && { hidden: t.hidden }),
  };
}

export function toAlbumSummary(a: AlbumSummaryRow, view: View): AlbumSummary {
  const tracks = a.tracks.filter((t) => countsForViewer(t, view));
  return {
    id: a.id,
    title: a.title,
    slug: a.slug,
    type: a.type,
    releaseDate: toDateKey(a.releaseDate),
    coverUrl: imageUrl(a.cover),
    cassette: toCassette(a),
    artist: toArtistRef(a.artist),
    genre: toGenre(a.genre),
    trackCount: tracks.length,
    totalDurationSec: tracks.reduce((sum, t) => sum + t.durationSec, 0),
    ...(view.privileged && { status: a.status }),
  };
}

export function toAlbumDetail(
  a: AlbumDetailRow,
  view: View,
  saved: boolean | null,
): AlbumDetail {
  const tracks = a.tracks.filter((t) => countsForViewer(t, view));
  return {
    ...toAlbumSummary(a, view),
    description: a.description,
    publishedAt: a.publishedAt?.toISOString() ?? null,
    saved,
    tracks: tracks.map((t) => ({
      ...trackBase(t),
      ...(view.privileged && {
        hidden: t.hidden,
        hasAudio: t.audioId !== null,
      }),
    })),
    ...(view.privileged && {
      rightsConfirmedAt: a.rightsConfirmedAt?.toISOString() ?? null,
      deletedAt: a.deletedAt?.toISOString() ?? null,
    }),
  };
}

export function toArtistSummary(a: ArtistRow): ArtistSummary {
  return {
    ...toArtistRef(a),
    avatarUrl: imageUrl(a.user.avatar),
    followerCount: a._count.followers,
  };
}

export function toArtistDetail(
  a: ArtistRow,
  extra: {
    following: boolean | null;
    albums: AlbumSummary[];
    topTracks: TrackSummary[];
  },
): ArtistDetail {
  return { ...toArtistSummary(a), bio: a.user.bio, ...extra };
}
