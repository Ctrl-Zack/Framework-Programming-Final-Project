import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AlbumType, Prisma } from '@prisma/client';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { paginate, Paginated, skipTake } from '../common/pagination/pagination';
import { dateKeyToDate } from '../common/utils/dates';
import { slugify } from '../common/utils/slugify';
import { uniqueSlug } from '../common/utils/unique-slug';
import { MediaService } from '../files/media.service';
import { QuotaService } from '../files/quota.service';
import { StorageService } from '../files/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AlbumDetail,
  albumDetailInclude,
  AlbumSummary,
  albumSummaryInclude,
  toAlbumDetail,
  toAlbumSummary,
} from './catalog.mapper';
import {
  CreateAlbumDto,
  MyAlbumsQueryDto,
  UpdateAlbumDto,
} from './dto/album.dto';
import { assertChangeAllowed, deleteModeFor } from './edit-rules';
import { safeOriginalName, UploadedFileLike } from './upload-utils';
import { isAlbumPublic, isPrivileged } from './visibility';

const DEFAULT_COLOR: Record<AlbumType, string> = {
  SINGLE: '#E4572E',
  EP: '#2E86AB',
  ALBUM: '#F2C14E',
};
const COVER_SIZE = 640;
const COVER_MIN_SIZE = 500;

@Injectable()
export class AlbumsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly media: MediaService,
    private readonly quota: QuotaService,
  ) {}

  // ---------- access helpers (also used by TracksService) ----------

  /** The album must exist, not be deleted, and belong to the caller: else 404 / 403. */
  async getOwnedAlbum(user: AuthUser, albumId: string) {
    const album = await this.prisma.album.findUnique({
      where: { id: albumId },
    });
    if (!album || album.deletedAt)
      throw new NotFoundException('Album not found');
    if (album.artistId !== user.artistId)
      throw new ForbiddenException('Not your album');
    return album;
  }

  /** AlbumDetail as `viewer` may see it; invisible albums are 404 so their existence is not leaked. */
  async getDetail(
    albumId: string,
    viewer: AuthUser | undefined,
  ): Promise<AlbumDetail> {
    const album = await this.prisma.album.findUnique({
      where: { id: albumId },
      include: albumDetailInclude,
    });
    if (!album || album.deletedAt)
      throw new NotFoundException('Album not found');
    const privileged = isPrivileged(viewer, album.artistId);
    if (!privileged && !isAlbumPublic(album))
      throw new NotFoundException('Album not found');

    const saved = viewer
      ? (await this.prisma.albumSave.count({
          where: { userId: viewer.id, albumId },
        })) > 0
      : null;
    return toAlbumDetail(album, { privileged }, saved);
  }

  // ---------- album CRUD ----------

  async create(user: AuthUser, dto: CreateAlbumDto): Promise<AlbumDetail> {
    const artistId = user.artistId!; // @Roles('ARTIST') guarantees a profile
    await this.assertGenreExists(dto.genreId);

    const album = await this.prisma.$transaction(async (tx) => {
      const created = await tx.album.create({
        data: {
          artistId,
          genreId: dto.genreId,
          title: dto.title,
          slug: await this.uniqueAlbumSlug(tx, artistId, dto.title),
          type: dto.type,
          releaseDate: dateKeyToDate(dto.releaseDate),
          description: dto.description || null,
          cassetteColor: dto.cassetteColor ?? DEFAULT_COLOR[dto.type],
          cassetteStyle: dto.cassetteStyle,
        },
      });
      await tx.releaseStatusLog.create({
        data: {
          albumId: created.id,
          actorId: user.id,
          fromStatus: null,
          toStatus: 'DRAFT',
        },
      });
      return created;
    });
    return this.getDetail(album.id, user);
  }

  async update(
    user: AuthUser,
    albumId: string,
    dto: UpdateAlbumDto,
  ): Promise<AlbumDetail> {
    const album = await this.getOwnedAlbum(user, albumId);
    const has = (key: keyof UpdateAlbumDto) => dto[key] !== undefined;

    if (
      has('title') ||
      has('description') ||
      has('cassetteColor') ||
      has('cassetteStyle')
    ) {
      assertChangeAllowed(album.status, 'metadata');
    }
    if (has('genreId') || has('type') || has('releaseDate'))
      assertChangeAllowed(album.status, 'structure');
    if (dto.genreId !== undefined) await this.assertGenreExists(dto.genreId);

    // The slug is set at creation and never changes, even when the title does.
    await this.prisma.album.update({
      where: { id: albumId },
      data: {
        title: dto.title,
        description:
          dto.description === undefined ? undefined : dto.description || null,
        cassetteColor: dto.cassetteColor,
        cassetteStyle: dto.cassetteStyle,
        genreId: dto.genreId,
        type: dto.type,
        releaseDate:
          dto.releaseDate === undefined
            ? undefined
            : dateKeyToDate(dto.releaseDate),
      },
    });
    return this.getDetail(albumId, user);
  }

  async remove(user: AuthUser, albumId: string): Promise<void> {
    const album = await this.getOwnedAlbum(user, albumId);
    if (deleteModeFor(album.status) === 'soft') {
      await this.prisma.album.update({
        where: { id: albumId },
        data: { deletedAt: new Date() },
      });
      return;
    }

    // Hard delete: the album row cascades to its tracks, but file assets are deleted explicitly.
    const files = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.album.findUniqueOrThrow({
        where: { id: albumId },
        select: { cover: true, tracks: { select: { audio: true } } },
      });
      const assets = [rows.cover, ...rows.tracks.map((t) => t.audio)].filter(
        (a) => a !== null,
      );
      await tx.album.delete({ where: { id: albumId } });
      await tx.fileAsset.deleteMany({
        where: { id: { in: assets.map((a) => a.id) } },
      });
      await this.quota.release(
        tx,
        album.artistId,
        assets.reduce((sum, a) => sum + a.sizeBytes, 0),
      );
      return assets;
    });

    // Disk files go only after the transaction committed.
    for (const file of files) await this.storage.remove(file.storedPath);
    await this.quota.afterChange(album.artistId);
  }

  async listMine(
    user: AuthUser,
    query: MyAlbumsQueryDto,
  ): Promise<Paginated<AlbumSummary>> {
    const where: Prisma.AlbumWhereInput = {
      artistId: user.artistId!,
      deletedAt: null,
      status: query.status,
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.album.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: albumSummaryInclude,
        ...skipTake(query),
      }),
      this.prisma.album.count({ where }),
    ]);
    return paginate(
      rows.map((a) => toAlbumSummary(a, { privileged: true })),
      total,
      query,
    );
  }

  // ---------- cover upload ----------

  async uploadCover(
    user: AuthUser,
    albumId: string,
    file: UploadedFileLike,
  ): Promise<AlbumDetail> {
    const album = await this.getOwnedAlbum(user, albumId);
    assertChangeAllowed(album.status, 'structure');

    const webp = await this.media.processImage(file.buffer, {
      size: COVER_SIZE,
      minSize: COVER_MIN_SIZE,
    });
    const old = album.coverId
      ? await this.prisma.fileAsset.findUnique({ where: { id: album.coverId } })
      : null;
    await this.quota.assertFits(
      album.artistId,
      webp.length - (old?.sizeBytes ?? 0),
    );

    await this.storage.writeThen('images', 'webp', webp, (storedPath) =>
      this.prisma.$transaction(async (tx) => {
        // Release the old cover first so a replacement only needs the difference in space.
        if (old) await this.quota.release(tx, album.artistId, old.sizeBytes);
        await this.quota.reserve(tx, album.artistId, webp.length);
        const asset = await tx.fileAsset.create({
          data: {
            ownerId: user.id,
            kind: 'COVER',
            originalName: safeOriginalName(file.originalname),
            storedPath,
            mimeType: 'image/webp',
            sizeBytes: webp.length,
          },
        });
        await tx.album.update({
          where: { id: albumId },
          data: { coverId: asset.id },
        });
        if (old) await tx.fileAsset.delete({ where: { id: old.id } });
      }),
    );

    if (old) await this.storage.remove(old.storedPath);
    await this.quota.afterChange(album.artistId);
    return this.getDetail(albumId, user);
  }

  // ---------- helpers ----------

  private async assertGenreExists(genreId: number): Promise<void> {
    if (!(await this.prisma.genre.findUnique({ where: { id: genreId } })))
      throw new BadRequestException('Unknown genre');
  }

  /** Slugs are unique per artist: "Blue Tape", then "blue-tape-2". */
  private async uniqueAlbumSlug(
    tx: Prisma.TransactionClient,
    artistId: string,
    title: string,
  ): Promise<string> {
    const base = slugify(title);
    const taken = await tx.album.findMany({
      where: { artistId, slug: { startsWith: base } },
      select: { slug: true },
    });
    return uniqueSlug(
      base,
      taken.map((a) => a.slug),
    );
  }
}
