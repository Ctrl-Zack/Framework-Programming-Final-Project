import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** A wider dialog for larger forms. */
  wide?: boolean;
};

/**
 * A modal built on the native <dialog> element: the browser handles focus trapping, the Escape
 * key and the backdrop, so it is accessible without extra code.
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

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className={`m-auto w-full ${wide ? 'max-w-3xl' : 'max-w-md'} rounded-xl border border-shelf-line bg-shelf p-6 text-paper backdrop:bg-black/60`}
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 id={titleId} className="text-xl">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-md p-1 hover:bg-ink"
        >
          <X size={18} />
        </button>
      </div>
      {open && children}
    </dialog>
  );
}
