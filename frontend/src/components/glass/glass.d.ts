// JSX types for the liquid glass custom elements Ritmo renders directly (ADR-075).
import type { DetailedHTMLProps, HTMLAttributes, Ref } from 'react';
import type { LgSegmented, LgSlider, LgSwitch } from '@/vendor/liquidglass/components.js';

type CustomElementProps<T> = Omit<DetailedHTMLProps<HTMLAttributes<T>, T>, 'ref'> & {
  ref?: Ref<T>;
  // Optics attributes (refraction, light-angle, ...): strings, read once when the element is built.
  [attribute: string]: unknown;
};

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'lg-segmented': CustomElementProps<LgSegmented>;
      'lg-switch': CustomElementProps<LgSwitch>;
      'lg-slider': CustomElementProps<LgSlider>;
    }
  }
}
