import type { Transition } from 'motion/react';

export const duration = {
  press: 0.1,
  quick: 0.16,
  base: 0.24,
  slow: 0.36,
} as const;

export const ease = {
  out: [0.2, 0.8, 0.2, 1],
  in: [0.4, 0, 1, 1],
} as const;

export const spring: Transition = { type: 'spring', stiffness: 420, damping: 22 };

export const fadeRise = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: duration.base, ease: ease.out } },
  exit: { opacity: 0, y: -4, transition: { duration: duration.quick, ease: ease.in } },
} as const;
