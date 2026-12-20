import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

type Props = Omit<ComponentProps<typeof Button>, 'children' | 'size' | 'variant' | 'aria-label'> & {
  label: string;
  children: ReactNode;
};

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
