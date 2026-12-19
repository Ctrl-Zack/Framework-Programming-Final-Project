import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Me } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { SettingsPage } from './SettingsPage';

const listener = {
  id: 'u1',
  username: 'demo',
  email: 'demo@example.test',
  displayName: 'Demo Listener',
  bio: null,
  avatarUrl: null,
  role: 'LISTENER',
  emailVerified: true,
  emailPrefs: { newReleases: true, weeklyReport: false },
  artist: null,
} as unknown as Me;

function renderAs(user: Me) {
  useAuthStore.setState({ status: 'authenticated', accessToken: 't', user });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SettingsPage email preferences (audit F12)', () => {
  it('does not offer listeners the weekly report, which is about their own releases', () => {
    renderAs(listener);
    expect(screen.getByText('New releases from artists I follow')).toBeInTheDocument();
    expect(screen.queryByText('Weekly report on my releases')).not.toBeInTheDocument();
  });

  it('offers it to artists', () => {
    renderAs({
      ...listener,
      role: 'ARTIST',
      artist: {
        id: 'a1',
        artistName: 'Pita Kaset',
        slug: 'pita-kaset',
        storageUsedBytes: 0,
        storageQuotaBytes: 1,
      },
    } as Me);
    expect(screen.getByText('Weekly report on my releases')).toBeInTheDocument();
  });
});
