import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me, PlaylistSummary } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { Collection } from './Collection';

// 25 mixtapes over two pages of 20; "Tape 25" is only on the second page.
const ALL = Array.from(
  { length: 25 },
  (_, i) =>
    ({
      id: `m${i + 1}`,
      title: `Tape ${i + 1}`,
      coverUrl: null,
      cassetteColor: '#3366cc',
      trackCount: 2,
      owner: { id: 'u1', displayName: 'Demo' },
    }) as PlaylistSummary,
);
const mine = vi.fn(async (_scope: string, page: number, limit: number) => ({
  data: ALL.slice((page - 1) * limit, page * limit),
  meta: { page, limit, total: ALL.length, totalPages: Math.ceil(ALL.length / limit) },
}));
const empty = { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } };

vi.mock('@/api/endpoints/playlists', () => ({
  playlistsApi: { mine: (...a: [string, number, number]) => mine(...a) },
}));
vi.mock('@/api/endpoints/me', () => ({
  meApi: {
    likedTracks: async () => ({ ...empty, meta: { ...empty.meta, total: 3 } }),
    savedAlbums: async () => empty,
    following: async () => empty,
  },
}));

function renderCollection() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Collection />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Collection (Your tapes)', () => {
  beforeEach(() => {
    mine.mockClear();
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 't',
      user: { id: 'u1', role: 'LISTENER' } as Me,
    });
  });

  it('pins Liked tracks with its count, then one page of mixtapes and Show more', async () => {
    renderCollection();
    expect(await screen.findByRole('link', { name: /Tape 20/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Liked tracks/ })).toHaveTextContent('3 tracks');
    expect(screen.queryByRole('link', { name: /Tape 21/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(await screen.findByRole('link', { name: /Tape 25/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('filtering loads the rest of the list, so a match on a later page is found', async () => {
    renderCollection();
    await screen.findByRole('link', { name: /^Tape 1,/ });
    await userEvent.type(screen.getByLabelText('Filter your mixtapes'), 'tape 25');
    expect(await screen.findByRole('link', { name: /Tape 25/ })).toBeInTheDocument();
    expect(mine).toHaveBeenCalledWith('all', 2, 20);
    // Only the match is listed; Liked tracks is not pinned while filtering.
    expect(screen.queryByRole('link', { name: /^Tape 2,/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Liked tracks/ })).not.toBeInTheDocument();
  });

  it('a filter with no match says so', async () => {
    renderCollection();
    await screen.findByRole('link', { name: /^Tape 1,/ });
    await userEvent.type(screen.getByLabelText('Filter your mixtapes'), 'zzz');
    expect(await screen.findByText('No mixtapes match “zzz”.')).toBeInTheDocument();
  });

  it('the chips switch the list, with an empty line for each', async () => {
    renderCollection();
    // The glass library is mocked in tests: send the event it sends when an option is picked.
    const group = document.querySelector('lg-segmented[aria-label="Show"]')!;
    act(() => {
      group.dispatchEvent(
        new CustomEvent('change', { bubbles: true, detail: { value: 'artists' } }),
      );
    });
    expect(screen.getByText('Artists')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Mixtapes')).toHaveAttribute('aria-checked', 'false');
    expect(await screen.findByText('Artists you follow show up here.')).toBeInTheDocument();
  });

  it('guests are asked to log in', () => {
    useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null });
    renderCollection();
    expect(screen.getByText(/Log in to keep your mixtapes/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('button', { name: 'Create mixtape' })).not.toBeInTheDocument();
  });
});
