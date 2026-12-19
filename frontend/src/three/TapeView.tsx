import { PerspectiveCamera, View } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Suspense, useMemo, useRef } from 'react';
import { ClipToPanel } from './ClipToPanel';
import { Cassette3D, type Cassette3DProps } from './Cassette3D';
import { CompileFirst } from './CompileFirst';
import { isLowPowerGpu } from './gpu';
import { StudioLights } from './StudioLights';

export type TapeViewProps = Cassette3DProps & {
  className?: string;
  /** False stops drawing (the tape deck panel covers the page). */
  visible?: boolean;
};

/** One tape in its own View, with a camera that fits the 10 cm tape. */
export default function TapeView({ className, visible = true, ...tape }: TapeViewProps) {
  const track = useRef<HTMLDivElement>(null);
  return (
    <View className={className} ref={track} visible={visible}>
      <PerspectiveCamera makeDefault position={[0, 0, 13]} fov={35} />
      <ClipToPanel track={track} />
      <StudioLights />
      <Suspense fallback={null}>
        <CompileFirst>
          <LargeTape {...tape} />
        </CompileFirst>
      </Suspense>
    </View>
  );
}

/**
 * The tape with real glass, unless the GPU is weak (FRONTEND_ITERATIVE 5.5). A child of the View,
 * because only components drawn inside the canvas can read the renderer.
 */
function LargeTape(tape: Cassette3DProps) {
  const gl = useThree((s) => s.gl);
  const glass = useMemo(() => !isLowPowerGpu(gl), [gl]);
  return <Cassette3D glass={glass} {...tape} />;
}
