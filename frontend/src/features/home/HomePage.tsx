import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { browseApi } from '@/api/endpoints/browse';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import { Button } from '@/components/Button';
import { AlbumCard, CardGrid } from '@/components/Cards';
import { QueryState } from '@/components/QueryState';
import { CardGridSkeleton, TrackListSkeleton } from '@/components/Skeleton';
import { TapeShelf } from '@/components/TapeShelf';
import { TrackList } from '@/features/player/TrackList';
import { useAuthStore } from '@/stores/auth';

/** Home (FRONTEND_PLAN 6): new releases, trending, genres. */
export function HomePage() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="flex flex-col gap-10">
      <header>
        <h1 className="text-4xl">
          {user ? `Welcome back, ${user.displayName}` : 'Welcome to Ritmo'}
        </h1>
        <p className="mt-1 font-hand text-2xl text-muted">press play, flip the tape.</p>
        {user && !user.emailVerified && (
          <p className="mt-4 rounded-md border border-warn/60 bg-warn/10 px-3 py-2 text-sm">
            Your email is not verified yet. Open the link we emailed you.
          </p>
        )}
      </header>
      <NewReleases />
      <Trending />
      <Genres />
    </div>
  );
}

function NewReleases() {
  // Pages of 12 tapes; "Show more" loads the next page (US-03: new releases are paginated).
  const releases = useInfiniteQuery({
    queryKey: queryKeys.newReleases,
    queryFn: ({ pageParam }) => browseApi.newReleases(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
  // Page 1 (12 tapes) stands on the shelf; pages loaded with "Show more" follow as cards (ADR-069).
  const [first, ...more] = releases.data?.pages ?? [];
  const rest = more.flatMap((p) => p.data);
  return (
    <section aria-labelledby="new-releases">
      <h2 id="new-releases" className="mb-3 text-2xl">
        New releases
      </h2>
      <QueryState
        isPending={releases.isPending}
        error={releases.error}
        what="new releases"
        skeleton={<CardGridSkeleton />}
      />
      {first &&
        (first.data.length === 0 ? (
          <p className="text-muted">No releases yet. New albums show up here.</p>
        ) : (
          <TapeShelf albums={first.data} label="New releases" />
        ))}
      {rest.length > 0 && (
        <div className="mt-6">
          <CardGrid>
            {rest.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </CardGrid>
        </div>
      )}
      {releases.hasNextPage && (
        <Button
          variant="ghost"
          className="mt-3"
          loading={releases.isFetchingNextPage}
          onClick={() => releases.fetchNextPage()}
        >
          Show more
        </Button>
      )}
    </section>
  );
}

function Trending() {
  const trending = useQuery({
    queryKey: queryKeys.trending,
    queryFn: () => browseApi.trending(20),
  });
  return (
    <section aria-labelledby="trending">
      <h2 id="trending" className="mb-3 text-2xl">
        Trending this week
      </h2>
      <QueryState
        isPending={trending.isPending}
        error={trending.error}
        what="trending tracks"
        skeleton={<TrackListSkeleton rows={8} />}
      />
      {trending.data && (
        <TrackList tracks={trending.data} showPlays empty="No plays this week yet." />
      )}
    </section>
  );
}

function Genres() {
  const genres = useQuery({
    queryKey: queryKeys.genres,
    queryFn: catalogApi.genres,
    staleTime: Infinity,
  });
  return (
    <section aria-labelledby="genres">
      <h2 id="genres" className="mb-3 text-2xl">
        Genres
      </h2>
      <ul className="flex flex-wrap gap-2">
        {genres.data?.map((g) => (
          <li key={g.id}>
            <Link
              to={`/search?type=tracks&genreId=${g.id}`}
              className="block rounded-full border border-shelf-line px-4 py-2 hover:border-accent hover:text-accent"
            >
              {g.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
