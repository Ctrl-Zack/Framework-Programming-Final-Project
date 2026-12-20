import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Clock, ExternalLink, ImageUp, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { studioApi, type AlbumFields } from '@/api/endpoints/studio';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumDetail, ReleaseStatus, StatusLogEntry } from '@/api/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ChoiceFields';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageHeader } from '@/components/PageHeader';
import { Section } from '@/components/Section';
import { Artwork } from '@/components/Artwork';
import { Modal } from '@/components/Modal';
import { FilePicker, ProgressBar } from '@/components/FilePicker';
import { FormAlert } from '@/components/FormAlert';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { formatLength, plural } from '@/lib/format';
import { COVER_MAX_BYTES, IMAGE_TYPES } from '@/lib/uploadLimits';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/lib/toast';
import { AlbumForm } from './AlbumForm';
import { TYPE_LABEL } from '@/lib/labels';
import { canChange, ownerAction } from './editRules';
import { StatusBadge } from '@/components/StatusBadge';
import { StatusTimeline } from './StatusTimeline';
import { TracksSection } from './TracksSection';

/** Release manager for one album (US-07, US-11). */
export function AlbumEditorPage() {
  const { id = '' } = useParams();
  const album = useQuery({ queryKey: queryKeys.album(id), queryFn: () => catalogApi.album(id) });
  const log = useQuery({
    queryKey: queryKeys.statusLog(id),
    queryFn: () => studioApi.statusLog(id),
  });
  if (!album.data)
    return (
      <QueryState
        isPending={album.isPending}
        error={album.error}
        what="album"
        skeleton={<PageSkeleton />}
      />
    );
  return <Editor album={album.data} log={log.data ?? []} />;
}

/** After any change: the album, its timeline, the release lists and the dashboard may differ. */
function useRefresh(albumId: string) {
  const queryClient = useQueryClient();
  return (album?: AlbumDetail) => {
    if (album) queryClient.setQueryData(queryKeys.album(albumId), album);
    void queryClient.invalidateQueries({ queryKey: queryKeys.statusLog(albumId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.myAlbums });
    void queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
    // Lists that show this album's artwork (home, library) pick up a new colour.
    void queryClient.invalidateQueries({ queryKey: queryKeys.newReleases });
    void queryClient.invalidateQueries({ queryKey: queryKeys.libraryAll });
    return album
      ? Promise.resolve()
      : queryClient.invalidateQueries({ queryKey: queryKeys.album(albumId) });
  };
}

function Editor({ album, log }: { album: AlbumDetail; log: StatusLogEntry[] }) {
  const ownArtistId = useAuthStore((s) => s.user?.artist?.id ?? '');
  const refresh = useRefresh(album.id);
  const status = album.status!;
  const save = useMutation({
    mutationFn: (fields: Partial<AlbumFields>) => studioApi.updateAlbum(album.id, fields),
    onSuccess: (updated) => {
      void refresh(updated);
      toast('Album saved');
    },
  });

  return (
    <article className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <PageHeader
          inset
          color={album.cassette.color}
          art={
            <Artwork
              src={album.coverUrl}
              name={album.title}
              color={album.cassette.color}
              className="rounded-lg shadow-xl shadow-black/40"
            />
          }
          kicker={<StatusBadge status={status} />}
          title={album.title}
          titleClassName="sm:text-4xl xl:text-5xl"
          meta={[
            `${TYPE_LABEL[album.type]}, ${album.genre.name}`,
            plural(album.trackCount, 'track'),
            formatLength(album.totalDurationSec),
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <StatusActions album={album} onChanged={refresh} />
          {status === 'PUBLISHED' && (
            <Button asChild variant="secondary">
              <Link to={`/album/${album.id}`}>
                <ExternalLink /> Public page
              </Link>
            </Button>
          )}
          {canChange(status, 'structure') && <CoverUpload album={album} onUploaded={refresh} />}
        </div>
        <StatusNotice status={status} log={log} />
      </div>

      <Section title="Details">
        <FormAlert error={save.error} />
        {/* key: a saved album remounts the form, so its "changed" state starts fresh. */}
        <AlbumForm
          key={JSON.stringify([
            album.title,
            album.description,
            album.cassette,
            album.genre.id,
            album.type,
            album.releaseDate,
          ])}
          album={album}
          saving={save.isPending}
          onSave={(f) => save.mutate(f)}
        />
      </Section>

      <TracksSection album={album} ownArtistId={ownArtistId} onChanged={() => refresh()} />
      {log.length > 0 && <StatusTimeline entries={log} />}
    </article>
  );
}

/** Why the album is locked, or what the artist should do next; nothing for a draft or a live album. */
function StatusNotice({ status, log }: { status: ReleaseStatus; log: StatusLogEntry[] }) {
  const last = [...log].reverse().find((e) => e.to === status);
  if (status === 'REJECTED')
    return (
      <Alert variant="destructive" className="animate-in fade-in-0">
        <XCircle aria-hidden />
        <AlertTitle>Rejected{last?.reason ? `: “${last.reason}”` : ''}</AlertTitle>
        <AlertDescription>Reopen the album to fix it and submit again.</AlertDescription>
      </Alert>
    );
  if (status === 'TAKEN_DOWN')
    return (
      <Alert variant="destructive" className="animate-in fade-in-0">
        <Ban aria-hidden />
        <AlertTitle>Taken down{last?.reason ? `: “${last.reason}”` : ' by you'}</AlertTitle>
        <AlertDescription>
          A taken-down album cannot be edited; it can only be deleted.
        </AlertDescription>
      </Alert>
    );
  if (status === 'PENDING_REVIEW')
    return (
      <Alert variant="warning" className="animate-in fade-in-0">
        <Clock aria-hidden />
        <AlertTitle>In review</AlertTitle>
        <AlertDescription>
          Nothing can change until an admin approves or rejects it.
        </AlertDescription>
      </Alert>
    );
  return null;
}

/** The one status action this status allows, plus delete when the rules allow it. */
function StatusActions({
  album,
  onChanged,
}: {
  album: AlbumDetail;
  onChanged: (a?: AlbumDetail) => Promise<unknown>;
}) {
  const [open, setOpen] = useState<'submit' | 'unpublish' | 'delete' | null>(null);
  const action = ownerAction(album.status!);
  const reopen = useMutation({
    mutationFn: () => studioApi.reopen(album.id),
    onSuccess: (a) => {
      void onChanged(a);
      toast('Back to draft');
    },
    onError: (err) => toast(err.message, 'error'),
  });
  const close = () => setOpen(null);
  return (
    <>
      {action === 'submit' && <Button onClick={() => setOpen('submit')}>Submit for review</Button>}
      {action === 'reopen' && (
        <Button onClick={() => reopen.mutate()} loading={reopen.isPending}>
          Reopen as draft
        </Button>
      )}
      {action === 'unpublish' && (
        <Button variant="secondary" onClick={() => setOpen('unpublish')}>
          Unpublish
        </Button>
      )}
      {canChange(album.status!, 'delete') && (
        <Button variant="destructive" onClick={() => setOpen('delete')}>
          Delete
        </Button>
      )}
      <SubmitDialog album={album} open={open === 'submit'} onClose={close} onDone={onChanged} />
      <UnpublishDialog
        album={album}
        open={open === 'unpublish'}
        onClose={close}
        onDone={onChanged}
      />
      <DeleteDialog album={album} open={open === 'delete'} onClose={close} />
    </>
  );
}

type ActionDialogProps = {
  album: AlbumDetail;
  open: boolean;
  onClose: () => void;
  onDone: (a?: AlbumDetail) => Promise<unknown>;
};

/** Submit needs the rights confirmation; a 422 lists everything still missing. */
function SubmitDialog({ album, open, onClose, onDone }: ActionDialogProps) {
  const [rights, setRights] = useState(false);
  const submit = useMutation({
    mutationFn: () => studioApi.submit(album.id),
    onSuccess: (a) => {
      onClose();
      void onDone(a);
      toast('Submitted for review');
    },
  });
  return (
    <Modal open={open} onClose={onClose} title="Submit for review">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          An admin checks the release. Once approved it goes live on its release date. While in
          review, nothing can change.
        </p>
        <FormAlert error={submit.error} />
        <CheckboxField
          label="I confirm I own or have licensed all rights to this music and artwork."
          checked={rights}
          onChange={setRights}
        />
        <Button
          onClick={() => submit.mutate()}
          disabled={!rights}
          loading={submit.isPending}
          className="self-end"
        >
          Submit
        </Button>
      </div>
    </Modal>
  );
}

function UnpublishDialog({ album, open, onClose, onDone }: ActionDialogProps) {
  const unpublish = useMutation({
    mutationFn: () => studioApi.unpublish(album.id),
    onSuccess: (a) => {
      onClose();
      void onDone(a);
      toast('Unpublished');
    },
  });
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Unpublish album"
      confirmLabel="Unpublish"
      onConfirm={() => unpublish.mutate()}
      pending={unpublish.isPending}
      error={<FormAlert error={unpublish.error} />}
    >
      <strong>{album.title}</strong> disappears from search and the catalogue, and its tracks stop
      streaming. A taken-down album cannot be published again; it can only be deleted.
    </ConfirmDialog>
  );
}

function DeleteDialog({ album, open, onClose }: Omit<ActionDialogProps, 'onDone'>) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => studioApi.deleteAlbum(album.id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.album(album.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myAlbums });
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
      toast(`Deleted ${album.title}`);
      navigate('/studio/albums', { replace: true });
    },
  });
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Delete album"
      confirmLabel="Delete"
      onConfirm={() => remove.mutate()}
      pending={remove.isPending}
      error={<FormAlert error={remove.error} />}
    >
      Delete <strong>{album.title}</strong>, its tracks and files? This cannot be undone.
    </ConfirmDialog>
  );
}

/** Album cover: JPEG, PNG or WebP up to 5 MB, at least 500x500 and nearly square (checked by the server). */
function CoverUpload({
  album,
  onUploaded,
}: {
  album: AlbumDetail;
  onUploaded: (a?: AlbumDetail) => Promise<unknown>;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const upload = useMutation({
    mutationFn: (file: File) => studioApi.uploadCover(album.id, file, setProgress),
    onSuccess: (a) => {
      void onUploaded(a);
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
          <ImageUp size={16} /> {album.coverUrl ? 'Change cover' : 'Add cover'}
        </>
      }
      accept={IMAGE_TYPES}
      maxBytes={COVER_MAX_BYTES}
      onFiles={([f]) => upload.mutate(f!)}
    />
  );
}
