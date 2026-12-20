import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MailOpen } from 'lucide-react';
import { useNavigate } from 'react-router';
import { blendsApi } from '@/api/endpoints/blends';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { BlendPendingInvite, Invite } from '@/api/types';
import { Button } from '@/components/ui/button';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { Artwork } from '@/components/Artwork';
import { EmptyState } from '@/components/EmptyState';
import { QueryState } from '@/components/QueryState';
import { Section } from '@/components/Section';
import { TableSkeleton } from '@/components/Skeleton';
import { BlendArtwork } from '@/features/blends/BlendArtwork';
import { formatDateTime } from '@/lib/format';
import { toast } from '@/lib/toast';
import { PageTitle } from '@/components/PageTitle';

export function InvitesPage() {
  const invites = useQuery({ queryKey: queryKeys.invites, queryFn: playlistsApi.invites });
  const blendInvites = useQuery({
    queryKey: queryKeys.blendInvites,
    queryFn: blendsApi.pendingInvites,
  });
  const isPending = invites.isPending || blendInvites.isPending;
  const error = invites.error ?? blendInvites.error;
  const mixtapeCount = invites.data?.length ?? 0;
  const blendCount = blendInvites.data?.length ?? 0;
  const bothLoaded = invites.data !== undefined && blendInvites.data !== undefined;

  return (
    <section className="flex flex-col gap-6">
      <PageTitle>Invites</PageTitle>
      <QueryState
        isPending={isPending}
        error={error}
        what="invites"
        skeleton={<TableSkeleton rows={3} />}
      />
      {bothLoaded && mixtapeCount === 0 && blendCount === 0 && (
        <EmptyState icon={<MailOpen />} title="No pending invites">
          When someone invites you to a mixtape or Blend, it shows up here.
        </EmptyState>
      )}
      {blendCount > 0 && (
        <Section title="Blend invites">
          <AnimatedList className="flex flex-col gap-3">
            {blendInvites.data!.map((invite) => (
              <AnimatedItem key={invite.blendId}>
                <BlendInviteRow invite={invite} />
              </AnimatedItem>
            ))}
          </AnimatedList>
        </Section>
      )}
      {mixtapeCount > 0 && (
        <Section title="Mixtape invites">
          <AnimatedList className="flex flex-col gap-3">
            {invites.data!.map((invite) => (
              <AnimatedItem key={invite.playlist.id}>
                <InviteRow invite={invite} />
              </AnimatedItem>
            ))}
          </AnimatedList>
        </Section>
      )}
    </section>
  );
}

function BlendInviteRow({ invite }: { invite: BlendPendingInvite }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.blendInvites });
    void queryClient.invalidateQueries({ queryKey: queryKeys.myBlends });
  };
  const accept = useMutation({
    mutationFn: () => blendsApi.acceptInvite(invite.blendId),
    onSuccess: (blend) => {
      done();
      toast(`You joined ${blend.title}`);
      navigate(`/blend/${blend.id}`);
    },
    onError: (err) => toast(err.message, 'error'),
  });
  const decline = useMutation({
    mutationFn: () => blendsApi.declineInvite(invite.blendId),
    onSuccess: () => {
      done();
      toast('Blend invite declined');
    },
    onError: (err) => toast(err.message, 'error'),
  });
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg bg-secondary/50 p-3">
      <BlendArtwork colorA={invite.colorA} colorB={invite.colorB} className="size-16" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{invite.title}</p>
        <p className="text-sm text-muted-foreground">
          {invite.invitedBy ? `${invite.invitedBy.displayName} invited you` : 'Invited'} to a Blend
          · {formatDateTime(invite.invitedAt)}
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
