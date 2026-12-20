import { AnimatePresence, motion } from 'motion/react';
import type { ComponentProps, ReactNode } from 'react';
import { duration, ease } from '@/lib/motion';

/**
 * A list whose rows animate when they come and go (SHADCN_PLAN 5): a new row fades and rises in,
 * a removed one fades out, and the rows below glide to their new place. Rows already there when
 * the list first shows do not animate. Use AnimatedItem for each row, with a stable key.
 */
export function AnimatedList({
  as = 'ul',
  children,
  ...rest
}: { as?: 'ul' | 'ol'; children: ReactNode } & Omit<ComponentProps<'ul'>, 'ref'>) {
  const List = as;
  return (
    <List {...rest}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </List>
  );
}

/** One row of an AnimatedList. */
export function AnimatedItem({ children, ...rest }: ComponentProps<typeof motion.li>) {
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0, transition: { duration: duration.base, ease: ease.out } }}
      exit={{ opacity: 0, transition: { duration: duration.quick, ease: ease.in } }}
      {...rest}
    >
      {children}
    </motion.li>
  );
}
