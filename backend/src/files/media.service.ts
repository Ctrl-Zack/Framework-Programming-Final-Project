import { BadRequestException, Injectable } from '@nestjs/common';
import { parseBuffer } from 'music-metadata';
import sharp from 'sharp';
import {
  AUDIO_MIME,
  AUDIO_TYPES,
  detectFileType,
  IMAGE_TYPES,
} from '../common/files/detect-file-type';

const MIN_AUDIO_SEC = 5;
const MAX_AUDIO_SEC = 1200;
const MIN_RATIO = 0.9;
const MAX_RATIO = 1.1;

export type ProbedAudio = { ext: string; mime: string; durationSec: number };

@Injectable()
export class MediaService {
  /**
   * Validates an uploaded image and re-encodes it as a square WebP of `size` pixels.
   * Re-encoding drops metadata (EXIF, GPS) and anything hidden in the original file.
   */
  async processImage(
    buffer: Buffer,
    opts: { size: number; minSize?: number },
  ): Promise<Buffer> {
    const type = detectFileType(buffer);
    if (!type || !IMAGE_TYPES.includes(type))
      throw new BadRequestException('Unsupported image type');

    let width: number | undefined;
    let height: number | undefined;
    try {
      ({ width, height } = await sharp(buffer).metadata());
    } catch {
      throw new BadRequestException('Invalid image');
    }
    if (!width || !height) throw new BadRequestException('Invalid image');

    if (opts.minSize !== undefined) {
      if (width < opts.minSize || height < opts.minSize) {
        throw new BadRequestException(
          `Image must be at least ${opts.minSize}x${opts.minSize} pixels`,
        );
      }
      const ratio = width / height;
      if (ratio < MIN_RATIO || ratio > MAX_RATIO) {
        throw new BadRequestException(
          'Image must be roughly square (aspect ratio between 0.9 and 1.1)',
        );
      }
    }

    try {
      // rotate() applies the EXIF orientation before the metadata is dropped.
      return await sharp(buffer)
        .rotate()
        .resize(opts.size, opts.size, { fit: 'cover' })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Invalid image');
    }
  }

  /** Validates an uploaded audio file and reads its duration. */
  async probeAudio(buffer: Buffer): Promise<ProbedAudio> {
    const type = detectFileType(buffer);
    if (!type || !AUDIO_TYPES.includes(type))
      throw new BadRequestException('Unsupported audio type');
    const mime = AUDIO_MIME[type];

    let duration: number | undefined;
    try {
      ({ duration } = (await parseBuffer(buffer, mime)).format);
    } catch {
      throw new BadRequestException('Invalid audio file');
    }
    if (duration === undefined || !Number.isFinite(duration))
      throw new BadRequestException('Invalid audio file');

    const durationSec = Math.round(duration);
    if (durationSec < MIN_AUDIO_SEC || durationSec > MAX_AUDIO_SEC) {
      throw new BadRequestException(
        `Audio must be between ${MIN_AUDIO_SEC} and ${MAX_AUDIO_SEC} seconds long`,
      );
    }
    return { ext: type, mime, durationSec };
  }
}
