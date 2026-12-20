import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { AlbumDetail } from '@/api/types';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth';
import { ReasonDialog } from './ReasonDialog';
import { useApprove, type ReasonAction } from './useModeration';

/**
 * Moderation on the album page, for admins only: approve or reject a release in review (after
 * listening to it), take down a published one (for example from a report link).
 */
export function AdminAlbumActions({ album }: { album: AlbumDetail }) {
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN');
  const [action, setAction] = useState<ReasonAction | null>(null);
  const approve = useApprove(album.id);
  if (!isAdmin || (album.status !== 'PENDING_REVIEW' && album.status !== 'PUBLISHED')) return null;

  return (
    <>
      <ModerationButtons
        status={album.status}
        approving={approve.isPending}
        onApprove={() => approve.mutate()}
        onAct={setAction}
      />
      <ReasonDialog
        target={action ? { id: album.id, title: album.title, action } : null}
        onClose={() => setAction(null)}
      />
    </>
  );
}

type ButtonsProps = {
  status: AlbumDetail['status'];
  approving: boolean;
  onApprove: () => void;
  onAct: (action: ReasonAction) => void;
};

/** Approve and Reject for a release in review, Take down for a published one; nothing otherwise. */
export function ModerationButtons({ status, approving, onApprove, onAct }: ButtonsProps) {
  if (status === 'PENDING_REVIEW')
    return (
      <>
        <Button onClick={onApprove} loading={approving}>
          <ShieldCheck aria-hidden /> Approve
        </Button>
        <Button variant="secondary" onClick={() => onAct('reject')}>
          Reject
        </Button>
      </>
    );
  if (status === 'PUBLISHED')
    return (
      <Button variant="destructive" onClick={() => onAct('takedown')}>
        Take down
      </Button>
    );
  return null;
}
