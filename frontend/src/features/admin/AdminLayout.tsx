import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import { GlassTabs } from '@/components/glass/GlassTabs';
import { PageSkeleton } from '@/components/Skeleton';

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/releases', label: 'Review queue' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/users', label: 'Users' },
];

/** The admin frame (US-08): tabs above the moderation pages. */
export function AdminLayout() {
  const { pathname } = useLocation();
  // The same glass tabs as Library and Studio (ADR-081); they scroll sideways on phones.
  const current = (t: (typeof TABS)[number]) =>
    t.end ? pathname === t.to : pathname.startsWith(t.to);
  return (
    <div className="flex flex-col gap-6">
      <GlassTabs
        label="Admin"
        tabs={TABS.map((t) => ({ to: t.to, label: t.label, current: current(t) }))}
      />
      {/* Pages load on demand (ADR-072). */}
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
    </div>
  );
}
