import { describe, expect, it } from 'vitest';
import { addDays, lastDays, todayKey } from './dates';

describe('day keys', () => {
  it('uses the Asia/Jakarta day (UTC+7)', () => {
    expect(todayKey(new Date('2026-12-17T16:59:00Z'))).toBe('2026-12-17');
    expect(todayKey(new Date('2026-12-17T17:00:00Z'))).toBe('2026-12-18');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('gives the last n days including today', () => {
    expect(lastDays(7, new Date('2026-12-17T05:00:00Z'))).toEqual({
      from: '2026-12-11',
      to: '2026-12-17',
    });
  });
});
