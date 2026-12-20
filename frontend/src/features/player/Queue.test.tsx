import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrackSummary } from '@/api/types';
import { playerStore } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import { Queue } from './Queue';

const track = (id: string, title: string) =>
  ({
    id,
    title,
    durationSec: 72,
    artist: { id: 'a1', artistName: 'Pita Kaset', slug: 'pita-kaset' },
    album: { id: 'al1', title: 'Side A', coverUrl: null, cassette: { color: '#e4572e' } },
  }) as TrackSummary;

describe('Queue', () => {
  const jumpTo = vi.fn();
  const remove = vi.fn();
  beforeEach(() => {
    jumpTo.mockClear();
    remove.mockClear();
    useUiStore.setState({ queueOpen: true });
    playerStore.setState({
      queue: [track('t0', 'Rewind Morning'), track('t1', 'Bus Ride')].map((t, i) => ({
        key: `q${i}`,
        track: t,
      })),
      index: 0,
      jumpTo,
      remove,
    });
  });

  it('marks the current track, jumps to a row and removes an upcoming one', async () => {
    render(<Queue />);
    const sheet = screen.getByRole('dialog', { name: 'Queue' });
    const current = within(sheet).getByRole('button', {
      name: /^Now playing:\s?Rewind Morning,\s?Pita Kaset$/,
    });
    expect(current).toHaveAttribute('aria-current', 'true');
    // The track playing now cannot be removed.
    expect(
      within(sheet).queryByRole('button', { name: 'Remove Rewind Morning from the queue' }),
    ).not.toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: /^Bus Ride/ }));
    expect(jumpTo).toHaveBeenCalledWith('q1');
    await userEvent.click(
      within(sheet).getByRole('button', { name: 'Remove Bus Ride from the queue' }),
    );
    expect(remove).toHaveBeenCalledWith('q1');
  });

  it('the close button closes the sheet', async () => {
    render(<Queue />);
    await userEvent.click(screen.getByRole('button', { name: 'Close queue' }));
    expect(useUiStore.getState().queueOpen).toBe(false);
  });
});
