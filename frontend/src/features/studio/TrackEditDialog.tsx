import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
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
import { TextareaField, TextField } from '@/components/FormField';
import { trackSchema, type TrackValues } from '@/lib/schemas';
import { FeaturedPicker } from './FeaturedPicker';

type Props = {
  trackId: string | null;
  ownArtistId: string;
  onClose: () => void;
  onSaved: () => void;
};

/** Edit a track's title, explicit flag, lyrics and featured artists (allowed unless in review or taken down). */
export function TrackEditDialog({ trackId, ownArtistId, onClose, onSaved }: Props) {
  return (
    <Modal open={trackId !== null} onClose={onClose} title="Edit track" wide>
      {trackId && <LoadTrack trackId={trackId} ownArtistId={ownArtistId} onSaved={onSaved} />}
    </Modal>
  );
}

/** Lyrics are only in the track detail, so the dialog loads it first. */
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
  const [featured, setFeatured] = useState<ArtistRef[]>(track.featuredArtists);
  const form = useForm<TrackValues>({
    resolver: zodResolver(trackSchema),
    defaultValues: { title: track.title, explicit: track.explicit, lyrics: track.lyrics ?? '' },
  });
  const save = useMutation({
    mutationFn: (v: TrackValues) =>
      studioApi.updateTrack(track.id, { ...v, featuredArtistIds: featured.map((a) => a.id) }),
    onSuccess: onSaved,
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
      <TextareaField
        label="Lyrics (optional)"
        rows={6}
        error={errors.lyrics?.message}
        {...form.register('lyrics')}
      />
      <FeaturedPicker value={featured} onChange={setFeatured} ownArtistId={ownArtistId} />
      <Button type="submit" loading={save.isPending} className="self-end">
        Save track
      </Button>
    </form>
  );
}
