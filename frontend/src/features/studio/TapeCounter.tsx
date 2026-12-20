import { cn } from '@/lib/utils';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

type Props = {
  /** 0-999; shown as three digits, like a tape deck's counter. */
  value: number;
  label: string;
  /** What a screen reader hears, e.g. "42% used, 120 MB of 500 MB". */
  valueText: string;
  tone?: 'normal' | 'warn' | 'danger';
};

/**
 * A mechanical three-digit tape counter (ADR-071). Each digit is a strip of 0-9 that slides
 * into place, so a changed value rolls like the real thing (not with reduced motion).
 * It is a meter for assistive technology; the digits themselves are decoration.
 */
export function TapeCounter({ value, label, valueText, tone = 'normal' }: Props) {
  const shown = Math.min(999, Math.max(0, Math.round(value)));
  const digits = String(shown).padStart(3, '0').split('').map(Number);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-valuetext={valueText}
      className={cn(
        'inline-flex gap-1 rounded-md bg-black p-1.5 ring-2',
        tone === 'normal' && 'ring-border',
        tone === 'warn' && 'ring-warning',
        tone === 'danger' && 'ring-destructive',
      )}
    >
      {digits.map((digit, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="relative h-[1.4em] w-[0.9em] overflow-hidden rounded-sm bg-[#14171d] text-3xl font-bold tabular-nums leading-[1.4em] text-foreground shadow-[inset_0_6px_6px_rgba(0,0,0,0.8),inset_0_-6px_6px_rgba(0,0,0,0.8)]"
        >
          <span
            className="absolute inset-x-0 top-0 flex flex-col items-center transition-transform duration-700 ease-out motion-reduce:transition-none"
            style={{ transform: `translateY(${-digit * 1.4}em)` }}
          >
            {DIGITS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}
