import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { TrackSummary } from '@/api/types';
import { Modal } from '@/components/Modal';
import { Artwork } from '@/components/Artwork';
import { FormAlert } from '@/components/FormAlert';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/lib/toast';
import { MixtapeFormDialog } from './MixtapeFormDialog';

type Props = { track: TrackSummary | null; onClose: () => void };

/**
 * "Add to mixtape…" from a track's menu (ADR-056): your own and shared mixtapes, plus a new one.
 * Viewers of a shared mixtape get the API's 403 message; duplicates 409, a full mixtape 422.
 */
export function AddToMixtapeDialog({ track, onClose }: Props) {
  const [creating, setCreating] = useState(false);
  return (
    <>
      <Modal open={track !== null && !creating} onClose={onClose} title="Add to mixtape">
        {track && <Choices track={track} onDone={onClose} onNew={() => setCreating(true)} />}
      </Modal>
      <MixtapeFormDialog
        open={track !== null && creating}
        onClose={() => setCreating(false)}
        onSaved={(mixtape) => {
          setCreating(false);
          if (track) void addTo(mixtape.id, mixtape.title, track).then(onClose);
        }}
      />
    </>
  );
}

/** Adds after creating; errors become a toast because the dialog is already closed. */
async function addTo(id: string, title: string, track: TrackSummary) {
  try {
    await playlistsApi.addTrack(id, track.id);
    toast(`Added "${track.title}" to ${title}`);
  } catch {
    toast(`Could not add "${track.title}" to ${title}.`, 'error');
  }
}

function Choices({
  track,
  onDone,
  onNew,
}: {
  track: TrackSummary;
  onDone: () => void;
  onNew: () => void;
}) {
  const queryClient = useQueryClient();
  const me = useAuthStore((s) => s.user?.id);
  const mixtapes = useQuery({
    queryKey: queryKeys.myPlaylistsPage('all', 1),
    queryFn: () => playlistsApi.mine('all', 1, 50),
  });
  const add = useMutation({
    mutationFn: (id: string) => playlistsApi.addTrack(id, track.id),
    onSuccess: (detail) => {
      queryClient.setQueryData(queryKeys.playlist(detail.id), detail);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myPlaylists });
      toast(`Added "${track.title}" to ${detail.title}`);
      onDone();
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Add <strong className="text-foreground">{track.title}</strong> to:
      </p>
      <FormAlert error={add.error} />
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
        <li>
          <button
            type="button"
            onClick={onNew}
            className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left font-medium transition-colors hover:bg-accent active:scale-[0.99]"
          >
            <span className="grid size-10 place-items-center rounded bg-secondary">
              <Plus className="size-5" />
            </span>
            New mixtape
          </button>
        </li>
        {mixtapes.data?.data.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              disabled={add.isPending}
              onClick={() => add.mutate(m.id)}
              className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-accent active:scale-[0.99] disabled:opacity-60"
            >
              <Artwork
                src={m.coverUrl}
                name={m.title}
                color={m.cassetteColor}
                className="size-10 rounded"
              />
              <span className="flex-1 truncate">{m.title}</span>
              <span className="text-xs text-muted-foreground">
                {m.owner.id === me ? `${m.trackCount} tracks` : `shared by ${m.owner.displayName}`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {mixtapes.isPending && (
        <p className="text-sm text-muted-foreground">Loading your mixtapes…</p>
      )}
    </div>
  );
}
