import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, ImageUp, Pencil, Trash2, Users } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail } from '@/api/types';
import { ActionRow } from '@/components/ActionRow';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { ProgressBar } from '@/components/FilePicker';
import { FormAlert } from '@/components/FormAlert';
import { Hero } from '@/components/Hero';
import { type MoreItem } from '@/components/MoreMenu';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { Tape } from '@/components/Tape';
import { usePageTape } from '@/components/layout/usePageTape';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { ReportDialog } from '@/features/report/ReportDialog';
import { formatLength, plural } from '@/lib/format';
import { pickFiles } from '@/lib/pickFiles';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { COVER_MAX_BYTES, IMAGE_TYPES } from '@/lib/uploadLimits';
import { useListPlayback } from '@/features/player/useListPlayback';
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
  const playback = useListPlayback(playable);
  const cover = useCoverUpload(mixtape);
  const close = () => setOpen(null);
  // The saved colour: the background should not flicker while the owner tries colours.
  usePageTape(mixtape.cassetteColor);

  // Audit F7: everything but Play in "more", Delete last and apart.
  const more: MoreItem[] = [];
  if (isOwner) {
    more.push(
      {
        label: 'Edit details',
        icon: <Pencil size={16} />,
        onSelect: () => setDraft({ title: mixtape.title, color: mixtape.cassetteColor }),
      },
      { label: 'Change cover…', icon: <ImageUp size={16} />, onSelect: cover.choose },
    );
  }
  if (mixtape.myRole) {
    more.push({
      label: 'Collaborators',
      icon: <Users size={16} />,
      onSelect: () => setOpen('collaborators'),
    });
  }
  more.push(
    isOwner
      ? {
          label: 'Delete',
          icon: <Trash2 size={16} />,
          onSelect: () => setOpen('delete'),
          danger: true,
        }
      : {
          label: 'Report',
          icon: <Flag size={16} />,
          onSelect: requireLogin(() => setOpen('report')),
        },
  );

  return (
    <article className="flex flex-col gap-6">
      <Hero
        color={mixtape.cassetteColor}
        coverUrl={mixtape.coverUrl}
        art={
          <Tape
            color={draft?.color ?? mixtape.cassetteColor}
            style="CLASSIC"
            coverUrl={mixtape.coverUrl}
            title={labelTitle}
            artistName={`by ${mixtape.owner.displayName}`}
            handwritten
            spinning={playback.playing}
            hoverTilt
            dragRotate
          />
        }
        kicker={
          <>
            {VISIBILITY_LABEL[mixtape.visibility]} mixtape
            {mixtape.myRole &&
              mixtape.myRole !== 'OWNER' &&
              `, you are ${mixtape.myRole === 'EDITOR' ? 'an editor' : 'a viewer'}`}
          </>
        }
        // Mixtape titles use the handwriting face (FRONTEND_PLAN 3).
        title={mixtape.title}
        titleClassName="font-hand font-bold sm:text-5xl xl:text-6xl"
        meta={[
          <span key="owner">
            by <span className="font-semibold text-paper">{mixtape.owner.displayName}</span>
          </span>,
          plural(mixtape.trackCount, 'track'),
          formatLength(mixtape.totalDurationSec),
        ]}
        actions={
          <>
            <ActionRow
              name={mixtape.title}
              playing={playback.playing}
              onPlay={playback.onPlay}
              playDisabled={playable.length === 0}
              more={more}
            />
            {cover.progress !== null && (
              <div className="mt-3 w-48">
                <ProgressBar value={cover.progress} label="Cover upload" />
              </div>
            )}
            {cover.input}
          </>
        }
      >
        {/* The owner edits in place, next to the tape, whose label follows the form (ADR-070). */}
        {draft && (
          <section aria-labelledby="edit-mixtape" className="max-w-xl min-w-72 flex-1">
            <h1 id="edit-mixtape" className="mb-3 text-2xl">
              Edit mixtape
            </h1>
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
        )}
      </Hero>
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

/**
 * Cover upload with progress; the server stores a 640x640 WebP. The file dialog opens from the
 * "more" menu (`choose`), so the hidden file input is rendered by the page (`input`).
 */
function useCoverUpload(mixtape: PlaylistDetail) {
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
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
  const input = (
    <input
      ref={fileInput}
      type="file"
      accept={IMAGE_TYPES.join(',')}
      hidden
      onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = ''; // choosing the same file again fires change again
        pickFiles(files, IMAGE_TYPES, COVER_MAX_BYTES, 1, ([f]) => upload.mutate(f!));
      }}
    />
  );
  return { input, progress, choose: () => fileInput.current?.click() };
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
