import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { studioApi, type AlbumFields } from '@/api/endpoints/studio';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumSummary, ReleaseStatus } from '@/api/types';
import { Button } from '@/components/Button';
import { CardGrid } from '@/components/Cards';
import { CassetteCard2D } from '@/components/CassetteCard2D';
import { Dialog } from '@/components/Dialog';
import { FormAlert } from '@/components/FormAlert';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { cn } from '@/lib/cn';
import { plural } from '@/lib/format';
import { AlbumForm } from './AlbumForm';
import { STATUS_LABEL } from './editRules';
import { StatusBadge } from './StudioLayout';

const STATUSES = Object.keys(STATUS_LABEL) as ReleaseStatus[];

/** The artist's releases by status, with "New album" (US-07, US-11). */
export function AlbumsListPage() {
  const [url, setUrl] = useSearchParams();
  const status = STATUSES.find((s) => s === url.get('status'));
  const page = Math.max(1, Number(url.get('page')) || 1);
  const [creating, setCreating] = useState(false);
  const albums = useQuery({
    queryKey: queryKeys.myAlbumsPage(status ?? 'all', page),
    queryFn: () => studioApi.myAlbums(status, page),
    placeholderData: keepPreviousData,
  });

  const filter = (s?: ReleaseStatus) => (
    <Link
      key={s ?? 'all'}
      to={s ? `?status=${s}` : '?'}
      aria-current={s === status ? 'page' : undefined}
      className={cn(
        'rounded-full border px-3 py-1 text-sm',
        s === status
          ? 'border-accent text-accent'
          : 'border-shelf-line text-muted hover:text-paper',
      )}
    >
      {s ? STATUS_LABEL[s] : 'All'}
    </Link>
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Releases</h1>
        <Button onClick={() => setCreating(true)}>
          <Plus size={16} /> New album
        </Button>
      </div>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {filter()}
        {STATUSES.map(filter)}
      </nav>
      <QueryState
        isPending={albums.isPending}
        error={albums.error}
        what="releases"
        skeleton={<TableSkeleton />}
      />
      {albums.data?.meta.total === 0 && <p className="text-muted">No releases here yet.</p>}
      <CardGrid>
        {albums.data?.data.map((a) => (
          <StudioAlbumCard key={a.id} album={a} />
        ))}
      </CardGrid>
      {albums.data && (
        <Pagination
          page={albums.data.meta.page}
          totalPages={albums.data.meta.totalPages}
          onPage={(p) => setUrl({ ...(status ? { status } : {}), page: String(p) })}
        />
      )}
      <CreateAlbumDialog open={creating} onClose={() => setCreating(false)} />
    </section>
  );
}

function StudioAlbumCard({ album }: { album: AlbumSummary }) {
  return (
    <Link
      to={`/studio/albums/${album.id}`}
      className="group flex flex-col gap-2 rounded-lg p-2 hover:bg-shelf"
    >
      <CassetteCard2D
        color={album.cassette.color}
        style={album.cassette.style}
        coverUrl={album.coverUrl}
      />
      <p className="truncate font-semibold group-hover:underline">{album.title}</p>
      <div className="flex items-center gap-2 text-sm text-muted">
        {album.status && <StatusBadge status={album.status} />}
        <span>
          {album.type.toLowerCase()} · {plural(album.trackCount, 'track')}
        </span>
      </div>
    </Link>
  );
}

function CreateAlbumDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: (fields: AlbumFields) => studioApi.createAlbum(fields),
    onSuccess: (album) => {
      queryClient.setQueryData(queryKeys.album(album.id), album);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myAlbums });
      navigate(`/studio/albums/${album.id}`);
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title="New album" wide>
      <FormAlert error={create.error} />
      {/* Creating sends every field, so the partial type is complete here. */}
      <AlbumForm
        inDialog
        saving={create.isPending}
        onSave={(f) => create.mutate(f as AlbumFields)}
      />
    </Dialog>
  );
}
