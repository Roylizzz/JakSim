import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {
  TURN_STRAIGHT,
  TURN_LEFT,
  TURN_RIGHT,
  TURN_UTURN,
  CONFLICT_NONE,
  CONFLICT_MERGE,
  CONFLICT_CROSS,
  CTRL_SIGNALIZED,
  CTRL_STOP,
  CTRL_GIVE_WAY,
  CTRL_PRIORITY,
  classifyTurnKind,
  parseOsmTurnLanes,
  isTurnRestricted,
  evaluateMovementConflict,
  buildJunctionTopology,
  UnifiedJunctionController,
} from '../src/sim/junction-control.js';

function makeLinePL(pts) {
  const c = [0];
  for (let i = 1; i < pts.length; i++) {
    c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const L = c[c.length - 1];
  return {
    p: pts,
    c,
    L,
    at(s) {
      const sc = Math.max(0, Math.min(L, s));
      for (let i = 0; i < pts.length - 1; i++) {
        if (sc <= c[i + 1] + 1e-6 || i === pts.length - 2) {
          const segL = Math.max(1e-6, c[i + 1] - c[i]);
          const u = (sc - c[i]) / segL;
          const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1];
          return [pts[i][0] + dx * u, pts[i][1] + dz * u, dx / segL, dz / segL];
        }
      }
      return [pts[0][0], pts[0][1], 1, 0];
    },
  };
}

function buildFourWayIntersection({ signalized = true, withStopArm = false } = {}) {
  /* 4-way symmetric Indonesian LHT intersection centered at (0, 0):
     North arm: enters heading South (0, +1), exits heading North (0, -1)
     South arm: enters heading North (0, -1), exits heading South (0, +1)
     East arm:  enters heading West (-1, 0),  exits heading East (+1, 0)
     West arm:  enters heading East (+1, 0),  exits heading West (-1, 0) */
  const nCenter = { id: 0, x: 0, z: 0, y: 0.3, inn: [], out: [] };
  const nN = { id: 1, x: 0, z: -80, y: 0.3, inn: [], out: [] };
  const nS = { id: 2, x: 0, z:  80, y: 0.3, inn: [], out: [] };
  const nE = { id: 3, x:  80, z: 0, y: 0.3, inn: [], out: [] };
  const nW = { id: 4, x: -80, z: 0, y: 0.3, inn: [], out: [] };
  const nodes = [nCenter, nN, nS, nE, nW];
  const edges = [];
  const mkEdge = (id, roadId, roadClass, pts, fromN, toN, w = 10, lanes = 2, tl = null) => {
    const e = {
      i: edges.length,
      r: { id: roadId, c: roadClass, w, o: 1, n: roadId, tl },
      pl: makeLinePL(pts),
      lanes: Array.from({ length: lanes }, () => makeLinePL(pts)),
      isToll: false,
      isArtery: roadClass === 'primary' || roadClass === 'trunk',
      bus: false,
      rev: false,
      sStart: 0,
      out: [],
    };
    fromN.out.push(e);
    toN.inn.push(e);
    edges.push(e);
    return e;
  };
  const eInN  = mkEdge(0, 'jl_thamrin_s', 'primary', [[0, -80], [0, 0]], nN, nCenter, 12, 3);
  const eInS  = mkEdge(1, 'jl_thamrin_n', 'primary', [[0,  80], [0, 0]], nS, nCenter, 12, 3);
  const eInE  = mkEdge(2, 'jl_kebon_w', withStopArm ? 'residential' : 'secondary', [[ 80, 0], [0, 0]], nE, nCenter, 8, 2);
  const eInW  = mkEdge(3, 'jl_kebon_e', withStopArm ? 'residential' : 'secondary', [[-80, 0], [0, 0]], nW, nCenter, 8, 2);
  const eOutN = mkEdge(4, 'jl_thamrin_n_out', 'primary', [[0, 0], [0, -80]], nCenter, nN, 12, 3);
  const eOutS = mkEdge(5, 'jl_thamrin_s_out', 'primary', [[0, 0], [0,  80]], nCenter, nS, 12, 3);
  const eOutE = mkEdge(6, 'jl_kebon_e_out', 'secondary', [[0, 0], [ 80, 0]], nCenter, nE, 8, 2);
  const eOutW = mkEdge(7, 'jl_kebon_w_out', 'secondary', [[0, 0], [-80, 0]], nCenter, nW, 8, 2);

  for (const eIn of [eInN, eInS, eInE, eInW]) {
    eIn.out = [eOutN, eOutS, eOutE, eOutW];
  }
  const crosswalks = [
    { mid: [0, -8], p0: [-6, -8], p1: [6, -8], activePeds: 0 },
    { mid: [0,  8], p0: [-6,  8], p1: [6,  8], activePeds: 0 },
    { mid: [ 8, 0], p0: [ 8, -5], p1: [ 8, 5], activePeds: 0 },
    { mid: [-8, 0], p0: [-8, -5], p1: [-8, 5], activePeds: 0 },
  ];
  const topo = buildJunctionTopology({
    nodes,
    edges,
    sigNodes: signalized ? [{ id: 'n_test_sig_1', x: 0, z: 0, dir: 'all', crossing: true }] : [],
    stopNodes: withStopArm ? [{ id: 'n_stop_1', x: 4, z: 0 }] : [],
    crosswalks,
  });
  const ctrl = new UnifiedJunctionController(topo);
  return { topo, ctrl, edges: { eInN, eInS, eInE, eInW, eOutN, eOutS, eOutE, eOutW }, crosswalks };
}

test('1. Indonesian LHT turn classification, OSM turn:lanes & restriction enforcement', () => {
  /* Heading North (0, -1): West (-1, 0) = LEFT, East (+1, 0) = RIGHT, North (0, -1) = STRAIGHT, South (0, +1) = UTURN */
  assert.equal(classifyTurnKind(0, -1, 0, -1), TURN_STRAIGHT);
  assert.equal(classifyTurnKind(0, -1, -1, 0), TURN_LEFT);
  assert.equal(classifyTurnKind(0, -1,  1, 0), TURN_RIGHT);
  assert.equal(classifyTurnKind(0, -1,  0, 1), TURN_UTURN);

  /* OSM turn:lanes parsing */
  const masks = parseOsmTurnLanes('left|through|through;right', 3);
  assert.equal(masks[0], 1 << TURN_LEFT);
  assert.equal(masks[1], 1 << TURN_STRAIGHT);
  assert.equal(masks[2], (1 << TURN_STRAIGHT) | (1 << TURN_RIGHT));

  /* OSM restriction relation enforcement */
  const rests = [
    { from: 'w100', to: 'w200', kind: 'no_right_turn' },
    { from: 'w300', to: 'w400', kind: 'only_straight_on' },
  ];
  assert.equal(isTurnRestricted('w100', 'w200', TURN_RIGHT, rests), true);
  assert.equal(isTurnRestricted('w100', 'w201', TURN_STRAIGHT, rests), false);
  assert.equal(isTurnRestricted('w300', 'w400', TURN_STRAIGHT, rests), false);
  assert.equal(isTurnRestricted('w300', 'w401', TURN_LEFT, rests), true);

  /* LHT Right-turn vs opposing Straight MUST be flagged CONFLICT_CROSS */
  const mNorthStraight = { inEdgeId: 1, outEdgeId: 4, inTx: 0, inTz: -1, turnKind: TURN_STRAIGHT, p0x: 0, p0z: 5, p1x: 0, p1z: -5 };
  const mSouthRight    = { inEdgeId: 0, outEdgeId: 7, inTx: 0, inTz:  1, turnKind: TURN_RIGHT,    p0x: 0, p0z: -5, p1x: -5, p1z: 0 };
  const mSouthLeft     = { inEdgeId: 0, outEdgeId: 6, inTx: 0, inTz:  1, turnKind: TURN_LEFT,     p0x: 0, p0z: -5, p1x: 5, p1z: 0 };
  assert.equal(evaluateMovementConflict(mNorthStraight, mSouthRight), CONFLICT_CROSS, 'LHT opposing right turn vs straight must be CONFLICT_CROSS');
  assert.equal(evaluateMovementConflict(mNorthStraight, mSouthLeft), CONFLICT_NONE, 'LHT curb-side left turn vs opposing straight must be non-conflicting');
  assert.equal(evaluateMovementConflict(
    { inEdgeId: 0, outEdgeId: 6, inTx: 0, inTz: 1, turnKind: TURN_LEFT, p0x: 0, p0z: -5, p1x: 5, p1z: 0 },
    { inEdgeId: 3, outEdgeId: 6, inTx: 1, inTz: 0, turnKind: TURN_STRAIGHT, p0x: -5, p0z: 0, p1x: 5, p1z: 0 },
  ), CONFLICT_MERGE, 'Two movements targeting same outgoing edge must be CONFLICT_MERGE');
});

test('2. Authoritative Multi-Phase Signal Controller: zero conflicting greens, yellow + all-red intergreen & pedestrian safety', () => {
  const { topo, ctrl } = buildFourWayIntersection({ signalized: true });
  assert.equal(topo.signalizedJunctions.length, 1);
  const j = topo.signalizedJunctions[0];
  assert.ok(j.plan.phases.length >= 2, '4-way arterial junction must synthesize multi-phase signal plan');
  assert.ok(j.plan.yellowSec >= 3.0, `yellow clearance must be >= 3.0 s (PKJI 2023), got ${j.plan.yellowSec}`);
  assert.ok(j.plan.allRedSec >= 1.5, `all-red clearance must be >= 1.5 s (PKJI 2023), got ${j.plan.allRedSec}`);

  let sawGreen = false, sawYellow = false, sawAllRed = false, sawPedGreen = false;
  let pedVehConflict = 0;

  /* Step 300 seconds at 0.1 s (3000 ticks) and assert invariants at EVERY single tick! */
  for (let step = 0; step < 3000; step++) {
    ctrl.step(0.1, 0.5);
    assert.equal(ctrl.verifyIntergreenSafety(), 0, `simultaneous conflicting protected green at tick ${step}!`);
    if (j.subState === 'G') sawGreen = true;
    if (j.subState === 'y') sawYellow = true;
    if (j.subState === 'R') {
      sawAllRed = true;
      for (let a = 0; a < j.arms.length; a++) {
        assert.equal(ctrl.getMovementSignal(j.id, a, TURN_STRAIGHT), 'r', 'every arm must be red during All-Red clearance');
        assert.equal(ctrl.getPedestrianSignal(j.id, a), 'r', 'every pedestrian head must be red during All-Red clearance');
      }
    }
    for (let a = 0; a < j.arms.length; a++) {
      const pedSt = ctrl.getPedestrianSignal(j.id, a);
      const vehSt = ctrl.getMovementSignal(j.id, a, TURN_STRAIGHT);
      if (pedSt === 'G') sawPedGreen = true;
      if (pedSt === 'G' && vehSt === 'G') pedVehConflict++;
    }
  }
  assert.ok(sawGreen && sawYellow && sawAllRed && sawPedGreen, 'controller must cycle cleanly through Green, Yellow, All-Red, and Pedestrian Green');
  assert.equal(pedVehConflict, 0, 'pedestrian Green must NEVER overlap with conflicting vehicle protected Green');
});

test('3. Adaptive Actuated Timing, Pedestrian Priority, Spillback Guard & Deadlock Cycle Recovery (zero teleport / zero collision bypass)', () => {
  const { topo, ctrl, edges } = buildFourWayIntersection({ signalized: true });
  const j = topo.signalizedJunctions[0];
  /* Reset to start of phase 0 green */
  j.phaseIdx = 0; j.subState = 'G'; j.phaseElapsed = 0;
  const activeArm = j.plan.phases[0].protectedArms[0];
  const otherArm = (activeArm + 1) % j.arms.length;

  /* Heavy queue on activeArm -> adaptive green extends beyond baseGreen! */
  ctrl.recordApproachQueue(j.id, activeArm, 9, 4);
  ctrl.recordApproachQueue(j.id, otherArm, 1, 2);
  ctrl.step(j.plan.phases[0].baseGreen + 1.0, 0.2);
  assert.ok(j.curGreenTarget > j.plan.phases[0].baseGreen, 'heavy active queue must extend green target adaptively');

  /* Now empty activeArm & put waiting pedestrians on otherArm -> adaptive gap-out triggers early! */
  ctrl.recordApproachQueue(j.id, activeArm, 0, 0);
  ctrl.recordPedestrianDemand(j.id, otherArm, 5);
  ctrl.step(0.2, 0.2);
  assert.ok(ctrl.stats.adaptiveGapOuts >= 1 && ctrl.stats.pedPriorityTriggers >= 1, 'empty approach + waiting pedestrians must trigger gap-out & ped priority');

  /* Downstream spillback check: exit edge full -> reservation MUST be denied */
  j.phaseIdx = 0; j.subState = 'G'; j.phaseElapsed = 1.0;
  const spill = ctrl.requestBoxReservation({
    junctionId: j.id,
    armIdx: activeArm,
    inEdgeId: j.arms[activeArm].edgeId,
    outEdgeId: edges.eOutS.i,
    turnKind: TURN_STRAIGHT,
    uid: 101,
    downstreamFreeM: 2.0,
    vehLenM: 4.8,
    minStandGapM: 1.8,
  });
  assert.equal(spill.allowed, false);
  assert.equal(spill.reason, 'downstream_full', 'box reservation must reject entry when downstream exit lacks physical space');

  /* Active pedestrian in crosswalk -> reservation MUST be denied */
  const pedHold = ctrl.requestBoxReservation({
    junctionId: j.id,
    armIdx: activeArm,
    inEdgeId: j.arms[activeArm].edgeId,
    outEdgeId: edges.eOutS.i,
    turnKind: TURN_STRAIGHT,
    uid: 102,
    downstreamFreeM: 40,
    vehLenM: 4.8,
    hasPedInCrosswalk: true,
  });
  assert.equal(pedHold.allowed, false);
  assert.equal(pedHold.reason, 'ped_in_crosswalk');

  /* Wait-for dependency 4-vehicle deadlock cycle (1 -> 2 -> 3 -> 4 -> 1):
     must detect cycle and resolve via reroute or bounded priority token without teleport/collision! */
  ctrl.reportWaitFor(1, 2, 6.2, false);
  ctrl.reportWaitFor(2, 3, 6.2, false);
  ctrl.reportWaitFor(3, 4, 6.2, false);
  ctrl.reportWaitFor(4, 1, 6.2, false);
  const resReroute = ctrl.detectAndResolveDeadlocks(uid => ({
    canReroute: uid === 2,
    junctionId: j.id,
    priority: 2,
    downstreamClear: true,
  }), 5.5);
  assert.ok(ctrl.stats.deadlockCyclesDetected >= 1, 'wait-for cycle must be detected');
  assert.deepEqual(resReroute.rerouteUids, [2], 'cycle with open alternate exit must resolve via rerouting first');

  /* Pure unsignalized cycle where no vehicle can reroute -> bounded priority discharge token granted to single highest-priority vehicle */
  ctrl.reportWaitFor(10, 11, 6.5, false);
  ctrl.reportWaitFor(11, 10, 6.5, false);
  const resPri = ctrl.detectAndResolveDeadlocks(uid => ({
    canReroute: false,
    junctionId: j.id,
    priority: uid === 10 ? 3 : 1,
    downstreamClear: true,
  }), 5.5);
  assert.equal(resPri.priorityGrants.length, 1, 'un-reroutable cycle must grant single bounded priority token');
  assert.equal(resPri.priorityGrants[0].uid, 10);
});

test('4. Unsignalized Right-of-Way: STOP mandatory pause, GIVE_WAY & priority hierarchy', () => {
  const { topo, ctrl, edges } = buildFourWayIntersection({ signalized: false, withStopArm: true });
  assert.equal(topo.signalizedJunctions.length, 0);
  const j = topo.unsignalizedJunctions[0];
  const stopArm = j.arms.find(a => a.control === CTRL_STOP);
  const priArm  = j.arms.find(a => a.control === CTRL_PRIORITY);
  assert.ok(stopArm && priArm, 'unsignalized arterial-vs-residential junction must classify STOP and PRIORITY arms');

  /* Vehicle at STOP arm with stopHoldSec = 0.1s MUST be held */
  const r0 = ctrl.requestBoxReservation({
    junctionId: j.id, armIdx: stopArm.armIdx, inEdgeId: stopArm.edgeId, outEdgeId: edges.eOutW.i,
    turnKind: TURN_STRAIGHT, uid: 501, downstreamFreeM: 40, vehLenM: 4.7, stopHoldSec: 0.1,
  });
  assert.equal(r0.allowed, false);
  assert.equal(r0.reason, 'stop_sign_hold');

  /* After completing mandatory stop hold (0.8s) with clear box -> allowed! */
  const r1 = ctrl.requestBoxReservation({
    junctionId: j.id, armIdx: stopArm.armIdx, inEdgeId: stopArm.edgeId, outEdgeId: edges.eOutW.i,
    turnKind: TURN_STRAIGHT, uid: 501, downstreamFreeM: 40, vehLenM: 4.7, stopHoldSec: 0.8,
  });
  assert.equal(r1.allowed, true);

  /* Crossing vehicle on perpendicular arm while 501 occupies box -> MUST be blocked by foe matrix! */
  const rCross = ctrl.requestBoxReservation({
    junctionId: j.id, armIdx: priArm.armIdx, inEdgeId: priArm.edgeId, outEdgeId: edges.eOutS.i,
    turnKind: TURN_STRAIGHT, uid: 502, downstreamFreeM: 40, vehLenM: 4.7, stopHoldSec: 1.0,
  });
  assert.equal(rCross.allowed, false);
  assert.equal(rCross.reason, 'foe_crossing_occupied');

  /* Once 501 clears box -> 502 enters cleanly! */
  ctrl.releaseBoxReservation(j.id, 501);
  const rClear = ctrl.requestBoxReservation({
    junctionId: j.id, armIdx: priArm.armIdx, inEdgeId: priArm.edgeId, outEdgeId: edges.eOutS.i,
    turnKind: TURN_STRAIGHT, uid: 502, downstreamFreeM: 40, vehLenM: 4.7, stopHoldSec: 1.0,
  });
  assert.equal(rClear.allowed, true);
});

test('5. Real Jakarta jakpus.json.gz Topology Mapping: layer isolation, signal audit & zero intergreen violations', () => {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))).toString());
  const Qd = raw.find(f => f.k === 'meta')?.q || 0.5;
  const DRIVE = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'busway']);
  const roads = raw.filter(f => f.k === 'r' && DRIVE.has(f.c) && f.p && f.p.length >= 4);
  const sigRaw = raw.find(f => f.k === 'sig')?.d || [];
  const sigNodes = [];
  for (let i = 0; i < sigRaw.length; i += 2) sigNodes.push({ id: `osm_${i >> 1}`, x: sigRaw[i] * Qd, z: sigRaw[i + 1] * Qd });

  const nodeMap = new Map();
  const edges = [];
  const getNode = (x, z, y) => {
    const k = `${Math.round(x * 2)},${Math.round(z * 2)},${Math.round(y / 3.2)}`;
    let n = nodeMap.get(k);
    if (!n) { n = { id: nodeMap.size, x, z, y, inn: [], out: [] }; nodeMap.set(k, n); }
    return n;
  };

  for (const r of roads) {
    const pts = [];
    for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i] * Qd, r.p[i + 1] * Qd]);
    const pl = makeLinePL(pts);
    if (pl.L < 2.2) continue;
    const y = r.y || 0.3;
    const addDir = (pArr, rev) => {
      const pLine = makeLinePL(pArr);
      const a = getNode(pArr[0][0], pArr[0][1], y);
      const b = getNode(pArr[pArr.length - 1][0], pArr[pArr.length - 1][1], y);
      const e = {
        i: edges.length,
        r,
        pl: pLine,
        lanes: Array.from({ length: Math.max(1, r.ln || 1) }, () => pLine),
        isToll: r.c === 'motorway' || r.c === 'motorway_link',
        isArtery: r.c === 'trunk' || r.c === 'primary' || r.c === 'secondary',
        bus: r.c === 'busway',
        rev,
        sStart: 0,
        out: [],
      };
      a.out.push(e);
      b.inn.push(e);
      edges.push(e);
    };
    addDir(pts, false);
    if (!r.o) addDir(pts.slice().reverse(), true);
  }
  for (const n of nodeMap.values()) {
    for (const e of n.inn) e.out = n.out.filter(o => !(o.r === e.r && o.rev !== e.rev));
  }

  const topo = buildJunctionTopology({ nodes: nodeMap, edges, sigNodes });
  const ctrl = new UnifiedJunctionController(topo);

  assert.ok(topo.signalizedJunctions.length >= 40, `expected >= 40 real Jakarta signalized junctions from 129 OSM signals, got ${topo.signalizedJunctions.length}`);
  for (const j of topo.signalizedJunctions) {
    assert.ok(!j.isElevated, `signalized junction ${j.id} must never merge elevated bridge/flyover strata`);
    assert.ok(j.plan.yellowSec >= 3.0 && j.plan.allRedSec >= 1.5, `junction ${j.id} must enforce PKJI yellow + all-red clearance`);
  }
  /* Simulate 120 seconds across ALL real Jakarta signalized junctions simultaneously */
  for (let t = 0; t < 240; t++) {
    ctrl.step(0.5, 0.8);
    assert.equal(ctrl.verifyIntergreenSafety(), 0, `intergreen safety violation on real Jakarta network at t=${t * 0.5}s`);
  }
});

test('6. Camera-Independent Simulation Invariants & Unified Synchronized 3D APILL Architectural Contracts', () => {
  const traffic = fs.readFileSync(new URL('../src/sim/traffic.js', import.meta.url), 'utf8');
  const sf      = fs.readFileSync(new URL('../src/world/streetscape/street-furniture.js', import.meta.url), 'utf8');
  const apill   = fs.readFileSync(new URL('../src/world/streetscape/apill-system.js', import.meta.url), 'utf8');
  const fl      = fs.readFileSync(new URL('../src/loop/frame-loop.js', import.meta.url), 'utf8');
  const peds    = fs.readFileSync(new URL('../src/sim/trains-peds-life.js', import.meta.url), 'utf8');
  const py      = fs.readFileSync(new URL('../scripts/expand_jaksel_osm.py', import.meta.url), 'utf8');

  /* Camera-independent offscreen invariants */
  assert.match(traffic, /const offSigSt = offLight \? junctionController\.getMovementSignal/, 'offscreen 2-OFF tier must enforce authoritative signal stopping');
  assert.match(traffic, /Closed KAI JPL rail crossing invariant offscreen/, 'offscreen 2-OFF tier must enforce closed rail crossings');
  assert.match(traffic, /Downstream spillback capacity guard offscreen/, 'offscreen 2-OFF tier must enforce downstream spillback capacity');
  assert.doesNotMatch(traffic, /\(1 - cJam \* 0\.45\)/, 'offscreen 2-OFF tier must not apply scripted cJam macro slowdown');
  assert.match(traffic, /junctionController\.detectAndResolveDeadlocks/, 'traffic.js must run wait-for deadlock cycle detection & rerouting');

  /* Synchronized 3D APILL + zero decorative fakes + per-frame dirty-flagged updates */
  assert.match(sf, /buildUnifiedApillSystem/, 'street-furniture.js must build the unified Indonesian 3D APILL system');
  assert.match(apill, /patch\([\s\S]*?'sig'/, 'apill-system.js must reuse existing single sig shader key (zero new patch keys)');
  assert.match(apill, /buildCantileverApillGeos/, 'apill-system.js must emit authentic Indonesian Tiang Siku cantilever APILL');
  assert.match(apill, /buildPedestrianApillGeos/, 'apill-system.js must emit synchronized 2-aspect pedestrian Pelican APILL');
  assert.match(fl, /ctx\.updateSignals\?\.\(\);/, 'frame-loop.js must sync 3D APILL lights every frame');
  assert.match(peds, /ctx\.junctionController\.getPedestrianSignal/, 'trains-peds-life.js must obey authoritative pedestrian signal state');

  /* OSM extractor preserves signal IDs, direction, stop/give_way, turn:lanes, and turn restrictions */
  assert.match(py, /traffic_signals:direction/, 'expand_jaksel_osm.py must preserve traffic_signals:direction');
  assert.match(py, /tags\.get\("type"\) == "restriction"/, 'expand_jaksel_osm.py must extract OSM turn restriction relations');
  assert.match(py, /turn:lanes/, 'expand_jaksel_osm.py must extract OSM turn:lanes');
  assert.match(py, /tags\.get\("highway"\) == "stop"/, 'expand_jaksel_osm.py must extract OSM highway=stop');
  assert.match(py, /tags\.get\("highway"\) == "give_way"/, 'expand_jaksel_osm.py must extract OSM highway=give_way');
});

test('APILL bounds reject distant junctions while lamps and late anchors stay synchronized', async () => {
  const THREE = await import('three');
  const { buildUnifiedApillSystem } = await import('../src/world/streetscape/apill-system.js');
  const scene = new THREE.Scene();
  const signalized = [100, 4000].map((x, id) => ({
    id, x, z: 20, arms: [{ stopX: x, stopZ: 20, stopTx: 0, stopTz: -1, roadWidth: 9 }],
  }));
  const states = [{ veh: 'g' }, { veh: 'r' }];
  const junctionController = { signalized, simTime: 0, getArmVisualState: id => states[id], getAuditSnapshot: () => ({}) };
  const sys = buildUnifiedApillSystem({ scene, patch: m => m, junctionController });
  const { cantGroup } = sys.groups;
  assert.equal(cantGroup.cells.length, 2);
  const [near, far] = cantGroup.cells;
  const camera = new THREE.OrthographicCamera(-50, 50, 50, -50, 0.1, 200);
  camera.position.set(100, 5, 100);
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const key of ['mLens', 'mDark', 'mSteel', 'mAccent']) {
    assert.ok(near[key].frustumCulled && frustum.intersectsObject(near[key]));
    assert.ok(far[key].frustumCulled && !frustum.intersectsObject(far[key]));
  }
  const v = near.mLens.instanceColor.version;
  states[1].veh = 'y';
  sys.updateSignals();
  assert.equal(near.mLens.instanceColor.version, v);
  assert.deepEqual(Array.from(far.mLens.instanceColor.array), [0,1,0]);
  assert.ok(sys.attachLandmarkApill(4018, 20, 0));
  assert.ok(!frustum.intersectsObject(cantGroup.extra.mLens));
  assert.ok(sys.attachLandmarkApill(118, 20, 0));
  assert.ok(frustum.intersectsObject(cantGroup.extra.mLens));
  sys.updateSignals();
  assert.equal(sys.getAudit().apillTotalPoles, 4);
  assert.deepEqual(Array.from(cantGroup.extra.mLens.instanceColor.array.slice(0, 6)), [0,1,0,0,0,1]);
});
