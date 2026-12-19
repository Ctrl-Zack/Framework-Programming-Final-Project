import { X } from 'lucide-react';
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { PANEL_OPTICS } from '@/components/glass/optics';
import { useSurface } from '@/components/glass/useSurface';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** A wider dialog for larger forms. */
  wide?: boolean;
};

// A darker tint than the controls: forms on the dialog must stay AA over any background.
const TINT = { '--lg-tint': 'rgb(24 27 34 / 0.82)' } as CSSProperties;

/**
 * A modal built on the native <dialog> element: the browser handles focus trapping, the Escape
 * key and the backdrop, so it is accessible without extra code. Its body is liquid glass
 * (ADR-075), added only while it is open, when it has a size to measure.
 */
export function Dialog({ open, onClose, title, children, wide = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId(); // unique, as a page can hold several dialogs
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  useSurface(ref, { radius: 24, bleed: 8, optics: PANEL_OPTICS, active: open });

  return (
    <dialog
      ref={ref}
      // The close event also fires when `open` turns false and the effect closes the dialog; only a
      // close the user made (Escape) should be reported, or a dialog that hands over to another one
      // (Add to mixtape -> New mixtape) would also close its parent.
      onClose={() => open && onClose()}
      aria-labelledby={titleId}
      style={TINT}
      // isolate: the glass span stays behind the content; backdrop: the page dimmed to 40%.
      className={`isolate m-auto w-full ${wide ? 'max-w-3xl' : 'max-w-md'} rounded-3xl bg-transparent p-6 text-paper backdrop:bg-ink/40`}
    >
      <div className="relative z-[1] mb-4 flex items-center justify-between">
        <h2 id={titleId} className="text-xl">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid size-11 place-items-center rounded-full hover:bg-paper/8"
        >
          <X size={18} />
        </button>
      </div>
      <div className="relative z-[1]">{open && children}</div>
    </dialog>
  );
}
