import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useLastValue } from './useLastValue';

describe('useLastValue', () => {
  it('follows the value, and keeps the last one while it is null', () => {
    const { result, rerender } = renderHook(({ v }) => useLastValue(v), {
      initialProps: { v: null as string | null },
    });
    expect(result.current).toBeNull();
    rerender({ v: 'a' });
    expect(result.current).toBe('a');
    rerender({ v: null });
    expect(result.current).toBe('a');
    rerender({ v: 'b' });
    expect(result.current).toBe('b');
  });
});
