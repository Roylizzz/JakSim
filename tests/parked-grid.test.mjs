import test from 'node:test';
import assert from 'node:assert/strict';
import { createParkedGrid, dressParked } from '../src/sim/parked-cars.js';

function rebuild(list) {
  const grid = new Map();
  for (const p of list) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    const key = ((Math.floor(p.x / 240) + 1024) << 12) | (Math.floor(p.z / 240) + 1024);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(dressParked(p));
  }
  return grid;
}

test('streamed batches match full rebuild, including dressing and bucket order', () => {
  const sync = createParkedGrid(), list = [null, { x: NaN, z: 0 }];
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 20; j++) list.push({ x: (i - 10) * 240 + j, z: -j, kind: j % 3 ? 'car' : 'motoOjol' });
    const ref = rebuild(structuredClone(list));
    assert.deepEqual(sync(list), ref);
    const first = sync(list).values().next().value;
    assert.equal(sync(list).values().next().value, first);
  }
  list.length = 7;
  assert.deepEqual(sync(list), rebuild(structuredClone(list)));
  list[6] = { x: 500, z: 500 };
  assert.deepEqual(sync(list), rebuild(structuredClone(list)));
  const other = list.map(() => ({ x: 1, z: 1 }));
  assert.deepEqual(sync(other), rebuild(structuredClone(other)));
  assert.equal(sync(null).size, 0);
});

test('appends do not revisit older anchors', () => {
  const sync = createParkedGrid();
  let reads = 0;
  const list = [{ get x() { reads++; return 1; }, z: 1 }];
  const bucket = sync(list).values().next().value;
  reads = 0;
  list.push({ x: 1, z: 2 });
  assert.equal(sync(list).values().next().value, bucket);
  assert.equal(bucket.length, 2);
  assert.equal(reads, 0);
});
