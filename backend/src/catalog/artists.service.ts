import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  albumSummaryInclude,
  ArtistDetail,
  artistSummaryInclude,
  Genre,
  toAlbumSummary,
  toArtistDetail,
  toGenre,
  toTrackSummary,
  trackInclude,
} from './catalog.mapper';
import { publicAlbumWhere, publicTrackWhere } from './visibility';

const TOP_TRACKS = 5;

@Injectable()
export class ArtistsService {
  constructor(private readonly prisma: PrismaService) {}

  async genres(): Promise<Genre[]> {
    return (await this.prisma.genre.findMany({ orderBy: { id: 'asc' } })).map(
      toGenre,
    );
  }

  /** Public artist page: only published content, even for the artist themselves. */
  async bySlug(
    slug: string,
    viewer: AuthUser | undefined,
  ): Promise<ArtistDetail> {
    const artist = await this.prisma.artistProfile.findUnique({
      where: { slug },
      include: artistSummaryInclude,
    });
    if (!artist) throw new NotFoundException('Artist not found');

    const [albums, topTracks, following] = await Promise.all([
      this.prisma.album.findMany({
        where: { ...publicAlbumWhere, artistId: artist.id },
        orderBy: [{ releaseDate: 'desc' }, { createdAt: 'desc' }],
        include: albumSummaryInclude,
      }),
      this.prisma.track.findMany({
        where: {
          ...publicTrackWhere,
          album: { ...publicAlbumWhere, artistId: artist.id },
        },
        orderBy: [{ playCount: 'desc' }, { createdAt: 'asc' }],
        take: TOP_TRACKS,
        include: trackInclude,
      }),
      viewer
        ? this.prisma.follow
            .count({ where: { userId: viewer.id, artistId: artist.id } })
            .then((n) => n > 0)
        : null,
    ]);

    return toArtistDetail(artist, {
      following,
      albums: albums.map((a) => toAlbumSummary(a, { privileged: false })),
      topTracks: topTracks.map(toTrackSummary),
    });
  }
}
