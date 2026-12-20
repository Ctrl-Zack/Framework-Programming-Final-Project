export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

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
