import { arrayMove } from '@dnd-kit/sortable';
import type { PlaylistEntry } from '@/api/types';

/**
 * Moves the entry `activeId` to where `overId` is and renumbers positions from 0.
 * Returns null when nothing moves (dropped on itself or outside the list).
 */
export function moveEntry(
  entries: PlaylistEntry[],
  activeId: string,
  overId: string | null,
): PlaylistEntry[] | null {
  if (!overId || activeId === overId) return null;
  const ids = entries.map((e) => e.entryId);
  const from = ids.indexOf(activeId);
  const to = ids.indexOf(overId);
  if (from < 0 || to < 0) return null;
  return arrayMove(entries, from, to).map((e, i) => ({ ...e, position: i }));
}
