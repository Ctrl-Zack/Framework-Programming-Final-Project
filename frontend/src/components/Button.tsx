import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost';
  /** Disables the button and shows a busy label while a request runs. */
  loading?: boolean;
};

export function Button({
  variant = 'primary',
  loading = false,
  className,
  children,
  disabled,
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60',
        variant === 'primary' && 'bg-accent text-ink hover:brightness-110',
        variant === 'ghost' && 'border border-shelf-line text-paper hover:bg-shelf',
        className,
      )}
    >
      {loading ? 'Please wait…' : children}
    </button>
  );
}
