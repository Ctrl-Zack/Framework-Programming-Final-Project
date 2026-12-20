import type { ReactNode } from 'react';
import { ApiError } from '@/api/client';
import { PageTitle } from './PageTitle';

/**
 * Loading and error states for a page's main query; 404 reads as "not found" (hidden or missing).
 * While loading, `skeleton` shows the shape of what is coming (ADR-072); screen readers hear
 * "Loading …" either way.
 */
export function QueryState({
  isPending,
  error,
  what,
  skeleton,
}: {
  isPending: boolean;
  error: unknown;
  what: string;
  skeleton?: ReactNode;
}) {
  if (isPending)
    return skeleton ? (
      <div role="status">
        <span className="sr-only">Loading {what}…</span>
        {skeleton}
      </div>
    ) : (
      <p role="status" className="text-muted-foreground">
        Loading {what}…
      </p>
    );
  if (error instanceof ApiError && error.status === 404)
    return (
      <section>
        <PageTitle>Not found</PageTitle>
        <p className="mt-2 text-muted-foreground">
          This {what} does not exist or is not available.
        </p>
      </section>
    );
  if (error)
    return (
      <p role="alert" className="text-destructive">
        Could not load the {what}. {error instanceof ApiError ? error.message : ''}
      </p>
    );
  return null;
}
