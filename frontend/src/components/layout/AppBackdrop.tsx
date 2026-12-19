import type { CSSProperties } from 'react';
import { useUiStore } from '@/stores/ui';

/*
 * Three faint, cool lights on the dark base. The first, nearest the page content, takes the
 * page's tape colour (20%). A tape can be any colour, even white, so its lightness is capped
 * (OKLCH L 0.6) first: secondary text on the brightest spot then keeps at least 5:1 for every
 * colour. Browsers without relative colours drop the lights and show the plain base.
 */
const TAPE = 'oklch(from var(--page-tape) min(l, 0.6) c h)';
const LIGHTS = [
  `radial-gradient(45% 55% at 70% 35%, color-mix(in srgb, ${TAPE} 20%, transparent), transparent 75%)`,
  'radial-gradient(40% 50% at 10% 90%, rgb(90 110 150 / 0.14), transparent 75%)',
  'radial-gradient(35% 40% at 95% 95%, rgb(120 100 170 / 0.08), transparent 75%)',
].join(', ');

/**
 * The background layer (FRONTEND_ITERATIVE 4.5), at the very back: z-index -3, under the panels'
 * glass (-2, PanelGlass) and the 3D canvas (-1). It is one CSS background on one element because the liquid glass controls
 * refract a copy of exactly that (`data-lg-backdrop="#app-backdrop"` on the layout). The copy is
 * taken when a control appears, so a control already on screen keeps the previous tape tint
 * until it is drawn again; the difference is 20% of a colour behind a small control.
 */
export function AppBackdrop() {
  const pageTape = useUiStore((s) => s.pageTape);
  const style: CSSProperties = { backgroundImage: LIGHTS };
  if (pageTape) Object.assign(style, { '--page-tape': pageTape });
  return (
    <div
      id="app-backdrop"
      aria-hidden="true"
      style={style}
      // The registered --page-tape (index.css) fades over 600 ms; at once with reduced motion.
      className="fixed inset-0 -z-3 bg-ink transition-[--page-tape] duration-600 motion-reduce:transition-none"
    />
  );
}
