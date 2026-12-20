import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import { GlassTabs } from '@/components/glass/GlassTabs';
import { PageSkeleton } from '@/components/Skeleton';
import type { ReleaseStatus } from '@/api/types';
import { cn } from '@/lib/utils';
import { STATUS_LABEL } from './editRules';

/** The studio frame: a sub-navigation above the dashboard and the release manager. */
export function StudioLayout() {
  const { pathname } = useLocation();
  const onReleases = pathname.startsWith('/studio/albums');
  return (
    <div className="flex flex-col gap-6">
      <GlassTabs
        label="Studio"
        tabs={[
          { to: '/studio', label: 'Dashboard', current: !onReleases },
          { to: '/studio/albums', label: 'Releases', current: onReleases },
        ]}
      />
      {/* Pages load on demand (ADR-072). */}
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
    </div>
  );
}

const STATUS_COLOR: Record<ReleaseStatus, string> = {
  DRAFT: 'border-muted-foreground text-muted-foreground',
  PENDING_REVIEW: 'border-warn text-warn',
  PUBLISHED: 'border-ok text-ok',
  REJECTED: 'border-danger text-danger',
  TAKEN_DOWN: 'border-danger text-danger',
};

export function StatusBadge({ status }: { status: ReleaseStatus }) {
  return (
    <span
      className={cn(
        'rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        STATUS_COLOR[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
