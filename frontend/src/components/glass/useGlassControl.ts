import type { RefObject } from 'react';
import { BUTTON_OPTICS } from './optics';
import { useSurface } from './useSurface';

/** The shape of every glass control with a label: a 44 px capsule (isolate keeps the glass span
 * inside the control; the label sits above it). */
export const GLASS_CONTROL =
  'glass-control relative isolate inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-paper';

/** The three tints of one glass material (ADR-081); the colours are in glass.css. */
export type Tone = 'clear' | 'primary' | 'danger';

/**
 * The liquid glass body of a capsule control (button or link), with 12 px of room around it for
 * the bent rim. The element needs the GLASS_CONTROL classes and `data-tone`.
 */
export function useGlassControl(ref: RefObject<HTMLElement | null>) {
  useSurface(ref, { radius: Infinity, bleed: 12, optics: BUTTON_OPTICS });
}
