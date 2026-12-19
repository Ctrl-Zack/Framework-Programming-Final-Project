import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { MathUtils, type Group } from 'three';
import { Cassette3D, type Cassette3DProps } from './Cassette3D';
import { SLOT_ANCHORS, useShelfNodes } from './models/shelf';

export type ShelfTape = Pick<Cassette3DProps, 'color' | 'style' | 'label'> & { id: string };

export type Shelf3DProps = {
  /** Up to 12 tapes, in slot order (the top row first). */
  tapes: ShelfTape[];
  /** The tape pulled out (pointer over it, or its label hovered or focused). */
  active: number | null;
  /** Reduced motion: the tape jumps out instead of sliding. */
  still?: boolean;
  onHover: (index: number | null) => void;
  onOpen: (index: number) => void;
};

// The pulled-out pose, relative to the slot: forward, a little up, and upright (cancels the lean).
const PULL = { z: 4, y: 0.8, tilt: 0.12 };
const EASE = 12;
const SETTLED = 0.001;

/**
 * shelf.glb with a tape in each `SlotAnchor_NN` (ADR-069). The active tape slides forward;
 * clicking a tape opens its album. Frames are drawn only while a tape is moving.
 */
export function Shelf3D({ tapes, active, still = false, onHover, onOpen }: Shelf3DProps) {
  const nodes = useShelfNodes();
  const invalidate = useThree((s) => s.invalidate);
  // One inner group per slot; useFrame moves them, so the positions stay out of React state.
  const pulls = useRef<(Group | null)[]>([]);

  useEffect(() => invalidate(), [active, invalidate]);
  useEffect(() => () => void (document.body.style.cursor = ''), []);

  useFrame((state, delta) => {
    let moving = false;
    pulls.current.forEach((group, i) => {
      if (!group) return;
      const out = i === active ? 1 : 0;
      for (const [key, target] of [
        ['z', PULL.z * out],
        ['y', PULL.y * out],
      ] as const) {
        const next = still ? target : MathUtils.damp(group.position[key], target, EASE, delta);
        group.position[key] = Math.abs(next - target) < SETTLED ? target : next;
        moving ||= group.position[key] !== target;
      }
      const tilt = PULL.tilt * out;
      const next = still ? tilt : MathUtils.damp(group.rotation.x, tilt, EASE, delta);
      group.rotation.x = Math.abs(next - tilt) < SETTLED ? tilt : next;
      moving ||= group.rotation.x !== tilt;
    });
    if (moving) state.invalidate();
  });

  const hover = (index: number | null) => (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation(); // the nearest tape wins, not the ones behind it
    document.body.style.cursor = index === null ? '' : 'pointer';
    onHover(index);
  };

  return (
    <group>
      <mesh geometry={nodes.Shelf.geometry} material={nodes.Shelf.material} />
      {tapes.map((tape, i) => {
        const anchor = nodes[SLOT_ANCHORS[i]];
        return (
          <group key={tape.id} position={anchor.position} quaternion={anchor.quaternion}>
            <group
              ref={(group) => void (pulls.current[i] = group)}
              onPointerOver={hover(i)}
              onPointerOut={hover(null)}
              onClick={(event) => {
                event.stopPropagation();
                onOpen(i);
              }}
            >
              <Cassette3D color={tape.color} style={tape.style} label={tape.label} />
            </group>
          </group>
        );
      })}
    </group>
  );
}
