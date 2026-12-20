import { cn } from '@/lib/utils';

/**
 * Three bars that bounce while a track plays (the current row in a track list). Decoration only:
 * the row says "Pause <title>" for screen readers. The bars stand still with reduced motion.
 */
export function Equalizer({ playing, className }: { playing: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('flex h-3.5 items-end gap-0.5', className)}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn(
            'w-0.75 origin-bottom rounded-full bg-primary',
            playing ? 'motion-safe:animate-[equalize_0.9s_ease-in-out_infinite]' : 'h-1/3',
            playing && 'h-full',
          )}
          // Each bar starts at a different point of the cycle, so they do not move together.
          style={playing ? { animationDelay: `${i * -0.3}s` } : undefined}
        />
      ))}
    </span>
  );
}
