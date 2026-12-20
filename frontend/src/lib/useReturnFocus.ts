import { useRef } from 'react';

/**
 * Focus goes back to where it was when a dialog closes. Radix returns focus to the dialog's own
 * trigger, but Ritmo's dialogs are opened from state (a menu item, a row button) and have none, so
 * focus would drop to the page. Pass the handlers to the dialog's content element.
 */
export function useReturnFocus() {
  const returnTo = useRef<HTMLElement | null>(null);
  return {
    // Runs before the dialog moves focus inside, so this is still the control that opened it.
    onOpenAutoFocus: () => {
      returnTo.current = document.activeElement as HTMLElement | null;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      returnTo.current?.focus();
    },
  };
}
