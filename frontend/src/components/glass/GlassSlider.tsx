import { useEffect, useRef } from 'react';
import type { LgSlider } from '@/vendor/liquidglass/components.js';
import { opticsAttributes, THUMB_OPTICS } from './optics';

type Props = {
  /** Accessible name, e.g. "Volume". */
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  /** Called while dragging and on every arrow key. */
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
};

/**
 * A range slider with a liquid glass thumb (<lg-slider>, ADR-075). Inside is a native
 * <input type="range">, so arrow keys, Home and End work and screen readers read the value.
 * min, max and step are read once, when the element is built.
 */
export function GlassSlider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  disabled = false,
  className,
}: Props) {
  const ref = useRef<LgSlider>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => void (onChangeRef.current = onChange));

  // The native range input fires 'input' while it moves; the event bubbles out of the element.
  useEffect(() => {
    const element = ref.current!;
    const listener = () => onChangeRef.current(element.value);
    element.addEventListener('input', listener);
    return () => element.removeEventListener('input', listener);
  }, []);

  // Controlled: a value from outside (or a refused one) moves the native input and the thumb.
  useEffect(() => {
    const element = ref.current!;
    if (element.value !== value) element.setAttribute('value', String(value));
    element.toggleAttribute('disabled', disabled);
  });

  return (
    <lg-slider
      ref={ref}
      // Read once, when the element is built: the first position, without a slide.
      value={value}
      label={label}
      min={String(min)}
      max={String(max)}
      step={String(step)}
      className={className}
      // The library's own CSS gives every slider a fixed 240 px width, injected at run time and
      // unlayered, so it beats our utility classes. Inline style wins: the slider fills its
      // wrapper, and the wrapper decides the width (the volume control's is 7rem).
      style={{ display: 'block', width: '100%' }}
      {...opticsAttributes(THUMB_OPTICS)}
    />
  );
}
