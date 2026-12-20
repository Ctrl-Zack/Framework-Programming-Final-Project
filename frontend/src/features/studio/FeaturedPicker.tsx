import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';
import { browseApi } from '@/api/endpoints/browse';
import { queryKeys } from '@/api/queryKeys';
import type { ArtistRef } from '@/api/types';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { Badge } from '@/components/ui/badge';
import { FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LIST_ROW } from '@/lib/styles';
import { cn } from '@/lib/utils';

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
    <FieldSet className="gap-2">
      <FieldLegend variant="label">Featured artists</FieldLegend>
      {value.length > 0 && (
        <AnimatedList className="flex flex-wrap gap-2">
          {value.map((a) => (
            <AnimatedItem key={a.id}>
              <Badge variant="secondary" className="h-7 gap-1 pr-1 pl-3 text-sm">
                {a.artistName}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((x) => x.id !== a.id))}
                  aria-label={`Remove ${a.artistName}`}
                  className="rounded-full p-0.5 transition-colors hover:bg-background/60"
                >
                  <X size={14} />
                </button>
              </Badge>
            </AnimatedItem>
          ))}
        </AnimatedList>
      )}
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        disabled={full}
        placeholder={full ? `At most ${MAX_FEATURED} artists` : 'Search artists by name'}
        aria-label="Search artists to feature"
      />
      {term.length >= 2 && !full && (
        <ul
          aria-label="Artist results"
          className="flex flex-col rounded-lg border bg-popover p-1 text-sm duration-150 animate-in fade-in-0 zoom-in-95"
        >
          {options.length === 0 && (
            <li className="px-2 py-1.5 text-muted-foreground">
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
                className={cn(LIST_ROW, 'w-full text-left')}
              >
                {a.artistName}
              </button>
            </li>
          ))}
        </ul>
      )}
    </FieldSet>
  );
}
