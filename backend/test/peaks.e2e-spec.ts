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
import { Body, createAlbum, uploadTrack } from './utils/catalog';

const validPeaks = (base = 0): number[] =>
  Array.from({ length: 100 }, (_, i) => (i + base) % 101);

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

describe('Waveform peaks (B13, ADR-087)', () => {
  let ctx: Ctx;
  let artist: Awaited<ReturnType<typeof createUser>>;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ctx.mail.send.mockClear();
    artist = await createUser(ctx, { role: 'ARTIST', username: 'peak_art' });
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('201 stores valid 100-integer peaks and returns them on track and album reads', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const peaks = validPeaks(5);

    const res = await http()
      .post(`/api/albums/${album.id as string}/tracks`)
      .set(artist.auth)
      .field('title', 'Peak Track')
      .field('peaks', JSON.stringify(peaks))
      .attach('file', makeWav(6), {
        filename: 'peak.wav',
        contentType: 'audio/wav',
      })
      .expect(201);

    const created = res.body as Body;
    expect(created.peaks).toEqual(peaks);

    const detail = await http()
      .get(`/api/tracks/${created.id as string}`)
      .set(artist.auth)
      .expect(200);
    expect((detail.body as Body).peaks).toEqual(peaks);

    const albumDetail = await http()
      .get(`/api/albums/${album.id as string}`)
      .set(artist.auth)
      .expect(200);
    expect(((albumDetail.body as Body).tracks as Body[])[0].peaks).toEqual(
      peaks,
    );
  });

  it('returns null peaks when omitted on upload', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const track = await uploadTrack(
      ctx,
      artist.auth,
      album.id as string,
      'No Peaks',
    );
    expect(track.peaks).toBeNull();
  });

  it.each([
    ['99 items', JSON.stringify(validPeaks().slice(0, 99))],
    ['101 items', JSON.stringify([...validPeaks(), 50])],
    ['negative value', JSON.stringify([-1, ...validPeaks().slice(1)])],
    ['above 100', JSON.stringify([101, ...validPeaks().slice(1)])],
    ['float value', JSON.stringify([12.5, ...validPeaks().slice(1)])],
    ['string item', JSON.stringify(['50', ...validPeaks().slice(1)])],
    ['malformed JSON', '{not-json'],
  ])(
    '400 rejects invalid peaks (%s) without writing audio or changing quota',
    async (_case, rawPeaks) => {
      const album = await createAlbum(ctx, artist.auth);
      const before = await countAudioFiles();

      await http()
        .post(`/api/albums/${album.id as string}/tracks`)
        .set(artist.auth)
        .field('title', 'Bad Peaks')
        .field('peaks', rawPeaks)
        .attach('file', makeWav(6), {
          filename: 'bad.wav',
          contentType: 'audio/wav',
        })
        .expect(400);

      expect(await countAudioFiles()).toBe(before);
      const profile = await ctx.prisma.artistProfile.findUniqueOrThrow({
        where: { id: artist.user.artist!.id },
      });
      expect(profile.storageUsedBytes).toBe(0);
    },
  );

  it('PUT /tracks/:id/audio replaces peaks, clears when omitted, and rejects invalid peaks', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const peaksA = validPeaks(1);
    const peaksB = validPeaks(20);

    const createdRes = await http()
      .post(`/api/albums/${album.id as string}/tracks`)
      .set(artist.auth)
      .field('title', 'Replace Peaks')
      .field('peaks', JSON.stringify(peaksA))
      .attach('file', makeWav(6), {
        filename: 'a.wav',
        contentType: 'audio/wav',
      })
      .expect(201);
    const id = (createdRes.body as Body).id as string;

    await http()
      .put(`/api/tracks/${id}/audio`)
      .set(artist.auth)
      .field('peaks', JSON.stringify([1, 2, 3]))
      .attach('file', makeWav(6), {
        filename: 'bad.wav',
        contentType: 'audio/wav',
      })
      .expect(400);

    const replaced = await http()
      .put(`/api/tracks/${id}/audio`)
      .set(artist.auth)
      .field('peaks', JSON.stringify(peaksB))
      .attach('file', makeWav(7), {
        filename: 'b.wav',
        contentType: 'audio/wav',
      })
      .expect(200);
    expect((replaced.body as Body).peaks).toEqual(peaksB);

    const cleared = await http()
      .put(`/api/tracks/${id}/audio`)
      .set(artist.auth)
      .attach('file', makeWav(8), {
        filename: 'c.wav',
        contentType: 'audio/wav',
      })
      .expect(200);
    expect((cleared.body as Body).peaks).toBeNull();
  });

  it('POST /albums/:id/tracks/bulk accepts valid peaksList and rejects invalid peaksList', async () => {
    const album = await createAlbum(ctx, artist.auth);
    const peaks = validPeaks(3);

    await http()
      .post(`/api/albums/${album.id as string}/tracks/bulk`)
      .set(artist.auth)
      .field('peaksList', JSON.stringify([peaks]))
      .attach('files', makeWav(6), 'one.wav')
      .attach('files', makeWav(6), 'two.wav')
      .expect(400);

    const res = await http()
      .post(`/api/albums/${album.id as string}/tracks/bulk`)
      .set(artist.auth)
      .field('peaksList', JSON.stringify([peaks, null]))
      .attach('files', makeWav(6), 'one.wav')
      .attach('files', makeWav(6), 'two.wav')
      .expect(201);

    const created = res.body as Body[];
    expect(created[0].peaks).toEqual(peaks);
    expect(created[1].peaks).toBeNull();
  });
});
