import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { adminApi } from '@/api/endpoints/admin';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/stores/ui';
import { ReasonDialog, type ReasonAction } from './ReasonDialog';

/**
 * Moderation on the album page, for admins only: approve or reject a release in review (after
 * listening to it), take down a published one (for example from a report link).
 */
export function AdminAlbumActions({ album }: { album: AlbumDetail }) {
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN');
  const queryClient = useQueryClient();
  const [action, setAction] = useState<ReasonAction | null>(null);
  const approve = useMutation({
    mutationFn: () => adminApi.approve(album.id),
    onSuccess: (a) => {
      queryClient.setQueryData(queryKeys.album(a.id), a);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      toast(`Approved: ${a.title}`);
    },
    onError: (err) => toast(err.message, 'error'),
  });
  if (!isAdmin || (album.status !== 'PENDING_REVIEW' && album.status !== 'PUBLISHED')) return null;

  return (
    <>
      {album.status === 'PENDING_REVIEW' && (
        <>
          <Button onClick={() => approve.mutate()} loading={approve.isPending}>
            <ShieldCheck size={16} /> Approve
          </Button>
          <Button variant="ghost" onClick={() => setAction('reject')}>
            Reject
          </Button>
        </>
      )}
      {album.status === 'PUBLISHED' && (
        <Button
          variant="ghost"
          onClick={() => setAction('takedown')}
          className="border-danger text-danger"
        >
          Take down
        </Button>
      )}
      <ReasonDialog
        target={action ? { id: album.id, title: album.title, action } : null}
        onClose={() => setAction(null)}
      />
    </>
  );
}
