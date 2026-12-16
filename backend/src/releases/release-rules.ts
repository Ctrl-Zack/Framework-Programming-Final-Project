import { ConflictException } from '@nestjs/common';
import { ReleaseStatus } from '@prisma/client';

export type ReleaseActor = 'OWNER' | 'ADMIN';

// The release state machine (PRODUCT_SPEC.md US-07): every allowed move and who may make it.
const ALLOWED: Record<
  ReleaseStatus,
  { to: ReleaseStatus; actor: ReleaseActor }[]
> = {
  DRAFT: [{ to: 'PENDING_REVIEW', actor: 'OWNER' }],
  PENDING_REVIEW: [
    { to: 'PUBLISHED', actor: 'ADMIN' },
    { to: 'REJECTED', actor: 'ADMIN' },
  ],
  REJECTED: [{ to: 'DRAFT', actor: 'OWNER' }],
  PUBLISHED: [
    { to: 'TAKEN_DOWN', actor: 'OWNER' },
    { to: 'TAKEN_DOWN', actor: 'ADMIN' },
  ],
  TAKEN_DOWN: [],
};

export function assertTransition(
  from: ReleaseStatus,
  to: ReleaseStatus,
  actor: ReleaseActor,
): void {
  if (!ALLOWED[from].some((t) => t.to === to && t.actor === actor)) {
    throw new ConflictException(`Cannot move album from ${from} to ${to}`);
  }
}
