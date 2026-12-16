import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ArtistProfile, ReleaseStatus } from '@prisma/client';
import { toTrackSummary, trackInclude } from '../catalog/catalog.mapper';
import { publicAlbumWhere } from '../catalog/visibility';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import {
  addDays,
  dateKeyToDate,
  daysBetweenInclusive,
  jakartaDateKey,
  jakartaDayStartUtc,
  toDateKey,
} from '../common/utils/dates';
import { PrismaService } from '../prisma/prisma.service';
import {
  Alert,
  AnalyticsSummary,
  DayValue,
  fillDays,
  round1,
  TopTrack,
  toKpi,
} from './analytics.mapper';
import { RangeQueryDto } from './dto/analytics.dto';

const PERIOD_DAYS = { day: 1, week: 7, month: 30 } as const;
const DEFAULT_RANGE_DAYS = 30;
const MAX_RANGE_DAYS = 366;
const STORAGE_WARN_PCT = 90;
const DROP_MIN_PLAYS = 10; // a drop only counts for tracks with at least this many plays before
const REJECTED_LOOKBACK_DAYS = 30;

type Window = { from: string; to: string };

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Artists see their own profile (naming another artist is 403); admins must pass
   * `artistId` (400 without, 404 if unknown).
   */
  async resolveArtist(
    user: AuthUser,
    artistId: string | undefined,
  ): Promise<ArtistProfile> {
    if (user.role === 'ADMIN') {
      if (!artistId)
        throw new BadRequestException('artistId is required for admins');
      const artist = await this.prisma.artistProfile.findUnique({
        where: { id: artistId },
      });
      if (!artist) throw new NotFoundException('Artist not found');
      return artist;
    }
    if (artistId && artistId !== user.artistId)
      throw new ForbiddenException('You can only see your own analytics');
    return this.prisma.artistProfile.findUniqueOrThrow({
      where: { userId: user.id },
    });
  }

  // ---------- summary ----------

  /** `today` defaults to the current Jakarta day; the weekly report job passes its own. */
  async summary(
    artist: ArtistProfile,
    period: keyof typeof PERIOD_DAYS,
    today = jakartaDateKey(),
  ): Promise<AnalyticsSummary> {
    const n = PERIOD_DAYS[period];
    const current: Window = { from: addDays(today, -(n - 1)), to: today };
    const previous: Window = {
      from: addDays(current.from, -n),
      to: addDays(current.from, -1),
    };

    const [cur, prev, followers, allTime, publishedAlbums] = await Promise.all([
      this.kpiValues(artist.id, current),
      this.kpiValues(artist.id, previous),
      this.prisma.follow.count({ where: { artistId: artist.id } }),
      this.prisma.track.aggregate({
        where: { album: { artistId: artist.id } },
        _sum: { playCount: true },
      }),
      this.prisma.album.count({
        where: { ...publicAlbumWhere, artistId: artist.id },
      }),
    ]);

    return {
      period,
      from: current.from,
      to: current.to,
      plays: toKpi(cur.plays, prev.plays),
      uniqueListeners: toKpi(cur.uniqueListeners, prev.uniqueListeners),
      newFollowers: toKpi(cur.newFollowers, prev.newFollowers),
      newLikes: toKpi(cur.newLikes, prev.newLikes),
      totals: {
        followers,
        allTimePlays: allTime._sum.playCount ?? 0,
        publishedAlbums,
      },
      storage: this.storage(artist),
    };
  }

  /** The four KPI values for one window of Jakarta days. */
  private async kpiValues(artistId: string, w: Window) {
    const byArtist = { album: { artistId } };
    const createdAt = this.instantRange(w);
    const [plays, listeners, newFollowers, newLikes] = await Promise.all([
      // Plays come from the daily rollup; unique listeners need the raw plays (a listener counts once per window).
      this.prisma.trackDailyStat.aggregate({
        where: {
          track: byArtist,
          date: { gte: dateKeyToDate(w.from), lte: dateKeyToDate(w.to) },
        },
        _sum: { plays: true },
      }),
      this.prisma.play.groupBy({
        by: ['listenerKey'],
        where: { track: byArtist, playedAt: createdAt },
      }),
      this.prisma.follow.count({ where: { artistId, createdAt } }),
      this.prisma.trackLike.count({ where: { track: byArtist, createdAt } }),
    ]);
    return {
      plays: plays._sum.plays ?? 0,
      uniqueListeners: listeners.length,
      newFollowers,
      newLikes,
    };
  }

  private storage(artist: ArtistProfile): AnalyticsSummary['storage'] {
    const usedPct =
      artist.storageQuotaBytes === 0
        ? 0
        : round1((artist.storageUsedBytes / artist.storageQuotaBytes) * 100);
    return {
      usedBytes: artist.storageUsedBytes,
      quotaBytes: artist.storageQuotaBytes,
      usedPct,
    };
  }

  // ---------- series ----------

  async plays(artist: ArtistProfile, q: RangeQueryDto): Promise<DayValue[]> {
    const w = this.range(q);
    const rows = await this.prisma.trackDailyStat.groupBy({
      by: ['date'],
      where: {
        track: { album: { artistId: artist.id } },
        date: { gte: dateKeyToDate(w.from), lte: dateKeyToDate(w.to) },
      },
      _sum: { plays: true },
    });
    return fillDays(
      daysBetweenInclusive(w.from, w.to),
      new Map(rows.map((r) => [toDateKey(r.date), r._sum.plays ?? 0])),
    );
  }

  /** New follows per Jakarta day. */
  async followers(
    artist: ArtistProfile,
    q: RangeQueryDto,
  ): Promise<DayValue[]> {
    const w = this.range(q);
    const follows = await this.prisma.follow.findMany({
      where: { artistId: artist.id, createdAt: this.instantRange(w) },
      select: { createdAt: true },
    });
    const counts = new Map<string, number>();
    for (const f of follows) {
      const day = jakartaDateKey(f.createdAt);
      counts.set(day, (counts.get(day) ?? 0) + 1);
    }
    return fillDays(daysBetweenInclusive(w.from, w.to), counts);
  }

  /** Most played tracks in the range; any visibility, since this is the owner's own view. */
  async topTracks(
    artist: ArtistProfile,
    q: RangeQueryDto,
    limit: number,
  ): Promise<TopTrack[]> {
    const w = this.range(q);
    const ranked = await this.prisma.trackDailyStat.groupBy({
      by: ['trackId'],
      where: {
        track: { album: { artistId: artist.id } },
        date: { gte: dateKeyToDate(w.from), lte: dateKeyToDate(w.to) },
      },
      _sum: { plays: true },
      orderBy: [{ _sum: { plays: 'desc' } }, { trackId: 'asc' }],
      take: limit,
    });
    const tracks = await this.prisma.track.findMany({
      where: { id: { in: ranked.map((r) => r.trackId) } },
      include: trackInclude,
    });
    const byId = new Map(tracks.map((t) => [t.id, t]));
    return ranked.flatMap((r) => {
      const t = byId.get(r.trackId);
      return t ? [{ track: toTrackSummary(t), plays: r._sum.plays ?? 0 }] : [];
    });
  }

  async statusBreakdown(
    artist: ArtistProfile,
  ): Promise<Record<ReleaseStatus, number>> {
    const rows = await this.prisma.album.groupBy({
      by: ['status'],
      where: { artistId: artist.id, deletedAt: null },
      _count: { _all: true },
    });
    const out = Object.fromEntries(
      Object.values(ReleaseStatus).map((s) => [s, 0]),
    ) as Record<ReleaseStatus, number>;
    for (const r of rows) out[r.status] = r._count._all;
    return out;
  }

  // ---------- alerts ----------

  async alerts(artist: ArtistProfile): Promise<Alert[]> {
    const alerts: Alert[] = [];

    const { usedPct } = this.storage(artist);
    if (usedPct >= STORAGE_WARN_PCT) {
      alerts.push({
        type: 'STORAGE',
        severity: usedPct >= 100 ? 'critical' : 'warning',
        message: `Storage is ${usedPct}% full`,
      });
    }

    alerts.push(...(await this.playDropAlerts(artist.id)));
    alerts.push(...(await this.rejectedAlerts(artist.id)));
    return alerts;
  }

  /** Tracks with >= 10 plays in the previous 7 days that fell below half of that in the last 7 days. */
  private async playDropAlerts(artistId: string): Promise<Alert[]> {
    const today = jakartaDateKey();
    const lastFrom = addDays(today, -6);
    const prevFrom = addDays(today, -13);
    const sumByTrack = async (from: string, to: string) => {
      const rows = await this.prisma.trackDailyStat.groupBy({
        by: ['trackId'],
        where: {
          track: { album: { artistId } },
          date: { gte: dateKeyToDate(from), lte: dateKeyToDate(to) },
        },
        _sum: { plays: true },
      });
      return new Map(rows.map((r) => [r.trackId, r._sum.plays ?? 0]));
    };
    const [before, recent] = await Promise.all([
      sumByTrack(prevFrom, addDays(lastFrom, -1)),
      sumByTrack(lastFrom, today),
    ]);

    const dropped = [...before].filter(
      ([id, prev]) =>
        prev >= DROP_MIN_PLAYS && (recent.get(id) ?? 0) < prev / 2,
    );
    if (dropped.length === 0) return [];
    const tracks = await this.prisma.track.findMany({
      where: { id: { in: dropped.map(([id]) => id) } },
      select: { id: true, title: true },
    });
    const titles = new Map(tracks.map((t) => [t.id, t.title]));
    return dropped.map(([id, prev]) => ({
      type: 'PLAY_DROP' as const,
      severity: 'warning' as const,
      message: `"${titles.get(id)}" fell from ${prev} to ${recent.get(id) ?? 0} plays week over week`,
      trackId: id,
    }));
  }

  /** Albums rejected in the last 30 days that are still rejected. */
  private async rejectedAlerts(artistId: string): Promise<Alert[]> {
    const since = jakartaDayStartUtc(
      addDays(jakartaDateKey(), -(REJECTED_LOOKBACK_DAYS - 1)),
    );
    const albums = await this.prisma.album.findMany({
      where: {
        artistId,
        deletedAt: null,
        status: 'REJECTED',
        statusLogs: {
          some: { toStatus: 'REJECTED', createdAt: { gte: since } },
        },
      },
      select: { id: true, title: true },
      orderBy: { updatedAt: 'desc' },
    });
    return albums.map((a) => ({
      type: 'REJECTED' as const,
      severity: 'warning' as const,
      message: `"${a.title}" was rejected; see the status log for the reason`,
      albumId: a.id,
    }));
  }

  // ---------- ranges ----------

  /** Defaults: `to` today, `from` 29 days before `to`. `from > to` or more than 366 days -> 400. */
  private range(q: RangeQueryDto): Window {
    const to = q.to ?? jakartaDateKey();
    const from = q.from ?? addDays(to, -(DEFAULT_RANGE_DAYS - 1));
    if (from > to) throw new BadRequestException('from must not be after to');
    if (from < addDays(to, -(MAX_RANGE_DAYS - 1)))
      throw new BadRequestException(
        `The range is at most ${MAX_RANGE_DAYS} days`,
      );
    return { from, to };
  }

  /** A window of Jakarta days as UTC instants: [start of `from`, start of the day after `to`). */
  private instantRange(w: Window) {
    return {
      gte: jakartaDayStartUtc(w.from),
      lt: jakartaDayStartUtc(addDays(w.to, 1)),
    };
  }
}
