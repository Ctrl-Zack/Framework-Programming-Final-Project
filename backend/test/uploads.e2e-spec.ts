import { access, readdir } from 'fs/promises';
import { join } from 'path';
import request from 'supertest';
import { fakeMp3, makePng, makeWav, oversized } from './fixtures/make-fixtures';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  resetDb,
} from './utils/app';
import { Body, createAlbum, setStatus, uploadTrack } from './utils/catalog';

const uploadRoot = () => join(process.cwd(), process.env.UPLOAD_DIR!);
const onDisk = (storedPath: string) =>
  access(join(uploadRoot(), storedPath)).then(
    () => true,
    () => false,
  );
const filesIn = async (dir: 'audio' | 'images') =>
  (await readdir(join(uploadRoot(), dir))).length;
const MB = 1024 * 1024;

describe('Uploads (US-02, US-11, US-12 avatar)', () => {
  let ctx: Ctx;
  let artist: Awaited<ReturnType<typeof createUser>>;
  let album: Body;
  const bodies: string[] = []; // every response body, checked for storedPath at the end
  const http = () => request(ctx.app.getHttpServer());
  const keep = (res: request.Response) => {
    bodies.push(JSON.stringify(res.body));
    return res;
  };
  const artistId = () => artist.user.artist!.id;
  const usedBytes = async () =>
    (
      await ctx.prisma.artistProfile.findUniqueOrThrow({
        where: { id: artistId() },
      })
    ).storageUsedBytes;
  const coverUpload = (file: Buffer, name = 'cover.png') =>
    http()
      .post(`/api/albums/${album.id}/cover`)
      .set(artist.auth)
      .attach('file', file, name);
  const trackUpload = (file: Buffer, name = 'song.wav', title = 'Song') =>
    http()
      .post(`/api/albums/${album.id}/tracks`)
      .set(artist.auth)
      .field('title', title)
      .attach('file', file, name);

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    artist = await createUser(ctx, { role: 'ARTIST', username: 'uploader' });
    album = await createAlbum(ctx, artist.auth);
  });
  afterAll(async () => {
    for (const body of bodies) expect(body).not.toContain('storedPath');
    await closeTestApp(ctx);
  });

  describe('album cover', () => {
    it('201 stores a WebP under UPLOAD_DIR/images, served at coverUrl, counted in storage', async () => {
      const res = keep(await coverUpload(await makePng(600, 600)).expect(201));
      const coverUrl = (res.body as Body).coverUrl as string;
      expect(coverUrl).toMatch(/^\/uploads\/images\/[0-9a-f-]{36}\.webp$/);
      const asset = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { kind: 'COVER' },
      });
      expect(await onDisk(asset.storedPath)).toBe(true);
      expect(await usedBytes()).toBe(asset.sizeBytes);

      const image = await http().get(coverUrl).expect(200);
      expect(image.headers['content-type']).toBe('image/webp');
    });

    it('replacing the cover deletes the old file and only counts the new one', async () => {
      await coverUpload(await makePng(600, 600)).expect(201);
      const first = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { kind: 'COVER' },
      });
      keep(await coverUpload(await makePng(700, 700, '#00ff00')).expect(201));
      const second = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { kind: 'COVER' },
      });
      expect(second.id).not.toBe(first.id);
      expect(await onDisk(first.storedPath)).toBe(false);
      expect(await ctx.prisma.fileAsset.count()).toBe(1);
      expect(await usedBytes()).toBe(second.sizeBytes);
    });

    it('401 without auth; 400 missing file, text file, 200x200, 1000x500; 413 for 6 MB', async () => {
      const imagesBefore = await filesIn('images');
      await http()
        .post(`/api/albums/${album.id}/cover`)
        .attach('file', await makePng(600, 600), 'c.png')
        .expect(401);
      expect(
        (
          (
            await http()
              .post(`/api/albums/${album.id}/cover`)
              .set(artist.auth)
              .expect(400)
          ).body as Body
        ).message,
      ).toBe('File is required');
      await coverUpload(fakeMp3(), 'cover.png').expect(400);
      await coverUpload(await makePng(200, 200)).expect(400);
      await coverUpload(await makePng(1000, 500)).expect(400);
      await coverUpload(oversized(6 * MB)).expect(413);
      expect(await filesIn('images')).toBe(imagesBefore);
    });

    it('409 when the album is not DRAFT', async () => {
      await setStatus(ctx, album.id as string, 'PUBLISHED');
      await coverUpload(await makePng(600, 600)).expect(409);
    });
  });

  describe('tracks', () => {
    it('201 with duration, catalogue code and track number; the next track gets the next number and code', async () => {
      const audioBefore = await filesIn('audio');
      const first = keep(
        await trackUpload(makeWav(6))
          .field('explicit', 'true')
          .field('lyrics', 'words')
          .expect(201),
      ).body as Body;
      expect(first).toMatchObject({
        title: 'Song',
        durationSec: 6,
        trackNumber: 1,
        explicit: true,
        playCount: 0,
        featuredArtists: [],
      });
      expect(first.code as string).toMatch(/^RTM-\d{4}-\d{6}$/);
      expect(first.album as Body).toMatchObject({
        id: album.id as string,
        coverUrl: null,
        cassette: { color: '#2E86AB' },
      });

      const second = keep(
        await trackUpload(makeWav(7), 'b.wav', 'Two')
          .field('explicit', 'false')
          .expect(201),
      ).body as Body;
      expect(second).toMatchObject({
        trackNumber: 2,
        durationSec: 7,
        explicit: false,
      });
      const n = (code: string) => Number(code.slice(-6));
      expect(n(second.code as string)).toBe(n(first.code as string) + 1);
      expect(await filesIn('audio')).toBe(audioBefore + 2);
    });

    it('400 for a fake mp3, a 3 s WAV and a missing title; 413 for 21 MB; nothing left on disk', async () => {
      const audioBefore = await filesIn('audio');
      await trackUpload(fakeMp3(), 'fake.mp3').expect(400);
      await trackUpload(makeWav(3)).expect(400);
      await http()
        .post(`/api/albums/${album.id}/tracks`)
        .set(artist.auth)
        .attach('file', makeWav(6), 'a.wav')
        .expect(400);
      await trackUpload(oversized(21 * MB)).expect(413);
      expect(await filesIn('audio')).toBe(audioBefore);
      expect(await usedBytes()).toBe(0);
    });

    it('413 over the storage quota with the remaining bytes; no file written and usage unchanged', async () => {
      const audioBefore = await filesIn('audio');
      await ctx.prisma.artistProfile.update({
        where: { id: artistId() },
        data: { storageQuotaBytes: 100_000 },
      });
      const res = await trackUpload(makeWav(40)).expect(413);
      expect((res.body as Body).message).toBe(
        'Storage quota exceeded: 100000 bytes remaining',
      );
      expect(await filesIn('audio')).toBe(audioBefore);
      expect(await usedBytes()).toBe(0);
    });

    it('409 when the album is not DRAFT; 403 for another artist', async () => {
      const other = await createUser(ctx, {
        role: 'ARTIST',
        username: 'someone_else',
      });
      await http()
        .post(`/api/albums/${album.id}/tracks`)
        .set(other.auth)
        .field('title', 'X')
        .attach('file', makeWav(6), 'a.wav')
        .expect(403);
      await setStatus(ctx, album.id as string, 'REJECTED');
      await trackUpload(makeWav(6)).expect(409);
    });

    it('bulk: 3 WAVs become 3 tracks titled from the file names', async () => {
      const res = keep(
        await http()
          .post(`/api/albums/${album.id}/tracks/bulk`)
          .set(artist.auth)
          .attach('files', makeWav(6), 'morning_light.wav')
          .attach('files', makeWav(6), 'night-drive.wav')
          .attach('files', makeWav(6), '___.wav')
          .expect(201),
      );
      expect(
        (res.body as Body[]).map((t) => [t.title, t.trackNumber] as unknown[]),
      ).toEqual([
        ['morning light', 1],
        ['night drive', 2],
        ['Untitled', 3],
      ]);
    });

    it('bulk: 11 files 400; no files 400', async () => {
      let req = http()
        .post(`/api/albums/${album.id}/tracks/bulk`)
        .set(artist.auth);
      for (let i = 0; i < 11; i++)
        req = req.attach('files', makeWav(6), `t${i}.wav`);
      await req.expect(400);
      await http()
        .post(`/api/albums/${album.id}/tracks/bulk`)
        .set(artist.auth)
        .expect(400);
      expect(await ctx.prisma.track.count()).toBe(0);
    });

    it('bulk: a bad file in the middle keeps the earlier tracks and returns the error', async () => {
      const audioBefore = await filesIn('audio');
      await http()
        .post(`/api/albums/${album.id}/tracks/bulk`)
        .set(artist.auth)
        .attach('files', makeWav(6), 'good.wav')
        .attach('files', fakeMp3(), 'bad.mp3')
        .attach('files', makeWav(6), 'never.wav')
        .expect(400);
      expect(
        (await ctx.prisma.track.findMany()).map((t) => t.title as unknown),
      ).toEqual(['good']);
      expect(await filesIn('audio')).toBe(audioBefore + 1);
    });

    it('replace audio: 200 with the new duration, old file removed, storage adjusted', async () => {
      const track = await uploadTrack(ctx, artist.auth, album.id as string);
      const old = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { kind: 'AUDIO' },
      });

      const res = keep(
        await http()
          .put(`/api/tracks/${track.id}/audio`)
          .set(artist.auth)
          .attach('file', makeWav(9), 'new.wav')
          .expect(200),
      );
      expect((res.body as Body).durationSec).toBe(9);
      const current = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { kind: 'AUDIO' },
      });
      expect(await onDisk(old.storedPath)).toBe(false);
      expect(await onDisk(current.storedPath)).toBe(true);
      expect(await usedBytes()).toBe(current.sizeBytes);
    });

    it('delete track: 204, file removed, storage decreases; then 409 once the album is published', async () => {
      const one = await uploadTrack(
        ctx,
        artist.auth,
        album.id as string,
        'One',
      );
      const two = await uploadTrack(
        ctx,
        artist.auth,
        album.id as string,
        'Two',
      );
      const before = await usedBytes();
      const asset = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { trackAudio: { id: one.id as string } },
      });

      await http().delete(`/api/tracks/${one.id}`).set(artist.auth).expect(204);
      expect(await onDisk(asset.storedPath)).toBe(false);
      expect(await usedBytes()).toBe(before - asset.sizeBytes);
      // Numbers keep their gap; a new track gets max + 1.
      expect(
        (await uploadTrack(ctx, artist.auth, album.id as string, 'Three'))
          .trackNumber,
      ).toBe(3);

      await setStatus(ctx, album.id as string, 'PUBLISHED');
      await http().delete(`/api/tracks/${two.id}`).set(artist.auth).expect(409);
    });
  });

  describe('avatar', () => {
    it('201 sets avatarUrl; replacing removes the old file; not counted in storage', async () => {
      const first = keep(
        await http()
          .post('/api/me/avatar')
          .set(artist.auth)
          .attach('file', await makePng(300, 200), 'me.png')
          .expect(201),
      );
      expect((first.body as Body).avatarUrl).toMatch(
        /^\/uploads\/images\/.+\.webp$/,
      );
      const old = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { kind: 'AVATAR' },
      });

      await http()
        .post('/api/me/avatar')
        .set(artist.auth)
        .attach('file', await makePng(256, 256), 'me2.png')
        .expect(201);
      expect(await onDisk(old.storedPath)).toBe(false);
      expect(
        await ctx.prisma.fileAsset.count({ where: { kind: 'AVATAR' } }),
      ).toBe(1);
      expect(await usedBytes()).toBe(0);
      keep(await http().get('/api/auth/me').set(artist.auth).expect(200));
    });

    it('400 for a non-image, 413 over 2 MB, 401 anonymous', async () => {
      await http()
        .post('/api/me/avatar')
        .set(artist.auth)
        .attach('file', fakeMp3(), 'me.png')
        .expect(400);
      await http()
        .post('/api/me/avatar')
        .set(artist.auth)
        .attach('file', oversized(3 * MB), 'me.png')
        .expect(413);
      await http()
        .post('/api/me/avatar')
        .attach('file', await makePng(256, 256), 'me.png')
        .expect(401);
    });
  });
});
