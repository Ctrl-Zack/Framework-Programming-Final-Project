import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  /** The page colour (ADR-090): tints the header from the top left. Default: Signal. */
  color?: string | null;
  /** A cover image, drawn large and blurred behind the header (audit F6). */
  coverUrl?: string | null;
  /** The artwork on the left: the cover, or an avatar. */
  art?: ReactNode;
  /** cover: a square slot that grows with the screen; avatar: the avatar's own size. */
  artSize?: 'cover' | 'avatar';
  /** A short line above the title ("Album, Electronic"). */
  kicker?: ReactNode;
  title: ReactNode;
  /** Extra classes for the title. */
  titleClassName?: string;
  /** Facts under the title, each its own item (no dot-joined strings, ADR-076). */
  meta?: ReactNode[];
  /** The action row (ActionRow). */
  actions?: ReactNode;
  /** Replaces the title block, for example the mixtape's in-place edit form. */
  children?: ReactNode;
  className?: string;
};

/**
 * The header of a page: a band tinted with the page colour, the artwork, a large title, facts and
 * the action row. (Becomes PageHeader in SHADCN_PLAN S2.)
 */
export function Hero({
  color,
  coverUrl,
  art,
  artSize = 'cover',
  kicker,
  title,
  titleClassName,
  meta = [],
  actions,
  children,
  className,
}: Props) {
  return (
    <header
      className={cn(
        // isolate: the background layer (z-index -1) stays inside the header.
        'relative isolate flex flex-wrap items-end gap-6 overflow-hidden rounded-xl p-5 sm:p-6 md:p-8',
        className,
      )}
    >
      <HeroBackground color={color} coverUrl={coverUrl} />
      {art && (
        <div className={cn('shrink-0', artSize === 'cover' && 'w-40 sm:w-48 lg:w-56')}>{art}</div>
      )}
      {children ?? (
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-3">
          {kicker && <p className="text-sm font-medium text-foreground/80">{kicker}</p>}
          <h1 className={cn('text-3xl break-words sm:text-4xl xl:text-5xl', titleClassName)}>
            {title}
          </h1>
          {meta.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/80">
              {meta.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          )}
          {actions && <div className="mt-2">{actions}</div>}
        </div>
      )}
    </header>
  );
}

/**
 * The header's background: the blurred cover, the page colour and a dark fade at the bottom that
 * keeps the text above 4.5:1 whatever the cover looks like.
 */
function HeroBackground({ color, coverUrl }: Pick<Props, 'color' | 'coverUrl'>) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-1 bg-secondary">
      {coverUrl && (
        <img
          src={coverUrl}
          alt=""
          className="absolute inset-0 size-full scale-125 object-cover opacity-35 blur-3xl"
        />
      )}
      <span
        className="absolute inset-0"
        style={{
          background: `linear-gradient(160deg, color-mix(in oklab, ${color ?? 'var(--primary)'} 45%, transparent), transparent 70%)`,
        }}
      />
      <span className="absolute inset-0 bg-linear-to-t from-card/80 to-transparent to-60%" />
    </span>
  );
}
