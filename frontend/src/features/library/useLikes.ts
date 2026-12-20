import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { libraryApi } from '@/api/endpoints/library';
import { queryKeys } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/lib/toast';

/** Which of these tracks the user likes (one request for the whole list, max 100 ids). */
export function useLikedIds(trackIds: string[]): Set<string> {
  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  const ids = [...new Set(trackIds)].slice(0, 100);
  const query = useQuery({
    queryKey: queryKeys.likedIdsFor(ids),
    queryFn: () => libraryApi.likedIds(ids),
    enabled: loggedIn && ids.length > 0,
  });
  return new Set(query.data?.likedIds ?? []);
}

/** Like or unlike a track, then refresh every "liked ids" lookup. */
export function useToggleLike() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ trackId, liked }: { trackId: string; liked: boolean }) =>
      libraryApi.likeTrack(trackId, liked),
    onSuccess: (_, { liked }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.likedIds });
      void queryClient.invalidateQueries({ queryKey: queryKeys.libraryAll });
      toast(liked ? 'Added to liked tracks' : 'Removed from liked tracks');
    },
    onError: () => toast('Could not update your likes. Try again.', 'error'),
  });
}

/**
 * Like state of one track for the signed-in user (Now playing panel, player bar). Guests get
 * `null`: those places show no heart, and track lists ask guests to log in instead.
 */
export function useTrackLike(trackId: string): { liked: boolean; toggle: () => void } | null {
  const loggedIn = useAuthStore((s) => s.status === 'authenticated');
  const liked = useLikedIds(loggedIn ? [trackId] : []).has(trackId);
  const mutation = useToggleLike();
  if (!loggedIn) return null;
  return { liked, toggle: () => mutation.mutate({ trackId, liked: !liked }) };
}
