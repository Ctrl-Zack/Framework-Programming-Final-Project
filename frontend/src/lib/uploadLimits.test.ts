import { describe, expect, it } from 'vitest';
import { AVATAR_MAX_BYTES, fileProblem, IMAGE_TYPES } from './uploadLimits';

const fileOf = (type: string, size: number) => new File([new Uint8Array(size)], 'f', { type });

describe('fileProblem', () => {
  it('accepts an image within the limit', () => {
    expect(fileProblem(fileOf('image/webp', 1000), IMAGE_TYPES, AVATAR_MAX_BYTES)).toBeNull();
  });

  it('refuses other types and files over the limit', () => {
    expect(fileProblem(fileOf('image/gif', 10), IMAGE_TYPES, AVATAR_MAX_BYTES)).toMatch(
      /not supported/,
    );
    expect(
      fileProblem(fileOf('image/png', AVATAR_MAX_BYTES + 1), IMAGE_TYPES, AVATAR_MAX_BYTES),
    ).toBe('The file is too large (max 2 MB).');
  });
});
