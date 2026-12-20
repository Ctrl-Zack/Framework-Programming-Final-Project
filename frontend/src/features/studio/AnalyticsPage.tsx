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
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { analyticsApi, type Period } from '@/api/endpoints/analytics';
import { queryKeys } from '@/api/queryKeys';
import type { Alert, AnalyticsSummary, Kpi, ReleaseStatus } from '@/api/types';
import { QueryState } from '@/components/QueryState';
import { Section } from '@/components/Section';
import { Bone, FiguresSkeleton } from '@/components/Skeleton';
import { ChipGroup } from '@/components/ChipGroup';
import { Alert as Callout, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AnimatedItem, AnimatedList } from '@/components/AnimatedList';
import { LIST_ROW } from '@/lib/styles';
import { cn } from '@/lib/utils';
import { lastDays } from '@/lib/dates';
import { formatCount } from '@/lib/format';
import { DayLineChart, TopTracksChart } from './charts';
import { STATUS_LABEL } from '@/lib/labels';
import { StorageMeter } from './StorageMeter';

/**
 * One range for the whole dashboard (audit F10). `chartDays`: the charts' range; a single day has
 * too few points for a chart, so Today's charts show the last 7 days.
 */
const PERIODS: { id: Period; label: string; days: string; chartDays: number }[] = [
  { id: 'day', label: 'Today', days: 'yesterday', chartDays: 7 },
  { id: 'week', label: '7 days', days: 'the 7 days before', chartDays: 7 },
  { id: 'month', label: '30 days', days: 'the 30 days before', chartDays: 30 },
];

/** Artist dashboard (US-10): KPIs with change, totals, storage, charts, release statuses, alerts. */
export function AnalyticsPage() {
  const [period, setPeriod] = useState<Period>('week');
  const current = PERIODS.find((p) => p.id === period)!;
  const range = lastDays(current.chartDays);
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
  const versus = current.days;

  return (
    <div className="flex flex-col gap-8">
      {/* The Dashboard tab above already shows the page's name, so the heading is for screen
          readers only (audit F10). */}
      <h1 className="sr-only">Dashboard</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Toggle
          label="Period"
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
            <Bone className="h-22 rounded-xl" />
          </div>
        }
      />
      {s && (
        <>
          {/* key: a new period fades the figures in again, so the change is seen. */}
          <section
            key={period}
            aria-label="Key figures"
            className="grid grid-cols-2 gap-3 duration-300 animate-in fade-in-0 @3xl/main:grid-cols-4"
          >
            <KpiCard label="Plays" kpi={s.plays} versus={versus} />
            <KpiCard label="Unique listeners" kpi={s.uniqueListeners} versus={versus} />
            <KpiCard label="New followers" kpi={s.newFollowers} versus={versus} />
            <KpiCard label="New likes" kpi={s.newLikes} versus={versus} />
          </section>
          <Totals summary={s} />
        </>
      )}

      <Section title={`Last ${current.chartDays} days`}>
        <div className="grid gap-4 @3xl/main:grid-cols-2">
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
              <p className="text-muted-foreground">No plays in this range yet.</p>
            ))}
          {statuses.data && <StatusBreakdown counts={statuses.data} />}
        </div>
      </Section>
    </div>
  );
}

/**
 * One choice out of a few, as chips (ChipGroup): a radio group, arrow keys move the choice. The values here are numbers or strings; the control works with strings.
 */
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
    <ChipGroup
      label={label}
      options={options.map(([id, text]) => ({ value: String(id), label: text }))}
      value={String(value)}
      onChange={(v) => {
        const option = options.find(([id]) => String(id) === v);
        if (option) onChange(option[0]);
      }}
    />
  );
}

function KpiCard({ label, kpi, versus }: { label: string; kpi: Kpi; versus: string }) {
  const pct = kpi.changePct;
  const Icon = pct === null || pct === 0 ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
  const change = pct === null ? 'new' : `${pct > 0 ? '+' : ''}${Math.round(pct)}%`;
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <p className="text-muted-foreground">{label}</p>
        <p className="text-3xl font-bold tracking-tight tabular-nums">{formatCount(kpi.value)}</p>
        <p
          className={cn(
            // Plain text flow (not flex), so it wraps like a sentence in a narrow card.
            pct !== null && pct > 0 && 'text-success',
            pct !== null && pct < 0 && 'text-destructive',
            (pct === null || pct === 0) && 'text-muted-foreground',
          )}
        >
          <Icon size={14} aria-hidden className="inline align-[-2px]" /> {change}
          <span className="text-muted-foreground">
            {' '}
            vs {versus} ({formatCount(kpi.previous)})
          </span>
        </p>
      </CardContent>
    </Card>
  );
}

/** All-time numbers and storage as one compact card under the period's figures (audit F10). */
function Totals({ summary: s }: { summary: AnalyticsSummary }) {
  const items: [string, number][] = [
    ['Followers', s.totals.followers],
    ['All-time plays', s.totals.allTimePlays],
    ['Published albums', s.totals.publishedAlbums],
  ];
  return (
    <Card role="region" aria-label="Totals">
      <CardContent className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4">
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          {items.map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-xl font-bold tabular-nums">{formatCount(value)}</dd>
            </div>
          ))}
        </dl>
        <StorageMeter
          used={s.storage.usedBytes}
          quota={s.storage.quotaBytes}
          pct={s.storage.usedPct}
        />
      </CardContent>
    </Card>
  );
}

function StatusBreakdown({ counts }: { counts: Record<ReleaseStatus, number> }) {
  const titleId = useId();
  return (
    <Card role="region" aria-labelledby={titleId}>
      <CardHeader>
        <CardTitle>
          <h3 id={titleId}>Releases by status</h3>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col">
          {(Object.keys(STATUS_LABEL) as ReleaseStatus[]).map((st) => (
            <li key={st}>
              <Link
                to={`/studio/albums?status=${st}`}
                className={cn(LIST_ROW, 'flex justify-between')}
              >
                {STATUS_LABEL[st]}
                <span className="tabular-nums text-muted-foreground">{counts[st] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

const ALERT_LOOK: Record<Alert['type'], { title: string; Icon: typeof AlertTriangle }> = {
  STORAGE: { title: 'Storage almost full', Icon: HardDrive },
  PLAY_DROP: { title: 'Plays dropped', Icon: TrendingDown },
  REJECTED: { title: 'Release rejected', Icon: XCircle },
};

/** Alerts as callouts: what happened, how serious, and where to act. */
function Alerts({ alerts }: { alerts: Alert[] }) {
  return (
    <section aria-labelledby="alerts-title">
      <h2 id="alerts-title" className="sr-only">
        Alerts
      </h2>
      <AnimatedList className="grid gap-3 @xl/main:grid-cols-2 @5xl/main:grid-cols-3">
        {alerts.map((a, i) => {
          const { title, Icon } = ALERT_LOOK[a.type];
          const critical = a.severity === 'critical';
          return (
            <AnimatedItem key={`${a.type}-${a.trackId ?? a.albumId ?? i}`}>
              <Callout variant={critical ? 'destructive' : 'warning'} className="h-full p-4">
                <Icon aria-hidden />
                <AlertTitle className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{title}</h3>
                  <Badge variant={critical ? 'destructive' : 'outline'}>
                    {critical ? 'Critical' : 'Warning'}
                  </Badge>
                </AlertTitle>
                <AlertDescription className="flex flex-col items-start gap-1 text-muted-foreground">
                  {a.message}
                  {a.albumId && (
                    <Link
                      to={`/studio/albums/${a.albumId}`}
                      className="text-foreground underline underline-offset-4 hover:text-primary"
                    >
                      Open release
                    </Link>
                  )}
                </AlertDescription>
              </Callout>
            </AnimatedItem>
          );
        })}
      </AnimatedList>
    </section>
  );
}
