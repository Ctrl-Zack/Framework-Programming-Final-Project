import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TapeCounter } from './TapeCounter';

/** The digit each window shows: its strip is moved up by digit x 1.4em. */
const shownDigits = (meter: HTMLElement) =>
  [...meter.children].map((w) => {
    const strip = w.firstElementChild as HTMLElement;
    return (
      Math.round(-Number.parseFloat(strip.style.transform.replace('translateY(', '')) / 1.4) + 0
    ); // -0 -> 0
  });

describe('TapeCounter', () => {
  it('shows three digits and is a meter for assistive technology', () => {
    render(
      <TapeCounter value={42.4} label="Storage used" valueText="42% used, 120 MB of 500 MB" />,
    );
    const meter = screen.getByRole('meter', { name: 'Storage used' });
    expect(meter).toHaveAttribute('aria-valuenow', '42');
    expect(meter).toHaveAttribute('aria-valuetext', '42% used, 120 MB of 500 MB');
    expect(shownDigits(meter)).toEqual([0, 4, 2]);
  });

  it('clamps to 000-999', () => {
    const { rerender } = render(<TapeCounter value={-3} label="c" valueText="" />);
    expect(shownDigits(screen.getByRole('meter'))).toEqual([0, 0, 0]);
    rerender(<TapeCounter value={1200} label="c" valueText="" />);
    expect(shownDigits(screen.getByRole('meter'))).toEqual([9, 9, 9]);
  });
});
