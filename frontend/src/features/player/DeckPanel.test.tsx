import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrackSummary } from '@/api/types';
import { useLiteStore } from '@/stores/lite';
import { playerStore } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { DeckPanel } from './DeckPanel';

const track = {
  id: 't1',
  title: 'Rewind Morning',
  durationSec: 72,
  artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
  album: {
    id: 'al1',
    title: 'Side A Stories',
    coverUrl: null,
    cassette: { color: '#e4572e', style: 'CLASSIC' },
  },
} as TrackSummary;

describe('DeckPanel (Lite mode)', () => {
  const stop = vi.fn();
  beforeEach(() => {
    stop.mockClear();
    useLiteStore.setState({ webgl: true, failed: false, choice: true, reducedMotion: false });
    useUiStore.setState({ deckOpen: true });
    playerStore.setState({ queue: [{ key: 'q1', track }], index: 0, status: 'playing', stop });
  });

  it('shows the 2D deck with the tape in, and Stop stops', async () => {
    const { container } = render(<DeckPanel />);
    expect(screen.getByRole('heading', { name: 'Tape deck' })).toBeInTheDocument();
    expect(screen.getByText('Rewind Morning · Pita Kaset · Side A Stories')).toBeInTheDocument();
    expect(container.querySelector('svg.w-full')).toBeInTheDocument(); // the 2D tape in the bay
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stop).toHaveBeenCalledOnce();
  });

  it('after a stop the tape is out and Stop is disabled', () => {
    playerStore.setState({ status: 'idle' });
    render(<DeckPanel />);
    expect(screen.getByText('Tape ejected. Press Play to put it back in.')).toBeInTheDocument();
    expect(screen.getByText('Empty')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled();
  });

  it('Esc closes the panel and gives focus back to the deck button', async () => {
    render(
      <>
        <button id="deck-toggle" type="button">
          Tape deck
        </button>
        <DeckPanel />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Close tape deck' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(useUiStore.getState().deckOpen).toBe(false);
    expect(screen.getByRole('button', { name: 'Tape deck' })).toHaveFocus();
  });
});
