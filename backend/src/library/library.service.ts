import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import {
  paginate,
  Paginated,
  PaginationQueryDto,
  skipTake,
} from '../common/pagination/pagination';
import { addDays, jakartaDayStartUtc } from '../common/utils/dates';
import { PrismaService } from '../prisma/prisma.service';
import { HistoryQueryDto } from './dto/library.dto';
import {
  historyInclude,
  HistoryItem,
  toHistoryItem,
  TopStats,
} from './library.mapper';

const TOP_DAYS = 30;
const TOP_TAKE = 5;

/**
 * Likes, saves and follows are idempotent: PUT upserts, DELETE removes if present, both 204.
 * Lists show only items that are publicly visible now; the rows stay, so an item reappears
 * if it is published again (ADR-043). History keeps every play.
 */
@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- likes ----------

  async likeTrack(user: AuthUser, trackId: string): Promise<void> {
    const track = await this.prisma.track.findFirst({
      where: { ...publicTrackWhere, id: trackId },
      select: { id: true },
    });
    if (!track) throw new NotFoundException('Track not found');
    await this.prisma.trackLike.upsert({
      where: { userId_trackId: { userId: user.id, trackId } },
      create: { userId: user.id, trackId },
      update: {},
    });
  }

  async unlikeTrack(user: AuthUser, trackId: string): Promise<void> {
    await this.prisma.trackLike.deleteMany({
      where: { userId: user.id, trackId },
    });
  }

  async likedTracks(
    user: AuthUser,
    q: PaginationQueryDto,
  ): Promise<Paginated<TrackSummary>> {
    const where: Prisma.TrackLikeWhereInput = {
      userId: user.id,
      track: publicTrackWhere,
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.trackLike.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { trackId: 'asc' }],
        include: { track: { include: trackInclude } },
        ...skipTake(q),
      }),
      this.prisma.trackLike.count({ where }),
    ]);
    return paginate(
      rows.map((r) => toTrackSummary(r.track)),
      total,
      q,
    );
  }

  /** Which of the given track ids the user has liked (for heart icons in lists). */
  async likedCheck(
    user: AuthUser,
    ids: string[],
  ): Promise<{ likedIds: string[] }> {
    const rows = await this.prisma.trackLike.findMany({
      where: { userId: user.id, trackId: { in: ids } },
      select: { trackId: true },
    });
    const liked = new Set(rows.map((r) => r.trackId));
    return {
      likedIds: ids.filter((id, i) => liked.has(id) && ids.indexOf(id) === i),
    };
  }

  // ---------- saved albums ----------

  async saveAlbum(user: AuthUser, albumId: string): Promise<void> {
    const album = await this.prisma.album.findFirst({
      where: { ...publicAlbumWhere, id: albumId },
      select: { id: true },
    });
    if (!album) throw new NotFoundException('Album not found');
    await this.prisma.albumSave.upsert({
      where: { userId_albumId: { userId: user.id, albumId } },
      create: { userId: user.id, albumId },
      update: {},
    });
  }

  async unsaveAlbum(user: AuthUser, albumId: string): Promise<void> {
    await this.prisma.albumSave.deleteMany({
      where: { userId: user.id, albumId },
    });
  }

  async savedAlbums(
    user: AuthUser,
    q: PaginationQueryDto,
  ): Promise<Paginated<AlbumSummary>> {
    const where: Prisma.AlbumSaveWhereInput = {
      userId: user.id,
      album: publicAlbumWhere,
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.albumSave.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { albumId: 'asc' }],
        include: { album: { include: albumSummaryInclude } },
        ...skipTake(q),
      }),
      this.prisma.albumSave.count({ where }),
    ]);
    return paginate(
      rows.map((r) => toAlbumSummary(r.album, { privileged: false })),
      total,
      q,
    );
  }

  // ---------- follows ----------

  async follow(user: AuthUser, artistId: string): Promise<void> {
    const artist = await this.prisma.artistProfile.findUnique({
      where: { id: artistId },
      select: { id: true },
    });
    if (!artist) throw new NotFoundException('Artist not found');
    if (user.artistId === artistId)
      throw new ConflictException('You cannot follow yourself');
    await this.prisma.follow.upsert({
      where: { userId_artistId: { userId: user.id, artistId } },
      create: { userId: user.id, artistId },
      update: {},
    });
  }

  async unfollow(user: AuthUser, artistId: string): Promise<void> {
    await this.prisma.follow.deleteMany({
      where: { userId: user.id, artistId },
    });
  }

  async following(
    user: AuthUser,
    q: PaginationQueryDto,
  ): Promise<Paginated<ArtistSummary>> {
    const where: Prisma.FollowWhereInput = { userId: user.id };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.follow.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { artistId: 'asc' }],
        include: { artist: { include: artistSummaryInclude } },
        ...skipTake(q),
      }),
      this.prisma.follow.count({ where }),
    ]);
    return paginate(
      rows.map((r) => toArtistSummary(r.artist)),
      total,
      q,
    );
  }

  // ---------- history and top stats ----------

  /** Every play of this user, newest first; `from`/`to` are inclusive Jakarta days. */
  async history(
    user: AuthUser,
    q: HistoryQueryDto,
  ): Promise<Paginated<HistoryItem>> {
    if (q.from && q.to && q.from > q.to)
      throw new BadRequestException('from must not be after to');
    const where: Prisma.PlayWhereInput = {
      userId: user.id,
      playedAt: {
        gte: q.from ? jakartaDayStartUtc(q.from) : undefined,
        lt: q.to ? jakartaDayStartUtc(addDays(q.to, 1)) : undefined,
      },
      track:
        q.genreId !== undefined ? { album: { genreId: q.genreId } } : undefined,
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.play.findMany({
        where,
        orderBy: [{ playedAt: 'desc' }, { id: 'asc' }],
        include: historyInclude,
        ...skipTake(q),
      }),
      this.prisma.play.count({ where }),
    ]);
    return paginate(rows.map(toHistoryItem), total, q);
  }

  /** Top 5 tracks and artists by this user's plays in the last 30 days (publicly visible tracks only). */
  async topStats(user: AuthUser): Promise<TopStats> {
    const since = new Date(Date.now() - TOP_DAYS * 24 * 60 * 60 * 1000);
    const groups = await this.prisma.play.groupBy({
      by: ['trackId'],
      where: {
        userId: user.id,
        playedAt: { gte: since },
        track: publicTrackWhere,
      },
      _count: { _all: true },
    });
    const playsByTrack = new Map(groups.map((g) => [g.trackId, g._count._all]));
    const tracks = await this.prisma.track.findMany({
      where: { id: { in: [...playsByTrack.keys()] } },
      include: trackInclude,
    });

    // Ties broken by title, then id, so the order is stable.
    const rankedTracks = tracks
      .map((t) => ({ t, plays: playsByTrack.get(t.id) ?? 0 }))
      .sort(
        (a, b) =>
          b.plays - a.plays ||
          a.t.title.localeCompare(b.t.title) ||
          a.t.id.localeCompare(b.t.id),
      );

    // Artists: the same plays summed per album artist.
    const playsByArtist = new Map<string, number>();
    for (const { t, plays } of rankedTracks) {
      playsByArtist.set(
        t.album.artistId,
        (playsByArtist.get(t.album.artistId) ?? 0) + plays,
      );
    }
    const artists = await this.prisma.artistProfile.findMany({
      where: { id: { in: [...playsByArtist.keys()] } },
      include: artistSummaryInclude,
    });
    const rankedArtists = artists
      .map((a) => ({ a, plays: playsByArtist.get(a.id) ?? 0 }))
      .sort(
        (x, y) =>
          y.plays - x.plays || x.a.artistName.localeCompare(y.a.artistName),
      );

    return {
      tracks: rankedTracks
        .slice(0, TOP_TAKE)
        .map(({ t, plays }) => ({ track: toTrackSummary(t), plays })),
      artists: rankedArtists
        .slice(0, TOP_TAKE)
        .map(({ a, plays }) => ({ artist: toArtistSummary(a), plays })),
    };
  }
}
