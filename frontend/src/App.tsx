import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LazyMotion, MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { RouterProvider } from 'react-router/dom';
import { ApiError, onSessionExpired, refreshSession } from '@/api/client';
import { Splash } from '@/components/Splash';
import { TooltipProvider } from '@/components/ui/tooltip';
import { router } from '@/router';
import { useAuthStore } from '@/stores/auth';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, error) =>
        !(error instanceof ApiError && error.status < 500 && error.status > 0) && count < 2,
      refetchOnWindowFocus: false,
    },
  },
});

onSessionExpired(() => {
  const { pathname, search } = window.location;
  if (pathname !== '/login')
    void router.navigate(`/login?next=${encodeURIComponent(pathname + search)}`);
});

export function App() {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    void refreshSession();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={() => import('motion/react').then((mod) => mod.domMax)} strict>
          <TooltipProvider delayDuration={400}>
            {status === 'loading' ? <Splash /> : <RouterProvider router={router} />}
          </TooltipProvider>
        </LazyMotion>
      </MotionConfig>
    </QueryClientProvider>
  );
}
