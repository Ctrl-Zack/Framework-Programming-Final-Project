import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Toaster } from '@/components/Toaster';
import { Collection } from '@/features/collection/Collection';
import { DeckPanel } from '@/features/player/DeckPanel';
import { NowPlayingPanel } from '@/features/player/NowPlayingPanel';
import { PlayerBar } from '@/features/player/PlayerBar';
import { cn } from '@/lib/cn';
import { useCollectionPanel, useDockedNowPlaying } from '@/lib/useMediaQuery';
import { useUiStore } from '@/stores/ui';
import { AppBackdrop } from './AppBackdrop';
import { PanelGlass } from './PanelGlass';
import { TopBar } from './TopBar';

/**
 * The frame (FRONTEND_ITERATIVE 3, 4.5 and 7): top bar; Your tapes, the page and Now playing as
 * three glass panels; the player bar. The layers, back to front: the background (-3), each
 * panel's glass (-2), the 3D canvas (-1), then the panels' content. So 3D tapes sit sharp on the
 * glass, and each is clipped to its panel ([data-view-clip], three/ClipToPanel). The liquid glass
 * controls refract the background (data-lg-backdrop, ADR-075).
 */
export function AppLayout() {
  const deckOpen = useUiStore((s) => s.deckOpen);
  const docked = useDockedNowPlaying();
  const dockedOpen = useUiStore((s) => s.nowPlayingDocked);
  const { pathname } = useLocation();

  // Following a link closes the deck and the Now playing overlay to show the new page.
  useEffect(() => {
    useUiStore.getState().setDeckOpen(false);
    useUiStore.getState().setNowPlaying({ overlay: false });
  }, [pathname]);

  return (
    <div
      data-lg-backdrop="#app-backdrop"
      data-now-playing={docked && dockedOpen ? 'docked' : undefined}
      className="app-frame"
    >
      <AppBackdrop />
      <SkipLink />
      <TopBar />
      <CollectionPanel />
      {/* While the deck is open the page stays mounted (scroll, forms) but hidden and inert.
          opacity-0 as well: Chromium still paints the glass buttons' backdrop filter under
          visibility: hidden. */}
      <div className={cn('relative min-h-0 [grid-area:main]', deckOpen && 'invisible opacity-0')}>
        <PanelGlass />
        <main
          id="main"
          // Focusable by script only, for the skip link; it is not a control, so no outline.
          tabIndex={-1}
          inert={deckOpen}
          data-view-clip
          className="h-full overflow-y-auto p-4 outline-none md:p-6"
        >
          <Outlet />
        </main>
      </div>
      {deckOpen && <DeckPanel />}
      <NowPlaying docked={docked} />
      <footer aria-label="Player" className="relative [grid-area:bar]">
        <PanelGlass raised />
        <PlayerBar />
      </footer>
      <Toaster />
    </div>
  );
}

/**
 * The first Tab stop: jumps past the navigation to the page content. It waits above the top of
 * the window and slides in when focused.
 * Focus moves by script, so the URL keeps no #main.
 */
function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById('main')?.focus();
      }}
      className="fixed top-2 left-2 z-50 -translate-y-[200%] rounded-md bg-accent px-3 py-2 font-semibold text-ink focus:translate-y-0"
    >
      Skip to content
    </a>
  );
}

/** 64rem and up: Your tapes beside the page. Narrower, it is in the Menu dialog (TopBar). */
function CollectionPanel() {
  const shown = useCollectionPanel();
  if (!shown) return null;
  return (
    <aside aria-label="Your tapes" className="relative min-h-0 [grid-area:lib]">
      <PanelGlass />
      <div className="h-full overflow-y-auto p-2">
        <Collection />
      </div>
    </aside>
  );
}

/**
 * Now playing: a third panel on wide screens (open until closed), a panel over the page on
 * narrower ones (closed until opened; Esc closes it). Closing gives focus back to the player
 * bar's toggle.
 */
function NowPlaying({ docked }: { docked: boolean }) {
  const open = useUiStore((s) => (docked ? s.nowPlayingDocked : s.nowPlayingOverlay));
  const close = () => {
    useUiStore.getState().setNowPlaying(docked ? { docked: false } : { overlay: false });
    document.getElementById('now-playing-toggle')?.focus();
  };

  useEffect(() => {
    if (docked || !open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      useUiStore.getState().setNowPlaying({ overlay: false });
      document.getElementById('now-playing-toggle')?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docked, open]);

  if (!open) return null;
  if (docked)
    return (
      <aside aria-label="Now playing" className="relative min-h-0 [grid-area:np]">
        <PanelGlass />
        <div data-view-clip className="h-full overflow-y-auto p-4">
          <NowPlayingPanel overlay={false} onClose={close} />
        </div>
      </aside>
    );
  return (
    // Over the page's right side; its glass sits above the canvas, so its tape is drawn in 2D.
    <aside
      aria-label="Now playing"
      className="z-30 w-full max-w-sm min-h-0 justify-self-end overflow-y-auto glass-float rounded-3xl p-4 [grid-area:main]"
    >
      <NowPlayingPanel overlay onClose={close} />
    </aside>
  );
}
