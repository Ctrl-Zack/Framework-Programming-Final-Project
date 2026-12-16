import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  AlbumSummary,
  albumSummaryInclude,
  ArtistSummary,
  artistSummaryInclude,
  toAlbumSummary,
  toArtistSummary,
  toTrackSummary,
  trackInclude,
  TrackSummary,
} from '../catalog/catalog.mapper';
import { publicAlbumWhere, publicTrackWhere } from '../catalog/visibility';
import {
  paginate,
  Paginated,
  PaginationQueryDto,
  skipTake,
} from '../common/pagination/pagination';
import { addDays, dateKeyToDate, jakartaDateKey } from '../common/utils/dates';
import {
  PlaylistSummary,
  playlistSummaryInclude,
  toPlaylistSummary,
} from '../playlists/playlists.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { SearchQueryDto, TrendingQueryDto } from './dto/search.dto';

type Order = 'asc' | 'desc';
export type SearchAll = {
  tracks: TrackSummary[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  playlists: PlaylistSummary[];
};

const ALL_TAKE = 5; // type=all returns the top 5 of each kind
const TRENDING_DAYS = 7;

// Allowed sorts per kind; each maps to a Prisma orderBy with `id` as a stable tie-breaker.
type SortTable<T> = Record<string, (o?: Order) => T[]>;

const TRACK_SORTS: SortTable<Prisma.TrackOrderByWithRelationInput> = {
  popularity: (o) => [{ playCount: o ?? 'desc' }, { id: 'asc' }],
  newest: (o) => [{ album: { releaseDate: o ?? 'desc' } }, { id: 'asc' }],
  title: (o) => [{ title: o ?? 'asc' }, { id: 'asc' }],
  duration: (o) => [{ durationSec: o ?? 'asc' }, { id: 'asc' }],
};
const ALBUM_SORTS: SortTable<Prisma.AlbumOrderByWithRelationInput> = {
  popularity: (o) => [{ saves: { _count: o ?? 'desc' } }, { id: 'asc' }],
  newest: (o) => [{ releaseDate: o ?? 'desc' }, { id: 'asc' }],
  title: (o) => [{ title: o ?? 'asc' }, { id: 'asc' }],
};
const ARTIST_SORTS: SortTable<Prisma.ArtistProfileOrderByWithRelationInput> = {
  followers: (o) => [{ followers: { _count: o ?? 'desc' } }, { id: 'asc' }],
  name: (o) => [{ artistName: o ?? 'asc' }, { id: 'asc' }],
};
const PLAYLIST_SORTS: SortTable<Prisma.PlaylistOrderByWithRelationInput> = {
  newest: (o) => [{ updatedAt: o ?? 'desc' }, { id: 'asc' }],
  title: (o) => [{ title: o ?? 'asc' }, { id: 'asc' }],
};

/** The requested sort (or the kind's default); a sort that does not apply to the kind -> 400. */
function pickSort<T>(
  table: SortTable<T>,
  fallback: string,
  sort?: string,
  order?: Order,
): T[] {
  const build = table[sort ?? fallback];
  if (!build)
    throw new BadRequestException(
      `sort must be one of: ${Object.keys(table).join(', ')}`,
    );
  return build(order);
}

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(
    q: SearchQueryDto,
  ): Promise<
    | SearchAll
    | Paginated<TrackSummary | AlbumSummary | ArtistSummary | PlaylistSummary>
  > {
    this.validateRanges(q);

    if (q.type === 'all') {
      // Default sorts only; `sort` and pagination do not apply to the combined view.
      const top = { skip: 0, take: ALL_TAKE };
      const [tracks, albums, artists, playlists] = await Promise.all([
        this.prisma.track.findMany({
          where: this.trackWhere(q),
          orderBy: pickSort(TRACK_SORTS, 'popularity'),
          include: trackInclude,
          ...top,
        }),
        this.prisma.album.findMany({
          where: this.albumWhere(q),
          orderBy: pickSort(ALBUM_SORTS, 'popularity'),
          include: albumSummaryInclude,
          ...top,
        }),
        this.prisma.artistProfile.findMany({
          where: this.artistWhere(q),
          orderBy: pickSort(ARTIST_SORTS, 'followers'),
          include: artistSummaryInclude,
          ...top,
        }),
        this.prisma.playlist.findMany({
          where: this.playlistWhere(q),
          orderBy: pickSort(PLAYLIST_SORTS, 'newest'),
          include: playlistSummaryInclude,
          ...top,
        }),
      ]);
      return {
        tracks: tracks.map(toTrackSummary),
        albums: albums.map((a) => toAlbumSummary(a, { privileged: false })),
        artists: artists.map(toArtistSummary),
        playlists: playlists.map(toPlaylistSummary),
      };
    }

    const page = skipTake(q);
    switch (q.type) {
      case 'tracks': {
        const where = this.trackWhere(q);
        const orderBy = pickSort(TRACK_SORTS, 'popularity', q.sort, q.order);
        const [rows, total] = await this.prisma.$transaction([
          this.prisma.track.findMany({
            where,
            orderBy,
            include: trackInclude,
            ...page,
          }),
          this.prisma.track.count({ where }),
        ]);
        return paginate(rows.map(toTrackSummary), total, q);
      }
      case 'albums': {
        const where = this.albumWhere(q);
        const orderBy = pickSort(ALBUM_SORTS, 'popularity', q.sort, q.order);
        const [rows, total] = await this.prisma.$transaction([
          this.prisma.album.findMany({
            where,
            orderBy,
            include: albumSummaryInclude,
            ...page,
          }),
          this.prisma.album.count({ where }),
        ]);
        return paginate(
          rows.map((a) => toAlbumSummary(a, { privileged: false })),
          total,
          q,
        );
      }
      case 'artists': {
        const where = this.artistWhere(q);
        const orderBy = pickSort(ARTIST_SORTS, 'followers', q.sort, q.order);
        const [rows, total] = await this.prisma.$transaction([
          this.prisma.artistProfile.findMany({
            where,
            orderBy,
            include: artistSummaryInclude,
            ...page,
          }),
          this.prisma.artistProfile.count({ where }),
        ]);
        return paginate(rows.map(toArtistSummary), total, q);
      }
      case 'playlists': {
        const where = this.playlistWhere(q);
        const orderBy = pickSort(PLAYLIST_SORTS, 'newest', q.sort, q.order);
        const [rows, total] = await this.prisma.$transaction([
          this.prisma.playlist.findMany({
            where,
            orderBy,
            include: playlistSummaryInclude,
            ...page,
          }),
          this.prisma.playlist.count({ where }),
        ]);
        return paginate(rows.map(toPlaylistSummary), total, q);
      }
    }
  }

  /** Publicly visible albums, most recently published first. */
  async newReleases(q: PaginationQueryDto): Promise<Paginated<AlbumSummary>> {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.album.findMany({
        where: publicAlbumWhere,
        orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
        include: albumSummaryInclude,
        ...skipTake(q),
      }),
      this.prisma.album.count({ where: publicAlbumWhere }),
    ]);
    return paginate(
      rows.map((a) => toAlbumSummary(a, { privileged: false })),
      total,
      q,
    );
  }

  /** Top tracks by plays over the last 7 Jakarta days (today included), from the daily rollup. */
  async trending(q: TrendingQueryDto): Promise<TrackSummary[]> {
    const since = dateKeyToDate(
      addDays(jakartaDateKey(), -(TRENDING_DAYS - 1)),
    );
    const ranked = await this.prisma.trackDailyStat.groupBy({
      by: ['trackId'],
      where: { date: { gte: since } },
      _sum: { plays: true },
      orderBy: [{ _sum: { plays: 'desc' } }, { trackId: 'asc' }],
      take: q.limit * 2, // extra rows because some may no longer be public
    });
    const ids = ranked.map((r) => r.trackId);
    const tracks = await this.prisma.track.findMany({
      where: { ...publicTrackWhere, id: { in: ids } },
      include: trackInclude,
    });
    const byId = new Map(tracks.map((t) => [t.id, t]));
    return ids
      .map((id) => byId.get(id))
      .filter((t) => t !== undefined)
      .slice(0, q.limit)
      .map(toTrackSummary);
  }

  // ---------- query building ----------

  private validateRanges(q: SearchQueryDto): void {
    const currentYear = Number(jakartaDateKey().slice(0, 4));
    for (const year of [q.yearFrom, q.yearTo]) {
      if (year !== undefined && year > currentYear)
        throw new BadRequestException(
          `Years must be between 1900 and ${currentYear}`,
        );
    }
    if (
      q.yearFrom !== undefined &&
      q.yearTo !== undefined &&
      q.yearFrom > q.yearTo
    ) {
      throw new BadRequestException('yearFrom must not be after yearTo');
    }
    if (
      q.minDuration !== undefined &&
      q.maxDuration !== undefined &&
      q.minDuration > q.maxDuration
    ) {
      throw new BadRequestException(
        'minDuration must not be greater than maxDuration',
      );
    }
  }

  private contains(q?: string) {
    return q ? { contains: q, mode: 'insensitive' as const } : undefined;
  }

  /** Album conditions shared by track and album search, merged with the public visibility rule. */
  private albumFilters(q: SearchQueryDto): Prisma.AlbumWhereInput {
    return {
      ...publicAlbumWhere,
      genreId: q.genreId?.length ? { in: q.genreId } : undefined,
      type: q.albumType,
      releaseDate:
        q.yearFrom !== undefined || q.yearTo !== undefined
          ? {
              gte:
                q.yearFrom !== undefined
                  ? dateKeyToDate(`${q.yearFrom}-01-01`)
                  : undefined,
              lte:
                q.yearTo !== undefined
                  ? dateKeyToDate(`${q.yearTo}-12-31`)
                  : undefined,
            }
          : undefined,
    };
  }

  private trackWhere(q: SearchQueryDto): Prisma.TrackWhereInput {
    return {
      ...publicTrackWhere,
      album: this.albumFilters(q),
      title: this.contains(q.q),
      explicit: q.explicit,
      durationSec:
        q.minDuration !== undefined || q.maxDuration !== undefined
          ? { gte: q.minDuration, lte: q.maxDuration }
          : undefined,
    };
  }

  private albumWhere(q: SearchQueryDto): Prisma.AlbumWhereInput {
    return { ...this.albumFilters(q), title: this.contains(q.q) };
  }

  private artistWhere(q: SearchQueryDto): Prisma.ArtistProfileWhereInput {
    return { artistName: this.contains(q.q) };
  }

  private playlistWhere(q: SearchQueryDto): Prisma.PlaylistWhereInput {
    return { visibility: 'PUBLIC', title: this.contains(q.q) };
  }
}
