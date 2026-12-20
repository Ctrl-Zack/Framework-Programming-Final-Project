import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { createSpring, Surface } from '@/vendor/liquidglass/components.js';
import { SEGMENT_OPTICS } from './optics';
import './glass.css';

export type GlassTab = { to: string; label: string; current: boolean };

type Props = {
  /** Names the navigation for screen readers, e.g. "Library lists". */
  label: string;
  tabs: GlassTab[];
};

/** Lens room around the tab for the bent rim, px; the track's padding matches it. */
const BLEED = 6;

type Box = { x: number; w: number };

/**
 * Tabs that are links (Library lists, search types, studio pages): they keep working as page
 * navigation, but look like GlassSegmented, a track with a liquid glass lens on the current one
 * (ADR-081). The current link carries aria-current="page".
 *
 * There is one lens for the whole track. When the current tab changes it slides from the old
 * tab to the new one on a spring (the library's own, which jumps under reduced motion).
 */
export function GlassTabs({ label, tabs }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);
  /** Moves the lens to the current tab; set up by the effect below. */
  const moveRef = useRef<(immediate: boolean) => void>(() => {});
  const currentIndex = tabs.findIndex((t) => t.current);

  useEffect(() => {
    const nav = navRef.current!;
    const lens = lensRef.current!;
    const surface = new Surface(lens, { radius: 16, bleed: BLEED, optics: SEGMENT_OPTICS });
    surface.attach();

    // The spring runs a progress value from 0 to 1; the lens goes from `from` to `to` meanwhile.
    let from: Box = { x: 0, w: 0 };
    let to: Box = { x: 0, w: 0 };
    let shown: Box = { x: 0, w: 0 };
    const spring = createSpring(1, (p) => {
      shown = { x: from.x + (to.x - from.x) * p, w: from.w + (to.w - from.w) * p };
      lens.style.transform = `translateX(${shown.x}px)`;
      lens.style.width = `${shown.w}px`;
      surface.update(); // the glass copies the backdrop, so it is realigned on every step
    });

    moveRef.current = (immediate) => {
      const tab = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      lens.hidden = !tab;
      if (!tab) return;
      from = immediate ? { x: tab.offsetLeft, w: tab.offsetWidth } : shown;
      to = { x: tab.offsetLeft, w: tab.offsetWidth };
      spring.set(0, { immediate: true }); // restart from `from` (also mid-slide)
      spring.set(1, { immediate });
    };
    moveRef.current(true);

    // Labels and fonts change the tab sizes: put the lens back in place without a slide.
    const resizer = new ResizeObserver(() => moveRef.current(true));
    for (const tab of nav.querySelectorAll('a')) resizer.observe(tab);
    return () => {
      resizer.disconnect();
      spring.stop();
      surface.detach();
      surface.root.remove(); // detach() leaves the span in place
    };
  }, []);

  // A new current tab (the page changed): slide there. Layout effect, so it starts this frame.
  useLayoutEffect(() => moveRef.current(false), [currentIndex]);

  return (
    // The padding equals the lens bleed: with less, the lens overflows the track and the scroll
    // container (overflow-x-auto makes y scrollable too) shows a vertical scrollbar.
    <nav
      ref={navRef}
      aria-label={label}
      className="relative isolate flex w-fit max-w-full gap-1 overflow-x-auto rounded-[22px] bg-[var(--lg-track)] p-1.5"
    >
      {/* The lens sits behind the links; its left edge is the track's padding edge. */}
      <span
        ref={lensRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 left-0 h-8 rounded-2xl"
      />
      {tabs.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          aria-current={tab.current ? 'page' : undefined}
          className={cn(
            'relative z-[1] inline-flex h-8 min-w-16 shrink-0 items-center justify-center rounded-2xl px-3 text-sm font-medium whitespace-nowrap',
            tab.current ? 'text-primary' : 'text-muted-foreground hover:text-paper',
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
