import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi } from '@/api/endpoints/admin';
import { catalogApi } from '@/api/endpoints/catalog';
import type { AlbumDetail, AlbumSummary } from '@/api/types';
import { toast } from '@/lib/toast';
import { onePage, renderAdmin } from './testUtils';
import { ReviewQueuePage } from './ReviewQueuePage';

vi.mock('@/lib/toast', () => ({ toast: vi.fn() }));

const album = {
  id: 'al-1',
  title: 'Porch Songs',
  type: 'EP',
  releaseDate: '2026-12-01',
  coverUrl: null,
  cassette: { color: '#1b998b', style: 'CLASSIC' },
  artist: { id: 'a-1', artistName: 'Demo Artist', slug: 'demo-artist' },
  genre: { id: 1, name: 'Folk', slug: 'folk' },
  trackCount: 3,
  status: 'PENDING_REVIEW',
} as AlbumSummary;

describe('ReviewQueuePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(toast).mockClear();
    vi.spyOn(adminApi, 'releases').mockResolvedValue(onePage([album]));
    vi.spyOn(catalogApi, 'genres').mockResolvedValue([{ id: 1, name: 'Folk', slug: 'folk' }]);
  });

  it('approves a release and says when it goes live', async () => {
    const approve = vi
      .spyOn(adminApi, 'approve')
      .mockResolvedValue({ ...album, publishedAt: null } as AlbumDetail);
    renderAdmin(<ReviewQueuePage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    expect(approve).toHaveBeenCalledWith('al-1');
    await vi.waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.stringMatching(/^Approved: Porch Songs goes live on/),
      ),
    );
  });

  it('rejects only with a reason of at least 10 characters', async () => {
    const reject = vi
      .spyOn(adminApi, 'reject')
      .mockResolvedValue({ ...album, status: 'REJECTED' } as AlbumDetail);
    renderAdmin(<ReviewQueuePage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }));

    const dialog = screen.getByRole('dialog', { name: 'Reject release' });
    const reason = within(dialog).getByLabelText('Reason');
    await userEvent.type(reason, 'Too short');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(await within(dialog).findByText(/At least 10 characters/)).toBeInTheDocument();
    expect(reason).toHaveAttribute('aria-invalid', 'true');
    expect(reject).not.toHaveBeenCalled();

    await userEvent.type(reason, ', the mix clips');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(reject).toHaveBeenCalledWith('al-1', 'Too short, the mix clips');
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Rejected: Porch Songs'));
  });

  it('offers Take down for published releases', async () => {
    vi.mocked(adminApi.releases).mockResolvedValue(onePage([{ ...album, status: 'PUBLISHED' }]));
    renderAdmin(<ReviewQueuePage />, '/?status=PUBLISHED');
    expect(await screen.findByRole('button', { name: 'Take down' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(adminApi.releases).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PUBLISHED' }),
      1,
    );
  });

  it('says so when no releases match', async () => {
    vi.mocked(adminApi.releases).mockResolvedValue(onePage<AlbumSummary>([]));
    renderAdmin(<ReviewQueuePage />);
    expect(await screen.findByText('Nothing here')).toBeInTheDocument();
  });
});
