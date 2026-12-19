import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserCheck, UserPlus } from 'lucide-react';
import { useParams } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { libraryApi } from '@/api/endpoints/library';
import { queryKeys } from '@/api/queryKeys';
import type { ArtistDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { AlbumCard, Avatar, CardGrid } from '@/components/Cards';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { TrackList } from '@/features/player/TrackList';
import { plural } from '@/lib/format';
import { toast } from '@/stores/ui';

/** Artist page (FRONTEND_PLAN 6): follow, top tracks, discography. */
export function ArtistPage() {
  const { slug = '' } = useParams();
  const artist = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => catalogApi.artist(slug),
  });
  if (!artist.data)
    return (
      <QueryState
        isPending={artist.isPending}
        error={artist.error}
        what="artist"
        skeleton={<PageSkeleton />}
      />
    );
  const a = artist.data;
  return (
    <article className="flex flex-col gap-8">
      <header className="flex items-center gap-6">
        <Avatar name={a.artistName} url={a.avatarUrl} className="size-32 text-5xl" />
        <div className="flex flex-col gap-2">
          <p className="text-sm tracking-widest text-muted uppercase">Artist</p>
          <h1 className="text-5xl">{a.artistName}</h1>
          <p className="text-muted">{plural(a.followerCount, 'follower')}</p>
          <FollowButton artist={a} />
        </div>
      </header>
      {a.bio && <p className="max-w-2xl whitespace-pre-line text-muted">{a.bio}</p>}
      <section aria-labelledby="top-tracks">
        <h2 id="top-tracks" className="mb-2 text-2xl">
          Top tracks
        </h2>
        <TrackList tracks={a.topTracks} showPlays />
      </section>
      <section aria-labelledby="discography">
        <h2 id="discography" className="mb-2 text-2xl">
          Discography
        </h2>
        {a.albums.length === 0 ? (
          <p className="text-muted">No releases yet.</p>
        ) : (
          <CardGrid>
            {a.albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </CardGrid>
        )}
      </section>
    </article>
  );
}

/** Follow or unfollow; `following` is null for guests. The follower count updates locally. */
function FollowButton({ artist }: { artist: ArtistDetail }) {
  const queryClient = useQueryClient();
  const requireLogin = useRequireLogin();
  const follow = useMutation({
    mutationFn: (following: boolean) => libraryApi.followArtist(artist.id, following),
    onSuccess: (_, following) => {
      queryClient.setQueryData<ArtistDetail>(
        queryKeys.artist(artist.slug),
        (old) =>
          old && { ...old, following, followerCount: old.followerCount + (following ? 1 : -1) },
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.libraryAll });
      toast(following ? `Following ${artist.artistName}` : `Unfollowed ${artist.artistName}`);
    },
    onError: () => toast('Could not update following. Try again.', 'error'),
  });
  const following = artist.following === true;
  return (
    <Button
      variant={following ? 'ghost' : 'primary'}
      aria-pressed={following}
      loading={follow.isPending}
      onClick={requireLogin(() => follow.mutate(!following))}
      className="self-start"
    >
      {following ? <UserCheck size={16} /> : <UserPlus size={16} />}{' '}
      {following ? 'Following' : 'Follow'}
    </Button>
  );
}
