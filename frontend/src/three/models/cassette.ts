import { useGLTF } from '@react-three/drei';
import { DRACO_PATH, useModelNodes } from './useModelNodes';

export const CASSETTE_MODEL = '/models/cassette.glb';

// The naming contract of FRONTEND_PLAN 4.1: code relies on these nodes.
const MESHES = ['Shell', 'Window', 'Label', 'ReelL', 'ReelR', 'TapeL', 'TapeR', 'Screws'] as const;

/** The meshes of cassette.glb by name. */
export const useCassetteNodes = () => useModelNodes(CASSETTE_MODEL, MESHES);

// Start downloading as soon as the 3D code loads.
useGLTF.preload(CASSETTE_MODEL, DRACO_PATH);
