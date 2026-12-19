import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  HardDrive,
  Minus,
  TrendingDown,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { analyticsApi, type Period } from '@/api/endpoints/analytics';
import { queryKeys } from '@/api/queryKeys';
import type { Alert, Kpi, ReleaseStatus } from '@/api/types';
import { QueryState } from '@/components/QueryState';
import { FiguresSkeleton } from '@/components/Skeleton';
import { cn } from '@/lib/cn';
import { lastDays } from '@/lib/dates';
import { formatCount, formatMegabytes } from '@/lib/format';
import { DayLineChart, TopTracksChart } from './charts';
import { STATUS_LABEL } from './editRules';
import { TapeCounter } from './TapeCounter';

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

      <QueryState
        isPending={summary.isPending}
        error={summary.error}
        what="dashboard"
        // Same rows and heights as the figures below, so nothing jumps when they arrive.
        skeleton={
          <div className="flex flex-col gap-8">
            <FiguresSkeleton className="h-30" />
            <FiguresSkeleton className="h-36" />
          </div>
        }
      />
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
          // Plain text flow (not flex), so it wraps like a sentence in a narrow card.
          'text-sm',
          pct !== null && pct > 0 && 'text-ok',
          pct !== null && pct < 0 && 'text-danger',
          (pct === null || pct === 0) && 'text-muted',
        )}
      >
        <Icon size={14} aria-hidden className="inline align-[-2px]" /> {change}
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

/** Storage as a tape counter showing the percent used (ADR-071); amber from 80%, red from 90%. */
function Storage({ used, quota, pct }: { used: number; quota: number; pct: number }) {
  const tone = pct >= 90 ? 'danger' : pct >= 80 ? 'warn' : 'normal';
  const amount = `${formatMegabytes(used)} of ${formatMegabytes(quota)}`;
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-shelf p-4">
      <p className="text-sm text-muted">Storage used</p>
      <div className="flex items-center gap-2">
        <TapeCounter
          value={pct}
          label="Storage used"
          valueText={`${Math.round(pct)}% used, ${amount}`}
          tone={tone}
        />
        <span aria-hidden className="font-display text-2xl text-muted">
          %
        </span>
      </div>
      <p className="text-sm text-muted">
        {amount}
        {tone === 'danger' && <span className="ml-2 font-semibold text-danger">Almost full</span>}
        {tone === 'warn' && <span className="ml-2 font-semibold text-warn">Filling up</span>}
      </p>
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

const ALERT_LOOK: Record<Alert['type'], { title: string; Icon: typeof AlertTriangle }> = {
  STORAGE: { title: 'Storage almost full', Icon: HardDrive },
  PLAY_DROP: { title: 'Plays dropped', Icon: TrendingDown },
  REJECTED: { title: 'Release rejected', Icon: XCircle },
};

/** Alerts as cards (ADR-071): what happened, how serious, and where to act. */
function Alerts({ alerts }: { alerts: Alert[] }) {
  return (
    <section aria-labelledby="alerts-title">
      <h2 id="alerts-title" className="sr-only">
        Alerts
      </h2>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {alerts.map((a, i) => {
          const { title, Icon } = ALERT_LOOK[a.type];
          const critical = a.severity === 'critical';
          return (
            <li
              key={`${a.type}-${a.trackId ?? a.albumId ?? i}`}
              className={cn(
                'flex gap-3 rounded-lg border border-l-4 border-shelf-line bg-shelf p-4',
                critical ? 'border-l-danger' : 'border-l-warn',
              )}
            >
              <Icon
                size={20}
                aria-hidden
                className={cn('mt-0.5 shrink-0', critical ? 'text-danger' : 'text-warn')}
              />
              <div className="flex min-w-0 flex-col gap-1">
                <h3 className="flex flex-wrap items-center gap-2 font-display text-lg uppercase">
                  {title}
                  <span
                    className={cn(
                      'rounded px-1.5 font-body text-xs font-semibold normal-case',
                      critical ? 'bg-danger/20 text-danger' : 'bg-warn/20 text-warn',
                    )}
                  >
                    {critical ? 'Critical' : 'Warning'}
                  </span>
                </h3>
                <p className="text-sm text-muted">{a.message}</p>
                {a.albumId && (
                  <Link
                    to={`/studio/albums/${a.albumId}`}
                    className="self-start text-sm underline hover:text-accent"
                  >
                    Open release
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
