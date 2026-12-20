import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ChipGroup } from './ChipGroup';

const OPTIONS = [
  { value: 'a', label: 'Albums' },
  { value: 'b', label: 'Artists' },
];

function Harness() {
  const [value, setValue] = useState<'a' | 'b'>('a');
  return <ChipGroup label="Show" options={OPTIONS as never} value={value} onChange={setValue} />;
}

describe('ChipGroup', () => {
  it('is a named radio group; a click turns one chip on', async () => {
    render(<Harness />);
    expect(screen.getByRole('radiogroup', { name: 'Show' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Artists' }));
    expect(screen.getByRole('radio', { name: 'Artists' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Albums' })).toHaveAttribute('aria-checked', 'false');
  });

  it('clicking the chosen chip again keeps it on', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('radio', { name: 'Albums' }));
    expect(screen.getByRole('radio', { name: 'Albums' })).toHaveAttribute('aria-checked', 'true');
  });
});
