import { AnimatePresence, motion } from 'motion/react';
import type { ComponentProps, ReactNode } from 'react';
import { duration, ease } from '@/lib/motion';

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
