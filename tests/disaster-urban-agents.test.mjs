import './meteor-fixed-flight.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, InstancedMesh } from 'three';
import { initMath } from '../src/core/math.js';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createMobility, SWEEP } from '../src/disaster/mobility.js';
import { createHazardSample } from '../src/disaster/hazard-field.js';
import { createRailDamage, RAIL_SPAN, RAIL_VIADUCT_BAY } from '../src/disaster/rail-damage.js';
import { createVegetation } from '../src/disaster/vegetation.js';
import { createVehicleWrecks } from '../src/disaster/vehicle-wreck.js';
import { createWorldDamage } from '../src/disaster/world-damage.js';
import { STEP } from '../src/disaster/meteor.js';
import { createParkedGrid } from '../src/sim/parked-cars.js';
import { createTreeWind } from '../src/world/vegetation/tree-wind.js';
import { wrapSharedGeometry } from '../src/world/tile-stream-manager.js';

function makeCity() {
  const releases = [];
  const ctx = {
    state: {},
    SX0: -5000, SX1: 5000, SZ0: -5000, SZ1: 5000,
    VEH: [], TRAINS: [],
    WORLD_ANCHORS: { parkedVehicles: [] },
    getGroundY: () => 0,
    trafficHazards: {
      parkedGrid: createParkedGrid(),
      forecourt: [],
      release: v => releases.push(v.uid),
      chooseNext: () => null,
    },
  };
  initMath(ctx);
  const lane = new ctx.PL([[-200, 0], [200, 0]]);
  const road = {
    i: 1, r: Object.freeze({ id: 'main-road', w: 6 }),
    midX: 0, midZ: 0, lanes: [lane], pl: lane, veh: [ctx.VEH],
    yat: () => 0, out: [],
    get _vehCnt() { return ctx.VEH.length; },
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
  sim.install('debris', { spawn: () => true });
  const m = createMobility(ctx, sim);
  sim.install('mobility', m);
  function launchAt(size, x, z, seed = 81) {
    assert.ok(sim.launch(size, { x, y: 0, z }, seed));
    const before = sim.ledger.impacts.length;
    for (let i = 0; i < 300 && sim.ledger.impacts.length === before; i++) sim.advanceFrame(STEP);
    assert.ok(sim.ledger.impacts.length > before);
    return sim.ledger.impacts.at(-1);
  }
  return { ctx, sim, m, lane, road, releases, launchAt };
}

test('synthetic Flood field via registerFieldSource triggers full NPC evacuation, blocking & vehicle rerouting with ZERO flood-specific code', () => {
  const { ctx, sim, m } = makeCity();
  const out = createHazardSample();

  // Register a brand-new disaster type ("flood") purely by emitting physical waterDepth/waterVx/waterVz.
  const unregister = sim.hazardField.registerFieldSource('flood-ciliwung', (x, _y, z, _t, acc) => {
    if (x >= 18 && x <= 56 && Math.abs(z) <= 25) {
      // Deepest at x=37 (1.15m), sloping shallower toward x=18 and x=56
      const distFromCore = Math.abs(x - 37) / 19;
      acc.waterDepth = Math.max(0.28, 1.15 * (1 - 0.72 * distFromCore));
      acc.waterVx = 0.8;
      acc.waterVz = 0;
    }
  });

  // Registering a custom field source automatically wakes disasterMobility and advances simulation clock.
  assert.equal(ctx.disasterMobility, m);
  assert.ok(sim.hazardField.hasSources());
  assert.ok(sim.hazardField.citySeverity() > 0.5);

  // Sample field directly (zero-alloc into `out`).
  sim.hazardField.sampleHazard(37, 0, 0, out);
  assert.ok(out.waterDepth > 1.0);
  assert.equal(out.blocked, true, 'deep flood water automatically marks blocked');
  assert.equal(out.eventId, 'flood-ciliwung');
  assert.ok(out.severity >= 0.8);

  sim.hazardField.sampleHazard(90, 0, 0, out);
  assert.equal(out.waterDepth, 0);
  assert.equal(out.blocked, false);
  assert.equal(out.severity, 0);

  // 1. Pedestrian in shallow flood fringe (x=22) evacuates out to dry sidewalk (x<=12) and never returns.
  const dryWest = { kind: 'sidewalk', pl: new ctx.PL([[-20, 0], [18, 0]]), out: [[], []] };
  const floodedSeg = { kind: 'sidewalk', pl: new ctx.PL([[18, 0], [56, 0]]), out: [[], []] };
  floodedSeg.out[0].push({ seg: dryWest, enterEnd: 1 });
  dryWest.out[1].push({ seg: floodedSeg, enterEnd: 0 });
  const ped = { id: 42, _skeletalRig: true, x: 20, y: 0, z: 0, seg: floodedSeg, s: 2, d: 1, v: 1.5, lat: 0 };

  const threat0 = m.danger(ped.x, ped.z);
  assert.ok(threat0 && threat0.fieldHazard && threat0.waterDepth >= 0.25);

  for (let i = 0; i < 240; i++) {
    sim.advanceFrame(0.05);
    m.pedestrians.step(ped, 0.05, m.danger(ped.x, ped.z), () => 0, () => true);
  }
  assert.ok(ped.x < 15, `ped evacuated out of flood to dry west sidewalk, got x=${ped.x.toFixed(2)}`);
  assert.equal(m.pedestrians.status(ped), 'arrived');
  assert.equal(ped.disasterPose, 'none');

  // After hold expires, assigning a goal back inside the flood is rejected and cleared!
  sim.advanceFrame(10);
  ped.goalX = 37; ped.goalZ = 0;
  ped.d = 1;
  m.pedestrians.step(ped, 0.05, m.danger(ped.x, ped.z), () => 0, () => true);
  assert.ok(Number.isNaN(ped.goalX), 'goal inside active flood zone must be cleared');
  assert.equal(m.pedestrians.isGoalSafe(37, 0), false);
  assert.equal(m.pedestrians.isGoalSafe(0, 0), true);

  // 2. Vehicle approaching flooded `nx` edge reroutes onto dry alternative edge; if trapped on flooded edge, brakes before deep water.
  const approachPl = new ctx.PL([[-40, 0], [16, 0]]);
  const floodedRoadPl = new ctx.PL([[16, 0], [60, 0]]);
  const dryDetourPl = new ctx.PL([[16, 0], [16, 60]]);
  const approachE = { i: 10, pl: approachPl, lanes: [approachPl], yat: () => 0, out: [], r: { w: 6 } };
  const floodedE = { i: 11, pl: floodedRoadPl, lanes: [floodedRoadPl], yat: () => 0, out: [], r: { w: 6 } };
  const dryDetourE = { i: 12, pl: dryDetourPl, lanes: [dryDetourPl], yat: () => 0, out: [], r: { w: 6 } };
  const car = { uid: 99, type: 'car', e: approachE, nx: floodedE, s: 40, v: 12, lane: 0 };

  const gReroute = m.roadGap(car, 2.5, () => dryDetourE);
  assert.equal(car.nx, dryDetourE, 'vehicle rerouted away from flooded downstream edge');
  assert.equal(gReroute, Infinity);
  assert.equal(m.stats().reroutes, 1);

  // Vehicle already heading toward the flooded stretch brakes before entering deep water.
  const car2 = { uid: 100, type: 'car', e: floodedE, nx: null, s: 2, v: 10, lane: 0 };
  const gStop = m.roadGap(car2, 2.5, () => null);
  assert.ok(Number.isFinite(gStop) && gStop < 25, `vehicle brakes before deep flood water, gap=${gStop}`);

  // Unregister & reset restore city cleanly.
  unregister();
  assert.equal(sim.hazardField.hasSources(), false);
  sim.reset();
  assert.equal(ctx.disasterMobility, null);
  assert.equal(sim.hazardField.citySeverity(), 0);
});

test('nuclear [reach, outer] annulus sweeps vehicles, parked bikes, roads, trains & danger queries beyond reach', () => {
  const { ctx, sim, m } = makeCity();
  // Place road, car, parked moto, and train at x = 1000 (strictly between localized reach=740 and outer=2770!)
  const outerPl = new ctx.PL([[900, 0], [1150, 0]]);
  const outerRoad = {
    i: 44, r: Object.freeze({ id: 'outer-annulus', w: 6 }),
    midX: 1025, midZ: 0, lanes: [outerPl], pl: outerPl, veh: [[]],
    yat: () => 0, out: [],
    get _vehCnt() { return this.veh[0].length; },
  };
  ctx.EDGE_TILES.push({ cx: 1025, cz: 0, radius: 200, edges: [outerRoad] });

  const outerCar = { uid: 501, type: 'car', e: outerRoad, s: 100, lane: 0, v: 11 };
  outerRoad.veh[0].push(outerCar);
  ctx.VEH.push(outerCar);

  const outerBike = { kind: 'moto', x: 1020, y: 0.1, z: 0 };
  ctx.WORLD_ANCHORS.parkedVehicles.push(outerBike);

  const train = { id: 1, c: { pl: outerPl, yAt: () => 0 }, dir: 1, h: 120, v: 14 };
  ctx.TRAINS.push(train);

  assert.ok(sim.launch('localized', { x: 0, y: 0, z: 0 }, 81));
  const e = sim.ledger.impacts.at(-1);
  assert.ok(e.nuclear && e.reach === 740 && e.outer > 1500);
  assert.ok(sim.pressure(e, 1000, 0) >= SWEEP.heavy, 'pressure in [reach, outer] exceeds heavy threshold');

  const sample = createHazardSample();
  let seenWaveAt1000 = false;
  let derailedInAnnulus = false;
  for (let i = 0; i < 60 * 14; i++) {
    sim.advanceFrame(STEP);
    sim.hazardField.sampleHazard(1000, 0, 0, sample);
    if (sample.overpressure > 0.1 && sample.windX > 0) seenWaveAt1000 = true;
    if (!train._wreck) m.railGap(train, 40);
    if (train._wreck) derailedInAnnulus = true;
  }

  assert.equal(seenWaveAt1000, true, 'hazardField reports blast wave in nuclear [reach, outer] annulus');
  assert.ok(outerCar._wreck, 'moving car at x=1000 (> reach=740) wrecked');
  assert.ok(outerBike._wreck, 'parked moto at x=1020 (> reach=740) wrecked');
  assert.ok(outerRoad._cut, 'road in [reach, outer] closed by blast');
  assert.equal(derailedInAnnulus, true, 'train in [reach, outer] derailed');
  assert.equal(m.danger(1000, 0), e, 'danger() detects threat in [reach, outer]');
  sim.reset();
});

test('multi-strike per-event knock tracking & semantic disasterPose without -0.34m sinking on skeletal rig', () => {
  const { ctx, sim, m, launchAt } = makeCity();
  const seg = { kind: 'sidewalk', pl: new ctx.PL([[20, 0], [160, 0]]), out: [[], []] };
  const p = { id: 7, _skeletalRig: true, x: 62, y: 0, z: 0, seg, s: 42, d: 1, v: 1.4, lat: 0 };

  // Strike #1 at x=0: non-lethal knock at x=62 (power between knock=0.1 and casualty=0.42).
  const e1 = launchAt('kecil', 0, 0, 81);
  sim.advanceFrame(2.5);
  const p1 = sim.pressure(e1, p.x, p.z);
  assert.ok(p1 > SWEEP.knock && p1 < SWEEP.casualty, `strike 1 non-lethal power=${p1.toFixed(3)}`);

  m.flee(p, 0.05, e1, () => 0, true);
  assert.ok(p._knock && Number.isFinite(p._knock.left));
  assert.equal(p.sitK, 0, 'skeletal rig does not use legacy sitK=1 hack');
  assert.ok(Math.abs(p.y) < 0.05, `skeletal rig stays at true ground height (y=${p.y}), not sunk -0.34m`);
  assert.ok(p.disasterPose === 'stumble' || p.disasterPose === 'fall_prone');

  // Recover from strike #1.
  for (let i = 0; i < 120 && p._knock; i++) m.flee(p, 0.05, e1, () => 0, true);
  assert.equal(p._knock, null);
  assert.equal(p._casualty, undefined);
  assert.equal(p._knockEvents.size, 1);

  // Strike #2 just outside crater rim (24m away > 19m crater, power > casualty): MUST NOT be immune!
  const strike2X = p.x - 24;
  const e2 = launchAt('kecil', strike2X, 0, 97);
  sim.advanceFrame(2.0);
  const p2 = sim.pressure(e2, p.x, p.z);
  assert.ok(p2 > SWEEP.casualty, `strike 2 lethal power=${p2.toFixed(3)}`);

  m.flee(p, 0.05, e2, () => 0, true);
  assert.equal(p._casualty, true, 'second strike affects survivor who already took first knock');
  assert.equal(p.healthState, 'CASUALTY');
  assert.equal(p.disasterPose, 'casualty');
  assert.equal(p._knockEvents.size, 2);
  assert.equal(m.stats().casualties, 1);
  assert.equal(p.sitK, 0);
  assert.ok(Math.abs(p.y) < 0.05);

  // Persistent casualty never gets up even in npc-evacuation step.
  for (let i = 0; i < 40; i++) m.pedestrians.step(p, 0.1, null, () => 0, () => true);
  assert.equal(p._casualty, true);
  assert.equal(p.disasterPose, 'casualty');
  assert.equal(p.mv, 0);

  sim.reset();
  assert.equal(p._casualty, false);
  assert.equal(p.disasterPose, 'none');
  assert.equal(p.healthState, 'ALIVE');
  assert.equal(p._knockEvents, null);
});

test('earthquake rift/collapse casualties, parked-car quake coupling & waking settled parked wrecks', () => {
  const { ctx, sim, m } = makeCity();
  let riftOpen = false;
  const riftSeg = { ax: 0, az: -40, bx: 0, bz: 40, hw: 4.5, depth: 7, tA: 0.5, tB: 0.5, taper: false };
  sim.install('quake', {
    main: { q: { kind: 'crustal', seed: 303, time: 0 }, shaking: true },
    rifts: () => [riftSeg],
    blocked: (x, z, pad = 0) => riftOpen && Math.abs(x) < 4.5 + pad && Math.abs(z) < 40 + pad,
    shakingAt: () => 8.8,
  });

  const parkedOnRift = { kind: 'car', x: 1.5, y: 0.12, z: 5 };
  const parkedSafe = { kind: 'car', x: 180, y: 0.12, z: 5 };
  ctx.WORLD_ANCHORS.parkedVehicles.push(parkedOnRift, parkedSafe);

  const quakeAt = (x, _z) => (Math.abs(x) < 80
    ? { mmi: 8.8, pga: 0.85, pgv: 75, liq: 0.2, tS: 0.2, td: 6 }
    : { mmi: 4.0, pga: 0.05, pgv: 5, liq: 0, tS: 0.2, td: 6 });

  m.quake({ vp: 6000, surface: false, time: 0, seed: 303 }, { time: 0, main: true, depth: 5000, seed: 303, x: 0, z: 0 }, quakeAt);

  // Before rift opens, parked car is intact.
  sim.time = 0.4;
  m.step(STEP);
  assert.ok(!parkedOnRift._wreck);

  // Rift opens: parked car over rift gets wrecked, while distant parked car stays intact!
  riftOpen = true;
  sim.time = 1.0;
  m.step(STEP);
  assert.ok(parkedOnRift._wreck, 'parked vehicle over opening rift gets wrecked during quake');
  assert.ok(!parkedSafe._wreck);

  // Pedestrian inside open rift suffers persistent quake casualty (skeletal pose = 'casualty').
  const seg = { kind: 'sidewalk', pl: new ctx.PL([[-20, 0], [20, 0]]), out: [[], []] };
  const pedRift = { id: 12, _skeletalRig: true, x: 0.5, y: 0, z: 0, seg, s: 20.5, d: 1, v: 1.4, lat: 0 };
  const pedDuck = { id: 13, _skeletalRig: true, x: 35, y: 0, z: 0, seg, s: 20, d: 1, v: 1.4, lat: 0 };
  const qTh = m.danger(0.5, 0);
  assert.ok(qTh && qTh.quake);
  m.flee(pedRift, 0.05, qTh, () => 0, true);
  m.flee(pedDuck, 0.05, qTh, () => 0, true);
  assert.equal(pedRift._casualty, true);
  assert.equal(pedRift.disasterPose, 'casualty');
  assert.equal(m.stats().casualties, 1);
  assert.ok(pedDuck.disasterPose === 'duck_cover' || pedDuck.disasterPose === 'fall_prone');

  // Test vehicleWrecks.recheck() wakes an ALREADY-SETTLED parked wreck when a crater/rift opens beneath it!
  let holeOpen = false;
  const wRecs = [], activeThrown = [];
  const vSim = {
    time: 1,
    terrain: { blocked: (x, z) => holeOpen && Math.hypot(x - 10, z - 10) < 6 },
    quake: { blocked: () => false },
  };
  const vBodies = createVehicleWrecks({ getGroundY: (x, z) => (holeOpen && Math.hypot(x - 10, z - 10) < 6 ? -5 : 0.12) }, vSim, wRecs);
  const settledParked = {
    type: 'car', x: 10, y: 0.12, z: 10, h: 1.5, w: 1.75,
    ox: 0, oz: 0, base: 0.12, lift: 0, roll: 0, yaw: 0, parked: true, _activeWreck: false,
  };
  vBodies.place(settledParked, { yaw: 0, kind: 'car' }, true);
  wRecs.push(settledParked);
  vBodies.recheck(wRecs, activeThrown);
  assert.equal(activeThrown.length, 0);

  holeOpen = true;
  vSim.time = 2;
  vBodies.recheck(wRecs, activeThrown);
  assert.deepEqual(activeThrown, [settledParked], 'settled parked wreck wakes when crater opens beneath it');
  assert.equal(settledParked.base, -5);
  assert.ok(Math.abs(settledParked.lift - 5.12) < 1e-6);

  sim.reset();
});

test('universal indoor occupant interrupt (onBuildingDamaged) & ruined-zone non-return (queryDestroyedZone)', () => {
  const { ctx, sim, m } = makeCity();
  const occEvac = Array.from({ length: 6 }, (_, i) => ({ id: 100 + i, x: 50, y: 0, z: 50, st: 'indoor' }));
  const occCollapse = Array.from({ length: 12 }, (_, i) => ({ id: 200 + i, x: -40, y: 0, z: 20, st: 'indoor' }));
  const closedSet = new Set();
  ctx.CITY_INTEL = {
    byOsmId: new Map([
      ['bldg-101', { osmId: 'bldg-101', x: 50, z: 50, doorX: 54, doorZ: 50, y: 0 }],
      ['bldg-202', { osmId: 'bldg-202', x: -40, z: 20, doorX: -36, doorZ: 20, y: 0 }],
    ]),
    getOccupants: id => (id === 'bldg-101' ? occEvac : occCollapse),
    markDestroyed: (id) => { closedSet.add(id); return id === 'bldg-202' ? occCollapse : []; },
  };
  const hookEvents = [];
  const unsub = m.on('onBuildingDamaged', ev => hookEvents.push(ev));

  // State 2 -> 100% evacuate through doorway, building not collapsed yet.
  const res2 = m.onBuildingDamaged('bldg-101', 2, { x: 0, z: 0 });
  assert.equal(res2.closed, false);
  assert.equal(res2.evacuated.length, 6);
  assert.equal(res2.casualties.length, 0);
  assert.ok(occEvac.every(o => o.x === 54 && o.z === 50 && o.st === 'walk' && o.disasterPose === 'startled'));

  // State 4 -> collapse casualties & injured, building closed & indexed in queryDestroyedZone!
  const res4 = m.onBuildingDamaged('bldg-202', 4, { x: -40, z: 20 }, {
    entity: { id: 'bldg-202', x: -40, z: 20, x0: -50, x1: -30, z0: 10, z1: 30 },
  });
  assert.equal(res4.closed, true);
  assert.ok(closedSet.has('bldg-202'));
  assert.ok(res4.casualties.length >= 4, `expected heavy state-4 casualties, got ${res4.casualties.length}`);
  assert.equal(res4.casualties.length + res4.injured.length, 12);
  assert.equal(hookEvents.length, 2);

  // queryDestroyedZone detects collapsed building AND active fires AND nuclear contamination!
  const dzCol = m.queryDestroyedZone(-40, 20);
  assert.ok(dzCol && dzCol.reason === 'collapsed');
  assert.equal(m.queryDestroyedZone(200, 200), null);

  sim.ledger.fires.push({ x: 80, y: 0, z: 0, radius: 4, intensity: 1, life: 60 });
  const dzFire = m.queryDestroyedZone(82, 0);
  assert.ok(dzFire && dzFire.reason === 'fire');

  // Living pedestrian refuses to enter fire zone even with no active blast event.
  const seg = { kind: 'sidewalk', pl: new ctx.PL([[40, 0], [110, 0]]), out: [[], []] };
  const walker = { id: 301, _skeletalRig: true, x: 64, y: 0, z: 0, seg, s: 24, d: 1, v: 1.5, goalX: 80, goalZ: 0 };
  m.pedestrians.step(walker, 0.1, null, () => 0, () => true);
  assert.ok(Number.isNaN(walker.goalX), 'goal inside active fire zone cleared');
  assert.equal(m.pedestrians.isGoalSafe(80, 0), false);

  unsub();
  sim.reset();
  assert.equal(m.queryDestroyedZone(-40, 20), null);
});

test('emergency transit & ride-hail egress releases survivors at actual wreck door or marks persistent casualty (ZERO teleports)', () => {
  const { ctx, sim, m } = makeCity();
  const egressLog = [];
  m.setHooks({ onTransitEgress: ev => egressLog.push(ev) });

  // 1. Wrecked TransJakarta bus (moderate power -> survivor egress beside actual wreck door, NOT origin halte!)
  const tjPassengers = new Set([51]);
  const bus = {
    uid: 10, type: 'bus', passengers: tjPassengers,
    _wreck: { id: 'vehicle:10', type: 'bus', x: 120, y: 0, z: 45, ox: 4, oz: 0, heading: 0, yaw: 0, power: 0.18 },
  };
  const riderTj = { id: 51, st: 'riding_tj', x: 0, y: 0, z: 0, tjBusId: 10, onDeck: true };
  const r1 = m.resolveTransitHazard(riderTj, bus);
  assert.equal(r1.action, 'egress');
  assert.equal(riderTj.st, 'walk');
  assert.equal(tjPassengers.has(51), false);
  // Must be within 3m of actual wreck (124, 45), NEVER at (0, 0)!
  assert.ok(Math.hypot(riderTj.x - 124, riderTj.z - 45) <= 3.0, `egressed near wreck (${riderTj.x}, ${riderTj.z})`);

  // 2. Derailed train with lethal blast power -> persistent casualty at actual derailment pose, NOT railStation.platX!
  const train = {
    id: 2, _headX: 260, _headY: 1, _headZ: -30,
    passengers: new Set([52]),
    _wreck: { event: { id: 9, x: 250, z: -30 }, time: 3, power: 0.92 },
  };
  const riderRail = {
    id: 52, st: 'riding_rail', x: 0, y: 0, z: 0, railTrainId: 2,
    railStation: { id: 'dummy', platX: -500, platZ: 400, yPlat: 1 },
  };
  const r2 = m.resolveTransitHazard(riderRail, train);
  assert.equal(r2.action, 'casualty');
  assert.equal(riderRail._casualty, true);
  assert.equal(riderRail.healthState, 'CASUALTY');
  assert.equal(riderRail.disasterPose, 'casualty');
  assert.deepEqual([riderRail.x, riderRail.y, riderRail.z], [260, 1, -30]);
  assert.equal(train.passengers.has(52), false);

  // 3. Wrecked Gojek motorbike -> survivor egresses beside wreck with hailReq cleared.
  const ojol = {
    uid: 77, type: 'motoOjol', passengerId: 53,
    _wreck: { id: 'vehicle:77', type: 'moto', x: -80, y: 0, z: 15, ox: 2, oz: 1, heading: 0, yaw: 0, power: 0.14 },
  };
  const riderOjol = { id: 53, st: 'hail_ride', x: 0, y: 0, z: 0, hailReq: { id: 1 } };
  const r3 = m.resolveTransitHazard(riderOjol, ojol);
  assert.equal(r3.action, 'egress');
  assert.equal(ojol.passengerId, null);
  assert.equal(riderOjol.hailReq, null);
  assert.ok(Math.hypot(riderOjol.x - (-78), riderOjol.z - 16) <= 2.0);

  // 4. Trapped wreck hemmed in by rubble on both door sides -> stays at wreck pose, never teleports!
  sim.obstruct({ x: 300, y: 0.6, z: 301.65, sx: 4, sy: 1.2, sz: 4 });
  sim.obstruct({ x: 300, y: 0.6, z: 298.35, sx: 4, sy: 1.2, sz: 4 });
  const trappedBus = {
    uid: 88, type: 'bus',
    _wreck: { id: 'vehicle:88', type: 'bus', x: 300, y: 0, z: 300, ox: 0, oz: 0, heading: 0, yaw: 0, power: 0.12 },
  };
  const trappedRider = { id: 54, st: 'riding_tj', x: 0, y: 0, z: 0 };
  const r4 = m.resolveTransitHazard(trappedRider, trappedBus);
  assert.equal(r4.action, 'trapped');
  assert.deepEqual([trappedRider.x, trappedRider.z], [300, 300]);
  assert.equal(egressLog.length, 4);
  sim.reset();
});

test('fallen trees register as sim.obstruct obstacles and late Stage-1 trees replay active/past earthquakes', t => {
  const angsana = { name: 'angsana', r: 0.34, flex: 1, H: 11, bark: [0.4, 0.35, 0.3] };
  const wind = createTreeWind(), base = new BoxGeometry();
  wind.isPark = () => false;
  const tile = { minX: -50, maxX: 150, minZ: -50, maxZ: 50, nearBySp: new Map(), farBySp: new Map() };
  const ctx = {
    treeWind: wind, TREE_TILES: [tile], TREES: [], SPEC: [angsana], hj: () => 0.5,
    getGroundY: () => 0, terrain: { getBaseY: () => 0 }, SH: {}, U: { uCityOn: { value: 1 } },
    state: {}, resources: createResourceRegistry(), analyticalPicker: { setSupportedHeight() {} },
  };
  const makeMeshes = count => Array.from({ length: 2 }, () => {
    const mesh = new InstancedMesh(wrapSharedGeometry(base), undefined, count);
    mesh.instanceMatrix.array = null;
    return mesh;
  });
  function grow(xs) {
    const first = ctx.TREES.length;
    for (const x of xs) {
      const i = ctx.TREES.length;
      wind.add(tile, 0, i, i + 3);
      ctx.TREES.push(Object.freeze([x, 0, 0, 0, 1, 0, 0.08]));
    }
    const count = ctx.TREES.length;
    tile.nearBySp.set(0, { meshes: makeMeshes(count) });
    tile.farBySp.set(0, { meshes: makeMeshes(count) });
    wind.bindCity(0, makeMeshes(count + 3));
    wind.bindTile(tile, 0);
    wind.onGrowth?.(first);
  }
  grow([20]);
  const sim = createSimulation(ctx);
  sim.install('terrain', { waterAt: () => false, blocked: () => false });
  sim.install('debris', { spawn: () => true });
  const veg = createVegetation(ctx, sim);
  sim.install('vegetation', veg);
  t.after(() => sim.dispose());

  // Impact fells tree at x=20 along +X -> trunk obstacle blocks [20..27] on z=0!
  const ev = { x: 0, z: 0, vx: 0, vz: 0, reach: 100, speed: 10, time: 0, strength: 1, seed: 424 };
  sim.ledger.impacts.push(ev);
  veg.impact(ev);
  sim.time = 3;
  veg.step(STEP);
  const rec0 = sim.ledger.trees.get('tree:0');
  assert.ok(rec0?.fallen && rec0.obstacle, 'fallen ground tree creates obstacle record');
  assert.equal(sim.blocked(23, 0, 0.3), true, 'sim.blocked() catches fallen tree trunk');
  assert.equal(sim.blocked(23, 6, 0.3), false, 'clear off to the side of the trunk');

  // Reset and test earthquake replay on late-streamed Stage-1 trees!
  sim.reset();
  assert.equal(sim.blocked(23, 0, 0.3), false);

  const qSrc = { x: -10, z: 0, seed: 777, time: 0 };
  const qAt = () => ({ pga: 1.4, liq: 0.6, tS: 0.2, td: 2.0 });
  veg.shake(qSrc, qAt);
  sim.time = 3;
  veg.step(STEP);
  assert.ok(sim.ledger.trees.get('tree:0')?.fallen, 'initial tree fell from quake');

  // Stream late Stage-1 tree at x=30 after quake already happened!
  grow([30]);
  sim.time = 3.5;
  veg.step(STEP);
  const rec1 = sim.ledger.trees.get('tree:1');
  assert.ok(rec1?.fallen && rec1.obstacle, 'late Stage-1 tree retroactively receives quake shake and registers trunk obstacle');
});

test('elevated rail viaducts (MRT/LRT/KRL) lose pier-to-pier spans on craters & wide rifts while isolating lower layers', () => {
  const line = {
    L: 120,
    at(s) { return [s - 60, 0]; },
    atInto(s, out) { out[0] = s - 60; out[1] = 0; },
  };
  const gate = { near: () => false, active: false, derail: () => false, onBrake: () => {} };
  const tracks = [
    { y: 11.5, isMrt: true, pl: line, r: { id: 'mrt-asean-viaduct' }, damageSlot: 1 },
    { y: 10.5, isLrt: true, pl: line, r: { id: 'lrt-rasuna-viaduct' }, damageSlot: 50 },
    { y: -10, isTunnel: true, pl: line, r: { id: 'mrt-underground-tunnel' }, damageSlot: 100 },
  ];
  const cuts = new Set();
  const debris = [];
  const worldDamage = createWorldDamage(new Map());
  const ctx = { RAILPL: tracks, getGroundY: () => 0, railCutView: { cut: s => cuts.add(s), reset: () => cuts.clear() } };
  const groundAbsent = (x, z) => Math.hypot(x, z) <= 14;
  const sim = {
    time: 0,
    terrain: { blocked: groundAbsent },
    blocked: groundAbsent,
    debris: { spawn: d => debris.push(d) },
    worldDamage,
  };
  const rd = createRailDamage(ctx, sim);
  const mkTrain = (y, dir, isTunnel = false) => ({ h: 60 - dir * 32, dir, c: { pl: line, yAt: () => y, isTunnel }, v: 12 });

  // 1. Crater under MRT/LRT viaduct drops full 24m pier-to-pier bay, stops elevated trains, leaves underground tunnel untouched!
  rd.impact({ crater: 14, x: 0, z: 0 });
  rd.step();
  const mrtSlots = [...cuts].filter(s => s >= 1 && s < 50);
  assert.ok(mrtSlots.length >= RAIL_VIADUCT_BAY / RAIL_SPAN, `dropped full viaduct bay (${mrtSlots.length} spans)`);
  assert.ok(debris.length > 0, 'dropped concrete viaduct girder chunks');
  assert.ok(Number.isFinite(rd.gap(mkTrain(11.5, 1), 20, gate)), 'MRT elevated train stops before lost viaduct bay');
  assert.ok(Number.isFinite(rd.gap(mkTrain(10.5, -1), 20, gate)), 'LRT elevated train stops in opposite direction');
  assert.equal(rd.gap(mkTrain(-10, 1, true), 20, gate), Infinity, 'underground tunnel stays 100% isolated and open');

  // 2. Reset and verify crustal quake rift cuts elevated viaduct while isolating stacked ground/tunnel!
  rd.reset();
  worldDamage.reset();
  assert.equal(cuts.size, 0);

  sim.quake = {
    rifts: () => [{ ax: 0, bx: 0, az: -30, bz: 30, hw: 5.0 }],
    blocked: (x, _z) => Math.abs(x) < 5.0,
  };
  rd.stepQuake();
  assert.ok(Number.isFinite(rd.gap(mkTrain(11.5, 1), 20, gate)), 'viaduct stops MRT after quake rift');
  assert.equal(rd.gap(mkTrain(-10, 1, true), 20, gate), Infinity, 'tunnel still isolated on quake rift');
});

test('sim.outageAt couples nuclear & quake blackouts, and replayLateRegion retroactively applies impact + quake', () => {
  const { ctx, sim, m } = makeCity();
  // Nuclear detonation: outage turns on when a building reaches state >= 2!
  assert.ok(sim.launch('localized', { x: 0, y: 0, z: 0 }, 81));
  const nucEvent = sim.ledger.impacts.at(-1);
  assert.equal(sim.outageAt(0, 0), 0, 'no outage before building damage flips zone.outage');
  sim.damage({ id: 'tower-1', state: 2, entity: { id: 'tower-1', x: 50, z: 0, x0: 40, x1: 60, z0: -10, z1: 10 } }, nucEvent);
  sim.advanceFrame(2.0);
  assert.ok(sim.outageAt(100, 0) > 0, 'outageAt > 0 inside active nuclear blackout zone');
  assert.equal(sim.outageAt(2500, 0), 0, 'outageAt === 0 outside blackout zone');

  const electricTrain = { _headX: 100, _headZ: 0 };
  assert.equal(m.isRailBlackout(electricTrain), true);
  assert.equal(m.isRailBlackout({ _headX: 2500, _headZ: 0 }), false);

  // Late-streamed region arrives after impact + quake!
  let propReplays = 0, propShakes = 0;
  sim.install('props', {
    onStreetReady: () => propReplays++,
    shake: () => propShakes++,
  });
  let vegReplays = 0;
  sim.install('vegetation', {
    replayLateRegion: () => { vegReplays++; return 2; },
  });
  m.quake({ vp: 6000, surface: false, time: sim.time, seed: 505 }, { time: sim.time, main: true, depth: 5000, seed: 505, x: 0, z: 0 },
    () => ({ mmi: 8.5, pga: 0.75, pgv: 60, liq: 0.1, tS: sim.time, td: 5 }));

  const latePl = new ctx.PL([[150, 0], [260, 0]]);
  const lateEdge = { i: 88, r: { id: 'late-west-road', w: 6 }, midX: 205, midZ: 0, pl: latePl, lanes: [latePl], veh: [[]], yat: () => 0, out: [], _vehCnt: 0 };
  ctx.EDGE_TILES.push({ cx: 205, cz: 0, radius: 100, edges: [lateEdge] });
  const lateParked = { kind: 'car', x: 180, y: 0.1, z: 0 };
  ctx.WORLD_ANCHORS.parkedVehicles.push(lateParked);

  const rep = sim.replayLateRegion({ x0: 100, x1: 300, z0: -100, z1: 100 }, 10, [], [lateParked]);
  assert.ok(rep.replayedEvents >= 1);
  assert.ok(rep.replayedQuakes >= 1);
  assert.ok(rep.edgesTouched >= 1);
  assert.ok(lateEdge._hazard, 'late road edge marked hazardous on replay');
  assert.ok(lateParked._wreck, 'late parked car wrecked retroactively on replay');
  assert.equal(vegReplays, 1);
  assert.equal(propReplays, 1);
  assert.equal(propShakes, 1);

  sim.reset();
  assert.equal(sim.outageAt(100, 0), 0);
});
