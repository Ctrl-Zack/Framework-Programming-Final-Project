import { useCallback, useSyncExternalStore } from 'react';

const supported = () => typeof window.matchMedia === 'function';

export function useMediaQuery(query: string): boolean {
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

export const useDockedNowPlaying = () => useMediaQuery('(min-width: 80rem)');

export const useCollectionPanel = () => useMediaQuery('(min-width: 64rem)');
