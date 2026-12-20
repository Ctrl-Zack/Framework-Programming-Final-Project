import { Heart } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { spring } from '@/lib/motion';
import { cn } from '@/lib/utils';

type Props = {
  /** Named in the label: "Like Rain Loop". */
  title: string;
  liked: boolean;
  onToggle: () => void;
  /** sm: inside track rows; default: panels and the player bar. */
  size?: 'sm' | 'default';
  className?: string;
};

/**
 * The heart toggle for a track (SHADCN_PLAN 5): liking pops the heart with a spring and fills it
 * with the primary colour; unliking shrinks it a little. The caller owns the data (useLikedIds, useToggleLike).
 */
export function LikeButton({ title, liked, onToggle, size = 'default', className }: Props) {
  return (
    <Button
      type="button"
      variant="ghost"
      size={size === 'sm' ? 'icon-sm' : 'icon'}
      onClick={onToggle}
      aria-label={liked ? `Unlike ${title}` : `Like ${title}`}
      aria-pressed={liked}
      className={cn('rounded-full text-muted-foreground hover:text-foreground', className)}
    >
      {/* The key changes with the state, so every toggle replays the pop from the start. */}
      <motion.span
        key={liked ? 'liked' : 'not-liked'}
        initial={{ scale: liked ? 0.6 : 1.1 }}
        animate={{ scale: 1 }}
        transition={spring}
        className="grid place-items-center"
      >
        <Heart
          className={cn(size === 'sm' ? 'size-4' : 'size-5', liked && 'fill-primary text-primary')}
        />
      </motion.span>
    </Button>
  );
}
