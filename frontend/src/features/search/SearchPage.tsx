import { GlassTabs } from '@/components/glass/GlassTabs';
import { useQuery } from '@tanstack/react-query';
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
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { CardGridSkeleton, TrackListSkeleton } from '@/components/Skeleton';
import { TrackList } from '@/features/player/TrackList';
import { cn } from '@/lib/utils';
import { FilterPanel } from './FilterPanel';
import { readSearch, sameTabPlaceholder, SEARCH_TYPES, SORTS, writeSearch } from './searchParams';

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
      <h1 className="text-3xl">Search</h1>
      <form role="search" onSubmit={onQuery} className="flex gap-2">
        <label htmlFor="search-q" className="sr-only">
          Search
        </label>
        <input
          id="search-q"
          name="q"
          type="search"
          key={params.q ?? ''}
          defaultValue={params.q}
          placeholder="Title, artist name or mixtape"
          className="w-full max-w-lg min-h-11 rounded-full border border-paper/12 bg-ink/70 px-4 py-2"
        />
      </form>

      <GlassTabs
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
          <select
            value={sort.value}
            // A new sort starts in its own default direction.
            onChange={(e) => update({ sort: e.target.value, order: undefined })}
            className="rounded-xl border border-paper/12 bg-ink/70 px-2 py-1"
          >
            {SORTS[type].map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={params.order ?? sort.order}
            onChange={(e) => update({ order: e.target.value as 'asc' | 'desc' })}
            aria-label="Order"
            className="rounded-xl border border-paper/12 bg-ink/70 px-2 py-1"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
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
        <div className={cn(results.isPlaceholderData && 'opacity-60')}>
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
  if (empty) return <p className="text-muted-foreground">Nothing found{q ? ` for "${q}"` : ''}.</p>;
  const more = (t: SearchType) => `?${writeSearch(t, { q }).toString()}`;
  return (
    <div className="flex flex-col gap-8">
      {data.tracks.length > 0 && (
        <Section title="Tracks" more={more('tracks')}>
          <TrackList tracks={data.tracks} />
        </Section>
      )}
      {data.albums.length > 0 && (
        <Section title="Albums" more={more('albums')}>
          <CardGrid>
            {data.albums.map((a) => (
              <AlbumCard key={a.id} album={a} />
            ))}
          </CardGrid>
        </Section>
      )}
      {data.artists.length > 0 && (
        <Section title="Artists" more={more('artists')}>
          <CardGrid>
            {data.artists.map((a) => (
              <ArtistCard key={a.id} artist={a} />
            ))}
          </CardGrid>
        </Section>
      )}
      {data.playlists.length > 0 && (
        <Section title="Mixtapes" more={more('playlists')}>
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

function Section({
  title,
  more,
  children,
}: {
  title: string;
  more: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-xl">{title}</h2>
        <Link to={more} className="text-sm text-muted-foreground underline hover:text-paper">
          See all {title.toLowerCase()}
        </Link>
      </div>
      {children}
    </section>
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
  if (data.meta.total === 0) return <p className="text-muted-foreground">Nothing found.</p>;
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
