import { describe, expect, it } from 'vitest';
import {
  AUDIO_MAX_BYTES,
  AUDIO_TYPES,
  AVATAR_MAX_BYTES,
  checkFiles,
  fileProblem,
  IMAGE_TYPES,
} from './uploadLimits';

const fileOf = (type: string, size: number, name = 'f') =>
  new File([new Uint8Array(size)], name, { type });

describe('fileProblem', () => {
  it('accepts an image within the limit', () => {
    expect(fileProblem(fileOf('image/webp', 1000), IMAGE_TYPES, AVATAR_MAX_BYTES)).toBeNull();
  });

  it('refuses other types and files over the limit, naming the file', () => {
    expect(fileProblem(fileOf('image/gif', 10), IMAGE_TYPES, AVATAR_MAX_BYTES)).toMatch(
      /not supported/,
    );
    expect(
      fileProblem(fileOf('image/png', AVATAR_MAX_BYTES + 1), IMAGE_TYPES, AVATAR_MAX_BYTES),
    ).toBe('f: the file is too large (max 2 MB).');
  });

  it('accepts audio by extension when the browser gives no type', () => {
    expect(fileProblem(fileOf('', 10, 'Song.FLAC'), AUDIO_TYPES, AUDIO_MAX_BYTES)).toBeNull();
    expect(fileProblem(fileOf('', 10, 'notes.txt'), AUDIO_TYPES, AUDIO_MAX_BYTES)).toMatch(
      /notes\.txt: .*not supported/,
    );
  });
});

describe('checkFiles', () => {
  it('keeps good files, reports bad ones and caps the count', () => {
    const files = ['a.mp3', 'b.txt', 'c.wav', 'd.ogg'].map((name) => fileOf('', 10, name));
    const { ok, problems } = checkFiles(files, AUDIO_TYPES, AUDIO_MAX_BYTES, 3);
    expect(ok.map((f) => f.name)).toEqual(['a.mp3', 'c.wav']);
    expect(problems).toEqual([
      'Choose at most 3 files at a time.',
      'b.txt: this file type is not supported.',
    ]);
  });
});
