import { describe, expect, it } from 'vitest';
import { safeNext } from './safeNext';

describe('safeNext', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/library?tab=albums')).toBe('/library?tab=albums');
  });
  it.each([null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'library'])(
    'falls back to / for %s',
    (next) => {
      expect(safeNext(next)).toBe('/');
    },
  );
});
