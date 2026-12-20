import { cn } from '@/lib/utils';

type Props = {
  colorA: string;
  colorB: string;
  className?: string;
};

export function BlendArtwork({ colorA, colorB, className }: Props) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-grid aspect-square shrink-0 place-items-center overflow-hidden rounded-md bg-secondary',
        className,
      )}
    >
      <span
        className="absolute top-1/2 left-[34%] size-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-90"
        style={{ backgroundColor: colorA }}
      />
      <span
        className="absolute top-1/2 left-[66%] size-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-85 mix-blend-screen"
        style={{ backgroundColor: colorB }}
      />
    </span>
  );
}
