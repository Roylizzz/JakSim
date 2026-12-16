import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  RIDE_HAIL_SLOT_COUNT,
  MAX_STAIR_SLOPE,
  createTripTransactionManager,
  buildMultiSegmentVerticalPath,
  sampleVerticalPathInto,
  findRoadEdgeRoute,
} from '../src/sim/trip-transactions.js';
import { createTransJakartaNpcController } from '../src/sim/transjakarta-npc-events.js';
import { initStationCommuterSim, RAIL_STATION_PORTALS } from '../src/sim/station-commuter-sim.js';
import { createWorldContext } from '../src/sim/world-context.js';
import { CitywideAffordanceRegistry } from '../src/sim/citywide-world-intelligence.js';
import {
  createCitizenLedger,
  DEFAULT_DESKTOP_CITIZENS,
  HEALTH_ALIVE,
  HEALTH_CASUALTY,
  LOC_INDOOR,
  TIER_MACRO,
  TIER_MESO,
  TIER_MICRO,
} from '../src/sim/citizen-ledger.js';

function makePrng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeEdge(id, ax, az, bx, bz, opts = {}) {
  const L = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / (L || 1), dz = (bz - az) / (L || 1);
  const pl = {
    L,
    p: [[ax, az], [bx, bz]],
    c: [0, L],
    at(s) {
      const u = Math.max(0, Math.min(1, s / (L || 1)));
      return [ax + (bx - ax) * u, az + (bz - az) * u, dx, dz];
    },
    atInto(s, out) {
      const u = Math.max(0, Math.min(1, s / (L || 1)));
      out[0] = ax + (bx - ax) * u;
      out[1] = az + (bz - az) * u;
      out[2] = dx;
      out[3] = dz;
      return out;
    },
  };
  return {
    id,
    pl,
    lanes: [pl],
    midX: (ax + bx) * 0.5,
    midZ: (az + bz) * 0.5,
    isToll: !!opts.isToll,
    bus: !!opts.bus,
    out: [],
    yat: () => opts.y ?? 0.24,
  };
}

test('Pillar 4A: Ride-hailing (128 slots) executes real OD curb-to-curb routing with strict ownership & zero rideDur timer dumps', () => {
  /* Build a 4-edge directed road corridor from Kemanggisan -> Slipi -> Sudirman -> Kuningan */
  const e0 = makeEdge('e0', 0, 0, 80, 0);
  const e1 = makeEdge('e1', 80, 0, 180, 0);
  const e2 = makeEdge('e2', 180, 0, 280, 0);
  const e3 = makeEdge('e3', 280, 0, 380, 0);
  const eSide = makeEdge('eSide', 180, 0, 180, 120); // wrong branch
  e0.out.push(e1);
  e1.out.push(e2, eSide);
  e2.out.push(e3);

  const ctx = { state: {} };
  const tx = createTripTransactionManager(ctx);
  assert.equal(tx.hailSlots.length, RIDE_HAIL_SLOT_COUNT, 'must allocate 128 regional ride-hail slots');
  assert.equal(ctx.state.HAIL_REQS, tx.hailSlots);

  /* Citizen at e1 s=20 wants to travel to real destination at e3 s=60 (x=340, z=0) */
  const req = tx.requestRideHail({
    pedId: 501,
    citizenId: 501,
    wantKind: 'moto',
    x: 100, y: 0.24, z: 2,
    pickupEdge: e1, pickupS: 20,
    destAffId: 9001,
    destX: 340, destY: 0.24, destZ: 0,
    dropEdge: e3, dropS: 60,
    dropX: 340, dropY: 0.24, dropZ: 0,
  });
  assert.ok(req && req.active && req.state === 'waiting');
  assert.equal('rideDur' in req, false, 'random rideDur timer must not exist on ride-hail transactions');

  /* Roaming motoOjol starts on upstream e0 (not same edge!) and routes via A* to pickup curb e1 */
  const driver = { uid: 42, type: 'moto', sub: 'motoOjol', isOjol: true, e: e0, s: 10, x: 10, z: 0, v: 9.0, hailReq: null, carryingPax: false, passengerId: -1 };
  const assigned = tx.assignNearestDriver(req, [driver], 260);
  assert.equal(assigned, driver, 'nearest roaming Gojek driver must be assigned across edges');
  assert.equal(req.state, 'claimed');
  assert.deepEqual(req.pickupRoute, [e0, e1]);

  /* Driver chooses next edge toward pickup curb */
  assert.equal(tx.chooseDriverNextEdge(driver, e0, [e1]), e1);
  driver.e = e1; driver.s = 20;
  tx.markDriverArrivedPickup(req, driver, 100, 0.24, 0, 0);
  assert.equal(req.state, 'stopped');

  /* Citizen boards -> strict 1:1 ownership + real A* OD route to e3 (ignoring eSide!) */
  assert.equal(tx.boardRideHail(req, driver), true);
  assert.equal(driver.carryingPax, true);
  assert.equal(driver.passengerId, 501);
  assert.deepEqual(req.odRoute, [e1, e2, e3]);
  assert.equal(tx.getConservationAudit().conserved, true);
  assert.equal(tx.getConservationAudit().hailRiding, 1);

  /* Driver navigates e1 -> e2 -> e3 strictly following OD route (must pick e2, never eSide!) */
  assert.equal(tx.chooseDriverNextEdge(driver, e1, [eSide, e2]), e2);
  let status = 'continue';
  for (let tick = 0; tick < 600 && status !== 'alighted'; tick++) {
    driver.s += driver.v * 0.1;
    if (driver.s >= driver.e.pl.L && driver.e.out.length) {
      const nxt = tx.chooseDriverNextEdge(driver, driver.e, driver.e.out);
      driver.s -= driver.e.pl.L;
      driver.e = nxt;
    }
    const pt = driver.e.pl.at(Math.min(driver.e.pl.L, driver.s));
    status = tx.stepRideHailVehicle(req, driver, driver.e, driver.s, pt[0], 0.24, pt[1], 0, 0.1);
    if (status === 'begin_drop') driver.v = 0.5;
  }

  assert.equal(status, 'alighted', 'driver must reach actual destination curb and complete drop-off');
  assert.equal(driver.e, e3, 'driver must arrive on destination edge e3');
  assert.ok(Math.hypot(req.dropX - 340, req.dropZ - 0) < 25, `drop-off must be at real destination curb (x~340), got x=${req.dropX}`);
  assert.equal(driver.carryingPax, false);
  assert.equal(driver.passengerId, -1);

  tx.completeRideHailAlight(req);
  const audit = tx.getConservationAudit();
  assert.equal(audit.conserved, true);
  assert.equal(audit.ownedTotal, 0);
  assert.equal(audit.completedTrips.rideHail, 1);
});

test('Pillar 4B: TransJakarta BRT enforces alight-before-board, dwell interlock, offscreen live pose sync, skydeck sightseeing, deck.access ramps & late refreshHalteRegistry', () => {
  const R = makePrng(9911);
  const rr = (a, b) => a + R() * (b - a);
  const BUS_DWELLS = [];
  const busVeh = { uid: 201, type: 'bus', x: 4.5, y: 0.24, z: 0, busRow: 1, dwell: 0 };
  const ctx = {
    R, rr,
    VEH: [busVeh],
    state: { BUS_DWELLS },
    WORLD_ANCHORS: {
      halteDecks: [
        { kind: 'obb', cx: 0, cz: 0, tx: 0, tz: 1, nx: 1, nz: 0, hl: 14, hw: 3.5, y: 1.15, access: [-5.5, -10] },     // 0: Bundaran HI
        { kind: 'obb', cx: 0, cz: 220, tx: 0, tz: 1, nx: 1, nz: 0, hl: 14, hw: 3.5, y: 1.15, access: [-5.5, 210] },   // 1: Tosari
        { kind: 'disc', cx: 0, cz: 15, r: 6.5, y: 5.4, access: [-5.5, 10] },                                          // 2: Skydeck HI
      ],
      halteEvents: {
        doors: [
          { x: 2.5, y: 1.15, z: 0, outX: 1, outZ: 0, deckId: 0, halteIdx: 0 },
          { x: 2.5, y: 1.15, z: 220, outX: 1, outZ: 0, deckId: 1, halteIdx: 1 },
        ],
        gates: [
          { x: -1.5, y: 1.15, z: -8, tx: 0, tz: 1, deckId: 0, halteIdx: 0 },
          { x: -1.5, y: 1.15, z: 212, tx: 0, tz: 1, deckId: 1, halteIdx: 1 },
        ],
        skydeck: [
          { x: 0, y: 5.4, z: 18, lookX: 0, lookZ: 60, deckId: 2 },
        ],
        attendants: [],
      },
    },
  };
  const fakeSeg = { y: 0.24, pl: { L: 600, p: [[-10, -20], [-10, 580]], c: [0, 600] } };
  const ctrl = createTransJakartaNpcController(ctx, {
    inHalteDeck: (dId, x, z) => {
      const d = ctx.WORLD_ANCHORS.halteDecks[dId];
      if (!d) return false;
      if (d.kind === 'disc') return Math.hypot(x - d.cx, z - d.cz) <= d.r;
      return Math.abs(x - d.cx) <= d.hw && Math.abs(z - d.cz) <= d.hl;
    },
    reserveNearestSeat: () => -1,
    releaseSeat: () => {},
    SEATS: [],
    findNearestWalkSeg: () => fakeSeg,
    projectOnSeg: (_s, _x, z) => ({ x: -10, z, s: Math.max(0, Math.min(600, z + 20)) }),
  });

  /* 1) Verify deck.access ramp geometry is captured for Halte 0 */
  const rp0 = ctrl.rampByDeck.get(0);
  assert.ok(rp0 && rp0.path && rp0.path.pts.length >= 3, 'deck.access must generate multi-segment ramp through access threshold');
  assert.equal(rp0.accessX, -5.5);
  assert.equal(rp0.accessZ, -10);

  /* 2) Verify dynamic refreshHalteRegistry() picks up late-streamed West/South halte! */
  ctx.WORLD_ANCHORS.halteDecks.push({ kind: 'obb', cx: 0, cz: 480, tx: 0, tz: 1, nx: 1, nz: 0, hl: 14, hw: 3.5, y: 1.15, access: [-5.5, 470] });
  ctx.WORLD_ANCHORS.halteEvents.doors.push({ x: 2.5, y: 1.15, z: 480, outX: 1, outZ: 0, deckId: 3, halteIdx: 3 });
  assert.equal(ctrl.refreshHalteRegistry(), true);
  assert.ok(ctrl.rampByDeck.has(3), 'late-streamed West/South halte must be registered dynamically');

  /* 3) Verify Skydeck visitor actually enters skydeck_view instead of being immediately kicked off! */
  const skyPed = { id: 10, x: -10, y: 0.24, z: 10, yaw: 0, v: 1.3, st: 'walk', stT: 0, seg: fakeSeg, s: 30, onDeck: false, deckId: -1, seatIdx: -1 };
  assert.equal(ctrl.tryEnterHalteFromSidewalk(skyPed, 20), true);
  assert.equal(skyPed.deckId, 2);
  const skyStates = new Set([skyPed.st]);
  for (let i = 0; i < 650; i++) {
    ctrl.beginFrame(0.05);
    ctrl.stepHalteNpc(skyPed, 0.05);
    skyStates.add(skyPed.st);
    if (skyStates.has('skydeck_view') && skyPed.st === 'walk') break;
  }
  assert.ok(skyStates.has('to_skydeck') && skyStates.has('skydeck_view') && skyStates.has('tj_ramp_out'),
    `skydeck visitor must walk to viewpoint and admire view before exiting, seen: ${[...skyStates].join(',')}`);

  /* 4) Verify Alight-Before-Board + Bus Dwell Interlock + Offscreen Live Pose Sync + Destination Halte Selection! */
  const rider = { id: 21, x: 4.5, y: 0.24, z: 0, yaw: 0, v: 1.35, st: 'riding_tj', stT: 0, tjBusId: 201, tjOriginDeck: 0, tjDestDeckId: 1, goalX: 0, goalZ: 225, deckId: 0, onDeck: false, seatIdx: -1, seg: fakeSeg, s: 20 };
  const waiter = { id: 22, x: 1.2, y: 1.15, z: 219, yaw: 0, v: 1.35, st: 'queue_door', stT: 30, deckId: 1, tjDestDeckId: 3, goalX: 0, goalZ: 485, onDeck: true, seatIdx: -1, seg: fakeSeg, s: 240, doorRef: ctx.WORLD_ANCHORS.halteEvents.doors[1] };
  ctrl.txMgr.completeBusBoard(201, 21, -1, 0, 225);

  /* Bus drives mid-corridor (z = 110) — rider's live (x, z) MUST track bus every tick! */
  busVeh.z = 110;
  BUS_DWELLS.length = 0;
  ctrl.beginFrame(0.05);
  ctrl.stepHalteNpc(rider, 0.05);
  assert.equal(rider.z, 110, 'riding_tj passenger must sync (x,z) to live bus every tick even mid-corridor');

  /* Bus arrives at Tosari (z = 220) and opens doors: rider alights FIRST while waiter MUST hold in queue_door! */
  busVeh.z = 220;
  BUS_DWELLS.push({ id: 201, x: 4.5, y: 0.24, z: 220, tx: 0, tz: 1, dwell: 6.0 });
  ctrl.beginFrame(0.05);
  ctrl.stepHalteNpc(rider, 0.05);
  assert.equal(rider.st, 'alight_bus', 'rider must start alighting at destination halte Tosari');
  assert.equal(ctrl.txMgr.shouldHoldBusDwell(201), true, 'bus dwell interlock must hold while passenger alights');

  /* Waiter attempts to board on same tick while rider is still in alight_bus -> MUST WAIT! */
  ctrl.stepHalteNpc(waiter, 0.05);
  assert.equal(waiter.st, 'queue_door', 'queued waiter MUST NOT board while alighting passenger is still exiting');

  /* Finish rider alighting -> now waiter is allowed to board! */
  for (let i = 0; i < 120 && rider.st === 'alight_bus'; i++) {
    ctrl.beginFrame(0.05);
    ctrl.stepHalteNpc(rider, 0.05);
  }
  assert.equal(rider.st, 'tap_exit_gate');
  ctrl.beginFrame(0.05);
  ctrl.stepHalteNpc(waiter, 0.05);
  assert.equal(waiter.st, 'board_bus', 'waiter must board once alighting passengers clear');
  assert.equal(ctrl.txMgr.getConservationAudit().conserved, true);
});

test('Pillar 4C: Rail stations wire all 6 underground MRT stations, exclude Depo Tanah Abang, clamp Juanda stairs <= 30 deg, tap turnstiles & enforce alight-before-board', () => {
  const prevWin = globalThis.window;
  try {
    globalThis.window = {};
    const R = makePrng(5151);
    const rr = (a, b) => a + R() * (b - a);
    const train = { id: 0, v: 0, acc: 0, doorOpen: 0.9, passengersCrossing: 0, _headX: 320.8, _headY: 10.15, _headZ: -1842, doorSpots: [[320.8, 11.35, -1842, 1, 0]] };
    const ctx = {
      state: {},
      TRAINS: [train],
      RAIL_STATIONS: [
        { name: 'Depo Lokomotif Tanah Abang', x: -1950, y: 1.8, z: 120, kind: 'depot' },
      ],
    };
    const rail = initStationCommuterSim(ctx);

    /* 1) Tanah Abang Depot MUST be excluded from passenger stations */
    assert.equal(rail.stations.some(s => /depo/i.test(s.name)), false, 'Depo Lokomotif Tanah Abang must be excluded from passenger stations');

    /* 2) All 6 underground MRT Phase 1 stations must be wired with real OSM portals */
    const ugIds = ['mrt_bundaran_hi', 'mrt_dukuh_atas', 'mrt_setiabudi', 'mrt_benhil', 'mrt_istora', 'mrt_senayan'];
    for (const id of ugIds) {
      const st = rail.stationById.get(id);
      assert.ok(st && st.underground && st.portals.length >= 3, `missing underground MRT station ${id}`);
    }
    assert.ok(RAIL_STATION_PORTALS.length >= 20);

    /* 3) Stasiun Juanda & ALL elevated stations must have non-levitating stairs <= 30 deg (tan <= 0.58) */
    for (const st of rail.stations) {
      assert.ok(st.stairPath, `${st.id} must have multi-segment stairPath`);
      assert.ok(st.stairPath.maxSlope <= MAX_STAIR_SLOPE + 0.02,
        `${st.id} stair slope ${st.stairPath.maxSlope.toFixed(3)} exceeds 30 deg limit (${MAX_STAIR_SLOPE})`);
    }

    /* 4) Verify Juanda ascent has smooth elevation (no 67-deg clip, no 1.20m vertical pop on rail_board!) */
    const juanda = rail.stationById.get('juanda');
    const p = { id: 33, x: juanda.x, y: juanda.yGround, z: juanda.z, yaw: 0, st: 'rail_stair_in', stT: 30, railStation: juanda };
    let prevY = p.y;
    let maxDy = 0;
    const states = new Set([p.st]);
    for (let tick = 0; tick < 800; tick++) {
      rail.beginRailFrame(ctx.TRAINS, 0.05);
      rail.stepRailPed(p, 0.05, R, rr);
      states.add(p.st);
      if (p.st !== 'riding_rail') {
        maxDy = Math.max(maxDy, Math.abs(p.y - prevY));
        prevY = p.y;
      }
      if (p.st === 'riding_rail') break;
    }
    assert.ok(states.has('rail_tap_in'), 'rail trip must execute turnstile rail_tap_in state');
    assert.ok(states.has('rail_board') && states.has('riding_rail'), `commuter must board train at Juanda, seen: ${[...states].join(',')}`);
    assert.ok(maxDy < 0.35, `detected vertical pop (${maxDy.toFixed(2)}m) during Juanda ascent or elevated KRL boarding`);

    /* 5) Verify underground MRT trip from Bundaran HI Pintu F -> Dukuh Atas -> emerges on sidewalk */
    const mrtHI = rail.findNearRailStation(-483.0, 802.0, 25);
    assert.ok(mrtHI && mrtHI.id === 'mrt_bundaran_hi' && mrtHI.portalRef === 'F', 'must match exact nearest underground MRT Pintu F portal');
    const uPed = { id: 44, x: mrtHI.x, y: 0.24, z: mrtHI.z, yaw: 0, st: 'rail_stair_in', stT: 30, railStation: mrtHI, goalX: -524, goalZ: 1899 };
    const uStates = new Set([uPed.st]);
    for (let tick = 0; tick < 2000; tick++) {
      rail.beginRailFrame(ctx.TRAINS, 0.05);
      rail.stepRailPed(uPed, 0.05, R, rr);
      uStates.add(uPed.st);
      if (uStates.has('rail_tap_out') && uPed.st === 'walk') break;
    }
    for (const req of ['rail_stair_in', 'rail_tap_in', 'rail_wait', 'riding_rail', 'rail_tap_out', 'rail_stair_out', 'walk']) {
      assert.ok(uStates.has(req), `underground MRT trip missing state ${req}, seen: ${[...uStates].join(',')}`);
    }
    assert.ok(Math.hypot(uPed.x - (-524), uPed.z - 1899) < 160, `underground MRT commuter must emerge at Dukuh Atas, got (${uPed.x.toFixed(1)}, ${uPed.z.toFixed(1)})`);
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
});

test('Pillar 4D: Multi-segment vertical path clamps extreme slopes cleanly with zero allocation sampling', () => {
  const path = buildMultiSegmentVerticalPath(0, 0.24, 0, 3.0, 11.5, 0);
  assert.ok(path.pts.length >= 4, 'steep 11.26m climb over 3m must decompose into switchback flights');
  assert.ok(path.maxSlope <= MAX_STAIR_SLOPE + 0.02, `clamped slope ${path.maxSlope} must stay <= 30 deg`);
  const out = { x: 0, y: 0, z: 0, dx: 0, dz: 0, slope: 0, done: false };
  sampleVerticalPathInto(path, 0, false, out);
  assert.ok(Math.abs(out.y - 0.24) < 1e-4);
  sampleVerticalPathInto(path, path.totalLen, false, out);
  assert.ok(Math.abs(out.y - 11.5) < 1e-4 && out.done);
});

test('Pillar 4E: Disaster emergency egress releases Gojek & TransJakarta riders at exact wreck pose with strict conservation', () => {
  const ctx = { state: {} };
  const tx = createTripTransactionManager(ctx);
  const e0 = makeEdge('e0', 0, 0, 100, 0);
  const req = tx.requestRideHail({ pedId: 77, x: 10, z: 0, pickupEdge: e0, pickupS: 10, destX: 90, destZ: 0, dropEdge: e0, dropS: 90 });
  const veh = { uid: 700, type: 'moto', sub: 'motoOjol', isOjol: true, e: e0, s: 5, x: 5, z: 0, v: 8, hailReq: null };
  tx.claimRideHail(req, veh);
  tx.markDriverArrivedPickup(req, veh, 10, 0.24, 0, 0);
  tx.boardRideHail(req, veh);

  const egress = tx.triggerVehicleEmergencyEgress(700, { x: 47.5, y: 0.24, z: -3.2 }, false);
  assert.ok(egress && egress.pedId === 77 && egress.x === 47.5 && egress.z === -3.2);
  assert.equal(req.emergencyEgress, true);
  tx.completeRideHailAlight(req);

  /* Bus emergency egress */
  tx.beginBusFrame([{ id: 800, x: 120, y: 0.24, z: -40, dwell: 5 }]);
  tx.completeBusBoard(800, 88, -1, 500, 500);
  tx.completeBusBoard(800, 89, -1, 500, 500);
  assert.equal(tx.getConservationAudit().busPassengers, 2);
  const busEgress = tx.triggerBusEmergencyEgress(800, { x: 135, y: 0.24, z: -42 });
  assert.equal(busEgress.length, 2);
  assert.equal(busEgress[0].x, 135);
  assert.equal(tx.getConservationAudit().conserved, true);
  assert.equal(tx.getConservationAudit().ownedTotal, 0);
});

test('Phase B1: 24,000-citizen citywide distribution across Central/West/South, streaming onRegionLoaded & promote/demote conservation', () => {
  const wCtx = createWorldContext();
  wCtx.update({ dt: 0.05, hour: 8.2, dayMode: 'work', rainIntensity: 0, jamK: 0.55 });

  /* Build multi-region Jakarta affordances across Central, West (Tomang), South (Kuningan, Tebet, Senayan/Blok M) & East */
  const reg = new CitywideAffordanceRegistry(256);
  const regionSeeds = [
    { name: 'central', cx: 0, cz: 0 },
    { name: 'west_tomang', cx: -2600, cz: 200 },
    { name: 'south_kuningan', cx: 500, cz: 3400 },
    { name: 'south_tebet', cx: 1400, cz: 4600 },
    { name: 'south_senayan', cx: -1800, cz: 4200 },
    { name: 'east_menteng', cx: 1200, cz: 300 },
  ];
  const mockBldgs = [];
  let seq = 1;
  for (const rs of regionSeeds) {
    for (let k = 0; k < 24; k++) {
      const ox = rs.cx + ((k % 6) - 2.5) * 140;
      const oz = rs.cz + (Math.floor(k / 6) - 1.5) * 140;
      const kind = k % 6 === 0 ? 'office' : k % 6 === 1 ? 'mall' : k % 6 === 2 ? 'mosque' : k % 6 === 3 ? 'school' : k % 6 === 4 ? 'ruko' : 'home';
      mockBldgs.push({
        id: `${rs.name}_${seq++}`,
        cx: ox, cz: oz, h: kind === 'office' ? 45 : 12,
        ring: [[ox - 10, oz - 10], [ox + 10, oz - 10], [ox + 10, oz + 10], [ox - 10, oz + 10]],
        arch: kind === 'office' ? 'tower' : kind === 'mall' ? 'mall' : kind === 'mosque' ? 'mosque' : kind === 'school' ? 'civic' : kind === 'ruko' ? 'ruko' : 'house',
        name: `${rs.name}_${kind}_${k}`,
      });
    }
  }
  reg.ingestBuildings(mockBldgs);

  const ledger = createCitizenLedger({ capacity: DEFAULT_DESKTOP_CITIZENS, maxActiveSlots: 512, registry: reg });
  ledger.seedCitywide(reg, wCtx);
  assert.equal(ledger.count, 24000, 'desktop ledger must seed 24,000 persistent citizens');

  const auditBoxes = {
    central: { minX: -1200, maxX: 800, minZ: -1200, maxZ: 1200 },
    west: { minX: -3600, maxX: -1400, minZ: -1000, maxZ: 1400 },
    kuningan: { minX: -400, maxX: 1200, minZ: 2400, maxZ: 4200 },
    tebet: { minX: 600, maxX: 2400, minZ: 3800, maxZ: 5600 },
    senayan: { minX: -2800, maxX: -800, minZ: 3200, maxZ: 5200 },
  };
  const stats0 = ledger.getAuditStats(auditBoxes);
  for (const [k, cnt] of Object.entries(stats0.byRegion)) {
    assert.ok(cnt >= 1500, `region ${k} must not be a ghost town (got ${cnt} citizens)`);
  }

  /* Camera pan promote -> board bus -> pan away demote -> 100% passenger conservation + persistent casualty survives pan! */
  const tx = createTripTransactionManager({ state: {} });
  tx.beginBusFrame([{ id: 901, x: 0, y: 0.24, z: 0, dwell: 5 }]);
  const activeMap = new Map();
  const onPromote = (cid, slot) => activeMap.set(cid, { cid, slot, ridingBus: -1 });
  const onDemote = (cid) => {
    const rec = activeMap.get(cid);
    if (rec && rec.ridingBus >= 0) tx.releaseCitizen(cid);
    activeMap.delete(cid);
  };

  ledger.syncActiveWindow(0, 0, 10, { microRadius: 220, mesoRadius: 650, maxActive: 256, onPromote, onDemote });
  assert.ok(activeMap.size > 20, 'camera over Central must promote live citizens');

  const firstCid = activeMap.keys().next().value;
  const secondCid = [...activeMap.keys()][1];
  tx.completeBusBoard(901, firstCid, -1, 500, 3400);
  activeMap.get(firstCid).ridingBus = 901;
  assert.equal(tx.getConservationAudit().busPassengers, 1);

  /* Mark second citizen as disaster casualty, pan camera 4km away to Senayan, then pan back */
  ledger.setCitizenHealth(secondCid, HEALTH_CASUALTY, 'meteor_test');
  ledger.syncActiveWindow(-1800, 4200, 15, { microRadius: 220, mesoRadius: 650, maxActive: 256, onPromote, onDemote });
  assert.equal(tx.getConservationAudit().conserved, true, 'camera pan demotion must preserve strict 1:1 passenger conservation');
  assert.equal(tx.getConservationAudit().ownedTotal, 0, 'demoted transit rider must release vehicle ownership cleanly');
  assert.equal(ledger.healthState[secondCid], HEALTH_CASUALTY, 'casualty must NEVER respawn on camera pan away');

  /* Late region streaming expands affordances and rebinds local citizens cleanly */
  const lateRes = reg.ingestRegion({
    bbox: [-3400, 5200, -2400, 6200],
    buildings: [{
      id: 'late_blokm_mall', cx: -2900, cz: 5700, h: 24, arch: 'mall', name: 'Blok M Plaza Late',
      ring: [[-2920, 5680], [-2880, 5680], [-2880, 5720], [-2920, 5720]],
    }],
  });
  assert.ok(lateRes.newAffordanceIds.length >= 1);
  ledger.onRegionLoaded([-3400, 5200, -2400, 6200], lateRes.newAffordanceIds);
  assert.equal(ledger.healthState[secondCid], HEALTH_CASUALTY);
  ledger.resetDisasters(20);
  assert.equal(ledger.healthState[secondCid], HEALTH_ALIVE, 'sim.reset() must cleanly restore casualties');
});

test('Phase B2: Single WorldContext couples disasterSeverity, outage blackout & true physical canopy shelter radius (zero 22m freeze)', () => {
  const wCtx = createWorldContext({
    outageAt: (x, z) => Math.hypot(x - 100, z - 200) < 120,
  });
  wCtx.update({
    dt: 0.05,
    hour: 17.5,
    dayMode: 'work',
    rainIntensity: 0.85,
    stormIntensity: 0.4,
    jamK: 0.72,
    trafficEventStress: 0.35,
    disasterSeverity: 0.65,
  });
  assert.equal(wCtx.isOutageAt(120, 210), true, 'point inside outage zone must report blackout for electric rail & signals');
  assert.equal(wCtx.isOutageAt(800, 800), false, 'point outside outage zone stays powered');
  assert.ok(wCtx.disasterSeverity > 0.6 && wCtx.eveningRush > 0.85 && wCtx.trafficEventStress > 0.3);

  /* Real physical covered canopy shelter check (2.5..8m, never 22m open-rain freeze!) */
  const reg = new CitywideAffordanceRegistry(128);
  reg.addAffordance({
    osmId: 'canopy_sarinah',
    x: 0, y: 0.24, z: 0,
    kind: 'mall', name: 'Sarinah', hasShelter: true, shelterRadius: 6.0,
  });
  assert.equal(Boolean(reg.isPointUnderShelter(3.5, 0)), true, '3.5m under canopy is genuinely sheltered');
  assert.equal(Boolean(reg.isPointUnderShelter(18.0, 0)), false, '18m in open rain MUST NOT count as sheltered (zero 22m freeze bug!)');
});

test('Phase B3: End-to-end runtime wiring contracts across frame-loop, main, street-furniture, trains-peds-life & meteor-dev', () => {
  const frameSrc = fs.readFileSync('src/loop/frame-loop.js', 'utf8');
  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  const sfSrc = fs.readFileSync('src/world/streetscape/street-furniture.js', 'utf8');
  const pedSrc = fs.readFileSync('src/sim/trains-peds-life.js', 'utf8');
  const uiSrc = fs.readFileSync('src/ui/meteor-dev.js', 'utf8');

  /* frame-loop: single WorldContext ticked once/frame, stepStationCommuters & stepPeds BEFORE stepTrain, PARK_MESH cel toggle */
  assert.ok(frameSrc.includes('worldContext.update(_wCtxUpdateParams)'), 'frame-loop must tick single WorldContext once per frame');
  assert.ok(frameSrc.includes('_wCtxUpdateParams.outageAt = ctx.disaster?.outageAt'), 'frame-loop must bind outageAt to WorldContext');
  assert.ok(frameSrc.includes('ctx.PARK_MESH'), 'frame-loop must toggle PARK_MESH visibility');
  const idxSt = frameSrc.indexOf('ctx.stepStationCommuters?.(');
  const idxPd = frameSrc.indexOf('stepPeds(');
  const idxTr = frameSrc.indexOf('stepTrain(');
  assert.ok(idxSt > 0 && idxPd > 0 && idxTr > 0, 'frame-loop must invoke station commuters, peds, and trains');
  assert.ok(idxSt < idxTr && idxPd < idxTr, 'stepStationCommuters and stepPeds MUST execute before stepTrain so door-interlock is authoritative');

  /* main.js: createWorldContext at boot, preserve obstacleIndex/inBld/roadNear post-cleanup, flushSubzone replayLateRegion */
  assert.ok(mainSrc.includes('createWorldContext('), 'main.js must create shared WorldContext before sim modules');
  assert.ok(mainSrc.includes('ctx.refreshCityIntelligence?.(regBbox)'), 'flushSubzone must pass region bbox to refreshCityIntelligence');
  assert.ok(mainSrc.includes('ctx.disaster.replayLateRegion(regBbox'), 'flushSubzone must replay late region into disaster controller');
  assert.equal(/ctx\.inBld\s*=\s*null/.test(mainSrc), false, 'main.js must not null out post-hydration inBld');
  assert.equal(/ctx\.roadNear\s*=\s*null/.test(mainSrc), false, 'main.js must not null out post-hydration roadNear');

  /* street-furniture.js: service ways in SW_ROADS, compact post-hydration obstacleIndex, fallback-4 JPO stairs */
  assert.ok(/SW_ROADS\s*=\s*new Set\([^)]*'service'/.test(sfSrc), 'street-furniture must include service ways for komplek/mall aprons');
  assert.ok(sfSrc.includes('ctx.obstacleIndex ='), 'street-furniture must expose post-hydration compact obstacleIndex');
  assert.ok(sfSrc.includes('tower: true'), 'street-furniture must push fallback-4 JPO stair towers to WORLD_ANCHORS.jpoStairs');

  /* trains-peds-life.js: 22-bone BAT rig, animated depth shadows, CitizenLedger, LocalCrowdNavigator, _waitCount reset, zero JAK_HUBS / Math.random */
  assert.ok(pedSrc.includes('createHumanGeometry()') && pedSrc.includes('createHumanMaterials('), 'trains-peds-life must mount 22-bone BAT rig');
  assert.ok(pedSrc.includes('pedMesh.customDepthMaterial = pedDepthMat'), 'pedMesh must bind animated customDepthMaterial shadows');
  assert.ok(pedSrc.includes('createCitizenLedger('), 'trains-peds-life must run persistent CitizenPopulationLedger');
  assert.ok(pedSrc.includes('createLocalCrowdNavigator('), 'trains-peds-life must mount LocalCrowdNavigator');
  assert.ok(pedSrc.includes('CROSSWALKS[i]._waitCount = 0'), 'stepPeds must reset crosswalk _waitCount per tick');
  assert.ok(pedSrc.includes('evaluateCrosswalkGap('), 'unsignalized crosswalks must use TTC safe gap acceptance');
  assert.ok(pedSrc.includes('passengerConservation: txAudit') && pedSrc.includes('activeTrafficIncidents:'), '__npcAudit must expose full Phase B diagnostics');
  assert.ok(pedSrc.includes('function _ensureDisasterHooksBound()') && pedSrc.includes('payload?.agent || payload'), 'disaster hooks must bind lazily when sim.prepare() initializes mobility and read { agent, source } payload');
  assert.ok(pedSrc.includes('txMgr.claimRideHail(req, pickVeh)') && pedSrc.includes('_dispatchDriverForHail(req, p.x, p.z)'), 'ride-hail dispatch must atomically claim via txMgr + setVehicleRouteOverride and retry waiting requests');
  assert.ok(pedSrc.includes('underRoofCanopy') && pedSrc.includes('!underRoofCanopy'), 'umbrella-carrying pedestrians must fold umbrellas under physical roof canopies');
  assert.equal(/\bconst\s+JAK_HUBS\b/.test(pedSrc), false, 'legacy 60-circle JAK_HUBS central hoarding must stay retired');
  assert.equal(/Math\.random\s*\(/.test(pedSrc), false, 'trains-peds-life must remain 100% deterministic (zero Math.random)');

  /* meteor-dev.js: procedural traffic events toggle wired */
  assert.ok(uiSrc.includes('trafficEvents') && uiSrc.includes('setEnabled'), 'meteor-dev must expose procedural traffic events toggle');
});
