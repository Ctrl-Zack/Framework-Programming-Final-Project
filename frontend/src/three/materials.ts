import {
  Color,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Material,
  type Texture,
} from 'three';
import type { CassetteStyle } from '@/api/types';

/** The shell's look for each cassette style (FRONTEND_PLAN 3). */
export function shellMaterial(color: string, style: CassetteStyle): Material {
  switch (style) {
    case 'CHROME': // glossy: the environment's light strips show as a streak
      return new MeshPhysicalMaterial({
        color,
        metalness: 0.6,
        roughness: 0.15,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      });
    case 'METAL': // dark smoked shell
      return new MeshStandardMaterial({
        color: new Color(color).lerp(new Color('#000000'), 0.6),
        metalness: 0.7,
        roughness: 0.35,
      });
    case 'CLEAR': // see-through (opacity, not real glass, to stay cheap)
      return new MeshStandardMaterial({
        color,
        transparent: true,
        opacity: 0.35,
        roughness: 0.15,
        depthWrite: false,
      });
    default: // CLASSIC: matte plastic
      return new MeshStandardMaterial({ color, roughness: 0.7 });
  }
}

/** The paper label with the drawn texture; METAL gets a slightly metallic sheen. */
export function labelMaterial(texture: Texture, style: CassetteStyle): Material {
  const metal = style === 'METAL';
  return new MeshStandardMaterial({
    map: texture,
    roughness: metal ? 0.45 : 0.9,
    metalness: metal ? 0.3 : 0,
  });
}
