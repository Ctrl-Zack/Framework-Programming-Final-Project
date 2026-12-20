import type { SearchParams, SearchType } from '@/api/endpoints/browse';

export const SEARCH_TYPES: SearchType[] = ['all', 'tracks', 'albums', 'artists', 'playlists'];

type SortOption = { value: string; label: string; order: 'asc' | 'desc' };

export const SORTS: Record<Exclude<SearchType, 'all'>, SortOption[]> = {
  tracks: [
    { value: 'popularity', label: 'Most played', order: 'desc' },
    { value: 'newest', label: 'Newest', order: 'desc' },
    { value: 'title', label: 'Title', order: 'asc' },
    { value: 'duration', label: 'Duration', order: 'asc' },
  ],
  albums: [
    { value: 'popularity', label: 'Most saved', order: 'desc' },
    { value: 'newest', label: 'Newest', order: 'desc' },
    { value: 'title', label: 'Title', order: 'asc' },
  ],
  artists: [
    { value: 'followers', label: 'Most followed', order: 'desc' },
    { value: 'name', label: 'Name', order: 'asc' },
  ],
  playlists: [
    { value: 'newest', label: 'Newest', order: 'desc' },
    { value: 'title', label: 'Title', order: 'asc' },
  ],
};

const int = (value: string | null): number | undefined => {
  if (value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isInteger(n) ? n : undefined;
};

export function readSearch(url: URLSearchParams): { type: SearchType; params: SearchParams } {
  const rawType = url.get('type') as SearchType | null;
  const type = rawType && SEARCH_TYPES.includes(rawType) ? rawType : 'all';
  const albumType = url.get('albumType');
  const order = url.get('order');
  const params: SearchParams = {
    q: url.get('q')?.trim() || undefined,
    genreId: url.getAll('genreId').map(Number).filter(Number.isInteger),
    yearFrom: int(url.get('yearFrom')),
    yearTo: int(url.get('yearTo')),
    minDuration: int(url.get('minDuration')),
    maxDuration: int(url.get('maxDuration')),
    explicit: url.get('explicit') === 'false' ? false : undefined,
    albumType:
      albumType === 'SINGLE' || albumType === 'EP' || albumType === 'ALBUM' ? albumType : undefined,
    sort: url.get('sort') || undefined,
    order: order === 'asc' || order === 'desc' ? order : undefined,
    page: Math.max(1, int(url.get('page')) ?? 1),
  };
  if (params.genreId?.length === 0) delete params.genreId;
  if (type !== 'tracks') {
    for (const key of [
      'genreId',
      'yearFrom',
      'yearTo',
      'minDuration',
      'maxDuration',
      'explicit',
      'albumType',
    ] as const)
      delete params[key];
  }
  if (type === 'all') {
    delete params.sort;
    delete params.order;
    delete params.page;
  } else if (params.sort && !SORTS[type].some((s) => s.value === params.sort)) delete params.sort;
  return {
    type,
    params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)),
  };
}

export function writeSearch(type: SearchType, params: SearchParams): URLSearchParams {
  const url = new URLSearchParams();
  if (type !== 'all') url.set('type', type);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '' || (key === 'page' && value === 1)) continue;
    if (Array.isArray(value)) value.forEach((v) => url.append(key, String(v)));
    else url.set(key, String(value));
  }
  return url;
}

export const sameTabPlaceholder =
  (type: SearchType) =>
  <T>(prev: T | undefined, prevQuery?: { queryKey: readonly unknown[] }): T | undefined =>
    prevQuery?.queryKey[1] === type ? prev : undefined;
