import type { ReactNode } from 'react';
import type { AlbumSummary, ArtistSummary, PlaylistSummary } from '@/api/types';
import { plural } from '@/lib/format';
import { Artwork } from './Artwork';
import { MediaCard } from './MediaCard';

/** An album: links to the album page. */
export function AlbumCard({ album }: { album: AlbumSummary }) {
  return (
    <MediaCard
      to={`/album/${album.id}`}
      title={album.title}
      subtitle={`${album.artist.artistName}, ${album.releaseDate.slice(0, 4)}`}
      imageUrl={album.coverUrl}
      color={album.cassette.color}
    />
  );
}

export function ArtistCard({ artist }: { artist: ArtistSummary }) {
  return (
    <MediaCard
      to={`/artist/${artist.slug}`}
      title={artist.artistName}
      subtitle={plural(artist.followerCount, 'follower')}
      imageUrl={artist.avatarUrl}
      round
    />
  );
}

export function PlaylistCard({ playlist }: { playlist: PlaylistSummary }) {
  return (
    <MediaCard
      to={`/mixtape/${playlist.id}`}
      title={playlist.title}
      subtitle={`${plural(playlist.trackCount, 'track')} by ${playlist.owner.displayName}`}
      imageUrl={playlist.coverUrl}
      color={playlist.cassetteColor}
    />
  );
}

/** A person's round picture, or the first letter of the name when there is none. */
export function Avatar({
  name,
  url,
  className,
}: {
  name: string;
  url: string | null;
  className?: string;
}) {
  return <Artwork src={url} name={name} shape="round" className={className} />;
}

/** Responsive grid for cards. */
export function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-1 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
      {children}
    </div>
  );
}
