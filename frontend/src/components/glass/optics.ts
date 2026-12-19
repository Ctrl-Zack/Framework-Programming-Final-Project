import type { GlassOptics } from '@/vendor/liquidglass/components.js';

/**
 * Ritmo's glass, in one place (ADR-075). Every surface is lit from the top (-90 degrees), so the
 * bright rim is always the upper edge, like the frosted panels' top highlight.
 */
const LIGHT = { lightAngle: -90 };

/** Buttons: a clear bend at the rim, a thin highlight, a little colour fringe. */
export const BUTTON_OPTICS: GlassOptics = {
  ...LIGHT,
  refraction: 14,
  bezel: 0.8,
  curvature: 3,
  chroma: 0.08,
  specular: 0.55,
  specularWidth: 1.5,
};

/** The sliding pill of a segmented control: a thin rim, so the label under it stays legible. */
export const SEGMENT_OPTICS: GlassOptics = {
  ...LIGHT,
  refraction: 5,
  bezel: 0.35,
  curvature: 4,
  chroma: 0,
  specular: 0.6,
  specularWidth: 1.5,
};

/** Switch and slider thumbs: a strong dome, so the track under the thumb visibly bends. */
export const THUMB_OPTICS: GlassOptics = {
  ...LIGHT,
  refraction: 10,
  bezel: 0.9,
  curvature: 3,
  chroma: 0,
  specular: 0.7,
  specularWidth: 1.5,
};

/** Dialogs and other panels: a wide, soft rim and a little frost, so text on them stays calm. */
export const PANEL_OPTICS: GlassOptics = {
  ...LIGHT,
  refraction: 20,
  bezel: 0.3,
  curvature: 4,
  chroma: 0.06,
  blur: 2,
  specular: 0.5,
  specularWidth: 2,
};

/** Turns optics into the attribute names the lg-* elements read (light-angle, specular-width). */
export function opticsAttributes(optics: GlassOptics): Record<string, string> {
  const names: Record<keyof GlassOptics, string> = {
    refraction: 'refraction',
    bezel: 'bezel',
    curvature: 'curvature',
    ior: 'ior',
    chroma: 'chroma',
    blur: 'blur',
    specular: 'specular',
    specularWidth: 'specular-width',
    lightAngle: 'light-angle',
  };
  return Object.fromEntries(
    Object.entries(optics).map(([key, value]) => [names[key as keyof GlassOptics], String(value)]),
  );
}
