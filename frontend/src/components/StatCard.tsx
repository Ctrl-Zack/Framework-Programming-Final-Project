import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Card, CardContent } from '@/components/ui/card';
import { formatCount } from '@/lib/format';

type Props = {
  label: string;
  value: number;
  /** A line under the number, for example the change against the period before. */
  children?: ReactNode;
  /** Makes the whole card a link to where the number can be worked on. */
  to?: string;
};

/**
 * One key figure as a small card (SHADCN_PLAN 6): a label, the number, an optional line under it.
 * Used by the studio dashboard and the admin overview.
 */
export function StatCard({ label, value, children, to }: Props) {
  const card = (
    <Card size="sm" className={to ? 'h-full transition-colors group-hover/stat:bg-accent/60' : ''}>
      <CardContent className="flex flex-col gap-1">
        <p className="text-muted-foreground">{label}</p>
        <p className="text-3xl font-bold tracking-tight tabular-nums">{formatCount(value)}</p>
        {children}
      </CardContent>
    </Card>
  );
  if (!to) return card;
  // The link wraps the card, so its name is the label and the number ("Open reports 3").
  return (
    <Link to={to} className="group/stat rounded-xl active:scale-[0.98] transition-transform">
      {card}
    </Link>
  );
}
