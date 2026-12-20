import { useAuthStore } from '@/stores/auth';
import type { ApiErrorBody, AuthResponse } from './types';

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
  body?: unknown;
  form?: FormData;
  refresh?: boolean;
};

let sessionExpiredHandler: () => void = () => {};

export function onSessionExpired(handler: () => void): void {
  sessionExpiredHandler = handler;
}

let refreshing: Promise<boolean> | null = null;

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

export function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  if (options.refresh === false) return send<T>(method, path, options);
  return withRefresh(() => send<T>(method, path, options));
}
