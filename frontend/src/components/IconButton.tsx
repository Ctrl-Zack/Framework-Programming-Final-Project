import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

type Props = Omit<ComponentProps<typeof Button>, 'children' | 'size' | 'variant' | 'aria-label'> & {
  /** What the button does: its accessible name and the tooltip on hover and focus. */
  label: string;
  /** The icon. */
  children: ReactNode;
};

/**
 * A small ghost button with only an icon (row actions in the studio). Its label is the
 * accessible name and also shows as a tooltip, so sighted users can see what the icon does.
 */
export function IconButton({ label, children, className, ...button }: Props) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          className={cn('rounded-full text-muted-foreground hover:text-foreground', className)}
          {...button}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
