import type { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/button';

type Props = {
  label: string;
  onSubmit: (data: FormData) => void;
  onClear: () => void;
  children: ReactNode;
};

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
