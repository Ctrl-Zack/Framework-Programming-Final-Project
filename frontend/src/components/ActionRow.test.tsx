import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionRow } from './ActionRow';
import { Hero } from './Hero';

describe('ActionRow', () => {
  it('has one big Play named after the list, and the rest in "more" with Delete last', async () => {
    const onPlay = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <ActionRow
        name="Night Drive"
        onPlay={onPlay}
        more={[
          { label: 'Edit details', icon: null, onSelect: onEdit },
          { label: 'Delete', icon: null, onSelect: onDelete, danger: true },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Play Night Drive' }));
    expect(onPlay).toHaveBeenCalledOnce();

    const menu = screen.getByLabelText('More actions for Night Drive');
    await userEvent.click(menu);
    const items = within(menu.closest('details')!).getAllByRole('button');
    expect(items.map((b) => b.textContent?.trim())).toEqual(['Edit details', 'Delete']);
    await userEvent.click(items[1]!);
    expect(onDelete).toHaveBeenCalledOnce();
    expect(menu.closest('details')).not.toHaveAttribute('open');
    expect(menu).toHaveFocus();
  });

  it('shows Pause while the list plays, is disabled with nothing to play, and has no empty menu', () => {
    const { rerender } = render(<ActionRow name="Side A" onPlay={() => {}} playing />);
    expect(screen.getByRole('button', { name: 'Pause Side A' })).toBeInTheDocument();
    rerender(<ActionRow name="Side A" onPlay={() => {}} playDisabled />);
    expect(screen.getByRole('button', { name: 'Play Side A' })).toBeDisabled();
    expect(screen.queryByLabelText('More actions for Side A')).not.toBeInTheDocument();
  });
});

describe('Hero', () => {
  it('shows the title as the page heading and each fact as its own list item', () => {
    render(<Hero title="Chrome Weather" kicker="Album, Electronic" meta={['2026', '5 tracks']} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Chrome Weather' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '2026',
      '5 tracks',
    ]);
  });

  it('shows its children instead of the title block (the in-place edit form)', () => {
    render(
      <Hero title="Hidden">
        <p>Edit form</p>
      </Hero>,
    );
    expect(screen.getByText('Edit form')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Hidden' })).not.toBeInTheDocument();
  });
});
