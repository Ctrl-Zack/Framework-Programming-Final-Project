import { describe, expect, it, vi } from 'vitest';
import { LruCache } from './lru';

describe('LruCache', () => {
  it('evicts the least recently used value and reports it', () => {
    const evicted = vi.fn();
    const cache = new LruCache<string, number>(2, evicted);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('a'); // a is now newer than b
    cache.set('c', 3);
    expect(evicted).toHaveBeenCalledExactlyOnceWith(2);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(1);
    expect(cache.size).toBe(2);
  });

  it('replacing a key does not evict anything', () => {
    const evicted = vi.fn();
    const cache = new LruCache<string, number>(1, evicted);
    cache.set('a', 1);
    cache.set('a', 2);
    expect(cache.get('a')).toBe(2);
    expect(evicted).not.toHaveBeenCalled();
  });
});
