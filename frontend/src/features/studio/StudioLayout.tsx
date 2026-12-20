import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import { NavTabs } from '@/components/NavTabs';
import { PageSkeleton } from '@/components/Skeleton';

/** The studio frame: a sub-navigation above the dashboard and the release manager. */
export function StudioLayout() {
  const { pathname } = useLocation();
  const onReleases = pathname.startsWith('/studio/albums');
  return (
    <div className="flex flex-col gap-6">
      <NavTabs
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
