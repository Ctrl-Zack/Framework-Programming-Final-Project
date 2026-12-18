import { Environment, Lightformer, PerspectiveCamera, View } from '@react-three/drei';
import { Suspense } from 'react';
import { Cassette3D, type Cassette3DProps } from './Cassette3D';

export type TapeViewProps = Cassette3DProps & { className?: string };

/**
 * One tape in its own View: a camera that fits the 10 cm tape, warm lights and a small
 * environment made of light panels (drawn locally, no downloaded HDR).
 */
export default function TapeView({ className, ...tape }: TapeViewProps) {
  return (
    <View className={className}>
      <PerspectiveCamera makeDefault position={[0, 0, 13]} fov={35} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} color="#fff1dc" />
      <Environment resolution={64} frames={1}>
        {/* The long strip gives CHROME its light streak. */}
        <Lightformer form="rect" intensity={3} position={[0, 4, 6]} scale={[14, 1.2, 1]} />
        <Lightformer form="rect" intensity={1} position={[-6, -2, 4]} scale={[6, 6, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <Cassette3D {...tape} />
      </Suspense>
    </View>
  );
}
