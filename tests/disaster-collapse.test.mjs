import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { advanceBody, bodyGeometry, collapseMode, createCollapses, CRUSH, G, toppleAccel } from '../src/disaster/collapse-view.js';

const square = (cx, cz, h) => [[[cx - h, cz - h], [cx + h, cz - h], [cx + h, cz + h], [cx - h, cz + h]]];

function fakeCtx() {
  const added = [];
  const scope = { trackMaterial: m => m, trackGeometry: g => g, dispose() { this.disposed = true; } };
  return { added, scene: { add: m => { added.push(m); m.removeFromParent = () => added.splice(added.indexOf(m), 1); } },
    resources: { createScope: () => scope } };
}

const record = (over = {}) => ({
  id: 'w1', state: 3, cutY: 4, pressure: 0.7, pitch: 3.5, facing: 'concrete', seed: 99, dx: 1, dz: 0,
  entity: { id: 'w1', rings: square(0, 0, 6), y0: 0, y1: 60 }, ...over,
});

test('a block only tips once its centre of mass passes the base edge', () => {
  const L = 40, w = 12, alpha = Math.atan2(w, L);
  assert.ok(Math.abs(toppleAccel(alpha, L, w)) < 1e-12);
  assert.ok(toppleAccel(alpha - 0.1, L, w) < 0);
  assert.ok(toppleAccel(alpha + 0.1, L, w) > 0);
  // Taller blocks of the same width accelerate more slowly about the edge.
  assert.ok(toppleAccel(alpha + 0.5, 80, w) < toppleAccel(Math.atan2(w, 20) + 0.5, 20, w));
});

test('failure mode follows the solver: slender failed towers topple, crowns shed, low ones pancake', () => {
  assert.equal(collapseMode({ state: 3, pressure: 0.6 }, 50, 12), 'topple');
  assert.equal(collapseMode({ state: 3, pressure: 0.2 }, 50, 12), 'pancake');
  assert.equal(collapseMode({ state: 2, pressure: 0.9 }, 50, 12), 'shed');
  assert.equal(collapseMode({ state: 4, pressure: 0.9 }, 8, 12), 'pancake');
});

test('a pancake falls under crush-reduced gravity, takes seconds, then frees itself', () => {
  const b = { mode: 'pancake', t: 0, theta: 0, omega: 0, drop: 0, vy: 0, L: 30, w: 20, alpha: 0, maxTheta: 0.05, lag: 0, sink: 2, duration: Math.sqrt(2 * 32 / (G * CRUSH)) + 0.6 };
  for (let i = 0; i < 60; i++) advanceBody(b, 1 / 60);
  assert.ok(Math.abs(b.drop - 0.5 * G * CRUSH * 1) < 0.2, `drop ${b.drop}`);
  assert.equal(b.done, false);
  let t = 1;
  while (!b.done && t < 20) { advanceBody(b, 1 / 60); t += 1 / 60; }
  assert.ok(t > 3 && t < 5, `done after ${t}`);
});

test('body geometry spans exactly the released band, inset inside the footprint', () => {
  const g = bodyGeometry(square(10, -5, 8), 12, 47, 3.5);
  assert.equal(g.count, 10);
  for (let i = 0; i < g.positions.length; i += 3) {
    const [x, y, z] = [g.positions[i], g.positions[i + 1], g.positions[i + 2]];
    assert.ok(y >= 12 - 1e-4 && y <= 47 + 1e-4);
    assert.ok(Math.abs(x - 10) < 8 && Math.abs(z + 5) < 8);
  }
  assert.ok(Math.max(...g.bands) === g.count - 1);
  assert.equal(bodyGeometry(square(0, 0, 4), 0, 300, 3).count, 14);
});

test('a toppling tower leans downwind about its leeward edge and is cleaned up', () => {
  const ctx = fakeCtx();
  const sim = { effects: { calls: 0, billow() { this.calls++; } } };
  const falls = createCollapses(ctx, sim);
  const b = falls.release(record(), 60);
  assert.equal(b.mode, 'topple');
  assert.equal(ctx.added.length, 1);
  const top = new Vector3(0, 60, 0);
  for (let i = 0; i < 90; i++) { falls.step(1 / 60); falls.render(); }
  const moved = top.clone().applyMatrix4(ctx.added[0].matrix);
  assert.ok(moved.x > 1, `top moved downwind ${moved.x}`);
  assert.ok(moved.y < 60);
  assert.ok(sim.effects.calls > 0, 'dust leaves the crush plane');
  for (let i = 0; i < 60 * 12 && falls.bodies.length; i++) falls.step(1 / 60);
  assert.equal(falls.bodies.length, 0);
  assert.equal(ctx.added.length, 0);
});

test('releases are bounded (lower on mobile) and reset clears them', () => {
  const lite = createCollapses({ ...fakeCtx(), CFG: { mobileLite: true } }, {});
  for (let i = 0; i < 60; i++) lite.release(record({ id: `m${i}`, state: 4, cutY: 0 }), 20);
  assert.equal(lite.stats().falling, 40);
  const ctx = fakeCtx();
  const falls = createCollapses(ctx, {});
  for (let i = 0; i < 140; i++) falls.release(record({ id: `w${i}`, state: 4, cutY: 0 }), 20);
  assert.equal(falls.stats().falling, 128);
  assert.equal(falls.stats().dropped, 12);
  assert.equal(falls.release(record({ cutY: 59.5 }), 60), null, 'a sliver does not spawn a body');
  falls.reset();
  assert.equal(ctx.added.length, 0);
  assert.deepEqual(falls.stats(), { falling: 0, resting: 0, spawned: 0, dropped: 0, sections: 0, ghostBatches: 0, capBatches: 0, ghostVertices: 0 });
});
