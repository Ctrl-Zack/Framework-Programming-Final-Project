import { HttpException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { access } from 'fs/promises';
import sharp from 'sharp';
import { EVENTS, StorageThresholdCrossedEvent } from '../src/common/events';
import { detectFileType } from '../src/common/files/detect-file-type';
import { imageUrl } from '../src/common/mappers/urls';
import { MediaService } from '../src/files/media.service';
import { QuotaService } from '../src/files/quota.service';
import { StorageService } from '../src/files/storage.service';
import { fakeMp3, makePng, makeWav } from './fixtures/make-fixtures';
import { closeTestApp, createTestApp, Ctx, resetDb } from './utils/app';

/** Runs `fn` and returns the HTTP status and message it threw. */
async function httpError(
  fn: () => Promise<unknown>,
): Promise<{ status: number; message: string }> {
  try {
    await fn();
  } catch (err) {
    if (err instanceof HttpException)
      return { status: err.getStatus(), message: err.message };
    throw err;
  }
  throw new Error('Expected an HttpException');
}

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

describe('Files: detection, media, storage and quota', () => {
  let ctx: Ctx;
  let media: MediaService;
  let storage: StorageService;
  let quota: QuotaService;
  const crossed: StorageThresholdCrossedEvent[] = [];

  beforeAll(async () => {
    ctx = await createTestApp();
    media = ctx.app.get(MediaService);
    storage = ctx.app.get(StorageService);
    quota = ctx.app.get(QuotaService);
    ctx.app
      .get(EventEmitter2)
      .on(EVENTS.storageThresholdCrossed, (p: StorageThresholdCrossedEvent) => {
        crossed.push(p);
      });
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ctx.mail.send.mockClear();
    crossed.length = 0;
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('detectFileType', () => {
    it('recognises PNG and WAV by signature, not by name', async () => {
      expect(detectFileType(await makePng(10, 10))).toBe('png');
      expect(detectFileType(makeWav(1))).toBe('wav');
    });

    it('returns null for text and for tiny buffers', () => {
      expect(detectFileType(fakeMp3())).toBeNull();
      expect(detectFileType(Buffer.from([0xff, 0xd8]))).toBeNull();
    });
  });

  describe('MediaService.processImage', () => {
    it('re-encodes a valid image to a square WebP of the requested size', async () => {
      const out = await media.processImage(await makePng(400, 380), {
        size: 300,
        minSize: 300,
      });
      expect(detectFileType(out)).toBe('webp');
      const meta = await sharp(out).metadata();
      expect([meta.width, meta.height]).toEqual([300, 300]);
    });

    it('rejects a non-image with 400', async () => {
      expect(
        await httpError(() => media.processImage(fakeMp3(), { size: 300 })),
      ).toEqual({
        status: 400,
        message: 'Unsupported image type',
      });
    });

    it('rejects audio disguised as an image with 400', async () => {
      const err = await httpError(() =>
        media.processImage(makeWav(1), { size: 300 }),
      );
      expect(err.status).toBe(400);
    });

    it('rejects an image smaller than minSize with 400', async () => {
      const err = await httpError(async () =>
        media.processImage(await makePng(100, 100), {
          size: 300,
          minSize: 300,
        }),
      );
      expect(err).toEqual({
        status: 400,
        message: 'Image must be at least 300x300 pixels',
      });
    });

    it('rejects an image that is not roughly square with 400', async () => {
      const err = await httpError(async () =>
        media.processImage(await makePng(600, 300), {
          size: 300,
          minSize: 300,
        }),
      );
      expect(err.status).toBe(400);
      expect(err.message).toContain('square');
    });

    it('rejects a corrupt image with a valid signature with 400 Invalid image', async () => {
      const corrupt = Buffer.concat([
        (await makePng(50, 50)).subarray(0, 16),
        Buffer.alloc(64, 7),
      ]);
      expect(
        await httpError(() => media.processImage(corrupt, { size: 300 })),
      ).toEqual({
        status: 400,
        message: 'Invalid image',
      });
    });
  });

  describe('MediaService.probeAudio', () => {
    it('reads type, MIME and rounded duration of a valid file', async () => {
      expect(await media.probeAudio(makeWav(6))).toEqual({
        ext: 'wav',
        mime: 'audio/wav',
        durationSec: 6,
      });
    });

    it('rejects text pretending to be an mp3 with 400', async () => {
      expect(await httpError(() => media.probeAudio(fakeMp3()))).toEqual({
        status: 400,
        message: 'Unsupported audio type',
      });
    });

    it('rejects an image disguised as audio with 400', async () => {
      const err = await httpError(async () =>
        media.probeAudio(await makePng(10, 10)),
      );
      expect(err).toEqual({ status: 400, message: 'Unsupported audio type' });
    });

    it('rejects audio shorter than 5 seconds with 400', async () => {
      const err = await httpError(() => media.probeAudio(makeWav(3)));
      expect(err.status).toBe(400);
      expect(err.message).toContain('between 5 and 1200 seconds');
    });
  });

  describe('StorageService', () => {
    it('writes under a UUID name and removes the file again', async () => {
      const audioPath = await storage.write('audio', 'wav', makeWav(1));
      const imagePath = await storage.write('images', 'png', Buffer.from('x'));
      expect(audioPath).toMatch(/^audio\/[0-9a-f-]{36}\.wav$/);
      expect(imagePath).toMatch(/^images\/[0-9a-f-]{36}\.webp$/);
      expect(await exists(storage.absolute(audioPath))).toBe(true);

      await storage.remove(audioPath);
      expect(await exists(storage.absolute(audioPath))).toBe(false);
      await expect(storage.remove(audioPath)).resolves.toBeUndefined(); // already gone: no error
      await storage.remove(imagePath);
    });
  });

  describe('imageUrl', () => {
    it('builds the public URL or returns null', () => {
      expect(imageUrl({ storedPath: 'images/a.webp' })).toBe(
        '/uploads/images/a.webp',
      );
      expect(imageUrl(null)).toBeNull();
      expect(imageUrl(undefined)).toBeNull();
    });
  });

  describe('QuotaService', () => {
    const QUOTA = 1000;

    async function makeArtist(usedBytes = 0) {
      const user = await ctx.prisma.user.create({
        data: {
          email: 'artist@test.local',
          username: 'artist',
          displayName: 'Artist',
          passwordHash: 'not-a-real-hash',
          role: 'ARTIST',
          artist: {
            create: {
              artistName: 'Test Artist',
              slug: 'test-artist',
              storageQuotaBytes: QUOTA,
              storageUsedBytes: usedBytes,
            },
          },
        },
        include: { artist: true },
      });
      return user.artist!.id;
    }
    const usage = async (id: string) =>
      (await ctx.prisma.artistProfile.findUniqueOrThrow({ where: { id } }))
        .storageUsedBytes;

    it('reserves bytes that fit, up to exactly the quota', async () => {
      const id = await makeArtist(400);
      await ctx.prisma.$transaction((tx) => quota.reserve(tx, id, 600));
      expect(await usage(id)).toBe(QUOTA);
    });

    it('rejects a reservation over the quota with 413 and the remaining bytes, and changes nothing', async () => {
      const id = await makeArtist(900);
      const err = await httpError(() =>
        ctx.prisma.$transaction((tx) => quota.reserve(tx, id, 101)),
      );
      expect(err).toEqual({
        status: 413,
        message: 'Storage quota exceeded: 100 bytes remaining',
      });
      expect(await usage(id)).toBe(900);
    });

    it('releases bytes and never goes below zero', async () => {
      const id = await makeArtist(300);
      await ctx.prisma.$transaction((tx) => quota.release(tx, id, 100));
      expect(await usage(id)).toBe(200);
      await ctx.prisma.$transaction((tx) => quota.release(tx, id, 5000));
      expect(await usage(id)).toBe(0);
    });

    it('emits the 90% warning once per crossing and re-arms below 90%', async () => {
      const id = await makeArtist(899);
      await quota.afterChange(id);
      expect(crossed).toHaveLength(0); // 89.9%: below the threshold

      await ctx.prisma.artistProfile.update({
        where: { id },
        data: { storageUsedBytes: 900 },
      });
      await quota.afterChange(id);
      await quota.afterChange(id);
      expect(crossed).toEqual([
        { artistId: id, usedBytes: 900, quotaBytes: QUOTA },
      ]); // once, not twice
      expect(
        (await ctx.prisma.artistProfile.findUniqueOrThrow({ where: { id } }))
          .quotaWarnedAt,
      ).not.toBeNull();

      await ctx.prisma.artistProfile.update({
        where: { id },
        data: { storageUsedBytes: 500 },
      });
      await quota.afterChange(id);
      expect(
        (await ctx.prisma.artistProfile.findUniqueOrThrow({ where: { id } }))
          .quotaWarnedAt,
      ).toBeNull();

      await ctx.prisma.artistProfile.update({
        where: { id },
        data: { storageUsedBytes: 950 },
      });
      await quota.afterChange(id);
      expect(crossed).toHaveLength(2); // re-armed, so the next crossing warns again
    });
  });
});
