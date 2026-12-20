import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, LogOut, Pencil, RefreshCw, Sparkles, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { blendsApi } from '@/api/endpoints/blends';
import { queryKeys } from '@/api/queryKeys';
import type { BlendDetail } from '@/api/types';
import { ActionBar } from '@/components/ActionBar';
import { Avatar } from '@/components/Cards';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { Modal } from '@/components/Modal';
import { PageHeader } from '@/components/PageHeader';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { Button } from '@/components/ui/button';
import { useListPlayback } from '@/features/player/useListPlayback';
import { formatDate, plural } from '@/lib/format';
import { toast } from '@/lib/toast';
import { BlendArtwork } from './BlendArtwork';
import { BlendTrackList } from './BlendTrackList';
import { InviteBlendDialog } from './InviteBlendDialog';
import { TasteMatchCard } from './TasteMatchCard';
import { TasteStoryDialog } from './TasteStoryDialog';

export function BlendPage() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: queryKeys.blend(id),
    queryFn: () => blendsApi.get(id),
    enabled: Boolean(id),
  });

  if (!query.data) {
    return (
      <QueryState
        isPending={query.isPending}
        error={query.error}
        what="Blend"
        skeleton={<PageSkeleton />}
      />
    );
  }

  return <BlendView blend={query.data} />;
}

function BlendView({ blend }: { blend: BlendDetail }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [inviting, setInviting] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);

  const playable = blend.entries.filter((e) => e.available).map((e) => e.track);
  const playback = useListPlayback(playable);

  const refresh = useMutation({
    mutationFn: () => blendsApi.refresh(blend.id),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.blend(blend.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBlends });
      toast('Blend refreshed');
    },
    onError: (err) => toast(err.message, 'error'),
  });

  const exportMixtape = useMutation({
    mutationFn: () => blendsApi.exportMixtape(blend.id),
    onSuccess: (playlist) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myPlaylists });
      toast(`Saved as mixtape "${playlist.title}"`);
      navigate(`/mixtape/${playlist.id}`);
    },
    onError: (err) => toast(err.message, 'error'),
  });

  const leave = useMutation({
    mutationFn: () => blendsApi.leave(blend.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBlends });
      toast(`Left ${blend.title}`);
      navigate('/blends');
    },
    onError: (err) => toast(err.message, 'error'),
  });

  const meta = [
    <span key="members" className="inline-flex items-center gap-2">
      <span className="flex -space-x-1.5">
        {blend.members.map((m) => (
          <Avatar
            key={m.id}
            name={m.displayName}
            url={m.avatarUrl}
            className="size-6 text-[0.6rem] ring-2 ring-card"
          />
        ))}
      </span>
      {plural(blend.memberCount, 'member')}
    </span>,
    blend.status === 'ACTIVE' && blend.matchScore !== null
      ? `${blend.matchScore}% match`
      : 'Waiting for a friend',
    ...(blend.status === 'ACTIVE' ? [plural(blend.trackCount, 'track')] : []),
    ...(blend.lastRefreshedAt ? [`Updated ${formatDate(blend.lastRefreshedAt.slice(0, 10))}`] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        color={blend.colorA}
        art={<BlendArtwork colorA={blend.colorA} colorB={blend.colorB} className="w-full" />}
        kicker="Blend"
        title={blend.title}
        meta={meta}
      />

      <ActionBar
        name={blend.title}
        playing={playback.playing}
        onPlay={playback.onPlay}
        playDisabled={playable.length === 0}
        more={[
          {
            label: 'Invite friends',
            icon: <UserPlus size={16} />,
            onSelect: () => setInviting(true),
          },
          ...(blend.status === 'ACTIVE'
            ? [
                {
                  label: 'Refresh Blend',
                  icon: <RefreshCw size={16} />,
                  onSelect: () => refresh.mutate(),
                },
                {
                  label: 'Save as mixtape',
                  icon: <Copy size={16} />,
                  onSelect: () => exportMixtape.mutate(),
                },
              ]
            : []),
          { label: 'Rename', icon: <Pencil size={16} />, onSelect: () => setRenaming(true) },
          {
            label: 'Leave Blend',
            icon: <LogOut size={16} />,
            danger: true,
            onSelect: () => setLeaving(true),
          },
        ]}
      >
        <Button type="button" variant="secondary" onClick={() => setInviting(true)}>
          <UserPlus className="size-4" />
          Invite
        </Button>
        {blend.status === 'ACTIVE' && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => refresh.mutate()}
            loading={refresh.isPending}
          >
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        )}
      </ActionBar>

      {blend.status === 'PENDING' ? (
        <EmptyState
          icon={<Sparkles />}
          title="Waiting for a friend to join"
          action={
            <Button type="button" onClick={() => setInviting(true)}>
              <UserPlus className="size-4" />
              Invite friends
            </Button>
          }
        >
          Share an invite link or invite someone by username. As soon as two people are in, Ritmo
          matches your tastes and builds your playlist.
        </EmptyState>
      ) : (
        <>
          <TasteMatchCard blend={blend} onOpenStory={() => setStoryOpen(true)} />
          <BlendTrackList entries={blend.entries} />
        </>
      )}

      <InviteBlendDialog blendId={blend.id} open={inviting} onClose={() => setInviting(false)} />
      <TasteStoryDialog blend={blend} open={storyOpen} onClose={() => setStoryOpen(false)} />
      <RenameBlendDialog blend={blend} open={renaming} onClose={() => setRenaming(false)} />
      <ConfirmDialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Leave Blend"
        confirmLabel="Leave"
        tone="destructive"
        pending={leave.isPending}
        onConfirm={() => leave.mutate()}
      >
        You will be removed from {blend.title}. If no members remain, the Blend is deleted.
      </ConfirmDialog>
    </div>
  );
}

function RenameBlendDialog({
  blend,
  open,
  onClose,
}: {
  blend: BlendDetail;
  open: boolean;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(blend.title);
  const queryClient = useQueryClient();

  const save = useMutation({
    mutationFn: () => blendsApi.update(blend.id, title.trim()),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.blend(blend.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBlends });
      toast('Blend renamed');
      onClose();
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    save.mutate();
  };

  return (
    <Modal open={open} onClose={onClose} title="Rename Blend">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormAlert error={save.error} />
        <TextField
          label="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          required
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
