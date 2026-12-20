import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  title: string;
  /** Beside the title on the right, for example "Show all" or a filter. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** A titled part of a page (SHADCN_PLAN 6): an h2 that also names the section for screen readers. */
export function Section({ title, action, children, className }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="text-2xl font-bold tracking-tight">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
