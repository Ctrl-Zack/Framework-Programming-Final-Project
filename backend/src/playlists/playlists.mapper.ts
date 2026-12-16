import { Prisma, Visibility } from '@prisma/client';
import { imageUrl } from '../common/mappers/urls';
import { toUserRef, UserRef } from '../users/users.mapper';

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

export const playlistSummaryInclude = {
  cover: true,
  owner: { include: { avatar: true } },
  entries: { select: { track: { select: { durationSec: true } } } },
} satisfies Prisma.PlaylistInclude;

type PlaylistSummaryRow = Prisma.PlaylistGetPayload<{
  include: typeof playlistSummaryInclude;
}>;

/** `trackCount` and `totalDurationSec` count every entry, including ones that became unavailable. */
export function toPlaylistSummary(p: PlaylistSummaryRow): PlaylistSummary {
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
