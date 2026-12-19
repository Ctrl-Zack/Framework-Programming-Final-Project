import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { meApi } from '@/api/endpoints/me';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { Paginated } from '@/api/types';
import type { QueryKey } from '@tanstack/react-query';
import { Button } from '@/components/Button';
import { ArtistCard, CardGrid, PlaylistCard } from '@/components/Cards';
import { Pagination } from '@/components/Pagination';
import { CardGridSkeleton, TrackListSkeleton } from '@/components/Skeleton';
import { TapeShelf } from '@/components/TapeShelf';
import { QueryState } from '@/components/QueryState';
import { MixtapeFormDialog } from '@/features/mixtapes/MixtapeFormDialog';
import { TrackList } from '@/features/player/TrackList';
import { cn } from '@/lib/cn';

const TABS = [
  { id: 'liked', label: 'Liked tracks' },
  { id: 'albums', label: 'Saved albums' },
  { id: 'artists', label: 'Following' },
  { id: 'mixtapes', label: 'My mixtapes' },
  { id: 'shared', label: 'Shared with me' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** The tape shelf (US-09): every library list, paginated, tab and page kept in the URL. */
export function LibraryPage() {
  const [url, setUrl] = useSearchParams();
  const tab: Tab = TABS.some((t) => t.id === url.get('tab')) ? (url.get('tab') as Tab) : 'liked';
  const page = Math.max(1, Number(url.get('page')) || 1);
  const setPage = (p: number) => setUrl({ tab, page: String(p) });

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl">Library</h1>
      <nav aria-label="Library lists" className="flex flex-wrap gap-1 border-b border-shelf-line">
        {TABS.map((t) => (
          <Link
            key={t.id}
            to={`?tab=${t.id}`}
            aria-current={t.id === tab ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 px-4 py-2',
              t.id === tab
                ? 'border-accent text-accent'
                : 'border-transparent text-muted hover:text-paper',
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === 'liked' && <LikedTracks page={page} onPage={setPage} />}
      {tab === 'albums' && <SavedAlbums page={page} onPage={setPage} />}
      {tab === 'artists' && <Following page={page} onPage={setPage} />}
      {tab === 'mixtapes' && <Mixtapes scope="owned" page={page} onPage={setPage} />}
      {tab === 'shared' && <Mixtapes scope="shared" page={page} onPage={setPage} />}
    </section>
  );
}

type ListProps = { page: number; onPage: (page: number) => void };

/** Loads one page of a library list and renders loading, empty and pagination states around it. */
function PagedList<T>({
  name,
  queryKey,
  page,
  onPage,
  load,
  empty,
  render,
  skeleton,
}: ListProps & {
  name: string;
  /** Defaults to the library list key; mixtape lists use the my-mixtapes key, so their changes refresh them. */
  queryKey?: QueryKey;
  load: (page: number) => Promise<Paginated<T>>;
  empty: string;
  render: (items: T[]) => React.ReactNode;
  /** The shape of the list while it loads. */
  skeleton: React.ReactNode;
}) {
  const list = useQuery({
    queryKey: queryKey ?? queryKeys.library(name, page),
    queryFn: () => load(page),
    placeholderData: keepPreviousData,
  });
  if (!list.data)
    return (
      <QueryState isPending={list.isPending} error={list.error} what={name} skeleton={skeleton} />
    );
  if (list.data.meta.total === 0) return <p className="text-muted">{empty}</p>;
  return (
    <>
      {render(list.data.data)}
      <Pagination
        page={list.data.meta.page}
        totalPages={list.data.meta.totalPages}
        onPage={onPage}
      />
    </>
  );
}

const LikedTracks = (p: ListProps) => (
  <PagedList
    {...p}
    name="liked tracks"
    skeleton={<TrackListSkeleton />}
    load={meApi.likedTracks}
    empty="Tracks you like show up here."
    render={(tracks) => <TrackList tracks={tracks} />}
  />
);

const SavedAlbums = (p: ListProps) => (
  <PagedList
    {...p}
    name="saved albums"
    skeleton={<CardGridSkeleton />}
    load={meApi.savedAlbums}
    empty="Albums you save show up here."
    render={(albums) => <TapeShelf albums={albums} label="Saved albums" />}
  />
);

const Following = (p: ListProps) => (
  <PagedList
    {...p}
    name="followed artists"
    skeleton={<CardGridSkeleton round />}
    load={meApi.following}
    empty="Artists you follow show up here."
    render={(artists) => (
      <CardGrid>
        {artists.map((a) => (
          <ArtistCard key={a.id} artist={a} />
        ))}
      </CardGrid>
    )}
  />
);

function Mixtapes({ scope, ...p }: ListProps & { scope: 'owned' | 'shared' }) {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  return (
    <>
      {scope === 'owned' && (
        <Button className="self-start" onClick={() => setCreating(true)}>
          <Plus size={16} /> New mixtape
        </Button>
      )}
      <PagedList
        {...p}
        name={`${scope} mixtapes`}
        skeleton={<CardGridSkeleton />}
        queryKey={queryKeys.myPlaylistsPage(scope, p.page)}
        load={(page) => playlistsApi.mine(scope, page)}
        empty={
          scope === 'owned'
            ? 'Make your first mixtape.'
            : 'Mixtapes others share with you show up here.'
        }
        render={(mixtapes) => (
          <CardGrid>
            {mixtapes.map((m) => (
              <PlaylistCard key={m.id} playlist={m} />
            ))}
          </CardGrid>
        )}
      />
      <MixtapeFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(m) => navigate(`/mixtape/${m.id}`)}
      />
    </>
  );
}
