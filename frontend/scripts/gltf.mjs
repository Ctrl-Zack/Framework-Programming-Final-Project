// Shared helpers for the model scripts (make-cassette.mjs, make-deck.mjs): three.js shapes in,
// a Draco-compressed GLB out.
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import { draco, weld } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';

/** A new glTF document with one buffer and a root node named `rootName` in its scene. */
export function newModel(rootName) {
  const doc = new Document();
  doc.createBuffer();
  const root = doc.createNode(rootName);
  doc.createScene('Scene').addChild(root);
  return { doc, root };
}

/** An empty node (a named transform the app uses as an anchor or pivot). */
export function addEmpty(doc, parent, name, translation) {
  const node = doc.createNode(name).setTranslation(translation);
  parent.addChild(node);
  return node;
}

/** A rectangle with rounded corners as a THREE.Shape (or a hole path). */
export function roundedRect(path, left, bottom, width, height, r) {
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

/** Copies one three.js geometry into the glTF document as a named node with one material. */
export function addMesh(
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

/** A plain PBR material; one per distinct surface (FRONTEND_PLAN 4.3). */
export function material(doc, name, color, { roughness = 0.7, metalness = 0, alpha } = {}) {
  const m = doc
    .createMaterial(name)
    .setBaseColorFactor([...color, alpha ?? 1])
    .setRoughnessFactor(roughness)
    .setMetallicFactor(metalness);
  if (alpha !== undefined) m.setAlphaMode('BLEND');
  return m;
}

/** Welds, Draco-compresses and writes the GLB, then prints its triangle count. */
export async function writeModel(doc, out) {
  const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.encoder': await draco3d.createEncoderModule(),
    'draco3d.decoder': await draco3d.createDecoderModule(),
  });
  await doc.transform(weld(), draco());
  await io.write(out, doc);
  const triangles = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
  console.log(`${out}: ${triangles} triangles`);
}
