import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LikeButton } from './LikeButton';
import { PlayButton } from './PlayButton';

describe('LikeButton', () => {
  it('names the track and reports its state; a click toggles', async () => {
    const onToggle = vi.fn();
    const { rerender } = render(<LikeButton title="Rain Loop" liked={false} onToggle={onToggle} />);
    const button = screen.getByRole('button', { name: 'Like Rain Loop' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    expect(onToggle).toHaveBeenCalledOnce();
    rerender(<LikeButton title="Rain Loop" liked onToggle={onToggle} />);
    expect(screen.getByRole('button', { name: 'Unlike Rain Loop' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

describe('PlayButton', () => {
  it('keeps the label the caller gives and swaps its icon with the state', () => {
    const { container, rerender } = render(<PlayButton playing={false} aria-label="Play" />);
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(container.querySelector('.lucide-play')).toBeInTheDocument();
    rerender(<PlayButton playing aria-label="Pause" />);
    expect(container.querySelector('.lucide-pause')).toBeInTheDocument();
  });
});
