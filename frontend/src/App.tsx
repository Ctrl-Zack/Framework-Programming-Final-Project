import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useEffect } from 'react';
// The DOM build of RouterProvider supports flushSync navigation (used by logout).
import { RouterProvider } from 'react-router/dom';
import { ApiError, onSessionExpired, refreshSession } from '@/api/client';
import { Splash } from '@/components/Splash';
import { ThreeBoundary } from '@/components/ThreeBoundary';
import { router } from '@/router';
import { useAuthStore } from '@/stores/auth';
import { useLite } from '@/stores/lite';

// The one 3D canvas, loaded only in full mode (FRONTEND_PLAN 5.4, 8).
const SceneRoot = lazy(() => import('@/three/SceneRoot'));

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
      <Scene3D />
    </QueryClientProvider>
  );
}

/** Mounts the canvas once for the whole app; switching to Lite mode removes it without a reload. */
function Scene3D() {
  const lite = useLite();
  if (lite) return null;
  return (
    <ThreeBoundary fallback={null}>
      <Suspense fallback={null}>
        <SceneRoot />
      </Suspense>
    </ThreeBoundary>
  );
}
