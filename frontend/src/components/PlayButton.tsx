import { Pause, Play } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { duration } from '@/lib/motion';
import { cn } from '@/lib/utils';

type Props = Omit<ComponentProps<typeof Button>, 'children' | 'size' | 'variant'> & {
  playing: boolean;
  size?: 'md' | 'lg';
};

export function PlayButton({ playing, size = 'md', className, ...rest }: Props) {
  const Icon = playing ? Pause : Play;
  return (
    <Button
      type="button"
      {...rest}
      className={cn(
        'rounded-full p-0 shadow-md transition-[scale,background-color] motion-safe:hover:scale-105 motion-safe:active:scale-95',
        size === 'md' ? 'size-10' : 'size-14',
        className,
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <m.span
          key={playing ? 'pause' : 'play'}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ duration: duration.press }}
          className="grid place-items-center"
        >
          <Icon
            className={cn(
              'fill-current',
              size === 'md' ? 'size-5' : 'size-6',
              !playing && 'ml-0.5',
            )}
          />
        </m.span>
      </AnimatePresence>
    </Button>
  );
}
