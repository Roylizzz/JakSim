import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferAttribute } from 'three';
import { initMath } from '../src/core/math.js';
import { buildVehicleGeometries } from '../src/sim/traffic-models.js';
import { indexStaticTriangles } from '../src/world/index-static-triangles.js';

test('vehicle indexing preserves every triangle and shader attribute bit for bit across all LODs', t => {
  const ctx = {};
  initMath(ctx);
  const models = buildVehicleGeometries({
    colorize: ctx.colorize,
    fillAttr(g, name, size, values) {
      const data = new Float32Array(g.attributes.position.count * size);
      for (let i = 0; i < data.length; i += size) data.set(values, i);
      g.setAttribute(name, new BufferAttribute(data, size));
    }
  });
  for (const [parked, moving] of [[models.motoParked, models.moto], [models._motoParkedBox, models._motoBox]]) {
    parked.computeBoundingBox();
    moving.computeBoundingBox();
    assert.ok(parked.boundingBox.max.y < 1.35 && moving.boundingBox.max.y > 1.65);
    assert.ok(Math.abs(parked.boundingBox.min.y) < .01);
    const pos = parked.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getX(i) < .42) assert.ok(pos.getY(i) < 1, 'seat must be empty at both zoom levels');
    }
  }
  let before = 0, after = 0, bytes = 0, packed = 0;
  const size = g => Object.values(g.attributes).reduce((n,a) => n + a.array.byteLength, g.index?.array.byteLength || 0);
  for (const [name,g] of Object.entries(models)) {
    const original = g.index ? g.toNonIndexed() : g.clone();
    before += g.attributes.position.count;
    bytes += size(g);
    indexStaticTriangles(g, 12);
    after += g.attributes.position.count;
    packed += size(g);
    const unpacked = g.index ? g.toNonIndexed() : g;
    for (const [key, attr] of Object.entries(original.attributes)) {
      assert.deepEqual(new Uint8Array(unpacked.attributes[key].array.buffer), new Uint8Array(attr.array.buffer), name + '/' + key);
    }
  }
  t.diagnostic(JSON.stringify({ models: Object.keys(models).length, before, after, bytes, packed }));
  assert.ok(after < before && packed < bytes);
});

test('large architectural batches preserve quantized normals, color and per-face values', async () => {
  const { BufferGeometry } = await import('three');
  const g = new BufferGeometry(), n = 72000;
  const p = new Float32Array(n * 3), normal = new Int8Array(n * 3), color = new Uint8Array(n * 3);
  const mat = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    p[i*3] = Math.floor(i/6);
    p[i*3+1] = [0,1,0,0,1,1][i%6];
    p[i*3+2] = [0,0,1,1,0,1][i%6];
    normal[i*3] = -127;
    color[i*3] = 249;
    mat[i*4] = 0.85;
  }
  normal[9] = 127;
  color[30] = 2;
  mat[15*4] = 0.85001;
  g.setAttribute('position',new BufferAttribute(p,3));
  g.setAttribute('normal',new BufferAttribute(normal,3,true));
  g.setAttribute('color',new BufferAttribute(color,3,true));
  g.setAttribute('aArchM',new BufferAttribute(mat,4));
  indexStaticTriangles(g);
  assert.equal(g.index.count, n);
  assert.equal(g.attributes.position.count, 48003);
  const result = g.toNonIndexed().attributes;
  assert.deepEqual(result.position.array,p);
  assert.deepEqual(result.normal.array,normal);
  assert.deepEqual(result.color.array,color);
  assert.deepEqual(result.aArchM.array,mat);
});
