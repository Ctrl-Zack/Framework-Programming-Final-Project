import { request } from '../client';
import type { AuthResponse, Me } from '../types';

// The auth endpoints answer 401 for wrong credentials, so they never trigger a refresh.
const noRefresh = { refresh: false } as const;

export type RegisterBody = {
  email: string;
  username: string;
  displayName: string;
  password: string;
  artistName?: string;
};

export const authApi = {
  register: (body: RegisterBody) =>
    request<{ user: Me }>('POST', '/auth/register', { body, ...noRefresh }),
  login: (body: { email: string; password: string }) =>
    request<AuthResponse>('POST', '/auth/login', { body, ...noRefresh }),
  logout: () => request<void>('POST', '/auth/logout', noRefresh),
  me: () => request<Me>('GET', '/auth/me'),
  verifyEmail: (token: string) =>
    request<{ verified: true }>('POST', '/auth/verify-email', { body: { token }, ...noRefresh }),
  resendVerification: () => request<void>('POST', '/auth/resend-verification'),
  forgotPassword: (email: string) =>
    request<void>('POST', '/auth/forgot-password', { body: { email }, ...noRefresh }),
  resetPassword: (body: { token: string; password: string }) =>
    request<{ reset: true }>('POST', '/auth/reset-password', { body, ...noRefresh }),
};
