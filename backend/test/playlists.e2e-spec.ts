import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { EVENTS } from '../src/common/events';
import { makePng } from './fixtures/make-fixtures';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  resetDb,
} from './utils/app';
import { Body, createAlbum, uploadTrack } from './utils/catalog';
import { createPublishedAlbum } from './utils/factories';

type User = Awaited<ReturnType<typeof createUser>>;

describe('Playlists and collaboration (US-05, US-06)', () => {
  let ctx: Ctx;
  let owner: User;
  let editor: User;
  let viewer: User;
  let stranger: User;
  let artist: User;
  let admin: User;
  let tracks: Body[]; // three public 6 s tracks
  const invited: Body[] = [];
  const http = () => request(ctx.app.getHttpServer());

  async function createPlaylist(
    body: object = {},
    who: User = owner,
  ): Promise<Body> {
    const res = await http()
      .post('/api/playlists')
      .set(who.auth)
      .send({ title: 'Road Trip', ...body })
      .expect(201);
    return res.body as Body;
  }
  const add = (id: string, trackId: string, who: User = owner) =>
    http().post(`/api/playlists/${id}/tracks`).set(who.auth).send({ trackId });
  const invite = (
    id: string,
    username: string,
    role: 'EDITOR' | 'VIEWER',
    who: User = owner,
  ) =>
    http()
      .post(`/api/playlists/${id}/collaborators`)
      .set(who.auth)
      .send({ username, role });
  const accept = (id: string, who: User) =>
    http().post(`/api/me/invites/${id}/accept`).set(who.auth);
  const get = (id: string, who?: User) => {
    const req = http().get(`/api/playlists/${id}`);
    return who ? req.set(who.auth) : req;
  };
  /** A playlist with `editor` (EDITOR) and `viewer` (VIEWER) both accepted. */
  async function sharedPlaylist(body: object = {}): Promise<string> {
    const id = (await createPlaylist(body)).id as string;
    await invite(id, 'pl_editor', 'EDITOR').expect(201);
    await invite(id, 'pl_viewer', 'VIEWER').expect(201);
    await accept(id, editor).expect(200);
    await accept(id, viewer).expect(200);
    return id;
  }
  const entryTitles = (p: Body) =>
    (p.entries as Body[]).map((e) => (e.track as Body).title as unknown);

  beforeAll(async () => {
    ctx = await createTestApp();
    ctx.app.get(EventEmitter2).on(EVENTS.playlistInvited, (payload: Body) => {
      invited.push(payload);
    });
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    owner = await createUser(ctx, { username: 'pl_owner' });
    editor = await createUser(ctx, { username: 'pl_editor' });
    viewer = await createUser(ctx, { username: 'pl_viewer' });
    stranger = await createUser(ctx, { username: 'pl_stranger' });
    artist = await createUser(ctx, { role: 'ARTIST', username: 'pl_artist' });
    admin = await createUser(ctx, { role: 'ADMIN', username: 'pl_admin' });
    tracks = (
      await createPublishedAlbum(ctx, artist, admin, { tracks: 3, seconds: 6 })
    ).tracks;
    invited.length = 0;
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('create, read, update, delete', () => {
    it('create 201: PRIVATE by default, owner role, defaults filled', async () => {
      const p = await createPlaylist({
        description: '  <b>Songs</b> for the drive ',
      });
      expect(p).toMatchObject({
        title: 'Road Trip',
        description: 'Songs for the drive',
        visibility: 'PRIVATE',
        cassetteColor: '#2E86AB',
        allowDuplicates: false,
        myRole: 'OWNER',
        coverUrl: null,
        trackCount: 0,
        totalDurationSec: 0,
        collaborators: [],
        entries: [],
        owner: { username: 'pl_owner' },
      });
    });

    it('validation 400: empty title, title over 100, bad colour, bad visibility; anonymous 401', async () => {
      await http()
        .post('/api/playlists')
        .set(owner.auth)
        .send({ title: '' })
        .expect(400);
      await http()
        .post('/api/playlists')
        .set(owner.auth)
        .send({ title: 'x'.repeat(101) })
        .expect(400);
      await http()
        .post('/api/playlists')
        .set(owner.auth)
        .send({ title: 'A', cassetteColor: 'red' })
        .expect(400);
      await http()
        .post('/api/playlists')
        .set(owner.auth)
        .send({ title: 'A', visibility: 'SECRET' })
        .expect(400);
      await http().post('/api/playlists').send({ title: 'A' }).expect(401);
    });

    it('unverified user: PUBLIC 403 on create and on PATCH; PRIVATE and UNLISTED allowed', async () => {
      const unverified = await createUser(ctx, {
        username: 'pl_unverified',
        verified: false,
      });
      const res = await http()
        .post('/api/playlists')
        .set(unverified.auth)
        .send({ title: 'A', visibility: 'PUBLIC' })
        .expect(403);
      expect((res.body as Body).message).toBe(
        'Verify your email to publish playlists',
      );
      const p = await createPlaylist({ visibility: 'UNLISTED' }, unverified);
      await http()
        .patch(`/api/playlists/${p.id}`)
        .set(unverified.auth)
        .send({ visibility: 'PUBLIC' })
        .expect(403);
    });

    it('PATCH by the owner 200; partial update keeps other fields', async () => {
      const p = await createPlaylist({
        description: 'Keep me',
        cassetteColor: '#112233',
      });
      const res = await http()
        .patch(`/api/playlists/${p.id}`)
        .set(owner.auth)
        .send({ title: 'Night Drive Mix', visibility: 'PUBLIC' })
        .expect(200);
      expect(res.body as Body).toMatchObject({
        title: 'Night Drive Mix',
        visibility: 'PUBLIC',
        description: 'Keep me',
        cassetteColor: '#112233',
      });
    });

    it('private playlist as stranger or anonymous 404; unlisted 200 with myRole null; public anonymous 200', async () => {
      const priv = await createPlaylist();
      await get(priv.id as string, stranger).expect(404);
      await get(priv.id as string).expect(404);
      await http()
        .patch(`/api/playlists/${priv.id}`)
        .set(stranger.auth)
        .send({ title: 'Mine' })
        .expect(404);

      const unlisted = await createPlaylist({ visibility: 'UNLISTED' });
      expect(
        ((await get(unlisted.id as string, stranger).expect(200)).body as Body)
          .myRole,
      ).toBeNull();
      const pub = await createPlaylist({ visibility: 'PUBLIC' });
      expect(
        ((await get(pub.id as string).expect(200)).body as Body).myRole,
      ).toBeNull();
      await get(randomUUID(), owner).expect(404);
      await get('not-a-uuid', owner).expect(400);
    });

    it('owner deletes 204, entries and collaborators go too, a following GET 404', async () => {
      const id = await sharedPlaylist();
      await add(id, tracks[0].id as string).expect(201);
      await http().delete(`/api/playlists/${id}`).set(editor.auth).expect(403);
      await http().delete(`/api/playlists/${id}`).set(owner.auth).expect(204);
      await get(id, owner).expect(404);
      expect(await ctx.prisma.playlistTrack.count()).toBe(0);
      expect(await ctx.prisma.playlistCollaborator.count()).toBe(0);
    });
  });

  describe('cover', () => {
    it('owner uploads a 640x640 WebP cover 201; replacing removes the old file; delete removes the cover file', async () => {
      const p = await createPlaylist();
      const first = (
        await http()
          .post(`/api/playlists/${p.id}/cover`)
          .set(owner.auth)
          .attach('file', await makePng(800, 800), 'c.png')
          .expect(201)
      ).body as Body;
      expect(first.coverUrl).toMatch(/^\/uploads\/images\/[\w-]+\.webp$/);
      const asset1 = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { kind: 'PLAYLIST_COVER' },
      });
      const path1 = join(
        process.cwd(),
        process.env.UPLOAD_DIR!,
        asset1.storedPath,
      );
      expect(existsSync(path1)).toBe(true);

      await http()
        .post(`/api/playlists/${p.id}/cover`)
        .set(owner.auth)
        .attach('file', await makePng(300, 300), 'c2.png')
        .expect(201);
      expect(existsSync(path1)).toBe(false);
      const asset2 = await ctx.prisma.fileAsset.findFirstOrThrow({
        where: { kind: 'PLAYLIST_COVER' },
      });
      expect(
        await ctx.prisma.fileAsset.count({ where: { kind: 'PLAYLIST_COVER' } }),
      ).toBe(1);

      await http().delete(`/api/playlists/${p.id}`).set(owner.auth).expect(204);
      expect(
        existsSync(
          join(process.cwd(), process.env.UPLOAD_DIR!, asset2.storedPath),
        ),
      ).toBe(false);
      expect(
        await ctx.prisma.fileAsset.count({ where: { kind: 'PLAYLIST_COVER' } }),
      ).toBe(0);
    });

    it('400 without a file or for a non-image; 403 for an editor', async () => {
      const id = await sharedPlaylist();
      await http()
        .post(`/api/playlists/${id}/cover`)
        .set(owner.auth)
        .expect(400);
      await http()
        .post(`/api/playlists/${id}/cover`)
        .set(owner.auth)
        .attach('file', Buffer.from('not an image at all'), 'c.png')
        .expect(400);
      await http()
        .post(`/api/playlists/${id}/cover`)
        .set(editor.auth)
        .attach('file', await makePng(300, 300), 'c.png')
        .expect(403);
    });
  });

  describe('entries', () => {
    it('add two tracks 201 with totals and addedBy; duplicate 409; with allowDuplicates 201', async () => {
      const p = await createPlaylist();
      await add(p.id as string, tracks[0].id as string).expect(201);
      const res = (
        await add(p.id as string, tracks[1].id as string).expect(201)
      ).body as Body;
      expect(res).toMatchObject({ trackCount: 2, totalDurationSec: 12 });
      expect(
        (res.entries as Body[]).map(
          (e) =>
            [
              e.position,
              e.available,
              (e.addedBy as Body).username,
            ] as unknown[],
        ),
      ).toEqual([
        [0, true, 'pl_owner'],
        [1, true, 'pl_owner'],
      ]);
      await add(p.id as string, tracks[0].id as string).expect(409);

      await http()
        .patch(`/api/playlists/${p.id}`)
        .set(owner.auth)
        .send({ allowDuplicates: true })
        .expect(200);
      expect(
        (
          (await add(p.id as string, tracks[0].id as string).expect(201))
            .body as Body
        ).trackCount,
      ).toBe(3);
    });

    it('draft, hidden or unknown track 404; non-UUID 400', async () => {
      const p = await createPlaylist();
      const draft = await createAlbum(ctx, artist.auth);
      const draftTrack = await uploadTrack(
        ctx,
        artist.auth,
        draft.id as string,
      );
      expect(
        (
          (await add(p.id as string, draftTrack.id as string).expect(404))
            .body as Body
        ).message,
      ).toBe('Track not found');
      await http()
        .patch(`/api/tracks/${tracks[2].id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      await add(p.id as string, tracks[2].id as string).expect(404);
      await add(p.id as string, randomUUID()).expect(404);
      await add(p.id as string, 'nope').expect(400);
    });

    it('500 entries: the next add 422', async () => {
      const p = await createPlaylist({ allowDuplicates: true });
      await ctx.prisma.playlistTrack.createMany({
        data: Array.from({ length: 500 }, (_, position) => ({
          playlistId: p.id as string,
          trackId: tracks[0].id as string,
          position,
        })),
      });
      await add(p.id as string, tracks[1].id as string).expect(422);
    });

    it('reorder 200 and persisted on GET; missing, extra, duplicate or foreign ids 400', async () => {
      const p = await createPlaylist();
      for (const t of tracks)
        await add(p.id as string, t.id as string).expect(201);
      const entries = (
        (await get(p.id as string, owner).expect(200)).body as Body
      ).entries as Body[];
      const [a, b, c] = entries.map((e) => e.entryId as string);

      const res = await http()
        .put(`/api/playlists/${p.id}/tracks/order`)
        .set(owner.auth)
        .send({ entryIds: [c, a, b] })
        .expect(200);
      expect(entryTitles(res.body as Body)).toEqual([
        'Track 3',
        'Track 1',
        'Track 2',
      ]);
      const again = (await get(p.id as string, owner).expect(200)).body as Body;
      expect(entryTitles(again)).toEqual(['Track 3', 'Track 1', 'Track 2']);
      expect(
        (again.entries as Body[]).map((e) => e.position as unknown),
      ).toEqual([0, 1, 2]);

      const reorder = (entryIds: unknown) =>
        http()
          .put(`/api/playlists/${p.id}/tracks/order`)
          .set(owner.auth)
          .send({ entryIds });
      await reorder([a, b]).expect(400);
      await reorder([a, b, c, randomUUID()]).expect(400);
      await reorder([a, a, b]).expect(400);
      await reorder([a, b, randomUUID()]).expect(400);
      await reorder(['x', 'y', 'z']).expect(400);
      await reorder('abc').expect(400);
    });

    it('remove entry 200 renumbers the rest; an entry of another playlist 404', async () => {
      const p = await createPlaylist();
      for (const t of tracks)
        await add(p.id as string, t.id as string).expect(201);
      const [, middle] = (
        (await get(p.id as string, owner).expect(200)).body as Body
      ).entries as Body[];
      const res = (
        await http()
          .delete(`/api/playlists/${p.id}/tracks/${middle.entryId}`)
          .set(owner.auth)
          .expect(200)
      ).body as Body;
      expect(
        (res.entries as Body[]).map(
          (e) => [e.position, (e.track as Body).title] as unknown[],
        ),
      ).toEqual([
        [0, 'Track 1'],
        [1, 'Track 3'],
      ]);
      expect(res).toMatchObject({ trackCount: 2, totalDurationSec: 12 });

      const other = await createPlaylist({ title: 'Other' });
      const otherEntry = (
        (
          (await add(other.id as string, tracks[0].id as string).expect(201))
            .body as Body
        ).entries as Body[]
      )[0];
      await http()
        .delete(`/api/playlists/${p.id}/tracks/${otherEntry.entryId}`)
        .set(owner.auth)
        .expect(404);
    });

    it('an entry becomes available: false after its track is hidden, and still counts', async () => {
      const p = await createPlaylist({ visibility: 'PUBLIC' });
      await add(p.id as string, tracks[0].id as string).expect(201);
      await http()
        .patch(`/api/tracks/${tracks[0].id}/visibility`)
        .set(artist.auth)
        .send({ hidden: true })
        .expect(200);
      const res = (await get(p.id as string).expect(200)).body as Body;
      expect((res.entries as Body[])[0].available).toBe(false);
      expect(res.trackCount).toBe(1);
    });

    it('a stranger adding to a public playlist 403; anonymous 401', async () => {
      const p = await createPlaylist({ visibility: 'PUBLIC' });
      await add(p.id as string, tracks[0].id as string, stranger).expect(403);
      await http()
        .post(`/api/playlists/${p.id}/tracks`)
        .send({ trackId: tracks[0].id as string })
        .expect(401);
    });
  });

  describe('collaboration', () => {
    it('invite an editor 201 (PENDING) and emit playlist.invited', async () => {
      const p = await createPlaylist();
      const res = await invite(p.id as string, 'PL_Editor', 'EDITOR').expect(
        201,
      );
      expect(res.body as Body).toMatchObject({
        user: { username: 'pl_editor' },
        role: 'EDITOR',
        status: 'PENDING',
      });
      expect(invited).toEqual([
        {
          playlistId: p.id as string,
          inviteeId: editor.user.id,
          inviterId: owner.user.id,
          role: 'EDITOR',
        },
      ]);
    });

    it('invite errors: unknown username 404, self 409, existing 409, non-owner 403, bad role 400', async () => {
      const p = await createPlaylist({ visibility: 'PUBLIC' });
      await invite(p.id as string, 'nobody_here', 'EDITOR').expect(404);
      await invite(p.id as string, 'pl_owner', 'EDITOR').expect(409);
      await invite(p.id as string, 'pl_editor', 'EDITOR').expect(201);
      await invite(p.id as string, 'pl_editor', 'VIEWER').expect(409); // still pending
      await accept(p.id as string, editor).expect(200);
      await invite(p.id as string, 'pl_editor', 'VIEWER').expect(409); // accepted
      await invite(p.id as string, 'pl_viewer', 'VIEWER', editor).expect(403);
      await http()
        .post(`/api/playlists/${p.id}/collaborators`)
        .set(owner.auth)
        .send({ username: 'pl_viewer', role: 'OWNER' })
        .expect(400);
    });

    it('more than 20 pending or accepted collaborators 422; declined ones free their seat (ADR-042)', async () => {
      const p = await createPlaylist();
      const extra = await Promise.all(
        Array.from({ length: 20 }, (_, i) =>
          createUser(ctx, { username: `pl_fill_${i}` }),
        ),
      );
      await ctx.prisma.playlistCollaborator.createMany({
        data: extra.map((u) => ({
          playlistId: p.id as string,
          userId: u.user.id,
          role: 'VIEWER' as const,
        })),
      });
      await invite(p.id as string, 'pl_editor', 'EDITOR').expect(422);
      await http()
        .post(`/api/me/invites/${p.id}/decline`)
        .set(extra[0].auth)
        .expect(204);
      await invite(p.id as string, 'pl_editor', 'EDITOR').expect(201);
    });

    it('a declined invitee can be invited again (ADR-042)', async () => {
      const p = await createPlaylist();
      await invite(p.id as string, 'pl_editor', 'VIEWER').expect(201);
      await http()
        .post(`/api/me/invites/${p.id}/decline`)
        .set(editor.auth)
        .expect(204);
      const again = await invite(p.id as string, 'pl_editor', 'EDITOR').expect(
        201,
      );
      expect(again.body as Body).toMatchObject({
        role: 'EDITOR',
        status: 'PENDING',
      });
      expect(invited).toHaveLength(2);
    });

    it('a pending invitee still gets 404 on a private playlist; accept 200 returns the summary and grants access', async () => {
      const p = await createPlaylist();
      await invite(p.id as string, 'pl_editor', 'EDITOR').expect(201);
      await get(p.id as string, editor).expect(404);

      const invites = (
        await http().get('/api/me/invites').set(editor.auth).expect(200)
      ).body as Body[];
      expect(invites).toEqual([
        expect.objectContaining({
          role: 'EDITOR',
          invitedBy: expect.objectContaining({
            username: 'pl_owner',
          }) as unknown,
        }),
      ]);
      expect((invites[0].playlist as Body).id).toBe(p.id);

      const summary = (await accept(p.id as string, editor).expect(200))
        .body as Body;
      expect(summary).toMatchObject({
        id: p.id as string,
        title: 'Road Trip',
        trackCount: 0,
      });
      expect(summary).not.toHaveProperty('entries');
      expect(
        ((await get(p.id as string, editor).expect(200)).body as Body).myRole,
      ).toBe('EDITOR');
      expect(
        (await http().get('/api/me/invites').set(editor.auth).expect(200)).body,
      ).toEqual([]);
      await accept(p.id as string, editor).expect(404); // nothing pending any more
      await http()
        .post(`/api/me/invites/${p.id}/decline`)
        .set(stranger.auth)
        .expect(404);
    });

    it('editor adds 201 (recorded as addedBy), reorders and removes; editor PATCH title 403; viewer adds 403', async () => {
      const id = await sharedPlaylist();
      const res = (await add(id, tracks[0].id as string, editor).expect(201))
        .body as Body;
      expect(((res.entries as Body[])[0].addedBy as Body).username).toBe(
        'pl_editor',
      );
      expect(res.myRole).toBe('EDITOR');
      await add(id, tracks[1].id as string).expect(201);
      const ids = (res.entries as Body[]).map((e) => e.entryId as string);
      const all = (
        ((await get(id, editor).expect(200)).body as Body).entries as Body[]
      ).map((e) => e.entryId as string);
      await http()
        .put(`/api/playlists/${id}/tracks/order`)
        .set(editor.auth)
        .send({ entryIds: [...all].reverse() })
        .expect(200);
      await http()
        .delete(`/api/playlists/${id}/tracks/${ids[0]}`)
        .set(editor.auth)
        .expect(200);

      await http()
        .patch(`/api/playlists/${id}`)
        .set(editor.auth)
        .send({ title: 'Mine now' })
        .expect(403);
      await invite(id, 'pl_stranger', 'VIEWER', editor).expect(403);
      await add(id, tracks[2].id as string, viewer).expect(403);
      await http()
        .put(`/api/playlists/${id}/tracks/order`)
        .set(viewer.auth)
        .send({ entryIds: all.slice(1) })
        .expect(403);
      expect(((await get(id, viewer).expect(200)).body as Body).myRole).toBe(
        'VIEWER',
      );
    });

    it('collaborator lists: owner sees all, accepted collaborators see accepted only, others see none', async () => {
      const id = await sharedPlaylist({ visibility: 'PUBLIC' });
      await invite(id, 'pl_stranger', 'VIEWER').expect(201); // pending
      const statuses = async (who?: User) =>
        (
          ((await get(id, who).expect(200)).body as Body)
            .collaborators as Body[]
        ).map((c) => `${(c.user as Body).username}:${c.status}`);
      expect(await statuses(owner)).toEqual([
        'pl_editor:ACCEPTED',
        'pl_viewer:ACCEPTED',
        'pl_stranger:PENDING',
      ]);
      expect(await statuses(viewer)).toEqual([
        'pl_editor:ACCEPTED',
        'pl_viewer:ACCEPTED',
      ]);
      expect(await statuses(stranger)).toEqual([]);
      expect(await statuses()).toEqual([]);
    });

    it('owner changes a role 200; non-owner 403; unknown collaborator 404', async () => {
      const id = await sharedPlaylist();
      const res = await http()
        .patch(`/api/playlists/${id}/collaborators/${viewer.user.id}`)
        .set(owner.auth)
        .send({ role: 'EDITOR' })
        .expect(200);
      expect(res.body as Body).toMatchObject({
        role: 'EDITOR',
        status: 'ACCEPTED',
      });
      await add(id, tracks[0].id as string, viewer).expect(201);
      await http()
        .patch(`/api/playlists/${id}/collaborators/${viewer.user.id}`)
        .set(editor.auth)
        .send({ role: 'VIEWER' })
        .expect(403);
      await http()
        .patch(`/api/playlists/${id}/collaborators/${stranger.user.id}`)
        .set(owner.auth)
        .send({ role: 'VIEWER' })
        .expect(404);
    });

    it('viewer leaves 204; owner removes editor 204; an editor removing someone else 403', async () => {
      const id = await sharedPlaylist();
      await http()
        .delete(`/api/playlists/${id}/collaborators/${viewer.user.id}`)
        .set(editor.auth)
        .expect(403);
      await http()
        .delete(`/api/playlists/${id}/collaborators/${viewer.user.id}`)
        .set(viewer.auth)
        .expect(204);
      await get(id, viewer).expect(404);
      await http()
        .delete(`/api/playlists/${id}/collaborators/${editor.user.id}`)
        .set(owner.auth)
        .expect(204);
      await add(id, tracks[0].id as string, editor).expect(404); // no longer has any access to the private playlist
      await http()
        .delete(`/api/playlists/${id}/collaborators/${editor.user.id}`)
        .set(owner.auth)
        .expect(404);
      await http()
        .delete(`/api/playlists/${id}/collaborators/${owner.user.id}`)
        .set(stranger.auth)
        .expect(404); // private: hidden
    });
  });

  describe('my playlists', () => {
    it('scope owned / shared / all, most recently changed first; pending invites not included', async () => {
      const mine = await createPlaylist({ title: 'Mine' });
      const theirs = await createPlaylist({ title: 'Theirs' }, editor);
      const pending = await createPlaylist({ title: 'Pending' }, viewer);
      await invite(theirs.id as string, 'pl_owner', 'VIEWER', editor).expect(
        201,
      );
      await accept(theirs.id as string, owner).expect(200);
      await invite(pending.id as string, 'pl_owner', 'VIEWER', viewer).expect(
        201,
      );
      await add(mine.id as string, tracks[0].id as string).expect(201); // bumps updatedAt

      const list = async (scope?: string) =>
        (
          (
            (
              await http()
                .get(`/api/me/playlists${scope ? `?scope=${scope}` : ''}`)
                .set(owner.auth)
                .expect(200)
            ).body as Body
          ).data as Body[]
        ).map((p) => p.title as unknown);
      expect(await list()).toEqual(['Mine', 'Theirs']);
      expect(await list('owned')).toEqual(['Mine']);
      expect(await list('shared')).toEqual(['Theirs']);
      await http()
        .get('/api/me/playlists?scope=everything')
        .set(owner.auth)
        .expect(400);
      await http().get('/api/me/playlists').expect(401);
    });
  });
});
