import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createHumanGeometry,
  createMesoHumanGeometry,
  createPedContactShadowResources,
  countHumanVertexAttribSlots,
  HUMAN_VERTEX_ATTRIB_SLOTS,
  MAX_WEBGL2_ATTRIB_SLOTS,
} from '../src/sim/human-rig-bat.js';
import { createLocalCrowdNavigator, VEH_STRIDE } from '../src/sim/local-crowd-nav.js';
import {
  createVehiclePortalRegistry,
  evalPortalPathInto,
  VPORTAL_HOUSE,
  VPORTAL_BUILDING,
  VPORTAL_PARKING,
  VPORTAL_TERMINAL,
  VPORTAL_DEADEND,
} from '../src/sim/vehicle-portals.js';
import { stripJsComments } from '../scripts/lib/engine-invariants.mjs';

function auditMeshWinding(geo) {
  const pos = geo.attributes.position.array;
  const nrm = geo.attributes.normal.array;
  const idx = geo.index.array;
  let outward = 0, inverted = 0, degen = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (Math.hypot(cx, cy, cz) < 1e-9) { degen++; continue; }
    const nx = nrm[a] + nrm[b] + nrm[c], ny = nrm[a + 1] + nrm[b + 1] + nrm[c + 1], nz = nrm[a + 2] + nrm[b + 2] + nrm[c + 2];
    if (cx * nx + cy * ny + cz * nz >= 0) outward++;
    else inverted++;
  }
  return { outward, inverted, degen, tris: idx.length / 3 };
}

test('1. Non-primitive sculpted human HI + LO meshes have 0 inverted faces, real 3D hijab/cap/hoodie/hair/skirt zones & contact shadows', () => {
  const hi = createHumanGeometry();
  const lo = createMesoHumanGeometry();
  const wHi = auditMeshWinding(hi);
  const wLo = auditMeshWinding(lo);

  assert.equal(wHi.inverted, 0, `HI human geometry must have 0 inverted triangles, got ${wHi.inverted}`);
  assert.equal(wHi.degen, 0, `HI human geometry must have 0 degenerate triangles, got ${wHi.degen}`);
  assert.equal(wLo.inverted, 0, `LO human geometry must have 0 inverted triangles (fixes 80/80 inside-out box bug!), got ${wLo.inverted}`);
  assert.equal(wLo.degen, 0, `LO human geometry must have 0 degenerate triangles, got ${wLo.degen}`);

  const hiSlots = countHumanVertexAttribSlots(hi, true, true) + 3;
  const loSlots = countHumanVertexAttribSlots(lo, true, true) + 3;
  assert.equal(hiSlots, HUMAN_VERTEX_ATTRIB_SLOTS);
  assert.equal(loSlots, HUMAN_VERTEX_ATTRIB_SLOTS);
  assert.ok(hiSlots <= MAX_WEBGL2_ATTRIB_SLOTS);

  const zones = new Set(Array.from(hi.attributes.aPaint.array));
  for (const z of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    assert.ok(zones.has(z), `HI rig missing 3D clothing/accessory aPaint zone ${z}`);
  }

  const sh = createPedContactShadowResources(128, null);
  assert.equal(sh.mesh.name, 'pedContactShadows');
  assert.equal(sh.mat.transparent, true);
  assert.equal(sh.mat.depthWrite, false);
  sh.dispose();
  hi.dispose();
  lo.dispose();
});

test('2. Bidirectional ped-vehicle collision: resolveVehicleObbPoint ejects 100% of overlapping pedestrians from rotated car/bus/parked OBBs', () => {
  const nav = createLocalCrowdNavigator({ maxAgents: 64, useWorker: false });
  const vehBuf = new Float32Array(3 * VEH_STRIDE);
  // Vehicle 0: car heading east at (10, 0.24, 20), 4.9m x 2.04m, speed 8 m/s
  vehBuf.set([1, 10, 0.24, 20, 8, 0, 1, 0, 2.45, 1.02], 0);
  // Vehicle 1: bus heading 45deg NE at (40, 0.24, 40), 11.9m x 2.64m, speed 5 m/s
  const d45 = Math.SQRT1_2;
  vehBuf.set([2, 40, 0.24, 40, 5 * d45, 5 * d45, d45, d45, 5.95, 1.32], VEH_STRIDE);
  // Vehicle 2: elevated viaduct car at y = 8.5 (must NOT collide with ground pedestrian at y = 0.24!)
  vehBuf.set([3, 10, 8.5, 20, 14, 0, 1, 0, 2.45, 1.02], 2 * VEH_STRIDE);
  nav.setVehicles(vehBuf, 3);

  const out = {};
  // Pedestrian dead-center inside moving car OBB -> ejected outside + reports vehSpeed
  nav.resolveVehicleObbPoint(10.2, 0.24, 20.1, 0.36, out);
  assert.equal(out.hit, true);
  assert.ok(out.vehSpeed >= 7.9, `expected moving car speed >= 7.9, got ${out.vehSpeed}`);
  // Re-test ejected position -> must be 100% clear (zero residual overlap!)
  const recheck = {};
  nav.resolveVehicleObbPoint(out.x, 0.24, out.z, 0.36, recheck);
  assert.equal(recheck.hit, false, 'ejected pedestrian must have 0 residual OBB overlap');

  // Pedestrian overlapping rotated bus OBB -> ejected cleanly outside
  nav.resolveVehicleObbPoint(41.5, 0.24, 41.2, 0.36, out);
  assert.equal(out.hit, true);
  nav.resolveVehicleObbPoint(out.x, 0.24, out.z, 0.36, recheck);
  assert.equal(recheck.hit, false, 'ejected pedestrian must clear rotated bus OBB completely');

  // Ground pedestrian under elevated viaduct car (8.26m vertical gap) -> no false collision!
  nav.resolveVehicleObbPoint(10, 0.24, 30, 0.36, out);
  assert.equal(out.hit, false);
  nav.dispose();
});

test('3. Citywide VehiclePortalRegistry builds house/building/parking/terminal/deadend portals & C1 cubic Hermite arcs with 0 Math.random()', () => {
  const src = fs.readFileSync(new URL('../src/sim/vehicle-portals.js', import.meta.url), 'utf8');
  assert.equal(/\bMath\.random\s*\(/.test(stripJsComments(src)), false, 'Math.random() forbidden in vehicle-portals.js');

  const mkPl = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    const tx = (x1 - x0) / L, tz = (z1 - z0) / L;
    return {
      p: [[x0, z0], [x1, z1]],
      c: [0, L],
      L,
      at: s => [x0 + tx * s, z0 + tz * s, tx, tz],
      atInto: (s, o) => { o[0] = x0 + tx * s; o[1] = z0 + tz * s; o[2] = tx; o[3] = tz; },
    };
  };
  const eMain = { i: 0, pl: mkPl(0, 0, 120, 0), lanes: [mkPl(0, 0, 120, 0)], r: { c: 'secondary', w: 8, o: 0 }, yA: 0.24, yB: 0.24, yat: () => 0.24, isToll: false, bus: false, out: [1], atSlab: false };
  const eDead = { i: 1, pl: mkPl(0, 80, 45, 80), lanes: [mkPl(0, 80, 45, 80)], r: { c: 'residential', w: 5, o: 0 }, yA: 0.24, yB: 0.24, yat: () => 0.24, isToll: false, bus: false, out: [], atSlab: false };

  const reg = createVehiclePortalRegistry().build({
    edges: [eMain, eDead],
    roads: [],
    areas: [{ t: 'pa', p: [[85, -14], [105, -14], [105, -24], [85, -24]] }],
    buildings: [
      { id: 'h1', t: 'house', h: 6, p: [[18, -8], [26, -8], [26, -16], [18, -16]] },
      { id: 'o1', t: 'office', h: 42, p: [[48, -10], [64, -10], [64, -22], [48, -22]] },
      { id: 'hosp1', t: 'hospital', n: 'RSUD Tarakan', h: 24, p: [[106, -10], [116, -10], [116, -20], [106, -20]] },
    ],
    railStations: [{ x: 36, z: -12, name: 'Stasiun Tanah Abang' }],
  });

  assert.ok(reg.stats.house >= 1, 'must index residential house carport portal');
  assert.ok(reg.stats.building >= 1, 'must index commercial/office/hospital building portal');
  assert.ok(reg.stats.parking >= 1, 'must index OSM surface parking lot portal');
  assert.ok(reg.stats.terminal >= 1, 'must index terminal/station portal');
  assert.ok(reg.stats.deadend >= 1, 'must index interior dead-end turnaround portal');
  assert.ok(reg.getDeadEndPortal(1), 'dead-end edge 1 must resolve to turnaround portal');

  let rSeed = 12345;
  const rng = () => { rSeed = (Math.imul(rSeed, 1664525) + 1013904223) >>> 0; return rSeed / 4294967296; };

  const hospP = reg.pickExitPortalNear(60, 0, 'boxvan', 10, rng, { minR: 5, maxR: 200, preferHospital: true });
  assert.ok(hospP && hospP.isHospital, 'ambulance emergency dispatch must prefer hospital portal');

  const pExit = reg.pickExitPortalNear(22, 0, 'car', 10, rng, { minR: 1, maxR: 150 });
  assert.ok(pExit, 'must pick a nearby real building/house portal for car emergence');

  const out0 = new Float64Array(4), out1 = new Float64Array(4);
  evalPortalPathInto(pExit, 0, false, out0);
  evalPortalPathInto(pExit, 1, false, out1);
  assert.ok(Math.hypot(out0[0] - pExit.throatX, out0[1] - pExit.throatZ) < 1e-4, 'PORTAL_EXIT u=0 must start inside concealed throat');
  assert.ok(Math.hypot(out1[0] - pExit.curbX, out1[1] - pExit.curbZ) < 1e-4, 'PORTAL_EXIT u=1 must end flush on curb lane 0');
  assert.ok(Math.hypot(out1[2] - pExit.edgeTx, out1[3] - pExit.edgeTz) < 1e-3, 'PORTAL_EXIT u=1 tangent must align cleanly with road lane');

  const pEnter = reg.findEnterPortalAhead(0, 10, 'car', 10, 60);
  assert.ok(pEnter, 'must find upcoming portal along edge 0 for smooth parking/despawn');
  evalPortalPathInto(pEnter, 1, true, out1);
  assert.ok(Math.hypot(out1[0] - pEnter.throatX, out1[1] - pEnter.throatZ) < 1e-4, 'PORTAL_ENTER u=1 must end inside concealed throat');
});

test('4. Source contracts: zero duplicate Meso spawner, zero mid-road pop-in bypasses, hard crosswalk/ped yield & disaster indoor handoff', () => {
  const pedsSrc = fs.readFileSync(new URL('../src/sim/trains-peds-life.js', import.meta.url), 'utf8');
  const trSrc = fs.readFileSync(new URL('../src/sim/traffic.js', import.meta.url), 'utf8');
  const mobSrc = fs.readFileSync(new URL('../src/disaster/mobility.js', import.meta.url), 'utf8');

  assert.doesNotMatch(pedsSrc, /function _spawnMesoSlot/, 'fake disconnected _spawnMesoSlot must remain deleted');
  assert.doesNotMatch(pedsSrc, /function stepMesoCrowd/, 'fake disconnected stepMesoCrowd must remain deleted');
  assert.match(pedsSrc, /resolveVehicleObbPoint/, 'PEDS must enforce hard 3D vehicle OBB separation across grounded states');
  assert.match(pedsSrc, /ctx\.PED_SPATIAL = PED_SPATIAL/, 'trains-peds-life must publish live PED_SPATIAL for traffic yielding');

  assert.match(trSrc, /const inStrictFrustum =/, 'traffic.js must enforce strict frustum guard without perspective maxD blind gap');
  assert.match(trSrc, /function spawnFromPortal/, 'traffic.js must emit visible vehicles via real house/building/garage portals');
  assert.match(trSrc, /let xwHardMaxS = Infinity/, 'traffic.js must enforce hard crosswalk & live pedestrian non-penetration clamp');
  assert.match(trSrc, /ctx\.PED_SPATIAL\.queryCorridor/, 'traffic.js must query live PED_SPATIAL corridor to yield to pedestrians');
  assert.match(trSrc, /e\.isSlabBorder = trueSlabBorder/, 'unchecked border entry must be restricted strictly to true <14m slab border');
  assert.doesNotMatch(trSrc, /if \(!fastS && VIEW\.ok\)/, 'time-scrub fastS must never bypass visibility check on PM corridor feeder');

  assert.match(mobSrc, /const allDisplaced = evacuated\.concat\(injured, bldgCasualties\)/, 'mobility.js must forward all collapsed-building occupants to citizenLedger');

  const loopSrc = fs.readFileSync(new URL('../src/loop/frame-loop.js', import.meta.url), 'utf8');
  assert.match(loopSrc, /const _pedStarved =/, 'frame-loop.js must prevent <=30 FPS traffic ticks from starving stepPeds');
  assert.match(loopSrc, /const trYieldToPed =/, 'frame-loop.js must alternate stepTraffic/stepPeds cleanly under load');
  assert.match(pedsSrc, /onRoadOnly = false/, 'PED_SPATIAL.queryCorridor must support onRoadOnly filter to prevent false sidewalk braking');
  assert.match(trSrc, /areas: ctx\.REC\?\.a/, 'traffic.js must pass REC.a + pts2 so real OSM parking lots register as vehicle portals');
});

test('VehiclePortalRegistry decodes raw OSM REC.a parking polygons via pts2', () => {
  const mkPl = (pts) => {
    const c = [0];
    let L = 0;
    for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); c.push(L); }
    return {
      p: pts, c, L,
      atInto(s, out) {
        const u = Math.max(0, Math.min(1, s / (L || 1)));
        const dx = pts[pts.length - 1][0] - pts[0][0], dz = pts[pts.length - 1][1] - pts[0][1];
        const l = Math.hypot(dx, dz) || 1;
        out[0] = pts[0][0] + dx * u; out[1] = pts[0][1] + dz * u; out[2] = dx / l; out[3] = dz / l;
        return out;
      },
    };
  };
  const pl = mkPl([[0, 0], [80, 0]]);
  const edge = { i: 5, pl, lanes: [pl], out: [{ i: 6 }], r: { c: 'secondary', o: 0 }, isToll: false, bus: false, yA: 0.24, yat: () => 0.24, atSlab: false, uTurn: false };
  const rawAreas = [{ t: 'pa', r: [[300, -100, 460, -100, 460, -220, 300, -220]] }];
  const pts2 = (flat) => { const o = []; for (let i = 0; i < flat.length; i += 2) o.push([flat[i] * 0.1, flat[i + 1] * 0.1]); return o; };
  const reg = createVehiclePortalRegistry().build({ edges: [edge], areas: rawAreas, pts2 });
  assert.equal(reg.stats.parking, 1, 'REC.a parking lot decoded via pts2 must register as a VPORTAL_PARKING');
});
