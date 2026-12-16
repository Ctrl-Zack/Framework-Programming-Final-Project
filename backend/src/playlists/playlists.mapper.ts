import { CollabRole, InviteStatus, Prisma, Visibility } from '@prisma/client';
import {
  toTrackSummary,
  trackInclude,
  TrackSummary,
} from '../catalog/catalog.mapper';
import { isTrackPublic } from '../catalog/visibility';
import { imageUrl } from '../common/mappers/urls';
import { toUserRef, UserRef } from '../users/users.mapper';

export type PlaylistRole = 'OWNER' | CollabRole;

export type PlaylistSummary = {
  id: string;
  title: string;
  visibility: Visibility;
  coverUrl: string | null;
  cassetteColor: string;
  owner: UserRef;
  trackCount: number;
  totalDurationSec: number;
  updatedAt: string;
};
export type PlaylistEntry = {
  entryId: string;
  position: number;
  addedAt: string;
  addedBy: UserRef | null;
  available: boolean;
  track: TrackSummary;
};
export type Collaborator = {
  user: UserRef;
  role: CollabRole;
  status: InviteStatus;
  invitedAt: string;
};
export type PlaylistDetail = PlaylistSummary & {
  description: string | null;
  allowDuplicates: boolean;
  myRole: PlaylistRole | null;
  collaborators: Collaborator[];
  entries: PlaylistEntry[];
};
export type Invite = {
  playlist: PlaylistSummary;
  role: CollabRole;
  invitedBy: UserRef;
  invitedAt: string;
};

const userRefInclude = { include: { avatar: true } } as const;

export const playlistSummaryInclude = {
  cover: true,
  owner: userRefInclude,
  entries: { select: { track: { select: { durationSec: true } } } },
} satisfies Prisma.PlaylistInclude;

export const collaboratorInclude = {
  user: userRefInclude,
} satisfies Prisma.PlaylistCollaboratorInclude;

export const playlistDetailInclude = {
  cover: true,
  owner: userRefInclude,
  entries: {
    orderBy: { position: 'asc' },
    include: { addedBy: userRefInclude, track: { include: trackInclude } },
  },
  collaborators: {
    orderBy: { invitedAt: 'asc' },
    include: collaboratorInclude,
  },
} satisfies Prisma.PlaylistInclude;

type PlaylistSummaryRow = Prisma.PlaylistGetPayload<{
  include: typeof playlistSummaryInclude;
}>;
type PlaylistDetailRow = Prisma.PlaylistGetPayload<{
  include: typeof playlistDetailInclude;
}>;
type CollaboratorRow = Prisma.PlaylistCollaboratorGetPayload<{
  include: typeof collaboratorInclude;
}>;

/** Fields shared by summary and detail; counts cover every entry, including unavailable ones. */
function summaryFields(
  p: PlaylistSummaryRow | PlaylistDetailRow,
): PlaylistSummary {
  return {
    id: p.id,
    title: p.title,
    visibility: p.visibility,
    coverUrl: imageUrl(p.cover),
    cassetteColor: p.cassetteColor,
    owner: toUserRef(p.owner),
    trackCount: p.entries.length,
    totalDurationSec: p.entries.reduce(
      (sum, e) => sum + e.track.durationSec,
      0,
    ),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export const toPlaylistSummary = (p: PlaylistSummaryRow): PlaylistSummary =>
  summaryFields(p);

export function toCollaborator(c: CollaboratorRow): Collaborator {
  return {
    user: toUserRef(c.user),
    role: c.role,
    status: c.status,
    invitedAt: c.invitedAt.toISOString(),
  };
}

/** Owner sees every collaborator; accepted collaborators see accepted ones; anyone else sees none. */
export function toPlaylistDetail(
  p: PlaylistDetailRow,
  myRole: PlaylistRole | null,
): PlaylistDetail {
  const collaborators =
    myRole === 'OWNER'
      ? p.collaborators
      : myRole
        ? p.collaborators.filter((c) => c.status === 'ACCEPTED')
        : [];
  return {
    ...summaryFields(p),
    description: p.description,
    allowDuplicates: p.allowDuplicates,
    myRole,
    collaborators: collaborators.map(toCollaborator),
    entries: p.entries.map((e) => ({
      entryId: e.id,
      position: e.position,
      addedAt: e.addedAt.toISOString(),
      addedBy: e.addedBy ? toUserRef(e.addedBy) : null,
      // Tracks hidden or taken down after being added stay in the list, marked unavailable.
      available: isTrackPublic(e.track, e.track.album),
      track: toTrackSummary(e.track),
    })),
  };
}

export function toInvite(c: {
  role: CollabRole;
  invitedAt: Date;
  playlist: PlaylistSummaryRow;
}): Invite {
  return {
    playlist: toPlaylistSummary(c.playlist),
    role: c.role,
    // Only owners can invite, so the inviter is always the playlist owner.
    invitedBy: toUserRef(c.playlist.owner),
    invitedAt: c.invitedAt.toISOString(),
  };
}
