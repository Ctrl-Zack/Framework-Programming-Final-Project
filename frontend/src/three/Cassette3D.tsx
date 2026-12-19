import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MathUtils, type Group, type Material, type Mesh } from 'three';
import type { CassetteStyle } from '@/api/types';
import { labelMaterial, shellMaterial, windowMaterial } from './materials';
import { useCassetteNodes } from './models/cassette';
import { useLabelTexture } from './useLabelTexture';

export type Cassette3DProps = {
  color: string;
  style: CassetteStyle;
  label: { coverUrl: string | null; title: string; artistName: string };
  /** Reels turn (the tape is playing); they speed up and slow down smoothly. */
  spinning?: boolean;
  /** 0-1: how much tape has moved from the left pack to the right one. */
  progress?: number;
  /** Tilt a few degrees towards the pointer. */
  hoverTilt?: boolean;
  /** Drag to turn the tape; it springs back on release. */
  dragRotate?: boolean;
  /** Sway slowly from side to side on its own (auth pages); the label stays in view. */
  autoRotate?: boolean;
  /** Real transmission glass for the window and CLEAR shells (single large tapes, ADR-077). */
  glass?: boolean;
};

const MAX_TILT = 0.3; // radians
const REEL_SPEED = 3; // radians per second for a reel with a half-full pack
const REEL_EASE = 10; // speed easing: a stopped reel is still within about 0.4 s
const SETTLED = 0.001;

/**
 * A tape from cassette.glb (FRONTEND_PLAN 5.4): shell in the album colour and style, a drawn
 * label, reels and tape packs. Frames are drawn on demand; while anything moves, `useFrame`
 * asks for the next frame, and when everything has settled the scene stops rendering.
 */
export function Cassette3D({
  color,
  style,
  label,
  spinning = false,
  progress = 0,
  hoverTilt = false,
  dragRotate = false,
  autoRotate = false,
  glass = false,
}: Cassette3DProps) {
  const nodes = useCassetteNodes();
  const texture = useLabelTexture({ ...label, color, style });
  const shell = useMemo(() => shellMaterial(color, style, glass), [color, style, glass]);
  const paper = useMemo(() => labelMaterial(texture, style), [texture, style]);
  // The model's window material (one material, not an array).
  const modelWindow = nodes.Window.material as Material;
  const pane = useMemo(() => windowMaterial(modelWindow, glass), [modelWindow, glass]);
  useEffect(() => () => shell.dispose(), [shell]);
  useEffect(() => () => paper.dispose(), [paper]);
  // Only the glass made here is ours to dispose; the model's own material is shared.
  useEffect(() => () => void (pane !== modelWindow && pane.dispose()), [pane, modelWindow]);

  const group = useRef<Group>(null);
  const reelL = useRef<Mesh>(null);
  const reelR = useRef<Mesh>(null);
  // Pointer state lives in a ref: changing it must not re-render React.
  const motion = useRef({
    tiltX: 0,
    tiltY: 0,
    dragX: 0,
    dragY: 0,
    clock: 0,
    dragging: false,
    reelSpeed: 0,
  });
  const pointer = useRef({ x: 0, y: 0 });
  const invalidate = useThree((s) => s.invalidate);

  // Tape packs: the left one empties as the right one fills (FRONTEND_PLAN 5.3).
  const left = MathUtils.lerp(1, 0.35, progress);
  const right = MathUtils.lerp(0.35, 1, progress);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const m = motion.current;
    if (!m.dragging) {
      // Spring back after a drag.
      m.dragX = MathUtils.damp(m.dragX, 0, 6, delta);
      m.dragY = MathUtils.damp(m.dragY, 0, 6, delta);
    }
    if (autoRotate) m.clock += delta;
    const sway = autoRotate ? Math.sin(m.clock * 0.6) * 0.5 : 0; // about ±30 degrees
    const targetX = m.tiltX + m.dragX;
    const targetY = m.tiltY + m.dragY + sway;
    g.rotation.x = MathUtils.damp(g.rotation.x, targetX, 8, delta);
    g.rotation.y = MathUtils.damp(g.rotation.y, targetY, 8, delta);
    // Ease the reel speed towards its target, and snap to 0 when it is too slow to see.
    m.reelSpeed = MathUtils.damp(m.reelSpeed, spinning ? REEL_SPEED : 0, REEL_EASE, delta);
    if (!spinning && m.reelSpeed < 0.05) m.reelSpeed = 0;
    if (m.reelSpeed > 0) {
      // The tape runs at a constant speed, so the reel with less tape on it turns faster.
      if (reelL.current) reelL.current.rotation.y -= delta * m.reelSpeed * (0.675 / left);
      if (reelR.current) reelR.current.rotation.y -= delta * m.reelSpeed * (0.675 / right);
    }
    const moving =
      m.reelSpeed > 0 ||
      autoRotate ||
      Math.abs(g.rotation.x - targetX) > SETTLED ||
      Math.abs(g.rotation.y - targetY) > SETTLED;
    if (moving) state.invalidate();
  });

  // Hover tilt: lean towards the point under the pointer (tape is 10 x 6.4, centred).
  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    const m = motion.current;
    if (m.dragging) {
      m.dragY += (e.clientX - pointer.current.x) * 0.01;
      m.dragX = MathUtils.clamp(m.dragX + (e.clientY - pointer.current.y) * 0.01, -0.8, 0.8);
      pointer.current = { x: e.clientX, y: e.clientY };
    } else if (hoverTilt) {
      m.tiltY = MathUtils.clamp(e.point.x / 5, -1, 1) * MAX_TILT;
      m.tiltX = -MathUtils.clamp(e.point.y / 3.2, -1, 1) * MAX_TILT;
    }
    invalidate();
  };
  const onPointerOver = () => {
    if (dragRotate) document.body.style.cursor = 'grab';
  };
  const onPointerOut = () => {
    motion.current.tiltX = 0;
    motion.current.tiltY = 0;
    if (!motion.current.dragging) document.body.style.cursor = '';
    invalidate();
  };
  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!dragRotate) return;
    e.stopPropagation();
    // Keep receiving moves while the pointer is outside the tape.
    (e.target as Element).setPointerCapture(e.pointerId);
    motion.current.dragging = true;
    pointer.current = { x: e.clientX, y: e.clientY };
    document.body.style.cursor = 'grabbing';
  };
  const onPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!motion.current.dragging) return;
    (e.target as Element).releasePointerCapture(e.pointerId);
    motion.current.dragging = false;
    document.body.style.cursor = '';
    invalidate();
  };
  // Leaving the page while hovering or dragging must not leave a grab cursor behind.
  useEffect(() => () => void (document.body.style.cursor = ''), []);

  return (
    <group
      ref={group}
      onPointerMove={onPointerMove}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      {/* Every part casts and receives the key light's soft shadow (FRONTEND_ITERATIVE 5.3). */}
      <mesh geometry={nodes.Shell.geometry} material={shell} castShadow receiveShadow />
      <mesh geometry={nodes.Window.geometry} material={pane} />
      <mesh geometry={nodes.Label.geometry} material={paper} receiveShadow />
      <mesh geometry={nodes.Screws.geometry} material={nodes.Screws.material} castShadow />
      <mesh
        ref={reelL}
        geometry={nodes.ReelL.geometry}
        material={nodes.ReelL.material}
        position={nodes.ReelL.position}
        quaternion={nodes.ReelL.quaternion}
        castShadow
        receiveShadow
      />
      <mesh
        ref={reelR}
        geometry={nodes.ReelR.geometry}
        material={nodes.ReelR.material}
        position={nodes.ReelR.position}
        quaternion={nodes.ReelR.quaternion}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={nodes.TapeL.geometry}
        material={nodes.TapeL.material}
        position={nodes.TapeL.position}
        quaternion={nodes.TapeL.quaternion}
        scale={[left, 1, left]}
      />
      <mesh
        geometry={nodes.TapeR.geometry}
        material={nodes.TapeR.material}
        position={nodes.TapeR.position}
        quaternion={nodes.TapeR.quaternion}
        scale={[right, 1, right]}
      />
    </group>
  );
}
