import { useEffect, useRef } from 'react';
import type { LgSegmented } from '@/vendor/liquidglass/components.js';
import { opticsAttributes, SEGMENT_OPTICS } from './optics';

export type SegmentOption = { value: string; label: string };

type Props = {
  /** Names the group for screen readers, e.g. "Chart range". */
  label: string;
  options: SegmentOption[];
  value: string;
  onChange: (value: string) => void;
};

/**
 * One choice out of a few, with a glass pill that slides to the chosen option (<lg-segmented>,
 * ADR-075). The element keeps our buttons where React put them and adds its glass after them, so
 * React can render the options. It reads them once, when it is built: a changed option list
 * builds a new element (the `key`).
 */
export function GlassSegmented({ label, options, value, onChange }: Props) {
  const ref = useRef<LgSegmented>(null);
  // Latest handler in a ref, so the listener below is added once.
  const onChangeRef = useRef(onChange);
  useEffect(() => void (onChangeRef.current = onChange));

  useEffect(() => {
    const element = ref.current!;
    const listener = (e: Event) =>
      onChangeRef.current((e as CustomEvent<{ value: string }>).detail.value);
    element.addEventListener('change', listener);
    return () => element.removeEventListener('change', listener);
  }, []);

  // A new value from outside (e.g. the URL) moves the pill without emitting a change.
  useEffect(() => {
    const element = ref.current!;
    if (element.value !== value) element.value = value;
  }, [value]);

  return (
    <lg-segmented
      key={options.map((o) => o.value).join('|')}
      ref={ref}
      aria-label={label}
      // As wide as its options, also in a column that stretches its children.
      className="w-fit"
      {...opticsAttributes(SEGMENT_OPTICS)}
    >
      {options.map((o) => (
        // The first selection comes from aria-checked: React 19 would set a `value` prop as a
        // property, and the element's value setter fails before the element is built.
        <button key={o.value} type="button" value={o.value} aria-checked={o.value === value}>
          {o.label}
        </button>
      ))}
    </lg-segmented>
  );
}
