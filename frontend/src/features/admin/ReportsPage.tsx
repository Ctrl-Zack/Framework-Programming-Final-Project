import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { adminApi, type ReportFilters } from '@/api/endpoints/admin';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import type { Report } from '@/api/types';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { FormAlert } from '@/components/FormAlert';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { resolveSchema, type ResolveValues } from '@/lib/schemas';
import { toast } from '@/stores/ui';

const STATUSES: Report['status'][] = ['OPEN', 'DISMISSED', 'ACTION_TAKEN'];
const REASONS: Report['reason'][] = ['COPYRIGHT', 'OFFENSIVE', 'SPAM', 'OTHER'];
const words = (s: string) => s.toLowerCase().replace('_', ' ');

/** Reports from listeners (US-08). Resolving records a status and note only (ADR-061). */
export function ReportsPage() {
  const [url, setUrl] = useSearchParams();
  const filters: ReportFilters = {
    status: STATUSES.find((s) => s === url.get('status')) ?? 'OPEN', // open ones first: what needs work
    reason: REASONS.find((r) => r === url.get('reason')),
  };
  const page = Math.max(1, Number(url.get('page')) || 1);
  const [resolving, setResolving] = useState<Report | null>(null);
  const reports = useQuery({
    queryKey: queryKeys.adminReports(filters, page),
    queryFn: () => adminApi.reports(filters, page),
    placeholderData: keepPreviousData,
  });
  const write = (next: Partial<ReportFilters> & { page?: number }) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, ...next })) if (v) params.set(k, String(v));
    setUrl(params);
  };

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl">Reports</h1>
      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="Report status" className="flex gap-2">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === filters.status}
              onClick={() => write({ status: s, page: undefined })}
              className={cn(
                'rounded-full border px-3 py-1 text-sm capitalize',
                s === filters.status
                  ? 'border-accent text-accent'
                  : 'border-shelf-line text-muted hover:text-paper',
              )}
            >
              {words(s)}
            </button>
          ))}
        </nav>
        <label className="flex items-center gap-2 text-sm">
          Reason
          <select
            value={filters.reason ?? ''}
            onChange={(e) =>
              write({
                reason: (e.target.value || undefined) as Report['reason'] | undefined,
                page: undefined,
              })
            }
            className="rounded-md border border-shelf-line bg-ink px-2 py-1"
          >
            <option value="">Any</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {words(r)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <QueryState
        isPending={reports.isPending}
        error={reports.error}
        what="reports"
        skeleton={<TableSkeleton />}
      />
      {reports.data?.meta.total === 0 && <p className="text-muted">No reports here.</p>}
      <ul className="flex flex-col gap-2">
        {reports.data?.data.map((r) => (
          <li
            key={r.id}
            className="flex flex-col gap-2 rounded-lg border border-shelf-line p-3 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-warn px-2 text-xs font-semibold text-warn uppercase">
                {words(r.reason)}
              </span>
              <span className="text-muted">{words(r.targetType)}</span>
              <TargetLink report={r} />
              <span className="ml-auto text-muted">
                by @{r.reporter.username} · {formatDateTime(r.createdAt)}
              </span>
            </div>
            {r.details && <p className="whitespace-pre-line">{r.details}</p>}
            {r.status === 'OPEN' ? (
              <Button variant="ghost" className="self-start" onClick={() => setResolving(r)}>
                Resolve
              </Button>
            ) : (
              <p className="text-muted">
                {words(r.status)} by {r.resolver?.displayName ?? 'an admin'}
                {r.resolvedAt && ` · ${formatDateTime(r.resolvedAt)}`}
                {r.resolutionNote && `: “${r.resolutionNote}”`}
              </p>
            )}
          </li>
        ))}
      </ul>
      {reports.data && (
        <Pagination
          page={reports.data.meta.page}
          totalPages={reports.data.meta.totalPages}
          onPage={(p) => write({ page: p })}
        />
      )}
      <ResolveDialog report={resolving} onClose={() => setResolving(null)} />
    </section>
  );
}

/**
 * Where the reported thing can be seen: albums and mixtapes by id. A track has no page of its own,
 * so its album is looked up first. Album pages give admins "Take down" for published albums.
 */
function TargetLink({ report }: { report: Report }) {
  const isTrack = report.targetType === 'TRACK';
  const track = useQuery({
    queryKey: queryKeys.track(report.targetId),
    queryFn: () => catalogApi.track(report.targetId),
    enabled: isTrack,
    retry: false,
  });
  const link = 'font-medium text-accent hover:underline';
  if (report.targetType === 'ALBUM')
    return (
      <Link to={`/album/${report.targetId}`} className={link}>
        Open album
      </Link>
    );
  if (report.targetType === 'PLAYLIST')
    return (
      <Link to={`/mixtape/${report.targetId}`} className={link}>
        Open mixtape
      </Link>
    );
  if (track.data)
    return (
      <Link to={`/album/${track.data.album.id}`} className={link}>
        “{track.data.title}” on {track.data.album.title}
      </Link>
    );
  return <span className="text-muted">{track.isError ? '(deleted)' : '…'}</span>;
}

function ResolveDialog({ report, onClose }: { report: Report | null; onClose: () => void }) {
  return (
    <Dialog open={report !== null} onClose={onClose} title="Resolve report">
      {report && <ResolveForm report={report} onDone={onClose} />}
    </Dialog>
  );
}

function ResolveForm({ report, onDone }: { report: Report; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<ResolveValues>({
    resolver: zodResolver(resolveSchema),
    defaultValues: { status: 'DISMISSED', note: '' },
  });
  const resolve = useMutation({
    mutationFn: (v: ResolveValues) => adminApi.resolve(report.id, v.status, v.note || undefined),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      toast(`Report ${words(r.status)}`);
      onDone();
    },
  });
  return (
    <form
      onSubmit={form.handleSubmit((v) => resolve.mutate(v))}
      noValidate
      className="flex flex-col gap-3 text-sm"
    >
      {/* 409 when another admin resolved it first. */}
      <FormAlert error={resolve.error} />
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 font-medium">Outcome</legend>
        <label className="flex items-center gap-2">
          <input type="radio" value="DISMISSED" {...form.register('status')} /> Dismissed: nothing
          wrong
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" value="ACTION_TAKEN" {...form.register('status')} /> Action taken
          (e.g. the album was taken down)
        </label>
      </fieldset>
      <label className="flex flex-col gap-1 font-medium">
        Note (optional)
        <textarea
          rows={3}
          {...form.register('note')}
          className="rounded-md border border-shelf-line bg-ink px-3 py-2 font-normal"
        />
        {form.formState.errors.note && (
          <span className="text-danger">{form.formState.errors.note.message}</span>
        )}
      </label>
      <Button type="submit" loading={resolve.isPending}>
        Resolve
      </Button>
    </form>
  );
}
