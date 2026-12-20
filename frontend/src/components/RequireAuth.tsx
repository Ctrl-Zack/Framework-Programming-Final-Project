import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Role } from '@/api/types';
import { useAuthStore } from '@/stores/auth';

/** Sends anonymous visitors to /login?next=<this page>. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status !== 'authenticated') {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return children;
}

/** Like RequireAuth, and the user must have one of `roles`; others see a "not allowed" message. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  return (
    <RequireAuth>
      {user && roles.includes(user.role) ? (
        children
      ) : (
        <section className="p-8">
          <h1 className="text-2xl">Not allowed</h1>
          <p className="mt-2 text-muted-foreground">
            This page is only for {roles.join(' or ').toLowerCase()} accounts.
          </p>
        </section>
      )}
    </RequireAuth>
  );
}
