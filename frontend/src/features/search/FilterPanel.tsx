import { useQuery } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import type { SearchParams } from '@/api/endpoints/browse';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';

type Props = { params: SearchParams; onApply: (filters: Partial<SearchParams>) => void };

const chip =
  'cursor-pointer rounded-full bg-secondary px-3 py-1 font-medium transition-[background-color,color,scale] select-none active:scale-[0.97] ' +
  'hover:bg-accent ' +
  'has-checked:bg-foreground has-checked:text-background ' +
  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary';

/** Track filters (US-03): genres, release years, duration in minutes, explicit, album type. */
export function FilterPanel({ params, onApply }: Props) {
  const genres = useQuery({
    queryKey: queryKeys.genres,
    queryFn: catalogApi.genres,
    staleTime: Infinity,
  });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const num = (name: string) => (data.get(name) ? Number(data.get(name)) : undefined);
    const minutesToSec = (name: string) =>
      num(name) === undefined ? undefined : Math.round(num(name)! * 60);
    onApply({
      genreId: data.getAll('genreId').map(Number),
      yearFrom: num('yearFrom'),
      yearTo: num('yearTo'),
      minDuration: minutesToSec('minMinutes'),
      maxDuration: minutesToSec('maxMinutes'),
      explicit: data.get('hideExplicit') ? false : undefined,
      albumType: (data.get('albumType') || undefined) as SearchParams['albumType'],
    });
  };

  return (
    // `key` resets the uncontrolled inputs when the URL changes (for example "Clear filters").
    <form
      key={JSON.stringify(params)}
      onSubmit={submit}
      aria-label="Track filters"
      className="flex flex-col gap-4 rounded-lg border p-4 text-sm animate-in fade-in-0 slide-in-from-top-1"
    >
      <fieldset>
        <legend className="mb-2 font-medium">Genres</legend>
        <div className="flex flex-wrap gap-2">
          {genres.data?.map((g) => (
            // A toggle chip: the real checkbox is visually hidden (still focusable and announced),
            // and the label styles itself from its state with has-checked / has-focus-visible.
            <label key={g.id} className={chip}>
              <input
                type="checkbox"
                name="genreId"
                value={g.id}
                defaultChecked={params.genreId?.includes(g.id)}
                className="sr-only"
              />
              {g.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-4">
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">Release year</legend>
          <label className="flex items-center gap-2">
            Year from{' '}
            <Input
              name="yearFrom"
              type="number"
              min={1900}
              max={2100}
              defaultValue={params.yearFrom}
              className="w-20"
            />
          </label>
          <label className="flex items-center gap-2">
            to{' '}
            <Input
              name="yearTo"
              type="number"
              min={1900}
              max={2100}
              defaultValue={params.yearTo}
              className="w-20"
            />
          </label>
        </fieldset>
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">Duration in minutes</legend>
          <label className="flex items-center gap-2">
            Minutes from{' '}
            <Input
              name="minMinutes"
              type="number"
              min={0}
              step={0.5}
              defaultValue={params.minDuration ? params.minDuration / 60 : undefined}
              className="w-20"
            />
          </label>
          <label className="flex items-center gap-2">
            to{' '}
            <Input
              name="maxMinutes"
              type="number"
              min={0}
              step={0.5}
              defaultValue={params.maxDuration ? params.maxDuration / 60 : undefined}
              className="w-20"
            />
          </label>
        </fieldset>
        <label className="flex items-center gap-2">
          Album type
          <NativeSelect name="albumType" defaultValue={params.albumType ?? ''} size="sm">
            <NativeSelectOption value="">Any</NativeSelectOption>
            <NativeSelectOption value="SINGLE">Single</NativeSelectOption>
            <NativeSelectOption value="EP">EP</NativeSelectOption>
            <NativeSelectOption value="ALBUM">Album</NativeSelectOption>
          </NativeSelect>
        </label>
        <div className="flex items-center gap-2">
          {/* Radix's checkbox adds a hidden input, so the form data still has "hideExplicit". */}
          <Checkbox
            id="hide-explicit"
            name="hideExplicit"
            defaultChecked={params.explicit === false}
          />
          <Label htmlFor="hide-explicit" className="font-normal">
            Hide explicit tracks
          </Label>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit">Apply filters</Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            onApply({
              genreId: undefined,
              yearFrom: undefined,
              yearTo: undefined,
              minDuration: undefined,
              maxDuration: undefined,
              explicit: undefined,
              albumType: undefined,
            })
          }
        >
          Clear filters
        </Button>
      </div>
    </form>
  );
}
