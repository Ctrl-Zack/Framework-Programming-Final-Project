import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogApi } from '@/api/endpoints/catalog';
import type { AlbumDetail } from '@/api/types';
import { AlbumForm } from './AlbumForm';

// Stands in for the (3D) tape and remembers what it was asked to show.
const tape = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));
vi.mock('@/components/Tape', () => ({
  Tape: (props: Record<string, unknown>) => {
    tape.props = props;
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

describe('AlbumForm cassette designer', () => {
  beforeEach(() => {
    tape.props = null;
    vi.spyOn(catalogApi, 'genres').mockResolvedValue([album.genre]);
  });

  it('the tape follows unsaved colour and style; Save sends only those fields', async () => {
    const onSave = renderForm();
    await waitFor(() => expect(tape.props).toMatchObject({ color: '#E4572E', style: 'CLASSIC' }));
    expect(tape.props).toMatchObject({ title: 'Side A Stories', artistName: 'Pita Kaset' });
    fireEvent.click(screen.getByRole('radio', { name: /Metal/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Teal' }));
    expect(tape.props).toMatchObject({ color: '#1B998B', style: 'METAL' });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({ cassetteColor: '#1B998B', cassetteStyle: 'METAL' }),
    );
  });

  it('in a dialog shows the 2D tape (a 3D one cannot draw there)', async () => {
    renderForm({ album: undefined, inDialog: true });
    await screen.findByRole('button', { name: 'Create album' });
    expect(tape.props).toBeNull();
  });

  it('a locked album cannot change its cassette', async () => {
    renderForm({ album: { ...album, status: 'PENDING_REVIEW' } as AlbumDetail });
    await waitFor(() => expect(screen.getByRole('radio', { name: /Metal/ })).toBeDisabled());
    expect(screen.getByRole('radio', { name: 'Teal' })).toBeDisabled();
  });
});
