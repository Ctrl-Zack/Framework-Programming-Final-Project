import { motion } from 'motion/react';
import { useId } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { spring } from '@/lib/motion';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function ChipGroup<T extends string>({ label, options, value, onChange }: Props<T>) {
  const pillId = useId();
  return (
    <ToggleGroup
      type="single"
      value={value}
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
