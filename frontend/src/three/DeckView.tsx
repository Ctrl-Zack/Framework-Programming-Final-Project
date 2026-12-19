import { PerspectiveCamera, View } from '@react-three/drei';
import { Suspense, useRef } from 'react';
import { ClipToPanel } from './ClipToPanel';
import { Deck3D, type Deck3DProps } from './Deck3D';
import { CompileFirst } from './CompileFirst';
import { StudioLights } from './StudioLights';

export type DeckViewProps = Deck3DProps & { className?: string };

/** The deck in its own View: a camera slightly above, looking down at the 30 cm front panel. */
export default function DeckView({ className, ...deck }: DeckViewProps) {
  const track = useRef<HTMLDivElement>(null);
  return (
    <View className={className} ref={track}>
      <PerspectiveCamera makeDefault position={[0, 7, 38]} rotation-x={-0.2} fov={30} />
      <ClipToPanel track={track} />
      <StudioLights />
      <Suspense fallback={null}>
        <CompileFirst>
          <Deck3D {...deck} />
        </CompileFirst>
      </Suspense>
    </View>
  );
}
