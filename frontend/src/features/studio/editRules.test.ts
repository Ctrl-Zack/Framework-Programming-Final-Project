import { describe, expect, it } from 'vitest';
import type { ReleaseStatus } from '@/api/types';
import { canChange, ownerAction, type Change } from './editRules';

// The edit-rules table from PRODUCT_SPEC US-07, row by row ("Yes" and delete variants = true).
const TABLE: Record<Change, Record<ReleaseStatus, boolean>> = {
  details: {
    DRAFT: true,
    PENDING_REVIEW: false,
    PUBLISHED: true,
    REJECTED: true,
    TAKEN_DOWN: false,
  },
  structure: {
    DRAFT: true,
    PENDING_REVIEW: false,
    PUBLISHED: false,
    REJECTED: false,
    TAKEN_DOWN: false,
  },
  trackEdit: {
    DRAFT: true,
    PENDING_REVIEW: false,
    PUBLISHED: true,
    REJECTED: true,
    TAKEN_DOWN: false,
  },
  visibility: {
    DRAFT: true,
    PENDING_REVIEW: false,
    PUBLISHED: true,
    REJECTED: true,
    TAKEN_DOWN: false,
  },
  delete: {
    DRAFT: true,
    PENDING_REVIEW: false,
    PUBLISHED: false,
    REJECTED: true,
    TAKEN_DOWN: true,
  },
};

describe('edit rules', () => {
  for (const [change, row] of Object.entries(TABLE))
    it(`matches the spec for ${change}`, () => {
      for (const [status, allowed] of Object.entries(row))
        expect(canChange(status as ReleaseStatus, change as Change)).toBe(allowed);
    });

  it('offers the owner transition each status allows', () => {
    expect(ownerAction('DRAFT')).toBe('submit');
    expect(ownerAction('REJECTED')).toBe('reopen');
    expect(ownerAction('PUBLISHED')).toBe('unpublish');
    expect(ownerAction('PENDING_REVIEW')).toBeNull();
    expect(ownerAction('TAKEN_DOWN')).toBeNull();
  });
});
