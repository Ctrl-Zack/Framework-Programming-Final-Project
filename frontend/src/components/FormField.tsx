import { useId, type ComponentProps, type ReactNode } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';

/** What a control needs to be tied to its label and messages. */
export type ControlProps = {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
};

type FieldProps = {
  label: string;
  /** Validation message under the control. */
  error?: string;
  hint?: string;
  className?: string;
};

/**
 * shadcn's Field for one form control (SHADCN_PLAN 6): label, the control, then the error or the
 * hint, wired by id so screen readers read them with the control. `children` gets those props.
 */
export function FormField({
  label,
  error,
  hint,
  className,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {error ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      ) : (
        hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>
      )}
    </Field>
  );
}

/** A labelled input; takes React Hook Form's `register(...)` props. */
export function TextField({
  label,
  error,
  hint,
  className,
  ...input
}: FieldProps & Omit<ComponentProps<'input'>, 'id'>) {
  return (
    <FormField label={label} error={error} hint={hint} className={className}>
      {(control) => <Input {...input} {...control} />}
    </FormField>
  );
}

/** A labelled multi-line field; takes React Hook Form's `register(...)` props. */
export function TextareaField({
  label,
  error,
  hint,
  className,
  ...textarea
}: FieldProps & Omit<ComponentProps<'textarea'>, 'id'>) {
  return (
    <FormField label={label} error={error} hint={hint} className={className}>
      {(control) => <Textarea {...textarea} {...control} />}
    </FormField>
  );
}

/** A labelled select of `<option>`s; takes React Hook Form's `register(...)` props. */
export function SelectField({
  label,
  error,
  hint,
  className,
  children,
  ...select
}: FieldProps & Omit<ComponentProps<'select'>, 'id' | 'size'>) {
  return (
    <FormField label={label} error={error} hint={hint} className={className}>
      {(control) => (
        <NativeSelect {...select} {...control} className="w-full">
          {children}
        </NativeSelect>
      )}
    </FormField>
  );
}
