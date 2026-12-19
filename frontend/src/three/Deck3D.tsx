import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  Color,
  MathUtils,
  type Group,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
} from 'three';
import type { CassetteStyle } from '@/api/types';
import type { PlayerStatus } from '@/features/player/engine';
import { Cassette3D } from './Cassette3D';
import { upgrade } from './materials';
import { DECK_BUTTONS, useDeckNodes, type DeckButton } from './models/deck';

export type { DeckButton };

export type Deck3DProps = {
  tape: {
    color: string;
    style: CassetteStyle;
    label: { coverUrl: string | null; title: string; artistName: string };
  };
  status: PlayerStatus;
  /** Position in the queue: a change presses FF or REW. */
  trackIndex: number;
  /** 0-1 through the track: the tape packs follow it. */
  progress: number;
  /** Left and right level, 0-1, read every frame while playing (the VU needles). */
  readLevels: () => [number, number];
  /** A deck button was clicked (each one also exists as a normal button on the page). */
  onButton: (button: DeckButton) => void;
};

const LID_OPEN = 0.5; // radians the door tilts out when the tape is ejected
const TAPE_LIFT = 2.5; // cm the ejected tape rises out of its holder
const PRESS_DEPTH = 0.35; // cm a pressed button goes in
const PULSE_MS = 180; // a momentary press (stop, FF, REW)
const NEEDLE_REST = 0.7; // radians: needles rest on the left, full scale is -0.7
const SETTLED = 0.002;

/** Starts a short press of `button` (the frame loop moves the key down and back up). */
function startPulse(
  motion: { pulse: { button: DeckButton | null; until: number } },
  button: DeckButton,
) {
  motion.pulse = { button, until: performance.now() + PULSE_MS };
}

/**
 * The tape deck (FRONTEND_PLAN 5.4). The tape sits in the door: Stop opens the door and the tape
 * rises out; Play lowers it in and closes the door. The Play key stays down while playing;
 * FF, REW and Stop dip briefly when the track changes or stops. Reels and packs come from
 * `Cassette3D`. Like the tape, it asks for frames only while something moves.
 */
export function Deck3D({ tape, status, trackIndex, progress, readLevels, onButton }: Deck3DProps) {
  const nodes = useDeckNodes();
  const invalidate = useThree((s) => s.invalidate);
  const inserted = status !== 'idle';
  const playing = status === 'playing';

  // The meter faces light up while playing, under a glass cover (a clear coat); new materials,
  // so the cached model stays as it was (FRONTEND_ITERATIVE 5.4).
  const face = useMemo(
    () =>
      upgrade(nodes.VuFace.material as Material, {
        emissive: new Color('#ffb347'),
        emissiveIntensity: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      }) as MeshStandardMaterial,
    [nodes],
  );
  useEffect(() => () => face.dispose(), [face]);

  const faceMesh = useRef<Mesh>(null);
  const lid = useRef<Group>(null);
  const tapeHolder = useRef<Group>(null);
  const needleL = useRef<Mesh>(null);
  const needleR = useRef<Mesh>(null);
  const buttons = useRef<Partial<Record<DeckButton, Group | null>>>({});
  // Start in the right place, without animating, when the deck opens.
  const motion = useRef({
    lid: inserted ? 0 : LID_OPEN,
    lift: inserted ? 0 : 1,
    needles: [NEEDLE_REST, NEEDLE_REST],
    glow: 0,
    pulse: { button: null as DeckButton | null, until: 0 },
  });

  // FF or REW dips when the track changes, Stop when playback stops.
  const previous = useRef({ trackIndex, status });
  useEffect(() => {
    const before = previous.current;
    if (trackIndex !== before.trackIndex)
      startPulse(motion.current, trackIndex > before.trackIndex ? 'BtnFF' : 'BtnRew');
    else if (status === 'idle' && before.status !== 'idle') startPulse(motion.current, 'BtnStop');
    previous.current = { trackIndex, status };
    invalidate(); // the new state animates from the next frame
  }, [trackIndex, status, invalidate]);

  useFrame((state, delta) => {
    const m = motion.current;
    let moving = false;
    const ease = (from: number, to: number, speed: number) => {
      const next = MathUtils.damp(from, to, speed, delta);
      if (Math.abs(next - to) > SETTLED) moving = true;
      return Math.abs(next - to) > SETTLED ? next : to;
    };

    // Insert: lower the tape, then close the door. Eject: open the door, then raise the tape.
    let lidTarget = LID_OPEN;
    if (inserted) {
      m.lift = ease(m.lift, 0, 7);
      lidTarget = m.lift < 0.05 ? 0 : LID_OPEN;
    } else if (m.lid > LID_OPEN * 0.8) {
      m.lift = ease(m.lift, 1, 7);
    } else {
      moving = true; // the door is still opening; the tape waits
    }
    m.lid = ease(m.lid, lidTarget, 6);
    if (lid.current) lid.current.rotation.x = m.lid;
    if (tapeHolder.current)
      tapeHolder.current.position.y = nodes.CassetteSlot.position.y + m.lift * TAPE_LIFT;

    // Keys: Play is latched while playing or loading; the others dip during a pulse.
    const pulsing = m.pulse.button && performance.now() < m.pulse.until ? m.pulse.button : null;
    if (pulsing) moving = true;
    for (const name of DECK_BUTTONS) {
      const key = buttons.current[name];
      if (!key) continue;
      const down =
        name === pulsing || (name === 'BtnPlay' && (status === 'playing' || status === 'loading'));
      const rest = nodes[name].position.z;
      key.position.z = ease(key.position.z, down ? rest - PRESS_DEPTH : rest, 20);
    }

    // VU needles follow the music while playing and fall back to rest otherwise.
    const [left, right] = playing ? readLevels() : [0, 0];
    m.needles = [
      ease(m.needles[0]!, NEEDLE_REST - left * 2 * NEEDLE_REST, 12),
      ease(m.needles[1]!, NEEDLE_REST - right * 2 * NEEDLE_REST, 12),
    ];
    if (needleL.current) needleL.current.rotation.z = m.needles[0]!;
    if (needleR.current) needleR.current.rotation.z = m.needles[1]!;
    m.glow = ease(m.glow, playing ? 0.45 : 0, 5);
    if (faceMesh.current)
      (faceMesh.current.material as MeshStandardMaterial).emissiveIntensity = m.glow;

    if (moving || playing) state.invalidate();
  });

  const click = (button: DeckButton) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    startPulse(motion.current, button);
    invalidate();
    onButton(button);
  };
  const pointer = (cursor: string) => () => void (document.body.style.cursor = cursor);
  useEffect(() => () => void (document.body.style.cursor = ''), []);

  return (
    <group>
      <mesh geometry={nodes.Body.geometry} material={nodes.Body.material} receiveShadow />
      <mesh ref={faceMesh} geometry={nodes.VuFace.geometry} material={face} />
      <mesh geometry={nodes.VuMarks.geometry} material={nodes.VuMarks.material} />
      {(
        [
          [needleL, nodes.VuLeft],
          [needleR, nodes.VuRight],
        ] as const
      ).map(([ref, node]) => (
        <mesh
          key={node.name}
          ref={ref}
          geometry={node.geometry}
          material={node.material}
          position={node.position}
          rotation-z={NEEDLE_REST}
        />
      ))}

      {/* The door turns around its bottom edge and carries the tape. */}
      <group ref={lid} position={nodes.Lid.position}>
        <mesh
          geometry={nodes.Lid.geometry}
          material={nodes.Lid.material}
          castShadow
          receiveShadow
        />
        <group ref={tapeHolder} position={nodes.CassetteSlot.position}>
          <Cassette3D {...tape} spinning={playing} progress={progress} />
        </group>
      </group>

      {DECK_BUTTONS.map((name) => {
        const key = nodes[name];
        const icon = nodes[`${name}Icon`];
        return (
          <group
            key={name}
            ref={(g) => void (buttons.current[name] = g)}
            position={key.position}
            onClick={click(name)}
            onPointerOver={pointer('pointer')}
            onPointerOut={pointer('')}
          >
            <mesh geometry={key.geometry} material={key.material} castShadow receiveShadow />
            <mesh geometry={icon.geometry} material={icon.material} />
          </group>
        );
      })}
    </group>
  );
}
