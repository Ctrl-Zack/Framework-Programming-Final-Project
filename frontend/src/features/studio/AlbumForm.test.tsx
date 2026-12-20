import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogApi } from '@/api/endpoints/catalog';
import type { AlbumDetail } from '@/api/types';
import { AlbumForm } from './AlbumForm';

// Stands in for the artwork preview and remembers what it was asked to show.
const preview = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));
vi.mock('@/components/Artwork', () => ({
  Artwork: (props: Record<string, unknown>) => {
    preview.props = props;
    return null;
  },
}));

const album = {
  id: 'album-1',
  title: 'Side A Stories',
  type: 'ALBUM',
  genre: { id: 1, name: 'Ambient', slug: 'ambient' },
  releaseDate: '2026-01-01',
  description: null,
  coverUrl: null,
  cassette: { color: '#E4572E', style: 'CLASSIC' },
  artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
  status: 'PUBLISHED',
} as unknown as AlbumDetail;

function renderForm(props: Partial<Parameters<typeof AlbumForm>[0]> = {}) {
  const onSave = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AlbumForm album={album} saving={false} onSave={onSave} {...props} />
    </QueryClientProvider>,
  );
  return onSave;
}

describe('AlbumForm artwork', () => {
  beforeEach(() => {
    preview.props = null;
    vi.spyOn(catalogApi, 'genres').mockResolvedValue([album.genre]);
  });

  it('the preview follows the unsaved colour; Save sends only the changed fields', async () => {
    const onSave = renderForm();
    await waitFor(() =>
      expect(preview.props).toMatchObject({ color: '#E4572E', name: 'Side A Stories' }),
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Teal' }));
    expect(preview.props).toMatchObject({ color: '#1B998B' });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ cassetteColor: '#1B998B' }));
  });

  it('a new album previews "Untitled" until it has a title', async () => {
    renderForm({ album: undefined });
    await screen.findByRole('button', { name: 'Create album' });
    expect(preview.props).toMatchObject({ src: null, name: 'Untitled' });
  });

  it('has no cassette style choice; a new album is created with the default style (ADR-090)', async () => {
    const onSave = renderForm({ album: undefined });
    await screen.findByRole('button', { name: 'Create album' });
    expect(screen.queryByRole('radio', { name: /Metal/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Night Bus' } });
    fireEvent.change(screen.getByLabelText('Genre'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create album' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Night Bus', cassetteStyle: 'CLASSIC' }),
      ),
    );
  });

  it('a locked album cannot change its colour', async () => {
    renderForm({ album: { ...album, status: 'PENDING_REVIEW' } as AlbumDetail });
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Teal' })).toBeDisabled());
  });
});
