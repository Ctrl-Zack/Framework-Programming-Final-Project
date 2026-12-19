import { GlassButton } from '@/components/glass/GlassButton';
import { GlassSegmented } from '@/components/glass/GlassSegmented';
import { useQuery } from '@tanstack/react-query';
import { Heart, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { meApi } from '@/api/endpoints/me';
import { queryKeys } from '@/api/queryKeys';
import { GlassLink } from '@/components/glass/GlassLink';
import { MixtapeFormDialog } from '@/features/mixtapes/MixtapeFormDialog';
import { cn } from '@/lib/cn';
import { plural } from '@/lib/format';
import { useAuthStore } from '@/stores/auth';
import { CHIPS, LOAD_CAP, type Chip, type CollectionRow, type Sort } from './rows';
import { useCollection } from './useCollection';

const EMPTY: Record<Chip, string> = {
  mixtapes: 'Mixtapes you make or join show up here.',
  albums: 'Albums you save show up here.',
  artists: 'Artists you follow show up here.',
};

type Props = {
  /** Called when a link is followed (the phone menu closes). */
  onNavigate?: () => void;
};

/**
 * "Your tapes" (FRONTEND_ITERATIVE 3): the signed-in user's mixtapes, saved albums and followed
 * artists, with Liked tracks pinned on top. The full Library page stays for the long view.
 * Guests get an invitation to log in instead.
 */
export function Collection({ onNavigate }: Props) {
  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  // A plain block: the panel around it (an <aside>) or the Menu dialog names it.
  return (
    <div className="flex flex-col gap-3">
      <Header loggedIn={loggedIn} onNavigate={onNavigate} />
      {loggedIn ? <Lists onNavigate={onNavigate} /> : <GuestNote />}
    </div>
  );
}

function Header({ loggedIn, onNavigate }: Props & { loggedIn: boolean }) {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  return (
    <div className="flex items-center justify-between gap-2 pl-2">
      <h2 className="text-lg">
        {loggedIn ? (
          <Link to="/library" onClick={onNavigate} className="hover:underline">
            Your tapes
          </Link>
        ) : (
          'Your tapes'
        )}
      </h2>
      {loggedIn && (
        <>
          <button
            type="button"
            onClick={() => setCreating(true)}
            aria-label="Create mixtape"
            title="Create mixtape"
            className="grid size-11 place-items-center rounded-full text-muted hover:bg-paper/8 hover:text-paper"
          >
            <Plus size={20} />
          </button>
          <MixtapeFormDialog
            open={creating}
            onClose={() => setCreating(false)}
            onSaved={(m) => {
              onNavigate?.();
              navigate(`/mixtape/${m.id}`);
            }}
          />
        </>
      )}
    </div>
  );
}

function GuestNote() {
  return (
    <div className="flex flex-col gap-3 px-2">
      <p className="text-sm text-muted">
        Log in to keep your mixtapes, saved albums and the artists you follow here.
      </p>
      <div className="flex gap-2">
        <GlassLink to="/login">Log in</GlassLink>
        <GlassLink to="/register" tone="primary">
          Sign up
        </GlassLink>
      </div>
    </div>
  );
}

function Lists({ onNavigate }: Props) {
  const [chip, setChip] = useState<Chip>('mixtapes');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const filterId = useId();
  const list = useCollection(chip, filter, sort);
  const label = CHIPS.find((c) => c.id === chip)!.label.toLowerCase();
  const filtering = filter.trim() !== '';

  return (
    <>
      <div className="px-2">
        <GlassSegmented
          label="Show"
          options={CHIPS.map((c) => ({ value: c.id, label: c.label }))}
          value={chip}
          onChange={(v) => setChip(v as Chip)}
        />
      </div>
      <div className="flex items-center gap-2 px-2">
        <label htmlFor={filterId} className="sr-only">
          Filter your {label}
        </label>
        <input
          id={filterId}
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter"
          className="min-h-9 min-w-0 flex-1 rounded-full border border-paper/12 bg-ink/70 px-3 text-sm placeholder:text-muted"
        />
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          className="min-h-9 rounded-full border border-paper/12 bg-ink/70 px-2 text-sm"
        >
          <option value="recent">Recent</option>
          <option value="az">A to Z</option>
        </select>
      </div>

      <ul className="flex flex-col">
        {!filtering && <LikedRow onNavigate={onNavigate} />}
        {list.rows.map((row) => (
          <li key={row.id}>
            <Row row={row} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>

      <Status
        list={list}
        empty={filtering ? `No ${label} match “${filter.trim()}”.` : EMPTY[chip]}
        label={label}
      />
      {!list.loadingAll && !filtering && sort === 'recent' && list.query.hasNextPage && (
        <GlassButton
          onClick={() => void list.query.fetchNextPage()}
          disabled={list.query.isFetchingNextPage}
          className="mx-2"
        >
          {list.query.isFetchingNextPage ? 'Loading…' : 'Show more'}
        </GlassButton>
      )}
    </>
  );
}

/** Loading, error, empty and "only part searched" lines under the list. */
function Status({
  list,
  empty,
  label,
}: {
  list: ReturnType<typeof useCollection>;
  empty: string;
  label: string;
}) {
  const { query } = list;
  if (query.isPending)
    return (
      <ul aria-label={`Loading your ${label}`} className="flex flex-col gap-2 px-2">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="h-12 rounded-xl bg-paper/6" />
        ))}
      </ul>
    );
  if (query.isError)
    return (
      <p role="alert" className="px-2 text-sm text-danger">
        Your {label} did not load.{' '}
        <button type="button" onClick={() => void query.refetch()} className="underline">
          Try again
        </button>
      </p>
    );
  return (
    <div role="status" className="px-2 text-sm text-muted">
      {list.loadingAll && <p>Loading all your {label}…</p>}
      {!list.loadingAll && list.rows.length === 0 && <p>{empty}</p>}
      {list.capped && !list.loadingAll && (
        <p>
          Searched your first {LOAD_CAP} {label}. The{' '}
          <Link to="/library" className="underline">
            Library
          </Link>{' '}
          has them all.
        </p>
      )}
    </div>
  );
}

const ROW = 'glass-row flex min-h-14 items-center gap-3 px-2 py-1';

/** Liked tracks, pinned on top, with its count. */
function LikedRow({ onNavigate }: Props) {
  // The Library page's first page of liked tracks: same key, so one request serves both.
  const liked = useQuery({
    queryKey: queryKeys.library('liked tracks', 1),
    queryFn: () => meApi.likedTracks(1),
  });
  return (
    <li>
      {/* A plain link: NavLink would mark it current on every Library tab. */}
      <Link to="/library?tab=liked" onClick={onNavigate} className={ROW}>
        <span aria-hidden="true" className="h-12 w-3 shrink-0 rounded-sm bg-accent" />
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-paper/8">
          <Heart size={20} className="fill-accent text-accent" aria-hidden />
        </span>
        <RowText
          title="Liked tracks"
          meta={liked.data ? plural(liked.data.meta.total, 'track') : 'Tracks'}
        />
      </Link>
    </li>
  );
}

function Row({ row, onNavigate }: { row: CollectionRow } & Props) {
  const shape = row.round ? 'rounded-full' : 'rounded-xl';
  return (
    // NavLink marks the page on screen (aria-current), which glass-row tints.
    <NavLink to={row.to} end onClick={onNavigate} className={ROW}>
      {/* A 2D spine: the tape seen edge-on, in its colour (the rack's spines come in R5). */}
      <span
        aria-hidden="true"
        className="h-12 w-3 shrink-0 rounded-sm shadow-[inset_0_0_0_1px_rgb(255_255_255/0.15)]"
        style={{ background: row.color ?? 'transparent' }}
      />
      {row.imageUrl ? (
        <img src={row.imageUrl} alt="" className={cn('size-12 shrink-0 object-cover', shape)} />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            'grid size-12 shrink-0 place-items-center bg-paper/8 text-lg font-bold',
            shape,
          )}
        >
          {row.title.charAt(0).toUpperCase()}
        </span>
      )}
      <RowText title={row.title} meta={row.meta} />
    </NavLink>
  );
}

function RowText({ title, meta }: { title: string; meta: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate font-medium">{title}</span>
      {/* Read as "Night bus, 12 tracks", not "Night bus12 tracks". */}
      <span className="sr-only">, </span>
      <span className="block truncate text-sm text-muted">{meta}</span>
    </span>
  );
}
