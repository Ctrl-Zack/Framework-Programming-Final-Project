import { Square, X } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { Button } from '@/components/Button';
import { ThreeBoundary } from '@/components/ThreeBoundary';
import { useLite } from '@/stores/lite';
import { playerStore, usePlayer } from '@/stores/player';
import { useUiStore } from '@/stores/ui';
import type { DeckButton } from '@/three/models/deck';
import { Deck2D } from './Deck2D';
import { readLevels } from './vuMeter';

// The 3D deck is in the lazy 3D chunk, like the tapes.
const DeckView = lazy(() => import('@/three/DeckView'));

/** Closes the panel and gives focus back to the deck button in the player bar. */
function closeDeck() {
  useUiStore.getState().setDeckOpen(false);
  document.getElementById('deck-toggle')?.focus();
}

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
    <section
      aria-labelledby="deck-title"
      className="row-start-2 flex flex-col items-center gap-6 overflow-y-auto p-4 md:col-start-2 md:p-6"
    >
      <div className="flex w-full max-w-4xl items-center justify-between">
        <h2 id="deck-title" className="text-2xl">
          Tape deck
        </h2>
        <Button variant="ghost" onClick={closeDeck} aria-label="Close tape deck" autoFocus>
          <X size={18} />
        </Button>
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
    </section>
  );
}
