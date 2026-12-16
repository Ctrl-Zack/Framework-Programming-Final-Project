import request from 'supertest';
import { jakartaDateKey } from '../src/common/utils/dates';
import { makePng, makeWav } from './fixtures/make-fixtures';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  PASSWORD,
  resetDb,
} from './utils/app';
import { Body } from './utils/catalog';

type Sent = { to: string; text: string };

/** End-to-end user journeys across modules, using only the public API (plus the mail mock). */
describe('Full flows (B12)', () => {
  let ctx: Ctx;
  const http = () => request(ctx.app.getHttpServer());
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  /** Registers through the API, verifies with the token from the mocked email, logs in. */
  async function signUp(
    username: string,
    extra: object = {},
  ): Promise<{ Authorization: string }> {
    const email = `${username}@test.local`;
    await http()
      .post('/api/auth/register')
      .send({
        email,
        username,
        displayName: username,
        password: PASSWORD,
        ...extra,
      })
      .expect(201);
    const mail = (ctx.mail.send.mock.calls as unknown[][])
      .map((c) => c[0] as Sent)
      .find((m) => m.to === email)!;
    const token = /verify-email\?token=([\w-]+)/.exec(mail.text)![1];
    await http().post('/api/auth/verify-email').send({ token }).expect(200);
    const login = await http()
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return bearer((login.body as { accessToken: string }).accessToken);
  }

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ctx.mail.send.mockClear();
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('Flow 1: artist releases an album, a listener finds, streams and plays it, the artist sees the play', async () => {
    const admin = await createUser(ctx, {
      role: 'ADMIN',
      username: 'flow_admin',
    });
    const artist = await signUp('flow_artist', { artistName: 'Flow Tapes' });
    const listener = await signUp('flow_listener');

    // Artist: album, cover, two tracks, submit.
    const album = (
      await http()
        .post('/api/albums')
        .set(artist)
        .send({
          title: 'Morning Commute',
          type: 'EP',
          genreId: 7,
          releaseDate: jakartaDateKey(),
          cassetteColor: '#3A7D44',
          cassetteStyle: 'CHROME',
        })
        .expect(201)
    ).body as Body;
    await http()
      .post(`/api/albums/${album.id}/cover`)
      .set(artist)
      .attach('file', await makePng(640, 640), 'cover.png')
      .expect(201);
    for (const [title, seconds] of [
      ['Platform Two', 40],
      ['Transfer Station', 35],
    ] as const) {
      await http()
        .post(`/api/albums/${album.id}/tracks`)
        .set(artist)
        .field('title', title)
        .attach('file', makeWav(seconds), 'a.wav')
        .expect(201);
    }
    await http()
      .post(`/api/albums/${album.id}/submit`)
      .set(artist)
      .send({ confirmRights: true })
      .expect(200);

    // Admin approves.
    expect(
      (
        (
          await http()
            .post(`/api/admin/releases/${album.id}/approve`)
            .set(admin.auth)
            .expect(200)
        ).body as Body
      ).status,
    ).toBe('PUBLISHED');

    // Listener searches and finds the track.
    const found = (
      await http()
        .get('/api/search?type=tracks&q=platform')
        .set(listener)
        .expect(200)
    ).body as Body;
    const [track] = found.data as Body[];
    expect(track).toMatchObject({
      title: 'Platform Two',
      artist: { artistName: 'Flow Tapes' },
    });

    // Stream URL, a range request, then a 30 s play report.
    const { url, previewOnly } = (
      await http()
        .get(`/api/tracks/${track.id}/stream-url`)
        .set(listener)
        .expect(200)
    ).body as Body;
    expect(previewOnly).toBe(false);
    const range = await http()
      .get(url as string)
      .set('Range', 'bytes=0-1023')
      .expect(206);
    expect(range.headers['content-length']).toBe('1024');
    expect(
      (
        await http()
          .post(`/api/tracks/${track.id}/plays`)
          .set(listener)
          .send({ listenedSec: 30 })
          .expect(200)
      ).body,
    ).toEqual({ counted: true });

    // The artist's analytics for today show exactly that play.
    const summary = (
      await http()
        .get('/api/artist/analytics/summary?period=day')
        .set(artist)
        .expect(200)
    ).body as Body;
    expect(summary.plays).toMatchObject({ value: 1 });
    expect(summary.uniqueListeners).toMatchObject({ value: 1 });
    expect(summary.totals).toMatchObject({
      allTimePlays: 1,
      publishedAlbums: 1,
    });
  });

  it('Flow 2: a listener makes a mixtape, a friend accepts the invite and reorders it, the owner sees the new order', async () => {
    const artist = await createUser(ctx, {
      role: 'ARTIST',
      username: 'flow_band',
    });
    const admin = await createUser(ctx, {
      role: 'ADMIN',
      username: 'flow_admin2',
    });
    const owner = await signUp('mix_owner');
    const friend = await signUp('mix_friend');

    // Two public tracks to add.
    const album = (
      await http()
        .post('/api/albums')
        .set(artist.auth)
        .send({
          title: 'Two Songs',
          type: 'SINGLE',
          genreId: 1,
          releaseDate: jakartaDateKey(),
        })
        .expect(201)
    ).body as Body;
    await http()
      .post(`/api/albums/${album.id}/cover`)
      .set(artist.auth)
      .attach('file', await makePng(600, 600), 'c.png')
      .expect(201);
    const ids: string[] = [];
    for (const title of ['First Song', 'Second Song']) {
      const t = (
        await http()
          .post(`/api/albums/${album.id}/tracks`)
          .set(artist.auth)
          .field('title', title)
          .attach('file', makeWav(6), 'a.wav')
          .expect(201)
      ).body as Body;
      ids.push(t.id as string);
    }
    await http()
      .post(`/api/albums/${album.id}/submit`)
      .set(artist.auth)
      .send({ confirmRights: true })
      .expect(200);
    await http()
      .post(`/api/admin/releases/${album.id}/approve`)
      .set(admin.auth)
      .expect(200);

    // Owner: mixtape with both tracks.
    const mix = (
      await http()
        .post('/api/playlists')
        .set(owner)
        .send({ title: 'Road Mix' })
        .expect(201)
    ).body as Body;
    for (const id of ids)
      await http()
        .post(`/api/playlists/${mix.id}/tracks`)
        .set(owner)
        .send({ trackId: id })
        .expect(201);

    // Invite -> the friend sees it and accepts.
    await http()
      .post(`/api/playlists/${mix.id}/collaborators`)
      .set(owner)
      .send({ username: 'mix_friend', role: 'EDITOR' })
      .expect(201);
    const invites = (
      await http().get('/api/me/invites').set(friend).expect(200)
    ).body as Body[];
    expect((invites[0].playlist as Body).title).toBe('Road Mix');
    await http()
      .post(`/api/me/invites/${mix.id}/accept`)
      .set(friend)
      .expect(200);

    // Friend reverses the order.
    const detail = (
      await http().get(`/api/playlists/${mix.id}`).set(friend).expect(200)
    ).body as Body;
    const entryIds = (detail.entries as Body[]).map((e) => e.entryId as string);
    await http()
      .put(`/api/playlists/${mix.id}/tracks/order`)
      .set(friend)
      .send({ entryIds: [...entryIds].reverse() })
      .expect(200);

    // Owner sees the new order.
    const after = (
      await http().get(`/api/playlists/${mix.id}`).set(owner).expect(200)
    ).body as Body;
    expect(
      (after.entries as Body[]).map((e) => (e.track as Body).title as unknown),
    ).toEqual(['Second Song', 'First Song']);
    expect(after.collaborators).toEqual([
      expect.objectContaining({ status: 'ACCEPTED', role: 'EDITOR' }),
    ]);
  });
});
