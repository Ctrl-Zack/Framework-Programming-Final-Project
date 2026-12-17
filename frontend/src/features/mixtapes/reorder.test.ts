import { describe, expect, it } from 'vitest';
import type { PlaylistEntry } from '@/api/types';
import { moveEntry } from './reorder';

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
