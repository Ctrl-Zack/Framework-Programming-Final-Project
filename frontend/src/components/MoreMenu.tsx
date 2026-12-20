import { MoreHorizontal } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export type MoreItem = {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  /** Destructive (Delete): red, after a separator, last in the menu (audit F7). */
  danger?: boolean;
};

type Props = {
  /** Accessible name of the "…" button, e.g. "More actions for Static Rain". */
  label: string;
  items: MoreItem[];
  /** The small button in rows, or the large one in the action bar. */
  size?: 'sm' | 'lg';
};

/**
 * The "…" menu of a row or a page (shadcn DropdownMenu): opens from its button with a fade and
 * zoom, arrow keys move between items, Escape closes it and focus returns to the button. A dialog
 * an item opens returns focus there too. Shows nothing when there are no items.
 */
export function MoreMenu({ label, items, size = 'sm' }: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  if (items.length === 0) return null;
  // Focus the "…" button before the item runs: a dialog the item opens remembers that button and
  // returns focus there when it closes (the menu item itself is gone by then).
  const select = (item: MoreItem) => {
    trigger.current?.focus();
    item.onSelect();
  };
  return (
    // Not modal: an item may open a dialog, which must not fight the menu over focus.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          size={size === 'sm' ? 'icon' : 'icon-lg'}
          aria-label={label}
          className={size === 'sm' ? 'rounded-full' : 'size-11 rounded-full [&_svg]:size-6'}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={size === 'sm' ? 'end' : 'start'} className="w-52">
        {items.map((item) => (
          <MenuItem key={item.label} item={item} onSelect={() => select(item)} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MenuItem({ item, onSelect }: { item: MoreItem; onSelect: () => void }) {
  return (
    <>
      {item.danger && <DropdownMenuSeparator />}
      <DropdownMenuItem variant={item.danger ? 'destructive' : 'default'} onSelect={onSelect}>
        {item.icon}
        {item.label}
      </DropdownMenuItem>
    </>
  );
}
