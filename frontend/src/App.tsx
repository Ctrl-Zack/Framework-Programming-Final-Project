import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
// The DOM build of RouterProvider supports flushSync navigation (used by logout).
import { RouterProvider } from 'react-router/dom';
import { ApiError, onSessionExpired, refreshSession } from '@/api/client';
import { Splash } from '@/components/Splash';
import { router } from '@/router';
import { useAuthStore } from '@/stores/auth';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retrying a 4xx (404, 403, ...) cannot succeed; retry only network and server errors.
      retry: (count, error) =>
        !(error instanceof ApiError && error.status < 500 && error.status > 0) && count < 2,
      refetchOnWindowFocus: false,
    },
  },
});

// A request still 401 after a refresh: the session is over, ask the user to log in again.
onSessionExpired(() => {
  const { pathname, search } = window.location;
  if (pathname !== '/login')
    void router.navigate(`/login?next=${encodeURIComponent(pathname + search)}`);
});

export function App() {
  const status = useAuthStore((s) => s.status);

  // On start-up, the refresh cookie (if any) restores the session; the token is never stored.
  useEffect(() => {
    void refreshSession();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {status === 'loading' ? <Splash /> : <RouterProvider router={router} />}
    </QueryClientProvider>
  );
}
