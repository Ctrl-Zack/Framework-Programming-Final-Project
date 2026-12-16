import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { EVENTS } from '../src/common/events';
import {
  addDays,
  jakartaDateKey,
  jakartaDayStartUtc,
} from '../src/common/utils/dates';
import { ReleasePublisherJob } from '../src/jobs/release-publisher.job';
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
import { createPublishedAlbum } from './utils/factories';

const REASON = 'Cover art uses a logo we cannot verify.';

describe('Release workflow (US-07, US-08 review)', () => {
  let ctx: Ctx;
  let artist: Awaited<ReturnType<typeof createUser>>;
  let otherArtist: Awaited<ReturnType<typeof createUser>>;
  let listener: Awaited<ReturnType<typeof createUser>>;
  let admin: Awaited<ReturnType<typeof createUser>>;
  const events: { name: string; payload: Body }[] = [];
  const http = () => request(ctx.app.getHttpServer());
  const names = () => events.map((e) => e.name);

  /** A DRAFT with a cover and one track: ready to submit. */
  async function readyAlbum(releaseDate = jakartaDateKey()): Promise<string> {
    const album = await createAlbum(ctx, artist.auth, {
      ...albumInput,
      releaseDate,
    });
    await uploadCover(ctx, artist.auth, album.id as string);
    await uploadTrack(ctx, artist.auth, album.id as string);
    return album.id as string;
  }
  const submit = (
    id: string,
    body: object = { confirmRights: true },
    who = artist,
  ) => http().post(`/api/albums/${id}/submit`).set(who.auth).send(body);
  const admin$ = (
    id: string,
    action: 'approve' | 'reject' | 'takedown',
    body: object = {},
  ) =>
    http()
      .post(`/api/admin/releases/${id}/${action}`)
      .set(admin.auth)
      .send(body);

  beforeAll(async () => {
    ctx = await createTestApp();
    const emitter = ctx.app.get(EventEmitter2);
    for (const name of [
      EVENTS.releaseSubmitted,
      EVENTS.releaseStatusChanged,
      EVENTS.releasePublished,
    ]) {
      emitter.on(name, (payload: Body) => {
        events.push({ name, payload });
      });
    }
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ctx.mail.send.mockClear();
    artist = await createUser(ctx, {
      role: 'ARTIST',
      username: 'release_artist',
    });
    otherArtist = await createUser(ctx, {
      role: 'ARTIST',
      username: 'other_artist',
    });
    listener = await createUser(ctx, { username: 'release_listener' });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'release_admin' });
    events.length = 0;
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('submit', () => {
    it('200 moves a complete album to PENDING_REVIEW, stores the rights confirmation, emits events', async () => {
      const id = await readyAlbum();
      const res = await submit(id).expect(200);
      expect(res.body as Body).toMatchObject({ status: 'PENDING_REVIEW' });
      expect((res.body as Body).rightsConfirmedAt).not.toBeNull();
      expect(events).toEqual([
        {
          name: EVENTS.releaseStatusChanged,
          payload: {
            albumId: id,
            from: 'DRAFT',
            to: 'PENDING_REVIEW',
            reason: null,
            actorId: artist.user.id,
          },
        },
        { name: EVENTS.releaseSubmitted, payload: { albumId: id } },
      ]);
    });

    it('400 without confirmRights or with false', async () => {
      const id = await readyAlbum();
      await submit(id, {}).expect(400);
      await submit(id, { confirmRights: false }).expect(400);
    });

    it('403 for an unverified artist', async () => {
      const unverified = await createUser(ctx, {
        role: 'ARTIST',
        username: 'unverified_artist',
        verified: false,
      });
      const album = await createAlbum(ctx, unverified.auth);
      const res = await submit(
        album.id as string,
        undefined,
        unverified,
      ).expect(403);
      expect((res.body as Body).message).toBe('Email not verified');
    });

    it('422 listing every missing item', async () => {
      const album = await createAlbum(ctx, artist.auth);
      const res = await submit(album.id as string).expect(422);
      expect((res.body as Body).message).toEqual([
        'Cover image is missing',
        'Album has no tracks',
      ]);
    });

    it('422 names a track without audio', async () => {
      const id = await readyAlbum();
      const track = await ctx.prisma.track.findFirstOrThrow({
        where: { albumId: id },
      });
      await ctx.prisma.track.update({
        where: { id: track.id },
        data: { audioId: null },
      });
      expect(((await submit(id).expect(422)).body as Body).message).toEqual([
        'Track "Song" has no audio',
      ]);
    });

    it('403 for another artist; 409 when already pending', async () => {
      const id = await readyAlbum();
      await submit(id, undefined, otherArtist).expect(403);
      await submit(id).expect(200);
      expect(((await submit(id).expect(409)).body as Body).message).toBe(
        'Cannot move album from PENDING_REVIEW to PENDING_REVIEW',
      );
    });
  });

  describe('edit rules around review', () => {
    it('adding a track or changing the genre while pending 409; title while published 200', async () => {
      const id = await readyAlbum();
      await submit(id).expect(200);
      await http()
        .post(`/api/albums/${id}/tracks`)
        .set(artist.auth)
        .field('title', 'Late')
        .attach('file', Buffer.alloc(64), 'x.wav')
        .expect(409);
      await http()
        .patch(`/api/albums/${id}`)
        .set(artist.auth)
        .send({ genreId: 2 })
        .expect(409);

      await admin$(id, 'approve').expect(200);
      await http()
        .patch(`/api/albums/${id}`)
        .set(artist.auth)
        .send({ title: 'Renamed After Release' })
        .expect(200);
    });
  });

  describe('admin review', () => {
    it('artist calling approve 403; listener calling the queue 403; the queue lists pending albums', async () => {
      const id = await readyAlbum();
      await submit(id).expect(200);
      await http()
        .post(`/api/admin/releases/${id}/approve`)
        .set(artist.auth)
        .expect(403);
      await http().get('/api/admin/releases').set(listener.auth).expect(403);

      const queue = (
        await http().get('/api/admin/releases').set(admin.auth).expect(200)
      ).body as Body;
      expect(
        (queue.data as Body[]).map((a) => [a.id, a.status] as unknown[]),
      ).toEqual([[id, 'PENDING_REVIEW']]);
    });

    it('queue: oldest submission first, filters by genre, submission days and status', async () => {
      const first = await readyAlbum();
      await submit(first).expect(200);
      const second = await createAlbum(ctx, otherArtist.auth, {
        ...albumInput,
        genreId: 5,
      });
      await uploadCover(ctx, otherArtist.auth, second.id as string);
      await uploadTrack(ctx, otherArtist.auth, second.id as string);
      await submit(second.id as string, undefined, otherArtist).expect(200);
      await createAlbum(ctx, artist.auth, {
        ...albumInput,
        title: 'Still Draft',
      });

      // Move the first submission to three days ago.
      const threeDaysAgo = addDays(jakartaDateKey(), -3);
      await ctx.prisma.album.update({
        where: { id: first },
        data: { submittedAt: jakartaDayStartUtc(threeDaysAgo) },
      });

      const ids = async (q: string) =>
        (
          (
            (
              await http()
                .get(`/api/admin/releases${q}`)
                .set(admin.auth)
                .expect(200)
            ).body as Body
          ).data as Body[]
        ).map((a) => a.id as unknown);
      expect(await ids('')).toEqual([first, second.id]);
      expect(await ids('?genreId=5')).toEqual([second.id]);
      expect(await ids(`?from=${threeDaysAgo}&to=${threeDaysAgo}`)).toEqual([
        first,
      ]);
      expect(await ids(`?from=${jakartaDateKey()}`)).toEqual([second.id]);
      expect(await ids('?status=DRAFT')).toHaveLength(1);
      await http()
        .get('/api/admin/releases?from=2026-13-01')
        .set(admin.auth)
        .expect(400);
    });

    it('approve 200 publishes now: publishedAt set, anonymous GET 200, release.published emitted', async () => {
      const id = await readyAlbum();
      await submit(id).expect(200);
      events.length = 0;
      const res = await admin$(id, 'approve').expect(200);
      expect(res.body as Body).toMatchObject({ status: 'PUBLISHED' });
      expect((res.body as Body).publishedAt).not.toBeNull();
      expect(names()).toEqual([
        EVENTS.releaseStatusChanged,
        EVENTS.releasePublished,
      ]);
      await http().get(`/api/albums/${id}`).expect(200);
    });

    it('reject: 400 without a reason or with a short one; 200 with a reason; then reopen 200 -> DRAFT', async () => {
      const id = await readyAlbum();
      await submit(id).expect(200);
      await admin$(id, 'reject').expect(400);
      await admin$(id, 'reject', { reason: 'too short' }).expect(400);
      const res = await admin$(id, 'reject', { reason: REASON }).expect(200);
      expect((res.body as Body).status).toBe('REJECTED');
      expect(events.at(-1)).toEqual({
        name: EVENTS.releaseStatusChanged,
        payload: {
          albumId: id,
          from: 'PENDING_REVIEW',
          to: 'REJECTED',
          reason: REASON,
          actorId: admin.user.id,
        },
      });

      expect(
        (
          (
            await http()
              .post(`/api/albums/${id}/reopen`)
              .set(artist.auth)
              .expect(200)
          ).body as Body
        ).status,
      ).toBe('DRAFT');
    });

    it('unpublish by the owner 200 -> TAKEN_DOWN and anonymous 404; admin takedown with reason 200', async () => {
      const { album } = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 1,
        seconds: 6,
      });
      const res = await http()
        .post(`/api/albums/${album.id}/unpublish`)
        .set(artist.auth)
        .expect(200);
      expect((res.body as Body).status).toBe('TAKEN_DOWN');
      await http().get(`/api/albums/${album.id}`).expect(404);

      const other = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 1,
        seconds: 6,
        title: 'Other',
      });
      await admin$(other.album.id as string, 'takedown').expect(400);
      expect(
        (
          (
            await admin$(other.album.id as string, 'takedown', {
              reason: REASON,
            }).expect(200)
          ).body as Body
        ).status,
      ).toBe('TAKEN_DOWN');
    });

    it('illegal transitions 409: approve a DRAFT, reopen a PUBLISHED, unpublish a DRAFT, take down a REJECTED', async () => {
      const id = await readyAlbum();
      expect(
        ((await admin$(id, 'approve').expect(409)).body as Body).message,
      ).toBe('Cannot move album from DRAFT to PUBLISHED');
      await http()
        .post(`/api/albums/${id}/unpublish`)
        .set(artist.auth)
        .expect(409);
      await setStatus(ctx, id, 'PUBLISHED');
      await http()
        .post(`/api/albums/${id}/reopen`)
        .set(artist.auth)
        .expect(409);
      await setStatus(ctx, id, 'REJECTED');
      await admin$(id, 'takedown', { reason: REASON }).expect(409);
    });

    it('404 for an unknown album, 400 for a non-UUID', async () => {
      await admin$(randomUUID(), 'approve').expect(404);
      await admin$('nope', 'approve').expect(400);
    });
  });

  describe('scheduled releases', () => {
    it('a future release date stays hidden after approval until the publisher job runs on that day', async () => {
      const future = addDays(jakartaDateKey(), 3);
      const id = await readyAlbum(future);
      await submit(id).expect(200);
      const approved = (await admin$(id, 'approve').expect(200)).body as Body;
      expect(approved).toMatchObject({
        status: 'PUBLISHED',
        publishedAt: null,
      });
      await http().get(`/api/albums/${id}`).expect(404);
      expect(names()).not.toContain(EVENTS.releasePublished);

      const job = ctx.app.get(ReleasePublisherJob);
      expect(await job.run()).toBe(0); // not due yet
      const onReleaseDay = new Date(
        jakartaDayStartUtc(future).getTime() + 60_000,
      ); // 00:01 Jakarta
      expect(await job.run(onReleaseDay)).toBe(1);
      expect(await job.run(onReleaseDay)).toBe(0); // never twice
      expect(events.filter((e) => e.name === EVENTS.releasePublished)).toEqual([
        { name: EVENTS.releasePublished, payload: { albumId: id } },
      ]);
      await http().get(`/api/albums/${id}`).expect(200);
    });
  });

  describe('status log', () => {
    it('lists every transition in order with its actor; owner and admin only', async () => {
      const id = await readyAlbum();
      await submit(id).expect(200);
      await admin$(id, 'reject', { reason: REASON }).expect(200);
      await http()
        .post(`/api/albums/${id}/reopen`)
        .set(artist.auth)
        .expect(200);
      await submit(id).expect(200);
      await admin$(id, 'approve').expect(200);

      const log = (
        await http()
          .get(`/api/albums/${id}/status-log`)
          .set(artist.auth)
          .expect(200)
      ).body as Body[];
      expect(
        log.map((e) => [e.from, e.to, (e.actor as Body).username] as unknown[]),
      ).toEqual([
        [null, 'DRAFT', 'release_artist'],
        ['DRAFT', 'PENDING_REVIEW', 'release_artist'],
        ['PENDING_REVIEW', 'REJECTED', 'release_admin'],
        ['REJECTED', 'DRAFT', 'release_artist'],
        ['DRAFT', 'PENDING_REVIEW', 'release_artist'],
        ['PENDING_REVIEW', 'PUBLISHED', 'release_admin'],
      ]);
      expect(log[2].reason).toBe(REASON);
      expect(log[0].actor).toEqual({
        id: artist.user.id,
        username: 'release_artist',
        displayName: 'release_artist',
        avatarUrl: null,
      });

      await http()
        .get(`/api/albums/${id}/status-log`)
        .set(admin.auth)
        .expect(200);
      await http()
        .get(`/api/albums/${id}/status-log`)
        .set(otherArtist.auth)
        .expect(403);
      await http()
        .get(`/api/albums/${id}/status-log`)
        .set(listener.auth)
        .expect(403);
      await http()
        .get(`/api/albums/${randomUUID()}/status-log`)
        .set(artist.auth)
        .expect(404);
    });
  });

  describe('deleting released albums', () => {
    it('DELETE published 409; after unpublish DELETE 204 and gone from /me/albums', async () => {
      const { album } = await createPublishedAlbum(ctx, artist, admin, {
        tracks: 1,
        seconds: 6,
      });
      await http()
        .delete(`/api/albums/${album.id}`)
        .set(artist.auth)
        .expect(409);
      await http()
        .post(`/api/albums/${album.id}/unpublish`)
        .set(artist.auth)
        .expect(200);
      await http()
        .delete(`/api/albums/${album.id}`)
        .set(artist.auth)
        .expect(204);
      const mine = (
        await http().get('/api/me/albums').set(artist.auth).expect(200)
      ).body as Body;
      expect((mine.meta as Body).total).toBe(0);
    });
  });

  describe('factory', () => {
    it('createPublishedAlbum builds a public album with tracks through the API', async () => {
      const { album, tracks } = await createPublishedAlbum(ctx, artist, admin);
      expect(album).toMatchObject({
        status: 'PUBLISHED',
        trackCount: 2,
        totalDurationSec: 80,
      });
      expect(tracks).toHaveLength(2);
      const pub = (await http().get(`/api/albums/${album.id}`).expect(200))
        .body as Body;
      expect((pub.tracks as Body[]).map((t) => t.title as unknown)).toEqual([
        'Track 1',
        'Track 2',
      ]);
    });
  });
});
