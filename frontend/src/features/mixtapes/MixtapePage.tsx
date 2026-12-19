import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, ImageUp, Pencil, Play, Trash2, Users } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { FilePicker, ProgressBar } from '@/components/FilePicker';
import { FormAlert } from '@/components/FormAlert';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { Tape } from '@/components/Tape';
import { usePageTape } from '@/components/layout/usePageTape';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { ReportDialog } from '@/features/report/ReportDialog';
import { formatLength } from '@/lib/format';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { COVER_MAX_BYTES, IMAGE_TYPES } from '@/lib/uploadLimits';
import { playerStore, usePlayer } from '@/stores/player';
import { toast } from '@/stores/ui';
import { CollaboratorsDialog } from './CollaboratorsDialog';
import { MixtapeEntries } from './MixtapeEntries';
import { MixtapeForm, type MixtapeDraft } from './MixtapeFormDialog';

/**
 * Mixtape page (US-05, US-06): tracks with drag reorder, details, cover, collaborators. The owner
 * edits the details in place, next to the tape, whose label follows the form (ADR-070).
 */
export function MixtapePage() {
  const { id = '' } = useParams();
  const mixtape = useQuery({
    queryKey: queryKeys.playlist(id),
    queryFn: () => playlistsApi.get(id),
  });
  if (!mixtape.data)
    return (
      <QueryState
        isPending={mixtape.isPending}
        error={mixtape.error}
        what="mixtape"
        skeleton={<PageSkeleton />}
      />
    );
  return <Mixtape key={mixtape.data.id} mixtape={mixtape.data} />;
}

type Open = 'collaborators' | 'delete' | 'report' | null;

const VISIBILITY_LABEL: Record<PlaylistDetail['visibility'], string> = {
  PUBLIC: 'Public',
  UNLISTED: 'Unlisted',
  PRIVATE: 'Private',
};

function Mixtape({ mixtape }: { mixtape: PlaylistDetail }) {
  const [open, setOpen] = useState<Open>(null);
  // The form's title and colour while editing; null shows the saved ones.
  const [draft, setDraft] = useState<MixtapeDraft | null>(null);
  const stopEditing = useCallback(() => setDraft(null), []);
  // The 3D label is redrawn after a short pause in typing, not on every key.
  const labelTitle = useDebouncedValue(draft ? draft.title || 'Untitled' : mixtape.title, 150);
  const requireLogin = useRequireLogin();
  const isOwner = mixtape.myRole === 'OWNER';
  const canEdit = isOwner || mixtape.myRole === 'EDITOR';
  const playable = mixtape.entries.filter((e) => e.available).map((e) => e.track);
  const spinning = usePlayer(
    (s) => s.status === 'playing' && playable.some((t) => t.id === s.queue[s.index]?.track.id),
  );
  const close = () => setOpen(null);
  // The saved colour: the background should not flicker while the owner tries colours.
  usePageTape(mixtape.cassetteColor);

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end gap-6">
        <Tape
          className="w-72 self-start"
          color={draft?.color ?? mixtape.cassetteColor}
          style="CLASSIC"
          coverUrl={mixtape.coverUrl}
          title={labelTitle}
          artistName={`by ${mixtape.owner.displayName}`}
          handwritten
          spinning={spinning}
          hoverTilt
          dragRotate
        />
        {draft ? (
          <section aria-labelledby="edit-mixtape" className="max-w-xl min-w-72 flex-1">
            <h2 id="edit-mixtape" className="mb-3 text-xl">
              Edit mixtape
            </h2>
            <MixtapeForm
              mixtape={mixtape}
              onSaved={() => {
                stopEditing();
                // The form closes in place, so say that the change was kept.
                toast('Mixtape saved');
              }}
              onCancel={stopEditing}
              onDraft={setDraft}
            />
          </section>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">
              {VISIBILITY_LABEL[mixtape.visibility]} mixtape
              {mixtape.myRole &&
                mixtape.myRole !== 'OWNER' &&
                `, you are ${mixtape.myRole === 'EDITOR' ? 'an editor' : 'a viewer'}`}
            </p>
            {/* Mixtape titles use the handwriting face (FRONTEND_PLAN 3). */}
            <h1 className="font-hand text-6xl font-bold">{mixtape.title}</h1>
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
                  <Button
                    variant="ghost"
                    onClick={() => setDraft({ title: mixtape.title, color: mixtape.cassetteColor })}
                  >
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
        )}
      </header>
      {mixtape.description && (
        <p className="max-w-2xl whitespace-pre-line text-muted">{mixtape.description}</p>
      )}
      <MixtapeEntries mixtape={mixtape} editable={canEdit} />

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
        <Button onClick={() => remove.mutate()} loading={remove.isPending} variant="danger">
          Delete
        </Button>
      </div>
    </Dialog>
  );
}
