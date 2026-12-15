import test from 'node:test';
import assert from 'node:assert/strict';
import { createVehicleWrecks, wreckRearPose } from '../src/disaster/vehicle-wreck.js';
import { initMath } from '../src/core/math.js';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createMobility } from '../src/disaster/mobility.js';
import { createParkedGrid } from '../src/sim/parked-cars.js';

const pose = (data = {}) => ({ type: 'car', x: 0, y: 8, z: 0, h: 1.5, w: 1.75, ox: 0, oz: 0,
  base: 8, lift: 0, roll: 0, yaw: 0, ...data });

test('wreck releases old lane, blocks only its actual pose and level, and can be reset', () => {
  const moved = [], restored = [], records = [], actor = { uid: 13 };
  const ctx = { trafficHazards: { detachBody: v => moved.push(v.uid), restoreBody: v => restored.push(v.uid) } };
  const bodies = createVehicleWrecks(ctx, {}, records), w = pose();
  bodies.place(w, actor, false);
  records.push(w);
  bodies.sync();
  assert.deepEqual(moved, [13]);
  assert.equal(bodies.blocked(0, 8, 0), true);
  assert.equal(bodies.blocked(0, 0, 0), false);
  w.ox = 13.5;
  bodies.mark(w);
  bodies.sync();
  assert.deepEqual(moved, [13], 'one lane handoff');
  assert.equal(bodies.blocked(0, 8, 0), false);
  assert.equal(bodies.blocked(13.5, 8, 0), true);
  assert.equal(bodies.blocked(13.5, 8, 0, 0, w), false);
  bodies.reset();
  assert.deepEqual(restored, [13]);
  assert.equal(bodies.blocked(13.5, 8, 0), false);
  assert.equal(bodies.traffic.length, 0);
});

test('cut support wakes exactly one settled body, and does not lift it to an intact deck after falling under', () => {
  let missing = false;
  const records = [], active = [];
  const sim = { time: 1, mobility: { supportLost: (e, s, x, y) => missing && Math.abs(x) < 3 && y === 8 } };
  const bodies = createVehicleWrecks({ getGroundY: () => 0 }, sim, records);
  const pl = { L: 20, atInto(s, at) { at.set([s - 10, 0, 1, 0]); } };
  const e = { pl, lanes: [pl], yat: () => 8, r: { w: 5 } };
  const w = pose();
  bodies.place(w, { e, s: 10, lane: 0 }, false);
  records.push(w);
  bodies.recheck(records, active);
  assert.equal(active.length, 0);
  missing = true;
  sim.time = 2;
  bodies.recheck(records, active);
  assert.deepEqual(active, [w]);
  assert.equal(w.base, 0);
  assert.equal(w.lift, 8, 'world pose is continuous at the handoff');
  sim.time = 3;
  bodies.recheck(records, active);
  assert.equal(active.length, 1);
  assert.equal(bodies.groundAt(w, 4, 0), 0);
});

test('a cut edge only ejects traffic with absent support at its own elevation', () => {
  const pl = { L: 20, atInto(s, at) { at.set([s - 10, 0, 1, 0]); } };
  const deck = { _cut: true, _vehCnt: 2, pl, lanes: [pl], veh: [[{ uid: 3, s: 10 }, { uid: 8, s: 17 }]], yat: () => 8 };
  const below = { ...deck, _vehCnt: 1, veh: [[{ uid: 4, s: 10 }]], yat: () => 0 };
  const sim = { time: 1, mobility: { supportLost: (e, s, x, y) => y === 8 && Math.abs(x) < 3 } };
  const bodies = createVehicleWrecks({}, sim, []);
  const handed = [];
  bodies.cutTraffic([deck, below], (v, x, y, z, dx, dz) => handed.push([v.uid, x, y, z, dx, dz]));
  assert.deepEqual(handed, [[3, 0, 8, 0, 1, 0]]);
});

test('parked body follows its own pose and a rear section keeps moving and rolling with its cab', () => {
  const bodies = createVehicleWrecks({}, {}, []);
  const parked = pose({ x: 1, y: .12, z: 2, ox: 20 });
  bodies.place(parked, { yaw: 0, kind: 'car' }, true);
  bodies.sync();
  assert.equal(bodies.blocked(21, .12, 2), true);
  assert.equal(bodies.blocked(1, .12, 2), false);
  const rear = wreckRearPose({ rearX: -10, rearY: 0, rearZ: 1, rearYaw: -.2 }, 20, 4, 30, 0, Math.PI / 2, {});
  assert.ok(Math.abs(rear.z - 30) < 1e-9);
  assert.deepEqual([rear.x, rear.y, rear.yaw], [10, 3, -.2]);
});

test('actual mobility tick drops a car through a lost deck, never the one underneath, and resets both layers', () => {
  const ctx = { state: {}, SX0: -300, SX1: 300, SZ0: -300, SZ1: 300, VEH: [], TRAINS: [],
    WORLD_ANCHORS: { parkedVehicles: [] }, getGroundY: () => 0,
    trafficHazards: { parkedGrid: createParkedGrid(), forecourt: [], release() {}, chooseNext: () => null,
      detachBody(v) { const list = v.e.veh[0]; list.splice(list.indexOf(v), 1); },
      restoreBody(v) { v.e.veh[0].push(v); } } };
  initMath(ctx);
  const pl = new ctx.PL([[-200, 0], [200, 0]]);
  const deck = { i: 7, r: { id: 'span', w: 4, y: 1 }, midX: 0, midZ: 0, lanes: [pl], pl,
    veh: [[]], yat: () => 8, out: [], get _vehCnt() { return this.veh[0].length; } };
  const under = { ...deck, i: 8, r: { id: 'under', w: 4, underpass: true }, veh: [[]], yat: () => -3 };
  Object.defineProperty(under, '_vehCnt', { get: () => under.veh[0].length });
  const a = { uid: 1, type: 'car', e: deck, s: 200, lane: 0 }, b = { ...a, uid: 2, e: under };
  deck.veh[0].push(a); under.veh[0].push(b); ctx.VEH.push(a, b);
  ctx.EDGE_TILES = [{ cx: 0, cz: 0, radius: 250, edges: [deck, under] }];
  ctx.analyticalPicker = createAnalyticalPicker(ctx);
  const sim = createSimulation(ctx);
  ctx.disaster = sim;
  sim.install('terrain', { blocked: () => false });
  sim.install('debris', { spawn() {} });
  const m = createMobility(ctx, sim);
  sim.install('mobility', m);
  m.quake({ vp: 6000, surface: false }, { time: 0, main: true, depth: 6000, seed: 19 },
    () => ({ mmi: 9, pga: 1.2, pgv: 90, liq: .1, tS: 2, td: 6 }));
  for (let i = 0; i < 60; i++) { sim.time = i / 60; m.step(); }
  assert.ok(!a._wreck, 'no wreck before support disappears');
  for (let i = 60; i < 600; i++) { sim.time = i / 60; m.step(); }
  assert.ok(a._wreck, 'vehicle on missing support hands off to a falling body');
  assert.equal(deck.veh[0].length, 0, 'ghost leader removed');
  assert.ok(a._wreck.y < 1, 'wreck settles at ground level');
  assert.equal(sim.vehicleWrecks.blocked(0, 0, 0), true);
  assert.equal(sim.vehicleWrecks.blocked(0, -3, 0), false);
  assert.ok(!b._wreck);
  assert.equal(m.roadGap(b, 2.4, () => null), Infinity, 'same x/z lower level still drives');
  sim.reset();
  assert.equal(deck.veh[0][0], a);
  assert.equal(a._wreck, null);
  assert.equal(sim.vehicleWrecks.blocked(0, 0, 0), false);
});
