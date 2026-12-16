import request from 'supertest';
import { closeTestApp, createTestApp, Ctx, resetDb } from './utils/app';

describe('Health and app configuration', () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.prisma);
    ctx.mail.send.mockClear();
  });
  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('GET /api/health returns 200 with status ok', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('public route ignores an invalid access token instead of failing', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/api/health')
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('unknown route returns 404 with the error shape', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/api/does-not-exist?x=1')
      .expect(404);
    const body = res.body as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual([
      'error',
      'message',
      'path',
      'statusCode',
      'timestamp',
    ]);
    expect(body.statusCode).toBe(404);
    expect(body.error).toBe('NOT_FOUND');
    expect(typeof body.message).toBe('string');
    expect(body.path).toBe('/api/does-not-exist'); // query string is stripped
    expect(Number.isNaN(Date.parse(String(body.timestamp)))).toBe(false);
  });

  it('sets helmet security headers', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('allows CORS for a configured origin', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'http://localhost:3000')
      .expect(200);
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('does not allow CORS for an unknown origin', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'http://evil.example')
      .expect(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
