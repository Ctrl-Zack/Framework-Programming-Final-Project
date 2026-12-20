import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';
import { MoreMenu } from './MoreMenu';

/** A "…" menu whose item opens a dialog, as on a track row (Add to mixtape…). */
function MenuWithDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <MoreMenu
        label="More actions for Rain Loop"
        items={[{ label: 'Add to mixtape…', icon: null, onSelect: () => setOpen(true) }]}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Add to mixtape">
        <button type="button">New mixtape</button>
      </Modal>
    </>
  );
}

describe('Modal', () => {
  it('is a dialog named by its title; Escape and the close button report a close', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="New mixtape">
        body
      </Modal>,
    );
    expect(screen.getByRole('dialog', { name: 'New mixtape' })).toHaveTextContent('body');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('opened from a menu item, it gives focus back to the menu button when it closes', async () => {
    render(<MenuWithDialog />);
    const menuButton = screen.getByRole('button', { name: 'More actions for Rain Loop' });
    await userEvent.click(menuButton);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Add to mixtape…' }));
    expect(screen.getByRole('dialog', { name: 'Add to mixtape' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(menuButton).toHaveFocus();
  });

  it('does not report a close caused by the open prop turning false', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open onClose={onClose} title="T">
        body
      </Modal>,
    );
    rerender(
      <Modal open={false} onClose={onClose} title="T">
        body
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('ConfirmDialog', () => {
  it('asks first: Cancel closes, the confirm button runs the action', async () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        onClose={onClose}
        title="Delete mixtape"
        confirmLabel="Delete"
        onConfirm={onConfirm}
      >
        This cannot be undone.
      </ConfirmDialog>,
    );
    const dialog = screen.getByRole('alertdialog', { name: 'Delete mixtape' });
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('while the request runs, it cannot be cancelled and the button is busy', () => {
    render(
      <ConfirmDialog
        open
        onClose={() => {}}
        title="T"
        confirmLabel="Delete"
        onConfirm={() => {}}
        pending
      >
        x
      </ConfirmDialog>,
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-busy', 'true');
  });
});
