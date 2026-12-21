import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { browseApi } from '@/api/endpoints/browse';
import { queryKeys } from '@/api/queryKeys';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { SUGGEST_MIN_LENGTH } from './suggestions';

const DEBOUNCE_MS = 200;

/** Name suggestions for what is typed, fetched 200 ms after typing stops. */
export function useSuggestions(text: string) {
  const q = useDebouncedValue(text.trim(), DEBOUNCE_MS);
  const enabled = q.length >= SUGGEST_MIN_LENGTH;
  const query = useQuery({
    queryKey: queryKeys.suggest(q),
    queryFn: () => browseApi.suggest(q),
    enabled,
    staleTime: 60_000,
    // Keep the old list on screen while the next one loads, so it does not flicker.
    placeholderData: keepPreviousData,
  });
  return enabled ? (query.data ?? []) : [];
}
