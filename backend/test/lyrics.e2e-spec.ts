import { readdir } from 'fs/promises';
import { join } from 'path';
import request from 'supertest';
import { makeWav } from './fixtures/make-fixtures';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  resetDb,
} from './utils/app';
import { Body, createAlbum, setStatus, uploadTrack } from './utils/catalog';

const countAudioFiles = async () => {
  try {
    const files = await readdir(
      join(process.cwd(), process.env.UPLOAD_DIR!, 'audio'),
    );
    return files.length;
  } catch {
    return 0;
  }
};

describe('Synced lyrics (B14, ADR-092)', () => {
  let ctx: Ctx;
  let artist: Awaited<ReturnType<typeof createUser>>;
  let otherArtist: Awaited<ReturnType<typeof createUser>>;
  let listener: Awaited<ReturnType<typeof createUser>>;
  let admin: Awaited<ReturnType<typeof createUser>>;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ctx.mail.send.mockClear();
    artist = await createUser(ctx, { role: 'ARTIST', username: 'lyric_art' });
    otherArtist = await createUser(ctx, {
      role: 'ARTIST',
      username: 'lyric_other',
    });
    listener = await createUser(ctx, { username: 'lyric_listener' });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'lyric_admin' });
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('201 uploads a track with valid LRC, parses multi-timestamp, ignores metadata, strips HTML, and sorts', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const lrc = [
      '[ti:Morning Demo]',
      '[ar:Test Artist]',
      '[00:05.50] <b>Chorus</b>',
      '[00:01][00:03.250] Repeat line',
      '[00:02.00]',
    ].join('\n');

    const res = await http()
      .post(`/api/albums/${album.id as string}/tracks`)
      .set(artist.auth)
      .field('title', 'Synced Track')
      .field('syncedLyricsLrc', lrc)
      .attach('file', makeWav(10), {
        filename: 'synced.wav',
        contentType: 'audio/wav',
      })
      .expect(201);

    const created = res.body as Body;
    expect(created.lyricsMode).toBe('SYNCED');

    const detail = await http()
      .get(`/api/tracks/${created.id as string}`)
      .set(artist.auth)
      .expect(200);

    expect(detail.body).toMatchObject({
      lyricsMode: 'SYNCED',
      syncedLyrics: [
        { timeMs: 1000, text: 'Repeat line' },
        { timeMs: 2000, text: '' },
        { timeMs: 3250, text: 'Repeat line' },
        { timeMs: 5500, text: 'Chorus' },
      ],
    });
  });

  it.each([
    ['missing timestamp', 'Just plain text line'],
    ['seconds >= 60', '[00:61.00] Impossible'],
    ['timestamp past duration', '[00:11.00] Past end'],
    ['only empty instrumental lines', '[00:01.00]\n[00:02.00]'],
    [
      'more than 500 lines',
      Array.from({ length: 501 }, () => '[00:01.00] line').join('\n'),
    ],
  ])(
    '400 rejects invalid LRC (%s) without writing audio or changing quota',
    async (_case, badLrc) => {
      const album = await createAlbum(ctx, artist.auth);
      const beforeFiles = await countAudioFiles();

      await http()
        .post(`/api/albums/${album.id as string}/tracks`)
        .set(artist.auth)
        .field('title', 'Bad Sync')
        .field('syncedLyricsLrc', badLrc)
        .attach('file', makeWav(10), {
          filename: 'bad.wav',
          contentType: 'audio/wav',
        })
        .expect(400);

      expect(await countAudioFiles()).toBe(beforeFiles);
      const profile = await ctx.prisma.artistProfile.findUniqueOrThrow({
        where: { id: artist.user.artist!.id },
      });
      expect(profile.storageUsedBytes).toBe(0);
    },
  );

  it('transitions NONE -> PLAIN -> SYNCED -> PLAIN -> NONE via PATCH', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const track = await uploadTrack(
      ctx,
      artist.auth,
      album.id as string,
      'Modes',
    );
    const id = track.id as string;
    expect(track.lyricsMode).toBe('NONE');

    const getDetail = async () =>
      (await http().get(`/api/tracks/${id}`).set(artist.auth).expect(200))
        .body as Body;

    expect((await getDetail()).syncedLyrics).toBeNull();

    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ lyrics: 'Plain line' })
      .expect(200);
    expect(await getDetail()).toMatchObject({
      lyricsMode: 'PLAIN',
      lyrics: 'Plain line',
      syncedLyrics: null,
    });

    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '[00:01.00] Synced line' })
      .expect(200);
    expect(await getDetail()).toMatchObject({
      lyricsMode: 'SYNCED',
      lyrics: 'Plain line',
      syncedLyrics: [{ timeMs: 1000, text: 'Synced line' }],
    });

    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '' })
      .expect(200);
    expect(await getDetail()).toMatchObject({
      lyricsMode: 'PLAIN',
      lyrics: 'Plain line',
      syncedLyrics: null,
    });

    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ lyrics: '' })
      .expect(200);
    expect(await getDetail()).toMatchObject({
      lyricsMode: 'NONE',
      lyrics: null,
      syncedLyrics: null,
    });
  });

  it('enforces edit rules and role checks on syncedLyricsLrc', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const track = await uploadTrack(
      ctx,
      artist.auth,
      album.id as string,
      'Guarded',
    );
    const id = track.id as string;

    await http()
      .patch(`/api/tracks/${id}`)
      .set(otherArtist.auth)
      .send({ syncedLyricsLrc: '[00:01.00] Nope' })
      .expect(403);
    await http()
      .patch(`/api/tracks/${id}`)
      .set(listener.auth)
      .send({ syncedLyricsLrc: '[00:01.00] Nope' })
      .expect(403);

    await setStatus(ctx, album.id as string, 'PENDING_REVIEW');
    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '[00:01.00] Blocked' })
      .expect(409);

    await setStatus(ctx, album.id as string, 'REJECTED');
    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '[00:01.00] Allowed on rejected' })
      .expect(200);

    await setStatus(ctx, album.id as string, 'PUBLISHED');
    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '[00:02.00] Allowed on published' })
      .expect(200);

    await setStatus(ctx, album.id as string, 'TAKEN_DOWN');
    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '[00:03.00] Blocked on taken down' })
      .expect(409);
  });

  it('exposes syncedLyrics to public on visible tracks and hides them when draft or hidden', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const track = await uploadTrack(
      ctx,
      artist.auth,
      album.id as string,
      'Visible',
    );
    const id = track.id as string;
    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '[00:01.50] Hello listeners' })
      .expect(200);

    await http().get(`/api/tracks/${id}`).expect(404);
    await http().get(`/api/tracks/${id}`).set(artist.auth).expect(200);
    await http().get(`/api/tracks/${id}`).set(admin.auth).expect(200);

    await setStatus(ctx, album.id as string, 'PUBLISHED');
    const pub = await http().get(`/api/tracks/${id}`).expect(200);
    expect(pub.body).toMatchObject({
      lyricsMode: 'SYNCED',
      syncedLyrics: [{ timeMs: 1500, text: 'Hello listeners' }],
    });

    await http()
      .patch(`/api/tracks/${id}/visibility`)
      .set(artist.auth)
      .send({ hidden: true })
      .expect(200);
    await http().get(`/api/tracks/${id}`).expect(404);
    await http().get(`/api/tracks/${id}`).set(listener.auth).expect(404);
    await http().get(`/api/tracks/${id}`).set(artist.auth).expect(200);
  });

  it('clamps syncedLyrics when audio is replaced with a shorter file, and clears if empty', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const track = await uploadTrack(
      ctx,
      artist.auth,
      album.id as string,
      'Shorter Later',
      12,
    );
    const id = track.id as string;
    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '[00:02.00] Early\n[00:09.00] Late' })
      .expect(200);

    const trimmed = await http()
      .put(`/api/tracks/${id}/audio`)
      .set(artist.auth)
      .attach('file', makeWav(6), {
        filename: 'short6.wav',
        contentType: 'audio/wav',
      })
      .expect(200);
    expect(trimmed.body).toMatchObject({
      durationSec: 6,
      lyricsMode: 'SYNCED',
      syncedLyrics: [{ timeMs: 2000, text: 'Early' }],
    });

    await http()
      .patch(`/api/tracks/${id}`)
      .set(artist.auth)
      .send({ syncedLyricsLrc: '[00:05.50] Only late' })
      .expect(200);

    const cleared = await http()
      .put(`/api/tracks/${id}/audio`)
      .set(artist.auth)
      .attach('file', makeWav(5), {
        filename: 'short5.wav',
        contentType: 'audio/wav',
      })
      .expect(200);
    expect(cleared.body).toMatchObject({
      durationSec: 5,
      lyricsMode: 'NONE',
      syncedLyrics: null,
    });
  });
});
