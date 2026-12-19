import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArtistDetail, Me, TrackSummary } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { useLiteStore } from '@/stores/lite';
import { playerStore } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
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
    useLiteStore.setState({ webgl: true, failed: false, choice: true, reducedMotion: false });
    useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null });
    useUiStore.setState({ deckOpen: false, queueOpen: false });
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
    const items = within(next).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      'Bus Ride, Pita Kaset',
      'Rain Loop, Pita Kaset',
      'Night Shift, Pita Kaset',
    ]);
    await userEvent.click(within(items[1]!).getByRole('button'));
    expect(jumpTo).toHaveBeenCalledWith('q2');
  });

  it('opens the queue and the tape deck', async () => {
    renderPanel();
    await userEvent.click(screen.getByRole('button', { name: 'Open queue' }));
    expect(useUiStore.getState().queueOpen).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Open tape deck' }));
    expect(useUiStore.getState().deckOpen).toBe(true);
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
    expect(
      screen.getByText('Nothing playing. Pick a track to start the tape.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close Now playing' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
