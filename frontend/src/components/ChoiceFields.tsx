import { useId, type ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { FieldError, FieldLegend, FieldSet } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

type Choice<T extends string> = { value: T; label: ReactNode; disabled?: boolean };

type RadioProps<T extends string> = {
  legend: string;
  options: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  error?: string;
};

export function RadioChoices<T extends string>({
  legend,
  options,
  value,
  onChange,
  error,
}: RadioProps<T>) {
  const id = useId();
  const legendId = `${id}-legend`;
  return (
    <FieldSet>
      <FieldLegend id={legendId} variant="label">
        {legend}
      </FieldLegend>
      <RadioGroup
        aria-labelledby={legendId}
        value={value}
        onValueChange={(next) => onChange(next as T)}
      >
        {options.map((o) => (
          <div key={o.value} className="flex items-center gap-2">
            <RadioGroupItem value={o.value} id={`${id}-${o.value}`} disabled={o.disabled} />
            <Label htmlFor={`${id}-${o.value}`} className="font-normal">
              {o.label}
            </Label>
          </div>
        ))}
      </RadioGroup>
      {error && <FieldError>{error}</FieldError>}
    </FieldSet>
  );
}

type CheckboxProps = {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

export function CheckboxField({ label, checked, onChange, disabled }: CheckboxProps) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(next) => onChange(next === true)}
        disabled={disabled}
      />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}
