import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  addDays,
  dateKeyToDate,
  jakartaDateKey,
  jakartaDayStartUtc,
} from '../src/common/utils/dates';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  resetDb,
} from './utils/app';
import { Body, createAlbum, uploadCover, uploadTrack } from './utils/catalog';
import { createPublishedAlbum } from './utils/factories';

type User = Awaited<ReturnType<typeof createUser>>;

describe('Artist analytics (US-10)', () => {
  let ctx: Ctx;
  let artist: User;
  let other: User;
  let admin: User;
  let fans: User[];
  let t1: string; // "Track 1"
  let t2: string; // "Track 2"
  let today: string;
  const http = () => request(ctx.app.getHttpServer());
  const get = async (path: string, who: User = artist) =>
    (
      await http()
        .get(`/api/artist/analytics/${path}`)
        .set(who.auth)
        .expect(200)
    ).body as unknown;

  /** A Jakarta day `daysAgo` before today, at `hour`:00 Jakarta time. */
  const at = (daysAgo: number, hour = 12) =>
    new Date(
      jakartaDayStartUtc(addDays(today, -daysAgo)).getTime() + hour * 3600_000,
    );
  const stat = (trackId: string, daysAgo: number, plays: number) =>
    ctx.prisma.trackDailyStat.create({
      data: {
        trackId,
        date: dateKeyToDate(addDays(today, -daysAgo)),
        plays,
        uniqueListeners: 1,
      },
    });
  const play = (trackId: string, listenerKey: string, daysAgo: number) =>
    ctx.prisma.play.create({
      data: { trackId, listenerKey, listenedSec: 30, playedAt: at(daysAgo) },
    });

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    today = jakartaDateKey();
    artist = await createUser(ctx, { role: 'ARTIST', username: 'an_artist' });
    other = await createUser(ctx, { role: 'ARTIST', username: 'an_other' });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'an_admin' });
    fans = await Promise.all(
      ['an_fan1', 'an_fan2', 'an_fan3'].map((u) =>
        createUser(ctx, { username: u }),
      ),
    );
    const { tracks } = await createPublishedAlbum(ctx, artist, admin, {
      tracks: 2,
      seconds: 6,
    });
    [t1, t2] = tracks.map((t) => t.id as string);
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('summary', () => {
    it('week KPIs against the previous 7 days, totals and storage', async () => {
      // Plays (rollup): current week 5 + 3 = 8; previous week 4.
      await stat(t1, 0, 5);
      await stat(t2, 3, 3);
      await stat(t1, 10, 4);
      await stat(t1, 14, 50); // before both windows
      // Raw plays: current 2 distinct listeners; previous 1.
      await play(t1, 'u:a', 0);
      await play(t1, 'u:a', 2);
      await play(t2, 'g:b', 6);
      await play(t1, 'u:a', 7);
      // Followers: current 2, previous 0. Likes: current 1, previous 1.
      const artistId = artist.user.artist!.id;
      await ctx.prisma.follow.create({
        data: { userId: fans[0].user.id, artistId, createdAt: at(1) },
      });
      await ctx.prisma.follow.create({
        data: { userId: fans[1].user.id, artistId, createdAt: at(6, 0) },
      }); // 00:00 on the first day
      await ctx.prisma.trackLike.create({
        data: { userId: fans[0].user.id, trackId: t1, createdAt: at(0) },
      });
      await ctx.prisma.trackLike.create({
        data: { userId: fans[1].user.id, trackId: t1, createdAt: at(8) },
      });
      await ctx.prisma.track.update({
        where: { id: t1 },
        data: { playCount: 10 },
      });
      await ctx.prisma.track.update({
        where: { id: t2 },
        data: { playCount: 5 },
      });
      await createAlbum(ctx, artist.auth); // a draft does not count as published

      const s = (await get('summary')) as Body;
      expect(s).toMatchObject({
        period: 'week',
        from: addDays(today, -6),
        to: today,
        plays: { value: 8, previous: 4, changePct: 100 },
        uniqueListeners: { value: 2, previous: 1, changePct: 100 },
        newFollowers: { value: 2, previous: 0, changePct: null },
        newLikes: { value: 1, previous: 1, changePct: 0 },
        totals: { followers: 2, allTimePlays: 15, publishedAlbums: 1 },
      });
      const profile = await ctx.prisma.artistProfile.findUniqueOrThrow({
        where: { id: artistId },
      });
      expect(s.storage).toEqual({
        usedBytes: profile.storageUsedBytes,
        quotaBytes: profile.storageQuotaBytes,
        usedPct:
          Math.round(
            (profile.storageUsedBytes / profile.storageQuotaBytes) * 1000,
          ) / 10,
      });
    });

    it('day and month periods; changePct rounded to one decimal; null when previous is 0', async () => {
      await stat(t1, 0, 4);
      await stat(t1, 1, 3); // yesterday = previous day
      await stat(t1, 29, 2);
      await stat(t1, 30, 9); // previous month window
      const day = (await get('summary?period=day')) as Body;
      expect(day).toMatchObject({
        period: 'day',
        from: today,
        to: today,
        plays: { value: 4, previous: 3, changePct: 33.3 },
      });
      const month = (await get('summary?period=month')) as Body;
      expect(month).toMatchObject({
        from: addDays(today, -29),
        plays: { value: 9, previous: 9, changePct: 0 },
      });
      const empty = (await get('summary?period=week', other)) as Body;
      expect(empty.plays).toEqual({ value: 0, previous: 0, changePct: null });
      await http()
        .get('/api/artist/analytics/summary?period=year')
        .set(artist.auth)
        .expect(400);
    });
  });

  describe('series', () => {
    it('plays: 30 zero-filled days by default with the right values', async () => {
      await stat(t1, 0, 5);
      await stat(t2, 0, 2);
      await stat(t1, 29, 7);
      await stat(t1, 30, 100); // outside
      const series = (await get('plays')) as Body[];
      expect(series).toHaveLength(30);
      expect(series[0]).toEqual({ date: addDays(today, -29), value: 7 });
      expect(series[29]).toEqual({ date: today, value: 7 });
      expect(series.slice(1, 29).every((d) => d.value === 0)).toBe(true);
    });

    it('plays: custom range; from > to 400; more than 366 days 400; exactly 366 ok; bad date 400', async () => {
      await stat(t1, 3, 4);
      const range = `from=${addDays(today, -4)}&to=${addDays(today, -2)}`;
      expect(await get(`plays?${range}`)).toEqual([
        { date: addDays(today, -4), value: 0 },
        { date: addDays(today, -3), value: 4 },
        { date: addDays(today, -2), value: 0 },
      ]);
      await http()
        .get(
          `/api/artist/analytics/plays?from=${today}&to=${addDays(today, -1)}`,
        )
        .set(artist.auth)
        .expect(400);
      await http()
        .get(
          `/api/artist/analytics/plays?from=${addDays(today, -366)}&to=${today}`,
        )
        .set(artist.auth)
        .expect(400);
      expect(
        (await get(`plays?from=${addDays(today, -365)}&to=${today}`)) as Body[],
      ).toHaveLength(366);
      await http()
        .get('/api/artist/analytics/plays?from=2026-02-30')
        .set(artist.auth)
        .expect(400);
    });

    it('followers: bucketed by Jakarta day, zero-filled', async () => {
      const artistId = artist.user.artist!.id;
      await ctx.prisma.follow.create({
        data: { userId: fans[0].user.id, artistId, createdAt: at(2, 23) },
      }); // 23:00 Jakarta
      await ctx.prisma.follow.create({
        data: { userId: fans[1].user.id, artistId, createdAt: at(2, 1) },
      });
      await ctx.prisma.follow.create({
        data: { userId: fans[2].user.id, artistId, createdAt: at(0) },
      });
      const series = (await get(
        `followers?from=${addDays(today, -2)}&to=${today}`,
      )) as Body[];
      expect(series).toEqual([
        { date: addDays(today, -2), value: 2 },
        { date: addDays(today, -1), value: 0 },
        { date: today, value: 1 },
      ]);
    });

    it('top tracks: ordered by plays in the range, limited; includes hidden tracks (owner view)', async () => {
      await stat(t1, 1, 3);
      await stat(t2, 1, 4);
      await stat(t2, 2, 4);
      await stat(t1, 40, 99); // outside the default range
      await http()
        .patch(`/api/tracks/${t2}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      const top = (await get('top-tracks')) as Body[];
      expect(
        top.map((r) => [(r.track as Body).id, r.plays] as unknown[]),
      ).toEqual([
        [t2, 8],
        [t1, 3],
      ]);
      expect(
        ((await get('top-tracks?limit=1')) as Body[]).map(
          (r) => r.plays as unknown,
        ),
      ).toEqual([8]);
      await http()
        .get('/api/artist/analytics/top-tracks?limit=51')
        .set(artist.auth)
        .expect(400);
    });
  });

  describe('status breakdown and alerts', () => {
    it('status breakdown is zero-filled and skips soft-deleted albums', async () => {
      await createAlbum(ctx, artist.auth);
      await createAlbum(ctx, artist.auth, {
        title: 'Second Draft',
        type: 'EP',
        genreId: 2,
        releaseDate: '2026-01-01',
      });
      expect(await get('status-breakdown')).toEqual({
        DRAFT: 2,
        PENDING_REVIEW: 0,
        PUBLISHED: 1,
        REJECTED: 0,
        TAKEN_DOWN: 0,
      });
      expect(await get('status-breakdown', other)).toEqual({
        DRAFT: 0,
        PENDING_REVIEW: 0,
        PUBLISHED: 0,
        REJECTED: 0,
        TAKEN_DOWN: 0,
      });
    });

    it('no alerts for a healthy artist', async () => {
      expect(await get('alerts')).toEqual([]);
    });

    it('storage alert: warning at 95%, critical at 100%', async () => {
      const artistId = artist.user.artist!.id;
      const { storageQuotaBytes } =
        await ctx.prisma.artistProfile.findUniqueOrThrow({
          where: { id: artistId },
        });
      await ctx.prisma.artistProfile.update({
        where: { id: artistId },
        data: { storageUsedBytes: Math.round(storageQuotaBytes * 0.95) },
      });
      expect(await get('alerts')).toEqual([
        {
          type: 'STORAGE',
          severity: 'warning',
          message: 'Storage is 95% full',
        },
      ]);
      await ctx.prisma.artistProfile.update({
        where: { id: artistId },
        data: { storageUsedBytes: storageQuotaBytes },
      });
      expect(((await get('alerts')) as Body[])[0]).toMatchObject({
        type: 'STORAGE',
        severity: 'critical',
      });
    });

    it('play drop: >= 10 plays the previous week and under half this week; not for smaller tracks', async () => {
      await stat(t1, 10, 12); // previous week 12
      await stat(t1, 2, 5); // this week 5 < 6
      await stat(t2, 9, 9); // previous week 9: below the minimum
      const alerts = (await get('alerts')) as Body[];
      expect(alerts).toEqual([
        {
          type: 'PLAY_DROP',
          severity: 'warning',
          message: '"Track 1" fell from 12 to 5 plays week over week',
          trackId: t1,
        },
      ]);
      await stat(t1, 1, 1); // now 6 = exactly half: no longer a drop
      expect(await get('alerts')).toEqual([]);
    });

    it('rejected: albums rejected in the last 30 days that are still rejected', async () => {
      const make = async (title: string) => {
        const album = await createAlbum(ctx, artist.auth, {
          title,
          type: 'SINGLE',
          genreId: 1,
          releaseDate: '2026-01-01',
        });
        await uploadCover(ctx, artist.auth, album.id as string);
        await uploadTrack(ctx, artist.auth, album.id as string);
        await http()
          .post(`/api/albums/${album.id}/submit`)
          .set(artist.auth)
          .send({ confirmRights: true })
          .expect(200);
        await http()
          .post(`/api/admin/releases/${album.id}/reject`)
          .set(admin.auth)
          .send({ reason: 'Please fix the artwork first.' })
          .expect(200);
        return album.id as string;
      };
      const recent = await make('Recent Reject');
      const old = await make('Old Reject');
      const reopened = await make('Reopened');
      await ctx.prisma.releaseStatusLog.updateMany({
        where: { albumId: old, toStatus: 'REJECTED' },
        data: { createdAt: at(30) },
      });
      await http()
        .post(`/api/albums/${reopened}/reopen`)
        .set(artist.auth)
        .expect(200);

      expect(await get('alerts')).toEqual([
        {
          type: 'REJECTED',
          severity: 'warning',
          message:
            '"Recent Reject" was rejected; see the status log for the reason',
          albumId: recent,
        },
      ]);
    });
  });

  describe('access', () => {
    it('listener 403; anonymous 401', async () => {
      await http()
        .get('/api/artist/analytics/summary')
        .set(fans[0].auth)
        .expect(403);
      await http().get('/api/artist/analytics/summary').expect(401);
    });

    it('artist with own id 200, with another artist id 403', async () => {
      await http()
        .get(`/api/artist/analytics/summary?artistId=${artist.user.artist!.id}`)
        .set(artist.auth)
        .expect(200);
      await http()
        .get(`/api/artist/analytics/plays?artistId=${other.user.artist!.id}`)
        .set(artist.auth)
        .expect(403);
    });

    it('admin without artistId 400; with artistId 200 for that artist; unknown 404; non-UUID 400', async () => {
      await stat(t1, 0, 6);
      await http()
        .get('/api/artist/analytics/summary')
        .set(admin.auth)
        .expect(400);
      const s = (await get(
        `summary?artistId=${artist.user.artist!.id}`,
        admin,
      )) as Body;
      expect((s.plays as Body).value).toBe(6);
      await http()
        .get(`/api/artist/analytics/alerts?artistId=${randomUUID()}`)
        .set(admin.auth)
        .expect(404);
      await http()
        .get('/api/artist/analytics/alerts?artistId=abc')
        .set(admin.auth)
        .expect(400);
    });
  });
});
