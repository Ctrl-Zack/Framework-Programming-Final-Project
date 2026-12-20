import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogApi } from '@/api/endpoints/catalog';
import type { TrackDetail, TrackSummary } from '@/api/types';
import { playerStore } from '@/stores/player';
import { LyricsPage } from './LyricsPage';

const baseTrack: TrackSummary = {
  id: 't1',
  code: 'RTM-2026-000001',
  title: 'Rewind Morning',
  trackNumber: 1,
  durationSec: 60,
  explicit: false,
  playCount: 10,
  lyricsMode: 'SYNCED',
  featuredArtists: [],
  artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
  album: {
    id: 'al1',
    title: 'Side A Stories',
    coverUrl: null,
    cassette: { color: '#E4572E', style: 'CLASSIC' },
    releaseDate: '2024-03-15',
  },
};

function renderLyricsPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/lyrics']}>
        <Routes>
          <Route path="/lyrics" element={<LyricsPage />} />
          <Route path="/album/:id" element={<div>Album view</div>} />
          <Route path="/login" element={<div>Login view</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('LyricsPage', () => {
  const seek = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    seek.mockClear();
    playerStore.setState({
      queue: [{ key: 'q0', track: baseTrack }],
      index: 0,
      status: 'paused',
      currentTime: 6,
      duration: 60,
      previewOnly: false,
      seek,
    });
  });

  it('shows nothing playing when the queue is empty', () => {
    playerStore.setState({ queue: [], index: -1, status: 'idle' });
    renderLyricsPage();
    expect(screen.getByText('Nothing playing')).toBeInTheDocument();
  });

  it('highlights the active synced line and seeks when a line is clicked', async () => {
    vi.spyOn(catalogApi, 'track').mockResolvedValue({
      ...baseTrack,
      lyrics: null,
      syncedLyrics: [
        { timeMs: 2000, text: 'First morning line' },
        { timeMs: 5000, text: 'Second active line' },
        { timeMs: 12000, text: 'Third upcoming line' },
      ],
    } as TrackDetail);

    renderLyricsPage();
    const activeBtn = await screen.findByRole('button', { name: 'Second active line' });
    expect(activeBtn).toHaveAttribute('aria-current', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Third upcoming line' }));
    expect(seek).toHaveBeenCalledWith(12);
  });

  it('locks synced lines at or after 30 s for guest previews', async () => {
    playerStore.setState({ previewOnly: true });
    vi.spyOn(catalogApi, 'track').mockResolvedValue({
      ...baseTrack,
      lyrics: null,
      syncedLyrics: [
        { timeMs: 5000, text: 'Unlocked line' },
        { timeMs: 30000, text: 'Locked chorus line' },
      ],
    } as TrackDetail);

    renderLyricsPage();
    expect(await screen.findByRole('button', { name: 'Unlocked line' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Locked chorus line' })).toBeDisabled();
    expect(screen.getByRole('link', { name: /Log in to hear the full track/ })).toHaveAttribute(
      'href',
      expect.stringContaining('/login?next='),
    );
  });

  it('renders plain lyrics fallback and empty state when missing', async () => {
    vi.spyOn(catalogApi, 'track').mockResolvedValueOnce({
      ...baseTrack,
      lyricsMode: 'PLAIN',
      lyrics: 'Line one\nLine two',
      syncedLyrics: null,
    } as TrackDetail);

    const { unmount } = renderLyricsPage();
    expect(await screen.findByText(/Line one/)).toBeInTheDocument();
    expect(screen.getByText('Plain')).toBeInTheDocument();
    unmount();

    vi.spyOn(catalogApi, 'track').mockResolvedValueOnce({
      ...baseTrack,
      lyricsMode: 'NONE',
      lyrics: null,
      syncedLyrics: null,
    } as TrackDetail);

    renderLyricsPage();
    expect(await screen.findByText('No lyrics yet')).toBeInTheDocument();
  });
});
