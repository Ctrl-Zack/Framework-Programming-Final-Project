import { useEffect, useRef } from 'react';
import type { LgSwitch } from '@/vendor/liquidglass/components.js';
import { opticsAttributes, THUMB_OPTICS } from './optics';

type Props = {
  /** Visible text and the switch's accessible name. */
  label: string;
  /** Shown under the label, e.g. what the setting changes. */
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

/**
 * An on/off setting with a liquid glass thumb (<lg-switch>, ADR-075). Inside is a native
 * checkbox with role="switch": Space toggles it, screen readers announce "on" / "off".
 *
 * The element moves any children it has into its own wrappers, which React could no longer
 * update, so it gets none: the visible text is ours, next to it, and the same text names the
 * native input through aria-label.
 */
export function GlassSwitch({ label, hint, checked, onChange, disabled = false }: Props) {
  const ref = useRef<LgSwitch>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => void (onChangeRef.current = onChange));

  // The native checkbox inside fires 'change', which bubbles out of the element.
  useEffect(() => {
    const element = ref.current!;
    const listener = () => onChangeRef.current(element.checked);
    element.addEventListener('change', listener);
    return () => element.removeEventListener('change', listener);
  }, []);

  // Controlled: if the parent kept the old value (a save failed), put the native input back.
  // Setting the attribute always reaches the input, even when the attribute is already there.
  useEffect(() => {
    const element = ref.current!;
    if (element.checked !== checked) {
      element.setAttribute('checked', '');
      if (!checked) element.removeAttribute('checked');
    }
    element.toggleAttribute('disabled', disabled);
  });

  return (
    // Capped width: the switch stays near its label on a wide page.
    <div className="flex max-w-xl items-center justify-between gap-4">
      <div className="flex flex-col" aria-hidden="true">
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
      </div>
      {/* React 19 sets `checked` as a property before the element is built, so it starts in the
          right position instead of sliding there. */}
      <lg-switch
        ref={ref}
        checked={checked}
        aria-label={hint ? `${label}. ${hint}` : label}
        {...opticsAttributes(THUMB_OPTICS)}
      />
    </div>
  );
}
