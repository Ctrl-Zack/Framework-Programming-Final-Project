import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import { NavTabs } from '@/components/NavTabs';
import { PageSkeleton } from '@/components/Skeleton';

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
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
    </div>
  );
}
