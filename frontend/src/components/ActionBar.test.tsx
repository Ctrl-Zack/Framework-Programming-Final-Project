import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionBar } from './ActionBar';
import { PageHeader } from './PageHeader';

describe('ActionBar', () => {
  it('has one big Play named after the list, and the rest in "more" with Delete last', async () => {
    const onPlay = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <ActionBar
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

    const button = screen.getByRole('button', { name: 'More actions for Night Drive' });
    await userEvent.click(button);
    const items = screen.getAllByRole('menuitem');
    expect(items.map((b) => b.textContent?.trim())).toEqual(['Edit details', 'Delete']);
    await userEvent.click(items[1]!);
    expect(onDelete).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('shows Pause while the list plays, is disabled with nothing to play, and has no empty menu', () => {
    const { rerender } = render(<ActionBar name="Side A" onPlay={() => {}} playing />);
    expect(screen.getByRole('button', { name: 'Pause Side A' })).toBeInTheDocument();
    rerender(<ActionBar name="Side A" onPlay={() => {}} playDisabled />);
    expect(screen.getByRole('button', { name: 'Play Side A' })).toBeDisabled();
    expect(screen.queryByLabelText('More actions for Side A')).not.toBeInTheDocument();
  });
});

describe('PageHeader', () => {
  it('shows the title as the page heading and each fact as its own list item', () => {
    render(
      <PageHeader title="Chrome Weather" kicker="Album, Electronic" meta={['2026', '5 tracks']} />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Chrome Weather' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '2026',
      '5 tracks',
    ]);
  });

  it('shows its children instead of the title block (the in-place edit form)', () => {
    render(
      <PageHeader title="Hidden">
        <p>Edit form</p>
      </PageHeader>,
    );
    expect(screen.getByText('Edit form')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Hidden' })).not.toBeInTheDocument();
  });
});
