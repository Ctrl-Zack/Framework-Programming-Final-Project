import { describe, expect, it, vi } from 'vitest';
import { swapTracks } from './moveTrack';

describe('swapTracks', () => {
  it('parks the first track on a free number so the unique track number is never shared', async () => {
    const all = [
      { id: 'a', trackNumber: 1 },
      { id: 'b', trackNumber: 2 },
      { id: 'c', trackNumber: 5 },
    ];
    const setNumber = vi.fn().mockResolvedValue(undefined);
    await swapTracks(all[0]!, all[1]!, all, setNumber);
    expect(setNumber.mock.calls).toEqual([
      ['a', 6],
      ['b', 1],
      ['a', 2],
    ]);
  });

  it('stops at the first failure', async () => {
    const all = [
      { id: 'a', trackNumber: 1 },
      { id: 'b', trackNumber: 2 },
    ];
    const setNumber = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('409'));
    await expect(swapTracks(all[0]!, all[1]!, all, setNumber)).rejects.toThrow('409');
    expect(setNumber).toHaveBeenCalledTimes(2);
  });
});
