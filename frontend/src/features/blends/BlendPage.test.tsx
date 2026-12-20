import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { blendsApi } from '@/api/endpoints/blends';
import type { BlendDetail, PlaylistDetail, TrackSummary } from '@/api/types';
import { toast } from '@/lib/toast';
import { BlendPage } from './BlendPage';

vi.mock('@/lib/toast', () => ({ toast: vi.fn() }));
vi.mock('@/api/endpoints/library', () => ({
  libraryApi: { likedIds: async () => ({ likedIds: [] }) },
}));

const alice = { id: 'u1', username: 'alice', displayName: 'Alice', avatarUrl: null };
const bob = { id: 'u2', username: 'bob', displayName: 'Bob', avatarUrl: null };

const makeTrack = (id: string, title: string): TrackSummary => ({
  id,
  code: `RTM-2026-00000${id}`,
  title,
  trackNumber: 1,
  durationSec: 60,
  explicit: false,
  playCount: 5,
  lyricsMode: 'NONE',
  featuredArtists: [],
  artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
  album: {
    id: 'al1',
    title: 'Side A Stories',
    coverUrl: null,
    cassette: { color: '#E4572E', style: 'CLASSIC' },
    releaseDate: '2024-03-15',
  },
});

const activeBlend: BlendDetail = {
  id: 'b1',
  title: 'Alice + Bob',
  customTitle: false,
  colorA: '#E4572E',
  colorB: '#2E86AB',
  status: 'ACTIVE',
  matchScore: 84,
  memberCount: 2,
  trackCount: 3,
  members: [alice, bob],
  memberDetails: [
    {
      user: alice,
      status: 'JOINED',
      invitedAt: '2026-12-18T10:00:00Z',
      joinedAt: '2026-12-18T10:00:00Z',
    },
    {
      user: bob,
      status: 'JOINED',
      invitedAt: '2026-12-18T10:00:00Z',
      joinedAt: '2026-12-18T10:05:00Z',
    },
  ],
  lastRefreshedAt: '2026-12-20T00:15:00Z',
  updatedAt: '2026-12-20T00:15:00Z',
  insights: {
    unifyingTrack: makeTrack('1', 'Rewind Morning'),
    sharedArtists: [{ id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' }],
    sharedGenres: [{ id: 1, name: 'Pop', slug: 'pop' }],
    coldStartUserIds: [],
  },
  entries: [
    {
      entryId: 'e1',
      position: 0,
      reason: 'SHARED_FAVORITE',
      matchedUsers: [alice, bob],
      available: true,
      track: makeTrack('1', 'Rewind Morning'),
    },
    {
      entryId: 'e2',
      position: 1,
      reason: 'FROM_MEMBER',
      matchedUsers: [bob],
      available: true,
      track: makeTrack('2', 'Static Rain'),
    },
    {
      entryId: 'e3',
      position: 2,
      reason: 'DISCOVERY',
      matchedUsers: [],
      available: true,
      track: makeTrack('3', 'Paper Sleeve'),
    },
  ],
};

function renderPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/blend/b1']}>
        <Routes>
          <Route path="/blend/:id" element={<BlendPage />} />
          <Route path="/blends" element={<h1>Blends list</h1>} />
          <Route path="/mixtape/:id" element={<h1>Mixtape view</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('BlendPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(toast).mockClear();
    vi.spyOn(blendsApi, 'get').mockResolvedValue(activeBlend);
  });

  it('shows taste match score, attribution labels, and navigates Taste Story slides', async () => {
    renderPage();
    expect(await screen.findByText('84% taste match')).toBeInTheDocument();
    expect(screen.getByText('Shared')).toBeInTheDocument();
    expect(screen.getByText('For Bob')).toBeInTheDocument();
    expect(screen.getByText('Discovery')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'View taste story' }));
    const dialog = screen.getByRole('dialog', { name: 'Taste story' });
    expect(within(dialog).getByText('84% match')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(
      await within(dialog).findByText('The song that brings you together'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Rewind Morning')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(await within(dialog).findByText('Artists you both love')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(await within(dialog).findByText('Shared genres')).toBeInTheDocument();
    expect(within(dialog).getByText('Pop')).toBeInTheDocument();
  });

  it('exports snapshot as mixtape and confirms leaving a Blend', async () => {
    const exportFn = vi
      .spyOn(blendsApi, 'exportMixtape')
      .mockResolvedValue({ id: 'pl-9', title: 'Alice + Bob (Blend)' } as PlaylistDetail);
    const leaveFn = vi.spyOn(blendsApi, 'leave').mockResolvedValue(undefined);

    renderPage();
    await screen.findByText('84% taste match');

    await userEvent.click(screen.getByLabelText('More actions for Alice + Bob'));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Save as mixtape' }));
    expect(exportFn).toHaveBeenCalledWith('b1');
    expect(await screen.findByRole('heading', { name: 'Mixtape view' })).toBeInTheDocument();

    // Re-render and verify leave confirm dialog.
    renderPage();
    await screen.findByText('84% taste match');
    await userEvent.click(screen.getByLabelText('More actions for Alice + Bob'));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Leave Blend' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Leave Blend' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Leave' }));
    expect(leaveFn).toHaveBeenCalledWith('b1');
    expect(await screen.findByRole('heading', { name: 'Blends list' })).toBeInTheDocument();
  });
});
