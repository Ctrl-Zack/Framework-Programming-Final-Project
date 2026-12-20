import request from 'supertest';
import { BlendRefreshJob } from '../src/jobs/blend-refresh.job';
import {
  closeTestApp,
  createTestApp,
  createUser,
  Ctx,
  resetDb,
} from './utils/app';
import { Body, createAlbum, setStatus, uploadTrack } from './utils/catalog';

describe('Blends (B15, ADR-093)', () => {
  let ctx: Ctx;
  let alice: Awaited<ReturnType<typeof createUser>>;
  let bob: Awaited<ReturnType<typeof createUser>>;
  let carol: Awaited<ReturnType<typeof createUser>>;
  let artist: Awaited<ReturnType<typeof createUser>>;
  let tracks: Body[];
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ctx.mail.send.mockClear();
    alice = await createUser(ctx, { username: 'alice' });
    bob = await createUser(ctx, { username: 'bob' });
    carol = await createUser(ctx, { username: 'carol' });
    artist = await createUser(ctx, { role: 'ARTIST', username: 'blend_art' });

    const popAlbum = await createAlbum(ctx, artist.auth, {
      title: 'Pop Tape',
      type: 'EP',
      genreId: 1,
      releaseDate: '2026-01-10',
    });
    const rockAlbum = await createAlbum(ctx, artist.auth, {
      title: 'Rock Tape',
      type: 'EP',
      genreId: 2,
      releaseDate: '2026-01-12',
    });

    const t1 = await uploadTrack(ctx, artist.auth, popAlbum.id as string, 'A1');
    const t2 = await uploadTrack(ctx, artist.auth, popAlbum.id as string, 'A2');
    const t3 = await uploadTrack(ctx, artist.auth, popAlbum.id as string, 'A3');
    const t4 = await uploadTrack(
      ctx,
      artist.auth,
      rockAlbum.id as string,
      'R1',
    );
    const t5 = await uploadTrack(
      ctx,
      artist.auth,
      rockAlbum.id as string,
      'R2',
    );
    await setStatus(ctx, popAlbum.id as string, 'PUBLISHED');
    await setStatus(ctx, rockAlbum.id as string, 'PUBLISHED');
    tracks = [t1, t2, t3, t4, t5];
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const seedTaste = async (
    userId: string,
    likedIndices: number[],
    playedIndices: number[],
  ) => {
    for (const i of likedIndices) {
      await ctx.prisma.trackLike.create({
        data: { userId, trackId: tracks[i].id as string },
      });
    }
    for (const i of playedIndices) {
      await ctx.prisma.play.create({
        data: {
          userId,
          trackId: tracks[i].id as string,
          listenerKey: `u:${userId}`,
          listenedSec: 6,
        },
      });
    }
  };

  it('creates a PENDING blend with invite link, previews it, joins to activate, and computes taste match', async () => {
    await seedTaste(alice.user.id, [0, 1], [0, 0, 2]);
    await seedTaste(bob.user.id, [0, 3], [0, 4]);

    const createdRes = await http()
      .post('/api/blends')
      .set(alice.auth)
      .send({})
      .expect(201);
    const created = createdRes.body as {
      blend: Body;
      invite: { code: string; expiresAt: string };
    };
    expect(created.blend).toMatchObject({
      status: 'PENDING',
      matchScore: null,
      memberCount: 1,
      trackCount: 0,
      title: 'alice',
    });
    expect(created.invite.code).toBeTruthy();

    // Preview shows blend metadata without leaking tracks.
    const previewRes = await http()
      .get(`/api/blends/invites/${created.invite.code}`)
      .set(bob.auth)
      .expect(200);
    expect(previewRes.body).toMatchObject({
      blendId: created.blend.id as string,
      alreadyMember: false,
      isFull: false,
    });

    // Self-join rejected with 409.
    await http()
      .post(`/api/blends/invites/${created.invite.code}/join`)
      .set(alice.auth)
      .expect(409);

    // Bob joins -> transitions to ACTIVE, emits E11 email to Alice, computes score & curated entries.
    const joinedRes = await http()
      .post(`/api/blends/invites/${created.invite.code}/join`)
      .set(bob.auth)
      .expect(200);
    const active = joinedRes.body as Body;
    expect(active).toMatchObject({
      status: 'ACTIVE',
      memberCount: 2,
      title: 'alice + bob',
    });
    expect(active.matchScore as number).toBeGreaterThan(0);
    expect(active.matchScore as number).toBeLessThanOrEqual(100);
    const entries = active.entries as Body[];
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.some((e) => e.reason === 'SHARED_FAVORITE')).toBe(true);
    expect(ctx.mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: alice.user.email,
        subject: expect.stringContaining('ready') as string,
      }),
    );
    expect((active.insights as { unifyingTrack: Body }).unifyingTrack.id).toBe(
      tracks[0].id,
    );

    // List mine shows the blend for both members.
    const mine = await http().get('/api/me/blends').set(alice.auth).expect(200);
    expect(
      (mine.body as { data: { id: string }[] }).data.map((b) => b.id),
    ).toContain(active.id);
  });

  it('handles username invites, accept, decline, and sends E10 email', async () => {
    await http()
      .post('/api/blends')
      .set(alice.auth)
      .send({ inviteUsername: 'nobody_here' })
      .expect(404);

    await http()
      .post('/api/blends')
      .set(alice.auth)
      .send({ inviteUsername: 'alice' })
      .expect(409);

    const createdRes = await http()
      .post('/api/blends')
      .set(alice.auth)
      .send({ title: 'Roadtrip', inviteUsername: 'bob' })
      .expect(201);
    const blendId = (createdRes.body as { blend: { id: string } }).blend.id;
    expect(ctx.mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: bob.user.email,
        subject: expect.stringContaining('invited you to a Blend') as string,
      }),
    );

    const pendingRes = await http()
      .get('/api/me/blend-invites')
      .set(bob.auth)
      .expect(200);
    expect(pendingRes.body).toHaveLength(1);
    expect((pendingRes.body as Body[])[0].blendId).toBe(blendId);

    // Accept activates Blend.
    const accepted = await http()
      .post(`/api/me/blend-invites/${blendId}/accept`)
      .set(bob.auth)
      .expect(200);
    expect((accepted.body as Body).status).toBe('ACTIVE');

    // Invite Carol and decline.
    await http()
      .post(`/api/blends/${blendId}/invites`)
      .set(alice.auth)
      .send({ username: 'carol' })
      .expect(201);
    await http()
      .post(`/api/blends/${blendId}/invites`)
      .set(alice.auth)
      .send({ username: 'carol', revokePrevious: true })
      .expect(400);
    await http()
      .post(`/api/me/blend-invites/${blendId}/decline`)
      .set(carol.auth)
      .expect(204);
    await http()
      .post(`/api/me/blend-invites/${blendId}/decline`)
      .set(carol.auth)
      .expect(404);
  });

  it('rejects revoked/expired links and enforces privacy & 10-member cap', async () => {
    const createdRes = await http()
      .post('/api/blends')
      .set(alice.auth)
      .send({})
      .expect(201);
    const { blend, invite } = createdRes.body as {
      blend: { id: string };
      invite: { code: string };
    };

    // Non-member gets 404 on every private Blend endpoint.
    await http().get(`/api/blends/${blend.id}`).set(carol.auth).expect(404);
    await http()
      .patch(`/api/blends/${blend.id}`)
      .set(carol.auth)
      .send({ title: 'Nope' })
      .expect(404);
    await http()
      .post(`/api/blends/${blend.id}/invites`)
      .set(carol.auth)
      .send({ username: 'bob' })
      .expect(404);
    await http()
      .post(`/api/blends/${blend.id}/refresh`)
      .set(carol.auth)
      .expect(404);
    await http()
      .post(`/api/blends/${blend.id}/export-mixtape`)
      .set(carol.auth)
      .expect(404);
    await http()
      .delete(`/api/blends/${blend.id}/members/me`)
      .set(carol.auth)
      .expect(404);

    // Revoking old link yields 404 on old code.
    const nextLink = await http()
      .post(`/api/blends/${blend.id}/invites`)
      .set(alice.auth)
      .send({ revokePrevious: true })
      .expect(201);
    await http()
      .get(`/api/blends/invites/${invite.code}`)
      .set(bob.auth)
      .expect(404);

    const freshCode = (nextLink.body as { code: string }).code;
    await http()
      .post(`/api/blends/invites/${freshCode}/join`)
      .set(bob.auth)
      .expect(200);

    // Expire the link and expect 410.
    await ctx.prisma.blendInvite.updateMany({
      where: { blendId: blend.id, revokedAt: null },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    await http()
      .get(`/api/blends/invites/${freshCode}`)
      .set(carol.auth)
      .expect(410);

    // Create a fresh valid link and fill up to 10 members.
    const openLink = await http()
      .post(`/api/blends/${blend.id}/invites`)
      .set(alice.auth)
      .send({})
      .expect(201);
    const openCode = (openLink.body as { code: string }).code;
    for (let i = 3; i <= 10; i++) {
      const member = await createUser(ctx, { username: `member_${i}` });
      await http()
        .post(`/api/blends/invites/${openCode}/join`)
        .set(member.auth)
        .expect(200);
    }
    const eleventh = await createUser(ctx, { username: 'member_11' });
    await http()
      .post(`/api/blends/invites/${openCode}/join`)
      .set(eleventh.auth)
      .expect(422);
  });

  it('supports cold-start discovery, rename, refresh cooldown, export-mixtape, leave transitions, and cron job', async () => {
    const createdRes = await http()
      .post('/api/blends')
      .set(alice.auth)
      .send({})
      .expect(201);
    const { blend, invite } = createdRes.body as {
      blend: { id: string };
      invite: { code: string };
    };

    // Pending blend cannot be manually refreshed.
    await http()
      .post(`/api/blends/${blend.id}/refresh`)
      .set(alice.auth)
      .expect(409);

    // Both Alice and Bob have zero listening history -> cold-start discovery fallback.
    const activeRes = await http()
      .post(`/api/blends/invites/${invite.code}/join`)
      .set(bob.auth)
      .expect(200);
    const active = activeRes.body as Body;
    expect(
      (active.insights as { coldStartUserIds: string[] }).coldStartUserIds
        .length,
    ).toBe(2);
    expect((active.entries as Body[]).length).toBeGreaterThan(0);

    // Rename sets customTitle = true.
    const renamed = await http()
      .patch(`/api/blends/${blend.id}`)
      .set(bob.auth)
      .send({ title: 'Our Custom Blend' })
      .expect(200);
    expect(renamed.body).toMatchObject({
      title: 'Our Custom Blend',
      customTitle: true,
    });

    // Refresh cooldown -> 429 within 1 hour, 200 after aging.
    await http()
      .post(`/api/blends/${blend.id}/refresh`)
      .set(alice.auth)
      .expect(429);
    await ctx.prisma.blend.update({
      where: { id: blend.id },
      data: { lastRefreshedAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    });
    await http()
      .post(`/api/blends/${blend.id}/refresh`)
      .set(alice.auth)
      .expect(200);

    // Export snapshot to private mixtape.
    const mixtapeRes = await http()
      .post(`/api/blends/${blend.id}/export-mixtape`)
      .set(alice.auth)
      .expect(201);
    expect(mixtapeRes.body).toMatchObject({
      visibility: 'PRIVATE',
      title: 'Our Custom Blend (Blend)',
    });
    expect((mixtapeRes.body as { entries: Body[] }).entries.length).toBe(
      (active.entries as Body[]).length,
    );

    // Carol joins (3 members), then Bob leaves (2 -> still ACTIVE), Alice leaves (1 -> PENDING), Carol leaves (0 -> deleted).
    await http()
      .post(`/api/blends/invites/${invite.code}/join`)
      .set(carol.auth)
      .expect(200);

    const job = ctx.app.get(BlendRefreshJob);
    expect(await job.run()).toBe(1);

    await http()
      .delete(`/api/blends/${blend.id}/members/me`)
      .set(bob.auth)
      .expect(204);
    const afterTwo = await http()
      .get(`/api/blends/${blend.id}`)
      .set(alice.auth)
      .expect(200);
    expect((afterTwo.body as Body).status).toBe('ACTIVE');

    await http()
      .delete(`/api/blends/${blend.id}/members/me`)
      .set(alice.auth)
      .expect(204);
    const afterOne = await http()
      .get(`/api/blends/${blend.id}`)
      .set(carol.auth)
      .expect(200);
    expect(afterOne.body).toMatchObject({
      status: 'PENDING',
      matchScore: null,
      trackCount: 0,
    });

    await http()
      .delete(`/api/blends/${blend.id}/members/me`)
      .set(carol.auth)
      .expect(204);
    expect(
      await ctx.prisma.blend.findUnique({ where: { id: blend.id } }),
    ).toBeNull();
  });
});
