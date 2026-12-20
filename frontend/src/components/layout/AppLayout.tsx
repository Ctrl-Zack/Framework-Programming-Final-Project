import { AnimatePresence, m } from 'motion/react';
import { Suspense, useEffect } from 'react';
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

const PANEL = 'relative min-h-0 rounded-lg bg-card';

export function AppLayout() {
  const docked = useDockedNowPlaying();
  const dockedOpen = useUiStore((s) => s.nowPlayingDocked);
  const { pathname } = useLocation();

  useEffect(() => {
    useUiStore.getState().setNowPlaying({ overlay: false });
  }, [pathname]);

  return (
    <>
      <div data-now-playing={docked && dockedOpen ? 'docked' : undefined} className="app-frame">
        <SkipLink />
        <TopBar />
        <LibraryPanel />
        <main
          id="main"
          tabIndex={-1}
          className={`${PANEL} @container/main overflow-y-auto p-4 outline-none [grid-area:main] md:p-6`}
        >
          <m.div key={pathname} initial={fadeRise.initial} animate={fadeRise.animate}>
            <Suspense fallback={null}>
              <Outlet />
            </Suspense>
          </m.div>
        </main>
        <NowPlaying docked={docked} />
        <footer aria-label="Player" className="relative [grid-area:bar]">
          <PlayerBar />
        </footer>
      </div>
      <Toaster
        position="bottom-right"
        offset={{ bottom: 96, right: 16 }}
        mobileOffset={{ bottom: 88 }}
      />
    </>
  );
}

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

function LibraryPanel() {
  const shown = useCollectionPanel();
  if (!shown) return null;
  return (
    <aside aria-label="Your library" className={`${PANEL} overflow-y-auto p-2 [grid-area:lib]`}>
      <Collection />
    </aside>
  );
}

function NowPlaying({ docked }: { docked: boolean }) {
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
    <AnimatePresence initial={false}>
      {open && (
        <m.aside
          key="now-playing"
          aria-label="Now playing"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: duration.slow, ease: ease.out } }}
          exit={{ opacity: 0, transition: { duration: duration.base, ease: ease.in } }}
          className={`${PANEL} w-[21rem] justify-self-start overflow-y-auto p-4 [grid-area:np]`}
        >
          <NowPlayingPanel overlay={false} onClose={close} />
        </m.aside>
      )}
    </AnimatePresence>
  );
}
