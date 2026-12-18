import { useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import { Mesh } from 'three';

export const CASSETTE_MODEL = '/models/cassette.glb';
/** Self-hosted Draco decoder (copied from three/examples), never a CDN (FRONTEND_PLAN 4.3). */
export const DRACO_PATH = '/draco/';

// The naming contract of FRONTEND_PLAN 4.1: code relies on these nodes.
const NODE_NAMES = [
  'Shell',
  'Window',
  'Label',
  'ReelL',
  'ReelR',
  'TapeL',
  'TapeR',
  'Screws',
] as const;
export type CassetteNodes = Record<(typeof NODE_NAMES)[number], Mesh>;

/** The meshes of cassette.glb by name. A missing node is an error (the boundary then shows 2D). */
export function useCassetteNodes(): CassetteNodes {
  const { nodes } = useGLTF(CASSETTE_MODEL, DRACO_PATH);
  return useMemo(() => {
    const meshes: Partial<CassetteNodes> = {};
    for (const name of NODE_NAMES) {
      const node = nodes[name];
      if (!(node instanceof Mesh)) throw new Error(`cassette.glb has no mesh named ${name}`);
      meshes[name] = node;
    }
    return meshes as CassetteNodes;
  }, [nodes]);
}

// Start downloading as soon as the 3D code loads.
useGLTF.preload(CASSETTE_MODEL, DRACO_PATH);
