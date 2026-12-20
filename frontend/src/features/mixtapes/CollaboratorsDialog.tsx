import { GlassButton } from '@/components/glass/GlassButton';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { playlistsApi, type CollaboratorRole } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { Avatar } from '@/components/Cards';
import { Dialog } from '@/components/Dialog';
import { FormAlert } from '@/components/FormAlert';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/stores/ui';

type Props = { mixtape: PlaylistDetail; open: boolean; onClose: () => void };

/**
 * Collaborators (US-06). The owner invites by username, changes roles and removes people;
 * a collaborator sees the accepted list and can leave.
 */
export function CollaboratorsDialog({ mixtape, open, onClose }: Props) {
  return (
    <Dialog open={open} onClose={onClose} title="Collaborators">
      <Collaborators mixtape={mixtape} />
    </Dialog>
  );
}

function Collaborators({ mixtape }: { mixtape: PlaylistDetail }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.user?.id);
  const isOwner = mixtape.myRole === 'OWNER';
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.playlist(mixtape.id) });

  const changeRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: CollaboratorRole }) =>
      playlistsApi.changeRole(mixtape.id, userId, role),
    onSuccess: () => refresh(),
  });
  const remove = useMutation({
    mutationFn: (userId: string) => playlistsApi.removeCollaborator(mixtape.id, userId),
    onSuccess: (_, userId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myPlaylists });
      if (userId === me) {
        toast(`You left ${mixtape.title}`);
        navigate('/library?tab=shared');
      } else void refresh();
    },
  });

  return (
    <div className="flex flex-col gap-4">
      {isOwner && <InviteForm mixtape={mixtape} onInvited={refresh} />}
      <FormAlert error={changeRole.error ?? remove.error} />
      {mixtape.collaborators.length === 0 ? (
        <p className="text-sm text-muted-foreground">No collaborators yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {mixtape.collaborators.map((c) => (
            <li key={c.user.id} className="flex items-center gap-3">
              <Avatar name={c.user.displayName} url={c.user.avatarUrl} className="size-8 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{c.user.displayName}</p>
                <p className="text-xs text-muted-foreground">
                  @{c.user.username} · {c.status.toLowerCase()}
                </p>
              </div>
              {isOwner ? (
                <>
                  <select
                    value={c.role}
                    onChange={(e) =>
                      changeRole.mutate({
                        userId: c.user.id,
                        role: e.target.value as CollaboratorRole,
                      })
                    }
                    aria-label={`Role of ${c.user.displayName}`}
                    className="rounded-xl border border-paper/12 bg-ink/70 px-2 py-1 text-sm"
                  >
                    <option value="EDITOR">Editor</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <GlassButton tone="danger" onClick={() => remove.mutate(c.user.id)}>
                    Remove
                  </GlassButton>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">{c.role.toLowerCase()}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!isOwner && mixtape.myRole && (
        <Button variant="ghost" onClick={() => me && remove.mutate(me)} loading={remove.isPending}>
          Leave this mixtape
        </Button>
      )}
    </div>
  );
}

/** Invite by username as editor or viewer: 404 unknown user, 409 already invited, 422 over 20. */
function InviteForm({ mixtape, onInvited }: { mixtape: PlaylistDetail; onInvited: () => void }) {
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<CollaboratorRole>('EDITOR');
  const invite = useMutation({
    mutationFn: () => playlistsApi.invite(mixtape.id, username.trim().toLowerCase(), role),
    onSuccess: (c) => {
      toast(`Invite sent to @${c.user.username}`);
      setUsername('');
      onInvited();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (username.trim()) invite.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <FormAlert error={invite.error} />
      <div className="flex gap-2">
        <label className="sr-only" htmlFor="invite-username">
          Username
        </label>
        <input
          id="invite-username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username"
          className="min-w-0 flex-1 rounded-xl border border-paper/12 bg-ink/70 px-3 py-2"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as CollaboratorRole)}
          aria-label="Role"
          className="rounded-xl border border-paper/12 bg-ink/70 px-2"
        >
          <option value="EDITOR">Editor</option>
          <option value="VIEWER">Viewer</option>
        </select>
        <Button type="submit" loading={invite.isPending}>
          Invite
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Editors add, remove and reorder tracks; viewers can only listen. Max 20 people.
      </p>
    </form>
  );
}
