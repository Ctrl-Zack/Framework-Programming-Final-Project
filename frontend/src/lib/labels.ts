import type { AlbumSummary, ReleaseStatus } from '@/api/types';

export const TYPE_LABEL: Record<AlbumSummary['type'], string> = {
  ALBUM: 'Album',
  EP: 'EP',
  SINGLE: 'Single',
};

export const STATUS_LABEL: Record<ReleaseStatus, string> = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'In review',
  PUBLISHED: 'Published',
  REJECTED: 'Rejected',
  TAKEN_DOWN: 'Taken down',
};
