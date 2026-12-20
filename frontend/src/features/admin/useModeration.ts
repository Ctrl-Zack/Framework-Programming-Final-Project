import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api/endpoints/admin';
import { queryKeys } from '@/api/queryKeys';
import type { AdminUser, AlbumDetail } from '@/api/types';
import { formatDate } from '@/lib/format';
import { toast } from '@/lib/toast';

export function useApprove(albumId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminApi.approve(albumId),
    onSuccess: (album) => {
      queryClient.setQueryData(queryKeys.album(album.id), album);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      toast(
        album.publishedAt
          ? `Published: ${album.title}`
          : `Approved: ${album.title} goes live on ${formatDate(album.releaseDate)}`,
      );
    },
    onError: (err) => toast(err.message, 'error'),
  });
}

export type ReasonAction = 'reject' | 'takedown';

export function useReasonAction(albumId: string, action: ReasonAction, onDone: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      action === 'reject' ? adminApi.reject(albumId, reason) : adminApi.takedown(albumId, reason),
    onSuccess: (album: AlbumDetail) => {
      queryClient.setQueryData(queryKeys.album(album.id), album);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      toast(`${action === 'reject' ? 'Rejected' : 'Taken down'}: ${album.title}`);
      onDone();
    },
  });
}

export function useResolveReport(reportId: string, onDone: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { status: 'DISMISSED' | 'ACTION_TAKEN'; note: string }) =>
      adminApi.resolve(reportId, v.status, v.note || undefined),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      toast(r.status === 'DISMISSED' ? 'Report dismissed' : 'Report closed: action taken');
      onDone();
    },
  });
}

export function useSetSuspended(onDone: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (u: AdminUser) => adminApi.setSuspended(u.id, !u.suspended),
    onSuccess: (u) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      toast(u.suspended ? `Suspended @${u.username}` : `Unsuspended @${u.username}`);
      onDone();
    },
  });
}
