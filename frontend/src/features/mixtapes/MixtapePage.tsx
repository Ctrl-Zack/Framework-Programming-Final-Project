import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, ImageUp, Pencil, Play, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { CassetteCard2D } from '@/components/CassetteCard2D';
import { Dialog } from '@/components/Dialog';
import { FilePicker, ProgressBar } from '@/components/FilePicker';
import { FormAlert } from '@/components/FormAlert';
import { QueryState } from '@/components/QueryState';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { ReportDialog } from '@/features/report/ReportDialog';
import { formatLength } from '@/lib/format';
import { COVER_MAX_BYTES, IMAGE_TYPES } from '@/lib/uploadLimits';
import { playerStore, usePlayer } from '@/stores/player';
import { toast } from '@/stores/ui';
import { CollaboratorsDialog } from './CollaboratorsDialog';
import { MixtapeEntries } from './MixtapeEntries';
import { MixtapeFormDialog } from './MixtapeFormDialog';

/** Mixtape page (US-05, US-06): tracks with drag reorder, details, cover, collaborators. */
export function MixtapePage() {
  const { id = '' } = useParams();
  const mixtape = useQuery({
    queryKey: queryKeys.playlist(id),
    queryFn: () => playlistsApi.get(id),
  });
  if (!mixtape.data)
    return <QueryState isPending={mixtape.isPending} error={mixtape.error} what="mixtape" />;
  return <Mixtape mixtape={mixtape.data} />;
}

type Open = 'edit' | 'collaborators' | 'delete' | 'report' | null;

function Mixtape({ mixtape }: { mixtape: PlaylistDetail }) {
  const [open, setOpen] = useState<Open>(null);
  const requireLogin = useRequireLogin();
  const isOwner = mixtape.myRole === 'OWNER';
  const canEdit = isOwner || mixtape.myRole === 'EDITOR';
  const playable = mixtape.entries.filter((e) => e.available).map((e) => e.track);
  const spinning = usePlayer(
    (s) => s.status === 'playing' && playable.some((t) => t.id === s.queue[s.index]?.track.id),
  );
  const close = () => setOpen(null);

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end gap-6">
        <div className="w-72">
          <CassetteCard2D
            color={mixtape.cassetteColor}
            style="CLASSIC"
            coverUrl={mixtape.coverUrl}
            label={mixtape.title}
            spinning={spinning}
          />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm tracking-widest text-muted uppercase">
            Mixtape · {mixtape.visibility.toLowerCase()}
            {mixtape.myRole &&
              mixtape.myRole !== 'OWNER' &&
              ` · you are ${mixtape.myRole.toLowerCase()}`}
          </p>
          {/* Mixtape titles use the handwriting face (FRONTEND_PLAN 3). */}
          <h1 className="font-hand text-6xl normal-case">{mixtape.title}</h1>
          <p className="text-muted">
            by <span className="text-paper">{mixtape.owner.displayName}</span> ·{' '}
            {mixtape.trackCount} tracks · {formatLength(mixtape.totalDurationSec)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              onClick={() => playerStore.getState().playList(playable)}
              disabled={playable.length === 0}
            >
              <Play size={16} /> Play
            </Button>
            {isOwner && (
              <>
                <Button variant="ghost" onClick={() => setOpen('edit')}>
                  <Pencil size={16} /> Edit
                </Button>
                <CoverUpload mixtape={mixtape} />
              </>
            )}
            {mixtape.myRole && (
              <Button variant="ghost" onClick={() => setOpen('collaborators')}>
                <Users size={16} /> Collaborators
              </Button>
            )}
            {isOwner ? (
              <Button variant="ghost" onClick={() => setOpen('delete')}>
                <Trash2 size={16} /> Delete
              </Button>
            ) : (
              <Button variant="ghost" onClick={requireLogin(() => setOpen('report'))}>
                <Flag size={16} /> Report
              </Button>
            )}
          </div>
        </div>
      </header>
      {mixtape.description && (
        <p className="max-w-2xl whitespace-pre-line text-muted">{mixtape.description}</p>
      )}
      <MixtapeEntries mixtape={mixtape} editable={canEdit} />

      <MixtapeFormDialog open={open === 'edit'} onClose={close} mixtape={mixtape} onSaved={close} />
      <CollaboratorsDialog mixtape={mixtape} open={open === 'collaborators'} onClose={close} />
      <DeleteDialog mixtape={mixtape} open={open === 'delete'} onClose={close} />
      <ReportDialog
        target={
          open === 'report' ? { type: 'PLAYLIST', id: mixtape.id, name: mixtape.title } : null
        }
        onClose={close}
      />
    </article>
  );
}

/** Cover upload with progress; the server stores a 640x640 WebP. */
function CoverUpload({ mixtape }: { mixtape: PlaylistDetail }) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<number | null>(null);
  const upload = useMutation({
    mutationFn: (file: File) => playlistsApi.uploadCover(mixtape.id, file, setProgress),
    onSuccess: (detail) => {
      queryClient.setQueryData(queryKeys.playlist(mixtape.id), detail);
      toast('Cover updated');
    },
    onError: (err) => toast(`Cover upload failed: ${err.message}`, 'error'),
    onSettled: () => setProgress(null),
  });
  return progress !== null ? (
    <div className="w-40 self-center">
      <ProgressBar value={progress} label="Cover upload" />
    </div>
  ) : (
    <FilePicker
      label={
        <>
          <ImageUp size={16} /> Cover
        </>
      }
      accept={IMAGE_TYPES}
      maxBytes={COVER_MAX_BYTES}
      onFiles={([f]) => upload.mutate(f!)}
    />
  );
}

function DeleteDialog({
  mixtape,
  open,
  onClose,
}: {
  mixtape: PlaylistDetail;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const remove = useMutation({
    mutationFn: () => playlistsApi.remove(mixtape.id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.playlist(mixtape.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myPlaylists });
      toast(`Deleted ${mixtape.title}`);
      navigate('/library?tab=mixtapes', { replace: true });
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title="Delete mixtape">
      <p className="mb-4">
        Delete <strong>{mixtape.title}</strong> and its {mixtape.trackCount} entries? This cannot be
        undone.
      </p>
      <FormAlert error={remove.error} />
      <div className="mt-2 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => remove.mutate()} loading={remove.isPending} className="bg-danger">
          Delete
        </Button>
      </div>
    </Dialog>
  );
}
