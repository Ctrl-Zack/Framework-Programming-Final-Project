import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  color?: string | null;
  art?: ReactNode;
  artSize?: 'cover' | 'avatar';
  kicker?: ReactNode;
  title: ReactNode;
  titleClassName?: string;
  meta?: ReactNode[];
  children?: ReactNode;
  inset?: boolean;
  className?: string;
};

export function PageHeader({
  color,
  art,
  artSize = 'cover',
  kicker,
  title,
  titleClassName,
  meta = [],
  children,
  inset = false,
  className,
}: Props) {
  return (
    <header
      className={cn(
        'relative isolate -mx-4 -mt-4 flex flex-wrap items-end gap-6 px-4 pt-12 pb-6 md:-mx-6 md:-mt-6 md:px-6 md:pt-16',
        inset && 'mx-0 mt-0 rounded-lg pt-8 md:mx-0 md:mt-0 md:pt-10',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-0 -z-1 rounded-t-lg', inset && 'rounded-lg')}
        style={{
          background: `linear-gradient(to bottom, ${bandTop(color)}, var(--card))`,
        }}
      />
      {art && (
        <div className={cn('shrink-0', artSize === 'cover' && 'w-36 sm:w-44 lg:w-52')}>{art}</div>
      )}
      {children ?? (
        <div className="flex min-w-0 flex-1 basis-52 flex-col gap-2">
          {kicker && <p className="text-sm font-medium">{kicker}</p>}
          <h1
            className={cn(
              'text-3xl font-extrabold tracking-tight break-words sm:text-5xl xl:text-6xl',
              titleClassName,
            )}
          >
            {title}
          </h1>
          {meta.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/80">
              {meta.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </header>
  );
}

function bandTop(color?: string | null) {
  return color ? `color-mix(in oklab, ${color} 25%, var(--card))` : 'var(--accent)';
}
