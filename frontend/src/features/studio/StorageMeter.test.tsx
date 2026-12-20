import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StorageMeter } from './StorageMeter';

const MB = 1024 * 1024;

describe('StorageMeter', () => {
  it('is a meter with the percent and the amount in words', () => {
    render(<StorageMeter used={120 * MB} quota={500 * MB} pct={24.4} />);
    const meter = screen.getByRole('meter', { name: 'Storage used' });
    expect(meter).toHaveAttribute('aria-valuenow', '24');
    expect(meter).toHaveAttribute('aria-valuetext', expect.stringMatching(/^24% used, .+ of .+/));
    expect(screen.getByText('24%')).toBeInTheDocument();
  });

  it('clamps the shown value to 0-100', () => {
    const { rerender } = render(<StorageMeter used={0} quota={MB} pct={-3} />);
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '0');
    rerender(<StorageMeter used={2 * MB} quota={MB} pct={130} />);
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
  });

  it('warns in words from 80% and says almost full from 90%', () => {
    const { rerender } = render(<StorageMeter used={0} quota={MB} pct={79} />);
    expect(screen.queryByText('Filling up')).not.toBeInTheDocument();
    rerender(<StorageMeter used={0} quota={MB} pct={85} />);
    expect(screen.getByText('Filling up')).toBeInTheDocument();
    rerender(<StorageMeter used={0} quota={MB} pct={95} />);
    expect(screen.getByText('Almost full')).toBeInTheDocument();
  });
});
