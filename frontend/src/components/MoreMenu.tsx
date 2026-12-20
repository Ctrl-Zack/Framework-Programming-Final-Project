import { MoreHorizontal } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type MoreItem = {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  /** Destructive (Delete): red text, and a line above it so it stands apart (audit F7). */
  danger?: boolean;
};

type Props = {
  /** Accessible name of the "…" button, e.g. "More actions for Static Rain". */
  label: string;
  items: MoreItem[];
  /** The round "…" button's size: the small one in rows, the large one in action rows. */
  size?: 'sm' | 'lg';
};

/**
 * A "more" menu built on <details>, so it opens with keyboard and mouse without extra code.
 * Shows nothing when there are no items.
 */
export function MoreMenu({ label, items, size = 'sm' }: Props) {
  if (items.length === 0) return null;
  // Closing hides the item that had focus, so hand focus back to the menu button. A dialog the
  // item opens then returns focus there too when it closes.
  const close = (e: MouseEvent) => {
    const details = e.currentTarget.closest('details');
    details?.removeAttribute('open');
    details?.querySelector('summary')?.focus();
  };
  return (
    <details className="relative">
      <summary
        aria-label={label}
        className={cn(
          'grid cursor-pointer list-none place-items-center rounded-full hover:bg-paper/8',
          size === 'sm' ? 'p-2' : 'size-11 border border-paper/15',
        )}
      >
        <MoreHorizontal size={size === 'sm' ? 16 : 20} />
      </summary>
      {/* Rows keep the button at the right edge, so their menu opens to the left; the action
          row's button is at the left, so its menu opens to the right (the panel clips overflow). */}
      <div
        className={cn(
          'absolute z-20 mt-1 w-48 glass-float rounded-2xl p-1 text-sm text-paper',
          size === 'sm' ? 'right-0' : 'left-0',
        )}
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            className={cn(
              'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-paper/8',
              item.danger && 'mt-1 border-t border-paper/10 text-danger',
            )}
            onClick={(e) => {
              close(e);
              item.onSelect();
            }}
          >
            {item.icon} {item.label}
          </button>
        ))}
      </div>
    </details>
  );
}
