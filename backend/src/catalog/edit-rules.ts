import { ConflictException } from '@nestjs/common';
import { ReleaseStatus } from '@prisma/client';

/**
 * Edit rules by release status (PRODUCT_SPEC.md US-07).
 * - metadata: album title, description, cassette colour and style
 * - structure: genre, type, release date, cover; add, delete, replace or renumber tracks
 * - trackEdit: track title, explicit, lyrics, featured artists; hide or unhide a track
 */
export type AlbumChange = 'metadata' | 'structure' | 'trackEdit';

const ALLOWED: Record<AlbumChange, ReleaseStatus[]> = {
  metadata: ['DRAFT', 'PUBLISHED', 'REJECTED'],
  structure: ['DRAFT'],
  trackEdit: ['DRAFT', 'PUBLISHED', 'REJECTED'],
};

export function assertChangeAllowed(
  status: ReleaseStatus,
  change: AlbumChange,
): void {
  if (!ALLOWED[change].includes(status)) {
    throw new ConflictException(
      `Album is ${status}; this change is not allowed`,
    );
  }
}

/** Album deletion: hard delete for DRAFT and REJECTED, soft delete for TAKEN_DOWN, else 409. */
export function deleteModeFor(status: ReleaseStatus): 'hard' | 'soft' {
  if (status === 'DRAFT' || status === 'REJECTED') return 'hard';
  if (status === 'TAKEN_DOWN') return 'soft';
  const hint = status === 'PUBLISHED' ? ' (unpublish first)' : '';
  throw new ConflictException(
    `Album is ${status}; this change is not allowed${hint}`,
  );
}
