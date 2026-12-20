import { useRef, type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { PANEL_OPTICS } from './optics';
import { useSurface } from './useSurface';

type Props = HTMLAttributes<HTMLDivElement>;

/**
 * A small floating panel with a liquid glass body (the mini player, popovers). Large surfaces use
 * the frosted `glass` utilities instead (FRONTEND_ITERATIVE 4.3): refraction suits small areas.
 */
export function GlassPanel({ className, children, ...rest }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useSurface(ref, { radius: 24, bleed: 8, optics: PANEL_OPTICS });
  return (
    <div {...rest} ref={ref} className={cn('relative isolate rounded-3xl p-6', className)}>
      <div className="relative z-[1]">{children}</div>
    </div>
  );
}
