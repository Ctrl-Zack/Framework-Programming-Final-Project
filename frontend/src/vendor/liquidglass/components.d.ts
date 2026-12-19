// Types for the vendored components.js (it ships none). Only what Ritmo uses is declared.

/** The lens shape and optics (liquid-glass.js DEFAULTS). */
export type GlassOptics = {
  /** Maximum bend at the rim, CSS px. */
  refraction?: number;
  /** Curved rim width as a fraction of the lens half-size; 1 = a full dome. */
  bezel?: number;
  /** Rim profile exponent: 2 circular, 4 squircle-like. */
  curvature?: number;
  /** Index of refraction. */
  ior?: number;
  /** Colour fringe, 0 = none. */
  chroma?: number;
  /** Frost, CSS px. */
  blur?: number;
  /** Rim highlight 0..1. */
  specular?: number;
  /** Rim highlight width, CSS px. */
  specularWidth?: number;
  /** Degrees; -90 = light from the top. */
  lightAngle?: number;
};

/** Which renderer the browser gets: Chromium, Safari, Firefox. */
export const engine: 'blink' | 'webkit' | 'gecko' | 'unknown';

/**
 * The glass body behind an element. It prepends one aria-hidden span to `host` (which must be
 * position: relative) and leaves the host's other children alone.
 */
export class Surface {
  constructor(
    host: HTMLElement,
    options?: {
      /** Corner radius in px; Infinity = capsule. */
      radius?: number;
      /** Extra room around the host for the refracted rim, px. */
      bleed?: number;
      optics?: GlassOptics;
      /** Element whose `backdrop` attribute or `data-lg-backdrop` ancestor names the backdrop. */
      owner?: HTMLElement;
    },
  );
  /** The span the constructor prepended to the host; detach() leaves it, so remove it yourself. */
  readonly root: HTMLElement;
  /** How it draws: a refracted copy of a known backdrop, Chromium backdrop-filter, or plain frost. */
  readonly mode: 'copy' | 'backdrop' | 'fallback' | null;
  attach(): void;
  detach(): void;
  /** Grow or shift the glass relative to the host (press squish). */
  setDelta(delta: { x?: number; y?: number; w?: number; h?: number }): void;
  /** Re-measure the host and redraw (after moving it with a transform). */
  update(): void;
}

/** A spring that calls `onUpdate` every frame until it rests; `set` jumps under reduced motion. */
export function createSpring(
  initial: number,
  onUpdate: (value: number, velocity: number) => void,
  options?: { stiffness?: number; damping?: number; mass?: number },
): {
  set(target: number, options?: { immediate?: boolean }): void;
  readonly value: number;
  readonly target: number;
  stop(): void;
};

/** The custom element classes; registered as lg-* when the module loads. */
export class LgSwitch extends HTMLElement {
  checked: boolean;
}
export class LgSlider extends HTMLElement {
  value: number;
}
export class LgSegmented extends HTMLElement {
  value: string;
  /** Re-read the option labels after they change. */
  refresh(): void;
}
