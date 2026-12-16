import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CollabRole, Playlist, Prisma, Visibility } from '@prisma/client';
import { UploadedFileLike, safeOriginalName } from '../catalog/upload-utils';
import { publicTrackWhere } from '../catalog/visibility';
import { EVENTS, PlaylistInvitedEvent } from '../common/events';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { paginate, Paginated, skipTake } from '../common/pagination/pagination';
import { MediaService } from '../files/media.service';
import { StorageService } from '../files/storage.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePlaylistDto,
  MyPlaylistsQueryDto,
  UpdatePlaylistDto,
} from './dto/playlist.dto';
import {
  Collaborator,
  collaboratorInclude,
  Invite,
  PlaylistDetail,
  playlistDetailInclude,
  PlaylistRole,
  PlaylistSummary,
  playlistSummaryInclude,
  toCollaborator,
  toInvite,
  toPlaylistDetail,
  toPlaylistSummary,
} from './playlists.mapper';

const MAX_ENTRIES = 500;
const MAX_COLLABORATORS = 20; // pending + accepted (ADR-042)
const COVER_SIZE = 640;

type Access = { playlist: Playlist; myRole: PlaylistRole | null };

@Injectable()
export class PlaylistsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
    private readonly storage: StorageService,
    private readonly events: EventEmitter2,
  ) {}

  // ---------- access ----------

  /**
   * The caller's role: OWNER, or the role of an ACCEPTED collaborator row; pending invitees get null.
   * Readable with a role or when the playlist is PUBLIC/UNLISTED; otherwise 404 (not 403), so private
   * playlists do not reveal that they exist.
   */
  async getAccess(
    playlistId: string,
    user: AuthUser | undefined,
  ): Promise<Access> {
    const playlist = await this.prisma.playlist.findUnique({
      where: { id: playlistId },
    });
    if (!playlist) throw new NotFoundException('Playlist not found');

    let myRole: PlaylistRole | null = null;
    if (user && playlist.ownerId === user.id) myRole = 'OWNER';
    else if (user) {
      const collab = await this.prisma.playlistCollaborator.findUnique({
        where: { playlistId_userId: { playlistId, userId: user.id } },
      });
      if (collab?.status === 'ACCEPTED') myRole = collab.role;
    }
    if (!myRole && playlist.visibility === 'PRIVATE')
      throw new NotFoundException('Playlist not found');
    return { playlist, myRole };
  }

  private requireOwner(access: Access): void {
    if (access.myRole !== 'OWNER')
      throw new ForbiddenException('Only the owner can do this');
  }

  private requireEditor(access: Access): void {
    if (access.myRole !== 'OWNER' && access.myRole !== 'EDITOR') {
      throw new ForbiddenException(
        'Only the owner or an editor can change the tracks',
      );
    }
  }

  private async detail(
    playlistId: string,
    myRole: PlaylistRole | null,
  ): Promise<PlaylistDetail> {
    const p = await this.prisma.playlist.findUniqueOrThrow({
      where: { id: playlistId },
      include: playlistDetailInclude,
    });
    return toPlaylistDetail(p, myRole);
  }

  /** Unverified users may keep playlists private or unlisted, but not make them public. */
  private assertMayPublish(
    user: AuthUser,
    visibility: Visibility | undefined,
  ): void {
    if (visibility === 'PUBLIC' && !user.emailVerified) {
      throw new ForbiddenException('Verify your email to publish playlists');
    }
  }

  // ---------- playlist CRUD ----------

  async create(
    user: AuthUser,
    dto: CreatePlaylistDto,
  ): Promise<PlaylistDetail> {
    this.assertMayPublish(user, dto.visibility);
    const playlist = await this.prisma.playlist.create({
      data: {
        ownerId: user.id,
        title: dto.title,
        description: dto.description ?? null,
        visibility: dto.visibility, // undefined -> schema default PRIVATE
        cassetteColor: dto.cassetteColor,
        allowDuplicates: dto.allowDuplicates,
      },
    });
    return this.detail(playlist.id, 'OWNER');
  }

  async get(
    playlistId: string,
    user: AuthUser | undefined,
  ): Promise<PlaylistDetail> {
    const { myRole } = await this.getAccess(playlistId, user);
    return this.detail(playlistId, myRole);
  }

  async update(
    user: AuthUser,
    playlistId: string,
    dto: UpdatePlaylistDto,
  ): Promise<PlaylistDetail> {
    this.requireOwner(await this.getAccess(playlistId, user));
    this.assertMayPublish(user, dto.visibility);
    await this.prisma.playlist.update({
      where: { id: playlistId },
      // Fields not sent are undefined and leave the column unchanged; description may be cleared with "".
      data: {
        title: dto.title,
        description:
          dto.description === undefined ? undefined : dto.description || null,
        visibility: dto.visibility,
        cassetteColor: dto.cassetteColor,
        allowDuplicates: dto.allowDuplicates,
      },
    });
    return this.detail(playlistId, 'OWNER');
  }

  /** Entries and collaborator rows cascade; the cover asset and its file are removed explicitly. */
  async remove(user: AuthUser, playlistId: string): Promise<void> {
    const access = await this.getAccess(playlistId, user);
    this.requireOwner(access);
    const cover = access.playlist.coverId
      ? await this.prisma.fileAsset.findUnique({
          where: { id: access.playlist.coverId },
        })
      : null;
    await this.prisma.$transaction(async (tx) => {
      await tx.playlist.delete({ where: { id: playlistId } });
      if (cover) await tx.fileAsset.delete({ where: { id: cover.id } });
    });
    if (cover) await this.storage.remove(cover.storedPath);
  }

  /** 640x640 WebP; playlist covers do not count towards any storage quota. */
  async uploadCover(
    user: AuthUser,
    playlistId: string,
    file: UploadedFileLike,
  ): Promise<PlaylistDetail> {
    const access = await this.getAccess(playlistId, user);
    this.requireOwner(access);
    const webp = await this.media.processImage(file.buffer, {
      size: COVER_SIZE,
    });
    const old = access.playlist.coverId
      ? await this.prisma.fileAsset.findUnique({
          where: { id: access.playlist.coverId },
        })
      : null;

    await this.storage.writeThen('images', 'webp', webp, (storedPath) =>
      this.prisma.$transaction(async (tx) => {
        const asset = await tx.fileAsset.create({
          data: {
            ownerId: user.id,
            kind: 'PLAYLIST_COVER',
            originalName: safeOriginalName(file.originalname),
            storedPath,
            mimeType: 'image/webp',
            sizeBytes: webp.length,
          },
        });
        await tx.playlist.update({
          where: { id: playlistId },
          data: { coverId: asset.id },
        });
        if (old) await tx.fileAsset.delete({ where: { id: old.id } });
      }),
    );
    if (old) await this.storage.remove(old.storedPath);
    return this.detail(playlistId, 'OWNER');
  }

  /** Owned playlists plus those where I am an ACCEPTED collaborator, most recently changed first. */
  async listMine(
    user: AuthUser,
    q: MyPlaylistsQueryDto,
  ): Promise<Paginated<PlaylistSummary>> {
    const owned: Prisma.PlaylistWhereInput = { ownerId: user.id };
    const shared: Prisma.PlaylistWhereInput = {
      collaborators: { some: { userId: user.id, status: 'ACCEPTED' } },
    };
    const where =
      q.scope === 'owned'
        ? owned
        : q.scope === 'shared'
          ? shared
          : { OR: [owned, shared] };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.playlist.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        include: playlistSummaryInclude,
        ...skipTake(q),
      }),
      this.prisma.playlist.count({ where }),
    ]);
    return paginate(rows.map(toPlaylistSummary), total, q);
  }

  // ---------- entries ----------

  async addTrack(
    user: AuthUser,
    playlistId: string,
    trackId: string,
  ): Promise<PlaylistDetail> {
    const access = await this.getAccess(playlistId, user);
    this.requireEditor(access);
    const track = await this.prisma.track.findFirst({
      where: { ...publicTrackWhere, id: trackId },
    });
    if (!track) throw new NotFoundException('Track not found');

    await this.prisma.$transaction(async (tx) => {
      const count = await tx.playlistTrack.count({ where: { playlistId } });
      if (count >= MAX_ENTRIES)
        throw new UnprocessableEntityException(
          `A playlist holds at most ${MAX_ENTRIES} tracks`,
        );
      if (!access.playlist.allowDuplicates) {
        const already = await tx.playlistTrack.count({
          where: { playlistId, trackId },
        });
        if (already)
          throw new ConflictException('Track is already in this playlist');
      }
      await tx.playlistTrack.create({
        data: { playlistId, trackId, addedById: user.id, position: count },
      });
      await this.touch(tx, playlistId);
    });
    return this.detail(playlistId, access.myRole);
  }

  async removeEntry(
    user: AuthUser,
    playlistId: string,
    entryId: string,
  ): Promise<PlaylistDetail> {
    const access = await this.getAccess(playlistId, user);
    this.requireEditor(access);
    const entry = await this.prisma.playlistTrack.findFirst({
      where: { id: entryId, playlistId },
    });
    if (!entry) throw new NotFoundException('Entry not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.playlistTrack.delete({ where: { id: entryId } });
      const rest = await tx.playlistTrack.findMany({
        where: { playlistId },
        orderBy: { position: 'asc' },
        select: { id: true },
      });
      await this.writePositions(
        tx,
        rest.map((e) => e.id),
      );
      await this.touch(tx, playlistId);
    });
    return this.detail(playlistId, access.myRole);
  }

  /** `entryIds` must be exactly the current entries (same set, no duplicates); positions become 0..n-1. */
  async reorder(
    user: AuthUser,
    playlistId: string,
    entryIds: string[],
  ): Promise<PlaylistDetail> {
    const access = await this.getAccess(playlistId, user);
    this.requireEditor(access);
    const current = await this.prisma.playlistTrack.findMany({
      where: { playlistId },
      select: { id: true },
    });
    const currentIds = new Set(current.map((e) => e.id));
    const sameSet =
      entryIds.length === current.length &&
      new Set(entryIds).size === entryIds.length &&
      entryIds.every((id) => currentIds.has(id));
    if (!sameSet)
      throw new BadRequestException(
        'entryIds must list every entry of the playlist exactly once',
      );

    await this.prisma.$transaction(async (tx) => {
      await this.writePositions(tx, entryIds);
      await this.touch(tx, playlistId);
    });
    return this.detail(playlistId, access.myRole);
  }

  /** Positions are not unique in the schema (ADR-017), so rewriting them one by one never collides. */
  private async writePositions(
    tx: Prisma.TransactionClient,
    orderedIds: string[],
  ): Promise<void> {
    for (const [position, id] of orderedIds.entries()) {
      await tx.playlistTrack.update({ where: { id }, data: { position } });
    }
  }

  /** Bumps `updatedAt` so changed playlists move to the top of "my playlists". */
  private async touch(
    tx: Prisma.TransactionClient,
    playlistId: string,
  ): Promise<void> {
    await tx.playlist.update({
      where: { id: playlistId },
      data: { updatedAt: new Date() },
    });
  }

  // ---------- collaborators ----------

  /** A DECLINED invitee may be invited again; pending and accepted ones are 409 (ADR-042). */
  async invite(
    user: AuthUser,
    playlistId: string,
    username: string,
    role: CollabRole,
  ): Promise<Collaborator> {
    this.requireOwner(await this.getAccess(playlistId, user));
    const invitee = await this.prisma.user.findUnique({ where: { username } });
    if (!invitee) throw new NotFoundException('User not found');
    if (invitee.id === user.id)
      throw new ConflictException('You cannot invite yourself');

    const existing = await this.prisma.playlistCollaborator.findUnique({
      where: { playlistId_userId: { playlistId, userId: invitee.id } },
    });
    if (existing && existing.status !== 'DECLINED')
      throw new ConflictException('User is already a collaborator or invited');
    const seats = await this.prisma.playlistCollaborator.count({
      where: { playlistId, status: { in: ['PENDING', 'ACCEPTED'] } },
    });
    if (seats >= MAX_COLLABORATORS) {
      throw new UnprocessableEntityException(
        `A playlist has at most ${MAX_COLLABORATORS} collaborators`,
      );
    }

    const data = { role, status: 'PENDING' as const, invitedAt: new Date() };
    const collab = await this.prisma.playlistCollaborator.upsert({
      where: { playlistId_userId: { playlistId, userId: invitee.id } },
      create: { playlistId, userId: invitee.id, ...data },
      update: data,
      include: collaboratorInclude,
    });
    const event: PlaylistInvitedEvent = {
      playlistId,
      inviteeId: invitee.id,
      inviterId: user.id,
      role,
    };
    await this.events.emitAsync(EVENTS.playlistInvited, event);
    return toCollaborator(collab);
  }

  async updateRole(
    user: AuthUser,
    playlistId: string,
    userId: string,
    role: CollabRole,
  ): Promise<Collaborator> {
    this.requireOwner(await this.getAccess(playlistId, user));
    const collab = await this.findCollaborator(playlistId, userId);
    const updated = await this.prisma.playlistCollaborator.update({
      where: { playlistId_userId: { playlistId, userId: collab.userId } },
      data: { role },
      include: collaboratorInclude,
    });
    return toCollaborator(updated);
  }

  /** The owner removes anyone; a collaborator (any status) may remove only themselves. */
  async removeCollaborator(
    user: AuthUser,
    playlistId: string,
    userId: string,
  ): Promise<void> {
    const playlist = await this.prisma.playlist.findUnique({
      where: { id: playlistId },
    });
    const self = userId === user.id;
    if (!playlist) throw new NotFoundException('Playlist not found');
    if (playlist.ownerId !== user.id && !self) {
      // Strangers must not learn that a private playlist exists.
      await this.getAccess(playlistId, user);
      throw new ForbiddenException(
        'Only the owner can remove other collaborators',
      );
    }
    await this.findCollaborator(playlistId, userId);
    await this.prisma.playlistCollaborator.delete({
      where: { playlistId_userId: { playlistId, userId } },
    });
  }

  private async findCollaborator(playlistId: string, userId: string) {
    const collab = await this.prisma.playlistCollaborator.findUnique({
      where: { playlistId_userId: { playlistId, userId } },
    });
    if (!collab) throw new NotFoundException('Collaborator not found');
    return collab;
  }

  // ---------- invites ----------

  async listInvites(user: AuthUser): Promise<Invite[]> {
    const rows = await this.prisma.playlistCollaborator.findMany({
      where: { userId: user.id, status: 'PENDING' },
      orderBy: { invitedAt: 'desc' },
      include: { playlist: { include: playlistSummaryInclude } },
    });
    return rows.map(toInvite);
  }

  async acceptInvite(
    user: AuthUser,
    playlistId: string,
  ): Promise<PlaylistSummary> {
    await this.answerInvite(user, playlistId, 'ACCEPTED');
    const p = await this.prisma.playlist.findUniqueOrThrow({
      where: { id: playlistId },
      include: playlistSummaryInclude,
    });
    return toPlaylistSummary(p);
  }

  async declineInvite(user: AuthUser, playlistId: string): Promise<void> {
    await this.answerInvite(user, playlistId, 'DECLINED');
  }

  /** Only a PENDING invite can be answered; anything else is 404. */
  private async answerInvite(
    user: AuthUser,
    playlistId: string,
    status: 'ACCEPTED' | 'DECLINED',
  ): Promise<void> {
    const { count } = await this.prisma.playlistCollaborator.updateMany({
      where: { playlistId, userId: user.id, status: 'PENDING' },
      data: { status },
    });
    if (count === 0) throw new NotFoundException('Invite not found');
  }
}
