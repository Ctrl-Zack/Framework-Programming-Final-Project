import { motion } from 'motion/react';
import { useId } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { spring } from '@/lib/motion';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  /** Names the group for screen readers ("Show", "Status"). */
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * A row of round chips where exactly one is on (SHADCN_PLAN 6): Your library's Mixtapes / Albums /
 * Artists, filters. shadcn's ToggleGroup gives radio semantics and arrow-key movement; the light
 * pill behind the chosen chip slides to the new one (motion layoutId).
 */
export function ChipGroup<T extends string>({ label, options, value, onChange }: Props<T>) {
  const pillId = useId(); // one sliding pill per group, so two groups never share it
  return (
    <ToggleGroup
      type="single"
      value={value}
      // Clicking the chosen chip again would clear the value: one chip always stays on.
      onValueChange={(next) => next && onChange(next as T)}
      aria-label={label}
      spacing={1}
      className="flex-wrap"
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="relative h-8 rounded-full bg-secondary px-3 transition-colors hover:bg-accent data-[state=on]:bg-secondary data-[state=on]:text-background"
        >
          {option.value === value && (
            <motion.span
              layoutId={pillId}
              transition={spring}
              className="absolute inset-0 rounded-full bg-foreground"
            />
          )}
          <span className="relative">{option.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
