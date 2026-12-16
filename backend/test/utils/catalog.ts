import request from 'supertest';
import { makePng, makeWav } from '../fixtures/make-fixtures';
import { Ctx } from './app';

type Auth = { Authorization: string };
export type Body = Record<string, any>;

export const albumInput = {
  title: 'Blue Tape',
  type: 'EP',
  genreId: 1,
  releaseDate: '2026-01-15',
};

export async function createAlbum(
  ctx: Ctx,
  auth: Auth,
  body: object = albumInput,
): Promise<Body> {
  const res = await request(ctx.app.getHttpServer())
    .post('/api/albums')
    .set(auth)
    .send(body)
    .expect(201);
  return res.body as Body;
}

export async function uploadTrack(
  ctx: Ctx,
  auth: Auth,
  albumId: string,
  title = 'Song',
  seconds = 6,
): Promise<Body> {
  const res = await request(ctx.app.getHttpServer())
    .post(`/api/albums/${albumId}/tracks`)
    .set(auth)
    .field('title', title)
    .attach('file', makeWav(seconds), 'song.wav')
    .expect(201);
  return res.body as Body;
}

export async function uploadCover(
  ctx: Ctx,
  auth: Auth,
  albumId: string,
): Promise<Body> {
  const res = await request(ctx.app.getHttpServer())
    .post(`/api/albums/${albumId}/cover`)
    .set(auth)
    .attach('file', await makePng(600, 600), 'cover.png')
    .expect(201);
  return res.body as Body;
}

/** Sets the release status directly; the real workflow endpoints arrive in B4. */
export async function setStatus(
  ctx: Ctx,
  albumId: string,
  status: 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'TAKEN_DOWN',
) {
  await ctx.prisma.album.update({
    where: { id: albumId },
    data: { status, publishedAt: status === 'PUBLISHED' ? new Date() : null },
  });
}
