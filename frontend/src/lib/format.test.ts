import { describe, expect, it } from 'vitest';
import { formatDate, formatDuration, formatLength, formatYear } from './format';

describe('format', () => {
  it('durations', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(75.9)).toBe('1:15');
    expect(formatDuration(3725)).toBe('1:02:05');
  });
  it('lengths', () => {
    expect(formatLength(2520)).toBe('42 min');
    expect(formatLength(4500)).toBe('1 h 15 min');
    expect(formatLength(29)).toBe('29 s');
    expect(formatLength(0)).toBe('0 s');
  });
  it('dates are calendar days, not shifted by the time zone', () => {
    expect(formatDate('2024-03-15')).toBe('15 Mar 2024');
    expect(formatYear('2024-03-15')).toBe('2024');
  });
});
