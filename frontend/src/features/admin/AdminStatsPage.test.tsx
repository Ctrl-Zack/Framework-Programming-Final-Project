import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { adminApi } from '@/api/endpoints/admin';
import { renderAdmin } from './testUtils';
import { AdminStatsPage } from './AdminStatsPage';

describe('AdminStatsPage', () => {
  it('shows the key figures, with links to where the work is done', async () => {
    vi.spyOn(adminApi, 'stats').mockResolvedValue({
      usersByRole: { LISTENER: 5, ARTIST: 2, ADMIN: 1 },
      albumsByStatus: { DRAFT: 1, PENDING_REVIEW: 3, PUBLISHED: 4, REJECTED: 0, TAKEN_DOWN: 0 },
      openReports: 2,
      playsToday: 40,
    });
    renderAdmin(<AdminStatsPage />);
    const figures = await screen.findByRole('region', { name: 'Key figures' });
    expect(within(figures).getByRole('link', { name: /Open reports\s*2/ })).toHaveAttribute(
      'href',
      '/admin/reports',
    );
    expect(within(figures).getByRole('link', { name: /Waiting for review\s*3/ })).toHaveAttribute(
      'href',
      '/admin/releases',
    );
    expect(within(figures).getByRole('link', { name: /Users\s*8/ })).toBeInTheDocument();
    expect(within(figures).getByText('Plays today').closest('a')).toBeNull();

    const roles = screen.getByRole('table', { name: 'Users by role' });
    expect(within(roles).getByRole('row', { name: 'Listeners 5' })).toBeInTheDocument();
  });
});
