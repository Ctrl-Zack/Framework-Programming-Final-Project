import { useId, type InputHTMLAttributes, type Ref } from 'react';
import { cn } from '@/lib/utils';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  /** Validation message under the field. */
  error?: string;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
};

/** A labelled input that works with React Hook Form's `register(...)` props. */
export function TextField({ label, error, hint, className, ref, ...rest }: Props) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        {...rest}
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          // A dark well in the glass: the darkest surface, so typed text has the most contrast.
          'min-h-11 rounded-xl border bg-ink/70 px-3 py-2 text-paper placeholder:text-muted-foreground',
          error ? 'border-danger' : 'border-paper/12',
        )}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
