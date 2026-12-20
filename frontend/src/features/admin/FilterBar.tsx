import type { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/button';

type Props = {
  /** The form's accessible name ("Queue filters"). */
  label: string;
  /** Reads the fields with FormData and writes them to the URL. */
  onSubmit: (data: FormData) => void;
  onClear: () => void;
  /** The fields: TextField and SelectField with `name` and `defaultValue` (uncontrolled). */
  children: ReactNode;
};

/**
 * The filter form above an admin list: fields in a row that wraps, then Filter and Clear. The
 * caller gives it a `key` from the URL, so the fields reset when the URL changes.
 */
export function FilterBar({ label, onSubmit, onClear, children }: Props) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit(new FormData(e.currentTarget));
  };
  return (
    <form onSubmit={submit} aria-label={label} className="flex flex-wrap items-end gap-3">
      {children}
      <div className="flex gap-2">
        <Button type="submit">Filter</Button>
        <Button type="button" variant="ghost" onClick={onClear}>
          Clear
        </Button>
      </div>
    </form>
  );
}
