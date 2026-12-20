import type { AlbumSummary, ReleaseStatus } from '@/api/types';

/** Human wording for release types (shared by the listener pages, the studio and the admin). */
export const TYPE_LABEL: Record<AlbumSummary['type'], string> = {
  ALBUM: 'Album',
  EP: 'EP',
  SINGLE: 'Single',
};

/** Human wording for release statuses. */
export const STATUS_LABEL: Record<ReleaseStatus, string> = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'In review',
  PUBLISHED: 'Published',
  REJECTED: 'Rejected',
  TAKEN_DOWN: 'Taken down',
};
