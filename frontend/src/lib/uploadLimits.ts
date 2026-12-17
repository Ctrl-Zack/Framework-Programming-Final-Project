// Upload rules from PRODUCT_SPEC 8, checked in the browser before sending.
// The server checks the real file signature and size again.

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

/** Why a file cannot be uploaded, or null when it passes the quick checks. */
export function fileProblem(file: File, accept: string[], maxBytes: number): string | null {
  if (!accept.includes(file.type)) return 'This file type is not supported.';
  if (file.size > maxBytes)
    return `The file is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`;
  return null;
}
