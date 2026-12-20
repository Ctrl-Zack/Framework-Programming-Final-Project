import { cn } from '@/lib/utils';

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
          style={playing ? { animationDelay: `${i * -0.3}s` } : undefined}
        />
      ))}
    </span>
  );
}
