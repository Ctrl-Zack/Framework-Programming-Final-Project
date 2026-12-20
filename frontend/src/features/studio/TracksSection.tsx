import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Eye, EyeOff, FileAudio, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { studioApi } from '@/api/endpoints/studio';
import type { AlbumDetail, TrackInAlbum } from '@/api/types';
import { Button } from '@/components/ui/button';
import { FilePicker, ProgressBar } from '@/components/FilePicker';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { formatDuration } from '@/lib/format';
import { trackSchema, type TrackValues } from '@/lib/schemas';
import { AUDIO_MAX_BYTES, AUDIO_TYPES, BULK_MAX_FILES } from '@/lib/uploadLimits';
import { toast } from '@/lib/toast';
import { canChange } from './editRules';
import { swapTracks } from './moveTrack';
import { TrackEditDialog } from './TrackEditDialog';
import { UploadDropzone } from './UploadDropzone';

type Props = { album: AlbumDetail; ownArtistId: string; onChanged: () => Promise<unknown> };

const iconButton =
  'rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent';

/** The album's tracks: upload (single or bulk), order, edit, hide, replace audio, delete. */
export function TracksSection({ album, ownArtistId, onChanged }: Props) {
  const status = album.status!;
  const structure = canChange(status, 'structure');
  const [editing, setEditing] = useState<string | null>(null);
  const tracks = [...album.tracks].sort((a, b) => a.trackNumber - b.trackNumber);

  // Every track change reloads the album (numbers, durations and flags come from the server).
  const run = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSettled: () => onChanged(),
    onError: (err) => toast(err.message, 'error'),
  });
  const move = (index: number, by: -1 | 1) =>
    run.mutate(() =>
      swapTracks(tracks[index]!, tracks[index + by]!, tracks, (id, n) =>
        studioApi.updateTrack(id, { trackNumber: n }),
      ),
    );

  return (
    <section aria-labelledby="tracks-title" className="flex flex-col gap-4">
      <h2 id="tracks-title" className="text-2xl">
        Tracks
      </h2>
      {tracks.length === 0 && (
        <p className="text-muted-foreground">
          No tracks yet. Upload at least one before submitting.
        </p>
      )}
      <ol className="flex flex-col">
        {tracks.map((t, i) => (
          <TrackRow
            key={t.id}
            track={t}
            first={i === 0}
            last={i === tracks.length - 1}
            busy={run.isPending}
            structure={structure}
            editable={canChange(status, 'trackEdit')}
            hideable={canChange(status, 'visibility')}
            onMove={(by) => move(i, by)}
            onEdit={() => setEditing(t.id)}
            onHide={() => run.mutate(() => studioApi.setHidden(t.id, !t.hidden))}
            onDelete={() => run.mutate(() => studioApi.deleteTrack(t.id))}
            onReplace={(file) => run.mutate(() => studioApi.replaceAudio(t.id, file))}
          />
        ))}
      </ol>
      {structure && <Uploads albumId={album.id} onUploaded={onChanged} />}
      <TrackEditDialog
        trackId={editing}
        ownArtistId={ownArtistId}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          toast('Track saved');
          void onChanged();
        }}
      />
    </section>
  );
}

type RowProps = {
  track: TrackInAlbum;
  first: boolean;
  last: boolean;
  busy: boolean;
  structure: boolean;
  editable: boolean;
  hideable: boolean;
  onMove: (by: -1 | 1) => void;
  onEdit: () => void;
  onHide: () => void;
  onDelete: () => void;
  onReplace: (file: File) => void;
};

function TrackRow({
  track: t,
  first,
  last,
  busy,
  structure,
  editable,
  hideable,
  onMove,
  onEdit,
  onHide,
  onDelete,
  onReplace,
}: RowProps) {
  return (
    <li className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 rounded-md transition-colors hover:bg-accent/60 px-2 py-2">
      <span className="text-center text-muted-foreground tabular-nums">{t.trackNumber}</span>
      <div className="min-w-0">
        <p className="truncate font-medium">
          {t.title}
          {t.explicit && (
            <span className="ml-2 rounded bg-muted-foreground px-1 text-xs text-background">E</span>
          )}
          {t.hidden && <span className="ml-2 text-xs text-warning">hidden</span>}
          {t.hasAudio === false && <span className="ml-2 text-xs text-destructive">no audio</span>}
        </p>
        <p className="truncate text-sm text-muted-foreground">
          {formatDuration(t.durationSec)}
          {t.featuredArtists.length > 0 &&
            ` · feat. ${t.featuredArtists.map((a) => a.artistName).join(', ')}`}
        </p>
      </div>
      <div className="flex items-center">
        {structure && (
          <>
            <button
              type="button"
              className={iconButton}
              disabled={first || busy}
              onClick={() => onMove(-1)}
              aria-label={`Move ${t.title} up`}
            >
              <ArrowUp size={16} />
            </button>
            <button
              type="button"
              className={iconButton}
              disabled={last || busy}
              onClick={() => onMove(1)}
              aria-label={`Move ${t.title} down`}
            >
              <ArrowDown size={16} />
            </button>
          </>
        )}
        {editable && (
          <button
            type="button"
            className={iconButton}
            disabled={busy}
            onClick={onEdit}
            aria-label={`Edit ${t.title}`}
          >
            <Pencil size={16} />
          </button>
        )}
        {hideable && (
          <button
            type="button"
            className={iconButton}
            disabled={busy}
            onClick={onHide}
            aria-label={`${t.hidden ? 'Unhide' : 'Hide'} ${t.title}`}
          >
            {t.hidden ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
        )}
        {structure && (
          <>
            <FilePicker
              label={<FileAudio size={16} />}
              ariaLabel={`Replace audio of ${t.title}`}
              accept={AUDIO_TYPES}
              maxBytes={AUDIO_MAX_BYTES}
              onFiles={([file]) => onReplace(file!)}
              disabled={busy}
              className={iconButton}
            />
            <button
              type="button"
              className={iconButton}
              disabled={busy}
              onClick={onDelete}
              aria-label={`Delete ${t.title}`}
            >
              <Trash2 size={16} />
            </button>
          </>
        )}
      </div>
    </li>
  );
}

/** One track with its details, or up to 10 at once titled by file name. Both show progress. */
function Uploads({ albumId, onUploaded }: { albumId: string; onUploaded: () => Promise<unknown> }) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const form = useForm<TrackValues>({
    resolver: zodResolver(trackSchema),
    defaultValues: { title: '', explicit: false, lyrics: '' },
  });

  const single = useMutation({
    mutationFn: (v: TrackValues) => studioApi.uploadTrack(albumId, file!, v, setProgress),
    onSuccess: (track) => {
      toast(`Uploaded ${track.title}`);
      form.reset();
      setFile(null);
    },
    onSettled: () => {
      setProgress(null);
      void onUploaded();
    },
  });
  const bulk = useMutation({
    mutationFn: (files: File[]) => studioApi.uploadTracks(albumId, files, setProgress),
    onSuccess: (tracks) => toast(`Uploaded ${tracks.length} tracks`),
    onError: (err) => toast(`Upload failed: ${err.message}`, 'error'),
    onSettled: () => {
      setProgress(null);
      void onUploaded();
    },
  });
  const busy = progress !== null;

  return (
    <div className="rounded-lg bg-secondary/50 grid gap-6  p-4 md:grid-cols-2">
      <form
        onSubmit={form.handleSubmit((v) => file && single.mutate(v))}
        noValidate
        className="flex flex-col gap-3"
        aria-label="Upload one track"
      >
        <h3 className="text-lg">Upload one track</h3>
        <FormAlert error={single.error} />
        <TextField
          label="Track title"
          error={form.formState.errors.title?.message}
          {...form.register('title')}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register('explicit')} /> Explicit
        </label>
        <div className="flex items-center gap-3 text-sm">
          <FilePicker
            label="Choose audio"
            accept={AUDIO_TYPES}
            maxBytes={AUDIO_MAX_BYTES}
            onFiles={([f]) => {
              setFile(f!);
              // Suggest the file name as the title when none is typed yet.
              if (!form.getValues('title')) form.setValue('title', f!.name.replace(/\.[^.]+$/, ''));
            }}
            disabled={busy}
          />
          <span className="truncate text-muted-foreground">
            {file ? file.name : 'No file chosen'}
          </span>
        </div>
        <Button
          type="submit"
          disabled={!file || busy}
          loading={single.isPending}
          className="self-start"
        >
          Upload
        </Button>
      </form>
      <div className="flex flex-col gap-3">
        <h3 className="text-lg">Upload several</h3>
        <UploadDropzone
          accept={AUDIO_TYPES}
          maxBytes={AUDIO_MAX_BYTES}
          maxFiles={BULK_MAX_FILES}
          onFiles={(files) => bulk.mutate(files)}
          disabled={busy}
          hint="MP3, FLAC, WAV or OGG, up to 20 MB and 5 s to 20 min each; up to 10 files. Titles come from the file names."
        />
      </div>
      {busy && (
        <div className="md:col-span-2">
          <ProgressBar value={progress} label="Track upload" />
        </div>
      )}
    </div>
  );
}
