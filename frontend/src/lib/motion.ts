import type { Transition } from 'motion/react';

/**
 * Motion tokens (SHADCN_PLAN 5): every animation in the app takes its timing from here, so all
 * actions feel the same. Interface motion is short; exits are about two thirds of an entry.
 */
export const duration = {
  press: 0.1, // press feedback, icon swaps
  quick: 0.16, // hover, fades, exits
  base: 0.24, // menus, dialogs, list rows
  slow: 0.36, // panels, page changes
} as const;

/** Enter: fast start, soft landing. Exit: soft start, fast end. */
export const ease = {
  out: [0.2, 0.8, 0.2, 1],
  in: [0.4, 0, 1, 1],
} as const;

/** A small overshoot for playful feedback (like heart, play button). */
export const spring: Transition = { type: 'spring', stiffness: 420, damping: 22 };

/** A row or card that fades and rises into place, and fades out faster. */
export const fadeRise = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: duration.base, ease: ease.out } },
  exit: { opacity: 0, y: -4, transition: { duration: duration.quick, ease: ease.in } },
} as const;
