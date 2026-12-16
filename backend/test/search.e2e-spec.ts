import { randomUUID } from 'crypto';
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
import { Body } from './utils/catalog';

type AlbumSeed = {
  title: string;
  genreId: number;
  type: 'SINGLE' | 'EP' | 'ALBUM';
  releaseDate: string;
  publishedAt?: string | null;
  status?: 'PUBLISHED' | 'DRAFT';
};
type TrackSeed = {
  title: string;
  durationSec: number;
  explicit?: boolean;
  playCount?: number;
  hidden?: boolean;
};

describe('Search and browse (US-03)', () => {
  let ctx: Ctx;
  const ids: Record<string, string> = {}; // album and track ids by title
  const http = () => request(ctx.app.getHttpServer());
  const search = async (qs: string): Promise<Body> =>
    (await http().get(`/api/search?${qs}`).expect(200)).body as Body;
  const titles = async (qs: string): Promise<unknown[]> =>
    ((await search(qs)).data as Body[]).map((r) => r.title as unknown);

  /** Seeds an album with tracks directly through Prisma (fake audio assets, no files). */
  async function seedAlbum(
    artistId: string,
    ownerId: string,
    a: AlbumSeed,
    tracks: TrackSeed[],
  ): Promise<void> {
    const album = await ctx.prisma.album.create({
      data: {
        artistId,
        genreId: a.genreId,
        title: a.title,
        slug: a.title.toLowerCase().replace(/\W+/g, '-'),
        type: a.type,
        status: a.status ?? 'PUBLISHED',
        releaseDate: dateKeyToDate(a.releaseDate),
        publishedAt:
          a.publishedAt === null
            ? null
            : new Date(a.publishedAt ?? `${a.releaseDate}T00:00:00Z`),
      },
    });
    ids[a.title] = album.id;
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
          albumId: album.id,
          code: `RTM-2026-${String(Object.keys(ids).length * 100 + n).padStart(6, '0')}`,
          title: t.title,
          trackNumber: n++,
          durationSec: t.durationSec,
          explicit: t.explicit ?? false,
          playCount: t.playCount ?? 0,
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
    const fans = await Promise.all(
      ['fan_one', 'fan_two', 'fan_three'].map((u) =>
        createUser(ctx, { username: u }),
      ),
    );
    const a = alpha.user.artist!.id;
    const b = beta.user.artist!.id;

    await seedAlbum(
      a,
      alpha.user.id,
      {
        title: 'Morning Pop',
        genreId: 1,
        type: 'SINGLE',
        releaseDate: '2024-05-01',
      },
      [{ title: 'Morning Light', durationSec: 200, playCount: 50 }],
    );
    await seedAlbum(
      a,
      alpha.user.id,
      {
        title: 'Rock Night',
        genreId: 2,
        type: 'ALBUM',
        releaseDate: '2025-03-10',
      },
      [
        {
          title: 'Night Drive',
          durationSec: 300,
          explicit: true,
          playCount: 80,
        },
        { title: 'morning riff', durationSec: 120, playCount: 10 },
        {
          title: 'Hidden Morning',
          durationSec: 100,
          hidden: true,
          playCount: 999,
        },
      ],
    );
    await seedAlbum(
      b,
      beta.user.id,
      {
        title: 'Jazz Morning',
        genreId: 4,
        type: 'EP',
        releaseDate: '2023-01-20',
        publishedAt: '2026-01-01T00:00:00Z',
      },
      [{ title: 'Blue Morning', durationSec: 400, playCount: 5 }],
    );
    await seedAlbum(
      a,
      alpha.user.id,
      {
        title: 'Morning Draft',
        genreId: 1,
        type: 'SINGLE',
        releaseDate: '2024-06-01',
        status: 'DRAFT',
        publishedAt: null,
      },
      [{ title: 'Morning Draft Song', durationSec: 150, playCount: 500 }],
    );
    await seedAlbum(
      a,
      alpha.user.id,
      {
        title: 'Morning Future',
        genreId: 1,
        type: 'SINGLE',
        releaseDate: '2026-12-31',
        publishedAt: null,
      },
      [{ title: 'Morning Future Song', durationSec: 150, playCount: 400 }],
    );

    // Saves rank albums by popularity: Rock Night 2, Jazz Morning 1, Morning Pop 0.
    await ctx.prisma.albumSave.createMany({
      data: [
        { userId: fans[0].user.id, albumId: ids['Rock Night'] },
        { userId: fans[1].user.id, albumId: ids['Rock Night'] },
        { userId: fans[0].user.id, albumId: ids['Jazz Morning'] },
      ],
    });
    // Followers rank artists: Beta 2, Alpha 1.
    await ctx.prisma.follow.createMany({
      data: [
        { userId: fans[0].user.id, artistId: b },
        { userId: fans[1].user.id, artistId: b },
        { userId: fans[2].user.id, artistId: a },
      ],
    });
    const owner = fans[0].user.id;
    for (const [title, visibility] of [
      ['Morning Mix', 'PUBLIC'],
      ['Morning Secret', 'PRIVATE'],
      ['Morning Unlisted', 'UNLISTED'],
      ['Chill Set', 'PUBLIC'],
    ] as const) {
      const p = await ctx.prisma.playlist.create({
        data: { ownerId: owner, title, visibility },
      });
      ids[title] = p.id;
    }
    await ctx.prisma.playlistTrack.create({
      data: {
        playlistId: ids['Morning Mix'],
        trackId: ids['Night Drive'],
        position: 0,
      },
    });
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('tracks', () => {
    it('matches the title case-insensitively and never returns drafts, scheduled albums or hidden tracks', async () => {
      expect(await titles('type=tracks&q=MORNING')).toEqual([
        'Morning Light',
        'morning riff',
        'Blue Morning',
      ]);
    });

    it('filters by two genres', async () => {
      expect(await titles('type=tracks&genreId=1&genreId=4')).toEqual([
        'Morning Light',
        'Blue Morning',
      ]);
    });

    it('filters by year range; yearFrom > yearTo 400; a future year 400', async () => {
      expect(await titles('type=tracks&yearFrom=2024&yearTo=2024')).toEqual([
        'Morning Light',
      ]);
      expect(await titles('type=tracks&yearFrom=2025')).toEqual([
        'Night Drive',
        'morning riff',
      ]);
      await http()
        .get('/api/search?type=tracks&yearFrom=2025&yearTo=2024')
        .expect(400);
      await http()
        .get(
          `/api/search?type=tracks&yearTo=${Number(jakartaDateKey().slice(0, 4)) + 1}`,
        )
        .expect(400);
      await http().get('/api/search?type=tracks&yearFrom=1800').expect(400);
    });

    it('filters by duration range; min > max 400', async () => {
      expect(
        await titles('type=tracks&minDuration=150&maxDuration=350'),
      ).toEqual(['Night Drive', 'Morning Light']);
      await http()
        .get('/api/search?type=tracks&minDuration=300&maxDuration=100')
        .expect(400);
    });

    it('explicit=false excludes explicit tracks; explicit=true keeps only them; other values 400', async () => {
      expect(await titles('type=tracks&explicit=false')).not.toContain(
        'Night Drive',
      );
      expect(await titles('type=tracks&explicit=true')).toEqual([
        'Night Drive',
      ]);
      await http().get('/api/search?type=tracks&explicit=maybe').expect(400);
    });

    it('filters by album type', async () => {
      expect(await titles('type=tracks&albumType=SINGLE')).toEqual([
        'Morning Light',
      ]);
    });

    it('sorts by popularity (default), newest, title and duration in both orders', async () => {
      expect(await titles('type=tracks')).toEqual([
        'Night Drive',
        'Morning Light',
        'morning riff',
        'Blue Morning',
      ]);
      expect(await titles('type=tracks&sort=popularity&order=asc')).toEqual([
        'Blue Morning',
        'morning riff',
        'Morning Light',
        'Night Drive',
      ]);
      // Two tracks share Rock Night's release date (their tie-break is the random id), so compare albums.
      const albumsOf = async (qs: string) =>
        ((await search(qs)).data as Body[]).map(
          (t) => (t.album as Body).title as unknown,
        );
      expect(await albumsOf('type=tracks&sort=newest')).toEqual([
        'Rock Night',
        'Rock Night',
        'Morning Pop',
        'Jazz Morning',
      ]);
      expect(await albumsOf('type=tracks&sort=newest&order=asc')).toEqual([
        'Jazz Morning',
        'Morning Pop',
        'Rock Night',
        'Rock Night',
      ]);
      expect(await titles('type=tracks&sort=duration')).toEqual([
        'morning riff',
        'Morning Light',
        'Night Drive',
        'Blue Morning',
      ]);
      expect(await titles('type=tracks&sort=duration&order=desc')).toEqual([
        'Blue Morning',
        'Night Drive',
        'Morning Light',
        'morning riff',
      ]);
      const byTitle = (await titles('type=tracks&sort=title')) as string[];
      expect(byTitle).toHaveLength(4);
      expect(byTitle[0]).toBe('Blue Morning');
      expect(await titles('type=tracks&sort=title&order=desc')).toEqual(
        [...byTitle].reverse(),
      );
    });

    it('a sort that does not apply to the type is 400; a bad order is 400', async () => {
      await http().get('/api/search?type=tracks&sort=followers').expect(400);
      await http().get('/api/search?type=artists&sort=duration').expect(400);
      await http().get('/api/search?type=tracks&order=up').expect(400);
    });

    it('paginates: page 2 with limit 3 has the last result and correct meta; limit 51 400', async () => {
      const page2 = await search('type=tracks&limit=3&page=2');
      expect(page2.meta).toEqual({
        page: 2,
        limit: 3,
        total: 4,
        totalPages: 2,
      });
      expect((page2.data as Body[]).map((t) => t.title as unknown)).toEqual([
        'Blue Morning',
      ]);
      await http().get('/api/search?type=tracks&limit=51').expect(400);
      await http().get('/api/search?type=nope').expect(400);
    });

    it('results are TrackSummary objects', async () => {
      const [first] = (await search('type=tracks&q=night drive'))
        .data as Body[];
      expect(first).toMatchObject({
        title: 'Night Drive',
        explicit: true,
        artist: { artistName: 'Alpha Waves' },
        album: { title: 'Rock Night' },
      });
    });
  });

  describe('albums, artists, playlists', () => {
    it('albums: public only, title search, sorts by saves (default), newest and title; genre and type filters', async () => {
      expect(await titles('type=albums')).toEqual([
        'Rock Night',
        'Jazz Morning',
        'Morning Pop',
      ]);
      expect(await titles('type=albums&q=morning')).toEqual([
        'Jazz Morning',
        'Morning Pop',
      ]);
      expect(await titles('type=albums&sort=newest')).toEqual([
        'Rock Night',
        'Morning Pop',
        'Jazz Morning',
      ]);
      expect(await titles('type=albums&sort=title')).toEqual([
        'Jazz Morning',
        'Morning Pop',
        'Rock Night',
      ]);
      expect(await titles('type=albums&genreId=2')).toEqual(['Rock Night']);
      expect(await titles('type=albums&albumType=EP')).toEqual([
        'Jazz Morning',
      ]);
      const [album] = (await search('type=albums&q=rock')).data as Body[];
      expect(album).not.toHaveProperty('status');
      expect(album.trackCount).toBe(2); // the hidden track is not counted
    });

    it('artists: name search, sorted by followers (default) or name', async () => {
      const names = async (qs: string) =>
        ((await search(qs)).data as Body[]).map((a) => a.artistName as unknown);
      expect(await names('type=artists')).toEqual([
        'Beta Morning Band',
        'Alpha Waves',
      ]);
      expect(await names('type=artists&sort=name')).toEqual([
        'Alpha Waves',
        'Beta Morning Band',
      ]);
      expect(await names('type=artists&q=morning')).toEqual([
        'Beta Morning Band',
      ]);
      expect(
        ((await search('type=artists&q=beta')).data as Body[])[0],
      ).toMatchObject({ followerCount: 2 });
    });

    it('playlists: only PUBLIC ones (no private or unlisted), sorted by newest or title', async () => {
      expect(await titles('type=playlists&q=morning')).toEqual(['Morning Mix']);
      expect(await titles('type=playlists&sort=title')).toEqual([
        'Chill Set',
        'Morning Mix',
      ]);
      const [mix] = (await search('type=playlists&q=mix')).data as Body[];
      expect(mix).toMatchObject({
        trackCount: 1,
        totalDurationSec: 300,
        owner: { username: 'fan_one' },
      });
    });
  });

  describe('type=all', () => {
    it('returns the four lists without meta', async () => {
      const all = await search('q=morning');
      expect(Object.keys(all).sort()).toEqual([
        'albums',
        'artists',
        'playlists',
        'tracks',
      ]);
      expect((all.tracks as Body[]).map((t) => t.title as unknown)).toEqual([
        'Morning Light',
        'morning riff',
        'Blue Morning',
      ]);
      expect((all.albums as Body[]).map((a) => a.title as unknown)).toEqual([
        'Jazz Morning',
        'Morning Pop',
      ]);
      expect(
        (all.artists as Body[]).map((a) => a.artistName as unknown),
      ).toEqual(['Beta Morning Band']);
      expect((all.playlists as Body[]).map((p) => p.title as unknown)).toEqual([
        'Morning Mix',
      ]);
    });

    it('without q returns at most 5 of each', async () => {
      const all = await search('');
      expect((all.tracks as Body[]).length).toBeLessThanOrEqual(5);
      expect(all).not.toHaveProperty('meta');
    });
  });

  describe('browse', () => {
    it('new releases: public albums by publishedAt, newest first, paginated', async () => {
      const res = (
        await http().get('/api/browse/new-releases?limit=2').expect(200)
      ).body as Body;
      expect((res.data as Body[]).map((a) => a.title as unknown)).toEqual([
        'Jazz Morning',
        'Rock Night',
      ]);
      expect(res.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
    });

    it('trending: plays over the last 7 days only, public tracks only, limited', async () => {
      const today = jakartaDateKey();
      await ctx.prisma.trackDailyStat.createMany({
        data: [
          {
            trackId: ids['Blue Morning'],
            date: dateKeyToDate(today),
            plays: 30,
            uniqueListeners: 3,
          },
          {
            trackId: ids['Blue Morning'],
            date: dateKeyToDate(addDays(today, -6)),
            plays: 5,
            uniqueListeners: 1,
          },
          {
            trackId: ids['morning riff'],
            date: dateKeyToDate(addDays(today, -1)),
            plays: 20,
            uniqueListeners: 2,
          },
          {
            trackId: ids['Night Drive'],
            date: dateKeyToDate(addDays(today, -7)),
            plays: 100,
            uniqueListeners: 9,
          }, // too old
          {
            trackId: ids['Hidden Morning'],
            date: dateKeyToDate(today),
            plays: 500,
            uniqueListeners: 50,
          }, // hidden
        ],
      });
      const top = (await http().get('/api/browse/trending').expect(200))
        .body as Body[];
      expect(top.map((t) => t.title as unknown)).toEqual([
        'Blue Morning',
        'morning riff',
      ]);
      const one = (await http().get('/api/browse/trending?limit=1').expect(200))
        .body as Body[];
      expect(one.map((t) => t.title as unknown)).toEqual(['Blue Morning']);
      await http().get('/api/browse/trending?limit=0').expect(400);
      await http().get('/api/browse/trending?limit=51').expect(400);
    });
  });
});
