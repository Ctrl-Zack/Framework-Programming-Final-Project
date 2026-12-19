import type { AlbumSummary, ReleaseStatus } from '@/api/types';

/**
 * What may change in each release status (PRODUCT_SPEC US-07, "Edit rules by status").
 * The UI uses it to show or disable controls; the server enforces the same rules with 409.
 */
export type Change =
  | 'details' // title, description, cassette colour and style
  | 'structure' // genre, type, release date, cover; add, delete, replace and reorder tracks
  | 'trackEdit' // track title, explicit, lyrics, featured artists
  | 'visibility' // hide or unhide a track
  | 'delete'; // delete the album

const ALLOWED: Record<Change, ReleaseStatus[]> = {
  details: ['DRAFT', 'PUBLISHED', 'REJECTED'],
  structure: ['DRAFT'],
  trackEdit: ['DRAFT', 'PUBLISHED', 'REJECTED'],
  visibility: ['DRAFT', 'PUBLISHED', 'REJECTED'],
  delete: ['DRAFT', 'REJECTED', 'TAKEN_DOWN'],
};

export const canChange = (status: ReleaseStatus, change: Change): boolean =>
  ALLOWED[change].includes(status);

/** The owner's status actions: DRAFT -> submit, REJECTED -> reopen, PUBLISHED -> unpublish. */
export function ownerAction(status: ReleaseStatus): 'submit' | 'reopen' | 'unpublish' | null {
  if (status === 'DRAFT') return 'submit';
  if (status === 'REJECTED') return 'reopen';
  if (status === 'PUBLISHED') return 'unpublish';
  return null;
}

/** Human wording for release types. */
export const TYPE_LABEL: Record<AlbumSummary['type'], string> = {
  ALBUM: 'Album',
  EP: 'EP',
  SINGLE: 'Single',
};

/** Human wording for statuses. */
export const STATUS_LABEL: Record<ReleaseStatus, string> = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'In review',
  PUBLISHED: 'Published',
  REJECTED: 'Rejected',
  TAKEN_DOWN: 'Taken down',
};
