import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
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

test('a leaning block hinges to its angle, settles into the crushed storey and stays standing', () => {
  const b = { mode: 'lean', lean: true, persist: true, t: 0, theta: 0, omega: 0.3, drop: 0, vy: 0, L: 60, w: 20, alpha: Math.atan2(20, 60),
    maxTheta: 0.18, restDrop: 1.6, lag: 0, sink: 2, duration: 5, crumble: 0 };
  let t = 0;
  while (!b.rest && t < 10) { advanceBody(b, 1 / 60); t += 1 / 60; }
  assert.ok(b.rest, 'comes to rest');
  assert.ok(Math.abs(b.theta - 0.18) < 1e-9, `leans ${b.theta}`);
  assert.ok(b.drop <= 1.6 + 1e-9, `sags only into the storey ${b.drop}`);
  assert.equal(b.done, false, 'never freed: it stays in the skyline');
  assert.ok(b.crumble <= 0.24);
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
  assert.deepEqual(falls.stats(), { falling: 0, resting: 0, spawned: 0, dropped: 0, evicted: 0, sections: 0, ghostBatches: 0, capBatches: 0, ghostVertices: 0 });
});

test('a full pool hands its slot to a collapse in frame, not one behind the camera', () => {
  const cam = new PerspectiveCamera(50, 1.6, 1, 5000);
  cam.position.set(0, 300, 600); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const billows = [];
  const falls = createCollapses({ ...fakeCtx(), state: { cam } }, { time: 0, effects: { billow: (...a) => billows.push(a) } });
  const at = (id, x, z) => record({ id, state: 4, cutY: 0, entity: { id, rings: square(x, z, 6), y0: 0, y1: 20 } });
  for (let i = 0; i < 128; i++) falls.release(at(`behind${i}`, (i % 16) * 20, 2000 + Math.floor(i / 16) * 20), 20);
  assert.equal(falls.stats().falling, 128);
  assert.ok(falls.release(at('seen', 0, 0), 20), 'the visible collapse gets a body');
  assert.equal(falls.stats().evicted, 1);
  assert.equal(billows.length, 1, 'the evicted fall ends in dust, not a pop');
  assert.equal(falls.release(at('behind-late', 0, 2600), 20), null, 'no churn among equally hidden ones');
});

test('a released shaft contacts a neighbouring facade and follows later loss of ground support', () => {
  let floor=0, contacts=0, landings=0;
  const ctx={...fakeCtx(),getGroundY:()=>floor,analyticalPicker:{buildingsInBox(){}}};
  const sim={sweep(a,b,r,source){
    if (b.x<19) return null;
    assert.equal(source.entityId,'w1');
    return {targetId:'w2'};
  },fragmentContact(p,hit) {
    assert.equal(hit.targetId,'w2');
    assert.ok(p.speed.x>0);
    contacts++;
  },landing(){landings++;}};
  const falls=createCollapses(ctx,sim);
  const b=falls.release(record({state:4,cutY:0,arch:{mode:'topple',persist:true}}),60);
  for(let i=0;i<1200;i++) falls.step(1/60);
  assert.ok(b.rest);
  assert.equal(contacts,1);
  floor=-6;
  falls.step(1/60);
  assert.ok(!b.rest && b.drop>0 && b.drop<6);
  for(let i=0;i<180;i++) falls.step(1/60);
  assert.ok(b.rest && b.py-b.drop===floor);
  assert.equal(landings,1);
  falls.reset();
});

test('a section whose stump fails under it never hangs in the air: it free-falls onto what is left', () => {
  const rings = [[[0, 0], [20, 0], [20, 20], [0, 20]]];
  const entity = { id: 'f', rings, x0: 0, x1: 20, z0: 0, z1: 20, y0: 0, y1: 90 };
  const ledger = { entities: new Map() };
  const ctx = { scene: { add() {} }, getGroundY: () => 0, resources: { createScope: () => ({ trackGeometry: g => g, trackMaterial: m => m, dispose() {} }) } };
  const falls = createCollapses(ctx, { ledger, time: 0 });
  const first = { id: 'f', state: 3, cutY: 40, pressure: .9, pitch: 3.5, facing: 'concrete', seed: 3, dx: 1, dz: 0, arch: { mode: 'topple' }, entity };
  ledger.entities.set('f', first);
  const b = falls.release(first, 90, { x: -50, z: 10 });
  assert.ok(b && !b.lean, `released as ${b?.mode}`);
  for (let i = 0; i < 20; i++) falls.step(1 / 60);
  assert.ok(b.py - b.drop >= 40 - 1e-6, 'supported by its stump while that stands');
  // The stump goes to the ground: the hinge must not stay at 40 m.
  ledger.entities.set('f', { ...first, state: 4, cutY: 0 });
  let t = 0;
  while (b.py - b.drop > 0.3 && t < 4) { falls.step(1 / 60); t += 1 / 60; }
  assert.ok(t < Math.sqrt(2 * 40 / G) + .3, `fell in ${t.toFixed(2)} s, about free-fall time`);
});
