import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TapeColorPicker } from './TapeColorPicker';

describe('TapeColorPicker', () => {
  it('is a named radio group with the current preset checked', () => {
    render(<TapeColorPicker label="Tape colour" value="#2e86ab" onChange={() => {}} />);
    expect(screen.getByRole('group', { name: 'Tape colour' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Blue' })).toBeChecked();
    expect(screen.getAllByRole('radio')).toHaveLength(8);
  });

  it('picking a swatch or a custom colour reports it', () => {
    const onChange = vi.fn();
    render(<TapeColorPicker label="Tape colour" value="#2E86AB" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Red' }));
    expect(onChange).toHaveBeenLastCalledWith('#E4572E');
    fireEvent.input(screen.getByLabelText('Custom colour'), { target: { value: '#12ab34' } });
    expect(onChange).toHaveBeenLastCalledWith('#12AB34');
  });

  it('a custom colour checks no preset and shows an error when given', () => {
    render(
      <TapeColorPicker label="Tape colour" value="#123456" onChange={() => {}} error="Pick one" />,
    );
    expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
    expect(screen.getByText('Pick one')).toBeInTheDocument();
  });
});
