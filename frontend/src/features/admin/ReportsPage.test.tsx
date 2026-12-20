import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi } from '@/api/endpoints/admin';
import type { Report } from '@/api/types';
import { toast } from '@/lib/toast';
import { onePage, renderAdmin } from './testUtils';
import { ReportsPage } from './ReportsPage';

vi.mock('@/lib/toast', () => ({ toast: vi.fn() }));

const reporter = { id: 'u-1', username: 'listener', displayName: 'Listener', avatarUrl: null };
const report: Report = {
  id: 'r-1',
  targetType: 'ALBUM',
  targetId: 'al-1',
  reason: 'SPAM',
  details: 'Same track ten times',
  status: 'OPEN',
  reporter,
  resolver: null,
  resolutionNote: null,
  createdAt: '2026-12-18T10:00:00.000Z',
  resolvedAt: null,
};

describe('ReportsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(toast).mockClear();
    vi.spyOn(adminApi, 'reports').mockResolvedValue(onePage([report]));
  });

  it('shows a report with its reason, target link and details', async () => {
    renderAdmin(<ReportsPage />);
    expect(await screen.findByRole('link', { name: 'Open album' })).toHaveAttribute(
      'href',
      '/album/al-1',
    );
    expect(screen.getByText('Spam', { selector: '[data-slot=badge]' })).toBeInTheDocument();
    expect(screen.getByText('Same track ten times')).toBeInTheDocument();
    expect(adminApi.reports).toHaveBeenCalledWith({ status: 'OPEN', reason: undefined }, 1);
  });

  it('resolves a report with an outcome and a note', async () => {
    const resolve = vi
      .spyOn(adminApi, 'resolve')
      .mockResolvedValue({ ...report, status: 'ACTION_TAKEN' });
    renderAdmin(<ReportsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Resolve' }));

    const dialog = screen.getByRole('dialog', { name: 'Resolve report' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /Action taken/ }));
    await userEvent.type(within(dialog).getByLabelText('Note (optional)'), 'Album taken down');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Resolve' }));

    expect(resolve).toHaveBeenCalledWith('r-1', 'ACTION_TAKEN', 'Album taken down');
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Report closed: action taken'));
  });

  it('filters by reason at once', async () => {
    renderAdmin(<ReportsPage />);
    await screen.findByRole('link', { name: 'Open album' });
    await userEvent.selectOptions(screen.getByLabelText('Reason'), 'COPYRIGHT');
    await vi.waitFor(() =>
      expect(adminApi.reports).toHaveBeenLastCalledWith({ status: 'OPEN', reason: 'COPYRIGHT' }, 1),
    );
  });

  it('says so when nothing matches', async () => {
    vi.mocked(adminApi.reports).mockResolvedValue(onePage<Report>([]));
    renderAdmin(<ReportsPage />);
    expect(await screen.findByText('No reports here')).toBeInTheDocument();
  });
});
