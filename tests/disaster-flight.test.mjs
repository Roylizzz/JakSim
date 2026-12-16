import './meteor-fixed-flight.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { OrthographicCamera, PerspectiveCamera } from 'three';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { initMath } from '../src/core/math.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { PROFILES, STEP } from '../src/disaster/meteor.js';

function city() {
  const ctx = { state: {}, SX0: -2000, SZ0: -2000, SX1: 2000, SZ1: 2000,
    getGroundY: () => 0, terrain: { raycastHeight: (x, y, z, dx, dy, dz, p) => p.set(x-y*dx/dy, 0, z-y*dz/dy) },
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } } };
  initMath(ctx);
  ctx.analyticalPicker = createAnalyticalPicker(ctx);
  const sim = createSimulation(ctx);
  sim.install('terrain', { blocked: () => false, waterAt: () => false });
  sim.install('debris', {});
  return { ctx, sim };
}

function fly(size, stride, seed = 81) {
  const { sim } = city();
  assert.ok(sim.launch(size, { x: 0, y: 0, z: 0 }, seed));
  assert.equal(sim.launch(size, { x: 1, y: NaN, z: 1 }), false);
  for (let t = 0; t < 600; t += stride) sim.advanceFrame(STEP * stride);
  assert.equal(sim.projectiles.length, 0);
  const main = sim.ledger.impacts.find(e => !e.secondary);
  assert.ok(Math.hypot(main.x, main.z) < 1.5);
  return sim.ledger.impacts;
}

test('identical seeded contacts independent of frame cadence; different envelopes and off-axis secondary craters', () => {
  let last = 0;
  for (const size of ['kecil', 'besar', 'raksasa']) {
    const hits = fly(size, 1);
    assert.deepEqual(hits, fly(size, 3));
    assert.notDeepEqual(hits, fly(size, 2, 83));
    assert.ok(hits.some(h => h.secondary && Math.hypot(h.x, h.z) > 10));
    const e = hits.find(h => !h.secondary);
    assert.ok(e.crater > last && e.reach < 600);
    last = e.crater;
  }
});

test('ablation and each breakup conserve or lose mass, never conjure scattered fragments', () => {
  const { sim } = city();
  sim.launch('raksasa', { x: 0, y: 0, z: 0 }, 16);
  const seen = new Set();
  for (let i = 0; i < 250; i++) {
    const mass = sim.projectiles.reduce((sum, p) => sum + p.mass, 0);
    sim.advanceFrame(STEP);
    assert.ok(sim.projectiles.reduce((sum,p) => sum + p.mass, 0) <= mass + 1e-8);
    const parent = sim.projectiles[0];
    for (const p of sim.projectiles) if (p.secondary && !seen.has(p.id)) {
      assert.ok(Math.hypot(p.x - parent.x, p.y - parent.y, p.z - parent.z) <= parent.radius);
      seen.add(p.id);
    }
  }
  assert.equal(seen.size, 11);
});

test('a swept contact cannot tunnel through a thin wall; courtyards remain empty and damage changes the collider', () => {
  const { ctx, sim } = city();
  const rings = [[[-10,-10],[10,-10],[10,10],[-10,10]], [[-9,-9],[-9,9],[9,9],[9,-9]]];
  ctx.addFeat('b', Object.freeze({ id: 'courtyard', h: 20, _rings: rings }), [0,0], 24);
  const across = () => sim.sweep({x:-80, y:18, z:0}, {x:80, y:18, z:0}, 1);
  assert.equal(across().x, -11);
  assert.equal(sim.sweep({x:0,y:40,z:0}, {x:0,y:-10,z:0}, 2).fid, -1);
  assert.equal(sim.query(0, 0, 50).length, 1);
  sim.damage({id:'courtyard', fid:0, state:3, cutY:5}, {});
  assert.equal(across(), null);
  sim.reset();
  assert.equal(across().fid, 0);
});

test('orthographic and perspective picks hit the surviving roof, then terrain after collapse', () => {
  const { ctx, sim } = city();
  ctx.addFeat('b', {id:'roof', h:25, _ring:[[-30,-30],[30,-30],[30,30],[-30,30]]}, [0,0], 25);
  for (const cam of [new OrthographicCamera(-40,40,30,-30,.1,400),new PerspectiveCamera(45,4/3,.1,400)]) {
    ctx.state.cam = cam;
    cam.position.set(0,120,40);
    cam.lookAt(0,0,0);
    cam.updateMatrixWorld();
    const point = () => sim.pick(400,300);
    assert.ok(Math.abs(point().y - 25) < 1e-5);
    sim.damage({id:'roof',fid:0,state:3,cutY:7}, {});
    assert.ok(Math.abs(point().y - 7) < 1e-5);
    sim.damage({id:'roof',fid:0,state:4,cutY:0}, {});
    assert.equal(point().fid, -1);
    sim.reset();
  }
});

test('water contact uses the moving local surface rather than sea level or the crater bed', () => {
  const { sim } = city();
  let level = 3.7;
  sim.terrain.waterAt = () => true;
  sim.terrain.waterY = () => level;
  const drop = () => sim.sweep({ x: 0, y: 10, z: 0 }, { x: 0, y: -5, z: 0 }, 1);
  assert.equal(drop().y, level);
  level = 2.1;
  assert.equal(drop().y, level);
  assert.equal(drop().water, true);
});

test('delayed pressure pulse, settled road obstacle and full ledger reset', () => {
  const { sim } = city();
  sim.launch('besar', {x:0,y:0,z:0}, 22);
  while (!sim.ledger.impacts.length) sim.advanceFrame(STEP);
  const e = sim.ledger.impacts[0], field = () => sim.field(e.x + e.speed, e.z, {});
  assert.equal(field().p, 0);
  sim.ledger.debris.push({x:15.9,z:7,sx:2,sz:3});
  for (let i = 0; i < 62; i++) sim.advanceFrame(STEP);
  assert.ok(field().x > 0 && field().p <= 1);
  assert.ok(sim.blocked(16.1,7));
  sim.reset();
  assert.equal(sim.blocked(16.1,7),false);
  assert.equal(field().p,0);
  assert.ok(Object.values(sim.stats().ledger).every(n => n === 0));
});

test('interactive approaches vary after reset and the logged seed reproduces the exact path', () => {
  const { sim } = city(), target = { x: 0, y: 0, z: 0 };
  for (const size of Object.keys(PROFILES)) {
    let angle, minSlope = Infinity, maxSlope = 0;
    for (let i = 0; i < 32; i++) {
      assert.ok(sim.launch(size, target));
      const { x, y, z, vx, vy, vz } = sim.projectiles[0];
      const next = Math.atan2(vz,vx), slope = Math.hypot(x,z)/y;
      assert.ok(y >= sim.profiles[size].altitude && y <= sim.profiles[size].altitude*1.17);
      if (angle != null) assert.ok(Math.cos(next-angle) <= .450001);
      angle = next;
      minSlope = Math.min(minSlope,slope);
      maxSlope = Math.max(maxSlope,slope);
      const seed = sim.ledger.launches[0].seed;
      sim.reset();
      sim.launch(size, target, seed);
      const p = sim.projectiles[0];
      assert.deepEqual([p.x,p.y,p.z,p.vx,p.vy,p.vz], [x,y,z,vx,vy,vz]);
      sim.advanceFrame(sim.profiles[size].flight+.1);
      const main = sim.ledger.impacts.find(e => !e.secondary);
      assert.ok(main && Math.hypot(main.x,main.z) < 2);
      sim.reset();
    }
    assert.ok(maxSlope-minSlope > .45);
  }
});

test('rapid mixed launches keep every primary, even beyond the terrain cut budget', () => {
  const { sim } = city();
  const target = { x:0, y:0, z:0 };
  for (let i=0; i<40; i++) {
    assert.ok(sim.launch('kecil', target));
    assert.ok(sim.launch(i%2 ? 'localized' : 'regional', target));
  }
  assert.equal(sim.projectiles.length,40);
  assert.equal(new Set(sim.ledger.launches.map(e=>e.seed)).size,80);
  sim.advanceFrame(11);
  assert.equal(sim.ledger.impacts.filter(e=>!e.secondary).length,80);
  assert.equal(sim.ledger.zones.length,40);
  sim.dispose();
});
