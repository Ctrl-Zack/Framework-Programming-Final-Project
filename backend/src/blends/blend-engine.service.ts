import { Injectable } from '@nestjs/common';
import { BlendTrackReason } from '@prisma/client';
import { publicTrackWhere } from '../catalog/visibility';
import { PrismaService } from '../prisma/prisma.service';
import type { BlendInsightsData } from './blends.mapper';

const SIGNAL_DAYS = 60;
const MAX_PLAYS_PER_TRACK = 15;
const PLAY_WEIGHT = 1.0;
const LIKE_WEIGHT = 6.0;
const SAVE_WEIGHT = 2.5;
const FOLLOW_WEIGHT = 4.0;
const FOLLOW_TOP_TRACKS = 3;

const TARGET_TRACKS = 30;
const MAX_SHARED_TRACKS = 9;
const MAX_MEMBER_PICKS = 17;
const MAX_PER_ARTIST = 3;

type UserTasteVector = {
  tracks: Map<string, number>;
  artists: Map<string, number>;
  genres: Map<number, number>;
};

export type ComputedBlendTrack = {
  trackId: string;
  reason: BlendTrackReason;
  matchedUserIds: string[];
  score: number;
};

export type ComputedBlend = {
  matchScore: number;
  insights: BlendInsightsData;
  tracks: ComputedBlendTrack[];
};

const addScore = <K>(map: Map<K, number>, key: K, amount: number): void => {
  map.set(key, (map.get(key) ?? 0) + amount);
};

function cosineSimilarity<K>(a: Map<K, number>, b: Map<K, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const val of a.values()) magA += val * val;
  for (const val of b.values()) magB += val * val;
  if (magA === 0 || magB === 0) return 0;
  for (const [key, valA] of a) {
    const valB = b.get(key);
    if (valB !== undefined) dot += valA * valB;
  }
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

function sharedRanking<K>(
  vectors: Map<string, Map<K, number>>,
  memberIds: string[],
  limit: number,
): K[] {
  const tally = new Map<K, { count: number; total: number }>();
  for (const userId of memberIds) {
    const vec = vectors.get(userId);
    if (!vec) continue;
    for (const [key, score] of vec) {
      if (score <= 0) continue;
      const cur = tally.get(key) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += score;
      tally.set(key, cur);
    }
  }
  return [...tally.entries()]
    .filter(([, v]) => v.count >= 2)
    .sort((a, b) => b[1].count - a[1].count || b[1].total - a[1].total)
    .slice(0, limit)
    .map(([key]) => key);
}

@Injectable()
export class BlendEngineService {
  constructor(private readonly prisma: PrismaService) {}

  async computeBlend(
    memberIds: string[],
    now: Date = new Date(),
  ): Promise<ComputedBlend> {
    const since = new Date(now.getTime() - SIGNAL_DAYS * 24 * 60 * 60 * 1000);
    const orderedIds = [...new Set(memberIds)];

    const [plays, likes, saves, follows, catalog] = await Promise.all([
      this.prisma.play.groupBy({
        by: ['userId', 'trackId'],
        where: {
          userId: { in: orderedIds },
          playedAt: { gte: since },
          track: publicTrackWhere,
        },
        _count: { _all: true },
      }),
      this.prisma.trackLike.findMany({
        where: { userId: { in: orderedIds }, track: publicTrackWhere },
        select: { userId: true, trackId: true },
      }),
      this.prisma.albumSave.findMany({
        where: { userId: { in: orderedIds } },
        select: {
          userId: true,
          album: {
            select: {
              tracks: {
                where: publicTrackWhere,
                select: { id: true },
              },
            },
          },
        },
      }),
      this.prisma.follow.findMany({
        where: { userId: { in: orderedIds } },
        select: { userId: true, artistId: true },
      }),
      this.prisma.track.findMany({
        where: publicTrackWhere,
        orderBy: [{ playCount: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          playCount: true,
          album: { select: { artistId: true, genreId: true } },
        },
      }),
    ]);

    const trackMeta = new Map(
      catalog.map((t) => [
        t.id,
        {
          artistId: t.album.artistId,
          genreId: t.album.genreId,
          playCount: t.playCount,
        },
      ]),
    );
    const topTracksByArtist = new Map<string, string[]>();
    for (const t of catalog) {
      const list = topTracksByArtist.get(t.album.artistId) ?? [];
      if (list.length < FOLLOW_TOP_TRACKS) {
        list.push(t.id);
        topTracksByArtist.set(t.album.artistId, list);
      }
    }

    const vectors = new Map<string, UserTasteVector>();
    for (const userId of orderedIds) {
      vectors.set(userId, {
        tracks: new Map(),
        artists: new Map(),
        genres: new Map(),
      });
    }

    const addTrackSignal = (userId: string, trackId: string, w: number) => {
      const meta = trackMeta.get(trackId);
      const vec = vectors.get(userId);
      if (!meta || !vec) return;
      addScore(vec.tracks, trackId, w);
      addScore(vec.artists, meta.artistId, w);
      addScore(vec.genres, meta.genreId, w);
    };

    for (const p of plays) {
      if (!p.userId) continue;
      const capped = Math.min(p._count._all, MAX_PLAYS_PER_TRACK);
      addTrackSignal(p.userId, p.trackId, capped * PLAY_WEIGHT);
    }
    for (const l of likes) {
      addTrackSignal(l.userId, l.trackId, LIKE_WEIGHT);
    }
    for (const s of saves) {
      for (const t of s.album.tracks) {
        addTrackSignal(s.userId, t.id, SAVE_WEIGHT);
      }
    }
    for (const f of follows) {
      for (const trackId of topTracksByArtist.get(f.artistId) ?? []) {
        addTrackSignal(f.userId, trackId, FOLLOW_WEIGHT);
      }
    }

    const coldStartUserIds = orderedIds.filter(
      (id) => (vectors.get(id)?.tracks.size ?? 0) === 0,
    );

    const matchScore = this.computePairwiseScore(orderedIds, vectors);

    const artistVecs = new Map(
      orderedIds.map((id) => [id, vectors.get(id)!.artists]),
    );
    const genreVecs = new Map(
      orderedIds.map((id) => [id, vectors.get(id)!.genres]),
    );
    const sharedArtistIds = sharedRanking(artistVecs, orderedIds, 3);
    const sharedGenreIds = sharedRanking(genreVecs, orderedIds, 3);

    const curated = this.curateTracks(
      orderedIds,
      vectors,
      catalog,
      trackMeta,
      sharedGenreIds,
      coldStartUserIds,
    );

    const unifyingTrackId =
      curated.find((t) => t.reason === 'SHARED_FAVORITE')?.trackId ??
      curated[0]?.trackId ??
      null;

    return {
      matchScore,
      insights: {
        unifyingTrackId,
        sharedArtistIds,
        sharedGenreIds,
        coldStartUserIds,
      },
      tracks: curated,
    };
  }

  private computePairwiseScore(
    memberIds: string[],
    vectors: Map<string, UserTasteVector>,
  ): number {
    let pairSum = 0;
    let pairs = 0;
    for (let i = 0; i < memberIds.length; i++) {
      for (let j = i + 1; j < memberIds.length; j++) {
        const a = vectors.get(memberIds[i])!;
        const b = vectors.get(memberIds[j])!;
        const sim =
          0.4 * cosineSimilarity(a.tracks, b.tracks) +
          0.35 * cosineSimilarity(a.artists, b.artists) +
          0.25 * cosineSimilarity(a.genres, b.genres);
        pairSum += sim;
        pairs += 1;
      }
    }
    if (pairs === 0) return 0;
    return Math.round(Math.min(1, Math.max(0, pairSum / pairs)) * 100);
  }

  private curateTracks(
    memberIds: string[],
    vectors: Map<string, UserTasteVector>,
    catalog: {
      id: string;
      playCount: number;
      album: { artistId: string; genreId: number };
    }[],
    trackMeta: Map<
      string,
      { artistId: string; genreId: number; playCount: number }
    >,
    sharedGenreIds: number[],
    coldStartUserIds: string[],
  ): ComputedBlendTrack[] {
    const used = new Set<string>();
    const artistCount = new Map<string, number>();

    const canTake = (trackId: string, enforceArtistCap = true): boolean => {
      if (used.has(trackId)) return false;
      if (!enforceArtistCap) return true;
      const meta = trackMeta.get(trackId);
      if (!meta) return false;
      return (artistCount.get(meta.artistId) ?? 0) < MAX_PER_ARTIST;
    };
    const markTaken = (trackId: string): void => {
      used.add(trackId);
      const meta = trackMeta.get(trackId);
      if (meta) {
        artistCount.set(
          meta.artistId,
          (artistCount.get(meta.artistId) ?? 0) + 1,
        );
      }
    };

    // Bucket A: tracks liked/played/followed by at least 2 members.
    const sharedCandidates: ComputedBlendTrack[] = [];
    for (const [trackId] of trackMeta) {
      const matched: { userId: string; score: number }[] = [];
      for (const userId of memberIds) {
        const s = vectors.get(userId)!.tracks.get(trackId) ?? 0;
        if (s > 0) matched.push({ userId, score: s });
      }
      if (matched.length >= 2) {
        const product = matched.reduce((acc, m) => acc * m.score, 1);
        const geoMean = Math.pow(product, 1 / matched.length);
        sharedCandidates.push({
          trackId,
          reason: 'SHARED_FAVORITE',
          matchedUserIds: matched.map((m) => m.userId),
          score: geoMean * matched.length,
        });
      }
    }
    sharedCandidates.sort(
      (a, b) => b.score - a.score || a.trackId.localeCompare(b.trackId),
    );
    const sharedBucket: ComputedBlendTrack[] = [];
    for (const cand of sharedCandidates) {
      if (sharedBucket.length >= MAX_SHARED_TRACKS) break;
      if (!canTake(cand.trackId)) continue;
      markTaken(cand.trackId);
      sharedBucket.push(cand);
    }

    // Bucket B: fair round-robin signature picks from each member.
    const perMemberRanked = memberIds.map((userId) =>
      [...vectors.get(userId)!.tracks.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([trackId, score]) => ({ userId, trackId, score })),
    );
    const memberCursor = new Array<number>(memberIds.length).fill(0);
    const memberBucket: ComputedBlendTrack[] = [];
    let progressed = true;
    while (memberBucket.length < MAX_MEMBER_PICKS && progressed) {
      progressed = false;
      for (let i = 0; i < memberIds.length; i++) {
        if (memberBucket.length >= MAX_MEMBER_PICKS) break;
        const ranked = perMemberRanked[i];
        while (memberCursor[i] < ranked.length) {
          const item = ranked[memberCursor[i]++];
          if (!canTake(item.trackId)) continue;
          markTaken(item.trackId);
          memberBucket.push({
            trackId: item.trackId,
            reason: 'FROM_MEMBER',
            matchedUserIds: [item.userId],
            score: item.score,
          });
          progressed = true;
          break;
        }
      }
    }

    // Bucket C: discovery tracks (shared genres first, then popular public tracks).
    const discoveryBucket: ComputedBlendTrack[] = [];
    const target = Math.min(TARGET_TRACKS, catalog.length);
    const remainingNeeded = () =>
      target -
      (sharedBucket.length + memberBucket.length + discoveryBucket.length);
    const genreSet = new Set(sharedGenreIds);
    const orderedDiscovery = [
      ...catalog.filter((t) => genreSet.has(t.album.genreId)),
      ...catalog.filter((t) => !genreSet.has(t.album.genreId)),
    ];
    for (const enforceCap of [true, false]) {
      for (const t of orderedDiscovery) {
        if (remainingNeeded() <= 0) break;
        if (!canTake(t.id, enforceCap)) continue;
        markTaken(t.id);
        discoveryBucket.push({
          trackId: t.id,
          reason: 'DISCOVERY',
          matchedUserIds: coldStartUserIds,
          score: t.playCount,
        });
      }
    }

    // Interleave buckets so the playlist blends smoothly from track 1.
    const result: ComputedBlendTrack[] = [];
    let sIdx = 0;
    let mIdx = 0;
    let dIdx = 0;
    while (
      sIdx < sharedBucket.length ||
      mIdx < memberBucket.length ||
      dIdx < discoveryBucket.length
    ) {
      if (sIdx < sharedBucket.length) result.push(sharedBucket[sIdx++]);
      if (mIdx < memberBucket.length) result.push(memberBucket[mIdx++]);
      if (mIdx < memberBucket.length) result.push(memberBucket[mIdx++]);
      if (dIdx < discoveryBucket.length) result.push(discoveryBucket[dIdx++]);
    }
    return result;
  }
}
