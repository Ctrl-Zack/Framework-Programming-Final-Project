import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@/lib/toast';
import { FilePicker } from './FilePicker';

// Toasts go through one function (lib/toast.ts); the tests check what it was asked to show.
vi.mock('@/lib/toast', () => ({ toast: vi.fn() }));

describe('FilePicker', () => {
  const onFiles = vi.fn();
  beforeEach(() => {
    onFiles.mockReset();
    vi.mocked(toast).mockClear();
  });

  const choose = (file: File) => {
    const { container } = render(
      <FilePicker label="Upload" accept={['image/png']} maxBytes={10} onFiles={onFiles} />,
    );
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  };

  it('passes a valid file on', () => {
    const file = new File(['12345'], 'a.png', { type: 'image/png' });
    choose(file);
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(screen.getByRole('button', { name: 'Upload' })).toBeTruthy();
  });

  it('refuses a wrong type with a toast and no upload', () => {
    choose(new File(['x'], 'a.gif', { type: 'image/gif' }));
    expect(onFiles).not.toHaveBeenCalled();
    expect(vi.mocked(toast).mock.calls[0]?.[0]).toMatch(/not supported/);
  });

  it('can draw its own trigger, which opens the file dialog', () => {
    const { container } = render(
      <FilePicker
        accept={['image/png']}
        maxBytes={10}
        onFiles={onFiles}
        renderTrigger={(open) => (
          <button type="button" onClick={open}>
            Replace
          </button>
        )}
      />,
    );
    const input = container.querySelector<HTMLInputElement>('input[type=file]')!;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(click).toHaveBeenCalled();
  });
});
