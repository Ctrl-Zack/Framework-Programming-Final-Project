import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MailOpen } from 'lucide-react';
import { useNavigate } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { Invite } from '@/api/types';
import { Button } from '@/components/ui/button';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { Artwork } from '@/components/Artwork';
import { EmptyState } from '@/components/EmptyState';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { formatDateTime } from '@/lib/format';
import { toast } from '@/lib/toast';
import { PageTitle } from '@/components/PageTitle';

/** Pending mixtape invites with accept and decline (US-06, ADR-057). */
export function InvitesPage() {
  const invites = useQuery({ queryKey: queryKeys.invites, queryFn: playlistsApi.invites });
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>Invites</PageTitle>
      <QueryState
        isPending={invites.isPending}
        error={invites.error}
        what="invites"
        skeleton={<TableSkeleton rows={3} />}
      />
      {invites.data?.length === 0 && (
        <EmptyState icon={<MailOpen />} title="No pending invites">
          When someone invites you to a mixtape, it shows up here.
        </EmptyState>
      )}
      {/* An accepted or declined invite fades out; the ones below move up. */}
      <AnimatedList className="flex flex-col gap-3">
        {invites.data?.map((invite) => (
          <AnimatedItem key={invite.playlist.id}>
            <InviteRow invite={invite} />
          </AnimatedItem>
        ))}
      </AnimatedList>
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
    <div className="flex flex-wrap items-center gap-4 rounded-lg bg-secondary/50 p-3">
      <Artwork
        src={invite.playlist.coverUrl}
        name={invite.playlist.title}
        color={invite.playlist.cassetteColor}
        className="size-16"
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{invite.playlist.title}</p>
        <p className="text-sm text-muted-foreground">
          {invite.invitedBy.displayName} invited you as {invite.role.toLowerCase()} ·{' '}
          {formatDateTime(invite.invitedAt)}
        </p>
      </div>
      <Button onClick={() => accept.mutate()} loading={accept.isPending}>
        Accept
      </Button>
      <Button variant="secondary" onClick={() => decline.mutate()} loading={decline.isPending}>
        Decline
      </Button>
    </div>
  );
}
