import type { ButtonHTMLAttributes } from 'react';
import { GlassButton } from '@/components/glass/GlassButton';
import type { Tone } from '@/components/glass/useGlassControl';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** primary: the main action; ghost: the others; danger: destructive actions. */
  variant?: 'primary' | 'ghost' | 'danger';
  /** Disables the button and shows a busy label while a request runs. */
  loading?: boolean;
};

// Every labelled button is the same liquid glass, told apart by tint (ADR-081).
const TONE: Record<NonNullable<Props['variant']>, Tone> = {
  primary: 'primary',
  ghost: 'clear',
  danger: 'danger',
};

export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  children,
  ...rest
}: Props) {
  return (
    <GlassButton
      {...rest}
      tone={TONE[variant]}
      // The native default, as before: a Button in a form submits it unless told otherwise.
      type={rest.type ?? 'submit'}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? 'Please wait…' : children}
    </GlassButton>
  );
}
