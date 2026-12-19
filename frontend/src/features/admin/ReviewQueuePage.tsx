import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { adminApi, type ReleaseFilters } from '@/api/endpoints/admin';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumSummary, ReleaseStatus } from '@/api/types';
import { Button } from '@/components/Button';
import { CassetteCard2D } from '@/components/CassetteCard2D';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { STATUS_LABEL } from '@/features/studio/editRules';
import { cn } from '@/lib/cn';
import { formatDate, plural } from '@/lib/format';
import { toast } from '@/stores/ui';
import { ReasonDialog, type ReasonAction } from './ReasonDialog';

const STATUSES: ReleaseStatus[] = ['PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'TAKEN_DOWN'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const field = 'rounded-md border border-shelf-line bg-ink px-2 py-1';

/** Reads the queue filters from the URL; the API default status is PENDING_REVIEW. */
function readFilters(url: URLSearchParams): ReleaseFilters {
  const day = (k: string) => (DAY.test(url.get(k) ?? '') ? url.get(k)! : undefined);
  return {
    status: STATUSES.find((s) => s === url.get('status')) ?? 'PENDING_REVIEW',
    genreId: Number(url.get('genreId')) || undefined,
    from: day('from'),
    to: day('to'),
  };
}

/** Review queue (US-08): pending releases oldest first, filters, approve / reject; take down published ones. */
export function ReviewQueuePage() {
  const [url, setUrl] = useSearchParams();
  const filters = readFilters(url);
  const page = Math.max(1, Number(url.get('page')) || 1);
  const [acting, setActing] = useState<{ id: string; title: string; action: ReasonAction } | null>(
    null,
  );
  const releases = useQuery({
    queryKey: queryKeys.adminReleases(filters, page),
    queryFn: () => adminApi.releases(filters, page),
    placeholderData: keepPreviousData,
  });
  const genres = useQuery({
    queryKey: queryKeys.genres,
    queryFn: catalogApi.genres,
    staleTime: Infinity,
  });

  const write = (next: Partial<ReleaseFilters> & { page?: number }) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, ...next })) if (v) params.set(k, String(v));
    if (params.get('status') === 'PENDING_REVIEW') params.delete('status'); // the default
    setUrl(params);
  };
  const apply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    write({
      genreId: Number(d.get('genreId')) || undefined,
      from: String(d.get('from') || '') || undefined,
      to: String(d.get('to') || '') || undefined,
      page: undefined,
    });
  };

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl">Review queue</h1>
      <nav aria-label="Release status" className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === filters.status}
            onClick={() => write({ status: s, page: undefined })}
            className={cn(
              'rounded-full border px-3 py-1 text-sm',
              s === filters.status
                ? 'border-accent text-accent'
                : 'border-shelf-line text-muted hover:text-paper',
            )}
          >
            {STATUS_LABEL[s]}
          </button>
        ))}
      </nav>
      <form
        key={url.toString()}
        onSubmit={apply}
        aria-label="Queue filters"
        className="flex flex-wrap items-end gap-3 text-sm"
      >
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
        <label className="flex flex-col gap-1">
          Submitted from{' '}
          <input type="date" name="from" defaultValue={filters.from} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          to <input type="date" name="to" defaultValue={filters.to} className={field} />
        </label>
        <Button type="submit">Filter</Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() =>
            setUrl(filters.status === 'PENDING_REVIEW' ? {} : { status: filters.status })
          }
        >
          Clear
        </Button>
      </form>

      <QueryState
        isPending={releases.isPending}
        error={releases.error}
        what="releases"
        skeleton={<TableSkeleton />}
      />
      {releases.data?.meta.total === 0 && <p className="text-muted">Nothing here.</p>}
      <ul className="flex flex-col gap-2">
        {releases.data?.data.map((album) => (
          <ReleaseRow
            key={album.id}
            album={album}
            onAct={(action) => setActing({ id: album.id, title: album.title, action })}
          />
        ))}
      </ul>
      {releases.data && (
        <Pagination
          page={releases.data.meta.page}
          totalPages={releases.data.meta.totalPages}
          onPage={(p) => write({ page: p })}
        />
      )}
      <ReasonDialog target={acting} onClose={() => setActing(null)} />
    </section>
  );
}

function ReleaseRow({
  album,
  onAct,
}: {
  album: AlbumSummary;
  onAct: (action: ReasonAction) => void;
}) {
  const queryClient = useQueryClient();
  const approve = useMutation({
    mutationFn: () => adminApi.approve(album.id),
    onSuccess: (a) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      // A future release date stays hidden until the midnight job publishes it.
      toast(
        a.publishedAt
          ? `Published: ${a.title}`
          : `Approved: ${a.title} goes live on ${formatDate(a.releaseDate)}`,
      );
    },
    onError: (err) => toast(err.message, 'error'),
  });
  return (
    // Phones: the buttons move under the album.
    <li className="grid grid-cols-[5rem_1fr] items-center gap-4 rounded-lg border border-shelf-line p-3 sm:grid-cols-[5rem_1fr_auto]">
      <CassetteCard2D
        color={album.cassette.color}
        style={album.cassette.style}
        coverUrl={album.coverUrl}
      />
      <div className="min-w-0">
        <Link to={`/album/${album.id}`} className="font-semibold hover:underline">
          {album.title}
        </Link>
        <p className="truncate text-sm text-muted">
          {album.artist.artistName} · {album.type.toLowerCase()} · {album.genre.name} ·{' '}
          {plural(album.trackCount, 'track')} · release {formatDate(album.releaseDate)}
        </p>
      </div>
      <div className="col-span-2 flex gap-2 sm:col-span-1">
        {album.status === 'PENDING_REVIEW' && (
          <>
            <Button onClick={() => approve.mutate()} loading={approve.isPending}>
              Approve
            </Button>
            <Button variant="ghost" onClick={() => onAct('reject')}>
              Reject
            </Button>
          </>
        )}
        {album.status === 'PUBLISHED' && (
          <Button
            variant="ghost"
            onClick={() => onAct('takedown')}
            className="border-danger text-danger"
          >
            Take down
          </Button>
        )}
      </div>
    </li>
  );
}
