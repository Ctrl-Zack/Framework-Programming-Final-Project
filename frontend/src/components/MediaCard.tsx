import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { Artwork } from './Artwork';

type Props = {
  to: string;
  title: string;
  /** The line under the title: artist and year, track count, followers. */
  subtitle: ReactNode;
  imageUrl: string | null;
  /** The item's colour, the artwork's fallback (ADR-090). */
  color?: string;
  /** Artists: round picture, text centred. */
  round?: boolean;
};

/**
 * One card of a grid (SHADCN_PLAN 6): artwork, title and a subtitle, all one link. On hover the
 * card lightens and the artwork lifts; a press sinks it a little.
 */
export function MediaCard({ to, title, subtitle, imageUrl, color, round = false }: Props) {
  return (
    <Link
      to={to}
      className={cn(
        'group flex min-w-0 flex-col gap-2 rounded-lg p-2 transition-[background-color,scale] duration-150 hover:bg-accent/60 focus-visible:bg-accent/60 active:scale-[0.98]',
        round && 'items-center text-center',
      )}
    >
      <Artwork
        src={imageUrl}
        name={title}
        color={color}
        shape={round ? 'round' : 'square'}
        className="w-full shadow-lg shadow-black/30 transition-transform duration-200 ease-out group-hover:-translate-y-0.5"
      />
      <span className="w-full truncate font-semibold">{title}</span>
      <span className="-mt-1.5 w-full truncate text-sm text-muted-foreground">{subtitle}</span>
    </Link>
  );
}
