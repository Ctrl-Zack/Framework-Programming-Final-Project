import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { Artwork } from './Artwork';

type Props = {
  to: string;
  title: string;
  subtitle: ReactNode;
  imageUrl: string | null;
  color?: string;
  round?: boolean;
};

export function MediaCard({ to, title, subtitle, imageUrl, color, round = false }: Props) {
  return (
    <Link
      to={to}
      className={cn(
        'group flex min-w-0 flex-col gap-2 rounded-lg p-2 transition-[background-color,scale] duration-150 hover:bg-accent/60 focus-visible:bg-accent/60 motion-safe:active:scale-[0.98]',
        round && 'items-center text-center',
      )}
    >
      <Artwork
        src={imageUrl}
        name={title}
        color={color}
        shape={round ? 'round' : 'square'}
        className="w-full shadow-lg shadow-black/30 transition-transform duration-200 ease-out motion-safe:group-hover:-translate-y-0.5"
      />
      <span className="w-full truncate font-semibold">{title}</span>
      <span className="-mt-1.5 w-full truncate text-sm text-muted-foreground">{subtitle}</span>
    </Link>
  );
}
