import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUiStore } from '@/stores/ui';
import { FilePicker } from './FilePicker';

describe('FilePicker', () => {
  const onFile = vi.fn();
  beforeEach(() => {
    onFile.mockReset();
    useUiStore.setState({ toasts: [] });
  });

  const choose = (file: File) => {
    const { container } = render(
      <FilePicker label="Upload" accept={['image/png']} maxBytes={10} onFile={onFile} />,
    );
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  };

  it('passes a valid file on', () => {
    const file = new File(['12345'], 'a.png', { type: 'image/png' });
    choose(file);
    expect(onFile).toHaveBeenCalledWith(file);
    expect(screen.getByRole('button', { name: 'Upload' })).toBeTruthy();
  });

  it('refuses a wrong type with a toast and no upload', () => {
    choose(new File(['x'], 'a.gif', { type: 'image/gif' }));
    expect(onFile).not.toHaveBeenCalled();
    expect(useUiStore.getState().toasts[0]?.message).toMatch(/not supported/);
  });
});
