import type { ReleaseStatus } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { STATUS_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';

// The colour repeats what the word says (the word alone is enough for colour-blind users).
const TONE: Record<ReleaseStatus, string> = {
  DRAFT: 'border-muted-foreground/60 text-muted-foreground',
  PENDING_REVIEW: 'border-warning/60 text-warning',
  PUBLISHED: 'border-success/60 text-success',
  REJECTED: 'border-destructive/60 text-destructive',
  TAKEN_DOWN: 'border-destructive/60 text-destructive',
};

/** A release's status as a small outlined badge (album page, studio, admin). */
export function StatusBadge({ status, className }: { status: ReleaseStatus; className?: string }) {
  return (
    <Badge variant="outline" className={cn(TONE[status], className)}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
