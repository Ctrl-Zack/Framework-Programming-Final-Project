import { Link } from 'react-router';
import type { AlbumSummary, ArtistSummary, PlaylistSummary } from '@/api/types';
import { plural } from '@/lib/format';
import { CassetteCard2D } from './CassetteCard2D';

/** An album as a tape: links to the album page. */
export function AlbumCard({ album }: { album: AlbumSummary }) {
  return (
    <Link to={`/album/${album.id}`} className="group glass-row flex flex-col gap-2 p-2">
      <CassetteCard2D
        color={album.cassette.color}
        style={album.cassette.style}
        coverUrl={album.coverUrl}
        className="transition group-hover:-translate-y-1"
      />
      <span className="truncate font-semibold">{album.title}</span>
      <span className="truncate text-sm text-muted">
        {album.artist.artistName}, {album.releaseDate.slice(0, 4)}
      </span>
    </Link>
  );
}

export function ArtistCard({ artist }: { artist: ArtistSummary }) {
  return (
    <Link
      to={`/artist/${artist.slug}`}
      className="glass-row flex flex-col items-center gap-2 p-3 text-center"
    >
      <Avatar name={artist.artistName} url={artist.avatarUrl} className="size-24 text-3xl" />
      <span className="truncate font-semibold">{artist.artistName}</span>
      <span className="text-sm text-muted">{plural(artist.followerCount, 'follower')}</span>
    </Link>
  );
}

/** A mixtape: a classic tape in the mixtape's colour with the title handwritten on the label. */
export function PlaylistCard({ playlist }: { playlist: PlaylistSummary }) {
  return (
    <Link to={`/mixtape/${playlist.id}`} className="glass-row flex flex-col gap-2 p-2">
      <CassetteCard2D
        color={playlist.cassetteColor}
        style="CLASSIC"
        coverUrl={playlist.coverUrl}
        label={playlist.title}
      />
      <span className="truncate font-semibold">{playlist.title}</span>
      <span className="truncate text-sm text-muted">
        {plural(playlist.trackCount, 'track')} by {playlist.owner.displayName}
      </span>
    </Link>
  );
}

/** A round picture, or the first letter of the name when there is none. */
export function Avatar({
  name,
  url,
  className,
}: {
  name: string;
  url: string | null;
  className?: string;
}) {
  return url ? (
    <img src={url} alt="" className={`rounded-full object-cover ${className ?? ''}`} />
  ) : (
    <span
      aria-hidden="true"
      className={`grid place-items-center rounded-full bg-paper/10 font-semibold uppercase ${className ?? ''}`}
    >
      {name.charAt(0)}
    </span>
  );
}

/** Responsive grid for cards. */
export function CardGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
      {children}
    </div>
  );
}
