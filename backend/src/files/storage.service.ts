import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { join } from 'path';

export type StorageKind = 'audio' | 'images';

// Stores uploads on local disk under random UUID names; original file names never touch the disk.
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = join(process.cwd(), config.getOrThrow<string>('UPLOAD_DIR'));
  }

  async onModuleInit(): Promise<void> {
    await mkdir(join(this.root, 'audio'), { recursive: true });
    await mkdir(join(this.root, 'images'), { recursive: true });
  }

  /** Writes the buffer and returns the relative stored path, e.g. `audio/<uuid>.mp3`. */
  async write(kind: StorageKind, ext: string, buffer: Buffer): Promise<string> {
    // Images are always re-encoded to WebP by MediaService, so their extension is fixed.
    const name =
      kind === 'images' ? `${randomUUID()}.webp` : `${randomUUID()}.${ext}`;
    const storedPath = `${kind}/${name}`;
    await writeFile(this.absolute(storedPath), buffer);
    return storedPath;
  }

  /**
   * Upload pattern: writes the file, then runs `fn` (the database transaction).
   * If `fn` fails, the file is removed again so no orphan stays on disk.
   */
  async writeThen<T>(
    kind: StorageKind,
    ext: string,
    buffer: Buffer,
    fn: (storedPath: string) => Promise<T>,
  ): Promise<T> {
    const storedPath = await this.write(kind, ext, buffer);
    try {
      return await fn(storedPath);
    } catch (err) {
      await this.remove(storedPath);
      throw err;
    }
  }

  /** Deletes a stored file; a file that is already gone is not an error. */
  async remove(storedPath: string): Promise<void> {
    try {
      await unlink(this.absolute(storedPath));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
  }

  absolute(storedPath: string): string {
    return join(this.root, storedPath);
  }
}
