import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { meApi, type HistoryFilters } from '@/api/endpoints/me';
import { queryKeys } from '@/api/queryKeys';
import { Button } from '@/components/Button';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TrackListSkeleton } from '@/components/Skeleton';
import { formatDateTime, formatDuration, plural } from '@/lib/format';
import { playerStore } from '@/stores/player';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const field = 'rounded-xl border border-paper/12 bg-ink/70 px-2 py-1';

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
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl">History</h1>
        <form
          key={url.toString()}
          onSubmit={apply}
          aria-label="History filters"
          className="flex flex-wrap items-end gap-3 text-sm"
        >
          <label className="flex flex-col gap-1">
            From <input type="date" name="from" defaultValue={filters.from} className={field} />
          </label>
          <label className="flex flex-col gap-1">
            To <input type="date" name="to" defaultValue={filters.to} className={field} />
          </label>
          <label className="flex flex-col gap-1">
            Genre
            <select name="genreId" defaultValue={filters.genreId ?? ''} className={field}>
              <option value="">All genres</option>
              {genres.data?.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit">Filter</Button>
          <Button type="button" variant="ghost" onClick={() => write({})}>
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
          <p className="text-muted-foreground">No plays for these filters.</p>
        )}
        <ol className="flex flex-col">
          {items.map((item, i) => (
            <li
              key={item.playId}
              className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 glass-row px-2 py-2"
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
                className="grid size-8 place-items-center rounded-full hover:bg-paper/8 hover:text-paper"
              >
                <Play size={16} />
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
  );
}

function TopFive() {
  const top = useQuery({ queryKey: queryKeys.top, queryFn: meApi.top });
  return (
    <aside aria-labelledby="top-five" className="flex flex-col gap-4">
      <h2 id="top-five" className="text-2xl">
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
            <h3 className="mb-1 text-lg">Tracks</h3>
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
            <h3 className="mb-1 text-lg">Artists</h3>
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
