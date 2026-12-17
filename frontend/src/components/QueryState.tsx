import { ApiError } from '@/api/client';

/** Loading and error states for a page's main query; 404 reads as "not found" (hidden or missing). */
export function QueryState({
  isPending,
  error,
  what,
}: {
  isPending: boolean;
  error: unknown;
  what: string;
}) {
  if (isPending)
    return (
      <p role="status" className="text-muted">
        Loading {what}…
      </p>
    );
  if (error instanceof ApiError && error.status === 404)
    return (
      <section>
        <h1 className="text-3xl">Not found</h1>
        <p className="mt-2 text-muted">This {what} does not exist or is not available.</p>
      </section>
    );
  if (error)
    return (
      <p role="alert" className="text-danger">
        Could not load the {what}. {error instanceof ApiError ? error.message : ''}
      </p>
    );
  return null;
}
