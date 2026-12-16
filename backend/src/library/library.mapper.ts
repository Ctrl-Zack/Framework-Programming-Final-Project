import { Prisma } from '@prisma/client';
import {
  ArtistSummary,
  toTrackSummary,
  trackInclude,
  TrackSummary,
} from '../catalog/catalog.mapper';

export type HistoryItem = {
  playId: string;
  playedAt: string;
  listenedSec: number;
  track: TrackSummary;
};
export type TopStats = {
  tracks: { track: TrackSummary; plays: number }[];
  artists: { artist: ArtistSummary; plays: number }[];
};

export const historyInclude = {
  track: { include: trackInclude },
} satisfies Prisma.PlayInclude;
type HistoryRow = Prisma.PlayGetPayload<{ include: typeof historyInclude }>;

/** `listenerKey` and `userId` are never returned. */
export function toHistoryItem(p: HistoryRow): HistoryItem {
  return {
    playId: p.id,
    playedAt: p.playedAt.toISOString(),
    listenedSec: p.listenedSec,
    track: toTrackSummary(p.track),
  };
}
