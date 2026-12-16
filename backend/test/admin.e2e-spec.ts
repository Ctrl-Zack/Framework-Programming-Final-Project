import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  PASSWORD,
  resetDb,
} from './utils/app';
import { Body, createAlbum } from './utils/catalog';
import { createPublishedAlbum } from './utils/factories';

type User = Awaited<ReturnType<typeof createUser>>;

describe('Reports and user admin (US-08)', () => {
  let ctx: Ctx;
  let listener: User;
  let artist: User;
  let admin: User;
  let published: { album: Body; tracks: Body[] };
  const http = () => request(ctx.app.getHttpServer());
  const report = (body: object, who: User = listener) =>
    http().post('/api/reports').set(who.auth).send(body);
  const login = (email: string) =>
    http().post('/api/auth/login').send({ email, password: PASSWORD });

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    listener = await createUser(ctx, { username: 'adm_listener' });
    artist = await createUser(ctx, { role: 'ARTIST', username: 'adm_artist' });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'adm_admin' });
    published = await createPublishedAlbum(ctx, artist, admin, {
      tracks: 1,
      seconds: 6,
    });
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('reports', () => {
    it('report a track 201 with the Report shape', async () => {
      const res = await report({
        targetType: 'TRACK',
        targetId: published.tracks[0].id as string,
        reason: 'COPYRIGHT',
        details: ' <i>Sounds</i> like my song ',
      }).expect(201);
      expect(res.body as Body).toMatchObject({
        targetType: 'TRACK',
        targetId: published.tracks[0].id as string,
        reason: 'COPYRIGHT',
        details: 'Sounds like my song',
        status: 'OPEN',
        reporter: { username: 'adm_listener' },
        resolver: null,
        resolutionNote: null,
        resolvedAt: null,
      });
    });

    it('report an album and a public playlist 201', async () => {
      await report({
        targetType: 'ALBUM',
        targetId: published.album.id as string,
        reason: 'OFFENSIVE',
      }).expect(201);
      const pl = (
        await http()
          .post('/api/playlists')
          .set(artist.auth)
          .send({ title: 'Spam Mix', visibility: 'PUBLIC' })
          .expect(201)
      ).body as Body;
      await report({
        targetType: 'PLAYLIST',
        targetId: pl.id as string,
        reason: 'SPAM',
      }).expect(201);
    });

    it('unknown target 404; targets the reporter cannot see 404 (ADR-043); the owner can report their own draft', async () => {
      await report({
        targetType: 'TRACK',
        targetId: randomUUID(),
        reason: 'SPAM',
      }).expect(404);
      const draft = await createAlbum(ctx, artist.auth);
      await report({
        targetType: 'ALBUM',
        targetId: draft.id as string,
        reason: 'SPAM',
      }).expect(404);
      const priv = (
        await http()
          .post('/api/playlists')
          .set(artist.auth)
          .send({ title: 'Secret' })
          .expect(201)
      ).body as Body;
      await report({
        targetType: 'PLAYLIST',
        targetId: priv.id as string,
        reason: 'SPAM',
      }).expect(404);
      await report(
        { targetType: 'ALBUM', targetId: draft.id as string, reason: 'OTHER' },
        artist,
      ).expect(201);
    });

    it('validation 400: bad type, bad reason, details over 1000; anonymous 401', async () => {
      const targetId = published.tracks[0].id as string;
      await report({ targetType: 'USER', targetId, reason: 'SPAM' }).expect(
        400,
      );
      await report({ targetType: 'TRACK', targetId, reason: 'BORING' }).expect(
        400,
      );
      await report({
        targetType: 'TRACK',
        targetId,
        reason: 'OTHER',
        details: 'x'.repeat(1001),
      }).expect(400);
      await http()
        .post('/api/reports')
        .send({ targetType: 'TRACK', targetId, reason: 'SPAM' })
        .expect(401);
    });

    it('listener lists reports 403; admin lists with filters, newest first', async () => {
      const a = (
        await report({
          targetType: 'TRACK',
          targetId: published.tracks[0].id as string,
          reason: 'SPAM',
        }).expect(201)
      ).body as Body;
      const b = (
        await report({
          targetType: 'ALBUM',
          targetId: published.album.id as string,
          reason: 'COPYRIGHT',
        }).expect(201)
      ).body as Body;
      await http().get('/api/admin/reports').set(listener.auth).expect(403);
      const list = async (q = '') =>
        (
          (
            (
              await http()
                .get(`/api/admin/reports${q}`)
                .set(admin.auth)
                .expect(200)
            ).body as Body
          ).data as Body[]
        ).map((r) => r.id as unknown);
      expect(await list()).toEqual([b.id, a.id]);
      expect(await list('?reason=SPAM')).toEqual([a.id]);
      expect(await list('?status=DISMISSED')).toEqual([]);
      await http()
        .get('/api/admin/reports?status=CLOSED')
        .set(admin.auth)
        .expect(400);
    });

    it('admin resolves 200 with resolver and time; resolve again 409; unknown 404; bad status 400', async () => {
      const r = (
        await report({
          targetType: 'TRACK',
          targetId: published.tracks[0].id as string,
          reason: 'SPAM',
        }).expect(201)
      ).body as Body;
      const res = await http()
        .patch(`/api/admin/reports/${r.id}`)
        .set(admin.auth)
        .send({ status: 'ACTION_TAKEN', note: 'Track hidden.' })
        .expect(200);
      expect(res.body as Body).toMatchObject({
        status: 'ACTION_TAKEN',
        resolutionNote: 'Track hidden.',
        resolver: { username: 'adm_admin' },
      });
      expect((res.body as Body).resolvedAt).not.toBeNull();

      await http()
        .patch(`/api/admin/reports/${r.id}`)
        .set(admin.auth)
        .send({ status: 'DISMISSED' })
        .expect(409);
      await http()
        .patch(`/api/admin/reports/${randomUUID()}`)
        .set(admin.auth)
        .send({ status: 'DISMISSED' })
        .expect(404);
      await http()
        .patch(`/api/admin/reports/${r.id}`)
        .set(admin.auth)
        .send({ status: 'OPEN' })
        .expect(400);
      await http()
        .patch(`/api/admin/reports/${r.id}`)
        .set(listener.auth)
        .send({ status: 'DISMISSED' })
        .expect(403);
    });
  });

  describe('users', () => {
    it('lists users with q (username or email, case-insensitive), role and suspended filters; no secrets', async () => {
      const usernames = async (q: string) =>
        (
          (
            (
              await http()
                .get(`/api/admin/users${q}`)
                .set(admin.auth)
                .expect(200)
            ).body as Body
          ).data as Body[]
        ).map((u) => u.username as unknown);
      expect((await usernames('')).sort()).toEqual([
        'adm_admin',
        'adm_artist',
        'adm_listener',
      ]);
      expect(await usernames('?q=LISTEN')).toEqual(['adm_listener']);
      expect(await usernames('?q=adm_artist@TEST.LOCAL')).toEqual([
        'adm_artist',
      ]);
      expect(await usernames('?role=ARTIST')).toEqual(['adm_artist']);
      expect(await usernames('?suspended=true')).toEqual([]);
      await http()
        .get('/api/admin/users?suspended=maybe')
        .set(admin.auth)
        .expect(400);
      await http().get('/api/admin/users').set(listener.auth).expect(403);

      const [user] = (
        (
          await http()
            .get('/api/admin/users?q=adm_listener')
            .set(admin.auth)
            .expect(200)
        ).body as Body
      ).data as Body[];
      expect(Object.keys(user).sort()).toEqual([
        'avatarUrl',
        'createdAt',
        'displayName',
        'email',
        'emailVerified',
        'id',
        'role',
        'suspended',
        'username',
      ]);
    });

    it('suspend 200: /auth/me 403 at once, refresh 401, login 403; unsuspend 200 and login works', async () => {
      const session = await login('adm_listener@test.local').expect(200);
      const cookie = session.headers['set-cookie'] as unknown as string[];

      const res = await http()
        .patch(`/api/admin/users/${listener.user.id}`)
        .set(admin.auth)
        .send({ suspended: true })
        .expect(200);
      expect(res.body as Body).toMatchObject({
        username: 'adm_listener',
        suspended: true,
      });
      await http().get('/api/auth/me').set(listener.auth).expect(403);
      await http().post('/api/auth/refresh').set('Cookie', cookie).expect(401);
      expect(
        await ctx.prisma.refreshToken.count({
          where: { userId: listener.user.id, revokedAt: null },
        }),
      ).toBe(0);
      await login('adm_listener@test.local').expect(403);
      expect(
        (
          (
            await http()
              .get('/api/admin/users?suspended=true')
              .set(admin.auth)
              .expect(200)
          ).body as Body
        ).data,
      ).toHaveLength(1);

      await http()
        .patch(`/api/admin/users/${listener.user.id}`)
        .set(admin.auth)
        .send({ suspended: false })
        .expect(200);
      await login('adm_listener@test.local').expect(200);
      await http().get('/api/auth/me').set(listener.auth).expect(200);
    });

    it('suspend self 409; unknown user 404; non-boolean 400; non-admin 403', async () => {
      await http()
        .patch(`/api/admin/users/${admin.user.id}`)
        .set(admin.auth)
        .send({ suspended: true })
        .expect(409);
      await http()
        .patch(`/api/admin/users/${randomUUID()}`)
        .set(admin.auth)
        .send({ suspended: true })
        .expect(404);
      await http()
        .patch(`/api/admin/users/${listener.user.id}`)
        .set(admin.auth)
        .send({ suspended: 'yes' })
        .expect(400);
      await http()
        .patch(`/api/admin/users/${artist.user.id}`)
        .set(listener.auth)
        .send({ suspended: true })
        .expect(403);
    });
  });

  describe('stats', () => {
    it('zero-filled counts by role and status, open reports, plays today', async () => {
      await createAlbum(ctx, artist.auth); // one DRAFT
      await report({
        targetType: 'TRACK',
        targetId: published.tracks[0].id as string,
        reason: 'SPAM',
      }).expect(201);
      await http()
        .post(`/api/tracks/${published.tracks[0].id}/plays`)
        .set(listener.auth)
        .send({ listenedSec: 6 })
        .expect(200);

      const stats = (
        await http().get('/api/admin/stats').set(admin.auth).expect(200)
      ).body as Body;
      expect(stats).toEqual({
        usersByRole: { LISTENER: 1, ARTIST: 1, ADMIN: 1 },
        albumsByStatus: {
          DRAFT: 1,
          PENDING_REVIEW: 0,
          PUBLISHED: 1,
          REJECTED: 0,
          TAKEN_DOWN: 0,
        },
        openReports: 1,
        playsToday: 1,
      });
      await http().get('/api/admin/stats').set(artist.auth).expect(403);
    });
  });
});
