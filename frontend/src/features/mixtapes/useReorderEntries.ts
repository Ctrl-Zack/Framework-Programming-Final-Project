import { useMutation, useQueryClient } from '@tanstack/react-query';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail, PlaylistEntry } from '@/api/types';
import { toast } from '@/lib/toast';

type Variables = { moved: PlaylistEntry[]; before: PlaylistDetail };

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
      if (queryClient.isMutating({ mutationKey }) <= 1) queryClient.setQueryData(key, detail);
    },
    onError: (_error, { before }) => {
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
