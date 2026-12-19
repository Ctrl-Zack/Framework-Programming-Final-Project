import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, ImageUp } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { catalogApi } from '@/api/endpoints/catalog';
import { studioApi, type AlbumFields } from '@/api/endpoints/studio';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumDetail, StatusLogEntry } from '@/api/types';
import { Button } from '@/components/Button';
import { CassetteCard2D } from '@/components/CassetteCard2D';
import { Dialog } from '@/components/Dialog';
import { FilePicker, ProgressBar } from '@/components/FilePicker';
import { FormAlert } from '@/components/FormAlert';
import { QueryState } from '@/components/QueryState';
import { PageSkeleton } from '@/components/Skeleton';
import { formatLength, plural } from '@/lib/format';
import { COVER_MAX_BYTES, IMAGE_TYPES } from '@/lib/uploadLimits';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/stores/ui';
import { AlbumForm } from './AlbumForm';
import { canChange, ownerAction } from './editRules';
import { StatusBadge } from './StudioLayout';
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
    // Lists that show this album's tape (home shelf, library) pick up a new colour or style.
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
  const rejection =
    status === 'REJECTED' ? [...log].reverse().find((e) => e.to === 'REJECTED')?.reason : null;
  const takedown =
    status === 'TAKEN_DOWN' ? [...log].reverse().find((e) => e.to === 'TAKEN_DOWN') : null;

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-wrap items-end gap-6">
        <div className="w-64">
          <CassetteCard2D
            color={album.cassette.color}
            style={album.cassette.style}
            coverUrl={album.coverUrl}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Link to="/studio/albums" className="text-sm text-muted hover:underline">
            ← Releases
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-4xl">{album.title}</h1>
            <StatusBadge status={status} />
          </div>
          <p className="text-muted">
            {album.type.toLowerCase()} · {album.genre.name} · {plural(album.trackCount, 'track')} ·{' '}
            {formatLength(album.totalDurationSec)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusActions album={album} onChanged={refresh} />
            {status === 'PUBLISHED' && (
              <Link
                to={`/album/${album.id}`}
                className="inline-flex items-center gap-2 rounded-md border border-shelf-line px-4 py-2 text-sm font-semibold hover:bg-shelf"
              >
                <ExternalLink size={16} /> Public page
              </Link>
            )}
            {canChange(status, 'structure') && <CoverUpload album={album} onUploaded={refresh} />}
          </div>
        </div>
      </header>

      {rejection && (
        <p role="status" className="rounded-md border border-danger/60 bg-danger/10 p-3 text-sm">
          Rejected: “{rejection}”. Reopen the album to fix it and submit again.
        </p>
      )}
      {takedown && (
        <p role="status" className="rounded-md border border-danger/60 bg-danger/10 p-3 text-sm">
          Taken down{takedown.reason ? `: “${takedown.reason}”` : ' by you'}. A taken-down album
          cannot be edited; it can only be deleted.
        </p>
      )}
      {status === 'PENDING_REVIEW' && (
        <p role="status" className="rounded-md border border-warn/60 bg-warn/10 p-3 text-sm">
          In review. Nothing can change until an admin approves or rejects it.
        </p>
      )}

      <section aria-labelledby="details-title" className="flex flex-col gap-4">
        <h2 id="details-title" className="text-2xl">
          Details
        </h2>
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
      </section>

      <TracksSection album={album} ownArtistId={ownArtistId} onChanged={() => refresh()} />
      {log.length > 0 && <StatusTimeline entries={log} />}
    </article>
  );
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
        <Button variant="ghost" onClick={() => setOpen('unpublish')}>
          Unpublish
        </Button>
      )}
      {canChange(album.status!, 'delete') && (
        <Button
          variant="ghost"
          onClick={() => setOpen('delete')}
          className="border-danger text-danger"
        >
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
    <Dialog open={open} onClose={onClose} title="Submit for review">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          An admin checks the release. Once approved it goes live on its release date. While in
          review, nothing can change.
        </p>
        <FormAlert error={submit.error} />
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={rights}
            onChange={(e) => setRights(e.target.checked)}
            className="mt-1"
          />
          I confirm I own or have licensed all rights to this music and artwork.
        </label>
        <Button onClick={() => submit.mutate()} disabled={!rights} loading={submit.isPending}>
          Submit
        </Button>
      </div>
    </Dialog>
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
    <Dialog open={open} onClose={onClose} title="Unpublish album">
      <p className="mb-4 text-sm">
        <strong>{album.title}</strong> disappears from search and the catalogue, and its tracks stop
        streaming. A taken-down album cannot be published again; it can only be deleted.
      </p>
      <FormAlert error={unpublish.error} />
      <div className="mt-2 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={() => unpublish.mutate()}
          loading={unpublish.isPending}
          className="bg-danger"
        >
          Unpublish
        </Button>
      </div>
    </Dialog>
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
    <Dialog open={open} onClose={onClose} title="Delete album">
      <p className="mb-4 text-sm">
        Delete <strong>{album.title}</strong>, its tracks and files? This cannot be undone.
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
