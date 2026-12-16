import { randomUUID } from 'crypto';
import { readFile } from 'fs/promises';
import { join } from 'path';
import request from 'supertest';
import {
  addDays,
  dateKeyToDate,
  jakartaDateKey,
} from '../src/common/utils/dates';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  resetDb,
} from './utils/app';
import { Body, createAlbum, uploadTrack } from './utils/catalog';
import { createPublishedAlbum } from './utils/factories';

/** Collects a binary response body into a Buffer. */
function binary(
  res: request.Response,
  cb: (err: Error | null, body: Buffer) => void,
): void {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
}

describe('Streaming and play counting (US-04)', () => {
  let ctx: Ctx;
  let artist: Awaited<ReturnType<typeof createUser>>;
  let admin: Awaited<ReturnType<typeof createUser>>;
  let listener: Awaited<ReturnType<typeof createUser>>;
  let track: Body; // 40 s track on a published album
  let fileBytes: Buffer;
  const http = () => request(ctx.app.getHttpServer());

  async function streamUrl(
    trackId: string,
    auth?: { Authorization: string },
  ): Promise<Body> {
    const req = http().get(`/api/tracks/${trackId}/stream-url`);
    if (auth) req.set(auth);
    return (await req.expect(200)).body as Body;
  }
  const get = (url: string) => http().get(url).buffer(true).parse(binary);
  const play = (
    trackId: string,
    listenedSec: number,
    auth?: { Authorization: string },
  ) => {
    const req = http()
      .post(`/api/tracks/${trackId}/plays`)
      .send({ listenedSec });
    return auth ? req.set(auth) : req;
  };
  const stat = (trackId: string) =>
    ctx.prisma.trackDailyStat.findUnique({
      where: {
        trackId_date: { trackId, date: dateKeyToDate(jakartaDateKey()) },
      },
    });

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    artist = await createUser(ctx, {
      role: 'ARTIST',
      username: 'stream_artist',
    });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'stream_admin' });
    listener = await createUser(ctx, { username: 'stream_listener' });
    const published = await createPublishedAlbum(ctx, artist, admin, {
      tracks: 1,
      seconds: 40,
    });
    track = published.tracks[0];
    const asset = await ctx.prisma.fileAsset.findFirstOrThrow({
      where: { trackAudio: { id: track.id as string } },
    });
    fileBytes = await readFile(
      join(process.cwd(), process.env.UPLOAD_DIR!, asset.storedPath),
    );
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('stream-url', () => {
    it('anonymous: preview URL without a token', async () => {
      expect(await streamUrl(track.id as string)).toEqual({
        url: `/api/tracks/${track.id}/stream`,
        previewOnly: true,
        expiresAt: null,
      });
    });

    it('logged in: full URL with a token that expires in about 2 hours', async () => {
      const res = await streamUrl(track.id as string, listener.auth);
      expect(res.previewOnly).toBe(false);
      expect(res.url).toMatch(
        new RegExp(
          `^/api/tracks/${track.id}/stream\\?token=[\\w-]+\\.[\\w-]+\\.[\\w-]+$`,
        ),
      );
      const inSec = (Date.parse(res.expiresAt as string) - Date.now()) / 1000;
      expect(inSec).toBeGreaterThan(7190);
      expect(inSec).toBeLessThanOrEqual(7200);
    });

    it('404 for an unknown track', async () => {
      await http().get(`/api/tracks/${randomUUID()}/stream-url`).expect(404);
    });
  });

  describe('stream (logged in)', () => {
    it('Range 0-99 -> 206 with Content-Range and exactly those bytes', async () => {
      const { url } = await streamUrl(track.id as string, listener.auth);
      const res = await get(url as string)
        .set('Range', 'bytes=0-99')
        .expect(206);
      expect(res.headers['content-range']).toBe(
        `bytes 0-99/${fileBytes.length}`,
      );
      expect(res.headers['accept-ranges']).toBe('bytes');
      expect(res.headers['content-type']).toBe('audio/wav');
      expect(res.headers['cache-control']).toBe('private, no-store');
      expect(res.body as Buffer).toEqual(fileBytes.subarray(0, 100));
    });

    it('a middle range and a suffix range return the matching bytes', async () => {
      const { url } = await streamUrl(track.id as string, listener.auth);
      const mid = await get(url as string)
        .set('Range', 'bytes=1000-1999')
        .expect(206);
      expect(mid.body as Buffer).toEqual(fileBytes.subarray(1000, 2000));
      const tail = await get(url as string)
        .set('Range', 'bytes=-10')
        .expect(206);
      expect(tail.body as Buffer).toEqual(
        fileBytes.subarray(fileBytes.length - 10),
      );
    });

    it('no Range -> 200 with the full file', async () => {
      const { url } = await streamUrl(track.id as string, listener.auth);
      const res = await get(url as string).expect(200);
      expect(res.headers['content-length']).toBe(String(fileBytes.length));
      expect(res.body as Buffer).toEqual(fileBytes);
    });

    it('Range beyond the end -> 416 with bytes */size; malformed Range -> 416', async () => {
      const { url } = await streamUrl(track.id as string, listener.auth);
      const res = await get(url as string)
        .set('Range', 'bytes=999999999-')
        .expect(416);
      expect(res.headers['content-range']).toBe(`bytes */${fileBytes.length}`);
      await get(url as string)
        .set('Range', 'pages=1-2')
        .expect(416);
    });

    it('invalid token 401 without echoing the token; token for another track 401', async () => {
      const bad = await http()
        .get(`/api/tracks/${track.id}/stream?token=secret-looking-value`)
        .expect(401);
      expect(JSON.stringify(bad.body)).not.toContain('secret-looking-value');

      const other = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 1,
        seconds: 6,
        title: 'Other',
      });
      const { url } = await streamUrl(
        other.tracks[0].id as string,
        listener.auth,
      );
      const token = (url as string).split('token=')[1];
      await http()
        .get(`/api/tracks/${track.id}/stream?token=${token}`)
        .expect(401);
    });

    it('401 when the token user has been suspended since', async () => {
      const { url } = await streamUrl(track.id as string, listener.auth);
      await ctx.prisma.user.update({
        where: { id: listener.user.id },
        data: { suspendedAt: new Date() },
      });
      await get(url as string).expect(401);
    });
  });

  describe('stream (guest preview)', () => {
    it('no Range -> 200 with floor(size * 30 / 40) bytes', async () => {
      const cap = Math.floor((fileBytes.length * 30) / 40);
      const res = await get(`/api/tracks/${track.id}/stream`).expect(200);
      expect(res.headers['content-length']).toBe(String(cap));
      expect(res.body as Buffer).toEqual(fileBytes.subarray(0, cap));
    });

    it('a range beyond the cap -> 416; a range inside it -> 206 against the capped size', async () => {
      const cap = Math.floor((fileBytes.length * 30) / 40);
      await get(`/api/tracks/${track.id}/stream`)
        .set('Range', `bytes=${cap}-`)
        .expect(416);
      const res = await get(`/api/tracks/${track.id}/stream`)
        .set('Range', 'bytes=0-9')
        .expect(206);
      expect(res.headers['content-range']).toBe(`bytes 0-9/${cap}`);
    });

    it('tracks of 30 s or less are not capped', async () => {
      const short = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 1,
        seconds: 6,
        title: 'Short',
      });
      const { url, previewOnly } = await streamUrl(
        short.tracks[0].id as string,
      );
      expect(previewOnly).toBe(true);
      const asset = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { trackAudio: { id: short.tracks[0].id as string } },
      });
      expect(
        (await get(url as string).expect(200)).headers['content-length'],
      ).toBe(String(asset.sizeBytes));
    });
  });

  describe('non-public tracks', () => {
    it('hidden track: guest stream 404, stream-url 404; owner with token 200', async () => {
      await http()
        .patch(`/api/tracks/${track.id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      await get(`/api/tracks/${track.id}/stream`).expect(404);
      await http().get(`/api/tracks/${track.id}/stream-url`).expect(404);
      await http()
        .get(`/api/tracks/${track.id}/stream-url`)
        .set(listener.auth)
        .expect(404);
      const { url } = await streamUrl(track.id as string, artist.auth);
      await get(url as string).expect(200);
    });

    it('draft track: guest stream-url 404; owner and admin stream-url 200 and stream', async () => {
      const draft = await createAlbum(ctx, artist.auth, {
        title: 'Draft',
        type: 'SINGLE',
        genreId: 1,
        releaseDate: '2026-01-01',
      });
      const t = await uploadTrack(
        ctx,
        artist.auth,
        draft.id as string,
        'Unreleased',
        6,
      );
      await http().get(`/api/tracks/${t.id}/stream-url`).expect(404);
      await get(`/api/tracks/${t.id}/stream`).expect(404);
      for (const who of [artist, admin]) {
        const { url, previewOnly } = await streamUrl(t.id as string, who.auth);
        expect(previewOnly).toBe(false);
        await get(url as string).expect(200);
      }
    });

    it('an approved album with a future date is not streamable for guests yet', async () => {
      const future = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 1,
        seconds: 6,
        title: 'Soon',
        releaseDate: addDays(jakartaDateKey(), 5),
      });
      await http()
        .get(`/api/tracks/${future.tracks[0].id}/stream-url`)
        .expect(404);
    });
  });

  describe('plays', () => {
    it('29 s not counted; 30 s counted with playCount and daily stats; immediate repeat ignored', async () => {
      const id = track.id as string;
      expect((await play(id, 29, listener.auth).expect(200)).body).toEqual({
        counted: false,
      });
      expect((await play(id, 30, listener.auth).expect(200)).body).toEqual({
        counted: true,
      });
      expect(
        (await ctx.prisma.track.findUniqueOrThrow({ where: { id } })).playCount,
      ).toBe(1);
      expect(await stat(id)).toMatchObject({ plays: 1, uniqueListeners: 1 });

      expect((await play(id, 40, listener.auth).expect(200)).body).toEqual({
        counted: false,
      });
      expect(
        (await ctx.prisma.track.findUniqueOrThrow({ where: { id } })).playCount,
      ).toBe(1);
    });

    it('a later play by the same listener counts but is not a new unique listener; another user is', async () => {
      const id = track.id as string;
      await play(id, 30, listener.auth).expect(200);
      await ctx.prisma.play.updateMany({
        data: { playedAt: new Date(Date.now() - 60_000) },
      });
      expect((await play(id, 35, listener.auth).expect(200)).body).toEqual({
        counted: true,
      });
      expect(await stat(id)).toMatchObject({ plays: 2, uniqueListeners: 1 });

      await play(id, 30, artist.auth).expect(200);
      expect(await stat(id)).toMatchObject({ plays: 3, uniqueListeners: 2 });
      const plays = await ctx.prisma.play.findMany({ where: { trackId: id } });
      expect(new Set(plays.map((p) => p.listenerKey))).toEqual(
        new Set([`u:${listener.user.id}`, `u:${artist.user.id}`]),
      );
    });

    it('guests count by a hashed IP key, never the raw IP', async () => {
      expect((await play(track.id as string, 30).expect(200)).body).toEqual({
        counted: true,
      });
      const p = await ctx.prisma.play.findFirstOrThrow();
      expect(p.userId).toBeNull();
      expect(p.listenerKey).toMatch(/^g:[0-9a-f]{32}$/);
      expect(p.listenerKey).not.toContain('127.0.0.1');
      expect((await play(track.id as string, 30).expect(200)).body).toEqual({
        counted: false,
      }); // same guest, within 30 s
    });

    it('a short track counts only when played completely', async () => {
      const short = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 1,
        seconds: 6,
        title: 'Short',
      });
      const id = short.tracks[0].id as string;
      expect((await play(id, 5, listener.auth).expect(200)).body).toEqual({
        counted: false,
      });
      expect((await play(id, 6, listener.auth).expect(200)).body).toEqual({
        counted: true,
      });
    });

    it('400 when listenedSec exceeds the duration (+2 s tolerance) or is invalid', async () => {
      await play(track.id as string, 100, listener.auth).expect(400);
      await play(track.id as string, 42, listener.auth).expect(200); // within tolerance
      await play(track.id as string, -1, listener.auth).expect(400);
      await http()
        .post(`/api/tracks/${track.id}/plays`)
        .send({ listenedSec: '30' })
        .expect(400);
    });

    it('non-public track: owner gets counted false, others 404; unknown track 404', async () => {
      await http()
        .patch(`/api/tracks/${track.id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      expect(
        (await play(track.id as string, 30, artist.auth).expect(200)).body,
      ).toEqual({ counted: false });
      await play(track.id as string, 30, listener.auth).expect(404);
      await play(track.id as string, 30).expect(404);
      await play(randomUUID(), 30).expect(404);
      expect(await ctx.prisma.play.count()).toBe(0);
    });
  });
});
