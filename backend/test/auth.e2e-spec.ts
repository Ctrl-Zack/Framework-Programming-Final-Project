import { EventEmitter2 } from '@nestjs/event-emitter';
import request from 'supertest';
import { AuthEmailEvent, EVENTS } from '../src/common/events';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  PASSWORD,
  resetDb,
} from './utils/app';

type Body = Record<string, any>;

const NEW_PASSWORD = 'N3w#Password';
const valid = {
  email: 'Alice@Example.com',
  username: 'Alice_01',
  displayName: 'Alice',
  password: 'Str0ng#Pass',
};

/** The refresh cookie pair `ritmo_rt=<value>` from a response, for sending back. */
function rtCookie(res: request.Response): string {
  const all = res.headers['set-cookie'] as unknown as string[] | undefined;
  const found = all?.find((c) => c.startsWith('ritmo_rt='));
  if (!found) throw new Error('No ritmo_rt cookie set');
  return found.split(';')[0];
}

describe('Auth (US-01)', () => {
  let ctx: Ctx;
  const sent: { event: string; payload: AuthEmailEvent }[] = [];
  const http = () => request(ctx.app.getHttpServer());
  const register = (body: object = valid) =>
    http().post('/api/auth/register').send(body);
  const login = (email: string, password = PASSWORD) =>
    http().post('/api/auth/login').send({ email, password });
  const lastToken = (event: string) =>
    [...sent].reverse().find((s) => s.event === event)!.payload.token;

  beforeAll(async () => {
    ctx = await createTestApp();
    // Mail listeners arrive in B10; until then, capture the events to get the raw tokens.
    const events = ctx.app.get(EventEmitter2);
    for (const event of [EVENTS.authVerifyEmail, EVENTS.authPasswordReset]) {
      events.on(event, (payload: AuthEmailEvent) => {
        sent.push({ event, payload });
      });
    }
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ctx.mail.send.mockClear();
    sent.length = 0;
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('register', () => {
    it('201 creates a listener, lowercases email and username, never returns the hash', async () => {
      const res = await register().expect(201);
      const user = (res.body as Body).user as Body;
      expect(user).toMatchObject({
        email: 'alice@example.com',
        username: 'alice_01',
        displayName: 'Alice',
        role: 'LISTENER',
        emailVerified: false,
        avatarUrl: null,
        bio: null,
        artist: null,
        emailPrefs: { newReleases: true, weeklyReport: true },
      });
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/);
      expect(sent).toEqual([
        {
          event: EVENTS.authVerifyEmail,
          payload: expect.objectContaining({
            email: 'alice@example.com',
          }) as unknown,
        },
      ]);
    });

    it('strips HTML from the display name', async () => {
      const res = await register({
        ...valid,
        displayName: '<b>Alice</b><script>x()</script>',
      }).expect(201);
      expect(((res.body as Body).user as Body).displayName).toBe('Alice');
    });

    it('keeps &, <, >, quotes as plain text (no HTML entities stored) (ADR-045)', async () => {
      const res = await register({
        ...valid,
        displayName: `Tom & "Jerry" <i>x</i> 1 < 2 > 0 it's`,
      }).expect(201);
      expect(((res.body as Body).user as Body).displayName).toBe(
        `Tom & "Jerry" x 1 < 2 > 0 it's`,
      );
      const stored = await ctx.prisma.user.findFirstOrThrow({
        where: { username: valid.username.toLowerCase() },
      });
      expect(stored.displayName).toBe(`Tom & "Jerry" x 1 < 2 > 0 it's`);
    });

    it('400 for a weak password with a messages array', async () => {
      const res = await register({ ...valid, password: 'weakpass' }).expect(
        400,
      );
      expect(Array.isArray((res.body as Body).message)).toBe(true);
    });

    it('400 for a bad email', async () => {
      await register({ ...valid, email: 'not-an-email' }).expect(400);
    });

    it('400 for an unknown field', async () => {
      await register({ ...valid, role: 'ADMIN' }).expect(400);
    });

    it('409 for a duplicate email', async () => {
      await register().expect(201);
      const res = await register({ ...valid, username: 'other' }).expect(409);
      expect((res.body as Body).message).toContain('email');
    });

    it('409 for a duplicate username in a different case', async () => {
      await register().expect(201);
      const res = await register({
        ...valid,
        email: 'b@example.com',
        username: 'ALICE_01',
      }).expect(409);
      expect((res.body as Body).message).toContain('username');
    });

    it('with an artist name creates role ARTIST and a profile with a slug', async () => {
      const res = await register({ ...valid, artistName: 'Kaset Biru' }).expect(
        201,
      );
      const user = (res.body as Body).user as Body;
      expect(user.role).toBe('ARTIST');
      expect(user.artist).toMatchObject({
        artistName: 'Kaset Biru',
        slug: 'kaset-biru',
        storageUsedBytes: 0,
        storageQuotaBytes: 524288000,
      });
    });

    it('409 for a duplicate artist name (any case); a similar name gets a numbered slug', async () => {
      await register({ ...valid, artistName: 'Kaset Biru' }).expect(201);
      const dup = await register({
        ...valid,
        email: 'b@example.com',
        username: 'bob',
        artistName: 'KASET BIRU',
      }).expect(409);
      expect((dup.body as Body).message).toContain('artistName');

      const res = await register({
        ...valid,
        email: 'c@example.com',
        username: 'carol',
        artistName: 'Kaset Biru!',
      }).expect(201);
      expect(((res.body as Body).user as Body).artist).toMatchObject({
        slug: 'kaset-biru-2',
      });
    });
  });

  describe('login', () => {
    it('200 returns a token and sets an HttpOnly, SameSite=Strict refresh cookie on /api/auth', async () => {
      const { user } = await createUser(ctx);
      const res = await login(user.email).expect(200);
      expect(typeof (res.body as Body).accessToken).toBe('string');
      expect(((res.body as Body).user as Body).id).toBe(user.id);
      const cookie = (res.headers['set-cookie'] as unknown as string[]).find(
        (c) => c.startsWith('ritmo_rt='),
      )!;
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Strict/i);
      expect(cookie).toMatch(/Path=\/api\/auth/);
    });

    it('accepts the email in any case', async () => {
      const { user } = await createUser(ctx);
      await login(user.email.toUpperCase()).expect(200);
    });

    it('401 for a wrong password and for an unknown email, with the same message', async () => {
      const { user } = await createUser(ctx);
      const wrong = await login(user.email, 'Wr0ng#Pass').expect(401);
      const unknown = await login('nobody@test.local').expect(401);
      expect((wrong.body as Body).message).toBe('Invalid email or password');
      expect((unknown.body as Body).message).toBe('Invalid email or password');
    });

    it('locks the account after 5 wrong passwords: 401 x4, then 429, then 429 even with the right password', async () => {
      const { user } = await createUser(ctx);
      for (let i = 0; i < 4; i++)
        await login(user.email, 'Wr0ng#Pass').expect(401);
      await login(user.email, 'Wr0ng#Pass').expect(429);
      const res = await login(user.email).expect(429);
      expect((res.body as Body).message).toBe(
        'Too many failed attempts. Try again later.',
      );
    });

    it('starts a new count when the last failure is older than 15 minutes', async () => {
      const { user } = await createUser(ctx);
      const longAgo = new Date(Date.now() - 16 * 60_000);
      await ctx.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 4, lastFailedLoginAt: longAgo },
      });
      await login(user.email, 'Wr0ng#Pass').expect(401); // count restarts at 1, so no lock
    });

    it('lets the user in again after the lock expires and resets the counter', async () => {
      const { user } = await createUser(ctx);
      const past = new Date(Date.now() - 60_000);
      await ctx.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: 5,
          lastFailedLoginAt: past,
          lockedUntil: past,
        },
      });
      await login(user.email).expect(200);
      const after = await ctx.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect([after.failedLoginCount, after.lockedUntil]).toEqual([0, null]);
    });

    it('403 for a suspended user', async () => {
      const { user } = await createUser(ctx);
      await ctx.prisma.user.update({
        where: { id: user.id },
        data: { suspendedAt: new Date() },
      });
      const res = await login(user.email).expect(403);
      expect((res.body as Body).message).toBe('Account suspended');
    });
  });

  describe('/auth/me', () => {
    it('401 without a token and with a garbage token', async () => {
      await http().get('/api/auth/me').expect(401);
      await http()
        .get('/api/auth/me')
        .set('Authorization', 'Bearer garbage')
        .expect(401);
    });

    it('200 with a valid token', async () => {
      const { user, auth } = await createUser(ctx, { role: 'ARTIST' });
      const res = await http().get('/api/auth/me').set(auth).expect(200);
      expect(res.body as Body).toMatchObject({
        id: user.id,
        role: 'ARTIST',
        emailVerified: true,
      });
      expect(((res.body as Body).artist as Body).id).toBe(user.artist!.id);
    });

    it('403 when the user is suspended after the token was issued', async () => {
      const { user, auth } = await createUser(ctx);
      await ctx.prisma.user.update({
        where: { id: user.id },
        data: { suspendedAt: new Date() },
      });
      await http().get('/api/auth/me').set(auth).expect(403);
    });

    it('401 when the user no longer exists', async () => {
      const { user, auth } = await createUser(ctx);
      await ctx.prisma.user.delete({ where: { id: user.id } });
      await http().get('/api/auth/me').set(auth).expect(401);
    });
  });

  describe('refresh and logout', () => {
    it('rotates the cookie; reusing the old one revokes the whole family', async () => {
      const { cookie } = await createUser(ctx);
      const first = cookie[0].split(';')[0];

      const res = await http()
        .post('/api/auth/refresh')
        .set('Cookie', first)
        .expect(200);
      expect(typeof (res.body as Body).accessToken).toBe('string');
      const second = rtCookie(res);
      expect(second).not.toBe(first);

      const reuse = await http()
        .post('/api/auth/refresh')
        .set('Cookie', first)
        .expect(401);
      expect((reuse.body as Body).message).toBe('Refresh token reuse detected');
      await http().post('/api/auth/refresh').set('Cookie', second).expect(401); // family revoked
    });

    it('401 without a cookie and with an unknown cookie', async () => {
      await http().post('/api/auth/refresh').expect(401);
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', 'ritmo_rt=unknown')
        .expect(401);
    });

    it('works even when an expired or garbage Authorization header is sent', async () => {
      const { cookie } = await createUser(ctx);
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', cookie[0].split(';')[0])
        .set('Authorization', 'Bearer garbage')
        .expect(200);
    });

    it('401 for an expired refresh token', async () => {
      const { user, cookie } = await createUser(ctx);
      await ctx.prisma.refreshToken.updateMany({
        where: { userId: user.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', cookie[0].split(';')[0])
        .expect(401);
    });

    it('401 when the user was suspended', async () => {
      const { user, cookie } = await createUser(ctx);
      await ctx.prisma.user.update({
        where: { id: user.id },
        data: { suspendedAt: new Date() },
      });
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', cookie[0].split(';')[0])
        .expect(401);
    });

    it('logout 204 clears the cookie; the old cookie no longer refreshes', async () => {
      const { cookie } = await createUser(ctx);
      const rt = cookie[0].split(';')[0];
      const res = await http()
        .post('/api/auth/logout')
        .set('Cookie', rt)
        .expect(204);
      expect(rtCookie(res)).toBe('ritmo_rt=');
      await http().post('/api/auth/refresh').set('Cookie', rt).expect(401);
    });

    it('logout without a cookie is still 204', async () => {
      await http().post('/api/auth/logout').expect(204);
    });
  });

  describe('email verification', () => {
    it('verifies with the emailed token; the token cannot be reused', async () => {
      await register().expect(201);
      const token = lastToken(EVENTS.authVerifyEmail);
      const loginRes = await login('alice@example.com', valid.password).expect(
        200,
      );
      const auth = {
        Authorization: `Bearer ${(loginRes.body as Body).accessToken as string}`,
      };

      expect(
        (
          await http()
            .post('/api/auth/verify-email')
            .send({ token })
            .expect(200)
        ).body,
      ).toEqual({ verified: true });
      expect(
        ((await http().get('/api/auth/me').set(auth).expect(200)).body as Body)
          .emailVerified,
      ).toBe(true);
      await http().post('/api/auth/verify-email').send({ token }).expect(400);
    });

    it('400 for an unknown token and for an expired token', async () => {
      await http()
        .post('/api/auth/verify-email')
        .send({ token: 'unknown' })
        .expect(400);
      await register().expect(201);
      await ctx.prisma.emailToken.updateMany({
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await http()
        .post('/api/auth/verify-email')
        .send({ token: lastToken(EVENTS.authVerifyEmail) })
        .expect(400);
    });

    it('a reset token cannot verify an email', async () => {
      const { user } = await createUser(ctx, { verified: false });
      await http()
        .post('/api/auth/forgot-password')
        .send({ email: user.email })
        .expect(202);
      await http()
        .post('/api/auth/verify-email')
        .send({ token: lastToken(EVENTS.authPasswordReset) })
        .expect(400);
    });

    it('resend: 202 with a new event when unverified, 409 when verified, 401 without a token', async () => {
      const unverified = await createUser(ctx, { verified: false });
      await http()
        .post('/api/auth/resend-verification')
        .set(unverified.auth)
        .expect(202);
      expect(sent.map((s) => s.event)).toEqual([EVENTS.authVerifyEmail]);
      await http()
        .post('/api/auth/verify-email')
        .send({ token: lastToken(EVENTS.authVerifyEmail) })
        .expect(200);

      const verified = await createUser(ctx);
      await http()
        .post('/api/auth/resend-verification')
        .set(verified.auth)
        .expect(409);
      await http().post('/api/auth/resend-verification').expect(401);
    });
  });

  describe('password reset', () => {
    it('forgot-password is 202 for an unknown email and sends nothing', async () => {
      await http()
        .post('/api/auth/forgot-password')
        .send({ email: 'nobody@test.local' })
        .expect(202);
      expect(sent).toHaveLength(0);
    });

    it('400 for a bad email', async () => {
      await http()
        .post('/api/auth/forgot-password')
        .send({ email: 'nope' })
        .expect(400);
    });

    it('resets the password, logs out every session and clears the lockout', async () => {
      const { user, cookie } = await createUser(ctx);
      await ctx.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 3, lastFailedLoginAt: new Date() },
      });
      await http()
        .post('/api/auth/forgot-password')
        .send({ email: user.email })
        .expect(202);
      expect(sent).toEqual([
        {
          event: EVENTS.authPasswordReset,
          payload: expect.objectContaining({ email: user.email }) as unknown,
        },
      ]);
      const token = lastToken(EVENTS.authPasswordReset);

      const res = await http()
        .post('/api/auth/reset-password')
        .send({ token, password: NEW_PASSWORD })
        .expect(200);
      expect(res.body).toEqual({ reset: true });

      await login(user.email).expect(401); // old password
      await login(user.email, NEW_PASSWORD).expect(200);
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', cookie[0].split(';')[0])
        .expect(401); // old session revoked
      await http()
        .post('/api/auth/reset-password')
        .send({ token, password: 'An0ther#Pass' })
        .expect(400); // used
    });

    it('400 for a weak new password and for an expired token', async () => {
      const { user } = await createUser(ctx);
      await http()
        .post('/api/auth/forgot-password')
        .send({ email: user.email })
        .expect(202);
      const token = lastToken(EVENTS.authPasswordReset);
      await http()
        .post('/api/auth/reset-password')
        .send({ token, password: 'weak' })
        .expect(400);

      await ctx.prisma.emailToken.updateMany({
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await http()
        .post('/api/auth/reset-password')
        .send({ token, password: NEW_PASSWORD })
        .expect(400);
    });
  });
});
