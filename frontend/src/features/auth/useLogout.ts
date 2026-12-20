import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { authApi } from '@/api/endpoints/auth';
import { useAuthStore } from '@/stores/auth';

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await authApi.logout().catch(() => undefined);
    await navigate('/', { replace: true, flushSync: true });
    useAuthStore.getState().clear();
    queryClient.clear();
  };
}
