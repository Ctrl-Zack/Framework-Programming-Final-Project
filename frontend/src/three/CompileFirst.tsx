import { useThree } from '@react-three/fiber';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Group } from 'three';

/**
 * Shows its children only once their shaders are compiled (ADR-072). Otherwise three.js compiles
 * them inside the first frame, and on a slow GPU the page freezes for seconds. `compileAsync`
 * starts the compile and waits without blocking (KHR_parallel_shader_compile), so the page stays
 * responsive; materials compiled before (another tape, a later visit) are ready at once.
 */
export function CompileFirst({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null!);
  const gl = useThree((s) => s.gl);
  // Without the extension (software rendering) the compile cannot run in parallel, so there is
  // nothing to wait for: draw at once, as three.js normally does.
  const parallel = gl.extensions.has('KHR_parallel_shader_compile');
  const [ready, setReady] = useState(!parallel);
  // Inside a View these are the View's own scene and camera.
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    if (!parallel) return;
    let live = true;
    // The scene gives the lights and environment, which are part of each shader.
    void gl.compileAsync(group.current, camera, scene).then(() => {
      if (!live) return;
      setReady(true);
      invalidate();
    });
    return () => {
      live = false;
    };
  }, [parallel, gl, scene, camera, invalidate]);

  return (
    <group ref={group} visible={ready}>
      {children}
    </group>
  );
}
