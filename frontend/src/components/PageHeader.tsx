import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  /** The page colour (ADR-090): tints the header from the top. Default: a plain grey band. */
  color?: string | null;
  /** The artwork on the left: a cover, or an artist's round picture. */
  art?: ReactNode;
  /** cover: a square slot that grows with the screen; avatar: the picture's own size. */
  artSize?: 'cover' | 'avatar';
  /** A short line above the title ("Album, Electronic"). */
  kicker?: ReactNode;
  title: ReactNode;
  titleClassName?: string;
  /** Facts under the title, each its own item (no dot-joined strings, ADR-076). */
  meta?: ReactNode[];
  /** Replaces the title block, for example the mixtape's in-place edit form. */
  children?: ReactNode;
  /** Under other content (the studio tabs): a rounded band in place, not bleeding to the panel's top. */
  inset?: boolean;
  className?: string;
};

/**
 * The top of a page (SHADCN_PLAN 6): a band that fades from the page colour into the panel, the
 * artwork, a large title and its facts. The action bar goes under it, outside the band.
 */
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
        // -mx/-mt: the band reaches the panel's edges; isolate keeps the tint behind the content.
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

/**
 * The colour at the top of the band. A quarter of the page colour mixed into the panel, so the
 * page keeps its own hue but the app still reads as neutral grey (ADR-091).
 */
function bandTop(color?: string | null) {
  return color ? `color-mix(in oklab, ${color} 25%, var(--card))` : 'var(--accent)';
}
