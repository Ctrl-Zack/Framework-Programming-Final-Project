import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { AlbumSummary } from '@/api/types';
import { SHELF_SLOTS, slotLabelBox } from '@/lib/shelfLayout';
import { useWideScreen } from '@/lib/useMediaQuery';
import { useLite, useReducedMotion } from '@/stores/lite';
import { useUiStore } from '@/stores/ui';
import { AlbumCard, CardGrid } from './Cards';
import { ThreeBoundary } from './ThreeBoundary';

// In the 3D chunk, like the single tapes: never downloaded in Lite mode.
const ShelfView = lazy(() => import('@/three/ShelfView'));

type Props = {
  /** The first 12 are shown; the caller pages the rest. */
  albums: AlbumSummary[];
  /** Names the list of tapes for screen readers, e.g. "New releases". */
  label: string;
};

/**
 * Albums as tapes on a 3D shelf, two rows of six (FRONTEND_PLAN F4, ADR-069). Each tape has a
 * label link on the shelf rail under it: the links are the real, keyboard-reachable list, and
 * hovering or focusing one pulls its tape out. Lite mode, and the moment before the 3D code
 * has loaded, show the usual card grid; so do phones, where the rail labels would be too small to
 * read or tap (ADR-072).
 */
export function TapeShelf({ albums, label }: Props) {
  const lite = useLite();
  const wide = useWideScreen();
  const grid = (
    <CardGrid>
      {albums.map((a) => (
        <AlbumCard key={a.id} album={a} />
      ))}
    </CardGrid>
  );
  if (lite || !wide) return grid;
  return (
    <ThreeBoundary fallback={grid}>
      <Suspense fallback={grid}>
        <Shelf albums={albums.slice(0, SHELF_SLOTS)} label={label} />
      </Suspense>
    </ThreeBoundary>
  );
}

function Shelf({ albums, label }: Props) {
  const navigate = useNavigate();
  const still = useReducedMotion();
  const deckOpen = useUiStore((s) => s.deckOpen);
  const [active, setActive] = useState<number | null>(null);
  const tapes = albums.map((a) => ({
    id: a.id,
    color: a.cassette.color,
    style: a.cassette.style,
    label: { coverUrl: a.coverUrl, title: a.title, artistName: a.artist.artistName },
  }));
  // Leaving a label clears the pulled tape only if that label made it active.
  const clear = (i: number) => setActive((current) => (current === i ? null : current));

  return (
    <div className="relative aspect-[3/1] w-full">
      <ShelfView
        className="absolute inset-0"
        // The deck panel covers the page: stop drawing the shelf meanwhile.
        visible={!deckOpen}
        tapes={tapes}
        active={active}
        still={still}
        onHover={setActive}
        onOpen={(i) => navigate(`/album/${albums[i].id}`)}
      />
      <ul aria-label={label}>
        {albums.map((album, i) => (
          <li key={album.id} className="absolute flex px-1" style={slotLabelBox(i)}>
            <Link
              to={`/album/${album.id}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => clear(i)}
              onFocus={() => setActive(i)}
              onBlur={() => clear(i)}
              className="flex min-w-0 flex-1 flex-col justify-center rounded-sm bg-ink/70 px-2 text-center leading-tight hover:text-accent"
            >
              <span className="truncate text-[clamp(0.6rem,1vw,0.85rem)] font-semibold">
                {album.title}
              </span>
              <span className="truncate text-[clamp(0.55rem,0.85vw,0.75rem)] text-muted">
                {album.artist.artistName}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
