import { useId, type ReactNode } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import type { DayValue, TopTrack } from '@/api/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { formatCount } from '@/lib/format';
import { cn } from '@/lib/utils';

/** "2026-12-17" -> "17 Dec" for axis ticks. */
const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/**
 * A chart in a card, with its numbers as a table under "Show data": the chart is for the eye
 * (hidden from screen readers), the table for screen readers and anyone who wants exact values.
 */
function ChartCard({
  title,
  rows,
  className,
  children,
}: {
  title: string;
  rows: [string, number][];
  /** The chart's height. */
  className: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Card role="figure" aria-labelledby={titleId} className="gap-3">
      <CardHeader>
        <CardTitle id={titleId}>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div aria-hidden className={cn('w-full', className)}>
          {children}
        </div>
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer transition-colors hover:text-foreground">
            Show data
          </summary>
          <table className="mt-2 w-full">
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="border-t border-border">
                  <th scope="row" className="py-1 text-left font-normal">
                    {label}
                  </th>
                  <td className="text-right tabular-nums">{formatCount(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </CardContent>
    </Card>
  );
}

/**
 * A value per day as a filled line, in the primary colour (`--chart-1`). Recharts draws it in on
 * load and on a new range (its default "auto" animation, off with reduced motion).
 */
export function DayLineChart({
  title,
  data,
  name,
}: {
  title: string;
  data: DayValue[];
  name: string;
}) {
  // SVG ids must be unique on the page and contain no punctuation from useId.
  const fill = `fill-${useId().replace(/\W/g, '')}`;
  const config = { value: { label: name, color: 'var(--chart-1)' } } satisfies ChartConfig;
  return (
    <ChartCard title={title} rows={data.map((d) => [d.date, d.value])} className="h-56">
      <ChartContainer config={config} className="aspect-auto size-full">
        {/* No accessibility layer: the chart is hidden (the table is the accessible version), so
            it must not take keyboard focus either. */}
        <AreaChart
          data={data}
          margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
          accessibilityLayer={false}
        >
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDay}
            minTickGap={24}
            tickLine={false}
            axisLine={false}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
          <ChartTooltip
            content={<ChartTooltipContent labelFormatter={(d) => shortDay(String(d))} />}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--color-value)"
            strokeWidth={2}
            fill={`url(#${fill})`}
          />
        </AreaChart>
      </ChartContainer>
    </ChartCard>
  );
}

/** The most played tracks as horizontal bars, longest first. */
export function TopTracksChart({ data }: { data: TopTrack[] }) {
  const rows = data.map((t) => ({ title: t.track.title, plays: t.plays }));
  const config = { plays: { label: 'Plays', color: 'var(--chart-1)' } } satisfies ChartConfig;
  return (
    <ChartCard title="Top tracks" rows={rows.map((r) => [r.title, r.plays])} className="h-80">
      <ChartContainer config={config} className="aspect-auto size-full">
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 0, right: 8, bottom: 0, left: 8 }}
          accessibilityLayer={false}
        >
          <CartesianGrid horizontal={false} />
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
          {/* interval 0: every track gets its name, none is skipped to save room. */}
          <YAxis
            type="category"
            dataKey="title"
            width={120}
            interval={0}
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
          <Bar dataKey="plays" fill="var(--color-plays)" radius={4} barSize={14} />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}
