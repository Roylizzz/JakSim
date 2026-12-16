import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initTraffic } from '../src/sim/traffic.js';
import {
  VEH_OBB_DIM,
  REAR_OBB_DIM,
  VSP_FLAG_LANE_CHANGING,
  VSP_FLAG_STATIC,
  VSP_FLAG_REAR,
  MIN_PHYS_LANE_W_M,
  computePhysicalLaneCount,
  clearParallelOverlappingLanes,
  testObbSatInto,
  computeSweptObbTtcInto,
  createVehicleSpatialWorld,
} from '../src/sim/vehicle-spatial-physics.js';

const WORLD_DATA = JSON.parse(gunzipSync(readFileSync('public/compiled/world.json.gz')));

test('1. 4-axis OBB SAT detects exact rotated & T-bone penetrations without false positives on clean adjacent lanes', () => {
  const out = { hit: false, depth: 0, nx: 0, nz: 0 };

  /* Clean adjacent lanes: two cars (hL=2.38, hW=0.95) separated laterally by 2.65 m -> 0.75 m clearance */
  testObbSatInto(out, 0, 0, 1, 0, 2.38, 0.95, 0, 2.65, 1, 0, 2.38, 0.95);
  assert.equal(out.hit, false, 'clean 2.65 m adjacent lanes must not trigger SAT hit');

  /* Narrow side-scrape: lateral distance 1.40 m -> penetration = 1.90 - 1.40 = 0.50 m */
  testObbSatInto(out, 0, 0, 1, 0, 2.38, 0.95, 0, 1.40, 1, 0, 2.38, 0.95);
  assert.equal(out.hit, true);
  assert.ok(Math.abs(out.depth - 0.50) < 1e-4, `expected 0.50 m depth, got ${out.depth}`);

  /* Perpendicular T-bone: A heading +X at (0,0), B heading +Z at (2.8, 0) -> A front 2.38 + B hw 0.95 = 3.33 > 2.8 */
  testObbSatInto(out, 0, 0, 1, 0, 2.38, 0.95, 2.8, 0, 0, 1, 2.38, 0.95);
  assert.equal(out.hit, true);
  assert.ok(Math.abs(out.depth - 0.53) < 1e-4, `expected 0.53 m T-bone pen, got ${out.depth}`);
  assert.ok(out.nx > 0.99, `expected +X normal from A->B, got (${out.nx},${out.nz})`);

  /* 45-degree rotated corner clip */
  const c45 = Math.SQRT1_2;
  testObbSatInto(out, 0, 0, 1, 0, 2.38, 0.95, 3.8, 1.4, c45, c45, 2.38, 0.95);
  assert.equal(out.hit, true, '45-degree rotated corner clip must be detected');
  assert.ok(out.depth > 0.05);
});

test('2. Continuous Swept-OBB Velocity-Obstacle TTC predicts crossing/merge hits and ignores clean parallel/opposing traffic', () => {
  const out = { willHit: false, tHit: Infinity, overlapNow: false };

  /* Orthogonal intersection: A at (-12, 0) moving +X at 10 m/s; B at (0, -12) moving +Z at 10 m/s */
  computeSweptObbTtcInto(out, -12, 0, 1, 0, 2.38, 0.95, 10, 0, 0, -12, 0, 1, 2.38, 0.95, 0, 10, 3.0);
  assert.equal(out.willHit, true, 'perpendicular collision course must be predicted');
  /* Contact happens when distance on axis = 12 - (2.38 + 0.95) = 8.67 m -> tHit = 0.867 s */
  assert.ok(Math.abs(out.tHit - 0.867) < 0.015, `expected tHit ~0.867s, got ${out.tHit}`);

  /* Clean opposing dual carriageway: 3.1 m lateral offset, closing at 24 m/s -> MUST NOT trigger */
  computeSweptObbTtcInto(out, -15, 0, 1, 0, 2.38, 0.95, 12, 0, 15, 3.1, -1, 0, 2.38, 0.95, -12, 0, 3.0);
  assert.equal(out.willHit, false, 'opposing lane with 3.1 m separation must have zero phantom TTC');

  /* Acute 20-degree toll ramp merge onto mainline -> MUST trigger */
  const ang = (20 * Math.PI) / 180;
  const rtx = Math.cos(ang), rtz = -Math.sin(ang);
  computeSweptObbTtcInto(out, -14, 0, 1, 0, 2.38, 0.95, 12, 0, -12, 3.4, rtx, rtz, 2.38, 0.95, rtx * 10, rtz * 10, 3.0);
  assert.equal(out.willHit, true, '20-deg ramp merge converging into mainline must predict collision');
  assert.ok(out.tHit > 0.2 && out.tHit < 2.2);
});

test('3. Physical lane-width invariant clamps impossible OSM lane densities while preserving explicit SCBD counts', () => {
  /* OSM primary road with width=5.0m tagged lanes=4 (used to create lw=1.25m!) */
  const narrowPrim = computePhysicalLaneCount('primary', 5.0, true, 4, false, false, null);
  assert.ok(narrowPrim.lw >= MIN_PHYS_LANE_W_M, `expected lw >= ${MIN_PHYS_LANE_W_M}, got ${narrowPrim.lw}`);
  assert.equal(narrowPrim.lanesPerDir, 1);
  assert.equal(narrowPrim.capped, true);

  /* Wide 13.4m 4-lane one-way arterial keeps 4 lanes */
  const wideArt = computePhysicalLaneCount('primary', 13.4, true, 4, false, false, null);
  assert.equal(wideArt.lanesPerDir, 4);
  assert.equal(wideArt.capped, false);

  /* Narrow 4.4m busway tagged lanes=2 must cap to 1 bus lane (bus width is 2.60 m!) */
  const narrowBus = computePhysicalLaneCount('busway', 4.4, true, 2, false, false, null);
  assert.equal(narrowBus.lanesPerDir, 1);
  assert.equal(narrowBus.capped, true);

  /* Source-checked SCBD loop explicit lane count stays intact */
  const scbd = computePhysicalLaneCount('primary', 9.0, true, 3, false, false, 3);
  assert.equal(scbd.lanesPerDir, 3);
  assert.equal(scbd.lw, 3.0);
});

test('4. Static parallel corridor clearance separates overlapping busway & primary lanes without mutating raw OSM polyline', () => {
  const ctx0 = { SX0: -500, SX1: 500, SZ0: -500, SZ1: 500 };
  initMath(ctx0);
  const { PL } = ctx0;

  const rawBusPl = new PL([[0, 0], [100, 0]]);
  const rawCarPl = new PL([[0, 1.2], [100, 1.2]]);
  const busEdge = {
    i: 0, bus: true, isArtery: false, isToll: false, _isLink: false, isAlley: false, isTinyAlley: false,
    _roadIdx: 1, a: 'n0', b: 'n1', yA: 0.14, yB: 0.14, r: { c: 'busway', w: 3.6 }, lw: 3.6,
    pl: rawBusPl, lanes: [new PL([[0, 0], [100, 0]])], yat: () => 0.14,
  };
  const carEdge = {
    i: 1, bus: false, isArtery: true, isToll: false, _isLink: false, isAlley: false, isTinyAlley: false,
    _roadIdx: 2, a: 'n2', b: 'n3', yA: 0.14, yB: 0.14, r: { c: 'primary', w: 9.5 }, lw: 3.17,
    pl: rawCarPl, lanes: [new PL([[0, 1.2], [100, 1.2]])], yat: () => 0.14,
  };

  const st = clearParallelOverlappingLanes([busEdge, carEdge], PL);
  assert.equal(st.buswayLanesCleared, 1);
  /* Raw OSM polyline untouched */
  assert.equal(rawCarPl.p[0][1], 1.2);
  /* Derived traffic lane pushed clear of busway (>= 2.9 m separation) */
  const midCar = carEdge.lanes[0].at(50);
  const midBus = busEdge.lanes[0].at(50);
  const sep = Math.hypot(midCar[0] - midBus[0], midCar[1] - midBus[1]);
  assert.ok(sep >= 2.9, `expected busway-car lane sep >= 2.9 m, got ${sep.toFixed(2)} m`);
});

test('5. Proactive 3D OBB spatial awareness + iterative contact solver resolves lane-change straddle, T-bone, overpass & mass-weighted side-scrape', () => {
  const ctx0 = { SX0: -500, SX1: 500, SZ0: -500, SZ1: 500 };
  initMath(ctx0);
  const { PL } = ctx0;

  const sw = createVehicleSpatialWorld();
  const threat = { gap: 1e4, closingV: 0, hardBlock: false, blockerUid: -1, reason: '' };

  /* Active lane-changer straddling lane 1 at (30, 0) while follower in lane 1 approaches at (22, 0), v=10 m/s */
  sw.insertBody(30, 0.14, 0, 1, 0, 2.38, 0.95, 2, 0, 2, 1.5, 200, 10, 0, 10, 2, VSP_FLAG_LANE_CHANGING, null);
  /* Elevated overpass car directly overhead at x=10, y=6.5m MUST be ignored on ground */
  sw.insertBody(10, 6.5, 0, 1, 0, 2.38, 0.95, 0, 0, 0, 1.5, 300, 99, 0, 99, 3, 0, null);
  sw.queryForwardThreatInto(threat, 22, 0.14, 0, 1, 0, 2.38, 0.95, 10, 2, 0, 100, 10, 1, 10, false);
  assert.equal(threat.blockerUid, 200, 'follower in lane 1 must detect active lane-changer detached into lane 0');
  assert.ok(threat.gap < 4.5, `expected tight braking gap, got ${threat.gap}`);

  /* World-space entry OBB gate rejects occupied entry & passes elevated overpass */
  assert.equal(sw.isObbClear(30, 0.14, 0, 1, 0, 2.38, 0.95, 999, 0.16), false);
  assert.equal(sw.isObbClear(10, 0.14, 0, 1, 0, 2.38, 0.95, 999, 0.16), true, 'overpass at y=6.5m must not block ground entry');

  /* Iterative contact solver: 16t bus side-scraping 0.25t moto -> moto takes >90% separation, 0 residual SAT overlap! */
  const eBus = {
    i: 0, bus: true, isArtery: true, isToll: false, _isLink: false, _roadIdx: 1, _hasVeh: true, lw: 3.4,
    pl: new PL([[0, 0], [80, 0]]), lanes: [new PL([[0, 0], [80, 0]])], yat: () => 0.14, veh: [[]],
  };
  const eMoto = {
    i: 1, bus: false, isArtery: true, isToll: false, _isLink: false, _roadIdx: 2, _hasVeh: true, lw: 3.0,
    pl: new PL([[0, 1.3], [80, 1.3]]), lanes: [new PL([[0, 1.3], [80, 1.3]])], yat: () => 0.14, veh: [[]],
  };
  const busV = { uid: 1, type: 'bus', e: eBus, lane: 0, s: 30, v: 8, lat: 0, laneSlide: 0, _physLat: 0, ry: 0 };
  const motoV = { uid: 2, type: 'moto', e: eMoto, lane: 0, s: 30, v: 9, lat: 0, laneSlide: 0, _physLat: 0, ry: 0 };
  eBus.veh[0].push(busV);
  eMoto.veh[0].push(motoV);

  const VT = VEH_OBB_DIM;
  const plAtExtInto = (pl, s, o) => pl.atInto(Math.max(0, Math.min(pl.L, s)), o);
  const sampleArt = (v, back, o) => { plAtExtInto(v.e.lanes[v.lane], v.s - back, o); return 0.14; };
  const resolved = sw.solveContacts([eBus, eMoto], [], [], plAtExtInto, sampleArt, VT, 4);
  assert.ok(resolved > 0, 'contact solver must detect & resolve bus-moto side overlap');
  const aud = sw.auditOverlaps(0.05);
  assert.equal(aud.satOverlaps, 0, `expected 0 residual SAT overlaps, got ${aud.satOverlaps} (maxPen=${aud.maxPenM})`);
  assert.ok(Math.abs(motoV._physLat) > Math.abs(busV._physLat) * 8, 'light 0.25t moto must deflect far more than 16t bus');
});

test('6. Full-city real world.json.gz 5,000+ vehicle rush-hour stress test achieves 0 3D OBB penetrations & healthy flow', async (t) => {
  const saved = { window: globalThis.window, document: globalThis.document, innerWidth: globalThis.innerWidth, innerHeight: globalThis.innerHeight };
  t.after(() => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  });
  const canvas2D = new Proxy({}, { get: () => () => canvas2D });
  globalThis.window = {};
  globalThis.document = { createElement: () => ({ getContext: () => canvas2D }) };
  globalThis.innerWidth = 1440;
  globalThis.innerHeight = 900;
  t.mock.method(THREE.TextureLoader.prototype, 'load', () => new THREE.Texture());

  const q = WORLD_DATA[0].q;
  const decode = (p) => {
    const o = new Array(p.length / 2);
    for (let i = 0; i < o.length; i++) o[i] = [p[2 * i] * q, p[2 * i + 1] * q];
    return o;
  };
  const DX = Object.fromEntries(
    WORLD_DATA.filter((r) => ['sigMeta', 'sig', 'turnRest', 'xw', 'xwMeta', 'stop'].includes(r.k)).map((r) => [r.k, r]),
  );
  const ctx = {
    Qd: q, pts2: decode, DX, SX0: -4450, SX1: 1185, SZ0: -1985, SZ1: 7150,
    loaderSet() {}, tick0() {}, toXZ: (lon, lat) => [(lon - 106.82714) * 110668.7, -(lat - (-6.17539)) * 110574.3],
    RAILPL: [], scene: new THREE.Scene(),
    CFG: {
      mobileLite: false, hour: 17.5,
      traffic: { car: 1100, taxi: 240, boxvan: 160, truck: 130, container: 75, moto: 1100, bus: 160, coach: 55, bajaj: 85, mikro: 110 },
    },
    state: { simT: 0 }, PICK: [], patch: (m) => m, groundMat: (k) => k,
    renderer: { capabilities: { getMaxAnisotropy: () => 4 } },
    WORLD_ANCHORS: { crosswalks: [], tollGates: [], parkedVehicles: [], railCrossings: [], busStops: [] },
    ENV: { hour: 17.5, realtime: false, anyRain: 0, stormT: 0, rain: 0 },
    U: new Proxy({ uSunDir: { value: new THREE.Vector3(0, 1, 0) } }, { get: (o, k) => o[k] || { value: 0 } }),
    fillAttr: (g, name, size, val) => {
      const n = g.attributes.position.count, a = new Float32Array(n * size);
      for (let i = 0; i < n; i++) a.set(val, i * size);
      g.setAttribute(name, new THREE.BufferAttribute(a, size));
    },
    Buckets: class { add() {} flush() { return []; } },
    ribbon: () => new THREE.BufferGeometry(),
    groundAttrs: () => {},
    CAM: { cur: { x: -500, z: 1258, zoom: 0.85, yaw: 0 }, goal: { x: -500, z: 1258, zoom: 0.85, yaw: 0 } },
    PITCH: 0.72, viewH: (z) => 900 / Math.max(0.2, z),
  };
  ctx.ortho = {}; ctx.state.cam = ctx.ortho;
  initMath(ctx);
  const { PL } = ctx;
  const ROADS = [];
  for (let i = 0; i < WORLD_DATA.length; i++) {
    const r = WORLD_DATA[i];
    if (r.k !== 'r' || !r.p || r.p.length < 4) continue;
    const pl = new PL(decode(r.p));
    if (pl.L < 1.5) continue;
    ROADS.push({ r, pl, y0: (r.lv || 0) > 0 ? 0.5 + r.lv * 6.2 : 0.14, road: [r.w || 6, 1, 0], road2: [pl.L, 0] });
  }
  ctx.ROADS = ROADS;
  await initTraffic(ctx);

  /* Pan across 3 busy Jakarta hotspots (Bundaran HI CBD, Semanggi/Kuningan, Tomang/Tol) while stepping */
  const cams = [
    [-500, 1258, 0.85],
    [-1050, 3550, 0.90],
    [-3350, -520, 0.90],
  ];
  for (let ci = 0; ci < cams.length; ci++) {
    ctx.CAM.cur.x = cams[ci][0]; ctx.CAM.cur.z = cams[ci][1]; ctx.CAM.cur.zoom = cams[ci][2];
    ctx.updView();
    let solveSum = 0, solveN = 0;
    for (let s = 0; s < 40; s++) {
      ctx.state.simT += 0.05;
      ctx.stepTraffic(0.05);
      if (s >= 30) { solveSum += ctx.spatialWorld.stats.lastSolveMs; solveN++; }
    }
    const audit = globalThis.window.__tollTrafficAudit();
    const avgSolveMs = solveN ? solveSum / solveN : audit.spatialPhysics.lastSolveMs;
    assert.equal(audit.overlapCount, 0, `cam ${ci}: expected 0 same-lane overlaps, got ${audit.overlapCount}`);
    assert.equal(audit.spatialPhysics.satOverlaps, 0, `cam ${ci}: expected 0 3D OBB SAT overlaps, got ${audit.spatialPhysics.satOverlaps} (maxPen=${audit.spatialPhysics.maxPenM}m)`);
    assert.ok(audit.meanV >= 9.0, `cam ${ci}: expected healthy meanV >= 9.0 m/s, got ${audit.meanV}`);
    assert.ok(avgSolveMs < 3.5, `cam ${ci}: expected fast avgSolveMs < 3.5ms, got ${avgSolveMs.toFixed(3)}ms`);
  }

  /* Verify static hygiene of vehicle-spatial-physics.js: zero Math.random(), zero Three.js import */
  const src = readFileSync('src/sim/vehicle-spatial-physics.js', 'utf8');
  assert.equal(/\bMath\.random\s*\(/.test(src), false, 'vehicle-spatial-physics.js must contain zero Math.random()');
  assert.equal(/from\s+['"]three['"]/.test(src), false, 'vehicle-spatial-physics.js must remain pure ES module (zero Three.js)');
  assert.ok(REAR_OBB_DIM.bus.hL > 4.0 && VSP_FLAG_STATIC > 0 && VSP_FLAG_REAR > 0);
});
