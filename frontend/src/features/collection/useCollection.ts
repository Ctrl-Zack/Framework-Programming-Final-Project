import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { blendsApi } from '@/api/endpoints/blends';
import { meApi } from '@/api/endpoints/me';
import { playlistsApi } from '@/api/endpoints/playlists';
import { queryKeys } from '@/api/queryKeys';
import type { Paginated } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import {
  albumRow,
  arrangeRows,
  artistRow,
  blendRow,
  LOAD_CAP,
  mixtapeRow,
  type Chip,
  type CollectionRow,
  type Sort,
} from './rows';

const PAGE_SIZE = 20;

function source(chip: Chip, myId: string | undefined) {
  switch (chip) {
    case 'mixtapes':
      return {
        key: [...queryKeys.myPlaylists, 'collection'],
        load: async (page: number) =>
          rows(await playlistsApi.mine('all', page, PAGE_SIZE), (m) => mixtapeRow(m, myId)),
      };
    case 'blends':
      return {
        key: [...queryKeys.myBlends, 'collection'],
        load: async (page: number) => rows(await blendsApi.mine(page, PAGE_SIZE), blendRow),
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

function rows<T>(page: Paginated<T>, toRow: (item: T) => CollectionRow) {
  return { rows: page.data.map(toRow), meta: page.meta };
}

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

  useEffect(() => {
    if (wantsAll && hasNextPage && !isFetchingNextPage && belowCap) void fetchNextPage();
  }, [wantsAll, hasNextPage, isFetchingNextPage, belowCap, fetchNextPage]);

  return {
    query,
    rows: arrangeRows(loaded, filter, sort),
    total,
    capped: wantsAll && total > LOAD_CAP,
    loadingAll: wantsAll && hasNextPage && belowCap,
  };
}
