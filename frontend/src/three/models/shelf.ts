import { useGLTF } from '@react-three/drei';
import { SHELF_SLOTS } from '@/lib/shelfLayout';
import { DRACO_PATH, useModelNodes } from './useModelNodes';

export const SHELF_MODEL = '/models/shelf.glb';

/** `SlotAnchor_00` ... `SlotAnchor_11`: 00-05 the top row, 06-11 the bottom row, left to right. */
export const SLOT_ANCHORS = Array.from(
  { length: SHELF_SLOTS },
  (_, i) => `SlotAnchor_${String(i).padStart(2, '0')}`,
);

const MESHES = ['Shelf'] as const;

/** The nodes of shelf.glb by name (FRONTEND_PLAN 4.1). */
export const useShelfNodes = () => useModelNodes(SHELF_MODEL, MESHES, SLOT_ANCHORS);

useGLTF.preload(SHELF_MODEL, DRACO_PATH);
