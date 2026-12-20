import type { AlbumSummary, ArtistSummary, PlaylistSummary } from '@/api/types';
import { plural } from '@/lib/format';

/** The chips of Your library; exactly one is active. */
export type Chip = 'mixtapes' | 'albums' | 'artists';
export const CHIPS: { id: Chip; label: string }[] = [
  { id: 'mixtapes', label: 'Mixtapes' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
];

/** 'recent' keeps the server's order; 'az' sorts by name. */
export type Sort = 'recent' | 'az';

/** The most rows loaded to filter or sort a list (10 pages of 20). */
export const LOAD_CAP = 200;

/** One row of the panel, whatever it points to. */
export type CollectionRow = {
  id: string;
  title: string;
  meta: string;
  to: string;
  /** The item's colour, the artwork's fallback (mixtapes, albums); artists have none. */
  color?: string;
  /** Cover or artist picture; null shows the first letter. */
  imageUrl: string | null;
  /** Artists: a round picture. */
  round?: boolean;
  /** What the filter looks in: the name plus the artist or owner. */
  keywords: string;
};

export const mixtapeRow = (m: PlaylistSummary, myId: string | undefined): CollectionRow => ({
  id: m.id,
  title: m.title,
  meta: m.owner.id === myId ? plural(m.trackCount, 'track') : `Shared by ${m.owner.displayName}`,
  to: `/mixtape/${m.id}`,
  color: m.cassetteColor,
  imageUrl: m.coverUrl,
  keywords: `${m.title} ${m.owner.displayName}`,
});

export const albumRow = (a: AlbumSummary): CollectionRow => ({
  id: a.id,
  title: a.title,
  meta: a.artist.artistName,
  to: `/album/${a.id}`,
  color: a.cassette.color,
  imageUrl: a.coverUrl,
  keywords: `${a.title} ${a.artist.artistName}`,
});

export const artistRow = (a: ArtistSummary): CollectionRow => ({
  id: a.id,
  title: a.artistName,
  meta: plural(a.followerCount, 'follower'),
  to: `/artist/${a.slug}`,
  imageUrl: a.avatarUrl,
  round: true,
  keywords: a.artistName,
});

/** The rows whose name, artist or owner contains the text (any case), in the chosen order. */
export function arrangeRows(rows: CollectionRow[], filter: string, sort: Sort): CollectionRow[] {
  const needle = filter.trim().toLocaleLowerCase();
  const found = needle
    ? rows.filter((row) => row.keywords.toLocaleLowerCase().includes(needle))
    : rows;
  return sort === 'az'
    ? [...found].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }))
    : found;
}
