import { randomUUID } from 'crypto';
import { access } from 'fs/promises';
import { join } from 'path';
import request from 'supertest';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  resetDb,
} from './utils/app';
import {
  albumInput,
  Body,
  createAlbum,
  setStatus,
  uploadCover,
  uploadTrack,
} from './utils/catalog';

const onDisk = (storedPath: string) =>
  access(join(process.cwd(), process.env.UPLOAD_DIR!, storedPath)).then(
    () => true,
    () => false,
  );

describe('Catalogue (US-02, US-07 edit rules, US-11, US-12 profile)', () => {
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
    artist = await createUser(ctx, { role: 'ARTIST', username: 'artist_one' });
    otherArtist = await createUser(ctx, {
      role: 'ARTIST',
      username: 'artist_two',
    });
    listener = await createUser(ctx, { username: 'listener_one' });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'admin_one' });
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('POST /albums', () => {
    it('201 creates a DRAFT with the default colour for its type, a slug and a status log row', async () => {
      const album = await createAlbum(ctx, artist.auth);
      expect(album).toMatchObject({
        title: 'Blue Tape',
        slug: 'blue-tape',
        type: 'EP',
        status: 'DRAFT',
        releaseDate: '2026-01-15',
        cassette: { color: '#2E86AB', style: 'CLASSIC' },
        genre: { id: 1, name: 'Pop', slug: 'pop' },
        artist: { id: artist.user.artist!.id },
        trackCount: 0,
        totalDurationSec: 0,
        coverUrl: null,
        tracks: [],
        saved: false,
        publishedAt: null,
        rightsConfirmedAt: null,
        deletedAt: null,
      });
      const log = await ctx.prisma.releaseStatusLog.findMany({
        where: { albumId: album.id as string },
      });
      expect(log).toMatchObject([
        { fromStatus: null, toStatus: 'DRAFT', actorId: artist.user.id },
      ]);
    });

    it('uses #E4572E for singles and #F2C14E for albums; stores a given colour uppercase', async () => {
      expect(
        (await createAlbum(ctx, artist.auth, { ...albumInput, type: 'SINGLE' }))
          .cassette,
      ).toMatchObject({ color: '#E4572E' });
      expect(
        (await createAlbum(ctx, artist.auth, { ...albumInput, type: 'ALBUM' }))
          .cassette,
      ).toMatchObject({ color: '#F2C14E' });
      const custom = await createAlbum(ctx, artist.auth, {
        ...albumInput,
        cassetteColor: '#abcdef',
        cassetteStyle: 'CHROME',
      });
      expect(custom.cassette).toEqual({ color: '#ABCDEF', style: 'CHROME' });
    });

    it('403 for a listener and an admin, 401 anonymous', async () => {
      await http()
        .post('/api/albums')
        .set(listener.auth)
        .send(albumInput)
        .expect(403);
      await http()
        .post('/api/albums')
        .set(admin.auth)
        .send(albumInput)
        .expect(403);
      await http().post('/api/albums').send(albumInput).expect(401);
    });

    it('400 for missing title, bad colour, unknown genre, invalid date', async () => {
      const noTitle: Partial<typeof albumInput> = { ...albumInput };
      delete noTitle.title;
      await http()
        .post('/api/albums')
        .set(artist.auth)
        .send(noTitle)
        .expect(400);
      await http()
        .post('/api/albums')
        .set(artist.auth)
        .send({ ...albumInput, cassetteColor: 'red' })
        .expect(400);
      const genre = await http()
        .post('/api/albums')
        .set(artist.auth)
        .send({ ...albumInput, genreId: 99 })
        .expect(400);
      expect((genre.body as Body).message).toBe('Unknown genre');
      await http()
        .post('/api/albums')
        .set(artist.auth)
        .send({ ...albumInput, releaseDate: '2026-02-30' })
        .expect(400);
    });

    it('gives a second album with the same title the slug -2; another artist can reuse the slug', async () => {
      await createAlbum(ctx, artist.auth);
      expect((await createAlbum(ctx, artist.auth)).slug).toBe('blue-tape-2');
      expect((await createAlbum(ctx, otherArtist.auth)).slug).toBe('blue-tape');
    });
  });

  describe('GET /albums/:id', () => {
    it('owner sees a draft with status; others and anonymous get 404; admin 200', async () => {
      const album = await createAlbum(ctx, artist.auth);
      const own = await http()
        .get(`/api/albums/${album.id}`)
        .set(artist.auth)
        .expect(200);
      expect((own.body as Body).status).toBe('DRAFT');
      await http()
        .get(`/api/albums/${album.id}`)
        .set(otherArtist.auth)
        .expect(404);
      await http().get(`/api/albums/${album.id}`).expect(404);
      expect(
        (
          (
            await http()
              .get(`/api/albums/${album.id}`)
              .set(admin.auth)
              .expect(200)
          ).body as Body
        ).status,
      ).toBe('DRAFT');
    });

    it('404 for a random UUID, 400 for a non-UUID', async () => {
      await http().get(`/api/albums/${randomUUID()}`).expect(404);
      await http().get('/api/albums/not-a-uuid').expect(400);
    });

    it('a published album is public without owner fields; hidden tracks are left out for others', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await uploadTrack(ctx, artist.auth, album.id as string, 'One');
      const two = await uploadTrack(
        ctx,
        artist.auth,
        album.id as string,
        'Two',
      );
      await http()
        .patch(`/api/tracks/${two.id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      await setStatus(ctx, album.id as string, 'PUBLISHED');

      const anon = (await http().get(`/api/albums/${album.id}`).expect(200))
        .body as Body;
      expect(anon.saved).toBeNull();
      expect(anon).not.toHaveProperty('status');
      expect(anon).not.toHaveProperty('rightsConfirmedAt');
      expect(anon.trackCount).toBe(1);
      expect((anon.tracks as Body[]).map((t) => t.title as unknown)).toEqual([
        'One',
      ]);
      expect((anon.tracks as Body[])[0]).not.toHaveProperty('hidden');

      expect(
        (
          (
            await http()
              .get(`/api/albums/${album.id}`)
              .set(listener.auth)
              .expect(200)
          ).body as Body
        ).saved,
      ).toBe(false);

      const own = (
        await http().get(`/api/albums/${album.id}`).set(artist.auth).expect(200)
      ).body as Body;
      expect(own.trackCount).toBe(2);
      expect(
        (own.tracks as Body[]).map(
          (t) => [t.title, t.hidden, t.hasAudio] as unknown[],
        ),
      ).toEqual([
        ['One', false, true],
        ['Two', true, true],
      ]);
    });
  });

  describe('PATCH /albums/:id (edit rules)', () => {
    it('owner 200; another artist 403; admin 403; the slug never changes', async () => {
      const album = await createAlbum(ctx, artist.auth);
      const res = await http()
        .patch(`/api/albums/${album.id}`)
        .set(artist.auth)
        .send({ title: 'Red Tape', genreId: 2 })
        .expect(200);
      expect(res.body as Body).toMatchObject({
        title: 'Red Tape',
        slug: 'blue-tape',
        genre: { id: 2 },
      });
      await http()
        .patch(`/api/albums/${album.id}`)
        .set(otherArtist.auth)
        .send({ title: 'X' })
        .expect(403);
      await http()
        .patch(`/api/albums/${album.id}`)
        .set(admin.auth)
        .send({ title: 'X' })
        .expect(403);
    });

    it('PENDING_REVIEW: 409 naming the status', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await setStatus(ctx, album.id as string, 'PENDING_REVIEW');
      const res = await http()
        .patch(`/api/albums/${album.id}`)
        .set(artist.auth)
        .send({ title: 'X' })
        .expect(409);
      expect((res.body as Body).message).toBe(
        'Album is PENDING_REVIEW; this change is not allowed',
      );
    });

    it('PUBLISHED and REJECTED: title and colour 200, genre / type / date 409', async () => {
      for (const status of ['PUBLISHED', 'REJECTED'] as const) {
        const album = await createAlbum(ctx, artist.auth);
        await setStatus(ctx, album.id as string, status);
        await http()
          .patch(`/api/albums/${album.id}`)
          .set(artist.auth)
          .send({ title: 'New', cassetteColor: '#000000' })
          .expect(200);
        await http()
          .patch(`/api/albums/${album.id}`)
          .set(artist.auth)
          .send({ genreId: 3 })
          .expect(409);
        await http()
          .patch(`/api/albums/${album.id}`)
          .set(artist.auth)
          .send({ type: 'ALBUM' })
          .expect(409);
        await http()
          .patch(`/api/albums/${album.id}`)
          .set(artist.auth)
          .send({ releaseDate: '2026-03-01' })
          .expect(409);
      }
    });

    it('TAKEN_DOWN: everything 409', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await setStatus(ctx, album.id as string, 'TAKEN_DOWN');
      await http()
        .patch(`/api/albums/${album.id}`)
        .set(artist.auth)
        .send({ title: 'New' })
        .expect(409);
    });
  });

  describe('DELETE /albums/:id', () => {
    it('hard-deletes a draft with its tracks and files, and frees the storage', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await uploadCover(ctx, artist.auth, album.id as string);
      await uploadTrack(ctx, artist.auth, album.id as string);
      const paths = (await ctx.prisma.fileAsset.findMany()).map(
        (f) => f.storedPath,
      );
      expect(paths).toHaveLength(2);
      for (const p of paths) expect(await onDisk(p)).toBe(true);

      await http()
        .delete(`/api/albums/${album.id}`)
        .set(artist.auth)
        .expect(204);
      for (const p of paths) expect(await onDisk(p)).toBe(false);
      expect(await ctx.prisma.fileAsset.count()).toBe(0);
      expect(await ctx.prisma.track.count()).toBe(0);
      expect(
        (
          await ctx.prisma.artistProfile.findUniqueOrThrow({
            where: { id: artist.user.artist!.id },
          })
        ).storageUsedBytes,
      ).toBe(0);
      await http().get(`/api/albums/${album.id}`).set(artist.auth).expect(404);
    });

    it('hard-deletes a REJECTED album', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await setStatus(ctx, album.id as string, 'REJECTED');
      await http()
        .delete(`/api/albums/${album.id}`)
        .set(artist.auth)
        .expect(204);
      expect(await ctx.prisma.album.count()).toBe(0);
    });

    it('409 for PENDING_REVIEW and PUBLISHED', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await setStatus(ctx, album.id as string, 'PENDING_REVIEW');
      await http()
        .delete(`/api/albums/${album.id}`)
        .set(artist.auth)
        .expect(409);
      await setStatus(ctx, album.id as string, 'PUBLISHED');
      const res = await http()
        .delete(`/api/albums/${album.id}`)
        .set(artist.auth)
        .expect(409);
      expect((res.body as Body).message).toContain('unpublish first');
    });

    it('soft-deletes a TAKEN_DOWN album: row kept, 404 afterwards, hidden from /me/albums', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await setStatus(ctx, album.id as string, 'TAKEN_DOWN');
      await http()
        .delete(`/api/albums/${album.id}`)
        .set(artist.auth)
        .expect(204);
      expect(
        (
          await ctx.prisma.album.findUniqueOrThrow({
            where: { id: album.id as string },
          })
        ).deletedAt,
      ).not.toBeNull();
      await http().get(`/api/albums/${album.id}`).set(artist.auth).expect(404);
      const mine = (
        await http().get('/api/me/albums').set(artist.auth).expect(200)
      ).body as Body;
      expect((mine.meta as Body).total).toBe(0);
    });

    it('403 for another artist, 401 anonymous', async () => {
      const album = await createAlbum(ctx, artist.auth);
      await http()
        .delete(`/api/albums/${album.id}`)
        .set(otherArtist.auth)
        .expect(403);
      await http().delete(`/api/albums/${album.id}`).expect(401);
    });
  });

  describe('GET /me/albums', () => {
    it('lists own albums newest first with status, filterable by status; listeners 403', async () => {
      const first = await createAlbum(ctx, artist.auth, {
        ...albumInput,
        title: 'First',
      });
      await createAlbum(ctx, artist.auth, { ...albumInput, title: 'Second' });
      await createAlbum(ctx, otherArtist.auth);
      await setStatus(ctx, first.id as string, 'REJECTED');

      const all = (
        await http().get('/api/me/albums').set(artist.auth).expect(200)
      ).body as Body;
      expect(all.meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
      expect(
        (all.data as Body[]).map((a) => [a.title, a.status] as unknown[]),
      ).toEqual([
        ['Second', 'DRAFT'],
        ['First', 'REJECTED'],
      ]);

      const rejected = (
        await http()
          .get('/api/me/albums?status=REJECTED')
          .set(artist.auth)
          .expect(200)
      ).body as Body;
      expect((rejected.data as Body[]).map((a) => a.title as unknown)).toEqual([
        'First',
      ]);
      await http()
        .get('/api/me/albums?status=NOPE')
        .set(artist.auth)
        .expect(400);
      await http().get('/api/me/albums').set(listener.auth).expect(403);
    });
  });

  describe('tracks: edit, hide, featured artists', () => {
    it('PATCH edits title, explicit and lyrics; GET shows them to the owner', async () => {
      const album = await createAlbum(ctx, artist.auth);
      const track = await uploadTrack(ctx, artist.auth, album.id as string);
      const res = await http()
        .patch(`/api/tracks/${track.id}`)
        .set(artist.auth)
        .send({ title: 'New', explicit: true, lyrics: 'la la' })
        .expect(200);
      expect(res.body as Body).toMatchObject({
        title: 'New',
        explicit: true,
        lyrics: 'la la',
        hidden: false,
      });
      await http()
        .patch(`/api/tracks/${track.id}`)
        .set(otherArtist.auth)
        .send({ title: 'X' })
        .expect(403);
    });

    it('featured artists: replaces the set; own artist or unknown id 400; more than 5 400', async () => {
      const album = await createAlbum(ctx, artist.auth);
      const track = await uploadTrack(ctx, artist.auth, album.id as string);
      const other = otherArtist.user.artist!.id;
      const res = await http()
        .patch(`/api/tracks/${track.id}`)
        .set(artist.auth)
        .send({ featuredArtistIds: [other] })
        .expect(200);
      expect((res.body as Body).featuredArtists).toEqual([
        {
          id: other,
          artistName: otherArtist.user.artist!.artistName,
          slug: 'artist-two',
        },
      ]);
      await http()
        .patch(`/api/tracks/${track.id}`)
        .set(artist.auth)
        .send({ featuredArtistIds: [artist.user.artist!.id] })
        .expect(400);
      await http()
        .patch(`/api/tracks/${track.id}`)
        .set(artist.auth)
        .send({ featuredArtistIds: [randomUUID()] })
        .expect(400);
      const six = Array.from({ length: 6 }, () => randomUUID());
      await http()
        .patch(`/api/tracks/${track.id}`)
        .set(artist.auth)
        .send({ featuredArtistIds: six })
        .expect(400);
      const cleared = await http()
        .patch(`/api/tracks/${track.id}`)
        .set(artist.auth)
        .send({ featuredArtistIds: [] })
        .expect(200);
      expect((cleared.body as Body).featuredArtists).toEqual([]);
    });

    it('trackNumber: a taken number 409; DRAFT only', async () => {
      const album = await createAlbum(ctx, artist.auth);
      const one = await uploadTrack(
        ctx,
        artist.auth,
        album.id as string,
        'One',
      );
      await uploadTrack(ctx, artist.auth, album.id as string, 'Two');
      await http()
        .patch(`/api/tracks/${one.id}`)
        .set(artist.auth)
        .send({ trackNumber: 2 })
        .expect(409);
      expect(
        (
          (
            await http()
              .patch(`/api/tracks/${one.id}`)
              .set(artist.auth)
              .send({ trackNumber: 5 })
              .expect(200)
          ).body as Body
        ).trackNumber,
      ).toBe(5);
      await setStatus(ctx, album.id as string, 'PUBLISHED');
      await http()
        .patch(`/api/tracks/${one.id}`)
        .set(artist.auth)
        .send({ trackNumber: 7 })
        .expect(409);
      await http()
        .patch(`/api/tracks/${one.id}`)
        .set(artist.auth)
        .send({ title: 'Still editable' })
        .expect(200);
    });

    it('hidden tracks are 404 for others on a published album; the owner still sees them', async () => {
      const album = await createAlbum(ctx, artist.auth);
      const track = await uploadTrack(ctx, artist.auth, album.id as string);
      await setStatus(ctx, album.id as string, 'PUBLISHED');
      const pub = (await http().get(`/api/tracks/${track.id}`).expect(200))
        .body as Body;
      expect(pub).not.toHaveProperty('hidden');

      await http()
        .patch(`/api/tracks/${track.id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      await http().get(`/api/tracks/${track.id}`).expect(404);
      expect(
        (
          (
            await http()
              .get(`/api/tracks/${track.id}`)
              .set(artist.auth)
              .expect(200)
          ).body as Body
        ).hidden,
      ).toBe(true);
    });

    it('tracks of a draft album are 404 for others; hiding on PENDING_REVIEW 409', async () => {
      const album = await createAlbum(ctx, artist.auth);
      const track = await uploadTrack(ctx, artist.auth, album.id as string);
      await http()
        .get(`/api/tracks/${track.id}`)
        .set(listener.auth)
        .expect(404);
      await setStatus(ctx, album.id as string, 'PENDING_REVIEW');
      await http()
        .patch(`/api/tracks/${track.id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(409);
    });
  });

  describe('genres and artist pages', () => {
    it('GET /genres lists the 10 fixed genres', async () => {
      const res = await http().get('/api/genres').expect(200);
      expect((res.body as Body[]).map((g) => g.name as unknown)).toEqual([
        'Pop',
        'Rock',
        'Hip-Hop',
        'Jazz',
        'Electronic',
        'Dangdut',
        'Indie',
        'Classical',
        'R&B',
        'Lo-fi',
      ]);
    });

    it('GET /artists/:slug shows only published albums and top tracks; following is null when anonymous', async () => {
      const published = await createAlbum(ctx, artist.auth, {
        ...albumInput,
        title: 'Out Now',
      });
      await createAlbum(ctx, artist.auth, {
        ...albumInput,
        title: 'Secret Draft',
      });
      const low = await uploadTrack(
        ctx,
        artist.auth,
        published.id as string,
        'Low',
      );
      const high = await uploadTrack(
        ctx,
        artist.auth,
        published.id as string,
        'High',
      );
      await ctx.prisma.track.update({
        where: { id: low.id as string },
        data: { playCount: 1 },
      });
      await ctx.prisma.track.update({
        where: { id: high.id as string },
        data: { playCount: 9 },
      });
      await setStatus(ctx, published.id as string, 'PUBLISHED');
      await ctx.prisma.follow.create({
        data: { userId: listener.user.id, artistId: artist.user.artist!.id },
      });

      const anon = (await http().get('/api/artists/artist-one').expect(200))
        .body as Body;
      expect(anon).toMatchObject({
        slug: 'artist-one',
        followerCount: 1,
        following: null,
        bio: null,
        avatarUrl: null,
      });
      expect((anon.albums as Body[]).map((a) => a.title as unknown)).toEqual([
        'Out Now',
      ]);
      expect((anon.albums as Body[])[0]).not.toHaveProperty('status');
      expect((anon.topTracks as Body[]).map((t) => t.title as unknown)).toEqual(
        ['High', 'Low'],
      );

      expect(
        (
          (
            await http()
              .get('/api/artists/artist-one')
              .set(listener.auth)
              .expect(200)
          ).body as Body
        ).following,
      ).toBe(true);
      expect(
        (
          (
            await http()
              .get('/api/artists/artist-one')
              .set(otherArtist.auth)
              .expect(200)
          ).body as Body
        ).following,
      ).toBe(false);
      await http().get('/api/artists/nobody').expect(404);
    });
  });

  describe('profile: PATCH /me and POST /me/artist-profile', () => {
    it('updates display name and bio, merges email preferences', async () => {
      const res = await http()
        .patch('/api/me')
        .set(listener.auth)
        .send({
          displayName: 'New Name',
          bio: '<i>Hello</i>',
          emailPrefs: { weeklyReport: false },
        })
        .expect(200);
      expect(res.body as Body).toMatchObject({
        displayName: 'New Name',
        bio: 'Hello',
        emailPrefs: { newReleases: true, weeklyReport: false },
      });
      const again = await http()
        .patch('/api/me')
        .set(listener.auth)
        .send({ emailPrefs: { newReleases: false } })
        .expect(200);
      expect((again.body as Body).emailPrefs).toEqual({
        newReleases: false,
        weeklyReport: false,
      });
    });

    it('400 for a long bio, an unknown preference, an empty display name; 401 anonymous', async () => {
      await http()
        .patch('/api/me')
        .set(listener.auth)
        .send({ bio: 'x'.repeat(301) })
        .expect(400);
      await http()
        .patch('/api/me')
        .set(listener.auth)
        .send({ emailPrefs: { marketing: true } })
        .expect(400);
      await http()
        .patch('/api/me')
        .set(listener.auth)
        .send({ displayName: '' })
        .expect(400);
      await http().patch('/api/me').send({ bio: 'x' }).expect(401);
    });

    it('turns a listener into an artist who can then create an album with the same token', async () => {
      const res = await http()
        .post('/api/me/artist-profile')
        .set(listener.auth)
        .send({ artistName: 'Fresh Voice' })
        .expect(201);
      expect(res.body as Body).toMatchObject({
        role: 'ARTIST',
        artist: { artistName: 'Fresh Voice', slug: 'fresh-voice' },
      });
      await createAlbum(ctx, listener.auth);
    });

    it('409 for an artist and for a taken name; 403 for an admin', async () => {
      const already = await http()
        .post('/api/me/artist-profile')
        .set(artist.auth)
        .send({ artistName: 'Another' })
        .expect(409);
      expect((already.body as Body).message).toBe('Already an artist');
      await http()
        .post('/api/me/artist-profile')
        .set(listener.auth)
        .send({ artistName: artist.user.artist!.artistName.toUpperCase() })
        .expect(409);
      await http()
        .post('/api/me/artist-profile')
        .set(admin.auth)
        .send({ artistName: 'Admin Band' })
        .expect(403);
    });
  });
});
