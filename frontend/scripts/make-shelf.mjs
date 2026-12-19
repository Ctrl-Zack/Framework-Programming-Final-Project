// Builds public/models/shelf.glb: a blockout wooden tape shelf with two boards of six slots (ADR-069).
// Node names follow FRONTEND_PLAN 4.1: `Shelf` and the empties `SlotAnchor_00` ... `SlotAnchor_11`
// (00-05 top row, 06-11 bottom row, left to right). Scale: 1 unit = 1 cm, Y up, facing +Z.
// The numbers below must match src/lib/shelfLayout.ts, which places the DOM labels on the rails
// (the front of each 3 cm rail, z = 2.8).
// Run from frontend/: pnpm models
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addEmpty, addMesh, material, newModel, writeModel } from './gltf.mjs';

const OUT = 'public/models/shelf.glb';

const INNER_HALF_W = 34.5; // six slots of 11.5 cm
const SLOT_PITCH = 11.5;
const BOARD_TOPS = [1.6, -9.6]; // top surface of the middle and the bottom board
const BOARD = { thickness: 0.8, back: -3.2, front: 2.5 };
const RAIL = { height: 3.0, depth: 0.3 }; // label rail on each board's front edge
const CASE = { bottom: -12.6, top: 11.2, side: 1.2, back: -3.6 };
const TAPE_HALF_H = 3.2;
const LEAN = -0.1; // tapes lean back against the back panel (radians around X)

/** A box from its min and max corners. */
function box([x0, y0, z0], [x1, y1, z1]) {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(
    (x0 + x1) / 2,
    (y0 + y1) / 2,
    (z0 + z1) / 2,
  );
}

/** Back panel, sides, top, the two boards and their label rails, as one wooden mesh. */
function shelfGeometry() {
  const outer = INNER_HALF_W + CASE.side;
  const parts = [
    box([-outer, CASE.bottom, CASE.back], [outer, CASE.top, BOARD.back]), // back
    box([-outer, CASE.bottom, BOARD.back], [-INNER_HALF_W, CASE.top, BOARD.front]), // left side
    box([INNER_HALF_W, CASE.bottom, BOARD.back], [outer, CASE.top, BOARD.front]), // right side
    box([-outer, CASE.top - BOARD.thickness, BOARD.back], [outer, CASE.top, BOARD.front]), // top
  ];
  for (const top of BOARD_TOPS) {
    parts.push(
      box([-INNER_HALF_W, top - BOARD.thickness, BOARD.back], [INNER_HALF_W, top, BOARD.front]),
      box(
        [-INNER_HALF_W, top - RAIL.height, BOARD.front],
        [INNER_HALF_W, top, BOARD.front + RAIL.depth],
      ),
    );
  }
  return mergeGeometries(parts.map((g) => g.deleteAttribute('uv')));
}

async function main() {
  const { doc, root } = newModel('ShelfRoot');
  addMesh(
    doc,
    root,
    'Shelf',
    shelfGeometry(),
    material(doc, 'Wood', [0.2, 0.12, 0.07], { roughness: 0.8 }),
  );
  // Slot anchors: tape centre standing on the board, leaning back a little.
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(LEAN, 0, 0));
  BOARD_TOPS.forEach((top, row) => {
    for (let col = 0; col < 6; col++) {
      const index = row * 6 + col;
      const x = -INNER_HALF_W + SLOT_PITCH * (col + 0.5);
      const anchor = addEmpty(doc, root, `SlotAnchor_${String(index).padStart(2, '0')}`, [
        x,
        top + TAPE_HALF_H + 0.1,
        0,
      ]);
      anchor.setRotation([lean.x, lean.y, lean.z, lean.w]);
    }
  });
  await writeModel(doc, OUT);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
