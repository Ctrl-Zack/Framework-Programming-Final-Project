/**
 * Returns `base` if it is free, otherwise `base-2`, `base-3`, ... until free.
 * `taken` holds the existing slugs that start with `base` (the caller queries them).
 */
export function uniqueSlug(base: string, taken: string[]): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}
