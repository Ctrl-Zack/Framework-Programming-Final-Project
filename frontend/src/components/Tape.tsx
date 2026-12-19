import { lazy, Suspense } from 'react';
import type { CassetteStyle } from '@/api/types';
import { cn } from '@/lib/cn';
import { useLite, useReducedMotion } from '@/stores/lite';
import { useUiStore } from '@/stores/ui';
import { CassetteCard2D } from './CassetteCard2D';
import { ThreeBoundary } from './ThreeBoundary';

// The 3D chunk (three.js, drei) is downloaded only when a tape is shown in full mode.
const TapeView = lazy(() => import('@/three/TapeView'));

type Props = {
  color: string;
  style: CassetteStyle;
  coverUrl?: string | null;
  title: string;
  artistName: string;
  spinning?: boolean;
  hoverTilt?: boolean;
  dragRotate?: boolean;
  autoRotate?: boolean;
  /** Mixtapes: the 2D tape also writes the title by hand on its label (the 3D label always does). */
  handwritten?: boolean;
  className?: string;
};

/**
 * A cassette that is 3D in full mode and the 2D illustration in Lite mode (FRONTEND_PLAN 8).
 * Decorative only: every action stays a normal button on the page, so it is hidden from
 * screen readers. The 2D tape also shows while the 3D code loads.
 */
export function Tape({
  className,
  coverUrl = null,
  title,
  artistName,
  handwritten = false,
  ...tape
}: Props) {
  const lite = useLite();
  const still = useReducedMotion();
  const deckOpen = useUiStore((s) => s.deckOpen);
  const flat = (
    <CassetteCard2D
      color={tape.color}
      style={tape.style}
      coverUrl={coverUrl}
      label={handwritten ? title : undefined}
      spinning={tape.spinning}
    />
  );
  return (
    <div className={cn('aspect-[8/5]', className)} aria-hidden="true">
      {lite ? (
        flat
      ) : (
        <ThreeBoundary fallback={flat}>
          <Suspense fallback={flat}>
            <TapeView
              className="size-full"
              // The deck panel covers the page: stop drawing this tape meanwhile.
              visible={!deckOpen}
              {...tape}
              label={{ coverUrl, title, artistName }}
              // Reduced motion: no turning on its own, no spinning reels (3D chosen anyway).
              spinning={tape.spinning && !still}
              autoRotate={tape.autoRotate && !still}
            />
          </Suspense>
        </ThreeBoundary>
      )}
    </div>
  );
}
