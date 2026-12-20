import type { ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useReturnFocus } from '@/lib/useReturnFocus';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** What happens, and that it cannot be undone. */
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  /** The request is running: the confirm button is busy, and the dialog stays open. */
  pending?: boolean;
  /** Shown above the buttons, for example a failed request (FormAlert). */
  error?: ReactNode;
  /** `default` for a confirm that undoes nothing (Unsuspend); destructive otherwise. */
  tone?: 'destructive' | 'default';
};

/**
 * "Are you sure?" before an action that is hard to undo (SHADCN_PLAN 6): shadcn's AlertDialog, so it does not
 * close on a click outside; Cancel has the focus first. The caller closes it when the request
 * succeeds.
 */
export function ConfirmDialog({
  open,
  onClose,
  title,
  children,
  confirmLabel,
  onConfirm,
  pending = false,
  error,
  tone = 'destructive',
}: Props) {
  const returnFocus = useReturnFocus();
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <AlertDialogContent {...returnFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{children}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          {/* A plain Button, not AlertDialogAction: that one would close before the request ends. */}
          <Button variant={tone} loading={pending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
