import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { catalogApi } from '@/api/endpoints/catalog';
import type { AlbumFields } from '@/api/endpoints/studio';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumDetail, Genre } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Artwork } from '@/components/Artwork';
import { QueryState } from '@/components/QueryState';
import { TapeColorPicker } from '@/components/TapeColorPicker';
import { SelectField, TextareaField, TextField } from '@/components/FormField';
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field';
import { NativeSelectOption } from '@/components/ui/native-select';
import { todayKey } from '@/lib/dates';
import { albumSchema, type AlbumValues } from '@/lib/schemas';
import { canChange } from './editRules';

type Props = {
  /** Edit this album; without it the form creates one. */
  album?: AlbumDetail;
  saving: boolean;
  /** Receives only the fields the user changed (all of them when creating). */
  onSave: (fields: Partial<AlbumFields>) => void;
};

/**
 * Album details with a live artwork preview that follows the unsaved title and colour (ADR-090).
 * The cassette style is not shown (ADR-090): a new album keeps the default and an edit never sends
 * it. When editing, fields the status locks are disabled (PRODUCT_SPEC edit rules) and only changed
 * fields are sent, so an unchanged locked field never causes a 409.
 */
export function AlbumForm(props: Props) {
  const genres = useQuery({
    queryKey: queryKeys.genres,
    queryFn: catalogApi.genres,
    staleTime: Infinity,
  });
  // The genre select needs its options before the form sets its value, or it shows "Choose…".
  if (!genres.data)
    return <QueryState isPending={genres.isPending} error={genres.error} what="genres" />;
  return <AlbumFormFields {...props} genres={genres.data} />;
}

function AlbumFormFields({ album, saving, onSave, genres }: Props & { genres: Genre[] }) {
  const form = useForm<AlbumValues>({
    resolver: zodResolver(albumSchema),
    defaultValues: {
      title: album?.title ?? '',
      type: album?.type ?? 'SINGLE',
      genreId: album?.genre.id ?? 0,
      releaseDate: album?.releaseDate ?? todayKey(),
      description: album?.description ?? '',
      cassetteColor: album?.cassette.color ?? '#E4572E',
      cassetteStyle: album?.cassette.style ?? 'CLASSIC',
    },
  });
  const { errors, dirtyFields, isDirty } = form.formState;
  const details = !album || canChange(album.status!, 'details');
  const structure = !album || canChange(album.status!, 'structure');
  // useWatch (not form.watch) re-renders only this form and works with the React Compiler.
  const [title, color] = useWatch({ control: form.control, name: ['title', 'cassetteColor'] });

  const submit = (values: AlbumValues) => {
    if (!album) return onSave(values);
    const changed = Object.fromEntries(
      Object.entries(values).filter(([key]) => dirtyFields[key as keyof AlbumValues]),
    );
    onSave(changed);
  };

  return (
    <form
      onSubmit={form.handleSubmit(submit)}
      noValidate
      className="grid gap-6 @2xl/main:grid-cols-[1fr_14rem]"
    >
      <div className="flex flex-col gap-4">
        <TextField
          label="Title"
          disabled={!details}
          error={errors.title?.message}
          {...form.register('title')}
        />
        <div className="grid gap-3 @lg/main:grid-cols-3">
          <SelectField label="Type" disabled={!structure} {...form.register('type')}>
            <NativeSelectOption value="SINGLE">Single</NativeSelectOption>
            <NativeSelectOption value="EP">EP</NativeSelectOption>
            <NativeSelectOption value="ALBUM">Album</NativeSelectOption>
          </SelectField>
          <SelectField
            label="Genre"
            disabled={!structure}
            error={errors.genreId?.message}
            {...form.register('genreId', { valueAsNumber: true })}
          >
            <NativeSelectOption value={0}>Choose…</NativeSelectOption>
            {genres.map((g) => (
              <NativeSelectOption key={g.id} value={g.id}>
                {g.name}
              </NativeSelectOption>
            ))}
          </SelectField>
          <TextField
            label="Release date"
            type="date"
            disabled={!structure}
            error={errors.releaseDate?.message}
            {...form.register('releaseDate')}
          />
        </div>
        <TextareaField
          label="Description (optional)"
          rows={4}
          disabled={!details}
          error={errors.description?.message}
          {...form.register('description')}
        />
        {album && !structure && details && (
          <FieldDescription>
            Type, genre, release date, cover and tracks can only change while the album is a draft.
          </FieldDescription>
        )}
      </div>
      <FieldSet disabled={!details} className="gap-3">
        <FieldLegend variant="label">Artwork</FieldLegend>
        <Artwork
          src={album?.coverUrl ?? null}
          name={title.trim() || 'Untitled'}
          color={color}
          className="w-40 rounded-lg shadow-lg shadow-black/30"
        />
        <FieldDescription>
          Without a cover, the artwork shows the colour, which also tints the album page. Changes
          show here at once and are saved with the details.
        </FieldDescription>
        <Controller
          control={form.control}
          name="cassetteColor"
          render={({ field: color, fieldState }) => (
            <TapeColorPicker
              label="Colour"
              value={color.value}
              onChange={color.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      </FieldSet>
      {/* Last, under both columns: it also saves the colour. */}
      {details && (
        <Button
          type="submit"
          loading={saving}
          disabled={!!album && !isDirty}
          className="justify-self-start @2xl/main:col-span-2"
        >
          {album ? 'Save details' : 'Create album'}
        </Button>
      )}
    </form>
  );
}
