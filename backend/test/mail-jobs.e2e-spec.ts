import request from 'supertest';
import {
  addDays,
  dateKeyToDate,
  jakartaDateKey,
  jakartaDayStartUtc,
} from '../src/common/utils/dates';
import { AdminDigestJob } from '../src/jobs/admin-digest.job';
import { CleanupJob } from '../src/jobs/cleanup.job';
import { WeeklyReportJob } from '../src/jobs/weekly-report.job';
import { esc } from '../src/mail/templates';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  PASSWORD,
  resetDb,
} from './utils/app';
import {
  albumInput,
  Body,
  createAlbum,
  uploadCover,
  uploadTrack,
} from './utils/catalog';
import { createPublishedAlbum } from './utils/factories';

type User = Awaited<ReturnType<typeof createUser>>;
type Sent = { to: string; subject: string; html: string; text: string };

describe('Email and scheduled jobs (B10)', () => {
  let ctx: Ctx;
  let artist: User;
  let admin: User;
  const http = () => request(ctx.app.getHttpServer());
  const sent = (): Sent[] =>
    (ctx.mail.send.mock.calls as unknown[][]).map((c) => c[0] as Sent);
  const sentTo = (email: string) => sent().filter((m) => m.to === email);

  /** A DRAFT with a cover and one track, submitted for review. */
  async function submitted(title = 'Rock & "Roll"'): Promise<string> {
    const album = await createAlbum(ctx, artist.auth, {
      ...albumInput,
      title,
      releaseDate: jakartaDateKey(),
    });
    await uploadCover(ctx, artist.auth, album.id as string);
    await uploadTrack(ctx, artist.auth, album.id as string);
    await http()
      .post(`/api/albums/${album.id}/submit`)
      .set(artist.auth)
      .send({ confirmRights: true })
      .expect(200);
    return album.id as string;
  }

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    artist = await createUser(ctx, { role: 'ARTIST', username: 'mail_artist' });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'mail_admin' });
    ctx.mail.send.mockClear();
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('auth emails', () => {
    it('register -> E1 with a verify link; the token from the email verifies the account', async () => {
      await http()
        .post('/api/auth/register')
        .send({
          email: 'New.Fan@Example.com',
          username: 'new_fan',
          displayName: "New & 'Fan'",
          password: PASSWORD,
        })
        .expect(201);
      const [mail] = sentTo('new.fan@example.com');
      expect(mail.subject).toBe('Verify your email');
      expect(mail.text).toContain('http://localhost:3000/verify-email?token=');
      expect(mail.html).toContain('Hi New &amp; &#39;Fan&#39;,'); // escaped in HTML
      expect(mail.html).not.toContain("New & 'Fan'");

      const token = /verify-email\?token=([\w-]+)/.exec(mail.text)![1];
      await http().post('/api/auth/verify-email').send({ token }).expect(200);
      const user = await ctx.prisma.user.findUniqueOrThrow({
        where: { username: 'new_fan' },
      });
      expect(user.emailVerifiedAt).not.toBeNull();
    });

    it('forgot password -> E2 with a reset link that works; unknown email sends nothing', async () => {
      await http()
        .post('/api/auth/forgot-password')
        .send({ email: 'nobody@test.local' })
        .expect(202);
      expect(sent()).toHaveLength(0);
      await http()
        .post('/api/auth/forgot-password')
        .send({ email: 'mail_artist@test.local' })
        .expect(202);
      const [mail] = sentTo('mail_artist@test.local');
      expect(mail.subject).toBe('Reset your password');
      const token = /reset-password\?token=([\w-]+)/.exec(mail.text)![1];
      await http()
        .post('/api/auth/reset-password')
        .send({ token, password: 'N3w#Password' })
        .expect(200);
    });

    it('a failing mail server does not change the HTTP status', async () => {
      ctx.mail.send.mockRejectedValueOnce(new Error('SMTP down'));
      await http()
        .post('/api/auth/register')
        .send({
          email: 'unlucky@test.local',
          username: 'unlucky',
          displayName: 'Unlucky',
          password: PASSWORD,
        })
        .expect(201);
      expect(ctx.mail.send).toHaveBeenCalledTimes(1);
    });
  });

  describe('release emails', () => {
    it('submit -> E3 to the artist', async () => {
      await submitted();
      const mails = sentTo('mail_artist@test.local');
      expect(mails.map((m) => m.subject)).toEqual([
        'Release submitted: Rock & "Roll"',
      ]);
      expect(mails[0].html).toContain(
        '&quot;Rock &amp; &quot;Roll&quot;&quot; was submitted',
      );
    });

    it('approve -> E4 to the artist and E5 to followers, not to one with newReleases off or a suspended one', async () => {
      const artistId = artist.user.artist!.id;
      const fans = await Promise.all(
        ['fan_on', 'fan_off', 'fan_default', 'fan_suspended'].map((u) =>
          createUser(ctx, { username: u }),
        ),
      );
      await ctx.prisma.user.update({
        where: { id: fans[1].user.id },
        data: { emailPrefs: { newReleases: false, weeklyReport: true } },
      });
      await ctx.prisma.user.update({
        where: { id: fans[2].user.id },
        data: { emailPrefs: {} },
      });
      await ctx.prisma.user.update({
        where: { id: fans[3].user.id },
        data: { suspendedAt: new Date() },
      });
      await ctx.prisma.follow.createMany({
        data: fans.map((f) => ({ userId: f.user.id, artistId })),
      });
      const id = await submitted();
      ctx.mail.send.mockClear();

      await http()
        .post(`/api/admin/releases/${id}/approve`)
        .set(admin.auth)
        .expect(200);
      expect(sentTo('mail_artist@test.local').map((m) => m.subject)).toEqual([
        'Release approved: Rock & "Roll"',
      ]);
      expect(sentTo('mail_artist@test.local')[0].text).toContain(
        `http://localhost:3000/studio/albums/${id}`,
      );
      const e5 = sent().filter((m) => m.subject.startsWith('New release'));
      expect(e5.map((m) => m.to).sort()).toEqual([
        'fan_default@test.local',
        'fan_on@test.local',
      ]);
      expect(e5[0].text).toContain(`http://localhost:3000/album/${id}`);
    });

    it('scheduled release: E4 on approval, E5 only when the publisher job releases it', async () => {
      const fan = await createUser(ctx, { username: 'fan_wait' });
      await ctx.prisma.follow.create({
        data: { userId: fan.user.id, artistId: artist.user.artist!.id },
      });
      const album = await createAlbum(ctx, artist.auth, {
        ...albumInput,
        releaseDate: addDays(jakartaDateKey(), 2),
      });
      await uploadCover(ctx, artist.auth, album.id as string);
      await uploadTrack(ctx, artist.auth, album.id as string);
      await http()
        .post(`/api/albums/${album.id}/submit`)
        .set(artist.auth)
        .send({ confirmRights: true })
        .expect(200);
      await http()
        .post(`/api/admin/releases/${album.id}/approve`)
        .set(admin.auth)
        .expect(200);
      expect(sentTo('fan_wait@test.local')).toHaveLength(0);

      const { ReleasePublisherJob } =
        await import('../src/jobs/release-publisher.job');
      await ctx.app
        .get(ReleasePublisherJob)
        .run(jakartaDayStartUtc(addDays(jakartaDateKey(), 2)));
      expect(sentTo('fan_wait@test.local')).toHaveLength(1);
    });

    it('reject -> E4 contains the reason; reopen sends nothing; unpublish -> E4 taken down', async () => {
      const id = await submitted();
      ctx.mail.send.mockClear();
      await http()
        .post(`/api/admin/releases/${id}/reject`)
        .set(admin.auth)
        .send({ reason: 'The cover uses <b>text</b> we cannot read.' })
        .expect(200);
      const [e4] = sentTo('mail_artist@test.local');
      expect(e4.subject).toBe('Release rejected: Rock & "Roll"');
      expect(e4.text).toContain('Reason: The cover uses text we cannot read.');

      ctx.mail.send.mockClear();
      await http()
        .post(`/api/albums/${id}/reopen`)
        .set(artist.auth)
        .expect(200);
      expect(sent()).toHaveLength(0);

      const pub = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 1,
        seconds: 6,
        title: 'Live',
      });
      ctx.mail.send.mockClear();
      await http()
        .post(`/api/albums/${pub.album.id}/unpublish`)
        .set(artist.auth)
        .expect(200);
      expect(sent().map((m) => m.subject)).toEqual([
        'Release taken down: Live',
      ]);
    });
  });

  describe('other events', () => {
    it('invite -> E6 to the invitee with the inviter and playlist names', async () => {
      const owner = await createUser(ctx, { username: 'mix_owner' });
      await createUser(ctx, { username: 'mix_friend' });
      const pl = (
        await http()
          .post('/api/playlists')
          .set(owner.auth)
          .send({ title: 'Sunday Mix' })
          .expect(201)
      ).body as Body;
      await http()
        .post(`/api/playlists/${pl.id}/collaborators`)
        .set(owner.auth)
        .send({ username: 'mix_friend', role: 'EDITOR' })
        .expect(201);
      const [mail] = sentTo('mix_friend@test.local');
      expect(mail.subject).toBe('Mixtape invite: Sunday Mix');
      expect(mail.text).toContain(
        'mix_owner invited you to the mixtape "Sunday Mix" as editor',
      );
      expect(mail.text).toContain('http://localhost:3000/library');
    });

    it('storage crossing 90% -> E7 once, not again while still above', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await uploadCover(ctx, artist.auth, album.id as string);
      const artistId = artist.user.artist!.id;
      const used = (
        await ctx.prisma.artistProfile.findUniqueOrThrow({
          where: { id: artistId },
        })
      ).storageUsedBytes;
      // A 6 s mono WAV is 96,044 bytes; set the quota so that one more track crosses 90%.
      await ctx.prisma.artistProfile.update({
        where: { id: artistId },
        data: { storageQuotaBytes: Math.ceil((used + 96_044) / 0.92) },
      });
      ctx.mail.send.mockClear();

      await uploadTrack(ctx, artist.auth, album.id as string);
      expect(sent().map((m) => m.subject)).toEqual(['Storage almost full']);
      expect(sent()[0].text).toMatch(/Your storage is 9\d(\.\d)?% full/);

      await uploadCover(ctx, artist.auth, album.id as string); // still above 90%
      expect(sent()).toHaveLength(1);
    });
  });

  describe('jobs', () => {
    it('WeeklyReportJob sends E8 to artists who want it, with last-week numbers; skips opted-out and suspended', async () => {
      const { tracks } = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 2,
        seconds: 6,
      });
      const optedOut = await createUser(ctx, {
        role: 'ARTIST',
        username: 'quiet_artist',
      });
      await ctx.prisma.user.update({
        where: { id: optedOut.user.id },
        data: { emailPrefs: { newReleases: true, weeklyReport: false } },
      });
      const suspended = await createUser(ctx, {
        role: 'ARTIST',
        username: 'gone_artist',
      });
      await ctx.prisma.user.update({
        where: { id: suspended.user.id },
        data: { suspendedAt: new Date() },
      });
      await createUser(ctx, {
        role: 'ARTIST',
        username: 'other_artist',
      });

      // Report for the week ending Monday `monday`.
      const monday = '2026-12-14';
      const stat = (trackId: string, day: string, plays: number) =>
        ctx.prisma.trackDailyStat.create({
          data: {
            trackId,
            date: dateKeyToDate(day),
            plays,
            uniqueListeners: 1,
          },
        });
      await stat(tracks[0].id as string, monday, 6);
      await stat(tracks[1].id as string, addDays(monday, -3), 2);
      await stat(tracks[0].id as string, addDays(monday, -9), 4); // previous week
      ctx.mail.send.mockClear();

      const count = await ctx.app
        .get(WeeklyReportJob)
        .run(new Date(jakartaDayStartUtc(monday).getTime() + 8 * 3600_000));
      expect(count).toBe(2);
      expect(
        sent()
          .map((m) => m.to)
          .sort(),
      ).toEqual(['mail_artist@test.local', 'other_artist@test.local']);
      const [report] = sentTo('mail_artist@test.local');
      expect(report.subject).toBe('Your weekly Ritmo report');
      expect(report.text).toContain('Plays: 8 (+100% vs the week before)');
      expect(report.text).toContain('1. Track 1 (6 plays)');
      expect(report.text).toContain('2. Track 2 (2 plays)');
      expect(sentTo('other_artist@test.local')[0].text).toContain(
        'No plays this week.',
      );
    });

    it('AdminDigestJob sends E9 to active admins when there is work; nothing when empty', async () => {
      await createUser(ctx, {
        role: 'ADMIN',
        username: 'mail_admin2',
      });
      const off = await createUser(ctx, {
        role: 'ADMIN',
        username: 'mail_admin_off',
      });
      await ctx.prisma.user.update({
        where: { id: off.user.id },
        data: { suspendedAt: new Date() },
      });
      expect(await ctx.app.get(AdminDigestJob).run()).toBe(0);
      expect(sent()).toHaveLength(0);

      await submitted();
      ctx.mail.send.mockClear();
      expect(await ctx.app.get(AdminDigestJob).run()).toBe(2);
      expect(
        sent()
          .map((m) => m.to)
          .sort(),
      ).toEqual(['mail_admin2@test.local', 'mail_admin@test.local']);
      expect(sent()[0].subject).toBe('Admin digest: 1 pending, 0 reports');
    });

    it('CleanupJob deletes expired and long-revoked tokens, keeps the rest', async () => {
      const userId = artist.user.id;
      const day = 24 * 3600_000;
      const now = Date.now();
      const rt = (expiresIn: number, revokedAgo: number | null) => ({
        userId,
        tokenHash: Math.random().toString(36),
        familyId: 'f',
        expiresAt: new Date(now + expiresIn),
        revokedAt: revokedAgo === null ? null : new Date(now - revokedAgo),
      });
      const before = await ctx.prisma.refreshToken.count(); // the login session from createUser
      await ctx.prisma.refreshToken.createMany({
        data: [
          rt(-day, null),
          rt(day, 8 * day),
          rt(day, 1 * day),
          rt(day, null),
        ],
      });
      await ctx.prisma.emailToken.createMany({
        data: [
          {
            userId,
            type: 'VERIFY_EMAIL',
            tokenHash: 'a1',
            expiresAt: new Date(now - 1000),
          },
          {
            userId,
            type: 'RESET_PASSWORD',
            tokenHash: 'a2',
            expiresAt: new Date(now + day),
          },
        ],
      });
      expect(await ctx.app.get(CleanupJob).run()).toEqual({
        refreshTokens: 2,
        emailTokens: 1,
      });
      expect(await ctx.prisma.refreshToken.count()).toBe(before + 2);
      expect(await ctx.prisma.emailToken.count()).toBe(1);
    });
  });

  it('esc() escapes all five HTML characters', () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    );
  });
});
