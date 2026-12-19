// Builds public/models/deck.glb: a blockout front-loading tape deck made of simple shapes (ADR-067).
// Node names follow FRONTEND_PLAN 4.1; a Blender model can replace this file if it keeps them.
// Scale: 1 unit = 1 cm, about 30 x 13 x 16, Y up, the front facing +Z.
// Run from frontend/: pnpm models
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addEmpty, addMesh, material, newModel, roundedRect, writeModel } from './gltf.mjs';

const OUT = 'public/models/deck.glb';

const BODY = { w: 30, h: 13, d: 16 };
const FRONT = BODY.d / 2;
const BAY_DEPTH = 1.6; // the recess behind the door where the tape sits
// The cassette door (left) and its opening in the front panel.
const DOOR = { left: -13.5, right: -1.5, bottom: -3.8, top: 4.2 };
const DOOR_X = (DOOR.left + DOOR.right) / 2;
const DOOR_W = DOOR.right - DOOR.left;
const DOOR_H = DOOR.top - DOOR.bottom;
// Buttons (right, bottom row) and VU meters (right, top).
const BUTTONS = ['BtnRew', 'BtnPlay', 'BtnFF', 'BtnStop', 'BtnEject'];
const BUTTON = { w: 2.1, h: 1.3, d: 1.0, y: -3.6, firstX: 2.65, step: 2.45 };
const VU = { y: 1.6, w: 5.2, h: 3.6, centres: [4.4, 10.6], pivotY: 0.1 };

/** Front panel with the door opening, the block behind it (whose face is the bay's back wall). */
function bodyGeometry() {
  const outline = roundedRect(new THREE.Shape(), -BODY.w / 2, -BODY.h / 2, BODY.w, BODY.h, 0.6);
  outline.holes.push(roundedRect(new THREE.Path(), DOOR.left, DOOR.bottom, DOOR_W, DOOR_H, 0.2));
  const panel = new THREE.ExtrudeGeometry(outline, {
    depth: BAY_DEPTH,
    bevelEnabled: false,
    curveSegments: 4,
  });
  panel.translate(0, 0, FRONT - BAY_DEPTH);
  const block = new THREE.BoxGeometry(BODY.w - 0.4, BODY.h - 0.4, BODY.d - BAY_DEPTH);
  block.translate(0, 0, (-FRONT + FRONT - BAY_DEPTH) / 2);
  // Four feet.
  const feet = [-12, 12].flatMap((x) =>
    [-5, 5].map((z) =>
      new THREE.CylinderGeometry(0.8, 0.9, 0.6, 16).translate(x, -BODY.h / 2 - 0.3, z),
    ),
  );
  return mergeGeometries(
    [panel, block, ...feet].map((g) => (g.index ? g.toNonIndexed() : g).deleteAttribute('uv')),
  );
}

/** The door: a frame around a large window, built up from its hinge (local origin = bottom edge). */
function lidGeometry() {
  const frame = roundedRect(new THREE.Shape(), -DOOR_W / 2, 0, DOOR_W, DOOR_H, 0.2);
  frame.holes.push(roundedRect(new THREE.Path(), -5.2, 0.8, 10.4, DOOR_H - 1.6, 0.3));
  return new THREE.ExtrudeGeometry(frame, { depth: 0.4, bevelEnabled: false, curveSegments: 4 });
}

/** A button cap; its node sits at the cap's centre, so pressing is a move along -Z. */
const buttonGeometry = () => new THREE.BoxGeometry(BUTTON.w, BUTTON.h, BUTTON.d);

/** The symbol printed on each button, as a flat shape just in front of the cap. */
function iconGeometry(name) {
  const tri = (x, dir, size = 0.32) => {
    const s = new THREE.Shape();
    s.moveTo(x, -size);
    s.lineTo(x + dir * size * 1.4, 0);
    s.lineTo(x, size);
    return s;
  };
  const rect = (x, y, w, h) => {
    const s = new THREE.Shape();
    s.moveTo(x, y);
    s.lineTo(x + w, y);
    s.lineTo(x + w, y + h);
    s.lineTo(x, y + h);
    return s;
  };
  const shapes = {
    BtnRew: [tri(0, -1), tri(0.45, -1)],
    BtnPlay: [tri(-0.2, 1)],
    BtnFF: [tri(-0.45, 1), tri(0, 1)],
    BtnStop: [rect(-0.3, -0.3, 0.6, 0.6)],
    BtnEject: [
      (() => {
        const s = new THREE.Shape();
        s.moveTo(-0.38, -0.05);
        s.lineTo(0.38, -0.05);
        s.lineTo(0, 0.38);
        return s;
      })(),
      rect(-0.38, -0.35, 0.76, 0.14),
    ],
  }[name];
  return new THREE.ShapeGeometry(shapes).translate(0, 0, BUTTON.d / 2 + 0.01).deleteAttribute('uv');
}

/** The two meter faces. */
function vuFaceGeometry() {
  return mergeGeometries(
    VU.centres.map((x) =>
      new THREE.PlaneGeometry(VU.w, VU.h).translate(x, VU.y, FRONT + 0.01).deleteAttribute('uv'),
    ),
  );
}

/** Scale ticks on an arc around each needle's pivot. */
function vuMarksGeometry() {
  const ticks = [];
  for (const x of VU.centres)
    for (let i = 0; i <= 8; i++) {
      const angle = -0.7 + (i / 8) * 1.4;
      ticks.push(
        new THREE.PlaneGeometry(0.08, i % 2 === 0 ? 0.45 : 0.25)
          .translate(0, 2.75, 0)
          .rotateZ(angle)
          .translate(x, VU.pivotY, FRONT + 0.02)
          .deleteAttribute('uv'),
      );
    }
  return mergeGeometries(ticks);
}

/** A needle that stands up from its pivot (the node), so the app turns it around Z. */
const needleGeometry = () => new THREE.BoxGeometry(0.08, 3.0, 0.02).translate(0, 1.5, 0);

async function main() {
  const { doc, root } = newModel('Deck');
  // Rubber keys (FRONTEND_ITERATIVE 5.4): dark, matte, not metal.
  const metal = material(doc, 'Button', [0.16, 0.16, 0.17], { roughness: 0.9, metalness: 0 });
  const ink = material(doc, 'Icon', [0.95, 0.91, 0.85], { roughness: 0.6 });

  addMesh(
    doc,
    root,
    'Body',
    bodyGeometry(),
    // Dark graphite metal (anisotropic brushing was dropped: it washed the panel out, ADR-085).
    material(doc, 'Body', [0.11, 0.11, 0.12], { roughness: 0.35, metalness: 0.6 }),
  );

  // The door turns around its bottom edge; the tape slot is part of it, so the tape tilts out too.
  const lid = addMesh(
    doc,
    root,
    'Lid',
    lidGeometry(),
    material(doc, 'Lid', [0.18, 0.16, 0.14], { roughness: 0.4, metalness: 0.3 }),
    {
      translation: [DOOR_X, DOOR.bottom, FRONT],
    },
  );
  // Tape centre in the bay: 4 cm above the hinge, sunk to the middle of the recess.
  addEmpty(doc, lid, 'CassetteSlot', [0, 4.0, -BAY_DEPTH / 2 - 0.2]);

  BUTTONS.forEach((name, i) => {
    const x = BUTTON.firstX + i * BUTTON.step;
    const button = addMesh(doc, root, name, buttonGeometry(), metal, {
      translation: [x, BUTTON.y, FRONT + 0.3],
    });
    addMesh(doc, button, `${name}Icon`, iconGeometry(name), ink);
  });

  addMesh(
    doc,
    root,
    'VuFace',
    vuFaceGeometry(),
    // Dimmer than before, so the meters are not the brightest thing on screen (audit F14).
    material(doc, 'VuFace', [0.5, 0.44, 0.32], { roughness: 0.8 }),
  );
  addMesh(doc, root, 'VuMarks', vuMarksGeometry(), material(doc, 'VuMarks', [0.12, 0.1, 0.08]));
  const needle = material(doc, 'Needle', [0.75, 0.15, 0.1], { roughness: 0.5 });
  addMesh(doc, root, 'VuLeft', needleGeometry(), needle, {
    translation: [VU.centres[0], VU.pivotY, FRONT + 0.05],
  });
  addMesh(doc, root, 'VuRight', needleGeometry(), needle, {
    translation: [VU.centres[1], VU.pivotY, FRONT + 0.05],
  });

  await writeModel(doc, OUT);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
