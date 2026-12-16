import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Album, Prisma, ReleaseStatus } from '@prisma/client';
import { AlbumsService } from '../catalog/albums.service';
import {
  AlbumDetail,
  AlbumSummary,
  albumSummaryInclude,
  toAlbumSummary,
} from '../catalog/catalog.mapper';
import {
  EVENTS,
  ReleasePublishedEvent,
  ReleaseStatusChangedEvent,
  ReleaseSubmittedEvent,
} from '../common/events';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { paginate, Paginated, skipTake } from '../common/pagination/pagination';
import {
  addDays,
  dateKeyToDate,
  jakartaDateKey,
  jakartaDayStartUtc,
} from '../common/utils/dates';
import { PrismaService } from '../prisma/prisma.service';
import { toUserRef, UserRef } from '../users/users.mapper';
import { ReviewQueueQueryDto } from './dto/release.dto';
import { assertTransition, ReleaseActor } from './release-rules';

export type StatusLogEntry = {
  id: string;
  from: ReleaseStatus | null;
  to: ReleaseStatus;
  reason: string | null;
  actor: UserRef | null;
  createdAt: string;
};

type Change = {
  to: ReleaseStatus;
  actor: ReleaseActor;
  actorId: string;
  reason?: string;
  data?: Prisma.AlbumUpdateInput;
};

@Injectable()
export class ReleasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly albums: AlbumsService,
    private readonly events: EventEmitter2,
  ) {}

  // ---------- owner actions ----------

  /** `confirmRights` is validated as `true` by the DTO; it is stored as `rightsConfirmedAt`. */
  async submit(
    user: AuthUser,
    albumId: string,
    confirmRights: true,
  ): Promise<AlbumDetail> {
    const album = await this.albums.getOwnedAlbum(user, albumId);
    assertTransition(album.status, 'PENDING_REVIEW', 'OWNER');
    if (!user.emailVerified) throw new ForbiddenException('Email not verified');

    const problems = await this.submitProblems(album);
    if (problems.length)
      throw new UnprocessableEntityException({ message: problems });

    const now = new Date();
    await this.transition(album, {
      to: 'PENDING_REVIEW',
      actor: 'OWNER',
      actorId: user.id,
      data: { rightsConfirmedAt: confirmRights ? now : null, submittedAt: now },
    });
    const payload: ReleaseSubmittedEvent = { albumId };
    await this.events.emitAsync(EVENTS.releaseSubmitted, payload);
    return this.albums.getDetail(albumId, user);
  }

  async reopen(user: AuthUser, albumId: string): Promise<AlbumDetail> {
    const album = await this.albums.getOwnedAlbum(user, albumId);
    await this.transition(album, {
      to: 'DRAFT',
      actor: 'OWNER',
      actorId: user.id,
    });
    return this.albums.getDetail(albumId, user);
  }

  async unpublish(user: AuthUser, albumId: string): Promise<AlbumDetail> {
    const album = await this.albums.getOwnedAlbum(user, albumId);
    await this.transition(album, {
      to: 'TAKEN_DOWN',
      actor: 'OWNER',
      actorId: user.id,
    });
    return this.albums.getDetail(albumId, user);
  }

  /** Owner or admin; oldest first. */
  async statusLog(user: AuthUser, albumId: string): Promise<StatusLogEntry[]> {
    const album = await this.prisma.album.findUnique({
      where: { id: albumId },
    });
    if (!album || album.deletedAt)
      throw new NotFoundException('Album not found');
    if (user.role !== 'ADMIN' && album.artistId !== user.artistId)
      throw new ForbiddenException('Not your album');

    const rows = await this.prisma.releaseStatusLog.findMany({
      where: { albumId },
      orderBy: { createdAt: 'asc' },
      include: { actor: { include: { avatar: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      from: r.fromStatus,
      to: r.toStatus,
      reason: r.reason,
      actor: r.actor ? toUserRef(r.actor) : null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  // ---------- admin actions ----------

  async reviewQueue(
    query: ReviewQueueQueryDto,
  ): Promise<Paginated<AlbumSummary>> {
    const submittedAt: Prisma.DateTimeNullableFilter = {};
    if (query.from) submittedAt.gte = jakartaDayStartUtc(query.from);
    if (query.to) submittedAt.lt = jakartaDayStartUtc(addDays(query.to, 1)); // whole `to` day included

    const where: Prisma.AlbumWhereInput = {
      status: query.status,
      deletedAt: null,
      genreId: query.genreId,
      ...((query.from || query.to) && { submittedAt }),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.album.findMany({
        where,
        orderBy: [
          { submittedAt: { sort: 'asc', nulls: 'last' } },
          { createdAt: 'asc' },
        ],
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

  /** A release date today or earlier publishes now; a future date waits for the 00:00 job. */
  async approve(admin: AuthUser, albumId: string): Promise<AlbumDetail> {
    const album = await this.getAlbumForAdmin(albumId);
    const publishNow = album.releaseDate <= this.todayDate();
    await this.transition(album, {
      to: 'PUBLISHED',
      actor: 'ADMIN',
      actorId: admin.id,
      data: { publishedAt: publishNow ? new Date() : null },
    });
    if (publishNow) await this.emitPublished(albumId);
    return this.albums.getDetail(albumId, admin);
  }

  async reject(
    admin: AuthUser,
    albumId: string,
    reason: string,
  ): Promise<AlbumDetail> {
    const album = await this.getAlbumForAdmin(albumId);
    await this.transition(album, {
      to: 'REJECTED',
      actor: 'ADMIN',
      actorId: admin.id,
      reason,
    });
    return this.albums.getDetail(albumId, admin);
  }

  async takedown(
    admin: AuthUser,
    albumId: string,
    reason: string,
  ): Promise<AlbumDetail> {
    const album = await this.getAlbumForAdmin(albumId);
    await this.transition(album, {
      to: 'TAKEN_DOWN',
      actor: 'ADMIN',
      actorId: admin.id,
      reason,
    });
    return this.albums.getDetail(albumId, admin);
  }

  // ---------- used by ReleasePublisherJob ----------

  /** Publishes approved albums whose release date has arrived. Returns how many were published. */
  async publishDue(now: Date = new Date()): Promise<number> {
    const due = await this.prisma.album.findMany({
      where: {
        status: 'PUBLISHED',
        publishedAt: null,
        deletedAt: null,
        releaseDate: { lte: this.todayDate(now) },
      },
      select: { id: true },
    });
    let published = 0;
    for (const { id } of due) {
      // Conditional update: a parallel run cannot publish (and notify) the same album twice.
      const { count } = await this.prisma.album.updateMany({
        where: { id, publishedAt: null },
        data: { publishedAt: now },
      });
      if (count === 1) {
        published++;
        await this.emitPublished(id);
      }
    }
    return published;
  }

  // ---------- helpers ----------

  /**
   * The single place where a release changes status: checks the state machine, updates the
   * album only if its status is still `from` (so parallel requests cannot both succeed),
   * writes the status log, then emits `release.status_changed` after the commit.
   */
  private async transition(album: Album, change: Change): Promise<void> {
    const from = album.status;
    assertTransition(from, change.to, change.actor);

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.album.updateMany({
        where: { id: album.id, status: from, deletedAt: null },
        data: { status: change.to },
      });
      if (count === 0) {
        // Another request changed the status after we read it.
        const current = await tx.album.findUnique({
          where: { id: album.id },
          select: { status: true },
        });
        throw new ConflictException(
          `Cannot move album from ${current?.status ?? from} to ${change.to}`,
        );
      }
      if (change.data)
        await tx.album.update({ where: { id: album.id }, data: change.data });
      await tx.releaseStatusLog.create({
        data: {
          albumId: album.id,
          actorId: change.actorId,
          fromStatus: from,
          toStatus: change.to,
          reason: change.reason ?? null,
        },
      });
    });

    const payload: ReleaseStatusChangedEvent = {
      albumId: album.id,
      from,
      to: change.to,
      reason: change.reason ?? null,
      actorId: change.actorId,
    };
    await this.events.emitAsync(EVENTS.releaseStatusChanged, payload);
  }

  private async submitProblems(album: Album): Promise<string[]> {
    const tracks = await this.prisma.track.findMany({
      where: { albumId: album.id },
      orderBy: { trackNumber: 'asc' },
      select: { title: true, audioId: true },
    });
    const problems: string[] = [];
    if (!album.coverId) problems.push('Cover image is missing');
    if (tracks.length === 0) problems.push('Album has no tracks');
    for (const t of tracks)
      if (!t.audioId) problems.push(`Track "${t.title}" has no audio`);
    return problems;
  }

  private async getAlbumForAdmin(albumId: string): Promise<Album> {
    const album = await this.prisma.album.findUnique({
      where: { id: albumId },
    });
    if (!album || album.deletedAt)
      throw new NotFoundException('Album not found');
    return album;
  }

  private todayDate(now: Date = new Date()): Date {
    return dateKeyToDate(jakartaDateKey(now)); // releaseDate is a @db.Date (Jakarta calendar day)
  }

  private async emitPublished(albumId: string): Promise<void> {
    const payload: ReleasePublishedEvent = { albumId };
    await this.events.emitAsync(EVENTS.releasePublished, payload);
  }
}
