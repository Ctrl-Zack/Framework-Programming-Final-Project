import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import type { Paginated } from '@/api/types';

/** Renders an admin page with a fresh query cache, at `url` (for the filters in the query string). */
export function renderAdmin(page: ReactNode, url = '/') {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[url]}>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** One page of results, as the list endpoints answer. */
export function onePage<T>(data: T[]): Paginated<T> {
  return { data, meta: { page: 1, limit: 20, total: data.length, totalPages: 1 } };
}
