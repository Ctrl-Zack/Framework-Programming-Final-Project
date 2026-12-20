import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Album, Prisma } from '@prisma/client';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { jakartaDateKey } from '../common/utils/dates';
import { MediaService } from '../files/media.service';
import { QuotaService } from '../files/quota.service';
import { StorageService } from '../files/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { AlbumsService } from './albums.service';
import {
  toTrackDetail,
  toTrackSummary,
  TrackDetail,
  trackInclude,
  TrackSummary,
} from './catalog.mapper';
import { CreateTrackDto, PEAK_COUNT, UpdateTrackDto } from './dto/track.dto';
import { assertChangeAllowed } from './edit-rules';
import { clampSyncedLyrics, parseLrc } from './lyrics-lrc';
import {
  safeOriginalName,
  titleFromFileName,
  UploadedFileLike,
} from './upload-utils';
import { isPrivileged, isTrackPublic } from './visibility';

@Injectable()
export class TracksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly media: MediaService,
    private readonly quota: QuotaService,
    private readonly albums: AlbumsService,
  ) {}

  // ---------- reads ----------

  async getDetail(
    trackId: string,
    viewer: AuthUser | undefined,
  ): Promise<TrackDetail> {
    const track = await this.prisma.track.findUnique({
      where: { id: trackId },
      include: trackInclude,
    });
    if (!track || track.album.deletedAt)
      throw new NotFoundException('Track not found');
    const privileged = isPrivileged(viewer, track.album.artistId);
    if (!privileged && !isTrackPublic(track, track.album))
      throw new NotFoundException('Track not found');
    return toTrackDetail(track, { privileged });
  }

  // ---------- uploads ----------

  async create(
    user: AuthUser,
    albumId: string,
    file: UploadedFileLike,
    dto: CreateTrackDto,
  ): Promise<TrackSummary> {
    const album = await this.albums.getOwnedAlbum(user, albumId);
    assertChangeAllowed(album.status, 'structure');
    return this.createFromFile(user, album, file, dto);
  }

  /**
   * Files are processed one at a time. If one fails, the tracks created before it stay
   * and the error is returned (documented in Swagger).
   */
  async createBulk(
    user: AuthUser,
    albumId: string,
    files: UploadedFileLike[],
    peaksList?: unknown[],
  ): Promise<TrackSummary[]> {
    const album = await this.albums.getOwnedAlbum(user, albumId);
    assertChangeAllowed(album.status, 'structure');
    const parsedPeaks = this.validatePeaksList(peaksList, files.length);
    const created: TrackSummary[] = [];
    for (const [i, file] of files.entries()) {
      created.push(
        await this.createFromFile(user, album, file, {
          title: titleFromFileName(file.originalname),
          peaks: parsedPeaks?.[i] ?? undefined,
        }),
      );
    }
    return created;
  }

  async replaceAudio(
    user: AuthUser,
    trackId: string,
    file: UploadedFileLike,
    peaks?: number[],
  ): Promise<TrackDetail> {
    const { track, album } = await this.getOwnedTrack(user, trackId);
    assertChangeAllowed(album.status, 'structure');

    const probe = await this.media.probeAudio(file.buffer);
    const size = file.buffer.length;
    const old = track.audioId
      ? await this.prisma.fileAsset.findUnique({ where: { id: track.audioId } })
      : null;
    await this.quota.assertFits(album.artistId, size - (old?.sizeBytes ?? 0));

    await this.storage.writeThen(
      'audio',
      probe.ext,
      file.buffer,
      (storedPath) =>
        this.prisma.$transaction(async (tx) => {
          if (old) await this.quota.release(tx, album.artistId, old.sizeBytes);
          await this.quota.reserve(tx, album.artistId, size);
          const asset = await tx.fileAsset.create({
            data: {
              ownerId: user.id,
              kind: 'AUDIO',
              originalName: safeOriginalName(file.originalname),
              storedPath,
              mimeType: probe.mime,
              sizeBytes: size,
            },
          });
          await tx.track.update({
            where: { id: trackId },
            data: {
              audioId: asset.id,
              durationSec: probe.durationSec,
              peaks: peaks ?? [],
              ...(track.syncedLyrics !== null && {
                syncedLyrics:
                  (clampSyncedLyrics(
                    track.syncedLyrics,
                    probe.durationSec,
                  ) as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
              }),
            },
          });
          if (old) await tx.fileAsset.delete({ where: { id: old.id } });
        }),
    );

    if (old) await this.storage.remove(old.storedPath);
    await this.quota.afterChange(album.artistId);
    return this.getDetail(trackId, user);
  }

  // ---------- edits ----------

  async update(
    user: AuthUser,
    trackId: string,
    dto: UpdateTrackDto,
  ): Promise<TrackDetail> {
    const { track, album } = await this.getOwnedTrack(user, trackId);
    if (dto.trackNumber !== undefined)
      assertChangeAllowed(album.status, 'structure');
    if (
      dto.title !== undefined ||
      dto.explicit !== undefined ||
      dto.lyrics !== undefined ||
      dto.syncedLyricsLrc !== undefined ||
      dto.featuredArtistIds !== undefined
    ) {
      assertChangeAllowed(album.status, 'trackEdit');
    }
    if (dto.featuredArtistIds)
      await this.assertValidFeatured(dto.featuredArtistIds, album.artistId);

    const syncedLyrics =
      dto.syncedLyricsLrc === undefined
        ? undefined
        : dto.syncedLyricsLrc === ''
          ? Prisma.JsonNull
          : (parseLrc(
              dto.syncedLyricsLrc,
              track.durationSec,
            ) as unknown as Prisma.InputJsonValue);

    // A track number already used on the album fails the unique index -> 409 via the exception filter.
    await this.prisma.$transaction(async (tx) => {
      await tx.track.update({
        where: { id: trackId },
        data: {
          title: dto.title,
          explicit: dto.explicit,
          lyrics: dto.lyrics === undefined ? undefined : dto.lyrics || null,
          syncedLyrics,
          trackNumber: dto.trackNumber,
        },
      });
      if (dto.featuredArtistIds) {
        await tx.trackArtist.deleteMany({ where: { trackId } });
        await tx.trackArtist.createMany({
          data: dto.featuredArtistIds.map((artistId) => ({
            trackId,
            artistId,
          })),
        });
      }
    });
    return this.getDetail(trackId, user);
  }

  async setHidden(
    user: AuthUser,
    trackId: string,
    hidden: boolean,
  ): Promise<TrackDetail> {
    const { album } = await this.getOwnedTrack(user, trackId);
    assertChangeAllowed(album.status, 'trackEdit');
    await this.prisma.track.update({
      where: { id: trackId },
      data: { hidden },
    });
    return this.getDetail(trackId, user);
  }

  async remove(user: AuthUser, trackId: string): Promise<void> {
    const { track, album } = await this.getOwnedTrack(user, trackId);
    assertChangeAllowed(album.status, 'structure');

    // Remaining track numbers keep their gaps (e.g. 1, 3); new tracks still get max + 1.
    const audio = await this.prisma.$transaction(async (tx) => {
      const asset = track.audioId
        ? await tx.fileAsset.findUnique({ where: { id: track.audioId } })
        : null;
      await tx.track.delete({ where: { id: trackId } });
      if (asset) {
        await tx.fileAsset.delete({ where: { id: asset.id } });
        await this.quota.release(tx, album.artistId, asset.sizeBytes);
      }
      return asset;
    });

    if (audio) await this.storage.remove(audio.storedPath);
    await this.quota.afterChange(album.artistId);
  }

  // ---------- helpers ----------

  /** Probe -> quota pre-check -> write -> transaction (quota, asset, code, number, track) -> on error remove file. */
  private async createFromFile(
    user: AuthUser,
    album: Album,
    file: UploadedFileLike,
    dto: CreateTrackDto,
  ): Promise<TrackSummary> {
    const probe = await this.media.probeAudio(file.buffer);
    // Validate LRC before writing audio or reserving quota so bad input leaves no side effects.
    const syncedLyrics = dto.syncedLyricsLrc
      ? (parseLrc(
          dto.syncedLyricsLrc,
          probe.durationSec,
        ) as unknown as Prisma.InputJsonValue)
      : undefined;
    const size = file.buffer.length;
    await this.quota.assertFits(album.artistId, size);

    const track = await this.storage.writeThen(
      'audio',
      probe.ext,
      file.buffer,
      (storedPath) =>
        this.prisma.$transaction(async (tx) => {
          await this.quota.reserve(tx, album.artistId, size);
          const asset = await tx.fileAsset.create({
            data: {
              ownerId: user.id,
              kind: 'AUDIO',
              originalName: safeOriginalName(file.originalname),
              storedPath,
              mimeType: probe.mime,
              sizeBytes: size,
            },
          });
          const { _max } = await tx.track.aggregate({
            where: { albumId: album.id },
            _max: { trackNumber: true },
          });
          return tx.track.create({
            data: {
              albumId: album.id,
              code: await this.nextCatalogueCode(tx),
              title: dto.title,
              trackNumber: (_max.trackNumber ?? 0) + 1,
              durationSec: probe.durationSec,
              explicit: dto.explicit ?? false,
              lyrics: dto.lyrics || null,
              syncedLyrics,
              peaks: dto.peaks ?? [],
              audioId: asset.id,
            },
            include: trackInclude,
          });
        }),
    );

    await this.quota.afterChange(album.artistId);
    return toTrackSummary(track);
  }

  /** `RTM-<year>-<6 digits>`; the counter row is locked by the upsert, so codes never repeat (plan 2.11). */
  private async nextCatalogueCode(
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const year = Number(jakartaDateKey().slice(0, 4));
    const [{ value }] = await tx.$queryRaw<{ value: number }[]>`
      INSERT INTO "CodeCounter" ("year", "value") VALUES (${year}, 1)
      ON CONFLICT ("year") DO UPDATE SET "value" = "CodeCounter"."value" + 1
      RETURNING "value"`;
    return `RTM-${year}-${String(value).padStart(6, '0')}`;
  }

  /** The track must exist, its album not be deleted, and belong to the caller: else 404 / 403. */
  private async getOwnedTrack(user: AuthUser, trackId: string) {
    const track = await this.prisma.track.findUnique({
      where: { id: trackId },
      include: { album: true },
    });
    if (!track || track.album.deletedAt)
      throw new NotFoundException('Track not found');
    if (track.album.artistId !== user.artistId)
      throw new ForbiddenException('Not your track');
    return { track, album: track.album };
  }

  private validatePeaksList(
    peaksList: unknown[] | undefined,
    fileCount: number,
  ): (number[] | null)[] | undefined {
    if (peaksList === undefined) return undefined;
    if (peaksList.length !== fileCount) {
      throw new BadRequestException(
        `peaksList must have ${fileCount} entries to match uploaded files`,
      );
    }
    return peaksList.map((entry, idx) => {
      if (entry === null) return null;
      if (
        !Array.isArray(entry) ||
        entry.length !== PEAK_COUNT ||
        !entry.every(
          (v): v is number =>
            typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100,
        )
      ) {
        throw new BadRequestException(
          `peaksList[${idx}] must be null or ${PEAK_COUNT} integers from 0 to 100`,
        );
      }
      return entry;
    });
  }

  private async assertValidFeatured(
    ids: string[],
    ownArtistId: string,
  ): Promise<void> {
    if (ids.includes(ownArtistId))
      throw new BadRequestException(
        'The album artist cannot be a featured artist',
      );
    const found = await this.prisma.artistProfile.count({
      where: { id: { in: ids } },
    });
    if (found !== ids.length)
      throw new BadRequestException('Unknown featured artist');
  }
}
