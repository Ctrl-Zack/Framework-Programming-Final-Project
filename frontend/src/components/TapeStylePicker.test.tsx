import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TapeStylePicker } from './TapeStylePicker';

describe('TapeStylePicker', () => {
  it('is a named radio group of the four styles; picking one reports it', () => {
    const onChange = vi.fn();
    render(<TapeStylePicker label="Style" value="CLASSIC" onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Style' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: /Classic/ })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: /Metal/ }));
    expect(onChange).toHaveBeenCalledWith('METAL');
  });
});
