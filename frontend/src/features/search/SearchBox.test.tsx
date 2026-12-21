import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, useLocation } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { browseApi } from '@/api/endpoints/browse';
import type { SearchSuggestion } from '@/api/types';
import { SearchBox } from './SearchBox';

const suggestion = (
  kind: SearchSuggestion['kind'],
  name: string,
  targetId: string,
): SearchSuggestion => ({
  kind,
  id: `${kind}-${name}`,
  name,
  subtitle: kind === 'artist' ? null : 'Alpha Waves',
  imageUrl: null,
  targetId,
  score: 0.5,
});

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function renderBox() {
  const router = createMemoryRouter([
    {
      path: '*',
      element: (
        <>
          <SearchBox />
          <Where />
        </>
      ),
    },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('SearchBox', () => {
  let suggest: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.restoreAllMocks();
    suggest = vi
      .spyOn(browseApi, 'suggest')
      .mockResolvedValue([
        suggestion('album', 'Morning Pop', 'album-1'),
        suggestion('artist', 'Alpha Waves', 'alpha'),
      ]);
  });

  it('shows the closest names after two characters and opens one by click', async () => {
    renderBox();
    const box = screen.getByRole('combobox', { name: /search tracks/i });
    await userEvent.type(box, 'm');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.type(box, 'roning');
    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveAccessibleName('Morning Pop Album · Alpha Waves');
    expect(options[1]).toHaveAccessibleName('Alpha Waves Artist');
    expect(suggest).toHaveBeenLastCalledWith('mroning');
    expect(box).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(screen.getByRole('option', { name: 'Alpha Waves Artist' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/artist/alpha');
    expect(box).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('moves through the list with the arrow keys and opens the highlighted name with Enter', async () => {
    renderBox();
    const box = screen.getByRole('combobox', { name: /search tracks/i });
    await userEvent.type(box, 'morn');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    // Wraps around to the first row.
    const first = screen.getAllByRole('option')[0]!;
    expect(first).toHaveAttribute('aria-selected', 'true');
    expect(box).toHaveAttribute('aria-activedescendant', first.id);
    await userEvent.keyboard('{Enter}');
    expect(screen.getByTestId('where')).toHaveTextContent('/album/album-1');
  });

  it('keeps the highlight on the same name when a newer list arrives', async () => {
    renderBox();
    const box = screen.getByRole('combobox', { name: /search tracks/i });
    await userEvent.type(box, 'morn');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}'); // Alpha Waves
    suggest.mockResolvedValue([
      suggestion('track', 'Morning Light', 'album-1'),
      suggestion('artist', 'Alpha Waves', 'alpha'),
      suggestion('album', 'Morning Pop', 'album-1'),
    ]);
    await userEvent.type(box, 'i');
    await screen.findByRole('option', { name: 'Morning Light Track · Alpha Waves' });
    // Typing clears the highlight, so Enter searches instead of opening a stale row.
    expect(box).not.toHaveAttribute('aria-activedescendant');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Alpha Waves Artist' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('Escape closes the list; Enter without a highlighted row opens the search page', async () => {
    renderBox();
    const box = screen.getByRole('combobox', { name: /search tracks/i });
    await userEvent.type(box, 'morn');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(box).toHaveValue('morn');
    await userEvent.keyboard('{Enter}');
    expect(screen.getByTestId('where')).toHaveTextContent('/search?q=morn');
  });
});
