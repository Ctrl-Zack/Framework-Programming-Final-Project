import { useAuthStore } from '@/stores/auth';
import type { ApiErrorBody, AuthResponse } from './types';

/** A failed request: the HTTP status (0 for a network failure) and the server's message(s). */
export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, message: string | string[]) {
    const messages = Array.isArray(message) ? message : [message];
    super(messages.join('; '));
    this.status = status;
    this.messages = messages;
  }
}

type RequestOptions = {
  /** JSON body. */
  body?: unknown;
  /** Multipart body (uploads); the browser sets the Content-Type with the boundary. */
  form?: FormData;
  /** Set to false for the auth endpoints themselves, where a 401 means "wrong credentials". */
  refresh?: boolean;
};

let sessionExpiredHandler: () => void = () => {};

/** Called when a request is still 401 after a refresh; the router sends the user to /login. */
export function onSessionExpired(handler: () => void): void {
  sessionExpiredHandler = handler;
}

// One refresh at a time: parallel 401s all wait for the same promise (FRONTEND_PLAN 5.2).
let refreshing: Promise<boolean> | null = null;

/** Exchanges the refresh cookie for a new access token. Resolves true if the session is valid. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const session = await send<AuthResponse>('POST', '/auth/refresh', {});
      useAuthStore.getState().setSession(session);
      return true;
    } catch {
      useAuthStore.getState().clear();
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Sends one request to `/api<path>` with the current access token, without any retry. */
async function send<T>(method: string, path: string, options: RequestOptions): Promise<T> {
  const headers: Record<string, string> = {};
  const token = useAuthStore.getState().accessToken;
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.form) body = options.form;
  else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body, credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = (data as ApiErrorBody | null)?.message ?? response.statusText;
    throw new ApiError(response.status, message);
  }
  return data as T;
}

/**
 * Runs `attempt`; on a 401 it refreshes the session once and runs it again. If the request still
 * fails with 401, the session is cleared and the session-expired handler runs. Used by `request`
 * and by uploads (`upload.ts`).
 */
export async function withRefresh<T>(attempt: () => Promise<T>): Promise<T> {
  try {
    return await attempt();
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401) throw err;
    if (await refreshSession()) {
      try {
        return await attempt();
      } catch (retryErr) {
        if (!(retryErr instanceof ApiError) || retryErr.status !== 401) throw retryErr;
      }
    }
    useAuthStore.getState().clear();
    sessionExpiredHandler();
    throw err;
  }
}

/** Calls the API (JSON). Auth endpoints pass `refresh: false`, so a 401 is returned as is. */
export function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  if (options.refresh === false) return send<T>(method, path, options);
  return withRefresh(() => send<T>(method, path, options));
}
