import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api/endpoints/admin';
import { queryKeys } from '@/api/queryKeys';
import type { AdminUser, AlbumDetail } from '@/api/types';
import { formatDate } from '@/lib/format';
import { toast } from '@/lib/toast';

/*
 * The admin's actions (US-08). Each one refreshes the admin lists and the overview figures
 * (queryKeys.admin) and says what happened in a toast.
 */

/** Approve a release in review, from the review queue or the album page. */
export function useApprove(albumId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminApi.approve(albumId),
    onSuccess: (album) => {
      queryClient.setQueryData(queryKeys.album(album.id), album);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      // A future release date stays hidden until the midnight job publishes it.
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

/** Reject a release in review or take down a published one, with a reason for the artist. */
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

/** Close a report as dismissed or action taken, with an optional note (ADR-061). */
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

/** Suspend or unsuspend a user: flips the user's current state. */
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
