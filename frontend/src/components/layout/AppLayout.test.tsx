import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { AppLayout } from './AppLayout';

// The invites badge asks the API; no pending invites here.
vi.mock('@/api/endpoints/playlists', () => ({ playlistsApi: { invites: async () => [] } }));

// jsdom has <dialog> but not its modal methods.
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
      user: { id: 'u1', role: 'LISTENER', displayName: 'Demo Listener' } as Me,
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
    expect(dialog).not.toHaveAttribute('open');
  });

  it('the sidebar links keep their names for screen readers when only icons show', () => {
    renderLayout();
    // Only the sidebar's navigation is rendered while the phone menu is closed.
    const sidebar = screen.getByRole('navigation', { name: 'Main' });
    const library = within(sidebar).getByRole('link', { name: 'Library' });
    expect(library).toHaveAttribute('title', 'Library'); // tooltip on the icon-only sidebar
    expect(within(sidebar).getByRole('link', { name: 'Ritmo' })).toHaveAttribute('href', '/');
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
