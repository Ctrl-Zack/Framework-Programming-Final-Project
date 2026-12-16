import { BadRequestException } from '@nestjs/common';
import { cleanText } from '../common/utils/sanitize';

export type UploadedFileLike = Express.Multer.File;

export function requireFile<T>(file: T | undefined | null): T {
  if (!file) throw new BadRequestException('File is required');
  return file;
}

/** Multer decodes header file names as latin1; convert back to UTF-8 (e.g. "Lagu Saya ü.mp3"). */
function decodeName(name: string): string {
  return Buffer.from(name, 'latin1').toString('utf8');
}

/** The original name is only kept in the database for display, never used on disk. */
export function safeOriginalName(name: string): string {
  return cleanText(decodeName(name)).slice(0, 255) || 'file';
}

/** Track title from a file name: drop the extension, `_` and `-` become spaces. */
export function titleFromFileName(name: string): string {
  const base = decodeName(name)
    .replace(/\.[^.]*$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
  return cleanText(base).slice(0, 120).trim() || 'Untitled';
}
