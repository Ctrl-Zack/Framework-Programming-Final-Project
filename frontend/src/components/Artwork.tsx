import { cn } from '@/lib/utils';

type Props = {
  /** The cover or the artist's picture; null shows the fallback. */
  src: string | null;
  /** Used for the fallback's letter. */
  name: string;
  /** The album or mixtape colour: the fallback's background (ADR-090). */
  color?: string;
  /** square: albums and mixtapes; round: artists and people. */
  shape?: 'square' | 'round';
  /** Sets the size (for example size-12 or w-full); the artwork is always square. */
  className?: string;
};

/**
 * The picture of an album, mixtape or artist (SHADCN_PLAN 6). Without an image it shows the
 * first letter of the name on the item's colour. Decorative: the name is always written next
 * to it, so screen readers skip it.
 */
export function Artwork({ src, name, color, shape = 'square', className }: Props) {
  const shapeClass = shape === 'round' ? 'rounded-full' : 'rounded-md';
  if (src)
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        className={cn('aspect-square shrink-0 bg-muted object-cover', shapeClass, className)}
      />
    );
  return (
    <span
      aria-hidden="true"
      // A dark fade over the colour keeps the white letter readable on light colours too.
      style={color ? { backgroundColor: color } : undefined}
      className={cn(
        // @container: the letter below sizes itself from the artwork's width.
        '@container relative grid aspect-square shrink-0 place-items-center overflow-hidden bg-muted font-bold text-foreground',
        shapeClass,
        className,
      )}
    >
      <span className="absolute inset-0 bg-linear-to-br from-black/10 to-black/45" />
      {/* 40cqi: 40 % of the artwork's width, from a 40 px row to a 230 px header. */}
      <span className="relative text-[40cqi] leading-none uppercase">{name.charAt(0)}</span>
    </span>
  );
}
