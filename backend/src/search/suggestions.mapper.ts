import { Prisma } from '@prisma/client';
import { imageUrl } from '../common/mappers/urls';

// ---------- response type (ARCHITECTURE.md section 8) ----------

export type SuggestionKind = 'track' | 'album' | 'artist' | 'playlist';

export type SearchSuggestion = {
  kind: SuggestionKind;
  id: string;
  name: string;
  /** Artist name for tracks and albums, owner name for mixtapes, null for artists. */
  subtitle: string | null;
  imageUrl: string | null;
  /** The page this suggestion opens: album id (tracks and albums), artist slug, or mixtape id. */
  targetId: string;
  /** How close the name is to the query, 0..1 (pg_trgm word similarity). */
  score: number;
};

// ---------- selects: only what a suggestion shows ----------

export const trackSuggestionSelect = {
  id: true,
  title: true,
  album: {
    select: { id: true, cover: true, artist: { select: { artistName: true } } },
  },
} satisfies Prisma.TrackSelect;

export const albumSuggestionSelect = {
  id: true,
  title: true,
  cover: true,
  artist: { select: { artistName: true } },
} satisfies Prisma.AlbumSelect;

export const artistSuggestionSelect = {
  id: true,
  artistName: true,
  slug: true,
  user: { select: { avatar: true } },
} satisfies Prisma.ArtistProfileSelect;

export const playlistSuggestionSelect = {
  id: true,
  title: true,
  cover: true,
  owner: { select: { displayName: true } },
} satisfies Prisma.PlaylistSelect;

type TrackRow = Prisma.TrackGetPayload<{
  select: typeof trackSuggestionSelect;
}>;
type AlbumRow = Prisma.AlbumGetPayload<{
  select: typeof albumSuggestionSelect;
}>;
type ArtistRow = Prisma.ArtistProfileGetPayload<{
  select: typeof artistSuggestionSelect;
}>;
type PlaylistRow = Prisma.PlaylistGetPayload<{
  select: typeof playlistSuggestionSelect;
}>;

// ---------- mappers (the service adds the score) ----------

type Unscored = Omit<SearchSuggestion, 'score'>;

export const trackToSuggestion = (t: TrackRow): Unscored => ({
  kind: 'track',
  id: t.id,
  name: t.title,
  subtitle: t.album.artist.artistName,
  imageUrl: imageUrl(t.album.cover),
  targetId: t.album.id,
});

export const albumToSuggestion = (a: AlbumRow): Unscored => ({
  kind: 'album',
  id: a.id,
  name: a.title,
  subtitle: a.artist.artistName,
  imageUrl: imageUrl(a.cover),
  targetId: a.id,
});

export const artistToSuggestion = (a: ArtistRow): Unscored => ({
  kind: 'artist',
  id: a.id,
  name: a.artistName,
  subtitle: null,
  imageUrl: imageUrl(a.user.avatar),
  targetId: a.slug,
});

export const playlistToSuggestion = (p: PlaylistRow): Unscored => ({
  kind: 'playlist',
  id: p.id,
  name: p.title,
  subtitle: p.owner.displayName,
  imageUrl: imageUrl(p.cover),
  targetId: p.id,
});
