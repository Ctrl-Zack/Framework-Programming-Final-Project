import { useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import { Mesh, type Object3D } from 'three';

/** Self-hosted Draco decoder (copied from three/examples), never a CDN (FRONTEND_PLAN 4.3). */
export const DRACO_PATH = '/draco/';

/**
 * The named nodes of a model (the naming contract of FRONTEND_PLAN 4.1): `meshes` must be meshes,
 * `empties` any node (anchors, pivots). A missing node is an error, so the error boundary shows
 * the 2D version instead of a broken model.
 */
export function useModelNodes<M extends string, E extends string = never>(
  url: string,
  meshes: readonly M[],
  empties: readonly E[] = [],
): Record<M, Mesh> & Record<E, Object3D> {
  const { nodes } = useGLTF(url, DRACO_PATH);
  return useMemo(() => {
    const found: Record<string, Object3D> = {};
    for (const name of meshes) {
      const node = nodes[name];
      if (!(node instanceof Mesh)) throw new Error(`${url} has no mesh named ${name}`);
      found[name] = node;
    }
    for (const name of empties) {
      const node = nodes[name];
      if (!node) throw new Error(`${url} has no node named ${name}`);
      found[name] = node;
    }
    return found as Record<M, Mesh> & Record<E, Object3D>;
  }, [nodes, url, meshes, empties]);
}
