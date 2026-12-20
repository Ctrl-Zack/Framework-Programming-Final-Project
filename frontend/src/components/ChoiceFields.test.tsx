import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CheckboxField, RadioChoices } from './ChoiceFields';

describe('RadioChoices', () => {
  it('names the radio group from its legend, shows errors, and calls onChange', async () => {
    const onChange = vi.fn();
    render(
      <RadioChoices
        legend="Outcome"
        value="DISMISSED"
        onChange={onChange}
        error="Pick an outcome"
        options={[
          { value: 'DISMISSED', label: 'Dismissed' },
          { value: 'ACTION_TAKEN', label: 'Action taken' },
        ]}
      />,
    );

    expect(screen.getByRole('radiogroup', { name: 'Outcome' })).toBeInTheDocument();
    expect(screen.getByText('Pick an outcome')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Action taken' }));
    expect(onChange).toHaveBeenCalledWith('ACTION_TAKEN');
  });
});

describe('CheckboxField', () => {
  it('toggles its checked state through onChange', async () => {
    const onChange = vi.fn();
    render(<CheckboxField label="Explicit" checked={false} onChange={onChange} />);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Explicit' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
