import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Eye, EyeOff, FileAudio, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { studioApi } from '@/api/endpoints/studio';
import type { AlbumDetail, TrackInAlbum } from '@/api/types';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { CheckboxField } from '@/components/ChoiceFields';
import { IconButton } from '@/components/IconButton';
import { Section } from '@/components/Section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FilePicker, ProgressBar } from '@/components/FilePicker';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { formatDuration } from '@/lib/format';
import { computeAudioPeaks } from '@/lib/peaks';
import { LIST_ROW } from '@/lib/styles';
import { cn } from '@/lib/utils';
import { trackSchema, type TrackValues } from '@/lib/schemas';
import { AUDIO_MAX_BYTES, AUDIO_TYPES, BULK_MAX_FILES } from '@/lib/uploadLimits';
import { toast } from '@/lib/toast';
import { canChange } from './editRules';
import { swapTracks } from './moveTrack';
import { TrackEditDialog } from './TrackEditDialog';
import { UploadDropzone } from './UploadDropzone';

type Props = { album: AlbumDetail; ownArtistId: string; onChanged: () => Promise<unknown> };

export function TracksSection({ album, ownArtistId, onChanged }: Props) {
  const status = album.status!;
  const structure = canChange(status, 'structure');
  const [editing, setEditing] = useState<string | null>(null);
  const tracks = [...album.tracks].sort((a, b) => a.trackNumber - b.trackNumber);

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
    <Section title="Tracks">
      {tracks.length === 0 && (
        <p className="text-muted-foreground">
          No tracks yet. Upload at least one before submitting.
        </p>
      )}
      <AnimatedList as="ol" className="flex flex-col">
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
            onReplace={(file) =>
              run.mutate(async () => {
                const peaks = await computeAudioPeaks(file);
                return studioApi.replaceAudio(t.id, file, undefined, peaks ?? undefined);
              })
            }
          />
        ))}
      </AnimatedList>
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
    </Section>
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
    <AnimatedItem
      className={cn(LIST_ROW, 'grid grid-cols-[2rem_1fr_auto] items-center gap-3 py-2')}
    >
      <span className="text-center text-muted-foreground tabular-nums">{t.trackNumber}</span>
      <div className="min-w-0">
        <p className={cn('flex min-w-0 items-center gap-2 font-medium', t.hidden && 'opacity-60')}>
          <span className="truncate">{t.title}</span>
          {t.explicit && (
            <Badge variant="secondary" title="Explicit" className="shrink-0 px-1.5">
              E
            </Badge>
          )}
          {t.hidden && (
            <Badge variant="outline" className="shrink-0 text-warning">
              Hidden
            </Badge>
          )}
          {t.hasAudio === false && (
            <Badge variant="outline" className="shrink-0 text-destructive">
              No audio
            </Badge>
          )}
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
            <IconButton
              label={`Move ${t.title} up`}
              disabled={first || busy}
              onClick={() => onMove(-1)}
            >
              <ArrowUp />
            </IconButton>
            <IconButton
              label={`Move ${t.title} down`}
              disabled={last || busy}
              onClick={() => onMove(1)}
            >
              <ArrowDown />
            </IconButton>
          </>
        )}
        {editable && (
          <IconButton label={`Edit ${t.title}`} disabled={busy} onClick={onEdit}>
            <Pencil />
          </IconButton>
        )}
        {hideable && (
          <IconButton
            label={`${t.hidden ? 'Unhide' : 'Hide'} ${t.title}`}
            disabled={busy}
            onClick={onHide}
          >
            {t.hidden ? <Eye /> : <EyeOff />}
          </IconButton>
        )}
        {structure && (
          <>
            <FilePicker
              accept={AUDIO_TYPES}
              maxBytes={AUDIO_MAX_BYTES}
              onFiles={([file]) => onReplace(file!)}
              disabled={busy}
              renderTrigger={(open) => (
                <IconButton label={`Replace audio of ${t.title}`} disabled={busy} onClick={open}>
                  <FileAudio />
                </IconButton>
              )}
            />
            <IconButton
              label={`Delete ${t.title}`}
              disabled={busy}
              onClick={onDelete}
              className="hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 />
            </IconButton>
          </>
        )}
      </div>
    </AnimatedItem>
  );
}

function Uploads({ albumId, onUploaded }: { albumId: string; onUploaded: () => Promise<unknown> }) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const form = useForm<TrackValues>({
    resolver: zodResolver(trackSchema),
    defaultValues: { title: '', explicit: false, lyrics: '', syncedLyricsLrc: '' },
  });

  const single = useMutation({
    mutationFn: async (v: TrackValues) => {
      const peaks = await computeAudioPeaks(file!);
      return studioApi.uploadTrack(
        albumId,
        file!,
        { ...v, peaks: peaks ?? undefined },
        setProgress,
      );
    },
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
    mutationFn: async (files: File[]) => {
      const peaksList = await Promise.all(files.map((f) => computeAudioPeaks(f)));
      return studioApi.uploadTracks(
        albumId,
        files,
        setProgress,
        peaksList.some(Boolean) ? peaksList : undefined,
      );
    },
    onSuccess: (tracks) => toast(`Uploaded ${tracks.length} tracks`),
    onError: (err) => toast(`Upload failed: ${err.message}`, 'error'),
    onSettled: () => {
      setProgress(null);
      void onUploaded();
    },
  });
  const busy = progress !== null;

  return (
    <Card>
      <CardContent className="grid gap-6 @2xl/main:grid-cols-2">
        <form
          onSubmit={form.handleSubmit((v) => file && single.mutate(v))}
          noValidate
          className="flex flex-col gap-3"
          aria-label="Upload one track"
        >
          <h3 className="font-semibold">Upload one track</h3>
          <FormAlert error={single.error} />
          <TextField
            label="Track title"
            error={form.formState.errors.title?.message}
            {...form.register('title')}
          />
          <Controller
            control={form.control}
            name="explicit"
            render={({ field }) => (
              <CheckboxField label="Explicit" checked={field.value} onChange={field.onChange} />
            )}
          />
          <div className="flex items-center gap-3 text-sm">
            <FilePicker
              label="Choose audio"
              accept={AUDIO_TYPES}
              maxBytes={AUDIO_MAX_BYTES}
              onFiles={([f]) => {
                setFile(f!);
                if (!form.getValues('title'))
                  form.setValue('title', f!.name.replace(/\.[^.]+$/, ''));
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
          <h3 className="font-semibold">Upload several</h3>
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
          <div className="@2xl/main:col-span-2">
            <ProgressBar value={progress} label="Track upload" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
