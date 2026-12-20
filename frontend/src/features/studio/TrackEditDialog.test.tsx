import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogApi } from '@/api/endpoints/catalog';
import { studioApi } from '@/api/endpoints/studio';
import type { TrackDetail } from '@/api/types';
import { TrackEditDialog } from './TrackEditDialog';

const trackDetail: TrackDetail = {
  id: 't1',
  code: 'RTM-2026-000001',
  title: 'Rewind Morning',
  trackNumber: 1,
  durationSec: 40,
  explicit: false,
  playCount: 0,
  lyricsMode: 'NONE',
  featuredArtists: [],
  artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
  album: {
    id: 'al1',
    title: 'Side A Stories',
    coverUrl: null,
    cassette: { color: '#E4572E', style: 'CLASSIC' },
    releaseDate: '2024-03-15',
  },
  lyrics: 'Plain verse',
  syncedLyrics: null,
};

function renderDialog(onSaved = vi.fn()) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TrackEditDialog trackId="t1" ownArtistId="a1" onClose={vi.fn()} onSaved={onSaved} />
    </QueryClientProvider>,
  );
  return onSaved;
}

describe('TrackEditDialog lyrics editor', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(catalogApi, 'track').mockResolvedValue(trackDetail);
  });

  it('imports an .lrc file, validates live, and sends syncedLyricsLrc on save', async () => {
    const update = vi.spyOn(studioApi, 'updateTrack').mockResolvedValue({
      ...trackDetail,
      lyricsMode: 'SYNCED',
      syncedLyrics: [
        { timeMs: 2000, text: 'First line' },
        { timeMs: 12000, text: 'Second line' },
      ],
    });
    const onSaved = renderDialog();

    const dialog = await screen.findByRole('dialog', { name: 'Edit track' });
    await userEvent.click(await within(dialog).findByRole('tab', { name: 'Synced (LRC)' }));

    const lrcText = '[00:02.00] First line\n[00:12.00] Second line';
    const file = new File([lrcText], 'rewind.lrc', { type: 'text/plain' });
    if (!file.text) {
      Object.defineProperty(file, 'text', { value: async () => lrcText });
    }
    const fileInput = within(dialog).getByLabelText('Import .lrc file');
    await userEvent.upload(fileInput, file);

    expect(await within(dialog).findByText(/2 synced lines ready/)).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save track' }));
    await vi.waitFor(() =>
      expect(update).toHaveBeenCalledWith('t1', {
        title: 'Rewind Morning',
        explicit: false,
        lyrics: 'Plain verse',
        syncedLyricsLrc: lrcText,
        featuredArtistIds: [],
      }),
    );
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it('shows a live validation error when an LRC timestamp exceeds track duration', async () => {
    renderDialog();
    const dialog = await screen.findByRole('dialog', { name: 'Edit track' });
    await userEvent.click(await within(dialog).findByRole('tab', { name: 'Synced (LRC)' }));

    const box = within(dialog).getByLabelText('Synced lyrics (LRC)');
    await userEvent.type(box, '[[00:55.00] Too late');
    expect(await within(dialog).findByText(/exceeds track duration \(40s\)/)).toBeInTheDocument();
  });
});
