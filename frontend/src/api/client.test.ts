import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/auth';
import { ApiError, onSessionExpired, refreshSession, request } from './client';
import type { Me } from './types';

const user = { id: 'u1', username: 'tester', displayName: 'Tester' } as Me;

/** A fake Response with a JSON body. */
const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const unauthorized = () =>
  json(401, { statusCode: 401, message: 'Invalid or expired access token' });

describe('api client', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const expired = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    expired.mockReset();
    onSessionExpired(expired);
    useAuthStore.setState({ status: 'authenticated', user, accessToken: 'old' });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends the access token and parses JSON', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));
    await expect(request('GET', '/auth/me')).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/auth/me');
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer old');
  });

  it('refreshes once for parallel 401s, then retries each request with the new token', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const auth = (init?.headers as Record<string, string>).Authorization;
      if (url === '/api/auth/refresh') return json(200, { accessToken: 'new', user });
      return auth === 'Bearer new' ? json(200, { url }) : unauthorized();
    });

    const results = await Promise.all([
      request('GET', '/a'),
      request('GET', '/b'),
      request('GET', '/c'),
    ]);

    expect(results).toEqual([{ url: '/api/a' }, { url: '/api/b' }, { url: '/api/c' }]);
    const refreshes = fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh');
    expect(refreshes).toHaveLength(1);
    expect(useAuthStore.getState().accessToken).toBe('new');
    expect(expired).not.toHaveBeenCalled();
  });

  it('clears the session and reports expiry when the refresh fails', async () => {
    fetchMock.mockImplementation(async () => unauthorized());

    await expect(request('GET', '/me/playlists')).rejects.toMatchObject({ status: 401 });
    expect(useAuthStore.getState()).toMatchObject({
      status: 'anonymous',
      accessToken: null,
      user: null,
    });
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('does not retry twice: a second 401 after a good refresh ends the session', async () => {
    fetchMock.mockImplementation(async (url) =>
      url === '/api/auth/refresh' ? json(200, { accessToken: 'new', user }) : unauthorized(),
    );

    await expect(request('GET', '/admin/stats')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(3); // request, refresh, retry
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('never refreshes for auth endpoints (a 401 there means wrong credentials)', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { message: 'Invalid email or password' }));

    const error = await request('POST', '/auth/login', { body: {}, refresh: false }).catch(
      (e: unknown) => e,
    );
    expect(error).toMatchObject({ status: 401, messages: ['Invalid email or password'] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(expired).not.toHaveBeenCalled();
  });

  it('keeps validation messages as a list and maps 204 to undefined', async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, { message: ['email must be an email', 'password too weak'] }),
    );
    await expect(request('POST', '/x', { body: {} })).rejects.toMatchObject({
      status: 400,
      messages: ['email must be an email', 'password too weak'],
    });

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(request('POST', '/auth/logout', { refresh: false })).resolves.toBeUndefined();
  });

  it('turns a network failure into ApiError with status 0', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(request('GET', '/health')).rejects.toMatchObject({ status: 0 });
  });

  it('refreshSession resolves false and leaves the user anonymous without a cookie', async () => {
    useAuthStore.setState({ status: 'loading', user: null, accessToken: null });
    fetchMock.mockResolvedValueOnce(unauthorized());
    await expect(refreshSession()).resolves.toBe(false);
    expect(useAuthStore.getState().status).toBe('anonymous');
  });
});
