import { describe, expect, it } from 'vitest';
import type { PlaylistDetail, PlaylistEntry, UserRef } from '@/api/types';
import { isCollaborative, moveEntry } from './reorder';

const entries = ['a', 'b', 'c', 'd'].map(
  (id, i) => ({ entryId: id, position: i }) as PlaylistEntry,
);
const ids = (list: PlaylistEntry[] | null) => list?.map((e) => `${e.entryId}${e.position}`);

describe('moveEntry', () => {
  it('moves down and renumbers positions', () => {
    expect(ids(moveEntry(entries, 'a', 'c'))).toEqual(['b0', 'c1', 'a2', 'd3']);
  });

  it('moves up', () => {
    expect(ids(moveEntry(entries, 'd', 'b'))).toEqual(['a0', 'd1', 'b2', 'c3']);
  });

  it('returns null when nothing moves', () => {
    expect(moveEntry(entries, 'b', 'b')).toBeNull();
    expect(moveEntry(entries, 'b', null)).toBeNull();
    expect(moveEntry(entries, 'x', 'b')).toBeNull();
  });
});

describe('isCollaborative', () => {
  const owner = { id: 'owner' } as UserRef;
  const friend = { id: 'friend' } as UserRef;
  const mixtape = (collaborators: number, addedBy: (UserRef | null)[]) =>
    ({
      owner,
      collaborators: Array.from({ length: collaborators }, () => ({})),
      entries: addedBy.map((u) => ({ addedBy: u })),
    }) as PlaylistDetail;

  it('is false for a solo mixtape, even though the owner added every entry', () => {
    expect(isCollaborative(mixtape(0, [owner, owner, null]))).toBe(false);
  });

  it('is true with collaborators, or with an entry someone else added', () => {
    expect(isCollaborative(mixtape(1, [owner]))).toBe(true);
    // A viewer sees no collaborator list, but the entries still tell.
    expect(isCollaborative(mixtape(0, [owner, friend]))).toBe(true);
  });
});
