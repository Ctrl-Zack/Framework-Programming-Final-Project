import { cn } from '@/lib/utils';

type Props = {
  src: string | null;
  name: string;
  color?: string;
  shape?: 'square' | 'round';
  className?: string;
};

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
      style={color ? { backgroundColor: color } : undefined}
      className={cn(
        '@container relative grid aspect-square shrink-0 place-items-center overflow-hidden bg-muted font-bold text-foreground',
        shapeClass,
        className,
      )}
    >
      <span className="absolute inset-0 bg-linear-to-br from-black/10 to-black/45" />
      <span className="relative text-[40cqi] leading-none uppercase">{name.charAt(0)}</span>
    </span>
  );
}
