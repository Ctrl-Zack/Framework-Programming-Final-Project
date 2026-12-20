import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useReturnFocus } from '@/lib/useReturnFocus';
import { cn } from '@/lib/utils';

type Props = {
  open: boolean;
  /** Called when the user closes it (Escape, the close button, a click outside). */
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** A wider dialog for larger forms. */
  wide?: boolean;
};

/**
 * The app's dialog for forms and pickers: shadcn's Dialog with a title and a close button. Radix
 * traps focus and closes on Escape; focus goes back to the control that opened it (useReturnFocus). It only reports
 * closes the user made, so a dialog that hands over to another one (Add to mixtape -> New mixtape)
 * does not close its parent.
 */
export function Modal({ open, onClose, title, children, wide = false }: Props) {
  const returnFocus = useReturnFocus();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        // No description element: the title names the dialog, the form inside explains itself.
        aria-describedby={undefined}
        {...returnFocus}
        className={cn(
          'max-h-[calc(100dvh-2rem)] overflow-y-auto',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-md',
        )}
      >
        <DialogHeader>
          <DialogTitle className="text-lg">{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
