import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { PlaylistDetail } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Artwork } from '@/components/Artwork';
import { Modal } from '@/components/Modal';
import { FormAlert } from '@/components/FormAlert';
import { TapeColorPicker } from '@/components/TapeColorPicker';
import { CheckboxField, RadioChoices } from '@/components/ChoiceFields';
import { TextareaField, TextField } from '@/components/FormField';
import { mixtapeSchema, type MixtapeValues } from '@/lib/schemas';
import { useAuthStore } from '@/stores/auth';

/** What the artwork shows while the form is being filled in. */
export type MixtapeDraft = { title: string; color: string };

type DialogProps = {
  open: boolean;
  onClose: () => void;
  onSaved: (mixtape: PlaylistDetail) => void;
};

/**
 * "New mixtape" (US-05) with a live artwork preview. Editing an existing mixtape happens on its
 * page instead, in place, next to its artwork (ADR-070).
 */
export function MixtapeFormDialog({ open, onClose, onSaved }: DialogProps) {
  return (
    <Modal open={open} onClose={onClose} title="New mixtape" wide>
      <NewMixtape onSaved={onSaved} />
    </Modal>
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
  /** Called as the title or colour changes, for a live artwork preview. */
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

  // Report the title and colour as they change, for the artwork preview.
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
      <TextareaField
        label="Description (optional)"
        rows={3}
        error={errors.description?.message}
        {...form.register('description')}
      />
      <Controller
        control={form.control}
        name="visibility"
        render={({ field }) => (
          <RadioChoices
            legend="Who can see it"
            value={field.value}
            onChange={field.onChange}
            options={[
              { value: 'PRIVATE', label: 'Private: only you and collaborators' },
              { value: 'UNLISTED', label: 'Unlisted: anyone with the link' },
              {
                value: 'PUBLIC',
                disabled: !verified,
                label: (
                  <>
                    Public: in search
                    {!verified && (
                      <span className="text-muted-foreground">(verify your email first)</span>
                    )}
                  </>
                ),
              },
            ]}
          />
        )}
      />
      <Controller
        control={form.control}
        name="cassetteColor"
        render={({ field, fieldState }) => (
          <TapeColorPicker
            label="Colour"
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="allowDuplicates"
        render={({ field }) => (
          <CheckboxField
            label="Allow the same track more than once"
            checked={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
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
