import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import type { Invite } from '@/api/types';
import { toast } from '@/lib/toast';
import { InvitesPage } from './InvitesPage';

// Toasts go through one function (lib/toast.ts); the tests check what it was asked to show.
vi.mock('@/lib/toast', () => ({ toast: vi.fn() }));

const invite = {
  playlist: { id: 'pl-1', title: 'Late Night Mixtape', cassetteColor: '#1b998b', coverUrl: null },
  role: 'EDITOR',
  invitedBy: { id: 'u-2', username: 'listener', displayName: 'Demo Listener' },
  invitedAt: '2026-12-18T10:00:00.000Z',
} as Invite;

// The owner withdrew the invite before it was answered.
const gone = () => Promise.reject(new ApiError(404, 'Invite not found'));
vi.mock('@/api/endpoints/playlists', () => ({
  playlistsApi: { invites: async () => [invite], accept: () => gone(), decline: () => gone() },
}));

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <InvitesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('InvitesPage', () => {
  beforeEach(() => vi.mocked(toast).mockClear());

  it.each(['Accept', 'Decline'])('a failed %s is reported in a toast', async (button) => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: button }));
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Invite not found', 'error'));
  });
});
