// Upload rules from PRODUCT_SPEC 8, checked in the browser before sending.
// The server checks the real file signature and size again.

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

// Track audio: MP3, FLAC, WAV, OGG up to 20 MB, 5-1,200 s (the server checks the duration).
// Extensions are listed too: some systems give FLAC or OGG files no MIME type.
export const AUDIO_TYPES = [
  'audio/mpeg',
  'audio/flac',
  'audio/x-flac',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/ogg',
  '.mp3',
  '.flac',
  '.wav',
  '.ogg',
];
export const AUDIO_MAX_BYTES = 20 * 1024 * 1024;
export const BULK_MAX_FILES = 10;

/** Why a file cannot be uploaded, or null when it passes the quick checks. */
export function fileProblem(file: File, accept: string[], maxBytes: number): string | null {
  const extension = file.name.includes('.')
    ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
    : '';
  if (!accept.includes(file.type) && !accept.includes(extension))
    return `${file.name}: this file type is not supported.`;
  if (file.size > maxBytes)
    return `${file.name}: the file is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`;
  return null;
}

/**
 * Splits chosen files into those that pass the quick checks and a list of problems
 * (one per refused file, plus one when there are more than `maxFiles`).
 */
export function checkFiles(files: File[], accept: string[], maxBytes: number, maxFiles = 1) {
  const problems: string[] = [];
  if (files.length > maxFiles) problems.push(`Choose at most ${maxFiles} files at a time.`);
  const ok = files.slice(0, maxFiles).filter((file) => {
    const problem = fileProblem(file, accept, maxBytes);
    if (problem) problems.push(problem);
    return !problem;
  });
  return { ok, problems };
}
