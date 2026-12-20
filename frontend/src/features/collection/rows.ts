import type { AlbumSummary, ArtistSummary, BlendSummary, PlaylistSummary } from '@/api/types';
import { plural } from '@/lib/format';

export type Chip = 'mixtapes' | 'blends' | 'albums' | 'artists';
export const CHIPS: { id: Chip; label: string }[] = [
  { id: 'mixtapes', label: 'Mixtapes' },
  { id: 'blends', label: 'Blends' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
];

export type Sort = 'recent' | 'az';

export const LOAD_CAP = 200;

export type CollectionRow = {
  id: string;
  title: string;
  meta: string;
  to: string;
  color?: string;
  blendColors?: [string, string];
  imageUrl: string | null;
  round?: boolean;
  keywords: string;
};

export const blendRow = (b: BlendSummary): CollectionRow => ({
  id: b.id,
  title: b.title,
  meta:
    b.status === 'ACTIVE' && b.matchScore !== null
      ? `Blend · ${b.matchScore}% match`
      : 'Blend · Waiting',
  to: `/blend/${b.id}`,
  blendColors: [b.colorA, b.colorB],
  imageUrl: null,
  keywords: `${b.title} ${b.members.map((m) => m.displayName).join(' ')}`,
});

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

export function arrangeRows(rows: CollectionRow[], filter: string, sort: Sort): CollectionRow[] {
  const needle = filter.trim().toLocaleLowerCase();
  const found = needle
    ? rows.filter((row) => row.keywords.toLocaleLowerCase().includes(needle))
    : rows;
  return sort === 'az'
    ? [...found].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }))
    : found;
}
