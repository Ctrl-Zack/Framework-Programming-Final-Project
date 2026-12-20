import { NavTabs } from '@/components/NavTabs';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { studioApi, type AlbumFields } from '@/api/endpoints/studio';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumSummary, ReleaseStatus } from '@/api/types';
import { Button } from '@/components/ui/button';
import { CardGrid } from '@/components/Cards';
import { Artwork } from '@/components/Artwork';
import { Modal } from '@/components/Modal';
import { FormAlert } from '@/components/FormAlert';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { plural } from '@/lib/format';
import { AlbumForm } from './AlbumForm';
import { STATUS_LABEL, TYPE_LABEL } from '@/lib/labels';
import { StatusBadge } from '@/components/StatusBadge';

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

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Releases</h1>
        <Button onClick={() => setCreating(true)}>
          <Plus size={16} /> New album
        </Button>
      </div>
      <NavTabs
        label="Filter by status"
        tabs={[undefined, ...STATUSES].map((s) => ({
          to: s ? `?status=${s}` : '?',
          label: s ? STATUS_LABEL[s] : 'All',
          current: s === status,
        }))}
      />
      <QueryState
        isPending={albums.isPending}
        error={albums.error}
        what="releases"
        skeleton={<TableSkeleton />}
      />
      {albums.data?.meta.total === 0 && (
        <p className="text-muted-foreground">No releases here yet.</p>
      )}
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
      className="group rounded-md transition-colors hover:bg-accent/60 flex flex-col gap-2 p-2"
    >
      <Artwork
        src={album.coverUrl}
        name={album.title}
        color={album.cassette.color}
        className="w-full"
      />
      <p className="truncate font-semibold group-hover:underline">{album.title}</p>
      {/* Each part keeps to one line and the row wraps between them (audit F21). */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm whitespace-nowrap text-muted-foreground">
        {album.status && <StatusBadge status={album.status} />}
        <span>{TYPE_LABEL[album.type]}</span>
        <span>{plural(album.trackCount, 'track')}</span>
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
    <Modal open={open} onClose={onClose} title="New album" wide>
      <FormAlert error={create.error} />
      {/* Creating sends every field, so the partial type is complete here. */}
      <AlbumForm saving={create.isPending} onSave={(f) => create.mutate(f as AlbumFields)} />
    </Modal>
  );
}
