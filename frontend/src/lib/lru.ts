/**
 * A small least-recently-used cache: a Map keeps insertion order, so the first key is the oldest.
 * `onEvict` runs for each value pushed out (used to free GPU textures).
 */
export class LruCache<K, V> {
  private readonly map = new Map<K, V>();
  private readonly max: number;
  private readonly onEvict?: (value: V) => void;

  constructor(max: number, onEvict?: (value: V) => void) {
    this.max = max;
    this.onEvict = onEvict;
  }

  get(key: K): V | undefined {
    const value = this.map.get(key);
    if (value !== undefined) {
      // Move to the end: most recently used.
      this.map.delete(key);
      this.map.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.max) {
      const [oldestKey, oldest] = this.map.entries().next().value as [K, V];
      this.map.delete(oldestKey);
      this.onEvict?.(oldest);
    }
  }

  get size(): number {
    return this.map.size;
  }
}
