import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { analyticsApi, type Period } from '@/api/endpoints/analytics';
import { queryKeys } from '@/api/queryKeys';
import type { Alert, Kpi, ReleaseStatus } from '@/api/types';
import { QueryState } from '@/components/QueryState';
import { cn } from '@/lib/cn';
import { lastDays } from '@/lib/dates';
import { formatCount, formatMegabytes } from '@/lib/format';
import { DayLineChart, TopTracksChart } from './charts';
import { STATUS_LABEL } from './editRules';

const PERIODS: { id: Period; label: string; days: string }[] = [
  { id: 'day', label: 'Today', days: 'yesterday' },
  { id: 'week', label: '7 days', days: 'the 7 days before' },
  { id: 'month', label: '30 days', days: 'the 30 days before' },
];
const RANGES = [7, 30, 90];

/** Artist dashboard (US-10): KPIs with change, totals, storage, charts, release statuses, alerts. */
export function AnalyticsPage() {
  const [period, setPeriod] = useState<Period>('week');
  const [days, setDays] = useState(30);
  const range = lastDays(days);
  const summary = useQuery({
    queryKey: queryKeys.summary(period),
    queryFn: () => analyticsApi.summary(period),
    placeholderData: keepPreviousData, // keep showing the last figures while the next load,
  });
  const plays = useQuery({
    queryKey: queryKeys.series('plays', range),
    queryFn: () => analyticsApi.plays(range),
    placeholderData: keepPreviousData, // keep showing the last figures while the next load,
  });
  const followers = useQuery({
    queryKey: queryKeys.series('followers', range),
    queryFn: () => analyticsApi.followers(range),
    placeholderData: keepPreviousData, // keep showing the last figures while the next load,
  });
  const top = useQuery({
    queryKey: queryKeys.series('top-tracks', range),
    queryFn: () => analyticsApi.topTracks(range),
    placeholderData: keepPreviousData, // keep showing the last figures while the next load,
  });
  const statuses = useQuery({
    queryKey: queryKeys.statusBreakdown,
    queryFn: analyticsApi.statusBreakdown,
  });
  const alerts = useQuery({ queryKey: queryKeys.alerts, queryFn: analyticsApi.alerts });
  const s = summary.data;
  const versus = PERIODS.find((p) => p.id === period)!.days;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Dashboard</h1>
        <Toggle
          label="KPI period"
          options={PERIODS.map((p) => [p.id, p.label])}
          value={period}
          onChange={setPeriod}
        />
      </div>

      {alerts.data && alerts.data.length > 0 && <Alerts alerts={alerts.data} />}

      <QueryState isPending={summary.isPending} error={summary.error} what="dashboard" />
      {s && (
        <>
          <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Plays" kpi={s.plays} versus={versus} />
            <KpiCard label="Unique listeners" kpi={s.uniqueListeners} versus={versus} />
            <KpiCard label="New followers" kpi={s.newFollowers} versus={versus} />
            <KpiCard label="New likes" kpi={s.newLikes} versus={versus} />
          </section>
          <section aria-label="Totals" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Total label="Followers" value={formatCount(s.totals.followers)} />
            <Total label="All-time plays" value={formatCount(s.totals.allTimePlays)} />
            <Total label="Published albums" value={formatCount(s.totals.publishedAlbums)} />
            <Storage
              used={s.storage.usedBytes}
              quota={s.storage.quotaBytes}
              pct={s.storage.usedPct}
            />
          </section>
        </>
      )}

      <section aria-label="Charts" className="flex flex-col gap-3">
        <Toggle
          label="Chart range"
          options={RANGES.map((d) => [d, `${d} days`])}
          value={days}
          onChange={setDays}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          {plays.data && <DayLineChart title="Plays per day" name="Plays" data={plays.data} />}
          {followers.data && (
            <DayLineChart
              title="New followers per day"
              name="New followers"
              data={followers.data}
            />
          )}
          {top.data &&
            (top.data.length ? (
              <TopTracksChart data={top.data} />
            ) : (
              <p className="text-muted">No plays in this range yet.</p>
            ))}
          {statuses.data && <StatusBreakdown counts={statuses.data} />}
        </div>
      </section>
    </div>
  );
}

/** A row of buttons acting as a single choice (aria-pressed shows which one is on). */
function Toggle<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-md border border-shelf-line p-0.5">
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={cn(
            'rounded px-3 py-1 text-sm',
            id === value ? 'bg-accent text-ink' : 'text-muted hover:text-paper',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function KpiCard({ label, kpi, versus }: { label: string; kpi: Kpi; versus: string }) {
  const pct = kpi.changePct;
  const Icon = pct === null || pct === 0 ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
  const change = pct === null ? 'new' : `${pct > 0 ? '+' : ''}${Math.round(pct)}%`;
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-shelf-line p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-display text-3xl">{formatCount(kpi.value)}</p>
      <p
        className={cn(
          'flex items-center gap-1 text-sm',
          pct !== null && pct > 0 && 'text-ok',
          pct !== null && pct < 0 && 'text-danger',
          (pct === null || pct === 0) && 'text-muted',
        )}
      >
        <Icon size={14} aria-hidden /> {change}
        <span className="text-muted">
          {' '}
          vs {versus} ({formatCount(kpi.previous)})
        </span>
      </p>
    </div>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-shelf p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-display text-2xl">{value}</p>
    </div>
  );
}

function Storage({ used, quota, pct }: { used: number; quota: number; pct: number }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-shelf p-4">
      <p className="text-sm text-muted">Storage</p>
      <p className="font-display text-2xl">
        {formatMegabytes(used)}{' '}
        <span className="text-base text-muted">of {formatMegabytes(quota)}</span>
      </p>
      <meter
        min={0}
        max={100}
        high={90}
        optimum={0}
        value={pct}
        aria-label={`Storage used ${Math.round(pct)}%`}
        className="h-2 w-full"
      />
    </div>
  );
}

function StatusBreakdown({ counts }: { counts: Record<ReleaseStatus, number> }) {
  return (
    <section
      aria-labelledby="statuses"
      className="flex flex-col gap-2 rounded-lg border border-shelf-line p-4"
    >
      <h2 id="statuses" className="text-lg">
        Releases by status
      </h2>
      <ul className="flex flex-col gap-1 text-sm">
        {(Object.keys(STATUS_LABEL) as ReleaseStatus[]).map((st) => (
          <li key={st} className="flex justify-between">
            <Link to={`/studio/albums?status=${st}`} className="hover:underline">
              {STATUS_LABEL[st]}
            </Link>
            <span className="tabular-nums">{counts[st] ?? 0}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Alerts({ alerts }: { alerts: Alert[] }) {
  return (
    <section aria-label="Alerts" className="flex flex-col gap-2">
      {alerts.map((a, i) => (
        <p
          key={`${a.type}-${a.trackId ?? a.albumId ?? i}`}
          className={cn(
            'flex items-center gap-2 rounded-md border p-3 text-sm',
            a.severity === 'critical'
              ? 'border-danger/60 bg-danger/10'
              : 'border-warn/60 bg-warn/10',
          )}
        >
          <AlertTriangle
            size={16}
            className={a.severity === 'critical' ? 'text-danger' : 'text-warn'}
            aria-hidden
          />
          <span className="flex-1">{a.message}</span>
          {a.albumId && (
            <Link to={`/studio/albums/${a.albumId}`} className="underline">
              Open release
            </Link>
          )}
        </p>
      ))}
    </section>
  );
}
