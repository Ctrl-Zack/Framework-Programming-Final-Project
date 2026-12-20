import { arrayMove } from '@dnd-kit/sortable';
import type { PlaylistDetail, PlaylistEntry } from '@/api/types';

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

export const isCollaborative = (mixtape: PlaylistDetail) =>
  mixtape.collaborators.length > 0 ||
  mixtape.entries.some((e) => e.addedBy && e.addedBy.id !== mixtape.owner.id);
