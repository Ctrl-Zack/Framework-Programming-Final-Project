import { NavLink, Outlet } from 'react-router';
import { cn } from '@/lib/cn';

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/releases', label: 'Review queue' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/users', label: 'Users' },
];

/** The admin frame (US-08): tabs above the moderation pages. */
export function AdminLayout() {
  const tab = ({ isActive }: { isActive: boolean }) =>
    cn(
      '-mb-px border-b-2 px-4 py-2',
      isActive ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-paper',
    );
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Admin" className="flex gap-1 border-b border-shelf-line">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={tab}>
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
