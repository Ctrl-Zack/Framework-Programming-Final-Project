import {
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * The studio reflections every 3D view shares (FRONTEND_ITERATIVE 5.2, ADR-077). three.js's
 * RoomEnvironment (a grey room with soft ceiling lights, built in code: no download) plus three
 * softboxes of our own, prefiltered once per visit. Before R4 every View built and prefiltered
 * its own environment, which froze the first visit for about 1.4 s (ADR-072).
 */
const cache = new WeakMap<WebGLRenderer, Texture>();

/** A softbox: a flat box that only glows. `strength` above 1 makes it brighter than white. */
function softbox(color: string, strength: number, size: [number, number, number]) {
  const glow = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength) });
  return new Mesh(new BoxGeometry(...size), glow);
}

export function studioEnvironment(gl: WebGLRenderer): Texture {
  const cached = cache.get(gl);
  if (cached) return cached;

  const room = new RoomEnvironment();
  // A long cool-white strip above and in front: the streak on CHROME shells and metal keys.
  const key = softbox('#f2f6ff', 5, [14, 0.4, 1.2]);
  key.position.set(0, 6, 6);
  // A blue rim from behind on the left, the colour of the interface.
  const rim = softbox('#6cb4ee', 2.5, [0.4, 6, 4]);
  rim.position.set(-7, 1, -5);
  // A faint warm fill from below on the right, so plastic does not look dead.
  const fill = softbox('#ffe2c4', 0.8, [4, 0.4, 4]);
  fill.position.set(5, -5, 3);
  room.add(key, rim, fill);

  const pmrem = new PMREMGenerator(gl);
  const texture = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  room.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshBasicMaterial).dispose();
    }
  });
  cache.set(gl, texture);
  return texture;
}
