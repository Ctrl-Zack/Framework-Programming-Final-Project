import {
  BlendMemberStatus,
  BlendStatus,
  BlendTrackReason,
  Prisma,
} from '@prisma/client';
import {
  ArtistRef,
  Genre,
  toArtistRef,
  toGenre,
  toTrackSummary,
  trackInclude,
  TrackSummary,
} from '../catalog/catalog.mapper';
import { isTrackPublic } from '../catalog/visibility';
import { toUserRef, UserRef } from '../users/users.mapper';

export type BlendInsightsData = {
  unifyingTrackId: string | null;
  sharedArtistIds: string[];
  sharedGenreIds: number[];
  coldStartUserIds: string[];
};

export type BlendInsights = {
  unifyingTrack: TrackSummary | null;
  sharedArtists: ArtistRef[];
  sharedGenres: Genre[];
  coldStartUserIds: string[];
};

export type BlendMemberView = {
  user: UserRef;
  status: BlendMemberStatus;
  invitedAt: string;
  joinedAt: string | null;
};

export type BlendSummary = {
  id: string;
  title: string;
  colorA: string;
  colorB: string;
  status: BlendStatus;
  matchScore: number | null;
  memberCount: number;
  trackCount: number;
  members: UserRef[];
  lastRefreshedAt: string | null;
  updatedAt: string;
};

export type BlendEntry = {
  entryId: string;
  position: number;
  reason: BlendTrackReason;
  matchedUsers: UserRef[];
  available: boolean;
  track: TrackSummary;
};

export type BlendDetail = BlendSummary & {
  customTitle: boolean;
  memberDetails: BlendMemberView[];
  insights: BlendInsights | null;
  entries: BlendEntry[];
};

export type BlendInvitePreview = {
  blendId: string;
  title: string;
  colorA: string;
  colorB: string;
  status: BlendStatus;
  members: UserRef[];
  invitedBy: UserRef | null;
  alreadyMember: boolean;
  isFull: boolean;
  expiresAt: string;
};

export type BlendPendingInvite = {
  blendId: string;
  title: string;
  colorA: string;
  colorB: string;
  invitedBy: UserRef | null;
  members: UserRef[];
  invitedAt: string;
};

const userRefInclude = { include: { avatar: true } } as const;

export const blendSummaryInclude = {
  members: {
    orderBy: [{ joinedAt: 'asc' }, { invitedAt: 'asc' }],
    include: { user: userRefInclude },
  },
  _count: { select: { entries: true } },
} satisfies Prisma.BlendInclude;

export const blendDetailInclude = {
  members: {
    orderBy: [{ joinedAt: 'asc' }, { invitedAt: 'asc' }],
    include: { user: userRefInclude },
  },
  entries: {
    orderBy: { position: 'asc' },
    include: { track: { include: trackInclude } },
  },
} satisfies Prisma.BlendInclude;

export const blendPendingInviteInclude = {
  invitedBy: userRefInclude,
  blend: { include: blendSummaryInclude },
} satisfies Prisma.BlendMemberInclude;

export type BlendSummaryRow = Prisma.BlendGetPayload<{
  include: typeof blendSummaryInclude;
}>;
export type BlendDetailRow = Prisma.BlendGetPayload<{
  include: typeof blendDetailInclude;
}>;
export type BlendPendingInviteRow = Prisma.BlendMemberGetPayload<{
  include: typeof blendPendingInviteInclude;
}>;

export function readBlendInsights(
  raw: Prisma.JsonValue | null,
): BlendInsightsData | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const unifyingTrackId =
    typeof obj.unifyingTrackId === 'string' ? obj.unifyingTrackId : null;
  const sharedArtistIds = Array.isArray(obj.sharedArtistIds)
    ? obj.sharedArtistIds.filter((v): v is string => typeof v === 'string')
    : [];
  const sharedGenreIds = Array.isArray(obj.sharedGenreIds)
    ? obj.sharedGenreIds.filter((v): v is number => typeof v === 'number')
    : [];
  const coldStartUserIds = Array.isArray(obj.coldStartUserIds)
    ? obj.coldStartUserIds.filter((v): v is string => typeof v === 'string')
    : [];
  return {
    unifyingTrackId,
    sharedArtistIds,
    sharedGenreIds,
    coldStartUserIds,
  };
}

export function toBlendSummary(b: BlendSummaryRow): BlendSummary {
  const joined = b.members.filter((m) => m.status === 'JOINED');
  return {
    id: b.id,
    title: b.title,
    colorA: b.colorA,
    colorB: b.colorB,
    status: b.status,
    matchScore: b.matchScore,
    memberCount: joined.length,
    trackCount: b._count.entries,
    members: joined.map((m) => toUserRef(m.user)),
    lastRefreshedAt: b.lastRefreshedAt?.toISOString() ?? null,
    updatedAt: b.updatedAt.toISOString(),
  };
}

export function toBlendDetail(
  b: BlendDetailRow,
  hydrated: {
    unifyingTrack: TrackSummary | null;
    sharedArtists: ArtistRef[];
    sharedGenres: Genre[];
  },
): BlendDetail {
  const joined = b.members.filter((m) => m.status === 'JOINED');
  const userById = new Map(b.members.map((m) => [m.userId, toUserRef(m.user)]));
  const rawInsights = readBlendInsights(b.insights);

  return {
    id: b.id,
    title: b.title,
    colorA: b.colorA,
    colorB: b.colorB,
    status: b.status,
    matchScore: b.matchScore,
    memberCount: joined.length,
    trackCount: b.entries.length,
    members: joined.map((m) => toUserRef(m.user)),
    lastRefreshedAt: b.lastRefreshedAt?.toISOString() ?? null,
    updatedAt: b.updatedAt.toISOString(),
    customTitle: b.customTitle,
    memberDetails: b.members.map((m) => ({
      user: toUserRef(m.user),
      status: m.status,
      invitedAt: m.invitedAt.toISOString(),
      joinedAt: m.joinedAt?.toISOString() ?? null,
    })),
    insights: rawInsights
      ? {
          unifyingTrack: hydrated.unifyingTrack,
          sharedArtists: hydrated.sharedArtists.map(toArtistRef),
          sharedGenres: hydrated.sharedGenres.map(toGenre),
          coldStartUserIds: rawInsights.coldStartUserIds,
        }
      : null,
    entries: b.entries.map((e) => ({
      entryId: e.id,
      position: e.position,
      reason: e.reason,
      matchedUsers: e.matchedUserIds
        .map((id) => userById.get(id))
        .filter((u): u is UserRef => u !== undefined),
      available: isTrackPublic(e.track, e.track.album),
      track: toTrackSummary(e.track),
    })),
  };
}

export function toBlendPendingInvite(
  row: BlendPendingInviteRow,
): BlendPendingInvite {
  const joined = row.blend.members.filter((m) => m.status === 'JOINED');
  return {
    blendId: row.blendId,
    title: row.blend.title,
    colorA: row.blend.colorA,
    colorB: row.blend.colorB,
    invitedBy: row.invitedBy ? toUserRef(row.invitedBy) : null,
    members: joined.map((m) => toUserRef(m.user)),
    invitedAt: row.invitedAt.toISOString(),
  };
}
