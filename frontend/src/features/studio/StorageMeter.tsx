import { Progress } from '@/components/ui/progress';
import { formatMegabytes } from '@/lib/format';
import { cn } from '@/lib/utils';

type Props = { used: number; quota: number; pct: number };

/**
 * Storage used, as a bar and a number; amber from 80%, red from 90%, with the warning in words too.
 * The bar is a meter for assistive technology (a level, not a task's progress), so the shadcn
 * Progress inside is only its picture and stays hidden.
 */
export function StorageMeter({ used, quota, pct }: Props) {
  const tone = pct >= 90 ? 'danger' : pct >= 80 ? 'warn' : 'normal';
  const shown = Math.min(100, Math.max(0, Math.round(pct)));
  const amount = `${formatMegabytes(used)} of ${formatMegabytes(quota)}`;
  return (
    <div className="flex w-full max-w-64 flex-col gap-1.5">
      <p className="flex items-baseline justify-between text-muted-foreground">
        Storage used
        <span className="text-xl font-bold text-foreground tabular-nums">{shown}%</span>
      </p>
      <div
        role="meter"
        aria-label="Storage used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={shown}
        aria-valuetext={`${shown}% used, ${amount}`}
      >
        <Progress
          value={shown}
          aria-hidden
          className={cn(
            'h-2 [&>[data-slot=progress-indicator]]:duration-700 [&>[data-slot=progress-indicator]]:ease-out',
            tone === 'warn' && '[&>[data-slot=progress-indicator]]:bg-warning',
            tone === 'danger' && '[&>[data-slot=progress-indicator]]:bg-destructive',
          )}
        />
      </div>
      <p className="text-muted-foreground">
        {amount}
        {tone === 'danger' && (
          <span className="ml-2 font-semibold text-destructive">Almost full</span>
        )}
        {tone === 'warn' && <span className="ml-2 font-semibold text-warning">Filling up</span>}
      </p>
    </div>
  );
}
