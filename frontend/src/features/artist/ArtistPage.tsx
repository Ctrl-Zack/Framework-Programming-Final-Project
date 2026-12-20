import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserCheck, UserPlus } from 'lucide-react';
import { useParams } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { libraryApi } from '@/api/endpoints/library';
import { queryKeys } from '@/api/queryKeys';
import type { ArtistDetail } from '@/api/types';
import { ActionBar } from '@/components/ActionBar';
import { Button } from '@/components/ui/button';
import { AlbumCard, Avatar, CardGrid } from '@/components/Cards';
import { QueryState } from '@/components/QueryState';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { PageSkeleton } from '@/components/Skeleton';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { TrackList } from '@/features/player/TrackList';
import { useListPlayback } from '@/features/player/useListPlayback';
import { plural } from '@/lib/format';
import { toast } from '@/lib/toast';

/** Artist page (FRONTEND_PLAN 6, R3): hero with play and follow, top tracks, discography. */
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
  return <Artist artist={artist.data} />;
}

function Artist({ artist: a }: { artist: ArtistDetail }) {
  const playback = useListPlayback(a.topTracks);
  return (
    <article className="flex flex-col gap-8">
      <PageHeader
        // An artist has no colour of their own: the newest release's colour tints the header.
        color={a.albums[0]?.cassette.color}
        art={
          <Avatar name={a.artistName} url={a.avatarUrl} className="size-32 text-5xl sm:size-40" />
        }
        artSize="avatar"
        kicker="Artist"
        title={a.artistName}
        meta={[plural(a.followerCount, 'follower'), plural(a.albums.length, 'release')]}
      />
      <ActionBar
        name={`top tracks of ${a.artistName}`}
        playing={playback.playing}
        onPlay={playback.onPlay}
        playDisabled={a.topTracks.length === 0}
        toggle={<FollowButton artist={a} />}
      />
      {a.bio && <p className="max-w-2xl whitespace-pre-line text-muted-foreground">{a.bio}</p>}
      <Section title="Top tracks">
        <TrackList tracks={a.topTracks} showPlays />
      </Section>
      <Section title="Discography">
        {a.albums.length === 0 ? (
          <EmptyState title="No releases yet" />
        ) : (
          <CardGrid>
            {a.albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </CardGrid>
        )}
      </Section>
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
      // An outlined pill beside Play; the word stays, as a person icon alone is unclear.
      variant="outline"
      className="h-9 rounded-full px-4 active:scale-[0.97]"
      aria-pressed={following}
      loading={follow.isPending}
      onClick={requireLogin(() => follow.mutate(!following))}
    >
      {!follow.isPending && (following ? <UserCheck /> : <UserPlus />)}
      {following ? 'Following' : 'Follow'}
    </Button>
  );
}
