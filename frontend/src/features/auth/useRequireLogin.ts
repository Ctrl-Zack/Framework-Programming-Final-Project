import { useLocation, useNavigate } from 'react-router';
import { useAuthStore } from '@/stores/auth';

export function useRequireLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  return <A extends unknown[]>(action: (...args: A) => void) =>
    (...args: A) => {
      if (loggedIn) return action(...args);
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    };
}
