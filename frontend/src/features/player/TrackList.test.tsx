import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { TrackSummary } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { TrackList } from './TrackList';

const track = {
  id: 't1',
  title: 'Rewind Morning',
  durationSec: 72,
  explicit: false,
  playCount: 3,
  featuredArtists: [],
  artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
  album: {
    id: 'al1',
    title: 'Side A Stories',
    coverUrl: null,
    cassette: { color: '#e4572e', style: 'CLASSIC' },
  },
} as unknown as TrackSummary;

describe('TrackList menu', () => {
  // As a guest, so no liked ids are fetched.
  beforeEach(() => useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null }));

  it('closing the menu by choosing an item gives focus back to the menu button', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TrackList tracks={[track]} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const menuButton = screen.getByLabelText('More actions for Rewind Morning');
    await userEvent.click(menuButton);
    await userEvent.click(screen.getByRole('button', { name: /Play next/ }));
    expect(menuButton.closest('details')).not.toHaveAttribute('open');
    expect(menuButton).toHaveFocus();
  });
});

describe('TrackList rows (R3)', () => {
  const renderList = (props: Partial<React.ComponentProps<typeof TrackList>>) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TrackList tracks={[track]} {...props} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('keeps the visible number outside the play button, so its name matches what it shows', () => {
    renderList({});
    const play = screen.getByRole('button', { name: 'Play Rewind Morning' });
    expect(play).toHaveTextContent('');
    expect(play.parentElement).toHaveTextContent('1');
  });

  it('hides the artist on a one-artist album but still names featured artists (audit F8)', () => {
    const featuring = {
      ...track,
      featuredArtists: [{ id: 'a2', artistName: 'Reel Neighbours', slug: 'reel-neighbours' }],
    } as TrackSummary;
    renderList({ tracks: [featuring], showArtist: false, showAlbum: false });
    expect(screen.queryByRole('link', { name: 'Pita Kaset' })).not.toBeInTheDocument();
    expect(screen.getByText(/feat\. Reel Neighbours/)).toBeInTheDocument();
  });
});
