import test from 'node:test';
import assert from 'node:assert/strict';
import { initFacadeModules } from '../src/world/buildings/facade-modules.js';
import { createBuildingReplay } from '../src/world/buildings/osm-buildings.js';
import { createTileStreamManager } from '../src/world/tile-stream-manager.js';

const ctx = { PARCEL_ASSETS_PROMISE: Promise.resolve(null), sanitizeGeometry: g => g };
initFacadeModules(ctx);

test('desktop tile publishes once after sliced replay; real GB output matches direct build', () => {
  const manager = createTileStreamManager({});
  const direct = new ctx.GB(), ops = [], events = [];
  const ring = [[0,0],[10,0],[10,8],[0,8]];
  for (let i = 0; i < 21; i++) {
    const info = [i,1,0,12];
    direct.meta = [i,0,0,0];
    direct.walls(ring, 0, 12, info, 3, 1);
    ops.push([0,i,0,0,0],[2,new Float32Array(ring.flat()),0,12,info,3,1]);
  }
  let geometry;
  manager.enqueueTask('A', 0, 0, 1, createBuildingReplay(ops, ctx.GB, {}, {},
    g => { geometry = g; events.push('attach'); }, () => events.push('release')));
  manager.enqueueTask('B', 900, 0, 1, () => events.push('B'));
  assert.equal(manager.pump(0, 0, 0), 0);
  assert.equal(manager.getStats().completed, 0);
  assert.equal(manager.pendingCount, 2);
  assert.deepEqual(events, []);
  assert.equal(manager.pump(900, 0, 0), 0);
  assert.deepEqual(events, []);
  manager.flushAll();
  assert.deepEqual(events, ['attach','release','B']);
  assert.equal(ops.length, 0);
  assert.equal(manager.pendingCount, 0);
  assert.equal(manager.getStats().completed, 2);
  const expected = direct.build();
  for (const key of Object.keys(expected.attributes)) {
    assert.deepEqual(geometry.attributes[key].array, expected.attributes[key].array, key);
  }
  assert.deepEqual(geometry.boundingSphere, expected.boundingSphere);
});

test('last batch can yield before atomic build; failed publication releases the field', () => {
  let released = 0;
  const step = createBuildingReplay([[0,1,2,3,4]], ctx.GB, {}, {},
    () => { throw Error('mount failed'); }, () => released++);
  assert.equal(step(-1), false);
  assert.equal(released, 0);
  assert.throws(() => step(Infinity), /mount failed/);
  assert.equal(released, 1);
});
