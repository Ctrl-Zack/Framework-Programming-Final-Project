import { useQuery } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  browseApi,
  type SearchParams,
  type SearchResult,
  type SearchType,
} from '@/api/endpoints/browse';
import { queryKeys } from '@/api/queryKeys';
import { AlbumCard, ArtistCard, CardGrid, PlaylistCard } from '@/components/Cards';
import { EmptyState } from '@/components/EmptyState';
import { NavTabs } from '@/components/NavTabs';
import { Pagination } from '@/components/Pagination';
import { Section } from '@/components/Section';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { QueryState } from '@/components/QueryState';
import { CardGridSkeleton, TrackListSkeleton } from '@/components/Skeleton';
import { TrackList } from '@/features/player/TrackList';
import { cn } from '@/lib/utils';
import { FilterPanel } from './FilterPanel';
import { readSearch, sameTabPlaceholder, SEARCH_TYPES, SORTS, writeSearch } from './searchParams';
import { PageTitle } from '@/components/PageTitle';

const TAB_LABELS: Record<SearchType, string> = {
  all: 'All',
  tracks: 'Tracks',
  albums: 'Albums',
  artists: 'Artists',
  playlists: 'Mixtapes',
};

/** Search with URL-synced query, type tabs, track filters, sorting and pagination (US-03). */
export function SearchPage() {
  const [url, setUrl] = useSearchParams();
  const { type, params } = readSearch(url);
  // The current sort and its default order, so the menus show what the API really does.
  const sort =
    type === 'all'
      ? SORTS.tracks[0]!
      : (SORTS[type].find((s) => s.value === params.sort) ?? SORTS[type][0]!);
  const results = useQuery({
    queryKey: queryKeys.search(type, params),
    queryFn: () => browseApi.search(type, params),
    placeholderData: sameTabPlaceholder(type), // keep the old page visible, but not across tabs
  });

  /** Changes some parameters; any change other than the page goes back to page 1. */
  const update = (changes: Partial<SearchParams>, nextType: SearchType = type) => {
    const page = 'page' in changes ? changes.page : 1;
    setUrl(writeSearch(nextType, { ...params, ...changes, page }));
  };
  const onQuery = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    update({ q: new FormData(e.currentTarget).get('q')?.toString().trim() || undefined });
  };

  return (
    <div className="flex flex-col gap-4">
      <PageTitle>Search</PageTitle>
      <form role="search" onSubmit={onQuery} className="relative w-full max-w-lg">
        <label htmlFor="search-q" className="sr-only">
          Search
        </label>
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id="search-q"
          name="q"
          type="search"
          key={params.q ?? ''}
          defaultValue={params.q}
          placeholder="Title, artist name or mixtape"
          className="h-11 rounded-full bg-secondary pl-9"
        />
      </form>

      <NavTabs
        label="Result type"
        tabs={SEARCH_TYPES.map((t) => ({
          to: `?${writeSearch(t, { q: params.q }).toString()}`,
          label: TAB_LABELS[t],
          current: t === type,
        }))}
      />

      {type === 'tracks' && <FilterPanel params={params} onApply={(f) => update(f)} />}
      {type !== 'all' && (
        <label className="flex items-center gap-2 self-end text-sm">
          Sort by
          <NativeSelect
            size="sm"
            value={sort.value}
            // A new sort starts in its own default direction.
            onChange={(e) => update({ sort: e.target.value, order: undefined })}
          >
            {SORTS[type].map((s) => (
              <NativeSelectOption key={s.value} value={s.value}>
                {s.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <NativeSelect
            size="sm"
            value={params.order ?? sort.order}
            onChange={(e) => update({ order: e.target.value as 'asc' | 'desc' })}
            aria-label="Order"
          >
            <NativeSelectOption value="desc">Descending</NativeSelectOption>
            <NativeSelectOption value="asc">Ascending</NativeSelectOption>
          </NativeSelect>
        </label>
      )}

      <QueryState
        isPending={results.isPending}
        error={results.error}
        what="results"
        // Track lists for tracks and "all"; card grids for albums, artists and mixtapes.
        skeleton={
          type === 'all' || type === 'tracks' ? (
            <TrackListSkeleton />
          ) : (
            <CardGridSkeleton round={type === 'artists'} />
          )
        }
      />
      {results.data && (
        <div className={cn('transition-opacity', results.isPlaceholderData && 'opacity-60')}>
          {type === 'all' ? (
            <AllResults data={results.data as SearchResult['all']} q={params.q} />
          ) : (
            <PagedResults
              type={type}
              data={results.data as SearchResult[Exclude<SearchType, 'all'>]}
              onPage={(page) => update({ page })}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** `type=all`: the top 5 of each kind, each with a link to its full tab. */
function AllResults({ data, q }: { data: SearchResult['all']; q?: string }) {
  const empty =
    !data.tracks.length && !data.albums.length && !data.artists.length && !data.playlists.length;
  if (empty)
    return (
      <EmptyState icon={<SearchIcon />} title={`Nothing found${q ? ` for "${q}"` : ''}`}>
        Try other words, or fewer of them.
      </EmptyState>
    );
  const more = (t: SearchType) => `?${writeSearch(t, { q }).toString()}`;
  return (
    <div className="flex flex-col gap-8">
      {data.tracks.length > 0 && (
        <Section title="Tracks" action={<SeeAll to={more('tracks')} what="tracks" />}>
          <TrackList tracks={data.tracks} />
        </Section>
      )}
      {data.albums.length > 0 && (
        <Section title="Albums" action={<SeeAll to={more('albums')} what="albums" />}>
          <CardGrid>
            {data.albums.map((a) => (
              <AlbumCard key={a.id} album={a} />
            ))}
          </CardGrid>
        </Section>
      )}
      {data.artists.length > 0 && (
        <Section title="Artists" action={<SeeAll to={more('artists')} what="artists" />}>
          <CardGrid>
            {data.artists.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </CardGrid>
        </Section>
      )}
      {data.playlists.length > 0 && (
        <Section title="Mixtapes" action={<SeeAll to={more('playlists')} what="mixtapes" />}>
          <CardGrid>
            {data.playlists.map((p) => (
              <PlaylistCard key={p.id} playlist={p} />
            ))}
          </CardGrid>
        </Section>
      )}
    </div>
  );
}

/** The link from a section of "All" to its own tab. */
function SeeAll({ to, what }: { to: string; what: string }) {
  return (
    <Link
      to={to}
      className="text-sm font-semibold text-muted-foreground hover:text-foreground hover:underline"
    >
      See all {what}
    </Link>
  );
}

type Paged = SearchResult[Exclude<SearchType, 'all'>];

function PagedResults({
  type,
  data,
  onPage,
}: {
  type: Exclude<SearchType, 'all'>;
  data: Paged;
  onPage: (page: number) => void;
}) {
  if (data.meta.total === 0)
    return (
      <EmptyState icon={<SearchIcon />} title="Nothing found">
        Try other words or filters.
      </EmptyState>
    );
  return (
    <>
      <p className="mb-2 text-sm text-muted-foreground">{data.meta.total} results</p>
      {type === 'tracks' && <TrackList tracks={(data as SearchResult['tracks']).data} showPlays />}
      {type === 'albums' && (
        <CardGrid>
          {(data as SearchResult['albums']).data.map((a) => (
            <AlbumCard key={a.id} album={a} />
          ))}
        </CardGrid>
      )}
      {type === 'artists' && (
        <CardGrid>
          {(data as SearchResult['artists']).data.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </CardGrid>
      )}
      {type === 'playlists' && (
        <CardGrid>
          {(data as SearchResult['playlists']).data.map((p) => (
            <PlaylistCard key={p.id} playlist={p} />
          ))}
        </CardGrid>
      )}
      <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onPage={onPage} />
    </>
  );
}
