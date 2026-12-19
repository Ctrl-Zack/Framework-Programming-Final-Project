import { PerspectiveCamera, View } from '@react-three/drei';
import { Suspense } from 'react';
import { Cassette3D, type Cassette3DProps } from './Cassette3D';
import { CompileFirst } from './CompileFirst';
import { StudioLights } from './StudioLights';

export type TapeViewProps = Cassette3DProps & {
  className?: string;
  /** False stops drawing (the tape deck panel covers the page). */
  visible?: boolean;
};

/** One tape in its own View, with a camera that fits the 10 cm tape. */
export default function TapeView({ className, visible = true, ...tape }: TapeViewProps) {
  return (
    <View className={className} visible={visible}>
      <PerspectiveCamera makeDefault position={[0, 0, 13]} fov={35} />
      <StudioLights />
      <Suspense fallback={null}>
        <CompileFirst>
          <Cassette3D {...tape} />
        </CompileFirst>
      </Suspense>
    </View>
  );
}
