import test from 'node:test';
import assert from 'node:assert/strict';
import { initMath, mulberry } from '../src/core/math.js';
import { initFacadeModules } from '../src/world/buildings/facade-modules.js';
import { createBuildingReplay } from '../src/world/buildings/osm-buildings.js';
import { createTileStreamManager } from '../src/world/tile-stream-manager.js';

test('protected residents never exceed either cap, including during disposal', () => {
  const released = [];
  const ctx = {resources: { disposeScope(id) {
    released.push(id);
    assert.equal(add('nested', 1), false);
  }}};
  const m = createTileStreamManager(ctx, {maxResident: 3, maxResidentBytes: 12});
  const add = (id, size) => m.registerResidentTile(id, id, 0, 0, 1, [], size);
  m.pump(0, 0);
  assert.equal(add(0, 4), true);
  assert.equal(add(0, 4), false);
  assert.equal(add(1, 9), false);
  assert.equal(add(1, 3), true);
  assert.equal(add(2, 2), true);
  for (let i = 3; i < 103; i++) assert.equal(add(i, 1), false);
  assert.equal(m.getStats().residentBytes, 9);
  assert.equal(m.getStats().residentTiles, 3);
  assert.deepEqual(released, []);
  m.pump(5000, 0);
  for (const b of [-1, Infinity, NaN, 13]) assert.equal(add('bad', b), false);
  assert.equal(add(3, 10), true);
  assert.equal(m.getStats().residentBytes, 12);
  assert.deepEqual(released, [0,1]);
});

test('zero budget never dispatches, flush cannot count a yield as a publication', () => {
  let calls = 0;
  const m = createTileStreamManager({});
  m.enqueueTask('x', 0, 0, 1, () => ++calls > 1);
  m.pump(0, 0, 0);
  assert.equal(calls, 0);
  m.flushAll();
  assert.equal(m.pendingCount, 1);
  assert.equal(m.getStats().completed, 0);
  m.flushAll();
  assert.equal(m.getStats().completed, 1);
});

test('sliced sanitization and bounds match direct GB including bad coordinates and floors', () => {
  const ctx = {PARCEL_ASSETS_PROMISE: Promise.resolve(null)};
  initMath(ctx);
  initFacadeModules(ctx);
  const rng = mulberry(443);
  for (const n of [341,342,750,1300]) {
    const ops = [], direct = new ctx.GB();
    for (let i = 0; i < n; i++) {
      const x = Math.fround(rng()*100-50), y = Math.fround(rng()*100);
      const ring = [[x,y],[x+4,y],[x+4,y+3],[x,y+3]].map(p => p.map(Math.fround));
      const height = i % 37 ? rng()*30 : NaN;
      const info = [i, 1, i % 11 ? 0 : Infinity, 12];
      direct.walls(ring, 0, height, info, i % 5);
      ops.push([2,new Float32Array(ring.flat()),0,height,info,i%5]);
    }
    let published, released = 0;
    const step = createBuildingReplay(ops,ctx.GB,{},{},g => { published = g; },() => released++);
    let yields = 0;
    while (!step(-1)) {
      assert.ok(++yields < 1000);
      assert.equal(published, undefined);
      assert.equal(released, 0);
    }
    assert.equal(released, 1);
    if (n*24 > 8192) assert.ok(yields > Math.ceil(n/8));
    const expected = direct.build();
    for (const [key, attr] of Object.entries(expected.attributes)) {
      const actual = published.attributes[key];
      assert.deepEqual(actual.array, attr.array);
      assert.equal(actual.array.byteLength, actual.array.buffer.byteLength);
    }
    assert.deepEqual(published.boundingSphere, expected.boundingSphere);
    assert.deepEqual(published.boundingBox, expected.boundingBox);
  }
});
