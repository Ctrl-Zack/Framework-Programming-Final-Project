import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlbumSummary } from '@/api/types';
import { useLiteStore } from '@/stores/lite';
import type { ShelfViewProps } from '@/three/ShelfView';
import { TapeShelf } from './TapeShelf';

// Stands in for the 3D shelf and remembers the props of its last render.
const view = vi.hoisted(() => ({ props: null as ShelfViewProps | null }));
vi.mock('@/three/ShelfView', () => ({
  default: (props: ShelfViewProps) => {
    view.props = props;
    return null;
  },
}));

const album = (n: number): AlbumSummary => ({
  id: `album-${n}`,
  title: `Tape ${n}`,
  slug: `tape-${n}`,
  type: 'ALBUM',
  releaseDate: '2026-01-01',
  coverUrl: null,
  cassette: { color: '#e4572e', style: 'CLASSIC' },
  artist: { id: 'artist-1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
  genre: { id: 1, name: 'Ambient', slug: 'ambient' },
  trackCount: 3,
  totalDurationSec: 180,
});

function renderShelf(count: number) {
  const albums = Array.from({ length: count }, (_, i) => album(i + 1));
  const router = createMemoryRouter([
    { path: '/', element: <TapeShelf albums={albums} label="New releases" /> },
    { path: '/album/:id', element: <p>album page</p> },
  ]);
  render(<RouterProvider router={router} />);
  return router;
}
const setLite = (choice: boolean) =>
  useLiteStore.setState({ webgl: true, failed: false, choice, reducedMotion: false });

describe('TapeShelf', () => {
  beforeEach(() => (view.props = null));

  it('in full mode puts at most 12 tapes on the shelf, each with a label link in order', async () => {
    setLite(false);
    renderShelf(14);
    const list = await screen.findByRole('list', { name: 'New releases' });
    expect(view.props!.tapes.map((t) => t.id)).toEqual(
      Array.from({ length: 12 }, (_, i) => `album-${i + 1}`),
    );
    const links = within(list).getAllByRole('link');
    expect(links).toHaveLength(12);
    expect(links[0]).toHaveAttribute('href', '/album/album-1');
    expect(links[11]).toHaveTextContent('Tape 12');
  });

  it('focusing a label pulls its tape out; leaving it puts the tape back', async () => {
    setLite(false);
    renderShelf(3);
    await screen.findByRole('list', { name: 'New releases' });
    const second = screen.getByRole('link', { name: /Tape 2/ });
    act(() => second.focus());
    expect(view.props!.active).toBe(1);
    act(() => second.blur());
    expect(view.props!.active).toBeNull();
    fireEvent.mouseEnter(second);
    expect(view.props!.active).toBe(1);
  });

  it('a click on a 3D tape opens its album', async () => {
    setLite(false);
    const router = renderShelf(3);
    await screen.findByRole('list', { name: 'New releases' });
    // Async act: the router's navigation updates React after a microtask.
    await act(async () => view.props!.onOpen(2));
    expect(await screen.findByText('album page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/album/album-3');
  });

  it('in Lite mode shows the card grid and no shelf', async () => {
    setLite(true);
    renderShelf(3);
    expect(await screen.findAllByRole('link')).toHaveLength(3);
    await new Promise((resolve) => setTimeout(resolve, 50)); // let a lazy import settle
    expect(view.props).toBeNull();
    expect(screen.queryByRole('list', { name: 'New releases' })).not.toBeInTheDocument();
  });

  describe('on a phone', () => {
    // jsdom has no matchMedia: report a narrow screen for every query.
    beforeEach(() =>
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    afterEach(() => vi.unstubAllGlobals());

    it('shows the card grid even in full mode (the rail labels would be too small)', async () => {
      setLite(false);
      renderShelf(3);
      expect(await screen.findAllByRole('link')).toHaveLength(3);
      await new Promise((resolve) => setTimeout(resolve, 50)); // let a lazy import settle
      expect(view.props).toBeNull();
    });
  });
});
