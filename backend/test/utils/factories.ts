import request from 'supertest';
import { jakartaDateKey } from '../../src/common/utils/dates';
import { Ctx } from './app';
import {
  albumInput,
  Body,
  createAlbum,
  uploadCover,
  uploadTrack,
} from './catalog';

type Auth = { Authorization: string };

/**
 * A published album built through the real API: create, cover, tracks, submit, approve.
 * The default release date is today (Jakarta), so approval publishes it immediately.
 */
export async function createPublishedAlbum(
  ctx: Ctx,
  artist: { auth: Auth },
  admin: { auth: Auth },
  opts: {
    tracks?: number;
    seconds?: number;
    releaseDate?: string;
    title?: string;
    genreId?: number;
  } = {},
): Promise<{ album: Body; tracks: Body[] }> {
  const {
    tracks: count = 2,
    seconds = 40,
    releaseDate = jakartaDateKey(),
    title = albumInput.title,
    genreId = albumInput.genreId,
  } = opts;
  const http = () => request(ctx.app.getHttpServer());

  const draft = await createAlbum(ctx, artist.auth, {
    ...albumInput,
    title,
    genreId,
    releaseDate,
  });
  const id = draft.id as string;
  await uploadCover(ctx, artist.auth, id);
  const tracks: Body[] = [];
  for (let i = 1; i <= count; i++)
    tracks.push(await uploadTrack(ctx, artist.auth, id, `Track ${i}`, seconds));

  await http()
    .post(`/api/albums/${id}/submit`)
    .set(artist.auth)
    .send({ confirmRights: true })
    .expect(200);
  const approved = await http()
    .post(`/api/admin/releases/${id}/approve`)
    .set(admin.auth)
    .expect(200);
  return { album: approved.body as Body, tracks };
}
