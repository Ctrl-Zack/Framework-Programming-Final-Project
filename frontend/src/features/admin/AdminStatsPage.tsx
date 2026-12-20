import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/api/endpoints/admin';
import { queryKeys } from '@/api/queryKeys';
import type { ReleaseStatus, Role } from '@/api/types';
import { PageTitle } from '@/components/PageTitle';
import { QueryState } from '@/components/QueryState';
import { FiguresSkeleton } from '@/components/Skeleton';
import { StatCard } from '@/components/StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableRow } from '@/components/ui/table';
import { STATUS_LABEL } from '@/lib/labels';
import { formatCount } from '@/lib/format';

const ROLES: Role[] = ['LISTENER', 'ARTIST', 'ADMIN'];
const ROLE_LABEL: Record<Role, string> = {
  LISTENER: 'Listeners',
  ARTIST: 'Artists',
  ADMIN: 'Admins',
};

/** Platform statistics (US-08): users by role, albums by status, open reports, plays today. */
export function AdminStatsPage() {
  const stats = useQuery({ queryKey: queryKeys.adminStats, queryFn: adminApi.stats });
  const s = stats.data;
  return (
    <div className="flex flex-col gap-6">
      <PageTitle>Overview</PageTitle>
      <QueryState
        isPending={stats.isPending}
        error={stats.error}
        what="statistics"
        skeleton={<FiguresSkeleton count={4} />}
      />
      {s && (
        <>
          {/* The three that need work link to the page where it is done. */}
          <section
            aria-label="Key figures"
            className="grid grid-cols-2 gap-3 duration-300 animate-in fade-in-0 @3xl/main:grid-cols-4"
          >
            <StatCard label="Plays today" value={s.playsToday} />
            <StatCard label="Open reports" value={s.openReports} to="/admin/reports" />
            <StatCard
              label="Waiting for review"
              value={s.albumsByStatus.PENDING_REVIEW ?? 0}
              to="/admin/releases"
            />
            <StatCard
              label="Users"
              value={ROLES.reduce((sum, r) => sum + (s.usersByRole[r] ?? 0), 0)}
              to="/admin/users"
            />
          </section>
          <div className="grid gap-4 @2xl/main:grid-cols-2">
            <CountTable
              title="Users by role"
              rows={ROLES.map((r) => [ROLE_LABEL[r], s.usersByRole[r] ?? 0])}
            />
            <CountTable
              title="Albums by status"
              rows={(Object.keys(STATUS_LABEL) as ReleaseStatus[]).map((st) => [
                STATUS_LABEL[st],
                s.albumsByStatus[st] ?? 0,
              ])}
            />
          </div>
        </>
      )}
    </div>
  );
}

/** A card with a two-column table: what is counted, and how many. */
function CountTable({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table aria-label={title}>
          <TableBody>
            {rows.map(([label, n]) => (
              <TableRow key={label}>
                <TableHead scope="row" className="font-normal text-muted-foreground">
                  {label}
                </TableHead>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCount(n)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
