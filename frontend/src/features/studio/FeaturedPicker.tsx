import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';
import { browseApi } from '@/api/endpoints/browse';
import { queryKeys } from '@/api/queryKeys';
import type { ArtistRef } from '@/api/types';

type Props = {
  value: ArtistRef[];
  onChange: (artists: ArtistRef[]) => void;
  /** The album's own artist cannot be featured on it. */
  ownArtistId: string;
};

const MAX_FEATURED = 5; // UpdateTrackDto: at most 5 featured artists

/** Pick featured artists by name from artist search; chosen ones show as removable chips (ADR-060). */
export function FeaturedPicker({ value, onChange, ownArtistId }: Props) {
  const [q, setQ] = useState('');
  const term = q.trim();
  const results = useQuery({
    queryKey: queryKeys.search('artists', { q: term, limit: 6 }),
    queryFn: () => browseApi.search('artists', { q: term, limit: 6 }),
    enabled: term.length >= 2,
  });
  const chosen = new Set(value.map((a) => a.id));
  const options = (results.data?.data ?? []).filter(
    (a) => a.id !== ownArtistId && !chosen.has(a.id),
  );
  const full = value.length >= MAX_FEATURED;

  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="mb-1 font-medium">Featured artists</legend>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((a) => (
            <li
              key={a.id}
              className="flex items-center gap-1 rounded-full border border-shelf-line py-0.5 pr-1 pl-3"
            >
              {a.artistName}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.id !== a.id))}
                aria-label={`Remove ${a.artistName}`}
                className="rounded-full p-0.5 hover:bg-paper/8"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        disabled={full}
        placeholder={full ? `At most ${MAX_FEATURED} artists` : 'Search artists by name'}
        aria-label="Search artists to feature"
        className="rounded-xl border border-paper/12 bg-ink/70 px-3 py-2"
      />
      {term.length >= 2 && !full && (
        <ul
          aria-label="Artist results"
          className="flex flex-col rounded-md border border-shelf-line"
        >
          {options.length === 0 && (
            <li className="px-3 py-2 text-muted-foreground">
              {results.isPending ? 'Searching…' : 'No other artists found.'}
            </li>
          )}
          {options.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  onChange([...value, { id: a.id, artistName: a.artistName, slug: a.slug }]);
                  setQ('');
                }}
                className="w-full px-3 py-2 text-left hover:bg-paper/8"
              >
                {a.artistName}
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
