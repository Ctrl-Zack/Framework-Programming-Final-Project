import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi } from '@/api/endpoints/admin';
import type { AdminUser, Me } from '@/api/types';
import { toast } from '@/lib/toast';
import { useAuthStore } from '@/stores/auth';
import { onePage, renderAdmin } from './testUtils';
import { UsersPage } from './UsersPage';

vi.mock('@/lib/toast', () => ({ toast: vi.fn() }));

const user = (id: string, username: string, suspended = false): AdminUser => ({
  id,
  username,
  displayName: username,
  avatarUrl: null,
  email: `${username}@example.com`,
  role: 'LISTENER',
  emailVerified: true,
  suspended,
  createdAt: '2026-12-01T00:00:00.000Z',
});

describe('UsersPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(toast).mockClear();
    useAuthStore.setState({ user: { id: 'me', role: 'ADMIN' } as Me });
    vi.spyOn(adminApi, 'users').mockResolvedValue(
      onePage([user('me', 'admin'), user('u-1', 'listener'), user('u-2', 'banned', true)]),
    );
  });

  it('asks before suspending, then suspends and says so', async () => {
    const set = vi.spyOn(adminApi, 'setSuspended').mockResolvedValue(user('u-1', 'listener', true));
    renderAdmin(<UsersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }));

    const dialog = screen.getByRole('alertdialog', { name: 'Suspend user' });
    expect(dialog).toHaveTextContent('@listener is signed out everywhere');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Suspend' }));

    expect(set).toHaveBeenCalledWith('u-1', true);
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Suspended @listener'));
  });

  it('Cancel suspends nobody', async () => {
    const set = vi.spyOn(adminApi, 'setSuspended');
    renderAdmin(<UsersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(set).not.toHaveBeenCalled();
  });

  it('offers Unsuspend for a suspended user, and nothing on the admin’s own row', async () => {
    renderAdmin(<UsersPage />);
    expect(await screen.findByRole('button', { name: 'Unsuspend' })).toBeInTheDocument();
    expect(screen.getByText('Suspended', { selector: '[data-slot=badge]' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /suspend/i })).toHaveLength(2);
    expect(screen.getByText('You')).toBeInTheDocument();
  });

  it('reads the filters from the URL', async () => {
    renderAdmin(<UsersPage />, '/?q=lis&role=ARTIST&suspended=false');
    await screen.findByRole('form', { name: 'User filters' });
    expect(adminApi.users).toHaveBeenCalledWith({ q: 'lis', role: 'ARTIST', suspended: false }, 1);
    expect(screen.getByLabelText('Search')).toHaveValue('lis');
    expect(screen.getByLabelText('Role')).toHaveValue('ARTIST');
  });
});
