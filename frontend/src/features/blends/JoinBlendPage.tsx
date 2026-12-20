import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { ApiError } from '@/api/client';
import { blendsApi } from '@/api/endpoints/blends';
import { queryKeys } from '@/api/queryKeys';
import { Avatar } from '@/components/Cards';
import { EmptyState } from '@/components/EmptyState';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from '@/lib/toast';
import { useAuthStore } from '@/stores/auth';
import { BlendArtwork } from './BlendArtwork';

export function JoinBlendPage() {
  const { code = '' } = useParams();
  const status = useAuthStore((s) => s.status);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const preview = useQuery({
    queryKey: queryKeys.blendInvitePreview(code),
    queryFn: () => blendsApi.previewInvite(code),
    enabled: status === 'authenticated' && Boolean(code),
    retry: false,
  });

  const join = useMutation({
    mutationFn: () => blendsApi.joinByCode(code),
    onSuccess: (blend) => {
      queryClient.setQueryData(queryKeys.blend(blend.id), blend);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBlends });
      toast(`You joined ${blend.title}`);
      navigate(`/blend/${blend.id}`);
    },
    onError: (err) => toast(err.message, 'error'),
  });

  if (status === 'anonymous') {
    return <Navigate to={`/login?next=${encodeURIComponent(`/blend/join/${code}`)}`} replace />;
  }

  if (preview.isError) {
    const expired = preview.error instanceof ApiError && preview.error.status === 410;
    return (
      <EmptyState
        icon={<Sparkles />}
        title={expired ? 'Invite link expired' : 'Invite link not found'}
        action={
          <Button asChild variant="secondary">
            <Link to="/blends">Go to Blends</Link>
          </Button>
        }
      >
        {expired
          ? 'Ask a member of the Blend to generate a fresh invite link.'
          : 'This link may have been revoked or mistyped.'}
      </EmptyState>
    );
  }

  if (!preview.data) {
    return (
      <QueryState
        isPending={preview.isPending}
        error={preview.error}
        what="Blend invite"
        skeleton={<PageSkeleton />}
      />
    );
  }

  const p = preview.data;

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-8">
      <Card className="w-full">
        <CardContent className="flex flex-col items-center gap-4 text-center">
          <BlendArtwork colorA={p.colorA} colorB={p.colorB} className="size-28" />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-muted-foreground">
              {p.invitedBy
                ? `${p.invitedBy.displayName} invited you to join`
                : 'You were invited to join'}
            </p>
            <h1 className="text-2xl font-bold tracking-tight">{p.title}</h1>
          </div>
          <div className="flex -space-x-2">
            {p.members.map((m) => (
              <Avatar
                key={m.id}
                name={m.displayName}
                url={m.avatarUrl}
                className="size-9 ring-2 ring-card"
              />
            ))}
          </div>
          {p.alreadyMember ? (
            <Button asChild className="w-full">
              <Link to={`/blend/${p.blendId}`}>Open Blend</Link>
            </Button>
          ) : p.isFull ? (
            <p className="text-sm text-muted-foreground">
              This Blend already has the maximum of 10 members.
            </p>
          ) : (
            <Button className="w-full" loading={join.isPending} onClick={() => join.mutate()}>
              <Sparkles className="size-4" />
              Join Blend
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
