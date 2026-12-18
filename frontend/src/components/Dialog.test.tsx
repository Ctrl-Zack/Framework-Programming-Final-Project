import { render } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

// jsdom has <dialog> but not its modal methods; these stand-ins fire `close` like a browser does.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

describe('Dialog', () => {
  it('reports a close the user makes (Escape fires close while open)', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Dialog open onClose={onClose} title="T">
        body
      </Dialog>,
    );
    container.querySelector('dialog')!.dispatchEvent(new Event('close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not report a close caused by the open prop turning false', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Dialog open onClose={onClose} title="T">
        body
      </Dialog>,
    );
    rerender(
      <Dialog open={false} onClose={onClose} title="T">
        body
      </Dialog>,
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
