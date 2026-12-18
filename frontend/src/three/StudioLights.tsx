import { Environment, Lightformer } from '@react-three/drei';

/**
 * Warm lights and a small environment made of light panels (drawn locally, no downloaded HDR).
 * Each View renders its own scene, so every View includes these.
 */
export function StudioLights() {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} color="#fff1dc" />
      <Environment resolution={64} frames={1}>
        {/* The long strip gives CHROME tapes and metal buttons their light streak. */}
        <Lightformer form="rect" intensity={3} position={[0, 4, 6]} scale={[14, 1.2, 1]} />
        <Lightformer form="rect" intensity={1} position={[-6, -2, 4]} scale={[6, 6, 1]} />
      </Environment>
    </>
  );
}
