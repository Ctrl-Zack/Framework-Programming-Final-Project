import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { join } from 'path';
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
  PASSWORD,
  resetDb,
} from './utils/app';
import { Body, createAlbum, uploadTrack } from './utils/catalog';
import { createPublishedAlbum } from './utils/factories';

type User = Awaited<ReturnType<typeof createUser>>;

describe('Library, history and account deletion (US-09, US-12)', () => {
  let ctx: Ctx;
  let fan: User;
  let artist: User;
  let other: User; // second artist
  let admin: User;
  let rock: { album: Body; tracks: Body[] }; // artist, genre 1, 2 tracks
  let jazz: { album: Body; tracks: Body[] }; // other, genre 4, 1 track
  const http = () => request(ctx.app.getHttpServer());
  const ids = (body: unknown, key = 'id') =>
    ((body as Body).data as Body[]).map((r) => r[key] as unknown);

  /** Inserts a play directly, at a chosen time. */
  const insertPlay = (user: User | null, trackId: string, playedAt: Date) =>
    ctx.prisma.play.create({
      data: {
        trackId,
        userId: user?.user.id ?? null,
        listenerKey: user ? `u:${user.user.id}` : 'g:test',
        listenedSec: 30,
        playedAt,
      },
    });

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    fan = await createUser(ctx, { username: 'lib_fan' });
    artist = await createUser(ctx, {
      role: 'ARTIST',
      username: 'lib_artist',
      artistName: 'Lib Artist',
    });
    other = await createUser(ctx, {
      role: 'ARTIST',
      username: 'lib_other',
      artistName: 'Other Artist',
    });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'lib_admin' });
    rock = await createPublishedAlbum(ctx, artist, admin, {
      tracks: 2,
      seconds: 6,
      title: 'Rock Tape',
      genreId: 1,
    });
    jazz = await createPublishedAlbum(ctx, other, admin, {
      tracks: 1,
      seconds: 6,
      title: 'Jazz Tape',
      genreId: 4,
    });
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('likes', () => {
    it('like twice 204 and one row; unlike 204 (twice too)', async () => {
      const id = rock.tracks[0].id as string;
      await http().put(`/api/me/likes/tracks/${id}`).set(fan.auth).expect(204);
      await http().put(`/api/me/likes/tracks/${id}`).set(fan.auth).expect(204);
      expect(
        await ctx.prisma.trackLike.count({ where: { userId: fan.user.id } }),
      ).toBe(1);
      await http()
        .delete(`/api/me/likes/tracks/${id}`)
        .set(fan.auth)
        .expect(204);
      await http()
        .delete(`/api/me/likes/tracks/${id}`)
        .set(fan.auth)
        .expect(204);
      expect(await ctx.prisma.trackLike.count()).toBe(0);
    });

    it('like a draft, hidden or unknown track 404; anonymous 401; non-UUID 400', async () => {
      const draft = await createAlbum(ctx, artist.auth);
      const draftTrack = await uploadTrack(
        ctx,
        artist.auth,
        draft.id as string,
      );
      await http()
        .put(`/api/me/likes/tracks/${draftTrack.id}`)
        .set(fan.auth)
        .expect(404);
      await http()
        .patch(`/api/tracks/${rock.tracks[1].id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      await http()
        .put(`/api/me/likes/tracks/${rock.tracks[1].id}`)
        .set(fan.auth)
        .expect(404);
      await http()
        .put(`/api/me/likes/tracks/${randomUUID()}`)
        .set(fan.auth)
        .expect(404);
      await http().put(`/api/me/likes/tracks/${rock.tracks[0].id}`).expect(401);
      await http().put('/api/me/likes/tracks/nope').set(fan.auth).expect(400);
    });

    it('liked list: newest first, paginated, hides tracks that are no longer public (ADR-043)', async () => {
      for (const t of [rock.tracks[0], rock.tracks[1], jazz.tracks[0]]) {
        await http()
          .put(`/api/me/likes/tracks/${t.id}`)
          .set(fan.auth)
          .expect(204);
      }
      // Give the likes distinct, known times.
      const likes = [rock.tracks[0], rock.tracks[1], jazz.tracks[0]];
      for (const [i, t] of likes.entries()) {
        await ctx.prisma.trackLike.update({
          where: {
            userId_trackId: { userId: fan.user.id, trackId: t.id as string },
          },
          data: { createdAt: new Date(Date.now() - (3 - i) * 60_000) },
        });
      }
      const page1 = (
        await http()
          .get('/api/me/likes/tracks?limit=2')
          .set(fan.auth)
          .expect(200)
      ).body as Body;
      expect(ids(page1)).toEqual([jazz.tracks[0].id, rock.tracks[1].id]);
      expect(page1.meta).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      expect(
        ids(
          (
            await http()
              .get('/api/me/likes/tracks?page=2&limit=2')
              .set(fan.auth)
              .expect(200)
          ).body,
        ),
      ).toEqual([rock.tracks[0].id]);

      await http()
        .patch(`/api/tracks/${rock.tracks[1].id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      const after = (
        await http().get('/api/me/likes/tracks').set(fan.auth).expect(200)
      ).body as Body;
      expect(ids(after)).toEqual([jazz.tracks[0].id, rock.tracks[0].id]);
      expect(await ctx.prisma.trackLike.count()).toBe(3); // the row stays
    });

    it('check: returns the liked subset; more than 100 ids, empty or non-UUID 400', async () => {
      await http()
        .put(`/api/me/likes/tracks/${rock.tracks[0].id}`)
        .set(fan.auth)
        .expect(204);
      const q = [rock.tracks[0].id, rock.tracks[1].id, randomUUID()].join(',');
      expect(
        (
          await http()
            .get(`/api/me/likes/tracks/check?ids=${q}`)
            .set(fan.auth)
            .expect(200)
        ).body,
      ).toEqual({ likedIds: [rock.tracks[0].id] });
      const many = Array.from({ length: 101 }, () => randomUUID()).join(',');
      await http()
        .get(`/api/me/likes/tracks/check?ids=${many}`)
        .set(fan.auth)
        .expect(400);
      await http().get('/api/me/likes/tracks/check').set(fan.auth).expect(400);
      await http()
        .get('/api/me/likes/tracks/check?ids=abc,def')
        .set(fan.auth)
        .expect(400);
    });
  });

  describe('saved albums and follows', () => {
    it('save 204 (idempotent), listed, unsave 204; draft album 404; taken-down album leaves the list', async () => {
      await http()
        .put(`/api/me/saved-albums/${rock.album.id}`)
        .set(fan.auth)
        .expect(204);
      await http()
        .put(`/api/me/saved-albums/${rock.album.id}`)
        .set(fan.auth)
        .expect(204);
      await http()
        .put(`/api/me/saved-albums/${jazz.album.id}`)
        .set(fan.auth)
        .expect(204);
      const list = (
        await http().get('/api/me/saved-albums').set(fan.auth).expect(200)
      ).body as Body;
      expect((list.meta as Body).total).toBe(2);
      expect((list.data as Body[])[0]).not.toHaveProperty('status');

      const draft = await createAlbum(ctx, artist.auth);
      await http()
        .put(`/api/me/saved-albums/${draft.id}`)
        .set(fan.auth)
        .expect(404);

      await http()
        .post(`/api/albums/${jazz.album.id}/unpublish`)
        .set(other.auth)
        .expect(200);
      expect(
        ids(
          (await http().get('/api/me/saved-albums').set(fan.auth).expect(200))
            .body,
        ),
      ).toEqual([rock.album.id]);
      await http()
        .delete(`/api/me/saved-albums/${rock.album.id}`)
        .set(fan.auth)
        .expect(204);
      await http()
        .delete(`/api/me/saved-albums/${jazz.album.id}`)
        .set(fan.auth)
        .expect(204); // works although taken down
      expect(await ctx.prisma.albumSave.count()).toBe(0);
    });

    it('follow 204 (idempotent) raises followerCount; follow self 409; unknown artist 404; unfollow 204', async () => {
      const artistId = artist.user.artist!.id;
      await http()
        .put(`/api/me/following/${artistId}`)
        .set(fan.auth)
        .expect(204);
      await http()
        .put(`/api/me/following/${artistId}`)
        .set(fan.auth)
        .expect(204);
      await http()
        .put(`/api/me/following/${artistId}`)
        .set(other.auth)
        .expect(204);
      const list = (
        await http().get('/api/me/following').set(fan.auth).expect(200)
      ).body as Body;
      expect(
        (list.data as Body[]).map(
          (a) => [a.artistName, a.followerCount] as unknown[],
        ),
      ).toEqual([['Lib Artist', 2]]);

      const self = await http()
        .put(`/api/me/following/${artistId}`)
        .set(artist.auth)
        .expect(409);
      expect((self.body as Body).message).toBe('You cannot follow yourself');
      await http()
        .put(`/api/me/following/${randomUUID()}`)
        .set(fan.auth)
        .expect(404);
      await http()
        .delete(`/api/me/following/${artistId}`)
        .set(fan.auth)
        .expect(204);
      expect(
        (
          (
            (await http().get('/api/me/following').set(fan.auth).expect(200))
              .body as Body
          ).meta as Body
        ).total,
      ).toBe(0);
    });
  });

  describe('history and top stats', () => {
    it('history newest first, with inclusive Jakarta date range and genre filters; keeps hidden tracks (ADR-043)', async () => {
      const today = jakartaDateKey();
      const at = (daysAgo: number, hour = 10) =>
        new Date(
          jakartaDayStartUtc(addDays(today, -daysAgo)).getTime() +
            hour * 3600_000,
        );
      const p1 = await insertPlay(fan, rock.tracks[0].id as string, at(5));
      const p2 = await insertPlay(fan, jazz.tracks[0].id as string, at(3));
      const p3 = await insertPlay(fan, rock.tracks[1].id as string, at(1, 23)); // 23:00 Jakarta, still that day
      await insertPlay(artist, rock.tracks[0].id as string, at(1)); // someone else's

      const res = (
        await http().get('/api/me/history').set(fan.auth).expect(200)
      ).body as Body;
      expect(ids(res, 'playId')).toEqual([p3.id, p2.id, p1.id]);
      expect((res.data as Body[])[0]).toEqual({
        playId: p3.id,
        playedAt: p3.playedAt.toISOString(),
        listenedSec: 30,
        track: expect.objectContaining({
          id: rock.tracks[1].id as string,
        }) as unknown,
      });

      const range = `from=${addDays(today, -3)}&to=${addDays(today, -1)}`;
      expect(
        ids(
          (
            await http()
              .get(`/api/me/history?${range}`)
              .set(fan.auth)
              .expect(200)
          ).body,
          'playId',
        ),
      ).toEqual([p3.id, p2.id]);
      expect(
        ids(
          (
            await http()
              .get(`/api/me/history?to=${addDays(today, -5)}`)
              .set(fan.auth)
              .expect(200)
          ).body,
          'playId',
        ),
      ).toEqual([p1.id]);
      expect(
        ids(
          (
            await http()
              .get('/api/me/history?genreId=4')
              .set(fan.auth)
              .expect(200)
          ).body,
          'playId',
        ),
      ).toEqual([p2.id]);
      await http()
        .get(`/api/me/history?from=${today}&to=${addDays(today, -1)}`)
        .set(fan.auth)
        .expect(400);
      await http()
        .get('/api/me/history?from=yesterday')
        .set(fan.auth)
        .expect(400);

      await http()
        .patch(`/api/tracks/${rock.tracks[1].id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      expect(
        (
          (await http().get('/api/me/history').set(fan.auth).expect(200))
            .body as Body
        ).data,
      ).toHaveLength(3);
    });

    it('top stats: tracks and artists ranked by plays in the last 30 days; older plays and hidden tracks ignored', async () => {
      const now = Date.now();
      const ago = (days: number) => new Date(now - days * 24 * 3600_000);
      for (let i = 0; i < 3; i++)
        await insertPlay(fan, jazz.tracks[0].id as string, ago(i + 1));
      for (let i = 0; i < 2; i++)
        await insertPlay(fan, rock.tracks[0].id as string, ago(i + 1));
      for (let i = 0; i < 2; i++)
        await insertPlay(fan, rock.tracks[1].id as string, ago(i + 1));
      for (let i = 0; i < 5; i++)
        await insertPlay(fan, rock.tracks[1].id as string, ago(31)); // too old
      await insertPlay(artist, rock.tracks[0].id as string, ago(1)); // someone else's

      const top = (
        await http().get('/api/me/stats/top').set(fan.auth).expect(200)
      ).body as Body;
      expect(
        (top.tracks as Body[]).map(
          (t) => [(t.track as Body).title, t.plays] as unknown[],
        ),
      ).toEqual([
        ['Track 1', 3], // jazz track 1
        ['Track 1', 2], // rock track 1 (tie with Track 2 broken by title)
        ['Track 2', 2],
      ]);
      expect(((top.tracks as Body[])[0].track as Body).id).toBe(
        jazz.tracks[0].id,
      );
      expect(
        (top.artists as Body[]).map(
          (a) => [(a.artist as Body).artistName, a.plays] as unknown[],
        ),
      ).toEqual([
        ['Lib Artist', 4],
        ['Other Artist', 3],
      ]);

      await http()
        .patch(`/api/tracks/${jazz.tracks[0].id}/visibility`)
        .set(other.auth)
        .send({ hidden: true })
        .expect(200);
      const after = (
        await http().get('/api/me/stats/top').set(fan.auth).expect(200)
      ).body as Body;
      expect(
        (after.artists as Body[]).map(
          (a) => (a.artist as Body).artistName as unknown,
        ),
      ).toEqual(['Lib Artist']);
      expect(
        (await http().get('/api/me/stats/top').set(admin.auth).expect(200))
          .body,
      ).toEqual({ tracks: [], artists: [] });
    });
  });

  describe('account deletion', () => {
    it('wrong password 403; missing password 400; nothing deleted', async () => {
      await http()
        .delete('/api/me')
        .set(fan.auth)
        .send({ password: 'Wrong#Pass1' })
        .expect(403);
      await http().delete('/api/me').set(fan.auth).send({}).expect(400);
      expect(await ctx.prisma.user.count({ where: { id: fan.user.id } })).toBe(
        1,
      );
    });

    it('a listener: 204, login 401, plays anonymised, artist playCount and daily stats unchanged', async () => {
      const id = rock.tracks[0].id as string;
      await http()
        .post(`/api/tracks/${id}/plays`)
        .set(fan.auth)
        .send({ listenedSec: 6 })
        .expect(200);
      await insertPlay(fan, id, new Date(Date.now() - 3600_000));
      await http()
        .post('/api/playlists')
        .set(fan.auth)
        .send({ title: 'Mine' })
        .expect(201);
      await http().put(`/api/me/likes/tracks/${id}`).set(fan.auth).expect(204);
      const statBefore = await ctx.prisma.trackDailyStat.findUniqueOrThrow({
        where: {
          trackId_date: { trackId: id, date: dateKeyToDate(jakartaDateKey()) },
        },
      });

      const res = await http()
        .delete('/api/me')
        .set(fan.auth)
        .send({ password: PASSWORD })
        .expect(204);
      expect(String(res.headers['set-cookie'])).toContain('ritmo_rt=;');

      await http()
        .post('/api/auth/login')
        .send({ email: 'lib_fan@test.local', password: PASSWORD })
        .expect(401);
      await http().get('/api/auth/me').set(fan.auth).expect(401);
      const plays = await ctx.prisma.play.findMany({ where: { trackId: id } });
      expect(plays).toHaveLength(2);
      expect(plays.every((p) => p.userId === null)).toBe(true);
      expect(new Set(plays.map((p) => p.listenerKey)).size).toBe(1); // still one (anonymous) listener
      expect(plays[0].listenerKey).toMatch(/^deleted:[0-9a-f-]{36}$/);
      expect(
        (await ctx.prisma.track.findUniqueOrThrow({ where: { id } })).playCount,
      ).toBe(1);
      expect(
        await ctx.prisma.trackDailyStat.findUniqueOrThrow({
          where: {
            trackId_date: {
              trackId: id,
              date: dateKeyToDate(jakartaDateKey()),
            },
          },
        }),
      ).toEqual(statBefore);
      expect(await ctx.prisma.playlist.count()).toBe(0);
      expect(await ctx.prisma.trackLike.count()).toBe(0);
    });

    it('an artist: albums, tracks, file rows and files on disk are removed; other artists untouched', async () => {
      const assets = await ctx.prisma.fileAsset.findMany({
        where: { ownerId: artist.user.id },
      });
      expect(assets.length).toBeGreaterThan(0);
      const paths = assets.map((a) =>
        join(process.cwd(), process.env.UPLOAD_DIR!, a.storedPath),
      );
      expect(paths.every((p) => existsSync(p))).toBe(true);

      await http()
        .delete('/api/me')
        .set(artist.auth)
        .send({ password: PASSWORD })
        .expect(204);
      expect(
        await ctx.prisma.album.count({
          where: { id: rock.album.id as string },
        }),
      ).toBe(0);
      expect(
        await ctx.prisma.track.count({
          where: { albumId: rock.album.id as string },
        }),
      ).toBe(0);
      expect(
        await ctx.prisma.fileAsset.count({
          where: { ownerId: artist.user.id },
        }),
      ).toBe(0);
      expect(paths.some((p) => existsSync(p))).toBe(false);
      await http().get(`/api/albums/${jazz.album.id}`).expect(200);
    });
  });
});
