import { useEffect, type RefObject } from 'react';
import { Surface, type GlassOptics } from '@/vendor/liquidglass/components.js';
import './glass.css';

type Options = {
  /** Corner radius in px; Infinity = capsule. */
  radius: number;
  /** Room around the element for the bent rim, px. */
  bleed: number;
  optics: GlassOptics;
  /** False keeps the glass off (a closed dialog). */
  active?: boolean;
};

/**
 * Puts a liquid glass body behind one of our own elements (ADR-075). The library's Surface adds
 * one hidden span as the element's first child and leaves the other children alone, so React
 * keeps rendering the content. The element needs `position: relative` (or fixed) and `isolate`,
 * and its content needs `relative z-[1]` to sit above the glass.
 *
 * Returns nothing; the surface is created when the element appears and removed when it goes.
 */
export function useSurface(ref: RefObject<HTMLElement | null>, options: Options) {
  const { radius, bleed, optics, active = true } = options;
  useEffect(() => {
    const host = ref.current;
    if (!host || !active) return;
    const surface = new Surface(host, { radius, bleed, optics });
    surface.attach();
    // A small squish while pressed, like the library's own buttons.
    const press = () => surface.setDelta({ x: -3, y: 1, w: 6, h: -2 });
    const release = () => surface.setDelta({ x: 0, y: 0, w: 0, h: 0 });
    host.addEventListener('pointerdown', press);
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
      host.addEventListener(type, release);
    }
    return () => {
      host.removeEventListener('pointerdown', press);
      for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
        host.removeEventListener(type, release);
      }
      surface.detach();
      surface.root.remove(); // detach() leaves the span in place
    };
    // optics is a module constant from optics.ts, so it never changes between renders.
  }, [ref, radius, bleed, optics, active]);
}
