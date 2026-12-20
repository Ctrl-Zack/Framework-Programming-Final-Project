import {
  BadRequestException,
  ConflictException,
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { newRawToken, sha256 } from '../auth/crypto';
import {
  toTrackSummary,
  trackInclude,
  TrackSummary,
} from '../catalog/catalog.mapper';
import { isTrackPublic } from '../catalog/visibility';
import {
  BlendActivatedEvent,
  BlendInvitedEvent,
  EVENTS,
} from '../common/events';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { paginate, Paginated, skipTake } from '../common/pagination/pagination';
import {
  PlaylistDetail,
  playlistDetailInclude,
  toPlaylistDetail,
} from '../playlists/playlists.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { BlendEngineService } from './blend-engine.service';
import {
  CreateBlendDto,
  CreateBlendInviteDto,
  MyBlendsQueryDto,
  UpdateBlendDto,
} from './dto/blend.dto';
import {
  BlendDetail,
  blendDetailInclude,
  BlendInvitePreview,
  BlendPendingInvite,
  blendPendingInviteInclude,
  BlendSummary,
  blendSummaryInclude,
  readBlendInsights,
  toBlendDetail,
  toBlendPendingInvite,
  toBlendSummary,
} from './blends.mapper';
import { toUserRef } from '../users/users.mapper';

const MAX_MEMBERS = 10;
const INVITE_TTL_DAYS = 7;
const REFRESH_COOLDOWN_MS = 60 * 60 * 1000;

const COLOR_PAIRS: [string, string][] = [
  ['#E4572E', '#2E86AB'],
  ['#3A7D44', '#F6AE2D'],
  ['#8E6C8A', '#2E86AB'],
  ['#B23A48', '#F6AE2D'],
  ['#1B998B', '#E4572E'],
  ['#5C6B73', '#8E6C8A'],
  ['#D95D39', '#3A7D44'],
  ['#3D5A80', '#EE6C4D'],
];

function buildAutoTitle(names: string[]): string {
  if (names.length === 0) return 'Blend';
  if (names.length <= 2) return names.join(' + ');
  return `${names[0]} + ${names[1]} + ${names.length - 2} more`;
}

export type CreateBlendResult = {
  blend: BlendDetail;
  invite: { code: string; expiresAt: string } | null;
};

export type CreateBlendInviteResult =
  | { kind: 'link'; code: string; expiresAt: string }
  | { kind: 'user'; username: string; status: 'INVITED' };

@Injectable()
export class BlendsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: BlendEngineService,
    private readonly events: EventEmitter2,
  ) {}

  // ---------- access ----------

  private async requireJoinedMember(blendId: string, user: AuthUser) {
    const blend = await this.prisma.blend.findUnique({
      where: { id: blendId },
      include: { members: true },
    });
    if (!blend) throw new NotFoundException('Blend not found');
    const membership = blend.members.find(
      (m) => m.userId === user.id && m.status === 'JOINED',
    );
    if (!membership) throw new NotFoundException('Blend not found');
    return blend;
  }

  private async getDetail(blendId: string): Promise<BlendDetail> {
    const row = await this.prisma.blend.findUniqueOrThrow({
      where: { id: blendId },
      include: blendDetailInclude,
    });
    const raw = readBlendInsights(row.insights);
    let unifyingTrack: TrackSummary | null = null;
    let sharedArtists: { id: string; artistName: string; slug: string }[] = [];
    let sharedGenres: { id: number; name: string; slug: string }[] = [];

    if (raw) {
      const [trackRow, artistRows, genreRows] = await Promise.all([
        raw.unifyingTrackId
          ? this.prisma.track.findUnique({
              where: { id: raw.unifyingTrackId },
              include: trackInclude,
            })
          : null,
        raw.sharedArtistIds.length > 0
          ? this.prisma.artistProfile.findMany({
              where: { id: { in: raw.sharedArtistIds } },
              select: { id: true, artistName: true, slug: true },
            })
          : [],
        raw.sharedGenreIds.length > 0
          ? this.prisma.genre.findMany({
              where: { id: { in: raw.sharedGenreIds } },
              select: { id: true, name: true, slug: true },
            })
          : [],
      ]);

      if (trackRow && isTrackPublic(trackRow, trackRow.album)) {
        unifyingTrack = toTrackSummary(trackRow);
      }
      const artistMap = new Map(artistRows.map((a) => [a.id, a]));
      sharedArtists = raw.sharedArtistIds
        .map((id) => artistMap.get(id))
        .filter((a): a is NonNullable<typeof a> => a !== undefined);
      const genreMap = new Map(genreRows.map((g) => [g.id, g]));
      sharedGenres = raw.sharedGenreIds
        .map((id) => genreMap.get(id))
        .filter((g): g is NonNullable<typeof g> => g !== undefined);
    }

    return toBlendDetail(row, { unifyingTrack, sharedArtists, sharedGenres });
  }

  private async updateAutoTitle(
    tx: Prisma.TransactionClient,
    blendId: string,
  ): Promise<void> {
    const blend = await tx.blend.findUniqueOrThrow({
      where: { id: blendId },
      include: {
        members: {
          where: { status: 'JOINED' },
          orderBy: [{ joinedAt: 'asc' }, { invitedAt: 'asc' }],
          include: { user: { select: { displayName: true } } },
        },
      },
    });
    if (blend.customTitle) return;
    const title = buildAutoTitle(blend.members.map((m) => m.user.displayName));
    await tx.blend.update({ where: { id: blendId }, data: { title } });
  }

  private async generateInviteLink(
    tx: Prisma.TransactionClient,
    blendId: string,
    createdById: string,
    revokePrevious = false,
  ): Promise<{ code: string; expiresAt: string }> {
    if (revokePrevious) {
      await tx.blendInvite.updateMany({
        where: { blendId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    const code = newRawToken();
    const expiresAt = new Date(
      Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
    await tx.blendInvite.create({
      data: {
        blendId,
        createdById,
        codeHash: sha256(code),
        expiresAt,
      },
    });
    return { code, expiresAt: expiresAt.toISOString() };
  }

  private async refreshBlendInternal(
    blendId: string,
    now: Date = new Date(),
  ): Promise<void> {
    const joined = await this.prisma.blendMember.findMany({
      where: { blendId, status: 'JOINED' },
      orderBy: [{ joinedAt: 'asc' }, { invitedAt: 'asc' }],
      select: { userId: true },
    });
    if (joined.length < 2) {
      await this.prisma.$transaction([
        this.prisma.blendTrack.deleteMany({ where: { blendId } }),
        this.prisma.blend.update({
          where: { id: blendId },
          data: {
            status: 'PENDING',
            matchScore: null,
            insights: Prisma.JsonNull,
            lastRefreshedAt: null,
          },
        }),
      ]);
      return;
    }

    const computed = await this.engine.computeBlend(
      joined.map((m) => m.userId),
      now,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.blendTrack.deleteMany({ where: { blendId } });
      if (computed.tracks.length > 0) {
        await tx.blendTrack.createMany({
          data: computed.tracks.map((t, position) => ({
            blendId,
            trackId: t.trackId,
            position,
            reason: t.reason,
            matchedUserIds: t.matchedUserIds,
            score: t.score,
          })),
        });
      }
      await tx.blend.update({
        where: { id: blendId },
        data: {
          status: 'ACTIVE',
          matchScore: computed.matchScore,
          insights: computed.insights,
          lastRefreshedAt: now,
        },
      });
    });
  }

  private async activateMember(
    blendId: string,
    newMemberId: string,
  ): Promise<BlendDetail> {
    const before = await this.prisma.blend.findUniqueOrThrow({
      where: { id: blendId },
      include: { members: { where: { status: 'JOINED' } } },
    });
    const wasPending = before.status === 'PENDING';

    await this.prisma.$transaction(async (tx) => {
      await this.updateAutoTitle(tx, blendId);
    });

    const joinedCount = before.members.length;
    if (joinedCount >= 2) {
      await this.refreshBlendInternal(blendId);
      if (wasPending) {
        const event: BlendActivatedEvent = {
          blendId,
          joinedUserId: newMemberId,
        };
        await this.events.emitAsync(EVENTS.blendActivated, event);
      }
    }
    return this.getDetail(blendId);
  }

  // ---------- CRUD ----------

  async create(
    user: AuthUser,
    dto: CreateBlendDto,
  ): Promise<CreateBlendResult> {
    let inviteeId: string | null = null;
    if (dto.inviteUsername) {
      const invitee = await this.prisma.user.findUnique({
        where: { username: dto.inviteUsername },
      });
      if (!invitee) throw new NotFoundException('User not found');
      if (invitee.id === user.id) {
        throw new ConflictException('You cannot invite yourself');
      }
      inviteeId = invitee.id;
    }

    const [colorA, colorB] =
      COLOR_PAIRS[Math.floor(Math.random() * COLOR_PAIRS.length)];
    const creator = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { displayName: true },
    });
    const title = dto.title ?? buildAutoTitle([creator.displayName]);
    const shouldCreateLink = dto.createLink ?? !inviteeId;

    const { blendId, invite } = await this.prisma.$transaction(async (tx) => {
      const created = await tx.blend.create({
        data: {
          title,
          customTitle: Boolean(dto.title),
          colorA,
          colorB,
          status: 'PENDING',
          createdById: user.id,
          members: {
            create: [
              { userId: user.id, status: 'JOINED', joinedAt: new Date() },
              ...(inviteeId
                ? [
                    {
                      userId: inviteeId,
                      status: 'INVITED' as const,
                      invitedById: user.id,
                    },
                  ]
                : []),
            ],
          },
        },
      });
      const link = shouldCreateLink
        ? await this.generateInviteLink(tx, created.id, user.id)
        : null;
      return { blendId: created.id, invite: link };
    });

    if (inviteeId) {
      const event: BlendInvitedEvent = {
        blendId,
        inviteeId,
        inviterId: user.id,
      };
      await this.events.emitAsync(EVENTS.blendInvited, event);
    }

    return { blend: await this.getDetail(blendId), invite };
  }

  async listMine(
    user: AuthUser,
    q: MyBlendsQueryDto,
  ): Promise<Paginated<BlendSummary>> {
    const where: Prisma.BlendWhereInput = {
      members: { some: { userId: user.id, status: 'JOINED' } },
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.blend.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        include: blendSummaryInclude,
        ...skipTake(q),
      }),
      this.prisma.blend.count({ where }),
    ]);
    return paginate(rows.map(toBlendSummary), total, q);
  }

  async get(blendId: string, user: AuthUser): Promise<BlendDetail> {
    await this.requireJoinedMember(blendId, user);
    return this.getDetail(blendId);
  }

  async update(
    user: AuthUser,
    blendId: string,
    dto: UpdateBlendDto,
  ): Promise<BlendDetail> {
    await this.requireJoinedMember(blendId, user);
    await this.prisma.blend.update({
      where: { id: blendId },
      data: { title: dto.title, customTitle: true },
    });
    return this.getDetail(blendId);
  }

  // ---------- invites ----------

  async createInvite(
    user: AuthUser,
    blendId: string,
    dto: CreateBlendInviteDto,
  ): Promise<CreateBlendInviteResult> {
    this.assertInvitePayload(dto);
    const blend = await this.requireJoinedMember(blendId, user);

    if (dto.username) {
      const invitee = await this.prisma.user.findUnique({
        where: { username: dto.username },
      });
      if (!invitee) throw new NotFoundException('User not found');
      if (invitee.id === user.id) {
        throw new ConflictException('You cannot invite yourself');
      }
      if (blend.members.some((m) => m.userId === invitee.id)) {
        throw new ConflictException('User is already a member or invited');
      }
      if (blend.members.length >= MAX_MEMBERS) {
        throw new UnprocessableEntityException(
          `A Blend has at most ${MAX_MEMBERS} members`,
        );
      }
      await this.prisma.blendMember.create({
        data: {
          blendId,
          userId: invitee.id,
          status: 'INVITED',
          invitedById: user.id,
        },
      });
      const event: BlendInvitedEvent = {
        blendId,
        inviteeId: invitee.id,
        inviterId: user.id,
      };
      await this.events.emitAsync(EVENTS.blendInvited, event);
      return { kind: 'user', username: invitee.username, status: 'INVITED' };
    }

    const joinedCount = blend.members.filter(
      (m) => m.status === 'JOINED',
    ).length;
    if (joinedCount >= MAX_MEMBERS) {
      throw new UnprocessableEntityException(
        `A Blend has at most ${MAX_MEMBERS} members`,
      );
    }
    const link = await this.prisma.$transaction((tx) =>
      this.generateInviteLink(tx, blendId, user.id, dto.revokePrevious),
    );
    return { kind: 'link', ...link };
  }

  private async findValidLink(code: string) {
    const invite = await this.prisma.blendInvite.findUnique({
      where: { codeHash: sha256(code) },
      include: {
        createdBy: { include: { avatar: true } },
        blend: {
          include: {
            members: {
              orderBy: [{ joinedAt: 'asc' }, { invitedAt: 'asc' }],
              include: { user: { include: { avatar: true } } },
            },
          },
        },
      },
    });
    if (!invite || invite.revokedAt) {
      throw new NotFoundException('Invite link not found');
    }
    if (invite.expiresAt.getTime() <= Date.now()) {
      throw new GoneException('Invite link has expired');
    }
    return invite;
  }

  async previewInvite(
    user: AuthUser,
    code: string,
  ): Promise<BlendInvitePreview> {
    const invite = await this.findValidLink(code);
    const joined = invite.blend.members.filter((m) => m.status === 'JOINED');
    const alreadyMember = joined.some((m) => m.userId === user.id);
    const hasOwnPendingInvite = invite.blend.members.some(
      (m) => m.userId === user.id && m.status === 'INVITED',
    );
    const seatsTaken =
      invite.blend.members.length - (hasOwnPendingInvite ? 1 : 0);

    return {
      blendId: invite.blendId,
      title: invite.blend.title,
      colorA: invite.blend.colorA,
      colorB: invite.blend.colorB,
      status: invite.blend.status,
      members: joined.map((m) => toUserRef(m.user)),
      invitedBy: invite.createdBy ? toUserRef(invite.createdBy) : null,
      alreadyMember,
      isFull: !alreadyMember && seatsTaken >= MAX_MEMBERS,
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  async joinByCode(user: AuthUser, code: string): Promise<BlendDetail> {
    const invite = await this.findValidLink(code);
    const existing = invite.blend.members.find((m) => m.userId === user.id);
    if (existing?.status === 'JOINED') {
      throw new ConflictException('You are already in this Blend');
    }
    const seatsTaken = invite.blend.members.length - (existing ? 1 : 0);
    if (seatsTaken >= MAX_MEMBERS) {
      throw new UnprocessableEntityException(
        `A Blend has at most ${MAX_MEMBERS} members`,
      );
    }

    await this.prisma.blendMember.upsert({
      where: { blendId_userId: { blendId: invite.blendId, userId: user.id } },
      create: {
        blendId: invite.blendId,
        userId: user.id,
        status: 'JOINED',
        invitedById: invite.createdById,
        joinedAt: new Date(),
      },
      update: { status: 'JOINED', joinedAt: new Date() },
    });

    return this.activateMember(invite.blendId, user.id);
  }

  async listPendingInvites(user: AuthUser): Promise<BlendPendingInvite[]> {
    const rows = await this.prisma.blendMember.findMany({
      where: { userId: user.id, status: 'INVITED' },
      orderBy: { invitedAt: 'desc' },
      include: blendPendingInviteInclude,
    });
    return rows.map(toBlendPendingInvite);
  }

  async acceptInvite(user: AuthUser, blendId: string): Promise<BlendDetail> {
    const { count } = await this.prisma.blendMember.updateMany({
      where: { blendId, userId: user.id, status: 'INVITED' },
      data: { status: 'JOINED', joinedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Blend invite not found');
    return this.activateMember(blendId, user.id);
  }

  async declineInvite(user: AuthUser, blendId: string): Promise<void> {
    const { count } = await this.prisma.blendMember.deleteMany({
      where: { blendId, userId: user.id, status: 'INVITED' },
    });
    if (count === 0) throw new NotFoundException('Blend invite not found');
  }

  // ---------- refresh, export, leave ----------

  async refresh(user: AuthUser, blendId: string): Promise<BlendDetail> {
    const blend = await this.requireJoinedMember(blendId, user);
    if (blend.status !== 'ACTIVE') {
      throw new ConflictException(
        'Wait for at least one friend to join before refreshing',
      );
    }
    if (
      blend.lastRefreshedAt &&
      Date.now() - blend.lastRefreshedAt.getTime() < REFRESH_COOLDOWN_MS
    ) {
      throw new HttpException(
        'Blend was refreshed recently; try again in an hour',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    await this.refreshBlendInternal(blendId);
    return this.getDetail(blendId);
  }

  async exportAsMixtape(
    user: AuthUser,
    blendId: string,
  ): Promise<PlaylistDetail> {
    await this.requireJoinedMember(blendId, user);
    const blend = await this.prisma.blend.findUniqueOrThrow({
      where: { id: blendId },
      include: {
        entries: {
          orderBy: { position: 'asc' },
          include: { track: { include: { album: true } } },
        },
      },
    });
    const available = blend.entries.filter((e) =>
      isTrackPublic(e.track, e.track.album),
    );
    if (available.length === 0) {
      throw new UnprocessableEntityException(
        'This Blend has no playable tracks to save yet',
      );
    }

    const playlist = await this.prisma.playlist.create({
      data: {
        ownerId: user.id,
        title: `${blend.title} (Blend)`.slice(0, 100),
        description:
          blend.matchScore !== null
            ? `Saved snapshot of ${blend.title} (${blend.matchScore}% taste match).`
            : `Saved snapshot of ${blend.title}.`,
        visibility: 'PRIVATE',
        cassetteColor: blend.colorA,
        entries: {
          create: available.map((entry, position) => ({
            trackId: entry.trackId,
            addedById: user.id,
            position,
          })),
        },
      },
      include: playlistDetailInclude,
    });
    return toPlaylistDetail(playlist, 'OWNER');
  }

  async leave(user: AuthUser, blendId: string): Promise<void> {
    await this.requireJoinedMember(blendId, user);
    const remainingJoined = await this.prisma.$transaction(async (tx) => {
      await tx.blendMember.delete({
        where: { blendId_userId: { blendId, userId: user.id } },
      });
      const left = await tx.blendMember.count({
        where: { blendId, status: 'JOINED' },
      });
      if (left === 0) {
        await tx.blend.delete({ where: { id: blendId } });
      } else {
        await this.updateAutoTitle(tx, blendId);
      }
      return left;
    });

    if (remainingJoined >= 1) {
      await this.refreshBlendInternal(blendId);
    }
  }

  async refreshAllActive(now: Date = new Date()): Promise<number> {
    const active = await this.prisma.blend.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });
    for (const row of active) {
      await this.refreshBlendInternal(row.id, now);
    }
    return active.length;
  }

  /** Used by tests or callers checking dto validity. */
  assertInvitePayload(dto: CreateBlendInviteDto): void {
    if (dto.username && dto.revokePrevious) {
      throw new BadRequestException(
        'Cannot revoke link invites while inviting a username',
      );
    }
  }
}
