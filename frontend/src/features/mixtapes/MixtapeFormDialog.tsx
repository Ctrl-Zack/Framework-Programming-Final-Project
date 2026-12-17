import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/TextField';
import { mixtapeSchema, type MixtapeValues } from '@/lib/schemas';
import { useAuthStore } from '@/stores/auth';

type Props = {
  open: boolean;
  onClose: () => void;
  /** Edit this mixtape; without it the dialog creates a new one. */
  mixtape?: PlaylistDetail;
  onSaved: (mixtape: PlaylistDetail) => void;
};

/** Create or edit a mixtape's details (US-05). Only the owner edits (the page hides the button otherwise). */
export function MixtapeFormDialog({ open, onClose, mixtape, onSaved }: Props) {
  return (
    <Dialog open={open} onClose={onClose} title={mixtape ? 'Edit mixtape' : 'New mixtape'}>
      <MixtapeForm mixtape={mixtape} onSaved={onSaved} />
    </Dialog>
  );
}

function MixtapeForm({ mixtape, onSaved }: Pick<Props, 'mixtape' | 'onSaved'>) {
  const queryClient = useQueryClient();
  const verified = useAuthStore((s) => s.user?.emailVerified === true);
  const form = useForm<MixtapeValues>({
    resolver: zodResolver(mixtapeSchema),
    defaultValues: {
      title: mixtape?.title ?? '',
      description: mixtape?.description ?? '',
      visibility: mixtape?.visibility ?? 'PRIVATE',
      cassetteColor: mixtape?.cassetteColor ?? '#2E86AB', // the API default
      allowDuplicates: mixtape?.allowDuplicates ?? false,
    },
  });
  const save = useMutation({
    mutationFn: (v: MixtapeValues) =>
      mixtape ? playlistsApi.update(mixtape.id, v) : playlistsApi.create(v),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.playlist(saved.id), saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myPlaylists });
      onSaved(saved);
    },
  });
  const { errors } = form.formState;

  return (
    <form
      onSubmit={form.handleSubmit((v) => save.mutate(v))}
      noValidate
      className="flex flex-col gap-4"
    >
      {/* For example 403 "verify your email to make a mixtape public". */}
      <FormAlert error={save.error} />
      <TextField label="Title" error={errors.title?.message} {...form.register('title')} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Description (optional)
        <textarea
          rows={3}
          {...form.register('description')}
          className="rounded-md border border-shelf-line bg-ink px-3 py-2 font-normal"
        />
        {errors.description && <span className="text-danger">{errors.description.message}</span>}
      </label>
      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="mb-1 font-medium">Who can see it</legend>
        <label className="flex items-center gap-2">
          <input type="radio" value="PRIVATE" {...form.register('visibility')} /> Private: only you
          and collaborators
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" value="UNLISTED" {...form.register('visibility')} /> Unlisted: anyone
          with the link
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            value="PUBLIC"
            disabled={!verified}
            {...form.register('visibility')}
          />{' '}
          Public: in search
          {!verified && <span className="text-muted">(verify your email first)</span>}
        </label>
      </fieldset>
      <label className="flex items-center gap-3 text-sm font-medium">
        Tape colour
        <input
          type="color"
          {...form.register('cassetteColor')}
          className="h-9 w-14 rounded border border-shelf-line bg-ink"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...form.register('allowDuplicates')} /> Allow the same track more
        than once
      </label>
      <Button type="submit" loading={save.isPending}>
        {mixtape ? 'Save changes' : 'Create mixtape'}
      </Button>
    </form>
  );
}
