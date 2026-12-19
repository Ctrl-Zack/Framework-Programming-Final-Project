import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { analyticsApi } from '@/api/endpoints/analytics';
import type { AnalyticsSummary } from '@/api/types';
import { AnalyticsPage } from './AnalyticsPage';

const kpi = { value: 1, previous: 1, changePct: 0 };
const summary = (usedPct: number): AnalyticsSummary => ({
  period: 'week',
  from: '2026-12-12',
  to: '2026-12-18',
  plays: kpi,
  uniqueListeners: kpi,
  newFollowers: kpi,
  newLikes: kpi,
  totals: { followers: 3, allTimePlays: 100, publishedAlbums: 2 },
  storage: { usedBytes: usedPct * 5_000_000, quotaBytes: 500_000_000, usedPct },
});

function renderPage(usedPct: number) {
  vi.spyOn(analyticsApi, 'summary').mockResolvedValue(summary(usedPct));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AnalyticsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AnalyticsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(analyticsApi, 'plays').mockResolvedValue([]);
    vi.spyOn(analyticsApi, 'followers').mockResolvedValue([]);
    vi.spyOn(analyticsApi, 'topTracks').mockResolvedValue([]);
    vi.spyOn(analyticsApi, 'statusBreakdown').mockResolvedValue({
      DRAFT: 0,
      PENDING_REVIEW: 0,
      PUBLISHED: 2,
      REJECTED: 0,
      TAKEN_DOWN: 0,
    });
    vi.spyOn(analyticsApi, 'alerts').mockResolvedValue([]);
  });

  it('shows storage on the tape counter, with a warning in words when nearly full', async () => {
    renderPage(92);
    const meter = await screen.findByRole('meter', { name: 'Storage used' });
    expect(meter).toHaveAttribute('aria-valuenow', '92');
    expect(meter).toHaveAttribute('aria-valuetext', expect.stringMatching(/^92% used, /));
    expect(screen.getByText('Almost full')).toBeInTheDocument();
  });

  it('says nothing extra while there is room', async () => {
    renderPage(12);
    await screen.findByRole('meter', { name: 'Storage used' });
    expect(screen.queryByText('Almost full')).not.toBeInTheDocument();
    expect(screen.queryByText('Filling up')).not.toBeInTheDocument();
  });

  it('shows alerts as cards with a title, severity in words and a link to act', async () => {
    vi.spyOn(analyticsApi, 'alerts').mockResolvedValue([
      { type: 'STORAGE', severity: 'critical', message: 'Storage is 92% full' },
      { type: 'REJECTED', severity: 'warning', message: 'Porch was rejected', albumId: 'al-1' },
    ]);
    renderPage(92);
    const cards = within(await screen.findByRole('region', { name: 'Alerts' })).getAllByRole(
      'listitem',
    );
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByRole('heading')).toHaveTextContent('Storage almost full');
    expect(cards[0]).toHaveTextContent('Critical');
    expect(within(cards[1]).getByRole('link', { name: 'Open release' })).toHaveAttribute(
      'href',
      '/studio/albums/al-1',
    );
  });

  it('has one period control for the whole page and shows all-time numbers in one line (F10)', async () => {
    renderPage(12);
    expect(await screen.findByRole('region', { name: 'Totals' })).toHaveTextContent(
      'All-time plays100',
    );
    // The glass segmented control is a stand-in element in tests (test/setup.ts): count those.
    const controls = document.querySelectorAll('lg-segmented');
    expect(controls).toHaveLength(1);
    expect(controls[0]).toHaveAttribute('aria-label', 'Period');
    // The default period (7 days) also sets the charts' range.
    expect(screen.getByRole('heading', { name: 'Last 7 days' })).toBeInTheDocument();
    expect(analyticsApi.summary).toHaveBeenCalledWith('week');
  });
});
