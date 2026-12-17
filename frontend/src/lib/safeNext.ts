/**
 * The `next` query parameter after login. Only same-site paths are allowed ("/library"), never
 * "//other.site" or "https://...", so a crafted link cannot send the user to another site.
 */
export function safeNext(next: string | null): string {
  if (next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\'))
    return next;
  return '/';
}
