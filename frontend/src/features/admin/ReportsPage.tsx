import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Flag } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { adminApi, type ReportFilters } from '@/api/endpoints/admin';
import { catalogApi } from '@/api/endpoints/catalog';
import { queryKeys } from '@/api/queryKeys';
import type { Report } from '@/api/types';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { ChipGroup } from '@/components/ChipGroup';
import { RadioChoices } from '@/components/ChoiceFields';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { SelectField, TextareaField } from '@/components/FormField';
import { Modal } from '@/components/Modal';
import { PageTitle } from '@/components/PageTitle';
import { Pagination } from '@/components/Pagination';
import { QueryState } from '@/components/QueryState';
import { TableSkeleton } from '@/components/Skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { NativeSelectOption } from '@/components/ui/native-select';
import { formatDateTime } from '@/lib/format';
import { duration, ease, fadeRise } from '@/lib/motion';
import { resolveSchema, type ResolveValues } from '@/lib/schemas';
import { useLastValue } from '@/lib/useLastValue';
import { useResolveReport } from './useModeration';

const STATUS_LABEL: Record<Report['status'], string> = {
  OPEN: 'Open',
  DISMISSED: 'Dismissed',
  ACTION_TAKEN: 'Action taken',
};
const REASON_LABEL: Record<Report['reason'], string> = {
  COPYRIGHT: 'Copyright',
  OFFENSIVE: 'Offensive',
  SPAM: 'Spam',
  OTHER: 'Other',
};
const TARGET_LABEL: Record<Report['targetType'], string> = {
  ALBUM: 'Album',
  TRACK: 'Track',
  PLAYLIST: 'Mixtape',
};
const STATUSES = Object.keys(STATUS_LABEL) as Report['status'][];
const REASONS = Object.keys(REASON_LABEL) as Report['reason'][];

export function ReportsPage() {
  const [url, setUrl] = useSearchParams();
  const filters: ReportFilters = {
    status: STATUSES.find((s) => s === url.get('status')) ?? 'OPEN',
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
    <div className="flex flex-col gap-4">
      <PageTitle>Reports</PageTitle>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <ChipGroup
          label="Report status"
          options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
          value={filters.status ?? 'OPEN'}
          onChange={(s) => write({ status: s as Report['status'], page: undefined })}
        />
        <SelectField
          label="Reason"
          value={filters.reason ?? ''}
          onChange={(e) =>
            write({
              reason: (e.target.value || undefined) as Report['reason'] | undefined,
              page: undefined,
            })
          }
          className="w-40"
        >
          <NativeSelectOption value="">Any</NativeSelectOption>
          {REASONS.map((r) => (
            <NativeSelectOption key={r} value={r}>
              {REASON_LABEL[r]}
            </NativeSelectOption>
          ))}
        </SelectField>
      </div>
      <QueryState
        isPending={reports.isPending}
        error={reports.error}
        what="reports"
        skeleton={<TableSkeleton />}
      />
      {reports.data && (
        <AnimatePresence mode="wait" initial={false}>
          {reports.data.meta.total === 0 ? (
            <m.div key="empty" {...fadeRise}>
              <EmptyState icon={<Flag />} title="No reports here">
                Nothing matches this status and reason.
              </EmptyState>
            </m.div>
          ) : (
            <m.div
              key="list"
              initial={false}
              exit={{ opacity: 0, transition: { duration: duration.quick, ease: ease.in } }}
            >
              <AnimatedList className="flex flex-col gap-2">
                {reports.data.data.map((r) => (
                  <AnimatedItem key={r.id}>
                    <ReportRow report={r} onResolve={() => setResolving(r)} />
                  </AnimatedItem>
                ))}
              </AnimatedList>
            </m.div>
          )}
        </AnimatePresence>
      )}
      {reports.data && (
        <Pagination
          page={reports.data.meta.page}
          totalPages={reports.data.meta.totalPages}
          onPage={(p) => write({ page: p })}
        />
      )}
      <ResolveDialog report={resolving} onClose={() => setResolving(null)} />
    </div>
  );
}

function ReportRow({ report: r, onResolve }: { report: Report; onResolve: () => void }) {
  return (
    <Card size="sm" className="gap-2 px-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="border-warning/60 text-warning">
          {REASON_LABEL[r.reason]}
        </Badge>
        <span className="text-muted-foreground">{TARGET_LABEL[r.targetType]}</span>
        <TargetLink report={r} />
        <span className="ml-auto flex flex-wrap gap-x-3 text-muted-foreground">
          <span>by @{r.reporter.username}</span>
          <span>{formatDateTime(r.createdAt)}</span>
        </span>
      </div>
      {r.details && <p className="whitespace-pre-line">{r.details}</p>}
      {r.status === 'OPEN' ? (
        <Button variant="secondary" className="self-start" onClick={onResolve}>
          Resolve
        </Button>
      ) : (
        <p className="text-muted-foreground">
          {STATUS_LABEL[r.status]} by {r.resolver?.displayName ?? 'an admin'}
          {r.resolvedAt && `, ${formatDateTime(r.resolvedAt)}`}
          {r.resolutionNote && `: “${r.resolutionNote}”`}
        </p>
      )}
    </Card>
  );
}

function TargetLink({ report }: { report: Report }) {
  const isTrack = report.targetType === 'TRACK';
  const track = useQuery({
    queryKey: queryKeys.track(report.targetId),
    queryFn: () => catalogApi.track(report.targetId),
    enabled: isTrack,
    retry: false,
  });
  const link = 'font-medium underline underline-offset-4 hover:text-primary';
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
  return <span className="text-muted-foreground">{track.isError ? '(deleted)' : '…'}</span>;
}

function ResolveDialog({ report, onClose }: { report: Report | null; onClose: () => void }) {
  const shown = useLastValue(report);
  return (
    <Modal open={report !== null} onClose={onClose} title="Resolve report">
      {shown && <ResolveForm key={shown.id} report={shown} onDone={onClose} />}
    </Modal>
  );
}

function ResolveForm({ report, onDone }: { report: Report; onDone: () => void }) {
  const form = useForm<ResolveValues>({
    resolver: zodResolver(resolveSchema),
    defaultValues: { status: 'DISMISSED', note: '' },
  });
  const resolve = useResolveReport(report.id, onDone);
  return (
    <form
      onSubmit={form.handleSubmit((v) => resolve.mutate(v))}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormAlert error={resolve.error} />
      <Controller
        control={form.control}
        name="status"
        render={({ field }) => (
          <RadioChoices
            legend="Outcome"
            value={field.value}
            onChange={field.onChange}
            options={[
              { value: 'DISMISSED', label: 'Dismissed: nothing wrong' },
              { value: 'ACTION_TAKEN', label: 'Action taken (e.g. the album was taken down)' },
            ]}
          />
        )}
      />
      <TextareaField
        label="Note (optional)"
        rows={3}
        error={form.formState.errors.note?.message}
        {...form.register('note')}
      />
      <Button type="submit" loading={resolve.isPending} className="self-end">
        Resolve
      </Button>
    </form>
  );
}
