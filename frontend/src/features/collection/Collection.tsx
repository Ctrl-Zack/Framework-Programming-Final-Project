import { useQuery } from '@tanstack/react-query';
import { Heart, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { meApi } from '@/api/endpoints/me';
import { queryKeys } from '@/api/queryKeys';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { Artwork } from '@/components/Artwork';
import { ChipGroup } from '@/components/ChipGroup';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { MixtapeFormDialog } from '@/features/mixtapes/MixtapeFormDialog';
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
 * "Your library" (SHADCN_PLAN S1): the signed-in user's mixtapes, saved albums and followed
 * artists, with Liked tracks pinned on top. The full Library page stays for the long view.
 * Guests get an invitation to log in instead.
 */
export function Collection({ onNavigate }: Props) {
  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  // A plain block: the panel around it (an <aside>) or the Menu sheet names it.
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
      <h2 className="text-base font-bold">
        {loggedIn ? (
          <Link to="/library" onClick={onNavigate} className="hover:underline">
            Your library
          </Link>
        ) : (
          'Your library'
        )}
      </h2>
      {loggedIn && (
        <>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCreating(true)}
            aria-label="Create mixtape"
            title="Create mixtape"
            className="rounded-full text-muted-foreground hover:text-foreground"
          >
            <Plus className="size-5" />
          </Button>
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
    <div className="flex flex-col gap-3 rounded-lg bg-secondary/60 p-4">
      <p className="text-sm text-muted-foreground">
        Log in to keep your mixtapes, saved albums and the artists you follow here.
      </p>
      <div className="flex gap-2">
        <Button asChild variant="outline" size="sm" className="rounded-full px-3">
          <Link to="/login">Log in</Link>
        </Button>
        <Button asChild size="sm" className="rounded-full px-3">
          <Link to="/register">Sign up</Link>
        </Button>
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
        <ChipGroup
          label="Show"
          options={CHIPS.map((c) => ({ value: c.id, label: c.label }))}
          value={chip}
          onChange={setChip}
        />
      </div>
      <div className="flex items-center gap-2 px-2">
        <label htmlFor={filterId} className="sr-only">
          Filter your {label}
        </label>
        <Input
          id={filterId}
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter"
          className="h-8 min-w-0 flex-1"
        />
        <NativeSelect
          aria-label="Sort"
          size="sm"
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
        >
          <NativeSelectOption value="recent">Recent</NativeSelectOption>
          <NativeSelectOption value="az">A to Z</NativeSelectOption>
        </NativeSelect>
      </div>

      {/* Keyed by chip: switching lists replaces the rows at once, filtering animates them. */}
      <AnimatedList key={chip} className="flex flex-col">
        {!filtering && (
          <AnimatedItem key="liked">
            <LikedRow onNavigate={onNavigate} />
          </AnimatedItem>
        )}
        {list.rows.map((row) => (
          <AnimatedItem key={row.id}>
            <Row row={row} onNavigate={onNavigate} />
          </AnimatedItem>
        ))}
      </AnimatedList>

      <Status
        list={list}
        empty={filtering ? `No ${label} match “${filter.trim()}”.` : EMPTY[chip]}
        label={label}
      />
      {!list.loadingAll && !filtering && sort === 'recent' && list.query.hasNextPage && (
        <Button
          variant="ghost"
          onClick={() => void list.query.fetchNextPage()}
          disabled={list.query.isFetchingNextPage}
          className="mx-2"
        >
          {list.query.isFetchingNextPage ? 'Loading…' : 'Show more'}
        </Button>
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
          <li key={i} className="flex items-center gap-3">
            <Skeleton className="size-12 rounded-md" />
            <Skeleton className="h-4 flex-1" />
          </li>
        ))}
      </ul>
    );
  if (query.isError)
    return (
      <p role="alert" className="px-2 text-sm text-destructive">
        Your {label} did not load.{' '}
        <button type="button" onClick={() => void query.refetch()} className="underline">
          Try again
        </button>
      </p>
    );
  return (
    <div role="status" className="px-2 text-sm text-muted-foreground">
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

/** A row of the list: tinted on hover and when its page is on screen (aria-current). */
const ROW =
  'flex min-h-14 items-center gap-3 rounded-md px-2 py-1 transition-colors hover:bg-accent/60 aria-[current=page]:bg-accent active:bg-accent';

/** Liked tracks, pinned on top, with its count. */
function LikedRow({ onNavigate }: Props) {
  // The Library page's first page of liked tracks: same key, so one request serves both.
  const liked = useQuery({
    queryKey: queryKeys.library('liked tracks', 1),
    queryFn: () => meApi.likedTracks(1),
  });
  return (
    // A plain link: NavLink would mark it current on every Library tab.
    <Link to="/library?tab=liked" onClick={onNavigate} className={ROW}>
      <span
        aria-hidden="true"
        className="grid size-12 shrink-0 place-items-center rounded-md bg-linear-to-br from-primary to-primary/40"
      >
        <Heart className="size-5 fill-primary-foreground text-primary-foreground" />
      </span>
      <RowText
        title="Liked tracks"
        meta={liked.data ? plural(liked.data.meta.total, 'track') : 'Tracks'}
      />
    </Link>
  );
}

function Row({ row, onNavigate }: { row: CollectionRow } & Props) {
  return (
    <NavLink to={row.to} end onClick={onNavigate} className={ROW}>
      <Artwork
        src={row.imageUrl}
        name={row.title}
        color={row.color}
        shape={row.round ? 'round' : 'square'}
        className="size-12"
      />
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
      <span className="block truncate text-sm text-muted-foreground">{meta}</span>
    </span>
  );
}
