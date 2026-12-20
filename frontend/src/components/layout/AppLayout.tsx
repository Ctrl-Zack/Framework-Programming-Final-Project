import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Toaster } from '@/components/ui/sonner';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Collection } from '@/features/collection/Collection';
import { NowPlayingPanel } from '@/features/player/NowPlayingPanel';
import { PlayerBar } from '@/features/player/PlayerBar';
import { duration, ease, fadeRise } from '@/lib/motion';
import { useCollectionPanel, useDockedNowPlaying } from '@/lib/useMediaQuery';
import { useUiStore } from '@/stores/ui';
import { TopBar } from './TopBar';

/** One flat panel of the frame: the card colour on the darker frame. */
const PANEL = 'min-h-0 rounded-lg bg-card';

/**
 * The frame (SHADCN_PLAN S1): the top bar; Your library, the page and Now playing as three
 * panels; the player bar along the bottom. The grid areas are in index.css (.app-frame).
 */
export function AppLayout() {
  const docked = useDockedNowPlaying();
  const dockedOpen = useUiStore((s) => s.nowPlayingDocked);
  const { pathname } = useLocation();
  // The third column stays until the panel's slide-out ends, so it does not jump while leaving.
  const [column, setColumn] = useState(dockedOpen);
  if (dockedOpen && !column) setColumn(true);

  // Following a link closes the Now playing panel over the page, to show the new page.
  useEffect(() => {
    useUiStore.getState().setNowPlaying({ overlay: false });
  }, [pathname]);

  return (
    <>
      <div data-now-playing={docked && column ? 'docked' : undefined} className="app-frame">
        <SkipLink />
        <TopBar />
        <LibraryPanel />
        <main
          id="main"
          // Focusable by script only, for the skip link; it is not a control, so no outline.
          // @container/main: pages lay out by this panel's width (`@3xl/main:`), not the
          // window's, because Your library and Now playing take room beside it.
          tabIndex={-1}
          className={`${PANEL} @container/main overflow-y-auto p-4 outline-none [grid-area:main] md:p-6`}
        >
          {/* Each page fades and rises in when the path changes (SHADCN_PLAN 5). */}
          <motion.div key={pathname} initial={fadeRise.initial} animate={fadeRise.animate}>
            <Outlet />
          </motion.div>
        </main>
        <NowPlaying docked={docked} onExitComplete={() => setColumn(false)} />
        <footer aria-label="Player" className="relative [grid-area:bar]">
          <PlayerBar />
        </footer>
      </div>
      {/* Outside the grid (its <section> would take a grid row); bottom right, above the player bar. */}
      <Toaster
        position="bottom-right"
        offset={{ bottom: 96, right: 16 }}
        mobileOffset={{ bottom: 88 }}
      />
    </>
  );
}

/**
 * The first Tab stop: jumps past the navigation to the page content. It waits above the top of
 * the window and slides in when focused. Focus moves by script, so the URL keeps no #main.
 */
function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById('main')?.focus();
      }}
      className="fixed top-2 left-2 z-50 -translate-y-[200%] rounded-md bg-primary px-3 py-2 font-semibold text-primary-foreground transition-transform focus:translate-y-0"
    >
      Skip to content
    </a>
  );
}

/** 64rem and up: Your library beside the page. Narrower, it is in the Menu sheet (TopBar). */
function LibraryPanel() {
  const shown = useCollectionPanel();
  if (!shown) return null;
  return (
    <aside aria-label="Your library" className={`${PANEL} overflow-y-auto p-2 [grid-area:lib]`}>
      <Collection />
    </aside>
  );
}

/**
 * Now playing: a third panel on wide screens (open until closed), a sheet over the page on
 * narrower ones (closed until opened; Esc closes it). Closing gives focus back to the player
 * bar's toggle.
 */
function NowPlaying({ docked, onExitComplete }: { docked: boolean; onExitComplete: () => void }) {
  const open = useUiStore((s) => (docked ? s.nowPlayingDocked : s.nowPlayingOverlay));
  const toggle = () => document.getElementById('now-playing-toggle');

  if (!docked)
    return (
      <Sheet
        open={open}
        onOpenChange={(next) => useUiStore.getState().setNowPlaying({ overlay: next })}
      >
        <SheetContent
          showCloseButton={false}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            toggle()?.focus();
          }}
          className="w-full overflow-y-auto p-4 sm:max-w-sm"
        >
          <SheetTitle className="sr-only">Now playing</SheetTitle>
          <SheetDescription className="sr-only">The track that is playing</SheetDescription>
          <NowPlayingPanel
            overlay
            onClose={() => useUiStore.getState().setNowPlaying({ overlay: false })}
          />
        </SheetContent>
      </Sheet>
    );

  const close = () => {
    useUiStore.getState().setNowPlaying({ docked: false });
    toggle()?.focus();
  };
  return (
    // Slides in from the right edge and out again (SHADCN_PLAN 5).
    <AnimatePresence initial={false} onExitComplete={onExitComplete}>
      {open && (
        <motion.aside
          key="now-playing"
          aria-label="Now playing"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0, transition: { duration: duration.slow, ease: ease.out } }}
          exit={{ opacity: 0, x: 24, transition: { duration: duration.quick, ease: ease.in } }}
          className={`${PANEL} overflow-y-auto p-4 [grid-area:np]`}
        >
          <NowPlayingPanel overlay={false} onClose={close} />
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
