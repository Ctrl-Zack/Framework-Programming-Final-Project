import { describe, expect, it } from 'vitest';
import { segmentColor } from './vuSegments';

describe('segmentColor', () => {
  it('is green up to 70% of the scale, amber to 90%, red above', () => {
    expect(segmentColor(0.1)).toBe('#6fc28a');
    expect(segmentColor(0.7)).toBe('#6fc28a');
    expect(segmentColor(0.8)).toBe('#e9b949');
    expect(segmentColor(0.95)).toBe('#ef6b6b');
  });
});
