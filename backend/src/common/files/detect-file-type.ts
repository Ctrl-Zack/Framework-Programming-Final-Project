export type DetectedType =
  'jpeg' | 'png' | 'webp' | 'mp3' | 'flac' | 'wav' | 'ogg';

// Reads the first bytes ("magic numbers") instead of trusting the file name or client MIME type.
export function detectFileType(b: Buffer): DetectedType | null {
  if (b.length < 12) return null;
  const ascii = (start: number, end: number) =>
    b.subarray(start, end).toString('latin1');
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (
    b
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'wav';
  if (ascii(0, 4) === 'fLaC') return 'flac';
  if (ascii(0, 4) === 'OggS') return 'ogg';
  if (ascii(0, 3) === 'ID3') return 'mp3';
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return 'mp3';
  return null;
}

export const IMAGE_TYPES: DetectedType[] = ['jpeg', 'png', 'webp'];
export const AUDIO_TYPES: DetectedType[] = ['mp3', 'flac', 'wav', 'ogg'];
export const AUDIO_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  flac: 'audio/flac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
};
export const LIMITS = {
  audio: 20 * 1024 * 1024,
  cover: 5 * 1024 * 1024,
  avatar: 2 * 1024 * 1024,
} as const;
