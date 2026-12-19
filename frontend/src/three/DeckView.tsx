import { PerspectiveCamera, View } from '@react-three/drei';
import { Suspense } from 'react';
import { Deck3D, type Deck3DProps } from './Deck3D';
import { CompileFirst } from './CompileFirst';
import { StudioLights } from './StudioLights';

export type DeckViewProps = Deck3DProps & { className?: string };

/** The deck in its own View: a camera slightly above, looking down at the 30 cm front panel. */
export default function DeckView({ className, ...deck }: DeckViewProps) {
  return (
    <View className={className}>
      <PerspectiveCamera makeDefault position={[0, 7, 38]} rotation-x={-0.2} fov={30} />
      <StudioLights />
      <Suspense fallback={null}>
        <CompileFirst>
          <Deck3D {...deck} />
        </CompileFirst>
      </Suspense>
    </View>
  );
}
