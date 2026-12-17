import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DayValue, TopTrack } from '@/api/types';
import { formatCount } from '@/lib/format';

// Theme colours from index.css (SVG attributes cannot read Tailwind classes).
const INK = '#15120e';
const LINE = '#3a3128';
const MUTED = '#a99f8e';
const ACCENT = '#e4572e';

const axis = { stroke: MUTED, fontSize: 12, tickLine: false };
const tooltip = {
  contentStyle: { background: INK, border: `1px solid ${LINE}`, borderRadius: 8 },
  labelStyle: { color: MUTED },
};
/** "2026-12-17" -> "17 Dec" for axis ticks. */
const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/**
 * A chart with its numbers as a table under "Show data": the chart is for the eye, the table for
 * screen readers and anyone who wants exact values.
 */
function ChartFigure({
  title,
  rows,
  children,
}: {
  title: string;
  rows: [string, number][];
  children: React.ReactNode;
}) {
  return (
    <figure className="flex flex-col gap-2 rounded-lg border border-shelf-line p-4">
      <figcaption className="font-display text-lg uppercase">{title}</figcaption>
      <div className="h-56" aria-hidden>
        {children}
      </div>
      <details className="text-sm text-muted">
        <summary className="cursor-pointer">Show data</summary>
        <table className="mt-2 w-full">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-t border-shelf-line">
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
  return (
    <ChartFigure title={title} rows={data.map((d) => [d.date, d.value])}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={LINE} vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDay} minTickGap={24} {...axis} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...tooltip} labelFormatter={(d) => shortDay(String(d))} />
          <Line
            type="monotone"
            dataKey="value"
            name={name}
            stroke={ACCENT}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

export function TopTracksChart({ data }: { data: TopTrack[] }) {
  const rows = data.map((t) => ({ title: t.track.title, plays: t.plays }));
  return (
    <ChartFigure title="Top tracks" rows={rows.map((r) => [r.title, r.plays])}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 8 }}>
          <XAxis type="number" allowDecimals={false} {...axis} />
          <YAxis type="category" dataKey="title" width={110} {...axis} />
          <Tooltip {...tooltip} cursor={{ fill: LINE }} />
          <Bar
            dataKey="plays"
            name="Plays"
            fill={ACCENT}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
