import { Pause, Play } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { duration } from '@/lib/motion';
import { cn } from '@/lib/utils';

type Props = Omit<ComponentProps<typeof Button>, 'children' | 'size' | 'variant'> & {
  playing: boolean;
  /** md: the player bar; lg: page headers. */
  size?: 'md' | 'lg';
};

/**
 * The round play / pause button in the primary colour (SHADCN_PLAN 5). The icons cross-fade with a small scale
 * when the state changes, and the button sinks a little while pressed. The caller sets the
 * aria-label ("Play", "Pause", "Play Side A Stories").
 */
export function PlayButton({ playing, size = 'md', className, ...rest }: Props) {
  const Icon = playing ? Pause : Play;
  return (
    <Button
      type="button"
      {...rest}
      className={cn(
        'rounded-full p-0 shadow-md transition-[scale,background-color] hover:scale-105 active:scale-95',
        size === 'md' ? 'size-10' : 'size-14',
        className,
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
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
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
