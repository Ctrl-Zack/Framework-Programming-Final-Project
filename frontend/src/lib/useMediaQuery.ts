import { useCallback, useSyncExternalStore } from 'react';

// Without matchMedia (the test DOM) every query counts as matching: the full desktop layout.
const supported = () => typeof window.matchMedia === 'function';

/** True while the CSS media query matches; updates when it changes (window resize, rotation). */
export function useMediaQuery(query: string): boolean {
  // Stable per query, so React subscribes once rather than on every render.
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!supported()) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => !supported() || window.matchMedia(query).matches);
}

/** Tailwind's `md` breakpoint: tablets and up get the 3D shelf (ADR-072). */
export const useWideScreen = () => useMediaQuery('(min-width: 48rem)');

/** 80rem and up: the Now playing panel sits beside the page; narrower, it opens over it. */
export const useDockedNowPlaying = () => useMediaQuery('(min-width: 80rem)');

/** 64rem and up: the collection panel is on screen; narrower, it is in the Menu dialog. */
export const useCollectionPanel = () => useMediaQuery('(min-width: 64rem)');
