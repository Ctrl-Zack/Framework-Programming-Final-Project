import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Card, CardContent } from '@/components/ui/card';
import { formatCount } from '@/lib/format';

type Props = {
  label: string;
  value: number;
  children?: ReactNode;
  to?: string;
};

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
  return (
    <Link
      to={to}
      className="group/stat rounded-xl transition-transform motion-safe:active:scale-[0.98]"
    >
      {card}
    </Link>
  );
}
