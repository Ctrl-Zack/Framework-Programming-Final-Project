// Theme colours from index.css (SVG attributes cannot read Tailwind classes).
export const AMBER = '#f2b33d';
const OK = '#6bbf59';
const DANGER = '#e5484d';

/**
 * A VU lamp's colour by how far along the scale it sits (0-1): green, amber above 70%, red above
 * 90%, like the meters on a tape deck (ADR-071).
 */
export function segmentColor(share: number): string {
  if (share > 0.9) return DANGER;
  if (share > 0.7) return AMBER;
  return OK;
}
