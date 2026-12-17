import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { authApi } from '@/api/endpoints/auth';
import { useAuthStore } from '@/stores/auth';

/** Logs out on the server (clears the refresh cookie), then forgets everything cached in memory. */
export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    // Even if the request fails (offline), the local session is still ended.
    await authApi.logout().catch(() => undefined);
    // Leave the page first: clearing the session on a guarded page (e.g. /library) would make its
    // guard redirect to /login. flushSync renders Home at once, so the guard is gone before we clear.
    await navigate('/', { replace: true, flushSync: true });
    useAuthStore.getState().clear();
    queryClient.clear();
  };
}
