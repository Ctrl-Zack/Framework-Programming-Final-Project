import { toast as sonner } from 'sonner';

/**
 * Shows a short notice ("Added to the queue") at the bottom right (sonner, SHADCN_PLAN S2).
 * One function for the whole app, so call sites do not depend on the toast library.
 */
export function toast(message: string, tone: 'info' | 'error' = 'info') {
  if (tone === 'error') sonner.error(message);
  else sonner(message);
}
