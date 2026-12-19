import { Square, X } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { Button } from '@/components/Button';
import { ThreeBoundary } from '@/components/ThreeBoundary';
import { useLite } from '@/stores/lite';
import { playerStore, usePlayer } from '@/stores/player';
import type { DeckButton } from '@/three/models/deck';
import { PanelGlass } from '@/components/layout/PanelGlass';
import { Deck2D } from './Deck2D';
import { closeDeck } from './deck';
import { readLevels } from './vuMeter';

// The 3D deck is in the lazy 3D chunk, like the tapes.
const DeckView = lazy(() => import('@/three/DeckView'));

/** What each deck key does; every one of them is also a normal button. */
function pressDeckButton(button: DeckButton) {
  const player = playerStore.getState();
  if (button === 'BtnRew') player.previous();
  else if (button === 'BtnFF') player.next();
  else if (button === 'BtnPlay') player.toggle();
  else player.stop(); // Stop and Eject
}

/**
 * The tape deck panel (ADR-067): covers the page area above the player bar while open; the page
 * keeps its state underneath. 3D deck in full mode, 2D deck in Lite mode. Esc closes it.
 */
export function DeckPanel() {
  const lite = useLite();
  const item = usePlayer((s) => s.queue[s.index]);
  const status = usePlayer((s) => s.status);
  const trackIndex = usePlayer((s) => s.index);
  const progress = usePlayer((s) => (s.duration > 0 ? Math.min(1, s.currentTime / s.duration) : 0));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDeck();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!item) return null;
  const { track } = item;
  const inserted = status !== 'idle';
  const flat = <Deck2D track={track} inserted={inserted} playing={status === 'playing'} />;

  return (
    // The main panel's cell (AppLayout), with its own glass; the page stays mounted underneath.
    <section aria-labelledby="deck-title" className="relative min-h-0 [grid-area:main]">
      <PanelGlass />
      <div
        data-view-clip
        className="flex h-full flex-col items-center gap-6 overflow-y-auto p-4 md:p-6"
      >
        <div className="flex w-full max-w-4xl items-center justify-between">
          <h2 id="deck-title" className="text-2xl">
            Tape deck
          </h2>
          {/* Icon-only: a plain icon button, like every other (ADR-081). */}
          <button
            type="button"
            onClick={closeDeck}
            aria-label="Close tape deck"
            autoFocus
            className="grid size-11 place-items-center rounded-full text-muted hover:bg-paper/8 hover:text-paper"
          >
            <X size={18} />
          </button>
        </div>
        <div className="aspect-[2/1] w-full max-w-4xl" aria-hidden="true">
          {lite ? (
            flat
          ) : (
            <ThreeBoundary fallback={flat}>
              <Suspense fallback={flat}>
                <DeckView
                  className="size-full"
                  tape={{
                    color: track.album.cassette.color,
                    style: track.album.cassette.style,
                    label: {
                      coverUrl: track.album.coverUrl,
                      title: track.album.title,
                      artistName: track.artist.artistName,
                    },
                  }}
                  status={status}
                  trackIndex={trackIndex}
                  progress={progress}
                  readLevels={readLevels}
                  onButton={pressDeckButton}
                />
              </Suspense>
            </ThreeBoundary>
          )}
        </div>
        <p className="text-center text-muted" aria-live="polite">
          {inserted
            ? `${track.title} · ${track.artist.artistName} · ${track.album.title}`
            : 'Tape ejected. Press Play to put it back in.'}
        </p>
        <Button variant="ghost" onClick={() => playerStore.getState().stop()} disabled={!inserted}>
          <Square size={16} /> Stop
        </Button>
      </div>
    </section>
  );
}
