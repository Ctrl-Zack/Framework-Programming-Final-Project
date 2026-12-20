import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { catalogApi } from '@/api/endpoints/catalog';
import { studioApi } from '@/api/endpoints/studio';
import { queryKeys } from '@/api/queryKeys';
import type { ArtistRef, TrackDetail } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/Modal';
import { FormAlert } from '@/components/FormAlert';
import { QueryState } from '@/components/QueryState';
import { CheckboxField } from '@/components/ChoiceFields';
import { TextField } from '@/components/FormField';
import { serializeLrc } from '@/lib/lyrics';
import { trackSchema, type TrackValues } from '@/lib/schemas';
import { FeaturedPicker } from './FeaturedPicker';
import { LyricsEditor } from './LyricsEditor';

type Props = {
  trackId: string | null;
  ownArtistId: string;
  onClose: () => void;
  onSaved: () => void;
};

export function TrackEditDialog({ trackId, ownArtistId, onClose, onSaved }: Props) {
  return (
    <Modal open={trackId !== null} onClose={onClose} title="Edit track" wide>
      {trackId && <LoadTrack trackId={trackId} ownArtistId={ownArtistId} onSaved={onSaved} />}
    </Modal>
  );
}

function LoadTrack({
  trackId,
  ownArtistId,
  onSaved,
}: Omit<Props, 'trackId' | 'onClose'> & { trackId: string }) {
  const track = useQuery({
    queryKey: queryKeys.track(trackId),
    queryFn: () => catalogApi.track(trackId),
  });
  if (!track.data)
    return <QueryState isPending={track.isPending} error={track.error} what="track" />;
  return <TrackForm track={track.data} ownArtistId={ownArtistId} onSaved={onSaved} />;
}

function TrackForm({
  track,
  ownArtistId,
  onSaved,
}: {
  track: TrackDetail;
  ownArtistId: string;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [featured, setFeatured] = useState<ArtistRef[]>(track.featuredArtists);
  const form = useForm<TrackValues>({
    resolver: zodResolver(trackSchema),
    defaultValues: {
      title: track.title,
      explicit: track.explicit,
      lyrics: track.lyrics ?? '',
      syncedLyricsLrc: track.syncedLyrics ? serializeLrc(track.syncedLyrics) : '',
    },
  });
  const save = useMutation({
    mutationFn: (v: TrackValues) =>
      studioApi.updateTrack(track.id, {
        title: v.title,
        explicit: v.explicit,
        lyrics: v.lyrics,
        syncedLyricsLrc: v.syncedLyricsLrc,
        featuredArtistIds: featured.map((a) => a.id),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.track(track.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.track(track.id) });
      onSaved();
    },
  });
  const { errors } = form.formState;
  return (
    <form
      onSubmit={form.handleSubmit((v) => save.mutate(v))}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormAlert error={save.error} />
      <TextField label="Title" error={errors.title?.message} {...form.register('title')} />
      <Controller
        control={form.control}
        name="explicit"
        render={({ field }) => (
          <CheckboxField label="Explicit" checked={field.value} onChange={field.onChange} />
        )}
      />
      <Controller
        control={form.control}
        name="syncedLyricsLrc"
        render={({ field }) => (
          <LyricsEditor
            plainRegister={form.register('lyrics')}
            plainError={errors.lyrics?.message}
            lrcValue={field.value}
            onLrcChange={field.onChange}
            lrcError={errors.syncedLyricsLrc?.message}
            durationSec={track.durationSec}
            defaultTab={track.syncedLyrics?.length ? 'synced' : 'plain'}
          />
        )}
      />
      <FeaturedPicker value={featured} onChange={setFeatured} ownArtistId={ownArtistId} />
      <Button type="submit" loading={save.isPending} className="self-end">
        Save track
      </Button>
    </form>
  );
}
