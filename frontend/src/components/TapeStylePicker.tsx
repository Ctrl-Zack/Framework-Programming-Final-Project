import { useId } from 'react';
import type { CassetteStyle } from '@/api/types';
import { cn } from '@/lib/utils';

const STYLES: { value: CassetteStyle; name: string; hint: string }[] = [
  { value: 'CLASSIC', name: 'Classic', hint: 'Matte shell' },
  { value: 'CHROME', name: 'Chrome', hint: 'Glossy streak' },
  { value: 'METAL', name: 'Metal', hint: 'Dark, metallic' },
  { value: 'CLEAR', name: 'Clear', hint: 'See-through shell' },
];

type Props = {
  label: string;
  value: CassetteStyle;
  onChange: (style: CassetteStyle) => void;
};

/** The four cassette styles as radio cards (ADR-071); arrow keys move between them. */
export function TapeStylePicker({ label, value, onChange }: Props) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="mb-1 font-medium">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {STYLES.map((s) => (
          <label
            key={s.value}
            className={cn(
              'flex cursor-pointer flex-col rounded-xl border border-paper/12 px-3 py-2',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
              s.value === value ? 'border-paper bg-paper/8' : 'hover:border-paper/30',
            )}
          >
            <input
              type="radio"
              name={name}
              value={s.value}
              checked={s.value === value}
              onChange={() => onChange(s.value)}
              className="sr-only"
            />
            <span className="font-semibold">{s.name}</span>
            <span className="text-xs text-muted-foreground">{s.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
