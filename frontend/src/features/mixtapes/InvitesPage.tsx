import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { Invite } from '@/api/types';
import { Button } from '@/components/Button';
import { CassetteCard2D } from '@/components/CassetteCard2D';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { formatDateTime } from '@/lib/format';
import { toast } from '@/stores/ui';

/** Pending mixtape invites with accept and decline (US-06, ADR-057). */
export function InvitesPage() {
  const invites = useQuery({ queryKey: queryKeys.invites, queryFn: playlistsApi.invites });
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl">Invites</h1>
      <QueryState
        isPending={invites.isPending}
        error={invites.error}
        what="invites"
        skeleton={<TableSkeleton rows={3} />}
      />
      {invites.data?.length === 0 && <p className="text-muted">No pending invites.</p>}
      <ul className="flex flex-col gap-3">
        {invites.data?.map((invite) => (
          <InviteRow key={invite.playlist.id} invite={invite} />
        ))}
      </ul>
    </section>
  );
}

function InviteRow({ invite }: { invite: Invite }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.invites });
    void queryClient.invalidateQueries({ queryKey: queryKeys.myPlaylists });
  };
  const accept = useMutation({
    mutationFn: () => playlistsApi.accept(invite.playlist.id),
    onSuccess: (playlist) => {
      done();
      toast(`You joined ${playlist.title}`);
      navigate(`/mixtape/${playlist.id}`);
    },
    // For example, the owner withdrew the invite meanwhile.
    onError: (err) => toast(err.message, 'error'),
  });
  const decline = useMutation({
    mutationFn: () => playlistsApi.decline(invite.playlist.id),
    onSuccess: () => {
      done();
      toast('Invite declined');
    },
    onError: (err) => toast(err.message, 'error'),
  });
  return (
    <li className="flex items-center gap-4 rounded-lg border border-shelf-line p-3">
      <div className="w-28 shrink-0">
        <CassetteCard2D
          color={invite.playlist.cassetteColor}
          style="CLASSIC"
          coverUrl={invite.playlist.coverUrl}
          label={invite.playlist.title}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{invite.playlist.title}</p>
        <p className="text-sm text-muted">
          {invite.invitedBy.displayName} invited you as {invite.role.toLowerCase()} ·{' '}
          {formatDateTime(invite.invitedAt)}
        </p>
      </div>
      <Button onClick={() => accept.mutate()} loading={accept.isPending}>
        Accept
      </Button>
      <Button variant="ghost" onClick={() => decline.mutate()} loading={decline.isPending}>
        Decline
      </Button>
    </li>
  );
}
