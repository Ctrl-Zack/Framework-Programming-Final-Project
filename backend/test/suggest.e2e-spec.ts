import { randomUUID } from 'crypto';
import request from 'supertest';
import { dateKeyToDate } from '../src/common/utils/dates';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  resetDb,
} from './utils/app';
import { Body } from './utils/catalog';

describe('Search suggestions (B16)', () => {
  let ctx: Ctx;
  const ids: Record<string, string> = {}; // ids by title
  let alphaSlug: string;
  const http = () => request(ctx.app.getHttpServer());
  const suggest = async (qs: string): Promise<Body[]> =>
    (await http().get(`/api/search/suggest?${qs}`).expect(200)).body as Body[];
  const names = async (qs: string): Promise<string[]> =>
    (await suggest(qs)).map((s) => s.name as string);

  /** An album with tracks, written through Prisma (fake audio rows, no files). */
  async function seedAlbum(
    artistId: string,
    ownerId: string,
    title: string,
    tracks: { title: string; hidden?: boolean }[],
    album: { draft?: boolean; deleted?: boolean } = {},
  ): Promise<void> {
    const a = await ctx.prisma.album.create({
      data: {
        artistId,
        genreId: 1,
        title,
        slug: title.toLowerCase().replace(/\W+/g, '-'),
        type: 'SINGLE',
        status: album.draft ? 'DRAFT' : 'PUBLISHED',
        releaseDate: dateKeyToDate('2025-01-01'),
        publishedAt: album.draft ? null : new Date('2025-01-01T00:00:00Z'),
        deletedAt: album.deleted ? new Date() : null,
      },
    });
    ids[title] = a.id;
    let n = 1;
    for (const t of tracks) {
      const audio = await ctx.prisma.fileAsset.create({
        data: {
          ownerId,
          kind: 'AUDIO',
          originalName: 'x.wav',
          storedPath: `audio/${randomUUID()}.wav`,
          mimeType: 'audio/wav',
          sizeBytes: 1,
        },
      });
      const track = await ctx.prisma.track.create({
        data: {
          albumId: a.id,
          code: `RTM-2026-${randomUUID().slice(0, 6)}`,
          title: t.title,
          trackNumber: n++,
          durationSec: 120,
          hidden: t.hidden ?? false,
          audioId: audio.id,
        },
      });
      ids[t.title] = track.id;
    }
  }

  beforeAll(async () => {
    ctx = await createTestApp();
    await resetDb(ctx.prisma);
    const alpha = await createUser(ctx, {
      role: 'ARTIST',
      username: 'alpha',
      artistName: 'Alpha Waves',
    });
    const beta = await createUser(ctx, {
      role: 'ARTIST',
      username: 'beta',
      artistName: 'Beta Morning Band',
    });
    const fan = await createUser(ctx, { username: 'fan_one' });
    const a = alpha.user.artist!.id;
    alphaSlug = alpha.user.artist!.slug;

    await seedAlbum(a, alpha.user.id, 'Morning Pop', [
      { title: 'Morning Light' },
      { title: 'Hidden Morning', hidden: true },
    ]);
    await seedAlbum(beta.user.artist!.id, beta.user.id, 'Chrome Weather', [
      { title: 'Rain on Glass' },
    ]);
    await seedAlbum(a, alpha.user.id, 'Morning Draft', [], { draft: true });
    await seedAlbum(a, alpha.user.id, 'Morning Gone', [], { deleted: true });
    for (const [title, visibility] of [
      ['Morning Mix', 'PUBLIC'],
      ['Morning Secret', 'PRIVATE'],
      ['Morning Unlisted', 'UNLISTED'],
    ] as const) {
      const p = await ctx.prisma.playlist.create({
        data: { ownerId: fan.user.id, title, visibility },
      });
      ids[title] = p.id;
    }
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('finds names despite a typo, closest first, and only public ones', async () => {
    const list = await suggest('q=mroning');
    const listNames = list.map((s) => s.name as string);
    expect(listNames).toEqual(
      expect.arrayContaining([
        'Morning Pop',
        'Morning Light',
        'Morning Mix',
        'Beta Morning Band',
      ]),
    );
    // Drafts, deleted albums, hidden tracks, private and unlisted mixtapes never appear.
    for (const hidden of [
      'Morning Draft',
      'Morning Gone',
      'Hidden Morning',
      'Morning Secret',
      'Morning Unlisted',
    ])
      expect(listNames).not.toContain(hidden);
    const scores = list.map((s) => s.score as number);
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
  });

  it('ranks the exact name first and returns the documented shape', async () => {
    const [first] = await suggest('q=Morning%20Pop');
    expect(first).toEqual({
      kind: 'album',
      id: ids['Morning Pop'],
      name: 'Morning Pop',
      subtitle: 'Alpha Waves',
      imageUrl: null,
      targetId: ids['Morning Pop'],
      score: 1,
    });
  });

  it('points tracks at their album, artists at their slug and mixtapes at themselves', async () => {
    const [track] = await suggest('q=rain%20on%20glas');
    expect(track).toMatchObject({
      kind: 'track',
      id: ids['Rain on Glass'],
      subtitle: 'Beta Morning Band',
      targetId: ids['Chrome Weather'],
    });
    const [artist] = await suggest('q=alpha%20wave');
    expect(artist).toMatchObject({
      kind: 'artist',
      name: 'Alpha Waves',
      subtitle: null,
      targetId: alphaSlug,
    });
    const mix = (await suggest('q=morning%20mix')).find(
      (s) => s.kind === 'playlist',
    );
    expect(mix).toMatchObject({
      id: ids['Morning Mix'],
      subtitle: 'fan_one',
      targetId: ids['Morning Mix'],
    });
  });

  it('respects limit and returns an empty list when nothing is close', async () => {
    expect(await suggest('q=morning&limit=2')).toHaveLength(2);
    expect(await names('q=zzzzqq')).toEqual([]);
    // The query is a bound parameter: SQL characters are just text.
    expect(await names(`q=${encodeURIComponent("%_' OR 1=1 --")}`)).toEqual([]);
  });

  it('rejects a missing, one-letter or over-long query and a bad limit with 400', async () => {
    for (const qs of [
      '',
      'q=a',
      'q=%20a%20',
      `q=${'x'.repeat(101)}`,
      'q=morning&limit=0',
      'q=morning&limit=11',
      'q=morning&limit=abc',
    ])
      await http().get(`/api/search/suggest?${qs}`).expect(400);
  });
});
