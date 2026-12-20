import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail, PlaylistEntry } from '@/api/types';
import { toast } from '@/lib/toast';
import { moveEntry } from './reorder';
import { useReorderEntries } from './useReorderEntries';

// Toasts go through one function (lib/toast.ts); the tests check what it was asked to show.
vi.mock('@/lib/toast', () => ({ toast: vi.fn() }));

const entries = ['a', 'b', 'c'].map((id, i) => ({ entryId: id, position: i }) as PlaylistEntry);
const mixtape = { id: 'mix-1', entries } as PlaylistDetail;
const order = (client: QueryClient) =>
  client.getQueryData<PlaylistDetail>(queryKeys.playlist('mix-1'))?.entries.map((e) => e.entryId);

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(queryKeys.playlist('mix-1'), mixtape);
  // A reload never answers here, so only the rollback can restore the order.
  vi.spyOn(playlistsApi, 'get').mockReturnValue(new Promise(() => {}));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useReorderEntries(mixtape), { wrapper });
  return { client, reorder: result.current };
}

describe('useReorderEntries', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(toast).mockClear();
  });

  it('shows the new order at once and keeps the saved one', async () => {
    const moved = moveEntry(entries, 'a', 'c')!;
    const saved = vi
      .spyOn(playlistsApi, 'reorder')
      .mockResolvedValue({ ...mixtape, entries: moved });
    const { client, reorder } = setup();
    act(() => reorder(moved));
    expect(order(client)).toEqual(['b', 'c', 'a']);
    await waitFor(() => expect(saved).toHaveBeenCalledWith('mix-1', ['b', 'c', 'a']));
    expect(order(client)).toEqual(['b', 'c', 'a']);
    expect(toast).not.toHaveBeenCalled();
  });

  it('a failed save (lost permission) puts the old order back with a toast', async () => {
    let reject!: (error: Error) => void;
    vi.spyOn(playlistsApi, 'reorder').mockReturnValue(new Promise((_, r) => (reject = r)));
    const { client, reorder } = setup();
    act(() => reorder(moveEntry(entries, 'a', 'c')!));
    expect(order(client)).toEqual(['b', 'c', 'a']); // optimistic
    await act(async () => reject(new ApiError(403, 'You cannot edit this mixtape')));
    await waitFor(() => expect(order(client)).toEqual(['a', 'b', 'c']));
    // ...and the real state is marked for loading again (the page then refetches it).
    expect(client.getQueryState(queryKeys.playlist('mix-1'))?.isInvalidated).toBe(true);
    expect(toast).toHaveBeenCalledWith(
      'The new order could not be saved, so it was put back.',
      'error',
    );
  });
});
