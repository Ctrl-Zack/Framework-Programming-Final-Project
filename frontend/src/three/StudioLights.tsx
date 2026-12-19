import { Environment } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { studioEnvironment } from './environment';

// The room is bright: at full strength colours wash out and dark metal turns pale.
const ENVIRONMENT_INTENSITY = 0.45;

/**
 * The lighting of one View (FRONTEND_ITERATIVE 5.3): the shared studio environment for
 * reflections and soft light, and one cool key light that casts a soft shadow (the door and keys
 * on the deck, the reels in the window). No ambient light: the environment does that job. Each
 * View renders its own scene, so every View includes this.
 */
export function StudioLights() {
  const gl = useThree((s) => s.gl);
  // Built and prefiltered once per visit, then only handed out (no new prefilter per View).
  const studio = useMemo(() => studioEnvironment(gl), [gl]);

  return (
    <>
      {/* Inside a View this lights the View's own scene. */}
      <Environment map={studio} environmentIntensity={ENVIRONMENT_INTENSITY} />
      <directionalLight
        position={[4, 6, 8]}
        intensity={1.2}
        color="#f2f6ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        // The shadow camera covers the deck (30 x 13), the largest model.
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
      />
    </>
  );
}
