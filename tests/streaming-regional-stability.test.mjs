import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { PlaceStreamer } from '../src/world/buildings/place-streamer.js';
import { createCityBuildField } from '../src/core/city-build-field.js';

function denseStreamer() {
  const s = new PlaceStreamer({ scene: new Scene() }, {
    cellSize: 210, maxCells: 4, pre: {}, mats: {}, emitBuildingDetail() {},
  });
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
    s.indexBuildings([{ c: [(x + 0.5) * 210, (z + 0.5) * 210] }]);
  }
  return s;
}
function settle(s, x, z, frames = 40) {
  for (let i = 0; i < frames; i++) s.update(x, z, 1, false, 720);
}

test('production ultra cap: stationary Tier B detail settles without rebuilding or overrunning four cells', () => {
  const s = denseStreamer();
  settle(s, 0, 0);
  assert.equal(s.active.size, 4);
  assert.equal(s.builtCount, 4);
  assert.equal(s.evictedCount, 0);
  settle(s, 630, 0);
  assert.equal(s.active.size, 4);
  assert.equal(s.builtCount, 8);
  assert.equal(s.evictedCount, 4);
  for (const c of s.active.values()) assert.ok(Math.hypot(c.cx - 630, c.cz) < 150);
});

test('overlapping regional packs arm new cells without rewinding a partially risen cell', () => {
  const f = createCityBuildField({ x0: 0, z0: 0, w: 800, d: 800, size: 8, riseDurationSec: 1 });
  const a = [2, 2, 2, 2], b = [2, 2, 3, 2];
  f.markColdOffscreen(a);
  f.beginFrame(); f.noteVisibleMesh(a, false); f.step(0.1, () => true);
  const progress = f.data[18];
  assert.ok(progress > 0 && progress < 255);
  f.step(0.1, () => false);
  assert.equal(f.markColdOffscreen(b), true);
  assert.equal(f.data[18], progress);
  assert.equal(f.data[19], 0);
  assert.equal(f.getActiveCount(), 2);
  assert.equal(f.markColdOffscreen(b), false);
  for (let n = 0; n < 15; n++) f.step(0.1, () => true);
  assert.equal(f.isRevealed(18), true);
  assert.equal(f.isRevealed(19), true);
});

test('near-tied place cells do not trade residency on camera jitter or a temporary overview', () => {
  const s = denseStreamer();
  s.maxCells = 1;
  settle(s, -1, 105);
  const first = [...s.active.keys()][0];
  for (let i = 0; i < 30; i++) {
    s.update(1, 105, 0.3, false, 720);
    assert.equal(s.root.visible, false);
    settle(s, i % 2 ? -1 : 1, 105, 1);
  }
  assert.deepEqual([...s.active.keys()], [first]);
  assert.equal(s.evictedCount, 0);
  settle(s, 105, 105);
  assert.deepEqual([...s.active.keys()], ['0,0']);
});

test('late deferred part indexing invalidates baked cells so merged parts rebuild', () => {
  const s = denseStreamer();
  settle(s, 0, 0);
  assert.equal(s.active.size, 4);
  assert.ok(s.active.has('0,0'));
  assert.equal(s.cells.get('0,0').list.length, 1);
  const builtBefore = s.builtCount;
  s.indexBuildings([{ c: [105, 105] }]);
  assert.equal(s.cells.get('0,0').list.length, 2, 'merged list keeps the original and the deferred part');
  assert.equal(s.active.has('0,0'), false, 'baked cell must be invalidated, not left permanently stale');
  assert.equal(s.cells.get('0,0').version, 1);
  assert.equal(s.invalidatedCount, 1);
  assert.equal(s.evictedCount, 0, 'invalidation is not eviction churn');
  settle(s, 105, 105);
  assert.ok(s.active.has('0,0'), 'invalidated cell rebuilds when the camera returns');
  assert.ok(s.builtCount > builtBefore);
  assert.equal(s.cells.get('0,0').list.length, 2, 'rebuild emits the merged list');
});

test('repeat late indexing is idempotent per cell batch and does not lose earlier deferred parts', () => {
  const s = denseStreamer();
  settle(s, 0, 0);
  s.indexBuildings([{ c: [100, 100] }, { c: [110, 110] }]);
  assert.equal(s.cells.get('0,0').version, 1, 'one batch invalidates a cell once');
  assert.equal(s.cells.get('0,0').list.length, 3);
  s.indexBuildings([{ c: [104, 104] }]);
  assert.equal(s.cells.get('0,0').version, 2);
  assert.equal(s.cells.get('0,0').list.length, 4);
  settle(s, 105, 105);
  assert.ok(s.active.has('0,0'));
});

test('near detail rises once over 300 ms, including when the frame has no streaming budget', t => {
  let time = 0;
  t.mock.method(performance,'now',()=>time);
  const s = denseStreamer();
  const cell = s.cells.get('0,0');
  s.ctx.state = {_frameStreamBudgetMs:0};
  s.update(105,105,1,false,720);
  assert.equal(s._activateWorkerCell({cell, res: { matResults: [] }}, 105, 105), true);
  const rec = s.active.get(cell.key);
  assert.equal(rec.group.matrix.elements[5], .02);
  time = 150;
  s.update(105,105,1,false,720);
  assert.ok(rec.group.scale.y > .85 && rec.group.scale.y < 1);
  time = 300;
  s.update(105,105,1,false,720);
  assert.equal(rec.group.matrix.elements[5], 1);
  s._releaseCell(cell.key,rec);
  s._activateWorkerCell({cell,res:{matResults:[]}},105,105);
  assert.equal(s.active.get(cell.key).group.scale.y,1);
});

test('sync path animates too, while reduced motion and distant prefetch mount at full height',()=>{
  const s=denseStreamer();
  // Under concurrent builds even an empty bake can yield at the frame budget.
  for (let i=0;i<10 && !s.active.has('0,0');i++) s.update(105,105,1,false,720);
  assert.equal(s.active.get('0,0').group.scale.y,.02);
  for (const key of ['3,0','1,0']) {
    s.ctx.REDUCED=key==='1,0';
    s._activateWorkerCell({cell:s.cells.get(key),res:{matResults:[]}},105,105);
    assert.equal(s.active.get(key).group.scale.y,1);
  }
});

test('prefetch preserves first-view rise; held and decompressing cells wait', () => {
  const f = createCityBuildField({x0: 0, z0: 0, w: 800, d: 800, size: 8});
  f.markColdOffscreen([0,0,4,0]);
  f.holdRegionBox(301, 1, 399, 99);
  f.beginFrame();
  f.noteVisibleMesh([1,0,4,0], false);
  f.noteVisibleMesh([2,0,2,0], true);
  const res = f.step(0.016, () => false);
  assert.deepEqual([...f.data.slice(0,5)], [0,0,0,0,0]);
  assert.equal(res.activeInView, false);
  assert.equal(f.consumeShadowMilestone(), false);
  assert.equal(f.isRevealed(1), false);
  f.step(0.016, () => true);
  assert.ok(f.data[1] > 0 && f.data[1] < 255);
  assert.equal(f.data[2],0);
  assert.equal(f.data[3],0);
  assert.ok(f.data[4] > 0 && f.data[4] < 255);
});
