import { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts';
import type { DayValue, TopTrack } from '@/api/types';
import { cn } from '@/lib/utils';
import { formatCount } from '@/lib/format';
import { segmentColor } from './vuSegments';

// "Deck display" theme (ADR-071): a dark hi-fi display with VU segments. The trace is cyan, a
// cold lit display on dark glass (FRONTEND_ITERATIVE 4.6); the VU lamps keep green, amber, red.
// Theme colours from index.css (SVG attributes cannot read Tailwind classes).
const TRACE = '#62d0e6';
const DISPLAY = '#0b0d11';
const GRID = '#2a2f3a';
const MUTED = '#9aa3b2';

const tick = { fill: MUTED, fontSize: 12, fontVariantNumeric: 'tabular-nums' };
const axis = { stroke: GRID, tick, tickLine: false };
const tooltip = {
  contentStyle: { background: DISPLAY, border: `1px solid ${GRID}`, borderRadius: 12 },
  labelStyle: { color: MUTED },
  itemStyle: { color: TRACE },
} as const;
/** "2026-12-17" -> "17 Dec" for axis ticks. */
const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/**
 * A chart on a display panel, with its numbers as a table under "Show data": the chart is for
 * the eye, the table for screen readers and anyone who wants exact values.
 */
function ChartFigure({
  title,
  rows,
  tall = false,
  children,
}: {
  title: string;
  rows: [string, number][];
  /** Room for one label per row (top tracks). */
  tall?: boolean;
  children: React.ReactNode;
}) {
  return (
    <figure className="rounded-lg bg-secondary/50 flex flex-col gap-2  p-3">
      <figcaption className="flex items-center gap-2 px-1 text-sm font-semibold">
        {/* A small lit lamp, like a deck's display. */}
        <span aria-hidden className="size-2 rounded-full bg-[#62d0e6] shadow-[0_0_6px_#62d0e6]" />
        {title}
      </figcaption>
      <div
        className={cn(
          'chart-display rounded-xl p-2 shadow-[inset_0_0_24px_rgba(0,0,0,0.7)]',
          tall ? 'h-80' : 'h-56',
        )}
        style={{ background: DISPLAY }}
        aria-hidden
      >
        {children}
      </div>
      <details className="px-1 text-sm text-muted-foreground">
        <summary className="cursor-pointer">Show data</summary>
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
    </figure>
  );
}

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
  return (
    <ChartFigure title={title} rows={data.map((d) => [d.date, d.value])}>
      <ResponsiveContainer width="100%" height="100%">
        {/* Hidden from assistive tech (the "Show data" table is the accessible version), so it
            must not take keyboard focus either. */}
        <AreaChart
          data={data}
          margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
          accessibilityLayer={false}
        >
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={TRACE} stopOpacity={0.35} />
              <stop offset="100%" stopColor={TRACE} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} strokeDasharray="1 5" />
          <XAxis dataKey="date" tickFormatter={shortDay} minTickGap={24} {...axis} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...tooltip} labelFormatter={(d) => shortDay(String(d))} />
          <Area
            type="monotone"
            dataKey="value"
            name={name}
            stroke={TRACE}
            strokeWidth={2}
            fill={`url(#${fill})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

type TopRow = { title: string; plays: number };

const SEGMENT = 5; // px, one lamp of the VU bar
const GAP = 2;

/**
 * A bar drawn as a row of VU lamps. The axis runs from 0 to the most played track, so a lamp's
 * share of the scale is its end point over the full bar length that the top track would reach.
 */
function VuBar({ x, y, width, height, payload, max }: BarShapeProps & { max: number }) {
  const row = payload as TopRow;
  if (!width || width <= 0 || !row) return null;
  const count = Math.max(1, Math.floor(width / (SEGMENT + GAP)));
  const full = width * (max / row.plays); // the bar length of the top track
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const start = x + i * (SEGMENT + GAP);
        return (
          <rect
            key={i}
            x={start}
            y={y}
            width={SEGMENT}
            height={height}
            rx={1}
            fill={segmentColor((start + SEGMENT - x) / full)}
          />
        );
      })}
    </g>
  );
}

export function TopTracksChart({ data }: { data: TopTrack[] }) {
  const rows: TopRow[] = data.map((t) => ({ title: t.track.title, plays: t.plays }));
  const max = Math.max(1, ...rows.map((r) => r.plays));
  return (
    <ChartFigure title="Top tracks" rows={rows.map((r) => [r.title, r.plays])} tall>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 0, right: 8, bottom: 0, left: 8 }}
          accessibilityLayer={false}
        >
          <CartesianGrid stroke={GRID} strokeDasharray="1 5" horizontal={false} />
          <XAxis type="number" domain={[0, max]} allowDecimals={false} {...axis} />
          {/* interval 0: every track gets its name, none is skipped to save room. */}
          <YAxis type="category" dataKey="title" width={120} interval={0} {...axis} />
          <Tooltip {...tooltip} cursor={{ fill: GRID, opacity: 0.4 }} />
          <Bar
            dataKey="plays"
            name="Plays"
            barSize={12}
            shape={(props: BarShapeProps) => <VuBar {...props} max={max} />}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
