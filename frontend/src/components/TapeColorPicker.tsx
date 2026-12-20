import { Pipette } from 'lucide-react';
import { useId } from 'react';
import { cn } from '@/lib/utils';

/** Preset tape colours (ADR-070). The API accepts any #RRGGBB; "Custom" opens the browser picker. */
const TAPE_COLORS = [
  { name: 'Blue', value: '#2E86AB' },
  { name: 'Red', value: '#E4572E' },
  { name: 'Amber', value: '#F3A712' },
  { name: 'Green', value: '#3F8F4A' },
  { name: 'Teal', value: '#1B998B' },
  { name: 'Purple', value: '#6C4AB6' },
  { name: 'Pink', value: '#D65DB1' },
  { name: 'Black', value: '#222222' },
] as const;

type Props = {
  label: string;
  value: string;
  onChange: (color: string) => void;
  error?: string;
};

/**
 * A radio group of colour swatches plus a custom colour. Arrow keys move between the swatches
 * (native radio buttons), so it works by keyboard without extra code.
 */
export function TapeColorPicker({ label, value, onChange, error }: Props) {
  const name = useId();
  const isPreset = TAPE_COLORS.some((c) => c.value.toLowerCase() === value.toLowerCase());
  const swatch = (checked: boolean) =>
    cn(
      'grid size-8 cursor-pointer place-items-center rounded-full border-2 border-foreground/15 transition-transform hover:scale-110 active:scale-95',
      'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
      checked && 'scale-110 border-foreground ring-2 ring-foreground/40',
    );
  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="mb-1 font-medium">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {TAPE_COLORS.map((c) => {
          const checked = c.value.toLowerCase() === value.toLowerCase();
          return (
            <label key={c.value} className={swatch(checked)} style={{ background: c.value }}>
              <input
                type="radio"
                name={name}
                value={c.value}
                checked={checked}
                onChange={() => onChange(c.value)}
                aria-label={c.name}
                className="sr-only"
              />
            </label>
          );
        })}
        <label
          className={cn(swatch(!isPreset), 'relative')}
          style={isPreset ? undefined : { background: value }}
          title="Custom colour"
        >
          {isPreset && <Pipette size={14} aria-hidden="true" />}
          {/* The native picker: its own control, so the colour can be anything. */}
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            aria-label="Custom colour"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      {error && <span className="text-destructive">{error}</span>}
    </fieldset>
  );
}
