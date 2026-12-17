import { create } from 'zustand';
import type { AuthResponse, Me } from '@/api/types';

/** `loading` only while the app checks the refresh cookie on start-up. */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

type AuthState = {
  status: AuthStatus;
  user: Me | null;
  /** The access token lives only here, in memory; never in localStorage (FRONTEND_PLAN 5.2). */
  accessToken: string | null;
  setSession: (session: AuthResponse) => void;
  setUser: (user: Me) => void;
  clear: () => void;
};

export const useAuthStore = create<AuthState>()((set) => ({
  status: 'loading',
  user: null,
  accessToken: null,
  setSession: ({ accessToken, user }) => set({ status: 'authenticated', accessToken, user }),
  setUser: (user) => set({ user }),
  clear: () => set({ status: 'anonymous', user: null, accessToken: null }),
}));
