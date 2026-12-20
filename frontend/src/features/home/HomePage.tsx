import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { browseApi } from '@/api/endpoints/browse';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { MailWarning } from 'lucide-react';
import { Link } from 'react-router';
import { AlbumCard, CardGrid } from '@/components/Cards';
import { QueryState } from '@/components/QueryState';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { CardGridSkeleton, TrackListSkeleton } from '@/components/Skeleton';
import { TrackList } from '@/features/player/TrackList';
import { useAuthStore } from '@/stores/auth';

/** Home (FRONTEND_PLAN 6, R3): a greeting hero, new releases, trending, genres. */
export function HomePage() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <PageHeader
          title={user ? `Welcome back, ${user.displayName}` : 'Welcome to Ritmo'}
          titleClassName="sm:text-4xl xl:text-4xl"
        />
        {user && !user.emailVerified && (
          <Alert className="max-w-xl border-warning/50 text-warning">
            <MailWarning />
            <AlertDescription className="text-foreground">
              Your email is not verified yet. Open the link we emailed you.
            </AlertDescription>
          </Alert>
        )}
      </div>
      <NewReleases />
      <Trending />
      <Genres />
    </div>
  );
}

function NewReleases() {
  // Pages of 12 albums; "Show more" loads the next page (US-03: new releases are paginated).
  const releases = useInfiniteQuery({
    queryKey: queryKeys.newReleases,
    queryFn: ({ pageParam }) => browseApi.newReleases(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
  const albums = releases.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <Section title="New releases">
      <QueryState
        isPending={releases.isPending}
        error={releases.error}
        what="new releases"
        skeleton={<CardGridSkeleton />}
      />
      {releases.data &&
        (albums.length === 0 ? (
          <EmptyState title="No releases yet">New albums show up here.</EmptyState>
        ) : (
          <CardGrid>
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </CardGrid>
        ))}
      {releases.hasNextPage && (
        <Button
          variant="secondary"
          className="self-start"
          loading={releases.isFetchingNextPage}
          onClick={() => releases.fetchNextPage()}
        >
          Show more
        </Button>
      )}
    </Section>
  );
}

function Trending() {
  const trending = useQuery({
    queryKey: queryKeys.trending,
    queryFn: () => browseApi.trending(20),
  });
  return (
    <Section title="Trending this week">
      <QueryState
        isPending={trending.isPending}
        error={trending.error}
        what="trending tracks"
        skeleton={<TrackListSkeleton rows={8} />}
      />
      {trending.data && (
        <TrackList tracks={trending.data} showPlays empty="No plays this week yet." />
      )}
    </Section>
  );
}

function Genres() {
  const genres = useQuery({
    queryKey: queryKeys.genres,
    queryFn: catalogApi.genres,
    staleTime: Infinity,
  });
  return (
    <Section title="Genres">
      <ul className="flex flex-wrap gap-2">
        {genres.data?.map((g) => (
          <li key={g.id}>
            <Button asChild variant="secondary" className="rounded-full active:scale-[0.97]">
              <Link to={`/search?type=tracks&genreId=${g.id}`}>{g.name}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
