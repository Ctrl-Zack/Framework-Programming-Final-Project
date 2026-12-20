import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me, TrackSummary } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { playerStore } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { AppLayout } from './AppLayout';

const EMPTY_PAGE = { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } };

// The invites badge and Your library ask the API; all empty here.
vi.mock('@/api/endpoints/playlists', () => ({
  playlistsApi: { invites: async () => [], mine: async () => EMPTY_PAGE },
}));
vi.mock('@/api/endpoints/me', () => ({
  meApi: {
    likedTracks: async () => EMPTY_PAGE,
    savedAlbums: async () => EMPTY_PAGE,
    following: async () => EMPTY_PAGE,
  },
}));
// About the artist: not needed for these tests.
vi.mock('@/api/endpoints/catalog', () => ({
  catalogApi: { artist: () => new Promise(() => {}) },
}));

// jsdom has <dialog> but not its modal methods (the New mixtape dialog still uses one).
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

function renderLayout() {
  const router = createMemoryRouter([
    {
      element: <AppLayout />,
      children: [
        { path: '/', element: <h1>Home page</h1> },
        { path: '/library', element: <h1>Library page</h1> },
      ],
    },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe('AppLayout navigation', () => {
  beforeEach(() =>
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 't',
      user: {
        id: 'u1',
        role: 'LISTENER',
        displayName: 'Demo Listener',
        username: 'demo',
        avatarUrl: null,
      } as Me,
    }),
  );

  it('the phone menu opens the links in a dialog and closes when one is followed', async () => {
    const router = renderLayout();
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const dialog = screen.getByRole('dialog', { name: 'Ritmo' });
    const menu = within(dialog).getByRole('navigation', { name: 'Main' });
    expect(
      within(menu)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Home', 'Search', 'Library', 'History', 'Invites']);
    await act(async () => userEvent.click(within(menu).getByRole('link', { name: 'Library' })));
    expect(router.state.location.pathname).toBe('/library');
    expect(await screen.findByRole('heading', { name: 'Library page' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Ritmo' })).not.toBeInTheDocument();
  });

  it('the account menu holds the other pages and closes with Esc, focus back on its button', async () => {
    renderLayout();
    const account = screen.getByRole('button', { name: 'Account' });
    expect(account).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(account);
    const menu = screen.getByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent?.trim()),
    ).toEqual(['Library', 'History', 'Invites', 'Settings', 'Log out']); // a listener: no Studio, no Admin
    expect(within(menu).getByRole('menuitem', { name: 'Library' })).toHaveAttribute(
      'href',
      '/library',
    );
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(account).toHaveFocus();
  });

  it('the wordmark goes home and Your library sits beside the page', async () => {
    renderLayout();
    expect(screen.getByRole('link', { name: 'Ritmo' })).toHaveAttribute('href', '/');
    const library = screen.getByRole('complementary', { name: 'Your library' });
    expect(within(library).getByRole('link', { name: 'Your library' })).toHaveAttribute(
      'href',
      '/library',
    );
    expect(
      await within(library).findByText('Mixtapes you make or join show up here.'),
    ).toBeVisible();
  });

  it('Now playing: the bar toggle closes the panel and opens it again', async () => {
    const track = {
      id: 't1',
      title: 'Rewind Morning',
      durationSec: 72,
      artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
      album: {
        id: 'al1',
        title: 'Side A Stories',
        coverUrl: null,
        cassette: { color: '#e4572e', style: 'CLASSIC' },
      },
    } as TrackSummary;
    useUiStore.setState({ nowPlayingDocked: true });
    playerStore.setState({ queue: [{ key: 'q1', track }], index: 0, status: 'paused' });
    renderLayout();
    const panel = screen.getByRole('complementary', { name: 'Now playing' });
    expect(within(panel).getByRole('link', { name: 'Rewind Morning' })).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Now playing' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(within(panel).getByRole('button', { name: 'Close Now playing' }));
    expect(screen.queryByRole('complementary', { name: 'Now playing' })).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
    await userEvent.click(toggle);
    expect(screen.getByRole('complementary', { name: 'Now playing' })).toBeInTheDocument();
    playerStore.setState({ queue: [], index: -1, status: 'idle' });
  });

  it('the first Tab stop skips to the page content', async () => {
    renderLayout();
    await screen.findByRole('heading', { name: 'Home page' });
    await userEvent.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
