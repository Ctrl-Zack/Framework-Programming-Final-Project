import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { adminApi } from '@/api/endpoints/admin';
import { queryKeys } from '@/api/queryKeys';
import type { ReleaseStatus, Role } from '@/api/types';
import { QueryState } from '@/components/QueryState';
import { FiguresSkeleton } from '@/components/Skeleton';
import { STATUS_LABEL } from '@/features/studio/editRules';
import { formatCount } from '@/lib/format';

const ROLES: Role[] = ['LISTENER', 'ARTIST', 'ADMIN'];

/** Platform statistics (US-08): users by role, albums by status, open reports, plays today. */
export function AdminStatsPage() {
  const stats = useQuery({ queryKey: queryKeys.adminStats, queryFn: adminApi.stats });
  const s = stats.data;
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl">Overview</h1>
      <QueryState
        isPending={stats.isPending}
        error={stats.error}
        what="statistics"
        skeleton={<FiguresSkeleton count={8} />}
      />
      {s && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Figure label="Plays today" value={s.playsToday} />
            <Figure label="Open reports" value={s.openReports} to="/admin/reports" />
            <Figure
              label="Waiting for review"
              value={s.albumsByStatus.PENDING_REVIEW ?? 0}
              to="/admin/releases"
            />
            <Figure
              label="Users"
              value={ROLES.reduce((sum, r) => sum + (s.usersByRole[r] ?? 0), 0)}
              to="/admin/users"
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Table
              title="Users by role"
              rows={ROLES.map((r) => [r.toLowerCase(), s.usersByRole[r] ?? 0])}
            />
            <Table
              title="Albums by status"
              rows={(Object.keys(STATUS_LABEL) as ReleaseStatus[]).map((st) => [
                STATUS_LABEL[st],
                s.albumsByStatus[st] ?? 0,
              ])}
            />
          </div>
        </>
      )}
    </section>
  );
}

function Figure({ label, value, to }: { label: string; value: number; to?: string }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="font-display text-3xl">{formatCount(value)}</p>
    </>
  );
  const box = 'flex flex-col gap-1 rounded-lg border border-shelf-line p-4';
  return to ? (
    <Link to={to} className={`${box} hover:bg-shelf`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

function Table({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <table className="rounded-lg border border-shelf-line text-sm">
      <caption className="mb-2 text-left font-display text-lg uppercase">{title}</caption>
      <tbody>
        {rows.map(([label, n]) => (
          <tr key={label} className="border-t border-shelf-line">
            <th scope="row" className="px-4 py-2 text-left font-normal capitalize">
              {label}
            </th>
            <td className="px-4 py-2 text-right tabular-nums">{formatCount(n)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
