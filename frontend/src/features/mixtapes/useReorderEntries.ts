import { useMutation, useQueryClient } from '@tanstack/react-query';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail, PlaylistEntry } from '@/api/types';
import { toast } from '@/lib/toast';

type Variables = { moved: PlaylistEntry[]; before: PlaylistDetail };

/**
 * Saves a new entry order. The new order shows at once; if saving fails (for example the owner
 * removed us as an editor), the order before the drag comes back with a toast (FRONTEND_PLAN F5).
 */
export function useReorderEntries(mixtape: PlaylistDetail) {
  const queryClient = useQueryClient();
  const key = queryKeys.playlist(mixtape.id);
  const mutationKey = ['reorder', mixtape.id];
  const save = useMutation({
    mutationKey,
    mutationFn: ({ moved }: Variables) =>
      playlistsApi.reorder(
        mixtape.id,
        moved.map((e) => e.entryId),
      ),
    onSuccess: (detail) => {
      // A later drag still on its way would be undone by this older answer: let that one win.
      if (queryClient.isMutating({ mutationKey }) <= 1) queryClient.setQueryData(key, detail);
    },
    onError: (_error, { before }) => {
      // Roll back at once, then load the real state: the list or our permission may have changed.
      queryClient.setQueryData(key, before);
      toast('The new order could not be saved, so it was put back.', 'error');
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
  return (moved: PlaylistEntry[]) => {
    queryClient.setQueryData<PlaylistDetail>(key, { ...mixtape, entries: moved });
    save.mutate({ moved, before: mixtape });
  };
}
