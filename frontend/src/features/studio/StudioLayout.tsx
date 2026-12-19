import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router';
import { PageSkeleton } from '@/components/Skeleton';
import type { ReleaseStatus } from '@/api/types';
import { cn } from '@/lib/cn';
import { STATUS_LABEL } from './editRules';

/** The studio frame: a sub-navigation above the dashboard and the release manager. */
export function StudioLayout() {
  const tab = ({ isActive }: { isActive: boolean }) =>
    cn(
      '-mb-px border-b-2 px-4 py-2',
      isActive ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-paper',
    );
  return (
    <div className="flex flex-col gap-6">
      <nav
        aria-label="Studio"
        className="flex gap-1 overflow-x-auto border-b border-shelf-line whitespace-nowrap"
      >
        <NavLink to="/studio" end className={tab}>
          Dashboard
        </NavLink>
        <NavLink to="/studio/albums" className={tab}>
          Releases
        </NavLink>
      </nav>
      {/* Pages load on demand (ADR-072). */}
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
    </div>
  );
}

const STATUS_COLOR: Record<ReleaseStatus, string> = {
  DRAFT: 'border-muted text-muted',
  PENDING_REVIEW: 'border-warn text-warn',
  PUBLISHED: 'border-ok text-ok',
  REJECTED: 'border-danger text-danger',
  TAKEN_DOWN: 'border-danger text-danger',
};

export function StatusBadge({ status }: { status: ReleaseStatus }) {
  return (
    <span
      className={cn(
        'rounded-full border px-2 py-0.5 text-xs font-semibold tracking-wide uppercase',
        STATUS_COLOR[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
