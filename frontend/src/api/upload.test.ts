import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/auth';
import { ApiError, onSessionExpired } from './client';
import type { Me } from './types';
import { fileForm, upload } from './upload';

const user = { id: 'u1', username: 'tester', displayName: 'Tester' } as Me;

/** Answers for the fake XHR, by the token it was sent with. */
let respond: (token: string | undefined) => { status: number; body: unknown };
const sent: { method: string; url: string; token?: string }[] = [];

/** Just enough of XMLHttpRequest for `upload`: open, header, upload progress, send, onload. */
class FakeXhr {
  status = 0;
  statusText = '';
  responseText = '';
  upload: { onprogress: ((e: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private request = { method: '', url: '', token: undefined as string | undefined };
  open(method: string, url: string) {
    this.request = { method, url, token: undefined };
  }
  setRequestHeader(name: string, value: string) {
    if (name === 'Authorization') this.request.token = value.replace('Bearer ', '');
  }
  send() {
    sent.push(this.request);
    this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 } as ProgressEvent);
    const answer = respond(this.request.token);
    this.status = answer.status;
    this.responseText = answer.body === undefined ? '' : JSON.stringify(answer.body);
    queueMicrotask(() => this.onload?.());
  }
}

describe('upload', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const file = new File(['img'], 'a.png', { type: 'image/png' });

  beforeEach(() => {
    sent.length = 0;
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    onSessionExpired(vi.fn());
    useAuthStore.setState({ status: 'authenticated', user, accessToken: 'old' });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends the token, reports progress and returns the JSON body', async () => {
    respond = () => ({ status: 201, body: { id: 'p1' } });
    const progress = vi.fn();
    await expect(upload('POST', '/me/avatar', fileForm(file), progress)).resolves.toEqual({
      id: 'p1',
    });
    expect(sent).toEqual([{ method: 'POST', url: '/api/me/avatar', token: 'old' }]);
    expect(progress).toHaveBeenCalledWith(0.5);
  });

  it('refreshes the session after a 401 and sends the upload again', async () => {
    respond = (token) =>
      token === 'new'
        ? { status: 201, body: { ok: true } }
        : { status: 401, body: { message: 'expired' } };
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: 'new', user }), { status: 200 }),
    );
    await expect(upload('POST', '/me/avatar', fileForm(file))).resolves.toEqual({ ok: true });
    expect(sent.map((r) => r.token)).toEqual(['old', 'new']);
  });

  it('rejects with the server message, e.g. 413 too large', async () => {
    respond = () => ({ status: 413, body: { statusCode: 413, message: 'File too large' } });
    const err = await upload('POST', '/me/avatar', fileForm(file)).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 413, message: 'File too large' });
  });

  it('puts extra fields before the file', () => {
    const form = fileForm(file, { title: 'Song' });
    expect([...form.keys()]).toEqual(['title', 'file']);
  });
});
