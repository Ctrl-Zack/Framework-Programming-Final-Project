import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Inbox } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { adminApi, type ReleaseFilters } from '@/api/endpoints/admin';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumSummary, ReleaseStatus } from '@/api/types';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { Artwork } from '@/components/Artwork';
import { ChipGroup } from '@/components/ChipGroup';
import { EmptyState } from '@/components/EmptyState';
import { SelectField, TextField } from '@/components/FormField';
import { PageTitle } from '@/components/PageTitle';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { Card } from '@/components/ui/card';
import { NativeSelectOption } from '@/components/ui/native-select';
import { STATUS_LABEL, TYPE_LABEL } from '@/lib/labels';
import { duration, ease, fadeRise } from '@/lib/motion';
import { formatDate, plural } from '@/lib/format';
import { ModerationButtons } from './AdminAlbumActions';
import { FilterBar } from './FilterBar';
import { ReasonDialog } from './ReasonDialog';
import { useApprove, type ReasonAction } from './useModeration';

const STATUSES: ReleaseStatus[] = ['PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'TAKEN_DOWN'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function readFilters(url: URLSearchParams): ReleaseFilters {
  const day = (k: string) => (DAY.test(url.get(k) ?? '') ? url.get(k)! : undefined);
  return {
    status: STATUSES.find((s) => s === url.get('status')) ?? 'PENDING_REVIEW',
    genreId: Number(url.get('genreId')) || undefined,
    from: day('from'),
    to: day('to'),
  };
}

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
    if (params.get('status') === 'PENDING_REVIEW') params.delete('status');
    setUrl(params);
  };
  const apply = (d: FormData) =>
    write({
      genreId: Number(d.get('genreId')) || undefined,
      from: String(d.get('from') || '') || undefined,
      to: String(d.get('to') || '') || undefined,
      page: undefined,
    });

  return (
    <div className="flex flex-col gap-4">
      <PageTitle>Review queue</PageTitle>
      <ChipGroup
        label="Release status"
        options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
        value={filters.status}
        onChange={(s) => write({ status: s as (typeof STATUSES)[number], page: undefined })}
      />
      <FilterBar
        key={url.toString()}
        label="Queue filters"
        onSubmit={apply}
        onClear={() =>
          setUrl(filters.status === 'PENDING_REVIEW' ? {} : { status: filters.status })
        }
      >
        <SelectField
          label="Genre"
          name="genreId"
          defaultValue={filters.genreId ?? ''}
          className="w-44"
        >
          <NativeSelectOption value="">All genres</NativeSelectOption>
          {genres.data?.map((g) => (
            <NativeSelectOption key={g.id} value={g.id}>
              {g.name}
            </NativeSelectOption>
          ))}
        </SelectField>
        <TextField
          label="Submitted from"
          type="date"
          name="from"
          defaultValue={filters.from}
          className="w-40"
        />
        <TextField label="To" type="date" name="to" defaultValue={filters.to} className="w-40" />
      </FilterBar>

      <QueryState
        isPending={releases.isPending}
        error={releases.error}
        what="releases"
        skeleton={<TableSkeleton />}
      />
      {releases.data && (
        <AnimatePresence mode="wait" initial={false}>
          {releases.data.meta.total === 0 ? (
            <m.div key="empty" {...fadeRise}>
              <EmptyState icon={<Inbox />} title="Nothing here">
                No releases match this status and these filters.
              </EmptyState>
            </m.div>
          ) : (
            <m.div
              key="list"
              initial={false}
              exit={{ opacity: 0, transition: { duration: duration.quick, ease: ease.in } }}
            >
              <AnimatedList className="flex flex-col gap-2">
                {releases.data.data.map((album) => (
                  <AnimatedItem key={album.id}>
                    <ReleaseRow
                      album={album}
                      onAct={(action) => setActing({ id: album.id, title: album.title, action })}
                    />
                  </AnimatedItem>
                ))}
              </AnimatedList>
            </m.div>
          )}
        </AnimatePresence>
      )}
      {releases.data && (
        <Pagination
          page={releases.data.meta.page}
          totalPages={releases.data.meta.totalPages}
          onPage={(p) => write({ page: p })}
        />
      )}
      <ReasonDialog target={acting} onClose={() => setActing(null)} />
    </div>
  );
}

function ReleaseRow({
  album,
  onAct,
}: {
  album: AlbumSummary;
  onAct: (action: ReasonAction) => void;
}) {
  const approve = useApprove(album.id);
  return (
    <Card
      size="sm"
      className="grid grid-cols-[4rem_1fr] items-center gap-x-4 gap-y-3 px-3 @xl/main:grid-cols-[4rem_1fr_auto]"
    >
      <Artwork src={album.coverUrl} name={album.title} color={album.cassette.color} />
      <div className="min-w-0">
        <Link to={`/album/${album.id}`} className="font-semibold hover:underline">
          {album.title}
        </Link>
        <ul className="flex flex-wrap gap-x-3 text-muted-foreground">
          <li className="text-foreground">{album.artist.artistName}</li>
          <li>
            {TYPE_LABEL[album.type]}, {album.genre.name}
          </li>
          <li>{plural(album.trackCount, 'track')}</li>
          <li>Release {formatDate(album.releaseDate)}</li>
        </ul>
      </div>
      <div className="col-span-2 flex gap-2 @xl/main:col-span-1">
        <ModerationButtons
          status={album.status}
          approving={approve.isPending}
          onApprove={() => approve.mutate()}
          onAct={onAct}
        />
      </div>
    </Card>
  );
}
