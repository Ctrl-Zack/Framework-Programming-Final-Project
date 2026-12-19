import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { meApi } from '@/api/endpoints/me';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { Paginated } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import {
  albumRow,
  arrangeRows,
  artistRow,
  LOAD_CAP,
  mixtapeRow,
  type Chip,
  type CollectionRow,
  type Sort,
} from './rows';

const PAGE_SIZE = 20;

/**
 * One chip's list, a page at a time. The keys sit under the library and my-mixtapes keys, so
 * saving an album, following an artist or editing a mixtape anywhere refreshes the panel too.
 */
function source(chip: Chip, myId: string | undefined) {
  switch (chip) {
    case 'mixtapes':
      return {
        key: [...queryKeys.myPlaylists, 'collection'],
        load: async (page: number) =>
          rows(await playlistsApi.mine('all', page, PAGE_SIZE), (m) => mixtapeRow(m, myId)),
      };
    case 'albums':
      return {
        key: [...queryKeys.libraryAll, 'collection', 'albums'],
        load: async (page: number) => rows(await meApi.savedAlbums(page, PAGE_SIZE), albumRow),
      };
    case 'artists':
      return {
        key: [...queryKeys.libraryAll, 'collection', 'artists'],
        load: async (page: number) => rows(await meApi.following(page, PAGE_SIZE), artistRow),
      };
  }
}

/** A page of API items as panel rows, with its paging data. */
function rows<T>(page: Paginated<T>, toRow: (item: T) => CollectionRow) {
  return { rows: page.data.map(toRow), meta: page.meta };
}

/**
 * The collection panel's list. The API has no search or sort for these lists, so while a filter
 * or A-Z is on, the rest of the list loads (up to LOAD_CAP rows) and the browser does both.
 * Otherwise "Show more" loads the next page.
 */
export function useCollection(chip: Chip, filter: string, sort: Sort) {
  const myId = useAuthStore((s) => s.user?.id);
  const { key, load } = source(chip, myId);
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });

  const loaded = query.data?.pages.flatMap((p) => p.rows) ?? [];
  const total = query.data?.pages[0]?.meta.total ?? 0;
  const wantsAll = filter.trim() !== '' || sort === 'az';
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const belowCap = loaded.length < LOAD_CAP;

  // One page after another until the whole list (or the cap) is in.
  useEffect(() => {
    if (wantsAll && hasNextPage && !isFetchingNextPage && belowCap) void fetchNextPage();
  }, [wantsAll, hasNextPage, isFetchingNextPage, belowCap, fetchNextPage]);

  return {
    query,
    rows: arrangeRows(loaded, filter, sort),
    total,
    /** Filtering or sorting, but the list was longer than the cap: say only part was searched. */
    capped: wantsAll && total > LOAD_CAP,
    /** Still loading pages to filter or sort. */
    loadingAll: wantsAll && hasNextPage && belowCap,
  };
}
