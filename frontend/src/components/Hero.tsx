import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Props = {
  /** The page's tape colour: tints the hero from the top left. Default: the backdrop's tint. */
  color?: string | null;
  /** A cover image, drawn large and blurred behind the glass (audit F6). */
  coverUrl?: string | null;
  /** The artwork on the left: the tape, or an avatar. */
  art?: ReactNode;
  /** tape: a wide slot that grows with the screen; avatar: the avatar's own size. */
  artSize?: 'tape' | 'avatar';
  /** A short line above the title ("Album, Electronic"). */
  kicker?: ReactNode;
  title: ReactNode;
  /** Classes for the title, for example the handwriting face of mixtape titles. */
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
 * The header of a page (FRONTEND_ITERATIVE R3): a glass band tinted with the page's tape colour,
 * the artwork, a large title, facts and the action row.
 *
 * The section itself starts no stacking context (no z-index, filter or backdrop-filter): its glass
 * is a separate layer at z-index -2, like PanelGlass, so it lies under the 3D canvas (-1) and a
 * tape drawn in the hero stays visible on top of it.
 */
export function Hero({
  color,
  coverUrl,
  art,
  artSize = 'tape',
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
        'relative flex flex-wrap items-end gap-6 rounded-3xl p-5 sm:p-6 md:p-8',
        className,
      )}
    >
      <HeroGlass color={color} coverUrl={coverUrl} />
      {art && (
        <div className={cn('shrink-0', artSize === 'tape' && 'w-full max-w-72 sm:w-64 lg:w-72')}>
          {art}
        </div>
      )}
      {children ?? (
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-3">
          {kicker && <p className="text-sm font-medium text-paper/80">{kicker}</p>}
          <h1 className={cn('text-3xl break-words sm:text-4xl xl:text-5xl', titleClassName)}>
            {title}
          </h1>
          {meta.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-paper/80">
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
 * The hero's background: the blurred cover, the tape colour and a dark fade at the bottom that
 * keeps the text above 4.5:1 whatever the cover looks like.
 */
function HeroGlass({ color, coverUrl }: Pick<Props, 'color' | 'coverUrl'>) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-2 overflow-hidden rounded-3xl glass"
    >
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
          background: `linear-gradient(160deg, color-mix(in oklab, ${color ?? 'var(--page-tape)'} 45%, transparent), transparent 70%)`,
        }}
      />
      <span className="absolute inset-0 bg-linear-to-t from-ink/70 to-transparent to-60%" />
    </span>
  );
}
