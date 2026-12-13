import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { splitGeometryByGrid, landmarkDrawGroups } from '../src/world/spatial-split.js';

const tri = (x, z) => [x, 0, z, x + 2, 0, z, x, 3, z + 2];
function soup(origins) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(origins.flatMap(([x, z]) => tri(x, z)));
  const nrm = new Int8Array(pos.length), col = new Uint8Array(pos.length);
  for (let i = 0; i < pos.length / 3; i++) { nrm[i * 3 + 1] = 127; col.set([i % 251, (i * 7) % 251, (i * 13) % 251], i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  return g;
}
const triangles = g => {
  const p = g.attributes.position.array, c = g.attributes.color.array, out = [];
  for (let t = 0; t < p.length / 9; t++) out.push(`${[...p.subarray(t * 9, t * 9 + 9)].join(',')}|${[...c.subarray(t * 9, t * 9 + 9)].join(',')}`);
  return out;
};

test('a city-wide triangle soup splits into per-cell geometries without losing or altering a triangle', () => {
  // Cells are 1024 m: two triangles near the origin, one 3 km east, one 2 km south, one straddling a cell edge.
  const src = soup([[10, 10], [500, 900], [3100, 40], [20, 2100], [1023, 10]]);
  const parts = splitGeometryByGrid(src, 1024);
  assert.equal(parts.length, 3);
  assert.deepEqual(parts.map(g => g.attributes.position.count / 3).sort(), [1, 1, 3]);
  assert.deepEqual(parts.flatMap(triangles).sort(), triangles(src).sort(), 'same triangles, same colours, whole');
  for (const g of parts) {
    assert.ok(g.attributes.normal.array instanceof Int8Array && g.attributes.normal.normalized, 'quantised attributes keep their type');
    assert.equal(g.attributes.color.itemSize, 3);
    assert.ok(g.boundingSphere.radius < 1024, `a cell must be cullable, radius ${g.boundingSphere.radius}`);
  }
  // The straddling triangle (x 1023..1025) belongs to exactly one cell: its centroid's.
  const east = parts.find(g => g.attributes.position.count === 3 && g.attributes.position.array[0] > 3000);
  assert.ok(east, 'the far east triangle sits alone in its cell');
});

test('geometry that cannot or need not be split is left alone', () => {
  assert.equal(splitGeometryByGrid(soup([[10, 10], [300, 300]]), 1024), null, 'one cell: nothing to gain');
  const indexed = soup([[10, 10], [3100, 40]]);
  indexed.setIndex([0, 1, 2, 3, 4, 5]);
  assert.equal(splitGeometryByGrid(indexed, 1024), null, 'indexed geometry is not handled');
});

test('dense landmark batches keep their LOD key and every primitive exactly once', () => {
  const parts = [[0,0],[950,900],[0,900],[930,0],[20,20]].map(([x,z])=>{
    const g = soup(Array(2600).fill([x,z]));
    g.computeBoundingBox();
    return g;
  });
  const batches = [...landmarkDrawGroups(new Map([['0,0', parts.slice()]]))];
  assert.equal(batches.length,4);
  assert.ok(batches.every(([key]) => key==='0,0'));
  const all = batches.flatMap(([,group]) => group);
  assert.equal(all.length,parts.length);
  assert.deepEqual(new Set(all),new Set(parts));
  assert.deepEqual(batches[0][1], [parts[0],parts[4]]);
  const sparse = new Map([['0,0',parts.slice(0,2)]]);
  assert.deepEqual([...landmarkDrawGroups(sparse)],[...sparse]);
  const camera = new THREE.OrthographicCamera(-60,60,60,-60,1,2000);
  camera.position.set(0,1000,0); camera.up.set(0,0,-1); camera.lookAt(0,0,0); camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const visible = batches.filter(([,group]) => {
    const box = new THREE.Box3();
    for (const g of group) box.union(g.boundingBox);
    return frustum.intersectsSphere(box.getBoundingSphere(new THREE.Sphere()));
  });
  assert.equal(visible.length,1);
  assert.deepEqual(visible[0][1],[parts[0],parts[4]]);
});
