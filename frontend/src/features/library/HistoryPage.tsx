import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { meApi, type HistoryFilters } from '@/api/endpoints/me';
import { queryKeys } from '@/api/queryKeys';
import { Artwork } from '@/components/Artwork';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TrackListSkeleton } from '@/components/Skeleton';
import { formatDateTime, formatDuration, plural } from '@/lib/format';
import { LIST_ROW } from '@/lib/styles';
import { cn } from '@/lib/utils';
import { playerStore } from '@/stores/player';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Play history with date and genre filters, plus "my top 5" of the last 30 days (US-09). */
export function HistoryPage() {
  const [url, setUrl] = useSearchParams();
  const filters: HistoryFilters = {
    from: DAY.test(url.get('from') ?? '') ? url.get('from')! : undefined,
    to: DAY.test(url.get('to') ?? '') ? url.get('to')! : undefined,
    genreId: Number(url.get('genreId')) || undefined,
  };
  const page = Math.max(1, Number(url.get('page')) || 1);
  const history = useQuery({
    queryKey: queryKeys.history(filters, page),
    queryFn: () => meApi.history(filters, page),
    placeholderData: keepPreviousData,
  });
  const genres = useQuery({
    queryKey: queryKeys.genres,
    queryFn: catalogApi.genres,
    staleTime: Infinity,
  });

  const write = (next: HistoryFilters & { page?: number }) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) params.set(k, String(v));
    setUrl(params);
  };
  const apply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    write({
      from: String(data.get('from') || '') || undefined,
      to: String(data.get('to') || '') || undefined,
      genreId: Number(data.get('genreId')) || undefined,
    });
  };
  const items = history.data?.data ?? [];

  return (
    // Side by side only when the page panel itself is wide (container query, not the window:
    // the panels beside it take room too).
    <div className="@container">
      <div className="grid gap-8 @3xl:grid-cols-[1fr_18rem]">
        <section className="flex flex-col gap-4">
          <h1 className="text-3xl font-bold tracking-tight">History</h1>
          <form
            key={url.toString()}
            onSubmit={apply}
            aria-label="History filters"
            className="flex flex-wrap items-end gap-3 text-sm"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="history-from">From</Label>
              <Input id="history-from" type="date" name="from" defaultValue={filters.from} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="history-to">To</Label>
              <Input id="history-to" type="date" name="to" defaultValue={filters.to} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="history-genre">Genre</Label>
              <NativeSelect id="history-genre" name="genreId" defaultValue={filters.genreId ?? ''}>
                <NativeSelectOption value="">All genres</NativeSelectOption>
                {genres.data?.map((g) => (
                  <NativeSelectOption key={g.id} value={g.id}>
                    {g.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit">Filter</Button>
            <Button type="button" variant="secondary" onClick={() => write({})}>
              Clear
            </Button>
          </form>

          <QueryState
            isPending={history.isPending}
            error={history.error}
            what="history"
            skeleton={<TrackListSkeleton />}
          />
          {history.data?.meta.total === 0 && (
            <EmptyState title="No plays">Nothing was played with these filters.</EmptyState>
          )}
          <ol className="flex flex-col">
            {items.map((item, i) => (
              <li
                key={item.playId}
                className={cn(
                  'group grid grid-cols-[2.5rem_1fr_auto] items-center gap-3',
                  LIST_ROW,
                )}
              >
                <button
                  type="button"
                  onClick={() =>
                    playerStore.getState().playList(
                      items.map((x) => x.track),
                      i,
                    )
                  }
                  aria-label={`Play ${item.track.title}`}
                  className="relative size-10 overflow-hidden rounded active:scale-95"
                >
                  <Artwork
                    src={item.track.album.coverUrl}
                    name={item.track.album.title}
                    color={item.track.album.cassette.color}
                    className="size-10 rounded"
                  />
                  {/* The play icon appears over the artwork on hover. */}
                  <span className="absolute inset-0 grid place-items-center bg-black/50 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <Play className="size-4 fill-current" />
                  </span>
                </button>
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.track.title}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    <Link to={`/artist/${item.track.artist.slug}`} className="hover:underline">
                      {item.track.artist.artistName}
                    </Link>{' '}
                    ·{' '}
                    <Link to={`/album/${item.track.album.id}`} className="hover:underline">
                      {item.track.album.title}
                    </Link>
                  </p>
                </div>
                <p className="text-right text-sm text-muted-foreground">
                  {formatDateTime(item.playedAt)}
                  <br />
                  listened {formatDuration(item.listenedSec)}
                </p>
              </li>
            ))}
          </ol>
          {history.data && (
            <Pagination
              page={history.data.meta.page}
              totalPages={history.data.meta.totalPages}
              onPage={(p) => write({ ...filters, page: p })}
            />
          )}
        </section>
        <TopFive />
      </div>
    </div>
  );
}

function TopFive() {
  const top = useQuery({ queryKey: queryKeys.top, queryFn: meApi.top });
  return (
    <aside
      aria-labelledby="top-five"
      className="flex flex-col gap-4 self-start rounded-lg bg-secondary/50 p-4"
    >
      <h2 id="top-five" className="text-xl font-bold tracking-tight">
        My top 5 <span className="text-sm font-normal text-muted-foreground">last 30 days</span>
      </h2>
      <QueryState
        isPending={top.isPending}
        error={top.error}
        what="top 5"
        skeleton={<TrackListSkeleton rows={5} />}
      />
      {top.data && (
        <>
          <div>
            <h3 className="mb-1 font-semibold">Tracks</h3>
            <ol className="flex flex-col gap-1 text-sm">
              {top.data.tracks.length === 0 && (
                <li className="text-muted-foreground">No plays yet.</li>
              )}
              {top.data.tracks.map(({ track, plays }, i) => (
                <li key={track.id} className="flex justify-between gap-2">
                  <span className="truncate">
                    {i + 1}. {track.title}{' '}
                    <span className="text-muted-foreground">· {track.artist.artistName}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">{plural(plays, 'play')}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h3 className="mb-1 font-semibold">Artists</h3>
            <ol className="flex flex-col gap-1 text-sm">
              {top.data.artists.length === 0 && (
                <li className="text-muted-foreground">No plays yet.</li>
              )}
              {top.data.artists.map(({ artist, plays }, i) => (
                <li key={artist.id} className="flex justify-between gap-2">
                  <Link to={`/artist/${artist.slug}`} className="truncate hover:underline">
                    {i + 1}. {artist.artistName}
                  </Link>
                  <span className="shrink-0 text-muted-foreground">{plural(plays, 'play')}</span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </aside>
  );
}
