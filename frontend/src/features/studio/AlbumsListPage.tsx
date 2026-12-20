import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Disc3, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { studioApi, type AlbumFields } from '@/api/endpoints/studio';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumSummary, ReleaseStatus } from '@/api/types';
import { Button } from '@/components/ui/button';
import { CardGrid } from '@/components/Cards';
import { EmptyState } from '@/components/EmptyState';
import { MediaCard } from '@/components/MediaCard';
import { NavTabs } from '@/components/NavTabs';
import { PageTitle } from '@/components/PageTitle';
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
      <PageTitle
        action={
          <Button onClick={() => setCreating(true)}>
            <Plus /> New album
          </Button>
        }
      >
        Releases
      </PageTitle>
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
        <EmptyState icon={<Disc3 />} title="No releases here yet">
          {status ? 'No album has this status.' : 'Create an album to start a release.'}
        </EmptyState>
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

/** A release as a card: artwork, title, then status, type and track count. */
function StudioAlbumCard({ album }: { album: AlbumSummary }) {
  return (
    <MediaCard
      to={`/studio/albums/${album.id}`}
      title={album.title}
      imageUrl={album.coverUrl}
      color={album.cassette.color}
      subtitle={
        // Each part keeps to one line and the row wraps between them (audit F21).
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 whitespace-nowrap">
          {album.status && <StatusBadge status={album.status} />}
          <span>{TYPE_LABEL[album.type]}</span>
          <span>{plural(album.trackCount, 'track')}</span>
        </span>
      }
    />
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
