import {
  CanvasTexture,
  Color,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  type MeshPhysicalMaterialParameters,
  type Material,
  type Texture,
} from 'three';
import type { CassetteStyle } from '@/api/types';

/**
 * Physical materials (FRONTEND_ITERATIVE 5.4). The model files keep the base colour, roughness
 * and metalness; what glTF cannot store simply (clearcoat, sheen, anisotropy, transmission) is
 * added here when the materials are made.
 */

const PLASTIC_IOR = 1.49; // acrylic and polystyrene

let grain: Texture | null = null;
/**
 * A faint moulded-plastic grain: 256 px of grey noise used as a bump map, made once in the
 * browser (no image file). Too fine to see as a pattern; it only breaks up the reflections.
 */
function plasticGrain(): Texture {
  if (grain) return grain;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(size, size);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = 110 + Math.random() * 36;
    pixels.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  grain = new CanvasTexture(canvas);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  grain.repeat.set(3, 3);
  return grain;
}

/**
 * The shell's look for each cassette style (FRONTEND_PLAN 3). `glass`: real transmission for
 * CLEAR shells (single large tapes on a capable GPU); otherwise the cheaper see-through version.
 */
export function shellMaterial(color: string, style: CassetteStyle, glass = false): Material {
  switch (style) {
    case 'CHROME': // polished metal in the tape's colour: the environment's strip shows as a streak
      return new MeshPhysicalMaterial({
        color,
        metalness: 1,
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      });
    case 'METAL': // dark smoked metal, brushed: the highlight stretches along the brush lines
      return new MeshPhysicalMaterial({
        color: new Color(color).lerp(new Color('#000000'), 0.6),
        metalness: 0.8,
        roughness: 0.3,
      });
    case 'CLEAR':
      return glass
        ? new MeshPhysicalMaterial({
            color: '#ffffff',
            transmission: 1, // light passes through: the reels and packs show, bent by the shell
            // Where nothing 3D is behind, the sample is see-through: blend with the page there.
            transparent: true,
            thickness: 0.4,
            roughness: 0.08,
            ior: PLASTIC_IOR,
            attenuationColor: new Color(color), // tinted by the tape colour, deeper where thicker
            attenuationDistance: 1.2,
          })
        : new MeshStandardMaterial({
            color,
            transparent: true,
            opacity: 0.35,
            roughness: 0.15,
            depthWrite: false,
          });
    default: // CLASSIC: moulded plastic with a light sheen
      return new MeshPhysicalMaterial({
        color,
        roughness: 0.55,
        clearcoat: 0.2,
        clearcoatRoughness: 0.4,
        ior: PLASTIC_IOR,
        bumpMap: plasticGrain(),
        bumpScale: 0.6,
      });
  }
}

/** The paper label with the drawn texture: matte paper fibre; METAL keeps a slight metal sheen. */
export function labelMaterial(texture: Texture, style: CassetteStyle): Material {
  const metal = style === 'METAL';
  return new MeshPhysicalMaterial({
    map: texture,
    roughness: metal ? 0.45 : 0.85,
    metalness: metal ? 0.3 : 0,
    sheen: metal ? 0 : 0.3,
    sheenRoughness: 0.8,
  });
}

/** The window over the reels: clear glass on large tapes, the model's tinted plastic otherwise. */
export function windowMaterial(fromModel: Material, glass: boolean): Material {
  if (!glass) return fromModel;
  return new MeshPhysicalMaterial({
    color: '#ffffff',
    transmission: 1,
    transparent: true, // see the shell's cut-out and the page through it, not a white fill
    thickness: 0.1,
    roughness: 0.05,
    ior: PLASTIC_IOR,
  });
}

/**
 * A model's material as a physical one with extra settings, for the deck (brushed body,
 * glass-covered VU faces). Colour, maps, roughness and metalness carry over.
 */
export function upgrade(fromModel: Material, extra: MeshPhysicalMaterialParameters): Material {
  const base = fromModel as MeshStandardMaterial;
  const physical = new MeshPhysicalMaterial({
    color: base.color,
    map: base.map,
    roughness: base.roughness,
    metalness: base.metalness,
    emissive: base.emissive,
    emissiveIntensity: base.emissiveIntensity,
  });
  physical.setValues(extra);
  return physical;
}
