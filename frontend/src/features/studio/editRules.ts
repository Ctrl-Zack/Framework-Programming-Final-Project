import type { ReleaseStatus } from '@/api/types';

export type Change = 'details' | 'structure' | 'trackEdit' | 'visibility' | 'delete';

const ALLOWED: Record<Change, ReleaseStatus[]> = {
  details: ['DRAFT', 'PUBLISHED', 'REJECTED'],
  structure: ['DRAFT'],
  trackEdit: ['DRAFT', 'PUBLISHED', 'REJECTED'],
  visibility: ['DRAFT', 'PUBLISHED', 'REJECTED'],
  delete: ['DRAFT', 'REJECTED', 'TAKEN_DOWN'],
};

export const canChange = (status: ReleaseStatus, change: Change): boolean =>
  ALLOWED[change].includes(status);

export function ownerAction(status: ReleaseStatus): 'submit' | 'reopen' | 'unpublish' | null {
  if (status === 'DRAFT') return 'submit';
  if (status === 'REJECTED') return 'reopen';
  if (status === 'PUBLISHED') return 'unpublish';
  return null;
}
