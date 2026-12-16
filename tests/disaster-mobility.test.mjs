import './meteor-fixed-flight.mjs';
import { createLastWave, lastWaveTime } from '../src/disaster/meteor-dust.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { initMath } from '../src/core/math.js';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createMobility, restingRoll, rollLift, SWEEP, sweepThreshold, vehicleBody } from '../src/disaster/mobility.js';
import { STEP } from '../src/disaster/meteor.js';
import { createParkedGrid } from '../src/sim/parked-cars.js';
import { createTransJakartaNpcController } from '../src/sim/transjakarta-npc-events.js';
import { initStationCommuterSim } from '../src/sim/station-commuter-sim.js';
import { stepRailKinematics } from '../src/sim/unified-agent-kernel.js';

function city() {
  const releases = [];
  const ctx = {
    state: {}, SX0: -2000, SX1: 2000, SZ0: -2000, SZ1: 2000, VEH: [], TRAINS: [],
    WORLD_ANCHORS: { parkedVehicles: [] }, getGroundY: () => 0,
    trafficHazards: { parkedGrid: createParkedGrid(), forecourt: [], release: v => releases.push(v.uid) },
  };
  initMath(ctx);
  const lane = new ctx.PL([[-200, 0], [200, 0]]);
  const road = {
    i: 7, r: Object.freeze({ id: 'test', w: 4 }), midX: 0, midZ: 0, lanes: [lane],
    pl: lane, veh: [ctx.VEH], yat: () => 0, out: [], get _vehCnt() { return ctx.VEH.length; },
  };
  ctx.EDGE_TILES = [{ cx: 0, cz: 0, radius: 300, edges: [road] }];
  ctx.analyticalPicker = createAnalyticalPicker(ctx);
  const sim = createSimulation(ctx);
  ctx.disaster = sim;
  sim.install('terrain', {
    waterAt: () => false,
    blocked: (x, z, pad = 0) => sim.ledger.craters.some(c => Math.hypot(x - c.x, z - c.z) < c.crater + pad),
    impact: e => { if (!e.secondary) sim.ledger.craters.push(e); },
  });
  sim.install('debris', {});
  const m = createMobility(ctx, sim);
  sim.install('mobility', m);
  function launch() {
    assert.ok(sim.launch('kecil', { x: 0, y: 0, z: 0 }, 81));
    for (let i = 0; i < 240 && !sim.ledger.craters.length; i++) sim.advanceFrame(STEP);
    assert.equal(sim.ledger.craters.length, 1);
    return sim.ledger.craters[0];
  }
  return { ctx, sim, m, lane, road, launch, releases };
}

test('a fixed-clock wave reaches cars, a bus and parked bikes progressively, with one wreck per vehicle and a repeatable reset', () => {
  const { ctx, sim, m, road, launch, releases } = city();
  const bus = { e: road, type: 'bus', s: 222, lane: 0, uid: 1, dwell: 8 };
  const car = { e: road, type: 'car', s: 228, lane: 0, uid: 2 };
  const bike = { kind: 'moto', x: -26, z: 0, y: 0.1 };
  ctx.WORLD_ANCHORS.parkedVehicles.push(bike);
  ctx.VEH.push(bus, car);
  for (let i = 0; i < 2; i++) {
    const e = launch();
    assert.ok(road._cut);
    assert.ok(!bus._wreck && !car._wreck && !bike._wreck);
    // Both are outside the excavated support. The front reaches the bus
    // (22 m) before the car (28 m); support loss itself is not on this clock.
    for (let k = 0; k < 120 && !bus._wreck; k++) sim.advanceFrame(STEP);
    assert.ok(bus._wreck && !car._wreck && !bike._wreck);
    assert.ok(sim.time - e.time < sim.arrival(e, Math.hypot(bike.x - e.x, e.z)));
    assert.equal(bus.dwell, 0);
    sim.advanceFrame(2);
    assert.ok(car._wreck && bike._wreck);
    assert.ok(bus._wreck.time - e.time >= sim.arrival(e, Math.hypot(22 - e.x, e.z)) - 1e-9);
    assert.equal(m.stats().wrecks, 3);
    assert.equal(m.stats().closedRoads, 1);
    assert.equal(releases.length, 2 * (i + 1));
    assert.equal(ctx.VEH.length, 2);
    sim.reset();
    assert.ok(!bus._wreck && !bike._wreck && !car._wreck && !road._cut);
    assert.equal(ctx.disasterMobility, null);
    assert.equal(m.stats().wrecks + m.stats().closedRoads, 0);
  }
});

test('a closed directed exit invalidates cached routes, and an isolated approach stops instead of running off the edge', () => {
  const { ctx, sim, m, road, launch } = city();
  launch();
  const approach = { pl: { L: 60 }, out: [road] }, alternative = { i: 8 };
  const v = { type: 'bus', e: approach, nx: road, s: 42, v: 18 };
  ctx.VEH.push(v);
  ctx.trafficHazards.chooseNext = () => road;
  assert.equal(m.roadGap(v, 5, () => alternative), Infinity);
  assert.equal(v.nx, alternative);
  assert.equal(m.stats().reroutes, 1);
  v.nx = road;
  assert.equal(m.roadGap(v, 5, () => null), 12);
  v.s += 12;
  assert.equal(m.roadGap(v, 5, () => assert.fail('no repeated route search')), 0);
  v.nx = null;
  assert.equal(m.roadGap(v, 5, () => null), 0);
  sim.reset();
  assert.equal(v.nx, road);
  assert.equal(m.roadGap(v, 5, () => null), Infinity);
});

test('late parking streamed after the wave is affected, even before the rail and pedestrian stage has loaded', () => {
  const { ctx, sim, launch } = city();
  delete ctx.TRAINS;
  launch();
  sim.advanceFrame(3);
  const parked = { x: 2, z: 0, kind: 'car' };
  ctx.WORLD_ANCHORS.parkedVehicles.push(parked);
  sim.advanceFrame(STEP);
  assert.ok(parked._wreck);
  sim.reset();
  assert.equal(parked._wreck, null);
});

test('a subcritical pulse brakes without wrecking; expired shocks release and trapped pedestrians regain their prior elevation on reset', () => {
  const { ctx, sim, m, road, launch } = city();
  // 85 m out on a 105 m reach: below the heavy-vehicle sweep, so it stops.
  const v = { e: road, type: 'bus', uid: 4, s: 285, lane: 0, v: 9 };
  ctx.VEH.push(v);
  const event = launch();
  assert.equal(m.shocked(v), false);
  sim.advanceFrame(1.6);
  assert.ok(m.shocked(v) && !v._wreck);
  const p = { seg: road, x: 0, y: 0.24, z: 0, d: 1, s: 200, v: 1 };
  m.flee(p, 0.2, event, () => 0.24);
  assert.deepEqual([p.x, p.y, p.s, p.mv], [0, 0, 200, 0]);
  sim.advanceFrame(14);
  assert.equal(m.shocked(v), false);
  sim.reset();
  assert.equal(p.y, 0.24);
});

test('neither a macro traffic step nor a connector chord can skip a crater, including at high speed', () => {
  const { sim, m, road, launch } = city();
  launch();
  for (const front of [0.8, 2.3, 5.5]) for (const v of [1, 4, 11, 24, 36]) {
    const actor = { e: road, v, s: 50, lane: 0, nx: null };
    for (let i = 0; i < 650; i++) {
      const gap = m.roadGap(actor, front, () => null);
      actor.s += Math.min(gap, v * 0.24);
      if (!gap) break;
    }
    assert.ok(actor.s > 165 && actor.s < 182);
    assert.equal(sim.blocked(actor.s - 200 + front, 0), false);
  }
  assert.equal(m.clearPath(-50, 0, 50, 0, 0.5), false);
  assert.equal(m.clearPath(-50, 40, 50, 40, 0.5), true);
});

test('debris that settles after the pulse cuts an empty approach and still blocks pedestrians', () => {
  const { ctx, sim, m, road, launch } = city();
  const pl = new ctx.PL([[-60, 48], [60, 48]]);
  const side = { ...road, i: 9, midZ: 48, pl, lanes: [pl] };
  ctx.EDGE_TILES[0].edges.push(side);
  launch();
  sim.advanceFrame(5);
  assert.ok(!side._cut);
  sim.ledger.debris.push({ x: 0, z: 48, sx: 3, sz: 2 });
  sim.advanceFrame(3 * STEP);
  assert.ok(side._cut);
  assert.ok(m.danger(1, 48));
  assert.equal(m.clearPath(-10, 48, 10, 48, 0.36), false);
});

test('pedestrian evacuation follows the outward tangent and an open connected branch, without moving through an obstruction', () => {
  const { ctx, sim, m, launch } = city();
  const e = launch(), height = () => 0;
  assert.equal(m.danger(70, 0), null);
  sim.advanceFrame(1.6);
  for (const sign of [-1, 1]) {
    // Outside the casualty radius: knocked over, then up and running.
    const seg = { pl: new ctx.PL([[sign * 60, 0], [sign * 90, 0]]), out: [[], []] };
    const next = { pl: new ctx.PL([[sign * 91, 0], [sign * 125, 0]]), out: [[], []] };
    seg.out[1].push({ seg: next, enterEnd: 0 });
    const p = { x: sign * 85, z: 0, y: 0, seg, d: -1, s: 25, v: 1.6, lat: 0 };
    assert.equal(m.danger(p.x, p.z), e);
    // Knocked down first (up to ~4 s), then running.
    for (let i = 0; i < 60 && p.seg !== next; i++) {
      const old = p.x;
      const knocked = !!p._knock;
      m.flee(p, 0.2, e, height);
      // Running is capped at 5.2 m/s; the blast slide itself at 9 m/s.
      assert.ok(sign * (p.x - old) >= 0 && Math.abs(p.x - old) <= (knocked || p._knock ? 9 : 5.2) * 0.2);
    }
    assert.equal(p.seg, next);
    sim.ledger.debris.push({ x: sign * 101, z: 0, sx: 2, sz: 2 });
    sim.advanceFrame(STEP);
    for (let i = 0; i < 20; i++) m.flee(p, 0.45, e, height);
    assert.ok(sign * p.x < 100);
  }
  assert.equal(m.stats().evacuations, 2);
});

test('rail head, trailing consist and both travel directions obey the obstruction envelope', () => {
  const { ctx, sim, m, lane, launch } = city();
  launch();
  for (const dir of [1, -1]) {
    const t = { c: { pl: lane }, dir, h: 200 - dir * 150, v: 16 };
    ctx.TRAINS.push(t);
    for (let i = 0; i < 500; i++) {
      const gap = m.railGap(t, 60);
      stepRailKinematics(t, Math.min(16, Math.sqrt(1.6 * gap)), 0.08);
      t.h += Math.min(t.v * 0.08, gap) * dir;
      assert.ok((200 - t.h) * dir > 19);
    }
    assert.ok(t._braking && t.v < 0.1);
    t.h = 200 + dir * 45;
    assert.equal(m.railGap(t, 60), 0);
  }
  sim.reset();
  for (const t of ctx.TRAINS) assert.equal(m.railGap(t, 60), Infinity);
});

test('TransJakarta and station queues evacuate by real ramps or wait if the exit is cut', () => {
  const { ctx, sim, launch } = city();
  launch();
  sim.advanceFrame(1);
  const door = { deckId: 0, x: 30, y: 1, z: 0 };
  ctx.WORLD_ANCHORS.halteEvents = { doors: [door], gates: [], skydeck: [] };
  ctx.WORLD_ANCHORS.halteDecks = [{ cx: 30, cz: 0 }];
  ctx.state.BUS_DWELLS = [{ x: 30, z: 0, id: 1, dwell: 10 }];
  let released = 0;
  const tj = createTransJakartaNpcController(ctx, {
    findNearestWalkSeg: () => ({ y: 0 }), projectOnSeg: () => ({ x: -35, z: 0, s: 0 }),
    releaseSeat: () => released++,
  });
  tj.beginFrame();
  assert.equal(ctx.state.TJ_EVENT_STATS.activeDwellDoors, 0);
  const p = { ...door, st: 'queue_door', seatIdx: 1 };
  assert.equal(tj.stepHalteNpc(p, 0.2).mv, 0);
  assert.equal(p.st, 'tj_ramp_out');
  assert.equal(released, 1);
  const prev = globalThis.window;
  try {
    globalThis.window = {};
    const rail = initStationCommuterSim(ctx);
    const q = { ...door, st: 'rail_wait', railStation: { x: -35, z: 0 } };
    assert.equal(rail.stepRailPed(q, 0.2, ctx.R, ctx.rr).mv, 0);
    assert.equal(q.st, 'rail_stair_out');
    assert.equal(q.x, 30);
  } finally {
    if (prev === undefined) delete globalThis.window;
    else globalThis.window = prev;
  }
});

test('wrecks are thrown away from the blast, tumble, bounce, slide to rest on a stable face', () => {
  const { ctx, sim, road, launch } = city();
  const car = { e: road, type: 'car', s: 228, lane: 0, uid: 21, v: 8 };
  const moto = { e: road, type: 'moto', s: 172, lane: 0, uid: 22, v: 8 };
  ctx.VEH.push(car, moto);
  launch();
  let peak = 0;
  for (let i = 0; i < 60 * 3; i++) { sim.advanceFrame(STEP); peak = Math.max(peak, car._wreck?.lift ?? 0, moto._wreck?.lift ?? 0); }
  assert.ok(car._wreck && moto._wreck);
  assert.ok(car._wreck.ox > 1.5, `car thrown +x ${car._wreck.ox}`);
  assert.ok(moto._wreck.ox < -1.5, `bike thrown -x ${moto._wreck.ox}`);
  assert.ok(Math.abs(moto._wreck.ox) > Math.abs(car._wreck.ox) * 0.8, 'lighter bodies fly further at similar pressure');
  assert.ok(peak > 0.2, 'they leave the ground');
  sim.advanceFrame(10);
  for (const w of [car._wreck, moto._wreck]) {
    assert.equal(w.moving, false);
    assert.ok(Math.abs(w.roll - w.rest) < 0.02);
    const b = vehicleBody(w.type);
    assert.ok(Math.abs(w.y - rollLift(w.rest, b.w, b.h)) < 0.02, 'rests on its face, not sunk or floating');
  }
  assert.equal(Math.abs(moto._wreck.rest), Math.PI / 2);
  sim.reset();
  assert.equal(car._wreck, null);
});

test('rolled bodies are lifted by their geometry and pick stable faces', () => {
  assert.equal(rollLift(0, 1.75, 1.5), 0);
  assert.ok(Math.abs(rollLift(Math.PI / 2, 1.75, 1.5) - 0.875) < 1e-9);
  assert.ok(Math.abs(rollLift(Math.PI, 1.75, 1.5) - 1.5) < 1e-9);
  assert.equal(restingRoll('car', 0.9, -1), -Math.PI);
  assert.equal(restingRoll('bus', 0.5, 1), 0.06);
});

test('the swept zone takes out every vehicle class, closes its roads and leaves casualties down', () => {
  const { ctx, sim, m, road, launch } = city();
  const at = { car: 60, moto: 68, bus: 50 };
  const cars = Object.entries(at).map(([type, x], uid) => ({ e: road, type, uid: 10 + uid, s: 200 + x, lane: 0, v: 9 }));
  ctx.VEH.push(...cars);
  const e = launch();
  sim.advanceFrame(2);
  for (const v of cars) {
    assert.ok(sim.pressure(e, v.s - 200, 0) >= sweepThreshold(v.type), `${v.type} inside its sweep`);
    assert.ok(v._wreck, `${v.type} at ${v.s - 200} m is out`);
  }
  assert.ok(road._cut, 'the road through the swept zone is closed');
  const near = { x: 30, z: 0, y: 0, seg: { pl: new ctx.PL([[20, 0], [50, 0]]), out: [[], []] }, d: 1, s: 10, v: 1.4, lat: 0 };
  assert.ok(sim.pressure(e, 30, 0) > SWEEP.casualty);
  for (let i = 0; i < 300; i++) m.flee(near, 0.2, e, () => 0);
  assert.ok(near._knock && near._knock.left === Infinity, 'still down after a minute');
  assert.equal(m.stats().casualties, 1);
  sim.reset();
  assert.equal(m.stats().casualties, 0);
});

test('a bridge loses its deck and traffic route together only after local shaking arrives', () => {
  const { ctx, sim, m, road } = city();
  road.r = { id:'span', y:1 };
  road.yat = () => 8;
  const slabs = [];
  sim.debris.spawn = p => slabs.push(p);
  m.quake({vp:6000,surface:false},{time:0,main:true,depth:6000,seed:19},
    () => ({mmi:9,pga:1.2,pgv:90,liq:.1,tS:2,td:6}));
  sim.time = 1;
  m.step();
  assert.equal(sim.ledger.roads.size,0);
  sim.time = 5;
  m.step();
  assert.equal(sim.ledger.roads.get(road.i).reason,'bridge');
  // One continuous cut for a straight bay. Physical slabs can be smaller,
  // but the cut must cover the entire space they used to support.
  const cuts = ctx.craterUniforms.uDeckCount.value;
  assert.ok(cuts >= 1);
  assert.equal(cuts, 1);
  assert.ok(slabs.length >= cuts);
  let covered = 0;
  for (let k = 0; k < cuts; k++) covered += 2 * ctx.craterUniforms.uDeckCut.value[k * 8 + 6];
  assert.ok(covered >= Math.min(road.pl.L, 30) - 1, `cut covers ${covered} m of the bay`);
  sim.reset();
  assert.equal(ctx.craterUniforms.uDeckCount.value,0);
  assert.equal(sim.ledger.roads.size,0);
  sim.dispose();
});

test('a crater under a viaduct drops every span that stood on it: no cantilever over the hole', () => {
  const { ctx, sim, m, road, launch } = city();
  road.r = { id:'viaduct', y:1 };
  road.yat = () => 9;
  const slabs = [];
  sim.debris.spawn = p => slabs.push(p);
  const e = launch();
  sim.advanceFrame(3);
  const cuts = ctx.craterUniforms.uDeckCount.value, d = ctx.craterUniforms.uDeckCut.value;
  assert.ok(cuts >= 1, 'spans over the crater came down');
  assert.ok(slabs.length >= cuts);
  // Every deck point inside the hole is inside some fallen span's box.
  const at = [0,0,0,0];
  for (let s = 0; s <= road.pl.L; s += 1) {
    road.pl.atInto(s, at);
    if (Math.hypot(at[0] - e.x, at[1] - e.z) >= e.crater * 1.04) continue;
    let held = false;
    for (let k = 0; k < cuts; k++) {
      const o = k * 8, dx = at[0] - d[o], dz = at[1] - d[o + 2];
      if (Math.abs(dx * d[o + 4] + dz * d[o + 5]) < d[o + 6] + 1e-6) held = true;
    }
    assert.ok(held, `deck at s=${s} still stands over the hole`);
  }
  sim.reset();
  assert.equal(ctx.craterUniforms.uDeckCount.value, 0);
  sim.dispose();
});

test('overlapping game events damage separate bays; paired directions share cuts while the lower layer stays open', () => {
  const { ctx, sim, m, road } = city();
  road.r = { id: 'shared-way', w: 8, y: 1 };
  road.yat = s => 7 + .035 * s;
  road.sStart = 0;
  road.sEnd = road.pl.L;
  const revPL = road.pl.reversed();
  const reverse = { ...road, i: 8, rev: true, pl: revPL, lanes: [revPL], veh: [[]], yat: s => road.yat(road.sEnd - s) };
  const lower = { ...road, i: 9, r: { id: 'route-below', w: 8 }, veh: [[]], yat: () => 0 };
  ctx.EDGE_TILES[0].edges.push(reverse, lower);
  // This fixture isolates elevated deck damage from crater carves / rubble.
  sim.terrain.blocked = () => false;
  const slabs = [];
  sim.debris.spawn = p => slabs.push(p);
  const hit = x => {
    assert.ok(sim.launch('kecil', { x, z: 0, y: 0 }, 81));
    sim.advanceFrame(12);
  };
  hit(-132);
  const first = ctx.craterUniforms.uDeckCount.value;
  const count = slabs.length;
  assert.ok(first > 0 && count > first);
  assert.equal(m.supportLost(road, 68, -132, road.yat(68), 0), true);
  assert.equal(m.supportLost(reverse, 332, -132, reverse.yat(332), 0), true);
  assert.equal(m.supportLost(lower, 68, -132, 0, 0), false);
  assert.equal(m.supportLost(road, 332, 132, road.yat(332), 0), false);
  // A car already in that edge brakes at the exposed bay, not the next node.
  const v = { e: road, s: 0, v: 19, lane: 0 };
  const stop = m.roadGap(v, 2, () => null);
  assert.ok(stop > 0 && stop < 40);
  assert.equal(m.roadGap({ ...v, e: lower }, 2, () => null), Infinity);
  hit(132);
  assert.equal(slabs.length, 2 * count, 'no duplicate falls for the reverse lane');
  assert.equal(ctx.craterUniforms.uDeckCount.value, 2 * first);
  assert.equal(m.supportLost(road, 332, 132, road.yat(332), 0), true);
  const [, , , , , , , slope] = ctx.craterUniforms.uDeckCut.value;
  assert.ok(Math.abs(Math.abs(slope) - .035) < 1e-5, 'color/depth masks follow the slope');
  sim.reset();
  assert.equal(ctx.craterUniforms.uDeckCount.value, 0);
  assert.equal(m.roadGap(v, 2, () => null), Infinity);
  assert.equal(m.supportLost(road, 68, -132, road.yat(68), 0), false);
});

test('straight bays consume one mask each and never publish invisible support loss when the GPU is full', () => {
  const { ctx, sim, m, road } = city();
  const slabs = [];
  sim.debris.spawn = p => slabs.push(p);
  ctx.EDGE_TILES[0].edges = Array.from({ length: 34 }, (_, i) => {
    const pl = new ctx.PL([[-200, 50 * i], [200, 50 * i]]);
    return { ...road, i, r: { id: 'deck-' + i, w: 8, y: 1 }, midZ: 50 * i, pl, lanes: [pl], veh: [[]], yat: () => 8 };
  });
  m.quake({vp:6000,surface:false},{time:0,main:true,depth:0,seed:19},
    () => ({mmi:9,pga:2,pgv:90,liq:.1,tS:1,td:1}));
  sim.time = 3;
  m.step();
  assert.deepEqual(m.stats().bridgeCuts, { masks: 32, rejected: 2, capacity: 32 });
  assert.equal(sim.ledger.roads.size, 32);
  assert.equal(slabs.length, 64);
  for (const e of ctx.EDGE_TILES[0].edges) {
    assert.equal(!!e._cut, m.supportLost(e, 200, 0, 8, e.midZ));
  }
  sim.reset();
  assert.equal(m.stats().bridgeCuts.masks, 0);
  assert.equal(sim.ledger.roads.size, 0);
});

test('one meteor roll catches the displaced car and parked bike, never the old anchor or a second wreck', () => {
  const { ctx, sim, launch, releases, road } = city();
  const car = { e: road, type: 'car', s: 228, lane: 0, uid: 71 };
  const bike = { x: -25, z: 0, kind: 'moto', y: .1 };
  ctx.VEH.push(car);
  ctx.WORLD_ANCHORS.parkedVehicles.push(bike);
  const e = launch(), wave = createLastWave(e);
  sim.advanceFrame(.25);
  assert.equal(sim.ledger.wrecks.length, 2);
  const seen = new Set();
  for (let tick = 0; tick < 185; tick++) {
    const tracked = sim.ledger.wrecks.map(w => ({
      x: w.x + w.ox - e.x, z: w.z + w.oz - e.z, vx: w.vx, vz: w.vz,
    }));
    sim.advanceFrame(STEP);
    sim.ledger.wrecks.forEach((w, i) => {
      const { x, z, vx, vz } = tracked[i];
      if (seen.has(w) || w.lastWaveAt == null) return;
      assert.ok(w.lastWaveAt > lastWaveTime(wave, Math.hypot(w.x - e.x, w.z - e.z)));
      const at = lastWaveTime(wave, Math.hypot(x, z));
      assert.ok(w.lastWaveAt >= at && w.lastWaveAt <= at + STEP);
      assert.ok((w.vx - vx) * x + (w.vz - vz) * z > 0);
      seen.add(w);
    });
  }
  assert.equal(seen.size, 2);
  assert.equal(sim.ledger.wrecks.length, 2);
  assert.deepEqual(releases, [71]);
  sim.reset();
  assert.equal(car._wreck, null);
  assert.equal(bike._wreck, null);
});

test('a nuclear front throws people bodily: off the ground and tens of metres, not a seated shuffle', () => {
  const { ctx, sim, m } = city();
  assert.ok(sim.launch('localized', { x: 0, y: 0, z: 0 }, 81));
  const e = sim.ledger.impacts.at(-1);
  sim.advanceFrame(.05);
  const x0 = Math.max(e.crater * 1.6, 120);
  const p = { x: x0, z: 0, y: 0, seg: { pl: new ctx.PL([[x0 - 10, 0], [x0 + 200, 0]]), out: [[], []] }, d: 1, s: 10, v: 1.4, lat: 0 };
  const power = sim.pressure(e, x0, 0);
  assert.ok(power > .5, `heavy zone ${power}`);
  while (sim.wave(e) < x0) sim.advanceFrame(.05);
  let peak = 0;
  for (let i = 0; i < 200; i++) { m.flee(p, 0.05, e, () => 0); peak = Math.max(peak, p.y + .34); }
  assert.ok(peak > .5, `airborne ${peak.toFixed(2)} m`);
  assert.ok(p.x - x0 > 12, `thrown ${(p.x - x0).toFixed(1)} m outward`);
  assert.ok(Math.abs(p.y + .34) < .05, 'lands on the ground, never left floating');
  sim.reset();
});

test('a nuclear blast wind carries parked cars and motorbikes tens of metres, the bike furthest', () => {
  const { ctx, sim } = city();
  const car = { x: 190, z: 0, y: 0, kind: 'car' }, bike = { x: -195, z: 0, y: 0, kind: 'moto' };
  ctx.WORLD_ANCHORS.parkedVehicles.push(car, bike);
  assert.ok(sim.launch('localized', { x: 0, y: 0, z: 0 }, 81));
  const e = sim.ledger.impacts.at(-1);
  assert.ok(e.nuclear && sim.pressure(e, 190, 0) > .5);
  for (let i = 0; i < 60 * 12; i++) sim.advanceFrame(STEP);
  assert.ok(car._wreck && bike._wreck);
  assert.ok(car._wreck.ox > 15, `car carried ${car._wreck.ox.toFixed(1)} m`);
  assert.ok(-bike._wreck.ox > car._wreck.ox, `bike ${(-bike._wreck.ox).toFixed(1)} m`);
  sim.reset();
});
