import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { Artwork } from '@/components/Artwork';
import { Dialog } from '@/components/Dialog';
import { FormAlert } from '@/components/FormAlert';
import { TapeColorPicker } from '@/components/TapeColorPicker';
import { TextField } from '@/components/TextField';
import { mixtapeSchema, type MixtapeValues } from '@/lib/schemas';
import { useAuthStore } from '@/stores/auth';

/** What the tape shows while the form is being filled in. */
export type MixtapeDraft = { title: string; color: string };

type DialogProps = {
  open: boolean;
  onClose: () => void;
  onSaved: (mixtape: PlaylistDetail) => void;
};

/**
 * "New mixtape" (US-05) with a live 2D tape preview. The 3D tape cannot be drawn inside a
 * modal dialog (the browser keeps it above the page's canvas), so editing an existing
 * mixtape happens on its page instead, next to its 3D tape (ADR-070).
 */
export function MixtapeFormDialog({ open, onClose, onSaved }: DialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="New mixtape" wide>
      <NewMixtape onSaved={onSaved} />
    </Dialog>
  );
}

function NewMixtape({ onSaved }: Pick<DialogProps, 'onSaved'>) {
  const [draft, setDraft] = useState<MixtapeDraft>({ title: '', color: DEFAULT_COLOR });
  return (
    <div className="grid gap-6 sm:grid-cols-[14rem_1fr]">
      {/* A preview of the new mixtape's artwork: its first letter on the chosen colour. */}
      <Artwork
        src={null}
        name={draft.title || 'Untitled'}
        color={draft.color}
        className="w-full self-start rounded-lg"
      />
      <MixtapeForm onSaved={onSaved} onDraft={setDraft} />
    </div>
  );
}

const DEFAULT_COLOR = '#2E86AB'; // the API default

type FormProps = {
  /** Edit this mixtape; without it the form creates a new one. */
  mixtape?: PlaylistDetail;
  onSaved: (mixtape: PlaylistDetail) => void;
  /** Shows a Cancel button (the inline editor on the mixtape page). */
  onCancel?: () => void;
  /** Called as the title or colour changes, for a live tape preview. */
  onDraft?: (draft: MixtapeDraft) => void;
};

/** Create or edit a mixtape's details. Only the owner edits (the page hides the button otherwise). */
export function MixtapeForm({ mixtape, onSaved, onCancel, onDraft }: FormProps) {
  const queryClient = useQueryClient();
  const verified = useAuthStore((s) => s.user?.emailVerified === true);
  const form = useForm<MixtapeValues>({
    resolver: zodResolver(mixtapeSchema),
    defaultValues: {
      title: mixtape?.title ?? '',
      description: mixtape?.description ?? '',
      visibility: mixtape?.visibility ?? 'PRIVATE',
      cassetteColor: mixtape?.cassetteColor ?? DEFAULT_COLOR,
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

  // Report the title and colour as they change, for the tape preview.
  const [title, color] = useWatch({ control: form.control, name: ['title', 'cassetteColor'] });
  useEffect(() => onDraft?.({ title: title.trim(), color }), [title, color, onDraft]);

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
          className="rounded-xl border border-paper/12 bg-ink/70 px-3 py-2 font-normal"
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
          {!verified && <span className="text-muted-foreground">(verify your email first)</span>}
        </label>
      </fieldset>
      <Controller
        control={form.control}
        name="cassetteColor"
        render={({ field, fieldState }) => (
          <TapeColorPicker
            label="Tape colour"
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...form.register('allowDuplicates')} /> Allow the same track more
        than once
      </label>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={save.isPending}>
          {mixtape ? 'Save changes' : 'Create mixtape'}
        </Button>
      </div>
    </form>
  );
}
