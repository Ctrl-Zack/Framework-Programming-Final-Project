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
  danger?: boolean;
};

type Props = {
  label: string;
  items: MoreItem[];
  size?: 'sm' | 'lg';
};

export function MoreMenu({ label, items, size = 'sm' }: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  if (items.length === 0) return null;
  const select = (item: MoreItem) => {
    trigger.current?.focus();
    item.onSelect();
  };
  return (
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
