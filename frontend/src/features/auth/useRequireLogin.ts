import { useLocation, useNavigate } from 'react-router';
import { useAuthStore } from '@/stores/auth';

/**
 * Wraps an action that needs an account. Guests are sent to /login?next=<this page> instead and
 * come back here after logging in; no request is made (ADR-055).
 */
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
