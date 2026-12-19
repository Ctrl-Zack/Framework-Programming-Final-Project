import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { catalogApi } from '@/api/endpoints/catalog';
import type { AlbumFields } from '@/api/endpoints/studio';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumDetail, Genre } from '@/api/types';
import { Button } from '@/components/Button';
import { CassetteCard2D } from '@/components/CassetteCard2D';
import { QueryState } from '@/components/QueryState';
import { Tape } from '@/components/Tape';
import { TapeColorPicker } from '@/components/TapeColorPicker';
import { TapeStylePicker } from '@/components/TapeStylePicker';
import { TextField } from '@/components/TextField';
import { todayKey } from '@/lib/dates';
import { albumSchema, type AlbumValues } from '@/lib/schemas';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useAuthStore } from '@/stores/auth';
import { canChange } from './editRules';

const field =
  'rounded-xl border border-paper/12 bg-ink/70 px-3 py-2 font-normal disabled:opacity-50';

type Props = {
  /** Edit this album; without it the form creates one. */
  album?: AlbumDetail;
  saving: boolean;
  /** Receives only the fields the user changed (all of them when creating). */
  onSave: (fields: Partial<AlbumFields>) => void;
  /** In a modal dialog: a 3D tape cannot be drawn above the page there, so show the 2D one. */
  inDialog?: boolean;
};

/**
 * Album details with the cassette designer: a live tape (3D in full mode) that follows the unsaved
 * title, colour and style (ADR-071). When editing, fields the status locks are disabled
 * (PRODUCT_SPEC edit rules) and only changed fields are sent, so an unchanged locked field never
 * causes a 409.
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

function AlbumFormFields({
  album,
  saving,
  onSave,
  inDialog = false,
  genres,
}: Props & { genres: Genre[] }) {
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
  const [title, color, style] = useWatch({
    control: form.control,
    name: ['title', 'cassetteColor', 'cassetteStyle'],
  });
  // The 3D label is redrawn after a short pause in typing, not on every key.
  const labelTitle = useDebouncedValue(title.trim() || 'Untitled', 150);
  const ownName = useAuthStore((s) => s.user?.artist?.artistName ?? '');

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
      className="grid gap-6 md:grid-cols-[1fr_18rem]"
    >
      <div className="flex flex-col gap-4">
        <TextField
          label="Title"
          disabled={!details}
          error={errors.title?.message}
          {...form.register('title')}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Type
            <select disabled={!structure} {...form.register('type')} className={field}>
              <option value="SINGLE">Single</option>
              <option value="EP">EP</option>
              <option value="ALBUM">Album</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Genre
            <select
              disabled={!structure}
              {...form.register('genreId', { valueAsNumber: true })}
              className={field}
            >
              <option value={0}>Choose…</option>
              {genres.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            {errors.genreId && <span className="text-danger">{errors.genreId.message}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Release date
            <input
              type="date"
              disabled={!structure}
              {...form.register('releaseDate')}
              className={field}
            />
            {errors.releaseDate && (
              <span className="text-danger">{errors.releaseDate.message}</span>
            )}
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Description (optional)
          <textarea
            rows={4}
            disabled={!details}
            {...form.register('description')}
            className={field}
          />
          {errors.description && <span className="text-danger">{errors.description.message}</span>}
        </label>
        {album && !structure && details && (
          <p className="text-xs text-muted">
            Type, genre, release date, cover and tracks can only change while the album is a draft.
          </p>
        )}
        {details && (
          <Button
            type="submit"
            loading={saving}
            disabled={!!album && !isDirty}
            className="self-start"
          >
            {album ? 'Save details' : 'Create album'}
          </Button>
        )}
      </div>
      <fieldset className="flex flex-col gap-3" disabled={!details}>
        <legend className="mb-2 text-sm font-medium">Cassette</legend>
        {inDialog ? (
          <CassetteCard2D color={color} style={style} coverUrl={null} />
        ) : (
          <>
            <Tape
              className="w-full"
              color={color}
              style={style}
              coverUrl={album?.coverUrl}
              title={labelTitle}
              artistName={album?.artist.artistName ?? ownName}
              dragRotate
            />
            <p className="text-xs text-muted">
              Drag the tape to turn it. Changes show here at once and are saved with the details.
            </p>
          </>
        )}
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
        <Controller
          control={form.control}
          name="cassetteStyle"
          render={({ field: style }) => (
            <TapeStylePicker label="Style" value={style.value} onChange={style.onChange} />
          )}
        />
      </fieldset>
    </form>
  );
}
