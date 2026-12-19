import { PerspectiveCamera, View } from '@react-three/drei';
import { Suspense, useRef } from 'react';
import { ClipToPanel } from './ClipToPanel';
import { SHELF_CAMERA_Z, SHELF_VIEW } from '@/lib/shelfLayout';
import { Shelf3D, type Shelf3DProps } from './Shelf3D';
import { CompileFirst } from './CompileFirst';
import { StudioLights } from './StudioLights';

export type ShelfViewProps = Shelf3DProps & {
  className?: string;
  /** False stops drawing (the tape deck panel covers the page). */
  visible?: boolean;
};

/**
 * The shelf in its own View. The camera looks straight at it (no tilt), so the DOM labels can
 * be placed on the rails with plain percentages (lib/shelfLayout.ts).
 */
export default function ShelfView({ className, visible = true, ...shelf }: ShelfViewProps) {
  const track = useRef<HTMLDivElement>(null);
  return (
    <View className={className} ref={track} visible={visible}>
      <PerspectiveCamera
        makeDefault
        position={[0, SHELF_VIEW.centerY, SHELF_CAMERA_Z]}
        fov={SHELF_VIEW.fov}
      />
      <ClipToPanel track={track} />
      <StudioLights />
      <Suspense fallback={null}>
        <CompileFirst>
          <Shelf3D {...shelf} />
        </CompileFirst>
      </Suspense>
    </View>
  );
}
