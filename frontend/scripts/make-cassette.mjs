// Builds public/models/cassette.glb: a blockout cassette made of simple shapes (ADR-063).
// Node names follow FRONTEND_PLAN 4.1; a Blender model can replace this file if it keeps them.
// Scale: 1 unit = 1 cm, about 10 x 6.4 x 1.2, Y up, the label facing +Z.
// Run from frontend/: pnpm models
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import { draco, weld } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const OUT = 'public/models/cassette.glb';

// Layout of the front face (cm, origin at the centre of the tape).
const SHELL = { w: 10, h: 6.4, d: 1.2, radius: 0.35 };
const LABEL = { left: -4, right: 4, bottom: -1.9, top: 3.1 }; // 8 x 5, the 1024 x 640 canvas ratio
const WINDOW = { left: -2.2, right: 2.2, bottom: -1.2, top: 0.4 };
const REEL_X = 1.4;
const REEL_Y = -0.4;
const FRONT = SHELL.d / 2;

/** A rectangle with rounded corners as a THREE.Shape (or a hole path). */
function roundedRect(path, left, bottom, width, height, r) {
  path.moveTo(left + r, bottom);
  path.lineTo(left + width - r, bottom);
  path.quadraticCurveTo(left + width, bottom, left + width, bottom + r);
  path.lineTo(left + width, bottom + height - r);
  path.quadraticCurveTo(left + width, bottom + height, left + width - r, bottom + height);
  path.lineTo(left + r, bottom + height);
  path.quadraticCurveTo(left, bottom + height, left, bottom + height - r);
  path.lineTo(left, bottom + r);
  path.quadraticCurveTo(left, bottom, left + r, bottom);
  return path;
}

const windowHole = () =>
  roundedRect(
    new THREE.Path(),
    WINDOW.left,
    WINDOW.bottom,
    WINDOW.right - WINDOW.left,
    WINDOW.top - WINDOW.bottom,
    0.3,
  );

/** The plastic body with the window cut through, plus the raised trapezoid at the bottom. */
function shellGeometry() {
  const outline = roundedRect(
    new THREE.Shape(),
    -SHELL.w / 2,
    -SHELL.h / 2,
    SHELL.w,
    SHELL.h,
    SHELL.radius,
  );
  outline.holes.push(windowHole());
  const bevel = 0.04;
  const body = new THREE.ExtrudeGeometry(outline, {
    depth: SHELL.d - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  body.translate(0, 0, -FRONT + bevel);

  const trapezoid = new THREE.Shape();
  trapezoid.moveTo(-3.4, -3.2);
  trapezoid.lineTo(3.4, -3.2);
  trapezoid.lineTo(2.8, -2.0);
  trapezoid.lineTo(-2.8, -2.0);
  const plate = new THREE.ExtrudeGeometry(trapezoid, { depth: 0.08, bevelEnabled: false });
  plate.translate(0, 0, FRONT);

  return mergeGeometries([body, plate]);
}

/** The paper label: a flat sheet with the window cut out, UV 0-1 over the whole sheet. */
function labelGeometry() {
  const width = LABEL.right - LABEL.left;
  const height = LABEL.top - LABEL.bottom;
  const sheet = roundedRect(new THREE.Shape(), LABEL.left, LABEL.bottom, width, height, 0.15);
  sheet.holes.push(windowHole());
  const geometry = new THREE.ShapeGeometry(sheet, 4);
  // glTF UVs start at the top left (v grows downwards), so the canvas is drawn the right way up.
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - LABEL.left) / width, (LABEL.top - pos.getY(i)) / height);
  }
  geometry.translate(0, 0, FRONT + 0.01);
  return geometry;
}

/** Clear panes in the window, front and back. */
function windowGeometry() {
  const w = WINDOW.right - WINDOW.left;
  const h = WINDOW.top - WINDOW.bottom;
  const y = (WINDOW.top + WINDOW.bottom) / 2;
  const front = new THREE.BoxGeometry(w, h, 0.04).translate(0, y, FRONT - 0.1);
  const back = new THREE.BoxGeometry(w, h, 0.04).translate(0, y, -FRONT + 0.1);
  return mergeGeometries([front, back]);
}

/** A reel hub with a six-tooth hole, built around the Y axis (the node turns it to face +Z). */
function reelGeometry() {
  const hub = new THREE.Shape().absarc(0, 0, 0.48, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  for (let i = 0; i <= 12; i++) {
    const r = i % 2 === 0 ? 0.28 : 0.18; // alternate radii make the teeth, so the spin is visible
    const a = (i / 12) * Math.PI * 2;
    if (i === 0) hole.moveTo(r * Math.cos(a), r * Math.sin(a));
    else hole.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  hub.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(hub, {
    depth: 0.9,
    bevelEnabled: false,
    curveSegments: 24,
  });
  geometry.translate(0, 0, -0.45);
  geometry.rotateX(-Math.PI / 2); // extruded along Z; turn the axis to Y
  return geometry;
}

/** A full pack of tape around the hub; the app scales it on X and Z as the tape plays. */
const tapeGeometry = () => new THREE.CylinderGeometry(1.3, 1.3, 0.6, 40);

/** Five screw heads on the front face. */
function screwsGeometry() {
  const spots = [
    [-4.6, 2.8, FRONT],
    [4.6, 2.8, FRONT],
    [-4.6, -2.8, FRONT],
    [4.6, -2.8, FRONT],
    [0, -2.6, FRONT + 0.08],
  ];
  return mergeGeometries(
    spots.map(([x, y, z]) =>
      new THREE.CylinderGeometry(0.13, 0.13, 0.06, 12)
        .rotateX(Math.PI / 2)
        .translate(x, y, z + 0.03),
    ),
  );
}

// Turns a reel or tape node so that its local Y axis points along +Z (out of the tape's face).
const FACE_FORWARD = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));

/** Copies one three.js geometry into the glTF document as a named node with one material. */
function addMesh(
  doc,
  parent,
  name,
  geometry,
  material,
  { translation, rotation, uv = false } = {},
) {
  const buffer = doc.getRoot().listBuffers()[0];
  const accessor = (array, type) =>
    doc.createAccessor().setArray(array).setType(type).setBuffer(buffer);
  const primitive = doc
    .createPrimitive()
    .setAttribute(
      'POSITION',
      accessor(new Float32Array(geometry.attributes.position.array), 'VEC3'),
    )
    .setAttribute('NORMAL', accessor(new Float32Array(geometry.attributes.normal.array), 'VEC3'))
    .setMaterial(material);
  if (uv)
    primitive.setAttribute(
      'TEXCOORD_0',
      accessor(new Float32Array(geometry.attributes.uv.array), 'VEC2'),
    );
  if (geometry.index)
    primitive.setIndices(accessor(new Uint32Array(geometry.index.array), 'SCALAR'));
  const node = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive));
  if (translation) node.setTranslation(translation);
  if (rotation) node.setRotation(rotation);
  parent.addChild(node);
  return node;
}

/** One material per surface; the app recolours Shell and paints Label at runtime. */
function material(doc, name, color, { roughness = 0.7, metalness = 0, alpha } = {}) {
  const m = doc
    .createMaterial(name)
    .setBaseColorFactor([...color, alpha ?? 1])
    .setRoughnessFactor(roughness)
    .setMetallicFactor(metalness);
  if (alpha !== undefined) m.setAlphaMode('BLEND');
  return m;
}

async function main() {
  const doc = new Document();
  doc.createBuffer();
  const root = doc.createNode('Cassette');
  doc.createScene('Scene').addChild(root);

  const reelMaterial = material(doc, 'Reel', [0.93, 0.91, 0.87], { roughness: 0.5 });
  const tapeMaterial = material(doc, 'Tape', [0.2, 0.12, 0.07], { roughness: 0.4 });
  const faceForward = [FACE_FORWARD.x, FACE_FORWARD.y, FACE_FORWARD.z, FACE_FORWARD.w];

  addMesh(doc, root, 'Shell', shellGeometry(), material(doc, 'Shell', [1, 1, 1]));
  addMesh(
    doc,
    root,
    'Window',
    windowGeometry(),
    material(doc, 'Window', [0.08, 0.07, 0.06], { roughness: 0.1, alpha: 0.3 }),
  );
  addMesh(
    doc,
    root,
    'Label',
    labelGeometry(),
    material(doc, 'Label', [0.95, 0.91, 0.85], { roughness: 0.9 }),
    { uv: true },
  );
  for (const [side, x] of [
    ['L', -REEL_X],
    ['R', REEL_X],
  ]) {
    const at = { translation: [x, REEL_Y, 0], rotation: faceForward };
    addMesh(doc, root, `Reel${side}`, reelGeometry(), reelMaterial, at);
    addMesh(doc, root, `Tape${side}`, tapeGeometry(), tapeMaterial, at);
  }
  addMesh(
    doc,
    root,
    'Screws',
    screwsGeometry(),
    material(doc, 'Screw', [0.75, 0.75, 0.72], { roughness: 0.35, metalness: 1 }),
  );

  const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.encoder': await draco3d.createEncoderModule(),
    'draco3d.decoder': await draco3d.createDecoderModule(),
  });
  await doc.transform(weld(), draco());
  await io.write(OUT, doc);

  const triangles = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
  console.log(`${OUT}: ${triangles} triangles`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
