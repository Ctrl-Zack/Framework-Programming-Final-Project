import { useEffect } from 'react';
import { useUiStore } from '@/stores/ui';

/** Tints the background (AppBackdrop) with the page's tape colour while the page is on screen. */
export function usePageTape(color: string | null | undefined) {
  useEffect(() => {
    if (!color) return;
    useUiStore.getState().setPageTape(color);
    return () => useUiStore.getState().setPageTape(null);
  }, [color]);
}
