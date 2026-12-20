import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArtistDetail, Me, TrackDetail, TrackSummary } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { playerStore } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { PEAK_COUNT } from '@/lib/peaks';
import { NowPlayingPanel } from './NowPlayingPanel';

vi.mock('@/api/endpoints/catalog', () => ({
  catalogApi: {
    artist: async () =>
      ({
        id: 'a1',
        artistName: 'Pita Kaset',
        slug: 'pita-kaset',
        avatarUrl: null,
        followerCount: 1,
        bio: 'Sine tones from a bedroom studio.',
      }) as ArtistDetail,
    track: async (id: string) =>
      ({
        id,
        lyrics: null,
        syncedLyrics: [
          { timeMs: 1000, text: 'First preview line' },
          { timeMs: 5000, text: 'Second preview line' },
          { timeMs: 9000, text: 'Third preview line' },
        ],
      }) as TrackDetail,
  },
}));

vi.mock('@/api/endpoints/library', () => ({
  libraryApi: { likedIds: async () => ({ likedIds: ['t0'] }) },
}));

const track = (id: string, title: string) =>
  ({
    id,
    title,
    durationSec: 72,
    artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
    album: {
      id: 'al1',
      title: 'Side A Stories',
      coverUrl: null,
      cassette: { color: '#e4572e', style: 'CLASSIC' },
    },
  }) as TrackSummary;

function renderPanel() {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <NowPlayingPanel overlay={false} onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return onClose;
}

describe('NowPlayingPanel', () => {
  const jumpTo = vi.fn();
  beforeEach(() => {
    jumpTo.mockClear();
    useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null });
    useUiStore.setState({ queueOpen: false });
    playerStore.setState({
      queue: ['Rewind Morning', 'Bus Ride', 'Rain Loop', 'Night Shift', 'Last Call'].map(
        (title, i) => ({ key: `q${i}`, track: track(`t${i}`, title) }),
      ),
      index: 0,
      status: 'playing',
      jumpTo,
    });
  });

  it('shows the track, its artist and the next three tracks; a click jumps to one', async () => {
    renderPanel();
    expect(screen.getByRole('link', { name: 'Rewind Morning' })).toHaveAttribute(
      'href',
      '/album/al1',
    );
    expect(await screen.findByText('Sine tones from a bedroom studio.')).toBeInTheDocument();
    expect(screen.getByText('1 follower')).toBeInTheDocument();
    const next = screen.getByRole('heading', { name: 'Next in queue' }).parentElement!
      .parentElement!;
    expect(within(next).getAllByRole('listitem')).toHaveLength(3);
    for (const title of ['Bus Ride', 'Rain Loop', 'Night Shift'])
      expect(
        within(next).getByRole('button', { name: new RegExp(`^${title},\\s?Pita Kaset$`) }),
      ).toBeInTheDocument();
    await userEvent.click(within(next).getByRole('button', { name: /^Rain Loop/ }));
    expect(jumpTo).toHaveBeenCalledWith('q2');
  });

  it('opens the queue', async () => {
    renderPanel();
    await userEvent.click(screen.getByRole('button', { name: 'Open queue' }));
    expect(useUiStore.getState().queueOpen).toBe(true);
  });

  it('guests get no like button', () => {
    renderPanel();
    expect(screen.queryByRole('button', { name: /Like Rewind Morning/ })).not.toBeInTheDocument();
  });

  it('signed-in users see whether they like the track', async () => {
    useAuthStore.setState({ status: 'authenticated', accessToken: 't', user: { id: 'u1' } as Me });
    renderPanel();
    const unlike = await screen.findByRole('button', { name: 'Unlike Rewind Morning' });
    expect(unlike).toHaveAttribute('aria-pressed', 'true');
  });

  it('with nothing playing it says so, and the close button closes', async () => {
    playerStore.setState({ queue: [], index: -1, status: 'idle' });
    const onClose = renderPanel();
    expect(screen.getByText('Nothing playing. Pick a track to start.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close Now playing' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows a lyrics preview card with a Show all link when the track has lyrics', async () => {
    playerStore.setState({
      queue: [{ key: 'q0', track: { ...track('t0', 'Rewind Morning'), lyricsMode: 'SYNCED' } }],
      index: 0,
      status: 'paused',
      currentTime: 5,
    });
    renderPanel();
    expect(await screen.findByText('First preview line')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Show all' })).toHaveAttribute('href', '/lyrics');
  });

  it('shows a compact waveform scrubber when the track has 100 peaks and seeks on change', () => {
    const seek = vi.fn();
    playerStore.setState({
      queue: [
        {
          key: 'q0',
          track: {
            ...track('t0', 'Rewind Morning'),
            peaks: Array.from({ length: PEAK_COUNT }, () => 50),
          },
        },
      ],
      index: 0,
      status: 'paused',
      currentTime: 10,
      duration: 72,
      seek,
    });
    renderPanel();
    expect(screen.getByTestId('waveform-unplayed')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider', { name: 'Seek' }), { target: { value: '30' } });
    expect(seek).toHaveBeenCalledWith(30);
  });
});
